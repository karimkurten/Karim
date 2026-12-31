
const fs = require('fs');
const path = require('path');

const SITE_URL = 'https://www.karimchaouki.com';
const DEFAULT_TITLE = 'Karim Chaouki — Implementation Manager | Canada';
const DEFAULT_DESCRIPTION = 'Implementation Manager specializing in HCM and payroll system implementations, AML compliance, and bilingual EN/FR delivery for Canadian organizations.';

const buildDir = path.resolve(__dirname, '..', 'build');
const indexPath = path.join(buildDir, 'index.html');
const postsPath = path.join(__dirname, '..', 'src', 'data', 'blogPosts.json');
const appJsPath = path.join(__dirname, '..', 'src', 'App.js');

if (!fs.existsSync(indexPath)) {
  console.error('build/index.html not found. Run the build first.');
  process.exit(1);
}

if (!fs.existsSync(postsPath)) {
  console.error('src/data/blogPosts.json not found.');
  process.exit(1);
}

const baseHtml = fs.readFileSync(indexPath, 'utf8');
const posts = JSON.parse(fs.readFileSync(postsPath, 'utf8'));

// Store catalog: every book gets its own prerendered page at
// /store/<slug> (title/meta/JSON-LD from the catalog record, mirroring the
// per-article treatment below). A missing/unreadable catalog must not
// break the rest of the prerender, so it degrades to no book pages.
const catalogPath = path.join(__dirname, '..', 'src', 'data', 'storeCatalog.json');
let catalog = [];
try {
  catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
  if (!Array.isArray(catalog)) catalog = [];
} catch (err) {
  console.error(`warning: could not read store catalog (${err.message}); skipping book pages.`);
}

const escapeHtml = (str) =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

