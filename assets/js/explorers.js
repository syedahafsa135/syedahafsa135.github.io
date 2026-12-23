/* ==========================================================
   Syeda Hafsa | Interactive models on three case-study pages
   - fuel-subsidy.html : 15 logged OpenSolver scenarios (looked up, not re-solved)
   - kafe-sihat.html   : the pricing model, recalculated live
   - car-decision.html : weighted scoring and yearly affordability, recalculated live
   Every number comes from the project workbooks.
   ========================================================== */
(function () {
    'use strict';

    var NS = 'http://www.w3.org/2000/svg';

    function $(id) { return document.getElementById(id); }
    function el(tag, cls, text) {
        var n = document.createElement(tag);
        if (cls) n.className = cls;
        if (text != null) n.textContent = text;
        return n;
    }
    function num(v) { return Math.round(v).toLocaleString('en-US'); }
    function rm(v) { return (v < 0 ? '−' : '') + 'RM' + num(Math.abs(v)); }

    function tile(label, value, note) {
        var d = el('div', 'kpi');
        d.appendChild(el('span', 'kpi-value', value));
        d.appendChild(el('span', 'kpi-label', label));
        if (note) d.appendChild(el('span', 'kpi-note', note));
        return d;
    }
    function check(ok, text) {
        var li = el('li', ok ? 'is-ok' : 'is-no');
        li.appendChild(el('strong', null, ok ? '✓ Met' : '✕ Not met'));
        li.appendChild(el('span', null, text));
        return li;
    }

    /* ---------- Small line chart, redrawn at the real width so text stays readable ---------- */
    function svgEl(tag, attrs, text) {
        var n = document.createElementNS(NS, tag);
        Object.keys(attrs).forEach(function (k) { n.setAttribute(k, attrs[k]); });
        if (text != null) n.textContent = text;
        return n;
    }

    function drawLines(host, o) {
        var W = Math.max(280, host.clientWidth), H = 300;
        var m = { t: 18, r: 28, b: 44, l: 62 };
        var x = function (v) { return m.l + (v - o.x[0]) / (o.x[1] - o.x[0]) * (W - m.l - m.r); };
        var y = function (v) { return H - m.b - (v - o.y[0]) / (o.y[1] - o.y[0]) * (H - m.t - m.b); };
        var svg = svgEl('svg', { width: W, height: H, viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': o.label });

        o.yTicks.forEach(function (t) {
            svg.appendChild(svgEl('line', { x1: m.l, x2: W - m.r, y1: y(t), y2: y(t), 'class': t === 0 && o.y[0] < 0 ? 'ax-zero' : 'ax-grid' }));
            svg.appendChild(svgEl('text', { x: m.l - 8, y: y(t) + 4, 'text-anchor': 'end', 'class': 'ax-text' }, (o.yFmt || num)(t)));
        });
        o.xTicks.forEach(function (t) {
            svg.appendChild(svgEl('text', { x: x(t), y: H - m.b + 18, 'text-anchor': 'middle', 'class': 'ax-text' }, o.xFmt(t)));
        });
        svg.appendChild(svgEl('text', { x: (m.l + W - m.r) / 2, y: H - 6, 'text-anchor': 'middle', 'class': 'ax-text' }, o.xTitle));

        (o.refs || []).forEach(function (r) {
            if (r.y != null) {
                svg.appendChild(svgEl('line', { x1: m.l, x2: W - m.r, y1: y(r.y), y2: y(r.y), 'class': 'ref' }));
                svg.appendChild(svgEl('text', { x: W - m.r, y: y(r.y) - 6, 'text-anchor': 'end', 'class': 'ref-text' }, r.text));
            } else {
                svg.appendChild(svgEl('line', { x1: x(r.x), x2: x(r.x), y1: m.t, y2: H - m.b, 'class': 'ref' }));
                svg.appendChild(svgEl('text', { x: x(r.x) + 6, y: H - m.b - 8, 'class': 'ref-text' }, r.text));
            }
        });

        o.series.forEach(function (s) {
            var d = s.pts.map(function (p, i) { return (i ? 'L' : 'M') + x(p[0]).toFixed(1) + ' ' + y(p[1]).toFixed(1); }).join('');
            svg.appendChild(svgEl('path', { d: d, 'class': 'ln ' + s.cls }));
            if (!s.dots) return;
            s.pts.forEach(function (p) {
                var g = svgEl('g', { 'class': 'dot-hit' });
                g.appendChild(svgEl('title', {}, s.tip(p)));
                g.appendChild(svgEl('circle', { cx: x(p[0]), cy: y(p[1]), r: 14, fill: 'transparent' }));
                g.appendChild(svgEl('circle', { cx: x(p[0]), cy: y(p[1]), r: 5, 'class': 'dot' }));
                svg.appendChild(g);
            });
        });
        if (o.marker) {
            svg.appendChild(svgEl('circle', { cx: x(o.marker[0]), cy: y(o.marker[1]), r: 7, 'class': 'dot' }));
        }
        host.replaceChildren(svg);
    }

    function onResize(fn) {
        var t;
        window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(fn, 120); });
    }

    /* ==========================================================
       1. Fuel subsidy: scenario switcher (Scenarios sheet, S01 to S15)
       [id, name, funded, average payment, B40 share %, hardship households funded %, spent, takeaway]
       ========================================================== */
    var SCEN = [
        ['S01', 'Baseline', 143, 839.16, 89.2, 69.5, 120000, 'The baseline policy: RM120,000, α = 0.8, at least 60% of the money to B40. Every other scenario changes one setting from here.'],
        ['S05', 'Budget cut by 25% (RM90,000)', 133, 676.69, 88.7, 65.3, 90000, 'A smaller budget mostly shrinks the payments. Only 10 fewer households are funded.'],
        ['S06', 'Budget raised by 25% (RM150,000)', 178, 842.70, 85.9, 82.1, 150000, 'More money reaches 35 more households. The budget is the main limit.'],
        ['S09', 'Full annual budget at once (RM1,440,000)', 430, 711.72, 60.1, 100, 306037.69, 'RM1.13 million stays unspent. Only 435 households are eligible and payments are capped by need.'],
        ['S02', 'Spread wider (α = 0.5)', 191, 628.27, 84.5, 88.4, 120000, 'Same money, more households, smaller payments.'],
        ['S11', 'Spread a little wider (α = 0.6)', 176, 681.82, 84.5, 81.1, 120000, 'This is the change shown in the dashboard screenshots: 143 households become 176.'],
        ['S03', 'Go deeper (α = 1.0)', 131, 916.03, 90.2, 64.2, 120000, 'Same money, fewer households, larger payments.'],
        ['S10', 'B40 minimum lowered to 50%', 143, 839.16, 89.2, 69.5, 120000, 'Nothing changes. Targeting by hardship already sends 89.2% of the money to B40.'],
        ['S04', 'B40 minimum raised to 80%', 143, 839.16, 89.2, 69.5, 120000, 'Nothing changes here either. The rule is a safety net, not the driver.'],
        ['S15', 'B40 minimum raised to 95%', 139, 863.31, 95.0, 68.4, 120000, 'Now the rule bites. Some M40 households in hardship lose their place and total benefit falls by 0.5%.'],
        ['S12', 'Hardship line at 8%', 190, 631.58, 84.5, 87.9, 120000, 'The result is sensitive to where the hardship line is drawn. This is a policy choice.'],
        ['S13', 'Hardship line at 12%', 140, 857.14, 89.2, 68.4, 120000, 'A stricter line changes the number funded only slightly.'],
        ['S07', 'A different hardship measure', 152, 789.47, 97.0, 78.9, 120000, 'A composite index replaces the regression. 120 of the 143 baseline households are still chosen.'],
        ['S08', 'Income ceiling at RM8,000', 140, 857.14, 91.7, 73.2, 120000, 'Eligible households drop from 435 to 355, but who gets funded barely changes.'],
        ['S14', 'At least 40% of the money to rural', 143, 839.16, 89.2, 69.5, 120000, 'Total benefit falls by only 0.001%. Rural households already received 39.6%.']
    ];

    function subsidy() {
        var sel = $('scenario');
        if (!sel) return;
        SCEN.forEach(function (s, i) {
            var o = el('option', null, s[0] + ' · ' + s[1]);
            o.value = i;
            sel.appendChild(o);
        });
        var base = SCEN[0];
        function diff(v, b, unit, digits, pre) {
            var d = v - b;
            if (Math.abs(d) < 0.005) return 'same as baseline';
            return (d > 0 ? '+' : '−') + (pre || '') + Math.abs(d).toFixed(digits) + unit + ' vs baseline';
        }
        function render() {
            var s = SCEN[+sel.value], isBase = s === base, out = $('scenario-kpis');
            out.replaceChildren(
                tile('households funded', num(s[2]), isBase ? 'of 435 eligible' : diff(s[2], base[2], '', 0)),
                tile('average payment', rm(s[3]), isBase ? 'between RM600 and RM1,200' : diff(s[3], base[3], '', 0, 'RM')),
                tile('of the money to B40', s[4].toFixed(1) + '%', isBase ? 'rule: at least 60%' : diff(s[4], base[4], ' pts', 1)),
                tile('of hardship households funded', s[5].toFixed(1) + '%', isBase ? '132 of 190' : diff(s[5], base[5], ' pts', 1)),
                tile('spent', rm(s[6]), isBase ? '100% of the budget' : null)
            );
            $('scenario-note').textContent = s[7];
        }
        sel.addEventListener('change', render);
        render();
    }

    /* ==========================================================
       2. Kafe Sihat: price explorer (Demand, Cost and Model sheets)
       ========================================================== */
    var KS = {
        a: 14698.775577038949, b: -4331.515103880105,
        k: [0.1751648351648356, 0.7117415917415921, -0.15243256743256753, 0.014976689976689982],
        ingredient: 0.13, fixed: 600, capacity: 10500, target: 6000, cap: 1.5
    };
    function ksModel(price, rise) {
        var q = Math.min(KS.a + KS.b * price, KS.capacity), t = q / 1000, f = 1 + rise;
        var processing = 1000 * (KS.k[3] * t * t * t + KS.k[2] * t * t + KS.k[1] * t + KS.k[0]) * f;
        var revenue = price * q;
        return { q: q, revenue: revenue, processing: processing, profit: revenue - KS.ingredient * q * f - processing - KS.fixed * f };
    }

    function kafe() {
        var price = $('price'), rise = $('rise');
        if (!price) return;
        function render() {
            var p = +price.value, r = +rise.value / 100, m = ksModel(p, r), now = ksModel(1.2, 0);
            $('price-out').textContent = 'RM' + p.toFixed(2);
            $('rise-out').textContent = rise.value + '%';
            price.setAttribute('aria-valuetext', 'RM' + p.toFixed(2));
            $('price-kpis').replaceChildren(
                tile('profit a week', rm(m.profit), (m.profit >= KS.target ? '+' : '−') + 'RM' + num(Math.abs(m.profit - KS.target)) + ' vs the target'),
                tile('puffs sold a week', num(m.q), Math.round(m.q) === Math.round(now.q) ? 'same as today' : (m.q > now.q ? '+' : '−') + num(Math.abs(m.q - now.q)) + ' vs RM1.20'),
                tile('revenue a week', rm(m.revenue)),
                tile('processing cost per puff', 'RM' + (m.processing / m.q).toFixed(2))
            );
            $('price-checks').replaceChildren(
                check(m.profit >= KS.target, 'profit of at least RM6,000 a week'),
                check(p <= KS.cap + 1e-9, 'price at or below RM1.50 (a request, not a hard rule)'),
                check(m.q <= KS.capacity, 'within the 10,500 puff kitchen capacity')
            );
            $('price-warn').hidden = p <= 2.2 + 1e-9;

            var pts = [];
            for (var i = 110; i <= 240; i += 2) pts.push([i / 100, ksModel(i / 100, r).profit]);
            drawLines($('price-chart'), {
                label: 'Predicted weekly profit at each price from RM1.10 to RM2.40, with the RM6,000 target. At the selected price of RM' + p.toFixed(2) + ' profit is ' + rm(m.profit) + '.',
                x: [1.1, 2.4], y: [0, 10000], yTicks: [0, 2000, 4000, 6000, 8000, 10000],
                xTicks: [1.2, 1.5, 1.8, 2.1, 2.4], xFmt: function (v) { return 'RM' + v.toFixed(2); },
                xTitle: 'Price per puff',
                refs: [{ y: KS.target, text: 'Target RM6,000' }, { x: KS.cap, text: 'Requested limit' }],
                series: [{ pts: pts, cls: 'is-main' }], marker: [p, m.profit]
            });
        }
        price.addEventListener('input', render);
        rise.addEventListener('input', render);
        document.querySelectorAll('[data-price]').forEach(function (b) {
            b.addEventListener('click', function () { price.value = b.getAttribute('data-price'); rise.value = 0; render(); });
        });
        onResize(render);
        render();
    }

    /* ==========================================================
       3. Car decision: weights, then affordability by loan year
       ========================================================== */
    var CARS = [
        { name: 'Perodua Alza', ok: true, cost: 759.5957, stars: 5, seats: 7, fuel: 5.3, resale: 0.6585,
          left: [931.67, 853.2151, 772.6499, 689.9513, 605.0948, 518.054, 428.8014, 337.3073, 243.5409],
          grow: [931.67, 979.2151, 1027.1699, 1075.5617, 1124.4174, 1173.7631, 1223.6246, 1274.027, 1324.995] },
        { name: 'Perodua Aruz', ok: true, cost: 996.9668, stars: 5, seats: 7, fuel: 6.4, resale: 0.3664,
          left: [864.0683, 795.8039, 723.8742, 648.4388, 569.6358, 487.5833, 402.3818, 314.1156, 222.8546],
          grow: [864.0683, 921.8039, 978.3942, 1034.0492, 1088.9584, 1143.2924, 1197.205, 1250.8353, 1304.3087] },
        { name: 'Honda City', ok: false, cost: 1240.1643, stars: 5, seats: 5, fuel: 3.6, resale: 0.3732,
          left: [508.315, 446.9617, 381.1952, 311.2462, 237.3162, 159.5809, 78.192, -6.7199, -95.0433],
          grow: [508.315, 572.9617, 635.7152, 696.8565, 756.6388, 815.2899, 873.0152, 929.9998, 986.4108] },
        { name: 'Proton X90', ok: false, cost: 1441.9787, stars: 1, seats: 7, fuel: 6.9, resale: 0.216,
          left: [455.6683, 404.5647, 345.942, 280.6464, 209.384, 132.7424, 51.2091, -34.8128, -124.9921],
          grow: [455.6683, 530.5647, 600.462, 666.2568, 728.7066, 788.4514, 846.0324, 901.9069, 956.462] }
    ];
    var PRESETS = {
        base: [30, 25, 20, 15, 10], cost: [50, 20, 10, 10, 10], safety: [15, 50, 15, 10, 10],
        space: [20, 20, 45, 5, 10], fuel: [20, 20, 10, 40, 10], equal: [20, 20, 20, 20, 20]
    };
    function best(key, low) {
        var v = CARS.map(function (c) { return c[key]; });
        return low ? Math.min.apply(null, v) : Math.max.apply(null, v);
    }
    function score(c, w) {
        var total = w.reduce(function (a, b) { return a + b; }, 0);
        if (!total) return 0;
        var n = [best('cost', true) / c.cost, c.stars / best('stars'), c.seats / best('seats'), best('fuel', true) / c.fuel, c.resale / best('resale')];
        return n.reduce(function (a, v, i) { return a + v * w[i]; }, 0) / total;
    }

    function car() {
        var inputs = Array.prototype.slice.call(document.querySelectorAll('[data-weight]'));
        if (!inputs.length) return;
        var presets = document.querySelectorAll('[data-preset]');

        function renderScores() {
            var w = inputs.map(function (i) { return +i.value; });
            var total = w.reduce(function (a, b) { return a + b; }, 0);
            inputs.forEach(function (i, k) {
                $(i.id + '-out').textContent = (total ? w[k] / total * 100 : 0).toFixed(0) + '%';
            });
            presets.forEach(function (b) {
                var on = PRESETS[b.getAttribute('data-preset')].every(function (v, k) { return v === w[k]; });
                b.classList.toggle('is-active', on);
                b.setAttribute('aria-pressed', on ? 'true' : 'false');
            });
            var ul = el('ul', 'bars');
            var top = null;
            CARS.forEach(function (c) {
                var s = score(c, w);
                if (c.ok && (!top || s > top.s)) top = { c: c, s: s };
                var li = el('li', 'bar-row');
                var label = el('span', 'bar-label', c.name);
                if (!c.ok) label.appendChild(el('span', 'excluded', 'fails a constraint'));
                li.appendChild(label);
                var track = el('span', 'bar-track'), fill = el('span', 'bar-fill' + (c.ok ? '' : ' is-out'));
                fill.style.setProperty('--w', (s * 100).toFixed(2) + '%');
                track.appendChild(fill);
                li.appendChild(track);
                li.appendChild(el('span', 'bar-val', s.toFixed(3)));
                ul.appendChild(li);
            });
            $('score-bars').replaceChildren(ul);
            $('score-note').textContent = total
                ? 'Best car that passes every constraint: ' + top.c.name + ' (' + top.s.toFixed(3) + ').'
                : 'Give at least one criterion some weight.';
        }
        inputs.forEach(function (i) { i.addEventListener('input', renderScores); });
        presets.forEach(function (b) {
            b.addEventListener('click', function () {
                PRESETS[b.getAttribute('data-preset')].forEach(function (v, k) { inputs[k].value = v; });
                renderScores();
            });
        });

        var pick = 2, growth = $('growth');
        var carBtns = CARS.map(function (c, i) {
            var b = el('button', 'filter', c.name);
            b.type = 'button';
            b.addEventListener('click', function () { pick = i; renderYears(); });
            $('car-buttons').appendChild(b);
            return b;
        });
        function renderYears() {
            var key = growth.checked ? 'grow' : 'left', c = CARS[pick];
            carBtns.forEach(function (b, i) {
                b.classList.toggle('is-active', i === pick);
                b.setAttribute('aria-pressed', i === pick ? 'true' : 'false');
            });
            var pts = function (car) { return car[key].map(function (v, i) { return [i + 1, v]; }); };
            var low = Math.min.apply(null, c[key]);
            drawLines($('year-chart'), {
                label: 'Money left each month after car costs, by loan year, for the ' + c.name + ': ' + c[key].map(function (v, i) { return 'year ' + (i + 1) + ' ' + rm(v); }).join(', ') + '.',
                x: [1, 9], y: growth.checked ? [0, 1400] : [-200, 1000],
                yTicks: growth.checked ? [0, 350, 700, 1050, 1400] : [-200, 0, 200, 400, 600, 800, 1000],
                yFmt: rm, xTicks: [1, 2, 3, 4, 5, 6, 7, 8, 9], xFmt: String, xTitle: 'Year of the loan',
                series: CARS.filter(function (o) { return o !== c; }).map(function (o) { return { pts: pts(o), cls: 'is-other' }; })
                    .concat([{ pts: pts(c), cls: 'is-main', dots: true, tip: function (p) { return c.name + ', year ' + p[0] + ': ' + rm(p[1]) + ' a month left'; } }])
            });
            $('year-note').textContent = c.name + ': ' + rm(c[key][0]) + ' a month left in year 1, ' + rm(c[key][8]) + ' in year 9. ' +
                (low < 0 ? 'It goes over the budget before the loan ends, so it fails.' : 'It stays within the budget every year.');
        }
        growth.addEventListener('change', renderYears);
        onResize(renderYears);
        renderScores();
        renderYears();
    }

    /* ==========================================================
       4. Bidara: what-if switcher (Scenarios sheet, main plan and S1 to S6)
       [name, stock limit, delivery limit, minimum service, units sent, revenue, limits fully used, takeaway]
       ========================================================== */
    var BD = [
        ['Main plan', 0.9, 0.8, 0.5, 80449, 1186031, 'Delivery and 6 products', 'Stock capped at 90% of each product’s demand, delivery at 80% of all demand, and every state gets at least 50%.'],
        ['S1 Stock limit 80%', 0.8, 0.8, 0.5, 80447, 1089805, 'Stock of all 8 products', 'Less stock costs the most revenue of any change: RM96,226.'],
        ['S2 Stock limit 100%', 1, 0.8, 0.5, 80449, 1258944, 'Delivery and 5 products', 'More stock adds RM72,913, even with the same delivery space.'],
        ['S3 Delivery limit 70%', 0.9, 0.7, 0.5, 70393, 1111184, 'Delivery and 5 products', 'About 10,000 fewer units can be sent, and revenue falls by RM74,847.'],
        ['S4 Delivery limit 90%', 0.9, 0.9, 0.5, 90503, 1226039, 'Stock of all 8 products', 'More delivery space adds RM40,008, but then stock runs out for every product.'],
        ['S5 Minimum service 40%', 0.9, 0.8, 0.4, 80449, 1188599, 'Delivery and 6 products', 'A lower minimum for each state adds only RM2,568.'],
        ['S6 Minimum service 60%', 0.9, 0.8, 0.6, 80449, 1180106, 'Delivery and 5 products', 'A higher minimum for each state costs only RM5,925.']
    ];

    function bidara() {
        var sel = $('bd-scenario');
        if (!sel) return;
        BD.forEach(function (s, i) {
            var o = el('option', null, s[0]);
            o.value = i;
            sel.appendChild(o);
        });
        var base = BD[0];
        function pct(v) { return Math.round(v * 100) + '%'; }
        function render() {
            var s = BD[+sel.value], isBase = s === base, d = s[5] - base[5];
            $('bd-kpis').replaceChildren(
                tile('revenue', rm(s[5]), isBase ? 'the plan I recommended' : (d >= 0 ? '+' : '−') + rm(Math.abs(d)) + ' vs main plan'),
                tile('units sent', num(s[4]), isBase ? 'the full delivery capacity' : (s[4] === base[4] ? 'same as main plan' : (s[4] > base[4] ? '+' : '−') + num(Math.abs(s[4] - base[4])) + ' units')),
                tile('limits', pct(s[1]) + ' / ' + pct(s[2]) + ' / ' + pct(s[3]), 'stock / delivery / minimum service'),
                tile('limits fully used', s[6], null)
            );
            $('bd-note').textContent = s[7];
        }
        sel.addEventListener('change', render);
        render();
    }

    subsidy();
    kafe();
    car();
    bidara();

    // Let the page scripts and tests reuse the same formulas
    window.portfolioModels = { kafe: ksModel, carScore: function (i, w) { return score(CARS[i], w); } };
})();
