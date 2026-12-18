const express = require('express');
const path    = require('path');
const fs      = require('fs');
const crypto  = require('crypto');

const { getScamFeed } = require('./lib/scamFeed');
const storage = require('./lib/storage');
const amazonDeals = require('./lib/amazonDeals');

const app  = express();
app.disable('x-powered-by');   // don't advertise the framework
const PORT = process.env.PORT || 3000;

// Where content actually lives is lib/storage's problem: disk in development,
// Vercel Blob in production when a store is configured. Vercel's filesystem is
// read-only and disposable, which is why writes cannot simply go to db/*.json.

const DEFAULT_CONTENT = {
    hero: {
        eyebrow: 'This week',
        taglineLine1: 'Jeff Rossen tracks down the deals worth your money, plus the recalls and scams to watch for. Free.',
        taglineLine2: '',
        // The stat band was cut in the Nov 2026 redesign. Kept as an empty list
        // because the control board's save endpoint still sends the field.
        stats: [],
    },
    about: {
        quote: "I'll save you money by revealing the best deals, and exposing the worst scams, the stories that actually matter to your life.",
        // Printed as the receipt in the About section: label on the left, num on
        // the right. A label containing "subscriber" picks up the live YouTube count.
        credentials: [
            { num: '2001', label: 'WABC-TV New York' },
            { num: '2008-19', label: 'NBC News / TODAY' },
            { num: '2019-24', label: 'Hearst Television' },
            { num: '2017', label: 'Book: Rossen to the Rescue' },
            { num: '773K', label: 'YouTube subscribers' },
        ],
    },
    // Testimonials were cut in the Nov 2026 redesign (none could be verified).
    testimonials: [],

    // Order the sections appear in on the homepage. The server rebuilds
    // index.html to match, so DOM order always equals visual order — using CSS
    // `order` instead would leave keyboard and screen-reader users navigating a
    // different sequence from the one everyone else sees.
    // 'home' is deliberately absent: the hero is always first.
    sectionOrder: ['deals', 'latest', 'alerts', 'about', 'follow'],

    // 'auto' tracks the newest upload on the channel. 'manual' pins a specific
    // video, for when the newest upload isn't the one to lead with.
    // posterUrl overrides the YouTube thumbnail for the hero image only. YouTube
    // caps maxresdefault at 1280x720, which is 1.82x upscaled at the size this is
    // drawn on a 2x display — there is no higher thumbnail to ask for, so the only
    // way to a sharp hero is to supply the image.
    featuredVideo: { mode: 'auto', videoId: '', posterUrl: '' },

    socialLinks: {
        featured: {
            name: 'YouTube', handle: '@RossenReports',
            desc: 'New episodes Monday, Wednesday, Thursday and Friday. Subscribe for alerts.',
            url: 'https://www.youtube.com/@RossenReports',
        },
        links: [
            { name: 'Instagram', handle: '@jeffrossen', url: 'https://www.instagram.com/jeffrossen/', icon: 'fab fa-instagram', color: '#e1306c' },
            { name: 'TikTok', handle: '@rossen.reports', url: 'https://www.tiktok.com/@rossen.reports', icon: 'fab fa-tiktok', color: '#ff0050' },
            { name: 'Facebook', handle: '@rossenreports', url: 'https://www.facebook.com/rossenreports', icon: 'fab fa-facebook-f', color: '#1877f2' },
            { name: 'X / Twitter', handle: '@jeffrossen', url: 'https://x.com/jeffrossen', icon: 'fab fa-x-twitter', color: '#ffffff' },
            { name: 'Substack', handle: 'Rossen Reports Newsletter', url: 'https://rossenreports.substack.com/', icon: 'fas fa-newspaper', color: '#ff6719' },
            { name: 'Podcast', handle: 'Rossen Reports on Apple Podcasts', url: 'https://podcasts.apple.com/us/podcast/rossen-reports/id1861532501', icon: 'fas fa-podcast', color: '#fc3c44' },
            // #3f9ae0 rather than LinkedIn's #0a66c2: the brand blue is 2.58:1 on
            // the card's hover background, under the 3:1 needed for a UI element.
            { name: 'LinkedIn', handle: 'Jeff Rossen — Rossen Media', url: 'https://www.linkedin.com/in/jeffrossen/', icon: 'fab fa-linkedin-in', color: '#3f9ae0' },
        ],
    },

    shopLinks: [
        { platform: 'Amazon', name: "Jeff's Amazon Shop", desc: "Hand-picked products, deals, and recommendations straight from Jeff's consumer investigations.", url: 'https://www.amazon.com/shop/jeffrossen' },
        { platform: 'Walmart', name: 'Walmart Storefront', desc: "Jeff's curated Walmart picks — quality products at prices that actually make sense.", url: 'https://www.walmart.com/creator/storefront?creator=rossenreports' },
    ],
};