// ---------------------------------------------------------------------------
// Static pages. Every non-dynamic App.js route that should be indexed needs an
// entry here (M7 assertion below enforces this). `h1` is the real page H1 that
// goes into the raw HTML (M1). `noindex: true` emits a raw-HTML noindex robots
// meta (H1). `articleList: true` renders the full article index into /blog (H5).
// ---------------------------------------------------------------------------
const staticPages = [
  // Homepage: the base build/index.html is this page's own file, so the
  // entry below only upgrades its <noscript> (real H1 + intro + section
  // links) — title/meta/canonical already target '/' in index.html.
  { path: '/', h1: 'Karim Chaouki — Implementation Manager', title: 'Implementation Manager in Canada | Karim Chaouki', description: 'Toronto-based implementation manager for Canadian organizations: HCM and payroll system delivery, enterprise software implementations, and bilingual EN/FR project leadership.', intro: 'I lead complex client implementations from first plan to stable go-live — the kind of projects where the technology is only half the challenge, and the other half is getting every stakeholder, vendor, and client team moving in the same direction.\n\nOn this site: a blog of practical implementation guides, a store of practitioner books, a live board of project management and implementation jobs across Canada, the US and beyond, and consulting services for organizations planning — or steadying — an implementation.', extra: [
      '        <h2>Explore</h2>',
      '        <ul>',
      '          <li><a href="/about">About Karim Chaouki</a></li>',
      '          <li><a href="/blog">Blog — Implementation Insights</a></li>',
      '          <li><a href="/store">Store — Books by Karim Chaouki</a></li>',
      '          <li><a href="/pm-jobs">PM &amp; Implementation Jobs</a></li>',
      '          <li><a href="/services">Services</a></li>',
      '          <li><a href="/contact">Contact</a></li>',
      '        </ul>',
    ].join('\n') },
  { path: '/about', h1: 'About Karim Chaouki', title: 'About Karim Chaouki — Implementation Manager', description: 'Karim Chaouki is a Toronto-based implementation manager for HCM and payroll systems — PMP certified, bilingual EN/FR, 22+ years in delivery.' },
  { path: '/blog', h1: 'Blog — Implementation Insights', title: 'HCM Implementation Blog: Guides & Templates | Karim Chaouki', description: 'Practical guides on project management, implementations (HCM, payroll, enterprise systems), PMO & transformation, HR tech, AI in delivery, and careers.', articleList: true },
  { path: '/store', h1: 'The Store', title: 'Project Management eBooks & Guides | Karim Chaouki', description: 'The Store — eBooks by Karim Chaouki on project management, implementation, careers and workplace fiction. Checkout and delivery by Payhip.', bookList: true },
  { path: '/services', h1: 'HCM Implementation Consulting Services', title: 'HCM Implementation Consulting Services | Karim Chaouki', description: 'HCM implementation consulting for Canadian organizations: platform delivery, payroll systems, and go-live leadership from a Toronto-based, bilingual consultant.' },
  { path: '/services/implementation-manager-canada', h1: 'Implementation Manager in Canada', title: 'Hire an Implementation Manager in Canada | Karim Chaouki', description: 'Toronto-based implementation manager serving organizations across Canada: platform delivery, payroll, testing, and go-live — bilingual EN/FR, PMP certified.' },
  { path: '/services/aml-consultant-canada', h1: 'AML Compliance Consultant Canada', title: 'AML Compliance Consultant Canada | FINTRAC & KYC | Karim Chaouki', description: 'AML compliance consultant serving Canadian financial institutions. FINTRAC compliance, KYC/CDD implementation, transaction monitoring, and AML program design. Bilingual EN/FR. Based in Toronto.' },
  { path: '/services/adp-workforce-now-implementation', h1: 'HCM & Payroll Implementation Consultant', title: 'ADP Workforce Now Implementation Consultant | Karim Chaouki', description: 'Senior ADP Workforce Now implementation consultant for US and Canadian organizations. Payroll, HCM, Benefits, Time & Attendance, and Talent. PMP Certified. Bilingual EN/FR.' },
  { path: '/services/project-manager-payroll-systems', h1: 'Payroll Systems Project Manager, Canada', title: 'Payroll Systems Project Manager, Canada | Karim Chaouki', description: 'Payroll systems project manager for Canadian organizations. Multi-province payroll migrations and CPP/EI compliance. PMP Certified.' },
  { path: '/services/bilingual-implementation-manager', h1: 'Bilingual (EN/FR) Implementation Manager', title: 'Bilingual (EN/FR) Implementation Manager | Karim Chaouki', description: 'Bilingual (English/French) implementation manager for Canadian organizations. AML compliance, ADP Workforce Now HCM, and payroll implementations in both official languages.' },
  // H1: the gated resume page serves its own title + self-canonical with a
  // raw-HTML noindex (the client-side noindex only applied after hydration).
  { path: '/resume', h1: 'Request My Resume', title: 'Download Resume — Karim Chaouki', description: "Enter your name and email to access Karim Chaouki's professional resume.", noindex: true },
  { path: '/contact', h1: 'Contact', title: 'Contact Karim Chaouki', description: 'Contact Karim Chaouki — Toronto-based implementation manager. Email or LinkedIn for implementation projects, books, and the PM job board.', intro: 'Reach out by email or LinkedIn — typical reply time is under 24 hours on business days. Write about an implementation or project, a question about the books or the store, or a correction for the job board or the blog.' },
  // PM & Implementation Jobs board: prerendered shell with real H1/meta;
  // results hydrate from the board API (jobs change every few minutes and
  // are never build-time content). Curated filtered views are URLs of this
  // same page (query strings), so they share this shell; their unique
  // titles/meta/H1/intros are set client-side by the page's SEO component
  // and hero (CURATED_VIEWS in src/pages/PmJobs.jsx) and they are listed
  // in the sitemap via build-site-data.js STATIC_PAGES. The `intro` below
  // mirrors the page's visible "About this job board" section (BOARD_ABOUT
  // in PmJobs.jsx) — keep the two in sync — and `extra` links the curated
  // views into the raw HTML so no-JS crawlers can discover them.
  {
    path: '/pm-jobs',
    h1: 'Project Management & Implementation Jobs',
    title: 'Project Manager & Implementation Jobs | Karim Chaouki',
    description: 'Search live project manager, program manager and implementation jobs — sourced directly from employer career sites and updated continuously.',
    intro: [
      'Most job sites bury delivery roles under generic management listings, mixed with recruiter reposts and postings that closed weeks ago. This board exists for one slice of the market: project managers, program managers, implementation managers and consultants, delivery leads and the PMO and scrum roles around them — the people who turn signed contracts and new platforms into working systems.',
      'Every listing here is collected directly from employers’ own career sites and refreshed every few minutes. Postings are deduplicated, expired roles drop off automatically, and nothing is copied from other job boards. Search works in English and French, and the filters narrow by specialization, industry, country and city, workplace type, seniority, technology and salary — or save jobs in your browser and come back to them.',
      'When you find a role that fits, Apply takes you to the employer’s original posting — this board is a discovery layer, not an application portal, so your application always goes to the source. The board is maintained by Karim Chaouki, a Toronto-based implementation manager, alongside a blog of practical guides to implementation delivery and delivery careers.',
    ].join('\n\n'),
    extra: [
      '        <h2>Popular job searches</h2>',
      '        <ul>',
      '          <li><a href="/pm-jobs?specializations=implementation-manager">Implementation Manager Jobs</a></li>',
      '          <li><a href="/pm-jobs?specializations=implementation-consultant">Implementation Consultant Jobs</a></li>',
      '          <li><a href="/pm-jobs?specializations=project-manager">Project Manager Jobs</a></li>',
      '          <li><a href="/pm-jobs?specializations=program-manager">Program Manager Jobs</a></li>',
      '          <li><a href="/pm-jobs?industries=fintech&amp;specializations=project-manager,program-manager,implementation-manager">Fintech Project Manager Jobs</a></li>',
      '          <li><a href="/pm-jobs?industries=hcm-hr-tech&amp;specializations=implementation-manager,implementation-consultant,hcm-implementation-consultant">HCM Implementation Jobs</a></li>',
      '          <li><a href="/pm-jobs?specializations=implementation-manager&amp;workplace_types=remote">Remote Implementation Manager Jobs</a></li>',
      '          <li><a href="/pm-jobs?countries=CA">Project Manager Jobs in Canada</a></li>',
      '          <li><a href="/pm-jobs?specializations=delivery-manager">Delivery Manager Jobs</a></li>',
      '          <li><a href="/pm-jobs?specializations=scrum-master">Scrum Master Jobs</a></li>',
      '          <li><a href="/pm-jobs?specializations=implementation-manager,implementation-consultant,implementation-specialist">Implementation Jobs</a></li>',
      '          <li><a href="/pm-jobs?countries=US&amp;specializations=project-manager">Project Manager Jobs in the United States</a></li>',
      '          <li><a href="/pm-jobs?countries=US&amp;specializations=program-manager">Program Manager Jobs in the United States</a></li>',
      '          <li><a href="/pm-jobs?countries=US&amp;specializations=implementation-manager">Implementation Manager Jobs in the United States</a></li>',
      '          <li><a href="/pm-jobs?countries=CA&amp;specializations=program-manager">Program Manager Jobs in Canada</a></li>',
      '          <li><a href="/pm-jobs?countries=CA&amp;specializations=implementation-manager,implementation-consultant,implementation-specialist,hcm-implementation-consultant">Implementation Jobs in Canada</a></li>',
      '          <li><a href="/pm-jobs?countries=CA&amp;cities=Toronto">Project Manager Jobs in Toronto</a></li>',
      '          <li><a href="/pm-jobs?countries=GB">Project Manager Jobs in the United Kingdom</a></li>',
      '          <li><a href="/pm-jobs?specializations=project-manager,program-manager&amp;workplace_types=remote">Remote Project Manager Jobs</a></li>',
      '          <li><a href="/pm-jobs?specializations=delivery-manager&amp;workplace_types=remote">Remote Delivery Manager Jobs</a></li>',
      '          <li><a href="/pm-jobs/salaries">Project &amp; Implementation Salaries</a></li>',
      '        </ul>',
    ].join('\n'),
  },
  // Salary guide: prerendered shell with the methodology text in the raw
  // HTML; the figures themselves are live aggregates rendered client-side
  // from the board API (never build-time numbers). The `intro` mirrors
  // SALARY_METHODOLOGY in src/pages/PmJobSalaries.jsx — keep in sync.
  {
    path: '/pm-jobs/salaries',
    h1: 'Project & Implementation Salaries',
    title: 'Project Manager & Implementation Salaries | Karim Chaouki',
    description: 'Median salary bands for project, program and implementation roles — calculated live from board postings that disclose pay, by role and country.',
    intro: [
      'Every figure on this page is calculated from the live postings on this board whose employers chose to publish pay. Nothing is surveyed, estimated or imported from other salary sites: when a posting states a salary range, it counts; when it does not, it is left out — which is why every figure shows its sample size.',
      'Figures are grouped by role, country, currency and pay period exactly as employers state them. Currencies are never mixed in a single figure, and hourly or monthly rates are never converted into annual ones. A role and country combination appears only where at least five current postings disclose pay, so small samples never pose as market rates.',
      'The medians are the middle of the ranges employers publish — the median of stated minimums and the median of stated maximums — not offers, not negotiated outcomes, and not total compensation. Use them to sanity-check a posting or a negotiation, then read the employer’s own listing for the role you actually want.',
    ].join('\n\n'),
    extra: [
      '        <h2>Explore the board</h2>',
      '        <ul>',
      '          <li><a href="/pm-jobs">PM &amp; Implementation Job Board</a></li>',
      '          <li><a href="/pm-jobs?specializations=program-manager">Program Manager Jobs</a></li>',
      '          <li><a href="/pm-jobs?specializations=project-manager">Project Manager Jobs</a></li>',
      '          <li><a href="/pm-jobs?countries=CA">Project Manager Jobs in Canada</a></li>',
      '        </ul>',
    ].join('\n'),
  },
];

