import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Header from '../components/Header';
import SEO, { personSchema, buildBreadcrumb } from '../components/SEO';
import { trackEvent } from '../components/pm-jobs/BookPromoBanner';
import catalog from '../data/storeCatalog.json';
import bundles from '../data/storeBundles.json';

// The Store — every eBook by Karim Chaouki in one catalog. Clicking a
// card opens the book's own page in this store (/store/<slug>), where the
// full description lives; each card also carries its own Buy Now button
// straight to the book's Payhip product page (checkout and delivery are
// handled by Payhip). Nothing is sold or fulfilled on this site. Catalog
// data lives in src/data/storeCatalog.json and is checked by
// scripts/validate-store-catalog.js — one record per book, no prices or
// titles are written by hand in this component.

const SITE_URL = 'https://www.karimchaouki.com';

const COLLECTIONS = [
  'Career & Personal Development',
  'Corporate Drama Novels',
  'Project & Implementation Management',
  'Practitioner Books',
];

const newThisWeek = catalog.filter((b) => b.publicationDate === '2026-12-30');

const byCollection = (name) => catalog.filter((b) => b.collection === name);

const itemListSchema = {
  '@type': 'ItemList',
  name: 'eBooks by Karim Chaouki',
  numberOfItems: catalog.length,
  itemListElement: catalog.map((book, i) => ({
    '@type': 'ListItem',
    position: i + 1,
    item: {
      '@type': 'Book',
      name: book.subtitle ? `${book.title}: ${book.subtitle}` : book.title,
      author: { '@type': 'Person', name: book.author },
      image: `${SITE_URL}${book.cover}`,
      url: book.payhipUrl,
      description: book.description,
      inLanguage: 'en',
      bookFormat: 'https://schema.org/EBook',
      numberOfPages: book.pages,
      offers: {
        '@type': 'Offer',
        url: book.payhipUrl,
        price: book.price.toFixed(2),
        priceCurrency: book.currency,
      },
    },
  })),
};

const schema = {
  '@context': 'https://schema.org',
  '@graph': [
    personSchema,
    buildBreadcrumb([
      { name: 'Home', path: '/' },
      { name: 'Store', path: '/store' },
    ]),
    itemListSchema,
  ],
};

const clamp3 = {
  display: '-webkit-box',
  WebkitLineClamp: 3,
  WebkitBoxOrient: 'vertical',
  overflow: 'hidden',
};

// Choice B (owner decision, Dec 30, 2026): the card is NOT one big link.
// The cover + body is a React Router Link to the book's own page in this
// store (/store/<slug>, firing `store_click`); the Buy Now button is a
// separate anchor straight to the book's Payhip product page (firing
// `buy_click`). BookPage.jsx reuses this card for its "More from this
// collection" row, with the same behaviour.
export const BookCard = ({ book, position, eager = false }) => (
  <div className="store-book-card group flex flex-col h-full bg-white rounded-2xl border border-[#E2E8F0] shadow-sm overflow-hidden transition-all duration-300 hover:shadow-lg hover:border-[#2B6CB0]/40">
    <Link
      to={`/store/${book.slug}`}
      onClick={() =>
        trackEvent('store_click', { book_slug: book.slug, position })
      }
      className="flex flex-col flex-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#2B6CB0]"
      aria-label={`Read more about ${book.title}`}
    >
      <div className="kc3d-zone">
        <div className="kc3d-book">
          <span className="kc3d-spine" aria-hidden="true" />
          <span className="kc3d-pages" aria-hidden="true" />
          <span className="kc3d-backface" aria-hidden="true" />
          <div className="kc3d-inside" aria-hidden="true">
            <div className="kc3d-in-title">{book.title}</div>
            {book.subtitle && <div className="kc3d-in-sub">{book.subtitle}</div>}
            <div className="kc3d-in-author">{book.author}</div>
          </div>
          <div className="kc3d-coverwrap">
            <div className="kc3d-face kc3d-front">
              <img
                src={book.cover}
                alt={`Cover of ${book.title}`}
                width={600}
                height={894}
                loading={eager ? 'eager' : 'lazy'}
              />
            </div>
            <div className="kc3d-face kc3d-back" aria-hidden="true" />
          </div>
        </div>
      </div>
      <div className="flex flex-col flex-1 p-5 pb-0">
        <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-[#2B6CB0] mb-1">
          {book.collection}
        </p>
        <h3 className="font-serif font-bold text-[#1A202C] text-lg leading-snug mb-1 group-hover:text-[#2B6CB0] transition-colors">
          {book.title}
        </h3>
        {book.subtitle && (
          <p className="text-sm text-[#64748B] leading-snug mb-2">{book.subtitle}</p>
        )}
        <p className="text-xs text-[#94A3B8] mb-3">by {book.author}</p>
        <p className="text-sm text-[#475569] leading-relaxed mb-4" style={clamp3}>
          {book.description}
        </p>
      </div>
    </Link>
    <div className="px-5 pb-5 mt-auto">
      <div className="kc3d-price-row">
        <span className="kc3d-price">${book.price.toFixed(2)}</span>
        <span className="kc3d-meta">
          {book.currency} · {book.format} · {book.pages.toLocaleString('en-US')} pages
        </span>
      </div>
      <a
        href={book.payhipUrl}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => trackEvent('buy_click', { book_slug: book.slug })}
        className="kc3d-buy focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2B6CB0] focus-visible:ring-offset-2"
        aria-label={`Buy ${book.title} on Payhip (opens in a new tab)`}
      >
        Buy Now <span aria-hidden="true">→</span>
      </a>
    </div>
  </div>
);

