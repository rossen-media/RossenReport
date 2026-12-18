// Search page: one grid of today's matching deals and live store results, with
// store, discount, price and sort filters. Store results the page didn't wait
// for load here as ready-made cards from /api/search-cards.
(function () {
    'use strict';
    var R = window.RR, $ = R.$;
    var grid = $('#srgrid'); if (!grid) return;
    var q = grid.getAttribute('data-q');
    var fStore = $('#srstore'), fOff = $('#sroff'), fPrice = $('#srprice'), fSort = $('#srsort');
    var clear = $('#srclear'), empty = $('#srempty');

    function cards() { return Array.prototype.slice.call(grid.querySelectorAll('li.card:not(.sk-card)')); }
    function storeOf(li) { var s = li.querySelector('.card-store'); return s ? s.textContent.trim() : ''; }

    function stores() {
        var n = {}, keep = fStore.value;
        cards().forEach(function (li) { var s = storeOf(li); if (s) n[s] = (n[s] || 0) + 1; });
        var names = Object.keys(n).sort(function (a, b) { return n[b] - n[a] || a.localeCompare(b); });
        fStore.innerHTML = '<option value="">All stores</option>' + names.map(function (s) {
            return '<option value="' + R.esc(s) + '">' + R.esc(s) + '</option>';
        }).join('');
        fStore.value = names.indexOf(keep) >= 0 ? keep : '';
    }

    function apply(say) {
        var list = cards(), st = fStore.value, off = Number(fOff.value), pr = Number(fPrice.value), so = fSort.value;
        var num = function (li, k) { return Number(li.getAttribute('data-' + k)) || 0; };
        list.sort(function (a, b) {
            if (so === 'off') return num(b, 'off') - num(a, 'off') || num(a, 'i') - num(b, 'i');
            if (so === 'low') return num(a, 'price') - num(b, 'price');
            if (so === 'high') return num(b, 'price') - num(a, 'price');
            return num(a, 'i') - num(b, 'i');
        });
        var shown = 0;
        list.forEach(function (li) {
            grid.appendChild(li);
            var ok = (!st || storeOf(li) === st) && (!off || num(li, 'off') >= off) && (!pr || num(li, 'price') < pr);
            li.hidden = !ok;
            if (ok) shown++;
        });
        var busy = grid.hasAttribute('data-pending');
        empty.hidden = shown > 0 || busy;
        clear.hidden = !(st || off || pr);
        if (say) R.announce(shown ? shown + ' result' + (shown === 1 ? '' : 's') + ' shown' + (busy ? ', more loading.' : '.') : busy ? 'No matches yet, more loading.' : 'No results match these filters.');
        return shown;
    }

    function number() { cards().forEach(function (li, i) { if (!li.hasAttribute('data-i')) li.setAttribute('data-i', i); }); }

    [fStore, fOff, fPrice, fSort].forEach(function (s) { s.addEventListener('change', function () { apply(true); }); });
    function reset() { fStore.value = ''; fOff.value = '0'; fPrice.value = '0'; fSort.value = 'best'; apply(true); fStore.focus(); }
    clear.addEventListener('click', reset);
    $('#sremptyclear').addEventListener('click', reset);

    number(); stores(); apply(false);

    if (grid.hasAttribute('data-pending')) {
        fetch('/api/search-cards?q=' + encodeURIComponent(q)).then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); }).catch(function () { return ''; }).then(function (html) {
            Array.prototype.forEach.call(grid.querySelectorAll('.sk-card'), function (li) { li.remove(); });
            grid.insertAdjacentHTML('beforeend', html);
            grid.removeAttribute('data-pending');
            var w = $('#srwait'); if (w) w.remove();
            number(); stores();
            var n = apply(false);
            R.announce(n ? n + ' results shown.' : 'No results match. Try a shorter search or fewer filters.');
        });
    }
})();
