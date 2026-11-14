# Privacy policy — Send to agents (owner session)

*Effective 2026-11-14. Applies to the browser extension "Send to agents — owner session" (source:
<https://github.com/marcobox/owner-session>).*

**In one sentence:** when you click **Send this site…**, the extension sends that one site's login cookies to
**your own self-hosted server**, for a lifetime you choose, and to nobody else. Its developer runs no server and
receives nothing.

## Who it is for

The extension works only with its owner's private, self-hosted server (configured in `src/config.js`) and its
owner's own identity provider. It is not useful to anyone else, and it is distributed privately.

## What the extension handles, and where it goes

When you click **Send this site…** for a site you choose:

- **That site's cookies** — names, values, domain, path, flags and expiry — are read at that moment and sent
  over HTTPS to your server, together with the site's domain, the lifetime you picked, and a device label
  naming the browser and operating system (for example "Brave on Linux"). Your server stores them for that
  lifetime and destroys them when it ends or when you revoke them.
- **The address of the current tab** is read when you open the extension, to know which site you mean.
- **A sign-in token** from your own identity provider (OpenID Connect, authorization code with PKCE) is kept
  in the browser's session storage, which is in memory only and cleared when the browser closes. It lasts 15
  minutes.

The extension does **not**:

- read any site's cookies until you click **Send this site…**, nor any site other than the one you chose;
- keep standing access to any site — the permission it asks for at the click is removed straight after;
- store, display or log cookie values — the popup shows cookie **names** only;
- run in the background, sync, or send anything without your click;
- collect analytics, telemetry, crash reports or usage data;
- send any data to its developer or to any third party.

## Your control

- **Sessions** lists what you have lent and when each expires. **Revoke** destroys the stored copy at once.
  Revoking does not sign you out of the site itself: sign out there to end that session.
- **Sign out** forgets the sign-in token. Removing the extension removes everything it kept in the browser.

## Limited use

Data is used only for the extension's single purpose — lending your login on a site you chose to your own
agents, for a limited time. It is not sold, not transferred to third parties, not used for advertising or
creditworthiness, and not used for any purpose unrelated to that single purpose.

## Changes and contact

Changes to this policy are published in this file, with its history in the repository. Questions: open an issue
at <https://github.com/marcobox/owner-session/issues>.
