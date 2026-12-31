import React from 'react';
import { useParams, Link } from 'react-router-dom';
import Header from '../components/Header';
import SEO, { buildBreadcrumb } from '../components/SEO';
import { InteractiveBlock, INTERACTIVE_TYPES } from '../components/InteractiveWidgets';
import NotFound from './NotFound';
import { Calendar, Clock, ArrowLeft, ArrowRight, ExternalLink, Tag, Share2, Link2, Check, FileText } from 'lucide-react';
import PayhipPromoBanner from '../components/PayhipPromoBanner';
import NewsletterSignup from '../components/NewsletterSignup';
import LeadMagnetDownload from '../components/LeadMagnetDownload';
import BookRailPromo from '../components/pm-jobs/BookRailPromo';
import { trackEvent, BOOK_PRODUCT_URL } from '../components/pm-jobs/BookPromoBanner';

const SITE_URL = 'https://www.karimchaouki.com';

const formatDate = (iso) =>
  new Date(iso).toLocaleDateString('en-CA', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

const ShareButton = ({ label, href, onClick, icon, bg, hover }) => {
  const baseClasses =
    'inline-flex items-center gap-2 px-4 py-2 rounded-lg text-white text-sm font-medium transition-transform hover:-translate-y-0.5 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#2B6CB0]';

  if (href) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className={`${baseClasses} ${bg} ${hover}`}
        aria-label={`Share on ${label}`}
      >
        {icon}
        <span>{label}</span>
      </a>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      className={`${baseClasses} ${bg} ${hover}`}
      aria-label={label}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
};

const TwitterIcon = () => (
  <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
  </svg>
);

const LinkedInIcon = () => (
  <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
    <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
  </svg>
);

const FacebookIcon = () => (
  <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
    <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
  </svg>
);

const SocialShare = ({ title, slug, excerpt }) => {
  const [copied, setCopied] = React.useState(false);
  const [postTextCopied, setPostTextCopied] = React.useState(false);
  const postUrl = `${SITE_URL}/blog/${slug}`;
  const encodedUrl = encodeURIComponent(postUrl);
  const encodedTitle = encodeURIComponent(title);
  const encodedSummary = encodeURIComponent(excerpt || title);

  const postText = `${title}\n\n${excerpt || ''}\n\n${postUrl}`;

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title,
          text: excerpt,
          url: postUrl,
        });
      } catch (err) {
        if (err.name !== 'AbortError') {
          // eslint-disable-next-line no-console
          console.error('Share failed', err);
        }
      }
    }
  };

  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(postUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error('Copy failed', err);
    }
  };

  const copyPostText = async () => {
    try {
      await navigator.clipboard.writeText(postText);
      setPostTextCopied(true);
      setTimeout(() => setPostTextCopied(false), 2000);
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error('Copy post text failed', err);
    }
  };

  const linkedInShare = async () => {
    const linkedInUrl = `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`;
    window.open(linkedInUrl, '_blank', 'noopener,noreferrer');
    try {
      await navigator.clipboard.writeText(postText);
      setPostTextCopied(true);
      setTimeout(() => setPostTextCopied(false), 2000);
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error('Copy post text failed', err);
    }
  };

  const shareLinks = [
    {
      label: 'X',
      href: `https://twitter.com/intent/tweet?url=${encodedUrl}&text=${encodedTitle}`,
      icon: <TwitterIcon />,
      bg: 'bg-slate-900',
      hover: 'hover:bg-slate-800',
    },
    {
      label: 'LinkedIn',
      onClick: linkedInShare,
      icon: <LinkedInIcon />,
      bg: 'bg-[#0A66C2]',
      hover: 'hover:bg-[#084298]',
    },
    {
      label: 'Facebook',
      href: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}&quote=${encodedSummary}`,
      icon: <FacebookIcon />,
      bg: 'bg-[#1877F2]',
      hover: 'hover:bg-[#0d65d9]',
    },
  ];

  return (
    <aside
      className="mt-10 p-6 rounded-2xl border border-[#E2E8F0] bg-white"
      aria-labelledby="share-heading"
    >
      <h2
        id="share-heading"
        className="text-lg font-serif font-bold text-[#1A202C] mb-4 flex items-center gap-2"
      >
        <Share2 size={18} aria-hidden="true" />
        Share this article
      </h2>

      <div className="flex flex-wrap gap-3">
        {typeof navigator !== 'undefined' && navigator.share && (
          <ShareButton
            label="Share"
            onClick={handleNativeShare}
            icon={<Share2 size={16} aria-hidden="true" />}
            bg="bg-[#2B6CB0]"
            hover="hover:bg-[#2563EB]"
          />
        )}

        {shareLinks.map((link) => (
          <ShareButton key={link.label} {...link} />
        ))}

        <ShareButton
          label={postTextCopied ? 'Post text copied!' : 'Copy post text'}
          onClick={copyPostText}
          icon={
            postTextCopied ? (
              <Check size={16} aria-hidden="true" />
            ) : (
              <FileText size={16} aria-hidden="true" />
            )
          }
          bg="bg-[#059669]"
          hover="hover:bg-[#047857]"
        />

        <ShareButton
          label={copied ? 'Copied!' : 'Copy link'}
          onClick={copyToClipboard}
          icon={copied ? <Check size={16} aria-hidden="true" /> : <Link2 size={16} aria-hidden="true" />}
          bg="bg-[#475569]"
          hover="hover:bg-[#334155]"
        />
      </div>
    </aside>
  );
};

// Inline markdown links ([label](/blog/slug) or [label](https://...)) inside
// paragraph and list text render as real anchors. All other text is unchanged.
const INLINE_LINK_PATTERN = /\[([^\]]+)\]\(([^)\s]+)\)/g;

const renderInline = (text) => {
  if (typeof text !== 'string') {
    return text;
  }
  const parts = [];
  let key = 0;
  const pushText = (str) => {
    if (!str) {
      return;
    }
    str.split(/(\[\[\d{1,2}\]\])/g).forEach((seg) => {
      const cite = /^\[\[(\d{1,2})\]\]$/.exec(seg);
      if (cite) {
        parts.push(
          <sup key={key++} className="text-[#2B6CB0] font-medium">
            <a href="#references" className="no-underline hover:underline">[{cite[1]}]</a>
          </sup>
        );
      } else if (seg) {
        parts.push(seg);
      }
    });
  };
  if (text.indexOf('](') === -1) {
    pushText(text);
    return parts.length === 1 && typeof parts[0] === 'string' ? text : parts;
  }
  let lastIndex = 0;
  let match;
  INLINE_LINK_PATTERN.lastIndex = 0;
  while ((match = INLINE_LINK_PATTERN.exec(text)) !== null) {
    const [raw, label, url] = match;
    const isInternal = url.startsWith('/');
    const isHttp = /^https?:\/\//.test(url);
    if (!isInternal && !isHttp) {
      continue;
    }
    if (match.index > lastIndex) {
      pushText(text.slice(lastIndex, match.index));
    }
    if (isInternal) {
      parts.push(
        <Link key={key++} to={url} className="text-[#2B6CB0] hover:text-[#2563EB] underline">
          {label}
        </Link>
      );
    } else {
      parts.push(
        <a key={key++} href={url} className="text-[#2B6CB0] hover:text-[#2563EB] underline">
          {label}
        </a>
      );
    }
    lastIndex = match.index + raw.length;
  }
  if (parts.length === 0) {
    return text;
  }
  if (lastIndex < text.length) {
    pushText(text.slice(lastIndex));
  }
  return parts;
};

// End-of-article call to action. Some posts close with an h2 reading "CTA"
// and/or a paragraph carrying a markdown (or bare) link to the contact
// section. mergeCtaBlocks folds those raw blocks into a single 'cta' block,
// rendered by CtaCard as a styled card with a real button instead of a plain
// heading and a raw-link paragraph.
const CTA_HEADING_PATTERN = /^\s*cta\s*$/i;
const CONTACT_LINK_PATTERN = /karimchaouki\.com\/#contact/;

const parseCtaText = (text) => {
  const str = (typeof text === 'string' ? text : '').replace(/^\s*>\s*/, '');
  const md = str.match(/\[([^\]]+)\]\(([^)\s]+)\)/);
  const bare = str.match(/(Contact Karim)\s*\((https?:[^)\s]+)\)/);
  const match = md || bare;
  if (!match) {
    return { copy: str, label: 'Contact Karim', url: '/#contact' };
  }
  const label = match[1];
  const url = match[2];
  const copy = (str.slice(0, match.index) + label + str.slice(match.index + match[0].length))
    .replace(/\s+/g, ' ')
    .trim();
  const href = url.startsWith(SITE_URL) ? url.slice(SITE_URL.length) || '/' : url;
  return { copy, label, url: href };
};

/**
 * HIDDEN 2026-12-24 at Karim's request ("Remove this from every post" —
 * clarified "Or hide it"). The "Work With Karim" CTA card below is
 * intentionally left fully intact — it simply renders nothing while the
 * switch is off. Restore by changing WORK_WITH_KARIM_VISIBLE to true.
 */
const WORK_WITH_KARIM_VISIBLE = false;

/**
 * REMOVED FROM ARTICLES 2026-12-25 at Karim's decision ("Remove the
 * rail from articles, keep it on the job board"): the end-of-article
 * book card (ArticleEndBookCta, shipped earlier the same day) makes
 * the right-side book rail a duplicate pitch on article pages. The
 * BookRailPromo component itself is untouched and still renders on
 * the job board (PmJobs.jsx). Restore the article rail by changing
 * BOOK_RAIL_ON_ARTICLES to true.
 */
const BOOK_RAIL_ON_ARTICLES = false;

const CtaCard = ({ text }) => {
  const { copy, label, url } = parseCtaText(text);
  if (!WORK_WITH_KARIM_VISIBLE) {
    return null;
  }
  const labelIndex = copy.indexOf(label);
  const before = labelIndex >= 0 ? copy.slice(0, labelIndex) : copy;
  const after = labelIndex >= 0 ? copy.slice(labelIndex + label.length) : '';
  return (
    <aside className="mt-12 mb-4 rounded-2xl bg-gradient-to-br from-slate-900 to-blue-900 px-8 py-10 text-white shadow-xl">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-300 mb-3">
        Work With Karim
      </p>
      <p className="text-lg leading-relaxed text-slate-100">
        {before}
        <strong className="font-semibold text-white">{label}</strong>
        {after}
      </p>
      <a
        href={url}
        className="mt-6 inline-flex items-center gap-2 rounded-lg bg-white px-6 py-3 font-semibold text-slate-900 transition-colors hover:bg-blue-100"
      >
        {label}
        <ArrowRight size={18} aria-hidden="true" />
      </a>
    </aside>
  );
};

const DEFAULT_CTA_TEXT =
  'Planning an implementation — or steadying one that is already in flight? [Contact Karim](https://www.karimchaouki.com/#contact) to discuss your project, your risks, or your timeline.';

const mergeCtaBlocks = (blocks) => {
  const out = [];
  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i];
    const next = blocks[i + 1];
    if (
      block.type === 'h2' &&
      CTA_HEADING_PATTERN.test(block.text || '') &&
      next &&
      next.type === 'p'
    ) {
      out.push({ type: 'cta', text: next.text });
      i++;
      continue;
    }
    if (block.type === 'p' && CONTACT_LINK_PATTERN.test(block.text || '')) {
      out.push({ type: 'cta', text: block.text });
      continue;
    }
    out.push(block);
  }
  return out;
};

const ContentBlock = ({ block }) => {
  if (block.type === 'cta') {
    return <CtaCard text={block.text} />;
  }
  if (block.type === 'p') {
    return <p className="text-[#475569] leading-relaxed mb-5">{renderInline(block.text)}</p>;
  }
  if (block.type === 'h2') {
    return (
      <h2 className="text-2xl font-serif font-bold text-[#1A202C] mt-10 mb-4">
        {block.text}
      </h2>
    );
  }
  if (block.type === 'h3') {
    return (
      <h3 className="text-xl font-serif font-bold text-[#1A202C] mt-8 mb-3">
        {block.text}
      </h3>
    );
  }
  if (block.type === 'ul') {
    return (
      <ul className="list-disc pl-6 mb-5 space-y-2 text-[#475569] leading-relaxed">
        {(block.items || []).map((item) => (
          <li key={item}>{renderInline(item)}</li>
        ))}
      </ul>
    );
  }
  if (block.type === 'quote') {
    return (
      <blockquote className="border-l-4 border-[#2B6CB0] pl-6 py-2 bg-[#F0F4F8] rounded-r-lg my-8">
        <p className="text-[#334155] italic text-lg leading-relaxed">{block.text}</p>
        {block.cite && (
          <cite className="text-[#64748B] text-sm font-semibold not-italic mt-2 block">
            — {block.cite}
          </cite>
        )}
      </blockquote>
    );
  }
  if (block.type === 'img') {
    return (
      <figure className="my-8">
        <img
          src={block.src}
          alt={block.alt || ''}
          loading="lazy"
          className="w-full rounded-xl border border-[#E2E8F0]"
        />
        {block.caption && (
          <figcaption className="text-sm text-[#94A3B8] text-center mt-3">
            {block.caption}
          </figcaption>
        )}
      </figure>
    );
  }
  if (block.type === 'refs') {
    return (
      <div id="references" className="mt-10 border-t border-[#E2E8F0] pt-5 scroll-mt-28">
        <h3 className="text-sm font-serif font-bold text-[#1A202C] mb-3">
          {block.label || 'References and further reading'}
        </h3>
        <ul className="space-y-1.5 text-sm text-[#64748B] leading-relaxed">
          {(block.items || []).map((item, idx) => (
            <li key={item}><span className="font-medium text-[#475569]">{idx + 1}.</span> {renderInline(item)}</li>
          ))}
        </ul>
      </div>
    );
  }
  if (INTERACTIVE_TYPES.includes(block.type)) {
    return <InteractiveBlock block={block} />;
  }
  return null;
};

// End-of-article book card (Karim; the designed card below was
// approved by him 2026-12-25, replacing the plain one-line CTA
// shipped earlier that day): a light card after the last content
// block of every post listing his three practitioner guides, each
// with a "My Store" button to its Payhip product page and — for the
// two books also sold on Amazon — an "Amazon" button to the book's
// Amazon product page (Kindle ASIN page, which carries every
// format). The HCM book is not sold on Amazon and gets no Amazon
// button. The graduate strip offers 25% off in his store only,
// handed out personally over LinkedIn; the code itself never
// appears on the site. No prices appear in the card. It renders
// before the #book-rail-end sentinel, so the blog book rail's
// bottom bound treats it as part of the article. Clicks fire the
// same book_banner_click event as the rail and the banners, with
// placement "article_end", the rail's book_ids, a store field
// (payhip / amazon) and the destination URL as the event label.
const ARTICLE_END_BOOKS = [
  {
    id: 'hcm-implementation',
    title: 'Human Capital Management Implementation',
    cover: '/images/hcm-book-cover-zeely.webp',
    stats: '124 chapters · 1,104 pages · 22-appendix toolkit',
    storeUrl: BOOK_PRODUCT_URL,
    amazonUrl: null,
  },
  {
    id: 'pm-mastery',
    title: 'Project Management Mastery',
    cover: '/images/pm-mastery-book-cover.webp',
    tag: 'BOOK 1',
    stats: '24 chapters · 451 pages · 17 templates',
    storeUrl: 'https://payhip.com/b/BcKXT',
    amazonUrl: 'https://www.amazon.com/dp/B0HVMRJYM6',
  },
  {
    id: 'pmo-playbook',
    title: 'The PMO & Transformation Playbook',
    cover: '/images/pmo-playbook-cover.webp',
    tag: 'BOOK 2',
    stats: '34 chapters · 609 pages · 25 templates',
    storeUrl: 'https://payhip.com/b/uopkK',
    amazonUrl: 'https://www.amazon.com/dp/B0HXPQHH9V',
  },
];

const ArticleEndBookCta = () => {
  const handleClick = (book, store, url) => {
    trackEvent('book_banner_click', {
      event_category: 'outbound',
      event_label: url,
      placement: 'article_end',
      book_id: book.id,
      store,
    });
  };

  return (
    <aside
      className="mt-12 rounded-[14px] border border-[#E2E8F0] bg-white p-6 shadow-[0_8px_24px_rgba(26,32,44,0.08)]"
      aria-label="Books by Karim Chaouki"
    >
      <h2 className="text-xl font-serif font-bold leading-snug text-[#1A202C]">
        Enjoyed this article? My books go deeper.
      </h2>
      <p className="mt-1.5 text-sm font-semibold text-[#2B6CB0]">
        By a professional bilingual implementation manager — MBA · PMP · PMI-RMP · CSM · FIS
      </p>
      <p className="mt-2 leading-relaxed text-[#475569]">
        The complete practitioner guides — full frameworks, templates, and
        checklists. Get them direct from my own store, or on Amazon in Kindle
        and paperback.
      </p>

      <div className="mt-2">
        {ARTICLE_END_BOOKS.map((book, idx) => (
          <div
            key={book.id}
            className={`flex flex-wrap items-center gap-3 py-3 ${
              idx < ARTICLE_END_BOOKS.length - 1
                ? 'border-b border-[#EDF2F7]'
                : ''
            }`}
          >
            <img
              src={book.cover}
              alt={`Cover of '${book.title}' by Karim Chaouki`}
              loading="lazy"
              className="block h-[66px] w-[44px] shrink-0 rounded border border-[#E2E8F0] object-cover"
            />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold leading-snug text-[#1A202C]">
                {book.title}
                {book.tag && (
                  <span className="ml-2 inline-block rounded-full bg-[#EBF4FB] px-2 py-0.5 align-middle text-[10px] font-bold tracking-wide text-[#2B6CB0]">
                    {book.tag}
                  </span>
                )}
              </p>
              <p className="mt-0.5 text-xs text-[#64748B]">{book.stats}</p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <a
                href={book.storeUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => handleClick(book, 'payhip', book.storeUrl)}
                className="whitespace-nowrap rounded-lg bg-[#2B6CB0] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2B6CB0] focus:ring-offset-2"
              >
                My Store →
              </a>
              {book.amazonUrl && (
                <a
                  href={book.amazonUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => handleClick(book, 'amazon', book.amazonUrl)}
                  className="whitespace-nowrap rounded-lg border-[1.5px] border-[#E47911] bg-white px-3 py-2 text-xs font-semibold text-[#1A202C] transition-colors hover:bg-[#FDF3E7] focus:outline-none focus:ring-2 focus:ring-[#E47911] focus:ring-offset-2"
                >
                  Amazon →
                </a>
              )}
            </div>
          </div>
        ))}
      </div>

      <p className="mt-3 leading-relaxed text-[#475569]">
        Like these? There are more in the{' '}
        <Link
          to="/store"
          className="font-semibold text-[#2B6CB0] hover:underline"
        >
          Store tab
        </Link>{' '}
        — 30 more eBooks on careers, project delivery, and workplace
        fiction.
      </p>

      <p className="mt-3 text-xs text-[#64748B]">
        In my store: one-time price, no subscription — the books are yours
        forever.
      </p>

      <div className="mt-4 rounded-[10px] border border-[#BEE3F8] bg-[#EBF4FB] px-4 py-3">
        <p className="text-sm leading-relaxed text-[#1A202C]">
          <strong className="font-semibold">
            New graduate or in your first role?
          </strong>{' '}
          Take <strong className="font-semibold">25% off</strong> any of my
          books — message me{' '}
          <a
            href="https://www.linkedin.com/in/karimchaouki"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-[#2B6CB0] hover:underline"
          >
            on LinkedIn
          </a>{' '}
          and I’ll send you the code. This offer lives only in my store,
          never on Amazon.
        </p>
      </div>
    </aside>
  );
};

// Loading skeleton shown while the article JSON is being fetched.
// Mirrors the article page structure in site colors; no article content.
const ArticleSkeleton = () => (
  <>
    <Header />
    <main aria-busy="true" aria-label="Loading article">
      <div className="bg-[#F0F4F8] py-20 px-6">
        <div className="max-w-3xl mx-auto">
          <div className="h-4 w-44 rounded bg-[#CBD5E1] animate-pulse mb-6" />
          <div className="h-10 w-3/4 rounded bg-[#CBD5E1] animate-pulse mb-4" />
          <div className="h-10 w-1/2 rounded bg-[#CBD5E1] animate-pulse mb-6" />
          <div className="h-4 w-64 rounded bg-[#CBD5E1] animate-pulse" />
        </div>
      </div>
      <div className="py-16 px-6">
        <div className="max-w-3xl mx-auto">
          <div className="h-64 rounded-2xl bg-[#E2E8F0] animate-pulse mb-10" />
          <div className="space-y-4">
            <div className="h-4 rounded bg-[#E2E8F0] animate-pulse w-full" />
            <div className="h-4 rounded bg-[#E2E8F0] animate-pulse w-11/12" />
            <div className="h-4 rounded bg-[#E2E8F0] animate-pulse w-full" />
            <div className="h-4 rounded bg-[#E2E8F0] animate-pulse w-4/5" />
            <div className="h-4 rounded bg-[#E2E8F0] animate-pulse w-full" />
            <div className="h-4 rounded bg-[#E2E8F0] animate-pulse w-3/5" />
          </div>
        </div>
      </div>
    </main>
  </>
);

export default function BlogPost() {
  const { slug } = useParams();
  const [post, setPost] = React.useState(null);
  const [status, setStatus] = React.useState('loading');

  // M3: article data is fetched on demand from a per-slug static JSON file
  // (generated at build time into frontend/public/article-data/) instead of
  // being bundled into the BlogPost JS chunk.
  React.useEffect(() => {
    let cancelled = false;
    setStatus('loading');
    setPost(null);
    fetch(`/article-data/${encodeURIComponent(slug)}.json`)
      .then((res) => {
        if (!res.ok) {
          throw new Error(`Article data request failed with status ${res.status}`);
        }
        return res.json();
      })
      .then((data) => {
        if (cancelled) return;
        if (data && data.slug && data.title) {
          setPost(data);
          setStatus('ready');
        } else {
          setStatus('notfound');
        }
      })
      .catch((err) => {
        if (cancelled) return;
        // eslint-disable-next-line no-console
        console.error(`[BlogPost] failed to load article data for slug "${slug}":`, err);
        setStatus('notfound');
      });
    return () => {
      cancelled = true;
    };
  }, [slug]);

  if (status === 'loading') {
    return <ArticleSkeleton />;
  }

  if (status === 'notfound' || !post) {
    return <NotFound />;
  }

  // Related posts are supplied in each per-slug JSON as a `related` array
  // (see Track B). The "More Articles" section is hidden when the payload
  // carries no related posts rather than rendering a broken strip.
  const related = post.related || [];
  const contentBlocks = mergeCtaBlocks(post.content || []);
  const displayBlocks = contentBlocks.some((b) => b.type === 'cta')
    ? contentBlocks
    : [...contentBlocks, { type: 'cta', text: DEFAULT_CTA_TEXT }];

  // The inline promo banner belongs at the END of the first section — after
  // its paragraphs have finished — never mid-section after the first
  // paragraph. The first section is the opening heading's block group, or
  // the intro paragraphs before the first heading when the article opens
  // with body text.
  const firstH2Idx = displayBlocks.findIndex((b) => b.type === 'h2');
  let inlinePromoAfter = -1;
  if (firstH2Idx === 0) {
    const secondH2Idx = displayBlocks.findIndex((b, i) => i > 0 && b.type === 'h2');
    inlinePromoAfter = secondH2Idx > 0 ? secondH2Idx - 1 : -1;
  } else if (firstH2Idx > 0) {
    inlinePromoAfter = firstH2Idx - 1;
  }

  const postSchema = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BlogPosting',
        headline: post.title,
        description: post.excerpt,
        image: `${SITE_URL}${post.cover}`,
        datePublished: post.publishedAt,
        dateModified: post.updatedAt || post.publishedAt,
        author: {
          '@type': 'Person',
          name: 'Karim Chaouki',
          url: SITE_URL,
        },
        publisher: {
          '@type': 'Person',
          name: 'Karim Chaouki',
          url: SITE_URL,
        },
        mainEntityOfPage: {
          '@type': 'WebPage',
          '@id': `${SITE_URL}/blog/${post.slug}`,
        },
        keywords: (post.tags || []).join(', '),
        inLanguage: 'en-CA',
      },
      buildBreadcrumb([
        { name: 'Home', path: '/' },
        { name: 'Blog', path: '/blog' },
        { name: post.title, path: `/blog/${post.slug}` },
      ]),
    ],
  };

  return (
    <>
      <SEO
        title={`${post.title} | Karim Chaouki`}
        description={post.excerpt}
        canonical={`/blog/${post.slug}`}
        ogImage={`${SITE_URL}${post.cover}`}
        ogType="article"
        schema={postSchema}
        noindex={!!post.noindex}
      />
      <Header />
      {BOOK_RAIL_ON_ARTICLES && <BookRailPromo variant="blog" />}

      <main id="main-content">
        <article>
          {/* Hero */}
          <header className="relative overflow-hidden py-20 px-6">
            <div className="absolute inset-0 bg-[#F0F4F8]">
              <div
                className="absolute inset-0 bg-cover bg-center bg-no-repeat"
                style={{
                  backgroundImage: 'url(https://images.pexels.com/photos/373965/pexels-photo-373965.jpeg?auto=compress&cs=tinysrgb&w=1920)',
                  opacity: 0.06,
                  filter: 'grayscale(100%) brightness(1.2)',
                }}
              />
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(43,108,176,0.06)_0%,_transparent_60%)]" />
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_left,_rgba(43,108,176,0.04)_0%,_transparent_60%)]" />
              <div
                className="absolute inset-0 opacity-[0.03]"
                style={{
                  backgroundImage:
                        'linear-gradient(rgba(43,108,176,0.3) 1px, transparent 1px), linear-gradient(90deg, rgba(43,108,176,0.3) 1px, transparent 1px)',
                  backgroundSize: '60px 60px',
                }}
              />
            </div>
            <div className="relative z-10 max-w-3xl mx-auto">
              <nav aria-label="Breadcrumb" className="mb-6">
                <ol className="flex items-center gap-2 text-sm text-[#2B6CB0] flex-wrap">
                  <li><Link to="/" className="hover:text-[#2563EB] transition-colors">Home</Link></li>
                  <li aria-hidden="true" className="text-[#94A3B8]">›</li>
                  <li><Link to="/blog" className="hover:text-[#2563EB] transition-colors">Blog</Link></li>
                  <li aria-hidden="true" className="text-[#94A3B8]">›</li>
                  <li className="text-[#1A202C] font-medium truncate max-w-xs">{post.title}</li>
                </ol>
              </nav>

              <div className="flex flex-wrap gap-2 mb-5">
                {(post.tags || []).map((t) => (
                  <span
                    key={t}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#2B6CB0]/10 text-[#2B6CB0] text-xs font-medium border border-[#2B6CB0]/20"
                  >
                    <Tag size={10} />
                    {t}
                  </span>
                ))}
              </div>

              <h1 className="text-3xl md:text-5xl font-serif font-bold text-[#1A202C] leading-tight mb-6">
                {post.title}
              </h1>

              <div className="flex items-center gap-5 text-sm text-[#64748B]">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar size={14} />
                  {formatDate(post.publishedAt)}
                </span>
                {post.readingTime && (
                  <span className="inline-flex items-center gap-1.5">
                    <Clock size={14} />
                    {post.readingTime}
                  </span>
                )}
                <span>By Karim Chaouki</span>
              </div>
            </div>
          </header>

          {/* Body */}
          <section className="py-16 px-6">
            <div className="max-w-3xl mx-auto">
              {post.cover && (
                <img
                  src={post.cover}
                  alt={post.title}
                  className="w-full rounded-2xl border border-[#E2E8F0] mb-10"
                />
              )}

              <div className="prose max-w-none">
                {displayBlocks.map((block, idx) => (
                  <React.Fragment key={`${post.slug}-block-${idx}`}>
                    <ContentBlock block={block} />
                    {idx === inlinePromoAfter && <PayhipPromoBanner post={post} placement="inline" />}
                  </React.Fragment>
                ))}
              </div>

              <ArticleEndBookCta />

              <PayhipPromoBanner post={post} placement="end" />

              {post.linkedinUrl && (
                <div className="mt-10 p-5 rounded-xl border border-[#E2E8F0] bg-[#F0F4F8] flex items-center justify-between gap-4 flex-wrap">
                  <span className="text-sm text-[#64748B]">
                    Originally published on LinkedIn
                  </span>
                  <a
                    href={post.linkedinUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-testid="original-linkedin-link"
                    className="inline-flex items-center gap-2 text-sm font-semibold text-[#2B6CB0] hover:text-[#2563EB] transition-colors"
                  >
                    Read on LinkedIn <ExternalLink size={14} />
                  </a>
                </div>
              )}

              <SocialShare title={post.title} slug={post.slug} excerpt={post.excerpt} />

              <div className="mt-10">
                <Link
                  to="/blog"
                  className="inline-flex items-center gap-2 text-sm font-semibold text-[#2B6CB0] hover:text-[#2563EB] transition-colors"
                >
                  <ArrowLeft size={14} />
                  Back to all articles
                </Link>
              </div>
            </div>
          </section>

          {/* Book-rail bottom bound: BookRailPromo's blog variant hides
              before this sentinel can scroll into the rail's footprint,
              so the rail never overlaps the sections below. */}
          <div id="book-rail-end" aria-hidden="true" />

          {/* Lead magnet download — only renders on articles with a gated asset */}
          <LeadMagnetDownload slug={post.slug} />

          {/* Newsletter signup — end of every article */}
          <NewsletterSignup />

          {/* Related */}
          {related.length > 0 && (
            <section className="py-16 px-6 bg-[#F0F4F8] border-t border-[#E2E8F0]">
              <div className="max-w-6xl mx-auto">
                <h2 className="text-2xl font-serif font-bold text-[#1A202C] mb-8">
                  More Articles
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {related.map((p) => (
                    <Link
                      key={p.slug}
                      to={`/blog/${p.slug}`}
                      className="p-5 rounded-2xl border border-[#E2E8F0] bg-white hover:border-[#2B6CB0]/30 hover:shadow-md transition-all"
                    >
                      <div className="text-xs text-[#94A3B8] mb-2">
                        {formatDate(p.publishedAt)}
                      </div>
                      <h3 className="font-serif font-bold text-[#1A202C] leading-snug group-hover:text-[#2B6CB0] transition-colors">
                        {p.title}
                      </h3>
                      <p className="text-sm text-[#64748B] mt-2 leading-relaxed line-clamp-3">
                        {p.excerpt}
                      </p>
                    </Link>
                  ))}
                </div>
              </div>
            </section>
          )}
        </article>
      </main>
    </>
  );
}



