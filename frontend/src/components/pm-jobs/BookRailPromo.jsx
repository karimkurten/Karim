import React from 'react';
import { PM_JOBS_THEME } from '../../lib/pmJobs';
import {
  BOOK_PRODUCT_URL,
  BOOK_COVER_SRC,
  LINKEDIN_PROFILE_URL,
  trackEvent,
} from './BookPromoBanner';

// Right-rail book promo, for very wide viewports: ONE static, light card
// listing Karim's three practitioner guides.
//
// Design (rebuilt 2026-12-24 to Karim's direction, replacing the rotating
// carousel he rejected as heavy and pushy): a quiet sidebar-widget card —
// light surface, thin border, small cover thumbnails, all three books
// visible at once, no rotation, no dots, no animation beyond link
// hover. The board variant heads the card "Books by Karim Chaouki"; the
// blog variant adds a short reader-facing intro connecting the article
// to the books. The footer carries the graduate-discount line (LinkedIn
// link, wording as approved). No prices and no discount codes appear
// anywhere in the card.
//
// Colours run through the --pmj-* variables (index.css :root / .dark),
// so on the job board the card is white with dark text in light mode
// and a dark slate surface with light text in the board's dark mode;
// blog pages render the light design.
//
// Placement (never overlaps content, never covers the top): the card is
// position:fixed in the right margin, 12px from the right edge, its top
// at 120px — 40px clear of the fixed h-20 (80px) site header — and
// z-30, below the header's z-50. Width is 248px (a 260px footprint).
// On blog articles the card is additionally bounded top and bottom
// (Karim, 2026-12-24, from two screenshots: "the rail should stop
// here from top" and "stop here from the bottom so it wont overlap on
// any content"). It stays hidden while the reader is at the article's
// title block, fades in once they have scrolled 260px into the
// article, and fades back out before it can float over the
// end-of-article sections: BlogPost.jsx drops a #book-rail-end
// sentinel right after the article body, and the card hides while
// that sentinel is within the card's footprint plus 24px. The board
// variant is unaffected and shows as soon as its width gate passes.
// The visibility gates follow each page's margin math:
// - blog articles (centred max-w-3xl = 768px column): at 1520px the
//   side margins are 376px, so the card shows from min-width 1520px;
// - job board (centred max-w-6xl = 1152px column): the card also
//   shows from min-width 1520px, in two bands. From 1700px the full
//   248px card fits the 274px margin. In the 1520–1699px band the
//   margin is only 184–274px, so the board card switches to a compact
//   172px text-only variant (cover thumbnails hidden) that fits the
//   184px margin at 1520px without overlapping the results column.
//   (Gate history: the board originally showed from 1520px; on
//   2026-12-24 the gate was raised to 1700px, which in practice meant
//   the rail never appeared — a 1920px screen at 125% OS scaling is
//   only 1536 CSS px wide — and the 1520–1699px band showed no book
//   promo at all, the under-hero banner ending at 1519px. Restored
//   2026-12-25 per Karim's "keep it on the job board": gate back to
//   1520px with the compact band added so the no-overlap rule holds.)
//   The under-hero banner covers 768–1519px and the bottom bar
//   covers phones, so exactly one presentation shows at any width.
// Below the gates the card is display:none on both pages. A max-height
// with its own scroll is a safety valve for very short viewports only.
//
// Analytics: like the banner, the card fires book_banner_view through
// an IntersectionObserver (once per mount). A display:none element
// never intersects, so only the visible presentation can fire it; the
// same holds while the blog card is scroll-hidden (visibility:hidden
// does not intersect), so the view event fires only when the card has
// actually appeared on screen.
// Book clicks fire book_banner_click with the book's product URL as
// the label plus a book_id; the footer link fires
// book_banner_linkedin_click.
//
// Amazon links (added 2026-12-25, Karim): the two books also sold
// on Amazon carry a small "Also on Amazon" text link under "View
// the book", pointing at the book's Amazon product page; those
// clicks fire book_banner_click with the Amazon URL as the label
// and store "amazon". The HCM book is not sold on Amazon and has
// no such link. No prices and no discount text in the rail.
const BOOKS = [
  {
    id: 'hcm-implementation',
    coverSrc: BOOK_COVER_SRC,
    coverAlt: "Cover of 'Human Capital Management Implementation' by Karim Chaouki",
    productUrl: BOOK_PRODUCT_URL,
    title: 'Human Capital Management Implementation',
    stats: '124 chapters · 1,104 pages',
  },
  {
    id: 'pm-mastery',
    coverSrc: '/images/pm-mastery-book-cover.webp',
    coverAlt: "Cover of 'Project Management Mastery' by Karim Chaouki",
    productUrl: 'https://payhip.com/b/BcKXT',
    amazonUrl: 'https://www.amazon.com/dp/B0HVMRJYM6',
    title: 'Project Management Mastery',
    stats: '24 chapters · 451 pages',
  },
  {
    id: 'pmo-playbook',
    coverSrc: '/images/pmo-playbook-cover.webp',
    coverAlt: "Cover of 'The PMO & Transformation Playbook' by Karim Chaouki",
    productUrl: 'https://payhip.com/b/uopkK',
    amazonUrl: 'https://www.amazon.com/dp/B0HXPQHH9V',
    title: 'The PMO & Transformation Playbook',
    stats: '34 chapters · 609 pages',
  },
];

