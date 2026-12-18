// List pages (/deals, stores, categories, Top Deals...): filters, sorts, search
// within the list, "Show more", and the URL kept in step so a filtered view can be shared.
(function () {
    'use strict';
    var R = window.RR, $ = R.$, $$ = R.$$;
    var grid = $('#grid'); if (!grid) return;
    var cards = $$('.card', grid);
    var PAGE = 48;
    var shown = PAGE;
    var preset = {};
    try { preset = JSON.parse(grid.getAttribute('data-preset') || '{}'); } catch (e) { }
    var el = { q: $('#fq'), store: $('#fstore'), off: $('#foff'), price: $('#fprice'), sort: $('#fsort'), top: $('#ttop'), ends: $('#tends'), low: $('#tlow') };
    var cat = 'all';
    var norm = function (s) { return String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); };
    var text = new Map(cards.map(function (c) { return [c, norm(c.querySelector('.card-t').textContent + ' ' + c.querySelector('.card-store').textContent)]; }));
    var num = function (c, k) { return Number(c.getAttribute('data-' + k)) || 0; };

    // Start from the page's preset, then the URL.
    var params = new URLSearchParams(location.search);
    var start = Object.assign({}, preset);
    ['q', 'cat', 'store', 'off', 'price', 'sort', 'top', 'ends', 'low'].forEach(function (k) { if (params.has(k)) start[k] = params.get(k); });
    function setSel(s, v) { if (v != null && $$('option', s).some(function (o) { return o.value === String(v); })) s.value = String(v); }
    if (start.q) el.q.value = start.q;
    setSel(el.store, start.store); setSel(el.off, start.off); setSel(el.price, start.price); setSel(el.sort, start.sort);
    if (start.cat) cat = start.cat;
    [['top', el.top], ['ends', el.ends], ['low', el.low]].forEach(function (p) { p[1].setAttribute('aria-pressed', start[p[0]] === '1' ? 'true' : 'false'); });
    // A store or category page hides the chooser that would contradict it.
    if (preset.store) el.store.closest('.fsel').hidden = true;
    if (preset.cat) { var cc = $('.cat-chips'); if (cc) cc.hidden = true; }
    // Category chips for categories with nothing in this view are hidden.
    function chips() {
        $$('.cchip[data-cat]').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-cat') === cat ? 'true' : 'false'); });
    }
    if (!preset.store) {
        var present = new Set(cards.map(function (c) { return c.getAttribute('data-cat'); }));
        $$('.cchip[data-cat]').forEach(function (b) { var v = b.getAttribute('data-cat'); if (v !== 'all' && !present.has(v)) b.hidden = true; });
    } else {
        var inStore = new Set(cards.filter(function (c) { return c.getAttribute('data-store') === preset.store; }).map(function (c) { return c.getAttribute('data-cat'); }));
        $$('.cchip[data-cat]').forEach(function (b) { var v = b.getAttribute('data-cat'); if (v !== 'all' && !inStore.has(v)) b.hidden = true; });
    }
    chips();

    var sorters = {
        rank: function (a, b) { return num(a, 'rank') - num(b, 'rank'); },
        off: function (a, b) { return num(b, 'off') - num(a, 'off') || num(a, 'rank') - num(b, 'rank'); },
        saved: function (a, b) { return num(b, 'saved') - num(a, 'saved') || num(a, 'rank') - num(b, 'rank'); },
        low: function (a, b) { return num(a, 'price') - num(b, 'price'); },
        high: function (a, b) { return num(b, 'price') - num(a, 'price'); },
        ends: function (a, b) { return (Date.parse(a.getAttribute('data-ends')) || 9e15) - (Date.parse(b.getAttribute('data-ends')) || 9e15); },
    };

    function state() {
        return {
            q: el.q.value.trim(), cat: cat, store: el.store.value, off: Number(el.off.value), price: Number(el.price.value), sort: el.sort.value,
            top: el.top.getAttribute('aria-pressed') === 'true', ends: el.ends.getAttribute('aria-pressed') === 'true', low: el.low.getAttribute('aria-pressed') === 'true',
        };
    }
    function isDefault(s) {
        var p = preset;
        return !s.q && s.cat === (p.cat || 'all') && s.store === (p.store || 'all') && s.off === Number(p.off || 0) && s.price === Number(p.price || 0) &&
            s.sort === (p.sort || 'rank') && s.top === (p.top === '1') && s.ends === (p.ends === '1') && s.low === (p.low === '1');
    }

    var matched = [];
    function apply(opts) {
        opts = opts || {};
        var s = state();
        var terms = norm(s.q).split(/\s+/).filter(Boolean);
        matched = cards.filter(function (c) {
            if (s.cat !== 'all' && c.getAttribute('data-cat') !== s.cat) return false;
            if (s.store !== 'all' && c.getAttribute('data-store') !== s.store) return false;
            if (s.off && num(c, 'off') < s.off) return false;
            if (s.price && num(c, 'price') > s.price) return false;
            if (s.top && num(c, 'rank') > 50) return false;
            if (s.ends && !c.hasAttribute('data-ends')) return false;
            if (s.low && !c.hasAttribute('data-low')) return false;
            if (terms.length) { var t = text.get(c); for (var i = 0; i < terms.length; i++) if (t.indexOf(terms[i]) < 0) return false; }
            return true;
        }).sort(sorters[s.sort] || sorters.rank);
        if (!opts.keep) shown = PAGE;
        var frag = document.createDocumentFragment();
        matched.forEach(function (c) { frag.appendChild(c); });
        cards.forEach(function (c) { if (matched.indexOf(c) < 0) frag.appendChild(c); });
        grid.appendChild(frag);
        var inView = new Set(matched.slice(0, shown));
        cards.forEach(function (c, i) {
            var on = inView.has(c);
            var was = !c.classList.contains('is-hidden');
            c.classList.toggle('is-hidden', !on);
            if (on && (!was || opts.animate) && !R.RM) { c.classList.remove('enter'); void c.offsetWidth; c.style.animationDelay = Math.min(matched.indexOf(c) % PAGE, 12) * 25 + 'ms'; c.classList.add('enter'); }
        });
        var n = matched.length;
        $('#fcount').textContent = n + ' deal' + (n === 1 ? '' : 's');
        if (opts.url !== false) R.announce(n ? n + ' deal' + (n === 1 ? '' : 's') + (n > shown ? ', showing ' + shown : '') : 'No deals match', 700);
        var more = $('#more');
        more.hidden = n <= shown;
        $('#moren').textContent = n > shown ? 'Showing ' + shown + ' of ' + n : '';
        $('#empty').hidden = n > 0;
        $('#emptysearch').href = '/search?q=' + encodeURIComponent(s.q || '');
        $('#fclear').hidden = isDefault(s);
        chips();
        if (opts.url !== false) {
            var u = new URLSearchParams();
            if (s.q) u.set('q', s.q);
            if (s.cat !== (preset.cat || 'all')) u.set('cat', s.cat);
            if (s.store !== (preset.store || 'all')) u.set('store', s.store);
            if (s.off !== Number(preset.off || 0)) u.set('off', s.off);
            if (s.price !== Number(preset.price || 0)) u.set('price', s.price);
            if (s.sort !== (preset.sort || 'rank')) u.set('sort', s.sort);
            ['top', 'ends', 'low'].forEach(function (k) { if (s[k] !== (preset[k] === '1')) u.set(k, s[k] ? '1' : '0'); });
            var qs = u.toString();
            history.replaceState(null, '', location.pathname + (qs ? '?' + qs : ''));
        }
    }

    var t;
    el.q.addEventListener('input', function () { clearTimeout(t); t = setTimeout(apply, 150); });
    [el.store, el.off, el.price, el.sort].forEach(function (s) { s.addEventListener('change', function () { apply({ animate: true }); }); });
    [el.top, el.ends, el.low].forEach(function (b) {
        b.addEventListener('click', function () { b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') === 'true' ? 'false' : 'true'); apply({ animate: true }); });
    });
    $$('.cchip[data-cat]').forEach(function (b) { b.addEventListener('click', function () { cat = b.getAttribute('data-cat'); apply({ animate: true }); }); });
    $('#more').addEventListener('click', function () {
        var first = matched[shown];
        shown += PAGE; apply({ keep: true });
        if (first) { var l = first.querySelector('.card-link'); if (l) l.focus({ preventScroll: true }); }
    });
    function clear() {
        el.q.value = ''; cat = preset.cat || 'all';
        el.store.value = preset.store || 'all'; el.off.value = preset.off || '0'; el.price.value = preset.price || '0'; el.sort.value = preset.sort || 'rank';
        el.top.setAttribute('aria-pressed', preset.top === '1' ? 'true' : 'false');
        el.ends.setAttribute('aria-pressed', preset.ends === '1' ? 'true' : 'false');
        el.low.setAttribute('aria-pressed', preset.low === '1' ? 'true' : 'false');
        apply({ animate: true });
    }
    $('#fclear').addEventListener('click', function () { clear(); el.q.focus(); });
    $('#emptyclear').addEventListener('click', function () { clear(); el.q.focus(); });
    apply({ url: false });
})();
