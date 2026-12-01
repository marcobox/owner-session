// Where the extension talks — the estate's own endpoints, nothing else (the manifest's CSP connect-src says the
// same, so no code in this bundle can fetch anywhere but the intake).
//
// clientId is a PUBLIC OIDC client's id (authentik application `owner-sessions`, kubi
// cluster/apps/authentik/blueprints/apps/owner-sessions.yaml): not a secret, and there is no secret anywhere in
// this bundle. Sign-in is authorization code + PKCE through chrome.identity.launchWebAuthFlow; the code is
// exchanged by the intake (images/fetch-broker/owner-intake/server.py explains why it cannot be exchanged from here).
export const CONFIG = Object.freeze({
  intake: "https://cookies.home.marcobox.net",
  authorizeUrl: "https://authentik.home.marcobox.net/application/o/authorize/",
  clientId: "mzph6pLb6QrDYUQd7Ze1XTMx1wWwIzu3AN7tjoIK",
  scope: "openid",
});
