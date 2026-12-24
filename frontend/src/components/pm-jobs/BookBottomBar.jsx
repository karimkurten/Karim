import React from 'react';
import { X } from 'lucide-react';
import { PM_JOBS_THEME } from '../../lib/pmJobs';
import {
  BOOK_PRODUCT_URL,
  BOOK_COVER_SRC,
  LINKEDIN_PROFILE_URL,
  trackEvent,
} from './BookPromoBanner';

// Phone variant of the HCM book promo: a sticky bottom bar, shown only
// below the md breakpoint (< 768px), where the under-hero banner hides
// itself and this bar is the presentation instead. Together with the
// banner (768–1519px) and the fixed right rail (>= 1520px), exactly one
// presentation is visible at any viewport width.
//
// The bar is position:fixed at the bottom of the viewport, z-30 — below
// the fixed site header (z-50) and the board's back-to-top button
// (z-40), whose small-screen bottom offset PmJobs raises so the two
// never overlap. Bottom padding respects the iPhone home-indicator
// safe area.
//
// While the bar is visible on a phone-width viewport it reserves
// matching space at the end of the document (body padding, applied and
// released by the effect below), so the bottom of the page — the
// "About this job board" section and the HiredOS promo App.js renders
// after this page — can be scrolled fully into view above the bar. The
// padding lives on <body> because that promo renders after this page's
// <main> in App.js, so padding inside the page could not lift it clear.
// The padding is released on dismiss, on unmount, and whenever the
// viewport grows to 768px or wider (where the bar itself is hidden).
//
// Dismiss: the × button hides the bar for the rest of the browser
// session (sessionStorage 'kc-book-bar-dismissed'); it returns on a new
// session. The flag is read in an effect, never during render, so the
// prerendered shell and the first client render agree and nothing can
// crash on a missing window/sessionStorage at build time.
//
// Analytics: like the other presentations, the bar fires
// book_banner_view through an IntersectionObserver, with its own
// placement label. A display:none element never intersects, so at
// 768px and wider the bar can never fire it — the view event cannot
// double-fire across the three presentations.
const DISMISS_KEY = 'kc-book-bar-dismissed';
// Bar height is 68px (48px cover + 20px vertical padding) plus the
// safe-area inset; reserve that plus a small breathing gap.
const BAR_CLEARANCE = 'calc(76px + env(safe-area-inset-bottom))';

const BookBottomBar = () => {
  const barRef = React.useRef(null);
  const [dismissed, setDismissed] = React.useState(false);

  // Read the session dismiss flag — client-side only, after mount.
  React.useEffect(() => {
    try {
      if (window.sessionStorage.getItem(DISMISS_KEY) === '1') {
        setDismissed(true);
      }
    } catch {
      // Storage unavailable (private mode, etc.) — the bar simply stays.
    }
  }, []);

  // Reserve space at the end of the document while the bar is visible
  // on a phone-width viewport, so nothing at the page bottom is trapped
  // underneath it.
  React.useEffect(() => {
    if (dismissed) return undefined;
    const body = document.body;
    const previous = body.style.paddingBottom;
    const mq = window.matchMedia('(max-width: 767.98px)');
    const apply = () => {
      body.style.paddingBottom = mq.matches ? BAR_CLEARANCE : previous;
    };
    apply();
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', apply);
    } else if (typeof mq.addListener === 'function') {
      mq.addListener(apply);
    }
    return () => {
      body.style.paddingBottom = previous;
      if (typeof mq.removeEventListener === 'function') {
        mq.removeEventListener('change', apply);
      } else if (typeof mq.removeListener === 'function') {
        mq.removeListener(apply);
      }
    };
  }, [dismissed]);

  // View analytics — same IntersectionObserver pattern as the banner
  // and the rail.
  React.useEffect(() => {
    if (dismissed) return undefined;
    const node = barRef.current;
    if (!node) return undefined;

    let viewed = false;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && !viewed) {
            viewed = true;
            trackEvent('book_banner_view', {
              event_category: 'engagement',
              event_label: 'pm-jobs-bottom-bar',
            });
          }
        });
      },
      { threshold: 0.25 }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [dismissed]);

  const handleClick = () => {
    trackEvent('book_banner_click', {
      event_category: 'outbound',
      event_label: BOOK_PRODUCT_URL,
      placement: 'pm-jobs-bottom-bar',
    });
  };

  const handleLinkedInClick = () => {
    trackEvent('book_banner_linkedin_click', {
      event_category: 'outbound',
      event_label: LINKEDIN_PROFILE_URL,
      placement: 'pm-jobs-bottom-bar',
    });
  };

  const handleDismiss = () => {
    setDismissed(true);
    try {
      window.sessionStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // Storage unavailable — the bar still hides for this page view.
    }
  };

  if (dismissed) return null;

  return (
    <aside
      ref={barRef}
      aria-label="Book recommendation for new HCM professionals"
      className="md:hidden fixed inset-x-0 bottom-0 z-30 shadow-[0_-4px_20px_rgba(0,0,0,0.12)]"
      style={{
        backgroundColor: '#FFFFFF',
        borderTop: '1px solid #E2E8F0',
        paddingBottom: 'env(safe-area-inset-bottom)',
      }}
    >
      <div className="flex items-center gap-3 px-3 py-2.5">
        {/* Book cover thumbnail — clicks through to the Payhip page */}
        <a
          href={BOOK_PRODUCT_URL}
          target="_blank"
          rel="noopener noreferrer"
          onClick={handleClick}
          aria-label="Get the book on Payhip"
          className="flex-shrink-0 rounded-sm focus:outline-none focus:ring-2"
          style={{ ['--tw-ring-color']: PM_JOBS_THEME.accent }}
        >
          <img
            src={BOOK_COVER_SRC}
            alt="Cover of 'Human Capital Management Implementation' by Karim Chaouki"
            className="block h-12 w-auto rounded-[2px] shadow-md"
          />
        </a>

        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold leading-tight" style={{ color: PM_JOBS_THEME.heading }}>Starting your HCM career?</p>
          <p className="mt-0.5 text-[11px] leading-tight" style={{ color: PM_JOBS_THEME.body }}>
            Message me on{' '}
            <a
              href={LINKEDIN_PROFILE_URL}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleLinkedInClick}
              className="font-semibold underline underline-offset-2 focus:outline-none focus:ring-2"
              style={{ color: PM_JOBS_THEME.accent, ['--tw-ring-color']: PM_JOBS_THEME.accent }}
            >
              LinkedIn
            </a>{' '}
            for a discount
          </p>
        </div>

        <a
          href={BOOK_PRODUCT_URL}
          target="_blank"
          rel="noopener noreferrer"
          onClick={handleClick}
          className="flex-shrink-0 inline-flex items-center justify-center px-3.5 py-2 rounded-lg font-semibold text-sm whitespace-nowrap focus:outline-none focus:ring-2"
          style={{
            backgroundColor: PM_JOBS_THEME.accent,
            color: '#FFFFFF',
            ['--tw-ring-color']: PM_JOBS_THEME.accent,
          }}
        >
          Get the book
        </a>

        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Dismiss book promotion"
          className="flex-shrink-0 -mr-1 rounded-full p-1.5 text-[#64748B] hover:text-[#1A202C] focus:outline-none focus:ring-2"
          style={{ ['--tw-ring-color']: PM_JOBS_THEME.accent }}
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>
    </aside>
  );
};

export default BookBottomBar;
