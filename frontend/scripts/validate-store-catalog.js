#!/usr/bin/env node
// Validates src/data/storeCatalog.json — the /store page's single source of
// truth. Run: node frontend/scripts/validate-store-catalog.js [path]
// (path defaults to src/data/storeCatalog.json relative to frontend/).
//
// Fails (exit 1) on any of:
//   - a record with a missing/empty title
//   - a record with a missing/empty cover path
//   - a record with a missing or malformed Payhip URL (must be
//     https://payhip.com/b/<id>)
//   - duplicate slugs
//   - a slug that is not URL-safe (lowercase letters, digits, single
//     hyphens — it becomes the book's /store/<slug> path)
//   - a record with a missing/empty description_full (the book page's
//     copy — the book's own Payhip product description, verbatim)
//   - duplicate Payhip URLs
//   - a record with a missing, non-integer or non-positive pages count
//     (page counts are machine-counted from the PDF actually sold)
// Also sanity-checks author, price and currency so a half-filled record
// cannot reach the store page.

const fs = require('fs');
const path = require('path');

const catalogPath = process.argv[2]
  ? path.resolve(process.argv[2])
  : path.resolve(__dirname, '..', 'src', 'data', 'storeCatalog.json');

const PAYHIP_URL_RE = /^https:\/\/payhip\.com\/b\/[A-Za-z0-9]+$/;
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

let catalog;
try {
  catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
} catch (err) {
  console.error(`FAIL: cannot read/parse ${catalogPath}: ${err.message}`);
  process.exit(1);
}

if (!Array.isArray(catalog) || catalog.length === 0) {
  console.error('FAIL: catalog is not a non-empty array.');
  process.exit(1);
}

const errors = [];
const seenSlugs = new Map();
const seenUrls = new Map();

catalog.forEach((book, i) => {
  const where = `record #${i + 1}${book && book.slug ? ` (${book.slug})` : ''}`;
  if (!book || typeof book !== 'object') {
    errors.push(`${where}: not an object`);
    return;
  }
  if (!book.title || typeof book.title !== 'string' || !book.title.trim()) {
    errors.push(`${where}: missing title`);
  }
  if (!book.cover || typeof book.cover !== 'string' || !book.cover.trim()) {
    errors.push(`${where}: missing cover path`);
  }
  if (!book.payhipUrl || typeof book.payhipUrl !== 'string' || !PAYHIP_URL_RE.test(book.payhipUrl)) {
    errors.push(`${where}: missing or malformed Payhip URL (${book.payhipUrl || 'none'})`);
  }
  if (!book.author || typeof book.author !== 'string' || !book.author.trim()) {
    errors.push(`${where}: missing author`);
  }
  if (typeof book.price !== 'number' || !(book.price > 0)) {
    errors.push(`${where}: missing or invalid price (${book.price})`);
  }
  if (!Number.isInteger(book.pages) || !(book.pages > 0)) {
    errors.push(`${where}: missing or invalid pages (${book.pages})`);
  }
  if (!book.currency || typeof book.currency !== 'string' || !book.currency.trim()) {
    errors.push(`${where}: missing currency`);
  }
  if (!book.description_full || typeof book.description_full !== 'string' || !book.description_full.trim()) {
    errors.push(`${where}: missing or empty description_full`);
  }
  if (!book.slug || typeof book.slug !== 'string' || !book.slug.trim()) {
    errors.push(`${where}: missing slug`);
  } else if (!SLUG_RE.test(book.slug)) {
    errors.push(`${where}: slug "${book.slug}" is not URL-safe`);
  } else if (seenSlugs.has(book.slug)) {
    errors.push(`${where}: duplicate slug "${book.slug}" (also record #${seenSlugs.get(book.slug) + 1})`);
  } else {
    seenSlugs.set(book.slug, i);
  }
  if (book.payhipUrl) {
    if (seenUrls.has(book.payhipUrl)) {
      errors.push(`${where}: duplicate Payhip URL "${book.payhipUrl}" (also record #${seenUrls.get(book.payhipUrl) + 1})`);
    } else {
      seenUrls.set(book.payhipUrl, i);
    }
  }
});

if (errors.length > 0) {
  console.error(`FAIL: ${errors.length} problem(s) in ${catalogPath}:`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}

console.log(
  `PASS: ${catalog.length} records valid in ${path.relative(process.cwd(), catalogPath)} ` +
  `(${seenSlugs.size} unique slugs, ${seenUrls.size} unique Payhip URLs).`
);
