@description('AKS cluster name.')
param clusterName string

@description('DNS prefix for the AKS cluster.')
param dnsPrefix string

@description('Azure region for the AKS cluster.')
param location string

@description('Common tags applied to the AKS cluster.')
param tags object = {}

@description('Optional Kubernetes version. Leave empty to use the Azure default.')
param kubernetesVersion string = ''

@description('Log Analytics workspace resource ID used by Container Insights.')
param logAnalyticsWorkspaceResourceId string

@description('VM size for the system node pool.')
param systemNodeVmSize string

@description('Minimum system node count.')
param systemNodeMinCount int

@description('Maximum system node count.')
param systemNodeMaxCount int

@description('VM size for the user node pool.')
param userNodeVmSize string

@description('Minimum user node count.')
param userNodeMinCount int

@description('Maximum user node count.')
param userNodeMaxCount int

@description('Availability zones applied to both node pools.')
param zones array = [
  '1'
  '2'
  '3'
]

@description('Service CIDR for Kubernetes services.')
param serviceCidr string

@description('DNS service IP for Kubernetes.')
param dnsServiceIp string

@description('Pod CIDR used by Azure CNI Overlay.')
param podCidr string

var agentPoolProfiles = [
  {
    name: 'system'
    mode: 'System'
    vmSize: systemNodeVmSize
    count: systemNodeMinCount
    enableAutoScaling: true
    minCount: systemNodeMinCount
    maxCount: systemNodeMaxCount
    type: 'VirtualMachineScaleSets'
    osType: 'Linux'
    osDiskSizeGB: 128
    maxPods: 110
    availabilityZones: zones
  }
  {
    name: 'bankingnp'
    mode: 'User'
    vmSize: userNodeVmSize
    count: userNodeMinCount
    enableAutoScaling: true
    minCount: userNodeMinCount
    maxCount: userNodeMaxCount
    type: 'VirtualMachineScaleSets'
    osType: 'Linux'
    osDiskSizeGB: 128
    maxPods: 110
    availabilityZones: zones
  }
]

var baseProperties = {
  dnsPrefix: dnsPrefix
  enableRBAC: true
  supportPlan: 'KubernetesOfficial'
  oidcIssuerProfile: {
    enabled: true
  }
  securityProfile: {
    workloadIdentity: {
      enabled: true
    }
    imageCleaner: {
      enabled: true
      intervalHours: 168
    }
  }
  agentPoolProfiles: agentPoolProfiles
  networkProfile: {
    networkPlugin: 'azure'
    networkPluginMode: 'overlay'
    networkDataplane: 'cilium'
    loadBalancerSku: 'standard'
    outboundType: 'loadBalancer'
    serviceCidr: serviceCidr
    dnsServiceIP: dnsServiceIp
    podCidr: podCidr
  }
  addonProfiles: {
    omsagent: {
      enabled: true
      config: {
        logAnalyticsWorkspaceResourceID: logAnalyticsWorkspaceResourceId
      }
    }
    azureKeyvaultSecretsProvider: {
      enabled: true
      config: {
        enableSecretRotation: 'true'
        rotationPollInterval: '2m'
      }
    }
  }
  autoUpgradeProfile: {
    upgradeChannel: 'stable'
    nodeOSUpgradeChannel: 'NodeImage'
  }
}

var clusterProperties = empty(kubernetesVersion) ? baseProperties : union(baseProperties, {
  kubernetesVersion: kubernetesVersion
})

resource aks 'Microsoft.ContainerService/managedClusters@2024-05-01' = {
  name: clusterName
  location: location
  tags: tags
  sku: {
    name: 'Base'
    tier: 'Standard'
  }
  identity: {
    type: 'SystemAssigned'
  }
  properties: clusterProperties
}

output clusterName string = aks.name
output clusterId string = aks.id
output fqdn string = aks.properties.fqdn
output kubeletPrincipalId string = aks.properties.identityProfile.kubeletidentity.objectId
output kubeletClientId string = aks.properties.identityProfile.kubeletidentity.clientId
output nodeResourceGroup string = aks.properties.nodeResourceGroup
output oidcIssuerUrl string = aks.properties.oidcIssuerProfile.issuerURL
