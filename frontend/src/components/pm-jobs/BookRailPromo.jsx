import React from 'react';
import { PM_JOBS_THEME } from '../../lib/pmJobs';
import {
  BOOK_PRODUCT_URL,
  BOOK_COVER_SRC,
  LINKEDIN_PROFILE_URL,
  trackEvent,
} from './BookPromoBanner';

// Right-rail book promo, for very wide viewports: a rotating carousel of
// Karim's three practitioner guides.
//
// Placement math (no overlap with page content, by construction): the
// rail is w-40 = 160px wide, fixed 12px from the right edge — a 172px
// footprint in the right margin. It renders only at min-width 1520px.
// On the job board the content column is max-w-6xl = 1152px, centred, so
// at 1520px each side margin is 184px and holds the footprint with
// clearance to spare (at 1536px — a 1920px screen at 125-percent
// scaling: margin 192px, clearance 20px); the under-hero BookPromoBanner
// hides itself at the same width, so exactly one presentation is ever
// visible there. On blog articles the column is max-w-3xl = 768px, so
// the margins are wider still. Below 1520px the rail is display:none on
// both pages.
//
// The rail is position:fixed and vertically centred, so it stays in
// view while the page scrolls. Centring (rather than anchoring under
// the header) keeps it away from circular back-to-top buttons in the
// bottom-right corner; the rail is also z-30, below the fixed site
// header (z-50), so it can never paint or click above it.
//
// Two variants, one component:
// - board (default): mounted by the PmJobs page; no intro.
// - blog: mounted by BlogPost on every article; adds a short
//   reader-facing intro above the books connecting the article to them.
//
// Rotation: slides auto-advance every 8 seconds with a soft fade, all
// slides share one grid cell so the rail's footprint never changes
// height between books. Dot buttons jump to a book and reset the
// timer; hovering the rail pauses rotation.
//
// Analytics: like the banner, the rail fires book_banner_view through
// an IntersectionObserver (once per mount). A display:none element
// never intersects, so at any viewport width only the visible
// presentation can fire it. Click events carry the clicked book's
// product URL as the event label, plus a book_id, so the three books
// are distinguishable in reports.
const BOOKS = [
  {
    id: 'hcm-implementation',
    coverSrc: BOOK_COVER_SRC,
    coverAlt: "Cover of 'Human Capital Management Implementation' by Karim Chaouki",
    productUrl: BOOK_PRODUCT_URL,
    eyebrow: 'New to HCM?',
    headline: 'Starting your HCM career? Learn how implementations really work.',
    stats:
      '124 chapters · 11 case studies · 22-appendix toolkit · 1,104 pages · PDF + EPUB',
    showLinkedIn: true,
    dotLabel: "Show book 1 of 3: 'Human Capital Management Implementation'",
  },
  {
    id: 'pm-mastery',
    coverSrc: '/images/pm-mastery-book-cover.webp',
    coverAlt: "Cover of 'Project Management Mastery' by Karim Chaouki",
    productUrl: 'https://payhip.com/b/BcKXT',
    eyebrow: 'The Complete Practitioner Guides · Book 1',
    headline:
      'The complete practitioner guide to planning, leading, and delivering successful projects.',
    stats: '24 chapters · 451 pages',
    showLinkedIn: false,
    dotLabel: "Show book 2 of 3: 'Project Management Mastery'",
  },
  {
    id: 'pmo-playbook',
    coverSrc: '/images/pmo-playbook-cover.webp',
    coverAlt: "Cover of 'The PMO & Transformation Playbook' by Karim Chaouki",
    productUrl: 'https://payhip.com/b/uopkK',
    eyebrow: 'The Complete Practitioner Guides · Book 2',
    headline:
      'The complete practitioner guide to building PMOs and leading enterprise change.',
    stats: '34 chapters · 609 pages',
    showLinkedIn: false,
    dotLabel: "Show book 3 of 3: 'The PMO & Transformation Playbook'",
  },
];

const ROTATE_MS = 8000;

