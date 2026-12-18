// Every page of the site, rendered on the server from the deal catalog.
// The browser scripts (public/assets/*.js) add filtering, search suggestions,
// saved deals, live price checks and the motion on top; every page still reads
// and links correctly without them.

const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => '$' + Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const TZ = 'America/New_York';
const clock = iso => new Date(iso).toLocaleTimeString('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit' }) + ' ET';
const day = iso => new Date(iso).toLocaleDateString('en-US', { timeZone: TZ, month: 'short', day: 'numeric' });
const asOf = iso => (iso ? clock(iso) + ', ' + day(iso) : '');
const NEW_TAB = '<span class="sr-only"> (opens in a new tab)</span>';
const { anim, scene, CATEGORY_ANIM } = require('./anims');
const icon = (id, cls) => `<svg class="i${cls ? ' ' + cls : ''}" aria-hidden="true" focusable="false"><use href="/assets/rr-icons.svg#${id}"/></svg>`;

function endsIn(iso, now = Date.now()) {
    const ms = Date.parse(iso) - now;
    if (!(ms > 0)) return '';
    const h = Math.floor(ms / 3.6e6), m = Math.floor((ms % 3.6e6) / 6e4);
    if (h >= 48) return 'Ends in ' + Math.floor(h / 24) + ' days';
    if (h >= 1) return 'Ends in ' + h + 'h ' + m + 'm';
    return 'Ends in ' + Math.max(1, m) + 'm';
}

// ── STATIC SHAPES ──
const ASSET = { v: '' };
const asset = p => p + '?v=' + ASSET.v;

function head({ title, description, canonical, image }) {
    return `<!DOCTYPE html>
<html lang="en" class="no-js">
<head>
    <meta charset="UTF-8">
    <script>document.documentElement.classList.remove('no-js');</script>
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <title>${esc(title)}</title>
    <meta name="description" content="${esc(description)}">
    ${canonical ? `<link rel="canonical" href="https://www.rossenreports.com${esc(canonical)}">` : ''}
    <meta property="og:title" content="${esc(title)}">
    <meta property="og:description" content="${esc(description)}">
    <meta property="og:type" content="website">
    <meta property="og:image" content="${esc(image || 'https://www.rossenreports.com/og-image.jpg')}">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="theme-color" content="#2458c6">
    <meta name="view-transition" content="same-origin">
    <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png">
    <link rel="apple-touch-icon" href="/apple-touch-icon.png">
    <link rel="manifest" href="/site.webmanifest">
    <link rel="preload" href="/assets/fonts/big-shoulders-800.woff2" as="font" type="font/woff2" crossorigin>
    <link rel="preconnect" href="https://m.media-amazon.com">
    <link rel="stylesheet" href="${asset('/assets/rr.css')}">
    <link rel="stylesheet" href="${asset('/assets/rr-anim.css')}">
    <script>window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };</script>
    <script defer src="/_vercel/insights/script.js"></script>
    <!-- Impact (affiliate network): site verification, affiliate link rewriting and impression tracking -->
    <script type="text/javascript">(function(i,m,p,a,c,t){c.ire_o=p;c[p]=c[p]||function(){(c[p].a=c[p].a||[]).push(arguments)};t=a.createElement(m);var z=a.getElementsByTagName(m)[0];t.async=1;t.src=i;z.parentNode.insertBefore(t,z)})('https://utt.impactcdn.com/P-A6123801-5a74-4a83-b9c0-c7f17edb789d1.js','script','impactStat',document,window);impactStat('transformLinks');impactStat('trackImpression');</script>
    <script type="speculationrules">{"prerender":[{"where":{"and":[{"href_matches":"/*"},{"not":{"href_matches":"/api/*"}}]},"eagerness":"moderate"}]}</script>
</head>`;
}

const STORE_NAV = ['amazon', 'walmart', 'best-buy', 'target'];

function header(cat, here, q) {
    const stores = cat ? cat.stores : [];
    const cats = cat ? cat.categories : [];
    const navStores = STORE_NAV.map(s => stores.find(x => x.slug === s)).filter(Boolean);
    const cur = href => (here === href ? ' aria-current="page"' : '');
    return `<a class="skip" href="#main">Skip to content</a>
<header class="hdr" id="hdr">
    <div class="wrap hdr-top">
        <a class="logo" href="/"><img src="/rossenlogo-trim.png" alt="" width="73" height="44"><span class="wordmark">Rossen Reports</span><span class="sr-only">, home</span></a>
        <form class="hsearch" action="/search" method="get" role="search" autocomplete="off">
            <label class="sr-only" for="hq">Search deals</label>
            ${icon('search', 'hsearch-i')}
            <input id="hq" name="q" type="search" value="${esc(q || '')}" placeholder="Search deals, brands and stores" maxlength="100" enterkeyhint="search"
                role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="hq-list">
            <button class="hsearch-go" type="submit">Search</button>
            <div class="hsearch-pop" id="hq-pop" hidden><ul id="hq-list" role="listbox" aria-label="Suggestions"></ul></div>
        </form>
        <div class="hdr-actions">
            <a class="hbtn hbtn-saved" href="/saved"${cur('/saved')}>${icon('heart')}<span class="hbtn-l">Saved</span><span class="saved-n" data-saved-count hidden></span></a>
        </div>
    </div>
    <nav class="hdr-nav" aria-label="Deals">
        <div class="wrap">
            <ul class="nav-row">
                <li><a href="/top-deals"${cur('/top-deals')}>${icon('trophy')}Top Deals</a></li>
${navStores.map(s => `                <li><a href="/store/${s.slug}"${cur('/store/' + s.slug)}>${esc(s.name)}</a></li>`).join('\n')}
                <li class="dd"><button type="button" class="dd-btn" aria-expanded="false" aria-controls="dd-stores">More Stores${icon('chev')}</button>
                    <div class="dd-panel dd-stores" id="dd-stores" hidden>
                        <p class="dd-h">All stores</p>
                        <ul>${stores.map(s => `<li><a href="/store/${s.slug}"><span>${esc(s.name)}</span><span class="dd-n">${s.count}</span></a></li>`).join('')}</ul>
                    </div>
                </li>
                <li class="dd"><button type="button" class="dd-btn" aria-expanded="false" aria-controls="dd-cats">Categories${icon('chev')}</button>
                    <div class="dd-panel dd-cats" id="dd-cats" hidden>
                        <p class="dd-h">Shop by category</p>
                        <ul>${cats.map(c => `<li><a href="/category/${c.slug}"><span class="dd-ico">${anim(CATEGORY_ANIM[c.slug] || 'box')}</span><span>${esc(c.name)}</span><span class="dd-n">${c.count}</span></a></li>`).join('')}</ul>
                    </div>
                </li>
                <li><a href="/over-50"${cur('/over-50')}>Over 50% Off</a></li>
                <li><a href="/under-25"${cur('/under-25')}>Under $25</a></li>
                <li><a href="/ending-soon"${cur('/ending-soon')}>${icon('clock')}Ending Soon</a></li>
                <li><a href="/lowest-prices"${cur('/lowest-prices')}>Lowest Prices</a></li>
            </ul>
        </div>
    </nav>
</header>`;
}

