// The deal catalog: every deal the site shows, in one normalized shape.
//
// Source: the Rossen Deals app's price server, which merges Amazon, Walmart,
// Sovrn (Macy's, Best Buy, Kohl's...) and Impact with our keys. Kept in memory
// for 5 minutes. If it can't be read, the site's own hourly Amazon list (from
// lib/amazonDeals, saved in storage) is used instead.

const APP_FEED = 'https://rossen-deals-api.vercel.app/api/deals';
const FEED_TTL = 5 * 60 * 1000;
const MAX_AGE = 24 * 60 * 60 * 1000;

// Only links and photos from known stores and our affiliate networks reach a page.
const LINK_HOSTS = ['www.amazon.com', 'goto.walmart.com', 'redirect.viglink.com'];
const IMG_HOSTS = ['media-amazon.com', 'walmartimages.com', 'macysassets.com', 'jcpenney.com', 'bloomingdalesassets.com', 'hsncdn.com',
    'samsclub.com', 'kohlsimg.com', 'gamestop.com', 'bbystatic.com', 'thdstatic.com', 'surlatable.com', 'lowes.com', 'walgreens.com',
    'scene7.com', 'ulta.com', 'acehardware.com', 'acehardwarecdn.com', 'bestbuy.com', 'target.com', 'kroger.com', 'cvs.com',
    'wfcdn.com', 'marshalls.com', 'lego.com', 'gap.com', 'nordstrommedia.com', 'tractorsupply.com', 'williams-sonoma.com', 'mozu.com',
    'backcountry.com', 'cuisinart.com', 'designerbrands.com', 'worldmarket.com', 'crateandbarrel.com', 'dickssportinggoods.com'];

function hostOk(u, hosts, exact) {
    try {
        const x = new URL(u);
        return x.protocol === 'https:' && hosts.some(h => x.hostname === h || (!exact && x.hostname.endsWith('.' + h)));
    } catch (e) { return false; }
}
const linkOk = u => hostOk(u, LINK_HOSTS, true);
const imgOk = u => hostOk(u, IMG_HOSTS, false);

const slug = s => String(s || '').toLowerCase().replace(/&/g, 'and').replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// The app's categories, in the order the site shows them, with their art.
const CATEGORY_INFO = {
    tech: { name: 'Tech', art: 'cat-tech' },
    kitchen: { name: 'Kitchen', art: 'cat-appliance' },
    home: { name: 'Home', art: 'cat-home' },
    beauty: { name: 'Beauty', art: 'cat-beauty' },
    clothing: { name: 'Clothing', art: 'cat-clothing' },
    toys: { name: 'Toys', art: 'cat-toys' },
    health: { name: 'Health', art: null },
    pets: { name: 'Pets', art: null },
    baby: { name: 'Baby', art: null },
    household: { name: 'Household', art: null },
    grocery: { name: 'Grocery', art: null },
};
const CATEGORY_ORDER = Object.keys(CATEGORY_INFO);

const num = v => (v === null || v === undefined || v === '' ? null : (Number.isFinite(Number(v)) ? Number(v) : null));

// One deal from the app's feed. Returns null for anything unsafe or not a real discount.
function fromApp(d, i) {
    const price = num(d.price), was = num(d.was);
    if (!d || !d.id || !linkOk(d.link) || !(price > 0) || !(was > price)) return null;
    const category = d.category || 'More';
    const lowestElsewhere = num(d.lowestElsewhere);
    const endsAt = d.endsAt && Date.parse(d.endsAt) > Date.now() ? d.endsAt : null;
    return {
        id: String(d.id),
        title: String(d.title || '').trim(),
        store: d.retailer || 'Store',
        storeSlug: slug(d.retailer || 'store'),
        category, catSlug: slug(category),
        price, was,
        off: Math.round((1 - price / was) * 100),
        saved: Math.round((was - price) * 100) / 100,
        listPrice: Boolean(d.listPrice),
        typical: num(d.typical),
        lowestElsewhere: lowestElsewhere && lowestElsewhere > price ? lowestElsewhere : null,
        image: imgOk(d.imageURL) ? d.imageURL : null,
        url: d.link,
        badge: /^Limited time deal$/i.test(d.badge || '') ? 'Limited time deal' : null,
        endsAt,
        upc: d.upc && /^\d{8,14}$/.test(String(d.upc)) ? String(d.upc) : null,
        asin: /^amz-([A-Z0-9]{10})$/.exec(String(d.id)) ? String(d.id).slice(4) : null,
        checkedAt: d.checkedAt || null,
        rank: i + 1,
    };
}