const BookRailPromo = ({ variant = 'board' }) => {
  const isBlog = variant === 'blog';
  const placement = isBlog ? 'blog-right-rail' : 'pm-jobs-right-rail';
  const railRef = React.useRef(null);
  const [index, setIndex] = React.useState(0);
  const [paused, setPaused] = React.useState(false);

  React.useEffect(() => {
    const node = railRef.current;
    if (!node) return;

    let viewed = false;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && !viewed) {
            viewed = true;
            trackEvent('book_banner_view', {
              event_category: 'engagement',
              event_label: placement,
            });
          }
        });
      },
      { threshold: 0.25 }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [placement]);

  // Auto-rotation. The timer restarts whenever the slide changes
  // (including dot clicks) or the pause state toggles.
  React.useEffect(() => {
    if (paused) return undefined;
    const id = window.setInterval(() => {
      setIndex((i) => (i + 1) % BOOKS.length);
    }, ROTATE_MS);
    return () => window.clearInterval(id);
  }, [paused, index]);

  const handleClick = (book) => {
    trackEvent('book_banner_click', {
      event_category: 'outbound',
      event_label: book.productUrl,
      placement,
      book_id: book.id,
    });
  };

  const handleLinkedInClick = () => {
    trackEvent('book_banner_linkedin_click', {
      event_category: 'outbound',
      event_label: LINKEDIN_PROFILE_URL,
      placement,
    });
  };

  const renderSlide = (book, i) => {
    const active = i === index;
    return (
      <div
        key={book.id}
        className="flex flex-col items-center text-center transition-opacity duration-700"
        style={{
          gridArea: '1 / 1',
          opacity: active ? 1 : 0,
          pointerEvents: active ? 'auto' : 'none',
        }}
        aria-hidden={!active}
      >
        {/* Standing book — the approved front cover, angled in 3D with a
            spine shade, a light sheen and a floor shadow. Clicks through
            to the Payhip product page. */}
        <a
          href={book.productUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => handleClick(book)}
          aria-label="Get the book on Payhip"
          tabIndex={active ? 0 : -1}
          className="block rounded-sm focus:outline-none focus:ring-2 focus:ring-offset-2"
          style={{ ['--tw-ring-color']: PM_JOBS_THEME.teal }}
        >
          <div style={{ perspective: '700px' }}>
            <div
              className="relative"
              style={{
                transform: 'rotateY(-16deg) rotateX(3deg)',
                transformStyle: 'preserve-3d',
                boxShadow: '14px 18px 26px rgba(0, 0, 0, 0.45)',
                borderRadius: '2px 6px 6px 2px',
              }}
            >
              <img
                src={book.coverSrc}
                alt={book.coverAlt}
                className="block h-32 w-auto"
                style={{ borderRadius: '2px 6px 6px 2px' }}
              />
              <div
                aria-hidden="true"
                className="absolute inset-y-0 left-0 w-[9px] pointer-events-none"
                style={{
                  background:
                    'linear-gradient(90deg, rgba(0,0,0,0.38), rgba(255,255,255,0.10) 55%, rgba(0,0,0,0.10))',
                  borderRadius: '2px 0 0 2px',
                }}
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 pointer-events-none"
                style={{
                  background:
                    'linear-gradient(100deg, rgba(255,255,255,0.16) 0%, rgba(255,255,255,0) 42%)',
                  borderRadius: '2px 6px 6px 2px',
                }}
              />
            </div>
          </div>
          <div
            aria-hidden="true"
            className="mx-3 mt-2.5 h-2.5 rounded-full"
            style={{
              background:
                'radial-gradient(ellipse at center, rgba(0,0,0,0.5) 0%, rgba(0,0,0,0) 70%)',
              filter: 'blur(2px)',
            }}
          />
        </a>

        <span
          className="mt-4 inline-block text-xs font-semibold uppercase tracking-[0.15em]"
          style={{ color: PM_JOBS_THEME.teal }}
        >
          {book.eyebrow}
        </span>

        <h2 className="mt-1.5 font-serif text-[15px] font-bold leading-snug">
          {book.headline}
        </h2>

        <p className="mt-2 text-xs leading-relaxed text-slate-300">{book.stats}</p>

        {book.showLinkedIn && (
          <p className="mt-3 text-[13px] leading-relaxed text-slate-200">
            New graduate or entry-level in HCM? Message me on{' '}
            <a
              href={LINKEDIN_PROFILE_URL}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleLinkedInClick}
              tabIndex={active ? 0 : -1}
              className="font-semibold underline underline-offset-2 focus:outline-none focus:ring-2 focus:ring-offset-2"
              style={{ color: PM_JOBS_THEME.teal, ['--tw-ring-color']: PM_JOBS_THEME.teal }}
            >
              LinkedIn
            </a>{' '}
            and I will send you a discount.
          </p>
        )}

        <a
          href={book.productUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => handleClick(book)}
          tabIndex={active ? 0 : -1}
          className="mt-4 inline-flex w-full items-center justify-center gap-2 px-4 py-3 rounded-lg font-semibold text-sm transition-all focus:outline-none focus:ring-2 focus:ring-offset-2 whitespace-nowrap"
          style={{
            backgroundColor: PM_JOBS_THEME.teal,
            color: PM_JOBS_THEME.navy,
            ['--tw-ring-color']: PM_JOBS_THEME.teal,
          }}
        >
          Get the book →
        </a>
      </div>
    );
  };

  return (
    <aside
      ref={railRef}
      aria-label="Book recommendations by Karim Chaouki"
      className="hidden min-[1520px]:flex fixed right-3 top-1/2 -translate-y-1/2 z-30 w-40 flex-col items-center text-center rounded-2xl p-4 text-white shadow-xl"
      style={{
        background: `linear-gradient(160deg, ${PM_JOBS_THEME.navy} 0%, #16283f 100%)`,
      }}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {isBlog && (
        <div className="mb-4">
          <h2 className="font-serif text-[15px] font-bold leading-snug">
            Like what you're reading?
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
            The books go all the way. Everything here, expanded into complete
            practitioner guides with the templates and checklists included. Grab
            your copies and put it to work.
          </p>
        </div>
      )}

      <div className="grid w-full">{BOOKS.map(renderSlide)}</div>

      <div className="mt-4 flex items-center justify-center gap-2">
        {BOOKS.map((book, i) => (
          <button
            key={book.id}
            type="button"
            aria-label={book.dotLabel}
            aria-current={i === index ? 'true' : undefined}
            onClick={() => setIndex(i)}
            className="h-2 w-2 rounded-full transition-all focus:outline-none focus:ring-2 focus:ring-offset-2"
            style={{
              backgroundColor: i === index ? PM_JOBS_THEME.teal : 'rgba(255,255,255,0.35)',
              ['--tw-ring-color']: PM_JOBS_THEME.teal,
            }}
          />
        ))}
      </div>
    </aside>
  );
};

export default BookRailPromo;