const BookRow = ({ id, title, books, onSeeAll }) => (
  <section aria-labelledby={`${id}-heading`} className="mb-14">
    <div className="flex items-end justify-between gap-4 mb-5">
      <h2
        id={`${id}-heading`}
        className="text-2xl md:text-3xl font-serif font-bold text-[#1A202C]"
      >
        {title}
      </h2>
      {onSeeAll && (
        <button
          type="button"
          onClick={onSeeAll}
          className="shrink-0 text-sm font-semibold text-[#2B6CB0] hover:text-[#2563EB] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2B6CB0] rounded"
        >
          See all →
        </button>
      )}
    </div>
    <div className="flex gap-5 overflow-x-auto pb-4 -mx-6 px-6 snap-x">
      {books.map((book, i) => (
        <div key={book.slug} className="w-[240px] sm:w-[260px] shrink-0 snap-start">
          <BookCard book={book} position={i + 1} eager={i < 2} />
        </div>
      ))}
    </div>
  </section>
);

// Bundle cards (added Dec 30, 2026, owner request): the five Payhip
// bundles, priced by the owner's rule at exactly 35% less than buying
// their books separately — `compareAt` is that separate total, struck
// through beside the bundle price, with the saving stated. A bundle
// card is one wide link target: its Buy Now button goes straight to
// the bundle's Payhip page (no bundle page exists in this store).
// The cover panel is CSS typography on the site's navy palette — the
// bundles' cover artwork is uploaded to the repo separately; until
// then the panel carries the bundle's own title, exactly as printed
// on its Payhip cover.
const BundleCard = ({ bundle }) => {
  const savings = bundle.compareAt - bundle.price;
  return (
    <div className="flex flex-col sm:flex-row h-full bg-white rounded-2xl border border-[#E2E8F0] shadow-sm overflow-hidden transition-all duration-300 hover:shadow-lg hover:border-[#2B6CB0]/40">
      <div
        className="sm:w-[190px] shrink-0 flex flex-col items-center justify-center text-center px-5 py-8"
        style={{
          background:
            'linear-gradient(155deg, #1A202C 0%, #22314E 55%, #2B6CB0 135%)',
        }}
        aria-hidden="true"
      >
        <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#BEE3F8] mb-3">
          Bundle
        </p>
        <p className="font-serif font-bold text-white text-xl leading-snug">
          {bundle.title}
        </p>
        <p className="mt-4 text-[11px] uppercase tracking-[0.18em] text-[#BEE3F8]">
          {bundle.bookCount} eBooks
        </p>
        <p className="mt-auto pt-5 font-serif text-xs text-white/85">
          Karim Chaouki
        </p>
      </div>
      <div className="flex flex-col flex-1 p-5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-[#2B6CB0] mb-1">
          Bundle
        </p>
        <h3 className="font-serif font-bold text-[#1A202C] text-lg leading-snug mb-2">
          {bundle.title}
        </h3>
        <p className="text-sm text-[#475569] leading-relaxed mb-4">
          {bundle.contents}
        </p>
        <div className="mt-auto">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="text-[21px] font-extrabold text-[#1A202C]">
              ${bundle.price.toFixed(2)}
            </span>
            <span className="text-[12.5px] text-[#718096]">
              {bundle.currency} · <s>${bundle.compareAt.toFixed(2)}</s> bought
              separately
            </span>
          </div>
          <p className="mt-1.5 text-sm font-semibold text-[#276749]">
            Save ${savings.toFixed(2)} (35% off)
          </p>
          <a
            href={bundle.payhipUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackEvent('buy_click', { book_slug: bundle.slug })}
            className="kc3d-buy focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2B6CB0] focus-visible:ring-offset-2"
            aria-label={`Buy ${bundle.title} on Payhip (opens in a new tab)`}
          >
            Buy Now <span aria-hidden="true">→</span>
          </a>
        </div>
      </div>
    </div>
  );
};

