# Banking Application Architecture

## 1. System Overview

This solution is a customer-facing banking platform deployed to Azure Kubernetes Service (AKS) in the dedicated `banking` namespace.

### Core workloads
- **Frontend** — React + TypeScript single-page application for customers.
- **Accounts API** — TypeScript + Node.js REST API for accounts, balances, movements, transfers, and statement orchestration.
- **Cards API** — TypeScript + Node.js REST API for customer cards, card state, and card transactions.
- **Statement Service** — implemented inside the **Accounts API codebase** and deployed as a **separate worker profile** from the same container image. It assembles account + card position data, renders statement files, and exports them to Azure Blob Storage.

### Azure platform services
- **AKS** — runs frontend, APIs, and the statement worker.
- **Azure SQL Database** — one logical SQL server with **separate databases per bounded context**:
  - `banking-accounts-db`
  - `banking-cards-db`
- **Azure Key Vault** — stores secrets, connection strings, signing material, and storage settings.
- **Azure Storage Account** — stores generated statements/PDF exports.
- **Azure Container Registry (ACR)** — stores versioned container images.

## 2. Architecture Decisions

| Area | Decision | Rationale |
|---|---|---|
| Cluster model | **AKS Standard** | Banking workloads need explicit control over ingress, policies, workload identity, scaling, and deployment topology. |
| Namespace | Single dedicated namespace: **`banking`** | Strong logical isolation for the app while keeping deployment simple. |
| Frontend stack | **React + TypeScript** | Mature SPA stack with strong typing and maintainability. |
| Backend stack | **TypeScript + Node.js (Express)** | Long-term support, strong Azure integration, and good fit for internal domain services. |
| Service split | **Accounts API** and **Cards API** are separate bounded contexts | Keeps account and card domains independently deployable and easier to evolve. |
| Statement generation | **Accounts-owned orchestration**, deployed as a worker from the Accounts image | Statements need account truth plus card activity, so Accounts becomes the customer position aggregator. |
| Database strategy | **Shared Azure SQL logical server, separate databases per service** | Better domain isolation than a single database, while keeping operational overhead lower than fully separate servers. |
| Secret access | **Workload Identity + Key Vault CSI / SDK access** | Avoids static secrets in manifests and images. |
| Networking | **Azure CNI Overlay with Cilium** | Good production default for AKS scale, policy control, and simpler IP management. |
| Ingress | **Gateway API / ingress routing** with path-based rules | Single external entry point for frontend and API routing. |

## 3. Service Topology

```text
Internet
  |
  v
AKS Ingress / Gateway
  |-- /                -> frontend service
  |-- /api/accounts    -> accounts-api service
  |-- /api/cards       -> cards-api service
  |
  +--> frontend calls accounts/cards APIs with JWT bearer token

accounts-api
  |-- banking-accounts-db
  |-- Azure Key Vault
  |-- Azure Storage Account
  `-- cards-api (for statement aggregation only)

cards-api
  |-- banking-cards-db
  `-- Azure Key Vault

statement-worker (same codebase/image as accounts-api)
  |-- banking-accounts-db
  |-- cards-api
  |-- Azure Storage Account
  `-- Azure Key Vault
