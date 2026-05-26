using '../main.bicep'

param prefix = 'banking'
param envName = 'dev'
param location = 'northeurope'
param namespace = 'banking'
param ingressHost = 'banking-dev.example.com'
param statementContainerName = 'statements'
param sqlAdministratorPassword = readEnvironmentVariable('AZURE_SQL_ADMIN_PASSWORD')
param systemNodeVmSize = 'Standard_D4as_v5'
param systemNodeMinCount = 1
param systemNodeMaxCount = 2
param userNodeVmSize = 'Standard_D4as_v5'
param userNodeMinCount = 1
param userNodeMaxCount = 3
param databaseSkuName = 'Basic'
param databaseSkuTier = 'Basic'
param databaseSkuCapacity = 5
param databaseMaxSizeBytes = 2147483648
param databaseZoneRedundant = false
param tags = {
  environment: 'dev'
  workload: 'banking'
  owner: 'parker'
  costCenter: 'banking-platform'
}
