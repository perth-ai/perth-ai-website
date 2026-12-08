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
4. Open the preview URL from the **Preview link** comment on the PR (see
   below). Check the changed pages at phone and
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
Each preview has a stable branch URL, `<branch>-perth-ai-website.perthai-worker.workers.dev`
with the branch name lower-cased and `/` turned into `-`, and a deployment URL for each
build. Use the stable URL for ongoing review and the deployment URL (in the Cloudflare
build log) for an exact build.

## Preview link comment

Since 7 December 2026 Cloudflare has built every branch preview, but its PR comment
is mostly missing, sometimes hours late, and when it comes it may say "Preview URL
unavailable" and give only the deployment URL. Previews of merged PRs are also no
longer deleted. The **Preview link** workflow
(`.github/workflows/preview-link.yml`) covers the gap. On each PR from a branch in this
repository it posts the stable URL worked out by `scripts/preview-url.mjs`, waits for the
**Workers Builds** check on the latest commit, checks the URL answers, and updates the
comment to say whether the preview is ready. It uses only the GitHub token, never Cloudflare
credentials. Branch names too long for one DNS label get a hashed URL Cloudflare does not
document; for those the comment points at the Cloudflare build instead.

The workflow stands down, and removes its own comment, only on a PR where Cloudflare's
bot has posted the same stable URL. When Cloudflare's
comments are reliable again, delete the workflow, the script and its test. Previews of
merged branches may need deleting by hand in the dashboard until then.
The committed Wrangler lockfile is new enough for Worker Previews (requires
4.135.0 or later). Use `npm ci`, not an older global Wrangler installation.

Do not replace `wrangler preview` with `wrangler versions upload`: version URLs
use production resources. Do not use `wrangler deploy` for branch previews.

## Preview data

Previews do not inherit production bindings or secrets. Keep them separate from
the live D1 databases and never copy the production admin PIN or participant data.
Astro sessions are off (`session: false` in `astro.config.mjs`). With them on, the
Cloudflare adapter adds a `SESSION` KV binding with no namespace ID, and
`wrangler preview` rejects it, so every branch preview fails. Nothing on the site
uses sessions. If a feature ever needs them, create a separate test KV namespace
and put its ID under `previews.kv_namespaces` in `wrangler.jsonc`; never the
production one.

Previews have no D1 bindings, so the Quokka Run leaderboard and DDD kiosk APIs
fail on a preview. The pages still render. A working homepage does not verify
the game backend: test those APIs locally with `npm run dev`. To test them on a
preview, create empty test databases (for example `perth-ai-ddd-2026-preview` and
`perth-ai-quokka-run-preview`) and add them under `previews.d1_databases`. They
would be shared by every branch, so schema experiments need their own database.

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
`npx wrangler preview`. If the preview works but no link was posted, check the
Preview link workflow run on the PR. If Cloudflare's PR comment says "No Preview URL", check Domains
and the Wrangler version. Open the build log for failures before retrying.

References: [build branches](https://developers.cloudflare.com/workers/ci-cd/builds/build-branches/),
[preview configuration](https://developers.cloudflare.com/workers/previews/configuration/),
[resource isolation](https://developers.cloudflare.com/workers/previews/resources/).
