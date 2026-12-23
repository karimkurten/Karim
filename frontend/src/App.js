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
const PmJobs = lazy(() => import('./pages/PmJobs'));
const PmJobSummary = lazy(() => import('./pages/PmJobSummary'));
const PmJobSalaries = lazy(() => import('./pages/PmJobSalaries'));
const PmJobsAdmin = lazy(() => import('./pages/PmJobsAdmin'));
const ResumeRequest = lazy(() => import('./pages/ResumeRequest'));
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
// their own in-article CTA
// card and the homepage closes with the full Contact section, so the band
// is shown on every other page. One exception: the job board closes with
// the HiredOS store promo instead — its visitors are job seekers, so the
// store's job-search tools are the relevant offer there (owner direction,
// 2026-12-18). The synthetic "post" below lets PayhipPromoBanner's own
// topic detection select the same Job-Search Strategy variant that blog
// articles on job-search topics carry.
const PM_JOBS_PROMO_POST = {
  slug: 'pm-jobs',
  title: 'PM & Implementation Jobs',
  tags: ['job search'],
};

const SiteCta = () => {
  const { pathname } = useLocation();
  if (pathname === '/' || /^\/blog\/.+/.test(pathname)) {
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
  return (
    <section className="px-6 py-12">
      <div className="max-w-6xl mx-auto rounded-2xl bg-gradient-to-br from-slate-900 to-blue-900 px-8 py-10 text-white shadow-xl">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-300 mb-3">
          Work With Karim
        </p>
        <p className="text-lg leading-relaxed text-slate-100">
          Planning an implementation — or steadying one that is already in flight?{' '}
          <strong className="font-semibold text-white">Contact Karim</strong> to discuss your
          project, your risks, or your timeline.
        </p>
        <a
          href="/#contact"
          className="mt-6 inline-flex items-center gap-2 rounded-lg bg-white px-6 py-3 font-semibold text-slate-900 transition-colors hover:bg-blue-100"
        >
          Contact Karim
          <ArrowRight size={18} aria-hidden="true" />
        </a>
      </div>
    </section>
  );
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
          <Route path="/pm-jobs" element={<PmJobs />} />
          <Route path="/pm-jobs/salaries" element={<PmJobSalaries />} />
          <Route path="/pm-jobs/job/:publicId" element={<PmJobSummary />} />
          <Route path="/pm-jobs/admin" element={<PmJobsAdmin />} />
          <Route path="/resume" element={<ResumeRequest />} />
          <Route path="/services" element={<ServicesOverview />} />
          <Route path="/services/hcm-implementation-consultant-canada" element={<ServiceCanada />} />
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
        <CookieConsent />
      </BrowserRouter>
    </div>
  );
}

export default App;




