# Privacy policy — Custodian approvals

*Effective with version 0.2 (December 2026); the policy for 0.1.x was effective 2026-11-30. Applies to the browser
extension "Custodian approvals" (Chrome Web Store item `ibejlooagmdadcgejfoglpcgagbfdejo`).*

**In one sentence:** the extension talks to two servers only, both its owner's own and self-hosted: the approval
server ("the custodian", `approvals.home.marcobox.net`) and the owner's sign-in server (`authentik.home.marcobox.net`).
It sends them only the owner's sign-in and the owner's own approvals. Its developer runs no server and receives nothing.

## Who it is for

The extension works only with its owner's private, self-hosted approval server and its approvals page. It is not
useful to anyone else, and it is distributed as an unlisted item.

## What the extension handles, and where it goes

- **Your sign-in.** The extension signs in to your own sign-in server with its own window (the browser's standard
  sign-in flow) and receives a short-lived access token, valid for at most one hour. It keeps that token in the
  browser's session storage (memory, cleared when the browser closes), readable by the extension's own background
  worker and side panel only — never by a web page. It asks for no long-lived token and keeps none. It uses the token
  only to read from, and send your approvals to, your own approval server. Signing out in the side panel deletes it.
- **The custodian's signed statements.** The extension reads the pending requests, the certified security keys and
  the role descriptions from your own approval server, and checks each statement in the browser against the
  custodian's key built into the extension. It does so about once a minute while it can reach the server, to show
  the number of pending approvals on its icon. Only when the page's grant form names one of your saved keys, it also
  reads your signed list of saved and known keys (public keys and your names for them), once, to show that key and
  propose it; the list is not kept.
- **The approvals page's pending requests.** On `approvals.home.marcobox.net` only, the extension reads the
  requests the page shows and compares them with the statements the custodian signed, to mark each one as verified
  or different. When you press a decision on that page, it reads the choices you made in the page's form (approve or
  refuse, a lifetime, a note, a key name, namespaces, a role, a public key you pasted) to pre-fill its side panel.
  Nothing it reads from the page is sent anywhere until you confirm in the side panel.
- **Your decision.** When you approve or refuse a request, or start a grant, in the extension's side panel, what you
  chose there goes to **your own approval server** only.
- **Your security key's answer.** When you touch your key in the side panel, the browser gives the extension the
  key's answer: its credential id and its signature over the request the panel showed. The extension checks it,
  then sends it to **your own approval server** only. It never sees a PIN or a private key.

The extension keeps, in the browser's extension storage (none of it readable by a web page):

- the access token, its expiry and whether you have ever signed in (so it does not try to sign in silently before
  you have);
- the last verified number of pending approvals and when it was read, for the icon;
- the highest state counter the custodian has signed, so it can warn you when the custodian's state goes back;
- the custodian's signed list of role descriptions;
- the time of any tampering it detected (one hour, this session only);
- whether you turned the extension's tap off, and since when;
- the decision a page handed to the side panel, until you finish it (session storage).

Nothing else is stored.

The extension does **not**:

- run on, read or change any other website;
- hold a password, a long-lived token or any key;
- send anything to its developer or to any third party, or connect to any server but the two named above;
- collect analytics, telemetry, crash reports or usage data;
- run code from anywhere but its own package.

## Your control

- Approvals happen only when you press a button in the extension's side panel and touch your security key.
- The side panel shows whether you are signed in, and signs you out.
- The side panel shows whether the extension's tap is on, turns it off for one hour, and on again.
- Removing the extension removes everything it kept in the browser.

## Limited use

Data is used only for the extension's single purpose: verifying the custodian's signed statements for the owner's
approvals and confirming an approval with the owner's security key. It is not sold, not transferred to third
parties, not used for advertising or creditworthiness, and not used for any purpose unrelated to that single
purpose.

## Changes and contact

Changes to this policy are published in this file, with its history in the repository that holds it.