// One deal from the site's own Amazon list (the fallback).
function fromAmazonList(doc) {
    const out = [];
    (doc.categories || []).forEach(c => (c.deals || []).forEach(d => {
        const price = num(d.price), was = num(d.was);
        if (!linkOk(d.url) || !(price > 0) || !(was > price)) return;
        out.push({
            id: 'amz-' + d.asin, title: d.name, store: 'Amazon', storeSlug: 'amazon',
            category: c.name, catSlug: slug(c.name), price, was,
            off: Math.round((1 - price / was) * 100), saved: Math.round((was - price) * 100) / 100,
            listPrice: d.wasLabel === 'list price', typical: null, lowestElsewhere: null,
            image: d.image && imgOk(d.image.url) ? d.image.url : null, url: d.url,
            badge: d.badge || null, endsAt: null, upc: null, asin: d.asin, checkedAt: doc.fetchedAt,
            rank: Number(d.rank) || 999,
        });
    }));
    out.sort((a, b) => a.rank - b.rank);
    out.forEach((d, i) => { d.rank = i + 1; });
    return out;
}

function build(deals, fetchedAt, source) {
    const seen = new Set();
    deals = deals.filter(d => d && d.title && !seen.has(d.id) && seen.add(d.id));
    const byId = new Map(deals.map(d => [d.id, d]));
    const count = (key, nameKey) => {
        const m = new Map();
        deals.forEach(d => { const k = d[key]; if (!m.has(k)) m.set(k, { slug: k, name: d[nameKey], count: 0 }); m.get(k).count++; });
        return [...m.values()];
    };
    const stores = count('storeSlug', 'store').sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
    const categories = count('catSlug', 'category').sort((a, b) => {
        const ia = CATEGORY_ORDER.indexOf(a.slug), ib = CATEGORY_ORDER.indexOf(b.slug);
        return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || b.count - a.count;
    }).map(c => Object.assign(c, { art: (CATEGORY_INFO[c.slug] || {}).art || null }));
    return { deals, byId, stores, categories, fetchedAt, source };
}

let cache = { at: 0, cat: null };

// The catalog, or null when there is no list under 24 hours old anywhere.
async function getCatalog(readFallback) {
    if (cache.cat && Date.now() - cache.at < FEED_TTL) return cache.cat;
    let cat = null;
    try {
        const r = await fetch(APP_FEED, { signal: AbortSignal.timeout(4000) });
        if (r.ok) {
            const b = await r.json();
            const deals = (b.deals || []).map(fromApp).filter(Boolean);
            const at = b.generatedAt || new Date().toISOString();
            if (deals.length && Date.now() - Date.parse(at) < MAX_AGE) cat = build(deals, at, 'app');
        }
    } catch (e) { console.error('app feed:', e.message); }
    if (!cat && cache.cat && Date.now() - Date.parse(cache.cat.fetchedAt) < MAX_AGE) cat = cache.cat;
    if (!cat && readFallback) {
        try {
            const doc = await readFallback();
            if (doc && doc.fetchedAt && Date.now() - Date.parse(doc.fetchedAt) < MAX_AGE) {
                const deals = fromAmazonList(doc);
                if (deals.length) cat = build(deals, doc.fetchedAt, 'amazon');
            }
        } catch (e) { console.error('fallback list:', e.message); }
    }
    cache = { at: Date.now(), cat };
    return cat;
}

// For tests.
function _setCatalog(cat) { cache = { at: Date.now(), cat }; }

module.exports = { getCatalog, build, fromApp, fromAmazonList, linkOk, imgOk, slug, CATEGORY_INFO, _setCatalog };
