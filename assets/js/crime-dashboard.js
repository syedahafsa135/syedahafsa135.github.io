/* ==========================================================
   Syeda Hafsa | Crime and Population in Malaysia: 10-chart dashboard
   Every chart is drawn from the four CSV files in assets/data/crime/,
   which are the output tables of the ETL job. No numbers are typed in here.
   Rules from the project: "assault" is shown as "Violent", rates are only
   shown from 2020, and "W.P. Kuala Lumpur" is labelled "Kuala Lumpur".
   ========================================================== */
(function () {
    'use strict';

    var NS = 'http://www.w3.org/2000/svg';
    var BASE = '../assets/data/crime/';
    var RATE_YEARS = [2020, 2021, 2022, 2023];

    /* ---------- small helpers ---------- */
    function $(id) { return document.getElementById(id); }
    function el(tag, cls, text) {
        var n = document.createElement(tag);
        if (cls) n.className = cls;
        if (text != null) n.textContent = text;
        return n;
    }
    function svgEl(tag, attrs, text) {
        var n = document.createElementNS(NS, tag);
        Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); });
        if (text != null) n.textContent = text;
        return n;
    }
    function int(v) { return Math.round(v).toLocaleString('en-US'); }
    function one(v) { return v.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 }); }
    function state(s) { return s === 'W.P. Kuala Lumpur' ? 'Kuala Lumpur' : s; }

    var TYPE = {
        'theft other': 'Other theft', 'break in': 'Break-in', 'theft motorcycle': 'Motorcycle theft',
        'causing injury': 'Causing injury', 'theft motorcar': 'Car theft', 'robbery gang unarmed': 'Gang robbery, unarmed',
        'robbery solo unarmed': 'Solo robbery, unarmed', 'rape': 'Rape', 'theft lorry': 'Lorry theft', 'murder': 'Murder',
        'robbery gang armed': 'Gang robbery, armed', 'robbery solo armed': 'Solo robbery, armed'
    };
    var CATEGORY = { assault: 'Violent', property: 'Property' };

    function parseCSV(text) {
        var lines = text.trim().split(/\r?\n/);
        var head = lines.shift().split(',');
        return lines.map(function (line) {
            var cells = line.split(','), row = {};
            head.forEach(function (h, i) {
                var v = cells[i];
                row[h] = v !== '' && !isNaN(v) ? +v : v;
            });
            return row;
        });
    }
    function sum(rows, key) { return rows.reduce(function (a, r) { return a + r[key]; }, 0); }
    function niceMax(v) {
        var p = Math.pow(10, Math.floor(Math.log10(v))), n = v / p;
        var steps = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
        for (var i = 0; i < steps.length; i++) if (n <= steps[i]) return steps[i] * p;
        return 10 * p;
    }
    // Short axis numbers on narrow screens: 100,000 -> 100k
    function axisNum(narrow) {
        return function (t) { return narrow && t >= 10000 ? (t / 1000) + 'k' : int(t); };
    }
    function ticks(max, count) {
        var raw = max / count, p = Math.pow(10, Math.floor(Math.log10(raw))), n = raw / p;
        var step = (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p, out = [];
        for (var t = 0; t <= max + step / 1000; t += step) out.push(+t.toFixed(6));
        return out;
    }

    /* ---------- shared tooltip ---------- */
    var tip = el('div', 'viz-tip');
    tip.setAttribute('role', 'status');
    tip.setAttribute('aria-live', 'polite');
    document.body.appendChild(tip);
    function showTip(text, x, y) {
        tip.textContent = text;
        tip.classList.add('is-on');
        var w = tip.offsetWidth, h = tip.offsetHeight;
        var left = Math.min(Math.max(8, x + 14), window.innerWidth - w - 8);
        var top = y - h - 12 < 8 ? y + 18 : y - h - 12;
        tip.style.left = left + 'px';
        tip.style.top = top + 'px';
    }
    function hideTip() { tip.classList.remove('is-on'); }
    // Hover, touch and keyboard all show the same text.
    function hit(node, text) {
        node.setAttribute('tabindex', '0');
        node.setAttribute('role', 'img');
        node.setAttribute('aria-label', text);
        node.classList.add('hit');
        node.addEventListener('mousemove', function (e) { showTip(text, e.clientX, e.clientY); });
        node.addEventListener('mouseleave', hideTip);
        node.addEventListener('blur', hideTip);
        node.addEventListener('focus', function () {
            var r = node.getBoundingClientRect();
            showTip(text, r.left + r.width / 2, r.top);
        });
        node.addEventListener('touchstart', function (e) {
            var t = e.touches[0];
            showTip(text, t.clientX, t.clientY);
        }, { passive: true });
    }
    window.addEventListener('scroll', hideTip, { passive: true });

    /* ---------- "Show the numbers" table, same pattern as the rest of the site ---------- */
    function table(host, head, rows) {
        var det = el('details', 'data-table');
        det.appendChild(el('summary', null, 'Show the numbers'));
        var wrap = el('div', 'table-wrap'), t = el('table'), tr = el('tr');
        head.forEach(function (h) { tr.appendChild(el('th', null, h)); });
        var thead = el('thead'); thead.appendChild(tr); t.appendChild(thead);
        var tbody = el('tbody');
        rows.forEach(function (r) {
            var row = el('tr');
            r.forEach(function (c, i) { row.appendChild(el('td', i ? 'num' : null, c)); });
            tbody.appendChild(row);
        });
        t.appendChild(tbody); wrap.appendChild(t); det.appendChild(wrap);
        host.appendChild(det);
    }

    function legend(host, items) {
        var ul = el('ul', 'legend');
        items.forEach(function (it) {
            var li = el('li');
            li.appendChild(el('span', 'swatch ' + it.cls));
            li.appendChild(document.createTextNode(it.name));
            ul.appendChild(li);
        });
        host.appendChild(ul);
    }

    function frame(host, label, H) {
        var W = Math.max(300, host.clientWidth);
        var svg = svgEl('svg', { width: W, height: H, viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': label });
        return { svg: svg, W: W, H: H };
    }

    /* ---------- horizontal bars, sorted by the caller ---------- */
    function hbars(host, o) {
        var narrow = host.clientWidth < 460;
        var rowH = narrow ? 26 : 28, labelW = Math.min(narrow ? 152 : 180, 22 + 6.4 * Math.max.apply(null, o.rows.map(function (r) { return r.label.length; })));
        var f = frame(host, o.label, o.rows.length * rowH + 34);
        var m = { l: labelW, r: narrow ? 54 : 64, t: 4 };
        var plotW = f.W - m.l - m.r;
        var max = o.max || niceMax(Math.max.apply(null, o.rows.map(function (r) { return Math.abs(r.value); })));
        var x = function (v) { return v / max * plotW; };

        ticks(max, narrow ? 3 : 4).forEach(function (t) {
            var gx = m.l + x(t);
            f.svg.appendChild(svgEl('line', { x1: gx, x2: gx, y1: m.t, y2: f.H - 26, 'class': t === 0 ? 'ax-base' : 'ax-grid' }));
            f.svg.appendChild(svgEl('text', { x: gx, y: f.H - 10, 'text-anchor': 'middle', 'class': 'ax-text' }, (o.tickFmt || int)(t)));
        });

        o.rows.forEach(function (r, i) {
            var y = m.t + i * rowH, bh = rowH - 10, w = Math.max(1, x(Math.abs(r.value)));
            var g = svgEl('g');
            g.appendChild(svgEl('rect', { x: 0, y: y, width: f.W, height: rowH, 'class': 'hit-area' }));
            g.appendChild(svgEl('text', { x: m.l - 8, y: y + rowH / 2 + 4, 'text-anchor': 'end', 'class': 'ax-label' }, r.label));
            // Square at the baseline, rounded at the data end
            var rx = Math.min(4, w / 2), y0 = y + 5;
            g.appendChild(svgEl('path', {
                d: 'M' + m.l + ' ' + y0 + 'h' + (w - rx) + 'a' + rx + ' ' + rx + ' 0 0 1 ' + rx + ' ' + rx + 'v' + (bh - 2 * rx) +
                    'a' + rx + ' ' + rx + ' 0 0 1 ' + (-rx) + ' ' + rx + 'h' + (-(w - rx)) + 'z',
                'class': 'mk ' + (r.cls || o.cls || 'q1')
            }));
            g.appendChild(svgEl('text', { x: m.l + w + 6, y: y + rowH / 2 + 4, 'class': 'val-text' }, r.text));
            hit(g, r.tip);
            f.svg.appendChild(g);
        });
        host.replaceChildren(f.svg);
    }

    /* ---------- line chart with direct labels at the line ends ---------- */
    function lines(host, o) {
        var narrow = host.clientWidth < 460;
        var f = frame(host, o.label, 290);
        var longest = Math.max.apply(null, o.series.map(function (s) { return s.name.length; }));
        var m = { l: narrow ? 44 : 62, r: o.endLabels ? Math.min(138, 24 + 6.8 * longest) : 24, t: 14, b: 34 };
        var xs = o.xs, max = o.yMax || niceMax(Math.max.apply(null, o.series.map(function (s) { return Math.max.apply(null, s.vals); })) * 1.05);
        var x = function (i) { return m.l + (xs.length === 1 ? 0 : i / (xs.length - 1)) * (f.W - m.l - m.r); };
        var y = function (v) { return f.H - m.b - v / max * (f.H - m.t - m.b); };

        ticks(max, 4).forEach(function (t) {
            f.svg.appendChild(svgEl('line', { x1: m.l, x2: f.W - m.r, y1: y(t), y2: y(t), 'class': t === 0 ? 'ax-base' : 'ax-grid' }));
            f.svg.appendChild(svgEl('text', { x: m.l - 8, y: y(t) + 4, 'text-anchor': 'end', 'class': 'ax-text' }, axisNum(narrow)(t)));
        });
        xs.forEach(function (v, i) {
            if (narrow && xs.length > 6 && i % 2 && i !== xs.length - 1) return;
            f.svg.appendChild(svgEl('text', { x: x(i), y: f.H - m.b + 18, 'text-anchor': 'middle', 'class': 'ax-text' }, v));
        });

        // End labels: spread apart so they never overlap
        var ends = o.series.map(function (s) { return { s: s, y: y(s.vals[s.vals.length - 1]) }; })
            .sort(function (a, b) { return a.y - b.y; });
        for (var k = 1; k < ends.length; k++) if (ends[k].y - ends[k - 1].y < 15) ends[k].y = ends[k - 1].y + 15;

        o.series.forEach(function (s) {
            var d = s.vals.map(function (v, i) { return (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1); }).join('');
            f.svg.appendChild(svgEl('path', { d: d, 'class': 'ln ' + s.cls }));
            s.vals.forEach(function (v, i) {
                var g = svgEl('g');
                g.appendChild(svgEl('circle', { cx: x(i), cy: y(v), r: 13, 'class': 'hit-area' }));
                g.appendChild(svgEl('circle', { cx: x(i), cy: y(v), r: 4.5, 'class': 'pt ' + s.cls }));
                hit(g, o.tip(s, i, v));
                f.svg.appendChild(g);
            });
        });
        if (o.endLabels) ends.forEach(function (e) {
            f.svg.appendChild(svgEl('circle', { cx: f.W - m.r + 12, cy: e.y, r: 3.5, 'class': 'pt ' + e.s.cls }));
            f.svg.appendChild(svgEl('text', { x: f.W - m.r + 19, y: e.y + 4, 'class': 'end-label' }, e.s.name));
        });
        host.replaceChildren(f.svg);
    }

    /* ---------- clustered columns ---------- */
    function columns(host, o) {
        var narrow = host.clientWidth < 460;
        var f = frame(host, o.label, 290);
        var m = { l: narrow ? 44 : 62, r: 10, t: 14, b: 34 };
        var n = o.series.length, groupW = (f.W - m.l - m.r) / o.cats.length;
        var barW = Math.min(26, (groupW - 10) / n - 2);
        var max = niceMax(Math.max.apply(null, o.series.map(function (s) { return Math.max.apply(null, s.vals); })));
        var y = function (v) { return f.H - m.b - v / max * (f.H - m.t - m.b); };

        ticks(max, 4).forEach(function (t) {
            f.svg.appendChild(svgEl('line', { x1: m.l, x2: f.W - m.r, y1: y(t), y2: y(t), 'class': t === 0 ? 'ax-base' : 'ax-grid' }));
            f.svg.appendChild(svgEl('text', { x: m.l - 8, y: y(t) + 4, 'text-anchor': 'end', 'class': 'ax-text' }, axisNum(narrow)(t)));
        });
        o.cats.forEach(function (c, ci) {
            var gx = m.l + ci * groupW, inner = n * barW + (n - 1) * 2, start = gx + (groupW - inner) / 2;
            if (!(narrow && ci % 2 && ci !== o.cats.length - 1)) {
                f.svg.appendChild(svgEl('text', { x: gx + groupW / 2, y: f.H - m.b + 18, 'text-anchor': 'middle', 'class': 'ax-text' }, c));
            }
            var g = svgEl('g');
            g.appendChild(svgEl('rect', { x: gx, y: m.t, width: groupW, height: f.H - m.t - m.b, 'class': 'hit-area' }));
            o.series.forEach(function (s, si) {
                var v = s.vals[ci], top = y(v), h = f.H - m.b - top, bx = start + si * (barW + 2), rx = Math.min(4, barW / 2, h / 2);
                g.appendChild(svgEl('path', {
                    d: 'M' + bx + ' ' + (f.H - m.b) + 'v' + (-(h - rx)) + 'a' + rx + ' ' + rx + ' 0 0 1 ' + rx + ' ' + (-rx) +
                        'h' + (barW - 2 * rx) + 'a' + rx + ' ' + rx + ' 0 0 1 ' + rx + ' ' + rx + 'v' + (h - rx) + 'z',
                    'class': 'mk ' + s.cls
                }));
            });
            hit(g, o.tip(ci));
            f.svg.appendChild(g);
        });
        host.replaceChildren(f.svg);
    }

    /* ---------- scatter with state labels that avoid each other ---------- */
    function scatter(host, o) {
        var narrow = host.clientWidth < 460;
        var f = frame(host, o.label, narrow ? 320 : 340);
        var m = { l: narrow ? 44 : 62, r: 22, t: 14, b: 42 };
        var xMax = niceMax(Math.max.apply(null, o.pts.map(function (p) { return p.x; })) * 1.05);
        var yMax = niceMax(Math.max.apply(null, o.pts.map(function (p) { return p.y; })) * 1.05);
        var x = function (v) { return m.l + v / xMax * (f.W - m.l - m.r); };
        var y = function (v) { return f.H - m.b - v / yMax * (f.H - m.t - m.b); };

        ticks(yMax, 4).forEach(function (t) {
            f.svg.appendChild(svgEl('line', { x1: m.l, x2: f.W - m.r, y1: y(t), y2: y(t), 'class': t === 0 ? 'ax-base' : 'ax-grid' }));
            f.svg.appendChild(svgEl('text', { x: m.l - 8, y: y(t) + 4, 'text-anchor': 'end', 'class': 'ax-text' }, axisNum(narrow)(t)));
        });
        var xt = ticks(xMax, narrow ? 3 : 4);
        xt.forEach(function (t, i) {
            f.svg.appendChild(svgEl('text', { x: x(t), y: f.H - m.b + 18, 'text-anchor': i === xt.length - 1 ? 'end' : 'middle', 'class': 'ax-text' }, int(t)));
        });
        f.svg.appendChild(svgEl('text', { x: (m.l + f.W - m.r) / 2, y: f.H - 4, 'text-anchor': 'middle', 'class': 'ax-text' }, o.xTitle));

        var boxes = [];
        function free(b) {
            if (b.x < m.l || b.x + b.w > f.W - 2 || b.y < 0 || b.y + b.h > f.H - m.b) return false;
            return boxes.every(function (o2) { return b.x + b.w < o2.x || o2.x + o2.w < b.x || b.y + b.h < o2.y || o2.y + o2.h < b.y; });
        }
        // Reserve the dots first, so labels never cover a dot
        o.pts.forEach(function (p) { boxes.push({ x: x(p.x) - 5, y: y(p.y) - 5, w: 10, h: 10 }); });
        // Label the biggest states first
        o.pts.slice().sort(function (a, b) { return b.y - a.y; }).forEach(function (p) {
            var cx = x(p.x), cy = y(p.y), w = p.name.length * 6.4 + 4, h = 13;
            var tries = [[cx + 8, cy - h / 2], [cx - 8 - w, cy - h / 2], [cx - w / 2, cy - 8 - h], [cx - w / 2, cy + 8]];
            for (var t = 0; t < tries.length; t++) {
                var b = { x: tries[t][0], y: tries[t][1], w: w, h: h };
                if (free(b)) {
                    boxes.push(b);
                    f.svg.appendChild(svgEl('text', { x: b.x + 2, y: b.y + 10, 'class': 'pt-label' }, p.name));
                    p.labelled = true;
                    return;
                }
            }
        });
        o.pts.forEach(function (p) {
            var g = svgEl('g');
            g.appendChild(svgEl('circle', { cx: x(p.x), cy: y(p.y), r: 13, 'class': 'hit-area' }));
            g.appendChild(svgEl('circle', { cx: x(p.x), cy: y(p.y), r: 5, 'class': 'pt q1' }));
            hit(g, p.tip);
            f.svg.appendChild(g);
        });
        host.replaceChildren(f.svg);
        var missing = o.pts.filter(function (p) { return !p.labelled; }).map(function (p) { return p.name; });
        var note = host.parentNode.querySelector('.unlabelled');
        if (!note) { note = el('p', 'unlabelled'); host.parentNode.insertBefore(note, host.nextSibling); }
        note.textContent = missing.length ? 'Not labelled, to avoid overlap (hover or tap a dot): ' + missing.join(', ') + '.' : '';
    }

    /* ==========================================================
       The 10 charts
       ========================================================== */
    function build(d) {
        var pop = d.pop, types = d.types, change = d.change, top = d.top;
        var years = pop.map(function (r) { return r.crime_year; }).filter(function (v, i, a) { return a.indexOf(v) === i; }).sort();
        var byYear = years.map(function (yr) {
            var rows = pop.filter(function (r) { return r.crime_year === yr; });
            return { yr: yr, total: sum(rows, 'total_crimes'), violent: sum(rows, 'violent_crimes'), property: sum(rows, 'property_crimes') };
        });
        var y23 = pop.filter(function (r) { return r.crime_year === 2023; });
        var total23 = sum(y23, 'total_crimes');
        var drawers = [];
        function chart(id, fn) {
            var host = document.querySelector('[data-crime="' + id + '"]');
            if (!host) return;
            var tableDone = false;
            var draw = function () { fn(host, tableDone); tableDone = true; };
            drawers.push(draw);
            draw();
        }
        function addTableOnce(host, done, head, rows) { if (!done) table(host.parentNode, head, rows); }

        // 1. Total crimes, 2016 to 2023
        chart('c1', function (host, done) {
            lines(host, {
                label: 'Line chart: total crimes in Malaysia fell from 112,355 in 2016 to 52,444 in 2023.',
                xs: years, series: [{ name: 'Total', cls: 'q1', vals: byYear.map(function (b) { return b.total; }) }],
                tip: function (s, i, v) {
                    var prev = i ? byYear[i - 1].total : null;
                    return years[i] + ': ' + int(v) + ' crimes' + (prev ? ' (' + (v >= prev ? '+' : '−') + one(Math.abs(100 * (v - prev) / prev)) + '% on ' + years[i - 1] + ')' : '');
                }
            });
            addTableOnce(host, done, ['Year', 'Total crimes'], byYear.map(function (b) { return [String(b.yr), int(b.total)]; }));
        });

        // 2. Violent and property crimes by year
        chart('c2', function (host, done) {
            columns(host, {
                label: 'Clustered column chart: violent and property crimes each year from 2016 to 2023. Property crime is about four times violent crime every year.',
                cats: years,
                series: [
                    { name: 'Violent', cls: 'q2', vals: byYear.map(function (b) { return b.violent; }) },
                    { name: 'Property', cls: 'q1', vals: byYear.map(function (b) { return b.property; }) }
                ],
                tip: function (i) {
                    var b = byYear[i];
                    return b.yr + ': ' + int(b.violent) + ' violent, ' + int(b.property) + ' property (' + one(100 * b.property / b.total) + '% property)';
                }
            });
            addTableOnce(host, done, ['Year', 'Violent', 'Property', 'Property share'], byYear.map(function (b) {
                return [String(b.yr), int(b.violent), int(b.property), one(100 * b.property / b.total) + '%'];
            }));
        });

        // 3. Total crimes by state, 2023
        chart('c3', function (host, done) {
            var rows = y23.slice().sort(function (a, b) { return b.total_crimes - a.total_crimes; });
            hbars(host, {
                label: 'Bar chart: total crimes by state in 2023. Selangor is highest with 13,739.',
                rows: rows.map(function (r) {
                    return {
                        label: state(r.state_name), value: r.total_crimes, text: int(r.total_crimes),
                        tip: state(r.state_name) + ': ' + int(r.total_crimes) + ' crimes in 2023, ' + one(100 * r.total_crimes / total23) + '% of the national total'
                    };
                })
            });
            addTableOnce(host, done, ['State', 'Crimes, 2023', 'Share'], rows.map(function (r) {
                return [state(r.state_name), int(r.total_crimes), one(100 * r.total_crimes / total23) + '%'];
            }));
        });

        // 4. Crimes per 100,000 people by state, with a year selector (2020 to 2023 only)
        var sel = $('rate-year');
        var c4Index = drawers.length;
        chart('c4', function (host, done) {
            var yr = +sel.value;
            var rows = pop.filter(function (r) { return r.crime_year === yr; }).sort(function (a, b) { return b.crimes_per_100k - a.crimes_per_100k; });
            var cap = $('c4-year');
            if (cap) cap.textContent = String(yr);
            hbars(host, {
                label: 'Bar chart: crimes per 100,000 people by state in ' + yr + '. Highest: ' + state(rows[0].state_name) + ' at ' + one(rows[0].crimes_per_100k) + '.',
                tickFmt: function (t) { return int(t); },
                rows: rows.map(function (r, i) {
                    return {
                        label: state(r.state_name), value: r.crimes_per_100k, text: one(r.crimes_per_100k),
                        tip: state(r.state_name) + ', ' + yr + ': ' + one(r.crimes_per_100k) + ' crimes per 100,000 people (rank ' + (i + 1) + ' of ' + rows.length + '; ' + int(r.total_crimes) + ' crimes, population ' + int(r.population_k * 1000) + ')'
                    };
                })
            });
            if (!done) {
                var all = [];
                RATE_YEARS.forEach(function (yv) {
                    pop.filter(function (r) { return r.crime_year === yv; }).forEach(function (r) { all.push(r); });
                });
                var names = y23.slice().sort(function (a, b) { return b.crimes_per_100k - a.crimes_per_100k; }).map(function (r) { return r.state_name; });
                table(host.parentNode, ['State'].concat(RATE_YEARS.map(String)), names.map(function (n) {
                    return [state(n)].concat(RATE_YEARS.map(function (yv) {
                        return one(all.filter(function (r) { return r.state_name === n && r.crime_year === yv; })[0].crimes_per_100k);
                    }));
                }));
            }
        });
        sel.addEventListener('change', function () { hideTip(); drawers[c4Index](); });

        // 5. Crime rate in four states, 2020 to 2023
        chart('c5', function (host, done) {
            var four = [['W.P. Kuala Lumpur', 'q1'], ['Kedah', 'q2'], ['Selangor', 'q3'], ['Sarawak', 'q4']];
            var series = four.map(function (s) {
                return {
                    name: state(s[0]), cls: s[1],
                    vals: RATE_YEARS.map(function (yv) { return pop.filter(function (r) { return r.state_name === s[0] && r.crime_year === yv; })[0].crimes_per_100k; })
                };
            });
            lines(host, {
                label: 'Line chart: crimes per 100,000 people from 2020 to 2023 in Kuala Lumpur, Kedah, Selangor and Sarawak.',
                xs: RATE_YEARS, series: series, endLabels: true,
                tip: function (s, i, v) { return s.name + ', ' + RATE_YEARS[i] + ': ' + one(v) + ' per 100,000 people'; }
            });
            if (!done) {
                legend(host.parentNode.querySelector('.legend-slot'), series);
                table(host.parentNode, ['State'].concat(RATE_YEARS.map(String)), series.map(function (s) { return [s.name].concat(s.vals.map(one)); }));
            }
        });

        // 6. Change in crime by state, 2016 to 2023 (every state fell)
        chart('c6', function (host, done) {
            var rows = change.slice().sort(function (a, b) { return a.pct_change - b.pct_change; });
            hbars(host, {
                label: 'Bar chart: fall in crime by state from 2016 to 2023. Every state fell, Kuala Lumpur most (73.3%) and Sabah least (23.3%).',
                tickFmt: function (t) { return t ? '−' + int(t) + '%' : '0'; },
                max: 80,
                rows: rows.map(function (r) {
                    return {
                        label: state(r.state_name), value: r.pct_change, text: '−' + one(Math.abs(r.pct_change)) + '%', cls: 'q1',
                        tip: state(r.state_name) + ': ' + int(r.crimes_2016) + ' crimes in 2016, ' + int(r.crimes_2023) + ' in 2023 (−' + one(Math.abs(r.pct_change)) + '%)'
                    };
                })
            });
            addTableOnce(host, done, ['State', '2016', '2023', 'Change'], rows.map(function (r) {
                return [state(r.state_name), int(r.crimes_2016), int(r.crimes_2023), '−' + one(Math.abs(r.pct_change)) + '%'];
            }));
        });

        // 7. Crimes by type, 2023
        chart('c7', function (host, done) {
            var rows = types.filter(function (r) { return r.crime_year === 2023; }).sort(function (a, b) { return b.crimes - a.crimes; });
            var tot = sum(rows, 'crimes');
            hbars(host, {
                label: 'Bar chart: crimes by type in 2023. Other theft, break-ins and motorcycle theft are the three largest.',
                rows: rows.map(function (r) {
                    return {
                        label: TYPE[r.crime_type] || r.crime_type, value: r.crimes, text: int(r.crimes), cls: r.category === 'assault' ? 'q2' : 'q1',
                        tip: (TYPE[r.crime_type] || r.crime_type) + ' (' + CATEGORY[r.category] + '): ' + int(r.crimes) + ', ' + one(100 * r.crimes / tot) + '% of all crimes in 2023'
                    };
                })
            });
            if (!done) {
                legend(host.parentNode.querySelector('.legend-slot'), [{ name: 'Property', cls: 'q1' }, { name: 'Violent', cls: 'q2' }]);
                table(host.parentNode, ['Crime type', 'Category', 'Crimes, 2023', 'Share'], rows.map(function (r) {
                    return [TYPE[r.crime_type] || r.crime_type, CATEGORY[r.category], int(r.crimes), one(100 * r.crimes / tot) + '%'];
                }));
            }
        });

        // 8. Vehicle theft by type, 2016 to 2023
        chart('c8', function (host, done) {
            var kinds = [['theft motorcycle', 'q1'], ['theft motorcar', 'q2'], ['theft lorry', 'q3']];
            var series = kinds.map(function (k) {
                return {
                    name: TYPE[k[0]], cls: k[1],
                    vals: years.map(function (yv) { return types.filter(function (r) { return r.crime_type === k[0] && r.crime_year === yv; })[0].crimes; })
                };
            });
            lines(host, {
                label: 'Line chart: motorcycle, car and lorry theft from 2016 to 2023. All three fell; motorcycle theft stays the largest.',
                xs: years, series: series, endLabels: true,
                tip: function (s, i, v) { return s.name + ', ' + years[i] + ': ' + int(v); }
            });
            if (!done) {
                legend(host.parentNode.querySelector('.legend-slot'), series);
                table(host.parentNode, ['Year'].concat(series.map(function (s) { return s.name; })), years.map(function (yv, i) {
                    return [String(yv)].concat(series.map(function (s) { return int(s.vals[i]); }));
                }));
            }
        });

        // 9. Population and total crimes by state, 2023
        chart('c9', function (host, done) {
            scatter(host, {
                label: 'Scatter plot: population against total crimes for 14 states in 2023. Bigger states have more crime; Selangor sits far to the top right.',
                xTitle: 'Population, 2023 (thousands)',
                pts: y23.map(function (r) {
                    return {
                        name: state(r.state_name), x: r.population_k, y: r.total_crimes,
                        tip: state(r.state_name) + ': population ' + int(r.population_k * 1000) + ', ' + int(r.total_crimes) + ' crimes'
                    };
                })
            });
            addTableOnce(host, done, ['State', 'Population (thousands)', 'Crimes, 2023'], y23.slice().sort(function (a, b) { return b.population_k - a.population_k; }).map(function (r) {
                return [state(r.state_name), one(r.population_k), int(r.total_crimes)];
            }));
        });

        // 10. Top 10 police districts for property crime, 2023
        chart('c10', function (host, done) {
            var rows = top.slice().sort(function (a, b) { return b.property_crimes - a.property_crimes; });
            hbars(host, {
                label: 'Bar chart: the 10 police districts with the most property crime in 2023. Gombak, Selangor, is first with 1,402.',
                rows: rows.map(function (r) {
                    return {
                        label: r.district, value: r.property_crimes, text: int(r.property_crimes), cls: r.state_name === 'Selangor' ? 'q1' : 'q4',
                        tip: r.district + ' (' + state(r.state_name) + '): ' + int(r.property_crimes) + ' property crimes in 2023'
                    };
                })
            });
            if (!done) {
                legend(host.parentNode.querySelector('.legend-slot'), [{ name: 'In Selangor', cls: 'q1' }, { name: 'Other states', cls: 'q4' }]);
                table(host.parentNode, ['District', 'State', 'Property crimes, 2023'], rows.map(function (r) {
                    return [r.district, state(r.state_name), int(r.property_crimes)];
                }));
            }
        });

        var t;
        window.addEventListener('resize', function () {
            clearTimeout(t);
            t = setTimeout(function () { hideTip(); drawers.forEach(function (fn) { fn(); }); }, 150);
        });
        document.documentElement.classList.add('crime-ready');
    }

    function load(name) {
        return fetch(BASE + name).then(function (r) {
            if (!r.ok) throw new Error(name + ': ' + r.status);
            return r.text();
        }).then(parseCSV);
    }

    /* ---------- SQL colouring: keywords, functions, strings, numbers, comments ---------- */
    var KW = 'WITH|AS|SELECT|FROM|WHERE|AND|OR|NOT|GROUP|BY|ORDER|JOIN|ON|CASE|WHEN|THEN|ELSE|END|OVER|PARTITION|LIKE|DESC|ASC|INTEGER|VARCHAR|DISTINCT|HAVING|LIMIT';
    var FN = 'SUM|COUNT|ROUND|CAST|SUBSTR|RANK|LAG|AVG|MIN|MAX';
    var SQL_RE = new RegExp('(--[^\\n]*)|(\'(?:[^\']|\'\')*\')|("[^"]*")|\\b(' + KW + ')\\b|\\b(' + FN + ')(?=\\s*\\()|\\b(\\d+(?:\\.\\d+)?)\\b', 'g');
    document.querySelectorAll('pre code.lang-sql').forEach(function (code) {
        var src = code.textContent, out = document.createDocumentFragment(), last = 0, mt;
        while ((mt = SQL_RE.exec(src))) {
            if (mt.index > last) out.appendChild(document.createTextNode(src.slice(last, mt.index)));
            var cls = mt[1] ? 'tok-c' : mt[2] ? 'tok-s' : mt[3] ? 'tok-id' : mt[4] ? 'tok-k' : mt[5] ? 'tok-f' : 'tok-n';
            out.appendChild(el('span', cls, mt[0]));
            last = SQL_RE.lastIndex;
        }
        out.appendChild(document.createTextNode(src.slice(last)));
        code.replaceChildren(out);
    });

    var hosts = document.querySelectorAll('[data-crime]');
    if (!hosts.length) return;
    Promise.all([
        load('crime_population_state.csv'), load('crime_type_year.csv'),
        load('crime_change_state.csv'), load('crime_top_districts.csv')
    ]).then(function (res) {
        build({ pop: res[0], types: res[1], change: res[2], top: res[3] });
    }).catch(function () {
        hosts.forEach(function (h) {
            h.replaceChildren(el('p', 'chart-error', 'The chart could not load its data. The insight below gives the result.'));
        });
    });
})();
