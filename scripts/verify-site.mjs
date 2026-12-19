#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const HTML_PAGES = [
  'index.html',
  'calculator.html',
  'limits-2026.html',
  'rovo-readiness.html',
  'security-questionnaire.html',
  'field-cleanup-guide.html',
  'dc-to-cloud-checklist.html',
  'compare.html',
  'cli.html',
  'partners.html',
  'privacy.html',
  'terms.html',
  'security.html',
  'sla.html',
  '404.html',
];

const EXPECTED_SITEMAP_URLS = [
  'https://beardfuellabs.com/',
  'https://beardfuellabs.com/calculator.html',
  'https://beardfuellabs.com/limits-2026.html',
  'https://beardfuellabs.com/rovo-readiness.html',
  'https://beardfuellabs.com/security-questionnaire.html',
  'https://beardfuellabs.com/field-cleanup-guide.html',
  'https://beardfuellabs.com/dc-to-cloud-checklist.html',
  'https://beardfuellabs.com/compare.html',
  'https://beardfuellabs.com/cli.html',
  'https://beardfuellabs.com/partners.html',
  'https://beardfuellabs.com/privacy.html',
  'https://beardfuellabs.com/terms.html',
  'https://beardfuellabs.com/security.html',
  'https://beardfuellabs.com/sla.html',
];

const errors = [];
const stats = {
  htmlPages: 0,
  inlineScriptsChecked: 0,
  jsonLdBlocksChecked: 0,
  relativeLinksChecked: 0,
  anchorsChecked: 0,
  sitemapUrls: 0,
};

function fail(msg) {
  errors.push(msg);
}

function readText(relPath) {
  const full = path.join(ROOT, relPath);
  if (!fs.existsSync(full)) {
    fail(`Missing required file: ${relPath}`);
    return null;
  }
  return fs.readFileSync(full, 'utf8');
}

function extractIds(html) {
  const ids = new Set();
  const re = /\bid\s*=\s*["']([^"']+)["']/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    ids.add(m[1]);
  }
  return ids;
}

// 1. Check required non-HTML files & entries
const favicon = readText('favicon.svg');
if (favicon && !favicon.includes('<svg')) {
  fail('favicon.svg does not appear to be a valid SVG');
}

const securityTxt = readText('.well-known/security.txt');
if (securityTxt) {
  for (const required of [
    'Contact: mailto:security@beardfuellabs.com',
    'Canonical: https://beardfuellabs.com/.well-known/security.txt',
    'Policy: https://beardfuellabs.com/security.html',
    'Preferred-Languages: en',
    'Expires: 2027-12-31T23:59:59.000Z',
  ]) {
    if (!securityTxt.includes(required)) {
      fail(`.well-known/security.txt missing required line: ${required}`);
    }
  }
}

const headersTxt = readText('_headers');
if (headersTxt) {
  for (const required of [
    'Strict-Transport-Security:',
    'max-age=31536000; includeSubDomains; preload',
    'Content-Security-Policy:',
    "default-src 'self'",
    "img-src 'self' data:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    'X-Content-Type-Options: nosniff',
    'X-Frame-Options: DENY',
    'Referrer-Policy: strict-origin-when-cross-origin',
    'Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()',
    '/assets/*',
    'Cache-Control: public, max-age=31536000, immutable',
  ]) {
    if (!headersTxt.includes(required)) {
      fail(`_headers missing required directive: ${required}`);
    }
  }
}

const redirectsTxt = readText('_redirects');
if (redirectsTxt) {
  const expectedRedirects = [
    ['/limits', '/limits-2026', '301'],
    ['/rovo', '/rovo-readiness', '301'],
    ['/sentinel', '/', '301'],
    ['/ciso', '/security-questionnaire', '301'],
    ['/fields', '/field-cleanup-guide', '301'],
    ['/migration', '/dc-to-cloud-checklist', '301'],
  ];
  const parsedRedirects = [];
  for (const rawLine of redirectsTxt.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    if (/^\/([a-z0-9-]+)\s+\/\1\.html\s+200\b/i.test(line)) {
      fail(`_redirects self-loop rewrite conflicts with Cloudflare Pages Pretty URLs: ${line}`);
    }
    const parts = line.split(/\s+/);
    parsedRedirects.push(parts);
  }
  if (parsedRedirects.length !== expectedRedirects.length) {
    fail(`_redirects expected exactly ${expectedRedirects.length} rules, found ${parsedRedirects.length}`);
  }
  for (const [from, to, code] of expectedRedirects) {
    const found = parsedRedirects.some((p) => p[0] === from && p[1] === to && p[2] === code);
    if (!found) {
      fail(`_redirects missing required redirect rule: ${from} ${to} ${code}`);
    }
  }
}