// ships hardcoded so a fresh clone (db/ is gitignored) still renders the site
// correctly before anyone has used the admin editor to change anything.
const DEFAULT_DEALS = [
    // Shown as the "Shop with Jeff" line under the deals rack: short store names.
    { icon: 'fa-amazon', category: 'Storefront', name: 'Amazon', desc: "Jeff's Amazon picks",
      href: 'https://www.amazon.com/shop/jeffrossen', cta: 'Shop' },
    { icon: 'fa-store', category: 'Storefront', name: 'Walmart', desc: "Everyday essentials",
      href: 'https://www.walmart.com/creator/storefront?creator=rossenreports', cta: 'Shop' },
];

// Named documents, not file paths — lib/storage picks disk or Blob per environment.
const DOC = { deals: 'deals', content: 'content', amazonDeals: 'amazon-deals' };

const readDB  = (doc, fallback) => storage.read(doc, fallback !== undefined ? fallback : []);

// Storage is async now. Express 4 does not forward a rejected promise to the
// error middleware, so handlers are wrapped instead of relying on the
// synchronous throw that the old filesystem writes used.
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// ── MIDDLEWARE ──

// ── PRIVATE PREVIEW GATE ──
// While SITE_PASSWORD is set, every page asks for a password (browser sign-in
// box, any username) and nothing is cached by the CDN or indexed by search
// engines. Remove the env var in Vercel and redeploy to open the site.
const SITE_PASSWORD = process.env.SITE_PASSWORD || '';
app.use((req, res, next) => {
    if (!SITE_PASSWORD || req.path === '/api/cron/amazon-deals') return next();
    // Force private, uncached responses for everything behind the gate.
    const setHeader = res.setHeader.bind(res);
    res.setHeader = (name, value) => setHeader(name, String(name).toLowerCase() === 'cache-control' ? 'private, no-store' : value);
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    // The team gets in through a private link (?preview=<SITE_PASSWORD>), which leaves a
    // year-long cookie. Everyone else sees a plain "coming soon" page: no password box.
    const want = crypto.createHmac('sha256', SITE_PASSWORD).update('rr-preview-cookie-v1').digest('hex');
    const same = v => { const x = Buffer.from(String(v || '')), y = Buffer.from(want); return x.length === y.length && crypto.timingSafeEqual(x, y); };
    const cookie = (/(?:^|;\s*)rr_preview=([a-f0-9]{64})/.exec(req.headers.cookie || '') || [])[1];
    if (same(cookie)) return next();
    if (typeof req.query.preview === 'string' && same(crypto.createHmac('sha256', req.query.preview).update('rr-preview-cookie-v1').digest('hex'))) {
        res.setHeader('Set-Cookie', `rr_preview=${want}; Path=/; Max-Age=31536000; HttpOnly; Secure; SameSite=Lax`);
        return res.redirect(302, '/' + req.path.replace(/^[\/\\]+/, ''));
    }
    res.status(503).type('html').send('<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Rossen Reports</title></head><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#2458c6;color:#fff;font:700 1.25rem/1.4 system-ui,sans-serif;text-align:center;padding:24px"><div><p style="font-size:2rem;margin:0 0 8px">Rossen Reports</p><p style="margin:0;font-weight:500">Coming soon.</p></div></body></html>');
});

