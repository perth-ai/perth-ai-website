# Deployments and branch previews

The production Worker is `perth-ai-website`, connected to
`perth-ai/perth-ai-website`. `main` deploys to https://perthai.org.

## Day-to-day workflow

1. Start from the latest `origin/main` and create a feature branch.
2. Push to the connected repository and open a PR. Fork PRs run GitHub checks,
   but do not assume Cloudflare sees pushes to a different repository. A
   maintainer can push a reviewed fork commit to a branch in this repository.
3. Wait for **Site checks (production)**, **Site checks (preview)** and
   **Workers Builds: perth-ai-website** to pass.
4. Open the URL in Cloudflare's PR comment. Check the changed pages at phone and
   desktop widths. State any untested functionality in the PR.
5. Follow the review rules in CONTRIBUTING.md, then merge. Only `main` deploys
   to production. Confirm the Cloudflare production build succeeded and check
   the affected live pages.

The GitHub checks use no deployment credentials, including for fork PRs. They
install the lockfile with npm 10.9.2, check Astro types, run indexing regressions,
and build production and preview HTML. The preview test deliberately sets
ALLOW_INDEXING=true on a non-main branch to verify that the branch guard wins.
The final HTML check catches mistakes at the Cloudflare prerendering boundary.

## Cloudflare settings

In **Settings → Builds**, select the relevant tab:

| Setting | Production | Previews Base |
| --- | --- | --- |
| Branch | main | Preview branches enabled |
| Build command | npm run build | npm run build |
| Deploy / Preview command | npx wrangler deploy | npx wrangler preview |
| ALLOW_INDEXING | true | false |
| SITE_URL | https://perthai.org | Defaults to https://perthai.org |

Preview URLs on `*.perthai-worker.workers.dev` must be enabled under **Domains**.
Cloudflare posts the stable branch URL and individual deployment URL on the PR.
Use the stable URL for ongoing review and the deployment URL for an exact build.
The committed Wrangler lockfile is new enough for Worker Previews (requires
4.135.0 or later). Use `npm ci`, not an older global Wrangler installation.

Do not replace `wrangler preview` with `wrangler versions upload`: version URLs
use production resources. Do not use `wrangler deploy` for branch previews.

## Preview data

Previews do not inherit production bindings or secrets. Keep them separate from
the live D1 databases and never copy the production admin PIN or participant data.
The Astro adapter supplies Images and a `SESSION` KV binding, but preview uploads
require an explicit KV namespace ID. Add the separate test namespace ID under
`previews.kv_namespaces` in `wrangler.jsonc`; do not use the production namespace.
Database bindings likewise require explicit preview resources; without them
leaderboard APIs cannot be tested. A working homepage alone does not verify the
game backend.

Initial setup is incomplete as of 2 December 2026: branch builds are enabled, but
the first preview upload failed because `SESSION` had no namespace ID. Resource
creation is awaiting approval. The proposed test-only resources are
`perth-ai-website-preview-session` (KV), `perth-ai-ddd-2026-preview` (D1), and
`perth-ai-quokka-run-preview` (D1). Once approved, create empty resources, configure
their IDs under `previews`, push again, and verify the PR comment's URL plus the
two leaderboard APIs. These are shared preview resources, not per-branch databases;
schema experiments need their own database. Do not merge until the preview passes.

Preview HTML has noindex metadata, a global X-Robots-Tag header and an empty
sitemap. This prevents indexing; it is not access control. Do not put private
content in a public preview. Existing external forms still use their configured
inbox, so do not submit real preview sign-ups as part of routine visual testing.

## Production verification and scheduled builds

After an indexing change, check `/`, `/events/` and `/summit-2026/` return 200
without noindex, `/sitemap.xml` lists the public pages, and `/robots.txt` advertises
the sitemap. Thank-you, error, kiosk and info-pack pages remain excluded.

The scheduled workflow triggers the configured `CLOUDFLARE_DEPLOY_HOOK` once a
day at 03:00 Perth time. Git pushes use Cloudflare's Git integration, so the
scheduled workflow must not also trigger on push. A queued hook response is not
deployment success; inspect the resulting Cloudflare build if freshness matters.

If a preview is missing, check that the branch is in the connected repository,
preview builds are enabled, the Cloudflare check ran, and the Preview command is
`npx wrangler preview`. If its PR comment says "No Preview URL", check Domains
and the Wrangler version. Open the build log for failures before retrying.

References: [build branches](https://developers.cloudflare.com/workers/ci-cd/builds/build-branches/),
[preview configuration](https://developers.cloudflare.com/workers/previews/configuration/),
[resource isolation](https://developers.cloudflare.com/workers/previews/resources/).