const robotsTxt = readText('robots.txt');
if (robotsTxt) {
  for (const required of [
    'User-agent: *',
    'Allow: /',
    'Sitemap: https://beardfuellabs.com/sitemap.xml',
  ]) {
    if (!robotsTxt.includes(required)) {
      fail(`robots.txt missing required directive: ${required}`);
    }
  }
}

// 2. Check no CNAME file (preview safety)
if (fs.existsSync(path.join(ROOT, 'CNAME'))) {
  fail('Unexpected CNAME file present; GitHub Pages preview must not set CNAME');
}

// 3. Validate sitemap.xml
const sitemap = readText('sitemap.xml');
if (sitemap) {
  if (!sitemap.startsWith('<?xml') || !sitemap.includes('<urlset') || !sitemap.includes('</urlset>')) {
    fail('sitemap.xml is malformed XML');
  }
  const locs = [...sitemap.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => m[1]);
  stats.sitemapUrls = locs.length;
  if (locs.length !== EXPECTED_SITEMAP_URLS.length) {
    fail(`sitemap.xml expected ${EXPECTED_SITEMAP_URLS.length} URLs, found ${locs.length}`);
  }
  const seen = new Set();
  for (const url of locs) {
    if (!url.startsWith('https://beardfuellabs.com/')) {
      fail(`sitemap.xml contains non-canonical URL: ${url}`);
    }
    if (url.includes('404.html')) {
      fail(`sitemap.xml must not include 404.html: ${url}`);
    }
    if (seen.has(url)) {
      fail(`sitemap.xml contains duplicate URL: ${url}`);
    }
    seen.add(url);
  }
  for (const expected of EXPECTED_SITEMAP_URLS) {
    if (!seen.has(expected)) {
      fail(`sitemap.xml missing expected URL: ${expected}`);
    }
  }
}

// 4. Validate CSS (no @import, no remote url(...))
const css = readText('styles.css');
if (css) {
  if (/@import\b/i.test(css)) {
    fail('styles.css contains forbidden @import rule');
  }
  for (const m of css.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/gi)) {
    const val = m[1].trim();
    if (/^(https?:)?\/\//i.test(val)) {
      fail(`styles.css contains forbidden remote url(): ${val}`);
    }
  }
}

// 5. Load all HTML pages and collect element IDs first
const htmlMap = new Map();
const idMap = new Map();
for (const page of HTML_PAGES) {
  const html = readText(page);
  if (html === null) continue;
  stats.htmlPages += 1;
  htmlMap.set(page, html);
  idMap.set(page, extractIds(html));
}

