# Banking Application

A modern banking platform deployed on Azure Kubernetes Service (AKS) with separate frontend and backend services for accounts management, card management, and statement generation.

## Project Overview

This is a customer-facing banking platform with:

- **Frontend**: React + TypeScript single-page application (Vite) for customer interactions
- **Accounts API**: TypeScript/Express/Prisma service managing account movements, transactions, transfers, and statement generation
- **Cards API**: TypeScript/Express/Prisma service managing cards, card state, and card transactions
- **Statement Export**: Azure Blob Storage integration for generated statement files

All services run in the `banking` namespace on AKS with Azure SQL Database, Azure Key Vault, and Azure Container Registry support.

## Architecture

```
Internet
  ↓
AKS Ingress/Gateway
  ├─ /                → Frontend (React)
  ├─ /api/accounts    → Accounts API
  └─ /api/cards       → Cards API

Backend Services:
  • Accounts API      → banking-accounts-db, Key Vault, Storage Account
  • Cards API         → banking-cards-db, Key Vault
  • Statement Worker  → Async job processor (same image as Accounts API)
```

**Key Infrastructure:**
- **Azure Kubernetes Service (AKS)** — Hosts all workloads with system and user node pools
- **Azure SQL Database** — Separate logical databases per service (`banking-accounts-db`, `banking-cards-db`)
- **Azure Key Vault** — Secrets, connection strings, and configuration
- **Azure Storage Account** — Statement file exports
- **Azure Container Registry (ACR)** — Container image repository
- **Azure CNI Overlay + Cilium** — Networking with network policies for east-west traffic control
- **Workload Identity** — Pod authentication to Azure resources

## Project Structure

```
failover-app-test/
├── src/
│   ├── frontend/              # React + TypeScript (Vite)
│   │   ├── package.json
│   │   ├── src/
│   │   └── Dockerfile
│   ├── accounts-api/          # Accounts & Transactions API + Statement Worker
│   │   ├── package.json
│   │   ├── src/
│   │   │   ├── index.ts       # Web API entry
│   │   │   ├── worker.ts      # Statement worker entry
│   │   │   └── db/
│   │   └── Dockerfile
│   └── cards-api/             # Cards API
│       ├── package.json
│       ├── src/
│       └── Dockerfile
├── infra/
│   ├── main.bicep             # Root Bicep module
│   ├── modules/               # AKS, SQL, KeyVault, Storage, ACR, Monitoring
│   └── parameters/
│       ├── dev.bicepparam
│       └── prod.bicepparam
├── deploy/
│   └── helm/
│       └── banking-app/       # Kubernetes deployment chart
│           ├── Chart.yaml
│           ├── values.yaml
│           ├── values-dev.yaml
│           ├── values-prod.yaml
│           └── templates/
├── docs/
│   └── architecture.md        # Detailed architecture documentation
├── .github/
│   └── workflows/
│       ├── ci.yml             # PR validation (build + test)
│       ├── deploy.yml         # Full platform deployment
│       └── infra-deploy.yml   # Infrastructure-only deployment
└── README.md
```

## Prerequisites

- **Node.js** 20+
- **Docker** (for building images)
- **Azure CLI** (`az`) — For Azure resource management
- **kubectl** — Kubernetes command-line tool
- **Helm** 3+ — For Kubernetes deployments
- **GitHub CLI** (`gh`) — Optional, for managing CI/CD workflows
- **Azure Subscription** — With appropriate permissions for resource creation

## Infrastructure Deployment

### Using GitHub Actions (Automated)

1. **Infrastructure Only** (when pushing to `infra/` directory):
   ```bash
   # Automatically triggered on push to infra/** paths
   # Or manually dispatch: .github/workflows/infra-deploy.yml
   ```

2. **Select Environment** in workflow dispatch:
   - `dev` — Development environment
   - `prod` — Production environment

### Using Azure CLI (Manual)

Deploy infrastructure using Bicep parameter files:

