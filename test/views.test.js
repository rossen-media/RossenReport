const test = require('node:test');
const assert = require('node:assert/strict');
const catalog = require('../lib/catalog');
const views = require('../lib/views');

const mk = (id, title, o = {}) => catalog.fromApp(Object.assign({
    id, title, retailer: 'Amazon', category: 'tech', price: 20, was: 50,
    link: 'https://www.amazon.com/dp/' + id, imageURL: 'https://m.media-amazon.com/' + id + '.jpg',
}, o), 0);

function smallCatalog() {
    return catalog.build([
        mk('amz-B000000001', 'Crème Brûlée Torch'),
        mk('amz-B000000002', 'Bad <script>alert(1)</script> Title'),
        mk('wmt-1', 'Kitchen Pan', { retailer: 'Walmart', category: 'kitchen', link: 'https://goto.walmart.com/1' }),
    ].map((d, i) => Object.assign(d, { rank: i + 1 })), '2026-12-01T20:05:00Z', 'app');
}

test('card escapes HTML in titles', () => {
    const cat = smallCatalog();
    const html = views.card(cat.byId.get('amz-B000000002'));
    assert.doesNotMatch(html, /<script>/);
    assert.match(html, /&lt;script&gt;/);
});

test('card links to /deal/<id> and has a sponsored buy link', () => {
    const d = smallCatalog().deals[0];
    const html = views.card(d);
    assert.ok(html.includes(`href="/deal/${encodeURIComponent(d.id)}"`));
    assert.match(html, /class="card-buy" href="https:\/\/www\.amazon\.com\/dp\/amz-B000000001" target="_blank" rel="sponsored noopener"/);
});

test('home and listPage render with the deal cards', () => {
    const cat = smallCatalog();
    const home = views.home(cat);
    const list = views.listPage(cat, { title: 'All', sub: 'x', crumbs: [['Home', '/'], ['All', '']] });
    for (const d of cat.deals) {
        assert.ok(list.includes(`data-id="${views.esc(d.id)}"`), d.id);
        assert.ok(home.includes(`data-id="${views.esc(d.id)}"`), d.id);
    }
});

test('dealPage shows the You save line', () => {
    const cat = smallCatalog();
    const html = views.dealPage(cat, cat.deals[0]);
    assert.match(html, /You save <strong[^>]*>\$30\.00<\/strong> \(60%\)/);
});

test('search matches title words, ignoring case and accents', () => {
    const cat = smallCatalog();
    assert.deepEqual(views.matches(cat, 'creme BRULEE').map(d => d.id), ['amz-B000000001']);
    assert.deepEqual(views.matches(cat, 'brûlée').map(d => d.id), ['amz-B000000001']);
    assert.deepEqual(views.matches(cat, 'pan walmart').map(d => d.id), ['wmt-1']);
    assert.deepEqual(views.matches(cat, 'nothing here'), []);
    assert.deepEqual(views.matches(cat, '   '), []);
    const html = views.searchPage(cat, 'creme');
    assert.ok(html.includes('data-id="amz-B000000001"'));
    assert.ok(!html.includes('data-id="wmt-1"'));
});

test('layout has one <main> and list pages have an <h1>', () => {
    const cat = smallCatalog();
    const html = views.layout({ title: 'T', description: 'D', cat, main: views.listPage(cat, { title: 'All deals' }) });
    assert.equal(html.match(/<main\b/g).length, 1);
    assert.equal(html.match(/<h1\b/g).length, 1);
});
