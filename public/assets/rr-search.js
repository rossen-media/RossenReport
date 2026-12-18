// Search page: live results from every store (Amazon, Walmart, Best Buy, Sovrn
// stores) through the site's /api/search, shown under today's matching deals.
(function () {
    'use strict';
    var R = window.RR, $ = R.$, esc = R.esc, money = R.money, icon = R.icon;
    var sec = $('#live'); if (!sec) return;
    var q = sec.getAttribute('data-q'), grid = $('#livegrid'), sub = $('#livesub');
    function done(msg) { grid.setAttribute('aria-busy', 'false'); sub.textContent = msg; R.announce(msg); var a = $('#liveart'); if (a) a.classList.add('done'); }
    fetch('/api/search?q=' + encodeURIComponent(q)).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (b) {
        var res = b.results || [];
        if (!res.length) { grid.innerHTML = ''; return done('No store had a match. Try a shorter search.'); }
        grid.innerHTML = res.map(function (s, i) {
            var t = '&t=' + encodeURIComponent(s.title.slice(0, 120));
            var href = s.upc ? '/product?upc=' + s.upc + t : s.asin ? '/product?asin=' + s.asin + t : s.url;
            var ext = !(s.upc || s.asin);
            var off = s.was ? Math.round((1 - s.price / s.was) * 100) : 0;
            return '<li class="card enter" style="animation-delay:' + Math.min(i, 12) * 30 + 'ms"><article class="card-in">' +
                '<div class="card-pic">' + (s.image ? '<img src="' + esc(s.image) + '" alt="" loading="lazy" referrerpolicy="no-referrer">' : '<span class="nopic">' + icon('tag') + '</span>') + (off >= 5 ? '<span class="off">-' + off + '%</span>' : '') + '</div>' +
                '<h3 class="card-t"><a class="card-link" href="' + esc(href) + '"' + (ext ? ' target="_blank" rel="sponsored noopener"' : '') + '>' + esc(s.title) + (ext ? '<span class="sr-only"> (opens in a new tab)</span>' : '') + '</a></h3>' +
                '<p class="card-price"><span class="tag">' + money(s.price) + '</span>' + (s.was ? ' <s class="was"><span class="sr-only">was </span>' + money(s.was) + '</s>' : '') + '</p>' +
                '<p class="card-badges">' + (s.stores > 1 ? '<span class="chip chip-low">' + icon('check') + 'Lowest of ' + s.stores + ' stores</span>' : '') + (s.bestSeller ? '<span class="chip chip-top">#' + s.bestSeller.rank + ' best seller</span>' : '') + '</p>' +
                '<p class="card-meta"><span class="card-store">' + esc(s.store) + '</span><span class="live">Live price</span></p>' +
                '<a class="card-buy" href="' + esc(s.url) + '" target="_blank" rel="sponsored noopener">Get deal<span class="sr-only"> on ' + esc(s.title) + ' at ' + esc(s.store) + ' (opens in a new tab)</span>' + icon('out') + '</a>' +
                '</article></li>';
        }).join('');
        done(res.length + ' item' + (res.length === 1 ? '' : 's') + ' at live prices. Tap one to compare every store.');
    }).catch(function () {
        grid.innerHTML = '';
        done('We couldn’t reach the stores right now. Try again in a minute.');
    });
})();