// ---------------------------------------------------------------------------
// M7 — build-time route coverage assertion.
// Every <Route path="..."> in src/App.js must either have a prerender entry
// (a staticPages path, the homepage base HTML, or a /blog/:slug article page)
// or be listed in OPT_OUT_ROUTES. Fails loudly by design: a new route that
// ships with homepage title/meta/canonical is an SEO incident, not a warning.
// ---------------------------------------------------------------------------
const OPT_OUT_ROUTES = [
  '/privacy-policy',       // Legal pages: intentionally not prerendered (robots.txt Disallow).
  '/terms-and-conditions', // Legal pages: intentionally not prerendered (robots.txt Disallow).
  '/pm-jobs/job/:publicId', // Per-job summary: content exists only post-build (live data); noindex by design.
  '/pm-jobs/admin',         // Owner-only dashboard: never prerendered, noindex.
  '*',                     // Catch-all 404 route: must never get a static prerendered file.
];

const extractAppRoutes = () => {
  let src;
  try {
    src = fs.readFileSync(appJsPath, 'utf8');
  } catch (err) {
    console.error(`prerender coverage check: could not read src/App.js (${err.message})`);
    process.exit(1);
  }
  return [...src.matchAll(/<Route\s+[^>]*path="([^"]+)"[^>]*>/g)].map((m) => m[1]);
};

