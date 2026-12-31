import React from 'react';
import { Link } from 'react-router-dom';
import { personalInfo } from '../data/mockData';
import { Mail, Linkedin } from 'lucide-react';

// Site-wide footer — mounted once in App.js below the routed content (and
// below SiteCta) so it closes every page (owner direction, 2026-12-24).
// Exception: the 404 catch-all route, where NotFound.jsx renders this same
// component itself and App.js's GlobalFooter stands aside (2026-12-25).
// This markup previously lived inside Contact.jsx, so it only appeared on
// the homepage; a second, narrower variant inside LegalLayout.jsx served
// the two legal pages. Both are replaced by this single component.
const Footer = () => (
  <footer className="bg-[#F0F4F8] border-t border-[#E2E8F0] py-10">
    <div className="max-w-7xl mx-auto px-6 lg:px-8">
      <div className="flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="flex items-center gap-3">
          <img
            src="/logo.png"
            alt="Karim Chaouki Logo"
            className="w-8 h-8 rounded-lg object-contain"
          />
          <span className="text-[#64748B] text-sm">
            &copy; {new Date().getFullYear()} Karim Chaouki. All Rights
            Reserved.
          </span>
        </div>
        <div className="flex items-center gap-4 text-sm">
          <Link
            to="/store"
            className="text-[#94A3B8] hover:text-[#2B6CB0] transition-colors duration-300"
          >
            Store
          </Link>
          <span className="text-[#E2E8F0]">|</span>
          <Link
            to="/contact"
            className="text-[#94A3B8] hover:text-[#2B6CB0] transition-colors duration-300"
          >
            Contact
          </Link>
          <span className="text-[#E2E8F0]">|</span>
          <Link
            to="/privacy-policy"
            className="text-[#94A3B8] hover:text-[#2B6CB0] transition-colors duration-300"
          >
            Privacy Policy
          </Link>
          <span className="text-[#E2E8F0]">|</span>
          <Link
            to="/terms-and-conditions"
            className="text-[#94A3B8] hover:text-[#2B6CB0] transition-colors duration-300"
          >
            Terms & Conditions
          </Link>
        </div>
        <div className="flex items-center gap-6">
          <a
            href={`mailto:${personalInfo.email}`}
            className="text-[#94A3B8] hover:text-[#2B6CB0] transition-colors duration-300"
            aria-label="Email"
          >
            <Mail size={18} />
          </a>
          <a
            href={personalInfo.linkedin}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#94A3B8] hover:text-[#2B6CB0] transition-colors duration-300"
            aria-label="LinkedIn"
          >
            <Linkedin size={18} />
          </a>
        </div>
      </div>
    </div>
  </footer>
);

export default Footer;
