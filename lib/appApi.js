// Live search and price comparison, from the Rossen Deals app's price server.
//
// /api/search?q=   products across Amazon, Walmart, Best Buy and the Sovrn stores
// /api/price?upc=  one product's price at every store, its photos and highlights
//
// Both need the app's key (APP_TOKEN), which stays on this server: the browser
// only ever talks to this site. Answers are cleaned (links and photos from known
// hosts only) and kept in memory so repeat views don't spend the app's quota.

const { linkOk, imgOk } = require('./catalog');

const BASE = 'https://rossen-deals-api.vercel.app/api';
const TTL = 30 * 60 * 1000;
const MAX_ENTRIES = 500;
const cache = new Map();   // key -> { at, value }

const enabled = () => Boolean(process.env.APP_TOKEN);

function remember(key, value) {
    if (cache.size >= MAX_ENTRIES) cache.delete(cache.keys().next().value);
    cache.set(key, { at: Date.now(), value });
    return value;
}
function recall(key) {
    const hit = cache.get(key);
    return hit && Date.now() - hit.at < TTL ? hit.value : null;
}

async function ask(pathAndQuery, ms) {
    const r = await fetch(BASE + pathAndQuery, {
        headers: { 'x-app-token': process.env.APP_TOKEN },
        signal: AbortSignal.timeout(ms),
    });
    if (!r.ok) {
        const e = new Error('app api ' + r.status);
        e.status = r.status;
        throw e;
    }
    return r.json();
}

const num = v => (Number.isFinite(Number(v)) && v !== null && v !== '' ? Number(v) : null);
const str = (v, max) => String(v == null ? '' : v).slice(0, max || 300);

function cleanSearch(b) {
    return (b.results || []).map(r => {
        const buy = (r.buy || []).filter(o => linkOk(o.url) && num(o.price) > 0)
            .map(o => ({ store: str(o.retailer, 60), price: num(o.price), url: o.url }))
            .sort((a, b) => a.price - b.price);
        if (!buy.length) return null;
        const low = r.lowest || {};
        return {
            title: str(r.title, 200),
            image: imgOk(r.image) ? r.image : null,
            upc: /^\d{8,14}$/.test(String(r.upc || '')) ? String(r.upc) : null,
            asin: /^[A-Z0-9]{10}$/.test(String(r.asin || '')) ? String(r.asin) : null,
            price: buy[0].price,
            was: num(low.was) > buy[0].price ? num(low.was) : null,
            store: buy[0].store,
            url: buy[0].url,
            stores: buy.length,
            bestSeller: low.bestSeller && num(low.bestSeller.rank) ? { rank: num(low.bestSeller.rank), category: str(low.bestSeller.category, 80) } : null,
        };
    }).filter(Boolean).slice(0, 48);
}

function cleanPrice(b) {
    const offers = (b.offers || []).filter(o => linkOk(o.url) && num(o.price) > 0).map(o => ({
        store: str(o.retailer, 60), price: num(o.price), url: o.url,
        inStock: o.inStock === false ? false : (o.inStock === true ? true : null),
        live: Boolean(o.live), updated: o.updated || null,
        rating: num(o.rating), reviews: num(o.reviews),
        bestSeller: o.bestSeller && num(o.bestSeller.rank) ? { rank: num(o.bestSeller.rank), category: str(o.bestSeller.category, 80) } : null,
    })).sort((a, b) => a.price - b.price);
    const photos = [];
    Object.values(b.photos || {}).forEach(list => (list || []).forEach(u => { if (imgOk(u) && !photos.includes(u) && photos.length < 8) photos.push(u); }));
    if (imgOk(b.image) && !photos.includes(b.image)) photos.push(b.image);
    const details = b.details || {};
    const similar = ((b.similar && b.similar.results) || []).map(s => {
        const buy = (s.buy || []).filter(o => linkOk(o.url) && num(o.price) > 0).sort((x, y) => x.price - y.price);
        const url = buy.length ? buy[0].url : (linkOk(s.url) ? s.url : null);
        const price = buy.length ? num(buy[0].price) : num(s.price);
        if (!url || !(price > 0)) return null;
        const low = s.lowest || {};
        return {
            title: str(s.title, 200), image: imgOk(s.image) ? s.image : null, price, url,
            was: num(low.was) > price ? num(low.was) : null,
            stores: buy.length,
            bestSeller: low.bestSeller && num(low.bestSeller.rank) ? { rank: num(low.bestSeller.rank) } : null,
            store: str(buy.length ? buy[0].retailer : s.retailer, 60),
            upc: /^\d{8,14}$/.test(String(s.upc || '')) ? String(s.upc) : null,
            asin: /^[A-Z0-9]{10}$/.test(String(s.asin || '')) ? String(s.asin) : null,
        };
    }).filter(Boolean).sort((x, y) => (y.was ? 1 : 0) - (x.was ? 1 : 0)).slice(0, 16);
    return {
        title: str(b.title, 200), brand: str(b.brand, 80),
        upc: /^\d{8,14}$/.test(String(b.upc || '')) ? String(b.upc) : null,
        highlights: (details.highlights || []).map(h => str(h, 200)).slice(0, 8),
        color: str(details.color, 60), size: str(details.size, 60),
        photos, offers, similar,
        checkedAt: new Date().toISOString(),
    };
}

async function search(q) {
    q = String(q || '').trim().replace(/\s+/g, ' ').toLowerCase();
    if (q.length < 2 || q.length > 100) return { query: q, results: [] };
    const key = 's:' + q;
    const hit = recall(key);
    if (hit) return hit;
    const b = await ask('/search?q=' + encodeURIComponent(q), 9000);
    return remember(key, { query: q, results: cleanSearch(b), checkedAt: b.checkedAt || new Date().toISOString() });
}

async function price({ upc, asin }) {
    const id = upc && /^\d{8,14}$/.test(upc) ? 'upc=' + upc : (asin && /^[A-Z0-9]{10}$/.test(asin) ? 'asin=' + asin : null);
    if (!id) return null;
    const key = 'p:' + id;
    const hit = recall(key);
    if (hit) return hit;
    const b = await ask('/price?' + id, 15000);
    return remember(key, cleanPrice(b));
}

module.exports = { enabled, search, price, cleanSearch, cleanPrice };