function footer(cat) {
    return `<footer class="ftr">
    <div class="wrap">
        <div class="ftr-top">
            <div class="ftr-brand">
                <a class="logo logo-ftr" href="/"><img src="/rossenlogo-trim.png" alt="" width="80" height="48" loading="lazy"><span class="wordmark">Rossen Reports</span><span class="sr-only">, home</span></a>
                <p>Real price drops from Amazon, Walmart, Best Buy and ${cat ? cat.stores.length - 3 : 'more'}+ more stores, checked all day.</p>
            </div>
            <nav class="ftr-cols" aria-label="Footer">
                <div><h2 class="ftr-h" style="font-size:inherit">Deals</h2><ul>
                    <li><a href="/deals">All deals</a></li><li><a href="/top-deals">Top deals</a></li><li><a href="/ending-soon">Ending soon</a></li>
                    <li><a href="/over-50">Over 50% off</a></li><li><a href="/under-25">Under $25</a></li><li><a href="/lowest-prices">Lowest prices</a></li><li><a href="/saved">Saved deals</a></li>
                </ul></div>
                <div><h2 class="ftr-h" style="font-size:inherit">Stores</h2><ul>${(cat ? cat.stores.slice(0, 7) : []).map(s => `<li><a href="/store/${s.slug}">${esc(s.name)}</a></li>`).join('')}</ul></div>
                <div><h2 class="ftr-h" style="font-size:inherit">Categories</h2><ul>${(cat ? cat.categories.slice(0, 7) : []).map(c => `<li><a href="/category/${c.slug}">${esc(c.name)}</a></li>`).join('')}</ul></div>
                <div><h2 class="ftr-h" style="font-size:inherit">Rossen Reports</h2><ul>
                    <li><a href="https://rossenreports.substack.com/" target="_blank" rel="noopener noreferrer">Newsletter${NEW_TAB}</a></li>
                    <li><a href="https://www.linkedin.com/in/jeffrossen/" target="_blank" rel="noopener noreferrer">Work with Jeff${NEW_TAB}</a></li>
                    <li><a href="/privacy">Privacy</a></li>
                </ul></div>
            </nav>
        </div>
        <p class="ftr-fine">Some links are paid links. As an Amazon Associate, Rossen Reports earns from qualifying purchases. Prices and availability are accurate as of the time shown and are subject to change; the price on the store’s site at the time of purchase applies. © ${new Date().getFullYear()} Rossen Reports</p>
    </div>
</footer>
<button class="totop" type="button" id="totop" aria-label="Back to top" hidden>${icon('up')}</button>
<div class="toasts" id="toasts"></div>
<div class="sr-only" id="rr-status" role="status" aria-live="polite" aria-atomic="true"></div>`;
}

const APP_URL = 'https://apps.apple.com/app/id6836559109';

// "Get the app" pop-up, styled after the Rossen Deals app's welcome screens:
// a striped blue stage with the app on a phone, then a white panel with an
// angled top, a big uppercase headline and a yellow pill button.
function appPop() {
    return `<dialog class="app-pop" id="appPop" aria-labelledby="appPopH" aria-describedby="appPopP">
    <div class="ap-stage">
        <button type="button" class="ap-x" data-close aria-label="Close"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg></button>
        <div class="ap-phone" aria-hidden="true"><img src="/assets/art/app/app-screen.webp" alt="" width="600" height="730" loading="lazy" decoding="async"></div>
        <img class="ap-icon" src="/assets/art/app/app-icon.webp" alt="" width="96" height="96" loading="lazy" decoding="async">
    </div>
    <div class="ap-panel">
        <h2 id="appPopH" class="ap-h">Get the Rossen Deals app</h2>
        <p id="appPopP" class="ap-p">Price drops, a barcode price checker and scam alerts, right on your iPhone. Free.</p>
        <div class="ap-row">
            <a class="ap-go" href="${APP_URL}" target="_blank" rel="noopener" data-close>Download free <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>${NEW_TAB}</a>
            <button type="button" class="ap-later" data-close>Not now</button>
        </div>
    </div>
</dialog>`;
}

