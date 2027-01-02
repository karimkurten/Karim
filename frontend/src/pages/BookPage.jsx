import React, { useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Header from '../components/Header';
import SEO, { personSchema, buildBreadcrumb, buildFAQSchema } from '../components/SEO';
import { trackEvent } from '../components/pm-jobs/BookPromoBanner';
import { BookCard, BundleCard, bundleMembers } from './StorePage';
import NotFound from './NotFound';
import catalog from '../data/storeCatalog.json';
import bundles from '../data/storeBundles.json';
import bookExtras from '../data/bookExtras.json';

// A single book's page in the store (/store/<slug>) — redesigned
// 2027-01-01 (owner-approved preview first; built on the
// store-redesign-2027 branch). One template for all 71 books:
// breadcrumb + Back to store; a large 3D book the visitor can drag to
// turn (front, spine, plain navy back); category, title, a
// one-sentence promise, price and a large Buy Now; then the problem
// the book helps with, what you will learn, who it's for, what's
// inside (only where the book's own text states it), the rest of the
// book's description, about the author, FAQ, related books, the
// bundle(s) containing the book, and a final Buy Now block. On mobile
// a sticky bar keeps the price and Buy Now on screen.
//
// Sections with no source data are HIDDEN, never placeholdered:
// refund/download terms (awaiting the owner's wording) and reviews
// (none exist). Who it isn't for, the table of contents, the sample
// pages and what's included come from `bookExtras.json` — each book's
// own production manuscript, extracted verbatim (2027-01-01); a
// section renders only where that book's extras entry carries it.
//
// All other copy comes from the catalog record: `description_full`
// is the book's own Payhip product description, copied verbatim
// (checked by scripts/validate-store-catalog.js). No text is written
// by hand here.

const SITE_URL = 'https://www.karimchaouki.com';

// Approved short author bio (KDP author-bio draft, approved 2026-12-23;
// no employer names). Mirrored in scripts/prerender-blog.js — keep in sync.
const AUTHOR_BIO =
  'Karim Chaouki is a Toronto-based implementation manager with more than twenty years in financial services and enterprise delivery. Bilingual in English and French, he leads client onboarding, system implementations, and go-live programmes. He holds an MBA in Finance and the PMP, PMI-RMP, CSM, and FIS credentials, and writes practical guides for project and delivery professionals.';

// Offers for the Book schema: the store's own Payhip offer first (price
// from the catalog record), then Amazon offers for the editions actually
// live on Amazon (catalog `amazon` field, ASINs verified against Karim's
// KDP bookshelf 2026-12-31). An Amazon price is emitted only where it was
// verified — where the bookshelf and the store records disagreed, the
// price is omitted rather than guessed. Mirrors buildBookSchema in
// scripts/prerender-blog.js. No review/rating fields: there are no
// evidenced reviews.
const buildOffers = (book) => {
  const offers = [
    {
      '@type': 'Offer',
      url: book.payhipUrl,
      price: book.price.toFixed(2),
      priceCurrency: book.currency,
      availability: 'https://schema.org/InStock',
    },
  ];
  if (book.amazon && typeof book.amazon === 'object') {
    const editions = [
      ['kindleAsin', 'kindlePrice'],
      ['paperbackAsin', 'paperbackPrice'],
    ];
    editions.forEach(([asinKey, priceKey]) => {
      const asin = book.amazon[asinKey];
      if (!asin) return;
      const offer = {
        '@type': 'Offer',
        url: `https://www.amazon.com/dp/${asin}`,
        priceCurrency: 'USD',
        availability: 'https://schema.org/InStock',
      };
      if (typeof book.amazon[priceKey] === 'number') {
        offer.price = book.amazon[priceKey].toFixed(2);
      }
      offers.push(offer);
    });
  }
  return offers;
};

// Meta description: the record's own description text, cut at a word
// boundary near 155 characters. Words are only ever removed, never added.
const metaDescription = (text) => {
  const t = String(text || '').replace(/\s+/g, ' ').trim();
  if (t.length <= 155) return t;
  const cut = t.slice(0, 155);
  const lastSpace = cut.lastIndexOf(' ');
  return (lastSpace > 60 ? cut.slice(0, lastSpace) : cut).trim();
};

const firstSentence = (text) => {
  const t = String(text || '').replace(/\s+/g, ' ').trim();
  const m = t.match(/^.*?[.!?](?=\s|$)/);
  return m ? m[0] : t;
};

// Split description_full into blocks. Portfolio records open with a
// title / subtitle / byline header block — that block is the book's own
// title page data, not body copy, so it is dropped from the body flow.
const bodyBlocks = (book) => {
  const raw = String(book.description_full || book.description || '');
  let blocks = raw
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (blocks.length > 0) {
    const first = blocks[0];
    const firstLine = first.split('\n')[0].trim();
    if (firstLine === book.title && first.includes(`by ${book.author}`)) {
      blocks = blocks.slice(1);
    }
  }
  return blocks;
};

// A block that is one short ALL-CAPS line is a section heading inside
// the book's own description (e.g. "WHAT'S INSIDE — …" is longer and
// carries its content on the same line, so it is handled separately).
const isCapsHeading = (block) =>
  !block.includes('\n') &&
  block.length <= 80 &&
  /[A-Z]/.test(block) &&
  block === block.toUpperCase();

// The large hero book: the same kc3d box as the cards, scaled up, with
// drag/swipe rotation. It is NOT wrapped in .store-book-card, so the
// card hover-open rules never apply; the visitor turns it by dragging,
// or with the Front / Spine / Back buttons. The rear face is the
// kc3d backface — plain navy, as no back-cover art exists.
const DragBook = ({ book }) => {
  const [rot, setRot] = useState(-24);
  const [dragging, setDragging] = useState(false);
  const drag = useRef(null);

  const onPointerDown = (e) => {
    drag.current = { x: e.clientX, rot };
    setDragging(true);
    if (e.currentTarget.setPointerCapture) {
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch (err) {
        /* pointer capture is a nicety, not a requirement */
      }
    }
  };
  const onPointerMove = (e) => {
    if (!drag.current) return;
    const dx = e.clientX - drag.current.x;
    const next = drag.current.rot + dx * 0.5;
    setRot(Math.max(-215, Math.min(215, next)));
  };
  const endDrag = () => {
    drag.current = null;
    setDragging(false);
  };

  const viewButton = (label, value) => (
    <button
      type="button"
      onClick={() => setRot(value)}
      aria-pressed={rot === value}
      className={`rounded-full px-4 py-2 min-h-[44px] text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2B6CB0] ${
        rot === value
          ? 'bg-[#2B6CB0] text-white'
          : 'bg-white border border-[#E2E8F0] text-[#475569] hover:border-[#2B6CB0] hover:text-[#2B6CB0]'
      }`}
    >
      {label}
    </button>
  );

  return (
    <div>
      <div className="rounded-2xl border border-[#E2E8F0] shadow-sm overflow-hidden bg-white">
        <div
          className="kc3d-zone"
          style={{ touchAction: 'pan-y', cursor: dragging ? 'grabbing' : 'grab' }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          role="img"
          aria-label={`3D view of ${book.title} — drag to turn the book`}
        >
          <div
            className="kc3d-book"
            style={{
              transform: `scale(1.45) rotateY(${rot}deg) rotateX(2deg)`,
              transition: dragging ? 'none' : 'transform 0.5s ease',
            }}
          >
            <span className="kc3d-spine" aria-hidden="true" />
            <span className="kc3d-pages" aria-hidden="true" />
            <span className="kc3d-backface" aria-hidden="true" />
            <div className="kc3d-inside" aria-hidden="true">
              <div className="kc3d-in-title">{book.title}</div>
              {book.subtitle && (
                <div className="kc3d-in-sub">{book.subtitle}</div>
              )}
              <div className="kc3d-in-author">{book.author}</div>
            </div>
            <div className="kc3d-coverwrap">
              <div className="kc3d-face kc3d-front">
                <img
                  src={book.cover}
                  alt={`Cover of ${book.title}`}
                  width={600}
                  height={894}
                  loading="eager"
                />
              </div>
              <div className="kc3d-face kc3d-back" aria-hidden="true" />
            </div>
          </div>
        </div>
      </div>
      <div className="flex items-center justify-center gap-2 mt-4">
        {viewButton('Front', -24)}
        {viewButton('Spine', -90)}
        {viewButton('Back', 180)}
      </div>
      <p className="text-center text-sm text-[#64748B] mt-2">
        Drag or swipe to turn the book.
      </p>
    </div>
  );
};

// The sample viewer: the opening of the book's first chapter (from
// bookExtras.json, extracted verbatim from the book's manuscript),
// chunked into book-page-sized pages of roughly 350 words with
// Previous / Next "page turn" buttons.
const SamplePages = ({ text }) => {
  const pages = [];
  let cur = [];
  let words = 0;
  String(text || '')
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .forEach((p) => {
      const w = p.split(/\s+/).length;
      if (cur.length && words + w > 350) {
        pages.push(cur);
        cur = [];
        words = 0;
      }
      cur.push(p);
      words += w;
    });
  if (cur.length) pages.push(cur);

  const [page, setPage] = useState(0);
  if (!pages.length) return null;
  const safePage = Math.min(page, pages.length - 1);

  const navButton =
    'px-5 py-2.5 min-h-[44px] text-sm font-semibold rounded-[10px] border border-[#E2E8F0] bg-white text-[#475569] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2B6CB0] enabled:hover:border-[#2B6CB0] enabled:hover:text-[#2B6CB0] disabled:opacity-40 disabled:cursor-not-allowed';

  return (
    <div>
      <div className="rounded-2xl border border-[#E2E8F0] bg-[#FDFCF8] shadow-sm px-6 py-7 md:px-10">
        <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-[#2B6CB0] mb-4">
          Sample — the opening of Chapter 1
        </p>
        <div
          className="font-serif text-base md:text-lg text-[#334155] leading-relaxed space-y-4"
          aria-live="polite"
        >
          {pages[safePage].map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
      </div>
      <div className="flex items-center justify-between gap-4 mt-4">
        <button
          type="button"
          className={navButton}
          disabled={safePage === 0}
          onClick={() => setPage(safePage - 1)}
        >
          ← Previous page
        </button>
        <span className="text-sm text-[#64748B]">
          Page {safePage + 1} of {pages.length}
        </span>
        <button
          type="button"
          className={navButton}
          disabled={safePage === pages.length - 1}
          onClick={() => setPage(safePage + 1)}
        >
          Next page →
        </button>
      </div>
    </div>
  );
};

export default function BookPage() {
  const { slug } = useParams();
  const book = catalog.find((b) => b.slug === slug);

  // Unknown slug → the site's existing 404 page.
  if (!book) {
    return <NotFound />;
  }

  const isNovel = book.collection === 'Corporate Drama Novels';

  const related = catalog
    .filter((b) => b.collection === book.collection && b.slug !== book.slug)
    .slice(0, 3);

  const containingBundles = bundles.filter((bundle) =>
    bundleMembers(bundle).some((b) => b.slug === book.slug),
  );

  // State "PDF + EPUB" only where the book's own Payhip description states
  // it; otherwise fall back to the catalog's format label.
  const formatLabel =
    book.description_full && book.description_full.includes('PDF and EPUB')
      ? 'PDF + EPUB eBook'
      : book.format;

  // --- Sections drawn from the book's own description_full -----------
  const blocks = bodyBlocks(book);
  const insideIdx = blocks.findIndex((b) => /^WHAT['’]S INSIDE/.test(b));
  const whatsInside = insideIdx >= 0 ? blocks[insideIdx] : null;

  // --- Sections drawn from the book's own production manuscript -----
  // (bookExtras.json: the table of contents, the Chapter 1 sample,
  // what's included and who it isn't for — each present only where
  // that book's own text states it.)
  const extras = bookExtras[book.slug] || {};
  const includedText =
    extras.includes ||
    (whatsInside
      ? whatsInside.replace(/^WHAT['’]S INSIDE\s*[—-]?\s*/, '')
      : null);

  const whoIdx = blocks.findIndex(
    (b) => isCapsHeading(b) && b.includes('WHO IT IS FOR'),
  );
  let whoBlocks = null;
  if (whoIdx >= 0) {
    whoBlocks = [];
    for (let i = whoIdx + 1; i < blocks.length; i += 1) {
      if (isCapsHeading(blocks[i]) || /^WHAT['’]S INSIDE/.test(blocks[i])) break;
      whoBlocks.push(blocks[i]);
    }
    if (whoBlocks.length === 0) whoBlocks = null;
  }

  const consumed = new Set();
  if (insideIdx >= 0) consumed.add(insideIdx);
  if (whoBlocks) {
    consumed.add(whoIdx);
    whoBlocks.forEach((_, k) => consumed.add(whoIdx + 1 + k));
  }

  // The problem: the opening body copy — up to the first two paragraphs
  // before any in-description section heading.
  const problemBlocks = [];
  for (let i = 0; i < blocks.length && problemBlocks.length < 2; i += 1) {
    if (consumed.has(i) || isCapsHeading(blocks[i])) break;
    problemBlocks.push(blocks[i]);
    consumed.add(i);
  }

  // Everything else in the book's own description, in its own order,
  // with its ALL-CAPS section lines rendered as sub-headings.
  const aboutBlocks = blocks.filter((_, i) => !consumed.has(i));

  const buyButton = (large = false) => (
    <a
      href={book.payhipUrl}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => trackEvent('buy_click', { book_slug: book.slug })}
      className={`inline-block text-center bg-[#2B6CB0] hover:bg-[#2563EB] text-white font-semibold rounded-[10px] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2B6CB0] focus-visible:ring-offset-2 ${
        large
          ? 'w-full sm:w-auto text-lg px-12 py-4 min-h-[44px]'
          : 'text-base px-10 py-3.5 min-h-[44px]'
      }`}
      aria-label={`Buy ${book.title} on Payhip (opens in a new tab)`}
    >
      Buy Now <span aria-hidden="true">→</span>
    </a>
  );

  const bookSchema = {
    '@type': 'Book',
    name: book.subtitle ? `${book.title}: ${book.subtitle}` : book.title,
    author: { '@type': 'Person', name: book.author },
    image: `${SITE_URL}${book.cover}`,
    url: `${SITE_URL}/store/${book.slug}`,
    description: book.description,
    inLanguage: 'en',
    bookFormat: 'https://schema.org/EBook',
    numberOfPages: book.pages,
    offers: buildOffers(book),
  };

  const graph = [
    personSchema,
    buildBreadcrumb([
      { name: 'Home', path: '/' },
      { name: 'Store', path: '/store' },
      { name: book.title, path: `/store/${book.slug}` },
    ]),
    bookSchema,
  ];
  if (Array.isArray(book.faq) && book.faq.length >= 2) {
    graph.push(buildFAQSchema(book.faq));
  }

  const schema = {
    '@context': 'https://schema.org',
    '@graph': graph,
  };

  const sectionHeading = (id, children) => (
    <h2
      id={id}
      className="text-xl md:text-2xl font-serif font-bold text-[#1A202C] mb-4"
    >
      {children}
    </h2>
  );

  return (
    <>
      <SEO
        title={book.title}
        description={metaDescription(book.description)}
        canonical={`/store/${book.slug}`}
        ogImage={`${SITE_URL}${book.cover}`}
        ogType="book"
        schema={schema}
      />
      <Header />

      <main id="main-content" className="pb-24 md:pb-0">
        <section className="max-w-[1200px] mx-auto px-6 lg:px-8 pt-28 pb-16">
          <p className="mb-4">
            <Link
              to="/store"
              className="text-sm font-semibold text-[#2B6CB0] hover:text-[#2563EB] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2B6CB0] rounded"
            >
              ← Back to store
            </Link>
          </p>
          {/* Breadcrumb: Store › collection › title */}
          <nav aria-label="Breadcrumb" className="mb-8">
            <ol className="flex flex-wrap items-center gap-2 text-sm text-[#2B6CB0]">
              <li>
                <Link to="/store" className="hover:text-[#2563EB] transition-colors">
                  Store
                </Link>
              </li>
              <li aria-hidden="true" className="text-[#94A3B8]">
                ›
              </li>
              <li className="text-[#475569]">{book.collection}</li>
              <li aria-hidden="true" className="text-[#94A3B8]">
                ›
              </li>
              <li className="text-[#1A202C] font-medium" aria-current="page">
                {book.title}
              </li>
            </ol>
          </nav>

          <div className="grid gap-10 lg:grid-cols-[minmax(0,380px)_1fr] items-start">
            {/* Left: the large draggable 3D book */}
            <DragBook book={book} />

            {/* Right: the book's details */}
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-[#2B6CB0] mb-2">
                {book.collection}
              </p>
              <h1 className="font-serif font-bold text-[#1A202C] text-3xl md:text-4xl leading-tight mb-2">
                {book.title}
              </h1>
              {book.subtitle && (
                <p className="text-lg text-[#64748B] leading-snug mb-2">
                  {book.subtitle}
                </p>
              )}
              <p className="text-sm text-[#94A3B8] mb-5">by {book.author}</p>

              <p className="text-lg text-[#475569] leading-relaxed mb-6">
                {firstSentence(book.description)}
              </p>

              <div className="kc3d-price-row mb-6">
                <span className="kc3d-price">${book.price.toFixed(2)}</span>
                <span className="kc3d-meta">
                  {book.currency} · {book.format} · {book.pages.toLocaleString('en-US')} pages
                </span>
              </div>

              <dl className="rounded-2xl border border-[#E2E8F0] bg-[#F0F4F8] px-6 py-5 mb-8 space-y-2 text-sm">
                <div className="flex gap-3">
                  <dt className="font-semibold text-[#1A202C] w-20 shrink-0">Format</dt>
                  <dd className="text-[#475569]">{formatLabel}</dd>
                </div>
                <div className="flex gap-3">
                  <dt className="font-semibold text-[#1A202C] w-20 shrink-0">Pages</dt>
                  <dd className="text-[#475569]">{book.pages.toLocaleString('en-US')}</dd>
                </div>
                <div className="flex gap-3">
                  <dt className="font-semibold text-[#1A202C] w-20 shrink-0">Checkout</dt>
                  <dd className="text-[#475569]">By Payhip</dd>
                </div>
              </dl>

              {buyButton(true)}
              <p className="text-sm text-[#64748B] mt-3">
                Checkout, payment and delivery are handled by Payhip.
              </p>
            </div>
          </div>

          {/* The problem this book helps with */}
          {problemBlocks.length > 0 && (
            <section aria-labelledby="book-problem" className="mt-14 max-w-3xl">
              {sectionHeading('book-problem', 'The problem this book helps with')}
              <div className="text-base text-[#475569] leading-relaxed space-y-4">
                {problemBlocks.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>
            </section>
          )}

          {/* What you will learn / Inside the story */}
          {Array.isArray(book.takeaways) && book.takeaways.length > 0 && (
            <section aria-labelledby="book-takeaways" className="mt-12 max-w-3xl">
              {sectionHeading(
                'book-takeaways',
                isNovel ? 'Inside the story' : 'What you will learn',
              )}
              <ul className="list-disc pl-5 space-y-2 text-base text-[#475569] leading-relaxed">
                {book.takeaways.map((t) => (
                  <li key={t.slice(0, 32)}>{t}</li>
                ))}
              </ul>
            </section>
          )}

          {/* Who it's for — the book's own WHO IT IS FOR text where the
              description carries one; otherwise its catalog summary. */}
          <section aria-labelledby="book-who" className="mt-12 max-w-3xl">
            {sectionHeading('book-who', "Who it's for")}
            {whoBlocks ? (
              <div className="text-base text-[#475569] leading-relaxed space-y-4">
                {whoBlocks.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>
            ) : (
              <p className="text-base text-[#475569] leading-relaxed">
                {book.description}
              </p>
            )}
          </section>

          {/* Who it isn't for — only where the book itself states a
              "not for" audience (bookExtras.json). */}
          {extras.notFor && (
            <section aria-labelledby="book-notfor" className="mt-12 max-w-3xl">
              {sectionHeading('book-notfor', "Who it isn't for")}
              <p className="text-base text-[#475569] leading-relaxed">
                {extras.notFor}
              </p>
            </section>
          )}

          {/* Table of contents — the book's own Contents list, from
              its manuscript (bookExtras.json), in a collapsible panel. */}
          {Array.isArray(extras.toc) && extras.toc.length > 0 && (
            <section aria-labelledby="book-toc" className="mt-12 max-w-3xl">
              {sectionHeading('book-toc', 'Table of contents')}
              <details className="group rounded-2xl border border-[#E2E8F0] bg-white px-6 py-2">
                <summary className="flex justify-between items-center py-4 cursor-pointer font-semibold text-[#1A202C] list-none min-h-[44px]">
                  {extras.toc.length} entries — chapters, parts and appendices
                  <span className="ml-4 text-[#2B6CB0] group-open:rotate-45 transition-transform text-xl leading-none">
                    +
                  </span>
                </summary>
                <ol className="pb-5 space-y-1.5 text-base text-[#475569] leading-relaxed list-none">
                  {extras.toc.map((entry, i) => (
                    <li
                      key={i}
                      className={
                        /^Part\s/i.test(entry)
                          ? 'font-serif font-bold text-[#1A202C] pt-3 first:pt-0'
                          : ''
                      }
                    >
                      {entry}
                    </li>
                  ))}
                </ol>
              </details>
            </section>
          )}

          {/* Sample pages — the opening of Chapter 1, verbatim from
              the book's manuscript (bookExtras.json), in a page-flip
              viewer. */}
          {extras.sample && (
            <section aria-labelledby="book-sample" className="mt-12 max-w-3xl">
              {sectionHeading('book-sample', 'Sample pages')}
              <SamplePages text={extras.sample} />
            </section>
          )}

          {/* What's included — only where the book itself states it:
              the manuscript's own statement (bookExtras.json), or the
              description's WHAT'S INSIDE line in the book's own words. */}
          {includedText && (
            <section aria-labelledby="book-included" className="mt-12 max-w-3xl">
              {sectionHeading('book-included', "What's included")}
              <p className="rounded-2xl border border-[#E2E8F0] bg-[#F0F4F8] px-6 py-5 text-base font-semibold text-[#1A202C] leading-relaxed">
                {includedText}
              </p>
            </section>
          )}

          {/* The rest of the book's own description, in its own order */}
          {aboutBlocks.length > 0 && (
            <section aria-labelledby="book-about" className="mt-12 max-w-3xl">
              {sectionHeading('book-about', 'About this book')}
              <div className="text-base text-[#475569] leading-relaxed space-y-4">
                {aboutBlocks.map((p, i) =>
                  isCapsHeading(p) ? (
                    <h3
                      key={i}
                      className="font-serif font-bold text-[#1A202C] text-lg pt-2"
                    >
                      {p}
                    </h3>
                  ) : (
                    <p key={i}>{p}</p>
                  ),
                )}
              </div>
            </section>
          )}

          {/* About the author */}
          <section aria-labelledby="book-author" className="mt-12 max-w-3xl">
            {sectionHeading('book-author', 'About the author')}
            <p className="text-base text-[#475569] leading-relaxed">
              {AUTHOR_BIO}
            </p>
          </section>

          {/* FAQ — the book's own faq data */}
          {Array.isArray(book.faq) && book.faq.length > 0 && (
            <section aria-labelledby="book-faq" className="mt-12 max-w-3xl">
              {sectionHeading('book-faq', 'Frequently asked questions')}
              <div>
                {book.faq.map((faq) => (
                  <details
                    key={faq.q}
                    className="group border-b border-[#E2E8F0]"
                  >
                    <summary className="flex justify-between items-center py-4 cursor-pointer font-semibold text-[#1A202C] list-none min-h-[44px]">
                      {faq.q}
                      <span className="ml-4 text-[#2B6CB0] group-open:rotate-45 transition-transform text-xl leading-none">
                        +
                      </span>
                    </summary>
                    <p className="pb-4 text-[#475569] leading-relaxed">
                      {faq.a}
                    </p>
                  </details>
                ))}
              </div>
            </section>
          )}

          {/* Related books from the same collection */}
          {related.length > 0 && (
            <section aria-labelledby="book-related" className="mt-16">
              {sectionHeading('book-related', 'You may also like')}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {related.map((other, i) => (
                  <BookCard key={other.slug} book={other} position={i + 1} />
                ))}
              </div>
            </section>
          )}

          {/* The bundle(s) containing this book */}
          {containingBundles.length > 0 && (
            <section aria-labelledby="book-bundles" className="mt-14">
              {sectionHeading('book-bundles', 'Save with a bundle')}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {containingBundles.map((bundle) => (
                  <BundleCard key={bundle.slug} bundle={bundle} />
                ))}
              </div>
            </section>
          )}

          {/* Final Buy Now block */}
          <section
            aria-label={`Buy ${book.title}`}
            className="mt-14 rounded-2xl bg-[#16283f] text-white px-6 py-8 md:px-10 flex flex-col md:flex-row md:items-center gap-6"
          >
            <div className="flex-1">
              <h2 className="font-serif font-bold text-2xl leading-snug mb-1">
                {book.title}
              </h2>
              <p className="text-[#CBD5E1]">
                ${book.price.toFixed(2)} {book.currency} · {book.format} ·{' '}
                {book.pages.toLocaleString('en-US')} pages · Checkout by Payhip
              </p>
            </div>
            {buyButton(false)}
          </section>

          <p className="mt-14">
            <Link
              to="/store"
              className="text-sm font-semibold text-[#2B6CB0] hover:text-[#2563EB] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2B6CB0] rounded"
            >
              ← Back to the store
            </Link>
          </p>
        </section>
      </main>

      {/* Mobile sticky buy bar */}
      <div
        className="fixed bottom-0 inset-x-0 z-40 bg-white border-t border-[#E2E8F0] px-4 py-3 flex items-center gap-4 md:hidden"
        style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
      >
        <div className="shrink-0">
          <span className="block text-lg font-extrabold text-[#1A202C] leading-none">
            ${book.price.toFixed(2)}
          </span>
          <span className="block text-xs text-[#64748B] mt-1">
            {book.currency} · {book.format}
          </span>
        </div>
        <a
          href={book.payhipUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => trackEvent('buy_click', { book_slug: book.slug })}
          className="flex-1 text-center bg-[#2B6CB0] hover:bg-[#2563EB] text-white font-semibold px-6 py-3.5 min-h-[44px] rounded-[10px] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2B6CB0] focus-visible:ring-offset-2"
          aria-label={`Buy ${book.title} on Payhip (opens in a new tab)`}
        >
          Buy Now <span aria-hidden="true">→</span>
        </a>
      </div>
    </>
  );
}