// ── CDN CACHING ──
// Every request on Vercel runs this function, so without these headers each
// visitor re-ran it for the page, every image and every feed. s-maxage lets
// Vercel's CDN answer repeat requests itself; a new deploy clears that cache.
// Pages and the editable content refresh within a minute; feeds within five.
const PAGE_CACHE = 'public, max-age=0, s-maxage=60, stale-while-revalidate=600';
const PUBLIC_API_CACHE = {
    '/api/content': PAGE_CACHE,
    '/api/deals': PAGE_CACHE,
    '/api/youtube': 'public, max-age=0, s-maxage=300, stale-while-revalidate=3600',
    '/api/scams': 'public, max-age=0, s-maxage=300, stale-while-revalidate=3600',
    '/api/stats': 'public, max-age=0, s-maxage=300, stale-while-revalidate=3600',
};
app.use((req, res, next) => {
    if (req.method === 'GET' && PUBLIC_API_CACHE[req.path]) res.set('Cache-Control', PUBLIC_API_CACHE[req.path]);
    next();
});

// Security headers on every response. The CSP lists every origin the pages
// load from; inline scripts and styles are allowed because the pages are built
// from them. Adding a new third-party script, font or embed means adding it here.
const CSP = [
    "default-src 'self'",
    // utt.impactcdn.com: Impact affiliate tracking (site verification, link rewriting, impressions)
    "script-src 'self' 'unsafe-inline' https://utt.impactcdn.com",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data: https:",
    "frame-src https://www.youtube-nocookie.com",
    // https: because Impact's tracker reports to brand-specific tracking hosts
    // that aren't knowable in advance; inline scripts are already allowed, so a
    // narrower list here protected little.
    "connect-src 'self' https:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'self'",
].join('; ');
app.use((req, res, next) => {
    res.set({
        'Content-Security-Policy': CSP,
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'strict-origin-when-cross-origin',
        'X-Frame-Options': 'SAMEORIGIN',
        'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    });
    next();
});

// Server internals are bundled next to the public files, so express.static
// would hand them out. Instead of blocking known names (which encoded paths
// like /%73erver.js slipped past), static files are served only from an
// allowlist, checked on the decoded, normalised path the file server sees.
const PUBLIC_FILE = /^\/[\w.-]+\.(?:png|jpe?g|webp)$/;
function isPublicFile(rawPath) {
    let p;
    try { p = path.posix.normalize(decodeURIComponent(rawPath)); } catch (_) { return false; }
    return PUBLIC_FILE.test(p) && !p.includes('..');
}

// Browsers re-check styles, scripts and images on each visit (a cheap "not
// modified" reply); the CDN keeps them a day. Letting browsers hold them for an
// hour meant a new page could load with the old stylesheet and break.
const STATIC_CACHE = 'public, max-age=0, s-maxage=86400, stale-while-revalidate=86400';

// ── public/: shared CSS, icons and scripts ──
// On Vercel the CDN serves this folder itself, before any request reaches this
// function. This line is what serves it in local development.
app.use(express.static(path.join(__dirname, 'public'), {
    index: false, dotfiles: 'deny',
    setHeaders: res => res.setHeader('Cache-Control', STATIC_CACHE),
}));

// ── robots.txt, sitemap, favicon ──
// Served from code because the function bundle only includes html/png/jpg.
const SITE = 'https://www.rossenreports.com';
app.get('/robots.txt', (req, res) => {
    res.type('text/plain').set('Cache-Control', 'public, max-age=3600, s-maxage=86400')
        .send(`User-agent: *\nDisallow: /api/\nSitemap: ${SITE}/sitemap.xml\n`);
});
app.get('/sitemap.xml', (req, res) => {
    res.type('application/xml').set('Cache-Control', 'public, max-age=3600, s-maxage=86400')
        .send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n<url><loc>${SITE}/</loc><changefreq>daily</changefreq></url>\n<url><loc>${SITE}/deals</loc><changefreq>daily</changefreq><priority>1.0</priority></url>\n${['top-deals','over-50','under-25','ending-soon','lowest-prices'].map(x => `<url><loc>${SITE}/${x}</loc><changefreq>daily</changefreq></url>`).join('\n')}\n<url><loc>${SITE}/privacy</loc><changefreq>yearly</changefreq></url><url><loc>${SITE}/terms</loc><changefreq>yearly</changefreq></url>\n</urlset>\n`);
});
// Browsers ask for /favicon.ico on their own; without this every visit 404s through the function.
app.get('/favicon.ico', (req, res) => {
    res.set('Cache-Control', 'public, max-age=86400, s-maxage=604800').type('image/png').sendFile(path.join(__dirname, 'public', 'favicon-32.png'));
});

// Styles and scripts get a ?v= that changes with every deploy, so a browser
// can never pair a new page with a stylesheet it saved earlier.
const ASSET_VER = (process.env.VERCEL_GIT_COMMIT_SHA || Date.now().toString(36)).slice(-8);

// ── PAGES ──
// Every page is built by lib/views from the deal catalog (lib/catalog), which
// reads the Rossen Deals app's merged list (Amazon, Walmart, Sovrn stores) and
// falls back to the site's own hourly Amazon list.
const catalog = require('./lib/catalog');
const views = require('./lib/views');
const appApi = require('./lib/appApi');
views.ASSET.v = ASSET_VER;
const getCatalog = () => catalog.getCatalog(() => storage.read(DOC.amazonDeals, null));

// Built pages are kept until the catalog changes, so a burst of visitors with
// unique ?fbclid links (which miss the CDN) doesn't rebuild 300 cards each time.
const built = new Map();
function memo(key, version, build) {
    const hit = built.get(key);
    if (hit && hit.version === version) return hit.html;
    const html = build();
    if (built.size > 300) built.clear();
    built.set(key, { version, html });
    return html;
}
const page = (res, html, status) => res.status(status || 200).set('Cache-Control', PAGE_CACHE).type('html').send(html);
const ver = cat => (cat ? cat.fetchedAt + cat.deals.length : 'none') + ASSET_VER;

function notFound(req, res) {
    getCatalog().catch(() => null).then(cat => {
        res.set('Cache-Control', 'public, max-age=0, s-maxage=300');
        res.status(404).type('html').send(views.layout({ title: 'Page not found | Rossen Reports', description: 'Page not found.', cat, main: views.notFoundPage(), bodyClass: 'pg-404' }));
    });
}
function noDeals(res, cat) {
    return page(res, views.layout({ title: 'Rossen Reports', description: 'Today’s deals are on the way.', cat, main: views.noDealsPage() }), 503);
}

app.get(['/', '/index.html'], wrap(async (req, res) => {
    const cat = await getCatalog();
    if (!cat) return noDeals(res, cat);
    page(res, memo('home', ver(cat), () => views.layout({
        title: 'Rossen Reports: Never Pay Full Price Again',
        description: `${cat.deals.length} real price drops from Amazon, Walmart, Best Buy and ${cat.stores.length - 3} more stores, checked all day.`,
        canonical: '/', cat, here: '/', bodyClass: 'pg-home', main: views.home(cat),
    })));
}));

// A list page: every deal, with filters preset (by store, category or one of the PRESETS).
function listRoute(key, opts) {
    return wrap(async (req, res, next) => {
        const cat = await getCatalog();
        if (!cat) return noDeals(res, cat);
        const o = opts(cat, req);
        if (!o) return next();
        page(res, memo(key + ':' + (req.params.slug || ''), ver(cat), () => views.layout({
            title: o.title + ' | Rossen Reports', description: o.description || o.sub || o.title, canonical: o.canonical, cat, here: o.canonical,
            bodyClass: 'pg-list', main: views.listPage(cat, o), scripts: ['rr-list.js'],
        })));
    });
}
app.get(['/deals', '/deals/'], listRoute('deals', cat => ({
    title: 'Today’s Best Deals', sub: `${cat.deals.length} deals from ${cat.stores.length} stores.`, canonical: '/deals',
    crumbs: [['Home', '/'], ['All deals', '']],
})));
Object.keys(views.PRESETS).forEach(slug => app.get('/' + slug, listRoute(slug, () => {
    const p = views.PRESETS[slug];
    return { title: p.title, sub: p.sub, canonical: '/' + slug, preset: p.filter, art: p.art, crumbs: [['Home', '/'], [p.title, '']] };
})));
app.get('/store/:slug', listRoute('store', (cat, req) => {
    const s = cat.stores.find(x => x.slug === req.params.slug);
    return s && { title: s.name + ' Deals', sub: `${s.count} deal${s.count === 1 ? '' : 's'} at ${s.name} right now.`, canonical: '/store/' + s.slug,
        preset: { store: s.slug }, crumbs: [['Home', '/'], ['Stores', '/deals'], [s.name, '']] };
}));
app.get('/category/:slug', listRoute('category', (cat, req) => {
    const c = cat.categories.find(x => x.slug === req.params.slug);
    return c && { title: c.name + ' Deals', sub: `${c.count} ${c.name.toLowerCase()} deals right now.`, canonical: '/category/' + c.slug,
        preset: { cat: c.slug }, art: c.slug, crumbs: [['Home', '/'], ['Categories', '/deals'], [c.name, '']] };
}));
app.get('/deals.html', (req, res) => res.redirect(301, '/deals'));

app.get('/deal/:id', wrap(async (req, res, next) => {
    const cat = await getCatalog();
    if (!cat) return noDeals(res, cat);
    const d = cat.byId.get(req.params.id);
    if (!d) {
        // A deal that ended: send people to its store's deals rather than a dead end.
        const m = /^(amz|wmt|svn)-/.exec(req.params.id);
        return m ? res.redirect(302, m[1] === 'amz' ? '/store/amazon' : m[1] === 'wmt' ? '/store/walmart' : '/deals') : next();
    }
    page(res, memo('deal:' + d.id, ver(cat), () => views.layout({
        title: `${d.title.slice(0, 70)} – ${d.off}% off at ${d.store} | Rossen Reports`,
        description: `Now ${'$' + d.price.toFixed(2)}, was ${'$' + d.was.toFixed(2)}. Save ${d.off}% at ${d.store}.`,
        canonical: '/deal/' + encodeURIComponent(d.id), image: d.image, cat, bodyClass: 'pg-deal', main: views.dealPage(cat, d), scripts: ['rr-deal.js'],
    })));
}));

// A product from search that isn't on today's list: compared live.
app.get('/product', wrap(async (req, res, next) => {
    const upc = /^\d{8,14}$/.test(String(req.query.upc || '')) ? String(req.query.upc) : '';
    const asin = /^[A-Z0-9]{10}$/.test(String(req.query.asin || '')) ? String(req.query.asin) : '';
    if (!upc && !asin) return next();
    const cat = await getCatalog();
    const title = String(req.query.t || '').slice(0, 200);
    page(res, views.layout({ title: (title || 'Compare prices') + ' | Rossen Reports', description: 'Live prices at every store.', cat,
        bodyClass: 'pg-deal pg-product', main: views.productPage(cat, { upc, asin, title }), scripts: ['rr-deal.js'] }));
}));

app.get('/search', wrap(async (req, res) => {
    const cat = await getCatalog();
    if (!cat) return noDeals(res, cat);
    const q = String(req.query.q || '').trim().slice(0, 100);
    // Wait briefly for the stores so most searches arrive complete; slower ones finish in the browser.
    const live = q && appApi.enabled() ? await Promise.race([
        appApi.search(q).then(r => r.results).catch(() => []),
        new Promise(r => setTimeout(() => r(null), 2500)),
    ]) : null;
    const html = views.layout({ title: (q ? `“${q}” deals` : 'Search deals') + ' | Rossen Reports', description: 'Search deals at every store.', cat, here: '/search', q,
        bodyClass: 'pg-search', main: views.searchPage(cat, q, live), scripts: ['rr-search.js'] });
    res.set('X-Robots-Tag', 'noindex');
    q ? page(res, html) : page(res, memo('search', ver(cat), () => html));
}));

app.get('/saved', wrap(async (req, res) => {
    const cat = await getCatalog();
    page(res, memo('saved', ver(cat), () => views.layout({ title: 'Saved Deals | Rossen Reports', description: 'Your saved deals.', cat, here: '/saved',
        bodyClass: 'pg-saved', main: views.savedPage(), scripts: ['rr-saved.js'] })));
}));

// Privacy and affiliate disclosures, in the new layout.
// Privacy Policy and Terms of Use, in the site layout.
function legalPage(name, title, description) {
    return wrap(async (req, res) => {
        const cat = await getCatalog();
        const file = path.join(__dirname, name + '.html');
        page(res, memo(name, ver(cat) + fs.statSync(file).mtimeMs, () => {
            const src = fs.readFileSync(file, 'utf8');
            const body = src.slice(src.indexOf('<article'), src.indexOf('</article>') + 10);
            return views.layout({ title: title + ' | Rossen Reports', description, canonical: '/' + name,
                cat, bodyClass: 'pg-legal', main: `<div class="wrap">${body}</div>` });
        }));
    });
}
app.get(['/privacy', '/privacy/'], legalPage('privacy', 'Privacy Policy', 'How Rossen Reports handles your information.'));
app.get(['/terms', '/terms/'], legalPage('terms', 'Terms of Use', 'The terms for using Rossen Reports.'));
app.get('/privacy.html', (req, res) => res.redirect(301, '/privacy'));
app.get('/terms.html', (req, res) => res.redirect(301, '/terms'));

// ── BROWSER DATA ──
// The compact deal list: search suggestions and the Saved page.
app.get('/api/catalog', wrap(async (req, res) => {
    const cat = await getCatalog();
    res.set('Cache-Control', PAGE_CACHE).json(cat ? { at: cat.fetchedAt, deals: views.lite(cat) } : { at: null, deals: [] });
}));
// Live search and price checks through the app's price server (its key stays here).
const LIVE_CACHE = 'public, max-age=0, s-maxage=1800, stale-while-revalidate=3600';
app.get('/api/search', wrap(async (req, res) => {
    if (!appApi.enabled()) return res.status(503).json({ error: 'unavailable' });
    try { res.set('Cache-Control', LIVE_CACHE).json(await appApi.search(req.query.q)); }
    catch (e) { console.error('search:', e.message); res.status(502).set('Cache-Control', 'no-store').json({ error: 'search failed' }); }
}));
// The store results for a search, as ready-made cards (when the page didn't wait for them).
app.get('/api/search-cards', wrap(async (req, res) => {
    const cat = await getCatalog();
    const q = String(req.query.q || '').trim().slice(0, 100);
    if (!cat || !appApi.enabled() || q.length < 2) return res.status(400).type('html').send('');
    try { res.set('Cache-Control', LIVE_CACHE).type('html').send(views.liveCards(cat, q, (await appApi.search(q)).results)); }
    catch (e) { console.error('search-cards:', e.message); res.status(502).set('Cache-Control', 'no-store').type('html').send(''); }
}));
app.get('/api/compare', wrap(async (req, res) => {
    if (!appApi.enabled()) return res.status(503).json({ error: 'unavailable' });
    try {
        const r = await appApi.price({ upc: String(req.query.upc || ''), asin: String(req.query.asin || '') });
        if (!r) return res.status(400).json({ error: 'bad id' });
        res.set('Cache-Control', LIVE_CACHE).json(r);
    } catch (e) { console.error('compare:', e.message); res.status(502).set('Cache-Control', 'no-store').json({ error: 'compare failed' }); }
}));

const serveStatic = express.static(__dirname, {
    index: false, dotfiles: 'deny',
    setHeaders: (res, file) => res.setHeader('Cache-Control', /\.html$/.test(file)
        ? PAGE_CACHE
        : STATIC_CACHE),
});
// Only allowlisted paths reach the file server; everything else carries on to
// the API routes below and, failing those, the 404 page.
app.use((req, res, next) => (req.path === '/' || isPublicFile(req.path) ? serveStatic(req, res, next) : next()));

// ── YOUTUBE CACHE ──
const youtubeFeed = require('./lib/youtubeFeed');
const YT_CHANNEL_ID = 'UC7PYy5Tx1WhbnGKc3KJeRKw';
const YT_CACHE_TTL  = 60 * 60 * 1000; // 1 hour
let ytCache = { data: null, fetchedAt: 0 };

// Long-form videos plus live and premiere replays; never Shorts (lib/youtubeFeed.js).
async function fetchYouTubeVideos() {
    const lists = await Promise.all(youtubeFeed.feedUrls(YT_CHANNEL_ID).map(async (url, i) => {
        try {
            const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
            if (!res.ok) throw new Error(`YouTube RSS ${res.status}`);
            return youtubeFeed.parseFeed(await res.text());
        } catch (err) {
            if (i === 0) throw err;  // the videos feed is required; the live one is a bonus
            return [];
        }
    }));
    const videos = youtubeFeed.mergeFeeds(lists);
    if (!videos.length) throw new Error('no videos in feed');
    const top = videos.slice(0, 8);
    // A premiere that hasn't started yet gets its start time, for the countdown.
    // Only the newest few from the live and premiere feed are worth checking.
    const liveIds = new Set(lists[1].map(v => v.id));
    await Promise.all(top.slice(0, 3).filter(v => liveIds.has(v.id)).map(async v => {
        try {
            const res = await fetch('https://www.youtube.com/watch?v=' + v.id,
                { headers: { 'accept-language': 'en-US' }, signal: AbortSignal.timeout(6000) });
            const at = res.ok ? youtubeFeed.parsePremiere(await res.text()) : '';
            if (at) v.premiereAt = at;
        } catch (_) { /* no countdown; the video still shows */ }
    }));
    return top;
}

// Look up a title for a video that isn't in the recent-uploads feed. oEmbed is
// public and unkeyed, so pinning an older video costs nothing.
async function fetchVideoTitle(id) {
    try {
        const r = await fetch('https://www.youtube.com/oembed?format=json&url=' +
            encodeURIComponent('https://www.youtube.com/watch?v=' + id), { signal: AbortSignal.timeout(5000) });
        if (!r.ok) return null;
        const j = await r.json();
        return j.title || null;
    } catch (_) { return null; }
}

// ── API: YouTube feed ──
app.get('/api/youtube', wrap(async (req, res) => {
    const now = Date.now();
    let payload;
    if (ytCache.data && now - ytCache.fetchedAt < YT_CACHE_TTL) {
        payload = ytCache.data;
    } else {
        try {
            const videos = await fetchYouTubeVideos();
            ytCache = { data: { videos }, fetchedAt: now };
            payload = ytCache.data;
        } catch (err) {
            payload = ytCache.data || { videos: [{ id: 'pVH0evvebRw', title: 'Latest Episode', published: '' }] };
        }
    }

    // A pinned episode is promoted to the front rather than replacing the list,
    // so the archive strip still shows everything.
    let videos = payload.videos;
    try {
        const { featuredVideo } = await getContent();
        if (featuredVideo && featuredVideo.mode === 'manual' && featuredVideo.videoId) {
            const id = featuredVideo.videoId;
            const existing = videos.find(v => v.id === id);
            if (existing) videos = [existing].concat(videos.filter(v => v.id !== id));
            else {
                const title = await fetchVideoTitle(id);
                if (title) videos = [{ id, title, published: '' }].concat(videos);
            }
        }
    } catch (_) { /* pinning is a nicety; never break the feed over it */ }

    // Sent alongside rather than baked into the video object: it belongs to the
    // hero slot, not to the video, and the archive strip must keep using its own
    // per-video thumbnails.
    let featuredPoster = '';
    try {
        const { featuredVideo } = await getContent();
        const u = featuredVideo && featuredVideo.posterUrl;
        // http(s) only. This string lands in an img src on the public page.
        if (u && /^https?:\/\//i.test(u)) featuredPoster = u;
    } catch (_) { /* falls back to the YouTube thumbnail */ }

    res.json({ videos, featuredPoster });
}));

// ── API: Live channel stats ──
// The hero's subscriber figure was a number typed in by hand. This reads the
// real one. Note YouTube itself only publishes the count to three significant
// figures, so it already arrives rounded — asking for finer precision than
// that isn't possible through the public API.
const STATS_TTL = 5 * 60 * 1000;
let statsCache = { data: null, at: 0 };

app.get('/api/stats', wrap(async (req, res) => {
    const key = process.env.YT_API_KEY;
    if (!key) return res.json({ subscribers: null });

    if (statsCache.data && Date.now() - statsCache.at < STATS_TTL) {
        return res.json(statsCache.data);
    }
    try {
        const r = await fetch('https://www.googleapis.com/youtube/v3/channels?part=statistics&id=' +
            YT_CHANNEL_ID + '&key=' + key, { signal: AbortSignal.timeout(5000) });
        const j = await r.json();
        const stats = j && j.items && j.items[0] && j.items[0].statistics;
        if (!stats) throw new Error('no statistics in response');

        const subs = Number(stats.subscriberCount);
        const data = {
            subscribers: subs,
            // Rounded to the nearest thousand for display.
            subscribersRounded: Math.round(subs / 1000) * 1000,
            videos: Number(stats.videoCount) || null,
            views: Number(stats.viewCount) || null,
            fetchedAt: new Date().toISOString(),
        };
        statsCache = { data, at: Date.now() };
        res.json(data);
    } catch (_) {
        // Stale beats blank; blank beats a wrong number.
        res.json(statsCache.data || { subscribers: null });
    }
}));

// ── API: Live scam alerts (federal consumer-protection agencies only) ──
// Read-only and cached in memory by the module, so this works fine on the
// ephemeral filesystem that blocks the write-backed endpoints below.
app.get('/api/scams', async (req, res) => {
    try {
        res.json(await getScamFeed());
    } catch (err) {
        // An empty list renders as "check back soon" rather than a broken section.
        res.json({ alerts: [], updatedAt: null, sources: [] });
    }
});

// ── SITE CONTENT: public read (edits saved earlier still apply) ──
// A document saved before a field existed simply won't have it, so stored
// content is layered over the defaults rather than replacing them. Without
// this, every field added from here on would read as undefined for anyone who
// had already used the control board once.
function withDefaults(stored) {
    const merged = Object.assign({}, DEFAULT_CONTENT, stored || {});
    // An order saved before a redesign can name sections that no longer exist,
    // which would then fail validation on every admin save. Keep the known ids,
    // and append any new sections the saved order doesn't mention.
    const known = DEFAULT_CONTENT.sectionOrder;
    const saved = Array.isArray(merged.sectionOrder) ? merged.sectionOrder.filter(id => known.includes(id)) : [];
    merged.sectionOrder = saved.concat(known.filter(id => !saved.includes(id)));
    return merged;
}

async function getContent() {
    return withDefaults(await readDB(DOC.content, null));
}

app.get('/api/content', wrap(async (req, res) => {
    res.json(await getContent());
}));

// ── DEALS OF THE WEEK (shop links): public read ──
app.get('/api/deals', wrap(async (req, res) => {
    res.json({ deals: await readDB(DOC.deals, DEFAULT_DEALS) });
}));

// ── CRON: rebuild today's Amazon deals (hourly, see vercel.json) ──
// Vercel sends CRON_SECRET as a bearer token; anyone else is turned away, so
// the API quota can't be burned from outside. On failure the saved list is
// left alone: it stays on the page until it is 24 hours old.
function isCron(req) {
    const secret = process.env.CRON_SECRET;
    if (!secret) return false;
    const got = Buffer.from(req.get('authorization') || ''), want = Buffer.from('Bearer ' + secret);
    return got.length === want.length && crypto.timingSafeEqual(got, want);
}
app.get('/api/cron/amazon-deals', wrap(async (req, res) => {
    res.set('Cache-Control', 'no-store');
    if (!isCron(req)) return res.status(401).json({ error: 'unauthorized' });
    try {
        const doc = await amazonDeals.refresh();
        await storage.write(DOC.amazonDeals, doc);
        res.json({ ok: true, fetchedAt: doc.fetchedAt, deals: doc.categories.reduce((n, c) => n + c.deals.length, 0) });
    } catch (e) {
        console.error('amazon deals refresh:', e.message);
        res.status(e.code === 'not_configured' ? 503 : 502).json({ error: e.message });
    }
}));

// Anything no route or file matched.
app.use(notFound);

// On Vercel this module is imported by api/index.js and the platform owns the
// listener; only bind a port when run directly (local dev).
if (require.main === module) {
    app.listen(PORT, () => {
        console.log(`Rossen Reports running at http://localhost:${PORT}`);
    });
}

module.exports = app;