function layout(o) {
    return `${head(o)}
<body class="${esc(o.bodyClass || '')}">
${header(o.cat, o.here, o.q)}
<main id="main" tabindex="-1">
${o.main}
</main>
${footer(o.cat)}
${appPop()}
<script src="${asset('/assets/rr.js')}" defer></script>
${(o.scripts || []).map(s => `<script src="${asset('/assets/' + s)}" defer></script>`).join('\n')}
</body>
</html>`;
}

// ── DEAL CARD ──
// The title link stretches over the whole card (it opens the deal's page); the
// heart and the "Get deal" link sit above it. data-* feed the filters and sorts.
function card(d, o = {}) {
    const medal = o.rank && o.rank <= 3 ? `<span class="medal medal-${o.rank}" aria-hidden="true">${o.rank}</span>` : (o.rank ? `<span class="rankno" aria-hidden="true">${o.rank}</span>` : '');
    const badges = [];
    if (d.endsAt) badges.push(`<span class="chip chip-ends" data-ends="${esc(d.endsAt)}">${icon('clock')}<span>${endsIn(d.endsAt)}</span></span>`);
    else if (d.badge) badges.push(`<span class="chip chip-ltd">${esc(d.badge)}</span>`);
    if (d.lowestElsewhere) badges.push(`<span class="chip chip-low">${icon('check')}Lowest price</span>`);
    if (!o.rank && d.rank <= 10) badges.push(`<span class="chip chip-top">${icon('trophy')}Top 10</span>`);
    return `<li class="card" data-id="${esc(d.id)}" data-price="${d.price}" data-off="${d.off}" data-saved="${d.saved}" data-store="${esc(d.storeSlug)}" data-cat="${esc(d.catSlug)}" data-rank="${d.rank}"${d.endsAt ? ` data-ends="${esc(d.endsAt)}"` : ''}${d.lowestElsewhere ? ' data-low="1"' : ''}>
    <article class="card-in">
        <div class="card-pic">${d.image ? `<img src="${esc(d.image)}" alt="" width="300" height="300" loading="${o.eager ? 'eager' : 'lazy'}" decoding="async" referrerpolicy="no-referrer">` : `<span class="nopic">${icon('tag')}</span>`}<span class="off"><span aria-hidden="true">-${d.off}%</span><span class="sr-only">${d.off}% off</span></span>${medal}</div>
        <button class="heart" type="button" aria-pressed="false" data-heart="${esc(d.id)}">${icon('heart')}<span class="sr-only">Save ${esc(d.title)}</span></button>
        <h3 class="card-t"><a class="card-link" href="/deal/${encodeURIComponent(d.id)}">${esc(d.title)}</a></h3>
        <p class="card-price"><span class="tag">${money(d.price)}</span> <s class="was"><span class="sr-only">${d.listPrice ? 'list price' : 'was'} </span>${money(d.was)}</s></p>
        <p class="card-badges">${badges.join('')}</p>
        <p class="card-meta"><span class="card-store">${esc(d.store)}</span>${d.checkedAt ? `<span class="asof">as of ${esc(clock(d.checkedAt))}</span>` : ''}</p>
        <a class="card-buy" href="${esc(d.url)}" target="_blank" rel="sponsored noopener">Get deal<span class="sr-only"> on ${esc(d.title)} at ${esc(d.store)}</span>${icon('out')}${NEW_TAB}</a>
    </article>
</li>`;
}

function rail({ id, title, sub, more, deals, ranked, eager, art }) {
    if (!deals.length) return '';
    return `<section class="rail-sec reveal" aria-labelledby="${id}-h">
    <div class="wrap">
        <div class="sec-head">
            <div class="sec-title">${art ? `<span class="sec-art">${anim(art)}</span>` : ''}<div><h2 class="swipe" id="${id}-h">${esc(title)}</h2>${sub ? `<p class="sub">${esc(sub)}</p>` : ''}</div></div>
            <div class="sec-ctl">${more ? `<a class="see-all" href="${esc(more)}">See all<span class="sr-only"> ${esc(title)}</span>${icon('arrow')}</a>` : ''}<button type="button" class="arw" data-rail="${id}" data-dir="-1" aria-controls="${id}" aria-label="Scroll ${esc(title)} back">${icon('left')}</button><button type="button" class="arw" data-rail="${id}" data-dir="1" aria-controls="${id}" aria-label="Scroll ${esc(title)} forward">${icon('right')}</button></div>
        </div>
        <ul class="rail" id="${id}" role="list">
${deals.map((d, i) => card(d, { rank: ranked ? i + 1 : 0, eager: eager && i < 4 })).join('\n')}
        </ul>
    </div>
</section>`;
}

// ── PICKS FOR THE HOME ROWS ──
function varied(list, max, perBrand = 2) {
    const seen = {};
    const brand = d => d.title.split(/[\s,-]+/)[0].toLowerCase();
    return list.filter(d => (seen[brand(d)] = (seen[brand(d)] || 0) + 1) <= perBrand).slice(0, max);
}
const PRESETS = {
    'top-deals': { title: 'Top Deals', sub: 'The best deals right now, ranked.', filter: { sort: 'rank', top: '1' }, art: 'trophy' },
    'over-50': { title: 'Over 50% Off', sub: 'Half price or better.', filter: { off: '50' }, art: 'crash' },
    'under-25': { title: 'Deals Under $25', sub: 'Small prices, real savings.', filter: { price: '25' }, art: 'cart' },
    'ending-soon': { title: 'Ending Soon', sub: 'Grab these before the sale ends.', filter: { ends: '1', sort: 'ends' }, art: 'watch' },
    'lowest-prices': { title: 'Lowest Prices Anywhere', sub: 'Cheaper here than at any other store we checked.', filter: { low: '1' }, art: 'find' },
};

