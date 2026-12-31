import React, { lazy, Suspense, useEffect } from 'react';
import '@/App.css';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import Header from './components/Header';
import Hero from './components/Hero';
import ValueProposition from './components/ValueProposition';
import Expertise from './components/Expertise';
import Timeline from './components/Timeline';
import Certifications from './components/Certifications';
import ImpactMetrics from './components/ImpactMetrics';
import Testimonials from './components/Testimonials';
import FAQ from './components/FAQ';
import Contact from './components/Contact';
import CookieConsent from './components/CookieConsent';
import Footer from './components/Footer';
import PayhipPromoBanner from './components/PayhipPromoBanner';
const PrivacyPolicy = lazy(() => import('./components/PrivacyPolicy'));
const TermsConditions = lazy(() => import('./components/TermsConditions'));
const ServiceAML = lazy(() => import('./pages/ServiceAML'));
const ServiceADPWorkforceNow = lazy(() => import('./pages/ServiceADPWorkforceNow'));
const ServicePayroll = lazy(() => import('./pages/ServicePayroll'));
const ServiceBilingual = lazy(() => import('./pages/ServiceBilingual'));
const ServicesOverview = lazy(() => import('./pages/ServicesOverview'));
const ServiceCanada = lazy(() => import('./pages/ServiceCanada'));
const AboutPage = lazy(() => import('./pages/AboutPage'));
const BlogIndex = lazy(() => import('./pages/BlogIndex'));
const BlogPost = lazy(() => import('./pages/BlogPost'));
const StorePage = lazy(() => import('./pages/StorePage'));
const BookPage = lazy(() => import('./pages/BookPage'));
const PmJobs = lazy(() => import('./pages/PmJobs'));
const PmJobSummary = lazy(() => import('./pages/PmJobSummary'));
const PmJobSalaries = lazy(() => import('./pages/PmJobSalaries'));
const PmJobsAdmin = lazy(() => import('./pages/PmJobsAdmin'));
const ResumeRequest = lazy(() => import('./pages/ResumeRequest'));
const ContactPage = lazy(() => import('./pages/ContactPage'));
const NotFound = lazy(() => import('./pages/NotFound'));

const Portfolio = () => (
  <>
    <Header />
    <main id="main-content">
      <Hero />
      <ValueProposition />
      <Expertise />
      <Timeline />
      <Certifications />
      <ImpactMetrics />
      <Testimonials />
      <FAQ />
      <Contact />
    </main>
  </>
);

// Site-wide call to action ("Work With Karim" band). Blog articles render
// their own in-article CTA card and the homepage closes with the full
// Contact section, so neither shows the band. Legal pages and the 404 page
// show no promo band either (page-promo audit, 2026-12-25). One exception:
// the job board closes with the HiredOS store promo instead — its visitors
// are job seekers, so the store's job-search tools are the relevant offer
// there (owner direction, 2026-12-18). Job detail pages get the same store
// promo with application-moment copy of their own: a job seeker who has
// just read a posting must never be shown the consulting band (owner
// direction, 2026-12-24 — each area shows the ad that fits its audience).
// The synthetic "post" below lets PayhipPromoBanner's own topic detection
// select the same Job-Search Strategy variant that blog articles on
// job-search topics carry.
const PM_JOBS_PROMO_POST = {
  slug: 'pm-jobs',
  title: 'PM & Implementation Jobs',
  tags: ['job search'],
};

const PM_JOB_DETAIL_PROMO_POST = {
  slug: 'pm-jobs-job-detail',
  title: 'PM & Implementation Job Detail',
  tags: ['job search'],
};

// Job-detail copy: the reader has just read a posting and is deciding
// whether to apply, so it speaks to that moment — HiredOS tools that help
// them tailor the application, stand out, and get hired.
const PM_JOB_DETAIL_PROMO_CONFIG = {
  eyebrow: 'Job-Search Tools',
  headline: 'Applying for This Role? Give Yourself the Edge',
  description:
    'HiredOS resume templates, interview scripts, and a complete application command centre help you tailor your application, stand out from other candidates, and get hired. Practical tools with one-time prices — no subscriptions, yours forever.',
  cta: 'Get the Job-Search Tools →',
};

// Pages that close with the generic "Work With Karim" band. Any pathname
// not listed here (and not handled by the branches above) fell through to
// the 404 catch-all route, which renders no promo band. /pm-jobs/admin is
// listed to preserve its long-standing behaviour.
// 2026-12-25: /about, /services and the five individual service pages
// were removed from this list on Karim's decision ("keep one tailored
// CTA per page") — each of those pages already closes with its own
// tailored CTA section, so the generic band no longer stacks underneath
// it (page-promo audit, 2026-12-25).
const WORK_WITH_KARIM_PAGES = [
  '/blog',
  '/resume',
  '/pm-jobs/admin',
];

