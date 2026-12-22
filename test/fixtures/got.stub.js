// oidc-provider only uses `got` for outbound HTTP (jwks_uri, request_uri, back-channel logout).
// The e2e tests never need it, and its ESM dependency tree does not load in Jest.
module.exports = () => {
  throw new Error('Outbound HTTP is not available in e2e tests');
};