function home(cat) {
    const all = cat.deals;
    const top = varied(all, 20);
    const ending = all.filter(d => d.endsAt).sort((a, b) => Date.parse(a.endsAt) - Date.parse(b.endsAt));
    const over50 = varied(all.filter(d => d.off >= 50).sort((a, b) => b.off - a.off), 20);
    const under25 = varied(all.filter(d => d.price <= 25), 20);
    const lowest = varied(all.filter(d => d.lowestElsewhere).sort((a, b) => (b.lowestElsewhere - b.price) - (a.lowestElsewhere - a.price)), 20);
    const catRows = cat.categories.filter(c => c.count >= 6).slice(0, 5);
    const big = n => all.length >= n;
    const maxOff = Math.min(90, Math.max(50, ...all.map(d => d.off || 0)));
    const tiles = [
        ['/over-50', 'Prices Crashing', 'Up to ' + maxOff + '% off', 'crashing'],
        ['/under-25', 'Under $25', 'Small prices, real savings', 'under'],
        ['/ending-soon', 'Ending Soon', 'Sales about to end', 'ending'],
        ['/lowest-prices', 'Lowest Anywhere', 'Cheaper than every other store', 'spotlight'],
    ];
    const guide = [
        ['/search?q=gifts+for+her', 'Gifts for Her', 'Beauty, bags and cozy picks', 'her'],
        ['/search?q=gifts+for+him', 'Gifts for Him', 'Tech, tools and gear', 'him'],
        ['/under-25', 'Stocking Stuffers', 'Little gifts under $25', 'stocking'],
    ];
    return `<h1 class="sr-only">Rossen Reports: today’s best deals</h1>
<section class="promo" aria-labelledby="hero-h">
    <div class="wrap promo-grid">
        <a class="tile tile-hero" href="/deals">
            ${scene('gifts', true)}
            
            <span class="tile-txt">
                <span class="kicker">Checked all day</span>
                <span class="tile-h" id="hero-h">Never Pay Full Price Again</span>
                <span class="tile-sub">Real price drops at Amazon, Walmart, Best Buy and more, checked all day.</span>
                <span class="btn btn-y">See Today’s Deals${icon('arrow')}</span>
            </span>
        </a>
        <ul class="promo-tiles" role="list">
${tiles.map(t => `            <li><a class="tile tile-sm" href="${t[0]}">${scene(t[3], true)}<span class="tile-txt"><span class="tile-h">${t[1]}</span><span class="tile-sub">${t[2]}</span></span></a></li>`).join('\n')}
        </ul>
    </div>
    <div class="wrap anim-bar"><button type="button" class="anim-toggle" id="animToggle" hidden>Pause animations</button></div>
</section>
<section class="guide-sec" aria-labelledby="guide-h">
    <div class="wrap">
        <div class="sec-head"><div><h2 class="swipe" id="guide-h">Holiday Gift Guide</h2></div></div>
        <ul class="guide-grid" role="list">
${guide.map(t => `            <li><a class="tile tile-sm" href="${t[0]}">${scene(t[3])}<span class="tile-txt"><span class="tile-h">${t[1]}</span><span class="tile-sub">${t[2]}</span></span></a></li>`).join('\n')}
        </ul>
    </div>
</section>
<section class="cats-sec reveal" aria-labelledby="cats-h">
    <div class="wrap">
        <div class="sec-head"><div><h2 class="swipe" id="cats-h">Shop by Category</h2></div><a class="see-all" href="/deals">All deals${icon('arrow')}</a></div>
        <ul class="cat-grid" role="list">
${cat.categories.map(c => `            <li><a class="cat" href="/category/${c.slug}">${CATEGORY_ANIM[c.slug] ? anim(CATEGORY_ANIM[c.slug]) : `<span class="cat-dot" aria-hidden="true">${esc(c.name[0])}</span>`}<span class="cat-n">${esc(c.name)}</span></a></li>`).join('\n')}
        </ul>
    </div>
</section>
${rail({ id: 'r-top', title: 'Today’s Top Deals', sub: 'Ranked by how good the deal is.', more: '/top-deals', deals: top, ranked: true, eager: true, art: 'trophy' })}
${rail({ id: 'r-ends', title: 'Ending Soon', sub: 'These sales have a clock on them.', more: '/ending-soon', deals: ending.slice(0, 20), art: 'watch' })}
<section class="stores-sec reveal" aria-labelledby="stores-h">
    <div class="wrap">
        <div class="sec-head"><div><h2 class="swipe" id="stores-h">Shop by Store</h2><p class="sub">Every store, one list.</p></div></div>
        <ul class="store-grid" role="list">
${cat.stores.map(s => `            <li><a class="store" href="/store/${s.slug}"><span class="store-n">${esc(s.name)}</span>${icon('arrow')}</a></li>`).join('\n')}
        </ul>
    </div>
</section>
${rail({ id: 'r-50', title: 'Over 50% Off', sub: 'Half price or better.', more: '/over-50', deals: over50, art: 'crash' })}
${rail({ id: 'r-low', title: 'Lowest Price Anywhere', sub: 'Cheaper here than at every other store we checked.', more: '/lowest-prices', deals: lowest, art: 'find' })}
${rail({ id: 'r-25', title: 'Under $25', sub: 'Small prices, real savings.', more: '/under-25', deals: under25, art: 'cart' })}
${catRows.map(c => rail({ id: 'r-c-' + c.slug, title: c.name + ' Deals', more: '/category/' + c.slug, deals: varied(all.filter(d => d.catSlug === c.slug), 20), art: CATEGORY_ANIM[c.slug] })).join('\n')}
<p class="wrap disclose">${big(1) ? `Prices checked ${esc(asOf(cat.fetchedAt))}. ` : ''}Some links are paid links: Rossen Reports may earn a commission, at no cost to you.</p>`;
}

