# odyscan.com

The Odyssey website. Static files in `public/`, served by Cloudflare Workers static assets.

- Push to `main` deploys production. Other branches get a preview URL on `workers.dev`.
- `public/_headers` sets `X-Robots-Tag: noindex` on all `workers.dev` hosts, so previews stay out of search results.
- Run locally: `npx wrangler dev`
