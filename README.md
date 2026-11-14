# Send to agents — owner session

A Brave/Chrome (desktop) extension that lends the login you already have on **one** website to your own
self-hosted AI agents, for a lifetime you choose, and lets you take it back.

- **Send this site…** — asks for permission to read that one site's cookies, shows their names (never their
  values), and sends them to your own server with a lifetime (1 hour to 7 days, 24 hours by default). The
  permission is removed again straight after.
- **Sessions** — what is lent, and when each expires. **Revoke** destroys the stored copy at once; the session
  stays live at the site until you sign out there.
- Sign-in is your own identity provider (OpenID Connect, authorization code + PKCE through
  `chrome.identity.launchWebAuthFlow`). No secret is in the extension.

It works only with its owner's private server and identity provider (`src/config.js`), so it is published here
for transparency, not for general use. Privacy: [PRIVACY.md](PRIVACY.md).

## Build

```sh
python3 build.py --version 0.1.0   # dist/owner-session-0.1.0.zip — reproducible, standard library only
```

This repository is a public mirror of the extension's directory in the owner's private repository, which is
where changes, tests and issues of substance live.
