import React from 'react';
import { Link } from 'react-router-dom';
import Header from '../components/Header';
import SEO, { personSchema, buildBreadcrumb } from '../components/SEO';
import { CONTACT_EMAIL, personalInfo } from '../data/mockData';
import { Mail, Linkedin } from 'lucide-react';

// /contact — a real Contact page (added 2026-12-31, SEO programme).
// Until now the nav "Contact" item pointed at the homepage's #contact
// anchor and /contact itself returned the 404 page. This page gives the
// URL a home: who to write to, and what about.
//
// The email shown here is CONTACT_EMAIL from src/data/mockData.js — a
// placeholder until Karim provides the new pm.me address; it is defined
// in exactly one place so the swap is a one-line change.

const schema = {
  '@context': 'https://schema.org',
  '@graph': [
    personSchema,
    buildBreadcrumb([
      { name: 'Home', path: '/' },
      { name: 'Contact', path: '/contact' },
    ]),
  ],
};

const topics = [
  {
    title: 'An implementation or project',
    desc: 'Planning a platform implementation, steadying one already in flight, or assessing whether your organization is ready to start — describe the project, your timeline, and where it stands today.',
    link: '/services',
    linkLabel: 'See the services →',
  },
  {
    title: 'The books and the store',
    desc: 'Questions about a book, a format, or a purchase are welcome. Checkout, payment and delivery are handled by Payhip; for anything about the books themselves, write to me directly.',
    link: '/store',
    linkLabel: 'Visit the store →',
  },
  {
    title: 'The job board and the blog',
    desc: 'Corrections, a posting that looks wrong, or a topic you would like covered — the board and the articles both get better when readers write in.',
    link: '/pm-jobs',
    linkLabel: 'Open the job board →',
  },
];

export default function ContactPage() {
  return (
    <>
      <SEO
        title="Contact Karim Chaouki"
        description="Contact Karim Chaouki — Toronto-based implementation manager. Email or LinkedIn for implementation projects, books, and the PM job board."
        canonical="/contact"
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
                <li className="text-[#1A202C] font-medium">Contact</li>
              </ol>
            </nav>
            <h1 className="text-4xl md:text-5xl font-serif font-bold text-[#1A202C] mb-4 leading-tight">
              Contact
            </h1>
            <p className="text-xl text-[#475569] max-w-2xl leading-relaxed">
              Reach out by email or LinkedIn — typical reply time is under 24
              hours on business days.
            </p>
          </div>
        </section>

        {/* Contact cards */}
        <section className="py-16 px-6">
          <div className="max-w-2xl mx-auto space-y-4">
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className="flex items-center gap-4 rounded-2xl border border-[#E2E8F0] bg-white px-6 py-5 shadow-sm transition-colors hover:border-[#2B6CB0]"
            >
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#2B6CB0]/10 text-[#2B6CB0]">
                <Mail size={24} aria-hidden="true" />
              </span>
              <span>
                <span className="block text-sm font-semibold uppercase tracking-[0.15em] text-[#2B6CB0]">
                  Email
                </span>
                <span className="block text-lg font-medium text-[#1A202C]">
                  {CONTACT_EMAIL}
                </span>
              </span>
            </a>
            <a
              href={personalInfo.linkedin}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-4 rounded-2xl border border-[#E2E8F0] bg-white px-6 py-5 shadow-sm transition-colors hover:border-[#2B6CB0]"
            >
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#2B6CB0]/10 text-[#2B6CB0]">
                <Linkedin size={24} aria-hidden="true" />
              </span>
              <span>
                <span className="block text-sm font-semibold uppercase tracking-[0.15em] text-[#2B6CB0]">
                  LinkedIn
                </span>
                <span className="block text-lg font-medium text-[#1A202C]">
                  karimchaouki
                </span>
              </span>
            </a>
          </div>
        </section>

        {/* What to write about */}
        <section className="py-16 px-6 bg-slate-50">
          <div className="max-w-5xl mx-auto">
            <h2 className="text-3xl font-bold text-slate-900 mb-8">
              What to Write About
            </h2>
            <div className="grid md:grid-cols-3 gap-6">
              {topics.map((topic) => (
                <div
                  key={topic.title}
                  className="bg-white border border-slate-200 rounded-xl p-6"
                >
                  <h3 className="font-bold text-slate-900 mb-2">{topic.title}</h3>
                  <p className="text-sm text-slate-600 leading-relaxed mb-4">
                    {topic.desc}
                  </p>
                  <Link
                    to={topic.link}
                    className="text-blue-700 font-semibold text-sm hover:text-blue-900 transition-colors"
                  >
                    {topic.linkLabel}
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>
    </>
  );
}
