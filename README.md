# odyscan.com

The Odyssey website. Static files in `public/`, served by Cloudflare Workers static assets.

- Push to `main` deploys production. Other branches get a preview URL on `workers.dev`.
- `public/_headers` sets `X-Robots-Tag: noindex` on all `workers.dev` hosts, so previews stay out of search results.
- Run locally: `npx wrangler dev`

The landing page is static HTML, CSS and vanilla JS with no build step. It leads with `ody`, the open-source CLI; the Odyssey platform is a teaser at the bottom.

## The terminal demo

The demo replays real `ody` output. Each capture is a `<script type="text/plain">` block at the end of `public/index.html`:

- `data-tab`: which tab it belongs to (0 = discover, 1 = scan, 2 = report, 3 = handoff). A tab can have more than one block; they play in order.
- `data-cmd`: the command typed before the output.
- `data-wrap`: lets long lines wrap. Used for markdown output, not for tables.
- `data-more`: a grey closing line for output that was cut short, such as "… 462 more lines".

To refresh a capture, run the command and paste its output between the tags. Replace your local path with `/home/dev/code/demo-shop`. `ody report list` wraps its table at 80 columns when piped, so capture it from a terminal at least 115 columns wide.

The captures are from `ody` 0.1.0 on a sample repo with two manifests:

- `web/package.json`: `express ^4.22.3`, `request ^2.88.2`, `ua-parser-js ^1.0.41`, plus the `package-lock.json` from `npm install --package-lock-only`. Use caret ranges: exact versions count as frozen, and `ody scan` holds back their reports.
- `api/Shop.Api.csproj`: `AutoMapper 13.0.1` and `FluentAssertions 7.0.0`, with `RestorePackagesWithLockFile` on and `packages.lock.json` from `dotnet restore`. Without the lock file, `ody scan` ends with a warning.

## The forms

`public/subscribe.js` posts every `form[data-ml-form]` to MailerLite's embedded-form endpoint. The attribute holds the form ID. The account ID is at the top of the file. Field names (`fields[email]`, `fields[company]`, ...) must match the fields of the MailerLite form, and so must the options of the team-size list.

Keep reCAPTCHA off on both MailerLite forms: the page posts its own form and cannot pass it, so every sign-up fails with "reCAPTCHA failed".

`/#design-partner` opens the design-partner form on load, for links from docs and emails.
