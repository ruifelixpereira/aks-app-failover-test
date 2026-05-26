# Dallas — History

## Key Decision (2026-05-26T11:28:44+01:00)
- Stack: Use TypeScript (not .NET) for backend APIs — User directive

## Learnings

- Project: Banking application backend APIs
- User: Rui
- APIs: (1) Accounts — movements, transactions, transfers; (2) Cards — list, card transactions, block/unblock
- Statement service: aggregates accounts + cards, exports to Azure Blob Storage
- Data: Azure SQL Database, secrets in Key Vault
