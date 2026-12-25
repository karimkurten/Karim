import React, { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

const LegalLayout = ({ children }) => {
  const location = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  return (
    <div className="min-h-screen bg-[#F0F4F8] text-[#1A202C] font-sans">
      {/* Sticky Header */}
      <header className="sticky top-0 z-50 bg-[#F0F4F8]/90 backdrop-blur-xl border-b border-[#E2E8F0]">
        <div className="max-w-[860px] mx-auto px-6 py-4 flex items-center justify-between">
          <Link
            to="/"
            className="group inline-flex items-center gap-2 text-[#94A3B8] hover:text-[#2B6CB0] transition-colors duration-300"
          >
            <ArrowLeft size={18} className="group-hover:-translate-x-0.5 transition-transform" />
            <span className="text-sm font-medium">Back to Portfolio</span>
          </Link>
          <Link
            to="/"
            className="flex items-center gap-2"
          >
            <img 
              src="/logo.png" 
              alt="Karim Chaouki Logo" 
              className="w-8 h-8 rounded-lg object-contain"
            />
          </Link>
        </div>
      </header>

      {/* Content */}
      <main className="max-w-[860px] mx-auto px-6 py-16 md:py-20">
        {children}
      </main>

    </div>
  );
};

export default LegalLayout;
