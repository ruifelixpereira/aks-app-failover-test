@description('Azure Key Vault name.')
param keyVaultName string

@description('Azure region for the Key Vault.')
param location string

@description('Azure tenant ID for the Key Vault.')
param tenantId string

@description('Common tags applied to the Key Vault.')
param tags object = {}

@secure()
@description('Key Vault secret name/value pairs to create.')
param secretValues object = {}

@description('Principal IDs that should receive Key Vault Secrets User on the vault.')
param secretsUserPrincipalIds array = []

var keyVaultSecretsUserRoleDefinitionId = subscriptionResourceId('Microsoft.Authorization/roleDefinitions', '4633458b-17de-408a-b874-0445c86b69e6')

resource keyVault 'Microsoft.KeyVault/vaults@2023-07-01' = {
  name: keyVaultName
  location: location
  tags: tags
  properties: {
    tenantId: tenantId
    sku: {
      family: 'A'
      name: 'standard'
    }
    enableRbacAuthorization: true
    enablePurgeProtection: true
    enabledForTemplateDeployment: true
    publicNetworkAccess: 'Enabled'
    softDeleteRetentionInDays: 90
  }
}

resource secrets 'Microsoft.KeyVault/vaults/secrets@2023-07-01' = [for secret in items(secretValues): {
  name: secret.key
  parent: keyVault
  properties: {
    value: string(secret.value)
  }
}]

resource vaultSecretReaders 'Microsoft.Authorization/roleAssignments@2022-04-01' = [for principalId in secretsUserPrincipalIds: {
  name: guid(keyVault.id, principalId, keyVaultSecretsUserRoleDefinitionId)
  scope: keyVault
  properties: {
    principalId: principalId
    principalType: 'ServicePrincipal'
    roleDefinitionId: keyVaultSecretsUserRoleDefinitionId
  }
}]

output keyVaultName string = keyVault.name
output keyVaultId string = keyVault.id
output vaultUri string = keyVault.properties.vaultUri