```bash
# Set environment variables
export RESOURCE_GROUP_NAME="my-banking-rg"
export LOCATION="northeurope"
export NAME_PREFIX="banking"
export AZURE_SQL_ADMIN_PASSWORD="<your-secure-password>"

# Deploy dev environment
az deployment group create \
  --resource-group "$RESOURCE_GROUP_NAME" \
  --template-file infra/main.bicep \
  --parameters infra/parameters/dev.bicepparam \
  --parameters \
    prefix="$NAME_PREFIX" \
    sqlAdministratorPassword="$AZURE_SQL_ADMIN_PASSWORD"

# Deploy prod environment
az deployment group create \
  --resource-group "$RESOURCE_GROUP_NAME" \
  --template-file infra/main.bicep \
  --parameters infra/parameters/prod.bicepparam \
  --parameters \
    prefix="$NAME_PREFIX" \
    sqlAdministratorPassword="$AZURE_SQL_ADMIN_PASSWORD"
```

**Parameter Files:**
- `infra/parameters/dev.bicepparam` — Development environment configuration
- `infra/parameters/prod.bicepparam` — Production environment configuration (scaled for HA)

## Application Deployment

### Automatic Deployment (CI/CD)

Push to `main` branch automatically triggers `.github/workflows/deploy.yml`:
1. Builds Docker images for all services
2. Pushes images to Azure Container Registry (ACR)
3. Deploys Helm chart to AKS
4. Updates `banking` namespace with latest releases

### Manual Local Build

```bash
# Build frontend (Vite)
cd src/frontend
npm install
npm run build

# Build Accounts API
cd ../accounts-api
npm install
npm run build

# Build Cards API
cd ../cards-api
npm install
npm run build
```

### Helm Deployment

```bash
# Login to AKS cluster
az aks get-credentials \
  --resource-group "$RESOURCE_GROUP_NAME" \
  --name "banking-dev-aks"

# Deploy or upgrade release
helm upgrade --install banking-app deploy/helm/banking-app \
  --namespace banking \
  --create-namespace \
  --values deploy/helm/banking-app/values-dev.yaml

# For production
helm upgrade --install banking-app deploy/helm/banking-app \
  --namespace banking \
  --values deploy/helm/banking-app/values-prod.yaml
```

## Local Development

### Start Frontend (Vite dev server)

```bash
cd src/frontend
npm install
npm run dev
# Runs on http://localhost:5173
```

### Start Accounts API

```bash
cd src/accounts-api
npm install
npm run dev
# Runs on http://localhost:3000
```

**Accounts API also provides:**
```bash
npm run dev:worker    # Run statement worker in watch mode
```

### Start Cards API

```bash
cd src/cards-api
npm install
npm run dev
# Runs on http://localhost:3001
```

### Environment Setup

Services expect these environment variables or Key Vault secrets:
- `ACCOUNTS_SQL_CONNECTION_STRING` — Accounts database connection
- `CARDS_SQL_CONNECTION_STRING` — Cards database connection
- `STORAGE_CONNECTION_STRING` — Azure Blob Storage connection
- `STATEMENTS_CONTAINER_NAME` — Container name for statement exports
- `FRONTEND_API_BASE_URL` — API base URL (e.g., `http://localhost:3000`)

For local development, create `.env` files in each service directory or configure them via environment variables.

## CI/CD Pipelines

### `ci.yml` — Pull Request Validation

**Trigger:** `pull_request` to `main` branch or manual dispatch

**Steps:**
1. Checkout code
2. Setup Node.js 20
3. Build and validate each service (frontend, accounts-api, cards-api)
4. Run lint checks
5. Run tests (if configured)

**Services validated:**
- `src/frontend` — React/TypeScript app
- `src/accounts-api` — TypeScript API
- `src/cards-api` — TypeScript API

### `deploy.yml` — Full Platform Deployment

**Trigger:** `push` to `main` branch or manual dispatch with environment selection

**Steps:**
1. Validate artifacts (Dockerfiles, build configs)
2. Build Docker images for all services
3. Push images to Azure Container Registry
4. Deploy or update infrastructure (Bicep)
5. Deploy Kubernetes workloads via Helm
6. Update `banking` namespace in AKS

**Environment Selection:** Manual dispatch allows choosing `dev` or `prod`; automatic `push` deploys to `prod`.

### `infra-deploy.yml` — Infrastructure Only

**Trigger:** `push` to `infra/**` paths or manual dispatch with environment selection

**Steps:**
1. Validate Bicep templates
2. Preview infrastructure changes
3. Deploy Azure resources (AKS, SQL, Key Vault, Storage, ACR)
4. Does NOT deploy application workloads

