# Perth AI website

The website for [Perth AI](https://lu.ma/perthai) — Western Australia's community for people
building with AI.

**Astro 7 + Tailwind 4**, deployed to **Cloudflare Workers**. Most pages are static;
the Quokka Run and DDD kiosk APIs use Cloudflare D1.

## Quick start

```bash
npm install
npm run dev
```

http://localhost:4321

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server with live reload |
| `npm run build` | Static build into `dist/` |
| `npm run preview` | Serve the built site locally |
| `npm run check` | Type-check the Astro components |

## Pages

| Route | Source |
| --- | --- |
| `/` | `src/pages/index.astro` — segments, events, summit, other events, team, partners |
| `/events` | Luma calendar, event formats, first-timer guide, cross-promoted events |
| `/about` | Mission, story, vision, values, team |
| `/get-involved` | Speaker call-out, event ideas, venue and support EoIs |
| `/sponsor` | Why sponsor, tiers, enquiry form |
| `/blog` + `/blog/<post>` | Markdown posts from `src/content/blog/` |

## Editing content

Nearly everything is a JSON or markdown file — no code required. Full map in
[CLAUDE.md](CLAUDE.md). The short version:

- **Community details, links, Luma** → `src/data/site.json`
- **Team, sponsors, partners, event types** → the matching file in `src/data/`
- **Mission, vision, values** → `src/data/about.json`
- **Blog posts** → drop a `.md` file into `src/content/blog/`
- **Colours and fonts** → the `@theme` block at the top of `src/styles/global.css`

## Deployment and maintenance

The production site is https://perthai.org. Cloudflare Workers Builds deploys the
main branch of perth-ai/perth-ai-website. The build command is npm run build;
Wrangler uses the generated Worker and assets configuration for deployment.
Node comes from .node-version. Use npm 10.9.2 for lockfile changes (see CLAUDE.md).

Luma and Brevo are configured in src/data/site.json. Enquiry and Slack invite
request forms use the existing Web3Forms inbox configured in src/data/forms.json.
Confirm receipt separately when changing a form provider; a build check cannot
verify delivery. Team, sponsors, partner links and summit details live in src/data/.

public/_headers sets security and cache rules. Search metadata and the sitemap are
finished by the build integration, including the hand-written summit pages.

### Search indexing and previews

The live site is https://perthai.org on Cloudflare Workers. Canonical URLs default to
that domain. Public production pages are indexable by default; a forgotten launch
flag must not leave the launched site invisible to Google.

| Build variable | Behaviour |
| --- | --- |
| SITE_URL | Overrides the canonical origin. Defaults to https://perthai.org. |
| ALLOW_INDEXING | Unset or true enables indexing on the production domain; false disables it. Other values also disable it. |
| WORKERS_CI_BRANCH / CF_PAGES_BRANCH | Branches other than main remain noindex, even with ALLOW_INDEXING=true. Cloudflare supplies these automatically. |

Set variables under **Workers & Pages → perth-ai-website → Settings → Build**.
Runtime variables in wrangler.jsonc do not change built HTML. Remove an old
ALLOW_INDEXING=false setting (or set it to true) and rebuild to launch indexing.
The Astro config resolves this policy in the build process and embeds the boolean
in page code. Do not read process.env from the layout: Cloudflare prerenders in
workerd, which does not inherit the build process's environment.
Local builds with a non-production SITE_URL and *.pages.dev / *.workers.dev builds
remain noindex. When deploying a preview outside Cloudflare Builds, set
ALLOW_INDEXING=false explicitly if reusing the production canonical origin.

The search-metadata integration scans the finished HTML, including the static
summit pages, generates /sitemap.xml and advertises it in /robots.txt. Thank-you,
404, kiosk and summit info-pack pages stay noindex and are excluded. Preview builds
also receive a global X-Robots-Tag header and an empty sitemap.

After deploying, check the live homepage has no noindex directive, then submit
https://perthai.org/sitemap.xml in Google Search Console and request indexing of
the homepage and summit page. Google controls when crawling and indexing happen.

Run the indexing regression checks with: node --test tests/search-metadata.test.mjs.

## Automation hooks

Two seams are built in for the autonomous updates in the spec:

- **`src/data/otherEvents.json`** — machine-writable list of AI events run by other groups around
  Perth. Point the existing Slack event scraper at this file and have it open a PR; past events
  drop off automatically at build time.
- **`src/data/*.json` generally** — all content is structured data, so an agent can propose changes
  as a normal PR that a human reviews, rather than editing markup.

## How we work on it

Ship / show / ask — see [CONTRIBUTING.md](CONTRIBUTING.md). Short version: content changes go
straight to `main`, new features get a PR and a review.
