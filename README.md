# Livable Properties

The website and private publishing console for **Livable Properties**, a full-service real
estate firm in Lagos, Nigeria — property sales, leasing, valuation, facility management and
property management.

- Live: **https://livableproperties.org** (legacy project URL redirects)
- Short brand domain: **livable.ng** — forwards to the canonical host (see [Domains and DNS](#domains-and-dns))
- Brand references: [@livableproperty on X](https://x.com/livableproperty), Instagram,
  LinkedIn and the firm's existing web presence.

## Why Astro and not Laravel

The brief asked whether Laravel should be used. The honest answer for this firm at this stage
is **no**, and the build reflects that:

- The site is content-led and changes a few times a week, not a booking engine. A static
  build is faster, cheaper (free hosting), and has no server or database to patch.
- The "invisible admin" works without a backend: it edits JSON files in this repository
  through the GitHub API with a write-scoped token that lives only in the editor's browser.
  Every change is versioned, auditable and revertible.
- There is no user login, no payment, no personal data storage on the server. A Laravel
  app would add a database, auth, hosting and an attack surface to solve none of that.
- If the firm later needs a CRM, tenant portal or online payments, Laravel can sit behind
  this front end or replace the admin without redesigning the public site. The content model
  (plain JSON) is deliberately portable.

## Stack

- [Astro 7](https://astro.build) — static site generation, zero JS by default
- Content in `src/data/*.json` (listings, services, testimonials, notes, site settings)
- Self-hosted variable fonts (Fraunces + Inter via Fontsource)
- `@astrojs/sitemap`, PWA manifest and icons, hand-built SVG icon set
- GitHub Pages + GitHub Actions for build and deploy
- MIT licensed code (brand, copy and photography are not covered by the licence)

## Local development

```bash
npm install
npm run dev       # http://localhost:4321/
npm run build     # static output in dist/
npm run preview
```

Optional asset scripts:

```bash
npm run icons           # regenerate PWA icons from the SVG mark
node scripts/build-assets.mjs   # re-encode source photography (needs vibe_images/)
```

## The private console (`/admin`)

The console is intentionally **not linked anywhere** on the public site, is excluded from the
sitemap, marked `noindex, nofollow`, and disallowed in `robots.txt`. It is a static page: the
real gate is GitHub repository write access.

### One-time setup

1. Create a **fine-grained personal access token** on GitHub:
   - Settings → Developer settings → Personal access tokens → Fine-grained tokens
   - Repository access: **Only select repositories** → `iBAloFA/livableproperties`
   - Permissions: **Contents → Read and write** (Metadata stays read-only)
   - Expiry: 30–90 days
2. Open `/admin` on the deployed site (or locally), paste the token, unlock.
3. Optionally tick **Keep the token on this device** (localStorage). Without it, the token is
   kept only for the browser session.
4. Revoke or rotate the token on GitHub at any time; the console stops working immediately.

### What it edits

| Tab           | File                       | What you can do                                   |
| ------------- | -------------------------- | ------------------------------------------------- |
| Listings      | `src/data/listings.json`   | Create, edit, publish/draft, delete, reorder data |
| Notes         | `src/data/insights.json`   | Write market notes with headings and images       |
| Services      | `src/data/services.json`   | Service copy, icon and bullet points              |
| Testimonials  | `src/data/testimonials.json` | Client quotes (section hides itself while empty) |
| Site settings | `src/data/site.json`       | Brand copy, phones, hero, announcement (raw JSON) |
| Media         | `public/uploads/`          | Upload, download, copy path, delete images/PDF/MP4 (≤20 MB) |

Every save is a commit to `main`. GitHub Actions builds and deploys in about a minute; the
Overview tab links to the latest run. Saves use the file's latest `sha`, so if someone edits
the same file elsewhere, the console tells you to reload rather than overwrite silently.

### Security notes

- No secret is stored in this repository. The token lives in the editor's browser and is sent
  only to `api.github.com`.
- Anyone who discovers `/admin` can see the interface but cannot write without a valid token.
  The page is `noindex` and blocked in `robots.txt`, but that is obscurity, not security —
  repository permission is the security boundary.
- The console page ships a Content-Security-Policy that allows scripts only from this
  origin, network calls only to this origin and `api.github.com`, and images from
  `raw.githubusercontent.com` (media thumbnails). Inline scripts and event handlers are
  blocked, so an injected handler cannot exfiltrate the token.
- The console refuses to initialise inside an iframe. GitHub Pages cannot send
  `frame-ancestors` or `X-Frame-Options`, so for a hard guarantee put Cloudflare Access
  in front of `/admin` (or any proxy that can inject headers).
- To publish without the console at all, run the deploy workflow manually
  (**Actions → Deploy to GitHub Pages → Run workflow**) with **strip_admin** ticked; the
  published artifact then omits `/admin`. Normal pushes keep it available.
- For a second layer, put Cloudflare Access (or similar) in front of the domain, or move the
  console to a private deployment.
- Use a dedicated token per editor, with a short expiry, and revoke it when someone leaves.

## Deploying

The workflow at `.github/workflows/deploy.yml` builds on every push to `main` and deploys to
GitHub Pages.

1. Push this repository to GitHub (`iBAloFA/livableproperties`).
2. In the repository: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
   This must be done manually — the workflow cannot enable Pages for this account.
3. Run the workflow (push or **Actions → Deploy to GitHub Pages → Run workflow**).
4. Site URL: `https://livableproperties.org/`.

## Domains and DNS

Two names are registered at WhoGoHost: `livableproperties.org` (canonical) and
`livable.ng` (short local name). The build in this branch already targets the canonical
origin — `public/CNAME`, `astro.config.mjs`, `src/data/admin.json`, `public/robots.txt`
and `package.json` all say `livableproperties.org`.

### 1. Canonical host — livableproperties.org

At WhoGoHost DNS for `livableproperties.org`:

| Type  | Name | Value |
| ----- | ---- | ----- |
| A     | @    | 185.199.108.153 · 185.199.109.153 · 185.199.110.153 · 185.199.111.153 |
| AAAA  | @    | 2606:50c0:8000::153 · 2606:50c0:8001::153 · 2606:50c0:8002::153 · 2606:50c0:8003::153 |
| CNAME | www  | `ibalofa.github.io` |

Then in GitHub: **Settings → Pages → Custom domain** → `livableproperties.org` → Save.
Tick **Enforce HTTPS** once the certificate is issued. The committed `public/CNAME` keeps
the setting in place on every deploy.

### 2. Short name — livable.ng (301 forward)

WhoGoHost supports domain forwarding from the panel: open the domain's management page,
choose **Domain Forwarding / Redirect**, and forward `livable.ng` and `www.livable.ng`
to `https://livableproperties.org` with **301 (permanent)**. Do not add A records for
`.ng` if forwarding is on. No code change is needed for `.ng` — the forward happens at
the edge, before the request reaches GitHub Pages.

### 3. Console tokens after the move

Browser storage is scoped per origin, so a token saved under the old URL does not carry
over. Editors click **Lock** on the old origin before the cutover, then paste the token
once on `livableproperties.org`. Nothing server-side changes — the token still talks only
to `api.github.com`.

### 4. Merge gate

Do **not** merge this branch into `main` until both steps above are done and
`nslookup livableproperties.org` resolves. Merging early swaps the build to the domain
root while DNS still points nowhere, which takes the site down.

## Structure

```
src/
  data/            site.json, listings.json, services.json, testimonials.json,
                   insights.json, admin.json
  layouts/         Base.astro (head, theme boot, header/footer, site scripts)
  components/      Header, Footer, ListingCard, SearchPanel, EnquiryForm, CtaBand, …
  lib/site.js      helpers: href/asset, filtering, money, dates, WhatsApp links
  pages/
    index.astro            homepage
    listings/…             index (client filtering/sorting) + detail (gallery, enquiry)
    services.astro         five service lines + process
    about.astro            story, values, team
    insights/…             notes index + article pages
    contact.astro          enquiry form, contact details, FAQ
    legal/…                privacy, terms
    404.astro
    admin/index.astro      private console (noindex, no sitemap entry)
  scripts/admin.js         console logic: GitHub API, editors, media uploads
  styles/                  global design system + admin console styles
public/
  uploads/         photography and media referenced by the JSON
  icons/           PWA icons
  favicon.svg, manifest.webmanifest, robots.txt
```

## Content model highlights

- **Listing**: `slug`, `title`, `purpose[]` (`sale`/`rent`/`shortlet`), `type`, `location.area`,
  `price` + `priceSuffix`, optional `rentPrice`, `beds`, `baths`, `landSqm`, `titleDoc`,
  `description`, `features[]`, `images[]`, `featured`, `published`, `date`, `mapQuery`, `agent`.
- **Insight**: `slug`, `title`, `category`, `excerpt`, `cover`, `date`, `author`, `body`
  (`## ` starts a subheading; blank lines separate paragraphs), `published`.
- **Site**: brand and contact details, `announcement`, `hero`, stats, testimonial quote, SEO.

## Imagery

Photographs of the Ikeja GRA detached house and the Maryland block are property records used
in the listing pages. The terrace, Magodo flat, hero, about and editorial images are
**illustrative** and should be replaced with the firm's own photography — ideally through the
console's Media tab before launch — so that every listing shows the actual property.

## Licence

Code is released under the [MIT License](LICENSE). The Livable Properties name, logo, written
content and photography remain the property of Livable Properties and are not licensed for
reuse by the MIT licence.
