@description('Azure SQL logical server name.')
param serverName string

@description('Azure region for the SQL resources.')
param location string

@description('Common tags applied to SQL resources.')
param tags object = {}

@description('SQL administrator login name.')
param administratorLogin string

@secure()
@description('SQL administrator password.')
param administratorPassword string

@description('Azure SQL SKU name.')
param databaseSkuName string = 'S0'

@description('Azure SQL SKU tier.')
param databaseSkuTier string = 'Standard'

@description('Azure SQL SKU capacity.')
param databaseSkuCapacity int = 10

@description('Maximum size in bytes for each database.')
param maxSizeBytes int = 2147483648

@description('Whether databases are zone redundant.')
param zoneRedundant bool = false

resource sqlServer 'Microsoft.Sql/servers@2023-08-01-preview' = {
  name: serverName
  location: location
  tags: tags
  properties: {
    administratorLogin: administratorLogin
    administratorLoginPassword: administratorPassword
    version: '12.0'
    minimalTlsVersion: '1.2'
    publicNetworkAccess: 'Enabled'
  }
}

resource allowAzureServices 'Microsoft.Sql/servers/firewallRules@2023-08-01-preview' = {
  name: 'AllowAzureServices'
  parent: sqlServer
  properties: {
    startIpAddress: '0.0.0.0'
    endIpAddress: '0.0.0.0'
  }
}

resource accountsDb 'Microsoft.Sql/servers/databases@2023-08-01-preview' = {
  name: 'banking-accounts-db'
  parent: sqlServer
  location: location
  sku: {
    name: databaseSkuName
    tier: databaseSkuTier
    capacity: databaseSkuCapacity
  }
  properties: {
    maxSizeBytes: maxSizeBytes
    zoneRedundant: zoneRedundant
    readScale: 'Disabled'
    collation: 'SQL_Latin1_General_CP1_CI_AS'
  }
}

resource cardsDb 'Microsoft.Sql/servers/databases@2023-08-01-preview' = {
  name: 'banking-cards-db'
  parent: sqlServer
  location: location
  sku: {
    name: databaseSkuName
    tier: databaseSkuTier
    capacity: databaseSkuCapacity
  }
  properties: {
    maxSizeBytes: maxSizeBytes
    zoneRedundant: zoneRedundant
    readScale: 'Disabled'
    collation: 'SQL_Latin1_General_CP1_CI_AS'
  }
}

output serverName string = sqlServer.name
output serverId string = sqlServer.id
output serverFqdn string = sqlServer.properties.fullyQualifiedDomainName
output accountsDatabaseName string = accountsDb.name
output cardsDatabaseName string = cardsDb.name
