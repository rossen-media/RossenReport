const test = require('node:test');
const assert = require('node:assert/strict');

// Read at require time by server.js.
delete process.env.SITE_PASSWORD;
delete process.env.APP_TOKEN;

const catalog = require('../lib/catalog');
const app = require('../server');

const mk = (id, title, o = {}) => catalog.fromApp(Object.assign({
    id, title, retailer: 'Amazon', category: 'tech', price: 20, was: 50,
    link: 'https://www.amazon.com/dp/' + id, imageURL: 'https://m.media-amazon.com/' + id + '.jpg',
}, o), 0);

let server, base;
test.before(async () => {
    const deals = [
        mk('amz-B000000001', 'Wireless Headphones'),
        mk('wmt-1', 'Kitchen Pan', { retailer: 'Walmart', category: 'kitchen', link: 'https://goto.walmart.com/1' }),
    ];
    catalog._setCatalog(catalog.build(deals, new Date().toISOString(), 'app'));
    // Bind IPv4 explicitly: on '::' the OS may hand out a port another process holds on 127.0.0.1.
    server = app.listen(0, '127.0.0.1');
    await new Promise(r => server.once('listening', r));
    base = 'http://127.0.0.1:' + server.address().port;
});
test.after(() => new Promise(r => server.close(r)));

const OK = ['/', '/deals', '/top-deals', '/over-50', '/under-25', '/ending-soon', '/lowest-prices',
    '/store/amazon', '/category/kitchen', '/deal/amz-B000000001',
    '/search?q=headphones', '/saved', '/privacy', '/api/catalog'];

for (const p of OK) {
    test('GET ' + p + ' is 200', async () => {
        const r = await fetch(base + p, { redirect: 'manual' });
        const body = await r.text();
        assert.equal(r.status, 200, body.slice(0, 300));
        assert.match(r.headers.get('content-type'), /text\/html|application\/json/);
    });
}

test('/deal/does-not-exist is 404', async () => {
    const r = await fetch(base + '/deal/does-not-exist', { redirect: 'manual' });
    assert.equal(r.status, 404);
});

test('/store/nope is 404', async () => {
    const r = await fetch(base + '/store/nope', { redirect: 'manual' });
    assert.equal(r.status, 404);
});

test('/api/search without APP_TOKEN is 503', async () => {
    const r = await fetch(base + '/api/search?q=tv');
    assert.equal(r.status, 503);
});

test('search page lists the matching deal', async () => {
    const html = await (await fetch(base + '/search?q=headphones')).text();
    assert.ok(html.includes('data-id="amz-B000000001"'));
});

test('/api/catalog returns the deals', async () => {
    const j = await (await fetch(base + '/api/catalog')).json();
    assert.deepEqual(j.deals.map(d => d.i).sort(), ['amz-B000000001', 'wmt-1']);
});