const assertPrerenderCoverage = () => {
  const covered = new Set(['/', '/blog/:slug', '/store/:slug', ...staticPages.map((p) => p.path)]);
  const missing = extractAppRoutes().filter(
    (route) => !covered.has(route) && !OPT_OUT_ROUTES.includes(route)
  );
  if (missing.length > 0) {
    console.error('ERROR: prerender coverage check failed.');
    console.error('The following src/App.js routes have no prerender entry and are not in OPT_OUT_ROUTES:');
    for (const route of missing) console.error(`  - ${route}`);
    console.error('Fix: add a staticPages entry in frontend/scripts/prerender-blog.js,');
    console.error('or add the route to OPT_OUT_ROUTES if it must not be prerendered.');
    process.exit(1);
  }
};

// ---------------------------------------------------------------------------
// Shared HTML transforms.
// ---------------------------------------------------------------------------

// L3: drop the hardcoded og:image width/height (1200x630) — actual cover
// images vary in size, so the declared dimensions mislead scrapers.
const stripOgImageDims = (html) =>
  html
    .replace(/<meta property="og:image:width" content=".*?"\s*\/?>\s*/g, '')
    .replace(/<meta property="og:image:height" content=".*?"\s*\/?>\s*/g, '');

const setRobotsNoindex = (html) =>
  html.replace(
    /<meta name="robots" content=".*?"\s*\/?>/,
    '<meta name="robots" content="noindex, nofollow" />'
  );

// Pull the site-nav link list out of the base <noscript> so prerendered
// pages keep the same fallback navigation without hardcoding it twice.
const extractNavList = (html) => {
  try {
    const noscript = html.match(/<noscript>[\s\S]*?<\/noscript>/);
    if (!noscript) return '';
    const ul = noscript[0].match(/<ul>([\s\S]*?)<\/ul>/);
    return ul ? ul[1] : '';
  } catch (err) {
    console.error(`warning: could not extract noscript nav list (${err.message})`);
    return '';
  }
};

const NAV_LIST = extractNavList(baseHtml);

// M1: rebuild the <noscript> block per route with the page's real H1.
// (The JS app replaces this entire block on hydration, so it is invisible
// to sighted users; it is what no-JS crawlers and scrapers see.)
// `intro` may contain several paragraphs separated by a blank line; each
// becomes its own <p>.
const buildNoscript = ({ h1, intro, extra }) => `
    <noscript>
      <div style="font-family:sans-serif;max-width:800px;margin:40px auto;padding:20px">
        <h1>${escapeHtml(h1)}</h1>
        ${intro ? intro.split(/\n\s*\n/).map((p) => `<p>${escapeHtml(p.trim())}</p>`).join('\n        ') : ''}
        ${extra || ''}
        <h2>Site navigation</h2>
        <ul>${NAV_LIST}</ul>
      </div>
    </noscript>`;

const replaceNoscript = (html, noscript) =>
  html.replace(/<noscript>[\s\S]*?<\/noscript>/, noscript.trim());

const absolutizeCover = (cover) =>
  cover
    ? (cover.startsWith('http') ? cover : `${SITE_URL}${cover}`)
    : `${SITE_URL}/images/karim-chaouki.jpg`;

// M4: cover <img> with descriptive alt for the raw HTML. (No srcset: the repo
// ships a single full-size cover per article and no resized variants exist,
// so emitting srcset URLs would point at files that don't exist.)
const buildCoverImg = (post, image) => {
  const alt = post.imageAlt || post.coverAlt || post.title;
  return `<img src="${escapeHtml(image)}" alt="${escapeHtml(alt)}" loading="lazy" style="max-width:100%;height:auto;border-radius:8px" />`;
};

// ---------------------------------------------------------------------------
// H5 — related-article links (deterministic).
// "Same cluster" = shared tags from blogPosts.json. Score = number of shared
// tags; ties break by most recent publishedAt, then slug. Articles with no
// shared tags fall back to the most recent ones (the scoring naturally does
// this: every candidate has >= 0 shared tags, so the newest surface first).
// ---------------------------------------------------------------------------
const relatedPosts = (post, allPosts, count = 4) => {
  const tags = new Set(post.tags || []);
  return allPosts
    .filter((p) => p.slug !== post.slug && p.noindex !== true)
    .map((p) => ({
      post: p,
      shared: (p.tags || []).filter((t) => tags.has(t)).length,
    }))
    .sort(
      (a, b) =>
        b.shared - a.shared ||
        String(b.post.publishedAt || '').localeCompare(String(a.post.publishedAt || '')) ||
        a.post.slug.localeCompare(b.post.slug)
    )
    .slice(0, count)
    .map((s) => s.post);
};

const buildRelatedList = (post, allPosts) => {
  const related = relatedPosts(post, allPosts);
  if (related.length === 0) return '';
  const items = related
    .map((p) => `          <li><a href="/blog/${escapeHtml(p.slug)}">${escapeHtml(p.title)}</a></li>`)
    .join('\n');
  return `        <h2>Related articles</h2>\n        <ul>\n${items}\n        </ul>`;
};