// ── LIST PAGES: /deals, /store/x, /category/x, presets ──
function listPage(cat, o) {
    const { title, sub, crumbs, preset, art } = o;
    const deals = cat.deals;
    const opt = (v, t) => `<option value="${esc(v)}">${esc(t)}</option>`;
    return `<div class="wrap">
    ${breadcrumb(crumbs)}
    <section class="title-panel">
        ${art ? `<span class="tp-art">${anim(art)}</span>` : `<span class="tp-art">${anim('box')}</span>`}
        <div class="tp-txt">
            <h1 class="tp-h">${esc(title)}</h1>
            <p class="tp-sub">${sub ? esc(sub) + ' ' : ''}<span class="tp-meta">${icon('check')}Prices checked ${esc(asOf(cat.fetchedAt))}</span></p>
        </div>
    </section>
    <div class="cat-chips" role="group" aria-label="Filter by category">
        <button type="button" class="cchip" data-cat="all" aria-pressed="true">All</button>
${cat.categories.map(c => `        <button type="button" class="cchip" data-cat="${c.slug}" aria-pressed="false"><span class="cc-ico">${anim(CATEGORY_ANIM[c.slug] || 'box')}</span>${esc(c.name)}</button>`).join('\n')}
    </div>
    <form class="fbar" id="fbar" role="search" aria-label="Filter deals" onsubmit="return false">
        <div class="fsearch">${icon('search')}<label class="sr-only" for="fq">Search these deals</label><input id="fq" type="search" placeholder="Search these deals" autocomplete="off"></div>
        <label class="fsel"><span class="sr-only">Store</span><select id="fstore"><option value="all">All stores</option>${cat.stores.map(s => opt(s.slug, s.name + ' (' + s.count + ')')).join('')}</select></label>
        <label class="fsel"><span class="sr-only">Discount</span><select id="foff"><option value="0">Any discount</option>${opt('20', '20% off or more')}${opt('30', '30% off or more')}${opt('40', '40% off or more')}${opt('50', '50% off or more')}${opt('70', '70% off or more')}</select></label>
        <label class="fsel"><span class="sr-only">Price</span><select id="fprice"><option value="0">Any price</option>${opt('10', 'Under $10')}${opt('25', 'Under $25')}${opt('50', 'Under $50')}${opt('100', 'Under $100')}${opt('250', 'Under $250')}</select></label>
        <label class="fsel"><span class="sr-only">Sort</span><select id="fsort">${opt('rank', 'Sort: Best deals')}${opt('off', 'Sort: Biggest % off')}${opt('saved', 'Sort: Most $ saved')}${opt('low', 'Sort: Price, low to high')}${opt('high', 'Sort: Price, high to low')}${opt('ends', 'Sort: Ending soonest')}</select></label>
        <div class="ftoggles" role="group" aria-label="Quick filters">
            <button type="button" class="ftog" id="ttop" aria-pressed="false">${icon('trophy')}Top 50</button>
            <button type="button" class="ftog" id="tends" aria-pressed="false">${icon('clock')}Ending soon</button>
            <button type="button" class="ftog" id="tlow" aria-pressed="false">${icon('check')}Lowest price</button>
        </div>
    </form>
    <h2 class="sr-only">Deal list</h2>
    <div class="fstatus"><p id="fcount">${deals.length} deals</p><button type="button" class="linkbtn" id="fclear" hidden>Clear filters</button></div>
    <ul class="grid" id="grid" role="list" data-preset="${esc(JSON.stringify(preset || {}))}">
${deals.map((d, i) => card(d, { eager: i < 6 })).join('\n')}
    </ul>
    <div class="more-wrap"><p class="more-n" id="moren"></p><button type="button" class="btn btn-outline" id="more" hidden>Show more deals</button></div>
    <div class="empty" id="empty" hidden>
        <span class="empty-art">${anim('find')}</span>
        <h2>No deals match</h2>
        <p>Try fewer filters, or search every store instead.</p>
        <div class="empty-btns"><button type="button" class="btn btn-y" id="emptyclear">Clear filters</button><a class="btn btn-outline" id="emptysearch" href="/search">Search every store</a></div>
    </div>
    <p class="disclose">Prices and availability are accurate as of the time shown and are subject to change. Some links are paid links.</p>
</div>`;
}

function breadcrumb(crumbs) {
    if (!crumbs || !crumbs.length) return '';
    return `<nav class="crumbs" aria-label="Breadcrumb"><ol>${crumbs.map((c, i) => i < crumbs.length - 1
        ? `<li><a href="${esc(c[1])}">${esc(c[0])}</a>${icon('right')}</li>`
        : `<li><span aria-current="page">${esc(c[0])}</span></li>`).join('')}</ol></nav>`;
}

