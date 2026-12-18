const test = require('node:test');
const assert = require('node:assert/strict');
const catalog = require('../lib/catalog');

const FUTURE = new Date(Date.now() + 86400000).toISOString();
const PAST = new Date(Date.now() - 86400000).toISOString();

const raw = (o = {}) => Object.assign({
    id: 'amz-B000000001', title: 'Thing', retailer: 'Amazon', category: 'tech',
    price: 25, was: 100, link: 'https://www.amazon.com/dp/B000000001?tag=x-20',
    imageURL: 'https://m.media-amazon.com/images/I/a.jpg',
}, o);

test('fromApp rejects bad links, non-discounts and missing ids', () => {
    assert.ok(catalog.fromApp(raw(), 0));
    assert.equal(catalog.fromApp(raw({ link: 'https://evil.example.com/x' }), 0), null);
    assert.equal(catalog.fromApp(raw({ link: 'https://amazon.com.evil.com/x' }), 0), null);
    assert.equal(catalog.fromApp(raw({ link: 'http://www.amazon.com/dp/B000000001' }), 0), null);
    assert.equal(catalog.fromApp(raw({ link: 'javascript:alert(1)' }), 0), null);
    assert.equal(catalog.fromApp(raw({ price: 100, was: 100 }), 0), null);
    assert.equal(catalog.fromApp(raw({ price: 120, was: 100 }), 0), null);
    assert.equal(catalog.fromApp(raw({ price: 0 }), 0), null);
    assert.equal(catalog.fromApp(raw({ id: '' }), 0), null);
    assert.equal(catalog.fromApp(raw({ id: undefined }), 0), null);
});

test('fromApp drops photos from unknown hosts', () => {
    assert.equal(catalog.fromApp(raw({ imageURL: 'https://evil.example.com/a.jpg' }), 0).image, null);
    assert.equal(catalog.fromApp(raw({ imageURL: 'http://m.media-amazon.com/a.jpg' }), 0).image, null);
    assert.equal(catalog.fromApp(raw({ imageURL: 'https://i5.walmartimages.com/a.jpg' }), 0).image, 'https://i5.walmartimages.com/a.jpg');
});

test('fromApp computes off and saved, rank and asin', () => {
    const d = catalog.fromApp(raw({ price: 19.99, was: 29.99 }), 4);
    assert.equal(d.off, 33);
    assert.equal(d.saved, 10);
    assert.equal(d.rank, 5);
    assert.equal(d.asin, 'B000000001');
    assert.equal(d.storeSlug, 'amazon');
    assert.equal(d.catSlug, 'tech');
});

test('fromApp nulls lowestElsewhere not above price, and a past endsAt', () => {
    assert.equal(catalog.fromApp(raw({ lowestElsewhere: 25 }), 0).lowestElsewhere, null);
    assert.equal(catalog.fromApp(raw({ lowestElsewhere: 10 }), 0).lowestElsewhere, null);
    assert.equal(catalog.fromApp(raw({ lowestElsewhere: 40 }), 0).lowestElsewhere, 40);
    assert.equal(catalog.fromApp(raw({ endsAt: PAST }), 0).endsAt, null);
    assert.equal(catalog.fromApp(raw({ endsAt: FUTURE }), 0).endsAt, FUTURE);
});

test('build dedupes ids, counts stores and categories in CATEGORY_INFO order', () => {
    const deals = [
        raw({ id: 'a', category: 'toys' }),
        raw({ id: 'a', category: 'toys' }),
        raw({ id: 'b', category: 'tech', retailer: 'Best Buy', link: 'https://redirect.viglink.com/?u=x' }),
        raw({ id: 'c', category: 'Gadgets', retailer: 'Best Buy', link: 'https://redirect.viglink.com/?u=y' }),
        raw({ id: 'd', category: 'kitchen', retailer: 'Walmart', link: 'https://goto.walmart.com/x' }),
    ].map(catalog.fromApp);
    const cat = catalog.build(deals, '2026-12-01T00:00:00Z', 'app');
    assert.deepEqual(cat.deals.map(d => d.id), ['a', 'b', 'c', 'd']);
    assert.equal(cat.byId.get('c').title, 'Thing');
    assert.deepEqual(cat.stores.map(s => [s.slug, s.count]), [['best-buy', 2], ['amazon', 1], ['walmart', 1]]);
    assert.deepEqual(cat.categories.map(c => c.slug), ['tech', 'kitchen', 'toys', 'gadgets']);
    assert.equal(cat.categories[0].art, 'cat-tech');
    assert.equal(cat.categories[3].art, null);
    assert.equal(cat.source, 'app');
});

test('fromAmazonList converts the fallback shape', () => {
    const doc = { fetchedAt: '2026-12-01T00:00:00Z', categories: [{ name: 'Home & Kitchen', deals: [
        { asin: 'B000000002', name: 'Pan', price: 30, was: 60, url: 'https://www.amazon.com/dp/B000000002', rank: 2, wasLabel: 'list price', image: { url: 'https://m.media-amazon.com/p.jpg' } },
        { asin: 'B000000003', name: 'Pot', price: 10, was: 40, url: 'https://www.amazon.com/dp/B000000003', rank: 1, image: { url: 'https://evil.example.com/p.jpg' } },
        { asin: 'B000000004', name: 'Bad', price: 10, was: 40, url: 'https://evil.example.com/x', rank: 3 },
    ] }] };
    const out = catalog.fromAmazonList(doc);
    assert.deepEqual(out.map(d => [d.id, d.rank]), [['amz-B000000003', 1], ['amz-B000000002', 2]]);
    const pan = out[1];
    assert.equal(pan.store, 'Amazon');
    assert.equal(pan.catSlug, 'home-and-kitchen');
    assert.equal(pan.off, 50);
    assert.equal(pan.saved, 30);
    assert.equal(pan.listPrice, true);
    assert.equal(pan.image, 'https://m.media-amazon.com/p.jpg');
    assert.equal(out[0].image, null);
    assert.equal(pan.checkedAt, doc.fetchedAt);
});