// /store index: the full book list (title + price, linking to each book's
// page) in the raw HTML, mirroring the /blog article list — without it a
// no-JS crawler sees no path from /store to the 36 book pages.
const buildStoreBookList = (allBooks) => {
  const books = (allBooks || []).filter((b) => b && b.slug);
  if (books.length === 0) return '';
  const items = books
    .map(
      (b) =>
        `          <li><a href="/store/${escapeHtml(b.slug)}">${escapeHtml(b.title)}</a> — $${Number(b.price).toFixed(2)} ${escapeHtml(b.currency || 'USD')}</li>`
    )
    .join('\n');
  return `        <h2>All books</h2>\n        <ul>\n${items}\n        </ul>`;
};

const buildArticleList = (allPosts) => {
  const sorted = [...allPosts].sort((a, b) =>
    String(b.publishedAt || '').localeCompare(String(a.publishedAt || ''))
  );
  const items = sorted
    .map((p) => `          <li><a href="/blog/${escapeHtml(p.slug)}">${escapeHtml(p.title)}</a></li>`)
    .join('\n');
  return `        <h2>All articles</h2>\n        <ul>\n${items}\n        </ul>`;
};

// ---------------------------------------------------------------------------
// H3 + L9 — per-article JSON-LD: BlogPosting + BreadcrumbList in one @graph.
// ---------------------------------------------------------------------------
const toIsoDate = (value) => {
  if (!value || typeof value !== 'string') return undefined;
  const m = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return undefined;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return Number.isNaN(d.getTime()) ? undefined : `${m[1]}-${m[2]}-${m[3]}`;
};

const buildArticleSchema = (post, postUrl, image) => {
  const datePublished = toIsoDate(post.publishedAt);
  const dateModified = toIsoDate(post.dateModified || post.updatedAt) || datePublished;
  const blogPosting = {
    '@type': 'BlogPosting',
    headline: post.title,
    image,
    author: { '@type': 'Person', name: 'Karim Chaouki', url: SITE_URL },
    publisher: {
      '@type': 'Organization',
      name: 'Karim Chaouki',
      url: SITE_URL,
      logo: { '@type': 'ImageObject', url: `${SITE_URL}/logo.png` },
    },
    mainEntityOfPage: { '@type': 'WebPage', '@id': postUrl },
  };
  if (post.excerpt) blogPosting.description = post.excerpt;
  if (datePublished) blogPosting.datePublished = datePublished;
  if (dateModified) blogPosting.dateModified = dateModified;
  const breadcrumb = {
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
      { '@type': 'ListItem', position: 2, name: 'Blog', item: `${SITE_URL}/blog` },
      { '@type': 'ListItem', position: 3, name: post.title, item: postUrl },
    ],
  };
  const graph = [blogPosting, breadcrumb];
  const faq = buildFaqPage(post);
  if (faq) graph.push(faq);
  return { '@context': 'https://schema.org', '@graph': graph };
};

