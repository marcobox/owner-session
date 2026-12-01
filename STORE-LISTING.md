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
• Click "Send this site…". The extension asks for permission to read that site's cookies, shows you their names (never their values), and sends them to your own server with the lifetime you pick (1 hour to 7 days, 24 hours by default). The permission is removed again straight after.
• If the site's login lives on another domain too (a login or single sign-on domain), the popup lists the other domains the page loads from; tick the ones the login needs and they are kept together with the site as one entry, one lifetime, revoked together. Each cookie is still used only for its own domain.
• "Several open tabs…" lends several sites in one go, each with its own lifetime.
• "Sessions" lists what is lent and when each expires. "Revoke" destroys the stored copy at once, and "Revoke all" destroys every one. After each, the extension reminds you that the session stays live at the site, with a "Sign out at <site>" link.

What it never does
• It never reads a site you did not choose at that moment, and keeps no standing access to any site or to your tabs.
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
Lend the user's existing login on websites the user chooses to the user's own self-hosted agents for a limited time, and revoke it.
```

| Permission | Justification |
|---|---|
| `activeTab` | To read the address of the current tab when the user clicks the extension, so it knows which site the user wants to send. No other tab is read this way. |
| `scripting` | Used only with `activeTab`, when the user opens the popup on a page: one function runs in that page and returns the host names the page loaded from, so the popup can offer the other domains its login may live on (a login or single sign-on domain) for the user to tick. It returns host names only — no page content, no cookies — and runs on no other page. |
| `cookies` | The extension's single purpose is to send the chosen site's login cookies to the user's own server. Cookies are read only for the site the user chose, only at the moment of sending, and their values are never stored or displayed. |
| `identity` | To sign the user in to their own identity provider (OpenID Connect authorization code with PKCE via chrome.identity.launchWebAuthFlow), so the user's server can verify that the request comes from its owner. |
| `storage` | To keep the short-lived (15-minute) sign-in token in chrome.storage.session, which is held in memory and cleared when the browser closes. Nothing is written to disk. |
| `tabs` (optional) | Requested only when the user clicks "Several open tabs…", to list the open tabs' addresses and titles so the user can tick the sites to lend (a title is shown in the popup, never sent); removed again as soon as the list is read. Never held otherwise. |
| Host permissions | The fixed host is the user's own server, the only place the extension sends anything. The optional host permissions (`https://*/*`, `http://*/*`) are requested at the moment the user clicks to send, for exactly the sites and domains the user ticked, so the extension can read their cookies, and are removed again immediately after. |

- **Remote code**: No. Every script is in the package; the CSP allows only `'self'`.
- **Data usage**: *Authentication information* (cookie values are login credentials). Nothing else.
  Certify all three: not sold, not used for unrelated purposes, not used for creditworthiness.
- **Privacy policy URL**: <https://github.com/marcobox/owner-session/blob/main/PRIVACY.md>

## Distribution

Visibility **Unlisted** (owner, 2026-11-18; was Private): Brave never updates a Private item, and the owner's browser is
Brave — wiki `entities/owner-session-vault.md`. All regions; free.

## Test instructions

```text
This extension works only with its developer's private, self-hosted server, which is not reachable from the internet, and it is distributed as an unlisted item for the developer's own use. No test account can be provided: signing in requires the developer's own identity provider with multi-factor authentication. Without the server, the popup shows "Sign in", and signing in fails because the identity provider cannot be reached; no data is collected or sent anywhere in that state.
```
