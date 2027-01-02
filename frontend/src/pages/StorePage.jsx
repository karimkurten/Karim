import React, { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Header from '../components/Header';
import SEO, { personSchema, buildBreadcrumb } from '../components/SEO';
import { trackEvent } from '../components/pm-jobs/BookPromoBanner';
import LeadMagnetDownload from '../components/LeadMagnetDownload';
import catalog from '../data/storeCatalog.json';
import bundles from '../data/storeBundles.json';

// The Store — redesigned 2027-01-01 (owner-approved preview first, per
// the preview-first rule; built on the store-redesign-2027 branch).
// Every eBook by Karim Chaouki in one catalog: hero with search and a
// fanned 3D stack, goal shortcuts, a sticky category bar, Start here,
// New releases, the five bundles, one swipeable row per category, the
// free go-live checklist, and the full filterable catalog.
//
// Clicking a card's cover, title or Details opens the book's own page
// (/store/<slug>) in a NEW tab — the store tab keeps its filters and
// scroll position; Buy Now goes straight to the book's Payhip product
// page. Nothing is sold or fulfilled on this site. Catalog data lives
// in src/data/storeCatalog.json and src/data/storeBundles.json — no
// prices, titles or descriptions are written by hand in this component.

const SITE_URL = 'https://www.karimchaouki.com';

// Catalog groups. The counts in the sticky bar are computed from these
// against the live catalog (71 books: Practitioner 3, Project &
// implementation 28, Career 20, Novels 20).
const GROUPS = {
  practitioner: {
    barLabel: 'Practitioner guides',
    rowTitle: 'Practitioner guides',
    match: (b) => b.collection === 'Practitioner Books',
  },
  pim: {
    barLabel: 'Project & implementation',
    rowTitle: 'Project & implementation',
    match: (b) => b.collection === 'Project & Implementation Management',
  },
  career: {
    barLabel: 'Career',
    rowTitle: 'Career',
    match: (b) => b.collection === 'Career & Personal Development',
  },
  novels: {
    barLabel: 'Novels',
    rowTitle: 'Novels',
    match: (b) => b.collection === 'Corporate Drama Novels',
  },
};

// Shortcut-only groups (not in the sticky bar).
const PROJECTS_MATCH = (b) =>
  GROUPS.pim.match(b) || GROUPS.practitioner.match(b);
// Curated by Karim, 2027-01-01: the "I'm job hunting" shortcut shows
// exactly these books.
const JOB_HUNTING_SLUGS = [
  'the-strategic-job-search',
  'mastering-the-interview',
  'references-by-design',
  'beyond-the-salary-number',
  'back-to-a-job-that-moved-on',
];
const JOBHUNT_MATCH = (b) => JOB_HUNTING_SLUGS.includes(b.slug);

const groupCount = (match) => catalog.filter(match).length;

const PRICE_BANDS = [
  { key: 'under10', label: 'Under $10', match: (p) => p < 10 },
  { key: '10to30', label: '$10 to $30', match: (p) => p >= 10 && p < 30 },
  { key: '30to40', label: '$30 to $40', match: (p) => p >= 30 && p < 40 },
  { key: 'over40', label: 'Over $40', match: (p) => p >= 40 },
];

const START_HERE_SLUGS = [
  'project-management-mastery',
  'human-capital-management-implementation',
  'the-strategic-job-search',
];

const FAN_SLUGS = [
  'project-management-mastery',
  'human-capital-management-implementation',
  'the-pmo-and-transformation-playbook',
  'the-strategic-job-search',
  'the-blame-game',
];

const bySlug = (slug) => catalog.find((b) => b.slug === slug);
const byGroup = (key) => catalog.filter(GROUPS[key].match);

const newReleases = [...catalog]
  .sort((a, b) =>
    a.publicationDate < b.publicationDate
      ? 1
      : a.publicationDate > b.publicationDate
        ? -1
        : 0,
  )
  .slice(0, 12);

const firstSentence = (text) => {
  const t = String(text || '').replace(/\s+/g, ' ').trim();
  const m = t.match(/^.*?[.!?](?=\s|$)/);
  return m ? m[0] : t;
};

// Which books a bundle contains, for the mini cover stack on its card.
// The practitioner-guides bundle names its books in its `contents`
// string; the collection bundles cover their whole collection and the
// Complete Library covers the whole catalog.

// Project Collection membership verified on Payhip 2027-01-01: exactly
// the 20 C + E project books. These 8 sit in the same collection but are
// not in the bundle — the 5 practitioner guides belong to the
// Practitioner Guides bundle, and the 3 December books are only in the
// Complete Library.
const PROJECT_COLLECTION_EXCLUDED = [
  'from-need-to-specification',
  'where-change-takes-hold',
  'live-service-begins-at-design',
  'structure-follows-delivery',
  'proficiency-as-a-programme-outcome',
  'go-live-without-the-panic',
  'the-client-side-seat',
  'bilingual-delivery',
];

export const bundleMembers = (bundle) => {
  if (bundle.slug === 'career-collection') return byGroup('career');
  if (bundle.slug === 'project-collection') {
    return byGroup('pim').filter(
      (b) => !PROJECT_COLLECTION_EXCLUDED.includes(b.slug),
    );
  }
  if (bundle.slug === 'novels-set') return byGroup('novels');
  if (bundle.slug === 'practitioner-guides') {
    return catalog.filter((b) => bundle.contents.includes(b.title));
  }
  return catalog;
};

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

const clamp2 = {
  display: '-webkit-box',
  WebkitLineClamp: 2,
  WebkitBoxOrient: 'vertical',
  overflow: 'hidden',
};

const clamp3 = {
  display: '-webkit-box',
  WebkitLineClamp: 3,
  WebkitBoxOrient: 'vertical',
  overflow: 'hidden',
};

// The 3D book markup shared by the cards and the hero fan — the exact
// structure the .kc3d rules in App.css are written for. Do not change
// the class names or nesting: the hover-open behaviour keys off them.
export const Book3D = ({ book, eager = false }) => (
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
);

// Book card (redesign): 3D cover, category, title (2 lines max), one
// who-it's-for line (the first sentence of the book's own description),
// price, Buy Now, Details. The cover/title block and Details open the
// book's page in a new tab; Buy Now goes to Payhip in a new tab. The
// .store-book-card wrapper is what the .kc3d hover-open rules in
// App.css key off — the hover behaviour is unchanged. BookPage.jsx
// reuses this card for its related-books row.
export const BookCard = ({ book, position, eager = false }) => (
  <div className="store-book-card group flex flex-col h-full bg-white rounded-2xl border border-[#E2E8F0] shadow-sm overflow-hidden transition-all duration-300 hover:shadow-lg hover:border-[#2B6CB0]/40">
    <a
      href={`/store/${book.slug}`}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() =>
        trackEvent('store_click', { book_slug: book.slug, position })
      }
      className="flex flex-col flex-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#2B6CB0]"
      aria-label={`Read more about ${book.title} (opens in a new tab)`}
    >
      <div className="kc3d-zone">
        <Book3D book={book} eager={eager} />
      </div>
      <div className="flex flex-col flex-1 p-5 pb-0">
        <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-[#2B6CB0] mb-1">
          {book.collection}
        </p>
        <h3
          className="font-serif font-bold text-[#1A202C] text-lg leading-snug mb-2 group-hover:text-[#2B6CB0] transition-colors"
          style={{ ...clamp2, minHeight: '3.3rem' }}
        >
          {book.title}
        </h3>
        <p className="text-sm text-[#475569] leading-relaxed mb-4" style={clamp3}>
          {firstSentence(book.description)}
        </p>
      </div>
    </a>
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
      <a
        href={`/store/${book.slug}`}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() =>
          trackEvent('store_click', { book_slug: book.slug, position })
        }
        className="mt-3 block text-center text-sm font-semibold text-[#2B6CB0] hover:text-[#2563EB] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2B6CB0] rounded py-1"
        aria-label={`Details for ${book.title} (opens in a new tab)`}
      >
        Details
      </a>
    </div>
  </div>
);