```

### Runtime responsibilities
- **Frontend** handles customer interaction, navigation, and view composition.
- **Accounts API** is system-of-record for deposit accounts, balances, transfers, and statement requests.
- **Cards API** is system-of-record for cards, card status, and card transaction history.
- **Statement worker** processes asynchronous statement jobs and writes statement files to Blob Storage.

## 4. API Design Standards

- Base path versioning: `/api/...` with versioning introduced as `/api/v1/...` when implementation starts.
- JSON over HTTPS only.
- Authentication: bearer token expected at gateway/API layer.
- Every write endpoint should support idempotency keys for financial safety.
- Every request should carry a correlation ID (`x-correlation-id`) for tracing.
- Pagination format: `page`, `pageSize`, `totalItems`.
- Time values use ISO 8601 UTC.

## 5. REST API Contracts

## 5.1 Accounts API

**Base route:** `/api/accounts`

| Method | Route | Purpose | Request / Response summary |
|---|---|---|---|
| GET | `/api/accounts` | List customer accounts | Returns account summaries with balances and status |
| GET | `/api/accounts/{accountId}` | Get one account | Returns account detail, balances, currency, and status |
| GET | `/api/accounts/{accountId}/transactions?from=&to=&page=&pageSize=` | List account transactions | Filters by date range and returns paged movements |
| POST | `/api/accounts/{accountId}/movements` | Register a non-transfer account movement | Request: amount, direction, description, reference |
| POST | `/api/accounts/{accountId}/transfers` | Transfer money to another account | Request: destinationAccountId, amount, currency, reference |
| GET | `/api/accounts/{accountId}/balance` | Read available and ledger balance | Returns current balance projection |
| POST | `/api/statements` | Request statement generation | Request: accountId, from, to, includeCards, exportFormat |
| GET | `/api/statements/{statementId}` | Get statement job status | Returns job status, timestamps, and storage artifact metadata |
| GET | `/api/statements/{statementId}/download` | Download generated statement | Returns redirect or signed download metadata |

### Example request payloads

```json
POST /api/accounts/{accountId}/transfers
{
  "destinationAccountId": "acc_987654",
  "amount": 125.40,
  "currency": "EUR",
  "reference": "Rent May"
}
```

```json
POST /api/statements
{
  "accountId": "acc_123456",
  "from": "2026-05-01T00:00:00Z",
  "to": "2026-05-31T23:59:59Z",
  "includeCards": true,
  "exportFormat": "pdf"
}
```

## 5.2 Cards API

**Base route:** `/api/cards`

| Method | Route | Purpose | Request / Response summary |
|---|---|---|---|
| GET | `/api/cards` | List customer cards | Returns masked card summaries and status |
| GET | `/api/cards/{cardId}` | Get one card | Returns card detail, linked account, and controls |
| GET | `/api/cards/{cardId}/transactions?from=&to=&page=&pageSize=` | List card transactions | Returns paged card transaction history |
| POST | `/api/cards/{cardId}/block` | Block a card | Request: reason; Response: updated status |
| POST | `/api/cards/{cardId}/unblock` | Unblock a card | Request: reason or verification reference; Response: updated status |
| GET | `/api/cards/{cardId}/limits` | Read card limits | Returns spending / withdrawal limits |

### Example request payloads

```json
POST /api/cards/{cardId}/block
{
  "reason": "customer_reported_lost"
}
```

```json
POST /api/cards/{cardId}/unblock
{
  "reason": "card_found_and_verified"
}
```

## 6. Statement Service Design

The statement capability is **not a third top-level product**. It belongs to the Accounts domain because the customer statement is anchored on account position and then enriched with card activity.

### Chosen model
- Code lives in `src/accounts-api`.
- Deployed in AKS as:
  - **accounts-api** web deployment
  - **statement-worker** background deployment using the same image with a worker startup profile
- Flow:
  1. Frontend requests statement via Accounts API.
  2. Accounts API stores a statement job record.
  3. Statement worker fetches account movements from Accounts DB.
  4. Statement worker calls Cards API for matching card activity when `includeCards=true`.
  5. Worker renders PDF/file.
  6. Worker uploads file to Azure Blob Storage.
  7. Accounts API exposes job status and download metadata.

### Why this model
- Avoids introducing a fourth codebase prematurely.
- Keeps account statement ownership in the account domain.
- Still allows independent scaling of statement generation through a separate deployment.

## 7. Data Model Overview

## 7.1 Accounts database (`banking-accounts-db`)

### `accounts`
| Column | Type | Notes |
|---|---|---|
| `account_id` | uniqueidentifier / uuid | Primary key |
| `customer_id` | uniqueidentifier / uuid | Customer owner |
| `iban` | nvarchar | Unique bank account identifier |
| `account_type` | nvarchar | checking, savings, etc. |
| `currency` | char(3) | ISO currency code |
| `available_balance` | decimal(18,2) | Spendable balance |
| `ledger_balance` | decimal(18,2) | Accounting balance |
| `status` | nvarchar | active, blocked, closed |
| `created_at` | datetimeoffset | Audit field |
| `updated_at` | datetimeoffset | Audit field |
| `row_version` | rowversion | Concurrency token |

### `transactions`
| Column | Type | Notes |
|---|---|---|
| `transaction_id` | uniqueidentifier / uuid | Primary key |
| `account_id` | uniqueidentifier / uuid | FK to `accounts.account_id` |
| `transaction_type` | nvarchar | credit, debit, transfer_in, transfer_out |
| `amount` | decimal(18,2) | Transaction amount |
| `currency` | char(3) | ISO currency code |
| `description` | nvarchar | Human-readable label |
| `reference` | nvarchar | Payment reference |
| `counterparty_account_id` | uniqueidentifier / uuid, nullable | Related account for transfers |
| `booked_at` | datetimeoffset | Booking timestamp |
| `created_at` | datetimeoffset | Audit field |

## 7.2 Cards database (`banking-cards-db`)

### `cards`
| Column | Type | Notes |
|---|---|---|
| `card_id` | uniqueidentifier / uuid | Primary key |
| `customer_id` | uniqueidentifier / uuid | Card owner |
| `linked_account_id` | uniqueidentifier / uuid | External reference to account |
| `masked_pan` | nvarchar | Never store full PAN in application tables |
| `last4` | char(4) | Display only |
| `card_network` | nvarchar | Visa, Mastercard, etc. |
| `card_type` | nvarchar | debit, credit |
| `status` | nvarchar | active, blocked, expired |
| `available_limit` | decimal(18,2), nullable | Relevant for credit cards |
| `created_at` | datetimeoffset | Audit field |
| `updated_at` | datetimeoffset | Audit field |
| `row_version` | rowversion | Concurrency token |

### `card_transactions`
| Column | Type | Notes |
|---|---|---|
| `card_transaction_id` | uniqueidentifier / uuid | Primary key |
| `card_id` | uniqueidentifier / uuid | FK to `cards.card_id` |
| `linked_account_id` | uniqueidentifier / uuid | Account reference used for statement projection |
| `merchant_name` | nvarchar | Merchant display name |
| `merchant_category` | nvarchar | MCC or normalized category |
| `amount` | decimal(18,2) | Transaction amount |
| `currency` | char(3) | ISO currency code |
| `direction` | nvarchar | debit, refund |
| `authorization_code` | nvarchar | Processor reference |
| `status` | nvarchar | pending, booked, reversed |
| `booked_at` | datetimeoffset | Booking timestamp |
| `created_at` | datetimeoffset | Audit field |

### Cross-domain note
`linked_account_id` is an integration reference, not a cross-database foreign key. Cross-service consistency is enforced at the application/integration layer.

## 8. AKS Namespace and Service Layout

## 8.1 Namespace
- **Namespace:** `banking`
- Purpose: all workload resources for the banking application

## 8.2 Recommended workload resources

| Resource | Name | Type | Notes |
|---|---|---|---|
| Frontend deployment | `frontend-web` | Deployment | React static web container |
| Frontend service | `frontend-web` | ClusterIP Service | Exposed through gateway |
| Accounts deployment | `accounts-api` | Deployment | TypeScript/Node.js web API |
| Accounts service | `accounts-api` | ClusterIP Service | Internal service for gateway routing |
| Cards deployment | `cards-api` | Deployment | TypeScript/Node.js web API |
| Cards service | `cards-api` | ClusterIP Service | Internal service for gateway routing |
| Statement worker | `statement-worker` | Deployment | Same image as Accounts API, worker profile |
| Gateway routes | `banking-routes` | HTTPRoute / Ingress | `/`, `/api/accounts`, `/api/cards` |
| Service accounts | one per workload | ServiceAccount | Bound to Azure Workload Identity |
| Secrets | `banking-kv` access pattern | SecretProviderClass | Pulls secrets from Key Vault |
| Autoscaling | per API | HPA | Scale on CPU and request rate |
| Availability controls | per workload | PDB | Maintain minimum availability during upgrades |

## 8.3 Network and security posture
- Dedicated **system node pool** for AKS system components.
- User workloads scheduled to application node pool(s).
- **Azure CNI Overlay + Cilium** for networking and policy.
- **NetworkPolicies** restrict east-west traffic so only required service-to-service calls are allowed.
- **Workload Identity** for all pods accessing Azure resources.
- **Key Vault** used for all secrets; no hardcoded credentials in images or charts.
- **ACR pull** granted through managed identity / AKS integration.

## 8.4 Availability and scaling
- Minimum **2 replicas** for frontend, Accounts API, and Cards API in production.
- Statement worker scales independently based on queue/job depth.
- Deploy across **3 availability zones** when region supports it.
- Use readiness/liveness probes and PodDisruptionBudgets.

## 9. Top-Level Folder Structure

```text
src/
  frontend/          # React app
  accounts-api/      # TypeScript API + statement worker code
  cards-api/         # TypeScript API
infra/               # Bicep files
deploy/
  helm/              # Helm charts
.github/
  workflows/         # GitHub Actions
```

### Directory responsibilities
- `src/frontend` — customer web application.
- `src/accounts-api` — Accounts API, statement endpoints, and statement worker implementation.
- `src/cards-api` — Cards API.
- `infra` — Azure resources defined in Bicep (AKS, SQL, Key Vault, Storage, ACR, monitoring).
- `deploy/helm` — Kubernetes charts/values for namespace resources.
- `.github/workflows` — CI/CD pipelines for validation, image build, and deployment.

## 10. Recommended Delivery Flow

1. Build frontend and both APIs in GitHub Actions.
2. Publish containers to ACR.
3. Deploy or update Azure resources from `infra/`.
4. Deploy workloads to AKS using Helm from `deploy/helm/`.
5. Run post-deployment smoke checks on frontend, Accounts API, Cards API, and statement job creation.

## 11. Summary

This architecture keeps the solution intentionally simple at the top level: one frontend, two bounded-context APIs, and a statement capability owned by Accounts but deployed as a separate worker for scale. It is production-aligned for AKS, keeps secrets out of code, uses Azure-native platform services, and preserves a clear path to future decomposition if statement generation ever needs to become its own standalone service.
