# Squad Team

> failover-app-test — Banking application on AKS

## Coordinator

| Name | Role | Notes |
|------|------|-------|
| Squad | Coordinator | Routes work, enforces handoffs and reviewer gates. |

## Members

| Name | Role | Scope | Emoji | Status |
|------|------|-------|-------|--------|
| Ripley | Lead/Architect | Architecture, AKS design, code review, decisions | 🏗️ | Active |
| Lambert | Frontend Dev | Web app UI, components, API integration | ⚛️ | Active |
| Dallas | Backend Dev | Account & Cards APIs, Azure SQL, services | 🔧 | Active |
| Parker | DevOps/Infra | Bicep, Helm, GitHub Actions, AKS config, ACR | ⚙️ | Active |
| Ash | Tester | Tests, quality, edge cases | 🧪 | Active |
| Scribe | Session Logger | Memory, decisions, session logs | 📋 | Active |
| Ralph | Work Monitor | Work queue, backlog, keep-alive | 🔄 | Active |

## Project Context

- **User:** Rui
- **Project:** failover-app-test
- **Created:** 2026-05-26
- **Stack:** Frontend (web app) + 2 Backend APIs (.NET/Node), Azure SQL Database, Azure Key Vault, Azure Storage Account, Azure Container Registry, AKS, Bicep, Helm, GitHub Actions
- **Description:** A banking application deployed on AKS with: (1) Accounts API — check movements, execute transactions/transfers, (2) Cards API — view cards, card transactions, block/unblock, (3) Frontend — customer-facing web app, (4) Statement generation — export account+cards position to Azure Storage blob. Full Azure infrastructure via Bicep, containerized deployment via Helm, CI/CD via GitHub Actions.
