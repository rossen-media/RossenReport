// Shared on every page: header search suggestions, menus, saved deals (hearts),
// sale countdowns, rail arrows, scroll reveals, back-to-top and toasts.
(function () {
    'use strict';
    var RM = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var $ = function (s, r) { return (r || document).querySelector(s); };
    var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
    var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
    var money = function (n) { return '$' + Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
    var ICON = function (id) { return '<svg class="i" aria-hidden="true" focusable="false"><use href="/assets/rr-icons.svg#' + id + '"/></svg>'; };

    // Header height drives sticky offsets.
    var hdr = $('#hdr');
    function setHdr() { if (hdr) document.documentElement.style.setProperty('--hdr', hdr.offsetHeight + 'px'); }
    setHdr();
    window.addEventListener('resize', setHdr);

    // ── STATUS ANNOUNCEMENTS (one polite region, #rr-status, in the page from the start) ──
    var statusT;
    // A page prerendered on hover runs before anyone sees it: hold timed things until it shows.
    function whenShown(f) { if (document.prerendering) document.addEventListener('prerenderingchange', f, { once: true }); else f(); }
    function announce(msg, delay) {
        if (document.prerendering) return whenShown(function () { announce(msg, delay); });
        var s = $('#rr-status'); if (!s) return;
        clearTimeout(statusT);
        statusT = setTimeout(function () { s.textContent = ''; setTimeout(function () { s.textContent = msg; }, 50); }, delay || 0);
    }

    // ── TOASTS ── (visual; the text is announced through #rr-status). Stay 6s, paused while hovered or focused.
    function toast(html, said) {
        var box = $('#toasts'); if (!box) return;
        var t = document.createElement('div');
        t.className = 'toast'; t.innerHTML = html;
        box.appendChild(t);
        announce(said || t.textContent);
        var timer, held = false;
        function arm() { clearTimeout(timer); timer = setTimeout(function () { if (held) return; t.classList.add('out'); setTimeout(function () { t.remove(); }, 320); }, 6000); }
        t.addEventListener('mouseenter', function () { held = true; });
        t.addEventListener('mouseleave', function () { held = false; arm(); });
        t.addEventListener('focusin', function () { held = true; });
        t.addEventListener('focusout', function () { held = false; arm(); });
        arm();
    }

    // ── CATALOG (lazy) ──
    var catalogP = null;
    function catalog() {
        if (!catalogP) catalogP = fetch('/api/catalog').then(function (r) { return r.json(); }).catch(function () { catalogP = null; return { deals: [] }; });
        return catalogP;
    }

    // ── SAVED DEALS ──
    var KEY = 'rr_saved_v1';
    function readSaved() { try { var v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; } }
    function writeSaved(v) { try { localStorage.setItem(KEY, JSON.stringify(v.slice(0, 200))); } catch (e) { } }
    function syncSaved(bump) {
        var s = readSaved();
        $$('[data-heart]').forEach(function (b) {
            var on = s.indexOf(b.getAttribute('data-heart')) >= 0;
            b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        $$('[data-saved-count]').forEach(function (n) {
            n.textContent = s.length; n.hidden = !s.length;
            if (bump && !RM) { n.classList.remove('bump'); void n.offsetWidth; n.classList.add('bump'); }
        });
    }
    document.addEventListener('click', function (e) {
        var b = e.target.closest('[data-heart]'); if (!b) return;
        e.preventDefault();
        var id = b.getAttribute('data-heart'), s = readSaved(), i = s.indexOf(id);
        if (i >= 0) s.splice(i, 1); else s.unshift(id);
        writeSaved(s);
        b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop');
        syncSaved(i < 0);
        toast(i < 0 ? ICON('heart') + 'Saved. <a href="/saved">See saved deals</a>' : 'Removed from saved deals', i < 0 ? 'Saved' : 'Removed from saved deals');
        document.dispatchEvent(new CustomEvent('rr:saved', { detail: { id: id, btn: b } }));
    });
    window.addEventListener('storage', function (e) { if (e.key === KEY) syncSaved(); });
    syncSaved();

    // ── SALE COUNTDOWNS ──
    function endsIn(iso) {
        var ms = Date.parse(iso) - Date.now();
        if (!(ms > 0)) return 'Sale ended';
        var h = Math.floor(ms / 3.6e6), m = Math.floor((ms % 3.6e6) / 6e4);
        if (h >= 48) return 'Ends in ' + Math.floor(h / 24) + ' days';
        if (h >= 1) return 'Ends in ' + h + 'h ' + m + 'm';
        return 'Ends in ' + Math.max(1, m) + 'm';
    }
    // Promo tile animations. Only the big main tile loops; the others play once
    // when they first scroll into view, then hold still, and replay on hover or
    // keyboard focus. Off for reduced motion; a Pause button (WCAG 2.2.2) stops
    // the loop and is remembered.
    (function () {
        var vids = $$('video.tile-bg'), btn = document.getElementById('animToggle');
        if (!vids.length) return;
        var KEY = 'rr-anim-paused', paused = false, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
        try { paused = localStorage.getItem(KEY) === '1'; } catch (e) {}
        if (still) paused = true;
        var loopV = vids.filter(function (v) { return v.closest('.tile-hero'); })[0];
        var visible = new Set(), played = new Set();
        function go(v) { var p = v.play(); if (p && p.catch) p.catch(function () {}); }
        function sync() {
            var hold = document.documentElement.classList.contains('sg-open');
            if (hold) vids.forEach(function (v) { v.pause(); });
            if (loopV) { if (paused || hold || !visible.has(loopV)) loopV.pause(); else go(loopV); }
            if (btn) btn.textContent = paused ? 'Play animations' : 'Pause animations';
        }
        vids.forEach(function (v) {
            v.removeAttribute('autoplay');
            if (v === loopV) return;
            v.loop = false;
            var tile = v.closest('.tile');
            function replay() { if (!paused) { v.currentTime = 0; go(v); } }
            tile.addEventListener('mouseenter', replay);
            tile.addEventListener('focus', replay);
        });
        if ('IntersectionObserver' in window) {
            var io = new IntersectionObserver(function (es) {
                es.forEach(function (e) {
                    var v = e.target;
                    if (e.isIntersecting) visible.add(v); else visible.delete(v);
                    if (v !== loopV && e.isIntersecting && !played.has(v) && !paused) { played.add(v); go(v); }
                });
                sync();
            }, { threshold: 0.5 });
            vids.forEach(function (v) { io.observe(v); });
        } else vids.forEach(function (v) { visible.add(v); });
        document.addEventListener('rr:sg', sync);
        if (btn) {
            btn.hidden = !loopV || still;
            btn.addEventListener('click', function () {
                paused = !paused;
                try { localStorage.setItem(KEY, paused ? '1' : '0'); } catch (e) {}
                if (paused) vids.forEach(function (v) { v.pause(); });
                sync();
            });
        }
        sync();
    })();

    // "Get the app" pop-up: shown once, after a short look around, and not
    // again for two weeks after it's closed. Never on top of another dialog.
    (function () {
        var dlg = document.getElementById('appPop');
        if (!dlg || typeof dlg.showModal !== 'function') return;
        var KEY = 'rr-app-pop', WAIT = 14 * 864e5, last = 0;
        try { last = +localStorage.getItem(KEY) || 0; } catch (e) {}
        if (Date.now() - last < WAIT) return;
        var opener = null;
        function close() { dlg.close(); }
        dlg.addEventListener('close', function () {
            try { localStorage.setItem(KEY, String(Date.now())); } catch (e) {}
            if (opener && document.contains(opener)) opener.focus();
        });
        dlg.addEventListener('click', function (e) {
            if (e.target === dlg) return close();
            var c = e.target.closest('[data-close]');
            if (c) close();
        });
        function show() {
            var a = document.activeElement; if (a && a.matches('input, textarea, select, [contenteditable]')) return;
            if (dlg.open || document.querySelector('dialog[open]')) return;
            opener = document.activeElement;
            dlg.showModal();
            var later = dlg.querySelector('.ap-later');
            if (later) later.focus();
        }
        var shown = false;
        function maybe() { if (!shown) { shown = true; show(); } }
        whenShown(function () { setTimeout(maybe, 9000); });
        window.addEventListener('scroll', function onS() {
            if (window.scrollY > window.innerHeight * 1.2) { window.removeEventListener('scroll', onS); setTimeout(maybe, 600); }
        }, { passive: true });
    })();
    function tick() { $$('[data-ends] > span:last-child').forEach(function (s) { var p = s.parentNode; if (p.hasAttribute('data-ends')) s.textContent = endsIn(p.getAttribute('data-ends')); }); }
    tick(); setInterval(tick, 30000);

    // ── MENUS (More Stores, Categories) ──
    var openDd = null;
    function closeDd(focus) {
        if (!openDd) return;
        openDd.btn.setAttribute('aria-expanded', 'false'); openDd.panel.hidden = true;
        if (focus) openDd.btn.focus();
        openDd = null;
    }
    $$('.dd-btn').forEach(function (btn) {
        var panel = document.getElementById(btn.getAttribute('aria-controls'));
        btn.addEventListener('click', function (e) {
            e.stopPropagation();
            if (openDd && openDd.btn === btn) return closeDd();
            closeDd();
            var r = btn.getBoundingClientRect();
            panel.hidden = false;
            var w = panel.offsetWidth;
            panel.style.top = (r.bottom + 6) + 'px';
            panel.style.left = Math.max(12, Math.min(r.left, window.innerWidth - w - 12)) + 'px';
            btn.setAttribute('aria-expanded', 'true');
            openDd = { btn: btn, panel: panel };
            var first = panel.querySelector('a'); if (first) first.focus();
        });
    });
    document.addEventListener('click', function (e) { if (openDd && !openDd.panel.contains(e.target)) closeDd(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && openDd) closeDd(true); });
    window.addEventListener('scroll', function () { if (openDd) closeDd(); }, { passive: true });
    $$('.dd-panel').forEach(function (p) {
        p.addEventListener('keydown', function (e) {
            if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
            var links = $$('a', p), i = links.indexOf(document.activeElement);
            e.preventDefault();
            links[(i + (e.key === 'ArrowDown' ? 1 : links.length - 1)) % links.length].focus();
        });
        p.addEventListener('focusout', function (e) { if (openDd && !p.contains(e.relatedTarget) && e.relatedTarget !== openDd.btn) closeDd(); });
    });
    $$('.dd-btn').forEach(function (btn) {
        btn.addEventListener('focusout', function (e) { if (openDd && openDd.btn === btn && e.relatedTarget && !openDd.panel.contains(e.relatedTarget)) closeDd(); });
    });

    // ── HEADER SEARCH SUGGESTIONS ──
    var input = $('#hq'), pop = $('#hq-pop'), list = $('#hq-list');
    if (input && pop) {
        var items = [], active = -1, timer;
        var norm = function (s) { return String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); };
        var mark = function (t, q) {
            var i = norm(t).indexOf(norm(q.split(/\s+/)[0] || ''));
            if (i < 0 || !q) return esc(t);
            var n = (q.split(/\s+/)[0] || '').length;
            return esc(t.slice(0, i)) + '<mark>' + esc(t.slice(i, i + n)) + '</mark>' + esc(t.slice(i + n));
        };
        function close() { pop.hidden = true; document.documentElement.classList.remove('sg-open'); document.dispatchEvent(new Event('rr:sg')); input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); active = -1; }
        function render(q, data) {
            active = -1; input.removeAttribute('aria-activedescendant');
            var terms = norm(q).split(/\s+/).filter(Boolean);
            var deals = (data.deals || []).filter(function (d) { var t = norm(d.t + ' ' + d.s); return terms.every(function (x) { return t.indexOf(x) >= 0; }); }).slice(0, 6);
            var html = '', n = 0;
            items = [];
            // Options hold no links (an option's content is presentational); a click or Enter goes to data-href.
            var add = function (href, inner) { var id = 'sg' + (n++); items.push({ id: id, href: href }); return '<li class="sg" role="option" id="' + id + '" aria-selected="false" data-href="' + esc(href) + '">' + inner + '</li>'; };
            html += add('/search?q=' + encodeURIComponent(q), '<span class="sg-ico">' + ICON('search') + '</span><span class="sg-t">Search every store for “<strong>' + esc(q) + '</strong>”</span>');
            if (deals.length) {
                html += '<li class="sg-h" role="presentation">Deals on sale now</li>';
                deals.forEach(function (d) {
                    html += add('/deal/' + encodeURIComponent(d.i), (d.img ? '<img src="' + esc(d.img) + '" alt="" referrerpolicy="no-referrer">' : '<span class="sg-ico">' + ICON('tag') + '</span>') +
                        '<span class="sg-t">' + mark(d.t, q) + '</span><span class="sg-p">' + money(d.p) + '</span>');
                });
            }
            if (list.__html !== html) { list.innerHTML = html; list.__html = html; }
            pop.hidden = false; document.documentElement.classList.add('sg-open'); document.dispatchEvent(new Event('rr:sg')); input.setAttribute('aria-expanded', 'true');
            announce(deals.length ? deals.length + ' deal suggestion' + (deals.length === 1 ? '' : 's') + '. Use up and down arrows to choose.' : 'No deal suggestions. Press Enter to search every store.', 400);
        }
        list.addEventListener('click', function (e) { var o = e.target.closest('[data-href]'); if (o) location.href = o.getAttribute('data-href'); });
        list.addEventListener('mousedown', function (e) { e.preventDefault(); });
        function move(d) {
            if (!items.length) return;
            active = (active + d + items.length) % items.length;
            $$('[role="option"]', list).forEach(function (o, i) { o.setAttribute('aria-selected', i === active ? 'true' : 'false'); if (i === active) o.scrollIntoView({ block: 'nearest' }); });
            input.setAttribute('aria-activedescendant', items[active].id);
        }
        input.addEventListener('input', function () {
            clearTimeout(timer);
            var q = input.value.trim();
            if (q.length < 2) return close();
            timer = setTimeout(function () { catalog().then(function (d) { if (input.value.trim() === q) render(q, d); }); }, 120);
        });
        input.addEventListener('focus', function () { catalog(); });
        input.addEventListener('keydown', function (e) {
            if (pop.hidden) {
                // Escape on a closed box clears it; Down reopens suggestions for the current text.
                if (e.key === 'Escape' && input.value) { e.preventDefault(); input.value = ''; }
                else if (e.key === 'ArrowDown' && input.value.trim().length >= 2) { e.preventDefault(); input.dispatchEvent(new Event('input')); }
                return;
            }
            if (e.key === 'ArrowDown') { e.preventDefault(); move(1); }
            else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
            else if (e.key === 'Escape') { e.preventDefault(); close(); }
            else if (e.key === 'Tab') { close(); }
            else if (e.key === 'Enter' && active >= 0) { e.preventDefault(); location.href = items[active].href; }
        });
        input.addEventListener('blur', function () { close(); });
        document.addEventListener('click', function (e) { if (!e.target.closest('.hsearch')) close(); });
        input.form.addEventListener('submit', function (e) { if (!input.value.trim()) { e.preventDefault(); input.focus(); } });
    }

    // ── RAIL ARROWS ──
    function railState(r) {
        var btns = $$('[data-rail="' + r.id + '"]');
        btns.forEach(function (b) {
            var back = b.getAttribute('data-dir') === '-1';
            var off = back ? r.scrollLeft < 4 : r.scrollLeft + r.clientWidth > r.scrollWidth - 4;
            // A focused arrow that becomes disabled would drop focus to <body>; hand it to the other arrow.
            if (off && document.activeElement === b) { var other = btns.filter(function (x) { return x !== b; })[0]; if (other) { other.disabled = false; other.focus(); } }
            b.disabled = off;
        });
    }
    $$('.rail').forEach(function (r) { r.addEventListener('scroll', function () { railState(r); }, { passive: true }); railState(r); });
    window.addEventListener('resize', function () { $$('.rail').forEach(railState); });
    document.addEventListener('click', function (e) {
        var b = e.target.closest('[data-rail]'); if (!b) return;
        var r = document.getElementById(b.getAttribute('data-rail')); if (!r) return;
        r.scrollBy({ left: Number(b.getAttribute('data-dir')) * r.clientWidth * 0.9, behavior: RM ? 'auto' : 'smooth' });
    });

    // ── SCROLL REVEALS + HEADLINE SWIPES + ILLUSTRATIONS PLAY IN VIEW ──
    if ('IntersectionObserver' in window) {
        var io = new IntersectionObserver(function (es) {
            es.forEach(function (e) {
                if (e.target.classList.contains('anim')) { e.target.classList.toggle('play', e.isIntersecting); return; }
                if (e.isIntersecting) { e.target.classList.add('on'); io.unobserve(e.target); }
            });
        }, { rootMargin: '0px 0px -8% 0px' });
        $$('.reveal, .swipe, .anim').forEach(function (el) { io.observe(el); });
        window.rrObserve = function (el) { io.observe(el); };
        // Keyboard focus landing in a not-yet-revealed section shows it at once.
        document.addEventListener('focusin', function (e) { var r = e.target.closest && e.target.closest('.reveal'); if (r) r.classList.add('on'); });
    } else {
        $$('.reveal, .swipe').forEach(function (el) { el.classList.add('on'); });
        $$('.anim').forEach(function (el) { el.classList.add('play'); });
    }

    // ── BACK TO TOP ──
    var top = $('#totop');
    if (top) {
        window.addEventListener('scroll', function () { top.hidden = window.scrollY < 900; }, { passive: true });
        top.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: RM ? 'auto' : 'smooth' }); var m = $('#main'); if (m) m.focus({ preventScroll: true }); });
    }

    window.RR = { $: $, $$: $$, esc: esc, money: money, icon: ICON, toast: toast, announce: announce, catalog: catalog, readSaved: readSaved, syncSaved: syncSaved, endsIn: endsIn, RM: RM };
})();
