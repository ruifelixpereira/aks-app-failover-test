@description('Base resource naming prefix.')
param prefix string

@description('Deployment environment name.')
param envName string

@description('Azure region for the managed identities.')
param location string

@description('Common tags applied to identities.')
param tags object = {}

@description('Kubernetes namespace bound to these identities.')
param namespace string = 'banking'

@description('AKS OIDC issuer URL used by workload identity federation.')
param oidcIssuerUrl string

var workloads = [
  {
    name: 'frontend-web'
    serviceAccountName: 'frontend-web'
  }
  {
    name: 'accounts-api'
    serviceAccountName: 'accounts-api'
  }
  {
    name: 'cards-api'
    serviceAccountName: 'cards-api'
  }
  {
    name: 'statement-worker'
    serviceAccountName: 'statement-worker'
  }
]

resource identities 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' = [for workload in workloads: {
  name: '${prefix}-${envName}-${workload.name}-id'
  location: location
  tags: tags
}]

resource federatedCredentials 'Microsoft.ManagedIdentity/userAssignedIdentities/federatedIdentityCredentials@2023-01-31' = [for (workload, i) in workloads: {
  name: '${workload.name}-fic'
  parent: identities[i]
  properties: {
    audiences: [
      'api://AzureADTokenExchange'
    ]
    issuer: oidcIssuerUrl
    subject: 'system:serviceaccount:${namespace}:${workload.serviceAccountName}'
  }
}]

output frontendClientId string = identities[0].properties.clientId
output frontendPrincipalId string = identities[0].properties.principalId
output frontendResourceId string = identities[0].id
output accountsApiClientId string = identities[1].properties.clientId
output accountsApiPrincipalId string = identities[1].properties.principalId
output accountsApiResourceId string = identities[1].id
output cardsApiClientId string = identities[2].properties.clientId
output cardsApiPrincipalId string = identities[2].properties.principalId
output cardsApiResourceId string = identities[2].id
output statementWorkerClientId string = identities[3].properties.clientId
output statementWorkerPrincipalId string = identities[3].properties.principalId
output statementWorkerResourceId string = identities[3].id