const SiteCta = () => {
  const { pathname } = useLocation();
  if (pathname === '/' || /^\/blog\/.+/.test(pathname)) {
    return null;
  }
  // Legal pages are neutral reference documents — no sales band under a
  // privacy policy or terms page (page-promo audit, 2026-12-25).
  if (pathname === '/privacy-policy' || pathname === '/terms-and-conditions') {
    return null;
  }
  if (pathname === '/pm-jobs' || pathname === '/pm-jobs/salaries') {
    return (
      <div className="px-6">
        <div className="max-w-6xl mx-auto">
          <PayhipPromoBanner post={PM_JOBS_PROMO_POST} placement="end" />
        </div>
      </div>
    );
  }
  if (/^\/pm-jobs\/job\/.+/.test(pathname)) {
    return (
      <div className="px-6">
        <div className="max-w-6xl mx-auto">
          <PayhipPromoBanner
            post={PM_JOB_DETAIL_PROMO_POST}
            placement="job-detail"
            config={PM_JOB_DETAIL_PROMO_CONFIG}
          />
        </div>
      </div>
    );
  }
  // Only the pages listed in WORK_WITH_KARIM_PAGES get the band. Anything
  // else reaching this point is the 404 catch-all route — a lost reader
  // needs orientation, not a pitch (page-promo audit, 2026-12-25). The
  // Footer still closes every page: this global one on routed pages, or
  // the one NotFound renders itself on the 404 route (see GlobalFooter).
  if (!WORK_WITH_KARIM_PAGES.includes(pathname)) {
    return null;
  }
  return (
    <section className="px-6 py-12">
      <div className="max-w-6xl mx-auto rounded-2xl bg-[#F0F4F8] border border-[#E2E8F0] px-8 py-10 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#2B6CB0] mb-3">
          Work With Karim
        </p>
        <p className="text-lg leading-relaxed text-[#475569]">
          Planning an implementation — or steadying one that is already in flight?{' '}
          <strong className="font-serif font-semibold text-[#1A202C]">Contact Karim</strong> to discuss your
          project, your risks, or your timeline.
        </p>
        <a
          href="/contact"
          className="mt-6 inline-flex items-center gap-2 rounded-lg bg-[#2B6CB0] px-6 py-3 font-semibold text-white transition-colors hover:bg-[#2563EB]"
        >
          Contact Karim
          <ArrowRight size={18} aria-hidden="true" />
        </a>
      </div>
    </section>
  );
};

// The global Footer, mounted once below the routed content so it closes
// every page (owner direction, 2026-12-24). The one exception is the 404
// catch-all route: it was observed live rendering without this footer
// (browser check, 2026-12-25), so NotFound.jsx renders the same Footer
// component itself below its card, and this wrapper stands aside for any
// pathname that matches no route in the <Routes> table below — the two
// never stack, and every page ends with exactly one footer.
const KNOWN_ROUTE_PATTERNS = [
  /^\/$/,
  /^\/about$/,
  /^\/blog$/,
  /^\/blog\/[^/]+$/,
  /^\/store$/,
  /^\/store\/[a-z0-9-]+$/,
  /^\/pm-jobs$/,
  /^\/pm-jobs\/salaries$/,
  /^\/pm-jobs\/job\/[^/]+$/,
  /^\/pm-jobs\/admin$/,
  /^\/resume$/,
  /^\/contact$/,
  /^\/services$/,
  /^\/services\/[^/]+$/,
  /^\/privacy-policy$/,
  /^\/terms-and-conditions$/,
];

const GlobalFooter = () => {
  const { pathname } = useLocation();
  const normalized =
    pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  if (!KNOWN_ROUTE_PATTERNS.some((pattern) => pattern.test(normalized))) {
    return null;
  }
  return <Footer />;
};

// Scroll to the top on every route change so a page never opens mid-scroll
// (e.g. returning home after reading a long article). Hash links such as
// /#contact scroll to their target section instead.
const ScrollToTop = () => {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
    if (hash) {
      const el = document.getElementById(hash.slice(1));
      if (el) {
        el.scrollIntoView();
        return;
      }
    }
    window.scrollTo(0, 0);
  }, [pathname, hash]);
  return null;
};

function App() {
  return (
    <div className="App">
      <BrowserRouter>
        <ScrollToTop />
        <Suspense fallback={null}>
        <Routes>
          <Route path="/" element={<Portfolio />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/blog" element={<BlogIndex />} />
          <Route path="/blog/:slug" element={<BlogPost />} />
          <Route path="/store" element={<StorePage />} />
          <Route path="/store/:slug" element={<BookPage />} />
          <Route path="/pm-jobs" element={<PmJobs />} />
          <Route path="/pm-jobs/salaries" element={<PmJobSalaries />} />
          <Route path="/pm-jobs/job/:publicId" element={<PmJobSummary />} />
          <Route path="/pm-jobs/admin" element={<PmJobsAdmin />} />
          <Route path="/resume" element={<ResumeRequest />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/services" element={<ServicesOverview />} />
          <Route path="/services/implementation-manager-canada" element={<ServiceCanada />} />
          <Route path="/services/aml-consultant-canada" element={<ServiceAML />} />
          <Route path="/services/adp-workforce-now-implementation" element={<ServiceADPWorkforceNow />} />
          <Route path="/services/project-manager-payroll-systems" element={<ServicePayroll />} />
          <Route path="/services/bilingual-implementation-manager" element={<ServiceBilingual />} />
          <Route path="/privacy-policy" element={<PrivacyPolicy />} />
          <Route path="/terms-and-conditions" element={<TermsConditions />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
        </Suspense>
        <SiteCta />
        <GlobalFooter />
        <CookieConsent />
      </BrowserRouter>
    </div>
  );
}

export default App;



