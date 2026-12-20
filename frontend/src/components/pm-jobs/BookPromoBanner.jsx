import React from 'react';
import { BookOpen } from 'lucide-react';
import { PM_JOBS_THEME } from '../../lib/pmJobs';

// Promotional banner for the HCM implementation book (Payhip product),
// rendered on the job board directly under the hero so every board view
// (home + all curated views, which share the PmJobs page) shows it.
// Audience: new graduates and entry-level HCM professionals — GRAD25
// takes 25% off the $59.99 list price ($44.99 with the code).
export const BOOK_PRODUCT_URL = 'https://payhip.com/b/vaQ1L';

const trackEvent = (eventName, payload) => {
  try {
    if (typeof window !== 'undefined' && typeof window.gtag === 'function') {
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

  return (
    <aside
      ref={bannerRef}
      aria-label="Book recommendation for new HCM professionals"
      className="mb-6 rounded-2xl p-5 md:p-6 shadow-sm text-white"
      style={{
        background: `linear-gradient(120deg, ${PM_JOBS_THEME.navy} 0%, #16283f 100%)`,
      }}
    >
      <div className="flex flex-col md:flex-row gap-4 md:gap-6 items-start md:items-center">
        <div
          className="flex-shrink-0 w-12 h-12 rounded-xl flex items-center justify-center bg-white/10"
          aria-hidden="true"
        >
          <BookOpen size={24} style={{ color: PM_JOBS_THEME.teal }} />
        </div>

        <div className="flex-1 min-w-0">
          <span
            className="inline-block text-xs font-semibold uppercase tracking-[0.15em] mb-1.5"
            style={{ color: PM_JOBS_THEME.teal }}
          >
            New to HCM?
          </span>

          <h2 className="font-serif text-lg md:text-xl font-bold leading-snug">
            Starting your HCM career? Learn how implementations really work.
          </h2>

          <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
            The complete guide to HCM implementation — 125 chapters, 11 case studies, and a
            22-appendix toolkit of templates, registers, and checklists. 1,114 pages, in PDF + EPUB.
          </p>

          <p className="mt-2.5 text-sm text-slate-200">
            New graduates and entry-level HCM professionals: get 25% off with code{' '}
            <span
              className="inline-block rounded-md border border-dashed px-1.5 py-0.5 font-bold tracking-[0.12em]"
              style={{ color: PM_JOBS_THEME.teal, borderColor: PM_JOBS_THEME.teal }}
            >
              GRAD25
            </span>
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
              backgroundColor: PM_JOBS_THEME.teal,
              color: PM_JOBS_THEME.navy,
              ['--tw-ring-color']: PM_JOBS_THEME.teal,
            }}
          >
            Get the book →
          </a>
          <span className="text-xs text-slate-400">$44.99 with code GRAD25</span>
        </div>
      </div>
    </aside>
  );
};

export default BookPromoBanner;