**Use Case:** Infrastructure updates without redeploying application code.

## API Endpoints

### Accounts API (`/api/accounts`)

| Method | Endpoint | Purpose |
|--------|----------|---------|
| GET | `/api/accounts` | List customer accounts |
| GET | `/api/accounts/{accountId}` | Get account details |
| GET | `/api/accounts/{accountId}/transactions` | List account transactions |
| GET | `/api/accounts/{accountId}/balance` | Get current balance |
| POST | `/api/accounts/{accountId}/movements` | Record account movement |
| POST | `/api/accounts/{accountId}/transfers` | Transfer between accounts |
| POST | `/api/statements` | Request statement generation |
| GET | `/api/statements/{statementId}` | Check statement job status |
| GET | `/api/statements/{statementId}/download` | Download generated statement |

### Cards API (`/api/cards`)

| Method | Endpoint | Purpose |
|--------|----------|---------|
| GET | `/api/cards` | List customer cards |
| GET | `/api/cards/{cardId}` | Get card details |
| GET | `/api/cards/{cardId}/transactions` | List card transactions |
| GET | `/api/cards/{cardId}/limits` | Get card spending limits |
| POST | `/api/cards/{cardId}/block` | Block a card |
| POST | `/api/cards/{cardId}/unblock` | Unblock a card |

## Database Schema

### Accounts Database (`banking-accounts-db`)

- `accounts` — Deposit account records with balance tracking
- `transactions` — Account movements (credits, debits, transfers)

### Cards Database (`banking-cards-db`)

- `cards` — Card records with status and limits
- `card_transactions` — Card transaction history with merchant details

Both use Prisma ORM for schema management and migrations.

## Security & Compliance

- **Secrets Management**: Azure Key Vault with Workload Identity
- **Network Policies**: Cilium-enforced network segmentation
- **RBAC**: Role-based access control for Azure resources
- **Encryption**: TLS for all API communication
- **Database**: Azure SQL with managed authentication
- **Idempotency**: Financial endpoints support idempotency keys
- **Tracing**: Correlation IDs for request tracing

## Monitoring & Logs

All services integrate with:
- **Azure Monitor** — Logs and metrics
- **Log Analytics Workspace** — Centralized log storage
- **Application Insights** — Optional APM integration

Access logs via:
```bash
kubectl logs -n banking <pod-name>
kubectl describe pod -n banking <pod-name>
```

## Useful Commands

```bash
# Get AKS credentials
az aks get-credentials --resource-group $RESOURCE_GROUP_NAME --name $CLUSTER_NAME

# List Helm releases
helm list -n banking

# Check deployment status
kubectl get deployments -n banking
kubectl get services -n banking
kubectl get pods -n banking

# View pod logs
kubectl logs -n banking -f <pod-name>

# Scale a deployment
kubectl scale deployment <deployment-name> -n banking --replicas=3

# Restart a deployment
kubectl rollout restart deployment/<deployment-name> -n banking

# Port forward to a service
kubectl port-forward -n banking svc/frontend-web 5173:80
kubectl port-forward -n banking svc/accounts-api 3000:3000
```

## Troubleshooting

**Services not starting?**
- Check pod logs: `kubectl logs -n banking <pod-name>`
- Verify Workload Identity configuration
- Confirm Key Vault secrets are accessible
- Check network policies aren't blocking traffic

**Database connection errors?**
- Verify connection strings in Key Vault
- Check SQL firewall rules allow AKS pod IPs
- Confirm database exists and is accessible

**Image pull failures?**
- Verify ACR credentials in AKS
- Check image exists in ACR: `az acr repository list`
- Confirm AKS managed identity has pull permissions

## Documentation

- **Architecture Guide**: See `docs/architecture.md` for detailed system design, API contracts, and data models
- **Bicep Modules**: See `infra/modules/` for infrastructure-as-code definitions
- **Helm Chart**: See `deploy/helm/banking-app/` for Kubernetes deployment configuration

## Contributing

1. Create a feature branch from `main`
2. Make changes and commit
3. Push to GitHub
4. Create a pull request
5. GitHub Actions will validate your changes
6. Merge after approval

## License

[Add your license information here]

## Support

For issues or questions, contact the development team or open an issue in GitHub.