// Blog bottom bound: true once BlogPost's end-of-article sentinel
// (#book-rail-end, rendered right after the article body) has
// scrolled up into the space the fixed card would occupy — the
// card's top offset (120px) plus its rendered height — with a 24px
// buffer, so the card clears out before it can overlap the
// newsletter / related-articles / footer sections. No sentinel on
// the page (or not found) means no bottom bound.
const sentinelReached = (cardHeight) => {
  if (typeof document === 'undefined') return false;
  const sentinel = document.getElementById('book-rail-end');
  if (!sentinel) return false;
  return sentinel.getBoundingClientRect().top <= 120 + (cardHeight || 0) + 24;
};

const BookRailPromo = ({ variant = 'board' }) => {
  const isBlog = variant === 'blog';
  const placement = isBlog ? 'blog-right-rail' : 'pm-jobs-right-rail';
  const railRef = React.useRef(null);
  // Blog variant only: whether the reader is currently inside the
  // article body (past the title block, before the end sections).
  // Initialised from the live scroll position so a mid-article
  // refresh shows the card immediately; the effect's first check
  // then applies the bottom bound.
  const [inArticle, setInArticle] = React.useState(
    () => typeof window !== 'undefined' && isBlog && window.scrollY >= 260
  );

  React.useEffect(() => {
    if (!isBlog) return undefined;

    const check = () => {
      const cardHeight = railRef.current ? railRef.current.offsetHeight : 0;
      setInArticle(window.scrollY >= 260 && !sentinelReached(cardHeight));
    };

    check();
    window.addEventListener('scroll', check, { passive: true });
    window.addEventListener('resize', check);
    return () => {
      window.removeEventListener('scroll', check);
      window.removeEventListener('resize', check);
    };
  }, [isBlog]);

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

  const handleClick = (book) => {
    trackEvent('book_banner_click', {
      event_category: 'outbound',
      event_label: book.productUrl,
      placement,
      book_id: book.id,
    });
  };

  const handleAmazonClick = (book) => {
    trackEvent('book_banner_click', {
      event_category: 'outbound',
      event_label: book.amazonUrl,
      placement,
      book_id: book.id,
      store: 'amazon',
    });
  };

  const handleLinkedInClick = () => {
    trackEvent('book_banner_linkedin_click', {
      event_category: 'outbound',
      event_label: LINKEDIN_PROFILE_URL,
      placement,
    });
  };

  return (
    <aside
      ref={railRef}
      aria-label="Books by Karim Chaouki"
      className={`hidden min-[1520px]:flex fixed right-3 z-30 ${
        isBlog ? 'w-[248px]' : 'w-[172px] min-[1700px]:w-[248px]'
      } flex-col rounded-[14px] border`}
      style={{
        top: '120px',
        maxHeight: 'calc(100vh - 140px)',
        overflowY: 'auto',
        backgroundColor: 'var(--pmj-card-bg)',
        borderColor: 'var(--pmj-card-border)',
        boxShadow: '0 2px 10px rgba(15, 23, 42, 0.08)',
        // Blog variant: fade gently in/out at the top and bottom
        // bounds; while hidden it takes no clicks and is not visible.
        // (The board variant gets none of this and is always shown.)
        ...(isBlog
          ? {
              opacity: inArticle ? 1 : 0,
              visibility: inArticle ? 'visible' : 'hidden',
              pointerEvents: inArticle ? 'auto' : 'none',
              transition: inArticle
                ? 'opacity 200ms ease'
                : 'opacity 200ms ease, visibility 0s linear 200ms',
            }
          : {}),
      }}
    >
      <div className="px-4 pt-4 pb-3">
        {isBlog ? (
          <>
            <h2
              className="text-sm font-bold"
              style={{ color: PM_JOBS_THEME.heading }}
            >
              Enjoying the articles?
            </h2>
            <p
              className="mt-1 text-xs leading-relaxed"
              style={{ color: PM_JOBS_THEME.muted }}
            >
              They grew into my books — the complete guides, with the
              frameworks, templates, and checklists in full.
            </p>
          </>
        ) : (
          <h2
            className="text-sm font-bold"
            style={{ color: PM_JOBS_THEME.heading }}
          >
            Books by Karim Chaouki
          </h2>
        )}
      </div>

      <nav aria-label="Karim Chaouki's books" className="flex flex-col gap-1 px-2">
        {BOOKS.map((book) => (
          <div
            key={book.id}
            className="flex items-center gap-2.5 rounded-lg px-2 py-1.5"
          >
            <a
              href={book.productUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => handleClick(book)}
              aria-label={`${book.title} \u2014 view the book`}
              className={`shrink-0 rounded-[4px] focus:outline-none focus:ring-2 ${
                isBlog ? '' : 'hidden min-[1700px]:block'
              }`}
              style={{ ['--tw-ring-color']: PM_JOBS_THEME.accentText }}
            >
              <img
                src={book.coverSrc}
                alt={book.coverAlt}
                className="block h-[57px] w-[38px] rounded-[4px] border object-cover"
                style={{ borderColor: 'var(--pmj-card-border)' }}
              />
            </a>
            <span className="min-w-0">
              <a
                href={book.productUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => handleClick(book)}
                className="group block rounded focus:outline-none focus:ring-2"
                style={{ ['--tw-ring-color']: PM_JOBS_THEME.accentText }}
              >
                <span
                  className="block text-[13px] font-semibold leading-snug"
                  style={{ color: PM_JOBS_THEME.heading }}
                >
                  {book.title}
                </span>
                <span
                  className="block text-[11px]"
                  style={{ color: PM_JOBS_THEME.muted }}
                >
                  {book.stats}
                </span>
                <span
                  className="block text-xs font-semibold group-hover:underline"
                  style={{ color: PM_JOBS_THEME.accentText }}
                >
                  View the book
                </span>
              </a>
              {book.amazonUrl && (
                <a
                  href={book.amazonUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => handleAmazonClick(book)}
                  className="block rounded text-xs hover:underline focus:outline-none focus:ring-2"
                  style={{
                    color: PM_JOBS_THEME.muted,
                    ['--tw-ring-color']: PM_JOBS_THEME.accentText,
                  }}
                >
                  Also on Amazon
                </a>
              )}
            </span>
          </div>
        ))}
      </nav>

      <p
        className="mx-4 mt-3 border-t pb-4 pt-2.5 text-[11px] leading-relaxed"
        style={{
          borderColor: 'var(--pmj-card-border)',
          color: PM_JOBS_THEME.muted,
        }}
      >
        New graduate or entry-level in HCM? Message me on{' '}
        <a
          href={LINKEDIN_PROFILE_URL}
          target="_blank"
          rel="noopener noreferrer"
          onClick={handleLinkedInClick}
          className="font-semibold hover:underline focus:outline-none focus:ring-2"
          style={{
            color: PM_JOBS_THEME.accentText,
            ['--tw-ring-color']: PM_JOBS_THEME.accentText,
          }}
        >
          LinkedIn
        </a>{' '}
        and I will send you a discount.
      </p>
    </aside>
  );
};

export default BookRailPromo;