// ── DEAL PAGE ──
// The feed gives the deal itself; the price comparison, gallery and highlights
// load from /api/compare after the page shows (they take a few seconds).
function dealPage(cat, d) {
    const catRow = cat.deals.filter(x => x.catSlug === d.catSlug && x.id !== d.id);
    const similar = varied(catRow.sort((a, b) => Math.abs(a.price - d.price) - Math.abs(b.price - d.price)), 16, 3);
    const storeRow = varied(cat.deals.filter(x => x.storeSlug === d.storeSlug && x.id !== d.id && !similar.includes(x)), 16);
    const badges = [];
    if (d.rank <= 50) badges.push(`<span class="dbadge dbadge-top">${icon('trophy')}#${d.rank} in Top Deals</span>`);
    if (d.lowestElsewhere) badges.push(`<span class="dbadge dbadge-low">${icon('check')}Lowest price we found</span>`);
    if (d.endsAt) badges.push(`<span class="dbadge dbadge-ends" data-ends="${esc(d.endsAt)}">${icon('clock')}<span>${endsIn(d.endsAt)}</span></span>`);
    else if (d.badge) badges.push(`<span class="dbadge dbadge-ends">${icon('clock')}${esc(d.badge)}</span>`);
    if (d.off >= 50) badges.push(`<span class="dbadge dbadge-hot">${icon('flame')}${d.off}% off</span>`);
    return `<div class="wrap">
    ${breadcrumb([['Home', '/'], [d.category, '/category/' + d.catSlug], [d.title.length > 60 ? d.title.slice(0, 57) + '…' : d.title, '']])}
    <article class="deal" id="deal" data-id="${esc(d.id)}" data-upc="${esc(d.upc || '')}" data-asin="${esc(d.asin || '')}" data-price="${d.price}" data-store="${esc(d.store)}" data-url="${esc(d.url)}">
        <div class="deal-gal">
            <div class="gal-main">${d.image ? `<img id="galimg" src="${esc(d.image)}" alt="${esc(d.title)}" width="600" height="600" fetchpriority="high" referrerpolicy="no-referrer">` : `<span class="nopic">${icon('tag')}</span>`}<span class="off off-lg"><span aria-hidden="true">-${d.off}%</span><span class="sr-only">${d.off}% off</span></span></div>
            <ul class="gal-thumbs" id="galthumbs" aria-label="More photos" hidden></ul>
        </div>
        <div class="deal-info">
            <p class="deal-store"><a href="/store/${esc(d.storeSlug)}">${esc(d.store)}</a> · <a href="/category/${esc(d.catSlug)}">${esc(d.category)}</a></p>
            <h1 class="deal-h">${esc(d.title)}</h1>
            <p class="deal-badges">${badges.join('')}</p>
            <div class="deal-pricebox">
                <p class="deal-price"><span class="tag tag-lg">${money(d.price)}</span><s class="was"><span class="sr-only">${d.listPrice ? 'list price' : 'was'} </span>${money(d.was)}</s></p>
                <p class="deal-save">You save <strong data-countup="${d.saved}">${money(d.saved)}</strong> (${d.off}%)${d.listPrice ? ' off the list price' : ''}</p>
                ${d.lowestElsewhere ? `<p class="deal-next">${icon('check')}Next best price we found: <strong>${money(d.lowestElsewhere)}</strong> at another store</p>` : ''}
                <a class="btn btn-buy" href="${esc(d.url)}" target="_blank" rel="sponsored noopener">Get Deal at ${esc(d.store)}${icon('out')}${NEW_TAB}</a>
                <div class="deal-acts">
                    <button type="button" class="act heart-act" data-heart="${esc(d.id)}" aria-pressed="false">${icon('heart')}<span class="act-l">Save</span><span class="sr-only"> ${esc(d.title)}</span></button>
                    <button type="button" class="act" id="share">${icon('share')}<span>Share</span></button>
                </div>
                <p class="deal-asof">${icon('check')}Price checked ${esc(asOf(d.checkedAt || cat.fetchedAt))}. Prices can change; the price on ${esc(d.store)}’s site at the time of purchase applies. Paid link.</p>
            </div>
        </div>
    </article>
    <section class="compare reveal" id="compare" aria-labelledby="cmp-h" ${d.upc || d.asin ? '' : 'hidden'}>
        <div class="sec-head"><div><h2 class="swipe" id="cmp-h">Compare Prices</h2><p class="sub">Live prices for this item at other stores.</p></div></div>
        <div class="cmp-body" id="cmpbody" aria-busy="true">
            <ul class="cmp-list" id="cmplist" role="list">${'<li class="cmp-row sk"><span></span><span></span><span></span></li>'.repeat(3)}</ul>
        </div>
        <div class="highlights" id="highlights" hidden><h3>Highlights</h3><ul></ul></div>
    </section>
</div>
${rail({ id: 'r-sim', title: 'Similar Deals', more: '/category/' + d.catSlug, deals: similar })}
${rail({ id: 'r-store', title: 'More at ' + d.store, more: '/store/' + d.storeSlug, deals: storeRow })}
<section class="rail-sec" id="alsosec" aria-labelledby="also-h" hidden>
    <div class="wrap">
        <div class="sec-head"><div><h2 class="swipe" id="also-h">Related at Other Stores</h2><p class="sub">Live from the stores’ own search.</p></div><div class="sec-ctl"><button type="button" class="arw" data-rail="also" data-dir="-1" aria-controls="also" aria-label="Scroll related items back">${icon('left')}</button><button type="button" class="arw" data-rail="also" data-dir="1" aria-controls="also" aria-label="Scroll related items forward">${icon('right')}</button></div></div>
        <ul class="rail" id="also" role="list"></ul>
    </div>
</section>`;
}

