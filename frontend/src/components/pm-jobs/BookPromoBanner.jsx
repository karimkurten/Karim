import React from 'react';
import { BookOpen } from 'lucide-react';
import { PM_JOBS_THEME } from '../../lib/pmJobs';

// Promotional banner for the HCM implementation book (Payhip product),
// rendered on the job board directly under the hero so every board view
// (home + all curated views, which share the PmJobs page) shows it.
// Audience: new graduates and entry-level HCM professionals. The
// discount is not shown publicly — the banner invites readers to
// message Karim on LinkedIn to receive it.
// The approved front cover (public/images/hcm-book-cover.webp) is shown as
// a standing book in the banner's right corner.
// The promo has three presentations, exactly one visible at any width:
// on phones (< 768px) this banner hides itself and the sticky bottom bar
// (BookBottomBar) is the presentation instead; on very wide viewports
// (>= 1520px) this banner hides itself and the fixed right-rail variant
// (BookRailPromo) takes over. This banner serves the range in between.
export const BOOK_PRODUCT_URL = 'https://payhip.com/b/vaQ1L';
export const BOOK_COVER_SRC = '/images/hcm-book-cover-zeely.webp';
export const LINKEDIN_PROFILE_URL = 'https://www.linkedin.com/in/karimchaouki';

export const trackEvent = (eventName, payload) => {
  try {
    if (typeof window === 'undefined') return;
    // GTM-native first (2026-12-31): push onto the dataLayer so the GTM
    // container (GTM-53KFR738) can fire GA4 events off these names
    // regardless of whether the container itself defines window.gtag.
    // Before this, events only fired via window.gtag and were silent
    // no-ops whenever the container had not defined it.
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ event: eventName, ...(payload || {}) });
    if (typeof window.gtag === 'function') {
      window.gtag('event', eventName, payload);
    }
  } catch {
    // analytics optional
  }
};

const BookPromoBanner = () => {
  const bannerRef = React.useRef(null);

  React.useEffect(() => {
    const node = bannerRef.current;
    if (!node) return;

    let viewed = false;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && !viewed) {
            viewed = true;
            trackEvent('book_banner_view', {
              event_category: 'engagement',
              event_label: 'pm-jobs-under-hero',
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
      placement: 'pm-jobs-under-hero',
    });
  };

  const handleLinkedInClick = () => {
    trackEvent('book_banner_linkedin_click', {
      event_category: 'outbound',
      event_label: LINKEDIN_PROFILE_URL,
      placement: 'pm-jobs-under-hero',
    });
  };

  return (
    <aside
      ref={bannerRef}
      aria-label="Book recommendation for new HCM professionals"
      className="hidden md:block mb-6 rounded-2xl p-5 md:px-6 md:py-5 shadow-sm min-[1520px]:hidden"
      style={{
        backgroundColor: 'var(--pmj-card-bg)',
        border: `1px solid ${PM_JOBS_THEME.border}`,
      }}
    >
      <div className="flex flex-col md:flex-row gap-4 md:gap-6 items-start md:items-center">
        <div
          className="flex-shrink-0 w-12 h-12 rounded-xl flex items-center justify-center bg-[#2B6CB0]/10"
          aria-hidden="true"
        >
          <BookOpen size={24} style={{ color: PM_JOBS_THEME.accent }} />
        </div>

        <div className="flex-1 min-w-0">
          <span
            className="inline-block text-xs font-semibold uppercase tracking-[0.15em] mb-1.5"
            style={{ color: PM_JOBS_THEME.accent }}
          >
            New to HCM?
          </span>

          <h2 className="font-serif text-lg md:text-xl font-bold leading-snug" style={{ color: PM_JOBS_THEME.heading }}>
            Starting your HCM career? Learn how implementations really work.
          </h2>

          <p className="mt-1.5 text-sm leading-relaxed" style={{ color: PM_JOBS_THEME.body }}>
            The complete guide to HCM implementation — 124 chapters, 11 case studies, and a
            22-appendix toolkit of templates, registers, and checklists. 1,104 pages, in PDF + EPUB.
          </p>

          <p className="mt-2.5 text-sm" style={{ color: PM_JOBS_THEME.body }}>
            New graduate or entry-level in HCM? Message me on{' '}
            <a
              href={LINKEDIN_PROFILE_URL}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleLinkedInClick}
              className="font-semibold underline underline-offset-2 focus:outline-none focus:ring-2 focus:ring-offset-2"
              style={{ color: PM_JOBS_THEME.accent, ['--tw-ring-color']: PM_JOBS_THEME.accent }}
            >
              LinkedIn
            </a>{' '}
            and I will send you a discount.
          </p>
        </div>

        <div className="flex-shrink-0 flex flex-col items-start md:items-end gap-1.5">
          <a
            href={BOOK_PRODUCT_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={handleClick}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg font-semibold text-sm transition-all focus:outline-none focus:ring-2 focus:ring-offset-2 whitespace-nowrap"
            style={{
              backgroundColor: PM_JOBS_THEME.accent,
              color: '#FFFFFF',
              ['--tw-ring-color']: PM_JOBS_THEME.accent,
            }}
          >
            Get the book →
          </a>
        </div>

        {/* Standing book — the approved front cover, angled in 3D with a
            spine shade, a light sheen and a floor shadow, in the banner's
            right corner. Clicks through to the Payhip product page. */}
        <div className="flex-shrink-0 self-end md:self-center">
          <a
            href={BOOK_PRODUCT_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={handleClick}
            aria-label="Get the book on Payhip"
            className="block rounded-sm focus:outline-none focus:ring-2 focus:ring-offset-2"
            style={{ ['--tw-ring-color']: PM_JOBS_THEME.accent }}
          >
            <div style={{ perspective: '700px' }}>
              <div
                className="relative"
                style={{
                  transform: 'rotateY(-16deg) rotateX(3deg)',
                  transformStyle: 'preserve-3d',
                  boxShadow: '16px 20px 28px rgba(0, 0, 0, 0.25)',
                  borderRadius: '2px 6px 6px 2px',
                }}
              >
                <img
                  src={BOOK_COVER_SRC}
                  alt="Cover of 'Human Capital Management Implementation' by Karim Chaouki"
                  className="block h-36 md:h-44 w-auto"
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
        </div>
      </div>
    </aside>
  );
};

export default BookPromoBanner;

