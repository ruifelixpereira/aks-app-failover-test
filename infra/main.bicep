targetScope = 'resourceGroup'

@description('Name prefix applied to every resource.')
param prefix string

@allowed([
  'dev'
  'prod'
])
@description('Deployment environment name.')
param envName string

@description('Azure region for the deployment.')
param location string = resourceGroup().location

@description('Kubernetes namespace for the banking workloads.')
param namespace string = 'banking'

@description('Common tags applied to all resources.')
param tags object = {}

@description('Optional AKS Kubernetes version. Leave empty to use the regional default.')
param kubernetesVersion string = ''

@description('External hostname used by the application ingress.')
param ingressHost string = ''

@description('Blob container used for generated statements.')
param statementContainerName string = 'statements'

@description('SQL administrator login for the logical SQL server.')
param sqlAdministratorLogin string = 'sqladminbanking'

@secure()
@description('SQL administrator password for the logical SQL server.')
param sqlAdministratorPassword string

@description('VM size for the AKS system node pool.')
param systemNodeVmSize string = envName == 'prod' ? 'Standard_D4ds_v5' : 'Standard_D4as_v5'

@description('Minimum node count for the AKS system node pool.')
param systemNodeMinCount int = envName == 'prod' ? 1 : 1

@description('Maximum node count for the AKS system node pool.')
param systemNodeMaxCount int = envName == 'prod' ? 3 : 2

@description('VM size for the AKS user node pool.')
param userNodeVmSize string = envName == 'prod' ? 'Standard_D4ds_v5' : 'Standard_D4as_v5'

@description('Minimum node count for the AKS user node pool.')
param userNodeMinCount int = envName == 'prod' ? 2 : 1

@description('Maximum node count for the AKS user node pool.')
param userNodeMaxCount int = envName == 'prod' ? 6 : 3

@description('Availability zones used by the AKS node pools.')
param zones array = [
  '1'
  '2'
  '3'
]

@description('Kubernetes service CIDR.')
param serviceCidr string = '10.2.0.0/24'

@description('Kubernetes DNS service IP inside the service CIDR.')
param dnsServiceIp string = '10.2.0.10'

@description('Kubernetes pod CIDR for Azure CNI Overlay.')
param podCidr string = '10.244.0.0/16'

@description('SKU name for Azure SQL databases.')
param databaseSkuName string = envName == 'prod' ? 'S1' : 'Basic'

@description('SKU tier for Azure SQL databases.')
param databaseSkuTier string = envName == 'prod' ? 'Standard' : 'Basic'

@description('SKU capacity for Azure SQL databases.')
param databaseSkuCapacity int = envName == 'prod' ? 20 : 5

@description('Maximum size in bytes for each Azure SQL database.')
param databaseMaxSizeBytes int = envName == 'prod' ? 53687091200 : 2147483648

@description('Whether Azure SQL databases should be zone redundant.')
param databaseZoneRedundant bool = envName == 'prod'

var baseName = '${toLower(prefix)}-${envName}'
var baseTags = union(tags, {
  environment: envName
  workload: 'banking'
  managedBy: 'bicep'
  namespace: namespace
})
var acrName = toLower(replace('${prefix}${envName}acr', '-', ''))
var storageAccountName = toLower(replace('${prefix}${envName}st', '-', ''))
var keyVaultName = toLower('${prefix}-${envName}-kv')
var sqlServerName = toLower('${prefix}-${envName}-sql')
var aksClusterName = '${baseName}-aks'
var logAnalyticsWorkspaceName = '${baseName}-law'
var frontendApiBaseUrl = empty(ingressHost) ? '/api' : 'https://${ingressHost}/api'

module monitoring './modules/monitoring.bicep' = {
  name: 'monitoring'
  params: {
    location: location
    tags: baseTags
    workspaceName: logAnalyticsWorkspaceName
  }
}

module aks './modules/aks.bicep' = {
  name: 'aks'
  params: {
    clusterName: aksClusterName
    dnsPrefix: replace(baseName, '-', '')
    location: location
    tags: baseTags
    kubernetesVersion: kubernetesVersion
    logAnalyticsWorkspaceResourceId: monitoring.outputs.workspaceResourceId
    systemNodeVmSize: systemNodeVmSize
    systemNodeMinCount: systemNodeMinCount
    systemNodeMaxCount: systemNodeMaxCount
    userNodeVmSize: userNodeVmSize
    userNodeMinCount: userNodeMinCount
    userNodeMaxCount: userNodeMaxCount
    zones: zones
    serviceCidr: serviceCidr
    dnsServiceIp: dnsServiceIp
    podCidr: podCidr
  }
}

