# Privacy policy — Custodian approvals

*Effective 2026-11-30. Applies to the browser extension "Custodian approvals" (Chrome Web Store item
`ibejlooagmdadcgejfoglpcgagbfdejo`).*

**In one sentence:** the extension works on one page, its owner's own approvals page at
`approvals.home.marcobox.net`, and the only thing it sends anywhere is the owner's own approval (and the security
key's signature over it) to that same self-hosted server. Its developer runs no server and receives nothing.

## Who it is for

The extension works only with its owner's private, self-hosted approval server ("the custodian") and its approvals
page. It is not useful to anyone else, and it is distributed as an unlisted item.

## What the extension handles, and where it goes

- **The approvals page's pending requests.** On `approvals.home.marcobox.net` only, the extension reads the
  requests the page shows and compares them with the statements the custodian signed, to mark each one as
  verified or different. This stays in the browser; nothing it reads from the page is sent anywhere.
- **The custodian's signed statements.** The extension asks the page to fetch them from the custodian, then checks
  each one in the browser against the custodian's key built into the extension. It talks to no server itself: its
  own pages are not allowed to connect anywhere.
- **Your decision.** When you approve or refuse a request in the extension's window, what you chose there (approve
  or refuse, a lifetime, a note, a name for a new key) goes, through the approvals page, to **your own custodian**
  only.
- **Your security key's answer.** When you touch your key in the extension's window, the browser gives the extension
  the key's answer: its credential id and its signature over the request the window showed. The extension checks
  it, then sends it, through the approvals page, to **your own custodian** only. It never sees a PIN or a private
  key.

The extension keeps, in the browser's extension storage:

- the highest state counter the custodian has signed, so it can warn you when the custodian's state goes back;
- whether you turned the extension's tap off, and since when;
- which confirmation window is open (session storage, cleared when the browser closes).

Nothing else is stored.

The extension does **not**:

- run on, read or change any other website;
- hold a password, a sign-in token or any key: the approvals page uses your existing sign-in;
- send anything to its developer or to any third party, or connect to any server itself;
- collect analytics, telemetry, crash reports or usage data;
- run code from anywhere but its own package.

## Your control

- Approvals happen only when you press a button in the extension's window and touch your security key.
- The extension's popup shows whether its tap is on. You can turn it off from the confirmation window, and on again
  from the popup.
- Removing the extension removes everything it kept in the browser.

## Limited use

Data is used only for the extension's single purpose: verifying the custodian's signed statements on the owner's
approvals page and confirming an approval with the owner's security key. It is not sold, not transferred to third
parties, not used for advertising or creditworthiness, and not used for any purpose unrelated to that single
purpose.

## Changes and contact

Changes to this policy are published in this file, with its history in the repository that holds it.