// 6. Inspect every HTML page
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'beardfuellabs-verify-'));
try {
  for (const [page, html] of htmlMap.entries()) {
    // 6a. favicon link
    if (!/<link\s+[^>]*rel=["']icon["'][^>]*href=["']\.\/favicon\.svg["'][^>]*>/i.test(html)) {
      fail(`${page}: missing <link rel="icon" href="./favicon.svg" type="image/svg+xml" />`);
    }

    // 6b. zero legacy URLs
    if (html.toLowerCase().includes('flg8tr.github.io/sentinel-forge-legal')) {
      fail(`${page}: contains forbidden legacy URL flg8tr.github.io/sentinel-forge-legal`);
    }

    // 6c. zero external scripts / stylesheets / remote imgs
    for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
      const attrs = m[1];
      const body = m[2];
      const srcMatch = attrs.match(/\bsrc\s*=\s*["']([^"']+)["']/i);
      const typeMatch = attrs.match(/\btype\s*=\s*["']([^"']+)["']/i);
      const scriptType = typeMatch ? typeMatch[1].trim().toLowerCase() : '';

      if (srcMatch) {
        const src = srcMatch[1].trim();
        if (/^(https?:)?\/\//i.test(src)) {
          fail(`${page}: forbidden external <script src="${src}">`);
        }
        continue;
      }

      if (scriptType === 'application/ld+json') {
        stats.jsonLdBlocksChecked += 1;
        try {
          const parsed = JSON.parse(body);
          const jsonStr = JSON.stringify(parsed);
          if (jsonStr.includes('flg8tr.github.io/sentinel-forge-legal')) {
            fail(`${page}: JSON-LD contains legacy URL`);
          }
        } catch (err) {
          fail(`${page}: invalid JSON-LD block: ${err.message}`);
        }
      } else if (body.trim().length > 0) {
        stats.inlineScriptsChecked += 1;
        const tmpFile = path.join(tmpDir, `${page.replace(/[^a-z0-9]/gi, '_')}_${stats.inlineScriptsChecked}.js`);
        fs.writeFileSync(tmpFile, body, 'utf8');
        try {
          execFileSync(process.execPath, ['--check', tmpFile], { stdio: 'pipe' });
        } catch (err) {
          fail(`${page}: inline <script> syntax error: ${err.stderr?.toString().trim() || err.message}`);
        }
      }
    }

    for (const m of html.matchAll(/<link\b([^>]+)>/gi)) {
      const attrs = m[1];
      const relMatch = attrs.match(/\brel\s*=\s*["']([^"']+)["']/i);
      const hrefMatch = attrs.match(/\bhref\s*=\s*["']([^"']+)["']/i);
      const rel = relMatch ? relMatch[1].trim().toLowerCase() : '';
      const href = hrefMatch ? hrefMatch[1].trim() : '';
      if (rel === 'stylesheet' && /^(https?:)?\/\//i.test(href)) {
        fail(`${page}: forbidden external stylesheet: ${href}`);
      }
      if ((rel === 'preconnect' || rel === 'dns-prefetch') && /^(https?:)?\/\//i.test(href)) {
        fail(`${page}: forbidden external preconnect/dns-prefetch: ${href}`);
      }
    }

    // 6d. Check all relative href/src attributes & #anchor references
    // Strip <script> and <pre><code> blocks so JS template strings/examples aren't parsed as DOM attributes
    const domHtml = html
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
      .replace(/<!--[\s\S]*?-->/g, '');

    for (const m of domHtml.matchAll(/\b(href|src)\s*=\s*["']([^"']+)["']/gi)) {
      const attr = m[1].toLowerCase();
      const rawUrl = m[2].trim();

      if (
        rawUrl === '' ||
        rawUrl.startsWith('mailto:') ||
        rawUrl.startsWith('tel:') ||
        rawUrl.startsWith('data:') ||
        rawUrl.startsWith('javascript:')
      ) {
        continue;
      }

      if (/^(https?:)?\/\//i.test(rawUrl)) {
        if (attr === 'src') {
          fail(`${page}: forbidden external src="${rawUrl}"`);
        }
        continue;
      }

      stats.relativeLinksChecked += 1;

      if (rawUrl.startsWith('#')) {
        stats.anchorsChecked += 1;
        const anchor = rawUrl.slice(1);
        if (!idMap.get(page)?.has(anchor)) {
          fail(`${page}: broken same-page anchor ${rawUrl}`);
        }
        continue;
      }

      const [filePart, hashPart] = rawUrl.split('#');
      const cleanPath = filePart.split('?')[0].replace(/^\.\//, '');
      const resolved = path.resolve(ROOT, cleanPath);

      if (!resolved.startsWith(ROOT)) {
        fail(`${page}: relative ${attr} escapes site root: ${rawUrl}`);
        continue;
      }

      if (!fs.existsSync(resolved)) {
        fail(`${page}: broken relative ${attr}="${rawUrl}"`);
        continue;
      }

      if (hashPart) {
        stats.anchorsChecked += 1;
        const targetRel = path.relative(ROOT, resolved).replace(/\\/g, '/');
        const targetIds = idMap.get(targetRel);
        if (targetIds && !targetIds.has(hashPart)) {
          fail(`${page}: broken cross-page anchor ${rawUrl} (missing #${hashPart} in ${targetRel})`);
        }
      }
    }
  }
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}

// 7. Report
if (errors.length > 0) {
  console.error(`VERIFICATION FAILED (${errors.length} error${errors.length === 1 ? '' : 's'}):`);
  for (const e of errors) {
    console.error(`  - ${e}`);
  }
  process.exit(1);
}

console.log('VERIFICATION PASSED (0 errors)');
console.log(
  `  HTML pages: ${stats.htmlPages}/${HTML_PAGES.length}` +
  ` | Sitemap URLs: ${stats.sitemapUrls}` +
  ` | Inline scripts checked: ${stats.inlineScriptsChecked}` +
  ` | JSON-LD blocks: ${stats.jsonLdBlocksChecked}` +
  ` | Relative links: ${stats.relativeLinksChecked}` +
  ` | Anchors: ${stats.anchorsChecked}`
);
