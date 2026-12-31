import React from 'react';
import { Link, useParams } from 'react-router-dom';
import Header from '../components/Header';
import SEO, { personSchema, buildBreadcrumb, buildFAQSchema } from '../components/SEO';
import { trackEvent } from '../components/pm-jobs/BookPromoBanner';
import { BookCard } from './StorePage';
import NotFound from './NotFound';
import catalog from '../data/storeCatalog.json';

// A single book's page in the store (/store/<slug>) — modelled on the job
// board's detail pages: the store card (or a social post) opens this page,
// the reader gets the book's full description here, and the Buy Now button
// takes them out to the book's Payhip product page, where checkout and
// delivery happen. Nothing is sold or fulfilled on this site.
//
// All copy on this page comes from the catalog record: `description_full`
// is the book's own Payhip product description, copied verbatim (checked
// by scripts/validate-store-catalog.js). No text is written by hand here.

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

export default function BookPage() {
  const { slug } = useParams();
  const book = catalog.find((b) => b.slug === slug);

  // Unknown slug → the site's existing 404 page.
  if (!book) {
    return <NotFound />;
  }

  const moreFromCollection = catalog
    .filter((b) => b.collection === book.collection && b.slug !== book.slug)
    .slice(0, 4);

  // State "PDF + EPUB" only where the book's own Payhip description states
  // it; otherwise fall back to the catalog's format label.
  const formatLabel =
    book.description_full && book.description_full.includes('PDF and EPUB')
      ? 'PDF + EPUB eBook'
      : book.format;

  const paragraphs = String(book.description_full || book.description)
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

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

      <main id="main-content">
        <section className="max-w-6xl mx-auto px-6 lg:px-8 pt-20 pb-16">
          {/* Breadcrumb: Store › collection */}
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
              <li className="text-[#1A202C] font-medium">{book.collection}</li>
            </ol>
          </nav>

          <div className="grid gap-10 md:grid-cols-[minmax(0,320px)_1fr] items-start">
            {/* Left: the same 3D opening-book presentation the cards use.
                The store-book-card wrapper is what the .kc3d hover-open
                rules in App.css key off. */}
            <div className="store-book-card rounded-2xl border border-[#E2E8F0] shadow-sm overflow-hidden">
              <div className="kc3d-zone">
                <div className="kc3d-book">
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
              <p className="text-sm text-[#94A3B8] mb-6">by {book.author}</p>

              <div className="kc3d-price-row mb-6">
                <span className="kc3d-price">${book.price.toFixed(2)}</span>
                <span className="kc3d-meta">
                  {book.currency} · {book.format} · {book.pages.toLocaleString('en-US')} pages
                </span>
              </div>

              <div className="text-base text-[#475569] leading-relaxed space-y-4 mb-8">
                {paragraphs.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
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
              </dl>

              <a
                href={book.payhipUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() =>
                  trackEvent('buy_click', { book_slug: book.slug })
                }
                className="inline-block w-full sm:w-auto text-center bg-[#2B6CB0] hover:bg-[#2563EB] text-white font-semibold text-base px-10 py-3.5 rounded-[10px] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2B6CB0] focus-visible:ring-offset-2"
                aria-label={`Buy ${book.title} on Payhip (opens in a new tab)`}
              >
                Buy Now <span aria-hidden="true">→</span>
              </a>
              <p className="text-sm text-[#64748B] mt-3">
                Checkout, payment and delivery are handled by Payhip.
              </p>

              {Array.isArray(book.takeaways) && book.takeaways.length > 0 && (
                <section aria-labelledby="book-takeaways" className="mt-10">
                  <h2
                    id="book-takeaways"
                    className="text-xl font-serif font-bold text-[#1A202C] mb-4"
                  >
                    What you will learn
                  </h2>
                  <ul className="list-disc pl-5 space-y-2 text-base text-[#475569] leading-relaxed">
                    {book.takeaways.map((t) => (
                      <li key={t.slice(0, 32)}>{t}</li>
                    ))}
                  </ul>
                </section>
              )}

              {Array.isArray(book.faq) && book.faq.length > 0 && (
                <section aria-labelledby="book-faq" className="mt-10">
                  <h2
                    id="book-faq"
                    className="text-xl font-serif font-bold text-[#1A202C] mb-2"
                  >
                    Frequently asked questions
                  </h2>
                  <div>
                    {book.faq.map((faq) => (
                      <details
                        key={faq.q}
                        className="group border-b border-[#E2E8F0]"
                      >
                        <summary className="flex justify-between items-center py-4 cursor-pointer font-semibold text-[#1A202C] list-none">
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

              <section aria-labelledby="book-author" className="mt-10">
                <h2
                  id="book-author"
                  className="text-xl font-serif font-bold text-[#1A202C] mb-3"
                >
                  About the author
                </h2>
                <p className="text-base text-[#475569] leading-relaxed">
                  {AUTHOR_BIO}
                </p>
              </section>
            </div>
          </div>

          {/* More from this collection */}
          {moreFromCollection.length > 0 && (
            <section aria-labelledby="more-from-collection" className="mt-16">
              <h2
                id="more-from-collection"
                className="text-2xl md:text-3xl font-serif font-bold text-[#1A202C] mb-6"
              >
                More from this collection
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {moreFromCollection.map((other, i) => (
                  <BookCard key={other.slug} book={other} position={i + 1} />
                ))}
              </div>
            </section>
          )}

          <p className="mt-14">
            <Link
              to="/store"
              className="text-sm font-semibold text-[#2B6CB0] hover:text-[#2563EB] transition-colors"
            >
              ← Back to the store
            </Link>
          </p>
        </section>
      </main>
    </>
  );
}