// FAQPage schema: FAQ sections are an h2 ("FAQ" / "Frequently Asked Questions")
// followed by paragraph blocks, each holding one "Question? Answer" pair.
// Emits a FAQPage node only when at least two clean pairs can be extracted.
const stripMd = (s) =>
  String(s || '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[*_`#>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

const buildFaqPage = (post) => {
  const blocks = Array.isArray(post.content) ? post.content : [];
  const start = blocks.findIndex(
    (b) => b && b.type === 'h2' && /frequently asked|^\s*faq\b/i.test(b.text || '')
  );
  if (start < 0) return null;
  const pairs = [];
  for (const b of blocks.slice(start + 1)) {
    if (!b) continue;
    if (b.type === 'h2') break;
    if (b.type !== 'p') continue;
    const text = stripMd(b.text).replace(/^\d+\.\s*/, '');
    const qEnd = text.indexOf('?');
    if (qEnd < 10 || qEnd > 220) continue;
    const question = text.slice(0, qEnd + 1).trim();
    const answer = text.slice(qEnd + 1).trim();
    if (answer.length < 25) continue;
    pairs.push({ question, answer });
  }
  if (pairs.length < 2) return null;
  return {
    '@type': 'FAQPage',
    mainEntity: pairs.map(({ question, answer }) => ({
      '@type': 'Question',
      name: question,
      acceptedAnswer: { '@type': 'Answer', text: answer },
    })),
  };
};

const injectJsonLd = (html, schemaObj) => {
  try {
    const json = JSON.stringify(schemaObj).replace(/<\//g, '<\\/');
    return html.replace(
      '</head>',
      `<script type="application/ld+json" data-prerender="1">${json}</script>\n</head>`
    );
  } catch (err) {
    console.error(`warning: JSON-LD injection failed (${err.message}); continuing without it.`);
    return html;
  }
};

// ---------------------------------------------------------------------------
// Per-article HTML builder.
// ---------------------------------------------------------------------------
const buildPostHtml = (post, allPosts) => {
  const postUrl = `${SITE_URL}/blog/${post.slug}`;
  const title = `${post.title} | Karim Chaouki`;
  const description = post.excerpt || DEFAULT_DESCRIPTION;
  const image = absolutizeCover(post.cover);

  let html = baseHtml;

  html = html.replace(/<title>.*?<\/title>/, `<title>${escapeHtml(title)}</title>`);

  html = html.replace(
    /<meta name="description" content=".*?"\s*\/?>/,
    `<meta name="description" content="${escapeHtml(description)}" />`
  );

  html = html.replace(
    /<link rel="canonical" href=".*?"\s*\/?>/,
    `<link rel="canonical" href="${escapeHtml(postUrl)}" />`
  );

  html = html.replace(
    /<meta property="og:type" content=".*?"\s*\/?>/,
    `<meta property="og:type" content="article" />`
  );

  html = html.replace(
    /<meta property="og:url" content=".*?"\s*\/?>/,
    `<meta property="og:url" content="${escapeHtml(postUrl)}" />`
  );

  html = html.replace(
    /<meta property="og:title" content=".*?"\s*\/?>/,
    `<meta property="og:title" content="${escapeHtml(title)}" />`
  );

  html = html.replace(
    /<meta property="og:description" content=".*?"\s*\/?>/,
    `<meta property="og:description" content="${escapeHtml(description)}" />`
  );

  html = html.replace(
    /<meta property="og:image" content=".*?"\s*\/?>/,
    `<meta property="og:image" content="${escapeHtml(image)}" />`
  );

  html = html.replace(
    /<meta name="twitter:title" content=".*?"\s*\/?>/,
    `<meta name="twitter:title" content="${escapeHtml(title)}" />`
  );

  html = html.replace(
    /<meta name="twitter:description" content=".*?"\s*\/?>/,
    `<meta name="twitter:description" content="${escapeHtml(description)}" />`
  );

  html = html.replace(
    /<meta name="twitter:image" content=".*?"\s*\/?>/,
    `<meta name="twitter:image" content="${escapeHtml(image)}" />`
  );

  // noindex contract: a blogPosts.json entry flagged "noindex": true gets a
  // raw-HTML noindex robots meta.
  if (post.noindex === true) {
    html = setRobotsNoindex(html);
  }

  html = stripOgImageDims(html);

  // M1 + M4 + H5: real H1, cover image with alt, related-article links.
  try {
    const noscript = buildNoscript({
      h1: post.title,
      intro: post.excerpt,
      extra: `${buildCoverImg(post, image)}\n${buildRelatedList(post, allPosts)}`,
    });
    html = replaceNoscript(html, noscript);
  } catch (err) {
    console.error(`warning: noscript build failed for /blog/${post.slug} (${err.message})`);
  }

  // H3 + L9: BlogPosting + BreadcrumbList JSON-LD.
  html = injectJsonLd(html, buildArticleSchema(post, postUrl, image));

  return html;
};

// ---------------------------------------------------------------------------
// Per-book HTML builder (/store/<slug>) — mirrors buildPostHtml: the
// book's own title, meta description (the record's description text, cut
// at a word boundary near 155 chars — words removed, never added), cover
// image, and Book + BreadcrumbList JSON-LD. The noscript block carries the
// book's full Payhip description (description_full) so no-JS crawlers see
// the real copy.
// ---------------------------------------------------------------------------
const metaDescriptionFor = (text) => {
  const t = String(text || '').replace(/\s+/g, ' ').trim();
  if (t.length <= 155) return t;
  const cut = t.slice(0, 155);
  const lastSpace = cut.lastIndexOf(' ');
  return (lastSpace > 60 ? cut.slice(0, lastSpace) : cut).trim();
};

const buildBookSchema = (book, bookUrl, image) => {
  // Offers: the store's own Payhip offer first (price from the catalog —
  // the single source of truth), then Amazon offers for the editions that
  // are actually live on Amazon (catalog `amazon` field, ASINs verified
  // against Karim's KDP bookshelf 2026-12-31). An Amazon price is emitted
  // only where it was verified; where the bookshelf and the store records
  // disagreed, the price is omitted rather than guessed. No review or
  // rating fields anywhere — there are no evidenced reviews.
  const offers = [
    {
      '@type': 'Offer',
      url: book.payhipUrl,
      price: Number(book.price).toFixed(2),
      priceCurrency: book.currency,
      availability: 'https://schema.org/InStock',
    },
  ];
  if (book.amazon && typeof book.amazon === 'object') {
    const editions = [
      ['kindleAsin', 'kindlePrice'],
      ['paperbackAsin', 'paperbackPrice'],
    ];
    for (const [asinKey, priceKey] of editions) {
      const asin = book.amazon[asinKey];
      if (!asin) continue;
      const offer = {
        '@type': 'Offer',
        url: `https://www.amazon.com/dp/${asin}`,
        priceCurrency: 'USD',
        availability: 'https://schema.org/InStock',
      };
      if (typeof book.amazon[priceKey] === 'number') {
        offer.price = book.amazon[priceKey].toFixed(2);
      }
      offers.push(offer);
    }
  }
  const bookLd = {
    '@type': 'Book',
    name: book.subtitle ? `${book.title}: ${book.subtitle}` : book.title,
    author: { '@type': 'Person', name: book.author },
    image,
    url: bookUrl,
    description: book.description,
    inLanguage: 'en',
    bookFormat: 'https://schema.org/EBook',
    numberOfPages: book.pages,
    offers,
  };
  const breadcrumb = {
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
      { '@type': 'ListItem', position: 2, name: 'Store', item: `${SITE_URL}/store` },
      { '@type': 'ListItem', position: 3, name: book.title, item: bookUrl },
    ],
  };
  const graph = [bookLd, breadcrumb];
  if (Array.isArray(book.faq) && book.faq.length >= 2) {
    graph.push({
      '@type': 'FAQPage',
      mainEntity: book.faq.map(({ q, a }) => ({
        '@type': 'Question',
        name: q,
        acceptedAnswer: { '@type': 'Answer', text: a },
      })),
    });
  }
  return { '@context': 'https://schema.org', '@graph': graph };
};

// Approved short author bio (KDP author-bio draft, approved 2026-12-23;
// no employer names). Mirrored in BookPage.jsx — keep the two in sync.
const AUTHOR_BIO =
  'Karim Chaouki is a Toronto-based implementation manager with more than twenty years in financial services and enterprise delivery. Bilingual in English and French, he leads client onboarding, system implementations, and go-live programmes. He holds an MBA in Finance and the PMP, PMI-RMP, CSM, and FIS credentials, and writes practical guides for project and delivery professionals.';

// Book-page noscript extras: visible price + Buy link, the sample
// takeaways and FAQ from the catalog record, and the author bio — so the
// raw HTML carries the full sales page, not just the description.
const buildBookExtras = (book) => {
  const parts = [];
  parts.push(
    `        <p><strong>$${Number(book.price).toFixed(2)} ${escapeHtml(book.currency || 'USD')}</strong> — <a href="${escapeHtml(book.payhipUrl)}">Buy Now on Payhip</a> (checkout, payment and delivery are handled by Payhip)</p>`
  );
  if (Array.isArray(book.takeaways) && book.takeaways.length > 0) {
    const items = book.takeaways
      .map((t) => `          <li>${escapeHtml(t)}</li>`)
      .join('\n');
    parts.push(`        <h2>What you will learn</h2>\n        <ul>\n${items}\n        </ul>`);
  }
  if (Array.isArray(book.faq) && book.faq.length > 0) {
    const pairs = book.faq
      .map(
        ({ q, a }) =>
          `        <p><strong>${escapeHtml(q)}</strong><br />${escapeHtml(a)}</p>`
      )
      .join('\n');
    parts.push(`        <h2>Frequently asked questions</h2>\n${pairs}`);
  }
  parts.push(
    `        <h2>About the author</h2>\n        <p>${escapeHtml(AUTHOR_BIO)}</p>`
  );
  return parts.join('\n');
};

const buildMoreFromCollection = (book, allBooks) => {
  const others = allBooks
    .filter((b) => b.collection === book.collection && b.slug !== book.slug)
    .slice(0, 4);
  if (others.length === 0) return '';
  const items = others
    .map((b) => `          <li><a href="/store/${escapeHtml(b.slug)}">${escapeHtml(b.title)}</a></li>`)
    .join('\n');
  return `        <h2>More from this collection</h2>\n        <ul>\n${items}\n        </ul>`;
};

const buildBookHtml = (book, allBooks) => {
  const bookUrl = `${SITE_URL}/store/${book.slug}`;
  const title = `${book.title} | Karim Chaouki`;
  const description = metaDescriptionFor(book.description);
  const image = absolutizeCover(book.cover);

  let html = baseHtml;

  html = html.replace(/<title>.*?<\/title>/, `<title>${escapeHtml(title)}</title>`);
  html = html.replace(
    /<meta name="description" content=".*?"\s*\/?>/,
    `<meta name="description" content="${escapeHtml(description)}" />`
  );
  html = html.replace(
    /<link rel="canonical" href=".*?"\s*\/?>/,
    `<link rel="canonical" href="${escapeHtml(bookUrl)}" />`
  );
  html = html.replace(
    /<meta property="og:type" content=".*?"\s*\/?>/,
    `<meta property="og:type" content="book" />`
  );
  html = html.replace(
    /<meta property="og:url" content=".*?"\s*\/?>/,
    `<meta property="og:url" content="${escapeHtml(bookUrl)}" />`
  );
  html = html.replace(
    /<meta property="og:title" content=".*?"\s*\/?>/,
    `<meta property="og:title" content="${escapeHtml(title)}" />`
  );
  html = html.replace(
    /<meta property="og:description" content=".*?"\s*\/?>/,
    `<meta property="og:description" content="${escapeHtml(description)}" />`
  );
  html = html.replace(
    /<meta property="og:image" content=".*?"\s*\/?>/,
    `<meta property="og:image" content="${escapeHtml(image)}" />`
  );
  html = html.replace(
    /<meta name="twitter:title" content=".*?"\s*\/?>/,
    `<meta name="twitter:title" content="${escapeHtml(title)}" />`
  );
  html = html.replace(
    /<meta name="twitter:description" content=".*?"\s*\/?>/,
    `<meta name="twitter:description" content="${escapeHtml(description)}" />`
  );
  html = html.replace(
    /<meta name="twitter:image" content=".*?"\s*\/?>/,
    `<meta name="twitter:image" content="${escapeHtml(image)}" />`
  );

  html = stripOgImageDims(html);

  try {
    const noscript = buildNoscript({
      h1: book.title,
      intro: book.description_full || book.description,
      extra: `${buildCoverImg({ title: `Cover of ${book.title}` }, image)}\n${buildBookExtras(book)}\n${buildMoreFromCollection(book, allBooks)}`,
    });
    html = replaceNoscript(html, noscript);
  } catch (err) {
    console.error(`warning: noscript build failed for /store/${book.slug} (${err.message})`);
  }

  html = injectJsonLd(html, buildBookSchema(book, bookUrl, image));

  return html;
};

// ---------------------------------------------------------------------------
// Static page HTML builder.
// ---------------------------------------------------------------------------
const buildStaticPageHtml = (page) => {
  const url = `${SITE_URL}${page.path}`;
  let html = baseHtml;
  html = html.replace(/<title>.*?<\/title>/, `<title>${escapeHtml(page.title)}</title>`);
  html = html.replace(/<meta name="description" content=".*?"\s*\/?>/, `<meta name="description" content="${escapeHtml(page.description)}" />`);
  html = html.replace(/<link rel="canonical" href=".*?"\s*\/?>/, `<link rel="canonical" href="${escapeHtml(url)}" />`);
  html = html.replace(/<meta property="og:url" content=".*?"\s*\/?>/, `<meta property="og:url" content="${escapeHtml(url)}" />`);
  html = html.replace(/<meta property="og:title" content=".*?"\s*\/?>/, `<meta property="og:title" content="${escapeHtml(page.title)}" />`);
  html = html.replace(/<meta property="og:description" content=".*?"\s*\/?>/, `<meta property="og:description" content="${escapeHtml(page.description)}" />`);
  html = html.replace(/<meta name="twitter:title" content=".*?"\s*\/?>/, `<meta name="twitter:title" content="${escapeHtml(page.title)}" />`);
  html = html.replace(/<meta name="twitter:description" content=".*?"\s*\/?>/, `<meta name="twitter:description" content="${escapeHtml(page.description)}" />`);

  if (page.noindex === true) {
    html = setRobotsNoindex(html);
  }

  html = stripOgImageDims(html);

  // M1 (+ H5 for /blog): real H1 and, for /blog, the full article index.
  // A page may carry a longer `intro` (editorial text for the raw HTML,
  // distinct from the meta description) and a raw-HTML `extra` block
  // (e.g. /pm-jobs links its curated views so no-JS crawlers can find them).
  try {
    const noscript = buildNoscript({
      h1: page.h1,
      intro: page.intro || page.description,
      extra: page.extra || (page.articleList ? buildArticleList(posts) : page.bookList ? buildStoreBookList(catalog) : ''),
    });
    html = replaceNoscript(html, noscript);
  } catch (err) {
    console.error(`warning: noscript build failed for ${page.path} (${err.message})`);
  }

  return html;
};

// ---------------------------------------------------------------------------
// Run.
// ---------------------------------------------------------------------------
assertPrerenderCoverage();

for (const page of staticPages) {
  const html = buildStaticPageHtml(page);
  const dir = path.join(buildDir, page.path);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), html);
  console.log(`Prerendered: ${page.path}/index.html`);
}

