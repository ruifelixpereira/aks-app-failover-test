using '../main.bicep'

param prefix = 'banking'
param envName = 'prod'
param location = 'northeurope'
param namespace = 'banking'
param ingressHost = 'banking.example.com'
param statementContainerName = 'statements'
param sqlAdministratorPassword = readEnvironmentVariable('AZURE_SQL_ADMIN_PASSWORD')
param systemNodeVmSize = 'Standard_D4ds_v5'
param systemNodeMinCount = 1
param systemNodeMaxCount = 3
param userNodeVmSize = 'Standard_D4ds_v5'
param userNodeMinCount = 2
param userNodeMaxCount = 6
param databaseSkuName = 'S1'
param databaseSkuTier = 'Standard'
param databaseSkuCapacity = 20
param databaseMaxSizeBytes = 53687091200
param databaseZoneRedundant = true
param tags = {
  environment: 'prod'
  workload: 'banking'
  owner: 'parker'
  costCenter: 'banking-platform'
}
