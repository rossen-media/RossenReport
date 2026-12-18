// Saved page: the deals hearted in this browser that are still on today's list.
(function () {
    'use strict';
    var R = window.RR, $ = R.$, esc = R.esc, money = R.money, icon = R.icon;
    var grid = $('#savedgrid'); if (!grid) return;
    function card(d) {
        var badges = (d.e ? '<span class="chip chip-ends" data-ends="' + esc(d.e) + '">' + icon('clock') + '<span>' + R.endsIn(d.e) + '</span></span>' : '') + (d.l ? '<span class="chip chip-low">' + icon('check') + 'Lowest price</span>' : '');
        return '<li class="card enter" data-id="' + esc(d.i) + '"><article class="card-in">' +
            '<div class="card-pic">' + (d.img ? '<img src="' + esc(d.img) + '" alt="" loading="lazy" referrerpolicy="no-referrer">' : '<span class="nopic">' + icon('tag') + '</span>') + '<span class="off">-' + d.o + '%</span></div>' +
            '<button class="heart" type="button" aria-pressed="true" data-heart="' + esc(d.i) + '">' + icon('heart') + '<span class="sr-only">Save ' + esc(d.t) + '</span></button>' +
            '<h3 class="card-t"><a class="card-link" href="/deal/' + encodeURIComponent(d.i) + '">' + esc(d.t) + '</a></h3>' +
            '<p class="card-price"><span class="tag">' + money(d.p) + '</span> <s class="was"><span class="sr-only">' + (d.lp ? 'list price' : 'was') + ' </span>' + money(d.w) + '</s></p>' +
            '<p class="card-badges">' + badges + '</p>' +
            '<p class="card-meta"><span class="card-store">' + esc(d.s) + '</span></p>' +
            '<a class="card-buy" href="' + esc(d.u) + '" target="_blank" rel="sponsored noopener">Get deal<span class="sr-only"> on ' + esc(d.t) + ' at ' + esc(d.s) + ' (opens in a new tab)</span>' + icon('out') + '</a>' +
            '</article></li>';
    }
    function render(after) {
        R.catalog().then(function (b) {
            var byId = {}; (b.deals || []).forEach(function (d) { byId[d.i] = d; });
            var ids = R.readSaved(), live = ids.filter(function (i) { return byId[i]; });
            grid.innerHTML = live.map(function (i) { return card(byId[i]); }).join('');
            $('#savedn').textContent = live.length ? live.length + ' saved deal' + (live.length === 1 ? '' : 's') : '';
            $('#savedempty').hidden = live.length > 0;
            $('#savedgone').hidden = live.length === ids.length;
            if (after) after();
        });
    }
    // Unhearting here removes the card after the heart animation; focus moves to
    // the card that took its place (or the one before it), else the page heading.
    document.addEventListener('rr:saved', function (e) {
        var btn = e.detail && e.detail.btn, li = btn && grid.contains(btn) && btn.closest('li');
        var idx = li ? Array.prototype.indexOf.call(grid.children, li) : -1;
        var hadFocus = li && (document.activeElement === btn || document.activeElement === document.body);
        setTimeout(function () {
            render(hadFocus ? function () {
                var cards = grid.children, c = cards[Math.min(idx, cards.length - 1)];
                var target = c ? c.querySelector('.card-link') : $('h1');
                if (!target) return;
                if (!c) target.setAttribute('tabindex', '-1');
                target.focus();
            } : null);
        }, 350);
    });
    render();
})();