// One swipeable shelf row of book cards, with arrow buttons and an
// optional "See all" that hands the row's filter to the catalog.
const BookRow = ({ id, title, sub, books, onSeeAll }) => {
  const scroller = useRef(null);
  const scrollBy = (dir) => {
    if (scroller.current) {
      scroller.current.scrollBy({ left: dir * 560, behavior: 'smooth' });
    }
  };
  return (
    <section aria-labelledby={`${id}-heading`} className="mb-14">
      <div className="flex items-end justify-between gap-4 mb-5">
        <div>
          <h2
            id={`${id}-heading`}
            className="text-2xl md:text-3xl font-serif font-bold text-[#1A202C]"
          >
            {title}
          </h2>
          {sub && <p className="text-[#475569] mt-1">{sub}</p>}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => scrollBy(-1)}
            aria-label={`Scroll ${title} row back`}
            className="hidden sm:flex h-11 w-11 items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-[#2B6CB0] hover:border-[#2B6CB0] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2B6CB0]"
          >
            <span aria-hidden="true">←</span>
          </button>
          <button
            type="button"
            onClick={() => scrollBy(1)}
            aria-label={`Scroll ${title} row forward`}
            className="hidden sm:flex h-11 w-11 items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-[#2B6CB0] hover:border-[#2B6CB0] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2B6CB0]"
          >
            <span aria-hidden="true">→</span>
          </button>
          {onSeeAll && (
            <button
              type="button"
              onClick={onSeeAll}
              className="ml-2 shrink-0 text-sm font-semibold text-[#2B6CB0] hover:text-[#2563EB] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2B6CB0] rounded py-2"
            >
              See all →
            </button>
          )}
        </div>
      </div>
      <div
        ref={scroller}
        className="row-scroll flex gap-5 overflow-x-auto pb-4 -mx-6 px-6 snap-x"
      >
        {books.map((book, i) => (
          <div key={book.slug} className="w-[240px] sm:w-[260px] shrink-0 snap-start">
            <BookCard book={book} position={i + 1} eager={i < 2} />
          </div>
        ))}
      </div>
    </section>
  );
};

