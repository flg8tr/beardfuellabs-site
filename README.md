# beardfuellabs.com — Beardfuel Labs Studio Site

Formal static studio website and Trust Center for **Beardfuel Labs** (*Autonomous Cloud Governance & Security Software Studio*), publisher of **Sentinel Governance & Hygiene Auditor** for Jira Cloud and the open-source [`sentinel-jira-check`](https://github.com/flg8tr/sentinel-jira-check) CLI (`v0.2.0`).

- **Zero external CDNs**
- **Zero third-party scripts, fonts, cookies, or trackers**
- **100% browser-local interactive calculator & remediation checklists**
- **RFC 9116 vulnerability disclosure** at `/.well-known/security.txt`

---

## 1. 3-Click Cloudflare Pages Deployment (`https://beardfuellabs.com`)

1. **Connect Repo:** In Cloudflare Dashboard → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**, select `flg8tr/beardfuellabs-site` (`main` branch).
2. **Build Settings:** Leave **Framework preset** as `None`, **Build command** empty, and **Build output directory** as `/` (repo root). Click **Save and Deploy** — Cloudflare automatically applies [`_headers`](./_headers), [`_redirects`](./_redirects), and [`404.html`](./404.html).
3. **Custom Domain:** Under the Pages project → **Custom domains** → **Set up a custom domain**, add `beardfuellabs.com` (and optionally `www.beardfuellabs.com` redirecting to the apex domain). SSL/TLS and HSTS are enabled automatically.

> **GitHub Pages Preview (no `CNAME`):** A staging preview is served at `https://flg8tr.github.io/beardfuellabs-site/` without a `CNAME` file so production DNS always stays cleanly owned by Cloudflare Pages.

---

## 2. Studio Email Routing Summary

Configure Cloudflare Email Routing (or your domain mail host) with the following 5 role addresses referenced across `index.html`, the Trust Center, `partners.html`, and `.well-known/security.txt`:

| Address | Purpose | Linked Pages |
|---|---|---|
| `hello@beardfuellabs.com` | General studio inquiries, press & roadmap feedback | `index.html`, all footers |
| `support@beardfuellabs.com` | Customer support (`< 24h` business-day first response) | `index.html`, `sla.html` |
| `security@beardfuellabs.com` | Vulnerability disclosures (RFC 9116) & InfoSec questionnaires | `index.html`, `security.html`, `privacy.html`, `.well-known/security.txt` |
| `partners@beardfuellabs.com` | Atlassian Solution Partner co-sell & NFR sandbox desk | `index.html`, `partners.html` |
| `legal@beardfuellabs.com` | Terms of Service, Privacy Policy & DPA confirmations | `index.html`, `privacy.html`, `terms.html` |

---

## 3. Zero-CDN & Site Verification

Run the automated verifier locally (requires Node.js 22+):

```bash
node scripts/verify-site.mjs
```

It validates:
- All **12 HTML pages** exist (`index.html`, `calculator.html`, `limits-2026.html`, `rovo-readiness.html`, `compare.html`, `cli.html`, `partners.html`, `privacy.html`, `terms.html`, `security.html`, `sla.html`, `404.html`), link `./favicon.svg`, and contain zero legacy `flg8tr.github.io/sentinel-forge-legal` URLs.
- `sitemap.xml` parses cleanly with exact **11 canonical URLs** under `https://beardfuellabs.com/` (excluding `404.html`).
- `.well-known/security.txt`, `_headers`, `_redirects`, and `robots.txt` exist and contain all required security/routing entries.
- Every inline `<script>` block passes `node --check` syntax validation and every `application/ld+json` block parses as valid JSON.
- All relative `href`/`src` links and same-page `#anchor` references resolve with `0` broken links.
- Zero external CDN scripts, stylesheets, CSS `@import` rules, or remote `url(...)` assets exist.

The same check runs automatically on every push and pull request to `main` via [`.github/workflows/verify-site.yml`](./.github/workflows/verify-site.yml).
