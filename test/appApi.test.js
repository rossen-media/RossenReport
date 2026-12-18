const test = require('node:test');
const assert = require('node:assert/strict');
const { cleanSearch, cleanPrice } = require('../lib/appApi');

const AMZ = 'https://www.amazon.com/dp/B000000001';
const WMT = 'https://goto.walmart.com/x';
const IMG = n => `https://m.media-amazon.com/images/${n}.jpg`;

test('cleanSearch drops unsafe links and images, sorts offers by price', () => {
    const out = cleanSearch({ results: [
        { title: 'A', image: 'https://evil.example.com/a.jpg', buy: [
            { retailer: 'Amazon', price: 30, url: AMZ },
            { retailer: 'Walmart', price: 20, url: WMT },
            { retailer: 'Evil', price: 1, url: 'https://evil.example.com/x' },
            { retailer: 'Plain', price: 2, url: 'http://www.amazon.com/dp/B000000001' },
        ] },
        { title: 'only bad links', image: IMG(1), buy: [{ retailer: 'Evil', price: 5, url: 'javascript:alert(1)' }] },
    ] });
    assert.equal(out.length, 1);
    assert.equal(out[0].image, null);
    assert.equal(out[0].price, 20);
    assert.equal(out[0].store, 'Walmart');
    assert.equal(out[0].url, WMT);
    assert.equal(out[0].stores, 2);
});

test('cleanPrice sorts offers, drops unsafe ones', () => {
    const out = cleanPrice({ offers: [
        { retailer: 'Amazon', price: 50, url: AMZ },
        { retailer: 'Evil', price: 1, url: 'https://evil.example.com/' },
        { retailer: 'Walmart', price: 40, url: WMT },
    ] });
    assert.deepEqual(out.offers.map(o => o.price), [40, 50]);
    assert.ok(out.offers.every(o => o.url !== 'https://evil.example.com/'));
});

test('cleanPrice caps photos at 8, dedupes, and drops unsafe ones', () => {
    const out = cleanPrice({ photos: {
        a: [IMG(1), IMG(1), 'https://evil.example.com/x.jpg', IMG(2), IMG(3)],
        b: [IMG(2), IMG(4), IMG(5), IMG(6), IMG(7), IMG(8), IMG(9), IMG(10)],
    } });
    assert.equal(out.photos.length, 8);
    assert.equal(new Set(out.photos).size, 8);
    assert.ok(out.photos.every(u => u.startsWith('https://m.media-amazon.com/')));
});

test('cleanPrice drops similar items without a valid link', () => {
    const out = cleanPrice({ similar: { results: [
        { title: 'ok', price: 10, url: AMZ },
        { title: 'buy ok', buy: [{ retailer: 'Walmart', price: 9, url: WMT }] },
        { title: 'bad', price: 10, url: 'https://evil.example.com/' },
        { title: 'bad buy', buy: [{ retailer: 'Evil', price: 9, url: 'https://evil.example.com/' }] },
        { title: 'none', price: 10 },
    ] } });
    assert.deepEqual(out.similar.map(s => s.title), ['ok', 'buy ok']);
});
