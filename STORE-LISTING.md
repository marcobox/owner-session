# Chrome Web Store listing — the texts, field by field

Kept here so a later release or a re-submission uses the same words. A privacy-relevant change updates
[PRIVACY.md](PRIVACY.md) and the dashboard's Privacy tab together.

## Package

`dist/owner-session-<version>.zip` from `python3 build.py --version <version>`.

## Store listing

**Description**

```text
Send to agents lends the login you already have on one website to your own self-hosted AI agents, for a lifetime you choose, and lets you take it back.

How it works
• Open a site you are signed in to and click the extension.
• Sign in to your own identity provider (OpenID Connect with PKCE; no password or secret is stored in the extension).
• Click "Send this site…". The extension asks for permission to read that ONE site's cookies, shows you their names (never their values), and sends them to your own server with the lifetime you pick (1 hour to 7 days, 24 hours by default). The permission is removed again straight after.
• "Sessions" lists what is lent and when each expires. "Revoke" destroys the stored copy at once; the extension reminds you that the session stays live at the site until you sign out there.

What it never does
• It never reads a site you did not choose at that moment, and keeps no standing access to any site.
• It never stores cookie values, never shows them, and never sends them anywhere but your own server.
• It refuses sites that are denied by your server's policy (banks, payment and identity providers, password managers, and more), and greys them out.

It works only with its owner's private, self-hosted server, and is not useful to anyone else.
```

- **Category**: Productivity → Tools. **Language**: English.
- **Icon**: `src/icons/icon128.png`. **Screenshots**: 1280×800, the popup's confirm step and its sessions list.
- **Homepage URL**: <https://github.com/marcobox/owner-session>
- **Support URL**: <https://github.com/marcobox/owner-session/issues>

## Privacy practices

**Single purpose**

```text
Lend the user's existing login on one chosen website to the user's own self-hosted agents for a limited time, and revoke it.
```

| Permission | Justification |
|---|---|
| `activeTab` | To read the address of the current tab when the user clicks the extension, so it knows which site the user wants to send. No other tab is read. |
| `cookies` | The extension's single purpose is to send the chosen site's login cookies to the user's own server. Cookies are read only for the site the user chose, only at the moment of sending, and their values are never stored or displayed. |
| `identity` | To sign the user in to their own identity provider (OpenID Connect authorization code with PKCE via chrome.identity.launchWebAuthFlow), so the user's server can verify that the request comes from its owner. |
| `storage` | To keep the short-lived (15-minute) sign-in token in chrome.storage.session, which is held in memory and cleared when the browser closes. Nothing is written to disk. |
| Host permissions | The fixed host is the user's own server, the only place the extension sends anything. The optional host permissions (`https://*/*`, `http://*/*`) are requested for exactly one site at the moment the user clicks "Send this site…", so the extension can read that site's cookies, and are removed again immediately after. |

- **Remote code**: No. Every script is in the package; the CSP allows only `'self'`.
- **Data usage**: *Authentication information* (cookie values are login credentials). Nothing else.
  Certify all three: not sold, not used for unrelated purposes, not used for creditworthiness.
- **Privacy policy URL**: <https://github.com/marcobox/owner-session/blob/main/PRIVACY.md>

## Distribution

Visibility **Private**; Account → **Trusted testers**: the owner's own Google account. All regions; free.

## Test instructions

```text
This extension works only with its developer's private, self-hosted server, which is not reachable from the internet, and it is distributed privately to the developer's own account (Private visibility, trusted testers). No test account can be provided: signing in requires the developer's own identity provider with multi-factor authentication. Without the server, the popup shows "Sign in", and signing in fails because the identity provider cannot be reached; no data is collected or sent anywhere in that state.
```