let generated = 0;

for (const post of posts) {
  const postDir = path.join(buildDir, 'blog', post.slug);
  fs.mkdirSync(postDir, { recursive: true });
  let postHtml;
  try {
    postHtml = buildPostHtml(post, posts);
  } catch (err) {
    // Bulletproofing: one malformed post must never break the whole build.
    console.error(`warning: failed to build HTML for /blog/${post.slug} (${err.message}); writing fallback.`);
    postHtml = stripOgImageDims(baseHtml);
  }
  fs.writeFileSync(path.join(postDir, 'index.html'), postHtml);
  generated += 1;
  console.log(`Prerendered: /blog/${post.slug}/index.html`);
}

console.log(`Prerendered ${generated} blog article(s).`);

let booksGenerated = 0;

for (const book of catalog) {
  if (!book || !book.slug) continue;
  const bookDir = path.join(buildDir, 'store', book.slug);
  fs.mkdirSync(bookDir, { recursive: true });
  let bookHtml;
  try {
    bookHtml = buildBookHtml(book, catalog);
  } catch (err) {
    console.error(`warning: failed to build HTML for /store/${book.slug} (${err.message}); writing fallback.`);
    bookHtml = stripOgImageDims(baseHtml);
  }
  fs.writeFileSync(path.join(bookDir, 'index.html'), bookHtml);
  booksGenerated += 1;
  console.log(`Prerendered: /store/${book.slug}/index.html`);
}

console.log(`Prerendered ${booksGenerated} book page(s).`);