export default function StorePage() {
  const [query, setQuery] = useState('');
  const [collection, setCollection] = useState('all');
  const [sort, setSort] = useState('newest');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = catalog.filter((book) => {
      if (collection !== 'all' && book.collection !== collection) return false;
      if (!q) return true;
      const haystack = [book.title, book.subtitle || '', book.author, book.category, book.description]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
    list = [...list];
    if (sort === 'price-asc') list.sort((a, b) => a.price - b.price);
    if (sort === 'price-desc') list.sort((a, b) => b.price - a.price);
    if (sort === 'newest') {
      list.sort((a, b) => (a.publicationDate < b.publicationDate ? 1 : a.publicationDate > b.publicationDate ? -1 : 0));
    }
    return list;
  }, [query, collection, sort]);

  const seeAll = (name) => {
    setCollection(name);
    setQuery('');
    const el = document.getElementById('catalog-grid');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <>
      <SEO
        title="The Store — eBooks on Project Management, Implementation & Careers | Karim Chaouki"
        description="The Store — eBooks by Karim Chaouki on project management, implementation, careers and workplace fiction. Checkout and delivery by Payhip."
        canonical="/store"
        schema={schema}
      />
      <Header />

      <main id="main-content">
        {/* Hero */}
        <section className="relative overflow-hidden py-20 px-6">
          <div className="absolute inset-0 bg-[#F0F4F8]">
            <div
              className="absolute inset-0 bg-cover bg-center bg-no-repeat"
              style={{
                backgroundImage:
                  'url(https://images.pexels.com/photos/373965/pexels-photo-373965.jpeg?auto=compress&cs=tinysrgb&w=1920)',
                opacity: 0.06,
                filter: 'grayscale(100%) brightness(1.2)',
              }}
            />
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(43,108,176,0.06)_0%,_transparent_60%)]" />
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_left,_rgba(43,108,176,0.04)_0%,_transparent_60%)]" />
          </div>
          <div className="relative z-10 max-w-5xl mx-auto">
            <nav aria-label="Breadcrumb" className="mb-6">
              <ol className="flex items-center gap-2 text-sm text-[#2B6CB0]">
                <li>
                  <Link to="/" className="hover:text-[#2563EB] transition-colors">
                    Home
                  </Link>
                </li>
                <li aria-hidden="true" className="text-[#94A3B8]">
                  ›
                </li>
                <li className="text-[#1A202C] font-medium">Store</li>
              </ol>
            </nav>
            <h1 className="text-4xl md:text-5xl font-serif font-bold text-[#1A202C] mb-4">
              The Store
            </h1>
            <p className="text-xl text-[#475569] leading-relaxed mb-6 max-w-3xl">
              eBooks by Karim Chaouki for the people who deliver change for a
              living — project and implementation managers, PMO leaders, and
              professionals building a career in delivery — plus a shelf of
              corporate drama novels set in the same world.
            </p>
            <p className="text-base text-[#475569] leading-relaxed max-w-3xl">
              Every book is a one-time purchase with no subscription. Clicking
              a book opens its page here in the store, with the full
              description; the Buy Now button on each book opens its product
              page on Payhip in a new tab — checkout, payment and delivery are
              handled by Payhip.
            </p>
          </div>
        </section>

        <div className="max-w-7xl mx-auto px-6 lg:px-8 py-14">
          <BookRow
            id="new-this-week"
            title="New this week"
            books={newThisWeek}
            onSeeAll={() => seeAll('all')}
          />

          {/* Collections & Bundles — the five Payhip bundles, each priced
              35% below the total of buying its books one by one. */}
          <section aria-labelledby="bundles-heading" className="mb-14">
            <h2
              id="bundles-heading"
              className="text-2xl md:text-3xl font-serif font-bold text-[#1A202C] mb-3"
            >
              Collections &amp; Bundles
            </h2>
            <p className="text-base text-[#475569] leading-relaxed max-w-3xl mb-6">
              Buying in bulk costs less: every bundle is priced at 35% less
              than buying its books separately. The struck-through price is
              the separate total.
            </p>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {bundles.map((bundle) => (
                <BundleCard key={bundle.slug} bundle={bundle} />
              ))}
            </div>
          </section>

          {COLLECTIONS.map((name) => (
            <BookRow
              key={name}
              id={`row-${name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}`}
              title={name}
              books={byCollection(name)}
              onSeeAll={() => seeAll(name)}
            />
          ))}

          {/* Full catalog with search / filter / sort */}
          <section id="catalog-grid" aria-labelledby="catalog-heading" className="scroll-mt-28">
            <h2
              id="catalog-heading"
              className="text-2xl md:text-3xl font-serif font-bold text-[#1A202C] mb-6"
            >
              All books
            </h2>
            <div className="flex flex-col md:flex-row gap-4 mb-8">
              <div className="flex-1">
                <label htmlFor="store-search" className="block text-sm font-medium text-[#1A202C] mb-1">
                  Search books
                </label>
                <input
                  id="store-search"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search by title, topic or keyword…"
                  className="w-full rounded-lg border border-[#E2E8F0] bg-white px-4 py-2.5 text-sm text-[#1A202C] placeholder:text-[#94A3B8] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2B6CB0]"
                />
              </div>
              <div>
                <label htmlFor="store-collection" className="block text-sm font-medium text-[#1A202C] mb-1">
                  Collection
                </label>
                <select
                  id="store-collection"
                  value={collection}
                  onChange={(e) => setCollection(e.target.value)}
                  className="w-full md:w-auto rounded-lg border border-[#E2E8F0] bg-white px-4 py-2.5 text-sm text-[#1A202C] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2B6CB0]"
                >
                  <option value="all">All collections</option>
                  {COLLECTIONS.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="store-sort" className="block text-sm font-medium text-[#1A202C] mb-1">
                  Sort by
                </label>
                <select
                  id="store-sort"
                  value={sort}
                  onChange={(e) => setSort(e.target.value)}
                  className="w-full md:w-auto rounded-lg border border-[#E2E8F0] bg-white px-4 py-2.5 text-sm text-[#1A202C] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2B6CB0]"
                >
                  <option value="newest">Newest</option>
                  <option value="price-asc">Price: low to high</option>
                  <option value="price-desc">Price: high to low</option>
                </select>
              </div>
            </div>

            {filtered.length === 0 ? (
              <div className="rounded-2xl border border-[#E2E8F0] bg-[#F0F4F8] px-8 py-12 text-center">
                <p className="text-lg text-[#1A202C] font-serif font-bold mb-2">
                  No books match your search
                </p>
                <p className="text-[#475569] mb-6">
                  Try a different keyword, or browse the full catalog instead.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setCollection('all');
                  }}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#2B6CB0] px-6 py-3 font-semibold text-white transition-colors hover:bg-[#2563EB] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2B6CB0] focus-visible:ring-offset-2"
                >
                  Clear search and filters
                </button>
              </div>
            ) : (
              <>
                <p className="text-sm text-[#64748B] mb-5" role="status">
                  Showing {filtered.length} of {catalog.length} books
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                  {filtered.map((book, i) => (
                    <BookCard key={book.slug} book={book} position={i + 1} />
                  ))}
                </div>
              </>
            )}
          </section>
        </div>
      </main>
    </>
  );
}
