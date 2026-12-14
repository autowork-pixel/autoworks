// Public-data/AI credentials belong to the service. Private advertising accounts
// remain under each customer's workspace, even when the provider is the same.
export const OPERATOR_SCOPE = 'autoworks-operator';
export const OPERATOR_PROVIDERS = Object.freeze(['naver-searchad','naver-api-hub','naver-search','youtube','apify','openai','meta-adlibrary']);
export const isSharedProvider = provider => OPERATOR_PROVIDERS.includes(provider) && provider !== 'naver-searchad';
export function providerCredentialRef(database, workspace, provider, publicKeywords = false) {
  return isSharedProvider(provider) || publicKeywords
    ? database.doc(`operatorCredentials/${provider}`)
    : workspace.collection('providerCredentials').doc(provider);
}
export function credentialScope(envelope, workspaceId) {
  return envelope?.credentialScope === OPERATOR_SCOPE ? OPERATOR_SCOPE : workspaceId;
}