// A product that isn't in today's list (from search): everything loads live.
function productPage(cat, { upc, asin, title }) {
    return `<div class="wrap">
    ${breadcrumb([['Home', '/'], ['Search', '/search'], [title || 'Product', '']])}
    <article class="deal deal-live" id="deal" data-upc="${esc(upc || '')}" data-asin="${esc(asin || '')}" data-live="1">
        <div class="deal-gal">
            <div class="gal-main sk-box"><img id="galimg" alt="" hidden referrerpolicy="no-referrer"></div>
            <ul class="gal-thumbs" id="galthumbs" aria-label="More photos" hidden></ul>
        </div>
        <div class="deal-info">
            <p class="deal-store" id="pbrand">&nbsp;</p>
            <h1 class="deal-h" id="ptitle">${esc(title || 'Checking prices…')}</h1>
            <div class="deal-pricebox">
                <p class="deal-price"><span class="tag tag-lg" id="pprice">…</span></p>
                <p class="deal-save" id="pstores">Checking every store…</p>
                <a class="btn btn-buy" id="pbuy" href="#" target="_blank" rel="sponsored noopener" hidden>Get Best Price${icon('out')}${NEW_TAB}</a>
                <p class="deal-asof" id="pasof"></p>
            </div>
            <section class="compare compare-in" id="compare" aria-labelledby="cmp-h">
                <h2 class="cmp-h" id="cmp-h">Compare Prices</h2>
                <div class="cmp-body" id="cmpbody" aria-busy="true">
                    <ul class="cmp-list" id="cmplist" role="list">${'<li class="cmp-row sk"><span></span><span></span><span></span></li>'.repeat(3)}</ul>
                </div>
                <div class="highlights" id="highlights" hidden><h3>Highlights</h3><ul></ul></div>
            </section>
        </div>
    </article>
</div>
<section class="rail-sec" id="alsosec" aria-labelledby="also-h" hidden>
    <div class="wrap">
        <div class="sec-head"><div><h2 class="swipe" id="also-h">Related Items</h2></div><div class="sec-ctl"><button type="button" class="arw" data-rail="also" data-dir="-1" aria-controls="also" aria-label="Scroll related items back">${icon('left')}</button><button type="button" class="arw" data-rail="also" data-dir="1" aria-controls="also" aria-label="Scroll related items forward">${icon('right')}</button></div></div>
        <ul class="rail" id="also" role="list"></ul>
    </div>
</section>`;
}

// ── SEARCH ──
function norm(s) { return String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’‘]/g, "'").toLowerCase(); }
function matches(cat, q) {
    const terms = norm(q).split(/\s+/).filter(Boolean);
    if (!terms.length) return [];
    return cat.deals.filter(d => {
        const text = norm(d.title + ' ' + d.store + ' ' + d.category);
        return terms.every(t => text.includes(t));
    });
}
// One live result from the stores' own search, as a card.
function liveCard(s) {
    const t = '&t=' + encodeURIComponent(s.title.slice(0, 120));
    const href = s.upc ? '/product?upc=' + s.upc + t : s.asin ? '/product?asin=' + s.asin + t : s.url;
    const ext = !(s.upc || s.asin);
    const off = s.was ? Math.round((1 - s.price / s.was) * 100) : 0;
    const badges = [];
    if (s.stores > 1) badges.push(`<span class="chip chip-low">${icon('check')}Lowest of ${s.stores} stores</span>`);
    if (s.bestSeller && s.bestSeller.rank <= 100) badges.push(`<span class="chip chip-top">${icon('trophy')}#${s.bestSeller.rank} best seller</span>`);
    return `<li class="card" data-price="${s.price}" data-off="${off >= 5 ? off : 0}">
    <article class="card-in">
        <div class="card-pic">${s.image ? `<img src="${esc(s.image)}" alt="" width="300" height="300" loading="lazy" decoding="async" referrerpolicy="no-referrer">` : `<span class="nopic">${icon('tag')}</span>`}${off >= 5 ? `<span class="off"><span aria-hidden="true">-${off}%</span><span class="sr-only">${off}% off</span></span>` : ''}</div>
        <h3 class="card-t"><a class="card-link" href="${esc(href)}"${ext ? ' target="_blank" rel="sponsored noopener"' : ''}>${esc(s.title)}${ext ? NEW_TAB : ''}</a></h3>
        <p class="card-price"><span class="tag">${money(s.price)}</span>${off >= 5 ? ` <s class="was"><span class="sr-only">was </span>${money(s.was)}</s>` : ''}</p>
        ${badges.length ? `<p class="card-badges">${badges.join('')}</p>` : ''}
        <p class="card-meta"><span class="card-store">${esc(s.store)}</span></p>
        <a class="card-buy" href="${esc(s.url)}" target="_blank" rel="sponsored noopener">Get deal<span class="sr-only"> on ${esc(s.title)} at ${esc(s.store)}</span>${icon('out')}${NEW_TAB}</a>
    </article>
</li>`;
}
function liveCards(cat, q, live) {
    const seen = new Set(matches(cat, q).map(d => norm(d.title)));
    return (live || []).filter(s => !seen.has(norm(s.title))).map(liveCard).join('\n');
}