// Bundle card: the five Payhip bundles, priced by the owner's rule at
// exactly 35% less than buying their books separately — `compareAt` is
// that separate total, struck through beside the bundle price, with the
// saving stated. Buy Now goes straight to the bundle's Payhip page (no
// bundle page exists in this store). The fanned mini covers are the
// first books the bundle contains.
export const BundleCard = ({ bundle }) => {
  const savings = bundle.compareAt - bundle.price;
  const members = bundleMembers(bundle);
  return (
    <div className="flex flex-col sm:flex-row h-full bg-white rounded-2xl border border-[#E2E8F0] shadow-sm overflow-hidden transition-all duration-300 hover:shadow-lg hover:border-[#2B6CB0]/40">
      <div className="sm:w-[190px] shrink-0">
        <img
          src={bundle.coverImage}
          alt={bundle.title}
          className="block w-full h-full object-cover"
          loading="lazy"
        />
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
        <div className="flex items-end gap-1 mb-4" aria-hidden="true">
          {members.slice(0, 3).map((b, i) => (
            <img
              key={b.slug}
              src={b.cover}
              alt=""
              width={600}
              height={894}
              loading="lazy"
              className="w-[38px] h-[57px] object-cover rounded-[3px] shadow-md border border-[#E2E8F0]"
              style={{
                transform: `rotate(${(i - 1) * 7}deg) translateY(${Math.abs(i - 1) * 3}px)`,
                zIndex: i === 1 ? 2 : 1,
              }}
            />
          ))}
          <span className="ml-3 text-xs font-semibold text-[#64748B]">
            {bundle.bookCount} books included
          </span>
        </div>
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

const SHORTCUTS = [
  {
    key: 'projects',
    title: 'I deliver projects',
    sub: 'Implementation, HCM, PMO, risk',
    match: PROJECTS_MATCH,
    coverSlug: 'project-management-mastery',
  },
  {
    key: 'grow',
    title: 'I want to grow',
    sub: 'Leadership, influence, promotion',
    match: GROUPS.career.match,
    coverSlug: 'from-employee-to-leader',
  },
  {
    key: 'jobhunt',
    title: "I'm job hunting",
    sub: 'Search, interviews, reinvention',
    match: JOBHUNT_MATCH,
    coverSlug: 'the-strategic-job-search',
  },
  {
    key: 'story',
    title: 'I want a story',
    sub: 'Corporate drama novels',
    match: GROUPS.novels.match,
    coverSlug: 'the-blame-game',
  },
];

export default function StorePage() {
  // filter: { type: 'all' } | { type: 'group', key } | { type: 'match', key, label, match }
  const [filter, setFilter] = useState({ type: 'all' });
  const [query, setQuery] = useState('');
  const [searchFocus, setSearchFocus] = useState(false);
  const [priceBand, setPriceBand] = useState('all');
  const [sort, setSort] = useState('featured');
  const [visibleCount, setVisibleCount] = useState(12);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const scrollToCatalog = () => {
    const el = document.getElementById('catalog');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const applyFilter = (next, scroll = true) => {
    setFilter(next);
    setVisibleCount(12);
    if (scroll) scrollToCatalog();
  };

  const clearAll = () => {
    setFilter({ type: 'all' });
    setPriceBand('all');
    setQuery('');
    setVisibleCount(12);
  };

  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return catalog
      .filter((b) =>
        `${b.title} ${b.subtitle || ''}`.toLowerCase().includes(q),
      )
      .slice(0, 8);
  }, [query]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = catalog.filter((book) => {
      if (filter.type === 'group' && !GROUPS[filter.key].match(book)) {
        return false;
      }
      if (filter.type === 'match' && !filter.match(book)) return false;
      if (priceBand !== 'all') {
        const band = PRICE_BANDS.find((b) => b.key === priceBand);
        if (band && !band.match(book.price)) return false;
      }
      if (!q) return true;
      const haystack = [
        book.title,
        book.subtitle || '',
        book.author,
        book.category,
        book.description,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
    list = [...list];
    if (sort === 'price-asc') list.sort((a, b) => a.price - b.price);
    if (sort === 'price-desc') list.sort((a, b) => b.price - a.price);
    if (sort === 'title-az') {
      list.sort((a, b) => a.title.localeCompare(b.title));
    }
    if (sort === 'newest') {
      list.sort((a, b) =>
        a.publicationDate < b.publicationDate
          ? 1
          : a.publicationDate > b.publicationDate
            ? -1
            : 0,
      );
    }
    return list;
  }, [query, filter, priceBand, sort]);

  const activeChips = [];
  if (filter.type === 'group') {
    activeChips.push({
      label: GROUPS[filter.key].barLabel,
      clear: () => applyFilter({ type: 'all' }, false),
    });
  }
  if (filter.type === 'match') {
    activeChips.push({
      label: filter.label,
      clear: () => applyFilter({ type: 'all' }, false),
    });
  }
  if (priceBand !== 'all') {
    const band = PRICE_BANDS.find((b) => b.key === priceBand);
    if (band) {
      activeChips.push({ label: band.label, clear: () => setPriceBand('all') });
    }
  }
  if (query.trim()) {
    activeChips.push({
      label: `“${query.trim()}”`,
      clear: () => setQuery(''),
    });
  }

  const barButtonClass = (active) =>
    `shrink-0 rounded-full px-4 py-2.5 text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2B6CB0] ${
      active
        ? 'bg-[#2B6CB0] text-white'
        : 'text-[#475569] hover:text-[#2B6CB0]'
    }`;

  const filterPanel = (
    <div>
      <fieldset className="mb-7">
        <legend className="text-sm font-semibold text-[#1A202C] mb-3">
          Category
        </legend>
        <div className="space-y-1">
          {[
            { label: `All books (${catalog.length})`, value: 'all' },
            ...Object.entries(GROUPS).map(([key, g]) => ({
              label: `${g.barLabel} (${groupCount(g.match)})`,
              value: key,
            })),
          ].map((opt) => {
            const checked =
              opt.value === 'all'
                ? filter.type === 'all'
                : filter.type === 'group' && filter.key === opt.value;
            return (
              <label
                key={opt.value}
                className="flex items-center gap-2.5 py-1.5 text-sm text-[#475569] cursor-pointer"
              >
                <input
                  type="radio"
                  name="store-category"
                  checked={checked}
                  onChange={() =>
                    applyFilter(
                      opt.value === 'all'
                        ? { type: 'all' }
                        : { type: 'group', key: opt.value },
                      false,
                    )
                  }
                  className="h-4 w-4 accent-[#2B6CB0]"
                />
                {opt.label}
              </label>
            );
          })}
        </div>
      </fieldset>
      <fieldset>
        <legend className="text-sm font-semibold text-[#1A202C] mb-3">
          Price
        </legend>
        <div className="space-y-1">
          {[{ key: 'all', label: 'Any price' }, ...PRICE_BANDS].map((band) => (
            <label
              key={band.key}
              className="flex items-center gap-2.5 py-1.5 text-sm text-[#475569] cursor-pointer"
            >
              <input
                type="radio"
                name="store-price"
                checked={priceBand === band.key}
                onChange={() => {
                  setPriceBand(band.key);
                  setVisibleCount(12);
                }}
                className="h-4 w-4 accent-[#2B6CB0]"
              />
              {band.label}
            </label>
          ))}
        </div>
      </fieldset>
    </div>
  );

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
        {/* Hero: headline, search with suggestions, fanned 3D stack */}
        <section className="relative overflow-hidden bg-[#F0F4F8] pt-32 pb-16 px-6">
          <div className="relative z-10 max-w-[1200px] mx-auto grid gap-10 lg:grid-cols-[1fr_400px] items-center">
            <div>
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
                Find the book for your next move
              </h1>
              <p className="text-xl text-[#475569] leading-relaxed mb-8 max-w-2xl">
                eBooks by Karim Chaouki for the people who deliver change for
                a living — project and implementation managers, PMO leaders,
                and professionals building a career in delivery — plus a shelf
                of corporate drama novels set in the same world.
              </p>
              <div className="relative max-w-2xl">
                <label htmlFor="store-search" className="sr-only">
                  Search books
                </label>
                <input
                  id="store-search"
                  type="search"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setVisibleCount(12);
                  }}
                  onFocus={() => setSearchFocus(true)}
                  onBlur={() => setSearchFocus(false)}
                  placeholder="Try “go-live”, “interview”, “PMO” or “risk”"
                  autoComplete="off"
                  className="w-full rounded-[10px] border border-[#E2E8F0] bg-white px-5 py-4 text-base text-[#1A202C] placeholder:text-[#94A3B8] shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2B6CB0]"
                />
                {searchFocus && suggestions.length > 0 && (
                  <ul className="absolute inset-x-0 top-full mt-2 z-40 bg-white border border-[#E2E8F0] rounded-[10px] shadow-lg overflow-hidden text-left">
                    {suggestions.map((b) => (
                      <li key={b.slug}>
                        <a
                          href={`/store/${b.slug}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() =>
                            trackEvent('store_click', { book_slug: b.slug })
                          }
                          className="flex items-baseline justify-between gap-4 px-5 py-3 hover:bg-[#F0F4F8] focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#2B6CB0]"
                        >
                          <span className="min-w-0">
                            <span className="block font-semibold text-[#1A202C] truncate">
                              {b.title}
                            </span>
                            {b.subtitle && (
                              <span className="block text-sm text-[#64748B] truncate">
                                {b.subtitle}
                              </span>
                            )}
                          </span>
                          <span className="shrink-0 font-bold text-[#1A202C]">
                            ${b.price.toFixed(2)}
                          </span>
                        </a>
                      </li>
                    ))}
                    <li>
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={scrollToCatalog}
                        className="w-full px-5 py-3 text-left text-sm font-semibold text-[#2B6CB0] hover:bg-[#F0F4F8] focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#2B6CB0]"
                      >
                        See all results in the catalog ↓
                      </button>
                    </li>
                  </ul>
                )}
              </div>
              <p className="text-sm text-[#64748B] mt-4 max-w-2xl">
                Every book is a one-time purchase with no subscription.
                Clicking a book opens its page in a new tab; Buy Now opens
                its Payhip product page — checkout, payment and delivery are
                handled by Payhip.
              </p>
            </div>

            {/* Fanned stack of real covers — each book opens its page */}
            <div className="fan-stage relative h-[320px] hidden lg:block" aria-label="Featured books">
              {FAN_SLUGS.map((slug, i) => {
                const book = bySlug(slug);
                if (!book) return null;
                const positions = [
                  { left: 0, top: 26, rot: -15 },
                  { left: 52, top: 6, rot: -7 },
                  { left: 104, top: 0, rot: 0 },
                  { left: 156, top: 6, rot: 7 },
                  { left: 208, top: 26, rot: 15 },
                ];
                const p = positions[i];
                return (
                  <div
                    key={slug}
                    className="fan-item"
                    style={{ left: p.left, top: p.top, animationDelay: `${i * 0.7}s`, zIndex: 5 - Math.abs(i - 2) }}
                  >
                    <div style={{ transform: `rotate(${p.rot}deg)` }}>
                      <a
                        href={`/store/${book.slug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() =>
                          trackEvent('store_click', { book_slug: book.slug })
                        }
                        aria-label={`Read more about ${book.title} (opens in a new tab)`}
                        className="block focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2B6CB0] rounded"
                      >
                        <div className="kc3d-zone fan-zone">
                          <Book3D book={book} eager />
                        </div>
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Shortcuts: each applies its catalog filter */}
        <section aria-label="Start with a goal" className="px-6 pt-12">
          <div className="max-w-[1200px] mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {SHORTCUTS.map((s) => {
              const cover = bySlug(s.coverSlug);
              return (
                <button
                  key={s.key}
                  type="button"
                  onClick={() =>
                    applyFilter({ type: 'match', key: s.key, label: s.title, match: s.match })
                  }
                  className="flex items-center gap-4 text-left bg-white border border-[#E2E8F0] rounded-2xl p-5 min-h-[44px] shadow-sm transition-all duration-300 hover:shadow-md hover:border-[#2B6CB0]/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2B6CB0]"
                >
                  {cover && (
                    <img
                      src={cover.cover}
                      alt=""
                      aria-hidden="true"
                      width={600}
                      height={894}
                      loading="lazy"
                      className="mini3d w-[36px] h-[54px] object-cover rounded-[3px] shrink-0"
                    />
                  )}
                  <span>
                    <span className="block font-serif font-bold text-[#1A202C] text-lg leading-snug">
                      {s.title}
                    </span>
                    <span className="block text-sm text-[#64748B] mt-0.5">
                      {s.sub}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Sticky category bar — counts computed from the catalog */}
        <div className="sticky top-20 z-40 mt-12 bg-white/95 backdrop-blur border-y border-[#E2E8F0]">
          <div className="max-w-[1200px] mx-auto px-6 lg:px-8 flex gap-1.5 overflow-x-auto py-2.5 row-scroll">
            <button
              type="button"
              onClick={() => applyFilter({ type: 'all' })}
              className={barButtonClass(filter.type === 'all')}
            >
              All {catalog.length}
            </button>
            {Object.entries(GROUPS).map(([key, g]) => (
              <button
                key={key}
                type="button"
                onClick={() => applyFilter({ type: 'group', key })}
                className={barButtonClass(
                  filter.type === 'group' && filter.key === key,
                )}
              >
                {g.barLabel} {groupCount(g.match)}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                const el = document.getElementById('bundles');
                if (el) el.scrollIntoView({ behavior: 'smooth' });
              }}
              className={barButtonClass(false)}
            >
              Bundles {bundles.length}
            </button>
          </div>
        </div>

        <div className="max-w-[1200px] mx-auto px-6 lg:px-8 py-14">
          {/* Start here */}
          <section aria-labelledby="start-here-heading" className="mb-14">
            <h2
              id="start-here-heading"
              className="text-2xl md:text-3xl font-serif font-bold text-[#1A202C] mb-2"
            >
              Start here
            </h2>
            <p className="text-[#475569] mb-6">Three places to begin.</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {START_HERE_SLUGS.map((slug, i) => {
                const book = bySlug(slug);
                return book ? (
                  <BookCard key={slug} book={book} position={i + 1} eager />
                ) : null;
              })}
            </div>
          </section>

          {/* New releases, by publication date */}
          <BookRow
            id="new-releases"
            title="New releases"
            books={newReleases}
            onSeeAll={() => {
              setSort('newest');
              applyFilter({ type: 'all' });
            }}
          />

          {/* Bundles */}
          <section id="bundles" aria-labelledby="bundles-heading" className="mb-14 scroll-mt-32">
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

          {/* One row per category */}
          {Object.entries(GROUPS).map(([key, g]) => (
            <BookRow
              key={key}
              id={`row-${key}`}
              title={g.rowTitle}
              books={byGroup(key)}
              onSeeAll={() => applyFilter({ type: 'group', key })}
            />
          ))}
        </div>

        {/* Free go-live checklist — the site's existing lead-magnet
            component and Beehiiv mechanism, with its unticked consent
            checkbox. No new signup backend. */}
        <div className="border-t border-[#E2E8F0]">
          <LeadMagnetDownload slug="hcm-go-live-checklist" />
        </div>

        {/* Full catalog */}
        <section
          id="catalog"
          aria-labelledby="catalog-heading"
          className="scroll-mt-32 border-t border-[#E2E8F0]"
        >
          <div className="max-w-[1200px] mx-auto px-6 lg:px-8 py-14">
            <h2
              id="catalog-heading"
              className="text-2xl md:text-3xl font-serif font-bold text-[#1A202C] mb-6"
            >
              Full catalog
            </h2>

            <button
              type="button"
              onClick={() => setFiltersOpen((v) => !v)}
              aria-expanded={filtersOpen}
              className="lg:hidden mb-5 inline-flex items-center gap-2 rounded-[10px] border border-[#E2E8F0] bg-white px-5 py-3 min-h-[44px] font-semibold text-[#1A202C] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2B6CB0]"
            >
              Filters {filtersOpen ? '▲' : '▼'}
            </button>

            <div className="lg:grid lg:grid-cols-[240px_1fr] lg:gap-10 items-start">
              <aside
                aria-label="Catalog filters"
                className={`${filtersOpen ? 'block' : 'hidden'} lg:block mb-8 lg:mb-0 bg-white lg:bg-transparent border border-[#E2E8F0] lg:border-0 rounded-2xl lg:rounded-none p-5 lg:p-0`}
              >
                {filterPanel}
              </aside>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
                  <p className="text-sm text-[#64748B]" role="status">
                    {filtered.length} of {catalog.length} books
                  </p>
                  <div className="flex items-center gap-2">
                    <label htmlFor="store-sort" className="text-sm font-medium text-[#1A202C]">
                      Sort by
                    </label>
                    <select
                      id="store-sort"
                      value={sort}
                      onChange={(e) => setSort(e.target.value)}
                      className="rounded-[10px] border border-[#E2E8F0] bg-white px-3 py-2.5 min-h-[44px] text-sm text-[#1A202C] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2B6CB0]"
                    >
                      <option value="featured">Featured</option>
                      <option value="newest">Newest</option>
                      <option value="price-asc">Price: low to high</option>
                      <option value="price-desc">Price: high to low</option>
                      <option value="title-az">Title: A–Z</option>
                    </select>
                  </div>
                </div>

                {activeChips.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 mb-6">
                    {activeChips.map((chip) => (
                      <button
                        key={chip.label}
                        type="button"
                        onClick={chip.clear}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#F0F4F8] border border-[#E2E8F0] px-3.5 py-2 text-sm font-medium text-[#1A202C] hover:border-[#2B6CB0] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2B6CB0]"
                        aria-label={`Remove filter ${chip.label}`}
                      >
                        {chip.label} <span aria-hidden="true">✕</span>
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={clearAll}
                      className="text-sm font-semibold text-[#2B6CB0] hover:text-[#2563EB] px-2 py-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2B6CB0] rounded"
                    >
                      Clear all
                    </button>
                  </div>
                )}

                {filtered.length === 0 ? (
                  <div className="rounded-2xl border border-[#E2E8F0] bg-[#F0F4F8] px-8 py-12 text-center">
                    <p className="text-lg text-[#1A202C] font-serif font-bold mb-2">
                      No books match your search
                    </p>
                    <p className="text-[#475569] mb-6">
                      Try a different keyword — or start from a category:
                    </p>
                    <div className="flex flex-wrap justify-center gap-2.5">
                      {Object.entries(GROUPS).map(([key, g]) => (
                        <button
                          key={key}
                          type="button"
                          onClick={() => {
                            setQuery('');
                            applyFilter({ type: 'group', key }, false);
                          }}
                          className="rounded-full bg-white border border-[#E2E8F0] px-4 py-2.5 min-h-[44px] text-sm font-semibold text-[#2B6CB0] hover:border-[#2B6CB0] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2B6CB0]"
                        >
                          {g.barLabel} ({groupCount(g.match)})
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={clearAll}
                        className="rounded-full bg-[#2B6CB0] px-4 py-2.5 min-h-[44px] text-sm font-semibold text-white hover:bg-[#2563EB] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2B6CB0]"
                      >
                        Clear search and filters
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-6">
                      {filtered.slice(0, visibleCount).map((book, i) => (
                        <BookCard key={book.slug} book={book} position={i + 1} />
                      ))}
                    </div>
                    {visibleCount < filtered.length && (
                      <div className="text-center mt-10">
                        <button
                          type="button"
                          onClick={() =>
                            setVisibleCount((c) => c + 12)
                          }
                          className="inline-flex items-center gap-2 rounded-[10px] bg-[#2B6CB0] px-8 py-3.5 min-h-[44px] font-semibold text-white transition-colors hover:bg-[#2563EB] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2B6CB0] focus-visible:ring-offset-2"
                        >
                          Load more ({filtered.length - visibleCount} remaining)
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        </section>
      </main>
    </>
  );
}
