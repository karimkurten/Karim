import React from 'react';
import { PM_JOBS_THEME } from '../../lib/pmJobs';
import {
  BOOK_PRODUCT_URL,
  BOOK_COVER_SRC,
  LINKEDIN_PROFILE_URL,
  trackEvent,
} from './BookPromoBanner';

// Right-rail variant of the HCM book promo, for very wide viewports.
//
// Placement math (no overlap with the board content, by construction):
// the board content column is max-w-6xl = 1152px, centred, so at a
// viewport of width W each side margin is (W - 1152) / 2. This rail is
// w-40 = 160px wide, fixed 12px from the right edge — a 172px footprint
// in the right margin. The switch threshold is set so the margin can
// hold the footprint with clearance to spare: (W - 1152) / 2 >= 184,
// i.e. W >= 1520px. The rail therefore renders only at min-width 1520px
// (at 1536px — a 1920px screen at 125-percent scaling: margin 192px,
// footprint 172px, clearance 20px), and the under-hero BookPromoBanner
// hides itself at the same width — exactly one of the two
// presentations is ever visible.
//
// The rail is position:fixed and vertically centred, so it stays in
// view while the job results scroll. Centring (rather than anchoring
// under the header) keeps it away from the board's circular back-to-top
// button in the bottom-right corner; the rail is also z-30, below both
// that button (z-40) and the fixed site header (z-50), so it can never
// paint or click above either. Rendered only by the PmJobs page, so it
// appears on the board home and its curated views — never on per-job
// summary pages or the admin page.
//
// Analytics: like the banner, the rail fires book_banner_view through
// an IntersectionObserver. A display:none element never intersects, so
// at any viewport width only the visible presentation can fire it —
// the view event can never double-fire across the two presentations.
const BookRailPromo = () => {
  const railRef = React.useRef(null);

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
              event_label: 'pm-jobs-right-rail',
            });
          }
        });
      },
      { threshold: 0.25 }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const handleClick = () => {
    trackEvent('book_banner_click', {
      event_category: 'outbound',
      event_label: BOOK_PRODUCT_URL,
      placement: 'pm-jobs-right-rail',
    });
  };

  const handleLinkedInClick = () => {
    trackEvent('book_banner_linkedin_click', {
      event_category: 'outbound',
      event_label: LINKEDIN_PROFILE_URL,
      placement: 'pm-jobs-right-rail',
    });
  };

  return (
    <aside
      ref={railRef}
      aria-label="Book recommendation for new HCM professionals"
      className="hidden min-[1520px]:flex fixed right-3 top-1/2 -translate-y-1/2 z-30 w-40 flex-col items-center text-center rounded-2xl p-4 text-white shadow-xl"
      style={{
        background: `linear-gradient(160deg, ${PM_JOBS_THEME.navy} 0%, #16283f 100%)`,
      }}
    >
      {/* Standing book — the approved front cover, angled in 3D with a
          spine shade, a light sheen and a floor shadow. Clicks through
          to the Payhip product page. */}
      <a
        href={BOOK_PRODUCT_URL}
        target="_blank"
        rel="noopener noreferrer"
        onClick={handleClick}
        aria-label="Get the book on Payhip"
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
              src={BOOK_COVER_SRC}
              alt="Cover of 'Human Capital Management Implementation' by Karim Chaouki"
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
        New to HCM?
      </span>

      <h2 className="mt-1.5 font-serif text-[15px] font-bold leading-snug">
        Starting your HCM career? Learn how implementations really work.
      </h2>

      <p className="mt-2 text-xs leading-relaxed text-slate-300">
        124 chapters · 11 case studies · 22-appendix toolkit · 1,114 pages · PDF + EPUB
      </p>

      <p className="mt-3 text-[13px] leading-relaxed text-slate-200">
        New graduate or entry-level in HCM? Message me on{' '}
        <a
          href={LINKEDIN_PROFILE_URL}
          target="_blank"
          rel="noopener noreferrer"
          onClick={handleLinkedInClick}
          className="font-semibold underline underline-offset-2 focus:outline-none focus:ring-2 focus:ring-offset-2"
          style={{ color: PM_JOBS_THEME.teal, ['--tw-ring-color']: PM_JOBS_THEME.teal }}
        >
          LinkedIn
        </a>{' '}
        and I will send you a discount.
      </p>

      <a
        href={BOOK_PRODUCT_URL}
        target="_blank"
        rel="noopener noreferrer"
        onClick={handleClick}
        className="mt-4 inline-flex w-full items-center justify-center gap-2 px-4 py-3 rounded-lg font-semibold text-sm transition-all focus:outline-none focus:ring-2 focus:ring-offset-2 whitespace-nowrap"
        style={{
          backgroundColor: PM_JOBS_THEME.teal,
          color: PM_JOBS_THEME.navy,
          ['--tw-ring-color']: PM_JOBS_THEME.teal,
        }}
      >
        Get the book →
      </a>
    </aside>
  );
};

export default BookRailPromo;

