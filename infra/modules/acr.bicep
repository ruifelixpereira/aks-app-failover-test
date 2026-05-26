@description('Azure Container Registry name.')
param acrName string

@description('Azure region for the registry.')
param location string

@description('Common tags applied to the registry.')
param tags object = {}

@description('AKS kubelet principal ID that should receive AcrPull.')
param aksKubeletPrincipalId string = ''

var acrPullRoleDefinitionId = subscriptionResourceId('Microsoft.Authorization/roleDefinitions', '7f951dda-4ed3-4680-a7ca-43fe172d538d')

resource acr 'Microsoft.ContainerRegistry/registries@2023-07-01' = {
  name: acrName
  location: location
  tags: tags
  sku: {
    name: 'Standard'
  }
  properties: {
    adminUserEnabled: false
    publicNetworkAccess: 'Enabled'
  }
}

resource aksAcrPull 'Microsoft.Authorization/roleAssignments@2022-04-01' = if (!empty(aksKubeletPrincipalId)) {
  name: guid(acr.id, aksKubeletPrincipalId, acrPullRoleDefinitionId)
  scope: acr
  properties: {
    principalId: aksKubeletPrincipalId
    principalType: 'ServicePrincipal'
    roleDefinitionId: acrPullRoleDefinitionId
  }
}

output acrName string = acr.name
output acrId string = acr.id
output loginServer string = acr.properties.loginServer