function searchPage(cat, q, live) {
    if (!q) return `<div class="wrap">
    ${breadcrumb([['Home', '/'], ['Search', '']])}
    <div class="sec-head"><div><h1 class="swipe">Search Every Store</h1><p class="sub">Type what you want in the search box above.</p></div></div>
    <h2 class="sr-only">Popular searches</h2>
    <ul class="pop-q" role="list">${['AirPods', 'Air fryer', 'Stanley', 'Ninja', 'LEGO', 'Laptop', 'Vacuum', 'Kindle', 'Instant Pot', 'Ring doorbell', 'Sweatpants', 'iPhone case'].map(t => `<li><a class="cchip" href="/search?q=${encodeURIComponent(t)}">${esc(t)}</a></li>`).join('')}</ul>
</div>`;
    const found = matches(cat, q);
    const opt = (v, t) => `<option value="${esc(v)}">${esc(t)}</option>`;
    return `<div class="wrap">
    ${breadcrumb([['Home', '/'], ['Search', '']])}
    <div class="sec-head sr-head"><div><h1 class="swipe">Results for “${esc(q)}”</h1><p class="sub">Today’s deals and live prices from Amazon, Walmart, Best Buy, Target and more.</p></div></div>
    <form class="fbar" id="srbar" role="search" aria-label="Filter results" onsubmit="return false">
        <label class="fsel"><span class="sr-only">Store</span><select id="srstore"><option value="">All stores</option></select></label>
        <label class="fsel"><span class="sr-only">Discount</span><select id="sroff"><option value="0">Any discount</option>${opt('1', 'On sale')}${opt('20', '20% off or more')}${opt('40', '40% off or more')}${opt('60', '60% off or more')}</select></label>
        <label class="fsel"><span class="sr-only">Price</span><select id="srprice"><option value="0">Any price</option>${opt('10', 'Under $10')}${opt('25', 'Under $25')}${opt('50', 'Under $50')}${opt('100', 'Under $100')}${opt('250', 'Under $250')}</select></label>
        <label class="fsel"><span class="sr-only">Sort</span><select id="srsort">${opt('best', 'Sort: Best match')}${opt('off', 'Sort: Biggest % off')}${opt('low', 'Sort: Price, low to high')}${opt('high', 'Sort: Price, high to low')}</select></label>
        <button type="button" class="linkbtn" id="srclear" hidden>Clear filters</button>
    </form>
    <h2 class="sr-only">Results</h2>
    ${live ? '' : '<p class="sr-only" id="srwait">Loading more results from stores…</p>'}
    <ul class="grid grid-open" id="srgrid" role="list" data-q="${esc(q)}"${live ? '' : ' data-pending'}>
${found.slice(0, 60).map((d, i) => card(d, { eager: i < 6 })).join('\n')}
${live ? liveCards(cat, q, live) : '<li class="card sk-card" aria-hidden="true"><div></div><span></span><span></span></li>'.repeat(10)}
    </ul>
    <div class="empty" id="srempty" hidden>
        <span class="empty-art">${anim('find')}</span>
        <h2>No results match</h2>
        <p>Try fewer filters or a shorter search.</p>
        <div class="empty-btns"><button type="button" class="btn btn-y" id="sremptyclear">Clear filters</button></div>
    </div>
    <p class="disclose">Prices and availability can change; the price on the store’s site at the time of purchase applies. Some links are paid links.</p>
</div>`;
}

function savedPage() {
    return `<div class="wrap">
    ${breadcrumb([['Home', '/'], ['Saved deals', '']])}
    <section class="title-panel">
        <div class="tp-txt"><h1 class="tp-h">Saved Deals</h1><p class="tp-sub">Tap the heart on any deal to keep it here. Saved in this browser only.</p></div>
    </section>
    <h2 class="sr-only">Your saved deals</h2>
    <p id="savedn"></p>
    <ul class="grid grid-open" id="savedgrid" role="list"></ul>
    <div class="empty" id="savedempty" hidden>
        <span class="empty-art">${anim('box')}</span>
        <h2>Nothing saved yet</h2>
        <p>Tap the heart on a deal to save it for later.</p>
        <div class="empty-btns"><a class="btn btn-y" href="/top-deals">See top deals</a></div>
    </div>
    <p class="disclose" id="savedgone" hidden>Some saved deals have ended and aren’t shown.</p>
</div>`;
}

function notFoundPage() {
    return `<div class="wrap"><div class="empty empty-404">
        <span class="empty-art">${anim('find')}</span>
        <h1>Page not found</h1>
        <p>That page doesn’t exist, but today’s deals do.</p>
        <div class="empty-btns"><a class="btn btn-y" href="/deals">See today’s deals</a><a class="btn btn-outline" href="/">Home</a></div>
    </div></div>`;
}

function noDealsPage() {
    return `<div class="wrap"><div class="empty empty-404">
        <span class="empty-art">${anim('cart')}</span>
        <h1>Today’s deals are on the way</h1>
        <p>We’re refreshing prices. Check back in a few minutes.</p>
        <div class="empty-btns"><a class="btn btn-y" href="https://www.amazon.com/shop/jeffrossen" target="_blank" rel="sponsored noopener">Shop Jeff’s Amazon picks${NEW_TAB}</a></div>
    </div></div>`;
}

// Compact list for the browser: search suggestions and the Saved page.
function lite(cat) {
    return cat.deals.map(d => ({
        i: d.id, t: d.title, p: d.price, w: d.was, o: d.off, s: d.store, ss: d.storeSlug, c: d.catSlug,
        img: d.image, u: d.url, r: d.rank, e: d.endsAt, l: d.lowestElsewhere ? 1 : 0, lp: d.listPrice ? 1 : 0, a: d.checkedAt,
    }));
}

module.exports = { ASSET, layout, home, listPage, dealPage, productPage, searchPage, liveCards, savedPage, notFoundPage, noDealsPage, lite, card, PRESETS, matches, esc, asOf, endsIn };
