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
//
// When a sibling storeBundles.json exists (the /store page's Bundles
// section), it is validated too: every bundle needs a URL-safe slug and
// a Payhip URL that are unique across books AND bundles, a non-empty
// title and contents line, a positive price, a compareAt (the separate
// total) strictly above the price, a currency, a positive integer
// bookCount, and a coverImage under /images/store/ whose file exists in
// frontend/public/images/store/.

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

// --- Bundles (optional sibling file, validated when present) ---
const bundlesPath = path.join(path.dirname(catalogPath), 'storeBundles.json');
let bundleCount = 0;
if (fs.existsSync(bundlesPath)) {
  let bundles;
  try {
    bundles = JSON.parse(fs.readFileSync(bundlesPath, 'utf8'));
  } catch (err) {
    console.error(`FAIL: cannot read/parse ${bundlesPath}: ${err.message}`);
    process.exit(1);
  }
  if (!Array.isArray(bundles) || bundles.length === 0) {
    errors.push('storeBundles.json: not a non-empty array');
  } else {
    bundleCount = bundles.length;
    bundles.forEach((bundle, i) => {
      const where = `bundle #${i + 1}${bundle && bundle.slug ? ` (${bundle.slug})` : ''}`;
      if (!bundle || typeof bundle !== 'object') {
        errors.push(`${where}: not an object`);
        return;
      }
      if (!bundle.title || typeof bundle.title !== 'string' || !bundle.title.trim()) {
        errors.push(`${where}: missing title`);
      }
      if (!bundle.contents || typeof bundle.contents !== 'string' || !bundle.contents.trim()) {
        errors.push(`${where}: missing contents line`);
      }
      if (!bundle.coverImage || typeof bundle.coverImage !== 'string' || !bundle.coverImage.trim()) {
        errors.push(`${where}: missing coverImage`);
      } else if (!bundle.coverImage.startsWith('/images/store/')) {
        errors.push(`${where}: coverImage must live under /images/store/ (${bundle.coverImage})`);
      } else {
        const coverFile = path.join(
          path.resolve(path.dirname(catalogPath), '..', '..', 'public'),
          bundle.coverImage.replace(/^\//, '')
        );
        if (!fs.existsSync(coverFile)) {
          errors.push(`${where}: coverImage file not found in frontend/public (${bundle.coverImage})`);
        }
      }
      if (!bundle.payhipUrl || typeof bundle.payhipUrl !== 'string' || !PAYHIP_URL_RE.test(bundle.payhipUrl)) {
        errors.push(`${where}: missing or malformed Payhip URL (${bundle.payhipUrl || 'none'})`);
      } else if (seenUrls.has(bundle.payhipUrl)) {
        errors.push(`${where}: duplicate Payhip URL "${bundle.payhipUrl}" (also book record #${seenUrls.get(bundle.payhipUrl) + 1})`);
      } else {
        seenUrls.set(bundle.payhipUrl, catalog.length + i);
      }
      if (!bundle.slug || typeof bundle.slug !== 'string' || !bundle.slug.trim()) {
        errors.push(`${where}: missing slug`);
      } else if (!SLUG_RE.test(bundle.slug)) {
        errors.push(`${where}: slug "${bundle.slug}" is not URL-safe`);
      } else if (seenSlugs.has(bundle.slug)) {
        errors.push(`${where}: duplicate slug "${bundle.slug}" (also book record #${seenSlugs.get(bundle.slug) + 1})`);
      } else {
        seenSlugs.set(bundle.slug, catalog.length + i);
      }
      if (typeof bundle.price !== 'number' || !(bundle.price > 0)) {
        errors.push(`${where}: missing or invalid price (${bundle.price})`);
      }
      if (typeof bundle.compareAt !== 'number' || !(bundle.compareAt > bundle.price)) {
        errors.push(`${where}: compareAt (${bundle.compareAt}) must be a number above the price (${bundle.price})`);
      }
      if (!bundle.currency || typeof bundle.currency !== 'string' || !bundle.currency.trim()) {
        errors.push(`${where}: missing currency`);
      }
      if (!Number.isInteger(bundle.bookCount) || !(bundle.bookCount > 0)) {
        errors.push(`${where}: missing or invalid bookCount (${bundle.bookCount})`);
      }
    });
  }
}

if (errors.length > 0) {
  console.error(`FAIL: ${errors.length} problem(s) in ${catalogPath}:`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}

console.log(
  `PASS: ${catalog.length} records valid in ${path.relative(process.cwd(), catalogPath)} ` +
  `(${seenSlugs.size} unique slugs, ${seenUrls.size} unique Payhip URLs)` +
  (bundleCount ? `; ${bundleCount} bundles valid in storeBundles.json.` : '.')
);
