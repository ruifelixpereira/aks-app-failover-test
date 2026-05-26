# Squad Decisions

## Active Decisions

### 2026-05-26T11:28:44+01:00: Use TypeScript for Backend APIs
**By:** Rui (via Copilot)
**What:** Use TypeScript (not .NET) for the backend APIs
**Why:** User request — captured for team memory
**Impact:** Dallas re-spawned with TypeScript/Express stack

### Architecture Baseline (Ripley)
1. **Use AKS Standard with a dedicated `banking` namespace.**
   - Reason: the workload needs explicit control over service topology, routing, workload identity, and production operations.

2. **Model the system as three deployable workloads plus one worker profile.**
   - `frontend-web`
   - `accounts-api`
   - `cards-api`
   - `statement-worker` (deployed from the Accounts API codebase/image)

3. **Keep statement generation inside the Accounts bounded context.**
   - Reason: the account statement is anchored on account balances and movements.
   - Card activity is added through an internal Accounts-to-Cards integration for statement assembly.

4. **Use one Azure SQL logical server with separate databases per service.**
   - `banking-accounts-db` owns `accounts` and `transactions`.
   - `banking-cards-db` owns `cards` and `card_transactions`.
   - Reason: better domain isolation than a shared schema, lower operational overhead than separate SQL servers.

5. **Use Azure Key Vault and Workload Identity for secret access.**
   - Reason: no static secrets in source control, Helm values, or Kubernetes manifests.

6. **Store generated statement files in Azure Blob Storage.**
   - Reason: blob storage is the right boundary for generated documents and download flows.

7. **Use ACR for image storage and Helm for workload deployment.**
   - Reason: aligns with the requested repository layout and AKS deployment model.

8. **Route traffic through a single ingress/gateway.**
   - `/` -> frontend
   - `/api/accounts` -> Accounts API
   - `/api/cards` -> Cards API

### Frontend Decisions (Lambert)
- Used **Pico CSS** plus custom CSS for a lightweight, dependency-minimal banking UI.
- Implemented JWT bearer token capture in the sidebar and persist in browser local storage for all API calls.
- Because the backend contract includes **statement create/status/download** but no **list statements** endpoint, Statements page tracks requested IDs in local storage.
- `API_BASE_URL` is wired at Vite build time and defaults to `/api`; nginx proxies `/api/*` to a configurable upstream.

### Backend Decisions (Dallas TypeScript)
1. Both APIs use Prisma with SQL Server schemas placed under `src/db/schema.prisma`.
   - Reason: keeps each service independently deployable while staying aligned with Azure SQL.
2. Key Vault access is optional at runtime when direct environment variables are present for local development.
   - Reason: the same code runs in AKS with workload identity and also runs locally without extra Azure bootstrapping.
3. OpenAPI specs are generated from code-defined Swagger documents instead of route annotations.
   - Reason: keeps services easier to evolve while using `swagger-jsdoc` + `swagger-ui-express`.

### Backend Features (Dallas)
1. Added a lightweight `idempotency_records` table in each API database for safe replay of prior responses with `Idempotency-Key` header.
2. Enabled the Accounts statement worker through `StatementWorker:Enabled`.
3. Added an internal Cards API endpoint at `GET /api/cards/account-links/{accountId}/transactions` for Accounts statement enrichment.
4. Statement documents support `pdf` and `csv`; PDF output is rendered in-process.

### Testing Decisions (Ash TypeScript)
1. Added package-local Jest scaffolds for `src/accounts-api` and `src/cards-api`.
   - Reason: each API needs an independent `package.json`, `jest.config.ts`, `tsconfig.json`, and runnable test command once backend code lands.
2. Used runtime module fallbacks to local test harnesses when backend service modules are missing.
   - Consequence: once Dallas adds real modules, the tests will exercise production code instead of the harnesses.
3. Assumed factory-style service exports such as `createTransferService`, `createStatementService`, `createCardService`, and `createCardTransactionService`.
   - Reason: aligns with dependency-injection requirement for Jest tests.

### Infrastructure Decisions (Parker)
- Resource names follow `prefix-env-suffix` for Azure resources.
- The Helm chart manages all four workloads, shared ingress, HPAs, PDBs, service accounts, and Key Vault CSI integration in the `banking` namespace.
- `statement-worker` reuses the `accounts-api` image and is differentiated through workload identity, deployment name, and `SERVICE_MODE=statement-worker`.
- Deploy workflow bootstraps ACR before the main infrastructure deployment.
- CI and deploy workflows tolerate empty application folders by skipping app image deployment when Dockerfiles are not present.

## Governance

- All meaningful changes require team consensus
- Document architectural decisions here
- Keep history focused on work, decisions focused on direction
