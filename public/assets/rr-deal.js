// Deal and product pages: live price comparison at every store, photo gallery,
// highlights, related items, share, and the "you save" count-up.
(function () {
    'use strict';
    var R = window.RR, $ = R.$, esc = R.esc, money = R.money, icon = R.icon;
    var deal = $('#deal'); if (!deal) return;
    var upc = deal.getAttribute('data-upc'), asin = deal.getAttribute('data-asin');
    var live = deal.hasAttribute('data-live');
    var ourPrice = Number(deal.getAttribute('data-price')) || 0;
    var ourStore = deal.getAttribute('data-store') || '';

    // Share: the phone's share sheet, else copy the link.
    var share = $('#share');
    if (share) share.addEventListener('click', function () {
        var data = { title: document.title, url: location.href.split('?')[0] };
        if (navigator.share) navigator.share(data).catch(function () { });
        else if (navigator.clipboard) navigator.clipboard.writeText(data.url).then(function () { R.toast(icon('check') + 'Link copied'); });
    });

    // Count up the dollars saved.
    var cu = document.querySelector('[data-countup]');
    if (cu && !R.RM && 'IntersectionObserver' in window) {
        var target = Number(cu.getAttribute('data-countup'));
        var io = new IntersectionObserver(function (es) {
            if (!es[0].isIntersecting) return; io.disconnect();
            var t0 = performance.now();
            (function f(t) { var p = Math.min(1, (t - t0) / 900); cu.textContent = money(target * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(f); })(t0);
        });
        io.observe(cu);
    }

    // Gallery.
    function gallery(photos, title) {
        var main = $('#galimg'), thumbs = $('#galthumbs');
        if (!main) return;
        if (live && photos.length) { main.src = photos[0]; main.alt = title || ''; main.hidden = false; main.parentNode.classList.remove('sk-box'); }
        var list = photos.slice();
        if (!live && main.src && list.indexOf(main.src) < 0) list.unshift(main.src);
        if (list.length < 2) return;
        thumbs.innerHTML = list.slice(0, 8).map(function (u, i) {
            return '<li><button type="button" aria-current="' + (i === 0) + '" data-src="' + esc(u) + '"><img src="' + esc(u) + '" alt="" loading="lazy" referrerpolicy="no-referrer"><span class="sr-only">Photo ' + (i + 1) + ' of ' + Math.min(8, list.length) + '</span></button></li>';
        }).join('');
        thumbs.hidden = false;
        var shown = list.slice(0, 8), at = 0, box = main.parentNode;
        function go(i) {
            at = (i + shown.length) % shown.length;
            main.src = shown[at];
            main.style.animation = 'none'; void main.offsetWidth; main.style.animation = '';
            Array.prototype.forEach.call(thumbs.querySelectorAll('button'), function (x, k) { x.setAttribute('aria-current', k === at ? 'true' : 'false'); });
            label(at);
        }
        thumbs.addEventListener('click', function (e) {
            var b = e.target.closest('button'); if (!b) return;
            go(Array.prototype.indexOf.call(thumbs.querySelectorAll('button'), b));
        });
        // Arrows, a photo counter, and swipe on phones.
        box.insertAdjacentHTML('beforeend', '<button type="button" class="gal-nav gal-prev" aria-label="Previous photo">' + icon('left') + '</button>' +
            '<button type="button" class="gal-nav gal-next" aria-label="Next photo">' + icon('right') + '</button><span class="gal-count" aria-live="polite" aria-atomic="true"></span>');
        var count = box.querySelector('.gal-count');
        function label(i) { count.innerHTML = '<span aria-hidden="true">' + (i + 1) + ' / ' + shown.length + '</span><span class="sr-only">Photo ' + (i + 1) + ' of ' + shown.length + '</span>'; }
        count.innerHTML = '<span aria-hidden="true">1 / ' + shown.length + '</span>';
        box.querySelector('.gal-prev').addEventListener('click', function () { go(at - 1); });
        box.querySelector('.gal-next').addEventListener('click', function () { go(at + 1); });
        var x0 = null;
        box.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
        box.addEventListener('touchend', function (e) {
            if (x0 === null) return;
            var dx = e.changedTouches[0].clientX - x0; x0 = null;
            if (Math.abs(dx) > 40) go(at + (dx < 0 ? 1 : -1));
        });
    }

    function age(iso) {
        var m = Math.round((Date.now() - Date.parse(iso)) / 6e4);
        if (!(m >= 0)) return '';
        return m < 2 ? 'checked just now' : m < 60 ? 'checked ' + m + ' min ago' : m < 1440 ? 'checked ' + Math.round(m / 60) + 'h ago' : '';
    }

    function compare(b) {
        var body = $('#cmpbody'), listEl = $('#cmplist');
        body.setAttribute('aria-busy', 'false');
        var offers = (b.offers || []).slice();
        if (!live) {
            // Our deal's own store may be missing or stale in the live check; the feed price is what the card showed.
            var mine = offers.filter(function (o) { return o.store === ourStore; })[0];
            if (!mine) offers.push({ store: ourStore, price: ourPrice, url: deal.getAttribute('data-url'), mine: true });
            offers.sort(function (a, c) { return a.price - c.price; });
        }
        if (!offers.length) {
            listEl.innerHTML = '<li class="cmp-row"><span class="cmp-note">No other store has this item in stock right now.</span></li>';
            return;
        }
        var best = offers[0].price;
        listEl.innerHTML = offers.map(function (o, i) {
            var meta = [];
            if (o.inStock === false) meta.push('Out of stock');
            if (o.rating) meta.push('★ ' + o.rating.toFixed(1) + (o.reviews ? ' (' + Number(o.reviews).toLocaleString('en-US') + ')' : ''));
            if (o.bestSeller) meta.push('#' + o.bestSeller.rank + ' best seller');
            if (o.updated) { var a = age(o.updated); if (a) meta.push(a); }
            return '<li class="cmp-row' + (o.price === best ? ' best' : '') + '" style="animation-delay:' + (i * 60) + 'ms">' +
                '<span class="cmp-store">' + esc(o.store) + (o.price === best ? '<span class="cmp-best">Lowest</span>' : '') + (meta.length ? '<small>' + esc(meta.join(' · ')) + '</small>' : '') + '</span>' +
                '<span class="cmp-price">' + money(o.price) + '</span>' +
                '<a class="cmp-go" href="' + esc(o.url) + '" target="_blank" rel="sponsored noopener">Go<span class="sr-only"> to ' + esc(o.store) + ', ' + money(o.price) + ' (opens in a new tab)</span>' + icon('out') + '</a></li>';
        }).join('');
        var h = $('#highlights');
        if (b.highlights && b.highlights.length) {
            h.querySelector('ul').innerHTML = b.highlights.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('');
            h.hidden = false;
        }
        if (live) {
            $('#ptitle').textContent = b.title || 'Product';
            $('#pbrand').textContent = b.brand || '';
            $('#pprice').textContent = money(best);
            $('#pstores').textContent = offers.length === 1 ? 'Sold at ' + offers[0].store : 'Lowest of ' + offers.length + ' stores: ' + offers[0].store;
            var buy = $('#pbuy'); buy.href = offers[0].url; buy.hidden = false;
            buy.firstChild.textContent = 'Get Best Price at ' + offers[0].store;
            $('#pasof').textContent = 'Prices checked just now. The price on the store’s site at the time of purchase applies. Paid links.';
            if (b.title) document.title = b.title.slice(0, 80) + ' | Rossen Reports';
        }
        R.announce('Prices checked at ' + offers.length + ' store' + (offers.length === 1 ? '' : 's') + '. Lowest: ' + money(best) + ' at ' + offers[0].store + '.');
        gallery(b.photos || [], b.title);
        related(b.similar || []);
    }

    function related(items) {
        var sec = $('#alsosec'), ul = $('#also');
        if (!sec || !items.length) return;
        ul.innerHTML = items.map(function (s) {
            var t = '&t=' + encodeURIComponent(s.title.slice(0, 120));
            var href = s.upc ? '/product?upc=' + s.upc + t : s.asin ? '/product?asin=' + s.asin + t : s.url;
            var ext = !(s.upc || s.asin);
            var off = s.was ? Math.round((1 - s.price / s.was) * 100) : 0;
            var chips = (s.stores > 1 ? '<span class="chip chip-low">' + icon('check') + 'Lowest of ' + s.stores + ' stores</span>' : '') +
                (s.bestSeller && s.bestSeller.rank <= 100 ? '<span class="chip chip-top">' + icon('trophy') + '#' + s.bestSeller.rank + ' best seller</span>' : '');
            return '<li class="card"><article class="card-in">' +
                '<div class="card-pic">' + (s.image ? '<img src="' + esc(s.image) + '" alt="" loading="lazy" referrerpolicy="no-referrer">' : '<span class="nopic">' + icon('tag') + '</span>') +
                (off >= 5 ? '<span class="off"><span aria-hidden="true">-' + off + '%</span><span class="sr-only">' + off + '% off</span></span>' : '') + '</div>' +
                '<h3 class="card-t"><a class="card-link" href="' + esc(href) + '"' + (ext ? ' target="_blank" rel="sponsored noopener"' : '') + '>' + esc(s.title) + (ext ? '<span class="sr-only"> (opens in a new tab)</span>' : '') + '</a></h3>' +
                '<p class="card-price"><span class="tag">' + money(s.price) + '</span>' + (off >= 5 ? ' <s class="was"><span class="sr-only">was </span>' + money(s.was) + '</s>' : '') + '</p>' +
                (chips ? '<p class="card-badges">' + chips + '</p>' : '') +
                '<p class="card-meta"><span class="card-store">' + esc(s.store) + '</span></p>' +
                '<a class="card-buy" href="' + esc(s.url) + '" target="_blank" rel="sponsored noopener">Get deal<span class="sr-only"> on ' + esc(s.title) + ' at ' + esc(s.store) + ' (opens in a new tab)</span>' + icon('out') + '</a>' +
                '</article></li>';
        }).join('');
        sec.hidden = false;
        if (window.rrObserve) Array.prototype.forEach.call(sec.querySelectorAll('.swipe'), window.rrObserve);
        ul.dispatchEvent(new Event('scroll'));
    }

    if (!upc && !asin) return;
    var q = upc ? 'upc=' + encodeURIComponent(upc) : 'asin=' + encodeURIComponent(asin);
    fetch('/api/compare?' + q).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(compare).catch(function () {
        $('#cmpbody').setAttribute('aria-busy', 'false');
        $('#cmplist').innerHTML = '<li class="cmp-row"><span class="cmp-note">We couldn’t check other stores right now. Try again in a minute.</span></li>';
        if (live) { $('#pstores').textContent = 'We couldn’t check prices right now.'; $('#pprice').textContent = '—'; }
    });
})();