module identity './modules/identity.bicep' = {
  name: 'identity'
  params: {
    prefix: prefix
    envName: envName
    location: location
    tags: baseTags
    namespace: namespace
    oidcIssuerUrl: aks.outputs.oidcIssuerUrl
  }
}

module storage './modules/storage.bicep' = {
  name: 'storage'
  params: {
    storageAccountName: storageAccountName
    containerName: statementContainerName
    location: location
    tags: baseTags
    blobContributorPrincipalIds: [
      identity.outputs.accountsApiPrincipalId
      identity.outputs.statementWorkerPrincipalId
    ]
  }
}

module sql './modules/sql.bicep' = {
  name: 'sql'
  params: {
    serverName: sqlServerName
    location: location
    tags: baseTags
    administratorLogin: sqlAdministratorLogin
    administratorPassword: sqlAdministratorPassword
    databaseSkuName: databaseSkuName
    databaseSkuTier: databaseSkuTier
    databaseSkuCapacity: databaseSkuCapacity
    maxSizeBytes: databaseMaxSizeBytes
    zoneRedundant: databaseZoneRedundant
  }
}

module acr './modules/acr.bicep' = {
  name: 'acr'
  params: {
    acrName: acrName
    location: location
    tags: baseTags
    aksKubeletPrincipalId: aks.outputs.kubeletPrincipalId
  }
}

resource deployedStorage 'Microsoft.Storage/storageAccounts@2023-05-01' existing = {
  name: storageAccountName
}

var storageAccountKey = deployedStorage.listKeys().keys[0].value
var storageConnectionString = 'DefaultEndpointsProtocol=https;AccountName=${storage.outputs.storageAccountName};AccountKey=${storageAccountKey};EndpointSuffix=${environment().suffixes.storage}'
var accountsSqlConnectionString = 'Server=tcp:${sql.outputs.serverFqdn},1433;Initial Catalog=banking-accounts-db;Persist Security Info=False;User ID=${sqlAdministratorLogin};Password=${sqlAdministratorPassword};MultipleActiveResultSets=False;Encrypt=True;TrustServerCertificate=False;Connection Timeout=30;'
var cardsSqlConnectionString = 'Server=tcp:${sql.outputs.serverFqdn},1433;Initial Catalog=banking-cards-db;Persist Security Info=False;User ID=${sqlAdministratorLogin};Password=${sqlAdministratorPassword};MultipleActiveResultSets=False;Encrypt=True;TrustServerCertificate=False;Connection Timeout=30;'

module keyVault './modules/keyvault.bicep' = {
  name: 'keyvault'
  params: {
    keyVaultName: keyVaultName
    location: location
    tags: baseTags
    tenantId: subscription().tenantId
    secretValues: {
      'accounts-sql-connection-string': accountsSqlConnectionString
      'cards-sql-connection-string': cardsSqlConnectionString
      'storage-account-key': storageAccountKey
      'storage-account-name': storage.outputs.storageAccountName
      'storage-connection-string': storageConnectionString
      'statements-container-name': statementContainerName
      'frontend-api-base-url': frontendApiBaseUrl
    }
    secretsUserPrincipalIds: [
      identity.outputs.frontendPrincipalId
      identity.outputs.accountsApiPrincipalId
      identity.outputs.cardsApiPrincipalId
      identity.outputs.statementWorkerPrincipalId
    ]
  }
}

output namespace string = namespace
output location string = location
output ingressHost string = ingressHost
output aksClusterName string = aks.outputs.clusterName
output aksClusterId string = aks.outputs.clusterId
output aksOidcIssuerUrl string = aks.outputs.oidcIssuerUrl
output aksNodeResourceGroup string = aks.outputs.nodeResourceGroup
output acrName string = acr.outputs.acrName
output acrLoginServer string = acr.outputs.loginServer
output keyVaultName string = keyVault.outputs.keyVaultName
output keyVaultUri string = keyVault.outputs.vaultUri
output storageAccountName string = storage.outputs.storageAccountName
output storageContainerName string = storage.outputs.containerName
output sqlServerName string = sql.outputs.serverName
output sqlServerFqdn string = sql.outputs.serverFqdn
output frontendIdentityClientId string = identity.outputs.frontendClientId
output accountsApiIdentityClientId string = identity.outputs.accountsApiClientId
output cardsApiIdentityClientId string = identity.outputs.cardsApiClientId
output statementWorkerIdentityClientId string = identity.outputs.statementWorkerClientId
