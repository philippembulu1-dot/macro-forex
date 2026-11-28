/* Programme principal du terminal (sorti d'index.html le 29 nov. 2026, étape 3c). Script classique, même ordre d'exécution qu'avant. */
(function () {
  "use strict";
  var CUR = ["EUR", "USD", "GBP", "JPY", "CHF", "AUD", "CAD", "NZD"];
  var SYMS = CUR.slice(1);
  var FETCH_SYMS = SYMS.concat(["SEK"]); /* SEK sert uniquement au calcul du DXY */
  var ORDER = ["EUR", "GBP", "AUD", "NZD", "USD", "CAD", "CHF", "JPY"];
  var COL = { EUR: "#4da3ff", USD: "#3ddc97", GBP: "#c77dff", JPY: "#f4f1e8", CHF: "#ff6fa5", AUD: "#f2b01e", CAD: "#ff7a45", NZD: "#22d3dd" };

  function R(r, c) { return c === "EUR" ? 1 : r[c]; }
  function mk(base, quote) {
    return { id: base + quote, n: base + "/" + quote, base: base, quote: quote, dec: quote === "JPY" ? 2 : 4,
      f: function (r) { return R(r, quote) / R(r, base); } };
  }
  var PAIRS = [mk("EUR", "USD"), mk("GBP", "USD"), mk("USD", "JPY"), mk("USD", "CHF"), mk("AUD", "USD"),
    mk("USD", "CAD"), mk("NZD", "USD"), mk("EUR", "GBP"), mk("EUR", "JPY")];

  /* Instantané intégré (taux BCE, base EUR, un point par semaine). Sert de secours hors ligne. */
  var SNAP_ROWS = [
    ["2026-07-24",1.1377,0.85388,186.38,0.9302,1.6281,1.6026,1.9656],
    ["2026-07-31",1.1485,0.85573,184.03,0.9304,1.6365,1.6126,1.9589],
    ["2026-08-07",1.1535,0.85765,182.64,0.9347,1.6384,1.616,1.9646],
    ["2026-08-14",1.1567,0.8545,183.93,0.939,1.6333,1.6049,1.9642],
    ["2026-08-21",1.1699,0.8567,185.66,0.9353,1.6321,1.6074,1.9541],
    ["2026-08-28",1.1643,0.8572,185.92,0.9364,1.6183,1.613,1.9585],
    ["2026-09-04",1.1622,0.85898,181.59,0.9405,1.6134,1.6038,1.9755],
    ["2026-09-11",1.1592,0.85815,178.56,0.9451,1.6161,1.6064,1.9914],
    ["2026-09-18",1.146,0.8588,180.94,0.9462,1.6095,1.6056,2.0068],
    ["2026-09-25",1.1403,0.86045,179.7,0.9445,1.622,1.6127,2.0108],
    ["2026-10-02",1.1225,0.85033,176.99,0.9279,1.6176,1.5984,2.0002],
    ["2026-10-09",1.1206,0.84763,177.34,0.9313,1.6052,1.5942,1.9961],
    ["2026-10-16",1.1253,0.84385,177.82,0.9272,1.6171,1.5935,1.9868],
    ["2026-10-23",1.1193,0.83728,175.51,0.9227,1.5939,1.5665,1.9682]
  ];
  var SNAP = {};
  SNAP_ROWS.forEach(function (row) { var o = {}; SYMS.forEach(function (s, i) { o[s] = row[i + 1]; }); SNAP[row[0]] = o; });

  /* À mettre à jour à la main après chaque réunion ou publication. */
  var MACRO = [
    { b: "Fed", r: 4.0, i: 3.7, c: "USD", rate: "3,75–4,00 %", last: "+0,25 pt", when: "16 sept.", hike: true, cpi: "3,7 %", core: "2,6 %" },
    { b: "BCE", r: 2.5, i: 3.8, c: "EUR", rate: "2,50 %", last: "+0,25 pt", when: "10 sept.", hike: true, cpi: "3,8 %", core: "2,5 %" },
    { b: "Banque d'Angleterre", r: 3.75, i: 3.5, c: "GBP", rate: "3,75 %", last: "Maintien", when: "17 sept.", hike: false, cpi: "3,5 %", core: "2,8 %" },
    { b: "Banque du Japon", r: 1.25, i: 2.1, c: "JPY", rate: "1,25 %", last: "+0,25 pt", when: "18 sept.", hike: true, cpi: "2,1 %", core: "–" },
    { b: "BNS", r: 0.0, i: null, c: "CHF", rate: "0,00 %", last: "Maintien", when: "24 sept.", hike: false, cpi: "–", core: "–" },
    { b: "RBA", r: 4.6, i: null, c: "AUD", rate: "4,60 %", last: "+0,25 pt", when: "29 sept.", hike: true, cpi: "–", core: "–" },
    { b: "Banque du Canada", r: 2.5, i: null, c: "CAD", rate: "2,50 %", last: "+0,25 pt", when: "28 oct.", hike: true, cpi: "–", core: "–" }, /* 30 oct. : taux confirmé par la Banque du Canada (Valet, série V39079) */
    { b: "RBNZ", r: 2.75, i: null, c: "NZD", rate: "2,75 %", last: "+0,25 pt", when: "2 sept.", hike: true, cpi: "–", core: "–" }
  ];
  /* Calendriers officiels vérifiés le 27 oct. 2026. t:1 = provisoire. */
  var MEETINGS = [
    { d: "2026-10-28", b: "Fed", c: "USD" },
    { d: "2026-12-09", b: "Fed", c: "USD" },
    { d: "2027-01-27", b: "Fed", c: "USD", t: 1 },
    { d: "2027-03-17", b: "Fed", c: "USD", t: 1 },
    { d: "2027-04-28", b: "Fed", c: "USD", t: 1 },
    { d: "2027-06-09", b: "Fed", c: "USD", t: 1 },
    { d: "2027-07-28", b: "Fed", c: "USD", t: 1 },
    { d: "2027-09-15", b: "Fed", c: "USD", t: 1 },
    { d: "2027-10-27", b: "Fed", c: "USD", t: 1 },
    { d: "2027-12-08", b: "Fed", c: "USD", t: 1 },
    { d: "2026-10-29", b: "BCE", c: "EUR" },
    { d: "2026-12-17", b: "BCE", c: "EUR" },
    { d: "2027-02-04", b: "BCE", c: "EUR" },
    { d: "2027-03-18", b: "BCE", c: "EUR" },
    { d: "2027-04-29", b: "BCE", c: "EUR" },
    { d: "2027-06-10", b: "BCE", c: "EUR" },
    { d: "2027-07-22", b: "BCE", c: "EUR" },
    { d: "2027-09-09", b: "BCE", c: "EUR" },
    { d: "2027-10-28", b: "BCE", c: "EUR" },
    { d: "2027-12-16", b: "BCE", c: "EUR" },
    { d: "2026-11-05", b: "Banque d'Angleterre", c: "GBP" },
    { d: "2026-12-17", b: "Banque d'Angleterre", c: "GBP" }, /* BoE, calendrier 2026 publié en déc. 2024 */
    { d: "2027-02-04", b: "Banque d'Angleterre", c: "GBP" },
    { d: "2027-03-18", b: "Banque d'Angleterre", c: "GBP" },
    { d: "2027-04-29", b: "Banque d'Angleterre", c: "GBP" },
    { d: "2027-06-17", b: "Banque d'Angleterre", c: "GBP" },
    { d: "2027-07-29", b: "Banque d'Angleterre", c: "GBP" },
    { d: "2027-09-16", b: "Banque d'Angleterre", c: "GBP" },
    { d: "2027-11-04", b: "Banque d'Angleterre", c: "GBP" },
    { d: "2027-12-16", b: "Banque d'Angleterre", c: "GBP" },
    { d: "2026-10-30", b: "Banque du Japon", c: "JPY" },
    { d: "2026-12-18", b: "Banque du Japon", c: "JPY", t: 1 }, /* source secondaire (financecalendar), PDF officiel BoJ 2026 non lu */
    { d: "2027-01-22", b: "Banque du Japon", c: "JPY" }, { d: "2027-03-18", b: "Banque du Japon", c: "JPY" },
    { d: "2027-04-28", b: "Banque du Japon", c: "JPY" }, { d: "2027-06-11", b: "Banque du Japon", c: "JPY" },
    { d: "2027-07-22", b: "Banque du Japon", c: "JPY" }, { d: "2027-09-22", b: "Banque du Japon", c: "JPY" },
    { d: "2027-10-29", b: "Banque du Japon", c: "JPY" }, { d: "2027-12-17", b: "Banque du Japon", c: "JPY" }, /* BoJ, calendrier 2027 publié le 31 juil. 2026 */
    { d: "2026-12-10", b: "BNS", c: "CHF" },
    { d: "2027-03-18", b: "BNS", c: "CHF" },
    { d: "2027-06-24", b: "BNS", c: "CHF" },
    { d: "2027-09-23", b: "BNS", c: "CHF" },
    { d: "2026-11-03", b: "RBA", c: "AUD" },
    { d: "2027-02-09", b: "RBA", c: "AUD" },
    { d: "2027-03-23", b: "RBA", c: "AUD" },
    { d: "2027-05-04", b: "RBA", c: "AUD" },
    { d: "2027-06-22", b: "RBA", c: "AUD" },
    { d: "2027-08-10", b: "RBA", c: "AUD" },
    { d: "2027-09-21", b: "RBA", c: "AUD" },
    { d: "2027-11-02", b: "RBA", c: "AUD" },
    { d: "2027-12-14", b: "RBA", c: "AUD" },
    { d: "2026-10-28", b: "Banque du Canada", c: "CAD" },
    { d: "2026-12-09", b: "Banque du Canada", c: "CAD" },
    { d: "2027-01-27", b: "Banque du Canada", c: "CAD" },
    { d: "2027-03-03", b: "Banque du Canada", c: "CAD" },
    { d: "2027-04-28", b: "Banque du Canada", c: "CAD" },
    { d: "2027-06-02", b: "Banque du Canada", c: "CAD" },
    { d: "2027-07-21", b: "Banque du Canada", c: "CAD" },
    { d: "2027-09-08", b: "Banque du Canada", c: "CAD" },
    { d: "2027-10-27", b: "Banque du Canada", c: "CAD" },
    { d: "2027-12-08", b: "Banque du Canada", c: "CAD" },
    { d: "2026-10-28", b: "RBNZ", c: "NZD" },
    { d: "2026-12-09", b: "RBNZ", c: "NZD" },
    { d: "2027-02-10", b: "RBNZ", c: "NZD" },
    { d: "2027-03-17", b: "RBNZ", c: "NZD" },
    { d: "2027-05-05", b: "RBNZ", c: "NZD" },
    { d: "2027-06-16", b: "RBNZ", c: "NZD" }
  ]; MEETINGS.sort(function (a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : 0; });
  var CHECKS = [
    "Je connais la direction de fond (graphique journalier).",
    "Aucune décision de banque centrale ni inflation dans les prochaines heures.",
    "Mon stop est placé et il tient compte de la volatilité.",
    "Je risque 1 % du capital ou moins.",
    "Le gain visé vaut au moins 2 fois le risque.",
    "Je n'ai pas déjà une position corrélée ouverte.",
    "Je ne cherche pas à me refaire après une perte."
  ];

  var $ = function (id) { return document.getElementById(id); };
  var state = { data: SNAP, live: false, sel: "EURUSD", win: 92, gold: null, btc: null, goldLive: false, goldTs: 0 };
  var tapePairs = "";
  var NS = "http://www.w3.org/2000/svg";

  function fmt(v, d) { return v.toFixed(d).replace(".", ","); }
  function pct(v) { return (v >= 0 ? "+" : "−") + Math.abs(v).toFixed(2).replace(".", ",") + " %"; }
  function parseD(s) { return new Date(s + "T00:00:00"); }
  var SHORTD = {}, LONGD = {}; /* mémo : mêmes dates formatées des milliers de fois à chaque rendu */
  function shortD(s) { var k = String(s); return SHORTD[k] || (SHORTD[k] = parseD(s).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })); }
  function longD(s) { var k = String(s); return LONGD[k] || (LONGD[k] = parseD(s).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "long", year: "numeric" })); }
  function cls(v) { return v >= 0 ? "up" : "down"; }
  function pairOf(p) { return PAIRS.filter(function (x) { return x.id === p; })[0]; }
  function dates() { return Object.keys(state.data).sort(); }
  function series(p) { return dates().map(function (d) { return { d: d, v: p.f(state.data[d]) }; }); }
  function change7(s) {
    var last = s[s.length - 1], cut = parseD(last.d).getTime() - 7 * 864e5, base = s[0];
    for (var i = s.length - 1; i >= 0; i--) { if (parseD(s[i].d).getTime() <= cut) { base = s[i]; break; } }
    return (last.v / base.v - 1) * 100;
  }
  function changeAll(s) { return (s[s.length - 1].v / s[0].v - 1) * 100; }

  /* ---------- Force des devises ---------- */
  function strengthOver(ds) {
    var base = state.data[ds[0]], out = {};
    CUR.forEach(function (x) {
      out[x] = ds.map(function (d) {
        var r = state.data[d], sum = 0, n = 0;
        CUR.forEach(function (y) {
          if (y === x) return;
          sum += (R(r, y) / R(r, x)) / (R(base, y) / R(base, x)) - 1; n++;
        });
        return sum / n * 100;
      });
    });
    return out;
  }
  function windowDates(days) {
    var ds = dates(), last = parseD(ds[ds.length - 1]).getTime();
    var w = ds.filter(function (d) { return parseD(d).getTime() >= last - days * 864e5; });
    return w.length >= 3 ? w : ds.slice(-3);
  }
  function riskScore() {
    var s = strengthOver(dates()), end = function (c) { var a = s[c]; return a[a.length - 1]; };
    var on = (end("AUD") + end("NZD") + end("CAD")) / 3, off = (end("JPY") + end("CHF")) / 2;
    return Math.max(0, Math.min(100, Math.round(50 + (on - off) * 8)));
  }
  function pairName(a, b) { return ORDER.indexOf(a) < ORDER.indexOf(b) ? [a, b] : [b, a]; }

  /* ---------- Calculs de trading ---------- */
  function pipSize(p) { return p.quote === "JPY" ? 0.01 : 0.0001; }
  function usdPer(c, r) { return c === "USD" ? 1 : r.USD / R(r, c); }
  function pipValueUSD(p, r) { return pipSize(p) * 100000 * usdPer(p.quote, r); }
  function sizing(o) {
    var dist = o.dir === "buy" ? o.entry - o.stop : o.stop - o.entry;
    if (!(o.balance > 0) || !(o.riskPct > 0) || !(o.entry > 0) || !(o.stop > 0) || !(o.rr > 0)) return { err: "Renseignez un capital, un risque, un prix d'entrée, un stop et un ratio supérieurs à zéro." };
    if (!(dist > 0)) return { err: o.dir === "buy" ? "Pour un achat, le stop doit être sous le prix d'entrée." : "Pour une vente, le stop doit être au-dessus du prix d'entrée." };
    var pips = Math.round(dist / pipSize(o.pair) * 100) / 100, pv = pipValueUSD(o.pair, o.rates), riskUSD = o.balance * o.riskPct / 100;
    var lots = Math.floor(riskUSD / (pips * pv) * 100 + 1e-6) / 100;
    var realRisk = lots * pips * pv;
    return { pips: pips, pipValue: pv, lots: lots, units: Math.round(lots * 100000), riskUSD: riskUSD, realRisk: realRisk,
      target: o.dir === "buy" ? o.entry + dist * o.rr : o.entry - dist * o.rr, reward: realRisk * o.rr, be: 100 / (1 + o.rr) };
  }

  /* ---------- Dessin ---------- */
  function el(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function txt(parent, x, y, s, anchor, extra) {
    var t = el("text", { x: x, y: y, "text-anchor": anchor || "start" }, parent);
    t.textContent = s;
    if (extra) for (var k in extra) t.setAttribute(k, extra[k]);
    return t;
  }

  var cur = null;
  function drawPair() {
    var p = pairOf(state.sel), s = series(p), n = s.length, svg = $("chart");
    var W = 300, H = 170, L = 4, Rm = 46, T = 10, B = 20, min = Infinity, max = -Infinity;
    s.forEach(function (q) { if (q.v < min) min = q.v; if (q.v > max) max = q.v; });
    var pad = (max - min) * 0.12 || 0.001, lo = min - pad, hi = max + pad;
    var sx = function (i) { return L + (W - L - Rm) * i / (n - 1); };
    var sy = function (v) { return T + (H - T - B) * (1 - (v - lo) / (hi - lo)); };
    svg.textContent = "";
    var defs = el("defs", {}, svg), gr = el("linearGradient", { id: "gA", x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
    el("stop", { offset: 0, "stop-color": "#f2b01e", "stop-opacity": 0.28 }, gr);
    el("stop", { offset: 1, "stop-color": "#f2b01e", "stop-opacity": 0 }, gr);
    for (var k = 0; k < 4; k++) {
      var v = lo + (hi - lo) * k / 3, y = sy(v);
      el("line", { x1: L, x2: W - Rm, y1: y, y2: y, stroke: "#1c1a12", "stroke-width": 1 }, svg);
      txt(svg, W - Rm + 6, y + 3, fmt(v, p.dec));
    }
    var d = s.map(function (q, i) { return (i ? "L" : "M") + sx(i).toFixed(1) + " " + sy(q.v).toFixed(1); }).join(" ");
    el("path", { d: d + " L" + sx(n - 1).toFixed(1) + " " + (H - B) + " L" + sx(0).toFixed(1) + " " + (H - B) + " Z", fill: "url(#gA)" }, svg);
    el("path", { d: d, fill: "none", stroke: "#f2b01e", "stroke-width": 1.8, "stroke-linejoin": "round" }, svg);
    var mid = Math.floor((n - 1) / 2);
    txt(svg, sx(0), H - 5, shortD(s[0].d), "start"); txt(svg, sx(mid), H - 5, shortD(s[mid].d), "middle"); txt(svg, sx(n - 1), H - 5, shortD(s[n - 1].d), "end");
    el("line", { id: "xh", y1: T, y2: H - B, stroke: "#8d8878", "stroke-width": 1, "stroke-dasharray": "3 3", visibility: "hidden" }, svg);
    el("circle", { id: "dot", r: 4, cx: sx(n - 1), cy: sy(s[n - 1].v), fill: "#f2b01e", stroke: "#0d0d0f", "stroke-width": 2 }, svg);
    cur = { s: s, p: p, sx: sx, sy: sy, W: W, L: L, Rm: Rm };
    $("pairName").textContent = p.n;
    var c7 = change7(s), c3 = changeAll(s);
    $("chg7").textContent = pct(c7); $("chg7").className = cls(c7);
    $("chg3m").textContent = pct(c3); $("chg3m").className = cls(c3);
    showPoint(n - 1, true);
  }
  function showPoint(i, isLast) {
    var q = cur.s[i];
    $("price").textContent = fmt(q.v, cur.p.dec);
    $("asof").textContent = (isLast ? "Dernier cours · " : "") + longD(q.d);
    var xh = $("xh"), dot = $("dot");
    xh.setAttribute("x1", cur.sx(i)); xh.setAttribute("x2", cur.sx(i)); xh.setAttribute("visibility", isLast ? "hidden" : "visible");
    dot.setAttribute("cx", cur.sx(i)); dot.setAttribute("cy", cur.sy(q.v));
  }

  var SW = null;
  function drawStrength() {
    var ds = windowDates(state.win), S = strengthOver(ds), n = ds.length, svg = $("strength");
    var W = 760, H = 340, L = 50, Rm = 50, T = 12, B = 24, min = 0, max = 0;
    CUR.forEach(function (c) { S[c].forEach(function (v) { if (v < min) min = v; if (v > max) max = v; }); });
    var pad = (max - min) * 0.1 || 0.1; min -= pad; max += pad;
    var sx = function (i) { return L + (W - L - Rm) * i / (n - 1); };
    var sy = function (v) { return T + (H - T - B) * (1 - (v - min) / (max - min)); };
    svg.textContent = "";
    var step = (max - min) > 6 ? 2 : (max - min) > 3 ? 1 : 0.5;
    for (var g = Math.ceil(min / step) * step; g <= max; g += step) {
      el("line", { x1: L, x2: W - Rm, y1: sy(g), y2: sy(g), stroke: g === 0 ? "#4a4430" : "#1c1a12", "stroke-width": 1, "stroke-dasharray": g === 0 ? "4 4" : "" }, svg);
      txt(svg, L - 6, sy(g) + 3, (g > 0 ? "+" : g < 0 ? "−" : "") + Math.abs(g).toFixed(1).replace(".", ",") + " %", "end");
    }
    var order = CUR.slice().sort(function (a, b) { return S[b][n - 1] - S[a][n - 1]; });
    order.forEach(function (c) {
      var d = S[c].map(function (v, i) { return (i ? "L" : "M") + sx(i).toFixed(1) + " " + sy(v).toFixed(1); }).join(" ");
      el("path", { d: d, fill: "none", stroke: COL[c], "stroke-width": 1.8, "stroke-linejoin": "round", "stroke-linecap": "round" }, svg);
    });
    var ys = order.map(function (c) { return { c: c, y: sy(S[c][n - 1]) }; });
    for (var i = 1; i < ys.length; i++) { if (ys[i].y - ys[i - 1].y < 15) ys[i].y = ys[i - 1].y + 15; }
    var over = ys[ys.length - 1].y - (H - B); if (over > 0) ys.forEach(function (o) { o.y -= over; });
    ys.forEach(function (o) {
      el("rect", { x: W - Rm + 4, y: o.y - 7, width: 38, height: 14, fill: COL[o.c] }, svg);
      txt(svg, W - Rm + 23, o.y + 3.5, o.c, "middle", { style: "fill:#0a0a0a;font-weight:600" });
    });
    var mid = Math.floor((n - 1) / 2);
    txt(svg, sx(0), H - 6, shortD(ds[0]), "start"); txt(svg, sx(mid), H - 6, shortD(ds[mid]), "middle"); txt(svg, sx(n - 1), H - 6, shortD(ds[n - 1]), "end");
    el("line", { id: "sxh", y1: T, y2: H - B, stroke: "#8d8878", "stroke-width": 1, "stroke-dasharray": "3 3", visibility: "hidden" }, svg);
    SW = { ds: ds, S: S, n: n, sx: sx, W: W, L: L, Rm: Rm, order: order };
    drawReadout(n - 1, true);
    drawRank(S, n);
  }
  function drawReadout(i, isLast) {
    var h = SW.order.map(function (c) {
      var v = SW.S[c][i];
      return '<span class="ro"><i style="background:' + COL[c] + '"></i><b>' + c + '</b><span class="' + cls(v) + '">' + pct(v) + "</span></span>";
    }).join("");
    $("readout").innerHTML = h;
    var xh = $("sxh");
    if (xh) { xh.setAttribute("x1", SW.sx(i)); xh.setAttribute("x2", SW.sx(i)); xh.setAttribute("visibility", isLast ? "hidden" : "visible"); }
  }
  function drawRank(S, n) {
    var order = CUR.slice().sort(function (a, b) { return S[b][n - 1] - S[a][n - 1]; });
    var mx = Math.max.apply(null, order.map(function (c) { return Math.abs(S[c][n - 1]); })) || 1;
    $("rank").innerHTML = order.map(function (c) {
      var v = S[c][n - 1], w = Math.abs(v) / mx * 50;
      return '<div class="rk"><b>' + c + '</b><div class="bar"><i style="background:' + COL[c] + ";width:" + w.toFixed(1) + "%;" + (v >= 0 ? "left:50%" : "right:50%") + '"></i></div><span class="v ' + cls(v) + '">' + pct(v) + "</span></div>";
    }).join("");
    $("rankWin").textContent = state.win === 30 ? "1 mois" : "3 mois";
    var top = order[0], bot = order[order.length - 1], pr = pairName(top, bot), buy = pr[0] === top;
    $("idea").innerHTML = "Écart maximal : <b>" + top + "</b> fort, <b>" + bot + "</b> faible. Paire à surveiller : <b>" + pr[0] + "/" + pr[1] + "</b>, biais " + (buy ? "haussier" : "baissier") + ". C'est une piste de lecture, pas un signal : confirmez avec le graphique et l'agenda.";
  }

  function drawGauge() {
    var s = riskScore(), svg = $("gauge");
    svg.textContent = "";
    var pt = function (a, r) { var t = a * Math.PI / 180; return [100 - r * Math.cos(t), 100 - r * Math.sin(t)]; };
    var arc = function (a0, a1, color) {
      var p0 = pt(a0, 80), p1 = pt(a1, 80);
      el("path", { d: "M" + p0[0].toFixed(1) + " " + p0[1].toFixed(1) + " A80 80 0 0 1 " + p1[0].toFixed(1) + " " + p1[1].toFixed(1), fill: "none", stroke: color, "stroke-width": 12 }, svg);
    };
    arc(0, 71, "#c4382e"); arc(73, 107, "#f2b01e"); arc(109, 180, "#2fb27a");
    var tip = pt(s * 1.8, 64);
    el("line", { x1: 100, y1: 100, x2: tip[0].toFixed(1), y2: tip[1].toFixed(1), stroke: "#ece8dc", "stroke-width": 2.5, "stroke-linecap": "round" }, svg);
    el("circle", { cx: 100, cy: 100, r: 5, fill: "#ece8dc" }, svg);
    var t = txt(svg, 100, 124, String(s), "middle"); t.setAttribute("style", "fill:#ece8dc;font:600 22px var(--font-mono)");
    txt(svg, 14, 118, "0", "start"); txt(svg, 186, 118, "100", "end");
    var lbl = $("gaugeLbl"), z = s < 40 ? "RISK-OFF" : s > 60 ? "RISK-ON" : "NEUTRE";
    lbl.textContent = z; lbl.style.color = s < 40 ? "var(--down)" : s > 60 ? "var(--up)" : "var(--amber)";
  }

  function spark(s) {
    var min = Infinity, max = -Infinity, w = 84, h = 24, n = s.length;
    s.forEach(function (p) { if (p.v < min) min = p.v; if (p.v > max) max = p.v; });
    var span = (max - min) || 1, pts = s.map(function (p, i) { return [(i / (n - 1)) * (w - 4) + 2, h - 3 - ((p.v - min) / span) * (h - 6)]; });
    var e = pts[n - 1];
    return '<svg class="spark" viewBox="0 0 ' + w + " " + h + '" aria-hidden="true"><polyline points="' + pts.map(function (q) { return q[0].toFixed(1) + "," + q[1].toFixed(1); }).join(" ") +
      '" fill="none" stroke="#8d8878" stroke-width="1.3" stroke-linejoin="round"/><circle cx="' + e[0].toFixed(1) + '" cy="' + e[1].toFixed(1) + '" r="2.2" fill="#f2b01e"/></svg>';
  }
  function renderPairs() {
    var h = '<div class="row head"><span>Paire</span><span class="r">Cours</span><span class="r">7 j</span><span></span></div>', tape = '<div class="t lbl">7 J</div>';
    PAIRS.forEach(function (p) {
      var s = series(p), last = s[s.length - 1].v, c7 = change7(s);
      h += '<button class="row" type="button" data-id="' + p.id + '" aria-pressed="' + (p.id === state.sel) + '"><span class="pn">' + p.n + '</span><span class="r">' + fmt(last, p.dec) +
        '</span><span class="r ' + cls(c7) + '">' + pct(c7) + "</span>" + spark(s) + "</button>";
      tape += '<div class="t"><b>' + p.n.replace("/", "") + "</b><span>" + fmt(last, p.dec) + '</span><small class="' + cls(c7) + '">' + pct(c7) + "</small></div>";
    });
    $("pairs").innerHTML = h; tapePairs = tape; renderTape();
  }

  function renderMacro() {
    /* 28 nov. 2026 : banques classées par date de leur prochaine réunion (ordre chronologique), taux réel et prochaine réunion ajoutés */
    var today = new Date(); today.setHours(0, 0, 0, 0);
    var nextOf = function (c) { return MEETINGS.filter(function (x) { return x.c === c && parseD(x.d) >= today; }).sort(function (a, b) { return a.d < b.d ? -1 : 1; })[0] || null; };
    $("macro").innerHTML = MACRO.slice().sort(function (a, b) { var x = nextOf(a.c), y = nextOf(b.c); return (x ? x.d : "9") < (y ? y.d : "9") ? -1 : 1; }).map(function (m) {
      var ck = autoChecks(m), pr = AUTO ? policyRate(m) : null, rateCell = m.rate + ck.rate, dec = '<span class="tag' + (m.hike ? " hike" : "") + '">' + m.last + "</span> <small>" + m.when + "</small>";
      if (pr && pr.auto) {
        rateCell = (m.c === "USD" ? fmt(pr.v - 0.25, 2) + "–" + fmt(pr.v, 2) : fmt(pr.v, 2)) + ' %<br><small title="' + esc(pr.src) + '">auto · ' + esc(pr.src) + " " + shortD(pr.d) + "</small>" + (Math.abs(pr.v - m.r) > 0.01 && ageDays(MANUAL[0].d) <= 14 ? ' <span class="ck bad" title="La saisie manuelle indique ' + esc(m.rate) + '">⚠</span>' : ""); /* une saisie ancienne n'est plus comparée */
        if (pr.since && pr.prev !== null) { var dd = pr.v - pr.prev; dec = '<span class="tag' + (dd > 0 ? " hike" : "") + '">' + (dd > 0 ? "+" : "−") + fmt(Math.abs(dd), 2) + " pt</span> <small>" + (pr.recent ? "après le " + shortD(pr.since) : "effectif le " + shortD(pr.since)) + " · auto</small>"; }
      }
      var ci = m.c === "USD" ? AUTO && AUTO.derived && AUTO.derived.us_cpi : AUTO && AUTO.national && AUTO.national["cpi_" + ({ EUR: "EZ", GBP: "GB", CAD: "CA", CHF: "CH", AUD: "AU", JPY: "JP", NZD: "NZ" })[m.c]], cpiCell = m.cpi + ck.cpi;
      if (ci && ageDays(ci.last_obs || ci.asof) <= 75) cpiCell = fmt(ci.v, 1) + ' %<br><small' + (ci.note ? ' title="' + esc(ci.note) + '"' : "") + '>auto · ' + MOIS[parseInt(String(ci.asof).slice(5, 7), 10) - 1] + (ci.note ? " ⓘ" : "") + "</small>";
      else { var ic = indAuto("cpi", m.c); /* même chiffre que le tableau « Indicateurs macro » (calendrier si pas de source officielle récente) */
        if (ic) cpiCell = fmt(ic.v, 1) + ' %<br><small title="' + esc(ic.src) + '">auto · ' + esc(ic.per) + "</small>"; else cpiCell += manTag(MANUAL[0].d); }
      if (!(pr && pr.auto)) rateCell += manTag(MANUAL[0].d);
      var cr = AUTO && AUTO.core && AUTO.core[({ USD: "US", EUR: "EZ", GBP: "GB", JPY: "JP", CHF: "CH", AUD: "AU", CAD: "CA", NZD: "NZ" })[m.c]], coreCell = m.core + (m.core !== "–" ? " <small>man.</small>" : "");
      /* même règle que le tableau « Indicateurs macro » (indAuto), pour afficher partout le même chiffre */
      var ia = indAuto("core", m.c);
      if (ia) coreCell = fmt(ia.v, 1) + ' %<br><small title="' + esc(ia.src) + '">auto · ' + esc(ia.per) + "</small>";
      else if (cr && ageDays(cr.asof) <= 150) coreCell = fmt(cr.v, 1) + ' %<br><small title="' + esc(cr.via) + '">auto · ' + MOIS[parseInt(String(cr.asof).slice(5, 7), 10) - 1] + "</small>";
      /* taux réel = taux directeur (Fed : milieu de fourchette) − inflation sous-jacente */
      var rv = pr && pr.auto ? (m.c === "USD" ? pr.v - 0.125 : pr.v) : m.r, cv = ia ? ia.v : cr && ageDays(cr.asof) <= 150 ? cr.v : null, real = cv === null || rv === null || rv === undefined ? null : rv - cv;
      var realCell = real === null ? "–" : '<span class="' + (real > 0.5 ? "up" : real < -0.5 ? "down" : "") + '">' + (real >= 0 ? "+" : "−") + fmt(Math.abs(real), 1) + " pt</span><br><small>" + (real > 0.5 ? "restrictif" : real < -0.5 ? "accommodant" : "neutre") + "</small>";
      var nx = nextOf(m.c), nd = nx ? Math.round((parseD(nx.d) - today) / 864e5) : null, nextCell = nx ? parseD(nx.d).toLocaleDateString("fr-FR", { day: "numeric", month: "short" }) + "<br><small>" + (nd === 0 ? "aujourd'hui" : nd === 1 ? "demain" : "dans " + nd + " j") + (nx.t ? " · provisoire" : "") + "</small>" : "–";
      return '<tr data-det="rate:' + m.c + '"><td><b>' + m.b + "</b> <small>" + m.c + '</small> <span class="more">›</span></td><td class="r num">' + rateCell + "</td><td>" + dec + '</td><td class="r num">' + nextCell + '</td><td class="r num">' + cpiCell + '</td><td class="r num col-core">' + coreCell + '</td><td class="r num">' + realCell + "</td></tr>";
    }).join("");
    renderCbHist(); renderProbasX(); renderFedSpeak(); renderCbSurp(); renderCbVotes(); renderRstar(); renderMof();
  }
  /* Historique des décisions de taux (28 nov. 2026) : toutes les banques, de la plus récente à la plus ancienne,
     d'après la série quotidienne de la BRI (date d'effet). Robot : bis_rate() → policy[devise].dec */
  function renderCbHist() {
    var box = $("cbhistBody"); if (!box) return;
    var P = (AUTO && AUTO.policy) || {}, all = [], cum = [];
    MACRO.forEach(function (m) {
      var p = P[m.c]; if (!p || !p.dec) return;
      p.dec.forEach(function (d) { all.push({ d: d[0], v: d[1], ch: d[2], b: m.b, c: m.c }); });
      var lim = new Date(Date.now() - 365 * 864e5).toISOString().slice(0, 10), s = 0, n = 0;
      p.dec.forEach(function (d) { if (d[0] >= lim) { s += d[2]; n++; } });
      cum.push({ b: m.b, c: m.c, s: s, n: n, v: p.v });
    });
    if (!all.length) { box.innerHTML = '<p class="note pad">L\'historique arrive au prochain passage du robot (série quotidienne de la BRI).</p>'; return; }
    all.sort(function (a, b) { return a.d < b.d ? 1 : -1; });
    var rng = function (c, v) { return c === "USD" ? fmt(v - 0.125, 2) + "–" + fmt(v + 0.125, 2) + " %" : fmt(v, 2) + " %"; }; /* Fed : fourchette */
    var pt = function (v) { return '<span class="' + (v > 0 ? "up" : v < 0 ? "down" : "") + '">' + (v > 0 ? "+" : "−") + fmt(Math.abs(v), 2) + " pt</span>"; };
    box.innerHTML = '<div class="tbl"><table><thead><tr><th>Date d\'effet</th><th>Banque</th><th class="r">Décision</th><th class="r">Nouveau taux</th></tr></thead><tbody>' +
      all.slice(0, 24).map(function (x) { return "<tr><td>" + parseD(x.d).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" }) + "</td><td><b>" + x.b + "</b> <small>" + x.c + '</small></td><td class="r num">' + (x.ch > 0 ? "hausse " : "baisse ") + pt(x.ch) + '</td><td class="r num">' + rng(x.c, x.v) + "</td></tr>"; }).join("") + "</tbody></table></div>" +
      '<h3 class="pad" style="margin:12px 0 4px;font-size:12px">Sur 12 mois</h3><div class="tbl"><table><thead><tr><th>Banque</th><th class="r">Décisions</th><th class="r">Variation cumulée</th><th class="r">Taux actuel</th></tr></thead><tbody>' +
      cum.sort(function (a, b) { return b.s - a.s; }).map(function (x) { return "<tr><td><b>" + x.b + "</b> <small>" + x.c + '</small></td><td class="r num">' + x.n + '</td><td class="r num">' + (x.n ? pt(x.s) : "inchangé") + '</td><td class="r num">' + rng(x.c, x.v) + "</td></tr>"; }).join("") + "</tbody></table></div>" +
      '<p class="note">Date d\'effet du nouveau taux (souvent le lendemain de la réunion), série quotidienne de la Banque des règlements internationaux, publiée avec quelques jours de retard : une décision très récente apparaît d\'abord dans « Dernière décision » (sources nationales). Fed : fourchette cible (la BRI publie son milieu).</p>';
    var newest = all[0]; $("cbhistMeta").innerHTML = "BRI · dernière décision " + shortD(newest.d);
  }
  /* Probabilités de taux des autres banques centrales (29 nov. 2026) : calcul publié par Central Bank Watch (site tiers
     gratuit) à partir des contrats à terme de taux courts ; robot do_cbwatch → AUTO.cbprob */
  var CBN = { USD: "Fed", EUR: "BCE", GBP: "Banque d'Angleterre", JPY: "Banque du Japon", CHF: "BNS", AUD: "RBA", CAD: "Banque du Canada", NZD: "RBNZ" };
  function cbWhat(w) {
    if (!w) return null; var m = /(\d+)\s*bp\s*(hike|cut)/i.exec(w);
    if (m) return (/hike/i.test(m[2]) ? "hausse de " : "baisse de ") + fmt(+m[1] / 100, 2) + " pt";
    return /no change|hold/i.test(w) ? "maintien du taux" : w;
  }
  function renderProbasX() {
    var box = $("probasxBody"); if (!box) return;
    var P = AUTO && AUTO.cbprob && AUTO.cbprob.b;
    if (!P) { box.innerHTML = '<p class="note pad">Les probabilités arrivent au prochain passage du robot.</p>'; return; }
    var rows = Object.keys(P).map(function (c) { return { c: c, x: P[c] }; }).sort(function (a, b) { return a.x.meet < b.x.meet ? -1 : 1; });
    var h = '<div class="tbl"><table><thead><tr><th>Banque</th><th class="r">Prochaine réunion</th><th>Issue la plus probable</th><th class="r">Probabilité</th><th>Calcul du</th></tr></thead><tbody>' +
      rows.map(function (r) { var x = r.x, w = cbWhat(x.what), nd = Math.round((parseD(x.meet) - new Date(new Date().setHours(0, 0, 0, 0))) / 864e5);
        return "<tr><td><b>" + CBN[r.c] + "</b> <small>" + r.c + '</small></td><td class="r num">' + shortD(x.meet) + "<br><small>dans " + nd + " j</small></td><td>" + (w ? '<span class="' + (/hausse/.test(w) ? "up" : /baisse/.test(w) ? "down" : "") + '">' + esc(w) + "</span>" : '<small>non publiée pour cette banque</small>') + '</td><td class="r num"><b>' + (x.p !== null && x.p !== undefined ? fmt(x.p, 0) + " %" : "–") + "</b></td><td>" + shortD(x.asof) + " " + badge(ageDays(x.asof) <= 3 ? "ok" : "old") + "</td></tr>"; }).join("") + "</tbody></table></div>";
    var E = P.EUR && P.EUR.path;
    if (E && E.length) {
      h += '<h3 class="pad" style="margin:12px 0 4px;font-size:12px">BCE : trajectoire attendue, réunion par réunion</h3><div class="tbl"><table><thead><tr><th>Réunion</th><th class="r">Taux de dépôt attendu</th><th class="r">Taux plus haut qu\'aujourd\'hui</th><th class="r">Inchangé</th><th class="r">Plus bas</th></tr></thead><tbody>' +
        E.map(function (r) { return "<tr><td>" + parseD(r.d).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" }) + '</td><td class="r num"><b>' + fmt(r.rate, 2) + ' %</b></td><td class="r num"><span class="up">' + (r.up === null ? "–" : fmt(r.up, 1) + " %") + '</span></td><td class="r num">' + (r.same === null ? "–" : fmt(r.same, 1) + " %") + '</td><td class="r num"><span class="down">' + (r.down === null ? "–" : fmt(r.down, 1) + " %") + "</span></td></tr>"; }).join("") + "</tbody></table></div>";
    }
    h += '<p class="note">Probabilités implicites calculées et publiées gratuitement chaque jour par <a href="https://centralbank.watch/" target="_blank" rel="noopener">Central Bank Watch</a> (site tiers, non officiel) à partir des contrats à terme de taux courts de chaque devise ; BCE : contrats €STR. Les colonnes « plus haut / inchangé / plus bas » sont cumulées depuis aujourd\'hui : la probabilité d\'une réunion inclut les mouvements attendus avant elle. Pour la Fed, le calcul du terminal sur les contrats fed funds (panneau ci-dessus) reste la référence. Banque du Canada et RBNZ : le site ne publie pas de probabilité, seulement la date de réunion.</p>';
    box.innerHTML = h;
    $("probasxMeta").innerHTML = "Central Bank Watch · " + shortD(AUTO.cbprob.fetched.slice(0, 10));
  }
  /* ---------- Outils des banques centrales (29 nov. 2026) ---------- */
  var CB_FX = { USD: ["dxy", 1, "Dollar (DXY)"], EUR: ["eur", 1, "EUR/USD"], GBP: ["gbp", 1, "GBP/USD"], JPY: ["jpy", -1, "yen (inverse de USD/JPY)"], CHF: ["chf", -1, "franc (inverse de USD/CHF)"], AUD: ["aud", 1, "AUD/USD"], CAD: ["cad", -1, "dollar canadien (inverse de USD/CAD)"], NZD: ["nzd", 1, "NZD/USD"] };
  function dayMove(k, d) { /* variation du jour d (clôture d contre la séance précédente) ; taux : en points de base */
    var s = AUTO && AUTO.daily && AUTO.daily[k] && AUTO.daily[k].c; if (!s) return null;
    for (var i = 1; i < s.length; i++) if (s[i][0] === d) return k === "us10" ? (s[i][1] - s[i - 1][1]) * 100 : (s[i][1] / s[i - 1][1] - 1) * 100;
    return null;
  }
  /* Surprise des décisions : décision (BRI), attente du marché la veille (historique des probabilités, depuis le 29 nov. 2026)
     et réaction le jour de la réunion (devise, or, taux à 10 ans US) */
  function renderCbSurp() {
    var box = $("cbsurpBody"); if (!box) return;
    var P = (AUTO && AUTO.policy) || {}, H = (AUTO && AUTO.cbprob && AUTO.cbprob.hist) || {}, rows = [], lim = new Date(Date.now() - 400 * 864e5).toISOString().slice(0, 10);
    MACRO.forEach(function (m) {
      ((P[m.c] && P[m.c].dec) || []).forEach(function (d) {
        if (d[0] < lim) return;
        var meet = MEETINGS.filter(function (x) { return x.c === m.c && x.d <= d[0] && x.d >= new Date(Date.parse(d[0]) - 8 * 864e5).toISOString().slice(0, 10); }).pop();
        var md = meet ? meet.d : d[0], exp = (H[m.c] || []).filter(function (x) { return x.meet === md && x.d < md; }).pop();
        var fx = CB_FX[m.c], mv = dayMove(fx[0], md), g = dayMove("gold", md), y = dayMove("us10", md);
        var surpr = null; if (exp && exp.p !== null) { var hike = /hike/i.test(exp.what || ""), cut = /cut/i.test(exp.what || ""); var ok = (d[2] > 0 && hike) || (d[2] < 0 && cut); surpr = ok ? (exp.p >= 60 ? "conforme" : "plutôt conforme") : "surprise"; }
        rows.push({ b: m.b, c: m.c, md: md, ch: d[2], v: d[1], fx: mv === null ? null : mv * fx[1], fxn: fx[2], g: g, y: y, exp: exp, s: surpr });
      });
    });
    rows.sort(function (a, b) { return a.md < b.md ? 1 : -1; });
    var sg = function (v, u, dd) { return v === null ? "–" : '<span class="' + (v > 0 ? "up" : v < 0 ? "down" : "") + '">' + (v >= 0 ? "+" : "−") + fmt(Math.abs(v), dd) + u + "</span>"; };
    box.innerHTML = rows.length ? '<div class="tbl"><table><thead><tr><th>Réunion</th><th>Banque</th><th class="r">Décision</th><th>Attendu la veille</th><th class="r">Devise le jour même</th><th class="r">Or</th><th class="r">US 10 ans</th></tr></thead><tbody>' +
      rows.slice(0, 20).map(function (r) { return "<tr><td>" + parseD(r.md).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "2-digit" }) + "</td><td><b>" + r.b + "</b> <small>" + r.c + '</small></td><td class="r num">' + (r.ch > 0 ? "hausse " : "baisse ") + fmt(Math.abs(r.ch), 2) + " pt</td><td>" + (r.exp ? esc(cbWhat(r.exp.what) || "–") + " " + fmt(r.exp.p, 0) + ' % · <b class="' + (r.s === "surprise" ? "down" : "") + '">' + r.s + "</b>" : "<small>non relevé</small>") + '</td><td class="r num" title="' + esc(r.fxn) + '">' + sg(r.fx, " %", 2) + '</td><td class="r num">' + sg(r.g, " %", 2) + '</td><td class="r num">' + sg(r.y, " pb", 0) + "</td></tr>"; }).join("") + "</tbody></table></div>" +
      '<p class="note">Décisions des 13 derniers mois (BRI) rapprochées du jour de la réunion. Réaction = clôture du jour de la réunion contre la séance précédente (devise de la banque face au dollar, or, taux US à 10 ans en points de base ; clôtures quotidiennes, non officielles). « Attendu la veille » : probabilité relevée chaque jour depuis le 29 nov. 2026 ; les décisions antérieures n\'ont pas d\'attente enregistrée.</p>' : '<p class="note pad">L\'historique des décisions arrive au prochain relevé des taux par le robot.</p>';
  }
  /* Votes et ton des communiqués : FOMC (8 derniers communiqués) et BoE (4 dernières réunions) */
  function renderCbVotes() {
    var box = $("cbvotesBody"); if (!box) return;
    var G = (AUTO && AUTO.guide) || {}, FH = G.fomc_hist || [], BV = (AUTO && AUTO.cbtools && AUTO.cbtools.boe_votes) || [], h = "";
    var tone = function (t) { return t === "hawkish" ? '<span class="up">restrictif</span>' : t === "dovish" ? '<span class="down">accommodant</span>' : "neutre"; };
    if (FH.length) {
      var nH = FH.filter(function (x) { return x.ton === "hawkish"; }).length;
      h += '<h3 class="pad" style="margin:8px 0 4px;font-size:12px">Fed : communiqués du FOMC (' + nH + " sur " + FH.length + ' au ton restrictif)</h3><div class="tbl"><table><thead><tr><th>Réunion</th><th class="r">Vote</th><th>Dissidents</th><th>Ton du communiqué</th><th class="r">Phrases changées</th></tr></thead><tbody>' +
        FH.slice().reverse().map(function (x) { return "<tr><td>" + shortD(x.d) + " " + x.d.slice(0, 4) + '</td><td class="r num"><b>' + (x.vote || "–") + "</b></td><td><small>" + (x.diss ? esc(x.diss) : "aucun") + "</small></td><td>" + tone(x.ton) + "<br><small>" + x.hawk + " signal(aux) restrictif(s), " + x.dove + " accommodant(s)</small></td><td class=\"r num\">" + (x.chg === undefined ? "–" : x.chg) + "</td></tr>"; }).join("") + "</tbody></table></div>";
    }
    if (BV.length) {
      h += '<h3 class="pad" style="margin:12px 0 4px;font-size:12px">Banque d\'Angleterre : votes du comité (MPC)</h3><div class="tbl"><table><thead><tr><th>Réunion</th><th class="r">Vote</th><th>Décision</th></tr></thead><tbody>' +
        BV.map(function (x) { return '<tr><td><a href="' + esc(x.url) + '" target="_blank" rel="noopener">' + esc(MOIS[+x.d.slice(5, 7) - 1] + " " + x.d.slice(0, 4)) + '</a></td><td class="r num"><b>' + esc(x.split) + "</b></td><td><small>" + esc(x.txt) + "</small></td></tr>"; }).join("") + "</tbody></table></div>";
    }
    box.innerHTML = (h || '<p class="note pad">Les votes arrivent au prochain passage du robot.</p>') + '<p class="note">Vote et dissidences lus dans chaque communiqué officiel (Fed, BoE). Ton du communiqué de la Fed : phrases ajoutées et retirées par rapport au précédent, classées par mots-clés (lecture automatique, non validée). Une dissidence en faveur d\'un mouvement annonce souvent la décision suivante.</p>';
  }
  /* Taux neutre r* (HLW, Fed de New York) comparé au taux directeur réel */
  function renderRstar() {
    var box = $("rstarBody"); if (!box) return;
    var R = AUTO && AUTO.cbtools && AUTO.cbtools.rstar; if (!R) { box.innerHTML = '<p class="note pad">r* arrive au prochain passage du robot.</p>'; return; }
    var map = [["US", "USD", "États-Unis", "#f2b01e"], ["EA", "EUR", "Zone euro", "#5aa9e6"], ["CA", "CAD", "Canada", "#e0607e"]];
    var rows = map.map(function (z) { var s = R.s[z[0]] || [], l = s[s.length - 1], m = MACRO.filter(function (x) { return x.c === z[1]; })[0], pr = m && AUTO ? policyRate(m) : null, ia = indAuto("core", z[1]);
      var rv = pr && pr.auto ? (z[1] === "USD" ? pr.v - 0.125 : pr.v) : null, real = rv !== null && ia ? rv - ia.v : null, gap = real !== null && l ? real - l[1] : null;
      return "<tr><td><b>" + z[2] + '</b></td><td class="r num">' + (l ? fmt(l[1], 2) + " %" : "–") + '</td><td class="r num">' + (real === null ? "–" : fmt(real, 2) + " %") + '</td><td class="r num">' + (gap === null ? "–" : '<span class="' + (gap > 0.25 ? "up" : gap < -0.25 ? "down" : "") + '">' + (gap >= 0 ? "+" : "−") + fmt(Math.abs(gap), 2) + " pt</span><br><small>" + (gap > 0.25 ? "politique restrictive" : gap < -0.25 ? "politique accommodante" : "proche du neutre") + "</small>") + "</td></tr>"; }).join("");
    box.innerHTML = '<div class="tbl"><table><thead><tr><th>Économie</th><th class="r">r* (taux neutre réel)</th><th class="r">Taux directeur réel</th><th class="r">Écart</th></tr></thead><tbody>' + rows + '</tbody></table></div><div class="uchart" id="rstarChart" style="padding:0 8px"></div>' +
      '<p class="note">r* : estimation du taux d\'intérêt réel « neutre » (ni stimulant ni freinant), modèle Holston-Laubach-Williams publié par la Fed de New York (dernier point : ' + esc(R.final) + ', trimestriel). Taux directeur réel = taux directeur − inflation sous-jacente. Au-dessus de r*, la banque centrale freine l\'économie. Estimation incertaine (marge de plusieurs points).</p>';
    multiChart($("rstarChart"), map.map(function (z) { return { label: "r* " + z[2], color: z[3], pts: (R.s[z[0]] || []).slice(-28) }; }), { h: 230, dec: 2, unit: " %" });
  }
  /* Interventions de change du Japon (ministère des Finances) */
  function renderMof() {
    var box = $("mofBody"); if (!box) return;
    var M = AUTO && AUTO.cbtools && AUTO.cbtools.mof; if (!M) { box.innerHTML = '<p class="note pad">Arrive au prochain passage du robot.</p>'; return; }
    var L = M.last, age = ageDays(L.d);
    box.innerHTML = '<p class="hint" style="max-width:none;padding:8px 12px 0"><b>Dernière intervention : ' + parseD(L.d).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) + "</b> (il y a " + age + " jours), " + fmtN(L.bn_yen, 0) + " milliards de yens. " + (/yen \(bought\)/.test(L.pair) ? "Le Japon a <b>acheté des yens</b> (pour soutenir le yen face à une baisse jugée excessive)." : "Le Japon a <b>vendu des yens</b>.") + "</p>" +
      '<div class="tbl"><table><thead><tr><th>Date</th><th class="r">Montant (Md ¥)</th><th>Opération</th></tr></thead><tbody>' + M.recent.slice().reverse().map(function (x) { return "<tr><td>" + parseD(x.d).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" }) + '</td><td class="r num">' + fmtN(x.bn_yen, 0) + "</td><td><small>" + esc(x.pair.replace("the US dollar (sold) the Japanese yen (bought)", "dollars vendus, yens achetés").replace("the US dollar (bought) the Japanese yen (sold)", "dollars achetés, yens vendus")) + "</small></td></tr>"; }).join("") + "</tbody></table></div>" +
      '<p class="note">Source officielle : ministère des Finances du Japon (' + M.n + " opérations depuis 1991). Les montants sont publiés environ un mois après. Repère pour USD/JPY : une intervention fait souvent reculer brutalement le dollar face au yen.</p>";
  }
  /* Membres du FOMC (29 nov. 2026) : liste officielle + ton de leurs déclarations récentes (robot do_fedspeak → AUTO.fedspeak) */
  function renderFedSpeak() {
    var box = $("fedspeakBody"); if (!box) return;
    var F = AUTO && AUTO.fedspeak;
    if (!F || !F.m) { box.innerHTML = '<p class="note pad">La liste des membres arrive au prochain passage du robot.</p>'; return; }
    var lean = function (m) { var n = m.hawk + m.dove; if (!n) return ["pas de signal", ""]; var s = (m.hawk - m.dove) / n, w = n < 2 ? "signal faible : " : ""; return s >= 0.34 ? [w + "restrictif (hawkish)", w ? "" : "up"] : s <= -0.34 ? [w + "accommodant (dovish)", w ? "" : "down"] : ["partagé", ""]; };
    var tone = function (t) { return t > 0 ? '<span class="up">restrictif</span>' : t < 0 ? '<span class="down">accommodant</span>' : "<small>neutre</small>"; };
    var V = F.m.filter(function (m) { return m.voter; }), cnt = { up: 0, down: 0, z: 0 };
    V.forEach(function (m) { var l = lean(m)[1]; cnt[l || "z"]++; });
    var FC = (AUTO.cbtools && AUTO.cbtools.fedcal) || [];
    var up = FC.length ? '<h3 class="pad" style="margin:8px 0 4px;font-size:12px">Prochaines prises de parole (Board de la Fed, calendrier officiel)</h3><div class="tbl"><table><tbody>' + FC.slice(0, 8).map(function (x) { return "<tr><td>" + parseD(x.d).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" }) + "<br><small>" + esc(x.time) + " (heure de Washington)</small></td><td><b>" + esc(x.who) + "</b><br><small>" + (x.type === "Testimony" ? "audition · " : "discours · ") + esc(x.what) + "</small></td></tr>"; }).join("") + '</tbody></table></div><p class="note" style="margin:0 0 6px">Les présidents des Fed régionales publient leur agenda sur le site de leur propre Fed (non repris ici).</p>' : "";
    var h = up + '<p class="hint" style="max-width:none;padding:8px 12px 0"><b>Votants ' + esc(F.year) + " (" + V.length + ")</b> : " + cnt.up + " au ton restrictif, " + cnt.down + " au ton accommodant, " + cnt.z + " sans signal net, d'après leurs déclarations des 21 derniers jours.</p>" +
      '<div class="tbl"><table><thead><tr><th>Membre</th><th>Ton récent</th><th>Dernière déclaration</th><th class="r">Déclarations</th></tr></thead><tbody>' +
      F.m.map(function (m) { var l = lean(m), it = m.items && m.items[0];
        return "<tr><td><b>" + esc(m.n) + "</b><br><small>" + esc(m.role) + (m.voter ? " · <b>votant</b>" : " · suppléant") + '</small></td><td><span class="' + l[1] + '">' + l[0] + "</span>" + (m.hawk + m.dove ? "<br><small>" + m.hawk + " restrictif(s), " + m.dove + " accommodant(s)</small>" : "") + "</td><td>" + (it ? '<a href="' + esc(it.l) + '" target="_blank" rel="noopener">' + esc(it.t) + "</a><br><small>" + shortD(it.d) + " · " + esc(it.src) + " · " + tone(it.tone) + "</small>" : "<small>aucune déclaration relevée sur 21 jours</small>") + '</td><td class="r num">' + (m.items ? m.items.length : 0) + "</td></tr>"; }).join("") + "</tbody></table></div>" +
      '<p class="note">Liste officielle des membres du FOMC lue sur le site de la Fed. Déclarations : discours officiels du Board et titres de presse des 21 derniers jours (Google Actualités). Le ton est une <b>lecture automatique des titres par mots-clés</b> (hausse, inflation trop élevée, restrictif… / baisse, assouplissement…), non validée : ouvrez l\'article pour juger. La projection de taux de chaque membre n\'est pas publique (les points du dot plot sont anonymes) ; le dot plot complet est dans le panneau « Projections officielles ».</p>';
    box.innerHTML = h;
    $("fedspeakMeta").innerHTML = "Fed et presse · " + shortD(F.fetched.slice(0, 10));
  }
  var agendaAll = false;
  function renderAgenda() {
    var t = new Date(); t.setHours(0, 0, 0, 0);
    var soon = MEETINGS.filter(function (m) { var d = Math.round((parseD(m.d) - t) / 864e5); return d >= 0 && d <= 7; });
    var w = $("weekWarn");
    if (soon.length >= 2) { w.hidden = false; w.innerHTML = "<b>Semaine chargée :</b> " + soon.length + " décisions d'ici 7 jours (" + soon.map(function (m) { return m.c; }).join(", ") + "). Réduisez la taille des positions ouvertes avant ces annonces."; }
    else w.hidden = true;
    var fut = MEETINGS.filter(function (m) { return Math.round((parseD(m.d) - t) / 864e5) >= 0; });
    var shown = agendaAll ? fut : fut.slice(0, 10);
    $("agendaList").innerHTML = shown.map(function (m) {
      var days = Math.round((parseD(m.d) - t) / 864e5);
      var when = days === 0 ? "aujourd'hui" : days === 1 ? "demain" : "dans " + days + " j";
      return '<li class="' + (days <= 7 ? "soon" : "") + '"><span class="d">' + parseD(m.d).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short", year: days > 150 ? "2-digit" : undefined }) + "</span><span><b>" + m.b + '</b> <small class="d">' + m.c + (m.t ? " · provisoire" : "") + '</small></span><span class="in">' + when + "</span></li>";
    }).join("");
    var mb = $("agendaMore"); mb.hidden = fut.length <= 10; mb.textContent = agendaAll ? "Réduire" : "Voir tout (" + fut.length + " réunions jusqu'à fin 2027)";
  }


  /* ---------- Indicateurs macro (saisie manuelle du 25 oct. 2026) ---------- */
  var IND_C = ["USD", "EUR", "GBP", "JPY", "CHF", "AUD", "CAD", "NZD"];
  /* v: [dernier, précédent, période]. dir: +1 si une hausse est plutôt favorable à la devise, -1 si c'est une baisse. */
  var IND = [
    { g: "Début de mois (du 1er au 7)", gh: "Ordre de publication du calendrier américain ; les autres pays publient à leurs propres dates, indiquées sous chaque chiffre. Enquêtes d'activité (1er et 3e jour ouvré), JOLTS, balance commerciale, puis rapport sur l'emploi le 1er vendredi." },
    { k: "pmim", l: "PMI manufacturier (US : S&P Global)", u: "", d: 1, dir: 1, v: { USD: [56.0, 55.9, "oct."], EUR: [52.4, 52.9, "oct."], GBP: [52.8, 51.9, "oct."], JPY: [53.3, 54.1, "oct."], CHF: [55.3, 57.1, "sept."], AUD: [49.7, 49.6, "oct."], CAD: [51.5, 53.0, "sept."], NZD: [56.5, 53.3, "sept."] } },
    { k: "ismm", nt: 1, l: "ISM manufacturier (États-Unis)", h: "Au-dessus de 50 : l'industrie progresse ; sous 50 : elle recule", u: "", d: 1, dir: 1, v: { USD: null, EUR: null, GBP: null, JPY: null, CHF: null, AUD: null, CAD: null, NZD: null } },
    { k: "pmis", l: "PMI services (US : S&P Global)", u: "", d: 1, dir: 1, v: { USD: [57.9, 58.8, "oct."], EUR: [51.7, 53.0, "oct."], GBP: [53.1, 52.1, "oct."], JPY: [52.0, 51.3, "oct."], CHF: [59.8, 58.3, "sept."], AUD: [47.8, 51.9, "oct."], CAD: [48.3, 46.8, "sept."], NZD: [50.9, 51.0, "sept."] } },
    { k: "isms", nt: 1, l: "ISM services (États-Unis)", h: "Au-dessus de 50 : les services progressent ; sous 50 : ils reculent", u: "", d: 1, dir: 1, v: { USD: null, EUR: null, GBP: null, JPY: null, CHF: null, AUD: null, CAD: null, NZD: null } },
    { k: "jolts", fid: "JTSJOL", nt: 1, l: "Offres d'emploi JOLTS (milliers)", h: "Demande de main-d'œuvre ; précédent = mois d'avant", u: " k", d: 0, dir: 1, v: { USD: null, EUR: null, GBP: null, JPY: null, CHF: null, AUD: null, CAD: null, NZD: null } },
    { k: "trade", l: "Balance commerciale (Md, devise locale)", u: "", d: "auto", dir: 1, v: { USD: [-106.0, -92.83, "août"], EUR: [-16.11, 10.7, "août"], GBP: [-0.92, -3.45, "août"], JPY: [-537, -1112, "sept."], CHF: [1.353, 5.369, "sept."], AUD: [0.495, 1.351, "août"], CAD: [4.199, 0.787, "août"], NZD: [-1.971, -1.536, "sept."] } },
    { k: "unemp", l: "Taux de chômage", u: " %", d: 1, dir: -1, v: { USD: [4.2, 4.1, "sept."], EUR: [6.4, 6.4, "août"], GBP: [4.7, 4.9, "août"], JPY: [2.5, 2.4, "août"], CHF: [3.0, 3.0, "sept."], AUD: [4.7, 4.7, "sept."], CAD: [6.5, 6.4, "sept."], NZD: [5.6, 5.4, "T2"] } },
    { k: "nfp", l: "Emplois créés (NFP, milliers)", u: " k", d: 0, dir: 1, v: { USD: [29, 133, "sept."], EUR: null, GBP: null, JPY: null, CHF: null, AUD: null, CAD: null, NZD: null } },
    { k: "wage", l: "Salaires a/a", u: " %", d: 1, dir: 1, v: { USD: [4.17, 4.18, "août"], EUR: [3.0, 3.4, "T2"], GBP: [3.7, 3.9, "août"], JPY: [3.8, 4.3, "août"], CHF: null, AUD: [3.2, 3.2, "T2"], CAD: [3.2, 3.39, "juil."], NZD: [2.1, 2.0, "T2"] } },
    { k: "ahe", nt: 1, l: "Salaire horaire moyen (AHE) a/a", h: "Risque de boucle prix-salaires", u: " %", d: 1, dir: 1, v: { USD: null, EUR: null, GBP: null, JPY: null, CHF: null, AUD: null, CAD: null, NZD: null } },
    { g: "Chaque jeudi" },
    { k: "claims", fid: "ICSA", nt: 1, l: "Inscriptions hebdomadaires au chômage (milliers)", h: "Publiées chaque jeudi : le premier signal d'un marché du travail qui se dégrade", u: " k", d: 0, dir: -1, v: { USD: null, EUR: null, GBP: null, JPY: null, CHF: null, AUD: null, CAD: null, NZD: null } },
    { g: "Milieu de mois (du 8 au 20)", gh: "Inflation (IPC vers le 10-15), prix à la production, prix à l'importation, ventes au détail (vers le 15). Cadre du guide (États-Unis) : sous 2 % dovish ; autour de 2,3 % neutre (2 à 2,7 % ici) ; 3 % et plus trop fort. Écart de ±0,1 point avec le consensus = surprise. Le Core PCE est l'indicateur préféré de la Fed." },
    { k: "cpi", l: "Inflation (IPC) a/a", u: " %", d: 1, dir: 1, v: { USD: [3.7, 3.4, "sept."], EUR: [3.8, 3.2, "sept."], GBP: [3.5, 3.1, "sept."], JPY: [2.1, 1.9, "sept."], CHF: [1.0, 0.8, "sept."], AUD: [4.0, 3.5, "août"], CAD: [3.1, 3.0, "sept."], NZD: [3.7, 4.1, "sept."] } },
    { k: "core", l: "Inflation sous-jacente a/a", u: " %", d: 1, dir: 1, v: { USD: [2.6, 2.4, "sept."], EUR: [2.5, 2.4, "sept."], GBP: [2.8, 2.6, "sept."], JPY: [2.1, 1.7, "sept."], CHF: [0.5, 0.4, "sept."], AUD: [3.6, 3.6, "août"], CAD: [2.2, 2.4, "sept."], NZD: [3.2, 3.2, "sept."] } },
    { k: "supercore", nt: 1, l: "Services hors loyers du logement (proche du supercore)", h: "Moteur de la persistance ; mesure officielle la plus proche du supercore des desks", u: " %", d: 1, dir: 1, v: { USD: null, EUR: null, GBP: null, JPY: null, CHF: null, AUD: null, CAD: null, NZD: null } },
    { k: "shelter", nt: 1, l: "Logement (shelter) a/a", h: "Composante lente du CPI", u: " %", d: 1, dir: 1, v: { USD: null, EUR: null, GBP: null, JPY: null, CHF: null, AUD: null, CAD: null, NZD: null } },
    { k: "ppi", nt: 1, l: "PPI (prix à la production) a/a", h: "Pression en amont", u: " %", d: 1, dir: 1, v: { USD: null, EUR: null, GBP: null, JPY: null, CHF: null, AUD: null, CAD: null, NZD: null } },
    { k: "impp", nt: 1, l: "Prix à l'importation a/a", h: "Choc d'énergie et effet du dollar", u: " %", d: 1, dir: 1, v: { USD: null, EUR: null, GBP: null, JPY: null, CHF: null, AUD: null, CAD: null, NZD: null } },
    { k: "retail", l: "Ventes au détail m/m (CH : a/a)", u: " %", d: 1, dir: 1, v: { USD: [0.8, 1.3, "sept."], EUR: [0.1, -0.6, "août"], GBP: [-0.4, 0.7, "sept."], JPY: [-1.2, 2.1, "août"], CHF: [3.2, 2.6, "août"], AUD: null, CAD: [0.7, 1.2, "sept."], NZD: [-0.5, 1.0, "juin"] } },
    { g: "Fin de mois (du 21 au 31)", gh: "Confiance et anticipations des ménages (Michigan final), PIB (estimation du trimestre), coût de l'emploi (fin de trimestre), inflation PCE (dernier vendredi)." },
    { k: "conf", l: "Confiance des consommateurs", u: "", d: 1, dir: 1, v: { USD: [48.0, 48.1, "oct."], EUR: [-17.9, -16.8, "oct."], GBP: [-24, -13, "oct."], JPY: [35.4, 35.5, "sept."], CHF: [-36, -33, "sept."], AUD: [80.4, 84.4, "oct."], CAD: [47.3, 48.2, "sept."], NZD: [89.5, 80.4, "sept."] } },
    { k: "mich1", nt: 1, l: "Anticipations Michigan à 1 an", h: "Désancrage si hausse durable", u: " %", d: 1, dir: 1, v: { USD: null, EUR: null, GBP: null, JPY: null, CHF: null, AUD: null, CAD: null, NZD: null } },
    { k: "mich5", nt: 1, l: "Anticipations Michigan long terme (5-10 ans)", h: "Désancrage si hausse durable", u: " %", d: 1, dir: 1, v: { USD: null, EUR: null, GBP: null, JPY: null, CHF: null, AUD: null, CAD: null, NZD: null } },
    { k: "gdpq", l: "PIB trimestriel t/t", u: " %", d: 1, dir: 1, v: { USD: [2.2, 2.5, "T2"], EUR: [0.6, 0.0, "T2"], GBP: [0.5, 0.6, "T2"], JPY: [0.4, 0.5, "T2"], CHF: [1.5, 0.5, "T2"], AUD: [0.4, 0.3, "T2"], CAD: [0.8, 0.1, "T2"], NZD: [0.2, 0.9, "T2"] } },
    { k: "gdpy", l: "PIB a/a", u: " %", d: 1, dir: 1, v: { USD: [2.2, 2.6, "T2"], EUR: [1.2, 0.6, "T2"], GBP: [1.4, 0.8, "T2"], JPY: [0.7, 0.5, "T2"], CHF: [2.3, 0.4, "T2"], AUD: [2.1, 2.5, "T2"], CAD: [1.1, 0.1, "T2"], NZD: [2.6, 1.7, "T2"] } },
    { k: "eci", nt: 1, l: "Coût de l'emploi (ECI) a/a", h: "Risque de boucle prix-salaires (trimestriel)", u: " %", d: 1, dir: 1, v: { USD: null, EUR: null, GBP: null, JPY: null, CHF: null, AUD: null, CAD: null, NZD: null } },
    { k: "pce", nt: 1, l: "PCE a/a (États-Unis)", h: "Cible de la Fed : 2 %", u: " %", d: 1, dir: 1, v: { USD: null, EUR: null, GBP: null, JPY: null, CHF: null, AUD: null, CAD: null, NZD: null } },
    { k: "pcec", nt: 1, l: "PCE sous-jacent a/a (États-Unis)", h: "Cible de 2 % ; l'indicateur préféré de la Fed", u: " %", d: 1, dir: 1, v: { USD: null, EUR: null, GBP: null, JPY: null, CHF: null, AUD: null, CAD: null, NZD: null } }
  ];
  var HOW = [
    ["Taux directeur", "Prix de l'argent fixé par la banque centrale. Une hausse, ou un ton plus ferme que prévu, soutient souvent la devise. Une baisse l'affaiblit. Réunions toutes les 6 à 8 semaines."],
    ["Inflation (IPC)", "Hausse des prix sur 12 mois. Plus haute que prévu, elle laisse attendre des taux plus hauts, ce qui soutient souvent la devise. Publication mensuelle, une fois par mois."],
    ["Inflation sous-jacente", "Même mesure sans l'énergie et l'alimentation (la définition varie selon les pays). Les banques centrales la suivent de près parce qu'elle est plus stable."],
    ["PIB", "Mesure la croissance de l'économie, par trimestre. Il est publié en plusieurs estimations successives, la première (avance) fait le plus bouger les prix."],
    ["Emploi, chômage, salaires", "Aux États-Unis, le rapport sur l'emploi (NFP) sort le premier vendredi du mois. Un marché du travail solide et des salaires qui montent alimentent l'inflation et soutiennent les taux."],
    ["PMI", "Enquête auprès des directeurs d'achat. Au-dessus de 50, l'activité progresse, en dessous elle recule. Publié en début de mois, avec une version « flash » vers le 23. C'est un indicateur avancé."],
    ["ISM", "Enquête de l'Institute for Supply Management auprès des directeurs d'achat américains, publiée le 1er jour ouvré du mois (manufacturier) et le 3e (services), à 16 h heure de Kinshasa (15 h en été américain). Au-dessus de 50 : expansion, sous 50 : contraction. Les marchés regardent aussi les sous-indices : prix payés (inflation), nouvelles commandes (activité à venir) et emploi (avant le rapport NFP). Plus suivi que le PMI de S&P Global."],
    ["Ventes au détail", "Dépenses des ménages, publiées chaque mois. Les chiffres sont volatils : regardez la tendance sur plusieurs mois."],
    ["Balance commerciale", "Exportations moins importations. Un déficit qui se creuse pèse à long terme sur la devise, un excédent la soutient."],
    ["Confiance des consommateurs", "Indice de moral des ménages, qui annonce la consommation. Les niveaux ne se comparent pas d'un pays à l'autre, seule la variation compte."],
    ["Surprise et prévision", "Le prix réagit à l'écart entre le chiffre publié et la prévision des économistes, pas au chiffre seul. Consultez les prévisions avant chaque publication (Forex Factory)."]
  ];
  var WEEK = [
    { d: "2026-10-28", e: "Australie", s: "inflation de septembre", c: "AUD", t: "" },
    { d: "2026-10-28", e: "Fed", s: "décision de taux", c: "USD", t: "18:00 UTC" },
    { d: "2026-10-28", e: "Banque du Canada", s: "décision de taux", c: "CAD", t: "" },
    { d: "2026-10-28", e: "RBNZ", s: "décision de taux", c: "NZD", t: "" },
    { d: "2026-10-29", e: "États-Unis", s: "PIB T3 (avance)", c: "USD", t: "12:30 UTC" },
    { d: "2026-10-29", e: "États-Unis", s: "inflation PCE de septembre", c: "USD", t: "12:30 UTC" },
    { d: "2026-10-29", e: "Japon", s: "inflation Tokyo, ventes au détail", c: "JPY", t: "" },
    { d: "2026-10-29", e: "BCE", s: "décision de taux", c: "EUR", t: "" },
    { d: "2026-10-30", e: "Zone euro", s: "PIB T3, inflation flash d'octobre", c: "EUR", t: "" },
    { d: "2026-10-30", e: "Canada", s: "PIB d'août", c: "CAD", t: "" },
    { d: "2026-10-30", e: "Banque du Japon", s: "décision de taux", c: "JPY", t: "" }
  ];
  function fmtNum(v, row) {
    var d = row.d;
    if (d === "auto") { var a = Math.abs(v); d = a >= 100 ? 0 : a >= 10 ? 1 : 2; }
    return v.toFixed(d).replace(".", ",").replace("-", "−");
  }
  /* Chiffre officiel récupéré par le robot pour une case du tableau (sinon null : la saisie manuelle reste). */
  /* Cadre du guide (étape 1.3) : sous 2 % dovish ; autour de 2,3 % neutre ; 3 % et plus trop fort */
  function inflLvl(v) { if (v === null || v === undefined) return null; return v < 2 ? ["dovish (sous 2 %)", "f"] : v < 2.7 ? ["neutre (2 à 2,7 %)", "z"] : v < 3 ? ["au-dessus du neutre (2,7 à 3 %)", "z"] : ["trop fort (3 % et plus)", "u"]; }
  /* Écart du dernier chiffre réel avec le consensus (calendrier TradingView) */
  function tvSurprise(rx) {
    var tvs = (AUTO && AUTO.ism && AUTO.ism.series) || {}, key = Object.keys(tvs).filter(function (t) { return rx.test(t.slice(3)); })[0]; if (!key) return null;
    var a = tvs[key].filter(function (e) { return e.a !== null && e.a !== undefined && e.f !== null && e.f !== undefined; }); if (!a.length) return null;
    var l = a[a.length - 1]; return ageDays(String(l.d).slice(0, 10)) <= 45 ? Math.round((l.a - l.f) * 10) / 10 : null;
  }
  function sigLevel(k, v) {
    if (k === "t10y2y") {
      var S = AUTO && AUTO.signals && AUTO.signals.curve, inv = S && S.inversions || [], li = inv.length ? inv[inv.length - 1] : null;
      var m = li && li.sortie ? (Date.now() - Date.parse(li.sortie)) / (30.44 * 864e5) : null;
      if (v < 0) return ["inversée", "u"];
      if (m !== null && m <= 24) return ["désinversion récente", "u"];
      return [v < 0.5 ? "positive, plate" : "positive", "z"];
    }
    if (k === "hy") return v < 3.5 ? ["détendu", "f"] : v < 5 ? ["prudence", "z"] : v < 8 ? ["stress", "u"] : ["crise", "u"]; /* mêmes repères que la fiche */
    if (k === "nfci") return v < 0 ? ["souples", "f"] : ["tendues", "u"];
    return null;
  }
  /* Repli automatique : calendrier des 8 économies (chiffre réel, sinon dernier publié) quand aucune source officielle n'a répondu */
  var IND_CC = { EUR: "EU", GBP: "GB", JPY: "JP", CHF: "CH", AUD: "AU", CAD: "CA", NZD: "NZ" };
  function tvInd(k, c) {
    var cc = IND_CC[c]; if (!cc || typeof tvEU !== "function") return null;
    var RX = { pmim: /(^|\s)Manufacturing PMI( Final)?$|^Business NZ PMI$/, pmis: /Services PMI( Final)?$/, trade: /^Balance of Trade$/,
      conf: /^(GfK|Gfk) Consumer Confidence$|^Consumer Confidence( Flash| Final| Index)?$|^Westpac Consumer Confidence Index$|^ANZ Roy Morgan Consumer Confidence$/,
      retail: c === "CHF" ? /^Retail Sales YoY$/ : c === "NZD" ? /^Retail Sales QoQ$/ : /^Retail Sales MoM( Final)?$/, core: /^Core Inflation Rate YoY( Final| Flash)?$/,
      /* 28 nov. 2026 : inflation, chômage et salaires suivent aussi le calendrier (chiffre du jour de publication) */
      cpi: /^Inflation Rate YoY( Final| Flash)?$/, unemp: /^Unemployment Rate$/,
      wage: c === "CAD" ? /^Average Hourly Wages YoY$/ : c === "AUD" || c === "EUR" ? /^Wage Growth YoY$/ : null }[k];
    if (!RX) return null;
    var x = tvEU(cc, RX); if (!x || (x.d && ageDays(x.d) > 120)) return null;
    return { v: x.v, p: x.prev !== null && x.prev !== undefined ? x.prev : x.v, per: x.d ? shortD(x.d) : "dernier publié", src: "calendrier économique (TradingView), « " + x.t + " »" + (x.d ? ", publié le " + x.d : ", dernier chiffre publié") };
  }
  /* Calendrier TradingView pour les États-Unis (séries « tv.<titre> » relevées par le robot) : dernier chiffre réel publié.
     Vérifié le 28 nov. 2026 : ventes au détail d'octobre +0,2 % comme le communiqué du Census (la mémoire Forex Factory
     donnait +0,6 %, valeur hors automobiles). */
  function tvUS(rx) {
    var S = (AUTO && AUTO.ism && AUTO.ism.series) || {}, all = [];
    Object.keys(S).forEach(function (key) { if (/^tv\./.test(key) && rx.test(key.slice(3))) S[key].forEach(function (e) { if (e.a !== null && e.a !== undefined) all.push({ d: String(e.d).slice(0, 10), a: e.a, p: e.p, t: key.slice(3) }); }); });
    if (!all.length) return null;
    all.sort(function (a, b) { return a.d < b.d ? -1 : 1; });
    var l = all[all.length - 1]; if (ageDays(l.d) > 75) return null;
    var pv = l.p !== null && l.p !== undefined ? l.p : all.length > 1 ? all[all.length - 2].a : l.a;
    return { v: l.a, p: pv, per: shortD(l.d), src: "calendrier économique (TradingView), « " + l.t + " », publié le " + l.d };
  }
  function indAuto(k, c) {
    /* chiffre réel du calendrier en priorité (le plus récent), puis sources officielles, puis dernier chiffre publié */
    if (c === "USD" && k === "retail") { var ur = tvUS(/^Retail Sales MoM$/); if (ur) return ur; }
    if (c === "USD" && k === "conf") { var uc = tvUS(/^Michigan Consumer Sentiment (Final|Prel)$/); if (uc) { uc.src = "Université du Michigan, sentiment des consommateurs ; " + uc.src; return uc; } }
    var t = c !== "USD" && ["pmim", "pmis", "retail", "trade", "conf", "unemp", "wage"].indexOf(k) >= 0 ? tvInd(k, c) : null;
    if (t && t.per !== "dernier publié") return t;
    return indAuto0(k, c) || t || (c !== "USD" ? tvInd(k, c) : null);
  }
  function indAuto0(k, c) {
    if (!AUTO) return null;
    var D = AUTO.derived || {}, N = AUTO.national || {}, cc = CCODE[c], x = null, src = "";
    var per = function (asof) { return MOIS[parseInt(String(asof).slice(5, 7), 10) - 1]; };
    if (k === "rate") {
      var m = MACRO.filter(function (q) { return q.c === c; })[0], p = m && policyRate(m);
      if (!p || !p.auto) return null;
      var prev = null;
      if (c === "USD" || c === "EUR") { var f = fred(c === "USD" ? "DFEDTARU" : "ECBDFR"); if (f && f.hist) { for (var i = f.hist.length - 1; i >= 0; i--) if (f.hist[i][1] !== f.v) { prev = f.hist[i][1]; break; } if (prev === null) prev = f.v; } }
      else prev = N["rate_" + cc] && N["rate_" + cc].prev;
      /* période affichée = mois de la dernière décision (comme les saisies), pas la date du relevé */
      var since = AUTO.policy && AUTO.policy[c] && AUTO.policy[c].since;
      return { v: p.v, p: prev === null || prev === undefined ? p.v : prev, per: since ? MOIS[parseInt(String(since).slice(5, 7), 10) - 1] : shortD(String(p.d).slice(0, 10)), src: p.src + " du " + p.d + (since ? " ; dernière décision le " + since : "") };
    }
    /* Courbe, spread haut rendement, NFCI : séries quotidiennes / hebdomadaires du robot ; « précédent » = il y a environ 1 mois */
    if (k === "t10y2y" || k === "hy" || k === "nfci" || k === "claims" || k === "jolts") {
      if (c !== "USD") return null;
      var fid = { t10y2y: "T10Y2Y", hy: "BAMLH0A0HYM2", nfci: "NFCI", claims: "ICSA", jolts: "JTSJOL" }[k], fs = fred(fid); if (!fs) return null;
      var back = k === "nfci" || k === "claims" ? 4 : k === "jolts" ? 1 : 21, hh = fs.hist || [], pv = hh.length > back ? hh[hh.length - 1 - back] : null;
      return { v: fs.v, p: pv ? pv[1] : fs.v, per: k === "jolts" ? MOIS[parseInt(String(fs.asof).slice(5, 7), 10) - 1] : shortD(String(fs.asof).slice(0, 10)), src: (fs.via || "robot") + ", au " + fs.asof + " ; précédent = " + (pv ? pv[0] : fs.asof) + " (il y a environ 1 mois)", lvl: sigLevel(k, fs.v) };
    }
    /* ISM : chiffres réels du calendrier TradingView (robot) ; repli : dernier chiffre mémorisé du calendrier Forex Factory */
    if (k === "ismm" || k === "isms") {
      if (c !== "USD") return null;
      var IS = AUTO.ism && AUTO.ism.series, kk = k === "ismm" ? "manuf" : "serv", ser = IS && IS[kk + ".pmi"] || [];
      var done = ser.filter(function (e) { return e.a !== null && e.a !== undefined; }), nx = ser.filter(function (e) { return (e.a === null || e.a === undefined) && Date.parse(e.d) > Date.now() - 864e5; })[0];
      var subs = ["prix", "commandes", "emploi"].map(function (sk) { var a = (IS && IS[kk + "." + sk] || []).filter(function (e) { return e.a !== null && e.a !== undefined; }); var l = a[a.length - 1]; return l ? { prix: "prix payés", commandes: "nouvelles commandes", emploi: "emploi" }[sk] + " " + fmt(l.a, 1) : null; }).filter(Boolean);
      var nxt = nx ? "prochain : " + new Date(nx.d).toLocaleString("fr-FR", { timeZone: KIN, weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) + (nx.f !== null && nx.f !== undefined ? ", prévu " + fmt(nx.f, 1) : "") : "";
      if (done.length) {
        var L1 = done[done.length - 1], L0 = done.length > 1 ? done[done.length - 2] : null, mo = new Date(L1.d); mo.setUTCDate(1); mo.setUTCMonth(mo.getUTCMonth() - 1);
        return { v: L1.a, p: L0 ? L0.a : (L1.p !== null ? L1.p : L1.a), per: MOIS[mo.getUTCMonth()], src: "ISM (Institute for Supply Management), publié le " + String(L1.d).slice(0, 10) + " ; lu dans le calendrier TradingView" + (L1.f !== null && L1.f !== undefined ? " ; prévu " + fmt(L1.f, 1) : ""),
          lvl: [(L1.a >= 50 ? "expansion" : "contraction") + (subs.length ? " · " + subs.join(" · ") : "") + (nxt ? " · " + nxt : ""), L1.a >= 50 ? "f" : "u"] };
      }
      var fb = (function () { var M = AUTO.ffmem || {}, key = "USD|" + (k === "ismm" ? "ISM Manufacturing PMI" : "ISM Services PMI"); var m = M[key]; if (!m) return null; var v = numOf(m.p); return v === null ? null : { v: v, d: m.d }; })();
      if (fb) return { v: fb.v, p: fb.v, per: "avant le " + shortD(fb.d), src: "dernier chiffre publié avant le " + fb.d + " (calendrier Forex Factory)", lvl: [(fb.v >= 50 ? "expansion" : "contraction") + (nxt ? " · " + nxt : ""), fb.v >= 50 ? "f" : "u"] };
      return null;
    }
    /* Inflation américaine détaillée (guide, étape 1.3) */
    if (["pce", "pcec", "supercore", "shelter", "ppi", "ahe", "eci", "be5y5y", "mich1", "mich5", "impp", "oil"].indexOf(k) >= 0) {
      if (c !== "USD") return null;
      var IU = (AUTO.infl_us && AUTO.infl_us.s) || {}, mo = function (a) { return MOIS[parseInt(String(a).slice(5, 7), 10) - 1]; };
      var yo = function (o, src, lv) { return o && ageDays(o.asof) <= 130 ? { v: o.v, p: o.prev === null || o.prev === undefined ? o.v : o.prev, per: mo(o.asof), src: src + ", " + mo(o.asof) + " " + String(o.asof).slice(0, 4), lvl: lv } : null; };
      var withC = function (o, rx) { if (!o) return o; var cs = tvSurprise(rx); if (cs === null) return o; var t = Math.abs(cs) < 0.05 ? "conforme au consensus" : "vs consensus " + (cs >= 0 ? "+" : "−") + fmt(Math.abs(cs), 1) + " pt" + (Math.abs(cs) >= 0.1 ? " (surprise)" : ""); o.lvl = o.lvl ? [o.lvl[0] + " · " + t, o.lvl[1]] : [t, "z"]; return o; };
      if (k === "pce") return withC(yo(D.us_pce, "BEA (indice des prix PCE)", inflLvl(D.us_pce && D.us_pce.v)), /^pce price index yoy$/i);
      if (k === "pcec") return withC(yo(D.us_pce_core, "BEA (PCE hors alimentation et énergie)", inflLvl(D.us_pce_core && D.us_pce_core.v)), /^core pce price index yoy$/i);
      if (k === "supercore") return yo(IU.supercore, "BLS, services hors loyers du logement (CUSR0000SASL2RS)", inflLvl(IU.supercore && IU.supercore.v));
      if (k === "shelter") return yo(IU.shelter, "BLS, logement (CUSR0000SAH1)", null);
      if (k === "ppi") return withC(yo(IU.ppi, "BLS, prix à la production, demande finale (WPSFD4)", null), /^ppi yoy$/i);
      if (k === "ahe") return withC(yo(IU.ahe, "BLS, salaire horaire moyen du privé (CES0500000003)", IU.ahe ? [IU.ahe.v >= 4 ? "pression salariale" : IU.ahe.v >= 3.5 ? "un peu élevé" : "compatible 2 %", IU.ahe.v >= 4 ? "u" : "z"] : null), /^average hourly earnings yoy$/i);
      if (k === "eci") return yo(IU.eci, "BLS, indice du coût de l'emploi (CIU1010000000000I), trimestriel", null);
      if (k === "impp") {
        /* chiffre officiel du communiqué BLS (tel que publié, repris par le calendrier) ; repli : calcul sur l'indice */
        var tvi = ((AUTO.ism && AUTO.ism.series) || {})["tv.Import Prices YoY"], li = tvi ? tvi.filter(function (e) { return e.a !== null && e.a !== undefined; }) : [];
        if (li.length && ageDays(String(li[li.length - 1].d).slice(0, 10)) <= 45) {
          var a1 = li[li.length - 1], a0 = li.length > 1 ? li[li.length - 2] : null, rm = new Date(a1.d); rm.setUTCDate(1); rm.setUTCMonth(rm.getUTCMonth() - 1);
          return { v: a1.a, p: a1.p !== null && a1.p !== undefined ? a1.p : a0 ? a0.a : a1.a, per: MOIS[rm.getUTCMonth()], src: "BLS, communiqué du " + String(a1.d).slice(0, 10) + " (chiffre publié, repris par le calendrier TradingView)" };
        }
        return yo(IU.import, "BLS, prix à l'importation (EIUIR), calculé sur l'indice", null);
      }
      if (k === "be5y5y") { var b5 = fred("T5YIFR"); if (!b5) return null; var bh = b5.hist || [], bp = bh.length > 21 ? bh[bh.length - 22][1] : b5.v;
        return { v: b5.v, p: bp, per: shortD(b5.asof), src: (b5.via || "robot") + ", au " + b5.asof + " ; précédent = il y a environ 1 mois", lvl: [b5.v > 2.5 ? "désancrage possible" : b5.v >= 2 ? "ancré" : "bas", b5.v > 2.5 ? "u" : "f"] }; }
      if (k === "mich1" || k === "mich5") {
        /* versions préliminaire et finale réunies : on garde la plus récente */
        var tvs = (AUTO.ism && AUTO.ism.series) || {}, arr = [];
        Object.keys(tvs).forEach(function (t) { if (/michigan/i.test(t) && /inflation/i.test(t) && (k === "mich5" ? /5 year|long/i.test(t) : !/5 year|long/i.test(t))) arr = arr.concat(tvs[t]); });
        arr = arr.filter(function (e) { return e.a !== null && e.a !== undefined; }).sort(function (a, b) { return a.d < b.d ? -1 : 1; });
        if (!arr.length) return null; var la = arr[arr.length - 1], pa = null;
        for (var ii = arr.length - 2; ii >= 0; ii--) if (String(arr[ii].d).slice(0, 7) !== String(la.d).slice(0, 7)) { pa = arr[ii]; break; }
        return { v: la.a, p: pa ? pa.a : la.a, per: shortD(String(la.d).slice(0, 10)), src: "Université du Michigan (« " + la.t + " »), publié le " + String(la.d).slice(0, 10) + " ; calendrier TradingView ; précédent = mois d'avant",
          lvl: k === "mich5" ? [la.a > 3 ? "au-dessus de l'habitude" : "ancré", la.a > 3 ? "u" : "f"] : null };
      }
      if (k === "oil") { var ds = typeof dSeries === "function" ? dSeries("oil") : null; if (!ds) return null; var oc = ds.c, op = oc.length > 21 ? oc[oc.length - 22][1] : ds.prev[1];
        return { v: ds.live || ds.last[1], p: op, per: shortD(ds.last[0]), src: "contrat à terme WTI (Yahoo), précédent = il y a environ 1 mois" }; }
    }
    /* OCDE (indicateurs clés) : dernière observation et la précédente */
    var K = AUTO.kei && AUTO.kei[c], kei = function (m, tr, fr) {
      if (!K) return null; var best = null;
      Object.keys(K).forEach(function (key) { var e = K[key]; if (e.m === m && e.tr === tr && fr.indexOf(e.f) >= 0 && e.obs.length) { if (!best || fr.indexOf(e.f) < fr.indexOf(best.f) || (e.f === best.f && e.obs[e.obs.length - 1][0] > best.obs[best.obs.length - 1][0])) best = e; } });
      if (!best) return null; var o = best.obs, l = o[o.length - 1];
      return { v: l[1], p: o.length > 1 ? o[o.length - 2][1] : l[1], per: String(l[0]).replace(/^(\d{4})-Q(\d)$/, "T$2 $1").replace(/^(\d{4})-(\d{2})$/, function (a, y, mm) { return MOIS[+mm - 1]; }), src: "OCDE (indicateurs clés), " + l[0], t: l[0] };
    };
    /* Calendrier : dernier chiffre publié mémorisé par le robot (champ « précédent » de Forex Factory) */
    var M = AUTO.ffmem || {}, ff = function (rx) {
      /* 28 nov. 2026 : la zone euro ne prend plus le PMI français ou allemand (« French Flash Manufacturing PMI »),
         et l'indice LSEG/Ipsos n'est pas la confiance des consommateurs suivie (GfK, Westpac, Michigan…). */
      var best = null; Object.keys(M).forEach(function (key) { var p = key.split("|"), tt = p.slice(1).join("|"); if (p[0] === c && !/^\[/.test(tt) && !/^(French|German|Italian|Spanish) /.test(tt) && !/LSEG|Ipsos/.test(tt) && rx.test(tt) && (!best || M[key].d > best.d)) best = { d: M[key].d, p: M[key].p, t: tt }; });
      if (!best || ageDays(best.d) > 75) return null; var v = numOf(best.p); if (v === null) return null;
      return { v: v, p: v, per: "avant le " + shortD(best.d), src: "dernier chiffre publié avant le " + best.d + " (« " + best.t + " », calendrier Forex Factory)" };
    };
    var fresh_ = function (o, days) { return o && (!o.t || ageDays(String(o.t).replace(/-Q(\d)$/, function (a, q) { return "-" + String(q * 3).padStart(2, "0"); }).slice(0, 7) + "-01") <= days) ? o : null; };
    if (k === "gdpq") return fresh_(kei("B1GQ_Q", "G1", ["Q"]), 200);
    if (k === "gdpy") return fresh_(kei("B1GQ_Q", "GY", ["Q"]), 200);
    if (k === "wage") {
      /* États-Unis : salaire horaire moyen du BLS (même chiffre que la ligne AHE) ; Royaume-Uni et Japon : chiffre publié
         (calendrier) ; sinon OCDE. L'OCDE donnait −1,9 % au Canada (mesure différente, juin) et 3,4 % aux États-Unis. */
      var ah = c === "USD" && AUTO.infl_us && AUTO.infl_us.s && AUTO.infl_us.s.ahe;
      if (ah && ageDays(ah.asof) <= 130) return { v: ah.v, p: ah.prev === null || ah.prev === undefined ? ah.v : ah.prev, per: per(ah.asof), src: "BLS, salaire horaire moyen du privé (CES0500000003), " + per(ah.asof) + " " + String(ah.asof).slice(0, 4) };
      var wf = c === "GBP" ? ff(/^Average Earnings incl\. Bonus \(3Mo\/Yr\)$/) : c === "JPY" ? ff(/^Average Cash Earnings (y\/y|YoY)$/) : null;
      return wf || fresh_(kei("H_EARN", "GY", ["M", "Q"]), 200);
    }
    if (k === "retail") return ff(/^(Core )?Retail Sales [my]\/[my]$/) || fresh_(kei("TOVM", "G1", ["M"]), 120) || fresh_(kei("TOVM", "G1", ["Q"]), 220);
    if (k === "pmim" && c === "USD") return ff(/^(S&P Global Manufacturing PMI( Final)?|Final Manufacturing PMI|Flash Manufacturing PMI)$/);
    if (k === "pmis" && c === "USD") return ff(/^(S&P Global Services PMI( Final)?|Final Services PMI|Flash Services PMI)$/);
    if (k === "pmim") return ff(/(ISM |Flash |Final |)Manufacturing PMI$|Business NZ Manufacturing Index|^Manufacturing PMI$/);
    if (k === "pmis") return ff(/(ISM |Flash |Final |)Services PMI$|^Services PMI$|Ivey PMI|BusinessNZ Services Index/);
    /* États-Unis : balance totale (biens et services), comme les autres pays ; la « Goods Trade Balance » ne couvre que les biens */
    if (k === "trade") return c === "USD" ? ff(/^Balance of Trade$/) || ff(/^Trade Balance$/) : ff(/^(Goods )?Trade Balance$/);
    /* confiance : un niveau d'indice, jamais une variation (« Consumer Confidence MoM », « Westpac … Change » = % de variation) */
    if (k === "conf") { var fc = ff(c === "AUD" ? /^Westpac Consumer Confidence Index$/ : /^(?!.*(MoM|Change)).*(Consumer Confidence|GfK Consumer Climate|Consumer Sentiment)/); if (fc) return fc; var kc = fresh_(kei("CCICP", "_Z", ["M", "Q"]), 150); if (kc) { kc.src += " (indice OCDE harmonisé, 100 = moyenne)"; return kc; } return null; }
    if (k === "unemp" && c !== "USD") { var ku = fresh_(kei("UNEMP", "_Z", ["M"]), 120) || ff(/^Unemployment Rate$/) || fresh_(kei("UNEMP", "_Z", ["Q"]), 220); if (ku) return ku; }
    /* Royaume-Uni : l'ONS publie la sous-jacente hors énergie, alimentation, alcool et tabac (2,8 % en oct. 2026), celle que
       suivent les marchés ; la définition OCDE (hors alimentation et énergie) donnait 3,1 %. */
    if (k === "core" && c === "GBP") { var gbc = tvInd("core", "GBP"); if (gbc) return gbc; }
    if (k === "core" && c !== "USD" && AUTO.core) { var co = AUTO.core[cc === "EA" ? "EZ" : cc]; if (co && ageDays(co.asof) <= 150) x = co; /* 150 j comme le panneau Banques centrales (NZ : trimestriel) */ else if (c === "JPY") { var fj = tvInd("core", "JPY") || ff(/^National Core CPI y\/y$/); if (fj) return fj; } }
    if ((k === "cpi" || k === "core") && c === "USD") {
      var xo = k === "cpi" ? D.us_cpi : D.us_core;
      /* Octobre 2026 : le BLS ne publie pas de glissement annuel (octobre 2025 non collecté). L'âge se mesure alors
         sur le dernier mois publié (last_obs), et la note du robot + la variation mensuelle sont affichées. */
      if (xo && xo.v !== null && ageDays(xo.last_obs || xo.asof) <= 80) {
        var cons = tvSurprise(k === "cpi" ? /^(inflation rate|cpi) y\/?o\/?y$/i : /^core (inflation rate|cpi) y\/?o\/?y$/i), lv = inflLvl(xo.v);
        if (cons !== null) lv = [lv[0] + " · " + (Math.abs(cons) < 0.05 ? "conforme au consensus" : "vs consensus " + (cons >= 0 ? "+" : "−") + fmt(Math.abs(cons), 1) + " pt" + (Math.abs(cons) >= 0.1 ? " (surprise)" : "")), lv[1]];
        var src0 = "BLS, mois de " + per(xo.asof) + " " + String(xo.asof).slice(0, 4);
        if (xo.last_obs) src0 += " · " + per(xo.last_obs) + " : " + (xo.mom ? (xo.mom.v >= 0 ? "+" : "−") + fmt(Math.abs(xo.mom.v), 2) + " % sur 1 mois, " : "") + "glissement annuel non publié par le BLS (mois de référence 2025 non collecté)";
        return { v: xo.v, p: xo.prev === null || xo.prev === undefined ? xo.v : xo.prev, per: per(xo.asof), src: src0, lvl: lv, note: xo.note || null };
      }
    }
    if (k === "cpi") x = c === "USD" ? D.us_cpi : N["cpi_" + cc];
    if (k === "core" && c === "USD") x = D.us_core;
    /* Sans source officielle récente (Japon, Australie, Nouvelle-Zélande…) : chiffre publié du calendrier plutôt que la saisie */
    if ((k === "cpi" || k === "core") && c !== "USD" && (!x || x.v === null || x.v === undefined || ageDays(x.asof) > (k === "core" ? 150 : 80))) { var tc = tvInd(k, c); if (tc) return tc; }
    if (k === "unemp" && c === "USD") x = D.us_unemp;
    if (k === "nfp" && c === "USD") x = D.us_nfp;
    if (!x || x.v === null || x.v === undefined || ageDays(x.asof) > (k === "core" && c !== "USD" ? 150 : 80)) return null;
    return { v: x.v, p: x.prev === null || x.prev === undefined ? x.v : x.prev, per: per(x.asof), src: "source officielle, mois de " + per(x.asof) + " " + String(x.asof).slice(0, 4) };
  }
  function renderInd() {
    var tally = {}, count = {};
    IND_C.forEach(function (c) { tally[c] = 0; count[c] = 0; });
    var h = '<thead><tr><th class="lab">Indicateur</th>' + IND_C.map(function (c) {
      return '<th class="r"><span class="dot" style="background:' + COL[c] + '"></span>' + c + "</th>";
    }).join("") + "</tr></thead><tbody>";
    IND.forEach(function (row) {
      if (row.g) { h += '<tr class="grp"><td colspan="9">' + row.g + (row.gh ? '<small class="ih">' + row.gh + "</small>" : "") + "</td></tr>"; return; }
      h += '<tr data-det="' + (row.fid ? "fred:" + row.fid : "ind:" + IND.indexOf(row)) + '"><td class="lab">' + row.l + ' <span class="more">›</span>' + (row.h ? '<small class="ih">' + row.h + "</small>" : "") + "</td>";
      IND_C.forEach(function (c) {
        var x = row.v[c], au = row.k ? indAuto(row.k, c) : null;
        if (au && row.k === "rate" && x) {
          /* Taux : si le chiffre officiel confirme la saisie, on garde la variation de la dernière décision ; sinon, l'ancien niveau saisi devient le précédent. */
          x = Math.abs(au.v - x[0]) < 0.005 ? [x[0], x[1], x[2]] : [au.v, x[0], au.per];
        } else if (au) x = [au.v, au.p, au.per];
        if (!x) { h += '<td class="c"><div class="cell"><b style="color:var(--muted)">–</b></div></td>'; return; }
        var dl = x[0] - x[1], flat = Math.abs(dl) < 1e-9, s = flat ? 0 : (dl > 0 ? 1 : -1) * row.dir;
        var cl = s > 0 ? "f" : s < 0 ? "u" : "z";
        if (au && au.lvl) cl = au.lvl[1];
        if (!row.nt) { tally[c] += s; count[c] += 1; }
        var ar = flat ? "=" : dl > 0 ? "▲" : "▼";
        h += '<td class="c"><div class="cell ' + cl + '"' + (au ? ' title="Chiffre automatique : ' + esc(au.src) + '"' : "") + '><b>' + fmtNum(x[0], row) + row.u + (au ? ' <span class="ck ok">auto</span>' : manTag(MANUAL[1].d)) + '</b><small><span class="a ' + cl + '">' + ar + "</span> " + fmtNum(x[1], row) + " · " + x[2] + (au && au.lvl ? '<br><i class="lvl">' + au.lvl[0] + "</i>" : "") + (au && au.note ? '<br><i class="lvl" style="color:var(--amber,#f5b400)" title="' + esc(au.note) + '">ⓘ dernier glissement annuel officiel</i>' : "") + "</small></div></td>";
      });
      h += "</tr>";
    });
    h += '<tr class="tot"><td class="lab"><b>Bilan des évolutions</b></td>' + IND_C.map(function (c) {
      var t = tally[c];
      return '<td class="c"><span class="' + (t > 0 ? "up" : t < 0 ? "down" : "") + '">' + (t > 0 ? "+" : t < 0 ? "−" : "") + Math.abs(t) + "</span></td>";
    }).join("") + "</tr></tbody>";
    $("indTable").innerHTML = h;
    var order = IND_C.slice().sort(function (a, b) { return tally[b] - tally[a]; });
    var top = order[0], bot = order[order.length - 1];
    $("indBilan").innerHTML = "Bilan = nombre d'indicateurs qui s'améliorent moins ceux qui se dégradent. Meilleur bilan : <b>" + top + "</b> (" + (tally[top] > 0 ? "+" : tally[top] < 0 ? "−" : "") + Math.abs(tally[top]) + "). Plus faible : <b>" + bot + "</b> (" + (tally[bot] > 0 ? "+" : tally[bot] < 0 ? "−" : "") + Math.abs(tally[bot]) + "). Une piste de lecture à croiser avec la force des devises, pas un signal.";
  }
  function renderHow() {
    $("how").innerHTML = HOW.map(function (x) { return "<details><summary>" + x[0] + "</summary><p>" + x[1] + "</p></details>"; }).join("");
  }
  function renderWeek() {
    var c = AUTO && AUTO.calendar, now = Date.now(), MAJ8 = ["USD", "EUR", "GBP", "JPY", "CHF", "AUD", "CAD", "NZD"];
    if (c && c.events && c.events.length) {
      var ev = c.events.filter(function (e) { var t = Date.parse(e.d); return e.i === "High" && MAJ8.indexOf(e.c) >= 0 && t >= now - 3 * 36e5 && t <= now + 8 * 864e5; });
      $("weekMeta").innerHTML = "automatique · Forex Factory, relevé " + shortD(c.fetched.slice(0, 10)) + " " + badge(ageDays(c.fetched.slice(0, 10)) <= 1 ? "ok" : "old");
      $("weekNote").textContent = "Publications à fort impact des 8 devises, tirées du calendrier du robot (export Forex Factory). Heures dans le fuseau de votre appareil. Le calendrier complet et filtrable est dans « Calendrier économique ».";
      $("weekList").innerHTML = ev.length ? ev.map(function (e) {
        var t = new Date(e.d);
        return '<li class="' + (t - now < 864e5 && t > now ? "soon" : "") + '"><span class="d">' + t.toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" }) + "</span><span><b>" + esc(e.c) + '</b> <small class="d" title="' + esc(e.t) + '">' + esc(frEvent(e.t).t) + (e.f ? " · prévu " + esc(String(e.f).replace(/(\d)\.(\d)/g, "$1,$2")) : "") + '</small></span><span class="in">' + t.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) + "</span></li>";
      }).join("") : '<li><span class="d">–</span><span>Plus de publication à fort impact cette semaine. La semaine suivante apparaît dès que Forex Factory la publie (en général le week-end).</span><span class="in"></span></li>';
      return;
    }
    var t = new Date(); t.setHours(0, 0, 0, 0);
    var items = WEEK.filter(function (w) { return parseD(w.d) >= t; });
    if (!items.length) { $("weekList").innerHTML = '<li><span class="d">–</span><span>Agenda à mettre à jour</span><span class="in"></span></li>'; return; }
    $("weekList").innerHTML = items.map(function (w) {
      return '<li><span class="d">' + parseD(w.d).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" }) + "</span><span><b>" + w.e + "</b> <small class=\"d\">" + w.s + '</small></span><span class="in">' + (w.t || w.c) + "</span></li>";
    }).join("");
  }


  /* ---------- Or (XAU/USD via PAXG) et BTC : Binance, sans clé ---------- */
  var BIN = ["https://data-api.binance.vision/api/v3/", "https://api.binance.com/api/v3/"];
  var FAVS = ["EURUSD", "GBPUSD", "USDJPY"]; /* paires du tableau de performance */
  var TV_CFG = {
    symbols: [
      { proName: "OANDA:XAUUSD", description: "XAUUSD" }, { proName: "CAPITALCOM:US100", description: "NAS100" },
      { proName: "FX:EURUSD", description: "EURUSD" }, { proName: "FX:GBPUSD", description: "GBPUSD" },
      { proName: "FX:USDJPY", description: "USDJPY" }, { proName: "FX:AUDJPY", description: "AUDJPY" },
      { proName: "BITSTAMP:BTCUSD", description: "BTC" }
    ],
    showSymbolLogo: false, colorTheme: "dark", isTransparent: true, displayMode: "adaptive", locale: "fr"
  };
  function fmtN(v, d) { return v.toLocaleString("fr-FR", { minimumFractionDigits: d, maximumFractionDigits: d }); }
  function jget(url) {
    var ctl = typeof AbortController === "function" ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctl) ctl.abort(); }, 8000);
    return fetch(url, ctl ? { signal: ctl.signal } : {}).then(function (r) {
      clearTimeout(timer); if (!r.ok) throw new Error("http " + r.status); return r.json();
    }, function (e) { clearTimeout(timer); throw e; });
  }
  function binGet(path) {
    var i = 0;
    function next() { return jget(BIN[i] + path).catch(function (e) { i++; if (i < BIN.length) return next(); throw e; }); }
    return next();
  }
  function parseK(a) { return a.map(function (k) { return { t: +k[0], o: +k[1], h: +k[2], l: +k[3], c: +k[4] }; }); }
  function validK(k) { return k.length >= 10 && k.every(function (x) { return isFinite(x.t) && x.o > 0 && x.h > 0 && x.l > 0 && x.c > 0; }); }
  function loadCache() {
    try {
      var c = JSON.parse(localStorage.getItem("mf-gold") || "null");
      if (c && c.k && validK(c.k)) { state.gold = c.k; state.btc = c.b || null; state.goldTs = c.t || 0; }
    } catch (e) { /* stockage indisponible */ }
  }
  function loadGold() {
    return Promise.all([binGet("klines?symbol=PAXGUSDT&interval=1d&limit=200"), binGet("ticker/24hr?symbol=BTCUSDT")]).then(function (r) {
      var k = parseK(r[0]);
      if (!validK(k)) throw new Error("données invalides");
      var b = { p: +r[1].lastPrice, c: +r[1].priceChangePercent };
      if (!(b.p > 0) || !isFinite(b.c)) b = null;
      state.gold = k; state.btc = b; state.goldTs = Date.now(); state.goldLive = true; state.goldRobot = false;
      try { localStorage.setItem("mf-gold", JSON.stringify({ t: state.goldTs, k: k, b: b })); } catch (e) { /* ignoré */ }
    }).catch(function () { state.goldLive = false; });
  }
  function weekStart(ms) { var d = new Date(ms), dow = (d.getUTCDay() + 6) % 7; return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - dow); }
  function mean(a) { return a.reduce(function (s, x) { return s + x; }, 0) / a.length; }
  function goldStats(k) {
    var n = k.length, last = k[n - 1], px = last.c, ws = weekStart(last.t);
    var wk = k.filter(function (x) { return x.t >= ws; }), s7 = k.slice(n - 7), closes = k.map(function (x) { return x.c; });
    var back = function (m) { return closes[Math.max(0, n - 1 - m)]; };
    var hi = function (a) { return Math.max.apply(null, a.map(function (x) { return x.h; })); };
    var lo = function (a) { return Math.min.apply(null, a.map(function (x) { return x.l; })); };
    return { px: px, t: last.t, day: (px / last.o - 1) * 100, week: (px / wk[0].o - 1) * 100, d7: (px / back(7) - 1) * 100, d30: (px / back(30) - 1) * 100,
      wh: hi(wk), wl: lo(wk), h7: hi(s7), l7: lo(s7), sma5: mean(closes.slice(-5)), sma20: mean(closes.slice(-20)) };
  }
  function weekFx(p) {
    var ds = dates(), n = ds.length; if (n < 3) return null;
    var T = function (s) { return Date.parse(s + "T00:00:00Z"); }, ws = weekStart(T(ds[n - 1]));
    var vals = ds.map(function (d) { return p.f(state.data[d]); }), idx = [];
    ds.forEach(function (d, i) { if (T(d) >= ws) idx.push(i); });
    if (!idx.length) return null;
    var base = idx[0] > 0 ? vals[idx[0] - 1] : vals[idx[0]], wv = idx.map(function (i) { return vals[i]; });
    return { px: vals[n - 1], day: (vals[n - 1] / vals[n - 2] - 1) * 100, week: (vals[n - 1] / base - 1) * 100, wh: Math.max.apply(null, wv), wl: Math.min.apply(null, wv) };
  }
  function dxyVal(r) {
    if (!r || !r.SEK || !r.USD) return null;
    var eu = r.USD, jp = r.JPY / r.USD, gb = r.USD / r.GBP, ca = r.CAD / r.USD, sk = r.SEK / r.USD, ch = r.CHF / r.USD;
    return 50.14348112 * Math.pow(eu, -0.576) * Math.pow(jp, 0.136) * Math.pow(gb, -0.119) * Math.pow(ca, 0.091) * Math.pow(sk, 0.042) * Math.pow(ch, 0.036);
  }
  function dxySeries() {
    var ds = dates(), n = ds.length; if (n < 2) return null;
    var a = dxyVal(state.data[ds[n - 1]]), b = dxyVal(state.data[ds[n - 2]]);
    return a && b ? { v: a, chg: (a / b - 1) * 100 } : null;
  }
  function tItem(n, p, c) { return '<div class="t"><b>' + n + "</b><span>" + p + '</span><small class="' + cls(c) + '">' + pct(c) + "</small></div>"; }
  function renderTape() {
    var h = '<div class="t lbl"><span class="ld' + (state.goldLive ? " on" : "") + '"></span>JOUR</div>';
    if (state.gold) { var g = goldStats(state.gold); h += tItem("XAUUSD*", fmtN(g.px, 2), g.day); }
    if (state.btc) h += tItem("BTCUSD", fmtN(state.btc.p, 0), state.btc.c);
    var dx = dxySeries(); if (dx) h += tItem("DXY*", fmtN(dx.v, 2), dx.chg);
    $("tape").innerHTML = h + tapePairs;
  }
  function tzDate(t) { return new Date(t).toLocaleDateString("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" }); }
  function hhmm(t) { var d = new Date(t), p = function (n) { return String(n).padStart(2, "0"); }; return p(d.getHours()) + ":" + p(d.getMinutes()); }

  var gCur = null, gAsofText = "";
  function drawGoldChart(k) {
    var s = k.slice(-30), n = s.length, svg = $("gChart"), cw = svg.clientWidth || 300, W = Math.max(280, Math.min(900, Math.round(cw))), H = W > 520 ? 190 : 120, L = 4, Rm = 56, T = 8, B = 18, min = Infinity, max = -Infinity;
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    s.forEach(function (x) { if (x.c < min) min = x.c; if (x.c > max) max = x.c; });
    var pad = (max - min) * 0.12 || 1, lo = min - pad, hi = max + pad;
    var sx = function (i) { return L + (W - L - Rm) * i / (n - 1); }, sy = function (v) { return T + (H - T - B) * (1 - (v - lo) / (hi - lo)); };
    svg.textContent = "";
    var defs = el("defs", {}, svg), gr = el("linearGradient", { id: "gG", x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
    el("stop", { offset: 0, "stop-color": "#f2b01e", "stop-opacity": 0.28 }, gr);
    el("stop", { offset: 1, "stop-color": "#f2b01e", "stop-opacity": 0 }, gr);
    for (var q = 0; q < 3; q++) {
      var v = lo + (hi - lo) * q / 2, y = sy(v);
      el("line", { x1: L, x2: W - Rm, y1: y, y2: y, stroke: "#1c1a12", "stroke-width": 1 }, svg);
      txt(svg, W - Rm + 6, y + 3, fmtN(v, 0));
    }
    var d = s.map(function (x, i) { return (i ? "L" : "M") + sx(i).toFixed(1) + " " + sy(x.c).toFixed(1); }).join(" ");
    el("path", { d: d + " L" + sx(n - 1).toFixed(1) + " " + (H - B) + " L" + sx(0).toFixed(1) + " " + (H - B) + " Z", fill: "url(#gG)" }, svg);
    el("path", { d: d, fill: "none", stroke: "#f2b01e", "stroke-width": 1.8, "stroke-linejoin": "round" }, svg);
    txt(svg, sx(0), H - 4, tzDate(s[0].t), "start"); txt(svg, sx(Math.floor((n - 1) / 2)), H - 4, tzDate(s[Math.floor((n - 1) / 2)].t), "middle"); txt(svg, sx(n - 1), H - 4, tzDate(s[n - 1].t), "end");
    el("line", { id: "gxh", y1: T, y2: H - B, stroke: "#8d8878", "stroke-width": 1, "stroke-dasharray": "3 3", visibility: "hidden" }, svg);
    el("circle", { id: "gdot", r: 4, cx: sx(n - 1), cy: sy(s[n - 1].c), fill: "#f2b01e", stroke: "#0d0d0f", "stroke-width": 2 }, svg);
    gCur = { s: s, sx: sx, sy: sy, W: W, L: L, Rm: Rm };
  }
  function gShow(i, isLast) {
    var q = gCur.s[i];
    $("gPrice").textContent = fmtN(isLast ? state.gold[state.gold.length - 1].c : q.c, 2);
    $("gAsof").textContent = isLast ? gAsofText : "Clôture du " + tzDate(q.t) + " (UTC)";
    var xh = $("gxh"), dot = $("gdot");
    xh.setAttribute("x1", gCur.sx(i)); xh.setAttribute("x2", gCur.sx(i)); xh.setAttribute("visibility", isLast ? "hidden" : "visible");
    dot.setAttribute("cx", gCur.sx(i)); dot.setAttribute("cy", gCur.sy(isLast ? state.gold[state.gold.length - 1].c : q.c));
  }
  function setChip(id, v) { $(id).textContent = pct(v); $(id).className = cls(v); }
  function renderPerf(g) {
    var rows = [];
    FAVS.forEach(function (id) {
      var p = pairOf(id), s = p && weekFx(p);
      if (s) rows.push({ n: p.n, dec: p.dec, s: s });
    });
    var h = '<thead><tr><th>Actif</th><th class="r">Cours</th><th class="r">Jour</th><th class="r">Semaine</th><th class="r col-core">Haut sem.</th><th class="r col-core">Bas sem.</th></tr></thead><tbody>';
    if (g) h += row("XAU/USD", 2, { px: g.px, day: g.day, week: g.week, wh: g.wh, wl: g.wl });
    else h += '<tr><td><b>XAU/USD</b></td><td colspan="5" style="color:var(--muted)">source indisponible pour l\'instant</td></tr>';
    rows.forEach(function (r) { h += row(r.n, r.dec, r.s); });
    $("perfTbl").innerHTML = h + "</tbody>";
    function row(n, d, s) {
      return "<tr><td><b>" + n + '</b></td><td class="r num">' + fmtN(s.px, d) + '</td><td class="r num ' + cls(s.day) + '">' + pct(s.day) + '</td><td class="r num ' + cls(s.week) + '">' + pct(s.week) +
        '</td><td class="r num col-core">' + fmtN(s.wh, d) + '</td><td class="r num col-core">' + fmtN(s.wl, d) + "</td></tr>";
    }
  }
  function renderGold() {
    var k = state.gold, meta = $("goldMeta");
    if (!k) {
      meta.textContent = "indisponible";
      $("gPrice").textContent = "–"; $("gAsof").textContent = "Source Binance injoignable pour l'instant. Nouvel essai automatique toutes les 30 s.";
      ["gDay", "gWeek", "g7", "g30"].forEach(function (id) { $(id).textContent = "–"; $(id).className = ""; });
      ["sWH", "sWL", "s7H", "s7L", "rLo", "rHi"].forEach(function (id) { $(id).textContent = "–"; });
      $("gChart").textContent = ""; $("gDyn").hidden = true; $("rMark").style.left = "50%"; gCur = null;
      renderPerf(null); renderTape(); return;
    }
    var g = goldStats(k);
    meta.textContent = state.goldLive ? "EN DIRECT · PAXG · maj " + hhmm(state.goldTs) : state.goldRobot ? "CLÔTURE · contrat à terme · robot" : "HORS LIGNE · dernière maj " + tzDate(state.goldTs) + " " + hhmm(state.goldTs);
    if (typeof liveNature === "function") liveNature();
    meta.style.color = state.goldLive ? "var(--up)" : "var(--amber)";
    if ($("gVia")) $("gVia").textContent = state.goldRobot ? "· contrat à terme" : "· via PAXG";
    gAsofText = state.goldRobot ? "Binance injoignable : dernière clôture du contrat à terme sur l'or (Yahoo, via le robot) · " + tzDate(g.t) + " · hauts et bas = extrêmes des clôtures." : (state.goldLive ? "Bougie du jour en cours · " : "Dernier cours connu · ") + tzDate(g.t) + " (UTC)";
    setChip("gDay", g.day); setChip("gWeek", g.week); setChip("g7", g.d7); setChip("g30", g.d30);
    $("sWH").textContent = fmtN(g.wh, 2); $("sWL").textContent = fmtN(g.wl, 2); $("s7H").textContent = fmtN(g.h7, 2); $("s7L").textContent = fmtN(g.l7, 2);
    $("rLo").textContent = fmtN(g.wl, 2); $("rHi").textContent = fmtN(g.wh, 2);
    var pos = g.wh > g.wl ? (g.px - g.wl) / (g.wh - g.wl) * 100 : 50;
    $("rMark").style.left = Math.max(0, Math.min(100, pos)).toFixed(1) + "%";
    var a5 = g.px > g.sma5, a20 = g.px > g.sma20, tone = a5 && a20 && g.week >= 0 ? "haussière" : (!a5 && !a20 && g.week < 0 ? "baissière" : "mitigée");
    $("gDyn").hidden = false;
    $("gDyn").innerHTML = "Dynamique <b>" + tone + "</b> : cours " + (a5 ? "au-dessus de" : "sous") + " la moyenne 5 j (" + fmtN(g.sma5, 2) + ") et " + (a20 ? "au-dessus de" : "sous") + " la moyenne 20 j (" + fmtN(g.sma20, 2) + "), semaine " + pct(g.week) + ". Lecture technique simple, pas un signal.";
    drawGoldChart(k); gShow(gCur.s.length - 1, true); renderGoldFut();
    renderPerf(g); renderTape();
  }
  /* Secours si Binance est injoignable : clôtures quotidiennes du contrat à terme sur l'or relevées par le robot (Yahoo). */
  function goldFromRobot() {
    if (state.gold && !state.goldRobot) return false;
    var g = AUTO && AUTO.daily && AUTO.daily.gold; if (!g || !g.c || g.c.length < 25) return false;
    var c = g.c.filter(function (p) { return p[1] > 0; }), H = {}, Lo = {}, O = {};
    (g.ohlc || []).forEach(function (q) { O[q[0]] = q[1]; H[q[0]] = q[2]; Lo[q[0]] = q[3]; });
    state.gold = c.slice(1).map(function (p, i) { return { t: Date.parse(p[0] + "T00:00:00Z"), o: O[p[0]] || c[i][1], h: H[p[0]] || p[1], l: Lo[p[0]] || p[1], c: p[1], hl: !!H[p[0]] }; });
    state.goldRobot = true; state.goldLive = false; state.goldTs = Date.parse(c[c.length - 1][0] + "T00:00:00Z");
    return true;
  }
  function renderGoldFut() {
    var el = $("gFut"); if (!el) return;
    var f = AUTO && AUTO.intraday && AUTO.intraday.gold; if (!f) { el.textContent = ""; return; }
    var k = state.gold, px = k && !state.goldRobot ? k[k.length - 1].c : null;
    el.innerHTML = 'Contrat à terme COMEX (GC, <span class="nat nat-diffr" style="margin:0">DIFFÉRÉ</span>) : <b>' + fmtN(f.p, 2) + "</b> à " + kinTimeStr(f.t) + (px ? " · écart avec PAXG : " + (px - f.p >= 0 ? "+" : "−") + fmtN(Math.abs(px - f.p), 2) + " $ (le contrat à terme inclut un coût de portage ; PAXG suit l'or au comptant)" : "");
  }
  function kinTimeStr(t) { var d = new Date(t); return d.toLocaleDateString("fr-FR", { timeZone: "Africa/Kinshasa", day: "numeric", month: "short" }) + " " + d.toLocaleTimeString("fr-FR", { timeZone: "Africa/Kinshasa", hour: "2-digit", minute: "2-digit" }) + " (Kinshasa)"; }
  function refreshGold() { return loadGold().then(function () { if (!state.goldLive) goldFromRobot(); renderGold(); renderPiv(); if (typeof renderOrVol === "function") renderOrVol(); }); }
  function initTV() {
    var box = $("tv"), fb = function () {
      if (box.querySelector("iframe") || box.querySelector(".tv-fb")) return;
      var m = document.createElement("div"); m.className = "tv-fb";
      m.textContent = "Barre TradingView non chargée (bloqueur de publicités, réseau ou aperçu protégé). Les cours ci-dessous restent calculés par le site.";
      box.appendChild(m);
    };
    var wrap = document.createElement("div"); wrap.className = "tradingview-widget-container";
    var w = document.createElement("div"); w.className = "tradingview-widget-container__widget"; wrap.appendChild(w);
    var s = document.createElement("script"); s.async = true; s.src = "https://s3.tradingview.com/external-embedding/embed-widget-ticker-tape.js";
    s.innerHTML = JSON.stringify(TV_CFG); s.onerror = fb;
    wrap.appendChild(s); box.appendChild(wrap);
    setTimeout(fb, 9000);
  }

  /* ---------- Horloges et sessions ---------- */
  var SESS = [["Sydney", "Australia/Sydney", 7, 16], ["Tokyo", "Asia/Tokyo", 9, 18], ["Londres", "Europe/London", 8, 17], ["New York", "America/New_York", 8, 17]];
  function localParts(tz, now) {
    var f = new Intl.DateTimeFormat("en-GB", { timeZone: tz, hourCycle: "h23", weekday: "short", hour: "2-digit", minute: "2-digit" }).formatToParts(now), o = {};
    f.forEach(function (x) { o[x.type] = x.value; });
    return { wd: o.weekday, h: parseInt(o.hour, 10), m: o.minute };
  }
  function renderClocks() {
    var now = new Date(), pad = function (n) { return String(n).padStart(2, "0"); };
    $("clocks").innerHTML = "<span>UTC <b>" + pad(now.getUTCHours()) + ":" + pad(now.getUTCMinutes()) + ":" + pad(now.getUTCSeconds()) + "</b></span>";
    var d = now.getUTCDay(), h = now.getUTCHours(), closed = d === 6 || (d === 5 && h >= 22) || (d === 0 && h < 22);
    $("fxState").textContent = closed ? "Forex fermé (week-end)" : "Forex ouvert";
    $("sess").innerHTML = SESS.map(function (s) {
      var p = localParts(s[1], now), open = p.wd !== "Sat" && p.wd !== "Sun" && p.h >= s[2] && p.h < s[3];
      return '<div class="srow"><span>' + s[0] + '</span><span class="num" style="color:var(--muted)">' + pad(p.h) + ":" + p.m + '</span><span class="badge' + (open ? " on" : "") + '">' + (open ? "OUVERT" : "FERMÉ") + "</span></div>";
    }).join("");
  }

  /* ---------- Calculateur ---------- */
  var touched = false;
  function num(id) { return parseFloat(String($(id).value).replace(",", ".").replace(/\s/g, "")); }
  function resetEntry() {
    var p = pairOf($("cPair").value), s = series(p), price = s[s.length - 1].v, buy = $("cDir").value === "buy", d = 25 * pipSize(p);
    $("cEntry").value = price.toFixed(p.dec === 2 ? 3 : 5);
    $("cStop").value = (buy ? price - d : price + d).toFixed(p.dec === 2 ? 3 : 5);
    touched = false;
  }
  function calc() {
    var p = pairOf($("cPair").value), dates_ = dates(), rates = state.data[dates_[dates_.length - 1]];
    var r = sizing({ balance: num("cBal"), riskPct: num("cRisk"), pair: p, dir: $("cDir").value, entry: num("cEntry"), stop: num("cStop"), rr: num("cRR"), rates: rates });
    var out = $("cOut");
    if (r.err) { out.innerHTML = '<div class="err">' + r.err + "</div>"; return; }
    var dd = p.quote === "JPY" ? 3 : 5, money = function (v) { return "$" + v.toFixed(2).replace(".", ","); };
    out.innerHTML =
      '<div class="stat big"><small>Taille de position</small><b>' + fmt(r.lots, 2) + " lot" + (r.lots >= 2 ? "s" : "") + "</b></div>" +
      '<div class="stat"><small>Unités</small><b>' + r.units.toLocaleString("fr-FR") + "</b></div>" +
      '<div class="stat"><small>Stop</small><b>' + fmt(r.pips, 1) + " pips</b></div>" +
      '<div class="stat"><small>Risque réel</small><b class="down">' + money(r.realRisk) + "</b></div>" +
      '<div class="stat"><small>Gain visé</small><b class="up">' + money(r.reward) + "</b></div>" +
      '<div class="stat"><small>Objectif (prix)</small><b>' + fmt(r.target, dd) + "</b></div>" +
      '<div class="stat"><small>Réussite minimale</small><b>' + fmt(r.be, 1) + " %</b></div>" +
      '<div class="stat"><small>Valeur du pip / lot</small><b>' + money(r.pipValue) + "</b></div>" +
      (r.lots === 0 ? '<div class="err">Le risque choisi est trop faible pour 0,01 lot avec ce stop. Réduisez le stop ou augmentez le capital.</div>' : "");
  }
  function initCalc() {
    $("cPair").innerHTML = PAIRS.map(function (p) { return '<option value="' + p.id + '">' + p.n + "</option>"; }).join("");
    resetEntry(); calc();
    ["cBal", "cRisk", "cRR", "cStop"].forEach(function (id) { $(id).addEventListener("input", calc); });
    $("cEntry").addEventListener("input", function () { touched = true; calc(); });
    $("cPair").addEventListener("change", function () { resetEntry(); calc(); });
    $("cDir").addEventListener("change", function () { resetEntry(); calc(); });
  }

  /* ---------- Checklist ---------- */
  var checked = {};
  function loadChecks() { try { checked = JSON.parse(localStorage.getItem("mf-checks") || "{}") || {}; } catch (e) { checked = {}; } }
  function saveChecks() { try { localStorage.setItem("mf-checks", JSON.stringify(checked)); } catch (e) { /* stockage indisponible */ } }
  function renderChecks() {
    $("checks").innerHTML = CHECKS.map(function (t, i) {
      return '<li class="' + (checked[i] ? "done" : "") + '"><label for="ck' + i + '"><input type="checkbox" id="ck' + i + '" data-i="' + i + '"' + (checked[i] ? " checked" : "") + "><span>" + t + "</span></label></li>";
    }).join("");
    var n = CHECKS.filter(function (t, i) { return checked[i]; }).length;
    $("checkScore").innerHTML = "<b>" + n + "/" + CHECKS.length + "</b> " + (n === CHECKS.length ? "· tout est coché, vous pouvez décider." : "· ne trade pas tant que tout n'est pas coché.");
  }

  /* ---------- Données en direct ---------- */
  function setStatus() {
    var ds = dates(), last = ds[ds.length - 1], s = $("status");
    s.className = "status" + (state.live ? " live" : "");
    /* Les taux BCE sont des fixings quotidiens : jamais « EN DIRECT ». */
    $("statusText").textContent = state.live ? "FIXINGS BCE du " + shortD(last) : "INSTANTANÉ INTÉGRÉ du " + shortD(last) + " (taux BCE injoignables)";
  }
  function iso(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function loadLive() {
    var start = new Date(Date.now() - 95 * 864e5), ctl = typeof AbortController === "function" ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctl) ctl.abort(); }, 7000);
    return fetch("https://api.frankfurter.dev/v1/" + iso(start) + "..?base=EUR&symbols=" + FETCH_SYMS.join(","), ctl ? { signal: ctl.signal } : {})
      .then(function (r) { if (!r.ok) throw new Error("http " + r.status); return r.json(); })
      .then(function (j) {
        clearTimeout(timer);
        if (!j || !j.rates || Object.keys(j.rates).length < 5) throw new Error("vide");
        state.data = j.rates; state.live = true;
      });
  }
  function renderAll() {
    setStatus(); renderPairs(); drawPair(); drawStrength(); drawGauge(); renderGold(); renderFx2(); if (typeof curBr !== "undefined" && !curBr && $("hub")) renderHub();
    if (!touched && $("cPair").options.length) { resetEntry(); calc(); } else if ($("cPair").options.length) calc();
  }

  $("pairs").addEventListener("click", function (e) {
    var b = e.target.closest("button.row"); if (!b) return;
    state.sel = b.getAttribute("data-id"); renderPairs(); drawPair();
  });
  $("tape").addEventListener("click", function () {});
  var seg = document.querySelectorAll(".seg button[data-w]");
  Array.prototype.forEach.call(seg, function (b) {
    b.addEventListener("click", function () {
      state.win = parseInt(b.getAttribute("data-w"), 10);
      Array.prototype.forEach.call(seg, function (x) { x.setAttribute("aria-pressed", String(x === b)); });
      drawStrength();
    });
  });
  function idx(e, svg, W, L, Rm, n) {
    var r = svg.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * W, i = Math.round((x - L) / (W - L - Rm) * (n - 1));
    return Math.max(0, Math.min(n - 1, i));
  }
  $("chart").addEventListener("pointermove", function (e) { if (cur) showPoint(idx(e, $("chart"), cur.W, cur.L, cur.Rm, cur.s.length), false); });
  $("chart").addEventListener("pointerleave", function () { if (cur) showPoint(cur.s.length - 1, true); });
  $("strength").addEventListener("pointermove", function (e) { if (SW) drawReadout(idx(e, $("strength"), SW.W, SW.L, SW.Rm, SW.n), false); });
  $("strength").addEventListener("pointerleave", function () { if (SW) drawReadout(SW.n - 1, true); });
  $("checks").addEventListener("change", function (e) {
    var i = e.target.getAttribute("data-i"); if (i === null) return;
    checked[i] = e.target.checked; saveChecks(); renderChecks();
  });
  $("resetCheck").addEventListener("click", function () { checked = {}; saveChecks(); renderChecks(); });


  /* ---------- Données automatiques (robot GitHub) ---------- */
  /* Adresse déduite automatiquement du site (compte.github.io/dépôt/) : fonctionne avec n'importe quel compte ou nom de dépôt. */
  var AUTO_URLS = (function () {
    var u = ["data/macro.json"], m = /^([a-z0-9-]+)\.github\.io$/i.exec(location.hostname), r = location.pathname.split("/")[1];
    /* étape 3b (29 nov. 2026) : données à jour sur la branche « data » ; main = instantané quotidien (secours), puis le fichier du site */
    if (m && r) u.unshift("https://raw.githubusercontent.com/" + m[1] + "/" + r + "/data/data/macro.json", "https://raw.githubusercontent.com/" + m[1] + "/" + r + "/main/data/macro.json");
    return u;
  })();
  var AUTO = null, autoErr = "", autoSame = false;
  /* Fraîcheur calculée selon la fréquence de la source (âge = jours depuis la date de la donnée ; pour une série mensuelle,
     la date est le début du mois de référence, publiée en général 2 à 7 semaines plus tard).
     ≤ MAXAGE : à jour · ≤ STALE : en retard (une publication attendue manque) · au-delà : périmé (source arrêtée ou figée). */
  /* quarterly : la date est la fin du trimestre de référence, publié ~4 mois plus tard (Eurostat : T2 fin oct., T3 fin janv.)
     → jusqu'à ~205 j sans nouveauté. cbrss : communiqués d'une banque centrale, qui peut se taire plusieurs semaines. */
  var MAXAGE = { daily: 6, weekly: 12, weeklylag: 19, monthly: 80, monthlylag: 105, quarterly: 215, news: 3, cbrss: 45, calendar: 8, annual: 800 };
  var STALE = { daily: 15, weekly: 30, weeklylag: 35, monthly: 120, monthlylag: 150, quarterly: 300, news: 10, cbrss: 90, calendar: 21, annual: 1100 };
  /* Type réel d'une source, y compris pour les états anciens repris tels quels par le robot (blocs non relancés) :
     communiqués des banques centrales (rss.*) et séries hebdomadaires de l'API FRED (signals.*, NFCI). */
  function srcKind(s) {
    var id = String(s.id || "");
    if (/^rss\./.test(id) && s.kind === "news") return "cbrss";
    if ((/^signals\./.test(id) || id === "fredapi.NFCI") && s.kind === "daily") return "weekly";
    return s.kind;
  }
  var MANUAL = [
    { n: "Banques centrales (taux, inflation)", d: "2026-10-24" }, { n: "Tableau des indicateurs macro", d: "2026-10-25" },
{ n: "Calendrier des réunions", d: "2026-10-30" },
    { n: "Consensus des banques (relevé presse)", d: "2026-10-30" }
  ];
  /* Étiquette d'une saisie manuelle, affichée à côté du chiffre : date, âge, et « périmée » au-delà de 14 jours. */
  function manTag(d) {
    var a = ageDays(d), old = a > 14;
    return ' <span class="ck' + (old ? " bad" : "") + '" title="Saisie manuelle du ' + shortD(d) + " (" + a + " j) : aucune source gratuite automatique n'a fourni de chiffre récent. " + (old ? "Périmée : à vérifier avant usage." : "À vérifier.") + '">' + (old ? "saisie périmée · " + a + " j" : "saisie · " + a + " j") + "</span>";
  }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function ageDays(d) { var t = Date.parse(String(d).slice(0, 10) + "T00:00:00Z"); return isNaN(t) ? Infinity : Math.floor((Date.now() - t) / 864e5); }
  function fnum(v, d) { return typeof v === "number" ? fmt(v, d) : "–"; }
  function fred(id) { return AUTO && AUTO.fred && AUTO.fred[id]; }
  function oecd(k) { return AUTO && AUTO.oecd && AUTO.oecd[k]; }
  /* Date d'une source en AAAA-MM-JJ : « 2026-Q3 » → fin du trimestre, « 2027-09 » → 1er du mois, sinon les 10 premiers caractères. */
  function srcDate(a) {
    a = String(a || "");
    var q = /^(\d{4})-Q([1-4])$/.exec(a);
    if (q) return q[1] + "-" + ["03-31", "06-30", "09-30", "12-31"][q[2] - 1];
    if (/^\d{4}-\d{2}$/.test(a)) return a + "-01";
    return a.slice(0, 10);
  }
  function srcDateTxt(a) {
    var d = srcDate(a), q = /^(\d{4})-Q([1-4])$/.exec(String(a));
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return esc(a);
    if (d > new Date().toISOString().slice(0, 10)) return "projection → " + parseD(d).toLocaleDateString("fr-FR", { month: "short", year: "numeric" });
    return q ? "T" + q[2] + " " + q[1] : shortD(d);
  }
  function srcState(s) {
    if (!s.ok && s.kind === "nofree") return "nf";
    if (!s.ok && s.kind === "config") return "cf";
    if (!s.ok) return "ko";
    if (!s.asof) return "old";
    var d = srcDate(s.asof);
    if (d > new Date().toISOString().slice(0, 10)) return "ok"; /* date future = horizon d'une projection : seul l'appel compte */
    var a = ageDays(d), k = srcKind(s);
    return a <= (MAXAGE[k] || 30) ? "ok" : a <= (STALE[k] || 90) ? "old" : "st";
  }
  var BL = { ok: "à jour", old: "en retard", st: "périmé", ko: "échec", nf: "non gratuit", cf: "à configurer" };
  /* Bilan des sources du robot : compte par état (utilisé par la barre d'état, la tuile « Données » et le panneau Fraîcheur) */
  function srcTally() {
    var c = { ok: 0, old: 0, st: 0, ko: 0, nf: 0, cf: 0, tot: 0 };
    if (AUTO && AUTO.sources) AUTO.sources.forEach(function (x) { c[srcState(x)]++; c.tot++; });
    return c;
  }
  function tallyTxt(c) {
    return c.ok + " à jour" + (c.old ? " · " + c.old + " en retard" : "") + (c.st ? " · " + c.st + " périmée" + (c.st > 1 ? "s" : "") : "") + (c.ko ? " · " + c.ko + " en échec" : "");
  }
  function badge(st, txt) { return '<span class="badge ' + st + '">' + (txt || BL[st]) + "</span>"; }

  /* Compare la saisie manuelle au chiffre automatique : ✓ concordant, ⚠ écart (le chiffre auto est affiché). */
  function autoChecks(m) {
    var out = { rate: "", cpi: "" };
    if (!AUTO) return out;
    var rd = null, rv = null, rtol = 0.13, rmax = 100, cv = null, ctol = 0.25, cmax = 100, cc = { USD: "US", EUR: "EZ", GBP: "GB", JPY: "JP", CHF: "CH", AUD: "AU", CAD: "CA", NZD: "NZ" }[m.c];
    if (m.c === "USD") { var f = fedUp(); if (f) { rv = f.v; rtol = 0.01; rmax = 10; rd = f.asof; } }
    else if (m.c === "EUR") { var e = fred("ECBDFR"); if (e) { rv = e.v; rtol = 0.01; rmax = 10; rd = e.asof; } }
    else { var nr = AUTO.national && AUTO.national["rate_" + cc], o = oecd("rate_" + cc); if (nr) { rv = nr.v; rd = nr.asof; rtol = 0.01; rmax = 60; } else if (o) { rv = o.v; rd = o.asof; } }
    var rd0 = rd;
    if (rv !== null && ageDays(rd0) <= rmax) out.rate = Math.abs(rv - m.r) <= rtol ? ' <span class="ck ok" title="Concordant avec la source automatique du ' + esc(rd0) + '">✓</span>' : ' <span class="ck bad" title="Source automatique du ' + esc(rd0) + '">⚠ auto ' + fnum(rv, 2) + "</span>";
    var cd = null;
    if (m.c === "USD" && AUTO.derived && AUTO.derived.us_cpi) { cv = AUTO.derived.us_cpi.v; cd = AUTO.derived.us_cpi.asof; ctol = 0.15; }
    else { var nc = AUTO.national && AUTO.national["cpi_" + cc], q = oecd("cpi_" + cc); if (nc) { cv = nc.v; cd = nc.asof; ctol = 0.15; } else if (q) { cv = q.v; cd = q.asof; } }
    if (cv !== null && m.i !== null && ageDays(cd) <= cmax) out.cpi = Math.abs(cv - m.i) <= ctol ? ' <span class="ck ok" title="Concordant avec la source automatique du ' + esc(cd) + '">✓</span>' : ' <span class="ck bad" title="Source automatique du ' + esc(cd) + '">⚠ auto ' + fnum(cv, 1) + "</span>";
    return out;
  }

  function tile(lbl, id, d, unit, fmtDelta) {
    var f = fred(id); if (!f) return '<div class="tile" data-det="fred:' + id + '"><small>' + lbl + '</small><b>–</b><span class="asof">' + (srcOf("fred." + id) && srcOf("fred." + id).kind === "nofree" ? "non disponible gratuitement" : "indisponible") + "</span></div>";
    var dl = f.prev != null ? f.v - f.prev : null, h = f.hist ? f.hist.slice(-40).map(function (p) { return { v: p[1] }; }) : null;
    return '<div class="tile" data-det="fred:' + id + '"><small>' + lbl + ' <span class="more">›</span></small><b>' + fnum(f.v, d) + (unit || "") + "</b>" +
      (dl !== null ? '<span class="dl ' + cls(dl) + '">' + (fmtDelta ? fmtDelta(dl) : (dl >= 0 ? "+" : "−") + Math.abs(dl).toFixed(d).replace(".", ",")) + "</span>" : "") +
      (h && h.length > 3 ? spark(h) : "") + '<span class="asof">au ' + shortD(f.asof) + (f.via ? " · " + esc(f.via) : "") + "</span></div>";
  }
  function chg5(id) { var f = fred(id); if (!f || !f.hist || f.hist.length < 6) return null; var h = f.hist; return h[h.length - 1][1] - h[h.length - 6][1]; }
  function renderTaux() {
    var b = $("tauxBody");
    if (!AUTO || !AUTO.fred || !Object.keys(AUTO.fred).length) { b.innerHTML = '<p class="note pad">Pas encore de données du robot. Voir « Fraîcheur des données » plus bas.</p>'; $("tauxMeta").textContent = "robot : en attente"; return; }
    var sp = fred("T10Y2Y"), h = '<div class="tiles">' +
      tile("US 10 ans", "DGS10", 2, " %") + tile("US 2 ans", "DGS2", 2, " %") +
      tile("Écart 10a − 2a", "T10Y2Y", 2, " pt") + tile("Réel 10 ans (TIPS)", "DFII10", 2, " %") +
      tile("VIX", "VIXCLS", 1, "") + (fred("DTWEXBGS") || !fred("DXY") ? tile("Dollar large", "DTWEXBGS", 1, "") : tile("Dollar DXY", "DXY", 2, "")) + (fred("BAMLH0A0HYM2") || !fred("OFRCREDIT") ? tile("Spread crédit HY", "BAMLH0A0HYM2", 2, " %") : tile("Stress du crédit (OFR)", "OFRCREDIT", 2, "")) + '<div class="tile" id="moveTile" data-det="move:1"></div>' + "</div>";
    var l = [], dr = chg5("DFII10"), v = fred("VIXCLS");
    if (dr !== null) l.push(dr > 0.1 ? "Rendement réel en hausse de " + fmt(dr, 2) + " pt sur 5 séances : plutôt <b>défavorable à l'or</b>." : dr < -0.1 ? "Rendement réel en baisse de " + fmt(-dr, 2) + " pt sur 5 séances : plutôt <b>favorable à l'or</b>." : "Rendement réel stable sur 5 séances : pas de signal pour l'or.");
    if (sp) l.push(sp.v < 0 ? "Courbe <b>inversée</b> (10a sous 2a) : le marché anticipe un ralentissement ou des baisses de taux." : "Courbe <b>positive</b> (10a au-dessus de 2a).");
    var oc = fred("OFRCREDIT"); if (!fred("BAMLH0A0HYM2") && oc) l.push("Stress du crédit (OFR) à " + fmt(oc.v, 2) + " : " + (oc.v < 0 ? "crédit détendu." : oc.v < 1 ? "légère tension." : "<b>crédit sous tension</b>, plutôt risk-off."));
    var hy = fred("BAMLH0A0HYM2"); if (hy) l.push("Spread de crédit à " + fmt(hy.v, 2) + " % : " + (hy.v < 3.5 ? "crédit détendu." : hy.v < 5 ? "prudence modérée." : "<b>stress de crédit</b>, plutôt risk-off."));
    if (typeof moveLine === "function" && moveLine()) l.push(moveLine());
    if (v) l.push("VIX à " + fmt(v.v, 1) + " : " + (v.v < 15 ? "marché calme." : v.v < 20 ? "volatilité normale." : v.v < 30 ? "<b>tension</b>, prudence sur les tailles de position." : "<b>stress élevé</b>, réduire le risque."));
    h += '<div class="pad idea" style="margin:10px 12px">' + l.join(" ") + ' C\'est une piste de lecture, pas un signal.</div>';
    h += '<p class="note">Sources : FRED (Réserve fédérale de Saint-Louis) ; si FRED ne répond pas, Trésor américain, CBOE, Fed de New York et BCE (la source est indiquée sous chaque chiffre). Données de clôture quotidiennes, mises à jour par le robot. Le rendement réel est le principal moteur de l\'or à moyen terme.</p>';
    b.innerHTML = h; $("tauxMeta").textContent = "clôtures · robot";
  }

  var COTN = { XAU: "Or", EUR: "Euro", GBP: "Livre", JPY: "Yen", CHF: "Franc suisse", AUD: "Dollar australien", CAD: "Dollar canadien", NZD: "Dollar néo-zélandais" };
  function renderCot() {
    var b = $("cotBody"), c = AUTO && AUTO.cot;
    if (!c || !Object.keys(c).length) { b.innerHTML = '<p class="note pad">Pas encore de données COT. Voir « Fraîcheur des données ».</p>'; $("cotMeta").textContent = "robot : en attente"; return; }
    var newest = "", rows = Object.keys(COTN).filter(function (k) { return c[k]; }).map(function (k) {
      var x = c[k]; if (x.date > newest) newest = x.date;
      var dl = x.prev_net != null ? x.net - x.prev_net : null, tot = x.long + x.short, pl = tot ? x.long / tot * 100 : 0;
      var sp = x.hist && x.hist.length > 3 ? spark(x.hist.map(function (v) { return { v: v }; })) : "";
      var ni = function (n) { return (n >= 0 ? "+" : "−") + Math.abs(n).toLocaleString("fr-FR"); };
      return '<tr data-det="cot:' + k + '"><td><b>' + k + "</b> <small>" + COTN[k] + '</small><span class="more">›</span></td><td class="r num ' + cls(x.net) + '">' + ni(x.net) + '</td><td class="r num ' + (dl === null ? "" : cls(dl)) + '">' + (dl === null ? "–" : ni(dl)) + '</td><td class="r num">' + pl.toFixed(0) + ' %</td><td class="r num ' + (typeof x.comm_net === "number" ? cls(x.comm_net) : "") + '">' + (typeof x.comm_net === "number" ? ni(x.comm_net) : "–") + "</td><td>" + sp + "</td></tr>";
    }).join("");
    b.innerHTML = '<div class="tbl"><table><thead><tr><th>Marché</th><th class="r">Net</th><th class="r">Var. semaine</th><th class="r">% acheteur</th><th class="r">Net commerciaux</th><th>12 sem.</th></tr></thead><tbody>' + rows + "</tbody></table></div>" +
      '<p class="note">Fonds spéculatifs (non commerciaux), contrats à terme. Les commerciaux (producteurs, banques : « smart money » de couverture) prennent souvent le côté opposé aux fonds. Net = positions acheteuses − vendeuses : positif = pari haussier sur la devise (ou l\'or) face au dollar. Rapport publié le vendredi pour le mardi précédent. Un positionnement extrême peut précéder un retournement, mais ce n\'est pas un signal d\'entrée.</p>';
    var pub = new Date(parseD(newest).getTime() + 3 * 864e5);
    $("cotMeta").textContent = "positions du mar. " + shortD(newest) + " · publiées le ven. " + shortD(iso(pub));
  }

  function renderNews() {
    var b = $("newsBody"), n = AUTO && AUTO.news;
    if (!n || !n.length) { b.innerHTML = '<p class="note pad">Pas encore de communiqués. Voir « Fraîcheur des données ».</p>'; return; }
    b.innerHTML = '<ul class="news">' + n.slice(0, 14).map(function (x) {
      var ok = /^https?:\/\//i.test(x.l || "");
      return '<li><span class="d">' + (x.d ? shortD(x.d) : "–") + '</span><span class="d">' + esc(x.c) + "</span><span>" + (ok ? '<a href="' + esc(x.l) + '" target="_blank" rel="noopener">' + esc(x.t) + "</a>" : esc(x.t)) + " <small class=\"d\">" + esc(x.src) + "</small>" + (ok && x.c !== "CHF" ? trLink(x.l) : "") + "</span></li>";
    }).join("") + '</ul><p class="note">Communiqués officiels des banques centrales (flux RSS). Les titres sont publiés en anglais par les banques : le lien « traduire » ouvre la page en français (traduction automatique Google). Pas un fil d\'actualité temps réel de type Reuters ou Bloomberg, qui est payant.</p>';
  }

  function renderRobot() {
    var h = "", meta = "";
    var gen = AUTO && AUTO.generated, age = gen ? (Date.now() - Date.parse(gen)) / 36e5 : null;
    if (!AUTO) {
      h += '<div class="pad"><p class="warn">Le fichier du robot est introuvable' + (autoErr ? " (" + esc(autoErr) + ")" : "") + ". Le robot n'a probablement pas encore tourné : suivez le guide d'installation (Actions → Mise à jour des données → Run workflow).</p></div>";
      meta = "robot : aucun fichier";
    } else {
      var st = age <= 6 ? "ok" : age <= 36 ? "old" : "ko";
      meta = "robot : " + (age < 1 ? "il y a moins d'1 h" : age < 48 ? "il y a " + Math.round(age) + " h" : "il y a " + Math.round(age / 24) + " j");
      var cnt = srcTally();
      h += '<div class="pad">' + badge(st, st === "ok" ? "robot actif" : st === "old" ? "robot en retard" : "robot arrêté?") + " &nbsp;" + cnt.tot + " sources : " + tallyTxt(cnt) + (cnt.nf ? " · " + cnt.nf + " non disponibles gratuitement" : "") + "</div>" +
        '<p class="note" style="margin:0 12px 8px">« À jour » = la dernière valeur correspond au rythme de publication de la source. « En retard » = une publication attendue n\'a pas encore été relevée. « Périmé » = source arrêtée ou figée depuis longtemps : le chiffre est affiché avec sa date, à ne pas utiliser comme une donnée récente.</p>';
      if (st === "ko") h += '<p class="warn" style="margin:0 12px 8px">Le robot n\'a pas écrit de données depuis plus de 36 h : les chiffres automatiques ci-dessus peuvent être périmés. Vérifiez l\'onglet Actions du dépôt.</p>';
      h += '<details class="srcs"><summary>Détail des ' + AUTO.sources.length + ' sources</summary><ul class="src-list">' + AUTO.sources.map(function (s) {
        var q = srcState(s); return "<li><span>" + (/^https?:/.test(s.url || "") ? '<a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.label) + "</a>" : esc(s.label)) + (s.ok ? "" : ' <small title="' + esc(s.err) + '">· ' + esc((s.err || "").slice(0, 40)) + "</small>") + "</span><span>" + (s.asof ? srcDateTxt(s.asof) + " " : "") + badge(q) + "</span></li>";
      }).join("") + "</ul></details>";
    }
    h += '<div class="tbl"><table><thead><tr><th>À mettre à jour à la main</th><th class="r">Dernière saisie</th><th>État</th></tr></thead><tbody>' + MANUAL.map(function (m) {
      var a = ageDays(m.d), q = a <= 7 ? "ok" : a <= 14 ? "old" : "ko";
      return "<tr><td>" + m.n + '</td><td class="r num">' + shortD(m.d) + " <small>(" + a + " j)</small></td><td>" + badge(q, q === "ok" ? "récent" : q === "old" ? "à revoir" : "périmé") + "</td></tr>";
    }).join("") + '</tbody></table></div><p class="note">Ces blocs ne viennent pas du robot (probabilités CME FedWatch, prévisions des économistes, agenda détaillé : pas de source gratuite automatisable). Au-delà de 14 jours ils sont marqués périmés : ne tradez pas dessus sans vérifier. Les petits ✓ / ⚠ du tableau des banques centrales comparent la saisie manuelle au chiffre automatique.</p>';
    $("robotBody").innerHTML = h; $("robotMeta").textContent = meta;
  }


  /* ---------- Mini-graphiques maison (CNBC : historique quotidien + cotation en direct) ----------
     Remplacent les mini-widgets TradingView : VIX, S&P 500, MOVE, US 10 ans… y sont refusés (« symbole uniquement disponible sur TradingView »). */
  var MINIS = [
    { t: "VIX", s: ".VIX", d: 2, u: "" }, { t: "S&P 500", s: ".SPX", d: 0, u: "" }, { t: "MOVE (volatilité obligataire)", s: ".MOVE", d: 1, u: "" },
    { t: "Or spot", s: "XAU=", d: 2, u: " $" }, { t: "AUD/JPY (appétit pour le risque)", s: "AUDJPY=", d: 3, u: "" }, { t: "US 10 ans", s: "US10Y", d: 3, u: " %" }
  ];
  var RATE_MINIS = [{ t: "US 2 ans", s: "US2Y", d: 3, u: " %" }, { t: "Allemagne 2 ans", s: "DE2Y-DE", d: 3, u: " %" }, { t: "US 10 ans", s: "US10Y", d: 3, u: " %" }, { t: "Allemagne 10 ans", s: "DE10Y-DE", d: 3, u: " %" }];
  var CHARTS = {}, MINI_BOXES = [];
  function cnbcHist(sym) {
    var c = CHARTS[sym]; if (c && (c.p || Date.now() - c.at < 15 * 6e4)) return c.p || Promise.resolve(c.rows);
    var ctl = typeof AbortController === "function" ? new AbortController() : null, tm = setTimeout(function () { if (ctl) ctl.abort(); }, 12000);
    var p = fetch("https://ts-api.cnbc.com/harmony/app/charts/1Y.json?symbol=" + encodeURIComponent(sym), ctl ? { signal: ctl.signal } : {})
      .then(function (r) { clearTimeout(tm); if (!r.ok) throw new Error("http " + r.status); return r.json(); })
      .then(function (j) {
        var rows = ((j.barData || {}).priceBars || []).map(function (b) { var t = String(b.tradeTime || ""); return [t.slice(0, 4) + "-" + t.slice(4, 6) + "-" + t.slice(6, 8), parseFloat(b.close)]; }).filter(function (x) { return !isNaN(x[1]); });
        if (rows.length < 10) throw new Error("historique vide");
        CHARTS[sym] = { rows: rows, at: Date.now() }; return rows;
      });
    CHARTS[sym] = { p: p, at: Date.now() };
    p.catch(function () { CHARTS[sym] = { rows: null, at: Date.now() }; });
    return p;
  }
  function drawMini(box) {
    var m = box.__m, rows = (CHARTS[m.s] || {}).rows, q = LIVE.q[m.s];
    var head = box.querySelector(".mh");
    var v = q ? q.v : rows ? rows[rows.length - 1][1] : null, base = q && q.p ? q.p : rows && rows.length > 1 ? rows[rows.length - 2][1] : null;
    /* marché fermé : CNBC renvoie parfois la même valeur comme clôture précédente (+0,00 %) ; on montre alors la variation de la dernière séance */
    if (v !== null && rows && rows.length > 1 && (!q || !liveFresh(q)) && (base === null || Math.abs(v - base) < 1e-9)) { var lr = rows[rows.length - 1][1]; base = Math.abs(lr - v) < 1e-9 ? rows[rows.length - 2][1] : lr; }
    var ch = v !== null && base ? (m.u === " %" ? (v - base) * 100 : (v / base - 1) * 100) : null;
    head.innerHTML = "<b>" + esc(m.t) + '</b><span class="mv">' + (v !== null ? fmtN(v, m.d) + m.u : "–") + "</span>" + (ch !== null ? '<small class="' + (ch > 0 ? "up" : ch < 0 ? "down" : "") + '">' + (m.u === " %" ? (ch >= 0 ? "+" : "−") + Math.abs(Math.round(ch)) + " pb" : pct(ch)) + "</small>" : "") +
      '<em>' + (q && q.t ? (liveFresh(q) ? '<span class="lv">●</span> direct ' : "dernière cotation ") + new Date(q.t).toLocaleString("fr-FR", { timeZone: KIN, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "CNBC") + "</em>";
    var svg = box.querySelector("svg");
    if (!rows) { svg.innerHTML = ""; box.querySelector(".mfb").textContent = CHARTS[m.s] && CHARTS[m.s].rows === null ? "Historique non chargé (réseau ou bloqueur) : la cotation reste affichée." : "Chargement…"; return; }
    box.querySelector(".mfb").textContent = "";
    var s = rows.slice(-66); if (q && liveFresh(q)) s = s.concat([["maintenant", q.v]]);
    var W = Math.max(260, Math.min(520, Math.round(box.clientWidth || 300))); svg.setAttribute("viewBox", "0 0 " + W + " 120");
    var mx = Math.max.apply(null, s.map(function (p) { return Math.abs(p[1]); })), Lw = Math.max(36, Math.round((mx >= 1000 ? Math.round(mx).toLocaleString("fr-FR").length : mx.toFixed(2).length) * 6.6 + 10));
    lineChart(svg, W, 120, [{ pts: s.map(function (p, i) { return [i, p[1]]; }), c: "#f2b01e", w: 1.5 }], { L: Lw, n: s.length, xl: s.map(function (p, i) { return i === 0 || i === s.length - 1 ? (p[0] === "maintenant" ? "" : shortD(p[0])) : ""; }), lab: s.map(function (p) { return p[0] === "maintenant" ? "en direct" : longD(p[0]); }) });
  }
  function buildMinis(g, list) {
    if (!g) return;
    list.forEach(function (m) {
      var box = document.createElement("div"); box.className = "mini cmini"; box.setAttribute("aria-label", m.t); box.__m = m;
      box.innerHTML = '<div class="mh"></div><svg class="mchart" role="img" aria-label="' + esc(m.t) + ' sur 3 mois"></svg><div class="mfb"></div><div class="msrc">3 mois · CNBC (non officiel, différé)</div>';
      g.appendChild(box); MINI_BOXES.push(box);
      cnbcHist(m.s).then(function () { drawMini(box); }, function () { drawMini(box); });
      drawMini(box);
    });
  }
  function initMinis() { buildMinis($("miniGrid"), MINIS); }
  var MINIS_ON = false;
  function refreshMinis() { if (!MINIS_ON) { var mg = $("miniGrid"); if (!mg || !mg.offsetParent) return; MINIS_ON = true; initMinis(); } MINI_BOXES.forEach(function (b) { if (b.offsetParent) { if (!CHARTS[b.__m.s] || (CHARTS[b.__m.s].rows && Date.now() - CHARTS[b.__m.s].at > 15 * 6e4)) cnbcHist(b.__m.s).then(function () { drawMini(b); }, function () { drawMini(b); }); drawMini(b); } }); }
  var FGR = { "extreme fear": "Peur extrême", fear: "Peur", neutral: "Neutre", greed: "Avidité", "extreme greed": "Avidité extrême" };
  function fgLabel(v) { return v < 25 ? "Peur extrême" : v < 45 ? "Peur" : v <= 55 ? "Neutre" : v < 75 ? "Avidité" : "Avidité extrême"; }
  function renderFG() {
    var f = AUTO && AUTO.fng, svg = $("fgSvg"), approx = false, score = null, info = "";
    if (f && typeof f.score === "number") score = Math.round(f.score);
    else { var v = fred("VIXCLS"); if (v) { score = Math.round(Math.max(0, Math.min(100, (35 - v.v) / 25 * 100))); approx = true; } }
    svg.textContent = "";
    if (score === null) { $("fgInfo").innerHTML = '<p class="note" style="padding:0">Indice non disponible : le robot n\'a pas encore récupéré les données. Voir « Fraîcheur des données ».</p>'; return; }
    var pt = function (a, r) { var t = a * Math.PI / 180; return [100 - r * Math.cos(t), 100 - r * Math.sin(t)]; };
    [[0, 25, "#c4382e"], [25, 45, "#e07a3a"], [45, 55, "#f2b01e"], [55, 75, "#8fc46a"], [75, 100, "#2fb27a"]].forEach(function (z) {
      var p0 = pt(z[0] * 1.8 + 0.8, 80), p1 = pt(z[1] * 1.8 - 0.8, 80);
      el("path", { d: "M" + p0[0].toFixed(1) + " " + p0[1].toFixed(1) + " A80 80 0 0 1 " + p1[0].toFixed(1) + " " + p1[1].toFixed(1), fill: "none", stroke: z[2], "stroke-width": 12 }, svg);
    });
    var tip = pt(score * 1.8, 64);
    el("line", { x1: 100, y1: 100, x2: tip[0].toFixed(1), y2: tip[1].toFixed(1), stroke: "#ece8dc", "stroke-width": 2.5, "stroke-linecap": "round" }, svg);
    el("circle", { cx: 100, cy: 100, r: 5, fill: "#ece8dc" }, svg);
    var t = txt(svg, 100, 124, String(score), "middle"); t.setAttribute("style", "fill:#ece8dc;font:600 22px var(--font-mono)");
    txt(svg, 14, 118, "0", "start"); txt(svg, 186, 118, "100", "end");
    var rating = f && f.rating ? (FGR[String(f.rating).toLowerCase()] || fgLabel(score)) : fgLabel(score);
    info = '<div style="font:600 16px var(--font-mono);color:var(--amber);margin-bottom:6px">' + rating.toUpperCase() + "</div>";
    if (approx) info += '<p class="note" style="padding:0;margin:0">Approximation maison tirée du VIX (l\'indice CNN n\'a pas pu être récupéré). Ce n\'est pas l\'indice officiel.</p>';
    else {
      var P = function (l, v) { return typeof v === "number" ? "<span>" + l + " <b>" + Math.round(v) + "</b></span>" : ""; };
      info += '<div class="fgprev">' + P("Veille", f.prev_close) + P("1 semaine", f.week) + P("1 mois", f.month) + P("1 an", f.year) + "</div>" +
        '<p class="note" style="padding:0;margin:8px 0 0">Indice CNN Fear &amp; Greed' + (f.asof ? " · " + shortD(f.asof) : "") + " — sous 25 : peur extrême, au-dessus de 75 : avidité extrême. Un extrême est un contexte, pas un signal d'entrée.</p>";
    }
    $("fgInfo").innerHTML = info;
  }

  /* ---------- Notes rapides (stockage local) ---------- */
  (function () {
    var ta = $("notesTxt"), key = "mf-notes", tm = null;
    try { ta.value = localStorage.getItem(key) || ""; } catch (e) { $("notesMeta").textContent = "stockage indisponible"; }
    ta.addEventListener("input", function () { clearTimeout(tm); tm = setTimeout(function () { try { localStorage.setItem(key, ta.value); $("notesMeta").textContent = "enregistré à " + new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }); } catch (e) { $("notesMeta").textContent = "non enregistré"; } }, 400); });
    $("notesClr").addEventListener("click", function () { if (ta.value && !confirm("Effacer toutes les notes ?")) return; ta.value = ""; try { localStorage.removeItem(key); } catch (e) { } $("notesMeta").textContent = "notes effacées"; });
  })();

  /* =====================================================================
     TERMINAL : barre de commandes, nouveaux panneaux (ajout du 30 oct. 2026)
     Règle : aucun chiffre inventé. Tout ce qui n'est pas automatique est une
     saisie datée et sourcée, marquée « à vérifier ».
     ===================================================================== */
  var CMDS = [
    ["AM", "Ce matin (résumé)", "matin"], ["DRV", "Moteurs du marché", "moteurs"], ["REG", "Régime macro", "regime"], ["SCN", "Scénarios or et dollar", "scenarios"], ["FSTR", "Force des devises multi-horizons", "fstr"], ["FLUX", "Flux de l'or", "flux"], ["MULTI", "Moniteur multi-actifs", "multi"], ["CRV", "Courbe des taux : pentes", "courbe"], ["REACT", "Mémoire des réactions", "reactions"], ["DOTS", "Projections de la Fed (dot plot)", "dotplot"], ["BCEP", "Projections BCE zone euro", "bceproj"], ["CYC", "Cycle économique", "cycle"],
    ["OR", "Or XAU/USD", "or"], ["GOLD", "Tableau de bord or (6 piliers)", "scorecard"], ["FX", "Paires", "paires"], ["FORCE", "Force des devises", "force"],
    ["CB", "Banques centrales", "banques"], ["ECO", "Indicateurs macro", "indicateurs"], ["CAL", "Calendrier économique", "calendrier"],
    ["AG", "Prochaines réunions", "agenda"], ["DESK", "Indicateurs des desks", "desk"], ["TX", "Taux, VIX, dollar", "taux"], ["DIFF", "Écarts de taux", "ecarts"],
    ["COT", "Positions COT", "cot"], ["SEAS", "Saisonnalité 20 ans", "saison"], ["HEAT", "Carte thermique", "heat"], ["CORR", "Corrélations", "correl"],
    ["VOL", "Volatilité", "vola"], ["MAP", "Carte du monde", "monde"], ["GEO", "Géopolitique : moniteur de risque", "geopol"], ["SHIP", "Trafic maritime", "maritime"], ["CONS", "Consensus des banques", "consensus"], ["COM", "Comités", "comite"],
    ["FED", "Probabilités de taux", "probas"], ["SENT", "Sentiment des particuliers", "sentiment"], ["PIV", "Pivots et convertisseur", "outils"],
    ["LIVE", "Marchés en direct", "marches"], ["NEWS", "Communiqués", "actus"], ["VID", "Vidéos d'analyse", "videos"], ["CALC", "Calculateur de position", "calc"], ["RISK", "Gestion du risque", "conseils"],
    ["CHK", "Checklist", "check"], ["TAYL", "Règle de Taylor", "taylor"], ["VOLC", "Volatilité de l'or", "orvol"], ["ECSU", "Surprises économiques", "surprises"], ["WIRA", "Réserves des banques centrales", "reserves"], ["DATA", "Fraîcheur des données", "robot"], ["NOTE", "Notes rapides", "notes"]
  ];
  function initCmd() {
    var inp = $("cmdIn"), msg = $("cmdMsg");
    $("cmdList").innerHTML = CMDS.map(function (c) { return '<option value="' + c[0] + '">' + c[1] + "</option>"; }).join("");
    $("fkeys").innerHTML = CMDS.slice(0, 14).map(function (c) { return '<a href="#' + c[2] + '" title="' + c[1] + '">' + c[0] + "</a>"; }).join("");
    function go(code) {
      code = String(code || "").trim().toUpperCase();
      var c = CMDS.filter(function (x) { return x[0] === code; })[0] || CMDS.filter(function (x) { return x[1].toUpperCase().indexOf(code) >= 0; })[0];
      if (!code) return;
      if (!c) { msg.textContent = "Commande inconnue : " + code + ". Essayez OR, CAL, COT, SEAS, MAP, FED…"; return; }
      msg.textContent = c[0] + " → " + c[1];
      if (typeof PANEL_BR !== "undefined" && PANEL_BR[c[2]]) openPanel(c[2]);
      else { var t = $(c[2]); if (t && t.classList.contains("fold")) setFold(t, false); if (t) t.scrollIntoView({ behavior: "smooth", block: "start" }); }
      inp.value = "";
    }
    inp.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); go(inp.value); } if (e.key === "Escape") inp.blur(); });
    document.addEventListener("keydown", function (e) {
      var tg = e.target && e.target.tagName;
      if (e.key === "/" && tg !== "INPUT" && tg !== "TEXTAREA" && tg !== "SELECT") { e.preventDefault(); inp.focus(); }
    });
  }

  /* ---------- Saisies manuelles datées (stockées sur cet appareil) ---------- */
  var MAN = {};
  try { MAN = JSON.parse(localStorage.getItem("mf-man") || "{}") || {}; } catch (e) { MAN = {}; }
  function saveMan() { try { localStorage.setItem("mf-man", JSON.stringify(MAN)); } catch (e) { } }
  function todayIso() { return iso(new Date()); }
  function manRow(key, label, ph) {
    var m = MAN[key];
    return '<div class="man" data-k="' + esc(key) + '"><span class="lbl">' + esc(label) + '</span>' +
      '<input aria-label="Valeur ' + esc(label) + '" placeholder="' + esc(ph || "valeur") + '" value="' + esc(m ? m.v : "") + '">' +
      '<input type="date" aria-label="Date du relevé" value="' + esc(m ? m.d : todayIso()) + '">' +
      '<input class="u" aria-label="Lien de la source" placeholder="lien de la source (https://…)" value="' + esc(m ? m.s : "") + '">' +
      '<button type="button" data-act="save">Enregistrer</button>' + (m ? '<button type="button" data-act="del">Effacer</button>' : "") +
      '<span class="saved">' + (m ? manBadge(m) : "Rien de saisi pour l'instant.") + "</span></div>";
  }
  function manBadge(m) {
    var a = ageDays(m.d), q = a <= 2 ? "ok" : a <= 7 ? "old" : "ko";
    return "Saisi : <b>" + esc(m.v) + "</b> · relevé du " + esc(m.d) + " " + badge(q, q === "ok" ? "récent" : q === "old" ? "à revoir" : "périmé") +
      ' <span class="pill warn">à vérifier</span>' + (/^https?:\/\//.test(m.s || "") ? ' · <a href="' + esc(m.s) + '" target="_blank" rel="noopener">source</a>' : " · sans lien de source");
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest(".man button"); if (!b) return;
    var row = b.closest(".man"), k = row.getAttribute("data-k"), ins = row.querySelectorAll("input");
    if (b.getAttribute("data-act") === "del") delete MAN[k];
    else {
      if (!ins[0].value.trim()) { row.querySelector(".saved").textContent = "Entrez une valeur avant d'enregistrer."; return; }
      MAN[k] = { v: ins[0].value.trim().slice(0, 60), d: ins[1].value || todayIso(), s: ins[2].value.trim().slice(0, 300) };
    }
    saveMan(); row.outerHTML = manRow(k, row.querySelector(".lbl").textContent, ins[0].getAttribute("placeholder"));
  });

  /* ---------- Fraîcheur d'un chiffre automatique ---------- */
  /* Fréquence d'une série « fred.* » quand aucune source du même nom n'existe (valeur venue d'un remplaçant) */
  var FRED_WEEKLY = { NFCI: 1, STLFSI4: 1, WALCL: 1, NETLIQ: 1, WTREGEN: 1, WRESBAL: 1, ICSA: 1, CCSA: 1, ECBASSETSW: 1 };
  var FRED_M = { M2SL: 1, JPNASSETS: 1 }, FRED_ML = { JTSJOL: 1, JTSQUR: 1, JTSLDL: 1, TOTALSL: 1 }, FRED_WL = { CCSA: 1 }, FRED_Q = { DRTSCILM: 1, DRSDCILM: 1, DRTSCLCC: 1 };
  function fredKind(id, s) { return s && s.kind !== "nofree" && s.kind !== "config" ? srcKind(s) : FRED_Q[id] ? "quarterly" : FRED_ML[id] ? "monthlylag" : FRED_WL[id] ? "weeklylag" : FRED_M[id] ? "monthly" : FRED_WEEKLY[id] ? "weekly" : "daily"; }
  function fresh(asof, kind) { var a = ageDays(asof); return a <= (MAXAGE[kind] || 30) ? "ok" : "old"; }
  function srcOf(id) { return AUTO && AUTO.sources ? AUTO.sources.filter(function (s) { return s.id === id; })[0] : null; }
  function chgN(id, n) { var f = fred(id); if (!f || !f.hist || f.hist.length <= n) return null; var h = f.hist; return { d: h[h.length - 1][1] - h[h.length - 1 - n][1], p: (h[h.length - 1][1] / h[h.length - 1 - n][1] - 1) * 100, asof: f.asof }; }

  /* ---------- Or : 6 piliers ---------- */
  function renderScore() {
    var b = $("scBody");
    if (!AUTO || !AUTO.fred) { b.innerHTML = '<p class="note pad">En attente des données du robot.</p>'; return; }
    var P = [], g = AUTO.cot && AUTO.cot.XAU;
    var PIL_ID = { "Taux réels": "DFII10", "Anticipations Fed": "DGS2", "Dollar": fred("DTWEXBGS") ? "DTWEXBGS" : "DXY", "Risque / refuge": "VIXCLS" };
    function add(name, s, val, why, asof, kind) { P.push({ n: name, s: s, v: val, w: why, a: asof, k: kind, det: PIL_ID[name] ? "fred:" + PIL_ID[name] : /COT|Positionnement/.test(name) ? "cot:XAU" : "" }); }
    var r = chgN("DFII10", 20);
    if (r) add("Taux réels", r.d < -0.1 ? 1 : r.d > 0.1 ? -1 : 0, (r.d >= 0 ? "+" : "−") + fmt(Math.abs(r.d), 2) + " pt / 20 séances", "TIPS 10 ans : en baisse = favorable à l'or", r.asof, "daily");
    else add("Taux réels", null, "indisponible", "FRED DFII10", null);
    var f = chgN("DGS2", 20);
    if (f) add("Anticipations Fed", f.d < -0.1 ? 1 : f.d > 0.1 ? -1 : 0, (f.d >= 0 ? "+" : "−") + fmt(Math.abs(f.d), 2) + " pt / 20 séances", "US 2 ans : en baisse = marché attend des baisses de taux", f.asof, "daily");
    else add("Anticipations Fed", null, "indisponible", "FRED DGS2", null);
    var d = chgN("DTWEXBGS", 20), dn = "Dollar large";
    if (!d) { d = chgN("DXY", 20); dn = fred("DXY") && fred("DXY").real ? "DXY (ICE, clôture)" : "DXY (recalculé, taux BCE)"; }
    if (d) add("Dollar", d.p < -1 ? 1 : d.p > 1 ? -1 : 0, pct(d.p) + " / 20 séances", dn + " : en baisse = favorable à l'or", d.asof, "daily");
    else add("Dollar", null, "indisponible", "FRED DTWEXBGS", null);
    if (g && g.hist && g.hist.length >= 5) {
      var h = g.hist, c4 = h[h.length - 1] - h[h.length - 5], th = Math.abs(h[h.length - 1]) * 0.05;
      add("Flux (proxy COT)", c4 > th ? 1 : c4 < -th ? -1 : 0, (c4 >= 0 ? "+" : "−") + Math.abs(c4).toLocaleString("fr-FR") + " contrats / 4 sem.", "Achats nets des fonds sur 4 semaines", g.date, "weekly");
    } else add("Flux (proxy COT)", null, "indisponible", "CFTC", null);
    var v = fred("VIXCLS"), hy = chgN("BAMLH0A0HYM2", 20), hyLab = "HY";
    if (!hy && fred("OFRCREDIT")) { hy = chgN("OFRCREDIT", 20); hyLab = "stress crédit OFR"; }
    if (v) { var rs = v.v > 22 || (hy && hy.d > 0.3) ? 1 : (v.v < 15 && hy && hy.d < 0) ? -1 : 0; add("Risque / refuge", rs, "VIX " + fmt(v.v, 1) + (hy ? " · " + hyLab + " " + (hy.d >= 0 ? "+" : "−") + fmt(Math.abs(hy.d), 2) + " pt" : ""), "Stress élevé = demande de valeur refuge", v.asof, "daily"); }
    else add("Risque / refuge", null, "indisponible", "FRED VIX", null);
    if (g && typeof g.idx3y === "number") add("Positionnement", g.idx3y > 85 ? -1 : g.idx3y < 15 ? 1 : 0, "indice COT 3 ans : " + g.idx3y + " / 100", "Au-dessus de 85 : marché déjà très acheteur (risque de reflux)", g.date, "weekly");
    else add("Positionnement", null, "indisponible", "CFTC", null);
    var tot = 0, n = 0, npos = 0, nneg = 0;
    b.innerHTML = '<div class="sc">' + P.map(function (p) {
      if (p.s !== null) { tot += p.s; n++; if (p.s > 0) npos++; if (p.s < 0) nneg++; }
      var c = p.s === null ? "" : p.s > 0 ? "p" : p.s < 0 ? "n" : "z", lab = p.s === null ? "–" : p.s > 0 ? "FAVORABLE" : p.s < 0 ? "DÉFAVORABLE" : "NEUTRE";
      return '<div class="pil ' + c + '"' + (p.det ? ' data-det="' + p.det + '"' : "") + "><small>" + p.n + (p.det ? ' <span class="more">›</span>' : "") + "</small><b>" + lab + (p.s === null ? "" : ' <span style="font-size:11px;opacity:.8">(' + (p.s > 0 ? "+1" : p.s < 0 ? "−1" : "0") + ")</span>") + "</b><span>" + p.v + "</span><span>" + p.w + "</span>" + (p.a ? '<span class="asof">au ' + shortD(String(p.a).slice(0, 10)) + " " + badge(fresh(p.a, p.k)) + "</span>" : badge("ko")) + "</div>";
    }).join("") + "</div>" +
      '<div class="total">Bilan <b class="' + (tot > 0 ? "up" : tot < 0 ? "down" : "") + '">' + (tot > 0 ? "+" : tot < 0 ? "−" : "") + Math.abs(tot) + "</b> sur " + n + " piliers disponibles · " +
      (tot >= 3 ? "contexte plutôt porteur pour l'or" : tot <= -3 ? "contexte plutôt défavorable à l'or" : "contexte mitigé") +
      " · confiance <b>" + (n >= 5 && Math.abs(tot) >= 3 ? "élevée" : n >= 4 && Math.abs(tot) >= 2 ? "moyenne" : "faible") + "</b> <small>(" + n + " piliers sur 6 disponibles ; " + Math.max(npos, nneg) + " sur " + n + " vont dans le même sens)</small>" +
      ' <span class="pill warn" style="white-space:normal" title="Règles fixes, aucun test historique (backtest) : à lire comme un résumé des signaux, pas comme une probabilité">non validé statistiquement</span></div>';
    $("scMeta").textContent = n + "/6 piliers calculés"; SCORE_OR = { tot: tot, n: n };
  }


  /* ---------- Signaux : courbe 2s10s, spread haut rendement, NFCI (demande du 2 nov. 2026) ---------- */
  var SGP = 5;
  function sgSeries(id) {
    var S = AUTO && AUTO.signals, L = S && S.long && S.long[id] ? S.long[id] : [], f = fred(id), rec = f && f.hist ? f.hist : [];
    var cut = rec.length ? rec[0][0] : "9999", h = L.filter(function (p) { return p[0] < cut; }).concat(rec);
    if (SGP) { var lim = new Date(Date.now() - SGP * 365.25 * 864e5).toISOString().slice(0, 10); h = h.filter(function (p) { return p[0] >= lim; }); }
    var step = Math.max(1, Math.ceil(h.length / 400)), out = h.filter(function (p, i) { return i % step === 0 || i === h.length - 1; });
    return out;
  }
  function sgChart(svg, id, dec, ref) {
    var h = sgSeries(id); if (h.length < 3) { svg.innerHTML = ""; return 0; }
    var n = h.length, span = (Date.parse(h[n - 1][0]) - Date.parse(h[0][0])) / 864e5;
    var xl = h.map(function (p, i) { return i === 0 || i === n - 1 || i === Math.round(n / 2) ? (span < 800 ? parseD(p[0]).toLocaleDateString("fr-FR", { month: "short", year: "2-digit" }) : p[0].slice(0, 4)) : ""; });
    lineChart(svg, 420, 130, [{ pts: h.map(function (p, i) { return [i, p[1]]; }), c: "#f2b01e", w: 1.4 }], { n: n, xl: xl, lab: h.map(function (p) { return longD(p[0]); }), zero: true, ref: ref });
    return h[0][0];
  }
  function renderSignaux() {
    var b = $("sgBody"); if (!b) return;
    var S = (AUTO && AUTO.signals) || {}, cv = fred("T10Y2Y"), hy = fred("BAMLH0A0HYM2"), nf = fred("NFCI"), cards = [];
    var pill = function (c, t) { return '<span class="pill ' + c + '">' + t + "</span>"; };
    var age = function (d, max) { return badge(ageDays(d) <= max ? "ok" : "old"); };
    var dlt = function (v, d, u) { return v === null || v === undefined ? "–" : (v >= 0 ? "+" : "−") + fmtN(Math.abs(v), d) + u; };
    /* 1. Courbe */
    if (cv) {
      var inv = (S.curve && S.curve.inversions) || [], lastInv = inv.length ? inv[inv.length - 1] : null, st, cl, txt;
      var mSince = lastInv && lastInv.sortie ? Math.round((Date.now() - Date.parse(lastInv.sortie)) / (30.44 * 864e5)) : null;
      if (cv.v < 0) { st = "Inversée"; cl = "warn"; txt = "La courbe est inversée : historiquement, un ralentissement ou une récession a souvent suivi dans les 6 à 24 mois. Ce n'est pas encore le signal le plus proche : surveillez la désinversion."; }
      else if (mSince !== null && mSince <= 24) { st = "Désinversion récente"; cl = "bad"; txt = "La courbe est repassée au-dessus de 0 le " + longD(lastInv.sortie) + " (il y a " + mSince + " mois) après une inversion de " + Math.round((Date.parse(lastInv.fin) - Date.parse(lastInv.debut)) / (30.44 * 864e5)) + " mois : c'est la phase où, historiquement, la contraction est la plus proche. À confirmer par l'emploi (règle de Sahm)."; }
      else { st = cv.v < 0.5 ? "Positive mais plate" : "Positive"; cl = cv.v < 0.5 ? "warn" : "okp"; txt = "Pas d'inversion en cours." + (lastInv ? " Dernière inversion : du " + longD(lastInv.debut) + " au " + longD(lastInv.fin) + (lastInv.sortie ? ", désinversion il y a " + mSince + " mois" : "") + "." : (S.curve ? " Aucune inversion durable dans l'historique chargé." : " Historique long en cours de chargement par le robot.")); }
      var c20 = chgN("T10Y2Y", 20);
      cards.push('<div class="sgc" data-det="fred:T10Y2Y"><h3>Courbe 2s10s (T10Y2Y) <span class="more">›</span></h3><div class="sgv"><b>' + fmtN(cv.v, 2) + ' pt</b>' + pill(cl, st) + '<small class="num">' + dlt(c20 && c20.d, 2, " pt") + " sur 20 séances</small></div>" +
        '<div class="rule">Sous 0 : inversion ; désinversion : contraction proche</div><p class="hint" style="max-width:none;margin:0">' + txt + '</p><svg id="sgC" role="img" aria-label="Historique de la courbe 2s10s"></svg>' +
        (inv.length ? "<ul>" + inv.slice(-4).map(function (r) { return "<li>Inversion " + shortD(r.debut) + " " + r.debut.slice(0, 4) + " → " + (r.sortie ? "désinversion " + shortD(r.sortie) + " " + r.sortie.slice(0, 4) : "en cours") + "</li>"; }).join("") + "</ul>" : "") +
        '<small class="meta">' + longD(cv.asof) + " " + age(cv.asof, 5) + " · " + esc(cv.via || "Trésor US") + "</small></div>");
    } else cards.push('<div class="sgc"><h3>Courbe 2s10s (T10Y2Y)</h3><p class="hint">Indisponible : voir « Fraîcheur des données ».</p></div>');
    /* 2. Spread haut rendement */
    if (hy) {
      var Hs = S.hy || {}, d1 = Hs.d1m !== undefined && Hs.d1m !== null ? Hs.d1m : (chgN("BAMLH0A0HYM2", 20) || {}).d, z, zc;
      if (hy.v < 3) { z = "Très serré (complaisance)"; zc = "warn"; } else if (hy.v < 4.5) { z = "Détendu"; zc = "okp"; } else if (hy.v < 6) { z = "Prudence"; zc = "warn"; } else if (hy.v < 8) { z = "Stress"; zc = "bad"; } else { z = "Crise"; zc = "bad"; }
      var wid = d1 !== null && d1 !== undefined && d1 >= 0.5;
      cards.push('<div class="sgc" data-det="fred:BAMLH0A0HYM2"><h3>Spread high yield <span class="more">›</span></h3><div class="sgv"><b>' + fmtN(hy.v, 2) + ' %</b>' + pill(zc, z) + '<small class="num">' + dlt(d1, 2, " pt") + " sur 1 mois</small></div>" +
        '<div class="rule">Voir Bloc 1, 1.4 · repères : sous 3 % complaisance, 3 à 4,5 % détendu, 4,5 à 6 % prudence, 6 à 8 % stress, au-delà de 8 % crise ; un élargissement rapide (+0,5 pt en 1 mois) compte plus que le niveau</div>' +
        '<p class="hint" style="max-width:none;margin:0">' + (wid ? "<b class=\"down\">Élargissement rapide</b> : les investisseurs exigent nettement plus pour prêter aux entreprises fragiles, signal de montée de l'aversion au risque (souvent défavorable aux actions et au dollar australien, favorable au yen, au franc suisse et parfois à l'or)." : d1 !== null && d1 !== undefined && d1 <= -0.3 ? "Resserrement : l'appétit pour le risque s'améliore." : "Pas de mouvement brutal sur le mois.") + (Hs.rank !== undefined ? " Niveau au " + Hs.rank + "<sup>e</sup> centile depuis " + longD(Hs.since) + " (" + fmtN(Hs.min, 2) + " à " + fmtN(Hs.max, 2) + " %)." : "") + '</p><svg id="sgH" role="img" aria-label="Historique du spread haut rendement"></svg>' +
        '<small class="meta">' + longD(hy.asof) + " " + age(hy.asof, 5) + " · ICE BofA US High Yield (OAS), " + esc(hy.via || "FRED") + "</small></div>");
    } else cards.push('<div class="sgc"><h3>Spread high yield</h3><p class="hint">Indisponible : le robot le lit avec la clé gratuite FRED (secret FRED_API_KEY). Voir « Fraîcheur des données ».</p></div>');
    /* 3. NFCI */
    if (nf) {
      var Ns = S.nfci || {}, nd = Ns.d1m !== undefined ? Ns.d1m : ((chgN("NFCI", 4) || {}).d !== undefined ? chgN("NFCI", 4).d : null), nz = nf.v < -0.5 ? "Très souples" : nf.v < 0 ? "Souples" : nf.v < 0.5 ? "Tendues" : "Très tendues", nc = nf.v < 0 ? "okp" : nf.v < 0.5 ? "warn" : "bad";
      cards.push('<div class="sgc" data-det="fred:NFCI"><h3>Conditions financières (NFCI) <span class="more">›</span></h3><div class="sgv"><b>' + fmtN(nf.v, 3) + "</b>" + pill(nc, nz) + '<small class="num">' + dlt(nd, 3, "") + " sur 1 mois</small></div>" +
        '<div class="rule">Sous 0 : conditions plus souples que la moyenne</div><p class="hint" style="max-width:none;margin:0">' + (nf.v < 0 ? "Le crédit, les marchés et le financement des banques fonctionnent plus facilement que la moyenne depuis 1971" : "Les conditions de financement sont plus difficiles que la moyenne depuis 1971") + (nd !== null ? ", et elles " + (nd > 0.05 ? "se durcissent" : nd < -0.05 ? "s'assouplissent" : "bougent peu") + " sur le mois" : "") + ". Des conditions qui se durcissent freinent l'économie quelques mois plus tard ; la Fed en tient compte.</p>" +
        '<svg id="sgN" role="img" aria-label="Historique du NFCI"></svg><small class="meta">semaine du ' + longD(nf.asof) + " " + age(nf.asof, 14) + " · Fed de Chicago, " + esc(nf.via || "FRED") + "</small></div>");
    } else cards.push('<div class="sgc"><h3>Conditions financières (NFCI)</h3><p class="hint">Indisponible : voir « Fraîcheur des données ».</p></div>');
    b.innerHTML = cards.join("");
    var f0 = [];
    if ($("sgC")) f0.push(sgChart($("sgC"), "T10Y2Y", 2));
    if ($("sgH")) f0.push(sgChart($("sgH"), "BAMLH0A0HYM2", 2));
    if ($("sgN")) f0.push(sgChart($("sgN"), "NFCI", 3));
    $("sgMeta").innerHTML = S.long_day ? "historique long relu le " + longD(S.long_day) : "historique : 1 an (historique long au prochain passage du robot)";
  }
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("#sgPer button"); if (!t) return;
    SGP = +t.getAttribute("data-p"); [].forEach.call($("sgPer").children, function (x) { x.classList.toggle("on", x === t); }); renderSignaux();
  });


  /* ---------- Étape 1.9 du guide : COT et flux ; COT des banques ---------- */
  function renderE19() {
    var T = $("e19Tbl"); if (!T || !AUTO) return;
    var C2 = AUTO.cot2 || {}, C1 = AUTO.cot || {}, rows = [], dates = [];
    var nn = function (v) { return v === null || v === undefined ? "–" : (v >= 0 ? "+" : "−") + Math.abs(Math.round(v)).toLocaleString("fr-FR"); };
    var pc = function (g) { return g && g.pct3y !== null && g.pct3y !== undefined ? g.pct3y : null; };
    var pcell = function (p) { return p === null ? "–" : '<span class="' + (p >= 90 ? "down" : p <= 20 ? "up" : "") + '">' + p + "<sup>e</sup></span>"; };
    var row = function (lab, g, read, src, d) {
      if (d) dates.push(d);
      rows.push("<tr><td><b>" + lab + "</b><small class=\"ih\">" + src + '</small></td><td class="r num">' + (g ? nn(g.net) + (g.prev !== null && g.prev !== undefined ? '<br><small>' + nn(g.net - g.prev) + " sur 1 sem.</small>" : "") : "–") + '</td><td class="r num">' + (g ? pcell(pc(g)) : "–") + "</td><td><small>" + read + "</small></td></tr>");
    };
    var X = C2.XAU && C2.XAU.g, E = C2.EUR && C2.EUR.g, U = C2.USD && C2.USD.g;
    var mm = X && X.mm, p1 = pc(mm);
    row("Or (COMEX) : gestionnaires de fonds (managed money)", mm, p1 === null ? "Percentile en cours de calcul." : p1 <= 20 ? "Sous le 20<sup>e</sup> percentile : <b class=\"up\">soutien</b> (peu de vendeurs restants)." : p1 >= 90 ? "Au-dessus du 90<sup>e</sup> percentile : <b class=\"down\">pression</b> (positionnement chargé, risque de retournement)." : "Entre le 20<sup>e</sup> et le 90<sup>e</sup> percentile : pas d'extrême.", "CFTC, rapport désagrégé", C2.XAU && C2.XAU.date);
    var pr = X && X.prod, sw = X && X.swap, com = pr && sw ? { net: pr.net + sw.net, prev: pr.prev !== null && sw.prev !== null ? pr.prev + sw.prev : null, pct3y: null } : null;
    row("Or : commerciaux (producteurs, négociants et banques de swap)", com, "Lecture inverse des spéculateurs : ils couvrent leur activité et vendent quand le prix monte." + (pr ? " Producteurs et négociants seuls : " + nn(pr.net) + "." : ""), "CFTC, rapport désagrégé", C2.XAU && C2.XAU.date);
    var ul = U && U.lev;
    row("Dollar (contrats DXY, ICE) : fonds spéculatifs à effet de levier", ul, ul ? (pc(ul) !== null && (pc(ul) >= 90 || pc(ul) <= 10) ? "<b>Extrême</b> " + (pc(ul) >= 90 ? "acheteur" : "vendeur") + " en percentile : risque de retournement du dollar." : "Pas d'extrême en percentile.") : "Disponible au prochain passage du robot (ajouté le 2 nov.).", "CFTC, rapport des contrats financiers (TFF)", C2.USD && C2.USD.date);
    var el = E && E.lev, ea = E && E.am;
    row("Euro (CME) : fonds à effet de levier", el, el && pc(el) !== null && (pc(el) >= 90 || pc(el) <= 10) ? "<b>Extrême</b> " + (pc(el) >= 90 ? "acheteur" : "vendeur") + " en percentile." : "Pas d'extrême en percentile.", "CFTC, TFF", C2.EUR && C2.EUR.date);
    row("Euro : gérants d'actifs (asset managers)", ea, "Positionnement de fond, plus lent : il donne la tendance de long terme.", "CFTC, TFF", null);
    /* ETF */
    var ef = function (t) { var f = typeof etfFlows === "function" ? etfFlows(t) : null; if (!f) return null; var lim = new Date(Date.now() - 28 * 864e5).toISOString().slice(0, 10), sum = 0, n = 0; f.flows.forEach(function (x) { if (x[0] >= lim) { sum += x[1]; n++; } }); return { sum: sum, days: f.days, since: (AUTO.goldetf.snap[t + "_nq"][0] || {}).d }; };
    var g1 = ef("GLD"), g2 = ef("IAU");
    rows.push("<tr><td><b>ETF d'or GLD et IAU : entrées ou sorties sur 4 semaines</b><small class=\"ih\">encours relevés chaque jour (Nasdaq)</small></td><td class=\"r num\">" + (g1 || g2 ? ((g1 ? g1.sum : 0) + (g2 ? g2.sum : 0) >= 0 ? "+" : "−") + fmt(Math.abs((g1 ? g1.sum : 0) + (g2 ? g2.sum : 0)), 2) + " Md $" : "–") + '</td><td class="r">–</td><td><small>' + (g1 && g1.since && ageDays(g1.since) < 28 ? "Historique relevé depuis le " + longD(g1.since) + " seulement : le cumul sur 4 semaines complètes sera disponible vers le " + longD(new Date(Date.parse(g1.since) + 28 * 864e5).toISOString().slice(0, 10)) + "." : "Entrées = demande d'investissement (soutien) ; sorties = pression.") + "</small></td></tr>");
    /* Banques centrales */
    var W = typeof WGC !== "undefined" ? WGC : [], w0 = W[0], avg = W.length > 1 ? mean(W.map(function (x) { return x.cb; }).filter(function (v) { return v; })) : null;
    rows.push("<tr><td><b>Achats d'or des banques centrales</b><small class=\"ih\">série nommée : World Gold Council, Gold Demand Trends</small></td><td class=\"r num\">" + (w0 ? fmt(w0.cb, 0) + " t" : "–") + '</td><td class="r">–</td><td><small>' + (w0 ? w0.q + ", publié le " + longD(w0.pub) + (avg ? " ; moyenne des " + W.length + " derniers trimestres relevés : " + fmt(avg, 0) + " t, soit " + (w0.cb >= avg ? "<b class=\"up\">au-dessus</b>" : "<b class=\"down\">en dessous</b>") + " de la moyenne." : "") + ' <a href="' + esc(w0.src) + '" target="_blank" rel="noopener">source</a>' : "") + "</small></td></tr>");
    rows.push('<tr><td><b>Prime de Shanghai contre Londres</b><small class="ih">demande physique chinoise</small></td><td class="r">–</td><td class="r">–</td><td><small><span class="pill">non disponible gratuitement en automatique</span> Lecture mensuelle : <a href="https://www.gold.org/goldhub/gold-focus" target="_blank" rel="noopener">WGC, mises à jour du marché chinois</a>.</small></td></tr>');
    rows.push('<tr><td><b>Décote ou prime en Inde</b><small class="ih">demande physique indienne</small></td><td class="r">–</td><td class="r">–</td><td><small><span class="pill">non disponible gratuitement en automatique</span> Lecture mensuelle : <a href="https://www.gold.org/goldhub/gold-focus" target="_blank" rel="noopener">WGC, marché indien</a>.</small></td></tr>');
    T.innerHTML = '<thead><tr><th>Quoi regarder</th><th class="r">Position nette</th><th class="r">Percentile 3 ans</th><th>Lecture</th></tr></thead><tbody>' + rows.join("") + "</tbody>";
    /* Cohérence or / dollar / euro */
    var sg = function (g) { return g ? (g.net > 0 ? 1 : g.net < 0 ? -1 : 0) : null; };
    var o = sg(mm), e = el && ea ? (el.net + ea.net > 0 ? 1 : -1) : sg(el), d = sg(ul), parts = [];
    if (o !== null) parts.push("or " + (o > 0 ? "acheteur" : "vendeur")); if (e !== null) parts.push("euro " + (e > 0 ? "acheteur" : "vendeur")); if (d !== null) parts.push("dollar " + (d > 0 ? "acheteur" : "vendeur"));
    var coh = o !== null && e !== null && d !== null ? (o > 0 && e > 0 && d < 0 ? "<b class=\"up\">cohérent</b> (or acheteur + euro acheteur + dollar vendeur)" : o < 0 && e < 0 && d > 0 ? "<b>cohérent dans l'autre sens</b> (dollar fort)" : "<b class=\"down\">pas cohérent</b> : cherchez la cause (taux, géopolitique, flux propres à l'or)") : "incomplet (dollar disponible au prochain passage du robot)";
    $("e19Coh").innerHTML = "Cohérence or / dollar / euro : " + (parts.length ? parts.join(", ") + " → " : "") + coh + ". Euro = fonds à levier + gérants d'actifs.";
    dates.sort(); $("e19Meta").innerHTML = dates.length ? "COT du " + longD(dates[dates.length - 1]) + " " + badge(fresh(dates[dates.length - 1], "weekly")) : "robot";
    /* COT des banques */
    var B = AUTO.bank_cot && AUTO.bank_cot.m, bt = $("bankTbl");
    if (!B || !Object.keys(B).length) { bt.innerHTML = '<tbody><tr><td>Rapport des banques pas encore relevé par le robot (ajouté le 2 nov., lu une fois par jour).</td></tr></tbody>'; return; }
    var ds = Object.keys(B).sort(), dl = ds[ds.length - 1], dp = ds.length > 1 ? ds[ds.length - 2] : null;
    var NAMES = { or: "Or (COMEX)", argent: "Argent (COMEX)", EUR: "Euro", JPY: "Yen", GBP: "Livre", CHF: "Franc suisse", AUD: "Dollar australien", CAD: "Dollar canadien", NZD: "Dollar néo-zélandais", UST10: "T-Note 10 ans", UST2: "T-Note 2 ans" };
    bt.innerHTML = '<thead><tr><th>Marché</th><th class="r">Banques US (net)</th><th class="r">Banques étrangères (net)</th><th class="r">Toutes banques (net)</th><th class="r">% de l\'intérêt ouvert</th><th class="r">Sur 1 mois</th></tr></thead><tbody>' +
      Object.keys(NAMES).filter(function (k) { return B[dl][k]; }).map(function (k) {
        var x = B[dl][k], pv = dp && B[dp][k] ? B[dp][k].net : null;
        return "<tr><td><b>" + NAMES[k] + '</b></td><td class="r num">' + nn(x.us_l - x.us_s) + '</td><td class="r num">' + nn(x.nus_l - x.nus_s) + '</td><td class="r num"><b>' + nn(x.net) + '</b></td><td class="r num">' + (x.net_pct === null ? "–" : fmt(x.net_pct, 1) + " %") + '</td><td class="r num">' + (pv === null ? "–" : nn(x.net - pv)) + "</td></tr>";
      }).join("") + '</tbody><caption style="caption-side:bottom;text-align:left;padding:6px 12px;font-size:11px;color:var(--muted)">Positions au ' + longD(dl) + " " + badge(ageDays(dl) <= 45 ? "ok" : "old") + "</caption>";
  }


  /* ---------- Tableaux du guide (zone euro, étapes 3.4 / 3.5 / 3.7) : une ligne = un indicateur, fiche au clic, copie ---------- */
  var GT = {};
  function tvEU(cc, rx) {
    /* séries du calendrier (pays|titre) : dernier chiffre réel, sinon le « précédent » de la prochaine publication */
    var T = (AUTO && AUTO.eu_guide && AUTO.eu_guide.tv) || {}, all = [];
    Object.keys(T).forEach(function (k) { var p = k.split("|"); if (p[0] === cc && rx.test(p.slice(1).join("|"))) T[k].forEach(function (e) { all.push({ d: e.d, a: e.a, f: e.f, p: e.p, t: p.slice(1).join("|") }); }); });
    if (!all.length) return null;
    all.sort(function (a, b) { return a.d < b.d ? -1 : 1; });
    var done = all.filter(function (e) { return e.a !== null && e.a !== undefined; }), hist = [];
    done.forEach(function (e) { var m = String(e.d).slice(0, 10); if (!hist.length || hist[hist.length - 1][0] !== m) hist.push([m, e.a]); else hist[hist.length - 1][1] = e.a; });
    var nx = all.filter(function (e) { return (e.a === null || e.a === undefined) && Date.parse(e.d) > Date.now() - 864e5; })[0];
    if (done.length) { var l = done[done.length - 1]; return { v: l.a, prev: l.p, f: l.f, d: String(l.d).slice(0, 10), t: l.t, hist: hist, next: nx }; }
    if (nx && nx.p !== null && nx.p !== undefined) return { v: nx.p, prev: null, f: null, d: null, t: nx.t, hist: hist, next: nx, fromPrev: true };
    return null;
  }
  var CCN = { EU: "zone euro", DE: "Allemagne", FR: "France", IT: "Italie", ES: "Espagne" };
  function gtRows() {
    var G = (AUTO && AUTO.eu_guide) || {}, E = G.ecb || {}, EZ = AUTO && AUTO.ezspread, R = [];
    var tvSrc = "https://www.tradingview.com/economic-calendar/";
    /* 28 nov. 2026 : la partie macro (3.4) est rangée par ordre de publication du mois, comme le tableau américain */
    var E1 = "3.4 · Début de mois (du 1er au 7)", E2 = "3.4 · Milieu de mois (du 8 au 20)", E3 = "3.4 · Fin de mois (du 21 au 31)", E4 = "3.4 · Énergie (prix de marché)";
    var EU_ORD = [["hicp", E1], ["hicpc", E1], ["pmic", E1], ["pmiDE", E1], ["pmiFR", E1], ["pmiIT", E1], ["pmiES", E1], ["unemp", E1], ["retail", E1], ["sentix", E1],
      ["zew", E2], ["zeweu", E2], ["conf", E3], ["ifo", E3], ["hicpDE", E3], ["hicpFR", E3], ["hicpIT", E3], ["hicpES", E3], ["gdp", E3], ["gdpq", E3], ["wage", E3], ["negw", E3], ["ttf", E4]];
    var add = function (sec, id, l, r, o) { if (/^3\.4/.test(sec)) { var q = EU_ORD.filter(function (z) { return z[0] === id; })[0]; sec = q ? q[1] : E3; } R.push({ sec: sec, id: id, l: l, r: r, o: o, i: R.length }); };
    var tvo = function (x, dec, unit, read, src) { if (!x) return null; return { v: x.v, prev: x.prev, f: x.f, d: x.d, dec: dec, unit: unit, hist: x.hist, read: read ? read(x.v) : "", src: src || "calendrier économique (TradingView), « " + x.t + " »", url: tvSrc, next: x.next, fromPrev: x.fromPrev }; };
    var cible = function (v) { return v < 1.8 ? ["sous la cible (2 %)", "f"] : v <= 2.2 ? ["proche de la cible", "z"] : v < 3 ? ["au-dessus de la cible", "z"] : ["nettement au-dessus (3 % et plus)", "u"]; };
    var S1 = "3.4 · Situation économique, côté BCE", S2 = "3.5 · Taux obligataires européens et taux directeurs", S3 = "3.7 · Discours, mesures et projections de la BCE";
    var h = tvEU("EU", /^Inflation Rate YoY (Flash|Final)$/), c = tvEU("EU", /^Core Inflation Rate YoY (Flash|Final)$/);
    add(S1, "hicp", "IPCH flash : globale", "Cible de 2 % symétrique", tvo(h, 1, " %", function (v) { return cible(v)[0]; }));
    add(S1, "hicpc", "IPCH flash : sous-jacente", "Inflation sous-jacente", tvo(c, 1, " %", function (v) { return cible(v)[0]; }));
    var tvF = function (cc, rx) { /* PMI S&P Global : seul le consensus (« prévu ») est diffusé gratuitement */
      var T = (AUTO && AUTO.eu_guide && AUTO.eu_guide.tv) || {}, best = null, today = iso(new Date());
      Object.keys(T).forEach(function (k) { var p = k.split("|"); if (p[0] !== cc || !rx.test(p.slice(1).join("|"))) return; T[k].forEach(function (e) { if (e.f === null || e.f === undefined || e.d.slice(0, 10) > today) return; if (!best || e.d > best.d) best = { v: e.f, prev: null, f: null, d: e.d.slice(0, 10), t: p.slice(1).join("|"), cons: 1 }; }); });
      return best;
    };
    var pmiRead = function (v) { return (v >= 50 ? "expansion" : "contraction"); };
    var tvoP = function (x) { var o = tvo(x, 1, "", pmiRead); if (o && x.cons) { o.read = "prévision du consensus (" + pmiRead(x.v) + ") : le chiffre publié par S&P Global n'est pas diffusé gratuitement"; o.src = "calendrier économique (TradingView), consensus « " + x.t + " »"; o.unit = " (prévu)"; } return o; };
    var pc = tvEU("EU", /Composite PMI/i) || tvF("EU", /Composite PMI/i);
    add(S1, "pmic", "PMI composite (zone euro)", "Activité manufacturière et services combinée ; seuil de 50", tvoP(pc));
    var wt = tvEU("EU", /^ECB Wage Tracker$/), ng = tvEU("EU", /^Negotiated Wage Growth$/);
    var wtSrc;
    if (!wt) { var ws = (((AUTO && AUTO.guide && AUTO.guide.wts) || []).filter(function (x) { return /\.INWS\./.test(x.k); })[0]), ymK = TODAYK().slice(0, 7); if (ws) { var ps = ws.h.filter(function (x) { return x[0] <= ymK; }); if (ps.length) { wt = { v: ps[ps.length - 1][1], prev: ps.length > 1 ? ps[ps.length - 2][1] : null, d: perDate(ps[ps.length - 1][0]), t: "ECB wage tracker", hist: ps.map(function (x) { return [x[0], x[1]]; }) }; wtSrc = "BCE, wage tracker (primes ponctuelles lissées)"; } } }
    add(S1, "wage", "Wage tracker de la BCE", "Risque de boucle prix-salaires", tvo(wt, 2, " %", function (v) { return v > 3.5 ? "salaires encore trop dynamiques pour 2 %" : v > 3 ? "un peu élevé" : "compatible avec 2 % d'inflation"; }, wtSrc));
    var ngSrc, NG = AUTO && AUTO.guide && AUTO.guide.negw;
    if (!ng && NG && NG.h && NG.h.length) { var nh = NG.h; ng = { v: nh[nh.length - 1][1], prev: nh.length > 1 ? nh[nh.length - 2][1] : null, d: perDate(nh[nh.length - 1][0]), t: "Negotiated wages", hist: nh.map(function (x) { return [x[0], x[1]]; }) }; ngSrc = "BCE, indicateur des salaires négociés (trimestriel, sur 1 an)"; }
    add(S1, "negw", "Salaires négociés (BCE)", "Risque de boucle prix-salaires", tvo(ng, 2, " %", function (v) { return v > 3.5 ? "trop dynamique pour 2 %" : v > 3 ? "un peu élevé" : "compatible avec 2 % d'inflation"; }, ngSrc));
    ["DE", "FR", "IT", "ES"].forEach(function (cc) {
      var cand = [tvEU(cc, /Composite PMI/i), tvEU(cc, /Manufacturing PMI/i), tvF(cc, /Composite PMI/i), tvF(cc, /Manufacturing PMI/i)].filter(function (z) { return z; }), x = cand.filter(function (z) { return z.d && ageDays(z.d) <= 45; })[0] || cand[0] || null;
      add(S1, "pmi" + cc, "PMI " + (x && /Manufacturing/.test(x.t) ? "manufacturier" : "composite") + " : " + CCN[cc], "Hétérogénéité de la zone", tvoP(x));
    });
    ["DE", "FR", "IT", "ES"].forEach(function (cc) {
      var x = tvEU(cc, /^Harmonised Inflation Rate YoY (Prel|Final|Flash)$/);
      add(S1, "hicp" + cc, "IPCH : " + CCN[cc], "Hétérogénéité de la zone (cible 2 %)", tvo(x, 1, " %", function (v) { return cible(v)[0]; }));
    });
    add(S1, "unemp", "Chômage de la zone euro", "Solidité du marché du travail", tvo(tvEU("EU", /^Unemployment Rate$/), 1, " %", function (v) { return v <= 6.5 ? "proche des plus bas historiques : marché du travail solide" : v <= 7.5 ? "marché du travail correct" : "marché du travail qui se dégrade"; }));
    var gq = tvEU("EU", /^GDP Growth Rate YoY (Flash|2nd Est|3rd Est)$/);
    add(S1, "gdp", "PIB flash (sur 1 an)", "Croissance : repère de 0,8 à 1,5 %", tvo(gq, 1, " %", function (v) { return v < 0.8 ? "sous le repère (faible)" : v <= 1.5 ? "dans le repère" : "au-dessus du repère (solide)"; }));
    add(S1, "gdpq", "PIB flash (sur 1 trimestre)", "Croissance trimestrielle", tvo(tvEU("EU", /^GDP Growth Rate QoQ (Flash|2nd Est|3rd Est)$/), 1, " %"));
    add(S1, "retail", "Ventes au détail (sur 1 an)", "Consommation des ménages", tvo(tvEU("EU", /^Retail Sales YoY$/), 1, " %"));
    add(S1, "conf", "Confiance des consommateurs (zone euro)", "Moral des ménages : estimation flash vers le 20, définitive en fin de mois", tvo(tvEU("EU", /^Consumer Confidence (Flash|Final)$/), 1, "", function () { return "comparer au précédent et au consensus"; }));
    add(S1, "ifo", "Ifo (climat des affaires, Allemagne)", "Confiance, indicateur avancé allemand", tvo(tvEU("DE", /^Ifo Business Climate$/), 1, "", function () { return "comparer au précédent et au consensus"; }));
    add(S1, "zew", "ZEW (anticipations, Allemagne)", "Confiance des investisseurs", tvo(tvEU("DE", /^ZEW Economic Sentiment Index$/), 1, "", function (v) { return v > 0 ? "optimisme" : "pessimisme"; }));
    add(S1, "zeweu", "ZEW (anticipations, zone euro)", "Confiance des investisseurs", tvo(tvEU("EU", /^ZEW Economic Sentiment Index$/), 1, "", function (v) { return v > 0 ? "optimisme" : "pessimisme"; }));
    add(S1, "sentix", "Sentix", "Confiance des investisseurs", tvo(tvEU("EU", /^Sentix Investor Confidence$/), 1, "", function (v) { return v > 0 ? "optimisme" : "pessimisme"; }));
    var ttf = AUTO && AUTO.geo && AUTO.geo.mkt && AUTO.geo.mkt["TTF=F"];
    add(S1, "ttf", "Prix du gaz TTF (€/MWh)", "Choc d'énergie européen", ttf ? { v: ttf.c, prev: ttf.sp && ttf.sp.length > 21 ? ttf.sp[ttf.sp.length - 22] : null, d: ttf.d, dec: 2, unit: " €", hist: null, read: (ttf.c20 >= 0 ? "+" : "−") + fmt(Math.abs(ttf.c20 || 0), 1) + " % sur 20 séances", src: "contrat à terme TTF (Yahoo Finance)", url: "https://finance.yahoo.com/quote/TTF%3DF/" } : null);
    /* 3.5 */
    var cc = function (k) { return EZ && EZ.cc ? EZ.cc.filter(function (x) { return x.cc === k; })[0] : null; }, fr = cc("FR"), it = cc("IT"), de = EZ && EZ.de;
    var lq = function (s) { var q = typeof LIVE !== "undefined" && LIVE.q[s]; return q && liveFresh(q) ? q.v : null; };
    var bund = lq("DE10Y-DE") || (de ? de.y : null), oat = lq("FR10Y-FR") || (fr ? fr.y : null), btp = lq("IT10Y-IT") || (it ? it.y : null);
    add(S2, "bund", "Bund allemand 10 ans", "Référence sans risque de la zone", bund !== null ? { v: bund, d: de ? String(de.t).slice(0, 10) : null, dec: 3, unit: " %", read: "", src: "CNBC (direct, 60 s) ; contrôle Bundesbank", url: "https://www.bundesbank.de/" } : null);
    add(S2, "oat", "OAT française 10 ans", "Écart avec le Bund", oat !== null ? { v: oat, d: fr ? String(fr.t).slice(0, 10) : null, dec: 3, unit: " %", read: bund !== null ? "écart " + Math.round((oat - bund) * 100) + " pb" : "", src: "CNBC", url: "https://www.cnbc.com/quotes/FR10Y-FR" } : null);
    add(S2, "btp", "BTP italien 10 ans", "Écart avec le Bund : fragmentation", btp !== null ? { v: btp, d: it ? String(it.t).slice(0, 10) : null, dec: 3, unit: " %", read: bund !== null ? "écart " + Math.round((btp - bund) * 100) + " pb" : "", src: "CNBC", url: "https://www.cnbc.com/quotes/IT10Y-IT" } : null);
    if (fr) add(S2, "oatsp", "Écart OAT − Bund", "Prime de risque de la France", { v: fr.bp, d: String(fr.t).slice(0, 10), dec: 0, unit: " pb", prev: fr.d20 !== undefined ? fr.bp - fr.d20 : null, hist: fr.hist, read: "précédent = il y a 20 séances · " + (fr.p1y !== undefined ? fr.p1y + "e centile sur 1 an" : "") + (fr.d20 > 15 ? " · s'élargit vite" : ""), src: "CNBC (rendements), calcul du terminal", url: "https://www.cnbc.com/quotes/FR10Y-FR" });
    if (it) add(S2, "btpsp", "Écart BTP − Bund", "S'il s'élargit vite : stress dans la zone", { v: it.bp, d: String(it.t).slice(0, 10), dec: 0, unit: " pb", prev: it.d20 !== undefined ? it.bp - it.d20 : null, hist: it.hist, read: "précédent = il y a 20 séances · " + (it.p1y !== undefined ? it.p1y + "e centile sur 1 an" : "") + (it.d20 > 25 ? " · <b>élargissement rapide</b> (stress)" : ""), src: "CNBC (rendements), calcul du terminal", url: "https://www.cnbc.com/quotes/IT10Y-IT" });
    var dfr = fred("ECBDFR");
    add(S2, "dfr", "Taux de dépôt (taux directeur)", "Taux principal de la politique monétaire", dfr ? { v: dfr.v, d: String(dfr.asof).slice(0, 10), dec: 2, unit: " %", hist: dfr.hist, read: "c'est LE taux directeur de la BCE", src: "BCE", url: "https://data.ecb.europa.eu/" } : null);
    var ecbo = function (k, read) { var x = E[k]; return x ? { v: x.v, prev: x.prev, d: String(x.asof).slice(0, 10), dec: 2, unit: " %", hist: x.hist ? x.hist.map(function (p) { return [String(p[0]).slice(0, 10), p[1]]; }) : null, read: read || "", src: "BCE (API officielle)", url: "https://data.ecb.europa.eu/" } : null; };
    add(S2, "mro", "Taux de refinancement (opérations principales)", "Décision de la réunion (ne pas confondre avec le taux de dépôt)", ecbo("mro", dfr && E.mro ? "écart avec le taux de dépôt : " + Math.round((E.mro.v - dfr.v) * 100) + " pb" : ""));
    add(S2, "mlf", "Facilité de prêt marginal", "Plafond du corridor de taux", ecbo("mlf"));
    add(S2, "estr", "€STR (taux au jour le jour)", "Attentes de marché sur la BCE : le contrat OIS sur l'€STR n'est pas gratuit", ecbo("estr", dfr && E.estr ? "€STR − taux de dépôt : " + Math.round((E.estr.v - dfr.v) * 100) + " pb" : ""));
    var eur = lq("EUR=") || (typeof dSeries === "function" && dSeries("eur") ? dSeries("eur").last[1] : null);
    add(S2, "eurusd", "EUR/USD", "Où l'écart se matérialise", eur !== null ? { v: eur, d: iso(new Date()), dec: 4, unit: "", read: "", src: "CNBC (direct)", url: "https://www.cnbc.com/quotes/EUR=" } : null);
    /* 3.7 */
    var N = ((AUTO && AUTO.news) || []).filter(function (x) { return x.src === "BCE"; });
    var sp = N.filter(function (x) { return /:/.test(x.t) && /\/key\//.test(x.l); })[0], pc2 = N.filter(function (x) { return /press conference|monetary policy statement/i.test(x.t); })[0], acc = N.filter(function (x) { return /account/i.test(x.t); })[0];
    var txt = function (x, read) { return x ? { text: '<a href="' + esc(x.l) + '" target="_blank" rel="noopener">' + esc(x.t) + "</a>", d: x.d, read: read, src: "BCE (flux officiel)", url: x.l } : null; };
    add(S3, "speech", "Discours de la présidente ou d'un membre", "Changement de vocabulaire", txt(sp, "dernier discours publié"));
    add(S3, "conf", "Conférence de presse", "Réponses sur la prochaine réunion", txt(pc2, "") || { text: '<a href="https://www.ecb.europa.eu/press/press_conference/html/index.en.html" target="_blank" rel="noopener">conférences de presse de la BCE</a>', d: null, read: "lien officiel", src: "BCE", url: "https://www.ecb.europa.eu/press/press_conference/html/index.en.html" });
    add(S3, "app", "Interventions quantitatives (APP, PEPP)", "Réduction ou réinvestissement du bilan", { text: "Portefeuilles en réduction : réinvestissements de l'APP arrêtés depuis juillet 2023, ceux du PEPP depuis fin 2024 (décisions de la BCE).", d: null, read: "", src: "BCE", url: "https://www.ecb.europa.eu/mopo/implement/app/html/index.en.html" });
    var F = AUTO && AUTO.frag;
    add(S3, "tpi", "Instrument de protection TPI", "Réponse à la fragmentation", { text: "Créé le 21 juillet 2022. État de la fragmentation mesuré ici : " + (F && F.rule && F.rule.score !== undefined ? "<b>" + (F.rule.score >= 5 ? "fragmentation" : F.rule.score >= 3 ? "tension" : "calme") + "</b> (" + F.rule.score + " points sur " + F.rule.max + ")" : "voir « Zone euro : écarts et fragmentation »") + ".", d: null, read: "", src: "BCE", url: "https://www.ecb.europa.eu/press/pr/date/2022/html/ecb.pr220721~973e6e7273.en.html" });
    add(S3, "proj", "Projections des services de la BCE", "Publiées chaque trimestre : inflation, croissance", { text: "Voir « Projections de la BCE » (branche Macro & calendrier), lues automatiquement à chaque publication.", d: null, read: "", src: "BCE", url: "https://www.ecb.europa.eu/press/projections/html/index.en.html" });
    add(S3, "acc", "Comptes rendus des réunions", "Publiés environ 4 semaines après", txt(acc, "") || { text: '<a href="https://www.ecb.europa.eu/press/accounts/html/index.en.html" target="_blank" rel="noopener">comptes rendus de la BCE</a>', d: null, read: "lien officiel", src: "BCE", url: "https://www.ecb.europa.eu/press/accounts/html/index.en.html" });
    /* ordre : début, milieu, fin de mois, énergie, puis taux (3.5) et BCE (3.7) ; dans chaque partie, l'ordre de EU_ORD */
    var SORD = [E1, E2, E3, E4, S2, S3], rk = function (r) { var q = EU_ORD.map(function (z) { return z[0]; }).indexOf(r.id); return r.sec.indexOf("3.4") === 0 && q >= 0 ? q : 1000 + r.i; };
    R.sort(function (a, b) { return SORD.indexOf(a.sec) - SORD.indexOf(b.sec) || rk(a) - rk(b); });
    return R;
  }
  function perDate(p) { /* période « 2026-Q2 » ou « 2026-11 » → date affichable (1er jour du dernier mois de la période) */
    p = String(p); var q = p.match(/^(\d{4})-Q([1-4])$/); if (q) return q[1] + "-" + ("0" + (q[2] * 3)).slice(-2) + "-01";
    return /^\d{4}-\d{2}$/.test(p) ? p + "-01" : p; }
  function gtVal(o) { return o ? (o.text !== undefined ? o.text : fmtN(o.v, o.dec) + o.unit) : "–"; }
  function renderBce() { renderGt("bceBody", /^3\.[57]/); /* macro (3.4) dans Données macro, taux et BCE dans Banques centrales */ renderGt("bce34Body", /^3\.4/); }
  function renderGt(bodyId, only) {
    var B = $(bodyId); if (!B || !AUTO) return;
    var R = gtRows(), secs = [], h = "";
    R.forEach(function (r) { GT[r.id] = r; if (secs.indexOf(r.sec) < 0) secs.push(r.sec); });
    secs.forEach(function (sec, si) {
      if (only && !only.test(sec)) return;
      var rows = R.filter(function (r) { return r.sec === sec; });
      h += '<div class="subh" style="display:flex;justify-content:space-between;align-items:center;gap:8px"><span>' + sec + '</span><button type="button" class="copybtn" data-copy-sec="' + si + '">Copier le tableau</button></div><div class="tbl"><table class="gtbl"><thead><tr><th>Quoi regarder</th><th class="r">Valeur</th><th class="r">Précédent</th><th class="r">Consensus</th><th>Date</th><th>Lecture</th></tr></thead><tbody>' +
        rows.map(function (r) {
          var o = r.o, a = o && o.d ? ageDays(o.d) : null;
          return '<tr data-det="eg:' + r.id + '"><td class="lab"><b>' + r.l + ' <span class="more">›</span></b><small>' + r.r + '</small></td><td class="r num"' + (o && o.text !== undefined ? ' style="white-space:normal;text-align:left" colspan="3"' : "") + ">" + (o ? gtVal(o) : '<span class="pill">non disponible gratuitement</span>') + "</td>" +
            (o && o.text !== undefined ? "" : '<td class="r num">' + (o && o.prev !== null && o.prev !== undefined ? fmtN(o.prev, o.dec) + o.unit : "–") + '</td><td class="r num">' + (o && o.f !== null && o.f !== undefined ? fmtN(o.f, o.dec) + o.unit + (o.v !== undefined ? ' <small class="' + (o.v - o.f > 0 ? "up" : o.v - o.f < 0 ? "down" : "") + '">(' + (o.v - o.f >= 0 ? "+" : "−") + fmt(Math.abs(o.v - o.f), o.dec) + ")</small>" : "") : "–") + "</td>") +
            "<td>" + (o && o.d ? shortD(o.d) + " " + (a <= 45 ? badge("ok") : badge("old", "ancien")) : o && o.fromPrev ? "<small>dernier publié</small>" : "–") + "</td><td><small>" + (o ? (o.read || "") + (o.next ? (o.read ? " · " : "") + "prochain : " + new Date(o.next.d).toLocaleString("fr-FR", { timeZone: KIN, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) + (o.next.f !== null && o.next.f !== undefined ? ", prévu " + fmt(o.next.f, o.dec) : "") : "") : r.id === "sentix" ? 'Pas de source gratuite automatisable. <a href="https://www.sentix.de/index.php/en/" target="_blank" rel="noopener">sentix.de</a>' : "Source pas encore relevée par le robot.") + "</small></td></tr>";
        }).join("") + "</tbody></table></div>";
    });
    B.innerHTML = h;
    if (bodyId !== "bceBody") return;
    var G = AUTO.eu_guide; $("bceMeta").innerHTML = G ? "robot · calendrier relu le " + shortD(G.full_day || iso(new Date())) + " " + badge("ok") : "robot";
  }
  function gtText(r) { var o = r.o; return r.l + " : " + (o ? (o.text !== undefined ? o.text.replace(/<[^>]+>/g, "") : fmtN(o.v, o.dec) + o.unit) : "non disponible") + (o && o.prev !== null && o.prev !== undefined ? " (précédent " + fmtN(o.prev, o.dec) + o.unit + ")" : "") + (o && o.f !== null && o.f !== undefined ? " (consensus " + fmtN(o.f, o.dec) + o.unit + ")" : "") + (o && o.d ? " · " + o.d : "") + (o && o.src ? " · source : " + o.src : ""); }
  function copyText(t, btn) {
    var done = function () { if (btn) { var old = btn.textContent; btn.textContent = "Copié ✓"; setTimeout(function () { btn.textContent = old; }, 1500); } };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done, function () { fallbackCopy(t); done(); }); else { fallbackCopy(t); done(); }
  }
  function fallbackCopy(t) { var a = document.createElement("textarea"); a.value = t; a.style.position = "fixed"; a.style.opacity = "0"; document.body.appendChild(a); a.select(); try { document.execCommand("copy"); } catch (e) { /* copie impossible */ } document.body.removeChild(a); }
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-copy-sec]"); if (!b) return;
    e.stopPropagation();
    var R = gtRows(), secs = []; R.forEach(function (r) { if (secs.indexOf(r.sec) < 0) secs.push(r.sec); });
    var sec = secs[+b.getAttribute("data-copy-sec")];
    copyText(sec + "\n" + R.filter(function (r) { return r.sec === sec; }).map(gtText).join("\n"), b);
  });

  /* ---------- Indicateurs des desks (recherche du 30 oct. 2026) ---------- */
  /* Groupes ajoutés le 28 nov. 2026 (choix de l'utilisateur) : liquidité de la Fed, financement, crédit, SLOOS, emploi avancé, monnaie. */
  var DESK = [
    { g: "Inflation anticipée et volatilité" },
    ["T10YIE", "Inflation anticipée 10 ans", 2, " %", "Breakeven : l'inflation que le marché obligataire anticipe. En hausse = soutien pour l'or."],
    ["T5YIFR", "Inflation 5 ans dans 5 ans", 2, " %", "Mesure favorite de la Fed pour la crédibilité de sa cible de 2 %."],
    ["GVZCLS", "Volatilité implicite or (GVZ)", 1, "", "Le « VIX de l'or » : au-dessus de 25, mouvements violents à prévoir."],
    { g: "Liquidité de la Fed", sec: "fedliq" },
    ["NETLIQ", "Liquidité nette (bilan − TGA − RRP, Md $)", 0, "", "Calcul suivi par les desks : en hausse, plus de dollars disponibles dans le système (soutien aux actifs risqués et à l'or) ; en baisse, l'inverse."],
    ["WALCL", "Bilan de la Fed (Md $)", 0, "", "Liquidité injectée par la Fed. En baisse = resserrement quantitatif."],
    ["WTREGEN", "Compte du Trésor à la Fed (TGA, Md $)", 0, "", "Quand le Trésor remplit son compte (émissions de dette), il retire des liquidités du marché ; quand il le vide, il en rend."],
    ["RRPONTSYD", "Prises en pension inversées (RRP, Md $)", 1, "", "Argent « garé » à la Fed par les fonds monétaires. Proche de zéro : ce coussin de liquidité est épuisé."],
    ["WRESBAL", "Réserves des banques à la Fed (Md $)", 0, "", "Liquidité du système bancaire. Trop basses (pénurie), elles provoquent des tensions sur les taux courts (2019)."],
    ["ECBASSETSW", "Bilan de la BCE (Md €)", 0, "", "Actifs de l'Eurosystème. En baisse : la BCE retire des liquidités (fin des rachats, remboursement des prêts aux banques)."],
    ["JPNASSETS", "Bilan de la Banque du Japon (billions de ¥)", 1, "", "Actifs de la BoJ. En baisse : la BoJ réduit ses achats d'obligations, ce qui peut soutenir les taux japonais et le yen."],
    { g: "Conditions financières et financement à court terme", sec: "desk" },
    ["NFCI", "Conditions financières", 2, "", "Fed de Chicago : négatif = conditions plus souples que la moyenne, positif = plus tendues."],
    ["STLFSI4", "Stress financier", 2, "", "OFR (Trésor US) : 0 = normal, au-dessus de 0 = stress."], ["OFRCREDIT", "Stress du crédit", 2, "", "Composante crédit de l'indice OFR : au-dessus de 0 = crédit tendu."],
    ["SOFR", "Taux SOFR", 2, " %", "Taux de financement au jour le jour garanti par des titres d'État. Nettement au-dessus du taux de la Fed : tension de liquidité."],
    ["CPFF", "Écart papier commercial − fed funds", 2, " pt", "Coût du financement court terme des entreprises au-dessus du taux de la Fed. Il s'envole dans les crises (2008, mars 2020)."],
    { g: "Écarts de crédit" },
    ["BAMLC0A0CM", "Spread de crédit qualité", 2, " %", "Prime des entreprises bien notées. En hausse = aversion au risque."],
    ["BAMLC0A4CBBB", "Spread de crédit BBB", 2, " %", "Dernière catégorie « qualité » : la première à souffrir quand le cycle se retourne."],
    ["BAMLH0A0HYM2", "Spread de crédit HY", 2, " %", "Prime des entreprises risquées : le thermomètre du risque."],
    ["BAMLHE00EHYIOAS", "Spread de crédit HY zone euro", 2, " %", "Même lecture pour les entreprises européennes : utile pour l'euro."],
    { g: "Crédit bancaire : enquête SLOOS de la Fed (trimestrielle)" },
    ["DRTSCILM", "Banques qui durcissent le crédit aux entreprises (solde)", 1, " %", "Solde des banques qui durcissent moins celles qui assouplissent. Au-dessus de 0 : crédit plus difficile ; au-dessus de 20-30 : signal de récession historique."],
    ["DRSDCILM", "Demande de crédit des entreprises (solde)", 1, " %", "Positif : les entreprises demandent plus de crédit (activité qui accélère). Négatif : demande en recul."],
    ["DRTSCLCC", "Banques qui durcissent les cartes de crédit (solde)", 1, " %", "Accès des ménages au crédit à la consommation. En hausse : la consommation risque de ralentir."],
    { g: "Emploi avancé (États-Unis)" },
    ["ICSA", "Inscriptions hebdomadaires au chômage (milliers)", 0, "", "Publiées chaque jeudi : le premier signal d'un marché du travail qui se dégrade. Une hausse durable au-dessus de ~250 000 inquiète."],
    ["CCSA", "Inscriptions continues au chômage (milliers)", 0, "", "Personnes qui restent au chômage : en hausse, retrouver un emploi devient plus difficile."],
    ["JTSJOL", "Offres d'emploi JOLTS (milliers)", 0, "", "Demande de main-d'œuvre des entreprises. En baisse : marché du travail qui se détend, moins de pression sur les salaires."],
    ["JTSQUR", "Taux de démission JOLTS", 1, " %", "Les salariés démissionnent quand ils trouvent facilement mieux : taux en baisse = moins de pression salariale."],
    ["JTSLDL", "Licenciements JOLTS (milliers)", 0, "", "En hausse nette : début de dégradation de l'emploi."],
    { g: "Monnaie et crédit" },
    ["M2SL", "Masse monétaire M2 (Md $)", 0, "", "Quantité de monnaie dans l'économie. Une croissance forte nourrit l'inflation et les actifs réels (or) ; une contraction freine l'économie."],
    ["TOTALSL", "Crédit à la consommation (Md $)", 0, "", "Encours des crédits aux ménages (hors immobilier). Un ralentissement net annonce une consommation plus faible."]
  ];
  /* Variation sur environ 1 mois (1 trimestre pour les séries trimestrielles), mesurée par date et non par nombre de points */
  function chgMonth(id) {
    var f = fred(id); if (!f || !f.hist || f.hist.length < 2) return null;
    var h = f.hist, last = h[h.length - 1], back = FRED_Q[id] ? 80 : 26, lim = new Date(Date.parse(last[0]) - back * 864e5).toISOString().slice(0, 10);
    for (var i = h.length - 2; i >= 0; i--) if (h[i][0] <= lim) return { d: last[1] - h[i][1], from: h[i][0] };
    return null;
  }
  function renderDeskIn(id, list, note) {
    var b = $(id); if (!b) return;
    if (!AUTO || !AUTO.fred) { b.innerHTML = '<p class="note pad">En attente des données du robot.</p>'; return; }
    b.innerHTML = '<div class="tbl"><table><thead><tr><th>Indicateur</th><th class="r">Dernier</th><th class="r" title="Trimestrielles : sur 1 trimestre">Var. 1 mois</th><th>Date</th><th class="col-core">À quoi ça sert</th></tr></thead><tbody>' + list.map(function (x) {
      if (x.g) return '<tr class="grp"><td colspan="5">' + esc(x.g) + "</td></tr>";
      var f = fred(x[0]), s = srcOf("fred." + x[0]) || srcOf("fredx." + x[0]), kind = fredKind(x[0], s);
      if (!f) { var nfree = s && s.kind === "nofree", cfg = s && s.kind === "config"; return '<tr data-det="fred:' + x[0] + '"><td><b>' + x[1] + '</b><span class="more">détail ›</span></td><td class="r">–</td><td class="r">–</td><td>' + (nfree ? '<span class="pill">non disponible gratuitement</span>' : cfg ? badge("cf") : s && !s.ok ? badge("ko") : '<span class="pill">au prochain passage du robot</span>') + '</td><td class="col-core"><small>' + x[4] + "</small></td></tr>"; }
      var val = x[0] === "WALCL" ? f.v / 1000 : f.v, c = chgMonth(x[0]), dv = c ? (x[0] === "WALCL" ? c.d / 1000 : c.d) : null;
      return '<tr data-det="fred:' + x[0] + '"><td><b>' + x[1] + '</b><span class="more">détail ›</span></td><td class="r num">' + fmtN(val, x[2]) + x[3] + '</td><td class="r num"' + (c ? ' title="depuis le ' + c.from + '"' : "") + ">" + (dv === null ? "–" : (dv >= 0 ? "+" : "−") + fmtN(Math.abs(dv), x[2] || 0)) + "</td><td>" + shortD(f.asof) + (f.via ? " <small>" + esc(f.via) + "</small>" : "") + " " + badge(fresh(f.asof, kind)) + '</td><td class="col-core" style="white-space:normal"><small>' + x[4] + "</small></td></tr>";
    }).join("") + '</tbody></table></div>' + note;
  }
  /* Le groupe « Liquidité de la Fed » s'affiche dans la branche Banques centrales (panneau #fedliq), le reste dans Données macro. */
  function renderDesk() {
    var parts = { desk: [], fedliq: [] }, cur = parts.desk;
    DESK.forEach(function (x) { if (x.g) cur = parts[x.sec || "desk"]; cur.push(x); });
    renderDeskIn("deskBody", parts.desk, '<p class="note">Sélection issue de la recherche : facteurs du modèle du World Gold Council (taux réels, dollar, inflation anticipée, volatilité implicite), liquidité de la Fed, financement, crédit et emploi avancé suivis par les desks. Sources : Trésor américain, CBOE, Fed (H.4.1), OFR et API officielle de FRED (clé gratuite) ; la source est indiquée sous chaque date. La liquidité nette est un calcul (bilan − compte du Trésor − prises en pension inversées). Non disponibles gratuitement : indice de surprise Citi, risk reversals d\'options, flux d\'ETF quotidiens.</p>');
    renderDeskIn("fedliqBody", parts.fedliq, '<p class="note">Liquidité nette = bilan de la Fed − compte du Trésor à la Fed (TGA) − prises en pension inversées (RRP), calculée chaque mercredi. Bilan : Fed (H.4.1) ; historique et autres séries : API officielle de FRED.</p>');
  }

  /* ---------- Écarts de taux ---------- */
  var CCODE = { USD: "US", EUR: "EZ", GBP: "GB", JPY: "JP", CHF: "CH", AUD: "AU", CAD: "CA", NZD: "NZ" };
  function policyRate(m) {
    var a = null, cc = CCODE[m.c];
    if (m.c === "USD") { var f = fedUp(); if (f) a = { v: f.v, d: f.asof, s: f.via || "FRED" }; }
    else if (m.c === "EUR") { var e = fred("ECBDFR"); if (e) a = { v: e.v, d: e.asof, s: e.via || "FRED (BCE)" }; }
    else { var n = AUTO && AUTO.national && AUTO.national["rate_" + cc]; if (n) a = { v: n.v, d: n.asof, s: "source officielle" }; }
    /* BRI : les 8 banques centrales, quelques jours de retard ; la source la plus récente l'emporte */
    var b = AUTO && AUTO.policy && AUTO.policy[m.c], bb = null;
    if (b) bb = { v: m.c === "USD" ? b.v + 0.125 : b.v, d: b.asof, s: "BRI", since: b.since, prev: b.prev === null || b.prev === undefined ? null : (m.c === "USD" ? b.prev + 0.125 : b.prev) };
    if (a && !a.since) { var nn = m.c === "USD" || m.c === "EUR" ? null : AUTO && AUTO.national && AUTO.national["rate_" + cc]; if (nn && nn.prev !== null && nn.prev !== undefined && nn.prev !== nn.v) { a.since = nn.since || nn.asof; a.prev = nn.prev; } if (nn && nn.via) a.s = nn.via; }
    if (bb && (!a || bb.d > a.d)) a = bb;
    else if (a && bb && Math.abs(a.v - bb.v) < 1e-9 && !a.since) { a.since = bb.since; a.prev = bb.prev; }
    else if (a && bb && Math.abs(a.v - bb.v) > 1e-9 && !a.since) { a.since = a.d; a.prev = bb.v; a.recent = true; } /* changement plus récent que la BRI */
    /* Décision annoncée dans la presse après la dernière donnée officielle (la BRI a environ une semaine de retard) */
    var nw = AUTO && AUTO.cb_news && AUTO.cb_news[m.c];
    if (a && nw && nw.d > String(a.d).slice(0, 10) && Math.abs(nw.v - (m.c === "USD" ? a.v - 0.125 : a.v)) > 0.001) a = { v: nw.v, d: nw.d, s: "presse (" + nw.cb + ", à vérifier)", since: nw.d, prev: a.v, recent: true };
    if (a && ageDays(a.d) <= 60) return { v: a.v, d: a.d, src: a.s, auto: true, since: a.since || null, prev: a.prev === undefined ? null : a.prev, recent: !!a.recent };
    return { v: m.r, d: MANUAL[0].d, src: "saisie manuelle", auto: false };
  }
  function renderDiff() {
    var us = policyRate(MACRO[0]);
    $("diffBody").innerHTML = '<div class="tbl"><table><thead><tr><th>Devise</th><th class="r">Taux</th><th class="r">Écart vs USD</th><th>Origine</th></tr></thead><tbody>' + MACRO.map(function (m) {
      var p = policyRate(m), dlt = p.v - us.v;
      return '<tr data-det="rate:' + m.c + '"><td><b>' + m.c + "</b> <small>" + m.b + '</small><span class="more">›</span></td><td class="r num">' + fmt(p.v, 2) + ' %</td><td class="r num ' + (m.c === "USD" ? "" : cls(dlt)) + '">' + (m.c === "USD" ? "réf." : (dlt >= 0 ? "+" : "−") + fmt(Math.abs(dlt), 2) + " pt") + "</td><td><small>" + p.src + " · " + shortD(String(p.d).slice(0, 10)) + "</small> " + (p.auto ? badge("ok", "auto") : '<span class="pill warn">à vérifier</span>') + "</td></tr>";
    }).join("") + "</tbody></table></div>";
  }

  /* ---------- Saisonnalité ---------- */
  var SEAS = null, seasErr = "";
  var MOIS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
  function loadSeas() {
    var urls = AUTO_URLS.map(function (u) { return u.replace("macro.json", "seasonal.json"); }), p = Promise.reject(new Error("start"));
    urls.forEach(function (u) { p = p.catch(function () { return getJson(u).then(function (j) { if (!j || !j.series) throw new Error("format"); return j; }); }); });
    return p.then(function (j) { SEAS = j; }).catch(function (e) { seasErr = String(e && e.message || e); }).then(function () { renderSeas(); renderReserves(); if (!curBr) renderDashBlock("conf"); });
  }
  /* ---------- Courbes : historiques du robot, sans rien inventer ---------- */
  var CV_PER = "1A", CV_PERS = [["3M", "3 mois", 92], ["6M", "6 mois", 183], ["1A", "1 an", 366], ["MAX", "Maximum", 0]];
  var CV_DATA = {}, cvKey = "";
  function cvD(k) { var x = AUTO && AUTO.daily && AUTO.daily[k]; return x && x.c; }
  function cvF(k) { var f = fred(k); return f && f.hist; }
  function cvL(k) { var l = AUTO && AUTO.signals && AUTO.signals.long; return l && l[k]; }
  function cvLF(k) { var l = cvL(k), f = cvF(k); return l && l.length > (f ? f.length : 0) ? l : f; }
  function cvCot(k) { var c = AUTO && AUTO.cot && AUTO.cot[k]; return c && c.h52 && c.h52.map(function (r) { return [r[0], r[1] - r[2]]; }); }
  function cvYoy(a) {
    if (!a) return null; var by = {}; a.forEach(function (r) { by[r[0]] = r[1]; }); var o = [];
    a.forEach(function (r) { var y0 = (+r[0].slice(0, 4) - 1) + r[0].slice(4); if (by[y0]) o.push([r[0], Math.round((r[1] / by[y0] - 1) * 1e4) / 100]); });
    return o;
  }
  function cvDiff(a) { if (!a) return null; var o = []; for (var i = 1; i < a.length; i++) o.push([a[i][0], Math.round(a[i][1] - a[i - 1][1])]); return o; }
  function cvCS(k) { return AUTO && AUTO.cycle_src && AUTO.cycle_src[k]; }
  function cvRebase(a, from) { if (!a || !a.length) return null; var b = a.filter(function (r) { return r[0] >= from; }); if (b.length < 2) return null; var v0 = b[0][1]; return b.map(function (r) { return [r[0], Math.round(r[1] / v0 * 1e4) / 100]; }); }
  var CV = [
    ["Or et dollar", [
      { n: "Or (contrat à terme)", u: "$", d: 0, s: function () { return [{ p: cvD("gold") }]; } },
      { n: "Indice dollar (DXY)", u: "", d: 2, s: function () { return [{ p: cvD("dxy") }]; } },
      { n: "Or et taux réel 10 ans (base 100 au début)", u: "", d: 1, s: function () { var g = cvD("gold"), r = cvF("DFII10"), f = g && r ? (g[0][0] > r[0][0] ? g[0][0] : r[0][0]) : ""; return [{ p: cvRebase(g, f), nm: "Or", c: "#f2b01e" }, { p: cvRebase(r, f), nm: "Taux réel 10 ans", c: "#4da3ff" }]; } },
      { n: "Argent (contrat à terme)", u: "$", d: 2, s: function () { return [{ p: cvD("silver") }]; } }
    ]],
    ["Taux et pente", [
      { n: "Taux US 2 ans", u: " %", d: 2, s: function () { return [{ p: cvF("DGS2") }]; } },
      { n: "Taux US 10 ans", u: " %", d: 2, s: function () { return [{ p: cvF("DGS10") }]; } },
      { n: "Taux réel 10 ans (TIPS)", u: " %", d: 2, s: function () { return [{ p: cvF("DFII10") }]; } },
      { n: "Pente 2 ans / 10 ans", u: " pt", d: 2, s: function () { return [{ p: cvLF("T10Y2Y") }]; }, zero: 1 },
      { n: "Fed : borne haute du taux directeur", u: " %", d: 2, s: function () { return [{ p: cvF("DFEDTARU") }]; } }
    ]],
    ["Peur et volatilité", [
      { n: "VIX (actions)", u: "", d: 1, s: function () { return [{ p: cvF("VIXCLS") }]; } },
      { n: "GVZ (volatilité de l'or)", u: "", d: 1, s: function () { return [{ p: cvF("GVZCLS") }]; } },
      { n: "MOVE (volatilité des taux)", u: "", d: 1, s: function () { return [{ p: AUTO && AUTO.move && AUTO.move.hist }]; } },
      { n: "Fear & Greed (CNN)", u: "", d: 0, s: function () { return [{ p: AUTO && AUTO.fng && AUTO.fng.hist }]; } }
    ]],
    ["Conditions financières et crédit", [
      { n: "NFCI (Fed de Chicago)", u: "", d: 2, s: function () { return [{ p: cvLF("NFCI") }]; }, zero: 1 },
      { n: "Stress financier OFR (crédit)", u: "", d: 2, s: function () { return [{ p: cvF("OFRCREDIT") }]; }, zero: 1 },
      { n: "Écart de crédit High Yield", u: " pt", d: 2, s: function () { return [{ p: cvL("BAMLH0A0HYM2") || cvF("BAMLH0A0HYM2") }]; } }
    ]],
    ["Inflation et emploi (États-Unis)", [
      { n: "Inflation IPC (sur 12 mois)", u: " %", d: 2, s: function () { return [{ p: cvYoy(cvCS("cpi")) }]; } },
      { n: "Inflation IPC sous-jacente (sur 12 mois)", u: " %", d: 2, s: function () { return [{ p: cvYoy(cvCS("core")) }]; } },
      { n: "PCE sous-jacent (sur 12 mois)", u: " %", d: 2, s: function () { return [{ p: cvF("PCEPILFE") }]; } },
      { n: "Taux de chômage", u: " %", d: 1, s: function () { return [{ p: cvCS("unemp") }]; } },
      { n: "Emplois créés (NFP, variation mensuelle)", u: " k", d: 0, s: function () { return [{ p: cvDiff(cvCS("nfp")) }]; }, zero: 1 }
    ]],
    ["Devises (clôtures quotidiennes)", [
      { n: "EUR/USD", u: "", d: 4, s: function () { return [{ p: cvD("eur") }]; } },
      { n: "GBP/USD", u: "", d: 4, s: function () { return [{ p: cvD("gbp") }]; } },
      { n: "USD/JPY", u: "", d: 2, s: function () { return [{ p: cvD("jpy") }]; } },
      { n: "USD/CHF", u: "", d: 4, s: function () { return [{ p: cvD("chf") }]; } },
      { n: "AUD/USD", u: "", d: 4, s: function () { return [{ p: cvD("aud") }]; } },
      { n: "USD/CAD", u: "", d: 4, s: function () { return [{ p: cvD("cad") }]; } },
      { n: "NZD/USD", u: "", d: 4, s: function () { return [{ p: cvD("nzd") }]; } }
    ]],
    ["Actions, énergie, bitcoin", [
      { n: "Nasdaq 100", u: "", d: 0, s: function () { return [{ p: cvD("nq") }]; } },
      { n: "S&P 500", u: "", d: 0, s: function () { return [{ p: cvD("es") }]; } },
      { n: "Pétrole WTI", u: " $", d: 2, s: function () { return [{ p: cvD("oil") }]; } },
      { n: "Bitcoin", u: " $", d: 0, s: function () { return [{ p: cvD("btc") }]; } }
    ]],
    ["Positionnement COT (position nette des spéculateurs)", [
      { n: "Or", u: "", d: 0, s: function () { return [{ p: cvCot("XAU") }]; }, zero: 1 },
      { n: "Euro", u: "", d: 0, s: function () { return [{ p: cvCot("EUR") }]; }, zero: 1 },
      { n: "Livre sterling", u: "", d: 0, s: function () { return [{ p: cvCot("GBP") }]; }, zero: 1 },
      { n: "Yen", u: "", d: 0, s: function () { return [{ p: cvCot("JPY") }]; }, zero: 1 },
      { n: "Franc suisse", u: "", d: 0, s: function () { return [{ p: cvCot("CHF") }]; }, zero: 1 },
      { n: "Dollar australien", u: "", d: 0, s: function () { return [{ p: cvCot("AUD") }]; }, zero: 1 },
      { n: "Dollar canadien", u: "", d: 0, s: function () { return [{ p: cvCot("CAD") }]; }, zero: 1 },
      { n: "Dollar néo-zélandais", u: "", d: 0, s: function () { return [{ p: cvCot("NZD") }]; }, zero: 1 }
    ]]
  ];
  function cvCut(p) {
    var per = CV_PERS.filter(function (x) { return x[0] === CV_PER; })[0], days = per ? per[2] : 0;
    if (!p || !p.length) return [];
    if (!days) return p;
    var last = Date.parse(p[p.length - 1][0].slice(0, 10) + "T00:00:00Z"), cut = last - days * 864e5;
    var q = p.filter(function (r) { return Date.parse(r[0].slice(0, 10) + "T00:00:00Z") >= cut; });
    return q.length >= 4 ? q : p.slice(-4);
  }
  function cvNice(lo, hi, n) {
    var sp = (hi - lo) || 1, raw = sp / n, mag = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10)), f = raw / mag, st = (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * mag, o = [];
    for (var v = Math.ceil(lo / st) * st; v <= hi + 1e-9; v += st) o.push(Math.round(v / st) * st);
    return o;
  }
  function cvFmt(v, dec) { var a = Math.abs(v); return fmt(v, a >= 1000 ? 0 : dec); }
  function cvDraw(id, ser, zero, dec) {
    var W = 360, H = 156, L = 6, R = 46, T = 10, B = 20, lo = Infinity, hi = -Infinity, t0 = Infinity, t1 = -Infinity;
    ser.forEach(function (x) { x.p.forEach(function (r) { var t = Date.parse(r[0].slice(0, 10) + "T00:00:00Z"); r[2] = t; lo = Math.min(lo, r[1]); hi = Math.max(hi, r[1]); t0 = Math.min(t0, t); t1 = Math.max(t1, t); }); });
    if (zero) { lo = Math.min(lo, 0); hi = Math.max(hi, 0); }
    var sp0 = (hi - lo) || 1, ts = (t1 - t0) || 1; lo -= sp0 * .08; hi += sp0 * .08; var sp = hi - lo;
    var X = function (t) { return L + (t - t0) / ts * (W - L - R); }, Y = function (v) { return T + (hi - v) / sp * (H - T - B); };
    var g = '<defs>', col0 = ser[0].c || "#f2b01e";
    g += '<linearGradient id="gr' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + col0 + '" stop-opacity=".30"/><stop offset="1" stop-color="' + col0 + '" stop-opacity="0"/></linearGradient></defs>';
    cvNice(lo, hi, 4).forEach(function (v) {
      var y = Y(v).toFixed(1);
      var near = ser.some(function (x) { return Math.abs(Y(x.p[x.p.length - 1][1]) - Y(v)) < 11; });   /* pas de repère sous l'étiquette de la dernière valeur */
      g += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y + '" y2="' + y + '" stroke="#26231a" stroke-width="1"/>' + (near ? "" : '<text x="' + (W - R + 5) + '" y="' + (+y + 3) + '">' + cvFmt(v, dec) + '</text>');
    });
    /* repères de temps : début de chaque mois (ou trimestre si la période est longue) */
    var d0 = new Date(t0), step = ts > 400 * 864e5 ? 3 : ts > 150 * 864e5 ? 2 : 1, mo = new Date(Date.UTC(d0.getUTCFullYear(), d0.getUTCMonth() + 1, 1)), M = ["janv", "févr", "mars", "avr", "mai", "juin", "juil", "août", "sept", "oct", "nov", "déc"], k = 0;
    if (ts > 20 * 864e5) for (; mo.getTime() < t1; mo = new Date(Date.UTC(mo.getUTCFullYear(), mo.getUTCMonth() + step, 1)), k++) {
      var x0 = X(mo.getTime()); if (x0 < L + 14 || x0 > W - R - 14) continue;
      g += '<line x1="' + x0.toFixed(1) + '" x2="' + x0.toFixed(1) + '" y1="' + T + '" y2="' + (H - B) + '" stroke="#1c1a12"/><text x="' + x0.toFixed(1) + '" y="' + (H - 6) + '" text-anchor="middle">' + M[mo.getUTCMonth()] + (mo.getUTCMonth() === 0 ? " " + String(mo.getUTCFullYear()).slice(2) : "") + '</text>';
    } else g += '<text x="' + L + '" y="' + (H - 6) + '">' + ser[0].p[0][0].slice(0, 10) + '</text>';
    if (zero) g += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(0).toFixed(1) + '" y2="' + Y(0).toFixed(1) + '" stroke="#8d8878" stroke-width="1" stroke-dasharray="4 3"/>';
    ser.forEach(function (x, i) {
      var c = x.c || "#f2b01e", pts = x.p.map(function (r) { return X(r[2]).toFixed(1) + "," + Y(r[1]).toFixed(1); }), lp = x.p[x.p.length - 1], mn = x.p[0], mx = x.p[0];
      if (i === 0 && ser.length === 1) g += '<polygon points="' + X(x.p[0][2]).toFixed(1) + "," + (H - B) + " " + pts.join(" ") + " " + X(lp[2]).toFixed(1) + "," + (H - B) + '" fill="url(#gr' + id + ')"/>';
      g += '<polyline points="' + pts.join(" ") + '" fill="none" stroke="' + c + '" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/>';
      var ly = Y(lp[1]).toFixed(1);
      g += '<line x1="' + X(lp[2]).toFixed(1) + '" x2="' + (W - R) + '" y1="' + ly + '" y2="' + ly + '" stroke="' + c + '" stroke-opacity=".5" stroke-dasharray="2 3"/><circle cx="' + X(lp[2]).toFixed(1) + '" cy="' + ly + '" r="3" fill="' + c + '" stroke="#060607" stroke-width="1.2"/>';
      g += '<rect x="' + (W - R + 1) + '" y="' + (ly - 8) + '" width="' + (R - 2) + '" height="14" rx="3" fill="' + c + '"/><text x="' + (W - R + 3) + '" y="' + (+ly + 2.5) + '" style="fill:#060607;font-weight:600">' + cvFmt(lp[1], dec) + '</text>';
      if (ser.length === 1) {
        x.p.forEach(function (r) { if (r[1] < mn[1]) mn = r; if (r[1] > mx[1]) mx = r; });
        [[mx, -5], [mn, 11]].forEach(function (q) { var xx = Math.max(L + 18, Math.min(W - R - 18, X(q[0][2]))); g += '<circle cx="' + X(q[0][2]).toFixed(1) + '" cy="' + Y(q[0][1]).toFixed(1) + '" r="2" fill="#060607" stroke="' + c + '"/><text x="' + xx.toFixed(1) + '" y="' + (Y(q[0][1]) + q[1]).toFixed(1) + '" text-anchor="middle" style="fill:#c9c2ad">' + cvFmt(q[0][1], dec) + '</text>'; });
      }
    });
    g += '<line class="cvx" x1="0" x2="0" y1="' + T + '" y2="' + (H - B) + '" stroke="#ece8dc" stroke-opacity=".55" style="display:none"/>';
    ser.forEach(function (x, i) { g += '<circle class="cvd" r="3.5" fill="' + (x.c || "#f2b01e") + '" stroke="#ece8dc" stroke-width="1.2" style="display:none"/>'; });
    CV_DATA[id] = { ser: ser, X: X, Y: Y, t0: t0, ts: ts, W: W, L: L, R: R, dec: dec };
    return '<svg class="cvsvg" data-cv="' + id + '" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Courbe">' + g + "</svg>";
  }
  function renderCourbes() {
    var host = $("courbes"); if (!host) return;
    var bar = $("cvBar"), body = $("cvBody"), key = (AUTO && AUTO.generated) + "|" + CV_PER; if (AUTO && cvKey === key && body.firstChild) return; if (AUTO) cvKey = key;
    if (!AUTO) { $("cvMeta").textContent = "en attente des données du robot"; return; }
    if (!bar.firstChild) {
      bar.innerHTML = CV_PERS.map(function (x) { return '<button type="button" data-per="' + x[0] + '" aria-pressed="' + (x[0] === CV_PER) + '">' + x[1] + "</button>"; }).join("");
      bar.addEventListener("click", function (e) { var b = e.target.closest("button[data-per]"); if (!b) return; CV_PER = b.getAttribute("data-per"); Array.prototype.forEach.call(bar.children, function (c) { c.setAttribute("aria-pressed", c === b ? "true" : "false"); }); renderCourbes(); });
      var tipFor = function (e) {
        var sv = e.target.closest && e.target.closest(".cvsvg"); if (!sv) return;
        var D = CV_DATA[sv.getAttribute("data-cv")], card = sv.closest(".cvc"), tip = card.querySelector(".cvtip"), ln = sv.querySelector(".cvx"); if (!D) return;
        var bb = sv.getBoundingClientRect(), fx = Math.max(0, Math.min(1, (e.clientX - bb.left) / bb.width)), t = D.t0 + ((fx * D.W - D.L) / (D.W - D.L - D.R)) * D.ts, parts = [];
        var dots = sv.querySelectorAll(".cvd"); D.ser.forEach(function (x, i) { var best = x.p[0]; x.p.forEach(function (r) { if (Math.abs(r[2] - t) < Math.abs(best[2] - t)) best = r; }); parts.push((x.nm ? x.nm + " " : "") + cvFmt(best[1], D.dec) + " · " + best[0].slice(0, 10)); if (dots[i]) { dots[i].setAttribute("cx", D.X(best[2])); dots[i].setAttribute("cy", D.Y(best[1])); dots[i].style.display = ""; } if (x === D.ser[0]) { ln.setAttribute("x1", D.X(best[2])); ln.setAttribute("x2", D.X(best[2])); ln.style.display = ""; } });
        tip.textContent = parts.join("  |  "); tip.style.display = "block";
      };
      body.addEventListener("pointermove", tipFor); body.addEventListener("pointerdown", tipFor);
      body.addEventListener("pointerleave", function () { Array.prototype.forEach.call(body.querySelectorAll(".cvtip"), function (t) { t.style.display = "none"; }); Array.prototype.forEach.call(body.querySelectorAll(".cvx,.cvd"), function (t) { t.style.display = "none"; }); });
    }
    var h = "", n = 0, miss = [], lastD = "";
    CV.forEach(function (grp) {
      var cards = "";
      grp[1].forEach(function (c, ci) {
        var raw = c.s(), ser = [];
        raw.forEach(function (x) { var p = cvCut(x.p); if (p && p.length >= 3) ser.push({ p: p.map(function (r) { return [r[0], r[1]]; }), nm: x.nm, c: x.c }); });
        if (!ser.length) { miss.push(c.n); return; }
        n++; var f = ser[0].p, a = f[0][1], z = f[f.length - 1][1], ch = z - a, id = "cv" + CV.indexOf(grp) + "_" + ci;
        if (f[f.length - 1][0] > lastD) lastD = f[f.length - 1][0];
        var chTxt = c.u === " %" || c.u === " pt" || c.u === "" && Math.abs(a) < 20 && c.zero ? (ch >= 0 ? "+" : "−") + fmt(Math.abs(ch), c.d < 1 ? 1 : 2) + (c.u === " %" ? " pt" : c.u) : (a ? (ch >= 0 ? "+" : "−") + fmt(Math.abs(ch / Math.abs(a)) * 100, 1) + " %" : "–");
        var leg = ser.length > 1 ? '<div class="cvleg">' + ser.map(function (x) { return '<span><i style="background:' + x.c + '"></i>' + x.nm + "</span>"; }).join("") + "</div>" : "";
        cards += '<div class="cvc"><div class="cvh"><b>' + esc(c.n) + '</b><span class="cvv">' + (ser.length > 1 ? "" : cvFmt(z, c.d) + esc(c.u.charAt(0) === " " || !c.u ? c.u : " " + c.u)) + '</span></div><div class="cvs"><span>' + f[f.length - 1][0].slice(0, 10) + '</span><span class="' + (ch >= 0 ? "up" : "down") + '">' + (ser.length > 1 ? "" : chTxt + " sur la période") + "</span></div>" + leg + cvDraw(id, ser, c.zero, c.d) + '<div class="cvtip"></div></div>';
      });
      if (cards) h += '<h3 class="cvg">' + esc(grp[0]) + '</h3><div class="cvgrid">' + cards + "</div>";
    });
    body.innerHTML = h || '<p class="note">Aucune série disponible pour le moment.</p>';
    $("cvMeta").textContent = n + " courbes · robot " + (AUTO.generated || "").slice(0, 16).replace("T", " ") + " UTC" + (miss.length ? " · indisponibles : " + miss.join(", ") : "");
  }
  function renderSeas() {
    var sel = $("seasSel");
    if (!SEAS) { $("seasMeta").textContent = "indisponible"; $("seasBars").innerHTML = '<p class="note">Fichier de saisonnalité introuvable (' + esc(seasErr) + ").</p>"; return; }
    if (!sel.options.length) {
      var order = ["XAUUSD", "EURUSD", "GBPUSD", "USDJPY", "USDCHF", "AUDUSD", "USDCAD", "NZDUSD"];
      sel.innerHTML = order.filter(function (k) { return SEAS.series[k]; }).map(function (k) { return '<option value="' + k + '">' + k.slice(0, 3) + "/" + k.slice(3) + "</option>"; }).join("");
      sel.addEventListener("change", renderSeas);
    }
    var k = sel.value, s = SEAS.series[k], mo = new Date().getMonth();
    if (!s) return;
    var age = ageDays(SEAS.generated.slice(0, 10));
    $("seasMeta").innerHTML = SEAS.years[0] + "–" + SEAS.years[1] + " · calculé le " + shortD(SEAS.generated.slice(0, 10)) + " " + badge(age <= 10 ? "ok" : age <= 30 ? "old" : "ko");
    $("seasBasis").textContent = s.basis + " · dernier point " + s.asof;
    var mx = Math.max.apply(null, s.monthly.map(function (x) { return x ? Math.abs(x.avg) : 0; })) || 1;
    $("seasBars").innerHTML = s.monthly.map(function (x, i) {
      if (!x) return '<div class="bcol"></div>';
      var h = Math.abs(x.avg) / mx * 48;
      return '<div class="bcol' + (i === mo ? " cur" : "") + '" title="' + MOIS[i] + " : " + pct(x.avg) + ", positif " + x.win + ' % des années"><span class="zero"></span><i style="background:' + (x.avg >= 0 ? "var(--up)" : "var(--down)") + ";height:" + h.toFixed(1) + "%;" + (x.avg >= 0 ? "bottom:50%" : "top:50%") + '"></i></div>';
    }).join("");
    $("seasLab").innerHTML = MOIS.map(function (m, i) { return "<span" + (i === mo ? ' style="color:var(--amber)"' : "") + ">" + m.slice(0, 3) + "</span>"; }).join("");
    $("seasTbl").innerHTML = '<thead><tr><th>Mois</th><th class="r">Moyenne</th><th class="r">Médiane</th><th class="r">Années +</th><th class="r">' + new Date().getFullYear() + "</th></tr></thead><tbody>" + s.monthly.map(function (x, i) {
      if (!x) return "";
      var c = s.cur && s.cur[i];
      return "<tr" + (i === mo ? ' style="background:var(--amber-soft)"' : "") + "><td>" + MOIS[i] + '</td><td class="r num ' + cls(x.avg) + '">' + pct(x.avg) + '</td><td class="r num ' + cls(x.med) + '">' + pct(x.med) + '</td><td class="r num">' + x.win + " % <small>(" + x.n + ')</small></td><td class="r num ' + (c == null ? "" : cls(c)) + '">' + (c == null ? "–" : pct(c)) + "</td></tr>";
    }).join("") + "</tbody>";
    if (s.weekly) {
      var wm = Math.max.apply(null, s.weekly.map(function (x) { return x ? Math.abs(x.avg) : 0; })) || 1, cw = isoWeek(new Date());
      var cell = function (x, i) { return x ? '<i title="Semaine ' + (i + 1) + " : " + pct(x.avg) + ", positive " + x.win + ' % des années" style="background:' + (x.avg >= 0 ? "rgba(61,220,151," : "rgba(255,92,79,") + (0.15 + 0.85 * Math.abs(x.avg) / wm).toFixed(2) + ")" + (i + 1 === cw ? ";outline:1px solid var(--amber)" : "") + '"></i>' : "<i></i>"; };
      $("seasWeek").innerHTML = '<p class="note" style="border-top:0">Par semaine de l\'année (1 à 52), semaine actuelle encadrée : vert = semaine en moyenne positive.</p><div class="wk">' + s.weekly.slice(0, 26).map(cell).join("") + '</div><div class="wk">' + s.weekly.slice(26).map(function (x, i) { return cell(x, i + 26); }).join("") + "</div>";
    } else $("seasWeek").innerHTML = '<p class="note">Pas de saisonnalité hebdomadaire pour l\'or : aucune source gratuite de clôtures quotidiennes sur 20 ans n\'a été validée.</p>';
  }
  function isoWeek(d) { var t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())), dn = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - dn); var y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1)); return Math.ceil(((t - y0) / 864e5 + 1) / 7); }

  /* ---------- Calendrier économique ---------- */
  var CAL_TYPES = [["", "Tous"], ["CPI|PCE|PPI|Inflation|HICP", "Inflation"], ["Non-Farm|Employment|Unemployment|Claims|Payroll|Jobless|Earnings", "Emploi"], ["GDP", "PIB"],
    ["Rate|FOMC|Monetary|Cash Rate|Press Conference|Minutes|Statement|Speaks", "Banques centrales"], ["PMI|ISM", "PMI"], ["Retail Sales", "Ventes au détail"], ["Confidence|Sentiment", "Confiance"]];
  var CAL_CUR = ["USD", "EUR", "GBP", "JPY", "CHF", "AUD", "CAD", "NZD", "CNY"], calCur = {};
  CAL_CUR.forEach(function (c) { calCur[c] = c !== "CNY"; });
  function numOf(s) { var m = /-?\d+(\.\d+)?/.exec(String(s || "").replace(",", ".")); return m ? parseFloat(m[0]) : null; }
  function initCal() {
    $("calType").innerHTML = CAL_TYPES.map(function (t, i) { return '<option value="' + i + '">' + t[1] + "</option>"; }).join("");
    $("calCur").innerHTML = CAL_CUR.map(function (c) { return '<label class="chk"><input type="checkbox" data-c="' + c + '"' + (calCur[c] ? " checked" : "") + ">" + c + "</label>"; }).join(" ");
    ["calImp", "calType", "calPast"].forEach(function (id) { $(id).addEventListener("change", renderCal); });
    $("calWk").addEventListener("click", function (e) { var b = e.target.closest("[data-calwk]"); if (!b) return; CAL_WK = +b.getAttribute("data-calwk"); [].forEach.call(this.querySelectorAll("[data-calwk]"), function (x) { x.setAttribute("aria-pressed", String(x === b)); }); renderCal(); });
    $("calQ").addEventListener("input", renderCal);
    $("calCur").addEventListener("change", function (e) { var c = e.target.getAttribute("data-c"); if (c) { calCur[c] = e.target.checked; renderCal(); } });
    $("calTV").addEventListener("click", function () {
      tvEmbed($("calTVBox"), "embed-widget-events.js", { colorTheme: "dark", isTransparent: true, width: "100%", height: 520, locale: "fr", importanceFilter: "0,1", countryFilter: "us,eu,gb,jp,ch,au,ca,nz,cn" }, "Calendrier TradingView");
      this.disabled = true;
    });
  }
  /* Chiffre réellement publié : Forex Factory ne le donne pas, on le prend à la source officielle quand le robot l'a (même mois de référence) */
  var OFF_MAP = [["USD", /^CPI y\/y$/, "us_cpi", "%"], ["USD", /^Core CPI y\/y$/, "us_core", "%"], ["USD", /^Unemployment Rate$/, "us_unemp", "%"], ["USD", /^Non-Farm Employment Change$/, "us_nfp", "K"],
    ["GBP", /^CPI y\/y$/, "cpi_GB", "%"], ["CAD", /^CPI y\/y$/, "cpi_CA", "%"], ["EUR", /^(CPI Flash Estimate y\/y|Final CPI y\/y)$/, "cpi_EZ", "%"]];
  function officialActual(e) {
    if (!AUTO || Date.parse(e.d) > Date.now()) return null;
    var m = OFF_MAP.filter(function (x) { return x[0] === e.c && x[1].test(e.t); })[0]; if (!m) return null;
    var o = m[2].indexOf("us_") === 0 ? AUTO.derived && AUTO.derived[m[2]] : AUTO.national && AUTO.national[m[2]]; if (!o || o.v === null || o.v === undefined) return null;
    if (mIdx(o.asof) !== mIdx(String(e.d).slice(0, 10)) - 1) return null; /* le chiffre doit porter sur le mois précédant la publication */
    return (m[3] === "K" ? Math.round(o.v) : (Math.round(o.v * 10) / 10).toFixed(1)) + m[3];
  }
  /* Calendrier façon Forex Factory (8 nov. 2026) : semaine du lundi au dimanche, jour en colonne, impact en couleur,
     réel en vert / rouge selon l'effet pour la devise, précédent révisé signalé, fiche d'analyse détaillée au toucher. */
  var CAL_WK = 0;
  /* adjudications et chiffres de détail : impact faible comme sur Forex Factory (sauf rendement des 10 et 30 ans) */
  function calImpOf(e) { if (/Auction|Bid-to-Cover|Allotted|Total Accepted|MBA |Mortgage (Rate|Market|Applications|Points)|Redbook|API Crude|EIA (?!Crude Oil Stocks Change)|Baker Hughes|Total Vehicle|Foreign Bond Investment|Stock Investment by Foreigners/i.test(e.t) && !/^(10|30)-Year (Note|Bond) Auction$/i.test(e.t)) return "Low"; return e.i || "Low"; }
  function calGood(e, a, f) { var pb = (typeof PB !== "undefined" ? PB.filter(function (p) { return p[0].test(e.t); })[0] : null), dir = pb ? pb[3] : (/Unemployment|Claims|Jobless|Inventories/i.test(e.t) ? -1 : 1); return a === f ? 0 : (a > f ? 1 : -1) * (dir || 1); }
  function renderCal() {
    var c = AUTO && AUTO.calendar, tb = $("calTbl");
    if (!c || !c.events || !c.events.length) { tb.innerHTML = '<tbody><tr><td>Pas de calendrier du robot pour l\'instant.</td></tr></tbody>'; $("calMeta").textContent = "robot : en attente"; $("calSurp").innerHTML = ""; return; }
    var imp = $("calImp").value, ty = CAL_TYPES[+$("calType").value][0], rx = ty ? new RegExp(ty, "i") : null, q = $("calQ").value.trim().toLowerCase(), now = Date.now();
    var d0 = new Date(); d0.setHours(0, 0, 0, 0); d0.setDate(d0.getDate() - ((d0.getDay() + 6) % 7) + 7 * CAL_WK); var wStart = d0.getTime(), wEnd = wStart + 7 * 864e5;
    c.events.forEach(function (e) { if (!e.a) { var o = officialActual(e); if (o) { e.a = o; e.ao = true; } } });
    /* précédent révisé : chiffre réel de la publication précédente du même indicateur, différent du « précédent » annoncé */
    var byK = {};
    c.events.slice().sort(function (x, y) { return Date.parse(x.d) - Date.parse(y.d); }).forEach(function (e) { var k = e.c + "|" + e.t; if (byK[k] && byK[k].a) e._prevA = byK[k].a; byK[k] = e; });
    var rows = c.events.filter(function (e) {
      var t = Date.parse(e.d);
      if (t < wStart || t >= wEnd) return false;
      var ie = calImpOf(e);
      if (imp === "High" && ie !== "High") return false;
      if (imp === "Medium" && ie !== "High" && ie !== "Medium") return false;
      if (calCur[e.c] === false || (calCur[e.c] === undefined && e.c !== "All")) return false;
      if (rx && !rx.test(e.t)) return false;
      if (q && (e.t + " " + frEvent(e.t).t).toLowerCase().indexOf(q) < 0) return false;
      return true;
    }).sort(function (x, y) { return Date.parse(x.d) - Date.parse(y.d); });
    var dec = function (s) { return esc(String(s === null || s === undefined ? "" : s).replace(/(\d)\.(\d)/g, "$1,$2")); };
    var IMPL = { High: "Impact fort", Medium: "Impact moyen", Low: "Impact faible", Holiday: "Jour férié" };
    var byDay = [], cur = null;
    rows.forEach(function (e) { var t = new Date(e.d), dk = t.toDateString(); if (!cur || cur.k !== dk) { cur = { k: dk, t: t, L: [] }; byDay.push(cur); } cur.L.push(e); });
    var nextIdx = rows.findIndex ? rows.findIndex(function (e) { return Date.parse(e.d) >= now; }) : -1, nextEv = nextIdx >= 0 ? rows[nextIdx] : null;
    var body = byDay.map(function (D, di) {
      var lab = D.t.toLocaleDateString("fr-FR", { weekday: "short" }).replace(".", ""), lab2 = D.t.toLocaleDateString("fr-FR", { day: "numeric", month: "long" }), today = D.t.toDateString() === new Date().toDateString();
      var lastTime = "";
      return D.L.map(function (e, i) {
        var t = new Date(e.d), hh = t.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }), allDay = /holiday|bank holiday|election/i.test(e.t) || (e.i === "Holiday");
        var tm = allDay ? "Toute la journée" : hh; var showT = tm !== lastTime; lastTime = tm;
        var a = numOf(e.a), f = numOf(e.f), pv = numOf(e.p), g = a !== null && f !== null ? calGood(e, a, f) : 0;
        var rev = "", pa = numOf(e._prevA);
        if (pa !== null && pv !== null && Math.abs(pa - pv) > 1e-9) { var gr = calGood(e, pv, pa); rev = ' <span class="calrev ' + (gr > 0 ? "up" : gr < 0 ? "down" : "") + '" title="Révisé : publié à ' + dec(e._prevA) + ", corrigé à " + dec(e.p) + '">◂</span>'; }
        var isNext = nextEv === e, past = t.getTime() < now;
        return '<tr data-det="ev:' + c.events.indexOf(e) + '" class="calrow ff' + (past ? " past" : "") + (isNext ? " calnext" : "") + (i === 0 ? " dfirst" : "") + (today ? " today" : "") + '">' +
          (i === 0 ? '<td class="calday" rowspan="' + D.L.length + '"><b>' + lab + "</b><small>" + lab2 + "</small></td>" : "") +
          '<td class="num caltime">' + (showT ? (isNext ? '<span class="calnx">Prochain</span>' : "") + tm : "") + "</td>" +
          "<td><b>" + esc(e.c) + "</b></td>" +
          '<td class="c"><span class="ffimp ' + esc(calImpOf(e)) + '" title="' + (IMPL[calImpOf(e)] || "Impact faible") + '" aria-label="' + (IMPL[calImpOf(e)] || "Impact faible") + '"></span></td>' +
          '<td class="calev" title="' + esc(e.t) + '">' + esc(frEvent(e.t).t) + '<span class="calmob">' + (e.a ? 'Réel <b class="' + (g > 0 ? "up" : g < 0 ? "down" : "") + '">' + dec(e.a) + "</b> · " : "") + (e.f ? "Prévu " + dec(e.f) + " · " : "") + (e.p ? "Préc. " + dec(e.p) + rev : "") + "</span></td>" +
          '<td class="r num calA ' + (g > 0 ? "up" : g < 0 ? "down" : "") + '">' + (e.a ? dec(e.a) + (e.ao ? ' <small title="Chiffre officiel relevé par le robot">off.</small>' : "") : "") + "</td>" +
          '<td class="r num">' + dec(e.f) + "</td>" +
          '<td class="r num">' + dec(e.p) + rev + "</td>" +
          '<td class="c calic"><button type="button" class="calbtn" data-calx="spec:' + c.events.indexOf(e) + '" aria-expanded="false" title="Détails de l\'indicateur" aria-label="Détails de l\'indicateur">📁</button><button type="button" class="calbtn" data-calx="graph:' + c.events.indexOf(e) + '" aria-expanded="false" title="Graphique : réel contre prévu" aria-label="Graphique">📊</button></td></tr>';
      }).join("");
    }).join("");
    tb.className = "caltbl";
    tb.innerHTML = '<thead><tr><th>Date</th><th>Heure</th><th>Dev.</th><th class="c">Impact</th><th>Événement</th><th class="r">Réel</th><th class="r">Prévu</th><th class="r">Précédent</th><th class="c">Détails</th></tr></thead><tbody>' +
      (body || '<tr><td colspan="9">Aucun événement cette semaine avec ces filtres.</td></tr>') + "</tbody>";
    var fa = ageDays(c.fetched.slice(0, 10)), st = fa <= 1 ? "ok" : fa <= 8 ? "old" : "ko";
    $("calMeta").innerHTML = "relevé " + shortD(c.fetched.slice(0, 10)) + " " + badge(st);
    renderSurprise(c.events);
  }
  /* Indice de surprise maison : réel vs prévu sur les publications de la semaine (pas l'indice Citi, payant). */
  function renderSurprise(evs) {
    var inv = /Unemployment|Claims|Jobless/i, sc = {};
    evs.forEach(function (e) {
      if (e.i !== "High" && e.i !== "Medium") return;
      var a = numOf(e.a), f = numOf(e.f); if (a === null || f === null || a === f) return;
      var s = (a > f ? 1 : -1) * (inv.test(e.t) ? -1 : 1);
      sc[e.c] = sc[e.c] || { s: 0, n: 0 }; sc[e.c].s += s; sc[e.c].n++;
    });
    var ks = Object.keys(sc);
    $("calSurp").innerHTML = ks.length ? '<p class="note">Surprises de la période (maison, impact moyen et fort) : ' + ks.map(function (k) { var x = sc[k]; return "<b>" + k + "</b> <span class=\"" + cls(x.s) + "\">" + (x.s > 0 ? "+" : x.s < 0 ? "−" : "") + Math.abs(x.s) + "</span>/" + x.n; }).join(" · ") + ". Positif = chiffres meilleurs que prévu pour la devise (chômage inversé). Ce n'est pas l'indice de surprise Citi.</p>" : "";
  }

  /* ---------- Widgets TradingView à la demande ---------- */
  function tvEmbed(box, file, cfg, label) {
    box.innerHTML = ""; box.className = "tv-box";
    var wrap = document.createElement("div"); wrap.className = "tradingview-widget-container";
    var w = document.createElement("div"); w.className = "tradingview-widget-container__widget"; wrap.appendChild(w);
    var s = document.createElement("script"); s.async = true; s.src = "https://s3.tradingview.com/external-embedding/" + file; s.innerHTML = JSON.stringify(cfg);
    var fb = function () { if (box.querySelector("iframe") || box.querySelector(".tv-fb")) return; var d = document.createElement("div"); d.className = "tv-fb"; d.textContent = label + " non chargé (réseau, bloqueur de publicités ou aperçu protégé)."; box.appendChild(d); };
    s.onerror = fb; wrap.appendChild(s); box.appendChild(wrap); setTimeout(fb, 10000);
  }

  /* ---------- Carte thermique, corrélations, volatilité (taux BCE) ---------- */
  var hmWin = 1;
  function renderHeat() {
    var ds = dates(), n = ds.length; if (n < 3) return;
    var i0 = Math.max(0, n - 1 - hmWin), a = state.data[ds[i0]], b = state.data[ds[n - 1]], C = ORDER;
    var h = '<thead><tr><th class="h">Base \\ Cote</th>' + C.map(function (c) { return "<th>" + c + "</th>"; }).join("") + "</tr></thead><tbody>";
    C.forEach(function (r) {
      h += '<tr><th class="h">' + r + "</th>";
      C.forEach(function (c) {
        if (r === c) { h += '<td style="color:var(--muted)">·</td>'; return; }
        var v = ((R(b, c) / R(b, r)) / (R(a, c) / R(a, r)) - 1) * 100, k = Math.min(1, Math.abs(v) / (hmWin === 1 ? 0.8 : hmWin === 5 ? 1.8 : 3.5));
        h += '<td title="' + r + "/" + c + " : " + pct(v) + '" style="background:' + (v >= 0 ? "rgba(61,220,151," : "rgba(255,92,79,") + (0.08 + 0.6 * k).toFixed(2) + ')">' + (v >= 0 ? "+" : "−") + Math.abs(v).toFixed(2).replace(".", ",") + "</td>";
      });
      h += "</tr>";
    });
    $("hmTbl").innerHTML = h + "</tbody>";
    $("hmNote").innerHTML = "Variation de la devise en ligne face à la devise en colonne, du " + shortD(ds[i0]) + " au " + shortD(ds[n - 1]) + " (fixings BCE" + (state.live ? ", à jour" : ", instantané hors ligne") + "). Ligne très verte = devise forte partout.";
  }
  function rets(p) { var s = series(p), out = []; for (var i = 1; i < s.length; i++) out.push(Math.log(s[i].v / s[i - 1].v)); return out; }
  function corr(x, y) { var n = Math.min(x.length, y.length); x = x.slice(-n); y = y.slice(-n); var mx = mean(x), my = mean(y), sxy = 0, sx = 0, sy = 0; for (var i = 0; i < n; i++) { sxy += (x[i] - mx) * (y[i] - my); sx += Math.pow(x[i] - mx, 2); sy += Math.pow(y[i] - my, 2); } return sx && sy ? sxy / Math.sqrt(sx * sy) : 0; }
  function renderCorr() {
    var ds = dates(); if (ds.length < 10) return;
    var R_ = {}; PAIRS.forEach(function (p) { R_[p.id] = rets(p); });
    var h = '<thead><tr><th class="h"></th>' + PAIRS.map(function (p) { return "<th>" + p.id.slice(0, 3) + "<br>" + p.id.slice(3) + "</th>"; }).join("") + "</tr></thead><tbody>";
    PAIRS.forEach(function (p) {
      h += '<tr><th class="h">' + p.n + "</th>";
      PAIRS.forEach(function (q) {
        var c = p === q ? 1 : corr(R_[p.id], R_[q.id]);
        h += '<td style="background:' + (c >= 0 ? "rgba(242,176,30," : "rgba(77,163,255,") + (Math.abs(c) * 0.55).toFixed(2) + ')">' + (p === q ? "1" : c.toFixed(2).replace(".", ",").replace("-", "−")) + "</td>";
      });
      h += "</tr>";
    });
    $("corTbl").innerHTML = h + "</tbody>";
    $("corMeta").textContent = (ds.length - 1) + " variations · " + shortD(ds[0]) + " → " + shortD(ds[ds.length - 1]);
  }
  function renderVol() {
    var ds = dates();
    if (ds.length < 22) { $("volTbl").innerHTML = '<tbody><tr><td>Pas assez de fixings chargés (' + ds.length + ' points, il en faut 22). Le calcul apparaît dès que les taux BCE du jour sont chargés.</td></tr></tbody>'; return; }
    $("volTbl").innerHTML = '<thead><tr><th>Paire</th><th class="r">Vol. annualisée</th><th class="r">Moy. / jour</th><th class="r">Stop indicatif (×1,5)</th></tr></thead><tbody>' + PAIRS.map(function (p) {
      var s = series(p).slice(-21), r = [], ad = [];
      for (var i = 1; i < s.length; i++) { r.push(Math.log(s[i].v / s[i - 1].v)); ad.push(Math.abs(s[i].v - s[i - 1].v) / pipSize(p)); }
      var m = mean(r), sd = Math.sqrt(r.reduce(function (a, x) { return a + Math.pow(x - m, 2); }, 0) / (r.length - 1)), mov = mean(ad);
      return "<tr><td><b>" + p.n + '</b></td><td class="r num">' + fmt(sd * Math.sqrt(252) * 100, 1) + ' %</td><td class="r num">' + fmt(mov, 0) + ' pips</td><td class="r num">' + fmt(mov * 1.5, 0) + " pips</td></tr>";
    }).join("") + "</tbody>";
  }

  /* ---------- Carte du monde ---------- */
  var WMAP = null, mapSel = "", EZ = ["AUT", "BEL", "BGR", "HRV", "CYP", "EST", "FIN", "FRA", "DEU", "GRC", "IRL", "ITA", "LVA", "LTU", "LUX", "MLT", "NLD", "PRT", "SVK", "SVN", "ESP"];
  var MAJ = { USA: "USD", GBR: "GBP", JPN: "JPY", CHE: "CHF", AUS: "AUD", CAN: "CAD", NZL: "NZD" };
  var MAPIND = [["ship", "Trafic maritime (détroits, pétroliers)", ""], ["inf", "Inflation (dernière année)", " %"], ["gdp", "Croissance du PIB", " %"], ["unemp", "Chômage", " %"], ["ca", "Compte courant (% PIB)", " %"], ["lend", "Taux prêteur bancaire", " %"], ["res", "Réserves des banques centrales", " Md $"], ["resg", "Part de l'or dans les réserves", " %"], ["geo", "Géopolitique : tension par pays (24 h)", ""], ["gpr", "Risque géopolitique GPR (44 pays, mensuel)", ""], ["adv", "Avis de voyage officiels (niveaux 1 à 4)", ""]];
  function loadMap() {
    var urls = AUTO_URLS.map(function (u) { return u.replace("macro.json", "world-map.json"); }), p = Promise.reject(new Error("start"));
    urls.forEach(function (u) { p = p.catch(function () { return getJson(u).then(function (j) { if (!j || !j.c) throw new Error("format"); return j; }); }); });
    return p.then(function (j) { WMAP = j; if (!curBr) renderDashBlock("g8"); drawMap(); renderReserves(); renderGeo(); renderGeo2(); }).catch(function (e) { $("mapBox").innerHTML = '<p class="note">Carte non chargée (' + esc(e && e.message) + ").</p>"; $("mapMeta").textContent = "indisponible"; });
  }
  function initMap() {
    $("mapInd").innerHTML = MAPIND.map(function (m, i) { return '<option value="' + i + '">' + m[1] + "</option>"; }).join("");
    $("mapInd").value = "8";
    $("mapInd").addEventListener("change", function () { mapPt = ""; geoPt = -1; drawMap(); });
    $("mapCty").addEventListener("change", function () { mapSel = this.value; if (MAPIND[+$("mapInd").value][0] === "ship") $("mapInd").value = "1"; drawMap(); });
    $("mapBox").addEventListener("click", function (e) {
      var gh = e.target.closest && e.target.closest("[data-h]");
      if (gh) { geoPt = +gh.getAttribute("data-h"); mapSel = ""; drawMap(); popOpen(popHot(geoPt), e); return; }
      var gq = e.target.closest && e.target.closest("[data-q]");
      if (gq) { popOpen(popQuake(+gq.getAttribute("data-q")), e); return; }
      var pt = e.target.closest && e.target.closest("[data-p]");
      if (pt) { mapPt = pt.getAttribute("data-p"); drawMap(); popOpen(popStrait(mapPt), e); return; }
      var a = e.target.getAttribute && e.target.getAttribute("data-c"); if (a) { mapSel = a; geoPt = -1; $("mapCty").value = a; drawMap(); popOpen(popCountry(a), e); return; }
      popClose();
    });
    $("mapInfo").addEventListener("click", function (e) {
      var ez = e.target.closest && e.target.closest("button[data-ezgo]"); if (ez) { openPanel(ez.getAttribute("data-ezgo")); return; }
      var b = e.target.closest && e.target.closest("button[data-live]"); if (!b) return;
      var q = b.getAttribute("data-live").split(","); vesselMap($("mapLive"), +q[0], +q[1], +q[2], b.getAttribute("data-name"));
    });
  }
  var mapPt = "";
  /* Carte VesselFinder en temps réel (positions AIS), centrée sur un point. */
  function vesselMap(box, lat, lon, zoom, label) {
    var doc = '<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;background:#0d0d0f}</style></head><body><script>var width="100%";var height="420";var latitude="' + lat + '";var longitude="' + lon + '";var zoom="' + zoom + '";var names=false;<\/script><script src="https://www.vesselfinder.com/aismap.js"><\/script></body></html>';
    var f = document.createElement("iframe"); f.setAttribute("title", "Navires en direct : " + label); f.style.cssText = "width:100%;height:430px;border:0;display:block;background:#0d0d0f";
    f.srcdoc = doc; box.innerHTML = '<p class="note" style="border-top:0">Navires en temps réel autour de : <b>' + esc(label) + "</b> (VesselFinder, positions AIS). Cliquez sur un navire pour voir son type (pétrolier, porte-conteneurs…).</p>"; box.appendChild(f);
    box.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
  function straitStats(name) {
    var s = AUTO && AUTO.shipping && AUTO.shipping.c && AUTO.shipping.c[name]; if (!s || !s.length) return null;
    var av = function (a) { a = a.filter(function (x) { return typeof x === "number"; }); return a.length ? a.reduce(function (p, q) { return p + q; }, 0) / a.length : null; };
    var l7 = s.slice(-7), p7 = s.slice(-14, -7), a = av(l7.map(function (x) { return x[1]; })), b = av(p7.map(function (x) { return x[1]; }));
    return { a: a, ch: a !== null && b ? (a / b - 1) * 100 : null, tk: av(l7.map(function (x) { return x[2]; })), tkPrev: av(p7.map(function (x) { return x[2]; })), cap: av(l7.map(function (x) { return x[4]; })), last: s[s.length - 1][0], sp: s.slice(-30) };
  }
  function drawShipMap() {
    var pts = WMAP.pts || {}, names = Object.keys(pts), mx = 1;
    var st = {}; names.forEach(function (n) { st[n] = straitStats(n); if (st[n] && st[n].a > mx) mx = st[n].a; });
    var circles = names.map(function (n) {
      var p = pts[n], x = st[n], r = x ? 4 + 16 * Math.sqrt(x.a / mx) : 4, col = !x || x.ch === null ? "#8d8878" : x.ch <= -15 ? "#ff5c4f" : x.ch <= -5 ? "#e07a3a" : x.ch < 5 ? "#f2b01e" : "#3ddc97";
      return '<g data-p="' + esc(n) + '" style="cursor:pointer"><circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + r.toFixed(1) + '" fill="' + col + '" fill-opacity=".55" stroke="' + (n === mapPt ? "#ece8dc" : col) + '" stroke-width="' + (n === mapPt ? 2.2 : 1) + '"><title>' + esc(shipName(n).fr) + (x ? " : " + fmt(x.a, 0) + " navires/jour, dont " + fmt(x.tk || 0, 0) + " pétroliers" + (x.ch === null ? "" : ", " + pct(x.ch) + " sur 7 j") : " : pas de donnée") + "</title></circle></g>";
    }).join("");
    $("mapBox").innerHTML = '<svg viewBox="0 0 ' + WMAP.w + " " + WMAP.h + '" role="img" aria-label="Carte du trafic maritime mondial">' + WMAP.c.map(function (c) { return '<path d="' + c[2] + '" fill="#1e1d1a" data-c="' + c[0] + '"></path>'; }).join("") + circles + "</svg>";
    var sh = AUTO && AUTO.shipping;
    $("mapLeg").innerHTML = '<span><i style="background:#ff5c4f"></i> trafic en chute (−15 % ou plus)</span><span><i style="background:#e07a3a"></i> en baisse</span><span><i style="background:#f2b01e"></i> stable</span><span><i style="background:#3ddc97"></i> en hausse</span><span>taille = navires par jour</span>' + (sh ? "<span>FMI PortWatch, jusqu'au " + shortD(sh.asof) + " " + badge(ageDays(sh.asof) <= 10 ? "ok" : "old") + "</span>" : "");
    $("mapMeta").textContent = sh ? names.filter(function (n) { return st[n]; }).length + " passages · données du " + shortD(sh.asof) : "trafic : robot en attente";
    if (mapPt) {
      var x = st[mapPt], p = pts[mapPt], nm = shipName(mapPt).fr;
      $("mapInfo").innerHTML = "<h3>" + esc(nm) + '</h3><div class="kv">' + (x ? "<span>Navires par jour (moy. 7 j)</span><b>" + fmt(x.a, 0) + "</b><span>Variation sur 7 jours</span><b class=\"" + (x.ch === null ? "" : cls(x.ch)) + "\">" + (x.ch === null ? "–" : pct(x.ch)) + "</b><span>Pétroliers par jour</span><b>" + (x.tk === null ? "–" : fmt(x.tk, 0)) + (x.tkPrev ? " <small>(" + pct((x.tk / x.tkPrev - 1) * 100) + ")</small>" : "") + "</b><span>Volume transporté (moy. 7 j)</span><b>" + (x.cap ? fmtN(x.cap / 1e6, 2) + " Mt/jour" : "–") + "</b><span>Dernier jour connu</span><b>" + shortD(x.last) + "</b>" : "<span>Pas de donnée du robot</span><b>–</b>") + "</div>" +
        (x && x.sp.length > 3 ? '<div class="pair-name" style="margin:10px 0 4px">30 derniers jours</div>' + spark(x.sp.map(function (q) { return { v: q[1] || 0 }; })).replace('class="spark"', 'class="spark" style="width:100%;height:60px"') : "") +
        '<div style="margin-top:10px"><button type="button" class="btn" data-live="' + p[2] + "," + p[3] + ',8" data-name="' + esc(nm) + '">Voir les navires en direct ici</button></div>';
    } else $("mapInfo").innerHTML = '<p class="hint">Touchez un cercle pour voir le trafic d\'un détroit et ouvrir la carte des navires en temps réel. Une chute brutale à Ormuz, Bab el-Mandeb ou Suez signale un risque sur le pétrole, souvent favorable à l\'or.</p>';
  }
  function fillCty() {
    var cty = $("mapCty");
    if (cty.options.length <= 1) cty.innerHTML += '<option value="EZ">— Zone euro (21 pays) —</option>' + WMAP.c.filter(function (c) { return c[0]; }).sort(function (a, b) { return a[1].localeCompare(b[1], "fr"); }).map(function (c) { return '<option value="' + c[0] + '">' + esc(c[1]) + "</option>"; }).join("");
  }
  function drawMap() {
    if (!WMAP) return;
    var W = (AUTO && AUTO.world) || {}, mi = MAPIND[+$("mapInd").value], key = mi[0];
    if (key === "ship") { drawShipMap(); return; }
    if (key === "geo" || key === "gpr" || key === "adv") { fillCty(); drawGeoMap(key); return; }
    var vals = WMAP.c.map(function (c) { var x = W[c[0]] && W[c[0]][key]; return x ? x[0] : null; }).filter(function (v) { return v !== null; }).sort(function (a, b) { return a - b; });
    var q = function (p) { return vals.length ? vals[Math.floor(p * (vals.length - 1))] : 0; }, cuts = [q(0.2), q(0.4), q(0.6), q(0.8)];
    var pal = key === "unemp" || key === "inf" || key === "inf_f" || key === "lend" ? ["#2a3b2f", "#3f5a33", "#7a6a1e", "#a8521f", "#c4382e"] : ["#c4382e", "#a8521f", "#7a6a1e", "#3f5a33", "#2fb27a"];
    var col = function (v) { if (v === null) return "#1a1a1d"; var i = 0; while (i < 4 && v > cuts[i]) i++; return pal[i]; };
    fillCty();
    $("mapBox").innerHTML = '<svg viewBox="0 0 ' + WMAP.w + " " + WMAP.h + '" role="img" aria-label="Carte du monde : ' + esc(mi[1]) + '">' + WMAP.c.map(function (c) {
      var x = W[c[0]] && W[c[0]][key];
      return '<path d="' + c[2] + '" fill="' + col(x ? x[0] : null) + '" data-c="' + c[0] + '"' + (c[0] && (c[0] === mapSel || (mapSel === "EZ" && EZ.indexOf(c[0]) >= 0)) ? ' class="on"' : "") + "><title>" + esc(c[1]) + (x ? " : " + fmt(x[0], 1) + mi[2] + " (" + x[1] + ")" : " : pas de donnée") + "</title></path>";
    }).join("") + "</svg>";
    $("mapLeg").innerHTML = vals.length ? pal.map(function (p, i) { return "<span><i style=\"background:" + p + '"></i> ' + (i === 0 ? "≤ " + fmt(cuts[0], 1) : i === 4 ? "> " + fmt(cuts[3], 1) : fmt(cuts[i - 1], 1) + " à " + fmt(cuts[i], 1)) + "</span>"; }).join("") + '<span><i style="background:#1a1a1d"></i> pas de donnée</span>' : "Aucune donnée mondiale du robot pour l'instant.";
    var srcs = AUTO && AUTO.sources ? AUTO.sources.filter(function (s) { return /^(wb|imf)\./.test(s.id); }) : [], okn = srcs.filter(function (s) { return s.ok; }).length;
    $("mapMeta").textContent = srcs.length ? okn + "/" + srcs.length + " séries chargées" : "robot : en attente";
    if (mapSel) showCountry(mapSel);
  }
  var HIST = null, histTried = false;
  function loadHist() {
    if (histTried) return; histTried = true;
    var urls = AUTO_URLS.map(function (u) { return u.replace("macro.json", "macro-history.json"); }), p = Promise.reject(new Error("start"));
    urls.forEach(function (u) { p = p.catch(function () { return getJson(u).then(function (j) { if (!j || !j.c) throw new Error("format"); return j; }); }); });
    p.then(function (j) { HIST = j; if (mapSel) showCountry(mapSel); }).catch(function () { HIST = { c: {}, missing: true }; if (mapSel) showCountry(mapSel); });
  }
  function histChart(x) {
    var inf = (x && x.inf) || [], gdp = (x && x.gdp) || [];
    if (inf.length < 3 && gdp.length < 3) return '<p class="hint">Pas d\'historique annuel disponible pour ce pays.</p>';
    var all = inf.concat(gdp), y0 = 2001, y1 = Math.max.apply(null, all.map(function (p) { return p[0]; }));
    var vs = all.map(function (p) { return p[1]; }), lo = Math.min(0, Math.min.apply(null, vs)), hi = Math.max.apply(null, vs);
    lo = Math.max(lo, -15); hi = Math.min(hi, 40);
    var W = 300, H = 120, L = 30, R = 6, T = 8, B = 16;
    var sx = function (y) { return L + (W - L - R) * (y - y0) / Math.max(1, y1 - y0); }, sy = function (v) { v = Math.max(lo, Math.min(hi, v)); return T + (H - T - B) * (1 - (v - lo) / ((hi - lo) || 1)); };
    var line = function (a, col) { return a.length ? '<polyline fill="none" stroke="' + col + '" stroke-width="1.6" points="' + a.map(function (p) { return sx(p[0]).toFixed(1) + "," + sy(p[1]).toFixed(1); }).join(" ") + '"/>' : ""; };
    return '<svg viewBox="0 0 ' + W + " " + H + '" class="chart" role="img" aria-label="Inflation et croissance depuis 2001">' +
      '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + sy(0).toFixed(1) + '" y2="' + sy(0).toFixed(1) + '" stroke="#4a4430" stroke-dasharray="3 3"/>' +
      '<text x="' + (L - 4) + '" y="' + (sy(hi) + 4).toFixed(1) + '" text-anchor="end">' + fmt(hi, 0) + '</text><text x="' + (L - 4) + '" y="' + (sy(lo) + 3).toFixed(1) + '" text-anchor="end">' + fmt(lo, 0) + "</text>" +
      '<text x="' + L + '" y="' + (H - 3) + '">' + y0 + '</text><text x="' + (W - R) + '" y="' + (H - 3) + '" text-anchor="end">' + y1 + "</text>" +
      line(inf, "#ff5c4f") + line(gdp, "#3ddc97") + "</svg>" +
      '<p class="hint"><span style="color:#ff5c4f">━</span> inflation · <span style="color:#3ddc97">━</span> croissance du PIB, en % par an (Banque mondiale' + (hi >= 40 || lo <= -15 ? ", valeurs extrêmes coupées" : "") + ").</p>";
  }
  function showCountry(a3) {
    if (a3 === "EZ") {
      var W0 = (AUTO && AUTO.world) || {}, m = MACRO.filter(function (k) { return k.c === "EUR"; })[0], pr = policyRate(m), ce = AUTO && AUTO.national && AUTO.national.cpi_EZ;
      var names = WMAP.c.filter(function (c) { return EZ.indexOf(c[0]) >= 0; }).map(function (c) { return c[1]; }).sort(function (a, b) { return a.localeCompare(b, "fr"); });
      var gdp = EZ.map(function (k) { return W0[k] && W0[k].gdp; }).filter(Boolean);
      $("mapInfo").innerHTML = "<h3>Zone euro (" + EZ.length + ' pays)</h3><div class="kv"><span>Taux de dépôt BCE</span><b>' + fmt(pr.v, 2) + " % <small>" + pr.src + ", " + shortD(String(pr.d).slice(0, 10)) + "</small></b>" +
        "<span>Inflation zone euro (IPCH)</span><b>" + (ce ? fmt(ce.v, 1) + " % <small>" + shortD(ce.asof) + " " + badge(fresh(ce.asof, "monthly")) + "</small>" : "–") + "</b>" +
        "<span>Croissance moyenne des pays (simple)</span><b>" + (gdp.length ? fmt(gdp.reduce(function (s, x) { return s + x[0]; }, 0) / gdp.length, 1) + " % <small>(" + gdp[0][1] + ", Banque mondiale)</small>" : "–") + "</b></div>" +
        '<p class="hint">Pays : ' + names.join(", ") + '.</p><div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px"><button type="button" class="btn" data-ezgo="banques">BCE</button><button type="button" class="btn" data-ezgo="pricing">Courbe des taux euro</button><button type="button" class="btn" data-ezgo="analyses">Analyses euro</button></div>';
      return;
    }
    var W = (AUTO && AUTO.world) || {}, x = W[a3] || {}, c = WMAP.c.filter(function (k) { return k[0] === a3; })[0], name = c ? c[1] : a3;
    var h = "<h3>" + esc(name) + "</h3><div class=\"kv\">" + MAPIND.map(function (m) { var v = x[m[0]]; return "<span>" + m[1] + "</span><b>" + (v ? fmt(v[0], 1) + m[2] + " <small>(" + v[1] + ")</small>" : "–") + "</b>"; }).join("");
    var cur = MAJ[a3] || (EZ.indexOf(a3) >= 0 ? "EUR" : null);
    if (cur) { var m = MACRO.filter(function (k) { return k.c === cur; })[0], p = policyRate(m); h += "<span>Taux directeur (" + m.b + ")</span><b>" + fmt(p.v, 2) + " % <small>" + p.src + ", " + shortD(String(p.d).slice(0, 10)) + "</small></b>"; }
    loadHist();
    var hx = HIST ? (HIST.missing ? '<p class="hint">Historique pas encore publié par le robot.</p>' : '<div class="pair-name" style="margin:10px 0 4px">Depuis 2001</div>' + histChart(HIST.c[a3])) : '<p class="hint">Chargement de l\'historique…</p>';
    $("mapInfo").innerHTML = h + "</div>" + (Object.keys(x).length ? "" : '<p class="hint">Aucune donnée du robot pour ce pays (ou robot pas encore passé).</p>') + hx;
  }

  /* =====================================================================
     GÉOPOLITIQUE (31 oct. 2026) : couche de la carte + panneau « moniteur de risque ».
     Données du robot (data.geo) : GDELT, indice GPR, avis de voyage US, USGS, titres.
     ===================================================================== */
  var GEO_CANAL = { IRN: "énergie, Ormuz", ISR: "Moyen-Orient", PSE: "Moyen-Orient", LBN: "Moyen-Orient", SYR: "Moyen-Orient", YEM: "mer Rouge, Bab el-Mandeb", SAU: "énergie", IRQ: "énergie", ARE: "énergie, Ormuz", QAT: "énergie, gaz", KWT: "énergie", OMN: "Ormuz", LBY: "énergie", VEN: "énergie", NGA: "énergie", RUS: "grande puissance, énergie", UKR: "guerre en Europe", CHN: "grande puissance", TWN: "Taïwan, semi-conducteurs", PRK: "nucléaire", KOR: "péninsule coréenne", IND: "puissance nucléaire", PAK: "puissance nucléaire", EGY: "canal de Suez", USA: "grande puissance", TUR: "Bosphore", PAN: "canal de Panama", SDN: "mer Rouge", ERI: "mer Rouge", DJI: "Bab el-Mandeb" };
  var CAMEO = { "14": "manifestations", "15": "démonstration de force", "16": "sanctions, rupture", "17": "coercition", "18": "attaque", "19": "combats", "20": "violence de masse" };
  var ADV_LAB = ["", "1 · précautions normales", "2 · vigilance accrue", "3 · reconsidérer le voyage", "4 · ne pas voyager"];
  var GEO_PAL = ["#2b3a2e", "#6b5a1e", "#a8521f", "#c4382e"];
  var geoPt = -1, geoLay = { hot: true, quake: true, ship: true };
  function geoData() { return (AUTO && AUTO.geo) || {}; }
  function ctyName(a3) { var c = WMAP && WMAP.c.filter(function (k) { return k[0] === a3; })[0]; return c ? c[1] : (a3 === "PSE" ? "Palestine" : a3); }
  function tensLab(l) { return l >= 90 ? "très élevée" : l >= 70 ? "élevée" : l >= 40 ? "modérée" : "faible"; }
  /* Projection Natural Earth (même que les contours) ajustée sur les points connus de la carte */
  var PROJ = null;
  function neRaw(lon, lat) { var l = lon * Math.PI / 180, p = lat * Math.PI / 180, p2 = p * p, p4 = p2 * p2; return [l * (0.8707 - 0.131979 * p2 + p4 * (-0.013791 + p4 * (0.003971 * p2 - 0.001529 * p4))), p * (1.007226 + p2 * (0.015085 + p4 * (-0.044475 + 0.028874 * p2 - 0.005916 * p4)))]; }
  function proj(lat, lon) {
    if (!PROJ) {
      var P = Object.keys(WMAP.pts || {}).map(function (k) { var q = WMAP.pts[k], r = neRaw(q[3], q[2]); return [r[0], r[1], q[0], q[1]]; });
      if (P.length < 3) return null;
      var n = P.length, mX = 0, mY = 0, mx = 0, my = 0; P.forEach(function (q) { mX += q[0] / n; mY += q[1] / n; mx += q[2] / n; my += q[3] / n; });
      var num = 0, den = 0; P.forEach(function (q) { num += (q[0] - mX) * (q[2] - mx) - (q[1] - mY) * (q[3] - my); den += Math.pow(q[0] - mX, 2) + Math.pow(q[1] - mY, 2); });
      var s = num / den; PROJ = { s: s, tx: mx - s * mX, ty: my + s * mY };
    }
    var r = neRaw(lon, lat); return [PROJ.s * r[0] + PROJ.tx, PROJ.ty - PROJ.s * r[1]];
  }
  function geoColor(key, a3) {
    var G = geoData();
    if (key === "geo") { var c = G.c && G.c[a3]; if (!c || !c[0]) return null; return GEO_PAL[c[0] >= 90 ? 3 : c[0] >= 70 ? 2 : c[0] >= 40 ? 1 : 0]; }
    if (key === "gpr") { var g = G.gpr && G.gpr.ctry && G.gpr.ctry[a3]; if (!g) return null; return GEO_PAL[g[1] >= 90 ? 3 : g[1] >= 70 ? 2 : g[1] >= 40 ? 1 : 0]; }
    var a = G.adv && G.adv[a3]; return a ? GEO_PAL[Math.max(0, Math.min(3, a[0] - 1))] : null;
  }
  function drawGeoMap(key) {
    var G = geoData(), mi = MAPIND[+$("mapInd").value];
    var paths = WMAP.c.map(function (c) {
      var col = geoColor(key, c[0]) || "#1a1a1d", t = G.c && G.c[c[0]], escd = key === "geo" && t && t[1] !== null && t[1] >= 2;
      var tip = esc(c[1]) + (key === "geo" ? (t ? " : tension " + tensLab(t[0]) + " (" + t[0] + "/100), " + t[3] + " événements de conflit en 24 h" + (t[1] !== null ? ", escalade " + fmt(t[1], 1) : "") : " : pas d'événement de conflit") : key === "gpr" ? (G.gpr && G.gpr.ctry && G.gpr.ctry[c[0]] ? " : indice " + fmt(G.gpr.ctry[c[0]][0], 2) + ", " + G.gpr.ctry[c[0]][1] + "e percentile sur 10 ans" : " : pays non couvert par l'indice") : (G.adv && G.adv[c[0]] ? " : niveau " + ADV_LAB[G.adv[c[0]][0]] : " : pas d'avis"));
      return '<path d="' + c[2] + '" fill="' + col + '" data-c="' + c[0] + '"' + (c[0] && c[0] === mapSel ? ' class="on"' : escd ? ' class="gesc"' : "") + "><title>" + tip + "</title></path>";
    }).join("");
    var marks = "";
    if (geoLay.ship && AUTO && AUTO.shipping) Object.keys(WMAP.pts || {}).forEach(function (n) { var x = straitStats(n), p = WMAP.pts[n]; if (x && x.ch !== null && x.ch <= -10) marks += '<g data-p="' + esc(n) + '" style="cursor:pointer"><rect x="' + (p[0] - 4) + '" y="' + (p[1] - 4) + '" width="8" height="8" transform="rotate(45 ' + p[0] + " " + p[1] + ')" fill="none" stroke="#5fb4ff" stroke-width="1.8"><title>' + esc(shipName(n).fr) + " : trafic " + pct(x.ch) + " sur 7 jours</title></rect></g>"; });
    if (geoLay.quake) (G.quakes || []).forEach(function (q, qi) { var p = proj(q[0], q[1]); if (p) marks += '<circle data-q="' + qi + '" style="cursor:pointer" cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="' + (2 + (q[2] - 5) * 3).toFixed(1) + '" fill="none" stroke="#b48cff" stroke-width="1.4"><title>Séisme M' + fmt(q[2], 1) + " : " + esc(q[3]) + "</title></circle>"; });
    if (geoLay.hot) (G.hot || []).forEach(function (h, i) { var p = proj(h[0], h[1]); if (!p) return; var r = Math.min(9, 2.5 + Math.sqrt(h[4] + 2 * h[5]) / 1.6), col = +h[3] >= 18 ? "#ff5c4f" : "#f2b01e"; marks += '<circle data-h="' + i + '" cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="' + r.toFixed(1) + '" fill="' + col + '" fill-opacity=".7" stroke="' + (i === geoPt ? "#ece8dc" : "#060607") + '" stroke-width="' + (i === geoPt ? 2 : .6) + '" style="cursor:pointer"><title>' + esc((CAMEO[h[3]] || "événement") + " · " + h[6] + " · " + h[4] + " mentions") + "</title></circle>"; });
    $("mapBox").innerHTML = '<svg viewBox="0 0 ' + WMAP.w + " " + WMAP.h + '" role="img" aria-label="Carte géopolitique : ' + esc(mi[1]) + '">' + paths + marks + "</svg>";
    var labs = key === "geo" ? ["faible", "modérée", "élevée", "très élevée"] : key === "gpr" ? ["sous le 40e percentile", "40e à 70e", "70e à 90e", "90e et plus"] : ["1 · normal", "2 · vigilance", "3 · reconsidérer", "4 · ne pas voyager"];
    $("mapLeg").innerHTML = GEO_PAL.map(function (p, i) { return '<span><i style="background:' + p + '"></i> ' + labs[i] + "</span>"; }).join("") + '<span><i style="background:#1a1a1d"></i> pas de donnée</span>' +
      (key === "geo" ? '<span><i style="background:none;border:1.5px solid #ff5c4f"></i> escalade (2 écarts-types ou plus)</span>' : "") +
      '<div class="geolay"><label><input type="checkbox" data-lay="hot"' + (geoLay.hot ? " checked" : "") + '> <b style="color:#ff5c4f">●</b> points chauds</label> <label><input type="checkbox" data-lay="quake"' + (geoLay.quake ? " checked" : "") + '> <b style="color:#b48cff">○</b> séismes</label> <label><input type="checkbox" data-lay="ship"' + (geoLay.ship ? " checked" : "") + '> <b style="color:#5fb4ff">◇</b> détroits en baisse</label></div>';
    var src = key === "geo" ? (G.asof ? "GDELT au " + shortD(G.asof.slice(0, 10)) + " " + G.asof.slice(11, 16) + " UTC " + badge(ageDays(G.asof.slice(0, 10)) <= 1 ? "ok" : "old") : "GDELT : robot en attente") : key === "gpr" ? (G.gpr && G.gpr.month ? "indice GPR pays, mois de " + G.gpr.month + " " + badge(ageDays(G.gpr.month + "-28") <= 45 ? "ok" : "old") : "indice GPR : robot en attente") : (G.adv ? Object.keys(G.adv).length + " pays · Département d'État américain" : "avis : robot en attente");
    $("mapMeta").innerHTML = src;
    if (geoPt >= 0 && G.hot && G.hot[geoPt]) showGeoHot(G.hot[geoPt]); else if (mapSel && mapSel !== "EZ") showGeoCountry(mapSel); else $("mapInfo").innerHTML = '<p class="hint">Touchez un pays pour voir sa tension, ses escalades, son avis de voyage et les événements du jour ; touchez un point pour lire l\'article. Le panneau « Géopolitique : moniteur de risque » donne la vue d\'ensemble et la note proposée pour ta feuille.</p>';
  }
  function showGeoHot(h) {
    $("mapInfo").innerHTML = "<h3>" + esc(CAMEO[h[3]] || "Événement") + " · " + esc(h[6] || ctyName(h[2])) + '</h3><div class="kv"><span>Pays</span><b>' + esc(ctyName(h[2])) + "</b><span>Mentions dans la presse</span><b>" + h[4] + "</b><span>Événements proches (même zone, 24 h)</span><b>" + h[5] + "</b><span>Recensé le</span><b>" + h[8].slice(6, 8) + "/" + h[8].slice(4, 6) + " à " + h[8].slice(8, 10) + " h " + h[8].slice(10, 12) + " UTC</b>" + (GEO_CANAL[h[2]] ? "<span>Canal pour l'or</span><b>" + esc(GEO_CANAL[h[2]]) + "</b>" : "") + "</div>" +
      (h[7] ? '<p style="margin-top:8px"><a href="' + esc(h[7]) + '" target="_blank" rel="noopener">Lire l\'article source ↗</a></p>' : "") + '<p class="hint">Événement codé automatiquement par GDELT à partir d\'un article : le type peut être approximatif. Vérifie toujours la source avant de noter le pilier Risque.</p>';
  }
  function showGeoCountry(a3) {
    var G = geoData(), t = G.c && G.c[a3], g = G.gpr && G.gpr.ctry && G.gpr.ctry[a3], a = G.adv && G.adv[a3], nm = ctyName(a3);
    var h = "<h3>" + esc(nm) + '</h3><div class="kv">';
    h += "<span>Tension (24 h)</span><b>" + (t ? tensLab(t[0]) + " <small>(" + t[0] + "/100)</small>" : "aucun événement de conflit") + "</b>";
    if (t) h += "<span>Événements de conflit / tous événements</span><b>" + t[3] + " / " + t[2] + "</b><span>dont manifestations</span><b>" + t[4] + "</b><span>Part du total mondial</span><b>" + fmt(t[5], 1) + " %</b><span>Escalade contre 30 jours</span><b class=\"" + (t[1] !== null && t[1] >= 2 ? "down" : "") + "\">" + (t[1] === null ? "historique insuffisant" : fmt(t[1], 1) + " écart-type" + (Math.abs(t[1]) >= 2 ? "s : inhabituel" : "s")) + "</b>";
    if (GEO_CANAL[a3]) h += "<span>Canal pour l'or</span><b>" + esc(GEO_CANAL[a3]) + "</b>";
    h += "<span>Indice GPR du pays</span><b>" + (g ? fmt(g[0], 2) + " <small>(" + g[1] + "e percentile sur 10 ans, " + esc(G.gpr.month) + ")</small>" : "<small>pays non couvert</small>") + "</b>";
    if (t && t[6] !== null && t[6] !== undefined) h += "<span>Ton de la presse (24 h / 30 j)</span><b class=\"" + (t[7] !== null && t[6] < t[7] - 0.5 ? "down" : "") + "\">" + fmt(t[6], 1) + " / " + (t[7] === null ? "–" : fmt(t[7], 1)) + (t[7] !== null && t[6] < t[7] - 0.5 ? " <small>dégradation</small>" : "") + "</b>";
    h += "<span>Avis de voyage US</span><b>" + (a ? ADV_LAB[a[0]] + " <small>(" + shortD(a[1]) + ")</small>" : "–") + "</b></div>";
    var ts = G.ts && G.ts[a3];
    if (ts) h += '<div class="pair-name" style="margin:8px 0 2px">Conflits par jour, 30 derniers jours</div>' + geoSpark(ts, 300, 44) + '<p class="hint">Du ' + shortD(G.tsd[0]) + " au " + shortD(G.tsd[G.tsd.length - 1]) + " · ton : de −10 (très négatif) à +10.</p>";
    if (a && a[2] && a[2].length) h += '<p class="hint">Raisons citées : ' + a[2].map(esc).join(", ") + (a[3] ? ' · <a href="' + esc(a[3]) + '" target="_blank" rel="noopener">avis officiel ↗</a>' : "") + "</p>";
    var hs = (G.hot || []).map(function (x, i) { return [x, i]; }).filter(function (q) { return q[0][2] === a3; }).slice(0, 6);
    if (hs.length) h += '<div class="pair-name" style="margin:8px 0 4px">Points chauds du jour</div><ul class="geo-news">' + hs.map(function (q) { var x = q[0]; return "<li>" + esc(CAMEO[x[3]] || "événement") + " · " + esc(x[6]) + " · " + x[4] + " mentions" + (x[7] ? ' · <a href="' + esc(x[7]) + '" target="_blank" rel="noopener">article ↗</a>' : "") + "</li>"; }).join("") + "</ul>";
    var low = nm.toLowerCase(), news = (G.news || []).filter(function (n) { return n.t.toLowerCase().indexOf(low) >= 0; }).slice(0, 4);
    if (news.length) h += '<div class="pair-name" style="margin:8px 0 4px">Titres du jour</div><ul class="geo-news">' + news.map(function (n) { return '<li><a href="' + esc(n.l) + '" target="_blank" rel="noopener">' + esc(n.t) + "</a></li>"; }).join("") + "</ul>";
    $("mapInfo").innerHTML = h;
  }
  function renderGeo() {
    var box = $("geoNote"); if (!box) return;
    var G = geoData(), n = G.note, gp = G.gpr;
    var sgn = function (v) { return v > 0 ? "+" + v : v < 0 ? "−" + Math.abs(v) : "0"; };
    box.innerHTML = n ? '<small>Note proposée · pilier « Risque et refuge »</small><b class="geo-big ' + (n.v > 0 ? "up" : n.v < 0 ? "down" : "") + '">' + sgn(n.v) + '</b><ul class="geo-why">' + n.why.map(function (w) { return "<li>" + esc(w) + "</li>"; }).join("") + '</ul><p class="hint">Proposition automatique selon la grille de l\'étape 4 de ta feuille (+ = favorable à l\'or). Valide-la avec les news du jour avant de l\'écrire.</p>' : '<p class="hint">Note proposée : en attente du robot.</p>';
    if (gp && gp.d && gp.d.length) {
      var L = gp.d[gp.d.length - 1];
      $("geoGpr").innerHTML = '<small>Indice de risque géopolitique mondial (GPR)</small><b class="geo-big">' + fmt(L[1], 0) + '</b><div class="kv"><span>Moyenne 7 jours</span><b>' + fmt(L[2], 0) + "</b><span>Moyenne 30 jours</span><b>" + fmt(L[3], 0) + "</b><span>Actes / menaces</span><b>" + fmt(L[4], 0) + " / " + fmt(L[5], 0) + "</b><span>Rang de la moyenne 7 j sur 3 ans</span><b>" + gp.pct3y + "e percentile</b><span>Dernier jour publié</span><b>" + shortD(gp.asof) + " " + badge(ageDays(gp.asof) <= 10 ? "ok" : "old") + "</b></div>" +
        '<div class="pair-name" style="margin:8px 0 2px">Moyenne 7 jours, 12 derniers mois</div>' + spark(gp.d.slice(-365).map(function (x) { return { v: x[2] }; })).replace('class="spark"', 'class="spark" style="width:100%;height:56px"') + '<p class="hint">100 = moyenne 1985-2019. Au-dessus de 150, le monde est en tension forte (guerres, attentats majeurs).</p>';
    } else $("geoGpr").innerHTML = '<p class="hint">Indice GPR : en attente du robot.</p>';
    var C = G.c || {}, row = function (a3, t) { return "<td><a href=\"#\" data-gc=\"" + a3 + "\">" + esc(ctyName(a3)) + "</a></td>"; };
    var es = (G.esc || []).filter(function (a3) { return C[a3]; });
    $("geoEsc").innerHTML = es.length ? '<thead><tr><th>Pays</th><th class="r">Écart</th><th class="r">Conflits 24 h</th><th>Canal pour l\'or</th></tr></thead><tbody>' + es.map(function (a3) { var t = C[a3]; return "<tr>" + row(a3) + '<td class="r num ' + (t[1] >= 2 ? "down" : "") + '">' + fmt(t[1], 1) + '</td><td class="r num">' + t[3] + "</td><td>" + esc(GEO_CANAL[a3] || "–") + "</td></tr>"; }).join("") + "</tbody>" : '<tbody><tr><td class="hint">' + (G.days !== undefined && G.days < 5 ? "Historique en cours de constitution (" + G.days + " jours sur 30) : les escalades s'afficheront après 5 jours." : "Aucune escalade inhabituelle en ce moment.") + "</td></tr></tbody>";
    var top = Object.keys(C).sort(function (a, b) { return C[b][3] - C[a][3]; }).slice(0, 12);
    $("geoTop").innerHTML = top.length ? '<thead><tr><th>Pays</th><th class="r">Niveau</th><th class="r">Conflits</th><th class="r">Part</th><th class="r">Escalade</th></tr></thead><tbody>' + top.map(function (a3) { var t = C[a3]; return "<tr>" + row(a3) + '<td class="r num">' + t[0] + '</td><td class="r num">' + t[3] + '</td><td class="r num">' + fmt(t[5], 1) + ' %</td><td class="r num">' + (t[1] === null ? "–" : fmt(t[1], 1)) + "</td></tr>"; }).join("") + "</tbody>" : '<tbody><tr><td class="hint">En attente du robot.</td></tr></tbody>';
    var hot = (G.hot || []).slice(0, 15);
    $("geoHot").innerHTML = hot.length ? '<thead><tr><th>Lieu</th><th>Pays</th><th>Type</th><th class="r">Mentions</th><th>Source</th></tr></thead><tbody>' + hot.map(function (h) { return "<tr><td>" + esc(h[6]) + "</td>" + row(h[2]) + "<td>" + esc(CAMEO[h[3]] || "–") + '</td><td class="r num">' + h[4] + "</td><td>" + (h[7] ? '<a href="' + esc(h[7]) + '" target="_blank" rel="noopener">article ↗</a>' : "–") + "</td></tr>"; }).join("") + "</tbody>" : '<tbody><tr><td class="hint">En attente du robot.</td></tr></tbody>';
    $("geoNews").innerHTML = (G.news || []).slice(0, 10).map(function (n) { return '<li><a href="' + esc(n.l) + '" target="_blank" rel="noopener">' + esc(n.t) + "</a>" + (n.d ? " <small>" + esc(String(n.d).slice(11, 16)) + "</small>" : "") + "</li>"; }).join("") || '<li class="hint">En attente du robot.</li>';
    var adv = G.adv ? Object.keys(G.adv).filter(function (k) { return ageDays(G.adv[k][1]) <= 14; }).sort(function (a, b) { return G.adv[b][1] < G.adv[a][1] ? -1 : 1; }).slice(0, 12) : [];
    $("geoAdv").innerHTML = adv.length ? '<thead><tr><th>Pays</th><th>Niveau</th><th>Date</th></tr></thead><tbody>' + adv.map(function (k) { var a = G.adv[k]; return "<tr>" + row(k) + '<td class="' + (a[0] >= 3 ? "down" : "") + '">' + ADV_LAB[a[0]] + "</td><td>" + shortD(a[1]) + "</td></tr>"; }).join("") + "</tbody>" : '<tbody><tr><td class="hint">' + (G.adv ? "Aucun avis modifié ces 14 derniers jours." : "En attente du robot.") + "</td></tr></tbody>";
    $("geoQuake").innerHTML = (G.quakes || []).length ? '<tbody>' + G.quakes.slice(0, 6).map(function (q) { return '<tr><td class="num">M' + fmt(q[2], 1) + "</td><td>" + esc(q[3]) + "</td><td>" + shortD(q[4].slice(0, 10)) + "</td></tr>"; }).join("") + "</tbody>" : '<tbody><tr><td class="hint">Aucun séisme de magnitude 5,5 ou plus.</td></tr></tbody>';
    $("geoMeta").innerHTML = G.asof ? "GDELT " + shortD(G.asof.slice(0, 10)) + " " + G.asof.slice(11, 16) + " UTC " + badge(ageDays(G.asof.slice(0, 10)) <= 1 ? "ok" : "old") + (gp ? " · GPR " + shortD(gp.asof) : "") : "robot : en attente";
  }
  function initGeo() {
    var p = $("geopol"); if (!p) return;
    p.addEventListener("click", function (e) { var a = e.target.closest && e.target.closest("[data-gc]"); if (!a) return; e.preventDefault(); var k = a.getAttribute("data-gc"); mapSel = k; geoPt = -1; $("mapCty").value = k; $("mapInd").value = String(MAPIND.map(function (m) { return m[0]; }).indexOf("geo")); drawMap(); $("monde").scrollIntoView({ behavior: "smooth", block: "start" }); });
    $("mapLeg").addEventListener("change", function (e) { var k = e.target.getAttribute && e.target.getAttribute("data-lay"); if (k) { geoLay[k] = e.target.checked; drawMap(); } });
  }

  /* ---------- Géopolitique, partie 2 : crises, alertes, marchés, prédictions, sanctions, calendrier ---------- */
  var CRISES = [
    { t: "Iran, Israël, États-Unis", c: ["IRN", "ISR", "PSE", "LBN", "SYR"], st: ["Strait of Hormuz"], nrj: "BZ=F", canal: "énergie, détroit d'Ormuz", kw: ["iran", "israël", "israel", "gaza", "liban", "lebanon", "hezbollah", "téhéran", "tehran", "ormuz", "hormuz", "netanyahu"] },
    { t: "Russie, Ukraine", c: ["RUS", "UKR", "BLR"], st: ["Kerch Strait", "Bosporus Strait"], nrj: "TTF=F", canal: "guerre en Europe, gaz", kw: ["ukraine", "russie", "russia", "kiev", "kyiv", "moscou", "moscow", "poutine", "putin", "zelensky"] },
    { t: "Mer Rouge, Yémen", c: ["YEM", "SAU", "ERI", "DJI", "EGY", "SDN"], st: ["Bab el-Mandeb Strait", "Suez Canal"], nrj: "BZ=F", canal: "fret, pétrole, canal de Suez", kw: ["houthi", "yémen", "yemen", "mer rouge", "red sea", "bab el-mandeb", "suez"] },
    { t: "Chine, Taïwan", c: ["CHN", "TWN", "PHL", "JPN"], st: ["Taiwan Strait", "Luzon Strait"], nrj: null, canal: "grande puissance, semi-conducteurs", kw: ["taïwan", "taiwan", "pékin", "beijing", "mer de chine", "south china sea", "xi jinping"] },
    { t: "Venezuela", c: ["VEN", "COL", "GUY"], st: ["Windward Passage"], nrj: "CL=F", canal: "pétrole lourd, sanctions", kw: ["venezuela", "maduro", "caracas"] }
  ];
  function geoSpark(arr, w, h) {
    if (!arr || arr.length < 3) return "";
    var mx = Math.max.apply(null, arr) || 1, mn = Math.min.apply(null, arr);
    var pts = arr.map(function (v, i) { return (i * (w - 2) / (arr.length - 1) + 1).toFixed(1) + "," + (h - 2 - (h - 4) * (v - mn) / ((mx - mn) || 1)).toFixed(1); }).join(" ");
    return '<svg viewBox="0 0 ' + w + " " + h + '" class="gspark" preserveAspectRatio="none"><polyline fill="none" stroke="#f2b01e" stroke-width="1.4" points="' + pts + '"/></svg>';
  }
  function kwHit(txt, kw) { txt = String(txt || "").toLowerCase(); return kw.some(function (k) { return txt.indexOf(k) >= 0; }); }
  function sgnP(v, d) { return v === null || v === undefined ? "–" : '<span class="' + (v >= 0 ? "up" : "down") + '">' + (v >= 0 ? "+" : "−") + fmt(Math.abs(v), d === undefined ? 1 : d) + "</span>"; }
  function renderGeo2() {
    var G = geoData(); if (!$("geoCrises")) return;
    var C = G.c || {}, TS = G.ts || {}, mk = G.mkt || {};
    /* Alertes */
    var al = G.alerts || [];
    var alHtml = al.length ? al.map(function (a) { var txt = a[2]; if (a[0] === "esc" || a[0] === "adv") txt = txt.replace(a[1], ctyName(a[1])); return '<div class="galert ' + a[0] + '">⚠ ' + esc(txt) + "</div>"; }).join("") : '<div class="galert ok">Aucune alerte géopolitique ce matin.</div>';
    $("geoAlerts").innerHTML = alHtml;
    if ($("mtGeo")) $("mtGeo").innerHTML = '<h3>Géopolitique</h3>' + (G.note ? '<div class="m">Note proposée du pilier Risque : <b class="' + (G.note.v > 0 ? "up" : G.note.v < 0 ? "down" : "") + '">' + (G.note.v > 0 ? "+" : G.note.v < 0 ? "−" : "") + Math.abs(G.note.v) + "</b>" + (G.react && G.react.d1 ? " · réaction d'hier : <b>" + esc(G.react.d1.code || "mixte") + "</b> (" + esc(G.react.d1.lecture) + ")" : "") + ' · <a href="#/geo">ouvrir le moniteur</a></div>' : "") + alHtml;
    /* Grandes crises */
    $("geoCrises").innerHTML = CRISES.map(function (k) {
      var cs = k.c.filter(function (a) { return C[a]; }), lv = cs.map(function (a) { return C[a][0]; }), mxA = cs.slice().sort(function (a, b) { return C[b][0] - C[a][0]; })[0];
      var zs = cs.map(function (a) { return C[a][1]; }).filter(function (z) { return z !== null; }), zmx = zs.length ? Math.max.apply(null, zs) : null;
      var conf = cs.reduce(function (s, a) { return s + C[a][3]; }, 0);
      var ser = null; k.c.forEach(function (a) { if (TS[a]) { if (!ser) ser = TS[a].slice(); else TS[a].forEach(function (v, i) { ser[i] += v; }); } });
      var hot = (G.hot || []).filter(function (h) { return k.c.indexOf(h[2]) >= 0; }).length;
      var ships = k.st.map(function (n) { var x = AUTO && AUTO.shipping ? straitStats(n) : null; return x && x.ch !== null ? shipName(n).fr + " " + pct(x.ch) : null; }).filter(Boolean);
      var drop = k.st.some(function (n) { var x = AUTO && AUTO.shipping ? straitStats(n) : null; return x && x.ch !== null && x.ch <= -15; });
      var e = k.nrj && mk[k.nrj];
      var pms = (G.pm || []).filter(function (p) { return (p.p >= 0.03 || p.q === p.ev) && kwHit(p.ev + " " + p.q, k.kw); }).slice(0, 2);
      var nws = (G.news || []).filter(function (n) { return kwHit(n.t, k.kw); }).slice(0, 2);
      var hotState = (zmx !== null && zmx >= 2) || drop ? "active" : lv.some(function (l) { return l >= 90; }) ? "tendue" : "calme";
      var lect = hotState === "active" ? "Crise qui s'aggrave : canal « " + k.canal + " ». Soutien possible pour l'or si le marché confirme (code R1 ou R4)." : hotState === "tendue" ? "Tension élevée mais stable : la prime de risque est en partie dans le prix." : "Pas de signal particulier aujourd'hui.";
      return '<div class="gcrise ' + hotState + '"><div class="gch"><b>' + esc(k.t) + '</b><span class="gst">' + hotState.toUpperCase() + "</span></div>" +
        '<div class="kv"><span>Pays le plus tendu</span><b>' + (mxA ? esc(ctyName(mxA)) + " " + C[mxA][0] + "/100" : "–") + "</b><span>Conflits recensés (24 h)</span><b>" + conf + "</b><span>Escalade maximale</span><b class=\"" + (zmx !== null && zmx >= 2 ? "down" : "") + "\">" + (zmx === null ? "–" : fmt(zmx, 1)) + "</b><span>Points chauds</span><b>" + hot + "</b>" +
        (ships.length ? "<span>Détroits (7 j)</span><b>" + esc(ships.join(" · ")) + "</b>" : "") + (e ? "<span>" + esc(e.n) + " (5 j)</span><b>" + sgnP(e.c5) + " %</b>" : "") + "</div>" +
        (ser ? '<div class="m">Conflits par jour, 30 jours</div>' + geoSpark(ser, 220, 34) : "") +
        (pms.length ? '<div class="m">Marchés de prédiction</div><ul class="geo-news">' + pms.map(function (p) { return '<li><a href="https://polymarket.com/event/' + esc(p.slug) + '" target="_blank" rel="noopener">' + esc(p.q && p.q !== p.ev ? p.ev + " : " + p.q : p.ev) + "</a> <b>" + Math.round(p.p * 100) + " %</b>" + (p.dp ? " <small>(" + sgnP(p.dp * 100, 0) + " pts)</small>" : "") + "</li>"; }).join("") + "</ul>" : "") +
        (nws.length ? '<div class="m">Titres</div><ul class="geo-news">' + nws.map(function (n) { return '<li><a href="' + esc(n.l) + '" target="_blank" rel="noopener">' + esc(n.t) + "</a></li>"; }).join("") + "</ul>" : "") +
        '<p class="hint">' + esc(lect) + "</p></div>";
    }).join("");
    /* Réaction du marché */
    var R = G.react, rr = function (x, lab) { if (!x) return "<p class=\"hint\">" + lab + " : données insuffisantes.</p>"; return '<div class="kv"><span>' + lab + "</span><b>" + (x.code ? '<span class="pill">' + x.code + "</span> " : "") + esc(x.lecture) + "</b><span>Or · dollar · taux 10 ans</span><b>" + sgnP(x.or, 2) + " % · " + sgnP(x.dollar, 2) + " % · " + sgnP(x.taux, 0) + " pb</b></div>"; };
    $("geoReact").innerHTML = R ? rr(R.d1, "Dernière séance") + rr(R.d5, "5 dernières séances") + '<p class="hint">R1 refuge classique · R2 défiance envers les actifs US · R3 liquidation ou Fed ferme · R4 refuge avec choc d\'inflation. Cours de clôture Yahoo du ' + shortD(R.asof) + ".</p>" : '<p class="hint">En attente du robot.</p>';
    /* Calendrier */
    var cal = (G.cal || []).filter(function (x) { return x[1] >= new Date().toISOString().slice(0, 10); });
    $("geoCal").innerHTML = cal.length ? '<thead><tr><th>Date</th><th>Événement</th><th>Canal</th></tr></thead><tbody>' + cal.map(function (x) { var dd = Math.ceil((Date.parse(x[0] + "T00:00:00Z") - Date.now()) / 864e5); return "<tr><td>" + shortD(x[0]) + (x[1] !== x[0] ? " → " + shortD(x[1]) : "") + ' <small class="hint">' + (dd > 0 ? "J−" + dd : "en cours") + '</small></td><td><a href="' + esc(x[4]) + '" target="_blank" rel="noopener">' + esc(x[2]) + "</a>" + (x[5] && x[5] !== "vérifié" ? ' <small class="hint">· ' + esc(x[5]) + "</small>" : "") + "</td><td>" + esc(x[3]) + "</td></tr>"; }).join("") + "</tbody>" : '<tbody><tr><td class="hint">Aucun événement à venir enregistré.</td></tr></tbody>';
    /* Énergie et défense */
    var order = ["BZ=F", "CL=F", "TTF=F", "ITA", "LMT", "RHM.DE", "BA.L", "^GSPC"], grpL = { energie: "Énergie", defense: "Défense" };
    var rows = order.filter(function (s) { return mk[s]; });
    $("geoMkt").innerHTML = rows.length ? '<thead><tr><th>Actif</th><th class="r">Dernier</th><th class="r">1 j</th><th class="r">5 j</th><th class="r">20 j</th><th>3 mois</th></tr></thead><tbody>' + rows.map(function (s) { var x = mk[s]; return "<tr><td>" + esc(x.n) + ' <small class="hint">' + (s === "^GSPC" ? "référence" : grpL[x.g]) + '</small></td><td class="r num">' + fmt(x.c, x.c > 100 ? 1 : 2) + '</td><td class="r num">' + sgnP(x.c1) + '</td><td class="r num">' + sgnP(x.c5) + '</td><td class="r num">' + sgnP(x.c20) + "</td><td>" + geoSpark(x.sp, 120, 24) + "</td></tr>"; }).join("") + "</tbody>" : '<tbody><tr><td class="hint">En attente du robot.</td></tr></tbody>';
    var def = ["ITA", "LMT", "RHM.DE", "BA.L"].filter(function (s) { return mk[s] && mk[s].c20 !== null; }), sp = mk["^GSPC"];
    if (def.length && sp && sp.c20 !== null) { var avg = def.reduce(function (s, k) { return s + mk[k].c20; }, 0) / def.length, gap = avg - sp.c20; $("geoMkt").innerHTML += '<tbody><tr><td colspan="6" class="hint">Thermomètre défense : les valeurs de l\'armement font ' + sgnP(gap) + " point(s) " + (gap >= 0 ? "de mieux" : "de moins") + " que le S&P 500 sur 20 séances. " + (gap >= 5 ? "Le marché paie un risque de conflit durable." : gap <= -5 ? "Le marché parie sur une détente." : "Pas de pari net du marché.") + "</td></tr></tbody>"; }
    /* Marchés de prédiction */
    var pm = (G.pm || []).filter(function (p) { return p.p >= 0.03 || p.q === p.ev; }).slice(0, 15);
    $("geoPm").innerHTML = pm.length ? '<thead><tr><th>Question</th><th class="r">Oui</th><th class="r">Variation</th><th class="r">Volume</th><th>Échéance</th></tr></thead><tbody>' + pm.map(function (p) { return '<tr><td><a href="https://polymarket.com/event/' + esc(p.slug) + '" target="_blank" rel="noopener">' + esc(p.q && p.q !== p.ev ? p.ev + " : " + p.q : p.ev) + '</a></td><td class="r num"><b>' + Math.round(p.p * 100) + ' %</b></td><td class="r num">' + (p.dp === undefined ? "–" : sgnP(p.dp * 100, 0) + " pts") + '</td><td class="r num">' + (p.vol >= 1e6 ? fmt(p.vol / 1e6, 1) + " M$" : Math.round(p.vol / 1e3) + " k$") + "</td><td>" + (p.end ? shortD(p.end) : "–") + "</td></tr>"; }).join("") + '</tbody><tbody><tr><td colspan="5" class="hint">Polymarket (questions en anglais, probabilité = prix du « oui »). Variation depuis le passage précédent du robot. Ce sont des paris, pas des prévisions officielles.</td></tr></tbody>' : '<tbody><tr><td class="hint">En attente du robot.</td></tr></tbody>';
    /* Sanctions */
    if ($("geoSanc")) { var sc = G.sanc; $("geoSanc").innerHTML = sc && sc.it ? sc.it.slice(0, 8).map(function (n) { return '<li><a href="' + esc(n.l) + '" target="_blank" rel="noopener">' + esc(n.t) + "</a> <small>" + esc(String(n.d || "").slice(0, 10)) + "</small></li>"; }).join("") + '<li class="hint">Source : ' + esc(sc.src) + "</li>" : '<li class="hint">En attente du robot.</li>'; }
    /* Estimation du jour de l'indice GPR */
    var gp = G.gpr;
    if (gp && gp.now && gp.now.length && $("geoGpr")) { var ln = gp.now[gp.now.length - 1], blend = gp.d.map(function (x) { return [x[0], x[1]]; }).concat(gp.now).slice(-7), b7 = blend.reduce(function (a, x) { return a + x[1]; }, 0) / blend.length; $("geoGpr").insertAdjacentHTML("beforeend", '<div class="kv" style="margin-top:6px"><span>Estimation, moyenne 7 jours <small>(officiel + GDELT étalonné, ' + gp.pairs + " jours communs)</small></span><b>" + fmt(b7, 0) + " <small>au " + shortD(ln[0]) + "</small></b><span>Estimation du seul jour <small>(dernier jour terminé, plus variable)</small></span><b>" + fmt(ln[1], 0) + '</b></div><p class="hint">L\'indice officiel est publié avec quelques jours de retard (dernier jour : ' + shortD(gp.asof) + "). L'estimation couvre les jours manquants et sera remplacée par le chiffre officiel dès sa parution.</p>"); }
  }
  /* ---------- Mini-fenêtre détaillée au clic sur la carte (31 oct. 2026) ---------- */
  var EN_KW = { USA: ["u.s.", "united states", "trump", "american"], IRN: ["iran", "khamenei", "tehran"], ISR: ["israel", "netanyahu"], PSE: ["gaza", "palestin", "hamas"], LBN: ["lebanon", "hezbollah"], SYR: ["syria"], YEM: ["yemen", "houthi"], RUS: ["russia", "putin", "kremlin"], UKR: ["ukraine", "zelensky", "kyiv"], BLR: ["belarus", "lukashenko"], CHN: ["china", "xi jinping", "beijing"], TWN: ["taiwan"], PRK: ["north korea", "kim jong"], KOR: ["south korea"], JPN: ["japan"], IND: ["india", "modi"], PAK: ["pakistan"], VEN: ["venezuela", "maduro"], CUB: ["cuba"], GRL: ["greenland"], DNK: ["greenland", "denmark"], TUR: ["turkey", "erdogan"], SAU: ["saudi"], EGY: ["egypt"], IRQ: ["iraq"], FRA: ["france", "macron"], DEU: ["germany"], GBR: ["britain", "u.k."], MEX: ["mexico"], CAN: ["canada"], COL: ["colombia"], GUY: ["guyana"], PAN: ["panama"] };
  var POP_MACRO = [["inf", "Inflation", " %"], ["gdp", "Croissance du PIB", " %"], ["unemp", "Chômage", " %"], ["ca", "Compte courant", " % du PIB"], ["res", "Réserves de change", " Md $"], ["resg", "Part de l'or dans les réserves", " %"]];
  function popOpen(html, e) {
    var pop = $("mapPop"), outer = pop.parentNode, r = outer.getBoundingClientRect();
    pop.innerHTML = '<button type="button" class="pop-x" aria-label="Fermer">×</button>' + html;
    pop.hidden = false;
    if (window.innerWidth < 760) { pop.className = "mappop sheet"; pop.style.left = pop.style.top = ""; pop.scrollTop = 0; setTimeout(function () { pop.scrollIntoView({ behavior: "smooth", block: "start" }); }, 30); return; }
    pop.className = "mappop";
    var w = Math.min(400, r.width - 20), x = e.clientX - r.left + 14, y = e.clientY - r.top + 10;
    pop.style.width = w + "px";
    if (x + w > r.width - 8) x = Math.max(8, e.clientX - r.left - w - 14);
    var h = pop.offsetHeight; if (y + h > r.height - 8) y = Math.max(8, r.height - h - 8);
    pop.style.left = x + "px"; pop.style.top = y + "px"; pop.scrollTop = 0;
  }
  function popClose() { var p = $("mapPop"); if (p) p.hidden = true; }
  function popSec(t, body) { return body ? '<div class="pop-sec"><div class="pop-h">' + t + "</div>" + body + "</div>" : ""; }
  function popKV(rows) { rows = rows.filter(function (r) { return r && r[1] !== null && r[1] !== undefined && r[1] !== ""; }); return rows.length ? '<div class="kv">' + rows.map(function (r) { return "<span>" + r[0] + "</span><b" + (r[2] ? ' class="' + r[2] + '"' : "") + ">" + r[1] + "</b>"; }).join("") + "</div>" : ""; }
  function popCountry(a3) {
    var G = geoData(), t = G.c && G.c[a3], nm = ctyName(a3), g = G.gpr && G.gpr.ctry && G.gpr.ctry[a3], a = G.adv && G.adv[a3], W = ((AUTO && AUTO.world) || {})[a3] || {};
    var kw = [nm.toLowerCase()].concat(EN_KW[a3] || []);
    var crises = CRISES.filter(function (k) { return k.c.indexOf(a3) >= 0; });
    var lvl = t ? t[0] : 0, z = t ? t[1] : null;
    var head = '<div class="pop-t">' + esc(nm) + '</div><div class="pop-sub">' + (t ? "Tension " + tensLab(lvl) + " · " + lvl + "/100" : "Aucun conflit recensé en 24 h") + (z !== null && z >= 2 ? ' · <b class="down">escalade</b>' : "") + (a ? " · avis US niveau " + a[0] : "") + "</div>";
    /* Lecture pour l'or */
    var canal = GEO_CANAL[a3], lect;
    if (canal && (lvl >= 90 || (z !== null && z >= 2))) lect = "Canal direct pour l'or (" + canal + ") et tension " + (z !== null && z >= 2 ? "en forte hausse" : "très élevée") + " : à suivre pour le pilier Risque et refuge. Vérifie la réaction du marché (code R1 ou R4) avant de noter +1 ou +2.";
    else if (canal) lect = "Canal direct pour l'or (" + canal + "), mais pas d'aggravation en ce moment : la prime de risque est en partie dans le prix.";
    else if (lvl >= 90 || (z !== null && z >= 2)) lect = "Tension forte mais sans canal direct vers l'or : impact limité, sauf si la crise touche l'énergie, une grande puissance ou un détroit.";
    else lect = "Pas de signal géopolitique notable pour l'or.";
    var h = head + '<div class="pop-lect">' + esc(lect) + "</div>";
    /* Tension */
    var ts = G.ts && G.ts[a3];
    h += popSec("Tension (GDELT, 24 h)", popKV([
      ["Événements de conflit / total", t ? t[3] + " / " + t[2] : "0"], ["dont manifestations", t ? t[4] : null], ["Part du total mondial", t ? fmt(t[5], 1) + " %" : null],
      ["Escalade contre 30 jours", t ? (z === null ? "historique insuffisant" : fmt(z, 1) + " écart-type" + (Math.abs(z) >= 2 ? "s : inhabituel" : "s")) : null, z !== null && z >= 2 ? "down" : ""],
      ["Ton de la presse 24 h / 30 j", t && t[6] !== null && t[6] !== undefined ? fmt(t[6], 1) + " / " + (t[7] === null ? "–" : fmt(t[7], 1)) + (t[7] !== null && t[6] < t[7] - 0.5 ? " · dégradation" : "") : null, t && t[7] !== null && t[6] < t[7] - 0.5 ? "down" : ""],
      ["Canal pour l'or", canal ? esc(canal) : "aucun canal direct"]
    ]) + (ts ? '<div class="pop-m">Conflits par jour, 30 jours</div>' + geoSpark(ts, 360, 40) : ""));
    /* Grandes crises */
    if (crises.length) h += popSec("Grande crise suivie", crises.map(function (k) {
      var ships = k.st.map(function (n) { var x = AUTO && AUTO.shipping ? straitStats(n) : null; return x && x.ch !== null ? esc(shipName(n).fr) + " " + pct(x.ch) : null; }).filter(Boolean), e = k.nrj && G.mkt && G.mkt[k.nrj];
      return "<p><b>" + esc(k.t) + "</b> · " + esc(k.canal) + (ships.length ? "<br><small>Trafic sur 7 j : " + ships.join(" · ") + "</small>" : "") + (e ? "<br><small>" + esc(e.n) + " : " + sgnP(e.c1) + " % sur 1 j, " + sgnP(e.c5) + " % sur 5 j</small>" : "") + "</p>";
    }).join(""));
    /* Indice GPR et avis officiel */
    h += popSec("Risque géopolitique officiel", popKV([
      ["Indice GPR du pays (" + (G.gpr && G.gpr.month ? esc(G.gpr.month) : "mois") + ")", g ? fmt(g[0], 2) + " <small>(" + g[1] + "e percentile sur 10 ans" + (g[2] ? ", mois précédent " + fmt(g[2], 2) : "") + ")</small>" : "pays non couvert"],
      ["Avis de voyage US", a ? ADV_LAB[a[0]] + " <small>(" + shortD(a[1]) + ")</small>" : "–", a && a[0] >= 3 ? "down" : ""],
      ["Raisons citées", a && a[2] && a[2].length ? esc(a[2].join(", ")) : null]
    ]) + (a && a[3] ? '<p><a href="' + esc(a[3]) + '" target="_blank" rel="noopener">Avis officiel complet ↗</a></p>' : ""));
    /* Événements, paris, titres */
    var hs = (G.hot || []).filter(function (x) { return x[2] === a3; }).slice(0, 5);
    h += popSec("Points chauds du jour", hs.length ? '<ul class="geo-news">' + hs.map(function (x) { return "<li>" + esc(CAMEO[x[3]] || "événement") + " · " + esc(x[6]) + " · " + x[4] + " mentions" + (x[7] ? ' · <a href="' + esc(x[7]) + '" target="_blank" rel="noopener">article ↗</a>' : "") + "</li>"; }).join("") + "</ul>" : "");
    var pm = (G.pm || []).filter(function (p) { return (p.p >= 0.03 || p.q === p.ev) && kwHit(p.ev + " " + p.q, kw); }).slice(0, 4);
    h += popSec("Marchés de prédiction", pm.length ? '<ul class="geo-news">' + pm.map(function (p) { return '<li><a href="https://polymarket.com/event/' + esc(p.slug) + '" target="_blank" rel="noopener">' + esc(p.q && p.q !== p.ev ? p.ev + " : " + p.q : p.ev) + "</a> <b>" + Math.round(p.p * 100) + " %</b>" + (p.dp ? " <small>(" + sgnP(p.dp * 100, 0) + " pts)</small>" : "") + "</li>"; }).join("") + "</ul>" : "");
    var nws = (G.news || []).filter(function (n) { return kwHit(n.t, kw); }).slice(0, 4);
    h += popSec("Titres du jour", nws.length ? '<ul class="geo-news">' + nws.map(function (n) { return '<li><a href="' + esc(n.l) + '" target="_blank" rel="noopener">' + esc(n.t) + "</a></li>"; }).join("") + "</ul>" : "");
    var sc = G.sanc && G.sanc.it ? G.sanc.it.filter(function (n) { return kwHit(n.t, kw); }).slice(0, 3) : [];
    h += popSec("Sanctions récentes", sc.length ? '<ul class="geo-news">' + sc.map(function (n) { return '<li><a href="' + esc(n.l) + '" target="_blank" rel="noopener">' + esc(n.t) + "</a> <small>" + esc(String(n.d || "").slice(0, 10)) + "</small></li>"; }).join("") + "</ul>" : "");
    /* Économie */
    var cur = MAJ[a3] || (EZ.indexOf(a3) >= 0 ? "EUR" : null), pr = null;
    if (cur) { var m = MACRO.filter(function (k) { return k.c === cur; })[0]; if (m) { var p = policyRate(m); pr = [m.b + " (taux directeur)", fmt(p.v, 2) + " % <small>" + p.src + ", " + shortD(String(p.d).slice(0, 10)) + "</small>"]; } }
    h += popSec("Économie (Banque mondiale, dernière année)", popKV(POP_MACRO.map(function (k) { var v = W[k[0]]; return v ? [k[1], fmt(v[0], 1) + k[2] + " <small>(" + v[1] + ")</small>"] : null; }).concat([pr])));
    h += '<div class="pop-btns"><button type="button" class="btn" data-popgo="geopol">Moniteur géopolitique</button>' + (cur ? '<button type="button" class="btn" data-popgo="banques">Banque centrale</button>' : "") + "</div>";
    return h;
  }
  function popHot(i) {
    var G = geoData(), x = G.hot && G.hot[i]; if (!x) return "";
    return '<div class="pop-t">' + esc(CAMEO[x[3]] || "Événement") + '</div><div class="pop-sub">' + esc(x[6]) + "</div>" + popKV([["Pays", esc(ctyName(x[2]))], ["Mentions dans la presse", x[4]], ["Événements proches (24 h)", x[5]], ["Recensé le", x[8].slice(6, 8) + "/" + x[8].slice(4, 6) + " à " + x[8].slice(8, 10) + " h " + x[8].slice(10, 12) + " UTC"], ["Canal pour l'or", GEO_CANAL[x[2]] ? esc(GEO_CANAL[x[2]]) : "aucun canal direct"]]) +
      (x[7] ? '<p><a href="' + esc(x[7]) + '" target="_blank" rel="noopener">Lire l\'article source ↗</a></p>' : "") + '<p class="hint">Codé automatiquement par GDELT : le type peut être approximatif.</p><div class="pop-btns"><button type="button" class="btn" data-popc="' + x[2] + '">Fiche du pays</button></div>';
  }
  function popQuake(i) {
    var q = (geoData().quakes || [])[i]; if (!q) return "";
    return '<div class="pop-t">Séisme de magnitude ' + fmt(q[2], 1) + '</div><div class="pop-sub">' + esc(q[3]) + "</div>" + popKV([["Date", q[4].slice(8, 10) + "/" + q[4].slice(5, 7) + " à " + q[4].slice(11, 16) + " UTC"], ["Position", fmt(q[0], 2) + "°, " + fmt(q[1], 2) + "°"]]) + (q[5] ? '<p><a href="' + esc(q[5]) + '" target="_blank" rel="noopener">Fiche USGS ↗</a></p>' : "") + '<p class="hint">Impact sur l\'or limité, sauf si une zone de production (mines, pétrole) ou un grand port est touché.</p>';
  }
  function popStrait(n) {
    var x = straitStats(n), p = WMAP.pts[n], nm = shipName(n).fr;
    return '<div class="pop-t">' + esc(nm) + '</div><div class="pop-sub">Trafic maritime (FMI PortWatch)</div>' + (x ? popKV([["Navires par jour (moy. 7 j)", fmt(x.a, 0)], ["Variation sur 7 jours", x.ch === null ? "–" : pct(x.ch), x.ch !== null && x.ch <= -10 ? "down" : ""], ["Pétroliers par jour", x.tk === null ? "–" : fmt(x.tk, 0) + (x.tkPrev ? " <small>(" + pct((x.tk / x.tkPrev - 1) * 100) + ")</small>" : "")], ["Volume transporté", x.cap ? fmtN(x.cap / 1e6, 2) + " Mt/jour" : "–"], ["Dernier jour connu", shortD(x.last)]]) + geoSpark(x.sp.map(function (q) { return q[1] || 0; }), 360, 40) : "<p class=\"hint\">Pas de donnée.</p>") +
      '<div class="pop-btns"><button type="button" class="btn" data-live="' + p[2] + "," + p[3] + ',8" data-name="' + esc(nm) + '">Navires en direct</button></div>';
  }
  function initPop() {
    var pop = $("mapPop"); if (!pop) return;
    pop.addEventListener("click", function (e) {
      if (e.target.closest(".pop-x")) { popClose(); return; }
      var go = e.target.closest("[data-popgo]"); if (go) { popClose(); openPanel(go.getAttribute("data-popgo")); return; }
      var pc = e.target.closest("[data-popc]"); if (pc) { var k = pc.getAttribute("data-popc"); mapSel = k; geoPt = -1; $("mapCty").value = k; drawMap(); var r = pop.getBoundingClientRect(); popOpen(popCountry(k), { clientX: r.left, clientY: r.top }); return; }
      var lv = e.target.closest("[data-live]"); if (lv) { var q = lv.getAttribute("data-live").split(","); popClose(); vesselMap($("mapLive"), +q[0], +q[1], +q[2], lv.getAttribute("data-name")); }
    });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") popClose(); });
  }

  /* ---------- Calendrier économique : vues pro (Myfxbook, Investing.com) et terminal ---------- */
  var CALV = { pro: { src: "https://widgets.myfxbook.com/widgets/calendar.html?lang=fr&impacts=0,1,2,3&symbols=AUD,CAD,CHF,CNY,EUR,GBP,JPY,NZD,USD", t: "Myfxbook", note: "Calendrier Myfxbook en direct : impact (faible, moyen, fort), chiffres réel, prévu et précédent, compte à rebours, filtres par devise et par impact, heures dans le fuseau de ton appareil. Vérifié dans un vrai navigateur le 31 oct. 2026 : le tableau s'affiche, mais le module de mise à jour à la seconde de Myfxbook est bloqué par Myfxbook lui-même ; recharge la page (ou l'onglet) juste après une publication pour voir le chiffre réel. La vue « Terminal » reçoit aussi les chiffres réels à chaque passage du robot." } };
  function showCalView(v) {
    if (!CALV[v] || v !== "term") v = "term";
    try { localStorage.setItem("mf_calv", v); } catch (e) { }
    Array.prototype.forEach.call(document.querySelectorAll("#calTabs [data-calv]"), function (b) { b.classList.toggle("on", b.getAttribute("data-calv") === v); });
    $("calTerm").hidden = v !== "term"; $("calPro").hidden = v === "term";
    if (v === "term") return;
    var c = CALV[v], box = $("calPro");
    if (box.getAttribute("data-v") === v) return;
    box.setAttribute("data-v", v);
    box.innerHTML = '<iframe title="Calendrier économique ' + c.t + '" src="' + c.src + '" loading="lazy" referrerpolicy="no-referrer-when-downgrade" style="width:100%;height:' + (window.innerWidth < 760 ? 620 : 780) + 'px;border:0;display:block;background:#fff"></iframe><p class="note">' + esc(c.note) + ' Le calendrier « Terminal » garde l\'analyse de chaque publication, les seuils de surprise et la mémoire des réactions, utilisés par « Ce matin ».</p>';
  }
  function initCalViews() {
    var t = $("calTabs"); if (!t) return;
    t.addEventListener("click", function (e) { var b = e.target.closest("[data-calv]"); if (b) showCalView(b.getAttribute("data-calv")); });
    showCalView("term"); /* calendrier du terminal seul : l'iframe Myfxbook produisait une erreur interne (module bloqué par Myfxbook) */
  }
  /* ---------- Consensus des banques (recherche du 30 oct. 2026, à vérifier) ---------- */
  var CONS = [
    { b: "Goldman Sachs", a: "Or", v: "4 650 $ fin 2026 · 5 400 $ fin 2027", d: "2026-09-23", u: "https://investinglive.com/commodities/icymi-goldman-trims-end-2026-gold-forecast-to-4-650-but-holds-5-400-target-for-2027/", s: "investingLive" },
    { b: "JPMorgan", a: "Or", v: "4 500 $ en moyenne au T4 2026", d: "2026-07-06", u: "https://www.kitco.com/news/off-the-wire/2026-07-06/jpmorgan-sees-4500-gold-price-fourth-quarter-says-risks-downside", s: "Kitco / Reuters" },
    { b: "Morgan Stanley", a: "Or", v: "au-dessus de 5 000 $ au S2 2027 · plancher vu vers 4 000 $", d: "2026-09-30", u: "https://www.kitco.com/news/article/2026-09-30/gold-price-will-break-5000oz-h2-2027-and-silvers-run-120-was-driven-more", s: "Kitco" },
    { b: "Citi", a: "Or", v: "4 800 $ à 0–3 mois · 5 000 $ à 6–12 mois", d: "2026-08-25", u: "https://investinglive.com/commodities/citi-lifts-near-term-gold-target-to-4-800-jpmorgan-flags-5k/", s: "investingLive" }
  ];
  var CONS_ASSET = { gold: "Or (XAU/USD)", eurusd: "EUR/USD", fed: "Taux de la Fed" };
  function renderCons() {
    var A = AUTO && AUTO.consensus_auto;
    if (A && A.length) {
      /* Étape 1.14 du guide : cibles des grandes banques (date, révision), médiane, dispersion, unanimité, écart avec le marché */
      var latest = {}; A.forEach(function (c) { var k = c.bank + "|" + c.asset; if (!latest[k] || latest[k].d < c.d) latest[k] = c; });
      var L = Object.keys(latest).map(function (k) { return latest[k]; });
      var lq = function (sym) { var q = typeof LIVE !== "undefined" && LIVE.q[sym]; return q ? q.v : null; };
      var gnow = lq("XAU=") || (dSeries("gold") ? dSeries("gold").last[1] : null), enow = lq("EUR=") || (dSeries("eur") ? dSeries("eur").last[1] : null), dnow = lq(".DXY") || (dSeries("dxy") ? dSeries("dxy").last[1] : null);
      var revTag = function (r) { return r === "hausse" ? '<span class="up">▲ relevée</span>' : r === "baisse" ? '<span class="down">▼ abaissée</span>' : r === "maintien" ? "= maintenue" : "–"; };
      var block = function (asset, title, now, dec, unit) {
        var rows = L.filter(function (c) { return c.asset === asset && typeof c.v === "number" && ageDays(c.d) <= 120; }).sort(function (x, y) { return y.d < x.d ? -1 : 1; });
        if (!rows.length) return '<h3 class="subh">' + title + '</h3><p class="hint" style="padding:0 12px">Aucune cible datée relevée dans la presse ces 4 derniers mois.</p>';
        var vals = rows.filter(function (c) { return ageDays(c.d) <= 75; }).map(function (c) { return c.v; }).sort(function (x, y) { return x - y; });
        var med = vals.length ? (vals.length % 2 ? vals[(vals.length - 1) / 2] : (vals[vals.length / 2 - 1] + vals[vals.length / 2]) / 2) : null;
        var lo = vals[0], hi = vals[vals.length - 1], disp = med ? (hi - lo) / med * 100 : null;
        var up = A.filter(function (c) { return c.asset === asset && c.rev === "hausse" && ageDays(c.d) <= 60; }).length, dn = A.filter(function (c) { return c.asset === asset && c.rev === "baisse" && ageDays(c.d) <= 60; }).length;
        var h = '<h3 class="subh">' + title + '</h3><div class="tbl"><table><thead><tr><th>Banque</th><th class="r">Cible</th><th>Révision</th><th class="r">Écart avec le cours</th><th>Date</th><th>Article</th></tr></thead><tbody>' + rows.map(function (c) {
          var a = ageDays(c.d), q = a <= 30 ? "ok" : a <= 75 ? "old" : "ko", gap = now ? (c.v / now - 1) * 100 : null;
          return "<tr><td><b>" + esc(c.bank) + '</b></td><td class="r num">' + fmtN(c.v, dec) + unit + "</td><td>" + revTag(c.rev) + '</td><td class="r num">' + (gap === null ? "–" : '<span class="' + cls(gap) + '">' + pct(gap) + "</span>") + "</td><td>" + shortD(c.d) + " " + badge(q, q === "ok" ? "récent" : q === "old" ? "ancien" : "périmé") + '</td><td style="white-space:normal"><a href="' + esc(c.l) + '" target="_blank" rel="noopener">' + esc(c.t) + "</a></td></tr>";
        }).join("") + "</tbody></table></div>";
        h += '<p class="hint" style="max-width:none;padding:6px 12px 0">' + (med !== null ? "Médiane (" + vals.length + " banques, 75 derniers jours) : <b>" + fmtN(med, dec) + unit + "</b>" + (now ? " (" + pct((med / now - 1) * 100) + " par rapport au cours actuel de " + fmtN(now, dec) + unit + ")" : "") + " · fourchette " + fmtN(lo, dec) + " à " + fmtN(hi, dec) + unit + (disp !== null && vals.length >= 2 ? " · dispersion " + fmt(disp, 1) + " %" : "") + ". " : "") +
          "Révisions relevées sur 60 jours : " + up + " à la hausse, " + dn + " à la baisse" + (up + dn ? " → <b>" + (up > dn ? "direction à la hausse" : dn > up ? "direction à la baisse" : "partagée") + "</b> (la direction compte plus que le niveau)" : "") + "." +
          (vals.length >= 4 && disp !== null && disp < 8 ? ' <b class="down">Consensus très unanime</b> (moins de 8 % d\'écart) : risque de positionnement chargé.' : vals.length >= 4 ? " Consensus partagé : pas d'unanimité excessive." : "") + "</p>";
        return h;
      };
      var h = '<p class="hint" style="max-width:none;padding:8px 12px 0">Étape 1.14 du guide : ce sont des <b>opinions</b>, pas des données. Relevé automatique des titres de presse (Google Actualités), avec la date et le lien ; vérifiez la cible et son horizon dans l\'article. Les notes complètes sont réservées aux clients des banques : rien n\'est simulé.</p>';
      h += block("gold", "Or (XAU/USD) : cibles des banques", gnow, 0, " $") + block("eurusd", "EUR/USD : prévisions des banques", enow, enow && enow < 10 ? 4 : 2, "") + block("dxy", "Dollar (DXY) : prévisions des banques", dnow, 1, "");
      /* Taux : banques contre ce que le marché price */
      var FW = typeof fedWatchCalc === "function" ? fedWatchCalc() : null, endY = new Date().getFullYear() + "-12", fwE = FW ? FW.res.filter(function (r) { return r.d.slice(0, 7) <= endY; }).pop() : null;
      var tx = L.filter(function (c) { return (c.asset === "fed" || c.asset === "ecb") && ageDays(c.d) <= 90; }).sort(function (x, y) { return y.d < x.d ? -1 : 1; });
      h += '<h3 class="subh">Taux de la Fed et de la BCE : banques contre marché</h3><p class="hint" style="max-width:none;padding:0 12px">' + (fwE ? "Le marché (contrats à terme, méthode CME) price un taux effectif de la Fed de <b>" + fmt(fwE.rate, 2) + " %</b> après la réunion du " + longD(fwE.d) + ", soit " + (FW.effr !== undefined ? (fwE.rate - FW.effr >= 0 ? "+" : "−") + Math.round(Math.abs(fwE.rate - FW.effr) * 100) + " pb par rapport à aujourd'hui" : "") + ". " : "Pricing du marché : voir « Probabilités de taux ». ") + "</p>" +
        (tx.length ? '<div class="tbl"><table><thead><tr><th>Banque</th><th>Banque centrale</th><th>Prévision</th><th>Date</th><th>Article</th></tr></thead><tbody>' + tx.map(function (c) { return "<tr><td><b>" + esc(c.bank) + "</b></td><td>" + (c.asset === "fed" ? "Fed" : "BCE") + "</td><td>" + (typeof c.v === "number" ? fmt(c.v, 2) + " %" : esc(String(c.v))) + "</td><td>" + shortD(c.d) + '</td><td style="white-space:normal"><a href="' + esc(c.l) + '" target="_blank" rel="noopener">' + esc(c.t) + "</a></td></tr>"; }).join("") + "</tbody></table></div>" : '<p class="hint" style="padding:0 12px">Aucune prévision de taux datée relevée ces 90 derniers jours.</p>');
      /* BlackRock */
      var br = A.filter(function (c) { return c.bank === "BlackRock"; }).sort(function (x, y) { return y.d < x.d ? -1 : 1; }).slice(0, 3);
      h += '<h3 class="subh">BlackRock Investment Institute : vue macro</h3>' + (br.length ? "<ul class=\"hint\" style=\"max-width:none;padding:0 12px 0 28px\">" + br.map(function (c) { return "<li>" + shortD(c.d) + ' : <a href="' + esc(c.l) + '" target="_blank" rel="noopener">' + esc(c.t) + "</a></li>"; }).join("") + "</ul>" : '<p class="hint" style="padding:0 12px">Pas d\'article récent relevé. Source directe : <a href="https://www.blackrock.com/corporate/insights/blackrock-investment-institute/outlook" target="_blank" rel="noopener">BlackRock Investment Institute</a>.</p>');
      h += '<p class="hint" style="max-width:none;padding:8px 12px">Prévisions d\'inflation et de croissance : comparez avec les projections officielles de la Fed (dot plot) et de la BCE, branche « Macro & calendrier ». Enquêtes de consensus Bloomberg et Reuters : réservées aux abonnés ; la médiane ci-dessus (banques relevées) les remplace, sans les simuler.</p>';
      $("consTbl").innerHTML = "";
      $("consMan").innerHTML = h;
      return;
    }
    $("consTbl").innerHTML = '<thead><tr><th>Banque</th><th>Actif</th><th>Prévision publiée</th><th>Date</th><th>Source</th></tr></thead><tbody>' + CONS.map(function (c) {
      var a = ageDays(c.d), q = a <= 45 ? "ok" : a <= 120 ? "old" : "ko";
      return "<tr><td><b>" + c.b + "</b></td><td>" + c.a + '</td><td style="white-space:normal">' + c.v + "</td><td>" + shortD(c.d) + " " + badge(q, q === "ok" ? "récent" : q === "old" ? "ancien" : "périmé") + ' <span class="pill warn">à vérifier</span></td><td><a href="' + c.u + '" target="_blank" rel="noopener">' + c.s + "</a></td></tr>";
    }).join("") + "</tbody>";
    $("consMan").innerHTML = '<p class="note">Devises et taux : pas de prévision datée et vérifiable trouvée gratuitement le 30 oct. 2026. Ajoutez-les vous-même dès que vous lisez un article (valeur, date, lien) :</p>' +
      [["cons-eur", "EUR/USD (banque)", "ex. GS 1,15 fin 2026"], ["cons-jpy", "USD/JPY (banque)", "ex. MS 150 T1 2027"], ["cons-gbp", "GBP/USD (banque)", ""], ["cons-fed", "Taux Fed fin 2026", "ex. JPM 3,50 %"], ["cons-xau2", "Or (autre banque)", "ex. UBS 5 000 $"]].map(function (x) { return manRow(x[0], x[1], x[2]); }).join("");
  }

  /* ---------- Comités ---------- */
  var COMLINK = { Fed: "https://www.federalreserve.gov/monetarypolicy/fomc.htm", BCE: "https://www.ecb.europa.eu/press/pr/html/index.en.html", "Banque d'Angleterre": "https://www.bankofengland.co.uk/monetary-policy-summary-and-minutes/monetary-policy-summary-and-minutes",
    "Banque du Japon": "https://www.boj.or.jp/en/mopo/mpmdeci/index.htm", BNS: "https://www.snb.ch/en/", RBA: "https://www.rba.gov.au/monetary-policy/", "Banque du Canada": "https://www.bankofcanada.ca/core-functions/monetary-policy/", RBNZ: "https://www.rbnz.govt.nz/monetary-policy" };
  function renderCom() {
    $("comTbl").innerHTML = '<thead><tr><th>Banque</th><th>Dernière décision</th><th>Orientation (automatique)</th><th>Ma lecture (datée)</th></tr></thead><tbody>' + MACRO.map(function (m) {
      var k = "com-" + m.c, me = MAN[k], sc = 0, why = [], pr = AUTO ? policyRate(m) : null;
      if (pr && pr.since && pr.prev !== null && ageDays(pr.since) <= 200) { var dd = pr.v - pr.prev; sc += dd > 0 ? 1 : -1; why.push((dd > 0 ? "dernière décision : hausse" : "dernière décision : baisse") + " (" + shortD(pr.since) + ")"); }
      else why.push("pas de changement de taux récent");
      var cc2 = { USD: "US", EUR: "EZ", GBP: "GB", JPY: "JP", CHF: "CH", AUD: "AU", CAD: "CA", NZD: "NZ" }[m.c], co = AUTO && AUTO.core && AUTO.core[cc2];
      if (co && ageDays(co.asof) < 150) { if (co.v > 2.6) { sc++; why.push("inflation sous-jacente " + fmt(co.v, 1) + " % (au-dessus de la cible)"); } else if (co.v < 1.6) { sc--; why.push("inflation sous-jacente " + fmt(co.v, 1) + " % (sous la cible)"); } else why.push("inflation sous-jacente " + fmt(co.v, 1) + " % (proche de la cible)"); }
      if (m.c === "USD" && typeof fedWatchCalc === "function") { var FW = fedWatchCalc(); if (FW && FW.res[0]) { var e0 = 0; FW.res[0].single.forEach(function (x) { e0 += x.s * x.p; }); if (e0 > 0.4) { sc++; why.push("le marché attend une hausse (" + Math.round(e0 * 100) + " % d'un pas de 0,25)"); } else if (e0 < -0.4) { sc--; why.push("le marché attend une baisse"); } else why.push("le marché n'attend pas de changement"); } }
      var o = sc >= 1 ? ["restrictive (hawkish)", "down"] : sc <= -1 ? ["accommodante (dovish)", "up"] : ["neutre", ""];
      return "<tr><td><b>" + m.b + "</b> <small>" + m.c + '</small><br><a href="' + COMLINK[m.b] + '" target="_blank" rel="noopener"><small>communiqués officiels</small></a></td><td>' + (pr && pr.auto ? fmt(pr.v, 2) + " %" + (pr.since && pr.prev !== null ? " <small>(" + (pr.v - pr.prev > 0 ? "+" : "−") + fmt(Math.abs(pr.v - pr.prev), 2) + " le " + shortD(pr.since) + ")</small>" : "") : m.last + " <small>" + m.when + "</small>") + "</td><td><span class=\"tag" + (sc >= 1 ? " hike" : "") + "\">" + o[0] + "</span><br><small>" + why.join(" · ") + "</small></td><td>" +
        '<select data-com="' + m.c + '" aria-label="Ma lecture pour ' + m.b + '"><option value="">—</option>' + ["hawkish (restrictif)", "neutre", "dovish (accommodant)"].map(function (v) { return "<option" + (me && me.v === v ? " selected" : "") + ">" + v + "</option>"; }).join("") + "</select>" +
        (me ? " <small>" + esc(me.d) + "</small>" : "") + "</td></tr>";
    }).join("") + "</tbody>";
  }
  document.addEventListener("change", function (e) {
    var c = e.target.getAttribute && e.target.getAttribute("data-com"); if (!c) return;
    if (e.target.value) MAN["com-" + c] = { v: e.target.value, d: todayIso(), s: "" }; else delete MAN["com-" + c];
    saveMan(); renderCom();
  });

  /* ---------- Probabilités de taux ---------- */
  function renderPM() {
    var m = AUTO && AUTO.markets, b = $("pmBody"), h = "";
    var srcs = AUTO && AUTO.sources ? AUTO.sources.filter(function (s) { return /^pm\./.test(s.id); }) : [];
    if (m && m.kalshi && m.kalshi.length) {
      var ev = {}; m.kalshi.forEach(function (x) { (ev[x.ev] = ev[x.ev] || []).push(x); });
      var today = iso(new Date());
      Object.keys(ev).filter(function (k) { return (ev[k][0].close || "9") >= today; }).sort(function (a, c) { return (ev[a][0].close || "9") < (ev[c][0].close || "9") ? -1 : 1; }).slice(0, 4).forEach(function (k) {
        var L = ev[k].filter(function (x) { return x.p !== null; }).sort(function (a, c) { return c.p - a.p; }).slice(0, 6);
        if (!L.length) return;
        h += '<div class="pad"><b class="mono" title="' + esc(L[0].t || k) + '">' + esc(kalshiTitle(L[0])) + "</b> <small class=\"d\">Kalshi · clôture " + esc(L[0].close) + '</small></div><div class="tbl"><table><tbody>' + L.map(function (x) {
          return "<tr><td style=\"white-space:normal\">" + esc(kalshiOut(x.o || x.tk)) + '</td><td style="width:45%"><div class="pbar"><i style="width:' + (x.p * 100).toFixed(0) + '%"></i><span>' + (x.p * 100).toFixed(0) + " %</span></div></td></tr>";
        }).join("") + "</tbody></table></div>";
      });
    }
    if (m && m.polymarket && m.polymarket.length) {
      var pe = {}; m.polymarket.forEach(function (x) { (pe[x.ev] = pe[x.ev] || []).push(x); });
      Object.keys(pe).filter(function (k) { return (pe[k][0].close || "9") >= iso(new Date()); }).sort(function (a, c) { return (pe[a][0].close || "9") < (pe[c][0].close || "9") ? -1 : 1; }).slice(0, 3).forEach(function (k) {
        var L = pe[k].filter(function (x) { return x.p !== null; }).sort(function (a, c) { return c.p - a.p; }).slice(0, 6);
        if (!L.length) return;
        h += '<div class="pad"><b class="mono" title="' + esc(k) + '">' + esc(polyFr(k)) + "</b> <small class=\"d\">Polymarket · fin " + esc(L[0].close) + '</small></div><div class="tbl"><table><tbody>' + L.map(function (x) {
          return "<tr><td style=\"white-space:normal\">" + esc(polyFr(x.q)) + '</td><td style="width:45%"><div class="pbar"><i style="width:' + (x.p * 100).toFixed(0) + '%"></i><span>' + (x.p * 100).toFixed(0) + " %</span></div></td></tr>";
        }).join("") + "</tbody></table></div>";
      });
    }
    var okS = srcs.filter(function (s) { return s.ok; });
    $("pmMeta").innerHTML = okS.length ? "relevé " + shortD(okS[0].asof) + " " + badge(fresh(okS[0].asof, "daily")) : (srcs.length ? badge("ko") : "robot : en attente");
    b.innerHTML = h || '<p class="note pad">Aucun marché de prédiction récupéré par le robot. Consultez <a href="https://www.cmegroup.com/markets/interest-rates/cme-fedwatch-tool.html" target="_blank" rel="noopener">CME FedWatch</a> et notez le chiffre ci-dessous.</p>';
    $("pmMan").innerHTML = '<p class="note">Relevé manuel CME FedWatch (probabilité de l\'issue la plus probable à la prochaine réunion) :</p>' + manRow("pm-fedwatch", "FedWatch", "ex. maintien 72 %") + manRow("pm-ecb", "BCE (€STR / presse)", "ex. baisse 30 %");
  }

  /* ---------- Sentiment ---------- */
  var RET_ORDER = ["XAUUSD", "EURUSD", "GBPUSD", "USDJPY", "USDCHF", "AUDUSD", "USDCAD", "NZDUSD", "EURJPY", "GBPJPY", "EURGBP", "XAGUSD"];
  function retRead(x) { return x.long >= 70 ? ["particuliers très acheteurs → biais contraire baissier", "down"] : x.short >= 70 ? ["particuliers très vendeurs → biais contraire haussier", "up"] : x.long >= 60 ? ["plutôt acheteurs", ""] : x.short >= 60 ? ["plutôt vendeurs", ""] : ["équilibré", ""]; }
  function renderRetail() {
    var r = AUTO && AUTO.retail, s = srcOf("myfxbook"), tb = $("retTbl"), cfg = $("retCfg");
    if (r && r.s) {
      var ks = RET_ORDER.filter(function (k) { return r.s[k]; }).concat(Object.keys(r.s).filter(function (k) { return RET_ORDER.indexOf(k) < 0; }).sort()).slice(0, 20);
      tb.innerHTML = '<thead><tr><th>Paire</th><th>Acheteurs / vendeurs</th><th class="col-core">Lecture</th></tr></thead><tbody>' + ks.map(function (k) {
        var x = r.s[k], rd = retRead(x);
        return '<tr data-det="ret:' + k + '"><td><b>' + k.slice(0, 3) + "/" + k.slice(3) + '</b><span class="more">›</span></td><td><div class="rbar" title="' + x.long + " % acheteurs, " + x.short + ' % vendeurs"><i class="l" style="width:' + x.long + '%">' + Math.round(x.long) + ' %</i><i class="s" style="width:' + x.short + '%">' + Math.round(x.short) + ' %</i></div></td><td class="col-core ' + rd[1] + '"><small>' + rd[0] + "</small></td></tr>";
      }).join("") + "</tbody>";
      var a = r.asof ? r.asof.slice(0, 10) : null;
      tb.insertAdjacentHTML("beforeend", "");
      $("sentiment").querySelector(".ph .meta").innerHTML = "Myfxbook · relevé " + (a ? shortD(a) + " " + r.asof.slice(11, 16) + " UTC " + badge(s && s.ok ? fresh(a, "daily") : "old") : "");
    } else { tb.innerHTML = ""; }
    if (!s || s.kind === "config") {
      cfg.innerHTML = '<div class="cfg"><b class="mono" style="color:var(--amber)">À configurer une seule fois (gratuit)</b><ol><li>Créez un compte gratuit sur <a href="https://www.myfxbook.com" target="_blank" rel="noopener">myfxbook.com</a> avec un e-mail et un mot de passe (pas la connexion Google).</li><li>Sur GitHub, dépôt <b>macro-forex</b> → <b>Paramètres</b> → <b>Secrets and variables</b> → <b>Actions</b> → <b>New repository secret</b>.</li><li>Créez le secret <b>MYFXBOOK_EMAIL</b> (votre e-mail), puis <b>MYFXBOOK_PASSWORD</b> (votre mot de passe Myfxbook).</li><li>Le robot affichera les chiffres à son prochain passage (2 h au plus). Vos identifiants restent dans le coffre-fort de GitHub : ils ne sont jamais publiés sur le site.</li></ol></div>';
    } else if (s && !s.ok) {
      cfg.innerHTML = '<p class="warn" style="margin:0">Myfxbook n\'a pas répondu au dernier passage (' + esc(s.err || "") + ")" + (r ? " : derniers chiffres valides affichés." : ".") + "</p>";
    } else cfg.innerHTML = "";
  }
  function renderSent() {
    renderRetail();
    $("sentLinks").innerHTML = [["Myfxbook", "https://www.myfxbook.com/community/outlook", "Positions des comptes reliés, par paire."], ["IG", "https://www.ig.com/en/trading-strategies/client-sentiment", "Sentiment des clients IG."],
      ["Dukascopy SWFX", "https://www.dukascopy.com/swiss/english/marketwatch/sentiment/", "Indice de sentiment de la banque suisse."], ["Forex Factory", "https://www.forexfactory.com/market/", "Positions des traders du site."]]
      .map(function (x) { return '<a href="' + x[1] + '" target="_blank" rel="noopener"><b>' + x[0] + "</b><span>" + x[2] + "</span></a>"; }).join("");
    $("sentMan").innerHTML = [["sent-xau", "XAU/USD % acheteurs"], ["sent-eur", "EUR/USD % acheteurs"], ["sent-gbp", "GBP/USD % acheteurs"], ["sent-jpy", "USD/JPY % acheteurs"]].map(function (x) { return manRow(x[0], x[1], "ex. 64 %"); }).join("");
  }

  /* ---------- Outils : pivots et convertisseur ---------- */
  function renderPiv() {
    var k = state.gold;
    if (!k || k.length < 2) { $("pivTbl").innerHTML = ""; $("pivNote").textContent = "Cours de l'or indisponible."; return; }
    var y = state.goldRobot ? k[k.length - 1] : k[k.length - 2]; /* robot : la dernière bougie est une journée terminée */
    if (state.goldRobot && !y.hl) { $("pivTbl").innerHTML = ""; $("pivNote").textContent = "Pivots indisponibles : Binance ne répond pas et le robot n'a pas encore le plus haut et le plus bas de la veille."; return; }
    var P = (y.h + y.l + y.c) / 3, rg = y.h - y.l;
    var L = [["R3", y.h + 2 * (P - y.l)], ["R2", P + rg], ["R1", 2 * P - y.l], ["Pivot", P], ["S1", 2 * P - y.h], ["S2", P - rg], ["S3", y.l - 2 * (y.h - P)]], px = k[k.length - 1].c;
    $("pivTbl").innerHTML = "<tbody>" + L.map(function (x) { return "<tr" + (x[0] === "Pivot" ? ' style="background:var(--amber-soft)"' : "") + "><td><b>" + x[0] + '</b></td><td class="r num">' + fmtN(x[1], 2) + '</td><td class="r num ' + cls(x[1] - px) + '">' + (x[1] >= px ? "+" : "−") + fmtN(Math.abs(x[1] - px), 2) + "</td></tr>"; }).join("") + "</tbody>";
    $("pivNote").textContent = "Pivots classiques calculés sur la bougie du " + tzDate(y.t) + " (" + (state.goldRobot ? "contrat à terme COMEX, robot" : "PAXG, proxy de l'or") + "). Écart affiché par rapport au dernier cours " + fmtN(px, 2) + ".";
  }
  function initConv() {
    var o = CUR.map(function (c) { return '<option value="' + c + '">' + c + "</option>"; }).join("");
    $("cvFrom").innerHTML = o; $("cvTo").innerHTML = o; $("cvFrom").value = "USD"; $("cvTo").value = "EUR";
    ["cvAmt", "cvFrom", "cvTo"].forEach(function (id) { $(id).addEventListener("input", conv); $(id).addEventListener("change", conv); });
    conv();
  }
  function conv() {
    if (!$("cvFrom").options.length) return;
    var ds = dates(), r = state.data[ds[ds.length - 1]], a = num("cvAmt"), f = $("cvFrom").value, t = $("cvTo").value;
    if (!(a >= 0)) { $("cvOut").value = ""; return; }
    var v = a * R(r, t) / R(r, f);
    $("cvOut").value = fmtN(v, t === "JPY" ? 0 : 2) + " " + t;
    $("cvNote").textContent = "Taux de référence BCE du " + shortD(ds[ds.length - 1]) + (state.live ? "" : " (instantané hors ligne)") + ". Votre banque ou courtier applique une marge.";
  }


  /* ---------- Traduction française des titres venus de sources anglaises ---------- */
  var GLOSS = [
    ["ADP Non-Farm Employment Change", "Emplois privés ADP"], ["Non-Farm Employment Change", "Créations d'emplois (NFP)"], ["Non-Farm Payrolls", "Créations d'emplois (NFP)"],
    ["Average Hourly Earnings", "Salaire horaire moyen"], ["Unemployment Claims", "Inscriptions au chômage"], ["Unemployment Rate", "Taux de chômage"],
    ["Claimant Count Change", "Demandeurs d'allocations chômage"], ["Employment Change", "Variation de l'emploi"], ["Employment Cost Index", "Indice du coût de l'emploi"],
    ["JOLTS Job Openings", "Offres d'emploi JOLTS"], ["Core PCE Price Index", "Indice PCE sous-jacent"], ["PCE Price Index", "Indice PCE"],
    ["Trimmed Mean CPI", "IPC moyenne tronquée"], ["Median CPI", "IPC médian"], ["Tokyo Core CPI", "IPC sous-jacent de Tokyo"], ["National Core CPI", "IPC sous-jacent national"],
    ["Core CPI", "IPC sous-jacent"], ["Flash CPI", "IPC flash"], ["CPI", "IPC (inflation)"], ["Core PPI", "Prix à la production sous-jacents"], ["PPI", "Prix à la production"],
    ["Prelim UoM Consumer Sentiment", "Moral des ménages Michigan (préliminaire)"], ["UoM Consumer Sentiment", "Moral des ménages Michigan"],
    ["Prelim UoM Inflation Expectations", "Anticipations d'inflation Michigan (préliminaire)"], ["UoM Inflation Expectations", "Anticipations d'inflation Michigan"],
    ["CB Consumer Confidence", "Confiance des consommateurs (Conference Board)"], ["Consumer Confidence", "Confiance des consommateurs"], ["Business Confidence", "Confiance des entreprises"],
    ["Ifo Business Climate", "Climat des affaires Ifo"], ["ZEW Economic Sentiment", "Sentiment économique ZEW"],
    ["ISM Manufacturing PMI", "ISM manufacturier"], ["ISM Services PMI", "ISM services"], ["Non-Manufacturing PMI", "PMI non manufacturier"],
    ["Manufacturing PMI", "PMI manufacturier"], ["Services PMI", "PMI services"], ["Chicago PMI", "PMI de Chicago"],
    ["Empire State Manufacturing Index", "Indice manufacturier Empire State"], ["Philly Fed Manufacturing Index", "Indice manufacturier de la Fed de Philadelphie"],
    ["Core Retail Sales", "Ventes au détail hors auto"], ["Retail Sales", "Ventes au détail"], ["Core Durable Goods Orders", "Commandes de biens durables hors transport"],
    ["Durable Goods Orders", "Commandes de biens durables"], ["Industrial Production", "Production industrielle"], ["Trade Balance", "Balance commerciale"],
    ["Current Account", "Compte courant"], ["Building Permits", "Permis de construire"], ["Housing Starts", "Mises en chantier"], ["Existing Home Sales", "Ventes de logements anciens"],
    ["New Home Sales", "Ventes de logements neufs"], ["Pending Home Sales", "Promesses de vente de logements"], ["Personal Spending", "Dépenses des ménages"], ["Personal Income", "Revenus des ménages"],
    ["Crude Oil Inventories", "Stocks de pétrole brut"], ["Natural Gas Storage", "Stocks de gaz naturel"], ["Advance GDP", "PIB (première estimation)"], ["Prelim GDP", "PIB (préliminaire)"],
    ["Final GDP", "PIB (définitif)"], ["GDP", "PIB"], ["Federal Funds Rate", "Taux directeur de la Fed"], ["FOMC Statement", "Communiqué du FOMC"],
    ["FOMC Meeting Minutes", "Compte rendu du FOMC"], ["FOMC Press Conference", "Conférence de presse du FOMC"], ["Main Refinancing Rate", "Taux de refinancement de la BCE"],
    ["Official Bank Rate", "Taux directeur de la BoE"], ["Official Cash Rate", "Taux directeur de la RBNZ"], ["Cash Rate", "Taux directeur de la RBA"], ["Overnight Rate", "Taux directeur de la BoC"],
    ["BOJ Policy Rate", "Taux directeur de la BoJ"], ["SNB Policy Rate", "Taux directeur de la BNS"], ["Monetary Policy Statement", "Communiqué de politique monétaire"],
    ["Monetary Policy Report", "Rapport de politique monétaire"], ["Press Conference", "conférence de presse"], ["Bank Holiday", "Jour férié"], ["Speaks", "discours"],
    ["German ", "Allemagne : "], ["French ", "France : "], ["Italian ", "Italie : "], ["Spanish ", "Espagne : "], ["Flash ", "flash "], ["Prelim ", "préliminaire "],
    ["Rate Statement", "communiqué sur les taux"], ["Annual Budget Release", "Présentation du budget annuel"], ["Budget Release", "Présentation du budget"],
    ["Bank Lending", "Crédit bancaire"], ["Money Supply", "Masse monétaire"], ["Mortgage Approvals", "Prêts immobiliers accordés"], ["Housing Price Index", "Prix des logements"],
    ["House Price Index", "Prix des logements"], ["Import Prices", "Prix à l'importation"], ["Export Prices", "Prix à l'exportation"], ["Treasury Currency Report", "Rapport du Trésor sur les changes"],
    ["Inflation Expectations", "Anticipations d'inflation"], ["Labor Cost Index", "Indice du coût du travail"], ["Wage Price Index", "Indice des salaires"],
    ["Retail Sales", "Ventes au détail"], ["Gov Council Member", "Membre du Conseil des gouverneurs"], ["Governor", "gouverneur"], ["President", "président"],
    ["BOC ", "BoC "], ["BOE ", "BoE "], ["BOJ ", "BoJ "], ["ECB ", "BCE "], ["SNB ", "BNS "], ["MPC Member", "Membre du MPC"],
    [" q/q", " t/t"], [" y/y", " a/a"]
  ];
  function frEvent(t) {
    var out = String(t || ""), hit = false;
    GLOSS.forEach(function (g) { if (out.indexOf(g[0]) >= 0) { out = out.split(g[0]).join(g[1]); hit = true; } });
    return { t: out, ok: hit };
  }
  var MOIS_EN = { JAN: "janv.", FEB: "févr.", MAR: "mars", APR: "avr.", MAY: "mai", JUN: "juin", JUL: "juil.", AUG: "août", SEP: "sept.", OCT: "oct.", NOV: "nov.", DEC: "déc." };
  var MONTHS_EN = { January: "janvier", February: "février", March: "mars", April: "avril", May: "mai", June: "juin", July: "juillet", August: "août", September: "septembre", October: "octobre", November: "novembre", December: "décembre" };
  function bpsFr(n) { return (n / 100).toFixed(2).replace(".", ",") + " pt"; }
  function kalshiTitle(x) {
    var m = /-(\d{2})([A-Z]{3})/.exec(x.ev || ""), when = m ? (MOIS_EN[m[2]] || m[2]) + " 20" + m[1] : "";
    if (x.s === "KXFEDDECISION") return "Décision de la Fed, réunion de " + when;
    if (x.s === "KXFED") return "Taux de la Fed (borne haute) après la réunion de " + when;
    return x.t || x.ev;
  }
  function kalshiOut(o) {
    var s = String(o || ""), m = /^(Hike|Cut)\s*(>?)\s*(\d+)\s*bps/i.exec(s);
    if (m) return (/hike/i.test(m[1]) ? "Hausse " : "Baisse ") + (m[2] ? "de plus de " : "de ") + bpsFr(+m[3]);
    if (/maintain|hold|no change/i.test(s)) return "Maintien du taux";
    return s.replace(/Above/i, "Au-dessus de").replace(/Below/i, "En dessous de").replace(/or above/i, "ou plus").replace(/or below/i, "ou moins").replace(/(\d)\.(\d)/g, "$1,$2");
  }
  function polyFr(s) {
    var t = String(s || "");
    t = t.replace(/^How many Fed rate cuts in (\d{4})\?/i, "Combien de baisses de taux de la Fed en $1 ?")
      .replace(/^Fed decision in ([A-Za-z]+)\??/i, function (a, mo) { return "Décision de la Fed en " + (MONTHS_EN[mo] || mo) + " ?"; })
      .replace(/^No change$/i, "Pas de changement").replace(/(\d+)\+?\s*bps\s*decrease/i, function (a, n) { return "Baisse de " + bpsFr(+n) + (a.indexOf("+") >= 0 ? " ou plus" : ""); })
      .replace(/(\d+)\+?\s*bps\s*increase/i, function (a, n) { return "Hausse de " + bpsFr(+n) + (a.indexOf("+") >= 0 ? " ou plus" : ""); })
      .replace(/\((\d+) bps\)/g, function (a, n) { return "(" + bpsFr(+n) + ")"; });
    Object.keys(MONTHS_EN).forEach(function (k) { t = t.replace(new RegExp("\\b" + k + "\\b", "g"), MONTHS_EN[k]); });
    return t;
  }
  function trLink(u) { return ""; } /* 6 nov. 2026 : tout est traduit automatiquement et lu dans le lecteur intégré */
  function trLinkOld(u) { return /^https?:\/\//i.test(u || "") ? ' <a href="https://translate.google.com/translate?sl=auto&tl=fr&u=' + encodeURIComponent(u) + '" target="_blank" rel="noopener" title="Ouvrir la page traduite en français"><small>traduire</small></a>' : ""; }

  /* ---------- Trafic maritime ---------- */
  var SHIPFR = [["Hormuz", "Détroit d'Ormuz"], ["Bab el-Mandeb", "Bab el-Mandeb (mer Rouge)"], ["Suez", "Canal de Suez"], ["Malacca", "Détroit de Malacca"],
    ["Panama", "Canal de Panama"], ["Good Hope", "Cap de Bonne-Espérance"], ["Bosporus", "Bosphore"], ["Gibraltar", "Détroit de Gibraltar"], ["Dover", "Pas de Calais"],
    ["Taiwan", "Détroit de Taïwan"], ["Korea", "Détroit de Corée"], ["Sunda", "Détroit de la Sonde"], ["Lombok", "Détroit de Lombok"], ["Makassar", "Détroit de Makassar"],
    ["Oresund", "Øresund"], ["Kerch", "Détroit de Kertch"], ["Bering", "Détroit de Béring"], ["Magellan", "Détroit de Magellan"], ["Yucatan", "Canal du Yucatán"],
    ["Florida", "Détroit de Floride"], ["Windward", "Passage du Vent"], ["Mona", "Passage de la Mona"], ["Torres", "Détroit de Torrès"], ["Ombai", "Détroit d'Ombai"],
    ["Balabac", "Détroit de Balabac"], ["Mindoro", "Détroit de Mindoro"], ["Tsugaru", "Détroit de Tsugaru"], ["Bass", "Détroit de Bass"]];
  function shipName(n) { for (var i = 0; i < SHIPFR.length; i++) if (String(n).indexOf(SHIPFR[i][0]) >= 0) return { fr: SHIPFR[i][1], o: i }; return { fr: n, o: 99 }; }
  function renderShip() {
    var s = AUTO && AUTO.shipping, tb = $("shipTbl");
    if (!s || !s.c) { tb.innerHTML = '<tbody><tr><td>Pas encore de données du robot. Voir « Fraîcheur des données ».</td></tr></tbody>'; $("shipMeta").textContent = "robot : en attente"; return; }
    var avg = function (a) { a = a.filter(function (x) { return typeof x === "number"; }); return a.length ? a.reduce(function (p, q) { return p + q; }, 0) / a.length : null; };
    var rows = Object.keys(s.c).map(function (k) {
      var r = s.c[k], last7 = r.slice(-7), prev7 = r.slice(-14, -7), a = avg(last7.map(function (x) { return x[1]; })), b = avg(prev7.map(function (x) { return x[1]; }));
      return { n: shipName(k), raw: k, a: a, ch: a !== null && b ? (a / b - 1) * 100 : null, tk: avg(last7.map(function (x) { return x[2]; })), last: r[r.length - 1][0], sp: r.slice(-30).map(function (x) { return { v: x[1] || 0 }; }) };
    }).filter(function (x) { return x.a !== null; }).sort(function (x, y) { return x.n.o - y.n.o || y.a - x.a; });
    tb.innerHTML = '<thead><tr><th>Passage</th><th class="r">Navires / jour</th><th class="r">Var. 7 j</th><th class="r col-core">Pétroliers / jour</th><th>30 jours</th></tr></thead><tbody>' + rows.slice(0, 14).map(function (x) {
      return '<tr><td title="' + esc(x.raw) + '"><b>' + esc(x.n.fr) + '</b></td><td class="r num">' + fmt(x.a, 0) + '</td><td class="r num ' + (x.ch === null ? "" : cls(x.ch)) + '">' + (x.ch === null ? "–" : pct(x.ch)) + '</td><td class="r num col-core">' + (x.tk === null ? "–" : fmt(x.tk, 0)) + "</td><td>" + (x.sp.length > 3 ? spark(x.sp) : "") + "</td></tr>";
    }).join("") + "</tbody>";
    var a = ageDays(s.asof);
    $("shipMeta").innerHTML = "jusqu'au " + shortD(s.asof) + " " + badge(a <= 10 ? "ok" : a <= 21 ? "old" : "ko");
  }
  var SHIPZ = [["Ormuz", 26.4, 56.4, 7], ["Mer Rouge", 13.2, 43.0, 7], ["Suez", 30.3, 32.5, 8], ["Malacca", 2.8, 101.0, 6], ["Panama", 9.1, -79.7, 9], ["Manche", 50.6, 1.2, 7], ["Monde", 20, 10, 3]];
  $("shipBtns").innerHTML = SHIPZ.map(function (z, i) { return '<button type="button" class="btn" data-z="' + i + '">' + z[0] + "</button>"; }).join(" ");
  $("shipBtns").addEventListener("click", function (e) {
    var b = e.target.closest("button[data-z]"); if (!b) return;
    var z = SHIPZ[+b.getAttribute("data-z")];
    var doc = '<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;background:#0d0d0f}</style></head><body><script>var width="100%";var height="420";var latitude="' + z[1] + '";var longitude="' + z[2] + '";var zoom="' + z[3] + '";var names=false;<\/script><script src="https://www.vesselfinder.com/aismap.js"><\/script></body></html>';
    var f = document.createElement("iframe"); f.setAttribute("title", "Carte des navires : " + z[0]); f.style.cssText = "width:100%;height:430px;border:0;display:block;background:#0d0d0f";
    f.srcdoc = doc; $("shipMap").innerHTML = ""; $("shipMap").appendChild(f);
  });
  function renderSentWidget() {
    var w = AUTO && AUTO.sentiment_widget, box = $("sentWidget");
    if (!w || !/^https:\/\/freeserv\.dukascopy\.com\//.test(w.url)) { box.innerHTML = ""; return; }
    if (box.getAttribute("data-u") === w.url) return;
    box.setAttribute("data-u", w.url);
    box.innerHTML = '<iframe title="Indice de sentiment SWFX (Dukascopy)" loading="lazy" src="' + esc(w.url) + '" style="width:100%;height:520px;border:0;display:block;background:#fff"></iframe><p class="note">Indice de sentiment SWFX de la banque Dukascopy : part des positions acheteuses et vendeuses de ses clients, mise à jour toutes les 30 minutes. Widget gratuit, adresse vérifiée par le robot le ' + esc(w.checked) + ".</p>";
  }

  /* ---------- Vidéos ---------- */
  var vidLang = "all";
  function renderVid() {
    var v = (AUTO && AUTO.videos) || [], L = v.filter(function (x) { return vidLang === "all" || x.lang === vidLang; });
    $("vidList").innerHTML = L.length ? L.slice(0, 12).map(function (x) {
      if (!/^[\w-]{11}$/.test(x.id || "")) return "";
      return '<button type="button" data-vid="' + x.id + '"><img loading="lazy" alt="" src="https://i.ytimg.com/vi/' + x.id + '/mqdefault.jpg"><span>' + esc(x.t) + "</span><small>" + esc(x.ch) + (x.d ? " · " + shortD(x.d) : "") + (x.lang === "en" ? " · anglais" : "") + "</small></button>";
    }).join("") : '<p class="note pad">' + (v.length ? "Aucune vidéo dans cette langue pour l'instant." : "Pas encore de vidéos du robot. Voir « Fraîcheur des données ».") + "</p>";
  }
  $("vidList").addEventListener("click", function (e) {
    var b = e.target.closest("button[data-vid]"); if (!b) return;
    $("vidPlayer").innerHTML = '<div class="vplay"><iframe src="https://www.youtube-nocookie.com/embed/' + b.getAttribute("data-vid") + '?autoplay=1&hl=fr&cc_lang_pref=fr" title="Vidéo" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe></div>';
    $("vidPlayer").scrollIntoView({ behavior: "smooth", block: "nearest" });
  });
  Array.prototype.forEach.call(document.querySelectorAll(".seg button[data-vl]"), function (b) {
    b.addEventListener("click", function () {
      vidLang = b.getAttribute("data-vl");
      Array.prototype.forEach.call(document.querySelectorAll(".seg button[data-vl]"), function (x) { x.setAttribute("aria-pressed", String(x === b)); });
      renderVid();
    });
  });


  /* =====================================================================
     BRANCHES : accueil en tuiles, chaque outil dans sa branche (31 oct. 2026)
     ===================================================================== */
  var BR = [
    { id: "guide", grp: "MON BIAIS", t: "Mon biais XAUUSD", ic: "◎", d: "Le guide en 8 parties : macro, Fed, marchés, positionnement, géopolitique, annonces et sentiment, États-Unis contre Europe, conclusion avec score S", blocks: ["guide"], p: [] },
    { id: "matin", grp: "MARCHÉ", t: "Briefing du matin", ic: "☀", d: "Débriefing IA (géopolitique, budgets, macro, catalyseurs, drivers), résumé de la veille, alertes, publications du jour à l'heure de Kinshasa, biais, scénarios et régime macro", blocks: ["recap"], p: ["ia", "matin", "scenarios", "regime"], g: { ia: "Débriefing IA", matin: "Résumé du jour", scenarios: "Lecture du marché" } },
    { id: "direct", grp: "MARCHÉ", t: "En direct", ic: "◉", d: "Cours en direct, Bloomberg TV, graphiques, moniteur multi-actifs, sessions", blocks: ["cours", "tv"], p: ["marches", "multi", "sessions"], g: { marches: "Graphiques", multi: "Multi-actifs et sessions" } },
    { id: "or", grp: "MARCHÉ", t: "Or", ic: "◆", d: "XAU/USD, tableau à 6 piliers, flux de l'or (ETF, banques centrales), volatilité", p: ["or", "scorecard", "flux", "orvol"], g: { or: "Cours", scorecard: "Analyse fondamentale", orvol: "Volatilité" } },
    { id: "drivers", grp: "MARCHÉ", t: "Drivers et devises", ic: "⇄", d: "Drivers et biais par marché, moteurs du marché, force des devises sur tous les horizons, paires, carte thermique", blocks: ["drivers", "force"], p: ["moteurs", "fstr", "force", "heat", "paires", "selPanel", "~duo"], g: { moteurs: "Moteurs", fstr: "Force des devises", paires: "Paires et graphique" } },
    { id: "analyse", grp: "MARCHÉ", t: "Analyse technique", ic: "∿", d: "Graphique de chaque paire, de l'or et des indices avec moyennes mobiles 20/50/100, Bollinger, RSI, MACD ; indices des deux devises ; unités 1 h, 4 h, jour, semaine", blocks: ["ta"], p: [] },
    { id: "calendrier", grp: "MARCHÉ", t: "Calendrier économique", ic: "▦", d: "Prochaines annonces avec compte à rebours, chiffres réels contre prévus, semaine passée, surprises et réactions du marché", blocks: ["next", "rel"], p: ["calendrier", "semaine", "surprises", "reactions"], g: { calendrier: "Calendrier complet", surprises: "Surprises et réactions" } },
    { id: "actus", grp: "MARCHÉ", t: "Actualités et analyses", ic: "✎", d: "Fil d'actualités avec urgences et mots-clés, notes des banques, consensus, communiqués, vidéos", blocks: ["essentiel", "jour", "fj", "flash", "articles"], p: ["analyses", "consensus", "actus", "videos"], g: { analyses: "Recherche des banques", actus: "Communiqués et vidéos" } },
    { id: "geo", grp: "MARCHÉ", t: "Géopolitique", ic: "⚑", d: "Moniteur de risque (crises, alertes, prédictions, énergie), trafic maritime et détroits", blocks: ["geoclair"], p: ["geopol", "maritime"], g: { geopol: "Détails techniques (pour aller plus loin)" } },
    { id: "macro", grp: "MACRO", t: "Données macro", ic: "▤", d: "Indicateurs des 8 économies, cycle américain, déficits et dettes, projections Fed et BCE, indicateurs des desks, guide de lecture", p: ["indicateurs", "desk", "bce34", "cycle", "deficits", "lecture"], g: { indicateurs: "Indicateurs", bce34: "Zone euro (étape 3.4)", cycle: "Cycle et finances publiques", lecture: "Guide" } },
    { id: "carte", grp: "MACRO", t: "Carte du monde", ic: "◍", d: "En direct : devise, bourse, taux à 10 ans, taux directeur, inflation, news et prochaine annonce de chaque pays ; G8 : inflation, taux, croissance, chômage, dette, PMI avec classement et comparaison ; carte mondiale détaillée ; réserves", blocks: ["wlive", "g8"], p: ["monde", "reserves"] },
    { id: "banques", grp: "MACRO", t: "Banques centrales", ic: "⌂", d: "Taux directeurs, probabilités de taux, prochaines réunions, comités, zone euro", blocks: ["banques"], p: ["banques", "cbhist", "cbsurp", "probas", "probasx", "fedspeak", "cbvotes", "comite", "rstar", "dotplot", "bceproj", "agenda", "fedliq", "mof", "bce"], g: { banques: "Taux et décisions", probas: "Anticipations du marché", fedspeak: "Comités et orientations", rstar: "Repères : taux neutre et projections", agenda: "Réunions", fedliq: "Liquidité, bilans et change", bce: "Zone euro : taux et BCE" } },
    { id: "taux", grp: "MACRO", t: "Taux et courbes", ic: "%", d: "Pricing de la Fed, règle de Taylor, courbes US et zone euro, taux réels, VIX et dollar, écarts entre pays", p: ["pricing", "taylor", "courbe", "taux", "ezone", "ecarts"], g: { pricing: "Fed : où vont les taux", courbe: "Courbes et taux réels", ezone: "Zone euro et écarts" } },
    { id: "courbes", grp: "MACRO", t: "Courbes", ic: "∿", d: "Toutes les courbes : or, dollar, taux, volatilité, inflation, emploi, devises, positionnement COT (3 mois à maximum)", p: ["courbes"] },
    { id: "saison", grp: "MACRO", t: "Saisonnalité", ic: "◔", d: "Rendement moyen par mois et par semaine sur 20 ans, taux de réussite (or et paires)", p: ["saison"] },
    { id: "cot", grp: "POSITIONNEMENT", t: "COT", ic: "⚖", d: "16 actifs : extrêmes sur 3 ans, direction par catégorie, résumé ; flux de l'or, de l'euro et du dollar ; COT des banques", blocks: ["cot"], p: ["e19", "cot"] },
    { id: "dmx", grp: "POSITIONNEMENT", t: "Particuliers", ic: "☺", d: "Sentiment des particuliers : répartition, prix moyens, pips latents, extrêmes", blocks: ["dmx"], p: ["sentiment"] },
    { id: "correl", grp: "POSITIONNEMENT", t: "Corrélations", ic: "≈", d: "Corrélation d'un actif avec plus de 30 autres (20, 60, 120 séances), corrélations des devises, volatilité", blocks: ["corr"], p: ["correl", "vola"] },
    { id: "conf", grp: "POSITIONNEMENT", t: "Confluences", ic: "✓", d: "Faits haussiers et baissiers tirés de tous les outils, pour chaque paire et pour l'or", blocks: ["conf"], p: [] },
    { id: "alertes", grp: "OUTILS", t: "Alertes", ic: "⏰", d: "Alertes de prix, d'annonce et de changement de biais, notifications", blocks: ["alertes"], p: [] },
    { id: "outils", grp: "OUTILS", t: "Outils", ic: "⚙", d: "Calcul de lots, checklist, gestion du risque, pivots et convertisseur, notes, liens", p: ["calc", "check", "conseils", "outils", "notes", "liens"], g: { calc: "Avant d'entrer", outils: "Outils, notes et liens" } },
    { id: "donnees", grp: "OUTILS", t: "Données", ic: "✓", d: "Fraîcheur de chaque source (robot) et liens", p: ["robot"] }
  ];
;
  /* Une phrase simple par branche : la question à laquelle elle répond et par où commencer */
  var EN_CLAIR = {
    matin: "le résumé à lire en premier chaque matin : ce qui a bougé, les publications du jour à l'heure de Kinshasa et le sens probable de l'or et des devises.",
    direct: "les prix qui bougent maintenant, Bloomberg TV et l'humeur des marchés (peur ou confiance).",
    or: "l'or est-il soutenu ou sous pression ? Commencez par le cours, puis le tableau à 6 piliers (vert = soutien, rouge = pression).",
    drivers: "ce qui fait bouger chaque marché et quelles devises sont fortes ou faibles. Les meilleurs écarts sont entre la plus forte et la plus faible.",
    analyse: "le graphique d'une paire avec ses indicateurs (moyennes, RSI, Bollinger, MACD) et lequel des deux devises fait bouger la paire.",
    calendrier: "quand tombent les chiffres et s'ils sont meilleurs ou moins bons que prévu (vert / rouge).",
    actus: "les nouvelles qui comptent, filtrées. Touchez « Urgent » pour l'essentiel.",
    geo: "les risques dans le monde : conflits, routes maritimes, sanctions. Une forte tension soutient en général l'or et le dollar.",
    macro: "l'économie en chiffres. Une case verte aide la devise, une case rouge la pénalise.",
    carte: "comparer les 8 grandes économies : qui a le plus d'inflation, les taux les plus hauts, la croissance la plus forte.",
    banques: "les banques centrales : leurs taux, leurs prochaines réunions et ce que le marché attend.",
    taux: "que va faire la Fed et que disent les taux ? Des taux réels en hausse pèsent souvent sur l'or ; en baisse, ils le soutiennent.",
    courbes: "l'évolution dans le temps des chiffres qui comptent : choisissez la période, puis passez le doigt sur une courbe pour lire la valeur et la date.",
    saison: "comment l'or et les paires se comportent en moyenne chaque mois depuis 20 ans. Une tendance, pas une garantie.",
    cot: "comment les gros acteurs sont placés. Une position extrême peut annoncer un retournement.",
    dmx: "ce que font les petits traders. Quand ils sont presque tous du même côté, le marché part souvent dans l'autre sens.",
    correl: "quels actifs bougent ensemble ou à l'opposé, pour éviter de prendre deux fois le même risque.",
    conf: "tous les arguments pour et contre une paire, réunis en une liste. Ce n'est pas un signal d'achat ou de vente.",
    alertes: "être prévenu au bon moment, même si vous regardez ailleurs (site ouvert).",
    outils: "calculer la taille de vos positions et vérifier votre checklist avant d'entrer.",
    donnees: "l'état du robot : la date de chaque source et ce qui est en panne."
  };

  /* Panneaux ouverts d'office dans chaque branche (les autres sont repliés) */
  var ESS = { matin: ["ia", "matin", "scenarios"], direct: ["marches"], or: ["or", "scorecard"], drivers: ["moteurs", "fstr"], analyse: [], guide: [], calendrier: ["calendrier"], actus: ["analyses"], geo: [], macro: ["indicateurs", "bce34"], carte: ["monde"], banques: ["banques", "probas", "probasx", "fedspeak"], taux: ["pricing", "courbe"], saison: ["saison"], courbes: ["courbes"], cot: ["e19"], dmx: ["sentiment"], correl: ["correl"], conf: [], alertes: [], outils: ["calc", "check"], donnees: ["robot"] };
  function setFold(el, folded) {
    el.classList.toggle("fold", folded);
    var b = el.querySelector(":scope > .ph > .foldbtn"); if (b) { b.textContent = folded ? "Afficher ▾" : "Replier ▴"; b.setAttribute("aria-expanded", folded ? "false" : "true"); }
    try { localStorage.setItem("fold:" + el.id, folded ? "closed" : "open"); } catch (e) { /* stockage indisponible */ }
    if (!folded) setTimeout(function () { window.dispatchEvent(new Event("resize")); if (typeof refreshMinis === "function") refreshMinis(); }, 30);
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest(".foldbtn"); if (b) { var el = b.closest(".panel"); setFold(el, !el.classList.contains("fold")); return; }
    var h = e.target.closest && e.target.closest(".panel.fold > .ph"); if (h && !e.target.closest("a,button,select,input")) setFold(h.parentNode, false);
  });
  var WIDE = { ia: 1, bce: 1, e19: 1, consensus: 1, ezone: 1, deficits: 1, scenarios: 1, fstr: 1, flux: 1, multi: 1, regime: 1, moteurs: 1, matin: 1, reactions: 1, dotplot: 1, bceproj: 1, cycle: 1, orvol: 1, reserves: 1, force: 1, indicateurs: 1, calendrier: 1, monde: 1, geopol: 1, maritime: 1, marches: 1, pricing: 1, analyses: 1, videos: 1, robot: 1, saison: 1, heat: 1, or: 1, banques: 1 };
  var PANEL_BR = {}, curBr = "", rateMinisDone = false;
  /* Nature des données de chaque panneau (demandée par l'audit) : EN DIRECT, DIFFÉRÉ, QUOTIDIEN, HEBDO, MENSUEL, ANNUEL, MANUEL, CALCUL */
  var NATURE = {
    courbes: ["QUOTIDIEN", "historiques relevés par le robot : prix et taux quotidiens, inflation et emploi mensuels, COT hebdomadaire"],
    ia: ["CALCUL", "texte généré par IA à partir des données du robot (jamais un conseil financier) ; mouvements de séance calculés par le terminal"],
    lecture: ["GUIDE", "texte explicatif fixe"], calc: ["CALCUL", "calcul dans votre navigateur"], check: ["OUTIL", "cases enregistrées sur cet appareil"], conseils: ["GUIDE", "règles de gestion du risque"], notes: ["OUTIL", "notes enregistrées sur cet appareil"], liens: ["LIENS", "sites officiels et gratuits"],
    ezone: ["DIFFÉRÉ", "rendements CNBC relus à chaque passage du robot ; BCE et Bundesbank (officiel, quotidien et mensuel)"], deficits: ["MENSUEL", "Trésor US et ONS (mensuel), Eurostat (trimestriel, annuel), OCDE (annuel + prévisions)"],
    paires: ["QUOTIDIEN", "fixings de la BCE, 1 fois par jour ; graphique relu toutes les 15 min"], sessions: ["EN DIRECT", "horloges calculées dans votre navigateur"],
    or: ["EN DIRECT", "jeton PAXG (Binance), relu toutes les 30 s ; contrat à terme COMEX différé (robot)"], risque: ["QUOTIDIEN", "calculé à partir des fixings BCE"], rang: ["QUOTIDIEN", "fixings BCE"], force: ["QUOTIDIEN", "fixings BCE ; horizons 1 h et 4 h : cotations différées (robot)"],
    banques: ["QUOTIDIEN", "taux, décisions et inflation relus par le robot (BRI, banques centrales, OCDE, Eurostat, BLS)"], selPanel: ["QUOTIDIEN", "fixings BCE"], agenda: ["OFFICIEL", "Fed : calendrier officiel lu par le robot ; autres banques : calendriers officiels publiés un an à l'avance"],
    semaine: ["HEBDO", "calendrier Forex Factory relu par le robot"], indicateurs: ["MENSUEL", "OCDE, instituts officiels et derniers chiffres publiés (calendrier), relus par le robot ; « auto » sur chaque case"], scorecard: ["CALCUL", "règles fixes sur les données du robot ; non validé statistiquement"],
    desk: ["QUOTIDIEN", "Trésor US, CBOE, OFR, FRED (robot)"], fedliq: ["HEBDO", "Fed (H.4.1) et FRED, calcul de la liquidité nette (robot)"], cbhist: ["OFFICIEL", "BRI, série quotidienne des taux directeurs (robot)"], probasx: ["QUOTIDIEN", "Central Bank Watch, contrats à terme de taux courts (site tiers)"], cbsurp: ["CALCUL", "BRI, probabilités relevées chaque jour, clôtures quotidiennes"], cbvotes: ["OFFICIEL", "communiqués de la Fed et de la BoE"], rstar: ["TRIMESTRIEL", "Fed de New York (modèle HLW)"], mof: ["OFFICIEL", "ministère des Finances du Japon"], fedspeak: ["CALCUL", "liste officielle de la Fed, discours et presse (robot)"], probasx: ["QUOTIDIEN", "Central Bank Watch, contrats à terme de taux courts (site tiers)"], cbsurp: ["CALCUL", "BRI, probabilités relevées chaque jour, clôtures quotidiennes"], cbvotes: ["OFFICIEL", "communiqués de la Fed et de la BoE"], rstar: ["TRIMESTRIEL", "Fed de New York (modèle HLW)"], mof: ["OFFICIEL", "ministère des Finances du Japon"], fedspeak: ["CALCUL", "liste officielle de la Fed, discours et presse (robot)"], ecarts: ["QUOTIDIEN", "taux directeurs officiels"], saison: ["MENSUEL", "historique 20 ans, recalculé chaque semaine"], calendrier: ["DIFFÉRÉ", "Forex Factory (semaine en cours) et TradingView (semaine suivante) relus à chaque passage du robot ; chiffres réels officiels quand disponibles"],
    heat: ["QUOTIDIEN", "fixings BCE"], correl: ["QUOTIDIEN", "fixings BCE"], vola: ["QUOTIDIEN", "fixings BCE"], monde: ["QUOTIDIEN", "géopolitique : GDELT relu à chaque passage du robot ; macro : Banque mondiale (annuel)"], geopol: ["QUOTIDIEN", "GDELT (toutes les 15 min, relu par le robot), indice GPR (quotidien, quelques jours de retard), avis officiels US"], maritime: ["HEBDO", "FMI PortWatch ; carte des navires en direct (VesselFinder)"],
    consensus: ["DIFFÉRÉ", "relevé automatique des titres de presse (Google Actualités) à chaque passage du robot"], comite: ["CALCUL", "orientation calculée sur la dernière décision, l'inflation sous-jacente et les anticipations de marché"], probas: ["DIFFÉRÉ", "méthode CME FedWatch recalculée sur les contrats à terme fed funds (CBOT, différés) + marchés publics Kalshi et Polymarket"], sentiment: ["DIFFÉRÉ", "Myfxbook via le robot"],
    outils: ["CALCUL", "calculs dans votre navigateur"], pricing: ["DIFFÉRÉ", "Kalshi (robot) et courbes officielles quotidiennes"], analyses: ["DIFFÉRÉ", "flux RSS relus par le robot"], orvol: ["QUOTIDIEN", "GVZ (CBOE) et or"],
    courbe: ["QUOTIDIEN", "Trésor américain"], taylor: ["CALCUL", "chiffres officiels BLS et dot plot"], surprises: ["MENSUEL", "prévisions contre chiffres officiels"], reserves: ["ANNUEL", "Banque mondiale"], dotplot: ["TRIMESTRIEL", "projections officielles de la Fed"],
    bceproj: ["TRIMESTRIEL", "tableau lu automatiquement sur la page officielle de la BCE à chaque nouvelle publication"], regime: ["CALCUL", "règles fixes sur données officielles"], moteurs: ["CALCUL", "données quotidiennes du robot"], cycle: ["MENSUEL", "chiffres officiels BLS"],
    matin: ["DIFFÉRÉ", "clôtures de la veille et dernier passage du robot"], reactions: ["DIFFÉRÉ", "bougies 1 à 60 min (Yahoo) autour de chaque publication"], marches: ["EN DIRECT", "graphiques maison : historique et cotation CNBC relue toutes les 60 s ; peur et avidité CNN"], taux: ["QUOTIDIEN", "Trésor US, CBOE, BCE"],
    cot: ["HEBDO", "CFTC : positions du mardi, publiées le vendredi"], actus: ["DIFFÉRÉ", "communiqués RSS relus par le robot"], videos: ["DIFFÉRÉ", "flux YouTube relus par le robot"], robot: ["DIFFÉRÉ", "état du dernier passage du robot"],
    flux: ["QUOTIDIEN", "ETF GLD (émetteur), CFTC, Banque mondiale"], multi: ["QUOTIDIEN", "clôtures quotidiennes (Yahoo, Trésor)"], bce: ["QUOTIDIEN", "calendrier économique (chiffres réels et consensus), BCE (taux, €STR), CNBC et Bundesbank (rendements), communiqués BCE"], e19: ["HEBDO", "CFTC (COT détaillé du mardi, rapport mensuel des banques), ETF GLD/IAU, World Gold Council"], signaux: ["QUOTIDIEN", "Trésor US (courbe), ICE BofA via l'API FRED (crédit), Fed de Chicago (NFCI, hebdo)"], scenarios: ["CALCUL", "règles fixes sur les données du robot"], fstr: ["DIFFÉRÉ", "cotations heure par heure (robot) et fixings BCE"]
  };
  function tagNature() {
    Object.keys(NATURE).forEach(function (id) {
      var el = $(id), h = el && el.querySelector(".ph h2"); if (!h || h.querySelector(".nat")) return;
      var n = NATURE[id], sp = document.createElement("span"); sp.className = "nat nat-" + n[0].toLowerCase().replace(/[^a-z]/g, ""); sp.textContent = n[0]; sp.title = n[1]; h.appendChild(sp);
      if (n[0] === "EN DIRECT") sp.setAttribute("data-live", id);
    });
    liveNature();
  }
  /* Badge « EN DIRECT » dynamique : il n'est affiché que si la source directe répond vraiment.
     Sinon : « MARCHÉS FERMÉS » (week-end forex) ou « DIFFÉRÉ » (source injoignable → dernière valeur connue). */
  function liveNature() {
    Array.prototype.forEach.call(document.querySelectorAll(".nat[data-live]"), function (sp) {
      var id = sp.getAttribute("data-live"), base = NATURE[id] ? NATURE[id][1] : "", on, why;
      if (id === "sessions") { on = true; }
      else if (id === "or") { on = !!(state && state.goldLive); why = state && state.goldRobot ? "Binance injoignable : dernière clôture du contrat à terme relevée par le robot" : "cours direct injoignable : dernière valeur connue"; }
      else { var nq = typeof LIVE !== "undefined" && LIVE.q ? Object.keys(LIVE.q).length : 0; on = nq > 0 && typeof liveOpen === "function" && liveOpen(); why = nq ? "marchés fermés : dernières cotations connues" : "cotations directes (CNBC) injoignables : historique quotidien seulement"; }
      var closed = !on && id !== "or" && typeof LIVE !== "undefined" && LIVE.q && Object.keys(LIVE.q).length && typeof liveOpen === "function" && !liveOpen();
      var lab = on ? "EN DIRECT" : closed ? "MARCHÉS FERMÉS" : "DIFFÉRÉ";
      if (sp.textContent !== lab) sp.textContent = lab;
      sp.className = "nat nat-" + (on ? "endirect" : "diffr");
      sp.title = on ? base : "Direct indisponible — " + why + ". (" + base + ")";
    });
  }
  /* Étape 3c (29 nov. 2026) : une seule navigation en 8 sections (docs/ARCHITECTURE.md §1). Les 22 pages restent des
     sous-pages avec leur adresse d'origine (#/or, #/banques…) : les favoris continuent de marcher. « » = tableau de bord. */
  var SECT = [
    { id: "tableau", t: "Tableau de bord", ic: "▣", p: ["", "matin", "conf", "alertes"] },
    { id: "macro", t: "Macro", ic: "▤", p: ["macro", "courbes", "carte"] },
    { id: "bc", t: "Banques centrales et taux", ic: "⌂", p: ["banques", "taux"] },
    { id: "marches", t: "Marchés", ic: "◆", p: ["direct", "or", "drivers", "analyse", "correl", "saison", "cot", "dmx"] },
    { id: "geo", t: "Géopolitique", ic: "⚑", p: ["geo"] },
    { id: "news", t: "Actualités et calendrier", ic: "▦", p: ["calendrier", "actus"] },
    { id: "analyses", t: "Analyses et outils", ic: "◎", p: ["guide", "outils"] },
    { id: "sources", t: "Sources et qualité", ic: "✓", p: ["donnees"] }
  ];
  function secOf(id) { return SECT.filter(function (s) { return s.p.indexOf(id) >= 0; })[0] || SECT[0]; }
  function pageName(id) { if (!id) return "Mon tableau de bord"; var b = BR.filter(function (x) { return x.id === id; })[0]; return b ? b.t : id; }
  function renderSecNav(id) {
    var s = secOf(id), nav = $("bnav");
    if (nav) nav.innerHTML = '<select class="secsel" aria-label="Section">' + SECT.map(function (x) { return '<option value="' + x.p[0] + '"' + (x.id === s.id ? " selected" : "") + ">" + x.ic + " " + x.t + "</option>"; }).join("") + '</select><span class="bgsep">' + s.t + "</span>" + s.p.map(function (p) { return '<a href="#/' + p + '"' + (p === id ? ' aria-current="page"' : "") + ">" + pageName(p) + "</a>"; }).join("");
    Array.prototype.forEach.call(document.querySelectorAll(".side-in a[data-sec]"), function (a) { a.setAttribute("aria-current", a.getAttribute("data-sec") === s.id ? "page" : "false"); });
  }
  document.addEventListener("change", function (e) { if (e.target && e.target.classList && e.target.classList.contains("secsel")) location.hash = "#/" + e.target.value; });
  function buildBranches() {
    var main = document.querySelector(".main"), anchor = document.querySelector(".main > .grid"); /* après le bandeau et sa note */
    var nav = document.createElement("nav"); nav.className = "bnav"; nav.id = "bnav"; nav.setAttribute("aria-label", "Branches");
    nav.innerHTML = '<a href="#/">Tableau de bord</a>' + BR.map(function (b, i) { return (i === 0 || BR[i - 1].grp !== b.grp ? '<span class="bgsep">' + b.grp + "</span>" : "") + '<a href="#/' + b.id + '">' + b.t + "</a>"; }).join("");
    main.insertBefore(nav, anchor);
    var hub = document.createElement("section"); hub.className = "hub"; hub.id = "hub"; hub.setAttribute("aria-label", "Accueil");
    main.insertBefore(hub, anchor);
    BR.forEach(function (b) {
      var box = document.createElement("div"); box.className = "branch"; box.id = "br-" + b.id; box.setAttribute("role", "region"); box.setAttribute("aria-label", b.t);
      var sc = secOf(b.id); box.innerHTML = '<div class="bhead"><a href="#/' + sc.p[0] + '">' + sc.ic + " " + sc.t + "</a> › <h1>" + b.t + "</h1><p>" + b.d + '</p>' + (EN_CLAIR[b.id] ? '<p class="enclair"><b>En clair :</b> ' + EN_CLAIR[b.id] + "</p>" : "") + '<div class="bstat" aria-label="Fraîcheur"></div></div>';
      (b.blocks || []).forEach(function (bid) {
        var d = DASH.filter(function (x) { return x.id === bid; })[0]; if (!d) return;
        var sec = document.createElement("section"); sec.className = "dblk brblk wide"; sec.setAttribute("data-blk", bid);
        sec.innerHTML = "<h2>" + d.t + '</h2><div class="dbody"></div>'; box.appendChild(sec);
      });
      b.p.forEach(function (id) {
        var el = id === "~duo" ? document.querySelector(".duo.o-duo") : $(id);
        if (!el) return;
        if (b.g && b.g[id]) { var gh = document.createElement("h2"); gh.className = "bgrp"; gh.textContent = b.g[id]; box.appendChild(gh); }
        if (WIDE[id]) el.classList.add("wide");
        box.appendChild(el); PANEL_BR[id] = b.id;
        if (id === "~duo") { PANEL_BR.risque = b.id; PANEL_BR.rang = b.id; el.classList.add("wide"); }
      });
      main.insertBefore(box, anchor);
      /* Branche allégée : seuls les panneaux essentiels sont ouverts ; les autres sont repliés (titre seul), ouverts au clic */
      var ess = ESS[b.id] || b.p.slice(0, 2);
      b.p.forEach(function (id) {
        var el = $(id); if (!el || ess.indexOf(id) >= 0) return;
        var ph = el.querySelector(":scope > .ph"); if (!ph) return;
        var btn = document.createElement("button"); btn.type = "button"; btn.className = "foldbtn"; btn.setAttribute("aria-expanded", "false"); btn.setAttribute("aria-controls", id);
        ph.appendChild(btn);
        var st = null; try { st = localStorage.getItem("fold:" + id); } catch (e) { /* stockage indisponible */ }
        setFold(el, st !== "open");
      });
    });
    Array.prototype.forEach.call(document.querySelectorAll(".main > .grid, .main > .tools, .main > .duo2"), function (x) { x.classList.add("oldwrap"); });
    var side = document.querySelector(".side-in");
    if (side) side.innerHTML = '<div class="brand"><span class="mark"></span>MACRO FOREX</div>' + SECT.map(function (s) { return '<a href="#/' + s.p[0] + '" data-sec="' + s.id + '">' + s.ic + " " + s.t + '<small class="secn">' + s.p.length + "</small></a>"; }).join("");
    $("fkeys").innerHTML = "";
    window.addEventListener("hashchange", route);
    document.addEventListener("click", function (e) {
      var a = e.target.closest && e.target.closest('a[href^="#"]'); if (!a) return;
      var h = a.getAttribute("href"); if (/^#\//.test(h)) return;
      var id = h.slice(1); if (PANEL_BR[id]) { e.preventDefault(); openPanel(id); }
    });
  }
  function route() {
    var m = /^#\/([\w-]*)/.exec(location.hash || ""), id = m ? m[1] : "";
    if (id && !BR.some(function (b) { return b.id === id; })) id = "";
    var apply = function () {
      if ($("drawer") && $("drawer").classList.contains("on")) closeDetail();
      curBr = id;
      $("hub").classList.toggle("on", !id); $("hub").style.display = id ? "none" : "";
      BR.forEach(function (b) { $("br-" + b.id).classList.toggle("on", b.id === id); });
      renderSecNav(id); /* étape 3c : sous-pages de la section ouverte, section active dans la barre latérale */
      var cur = document.querySelector('#bnav a[aria-current="page"]'); if (cur && cur.scrollIntoView) cur.scrollIntoView({ block: "nearest", inline: "center" });
      if (id === "taux" && !rateMinisDone) { rateMinisDone = true; initRateMinis(); }
      if (id === "or") { initGoldSilver(); renderOrVol(); }
      if (id === "analyse") loadTa();
      if (id === "courbes") renderCourbes();
      if (id === "matin") loadIA(); /* l'analyse IA n'est téléchargée qu'à l'ouverture de cette branche : zéro coût au démarrage */
      var bb = BR.filter(function (x) { return x.id === id; })[0]; if (bb && bb.blocks) setTimeout(function () { bb.blocks.forEach(renderDashBlock); }, 0);
      if (id === "taux") renderPricing();
      if (id === "taux" || id === "direct") setTimeout(refreshMinis, 80);
      if (!id) renderHub();
      setTimeout(function () { window.dispatchEvent(new Event("resize")); }, 60); /* redessine les graphiques qui étaient cachés */
      countUp(id ? $("br-" + id) : $("hub"));
      var en = id ? $("br-" + id) : $("hub");
      if (en && !matchMedia("(prefers-reduced-motion: reduce)").matches) { var kids = en.querySelectorAll(".brblk, .panel, .pcard, .dblk, .tile, .hubt"), k = 0; Array.prototype.forEach.call(kids, function (x) { if (k < 14 && x.offsetParent !== null) { x.style.setProperty("--i", k++); } else x.style.removeProperty("--i"); }); en.classList.remove("enter"); void en.offsetWidth; en.classList.add("enter"); clearTimeout(en._enT); en._enT = setTimeout(function () { en.classList.remove("enter"); }, 1200); }
    };
    if (document.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches) { var vt = document.startViewTransition(apply), q_ = function () {}; if (vt) { if (vt.ready) vt.ready.catch(q_); if (vt.finished) vt.finished.catch(q_); if (vt.updateCallbackDone) vt.updateCallbackDone.catch(q_); } } else apply();
  }
  function goBranch(id) { if (location.hash === "#/" + id) route(); else location.hash = "#/" + id; }
  function openPanel(id) {
    var b = PANEL_BR[id]; if (!b) return;
    goBranch(b);
    setTimeout(function () { var el = $(id); if (!el) return; if (el.classList.contains("fold")) setFold(el, false); el.scrollIntoView({ behavior: "smooth", block: "start" }); el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash"); }, 380);
  }

  /* ================= Tableau de bord d'accueil (6 nov. 2026) : blocs composables, drivers et biais, fil flash, alertes, Bloomberg en direct ================= */
  /* ---------- Drivers et biais par marché : régression sur 60 séances de variations quotidiennes (calcul maison, statistique) ---------- */
  var DRV_MK = [
    { id: "xau", t: "Or XAU/USD", tgt: ["d", "gold"], dr: [["Taux réels US", "f", "DFII10"], ["Dollar (DXY)", "d", "dxy"], ["Anticipations de la Fed (2 ans)", "f", "DGS2"], ["Peur (VIX)", "d", "vix"], ["Pétrole", "d", "oil"]] },
    { id: "eur", t: "EUR/USD", tgt: ["d", "eur"], dr: [["Taux US 2 ans", "f", "DGS2"], ["Taux réels US", "f", "DFII10"], ["Actions (S&P 500)", "d", "es"], ["Peur (VIX)", "d", "vix"], ["Pétrole", "d", "oil"]] },
    { id: "nas", t: "Nasdaq 100", tgt: ["d", "nq"], dr: [["Taux US 10 ans", "d", "us10"], ["Taux réels US", "f", "DFII10"], ["Dollar (DXY)", "d", "dxy"], ["Peur (VIX)", "d", "vix"], ["Pétrole", "d", "oil"]] },
    { id: "oil", t: "Pétrole WTI", tgt: ["d", "oil"], dr: [["Dollar (DXY)", "d", "dxy"], ["Actions (S&P 500)", "d", "es"], ["Inflation anticipée 10 ans", "f", "T10YIE"], ["Peur (VIX)", "d", "vix"], ["Or", "d", "gold"]] }
  ];
  var RATEY = { DFII10: 1, DGS2: 1, T10YIE: 1, us10: 1, vix: 1 };
  function drvMap(src, k) {
    var m = {}, arr = src === "d" ? (AUTO && AUTO.daily && AUTO.daily[k] && AUTO.daily[k].c) : (fred(k) && fred(k).hist);
    (arr || []).forEach(function (p) { if (typeof p[1] === "number") m[p[0]] = p[1]; });
    return m;
  }
  function solve(A, b) { /* élimination de Gauss avec pivot partiel */
    var n = b.length, M = A.map(function (r, i) { return r.concat([b[i]]); });
    for (var c = 0; c < n; c++) {
      var p = c; for (var r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
      if (Math.abs(M[p][c]) < 1e-12) return null; var t = M[c]; M[c] = M[p]; M[p] = t;
      for (r = 0; r < n; r++) if (r !== c) { var f = M[r][c] / M[c][c]; for (var k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
    }
    return M.map(function (r, i) { return r[n] / M[i][i]; });
  }
  function sd(a) { var m = mean(a); return Math.sqrt(mean(a.map(function (x) { return (x - m) * (x - m); }))); }
  function mkDrv(mk) {
    var tg = drvMap(mk.tgt[0], mk.tgt[1]), ds = mk.dr.map(function (d) { return drvMap(d[1], d[2]); });
    var days = Object.keys(tg).sort().filter(function (d) { return ds.every(function (m) { return m[d] !== undefined; }); });
    if (days.length < 45) return null;
    var chg = function (m, key, a, b) { return RATEY[key] ? m[b] - m[a] : Math.log(m[b] / m[a]) * 100; };
    var rows = [];
    for (var i = Math.max(1, days.length - 60); i < days.length; i++) rows.push({ y: chg(tg, mk.tgt[1], days[i - 1], days[i]), x: mk.dr.map(function (d, j) { return chg(ds[j], d[2], days[i - 1], days[i]); }) });
    var k = mk.dr.length, ys = rows.map(function (r) { return r.y; }), my = mean(ys), sy = sd(ys);
    var mx = [], sx = [];
    for (var j = 0; j < k; j++) { var col = rows.map(function (r) { return r.x[j]; }); mx.push(mean(col)); sx.push(sd(col) || 1e-9); }
    var Z = rows.map(function (r) { return r.x.map(function (v, j) { return (v - mx[j]) / sx[j]; }); }), zy = ys.map(function (v) { return (v - my) / (sy || 1e-9); });
    var A = [], b = [], n = rows.length;
    for (var p = 0; p < k; p++) { A.push([]); for (var q = 0; q < k; q++) A[p].push(Z.reduce(function (s, z) { return s + z[p] * z[q]; }, 0) / n); b.push(Z.reduce(function (s, z, t) { return s + z[p] * zy[t]; }, 0) / n); }
    var beta = solve(A, b); if (!beta) return null;
    var contrib = beta.map(function (bt, j) { return bt * b[j]; }), r2 = Math.max(0, Math.min(1, contrib.reduce(function (s, x) { return s + x; }, 0)));
    var pos = contrib.map(function (c) { return Math.max(0, c); }), tot = pos.reduce(function (s, x) { return s + x; }, 0) || 1;
    /* Ce que les mouvements des 5 dernières séances des moteurs impliquent pour l'actif */
    var L = days.length - 1, L5 = Math.max(0, L - 5), implied = 0, parts = [];
    mk.dr.forEach(function (d, j) {
      var mv = chg(ds[j], d[2], days[L5], days[L]), z = mv / (sx[j] * Math.sqrt(5)), eff = beta[j] * z;
      implied += eff; parts.push({ n: d[0], w: pos[j] / tot * 100, beta: beta[j], mv: mv, eff: eff, isRate: !!RATEY[d[2]], corr: b[j] });
    });
    var px = days.map(function (d) { return tg[d]; }), m20 = mean(px.slice(-20)), last = px[px.length - 1], dev = (last / m20 - 1) * 100;
    var trend = Math.max(-1, Math.min(1, dev / 2));
    var s = 0.65 * Math.tanh(implied) + 0.35 * trend, conf = Math.round(Math.min(95, 100 * Math.abs(s) * (0.4 + 0.6 * Math.sqrt(r2))));
    return { mk: mk, parts: parts.sort(function (a, b) { return b.w - a.w; }), r2: r2, s: s, conf: conf, bias: s > 0.15 ? "Haussier" : s < -0.15 ? "Baissier" : "Neutre", asof: days[L], n: rows.length, dev: dev };
  }
  var drvTab = "xau";
  try { drvTab = localStorage.getItem("mf-drvtab") || "xau"; } catch (e) { /* stockage indisponible */ }
  function drvHtml(full) {
    var r = mkDrv(DRV_MK.filter(function (m) { return m.id === drvTab; })[0] || DRV_MK[0]);
    var tabs = '<div class="seg dtabs" role="group" aria-label="Marché">' + DRV_MK.map(function (m) { return '<button type="button" data-drvtab="' + m.id + '" aria-pressed="' + (m.id === drvTab) + '">' + m.t.replace(" XAU/USD", "") + "</button>"; }).join("") + "</div>";
    if (!r) return tabs + '<p class="hint">Pas encore assez de données communes (60 séances) pour ce marché.</p>';
    var cl = r.bias === "Haussier" ? "up" : r.bias === "Baissier" ? "down" : "";
    return tabs + '<div class="dbias"><span class="' + cl + '">' + r.bias + '</span><small>confiance ' + r.conf + ' %</small><small>part expliquée ' + Math.round(r.r2 * 100) + " %</small></div>" +
      '<div class="dbars">' + r.parts.map(function (p) {
        var dir = p.eff > 0.15 ? '<b class="up">▲ soutient</b>' : p.eff < -0.15 ? '<b class="down">▼ pèse</b>' : "<b>neutre</b>";
        return '<div class="dbar"><span class="dn">' + p.n + '</span><span class="dt"><i style="width:' + Math.max(2, p.w).toFixed(0) + '%"></i></span><span class="dw num">' + Math.round(p.w) + " %</span>" + (full ? '<span class="dd">' + dir + "</span>" : "") + "</div>";
      }).join("") + "</div>" +
      '<p class="hint">Poids = part de chaque moteur dans les variations des ' + r.n + " dernières séances (au " + shortD(r.asof) + ") ; biais = ce que les mouvements des moteurs sur 5 séances impliquent, combiné à la tendance 20 jours (" + (r.dev >= 0 ? "+" : "−") + Math.abs(r.dev).toFixed(1).replace(".", ",") + " %). Calcul statistique maison, non validé, pas un conseil.</p>";
  }

  /* ---------- Force des devises sur 24 h (cotations horaires du robot) ---------- */
  function str24() {
    var I = AUTO && AUTO.intraday; if (!I) return null;
    var P = { EUR: ["EURUSD", 1], GBP: ["GBPUSD", 1], AUD: ["AUDUSD", 1], NZD: ["NZDUSD", 1], JPY: ["USDJPY", -1], CHF: ["USDCHF", -1], CAD: ["USDCAD", -1] }, vs = { USD: 0 }, at = null;
    for (var c in P) { var s = I[P[c][0]] && I[P[c][0]].c; if (!s || s.length < 25) return null; var a = s[s.length - 25][1], b = s[s.length - 1][1]; vs[c] = P[c][1] * (b / a - 1) * 100; at = s[s.length - 1][0]; }
    var m = mean(Object.keys(vs).map(function (k) { return vs[k]; }));
    return { at: at, r: Object.keys(vs).map(function (k) { return [k, vs[k] - m]; }).sort(function (a, b) { return b[1] - a[1]; }) };
  }

  /* ---------- Fil flash ---------- */
  var flashF = "all";
  function flashTime(it) { var t = it.ts ? Date.parse(it.ts) : it.d ? Date.parse(it.d + "T12:00:00Z") : NaN; return t; }
  function flashList(max) {
    var F = typeof allNews === "function" ? allNews() : (AUTO && AUTO.flash) || [];
    var cb = ((AUTO && AUTO.news) || []).map(function (n) { return { t: n.t, l: n.l, d: n.d, src: n.src, k: "banques", u: false, a: n.c ? [n.c] : [] }; });
    var kw = flKw && FL_KW.filter(function (k) { return k[0] === flKw; })[0];
    var all = F.concat(cb).filter(function (x) { return (flashF === "all" || (flashF === "u" ? x.u : x.k === flashF)) && (!kw || kw[1].test(x.t)); });
    all.sort(function (a, b) { return (flashTime(b) || 0) - (flashTime(a) || 0); });
    return all.slice(0, max);
  }
  function flashHtml(max) {
    var L = flashList(max);
    var seg = '<div class="seg" role="group" aria-label="Filtre des actualités">' + [["all", "Tout"], ["u", "Urgent"], ["trader", "Traders"], ["marchés", "Marchés"], ["monde", "Monde"], ["banques", "Banques centrales"]].map(function (f) { return '<button type="button" data-flf="' + f[0] + '" aria-pressed="' + (flashF === f[0]) + '">' + f[1] + "</button>"; }).join("") + "</div>";
    if (!AUTO || !AUTO.flash) seg += '<p class="hint">Le fil flash arrive au prochain passage du robot (moins de 30 min).</p>';
    var pool = ((AUTO && AUTO.flash) || []), nu = pool.filter(function (x) { return x.u; }).length;
    seg += '<div class="kwrow"><span class="hint">' + nu + " urgentes sur " + pool.length + ' · mots-clés :</span>' + FL_KW.map(function (k) { var n = pool.filter(function (x) { return k[1].test(x.t); }).length; return n ? '<button type="button" class="kw" data-flkw="' + k[0] + '" aria-pressed="' + (flKw === k[0]) + '">' + k[0] + " <small>" + n + "</small></button>" : ""; }).join("") + "</div>";
    return seg + '<ul class="flash">' + (L.length ? L.map(function (x) {
      var t = flashTime(x), when = isNaN(t) ? "" : x.ts ? new Date(t).toLocaleString("fr-FR", { timeZone: KIN, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : shortD(x.d);
      return '<li class="' + (x.u ? "urg" : "") + '"><span class="ft num">' + when + "</span>" + (x.u ? '<b class="ub">URGENT</b>' : "") + '<a href="' + esc(x.l) + '" target="_blank" rel="noopener">' + esc(x.t) + "</a>" + (x.x ? '<p class="fx">' + esc(x.x.length > 220 ? x.x.slice(0, 217).replace(/\s+\S*$/, "") + "…" : x.x) + "</p>" : "") + '<span class="fs">' + esc(x.src) + (x.a && x.a.length ? " · " + x.a.join(" ") : "") + "</span></li>";
    }).join("") : '<li class="hint">Aucune actualité pour ce filtre.</li>') + "</ul>";
  }

  /* ---------- Prochaines annonces avec compte à rebours ---------- */
  function nextEvents(n) {
    var E = (AUTO && AUTO.calendar && AUTO.calendar.events) || [], now = Date.now();
    return E.filter(function (e) { var x = Date.parse(e.d); return (e.i === "High" || e.i === "Medium") && x > now - 5 * 6e4; }).sort(function (a, b) { return Date.parse(a.d) - Date.parse(b.d); }).slice(0, n);
  }
  function cd(ms) { if (ms <= 0) return "en cours"; var s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60, p = function (v) { return String(v).padStart(2, "0"); }; return (h >= 24 ? Math.floor(h / 24) + " j " + (h % 24) + " h" : p(h) + ":" + p(m) + ":" + p(x)); }
  function nextHtml() {
    var L = nextEvents(6); if (!L.length) return '<p class="hint">Pas d\'annonce forte ou moyenne à venir dans le calendrier relu par le robot.</p>';
    var hi = L.filter(function (e) { return e.i === "High"; })[0] || L[0];
    return '<div class="nextbig"><small>Prochaine annonce forte</small><b>' + esc(hi.c) + " · " + esc(hi.t) + '</b><span class="num" data-cd="' + Date.parse(hi.d) + '">' + cd(Date.parse(hi.d) - Date.now()) + "</span></div>" +
      '<table class="mini"><tbody>' + L.map(function (e) { var d = new Date(e.d); return '<tr><td class="num">' + d.toLocaleString("fr-FR", { timeZone: KIN, weekday: "short", hour: "2-digit", minute: "2-digit" }) + "</td><td>" + esc(e.c) + '</td><td><i class="imp ' + (e.i === "High" ? "hi" : "md") + '" title="' + (e.i === "High" ? "Impact fort" : "Impact moyen") + '"></i>' + esc(e.t) + '</td><td class="num">' + (e.f ? "prévu " + esc(e.f) : "") + "</td></tr>"; }).join("") + "</tbody></table>";
  }

  /* ---------- Cours en direct (CNBC 60 s) ---------- */
  var DASH_Q = ["XAU=", "EUR=", "GBP=", "JPY=", ".DXY", "@ND.1", ".SPX", "@CL.1", "US10Y", ".VIX", "BTC.CM="];
  function coursHtml() {
    var html = DASH_Q.map(function (k) {
      var q = LIVE.q[k], d = liveDef(k); if (!d) return "";
      if (!q) return '<div class="qt"><small>' + d[1] + "</small><b>–</b><span></span></div>";
      var ch = q.p ? (d[3] === "%" ? (q.v - q.p) * 100 : (q.v / q.p - 1) * 100) : null;
      return '<button type="button" class="qt" data-det="live:' + k + '"><small>' + d[1] + "</small><b class=\"num\">" + fmtN(q.v, d[2]) + '</b><span class="num ' + (ch === null ? "" : cls(ch)) + '">' + (ch === null ? "" : d[3] === "%" ? (ch >= 0 ? "+" : "−") + Math.abs(ch).toFixed(1).replace(".", ",") + " pb" : pct(ch)) + "</span></button>";
    }).join("");
    return '<div class="qgrid">' + html + '</div><p class="hint">' + (Object.keys(LIVE.q).length ? (liveOpen() ? "Cotations CNBC relues toutes les 60 s (différé de quelques minutes)." : "Marchés fermés : dernières cotations connues.") : "Cotations en chargement…") + "</p>";
  }

  /* ---------- Bloomberg TV en direct (chaîne YouTube officielle, chargée au clic seulement) ---------- */
  var BBG_CH = "UCIALMKvObZNtJ6AmdCLP7Lg", tvOn = false;
  function tvHtml() {
    if (!tvOn) return '<button type="button" class="btn tvgo" data-tvgo="1">▶ Lancer Bloomberg TV en direct</button><p class="hint">Flux officiel gratuit de Bloomberg Television sur YouTube, en anglais (sous-titres auto : bouton ⚙). Rien n\'est chargé avant le clic.</p>';
    return '<div class="tvbox"><iframe src="https://www.youtube.com/embed/live_stream?channel=' + BBG_CH + '&autoplay=1&mute=1" title="Bloomberg Television en direct" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen loading="lazy"></iframe></div><button type="button" class="btn" data-tvgo="0">Arrêter</button>';
  }

  /* ---------- Alertes (enregistrées sur cet appareil) ---------- */
  var ALERTS = [];
  try { ALERTS = JSON.parse(localStorage.getItem("mf-alerts") || "[]") || []; } catch (e) { ALERTS = []; }
  function saveAlerts() { try { localStorage.setItem("mf-alerts", JSON.stringify(ALERTS)); } catch (e) { /* stockage indisponible */ } }
  var ALERT_SYM = ["XAU=", "EUR=", "GBP=", "JPY=", "CHF=", "AUD=", "CAD=", "NZD=", ".DXY", "@ND.1", ".SPX", "@CL.1", "US10Y", ".VIX", "BTC.CM="];
  function alertDesc(a) {
    if (a.k === "px") { var d = liveDef(a.s); return (d ? d[1] : a.s) + (a.dir === "up" ? " passe au-dessus de " : " passe sous ") + String(a.v).replace(".", ","); }
    if (a.k === "cal") return "Annonce à fort impact dans moins de " + a.v + " min";
    if (a.k === "bias") return "Changement de biais : " + (DRV_MK.filter(function (m) { return m.id === a.s; })[0] || { t: a.s }).t;
    return "";
  }
  function notify(title, body) {
    var t = $("dtoast"); if (t) { t.innerHTML = "<b>" + esc(title) + "</b><span>" + esc(body) + "</span>"; t.classList.add("on"); clearTimeout(notify.tm); notify.tm = setTimeout(function () { t.classList.remove("on"); }, 12000); }
    try { if (window.Notification && Notification.permission === "granted") new Notification(title, { body: body }); } catch (e) { /* notifications indisponibles */ }
  }
  function checkAlerts() {
    var now = Date.now(), changed = false;
    ALERTS.forEach(function (a) {
      if (a.k === "px") {
        var q = LIVE.q[a.s]; if (!q || !liveFresh(q) || a.done) return;
        if ((a.dir === "up" && q.v >= a.v) || (a.dir === "down" && q.v <= a.v)) { a.done = now; changed = true; notify("Alerte prix", alertDesc(a) + " (" + fmtN(q.v, liveDef(a.s)[2]) + ")"); }
      } else if (a.k === "cal") {
        nextEvents(10).filter(function (e) { return e.i === "High"; }).forEach(function (e) {
          var x = Date.parse(e.d), key = e.c + e.t + e.d; a.seen = a.seen || [];
          if (x - now > 0 && x - now <= a.v * 6e4 && a.seen.indexOf(key) < 0) { a.seen.push(key); a.seen = a.seen.slice(-40); changed = true; notify("Annonce dans " + Math.round((x - now) / 6e4) + " min", e.c + " · " + e.t); }
        });
      } else if (a.k === "bias") {
        var r = mkDrv(DRV_MK.filter(function (m) { return m.id === a.s; })[0]); if (!r) return;
        if (a.last && a.last !== r.bias) { notify("Changement de biais", r.mk.t + " : " + a.last + " → " + r.bias + " (confiance " + r.conf + " %)"); changed = true; }
        if (a.last !== r.bias) { a.last = r.bias; changed = true; }
      }
    });
    if (changed) { saveAlerts(); if (!curBr) renderDashBlock("alertes"); }
  }
  function alertsHtml() {
    var opts = ALERT_SYM.map(function (s) { var d = liveDef(s); return d ? '<option value="' + s + '">' + d[1] + "</option>" : ""; }).join("");
    var perm = window.Notification ? (Notification.permission === "granted" ? "" : '<button type="button" class="btn" data-alperm="1">Activer les notifications</button>') : "";
    return '<form class="alform" data-alform="1"><select name="k" aria-label="Type d\'alerte"><option value="px">Prix</option><option value="cal">Annonce forte</option><option value="bias">Changement de biais</option></select>' +
      '<select name="s" aria-label="Actif">' + opts + '</select><select name="dir" aria-label="Sens"><option value="up">au-dessus de</option><option value="down">en dessous de</option></select>' +
      '<input name="v" inputmode="decimal" placeholder="niveau (ex. 4100)" aria-label="Niveau ou minutes" size="10"><button class="btn" type="submit">Ajouter</button></form>' + perm +
      '<ul class="allist">' + (ALERTS.length ? ALERTS.map(function (a, i) { return "<li" + (a.done ? ' class="done"' : "") + "><span>" + esc(alertDesc(a)) + (a.done ? " · déclenchée " + new Date(a.done).toLocaleString("fr-FR", { timeZone: KIN, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : a.k === "bias" && a.last ? " · actuel : " + a.last : "") + '</span><button type="button" class="btn" data-aldel="' + i + '" aria-label="Supprimer l\'alerte">✕</button></li>'; }).join("") : '<li class="hint">Aucune alerte. Exemple : Or spot au-dessus de 4 100.</li>') + "</ul>" +
      '<p class="hint">Vérifiées toutes les 30 s tant que le site est ouvert (téléphone ou PC). Enregistrées sur cet appareil.</p>';
  }

  /* ---------- Blocs du tableau de bord ---------- */
  function briefHtml() {
    var out = [], g = dSeries("gold"), r = mkDrv(DRV_MK[0]), v = fred("VIXCLS"), fg = AUTO && AUTO.fng, ev = nextEvents(20).filter(function (e) { return e.i === "High" && kinDay(new Date(e.d)) === kinDay(); });
    if (g) out.push("<li>Or : dernière clôture <b>" + fmtN(g.last[1], 1) + ' $</b> (<span class="' + cls(g.last[1] - g.prev[1]) + '">' + pct((g.last[1] / g.prev[1] - 1) * 100) + "</span>)" + (r ? ", biais <b>" + r.bias.toLowerCase() + "</b> (confiance " + r.conf + " %), premier moteur : " + r.parts[0].n.toLowerCase() : "") + ".</li>");
    var dx = dSeries("dxy"); if (dx) out.push('<li>Dollar (DXY) : <b>' + fmtN(dx.last[1], 2) + '</b> (<span class="' + cls(dx.last[1] - dx.prev[1]) + '">' + pct((dx.last[1] / dx.prev[1] - 1) * 100) + "</span>).</li>");
    if (v) out.push("<li>Peur : VIX <b>" + fmt(v.v, 1) + "</b>" + (fg ? ", indice peur et avidité <b>" + Math.round(fg.score) + "</b> (" + fgLabel(fg.score).toLowerCase() + ")" : "") + ".</li>");
    out.push("<li>" + (ev.length ? "<b>" + ev.length + "</b> annonce" + (ev.length > 1 ? "s" : "") + " à fort impact aujourd'hui : " + ev.slice(0, 3).map(function (e) { return esc(e.c) + " " + esc(e.t) + " à " + new Date(e.d).toLocaleTimeString("fr-FR", { timeZone: KIN, hour: "2-digit", minute: "2-digit" }); }).join(" ; ") : "Pas d'annonce à fort impact aujourd'hui") + ".</li>");
    var ga = AUTO && AUTO.geo && AUTO.geo.alerts; if (ga && ga.length) out.push("<li>Géopolitique : " + esc(ga[0][2]) + ".</li>");
    return '<ul class="brief">' + out.join("") + '</ul><p class="hint">Résumé calculé à partir des données du robot (au ' + (AUTO && AUTO.generated ? new Date(AUTO.generated).toLocaleString("fr-FR", { timeZone: KIN, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "–") + ' Kinshasa). Détail : <a href="#/matin">Briefing du matin</a>.</p>';
  }
  var fHz = "24";
  function forceHtml() {
    var seg = '<div class="seg" role="group" aria-label="Horizon">' + [["24", "24 h"], ["120", "5 jours"], ["m", "1 mois"]].map(function (h) { return '<button type="button" data-fhz="' + h[0] + '" aria-pressed="' + (fHz === h[0]) + '">' + h[1] + "</button>"; }).join("") + "</div>";
    var r = null, note = "";
    if (fHz === "m") {
      var w = windowDates(31), so = strengthOver(w); r = Object.keys(so).map(function (k) { var a = so[k]; return [k, a[a.length - 1]]; }).sort(function (a, b) { return b[1] - a[1]; });
      note = "Force sur 1 mois contre les 7 autres devises (fixings BCE du " + shortD(w[0]) + " au " + shortD(w[w.length - 1]) + ").";
    } else {
      var h = hStr("USD", +fHz), I = AUTO && AUTO.intraday && AUTO.intraday.EURUSD;
      if (h) { r = Object.keys(h).map(function (k) { return [k, h[k]]; }).sort(function (a, b) { return b[1] - a[1]; }); note = "Force sur " + (fHz === "24" ? "24 h" : "5 jours (120 h)") + " contre la moyenne des 8 devises (cotations horaires, dernière : " + kinTimeStr(Date.parse(I.c[I.c.length - 1][0])) + ")."; }
    }
    if (!r) return seg + '<p class="hint">Cotations en attente du robot.</p>';
    var mx = Math.max.apply(null, r.map(function (x) { return Math.abs(x[1]); })) || 1;
    return seg + '<div class="dbars">' + r.map(function (x, i) { return '<div class="dbar"><span class="dn">' + (i + 1) + ". " + x[0] + '</span><span class="dt ctr"><i class="' + cls(x[1]) + '" style="width:' + (Math.abs(x[1]) / mx * 50).toFixed(0) + "%;" + (x[1] >= 0 ? "left:50%" : "right:50%;left:auto") + '"></i></span><span class="dw num ' + cls(x[1]) + '">' + (x[1] >= 0 ? "+" : "−") + Math.abs(x[1]).toFixed(2).replace(".", ",") + " %</span></div>"; }).join("") +
      '</div><p class="hint">' + note + ' Autres horizons : <a href="#fstr">Force des devises</a>.</p>';
  }
  function banksHtml() {
    var t0 = new Date(); t0.setHours(0, 0, 0, 0);
    var nx = MEETINGS.filter(function (m) { return parseD(m.d) >= t0; }).slice(0, 5);
    return '<table class="mini"><tbody>' + nx.map(function (m) { var dd = Math.round((parseD(m.d) - t0) / 864e5); return "<tr><td><b>" + m.b + "</b></td><td>" + longD(m.d) + (m.t ? " <small>(provisoire)</small>" : "") + '</td><td class="num">' + (dd === 0 ? "aujourd'hui" : "J−" + dd) + "</td></tr>"; }).join("") + '</tbody></table><p class="hint">Taux, probabilités et comités : branche <a href="#/banques">Banques centrales</a>.</p>';
  }
  function riskHtml() {
    var v = fred("VIXCLS"), lv = LIVE.q[".VIX"], fg = AUTO && AUTO.fng, mv = LIVE.q[".MOVE"], rs = typeof riskScore === "function" ? riskScore() : null;
    var vix = lv && liveFresh(lv) ? lv.v : v ? v.v : null;
    var lab = vix === null ? "–" : vix < 15 ? "Calme (appétit pour le risque)" : vix < 20 ? "Normal" : vix < 30 ? "Tendu (prudence)" : "Peur forte (refuge : or, dollar, yen)";
    return '<div class="rk"><div><small>VIX</small><b class="num">' + (vix === null ? "–" : fmt(vix, 1)) + "</b><span>" + lab + "</span></div>" + (fg ? '<div><small>Peur et avidité</small><b class="num">' + Math.round(fg.score) + "</b><span>" + fgLabel(fg.score) + "</span></div>" : "") + (mv ? '<div><small>MOVE (taux)</small><b class="num">' + fmt(mv.v, 0) + "</b><span>volatilité des taux</span></div>" : "") +
      (rs !== null && isFinite(rs) ? '<div><small>Jauge devises risque/refuge</small><b class="num">' + rs + " / 100</b><span>" + (rs > 55 ? "risk-on (devises de risque devant)" : rs < 45 ? "risk-off (yen et franc devant)" : "neutre") + "</span></div>" : "") + "</div>";
  }
  function geoHtml() {
    var g = AUTO && AUTO.geo; if (!g) return '<p class="hint">Données géopolitiques en attente du robot.</p>';
    var al = (g.alerts || []).slice(0, 4), gp = g.gpr && g.gpr.d && g.gpr.d[g.gpr.d.length - 1];
    return '<ul class="brief">' + (al.length ? al.map(function (a) { return "<li>⚠ " + esc(a[2]) + "</li>"; }).join("") : "<li>Pas d'alerte géopolitique particulière.</li>") + "</ul>" + (gp ? '<p class="hint">Indice de risque géopolitique (GPR) : <b>' + Math.round(gp[1]) + "</b> au " + shortD(gp[0]) + " (100 = moyenne historique).</p>" : "") + '<p class="hint">Carte, crises et détroits : <a href="#/geo">Géopolitique</a>.</p>';
  }
  /* ---------- Confluences : faits haussiers / baissiers tirés des outils, sans opinion (6 nov. 2026) ---------- */
  var CF_PAIRS = ["EURUSD", "GBPUSD", "USDJPY", "AUDUSD", "USDCAD", "USDCHF", "NZDUSD", "XAUUSD"];
  var cfPair = "EURUSD";
  try { cfPair = localStorage.getItem("mf-cfpair") || "EURUSD"; } catch (e) { /* stockage indisponible */ }
  var CF_CB = { USD: "Fed", EUR: "BCE", GBP: "BoE", JPY: "BoJ", CHF: "BNS", AUD: "RBA", CAD: "BoC", NZD: "RBNZ" };
  function cfNum(s) { var m = /-?\d+(?:[.,]\d+)?/.exec(String(s || "").replace(/\s/g, "")); return m ? parseFloat(m[0].replace(",", ".")) : null; }
  function hStr(base, n) { /* force d'une devise sur n heures contre la moyenne des 8 */
    var I = AUTO && AUTO.intraday; if (!I) return null;
    var P = { EUR: ["EURUSD", 1], GBP: ["GBPUSD", 1], AUD: ["AUDUSD", 1], NZD: ["NZDUSD", 1], JPY: ["USDJPY", -1], CHF: ["USDCHF", -1], CAD: ["USDCAD", -1] }, vs = { USD: 0 };
    for (var c in P) { var s = I[P[c][0]] && I[P[c][0]].c; if (!s || s.length < n + 1) return null; vs[c] = P[c][1] * (s[s.length - 1][1] / s[s.length - 1 - n][1] - 1) * 100; }
    var m = mean(Object.keys(vs).map(function (k) { return vs[k]; })); var o = {}; Object.keys(vs).forEach(function (k) { o[k] = vs[k] - m; }); return o;
  }
  function confluences(pair) {
    var gold = pair === "XAUUSD", base = pair.slice(0, 3), quote = pair.slice(3), F = [];
    var add = function (cat, txt, dir, w) { F.push({ c: cat, t: txt, d: dir, w: w || 1 }); };
    var nm = gold ? "l'or" : base + "/" + quote;
    /* 1. Sentiment des particuliers (lecture contrarienne) */
    var rt = AUTO && AUTO.retail && AUTO.retail.s && AUTO.retail.s[pair];
    if (rt) add("Particuliers", "Particuliers (Myfxbook) : " + Math.round(rt.long) + " % acheteurs, " + Math.round(rt.short) + " % vendeurs." + (rt.long >= 70 || rt.short >= 70 ? " Niveau extrême." : ""), rt.long >= 60 ? -1 : rt.short >= 60 ? 1 : 0);
    /* 2. Taux directeurs */
    var P = AUTO && AUTO.policy;
    if (!gold && P && P[base] && P[quote]) {
      var gap = P[base].v - P[quote].v;
      add("Taux", "Taux directeurs : " + CF_CB[base] + " " + fmt(P[base].v, 2) + " %, " + CF_CB[quote] + " " + fmt(P[quote].v, 2) + " %. Écart de " + fmt(Math.abs(gap), 2) + " pt en faveur de " + (gap >= 0 ? base : quote) + ".", gap > 0.25 ? 1 : gap < -0.25 ? -1 : 0);
      [base, quote].forEach(function (c, k) {
        var x = P[c]; if (!x || x.prev === null || x.prev === undefined || !x.since || ageDays(x.since) > 120) return;
        var mv = x.v - x.prev; if (!mv) return;
        add("Taux", CF_CB[c] + " : " + (mv > 0 ? "hausse" : "baisse") + " de taux le " + shortD(x.since) + " (" + fmt(x.prev, 2) + " → " + fmt(x.v, 2) + " %).", (mv > 0 ? 1 : -1) * (k ? -1 : 1));
      });
    }
    if (gold) {
      var ry = chgN("DFII10", 5); if (ry) add("Taux", "Taux réel US 10 ans : " + (ry.d >= 0 ? "+" : "−") + Math.abs(ry.d * 100).toFixed(0) + " pb sur 5 séances (" + fmt(fred("DFII10").v, 2) + " %).", ry.d < -0.03 ? 1 : ry.d > 0.03 ? -1 : 0);
      var dx = dSeries("dxy"); if (dx) { var dxc = (dx.last[1] / dx.c[dx.c.length - 6][1] - 1) * 100; add("Dollar", "Dollar (DXY) : " + pct(dxc) + " sur 5 séances.", dxc < -0.3 ? 1 : dxc > 0.3 ? -1 : 0); }
    }
    /* 3. Chiffres officiels récents contre prévision (mémoire des surprises, 14 jours) */
    var cur = gold ? ["USD"] : [base, quote];
    ((typeof SURP !== "undefined" && SURP && SURP.results) || []).filter(function (r) { return cur.indexOf(r.c) >= 0 && r.d && ageDays(r.d) >= 0 && ageDays(r.d) <= 14 && r.s; }).slice(-5).forEach(function (r) {
      var side = gold ? -1 : r.c === base ? 1 : -1;
      add("Macro", esc(r.lab) + " (" + r.c + ", " + shortD(r.d) + ") : " + fmt(r.a, 1) + (r.u || "") + " publié, " + fmt(r.f, 1) + (r.u || "") + " attendu.", (r.good ? 1 : -1) * side);
    });
    /* 4. Annonces à venir (48 h) */
    var up = nextEvents(30).filter(function (e) { return e.i === "High" && cur.indexOf(e.c) >= 0 && Date.parse(e.d) - Date.now() < 48 * 36e5; }).slice(0, 3);
    if (up.length) add("À venir", up.map(function (e) { return esc(e.t) + " (" + e.c + ", " + new Date(e.d).toLocaleString("fr-FR", { timeZone: KIN, weekday: "short", hour: "2-digit", minute: "2-digit" }) + ")"; }).join(" · ") + ".", 0);
    /* 5. Saisonnalité 20 ans */
    var SE = typeof SEAS !== "undefined" && SEAS && SEAS.series && SEAS.series[pair];
    if (SE && SE.monthly) { var mo = new Date().getMonth(), sm = SE.monthly[mo]; if (sm) add("Saisonnalité", new Date().toLocaleDateString("fr-FR", { month: "long" }).replace(/^./, function (c) { return c.toUpperCase(); }) + " : " + nm + " a monté " + Math.round(sm.win) + " % des années (" + (SEAS.years ? SEAS.years.join("–") : "20 ans") + "), en moyenne " + pct(sm.avg) + ".", sm.win >= 60 ? 1 : sm.win <= 40 ? -1 : 0); }
    /* 6. Force sur 5 séances */
    if (!gold) { var h = hStr(base, 120); if (h) { var dd = h[base] - h[quote]; add("Force", "Force sur 5 séances : " + base + " " + pct(h[base]) + ", " + quote + " " + pct(h[quote]) + ".", dd > 0.3 ? 1 : dd < -0.3 ? -1 : 0); } }
    /* 7. Prix contre sa moyenne 20 jours */
    var key = { EURUSD: "eur", GBPUSD: "gbp", USDJPY: "jpy", XAUUSD: "gold" }[pair], ds = key && dSeries(key);
    if (ds) { var dev = (ds.last[1] / ds.m20 - 1) * 100, c5 = (ds.last[1] / ds.c[ds.c.length - 6][1] - 1) * 100; add("Prix", nm.replace(/^./, function (c) { return c.toUpperCase(); }) + " : " + pct(c5) + " sur 5 séances, " + (dev >= 0 ? "au-dessus" : "sous") + " de sa moyenne 20 jours (" + pct(dev) + ").", dev > 0.3 ? 1 : dev < -0.3 ? -1 : 0); }
    else { var pp = pairOf(pair); if (pp) { var ss = series(pp); if (ss.length > 21) { var m20 = mean(ss.slice(-20).map(function (x) { return x.v; })), dv = (ss[ss.length - 1].v / m20 - 1) * 100; add("Prix", base + "/" + quote + " (fixing BCE du " + shortD(ss[ss.length - 1].d) + ") " + (dv >= 0 ? "au-dessus" : "sous") + " de sa moyenne 20 jours (" + pct(dv) + ").", dv > 0.3 ? 1 : dv < -0.3 ? -1 : 0); } } }
    /* 8. Positionnement des fonds (COT) */
    var CO = AUTO && AUTO.cot, one = function (c, sgn) { var x = CO && CO[c]; if (!x) return; var ch = x.net - x.prev_net, pl = Math.round(x.long / (x.long + x.short) * 100); add("COT", "Fonds spéculatifs sur " + (c === "XAU" ? "l'or" : c) + " : " + pl + " % acheteurs, position nette " + (x.net >= 0 ? "+" : "−") + Math.abs(x.net).toLocaleString("fr-FR") + " (" + (ch >= 0 ? "+" : "−") + Math.abs(ch).toLocaleString("fr-FR") + " sur la semaine, rapport du " + shortD(x.date) + ").", (ch > 0 ? 1 : ch < 0 ? -1 : 0) * sgn); };
    if (gold) one("XAU", 1); else { if (base !== "USD") one(base, 1); if (quote !== "USD") one(quote, -1); }
    /* 9. Drivers (or, EUR/USD) */
    var dk = { XAUUSD: "xau", EURUSD: "eur" }[pair]; if (dk) { var r = mkDrv(DRV_MK.filter(function (m) { return m.id === dk; })[0]); if (r) add("Drivers", "Drivers : biais " + r.bias.toLowerCase() + " (confiance " + r.conf + " %), premier moteur : " + r.parts[0].n.toLowerCase() + ".", r.bias === "Haussier" ? 1 : r.bias === "Baissier" ? -1 : 0); }
    /* 10. Indicateurs techniques (journalier) */
    var TR = typeof taCalc === "function" ? taCalc(pair, "D") : null;
    if (TR) { var tn = TR.v.length, tp = TR.v[tn - 1], tl = []; [["ma20", 20], ["ma50", 50], ["ma100", 100]].forEach(function (m) { var x = TR[m[0]][tn - 1]; if (x !== null) tl.push((tp >= x ? "au-dessus" : "sous") + " MM" + m[1]); }); var trs = TR.rsi[tn - 1], ab = tl.filter(function (x) { return /dessus/.test(x); }).length;
      if (tl.length) add("Technique", "Prix journalier " + tl.join(", ") + (trs !== null ? " ; RSI 14 à " + Math.round(trs) + (trs >= 70 ? " (surachat)" : trs <= 30 ? " (survente)" : "") : "") + ".", ab === tl.length ? 1 : ab === 0 ? -1 : 0); }
    return F;
  }
  function confHtml() {
    var F = confluences(cfPair), up = F.filter(function (f) { return f.d > 0; }).length, dn = F.filter(function (f) { return f.d < 0; }).length;
    var sel = '<select data-cfpair="1" aria-label="Actif">' + CF_PAIRS.map(function (p) { return '<option value="' + p + '"' + (p === cfPair ? " selected" : "") + ">" + (p === "XAUUSD" ? "Or XAU/USD" : p.slice(0, 3) + "/" + p.slice(3)) + "</option>"; }).join("") + "</select>";
    return '<div class="cfhead">' + sel + '<span class="up">' + up + " haussier" + (up > 1 ? "s" : "") + '</span><span class="down">' + dn + " baissier" + (dn > 1 ? "s" : "") + "</span><span>" + (F.length - up - dn) + " neutre" + (F.length - up - dn > 1 ? "s" : "") + "</span></div>" +
      '<ul class="cfl">' + F.map(function (f) { return '<li><span class="cfc">' + f.c + "</span><span>" + f.t + '</span><b class="' + (f.d > 0 ? "up" : f.d < 0 ? "down" : "") + '">' + (f.d > 0 ? "Haussier" : f.d < 0 ? "Baissier" : "Neutre") + "</b></li>"; }).join("") + "</ul>" +
      '<p class="hint">Faits tirés des outils du terminal (sens pour ' + (cfPair === "XAUUSD" ? "l'or" : "la paire " + cfPair.slice(0, 3) + "/" + cfPair.slice(3)) + "), sans opinion. Particuliers : lecture contrarienne (la foule a souvent tort aux extrêmes). Ce n'est pas un signal d'achat ou de vente.</p>";
  }
  document.addEventListener("change", function (e) { if (e.target.dataset && e.target.dataset.dmx) { dmxPair = e.target.value; try { localStorage.setItem("mf-dmx", dmxPair); } catch (x) { } renderDashBlock("dmx"); } });
  document.addEventListener("change", function (e) { if (e.target.dataset && e.target.dataset.corra) { corrA = e.target.value; try { localStorage.setItem("mf-corra", corrA); } catch (x) { } renderDashBlock("corr"); } });
  document.addEventListener("change", function (e) { if (e.target.dataset && e.target.dataset.cfpair) { cfPair = e.target.value; try { localStorage.setItem("mf-cfpair", cfPair); } catch (x) { } renderDashBlock("conf"); } });
  /* ---------- Analyse technique : graphique, indices des devises et indicateurs (6 nov. 2026) ---------- */
  var TA_CUR = ["USD", "EUR", "GBP", "JPY", "CHF", "AUD", "CAD", "NZD"];
  var TA_USDK = { EUR: ["eur", "EURUSD", 1], GBP: ["gbp", "GBPUSD", 1], AUD: ["aud", "AUDUSD", 1], NZD: ["nzd", "NZDUSD", 1], JPY: ["jpy", "USDJPY", -1], CHF: ["chf", "USDCHF", -1], CAD: ["cad", "USDCAD", -1] };
  var TA_PAIRS = ["EURUSD", "GBPUSD", "USDJPY", "AUDUSD", "USDCAD", "USDCHF", "NZDUSD", "EURGBP", "EURJPY", "GBPJPY", "AUDJPY", "EURCHF", "EURAUD", "GBPAUD", "AUDNZD", "CADJPY", "CHFJPY", "NZDJPY"];
  var TA_OTHER = { XAUUSD: ["gold", "gold", "Or XAU/USD"], DXY: ["dxy", "dxy", "Dollar (DXY)"], XAGUSD: ["silver", "silver", "Argent"], NAS100: ["nq", "nq", "Nasdaq 100"], SPX500: ["es", "es", "S&P 500"], US30: ["dow", "dow", "Dow Jones"], WTI: ["oil", "oil", "Pétrole WTI"], BTCUSD: ["btc", "btc", "Bitcoin"], US10Y: ["us10", "us10", "Taux US 10 ans"] };
  var TA_IND = [["ma20", "MM 20", "#f2b01e", "Moyenne mobile 20"], ["ma50", "MM 50", "#4da3ff", "Moyenne mobile 50"], ["ma100", "MM 100", "#c77dff", "Moyenne mobile 100"], ["bb", "Bollinger", "#8a8577", "Bandes de Bollinger (20, 2)"], ["rsi", "RSI 14", "", "Indice de force relative sur 14 bougies"], ["macd", "MACD", "", "MACD (12, 26, 9)"]];
  var TA_TF = [["H1", "1 h"], ["H4", "4 h"], ["D", "Jour"], ["W", "Semaine"]];
  var taSym = "EURUSD", taTf = "D", taOn = { ma20: 0, ma50: 0, bb: 0, rsi: 0, macd: 0, ma100: 0 };
  try { var tas = JSON.parse(localStorage.getItem("mf-ta2") || "null"); if (tas) { taSym = tas.s || taSym; taTf = tas.f || taTf; taOn = tas.o || taOn; } } catch (e) { /* stockage indisponible */ }
  function taSave() { try { localStorage.setItem("mf-ta2", JSON.stringify({ s: taSym, f: taTf, o: taOn })); } catch (e) { /* stockage indisponible */ } }
  function taName(s) { return TA_OTHER[s] ? TA_OTHER[s][2] : s.slice(0, 3) + "/" + s.slice(3); }
  /* Valeur en dollars d'une unité de chaque devise, par date (jour) ou par heure */
  function taUsdMaps(intra) {
    var M = {}, src = intra ? AUTO && AUTO.intraday : AUTO && AUTO.daily; if (!src) return null;
    for (var c in TA_USDK) { var k = TA_USDK[c][intra ? 1 : 0], s = src[k] && src[k].c; if (!s || s.length < 10) return null; var m = {}; s.forEach(function (r) { if (r[1] > 0) m[r[0]] = TA_USDK[c][2] > 0 ? r[1] : 1 / r[1]; }); M[c] = m; }
    var keys = Object.keys(M.EUR).filter(function (t) { return TA_CUR.every(function (c) { return c === "USD" || M[c][t] !== undefined; }); }).sort();
    return { M: M, t: keys, v: function (c, t) { return c === "USD" ? 1 : M[c][t]; } };
  }
  function taGroup(rows, tf, ohl) { /* bougies : 1 h et jour telles quelles ; 4 h et semaine regroupées (ouverture = 1re, haut = max, bas = min, clôture = dernière) */
    var K = rows.map(function (r, i) { var x = ohl && ohl[i]; return x ? [x[0], x[1], x[2], r[1]] : [i ? rows[i - 1][1] : r[1], Math.max(r[1], i ? rows[i - 1][1] : r[1]), Math.min(r[1], i ? rows[i - 1][1] : r[1]), r[1]]; });
    if (tf !== "H4" && tf !== "W") return { c: rows, k: K };
    var out = [], key = function (t) { var d = new Date(t.length > 10 ? t : t + "T00:00:00Z"); if (tf === "H4") return t.slice(0, 11) + String(Math.floor(d.getUTCHours() / 4) * 4).padStart(2, "0"); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.toISOString().slice(0, 10); };
    rows.forEach(function (r, i) { var k = key(r[0]), b = K[i], L = out[out.length - 1]; if (L && L.key === k) { L.r = [L.r[0], r[1]]; L.k = [L.k[0], Math.max(L.k[1], b[1]), Math.min(L.k[2], b[2]), b[3]]; } else out.push({ key: k, r: [r[0], r[1]], k: b.slice() }); });
    return { c: out.map(function (x) { return x.r; }), k: out.map(function (x) { return x.k; }) };
  }
  var TA_MAJ = { EURUSD: ["eur", "EURUSD", "EUR="], GBPUSD: ["gbp", "GBPUSD", "GBP="], USDJPY: ["jpy", "USDJPY", "JPY="], AUDUSD: ["aud", "AUDUSD", "AUD="], USDCAD: ["cad", "USDCAD", "CAD="], USDCHF: ["chf", "USDCHF", "CHF="], NZDUSD: ["nzd", "NZDUSD", "NZD="] };
  var TA_LIVE = { XAUUSD: "@GC.1", DXY: ".DXY", XAGUSD: "@SI.1", NAS100: "@ND.1", SPX500: "@SP.1", WTI: "@CL.1", BTCUSD: "BTC.CM=", US10Y: "US10Y", AUDJPY: "AUDJPY=" };
  /* Bougies des paires croisées : fichier à part (0,5 Mo), téléchargé seulement à l'ouverture de « Analyse technique » */
  var TA_X = null, taXAt = 0, taXBusy = false;
  function loadTa() {
    if (taXBusy || (TA_X && Date.now() - taXAt < 15 * 60 * 1000)) return; taXBusy = true;
    var p = Promise.reject(new Error("start")), pick = function (u) { return function () { return getJson(u); }; };
    AUTO_URLS.forEach(function (u) { p = p.catch(pick(u.replace("macro.json", "macro-ta.json"))); });
    p.then(function (j) {
      if (j && j.crosses) { TA_X = j.crosses; taXAt = Date.now(); var bb = BR.filter(function (x) { return x.id === "analyse"; })[0]; if (bb && bb.blocks && curBr === "analyse") bb.blocks.forEach(renderDashBlock); }
    }).catch(function () { /* les croisées restent recalculées depuis les paires contre dollar */ }).then(function () { taXBusy = false; });
  }
  function mfAsk(label, cb) {
    var old = document.getElementById("mfAsk"); if (old) old.remove();
    var f = document.createElement("form"); f.id = "mfAsk"; f.setAttribute("role", "dialog"); f.setAttribute("aria-label", label);
    f.style.cssText = "position:fixed;left:50%;top:30%;transform:translateX(-50%);z-index:99999;background:#131316;color:#ece8dc;border:1px solid #f2b01e;border-radius:8px;padding:14px;width:min(92vw,360px);font:14px system-ui,sans-serif;box-shadow:0 10px 40px rgba(0,0,0,.6)";
    f.innerHTML = "<label style='display:block;margin-bottom:8px'></label><input maxlength='80' style='width:100%;box-sizing:border-box;padding:8px;background:#060607;color:#ece8dc;border:1px solid #2a2618;border-radius:6px;font:inherit'><div style='display:flex;gap:8px;margin-top:10px;justify-content:flex-end'><button type='button' data-x style='background:none;color:#8d8878;border:1px solid #2a2618;border-radius:6px;padding:6px 14px;font:inherit;cursor:pointer'>Annuler</button><button type='submit' style='background:#f2b01e;color:#060607;border:0;border-radius:6px;padding:6px 14px;font:inherit;font-weight:600;cursor:pointer'>OK</button></div>";
    f.querySelector("label").textContent = label; document.body.appendChild(f);
    var inp = f.querySelector("input"); inp.focus();
    f.addEventListener("submit", function (e) { e.preventDefault(); var v = inp.value; f.remove(); cb(v); });
    f.querySelector("[data-x]").addEventListener("click", function () { f.remove(); });
    f.addEventListener("keydown", function (e) { if (e.key === "Escape") f.remove(); });
  }
  function taSeries(sym, tf) {
    var intra = tf === "H1" || tf === "H4", rows = null, ohl = null, src = "", node = null;
    if (TA_OTHER[sym]) { var k = TA_OTHER[sym][intra ? 1 : 0], S = intra ? AUTO && AUTO.intraday : AUTO && AUTO.daily; node = k && S && S[k]; }
    else if (TA_MAJ[sym]) { var S2 = intra ? AUTO && AUTO.intraday : AUTO && AUTO.daily; node = S2 && S2[TA_MAJ[sym][intra ? 1 : 0]]; }
    else { var X = TA_X && TA_X[intra ? "h" : "d"]; node = X && X[sym]; }
    if (node && node.c && node.c.length >= 10) { rows = node.c.map(function (r) { return [r[0], r[1]]; }); ohl = node.ohl && node.ohl.length === node.c.length ? node.ohl : null; src = (node.sym || "") + " · Yahoo Finance, non officiel" + (ohl ? "" : " (clôtures seules : bougies sans mèches)"); }
    else if (!TA_OTHER[sym]) {
      var U = taUsdMaps(intra), b = sym.slice(0, 3), q = sym.slice(3);
      if (U) { rows = U.t.map(function (t) { return [t, U.v(b, t) / U.v(q, t)]; }); src = "paire croisée recalculée depuis les paires contre dollar (bougies sans mèches)"; }
    }
    if (!rows || rows.length < 10) return null;
    var G = taGroup(rows, tf, ohl), live = null;
    /* dernier prix en direct (CNBC, 60 s) sur la dernière bougie */
    var ls = TA_LIVE[sym] || (TA_MAJ[sym] && TA_MAJ[sym][2]), lq = ls && LIVE.q[ls];
    if (lq && liveFresh(lq) && lq.t > Date.parse(G.c[G.c.length - 1][0].length > 10 ? G.c[G.c.length - 1][0] : G.c[G.c.length - 1][0] + "T00:00:00Z")) {
      var lk = G.k[G.k.length - 1], lv = lq.v;
      if (Math.abs(lv / lk[3] - 1) < 0.03) { G.k[G.k.length - 1] = [lk[0], Math.max(lk[1], lv), Math.min(lk[2], lv), lv]; G.c[G.c.length - 1] = [G.c[G.c.length - 1][0], lv]; live = lq.t; }
    }
    return { c: G.c, k: G.k, src: src, intra: intra, live: live, wick: !!ohl };
  }
  function taIndex(cur, tf) { /* indice d'une devise : valeur contre la moyenne géométrique des 8, base 100 au début */
    var intra = tf === "H1" || tf === "H4", U = taUsdMaps(intra); if (!U) return null;
    var rows = U.t.map(function (t) { var g = 0; TA_CUR.forEach(function (c) { g += Math.log(U.v(c, t)); }); return [t, Math.exp(Math.log(U.v(cur, t)) - g / 8)]; });
    rows = taGroup(rows, tf, null).c; var b0 = rows[0][1]; return rows.map(function (r) { return [r[0], r[1] / b0 * 100]; });
  }
  function taSma(v, n) { var o = [], s = 0; for (var i = 0; i < v.length; i++) { s += v[i]; if (i >= n) s -= v[i - n]; o.push(i >= n - 1 ? s / n : null); } return o; }
  function taEma(v, n) { var o = [], k = 2 / (n + 1), e = null; for (var i = 0; i < v.length; i++) { if (i === n - 1) { var s = 0; for (var j = 0; j < n; j++) s += v[j]; e = s / n; } else if (i >= n) e = v[i] * k + e * (1 - k); o.push(i >= n - 1 ? e : null); } return o; }
  function taBoll(v, n, k) { var m = taSma(v, n), up = [], lo = []; for (var i = 0; i < v.length; i++) { if (m[i] === null) { up.push(null); lo.push(null); continue; } var s = 0; for (var j = i - n + 1; j <= i; j++) s += (v[j] - m[i]) * (v[j] - m[i]); var sd = Math.sqrt(s / n); up.push(m[i] + k * sd); lo.push(m[i] - k * sd); } return { m: m, up: up, lo: lo }; }
  function taRsi(v, n) { var o = [null], g = 0, l = 0; for (var i = 1; i < v.length; i++) { var d = v[i] - v[i - 1], gu = Math.max(d, 0), ld = Math.max(-d, 0); if (i <= n) { g += gu; l += ld; if (i === n) { g /= n; l /= n; o.push(l === 0 ? 100 : 100 - 100 / (1 + g / l)); } else o.push(null); } else { g = (g * (n - 1) + gu) / n; l = (l * (n - 1) + ld) / n; o.push(l === 0 ? 100 : 100 - 100 / (1 + g / l)); } } return o; }
  function taMacd(v) { var a = taEma(v, 12), b = taEma(v, 26), m = v.map(function (_, i) { return a[i] !== null && b[i] !== null ? a[i] - b[i] : null; }), f = m.filter(function (x) { return x !== null; }), sg = taEma(f, 9), off = m.length - f.length, s = m.map(function (_, i) { return i < off ? null : sg[i - off]; }); return { m: m, s: s, h: m.map(function (x, i) { return x !== null && s[i] !== null ? x - s[i] : null; }) }; }
  function taCalc(sym, tf) {
    var S = taSeries(sym, tf); if (!S) return null;
    var v = S.c.map(function (r) { return r[1]; });
    return { S: S, v: v, ma20: taSma(v, 20), ma50: taSma(v, 50), ma100: taSma(v, 100), bb: taBoll(v, 20, 2), rsi: taRsi(v, 14), macd: taMacd(v) };
  }
  function taDec(sym, x) { return /JPY$/.test(sym) ? 3 : TA_OTHER[sym] ? (x > 1000 ? 0 : x > 50 ? 2 : 3) : 5; }
  function taLbl(t, tf) { var d = new Date(t.length > 10 ? t : t + "T12:00:00Z"); return tf === "H1" || tf === "H4" ? d.toLocaleString("fr-FR", { timeZone: KIN, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : d.toLocaleDateString("fr-FR", { timeZone: KIN, day: "numeric", month: "short", year: "2-digit" }); }
  var TA_LAST = null, taZoom = "120";
  /* Dessins : ancrés sur l'horodatage de la bougie et le prix, rangés par marché et unité de temps, gardés dans ce navigateur */
  var taView = "own", taTool = "cur", taPend = null, taForce = false, taDraws = {};
  try { taView = localStorage.getItem("mf-taview") === "tv" ? "tv" : "own"; taDraws = JSON.parse(localStorage.getItem("mf-tadraw") || "{}") || {}; } catch (e) { taDraws = {}; }
  function taDrawSave() { try { var ks = Object.keys(taDraws); ks.forEach(function (k) { if (!taDraws[k].length) delete taDraws[k]; }); localStorage.setItem("mf-tadraw", JSON.stringify(taDraws)); } catch (e) { /* stockage indisponible */ } }
  function taKey() { return taSym + "|" + taTf; }
  function taList() { return taDraws[taKey()] || (taDraws[taKey()] = []); }
  var TA_TOOLS = [["cur", "✥ Curseur", "Lire les bougies sans dessiner"], ["tl", "╱ Tendance", "Deux touches : début et fin de la ligne"], ["hl", "― Horizontale", "Une touche : niveau de prix"], ["rect", "▭ Zone", "Deux touches : coins du rectangle"], ["fib", "ƒ Fibonacci", "Deux touches : bas et haut du mouvement"], ["txt", "T Texte", "Une touche, puis la note"], ["meas", "↔ Mesure", "Deux touches : écart en prix, pips, % et bougies"], ["del", "⌫ Gomme", "Touchez un dessin pour l'effacer"]];
  var TA_FIB = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];
  function taDrawSvg(R, G, mn, mx, W, list, pv) { /* dessins déjà posés + aperçu en cours */
    var idx = {}; R.S.c.forEach(function (r, i) { idx[r[0]] = i; });
    var Y = function (y) { return G.top + (mx - y) / (mx - mn) * G.h; }, d = taDec(taSym, R.v[R.v.length - 1]), out = "", pip = /JPY$/.test(taSym) ? 0.01 : TA_OTHER[taSym] ? 0 : 0.0001;
    var pt = function (a) { var i = idx[a.t]; return i === undefined ? null : { x: G.X(i), y: Y(a.p), i: i }; };
    var one = function (o, tmp) {
      var A = o.a && pt(o.a), B = o.b && pt(o.b), c = o.c || "#f2b01e", op = tmp ? ' stroke-dasharray="4 3"' : "", r = G.pl + G.w, tag = "";
      if (o.k === "hl") { var yy = Y(o.p); return '<line x1="' + G.pl + '" x2="' + r + '" y1="' + yy.toFixed(1) + '" y2="' + yy.toFixed(1) + '" stroke="' + c + '" stroke-width="1.2"' + op + '/><text x="' + (r - 4) + '" y="' + (yy - 4).toFixed(1) + '" text-anchor="end" fill="' + c + '">' + fmtN(o.p, d) + "</text>"; }
      if (o.k === "txt") { if (!A) return ""; return '<text x="' + A.x.toFixed(1) + '" y="' + A.y.toFixed(1) + '" fill="#e8e4d8" font-size="12" style="font-size:12px">' + esc(o.s || "") + "</text>"; }
      if (!A || !B) return "";
      if (o.k === "tl") return '<line x1="' + A.x.toFixed(1) + '" y1="' + A.y.toFixed(1) + '" x2="' + B.x.toFixed(1) + '" y2="' + B.y.toFixed(1) + '" stroke="' + c + '" stroke-width="1.6"' + op + '/><circle cx="' + A.x.toFixed(1) + '" cy="' + A.y.toFixed(1) + '" r="3" fill="' + c + '"/><circle cx="' + B.x.toFixed(1) + '" cy="' + B.y.toFixed(1) + '" r="3" fill="' + c + '"/>';
      if (o.k === "rect") return '<rect x="' + Math.min(A.x, B.x).toFixed(1) + '" y="' + Math.min(A.y, B.y).toFixed(1) + '" width="' + Math.abs(B.x - A.x).toFixed(1) + '" height="' + Math.abs(B.y - A.y).toFixed(1) + '" fill="#c77dff" fill-opacity=".14" stroke="#c77dff" stroke-width="1.2"' + op + "/>";
      if (o.k === "fib") { var x0 = Math.min(A.x, B.x), g = ""; TA_FIB.forEach(function (f) { var pr = o.b.p + (o.a.p - o.b.p) * f, yy = Y(pr); g += '<line x1="' + x0.toFixed(1) + '" x2="' + r + '" y1="' + yy.toFixed(1) + '" y2="' + yy.toFixed(1) + '" stroke="#4da3ff" stroke-width="1" stroke-opacity="' + (f === 0.5 || f === 0.618 ? 1 : 0.65) + '"' + op + '/><text x="' + (x0 + 4).toFixed(1) + '" y="' + (yy - 3).toFixed(1) + '" fill="#8fc4ff">' + f + " · " + fmtN(pr, d) + "</text>"; }); return g + '<line x1="' + A.x.toFixed(1) + '" y1="' + A.y.toFixed(1) + '" x2="' + B.x.toFixed(1) + '" y2="' + B.y.toFixed(1) + '" stroke="#4da3ff" stroke-width="1" stroke-dasharray="2 3"/>'; }
      if (o.k === "meas") { var dp = o.b.p - o.a.p, up = dp >= 0, col = up ? "#3ddc97" : "#ff5c4f", lab = (up ? "+" : "") + fmtN(dp, d) + (pip ? " · " + (up ? "+" : "") + fmtN(dp / pip, 1) + " pips" : "") + " · " + pct(dp / o.a.p * 100) + " · " + Math.abs(B.i - A.i) + " bougies";
        var lx = Math.max(G.pl + 4, Math.min(G.pl + G.w - 4, (A.x + B.x) / 2));
        return '<rect x="' + Math.min(A.x, B.x).toFixed(1) + '" y="' + Math.min(A.y, B.y).toFixed(1) + '" width="' + Math.abs(B.x - A.x).toFixed(1) + '" height="' + Math.abs(B.y - A.y).toFixed(1) + '" fill="' + col + '" fill-opacity=".1" stroke="' + col + '" stroke-width="1"/><line x1="' + A.x.toFixed(1) + '" y1="' + A.y.toFixed(1) + '" x2="' + B.x.toFixed(1) + '" y2="' + B.y.toFixed(1) + '" stroke="' + col + '" stroke-width="1.4"/><text x="' + lx.toFixed(1) + '" y="' + (Math.min(A.y, B.y) - 5).toFixed(1) + '" text-anchor="middle" fill="' + col + '">' + lab + "</text>"; }
      return tag;
    };
    list.forEach(function (o) { out += one(o, false); });
    if (pv) out += one(pv, true);
    return out;
  }
  function taRedrawDraw(pv) { /* ne redessine que la couche des dessins : pas de clignotement */
    var sv = document.querySelector("[data-tachart]"), L = TA_LAST; if (!sv || !L || !L.mn) return;
    var g = sv.querySelector(".tadrw"), q = sv.querySelector(".tapv"); if (!g) return;
    g.innerHTML = taDrawSvg(L.R, L.G, L.mn, L.mx, L.W, taList(), null); if (q) q.innerHTML = pv ? taDrawSvg(L.R, L.G, L.mn, L.mx, L.W, [], pv) : "";
  }
  function taEvPoint(e) { /* position du doigt ou de la souris -> bougie + prix */
    var sv = e.target.closest && e.target.closest("[data-tachart]"), L = TA_LAST; if (!sv || !L || !L.mn) return null;
    var r = sv.getBoundingClientRect(), vb = sv.viewBox.baseVal, x = (e.clientX - r.left) / r.width * vb.width, y = (e.clientY - r.top) / r.height * vb.height, G = L.G;
    var i = Math.max(G.s0, Math.min(G.n - 1, G.s0 + Math.floor((x - G.pl) / G.step))); if (y < G.top - 4 || y > G.top + G.h + 4) return null;
    return { t: L.R.S.c[i][0], p: L.mx - (Math.max(G.top, Math.min(G.top + G.h, y)) - G.top) / G.h * (L.mx - L.mn), x: x, y: y };
  }
  function taDrawDown(e) {
    if (taTool === "cur" || taView !== "own") return; var sv = e.target.closest && e.target.closest("[data-tachart]"); if (!sv) return;
    var P = taEvPoint(e); if (!P) return; e.preventDefault(); var list = taList(), L = TA_LAST;
    if (taTool === "hl") { list.push({ k: "hl", p: P.p }); taDrawSave(); taRedrawDraw(null); return; }
    if (taTool === "txt") { mfAsk("Texte de la note :", function (s) { if (s && s.trim()) { list.push({ k: "txt", a: { t: P.t, p: P.p }, s: s.trim().slice(0, 80) }); taDrawSave(); taRedrawDraw(null); } }); return; }
    if (taTool === "del") { /* efface le dessin le plus proche (à moins de 14 px) */
      var idx = {}; L.R.S.c.forEach(function (r, i) { idx[r[0]] = i; }); var Yf = function (y) { return L.G.top + (L.mx - y) / (L.mx - L.mn) * L.G.h; }, best = -1, bd = 14;
      var dseg = function (px, py, ax, ay, bx, by) { var dx = bx - ax, dy = by - ay, t = dx || dy ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy))) : 0; return Math.hypot(px - (ax + t * dx), py - (ay + t * dy)); };
      list.forEach(function (o, k) { var dd = 1e9, A = o.a && idx[o.a.t] !== undefined ? [L.G.X(idx[o.a.t]), Yf(o.a.p)] : null, B = o.b && idx[o.b.t] !== undefined ? [L.G.X(idx[o.b.t]), Yf(o.b.p)] : null;
        if (o.k === "hl") dd = Math.abs(P.y - Yf(o.p)); else if (o.k === "txt" && A) dd = Math.hypot(P.x - A[0], P.y - A[1]); else if (A && B) { if (o.k === "tl" || o.k === "meas") dd = dseg(P.x, P.y, A[0], A[1], B[0], B[1]); else { var inx = P.x >= Math.min(A[0], B[0]) - 6 && P.x <= Math.max(A[0], B[0]) + 6, iny = P.y >= Math.min(A[1], B[1]) - 6 && P.y <= Math.max(A[1], B[1]) + 6; dd = inx && iny ? 0 : 1e9; } }
        if (dd < bd) { bd = dd; best = k; } });
      if (best >= 0) { list.splice(best, 1); taDrawSave(); taRedrawDraw(null); } return; }
    /* outils à deux points : première touche = départ, seconde = fin */
    if (!taPend) { taPend = { k: taTool, a: { t: P.t, p: P.p } }; taRedrawDraw({ k: taTool, a: taPend.a, b: { t: P.t, p: P.p } }); var tp = document.querySelector(".tatip"); if (tp) tp.textContent = "Touchez le second point (Échap pour annuler)."; return; }
    var o = { k: taPend.k, a: taPend.a, b: { t: P.t, p: P.p } }; taPend = null;
    if (o.k === "meas") { taRedrawDraw(o); return; } /* la mesure reste affichée jusqu'à la prochaine touche */
    list.push(o); taDrawSave(); taRedrawDraw(null);
  }
  function taDrawMove(e) { if (taPend && taView === "own") { var P = taEvPoint(e); if (P) taRedrawDraw({ k: taPend.k, a: taPend.a, b: { t: P.t, p: P.p } }); } }
  document.addEventListener("pointerdown", taDrawDown);
  document.addEventListener("pointermove", taDrawMove);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && taPend) { taPend = null; taRedrawDraw(null); } });
  /* Onglet TradingView complet : le vrai graphique TradingView gratuit, chargé une seule fois (jamais rechargé par les mises à jour du terminal) */
  var TA_TVSYM = { XAUUSD: "OANDA:XAUUSD", XAGUSD: "OANDA:XAGUSD", DXY: "TVC:DXY", NAS100: "OANDA:NAS100USD", SPX500: "OANDA:SPX500USD", US30: "OANDA:US30USD", WTI: "TVC:USOIL", BTCUSD: "BITSTAMP:BTCUSD", US10Y: "TVC:US10Y" };
  function taTvSym() { return TA_TVSYM[taSym] || "FX:" + taSym; }
  function taMountTv() {
    var box = null; Array.prototype.forEach.call(document.querySelectorAll(".tatvbox:not([data-m])"), function (b) { if (!box && b.offsetParent) box = b; }); if (!box) return; box.setAttribute("data-m", "1");
    var sym = taTvSym(), fb = function () { if (box.querySelector("iframe") || box.querySelector(".tatvfb")) return; var m = document.createElement("div"); m.className = "tatvfb"; m.innerHTML = 'TradingView ne s\'est pas chargé (bloqueur de publicités, réseau ou aperçu protégé). <a href="https://www.tradingview.com/chart/?symbol=' + encodeURIComponent(sym) + '" target="_blank" rel="noopener">Ouvrir ' + esc(sym) + " sur tradingview.com</a>. Les outils de dessin du terminal restent dans « Mon graphique »."; box.appendChild(m); };
    var wrap = document.createElement("div"); wrap.className = "tradingview-widget-container";
    var w = document.createElement("div"); w.className = "tradingview-widget-container__widget"; wrap.appendChild(w);
    var sc = document.createElement("script"); sc.async = true; sc.src = "https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js";
    sc.innerHTML = JSON.stringify({ autosize: true, symbol: sym, interval: { H1: "60", H4: "240", D: "D", W: "W" }[taTf] || "D", timezone: "Africa/Kinshasa", theme: "dark", style: "1", locale: "fr", backgroundColor: "#0e0d0b", allow_symbol_change: true, hide_side_toolbar: false, withdateranges: true, details: false, hotlist: false, calendar: false, save_image: true, support_host: "https://www.tradingview.com" });
    sc.onerror = fb; wrap.appendChild(sc); box.appendChild(wrap); setTimeout(fb, 10000);
  }
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-tatool],[data-taview],[data-taundo],[data-taclear]"); if (!t) return;
    if (t.dataset.taview) { taView = t.dataset.taview === "tv" ? "tv" : "own"; try { localStorage.setItem("mf-taview", taView); } catch (x) { /* stockage indisponible */ } taPend = null; taForce = true; renderDashBlock("ta"); taForce = false; return; }
    if (t.dataset.tatool) { taTool = t.dataset.tatool; taPend = null; taForce = true; renderDashBlock("ta"); taForce = false; return; }
    if (t.dataset.taundo !== undefined) { var l = taList(); if (l.length) { l.pop(); taDrawSave(); } taPend = null; taRedrawDraw(null); return; }
    if (t.dataset.taclear !== undefined) { if (taList().length && window.confirm("Effacer tous les dessins de " + taName(taSym) + " (" + taTf + ") ?")) { taDraws[taKey()] = []; taDrawSave(); } taPend = null; taRedrawDraw(null); }
  });

  try { taZoom = localStorage.getItem("mf-tazoom") || "120"; } catch (e) { /* stockage indisponible */ }
  function taGeom(R, W, H, top, bot) { var n = R.v.length, s0 = taZoom === "all" ? 0 : Math.max(0, n - +taZoom), cnt = n - s0, pl = 6, pr = 64, w = W - pl - pr, step = w / cnt; return { n: n, s0: s0, cnt: cnt, pl: pl, pr: pr, w: w, step: step, X: function (i) { return pl + (i - s0 + 0.5) * step; }, top: top, h: H - top - bot }; }
  function taChart(R, W) {
    var H = 300, G = taGeom(R, W, H, 10, 22), K = R.S.k, s0 = G.s0, n = G.n;
    var vals = []; for (var i = s0; i < n; i++) { vals.push(K[i][1], K[i][2]); }
    ["ma20", "ma50", "ma100"].forEach(function (k) { if (taOn[k]) for (var i = s0; i < n; i++) if (R[k][i] !== null) vals.push(R[k][i]); });
    if (taOn.bb) for (var j = s0; j < n; j++) if (R.bb.up[j] !== null) vals.push(R.bb.up[j], R.bb.lo[j]);
    var mn = Math.min.apply(null, vals), mx = Math.max.apply(null, vals), pad = (mx - mn) * 0.06 || mx * 0.001; mn -= pad; mx += pad;
    var X = G.X, Y = function (y) { return G.top + (mx - y) / (mx - mn) * G.h; };
    var line = function (arr, col, wd, dash) { var p = "", s = false; for (var i = s0; i < n; i++) { var y = arr[i]; if (y === null) { s = false; continue; } p += (s ? "L" : "M") + X(i).toFixed(1) + " " + Y(y).toFixed(1); s = true; } return p ? '<path d="' + p + '" fill="none" stroke="' + col + '" stroke-width="' + wd + '"' + (dash ? ' stroke-dasharray="4 3"' : "") + ' vector-effect="non-scaling-stroke"/>' : ""; };
    var dec = taDec(taSym, R.v[n - 1]), g = "";
    for (var k = 0; k <= 5; k++) { var yv = mn + (mx - mn) * k / 5; g += '<line x1="' + G.pl + '" x2="' + (W - G.pr) + '" y1="' + Y(yv).toFixed(1) + '" y2="' + Y(yv).toFixed(1) + '" stroke="#24221c" stroke-width="1"/><text x="' + (W - G.pr + 6) + '" y="' + (Y(yv) + 4).toFixed(1) + '" class="tax">' + fmtN(yv, dec) + "</text>"; }
    var band = "";
    if (taOn.bb) { var up = [], lo = []; for (var b = s0; b < n; b++) if (R.bb.up[b] !== null) { up.push(X(b).toFixed(1) + "," + Y(R.bb.up[b]).toFixed(1)); lo.unshift(X(b).toFixed(1) + "," + Y(R.bb.lo[b]).toFixed(1)); } if (up.length) band = '<polygon points="' + up.concat(lo).join(" ") + '" fill="rgba(138,133,119,.12)"/>' + line(R.bb.up, "#8a8577", 1, 1) + line(R.bb.lo, "#8a8577", 1, 1); }
    /* chandeliers */
    var bw = Math.max(1, Math.min(14, G.step * 0.66)), cs = "";
    for (var c = s0; c < n; c++) {
      var q = K[c], upc = q[3] >= q[0], col = upc ? "#3ddc97" : "#ff5c4f", x = X(c), y1 = Y(Math.max(q[0], q[3])), y2 = Y(Math.min(q[0], q[3]));
      cs += '<line x1="' + x.toFixed(1) + '" x2="' + x.toFixed(1) + '" y1="' + Y(q[1]).toFixed(1) + '" y2="' + Y(q[2]).toFixed(1) + '" stroke="' + col + '" stroke-width="1"/>' +
        '<rect x="' + (x - bw / 2).toFixed(1) + '" y="' + y1.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + Math.max(1, y2 - y1).toFixed(1) + '" fill="' + (upc ? col : col) + '"' + (upc ? ' fill-opacity=".9"' : "") + (c === n - 1 && R.S.live ? ' class="talive"' : "") + "/>";
    }
    var last = R.v[n - 1], lc = K[n - 1][3] >= K[n - 1][0] ? "#3ddc97" : "#ff5c4f";
    var xl = [s0, Math.floor((s0 + n - 1) / 2), n - 1].map(function (i, j) { return '<text x="' + X(i).toFixed(1) + '" y="' + (H - 6) + '" class="tax" text-anchor="' + (j === 0 ? "start" : j === 2 ? "end" : "middle") + '">' + taLbl(R.S.c[i][0], taTf) + "</text>"; }).join("");
    TA_LAST.mn = mn; TA_LAST.mx = mx; TA_LAST.W = W;
    return '<svg class="tachart' + (taTool !== "cur" ? (taTool === "del" ? " tadraw-on tadraw-del" : " tadraw-on") : "") + '" data-tachart="1" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="' + taName(taSym) + ' en chandeliers">' + g + band + cs +
      (taOn.ma20 ? line(R.ma20, "#f2b01e", 1.4) : "") + (taOn.ma50 ? line(R.ma50, "#4da3ff", 1.4) : "") + (taOn.ma100 ? line(R.ma100, "#c77dff", 1.4) : "") +
      '<line x1="' + G.pl + '" x2="' + (W - G.pr) + '" y1="' + Y(last).toFixed(1) + '" y2="' + Y(last).toFixed(1) + '" stroke="' + lc + '" stroke-dasharray="2 3" stroke-width="1"/><rect x="' + (W - G.pr + 2) + '" y="' + (Y(last) - 10).toFixed(1) + '" width="' + (G.pr - 4) + '" height="20" rx="4" fill="' + lc + '"/><text x="' + (W - G.pr + 6) + '" y="' + (Y(last) + 4).toFixed(1) + '" class="tax" style="fill:#14130f;font-weight:700">' + fmtN(last, dec) + "</text>" + xl +
      '<clipPath id="tacl"><rect x="' + G.pl + '" y="' + G.top + '" width="' + G.w + '" height="' + G.h + '"/></clipPath><g clip-path="url(#tacl)" class="tadrw">' + taDrawSvg(R, G, mn, mx, W, taList(), null) + '</g><g clip-path="url(#tacl)" class="tapv"></g>' +
      '<line class="tacross" x1="0" x2="0" y1="' + G.top + '" y2="' + (H - 22) + '" stroke="#f2b01e" stroke-width="1" stroke-dasharray="3 3" style="display:none"/></svg>';
  }
  function taSub(arr, W, kind, extra, R) {
    var H = 84, G = taGeom(R, W, H, 6, 6), s0 = G.s0, n = G.n, xs = [];
    for (var i = s0; i < n; i++) { if (arr[i] !== null) xs.push(arr[i]); if (extra) { if (extra.s[i] !== null) xs.push(extra.s[i]); if (extra.h[i] !== null) xs.push(extra.h[i]); } }
    if (!xs.length) return "";
    var mn = kind === "rsi" ? 0 : Math.min.apply(null, xs), mx = kind === "rsi" ? 100 : Math.max.apply(null, xs); if (kind !== "rsi") { var a = Math.max(Math.abs(mn), Math.abs(mx)) || 1; mn = -a; mx = a; }
    var X = G.X, Y = function (y) { return G.top + (mx - y) / (mx - mn) * G.h; };
    var path = function (v, col) { var p = "", s = false; for (var i = s0; i < n; i++) { var y = v[i]; if (y === null) { s = false; continue; } p += (s ? "L" : "M") + X(i).toFixed(1) + " " + Y(y).toFixed(1); s = true; } return '<path d="' + p + '" fill="none" stroke="' + col + '" stroke-width="1.3" vector-effect="non-scaling-stroke"/>'; };
    var o = '<svg class="tasub" viewBox="0 0 ' + W + " " + H + '" aria-hidden="true">';
    if (kind === "rsi") { o += '<rect x="' + G.pl + '" y="' + Y(70) + '" width="' + G.w + '" height="' + (Y(30) - Y(70)) + '" fill="rgba(242,176,30,.07)"/>' + [30, 50, 70].map(function (l) { return '<line x1="' + G.pl + '" x2="' + (W - G.pr) + '" y1="' + Y(l) + '" y2="' + Y(l) + '" stroke="#24221c"/><text x="' + (W - G.pr + 6) + '" y="' + (Y(l) + 4) + '" class="tax">' + l + "</text>"; }).join("") + path(arr, "#f2b01e"); }
    else { var bw = Math.max(1, G.step * 0.66), hs = ""; for (var j = s0; j < n; j++) { var y = extra.h[j]; if (y !== null) hs += '<rect x="' + (X(j) - bw / 2).toFixed(1) + '" y="' + Math.min(Y(0), Y(y)).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + Math.abs(Y(y) - Y(0)).toFixed(1) + '" fill="' + (y >= 0 ? "rgba(61,220,151,.55)" : "rgba(255,92,79,.55)") + '"/>'; } o += '<line x1="' + G.pl + '" x2="' + (W - G.pr) + '" y1="' + Y(0) + '" y2="' + Y(0) + '" stroke="#24221c"/>' + hs + path(arr, "#4da3ff") + path(extra.s, "#f2b01e"); }
    return o + "</svg>";
  }
  function taRead(R) { /* lecture factuelle des indicateurs */
    var n = R.v.length, p = R.v[n - 1], out = [], u = taTf === "H1" ? "bougies d'1 h" : taTf === "H4" ? "bougies de 4 h" : taTf === "W" ? "semaines" : "séances";
    [["ma20", 20], ["ma50", 50], ["ma100", 100]].forEach(function (m) { var x = R[m[0]][n - 1]; if (x === null) out.push({ t: "Moyenne " + m[1] + " : historique trop court (" + n + " " + u + ").", d: 0 }); else { var dv = (p / x - 1) * 100; out.push({ t: "Prix " + (dv >= 0 ? "au-dessus" : "sous") + " de la moyenne " + m[1] + " (" + pct(dv) + ").", d: dv > 0.1 ? 1 : dv < -0.1 ? -1 : 0, k: m[0] }); } });
    var r = R.rsi[n - 1]; if (r !== null) out.push({ t: "RSI 14 à " + Math.round(r) + (r >= 70 ? " : zone de surachat (le prix a beaucoup monté, risque de pause)." : r <= 30 ? " : zone de survente (le prix a beaucoup baissé, risque de rebond)." : r >= 50 ? " : élan plutôt acheteur." : " : élan plutôt vendeur."), d: r >= 70 ? -1 : r <= 30 ? 1 : r >= 55 ? 1 : r <= 45 ? -1 : 0, k: "rsi" });
    var bu = R.bb.up[n - 1], bl = R.bb.lo[n - 1]; if (bu !== null) { var pb = (p - bl) / (bu - bl) * 100; out.push({ t: "Bollinger : prix à " + Math.round(pb) + " % de la bande (0 = bande basse, 100 = bande haute)" + (pb > 100 ? ", sorti par le haut." : pb < 0 ? ", sorti par le bas." : ".") + " Largeur " + fmtN((bu - bl) / R.bb.m[n - 1] * 100, 2) + " % du prix.", d: pb > 100 ? -1 : pb < 0 ? 1 : 0, k: "bb" }); }
    var M = R.macd, mh = M.h[n - 1], mp = M.h[n - 2]; if (mh !== null && mp !== null) out.push({ t: "MACD " + (mh >= 0 ? "au-dessus" : "sous") + " de son signal" + ((mh >= 0) !== (mp >= 0) ? " (croisement sur la dernière bougie)" : "") + (Math.abs(mh) > Math.abs(mp) ? ", écart qui grandit." : ", écart qui se réduit."), d: mh > 0 ? 1 : mh < 0 ? -1 : 0, k: "macd" });
    var K = R.S.k[n - 1], body = Math.abs(K[3] - K[0]), rng = K[1] - K[2];
    if (rng > 0) out.push({ t: "Dernière bougie " + (K[3] >= K[0] ? "verte (hausse)" : "rouge (baisse)") + " : corps = " + Math.round(body / rng * 100) + " % de l'amplitude" + (body / rng < 0.25 ? ", indécision (mèches longues)." : body / rng > 0.7 ? ", mouvement net." : "."), d: body / rng < 0.25 ? 0 : K[3] >= K[0] ? 1 : -1 });
    return out;
  }
  function taIdxHtml(cur, W) {
    var I = taIndex(cur, taTf); if (!I || I.length < 6) return "";
    var v = I.map(function (r) { return r[1]; }), n = v.length, c5 = (v[n - 1] / v[n - 6] - 1) * 100;
    var mn = Math.min.apply(null, v), mx = Math.max.apply(null, v), H = 110, X = function (i) { return 4 + i / (n - 1) * (W - 8); }, Y = function (y) { return 6 + (mx - y) / ((mx - mn) || 1) * (H - 12); };
    var pth = function (a, col) { var p = "", s = false; a.forEach(function (y, i) { if (y === null) { s = false; return; } p += (s ? "L" : "M") + X(i).toFixed(1) + " " + Y(y).toFixed(1); s = true; }); return '<path d="' + p + '" fill="none" stroke="' + col + '" stroke-width="1.4" vector-effect="non-scaling-stroke"/>'; };
    return '<div class="taidx"><div class="tih"><b>Indice ' + cur + '</b><span class="num">' + fmtN(v[n - 1], 2) + '</span><span class="num ' + cls(c5) + '">' + pct(c5) + "</span><small>sur 5 " + (taTf === "D" ? "séances" : "bougies") + "</small></div>" +
      '<svg viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="none" aria-label="Indice ' + cur + '">' + (mn < 100 && mx > 100 ? '<line x1="0" x2="' + W + '" y1="' + Y(100) + '" y2="' + Y(100) + '" stroke="#2a2822" stroke-dasharray="3 3"/>' : "") + pth(v, c5 >= 0 ? "#3ddc97" : "#ff5c4f") + "</svg></div>";
  }
  function taHtml() {
    var R = taCalc(taSym, taTf);
    var opts = '<optgroup label="Devises">' + TA_PAIRS.map(function (p) { return '<option value="' + p + '"' + (p === taSym ? " selected" : "") + ">" + taName(p) + "</option>"; }).join("") + '</optgroup><optgroup label="Autres marchés">' + Object.keys(TA_OTHER).map(function (p) { return '<option value="' + p + '"' + (p === taSym ? " selected" : "") + ">" + TA_OTHER[p][2] + "</option>"; }).join("") + "</optgroup>";
    var views = '<div class="taviews" role="group" aria-label="Type de graphique"><button type="button" data-taview="own" aria-pressed="' + (taView === "own") + '">Mon graphique</button><button type="button" data-taview="tv" aria-pressed="' + (taView === "tv") + '">TradingView complet</button></div>';
    if (taView === "tv") { setTimeout(taMountTv, 0); return views + '<div class="tatvbox"></div><p class="tatvnote">Vrai graphique TradingView (gratuit) : outils de dessin à gauche, changement de paire et d\'unité de temps en haut. TradingView ne garde pas tes dessins ici sans compte : pour des dessins conservés, utilise « Mon graphique ».</p>'; }
    var head = views + '<div class="cfhead"><select data-tasym="1" aria-label="Marché">' + opts + '</select><div class="seg" role="group" aria-label="Unité de temps">' + TA_TF.map(function (t) { return '<button type="button" data-tatf="' + t[0] + '" aria-pressed="' + (taTf === t[0]) + '">' + t[1] + "</button>"; }).join("") + '</div><div class="seg" role="group" aria-label="Nombre de bougies">' + [["60", "60"], ["120", "120"], ["all", "Tout"]].map(function (z) { return '<button type="button" data-tazoom="' + z[0] + '" aria-pressed="' + (taZoom === z[0]) + '">' + z[1] + "</button>"; }).join("") + "</div></div>" +
      '<div class="tachips" role="group" aria-label="Indicateurs (graphique propre par défaut)"><small class="talab">Indicateurs (touchez pour afficher) :</small>' + TA_IND.map(function (i) { return '<button type="button" class="chip" data-taind="' + i[0] + '" title="' + i[3] + '" aria-pressed="' + !!taOn[i[0]] + '">' + (i[2] ? '<i style="background:' + i[2] + '"></i>' : "") + i[1] + "</button>"; }).join("") + "</div>" +
      '<div class="tatools" role="group" aria-label="Outils de dessin">' + TA_TOOLS.map(function (t) { return '<button type="button" class="chip" data-tatool="' + t[0] + '" title="' + t[2] + '" aria-pressed="' + (taTool === t[0]) + '">' + t[1] + "</button>"; }).join("") + '<button type="button" class="chip sec" data-taundo="1" title="Retire le dernier dessin">↶ Annuler</button><button type="button" class="chip sec" data-taclear="1" title="Efface tous les dessins de ce marché et de cette unité de temps">Tout effacer</button></div>';
    if (!R) return head + '<p class="hint">' + (TA_OTHER[taSym] && (taTf === "H1" || taTf === "H4") && !TA_OTHER[taSym][1] ? "Pas de cotations horaires gratuites pour " + taName(taSym) + " : choisissez Jour ou Semaine." : "Cotations en attente du robot.") + "</p>";
    var n = R.v.length, W = Math.round(Math.max(340, Math.min(1200, (window.innerWidth || 800) - 60))), c5 = n > 5 ? (R.v[n - 1] / R.v[n - 6] - 1) * 100 : null, G = taGeom(R, W, 300, 10, 22), ct = (R.v[n - 1] / R.v[G.s0] - 1) * 100, K = R.S.k[n - 1], dec = taDec(taSym, R.v[n - 1]);
    TA_LAST = { R: R, tf: taTf, sym: taSym, G: G };
    var top = '<div class="tatop"><b>' + taName(taSym) + '</b><span class="num tapx">' + fmtN(R.v[n - 1], dec) + "</span>" + (R.S.live ? '<span class="talv">● direct</span>' : "") + (c5 !== null ? '<span class="num ' + cls(c5) + '">' + pct(c5) + "</span><small>sur 5 " + (taTf === "D" ? "séances" : taTf === "W" ? "semaines" : "bougies") + "</small>" : "") + '<small>· ' + pct(ct) + " sur les " + G.cnt + " bougies affichées</small>" +
      '<span class="tatip" aria-live="polite">Dernière bougie : O ' + fmtN(K[0], dec) + " · H " + fmtN(K[1], dec) + " · B " + fmtN(K[2], dec) + " · C " + fmtN(K[3], dec) + "</span></div>";
    var body = top + '<div class="tabox">' + taChart(R, W) + "</div>" + (taOn.rsi ? '<div class="talab">RSI 14 : <b>' + (R.rsi[n - 1] === null ? "–" : Math.round(R.rsi[n - 1])) + '</b> (au-dessus de 70 = surachat, sous 30 = survente)</div>' + taSub(R.rsi, W, "rsi", null, R) : "") + (taOn.macd ? '<div class="talab">MACD (12, 26, 9) : ligne bleue, signal ambre, histogramme vert / rouge = écart entre les deux</div>' + taSub(R.macd.m, W, "macd", R.macd, R) : "");
    var idx = "", why = "";
    if (!TA_OTHER[taSym]) {
      var b = taSym.slice(0, 3), q = taSym.slice(3), Ib = taIndex(b, taTf), Iq = taIndex(q, taTf);
      idx = '<div class="taidxg">' + taIdxHtml(b, 360) + taIdxHtml(q, 360) + "</div>";
      if (Ib && Iq && Ib.length > 5 && c5 !== null) { var nb = Ib.length, cb = (Ib[nb - 1][1] / Ib[nb - 6][1] - 1) * 100, cq = (Iq[nb - 1][1] / Iq[nb - 6][1] - 1) * 100; why = '<p class="tawhy">' + taName(taSym) + " " + (c5 >= 0 ? "gagne " : "perd ") + fmtN(Math.abs(c5), 2) + " % sur 5 " + (taTf === "D" ? "séances" : "bougies") + ". Indice " + b + " : " + pct(cb) + ", indice " + q + " : " + pct(cq) + ". " + (Math.abs(cb) > Math.abs(cq) * 1.2 ? "Le mouvement vient surtout de " + b + "." : Math.abs(cq) > Math.abs(cb) * 1.2 ? "Le mouvement vient surtout de " + q + "." : "Les deux devises y contribuent à parts proches.") + "</p>"; }
    }
    var rd = taRead(R).filter(function (f) { return !f.k || taOn[f.k] || /^ma/.test(f.k); });
    return head + body + why + idx + '<ul class="cfl">' + rd.map(function (f) { return '<li><span class="cfc">Technique</span><span>' + f.t + '</span><b class="' + (f.d > 0 ? "up" : f.d < 0 ? "down" : "") + '">' + (f.d > 0 ? "Haussier" : f.d < 0 ? "Baissier" : "Neutre") + "</b></li>"; }).join("") + "</ul>" +
      '<p class="hint">Chandeliers : ' + G.cnt + " " + (taTf === "H1" ? "bougies d'1 h" : taTf === "H4" ? "bougies de 4 h" : taTf === "W" ? "semaines" : "séances") + " du " + taLbl(R.S.c[G.s0][0], taTf) + " au " + taLbl(R.S.c[n - 1][0], taTf) + " (heure de Kinshasa). Corps vert = clôture au-dessus de l'ouverture, rouge = en dessous ; mèches = plus haut et plus bas. Source : " + R.S.src + (R.S.live ? " ; dernière bougie mise à jour avec le cours en direct (CNBC, 60 s)" : "") + ". Indicateurs calculés sur les clôtures. Lecture technique, ce n'est pas un signal d'achat ou de vente.</p>";
  }
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-tatf],[data-taind],[data-tazoom]"); if (!t) return;
    if (t.dataset.tatf) taTf = t.dataset.tatf; else if (t.dataset.tazoom) { taZoom = t.dataset.tazoom; try { localStorage.setItem("mf-tazoom", taZoom); } catch (x) { /* stockage indisponible */ } } else taOn[t.dataset.taind] = taOn[t.dataset.taind] ? 0 : 1;
    taSave(); renderDashBlock("ta");
  });
  document.addEventListener("change", function (e) { if (e.target.dataset && e.target.dataset.tasym) { taSym = e.target.value; taSave(); renderDashBlock("ta"); } });
  function taPoint(e) {
    var sv = e.target.closest && e.target.closest("[data-tachart]"); if (!sv || !TA_LAST) return;
    var r = sv.getBoundingClientRect(), vb = sv.viewBox.baseVal, x = (e.clientX - r.left) / r.width * vb.width, R = TA_LAST.R, G = TA_LAST.G, i = G.s0 + Math.floor((x - G.pl) / G.step);
    if (i < G.s0 || i >= G.n) return; var ln = sv.querySelector(".tacross"), xx = G.X(i); ln.setAttribute("x1", xx); ln.setAttribute("x2", xx); ln.style.display = "";
    var tip = sv.closest(".dbody").querySelector(".tatip"), d = taDec(TA_LAST.sym, R.v[i]), K = R.S.k[i];
    if (tip) tip.textContent = taLbl(R.S.c[i][0], TA_LAST.tf) + " · O " + fmtN(K[0], d) + " · H " + fmtN(K[1], d) + " · B " + fmtN(K[2], d) + " · C " + fmtN(K[3], d) + " (" + pct((K[3] / K[0] - 1) * 100) + ")" + (taOn.ma20 && R.ma20[i] !== null ? " · MM20 " + fmtN(R.ma20[i], d) : "") + (taOn.ma50 && R.ma50[i] !== null ? " · MM50 " + fmtN(R.ma50[i], d) : "") + (taOn.rsi && R.rsi[i] !== null ? " · RSI " + Math.round(R.rsi[i]) : "");
  }
  document.addEventListener("pointermove", taPoint);
  document.addEventListener("pointerdown", taPoint);
  /* ---------- Fed : trajectoire anticipée en vraie courbe, repricing (veille, 1 semaine) et taux à 2 ans (7 nov. 2026) ---------- */
  function fedUp() { /* borne haute de la Fed : FRED / Fed de New York, sinon taux BRI (milieu de fourchette + 0,125) */
    var f = fred("DFEDTARU"); if (f) return f;
    var p = AUTO && AUTO.policy && AUTO.policy.USD; if (!p) return null;
    var v = Math.abs((p.v * 8) % 2 - 1) < 1e-6 ? p.v + 0.125 : p.v;
    return { v: Math.round(v * 1000) / 1000, asof: p.asof, src: (p.via || "BRI") + " (borne haute déduite)" };
  }
  function zqAt(z, d) { /* prix d'un contrat à une date donnée (dernière clôture connue à cette date) */
    if (!d) return z.p; var h = z.h || [], v = null; for (var i = 0; i < h.length; i++) { if (h[i][0] <= d) v = h[i][1]; else break; } return v;
  }
  function zqDates() { /* séances disponibles dans l'historique des contrats */
    var Z = AUTO && AUTO.zq; if (!Z) return []; var k = Object.keys(Z).sort()[1] || Object.keys(Z)[0]; return ((Z[k] && Z[k].h) || []).map(function (r) { return r[0]; });
  }
  function frSmooth(P) { /* courbe lisse qui passe par chaque point sans dépasser (interpolation monotone de Fritsch-Carlson) */
    var n = P.length; if (n < 2) return ""; if (n === 2) return "M" + P[0][0].toFixed(1) + " " + P[0][1].toFixed(1) + "L" + P[1][0].toFixed(1) + " " + P[1][1].toFixed(1);
    var d = [], m = []; for (var i = 0; i < n - 1; i++) d.push((P[i + 1][1] - P[i][1]) / (P[i + 1][0] - P[i][0]));
    m[0] = d[0]; m[n - 1] = d[n - 2]; for (var j = 1; j < n - 1; j++) m[j] = d[j - 1] * d[j] <= 0 ? 0 : (d[j - 1] + d[j]) / 2;
    for (var k = 0; k < n - 1; k++) { if (d[k] === 0) { m[k] = 0; m[k + 1] = 0; continue; } var a = m[k] / d[k], b = m[k + 1] / d[k], s = a * a + b * b; if (s > 9) { var t = 3 / Math.sqrt(s); m[k] = t * a * d[k]; m[k + 1] = t * b * d[k]; } }
    var out = "M" + P[0][0].toFixed(1) + " " + P[0][1].toFixed(1);
    for (var q = 0; q < n - 1; q++) { var h = P[q + 1][0] - P[q][0]; out += "C" + (P[q][0] + h / 3).toFixed(1) + " " + (P[q][1] + m[q] * h / 3).toFixed(1) + " " + (P[q + 1][0] - h / 3).toFixed(1) + " " + (P[q + 1][1] - m[q + 1] * h / 3).toFixed(1) + " " + P[q + 1][0].toFixed(1) + " " + P[q + 1][1].toFixed(1); }
    return out;
  }
  var FR_LAST = null;
  function fedRepHtml() {
    var F = fedWatchCalc(); if (!F) return '<p class="hint">Contrats à terme fed funds pas encore relevés par le robot.</p>';
    var ds = zqDates(), dPrev = ds.length > 1 ? ds[ds.length - 2] : null, dWk = ds.length > 5 ? ds[ds.length - 6] : null;
    var Fp = dPrev ? fedWatchCalc(dPrev) : null, Fw = dWk ? fedWatchCalc(dWk) : null, up = fedUp();
    var at = function (G, d) { if (!G) return null; var r = G.res.filter(function (x) { return x.d === d; })[0]; return r ? r.rate : null; };
    var kal = typeof fedPath === "function" ? fedPath() : [];
    var narrow = ((($("fedRep") && $("fedRep").clientWidth) || window.innerWidth) < 600);
    var rows = F.res.slice(0, narrow ? 6 : 9).map(function (r) {
      var s = r.single, pu = 0, ph = 0, pd = 0; s.forEach(function (x) { if (x.s > 0) pu += x.p; else if (x.s < 0) pd += x.p; else ph += x.p; });
      var k = kal.filter(function (x) { return x.close && x.close.slice(0, 7) === r.d.slice(0, 7); })[0];
      var rp = at(Fp, r.d), rw = at(Fw, r.d);
      return { d: r.d, t: r.t, rate: r.rate, cum: (r.rate - F.effr) * 100, pu: pu, ph: ph, pd: pd, d1: rp === null ? null : (r.rate - rp) * 100, w1: rw === null ? null : (r.rate - rw) * 100, prev: rp, wk: rw, kal: k ? k.exp - 0.125 : null };
    });
    /* graphique */
    var W = Math.round(Math.max(340, Math.min(1100, (($("fedRep") && $("fedRep").clientWidth) || (window.innerWidth - 60))))), H = 330, L = 46, R = 22, T = 48, B = 62;
    var t0 = Date.now(), t1 = parseD(rows[rows.length - 1].d).getTime(), X = function (t) { return L + (t - t0) / (t1 - t0) * (W - L - R); };
    var vals = [F.effr, up ? up.v : F.effr, up ? up.v - 0.25 : F.effr]; rows.forEach(function (r) { vals.push(r.rate); if (r.prev !== null) vals.push(r.prev); if (r.wk !== null) vals.push(r.wk); if (r.kal !== null) vals.push(r.kal); });
    var lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals), pad = Math.max(0.08, (hi - lo) * 0.15); lo -= pad; hi += pad;
    var Y = function (v) { return T + (hi - v) / (hi - lo) * (H - T - B); };
    var line = function (key, start) { var P = [[X(t0), Y(start)]]; rows.forEach(function (r) { if (r[key] !== null) P.push([X(parseD(r.d).getTime()), Y(r[key])]); }); return P; };
    var Pn = line("rate", F.effr), Pp = Fp ? line("prev", Fp.effr) : null, Pw = Fw ? line("wk", Fw.effr) : null;
    var g = "";
    for (var k = 0; k <= 4; k++) { var v = lo + (hi - lo) * k / 4; g += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(v).toFixed(1) + '" y2="' + Y(v).toFixed(1) + '" stroke="#1f1d17"/><text x="' + (L - 6) + '" y="' + (Y(v) + 4).toFixed(1) + '" class="tax" text-anchor="end">' + fmt(v, 2) + "</text>"; }
    if (up) g += '<rect x="' + L + '" y="' + Y(up.v).toFixed(1) + '" width="' + (W - L - R) + '" height="' + (Y(up.v - 0.25) - Y(up.v)).toFixed(1) + '" fill="rgba(141,136,120,.10)"/><text x="' + (W - R - 4) + '" y="' + (Y(up.v) - 4).toFixed(1) + '" class="tax" text-anchor="end">fourchette actuelle ' + fmt(up.v - 0.25, 2) + "–" + fmt(up.v, 2) + " %</text>";
    var area = frSmooth(Pn) + "L" + Pn[Pn.length - 1][0].toFixed(1) + " " + (H - B) + "L" + Pn[0][0].toFixed(1) + " " + (H - B) + "Z";
    var dots = rows.map(function (r, i) {
      var x = X(parseD(r.d).getTime()), y = Y(r.rate), lab = (r.cum >= 0 ? "+" : "−") + Math.round(Math.abs(r.cum)) + " pb";
      /* les deux issues les plus probables de la réunion, toujours affichées en % */
      var iss = [["H", r.pu, "#3ddc97"], ["M", r.ph, "#c9c3b3"], ["B", r.pd, "#ff5c4f"]].sort(function (a, b) { return b[1] - a[1]; });
      return '<g class="frm" data-fri="' + i + '"><line x1="' + x.toFixed(1) + '" x2="' + x.toFixed(1) + '" y1="' + (y + 6).toFixed(1) + '" y2="' + (H - B) + '" stroke="#2a2822" stroke-dasharray="2 3"/>' +
        (r.kal !== null ? '<rect x="' + (x - 4).toFixed(1) + '" y="' + (Y(r.kal) - 4).toFixed(1) + '" width="8" height="8" transform="rotate(45 ' + x.toFixed(1) + " " + Y(r.kal).toFixed(1) + ')" fill="#4da3ff"/>' : "") +
        '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="5" fill="#14130f" stroke="#f2b01e" stroke-width="2.2"/>' +
        '<text x="' + x.toFixed(1) + '" y="' + (y - 24).toFixed(1) + '" class="tax frl" text-anchor="middle">' + fmt(r.rate, 2) + " %</text>" +
        '<text x="' + x.toFixed(1) + '" y="' + (y - 11).toFixed(1) + '" class="tax" text-anchor="middle" style="fill:' + (r.cum > 0 ? "#3ddc97" : r.cum < 0 ? "#ff8a7f" : "#c9c3b3") + '">' + lab + "</text>" +
        '<text x="' + x.toFixed(1) + '" y="' + (H - B + 15) + '" class="tax" text-anchor="middle">' + parseD(r.d).toLocaleDateString("fr-FR", { month: "short", year: "2-digit" }) + "</text>" +
        iss.slice(0, 2).map(function (q, j) { return '<text x="' + x.toFixed(1) + '" y="' + (H - B + 30 + j * 13) + '" class="tax" text-anchor="middle" style="fill:' + q[2] + (j ? ";opacity:.75" : ";font-weight:700") + '">' + q[0] + " " + Math.round(q[1] * 100) + " %</text>"; }).join("") + "</g>";
    }).join("");
    var svg = '<svg class="frsvg" data-frsvg="1" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Trajectoire anticipée du taux de la Fed"><defs><linearGradient id="frg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f2b01e" stop-opacity=".28"/><stop offset="1" stop-color="#f2b01e" stop-opacity="0"/></linearGradient></defs>' + g +
      '<path d="' + area + '" fill="url(#frg)"/>' + (Pw ? '<path d="' + frSmooth(Pw) + '" fill="none" stroke="#5f5a4c" stroke-width="1.4" stroke-dasharray="2 4"/>' : "") + (Pp ? '<path d="' + frSmooth(Pp) + '" fill="none" stroke="#a8a294" stroke-width="1.6" stroke-dasharray="6 4"/>' : "") +
      '<path d="' + frSmooth(Pn) + '" fill="none" stroke="#f2b01e" stroke-width="2.8" stroke-linecap="round" class="frline"/>' + '<circle cx="' + Pn[0][0].toFixed(1) + '" cy="' + Pn[0][1].toFixed(1) + '" r="4" fill="#f2b01e"/><text x="' + (Pn[0][0] + 6).toFixed(1) + '" y="' + (Pn[0][1] + 16).toFixed(1) + '" class="tax">aujourd\'hui ' + fmt(F.effr, 2) + " %</text>" + dots + '<g class="frtip"></g></svg>';
    var lg = '<div class="lg"><span><i style="background:#f2b01e"></i>aujourd\'hui (' + (F.asof ? kinTimeStr(F.asof) : "") + ")</span>" + (Fp ? '<span><i class="d" style="border-color:#a8a294"></i>veille (' + shortD(dPrev) + ")</span>" : "") + (Fw ? '<span><i class="d" style="border-color:#5f5a4c"></i>il y a 1 semaine (' + shortD(dWk) + ")</span>" : "") + (rows.some(function (r) { return r.kal !== null; }) ? '<span><i style="background:#4da3ff;transform:rotate(45deg);width:8px;height:8px"></i>Kalshi (médiane, marché de prédiction)</span>' : "") + "</div>";
    /* résumé du repricing */
    var nx = rows[0], far = rows.filter(function (r) { return r.d1 !== null; }).pop(), farW = rows.filter(function (r) { return r.w1 !== null; }).pop();
    var bp = function (v) { return (v >= 0 ? "+" : "−") + fmt(Math.abs(v), 1) + " pb"; };
    var tone = function (v) { return v > 1.5 ? "plus de hausses (dollar soutenu, or sous pression en général)" : v < -1.5 ? "moins de hausses (dollar freiné, or soutenu en général)" : "peu de changement"; };
    var C = AUTO && AUTO.curves && AUTO.curves.us, h2 = C && C.hist2, h10 = C && C.hist10, ch2 = h2 && h2.length > 1 ? (h2[h2.length - 1][1] - h2[h2.length - 2][1]) * 100 : null, ch10 = h10 && h10.length > 1 ? (h10[h10.length - 1][1] - h10[h10.length - 2][1]) * 100 : null;
    var q2 = LIVE.q.US2Y, q10 = LIVE.q.US10Y; if (q2 && liveFresh(q2) && q2.p) ch2 = (q2.v - q2.p) * 100; if (q10 && liveFresh(q10) && q10.p) ch10 = (q10.v - q10.p) * 100;
    var sum = '<div class="frsum"><div><small>Prochaine réunion · ' + parseD(nx.d).toLocaleDateString("fr-FR", { day: "numeric", month: "long" }) + '</small><b><span class="up">Hausse ' + Math.round(nx.pu * 100) + ' %</span> · Maintien ' + Math.round(nx.ph * 100) + ' % · <span class="down">Baisse ' + Math.round(nx.pd * 100) + " %</span></b><span>Variation attendue : " + bp(nx.cum) + "</span></div>" +
      "<div><small>Repricing depuis la veille</small><b class=\"num " + (far && far.d1 > 0 ? "up" : far && far.d1 < 0 ? "down" : "") + '">' + (far ? bp(far.d1) : "–") + "</b><span>" + (far ? "d'ici " + parseD(far.d).toLocaleDateString("fr-FR", { month: "long", year: "numeric" }) + " : " + tone(far.d1) : "historique en cours de constitution") + "</span></div>" +
      "<div><small>Repricing sur 1 semaine</small><b class=\"num " + (farW && farW.w1 > 0 ? "up" : farW && farW.w1 < 0 ? "down" : "") + '">' + (farW ? bp(farW.w1) : "–") + "</b><span>" + (farW ? tone(farW.w1) : "historique en cours de constitution") + "</span></div>" +
      "<div><small>Courbe des taux US (jour)</small><b class=\"num\">2 ans " + (C && C.now ? fmt(C.now.v[4], 2) + " %" : "–") + "</b><span>" + (ch2 !== null ? "2 ans " + bp(ch2) : "") + (ch10 !== null ? " · 10 ans " + bp(ch10) : "") + (ch2 !== null && far && far.d1 !== null ? " · " + (Math.sign(ch2) === Math.sign(far.d1) ? "le 2 ans confirme le repricing" : "le 2 ans ne confirme pas") : "") + "</span></div></div>";
    var tbl = '<div class="tbl"><table class="frtbl"><thead><tr><th>Réunion</th><th class="r">Taux implicite</th><th class="r" title="Variation attendue depuis aujourd\'hui">Cumul</th><th class="r">Hausse</th><th class="r">Maintien</th><th class="r">Baisse</th><th class="r" title="Changement du taux attendu depuis la veille">Repricing 1 j</th><th class="r" title="Changement depuis il y a une semaine">1 sem.</th><th class="r">Kalshi</th></tr></thead><tbody>' + rows.map(function (r, i) {
      var P = function (v, c) { return '<td class="r num"><span class="frp' + (c ? " " + c : "") + '" style="--p:' + Math.round(v * 100) + '%">' + Math.round(v * 100) + " %</span></td>"; };
      return '<tr data-det="fw:' + r.d + '"><td><b>' + parseD(r.d).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "2-digit" }) + "</b>" + (r.t ? " <small>(provisoire)</small>" : "") + '</td><td class="r num">' + fmt(r.rate, 3) + ' %</td><td class="r num ' + (r.cum > 0 ? "up" : r.cum < 0 ? "down" : "") + '">' + bp(r.cum) + "</td>" + P(r.pu, "u") + P(r.ph, "") + P(r.pd, "d") +
        '<td class="r num ' + (r.d1 > 0.5 ? "up" : r.d1 < -0.5 ? "down" : "") + '">' + (r.d1 === null ? "–" : bp(r.d1)) + '</td><td class="r num ' + (r.w1 > 0.5 ? "up" : r.w1 < -0.5 ? "down" : "") + '">' + (r.w1 === null ? "–" : bp(r.w1)) + '</td><td class="r num" style="color:#4da3ff">' + (r.kal === null ? "–" : fmt(r.kal, 2) + " %") + "</td></tr>";
    }).join("") + "</tbody></table></div>";
    /* le repricing dans le temps, à côté du taux à 2 ans */
    var hz = rows[Math.min(4, rows.length - 1)], hist = [];
    ds.slice(-20).forEach(function (d) { var G = fedWatchCalc(d), r = G && G.res.filter(function (x) { return x.d === hz.d; })[0]; var y2 = h2 && h2.filter(function (q) { return q[0] === d; })[0]; if (r) hist.push([d, r.rate, y2 ? y2[1] : null]); });
    var mini = "";
    if (hist.length > 3) {
      var Wm = W, Hm = narrow ? 190 : 200, Lm = 44, Rm = 44, Tm = 12, Bm = 22, n = hist.length;
      var a = hist.map(function (h) { return h[1]; }), b = hist.map(function (h) { return h[2]; }).filter(function (v) { return v !== null; });
      var ylo = Math.min.apply(null, a) - 0.03, yhi = Math.max.apply(null, a) + 0.03, blo = b.length ? Math.min.apply(null, b) - 0.03 : 0, bhi = b.length ? Math.max.apply(null, b) + 0.03 : 1;
      var Xm = function (i) { return Lm + i / (n - 1) * (Wm - Lm - Rm); }, Ya = function (v) { return Tm + (yhi - v) / (yhi - ylo) * (Hm - Tm - Bm); }, Yb = function (v) { return Tm + (bhi - v) / (bhi - blo) * (Hm - Tm - Bm); };
      var pa = frSmooth(hist.map(function (h, i) { return [Xm(i), Ya(h[1])]; })), pbP = hist.map(function (h, i) { return h[2] === null ? null : [Xm(i), Yb(h[2])]; }).filter(Boolean);
      mini = '<div class="frmini"><h4>Taux attendu pour ' + parseD(hz.d).toLocaleDateString("fr-FR", { month: "long", year: "numeric" }) + " et taux US à 2 ans, " + n + " dernières séances</h4>" +
        '<svg viewBox="0 0 ' + Wm + " " + Hm + '" role="img" aria-label="Repricing de la Fed et taux à 2 ans">' +
        [0, 1, 2].map(function (k) { var v = ylo + (yhi - ylo) * k / 2, w = blo + (bhi - blo) * k / 2; return '<line x1="' + Lm + '" x2="' + (Wm - Rm) + '" y1="' + Ya(v).toFixed(1) + '" y2="' + Ya(v).toFixed(1) + '" stroke="#1f1d17"/><text x="' + (Lm - 5) + '" y="' + (Ya(v) + 4).toFixed(1) + '" class="tax" text-anchor="end" style="fill:#f2b01e">' + fmt(v, 2) + '</text><text x="' + (Wm - Rm + 5) + '" y="' + (Yb(w) + 4).toFixed(1) + '" class="tax" style="fill:#4da3ff">' + fmt(w, 2) + "</text>"; }).join("") +
        '<path d="' + pa + '" fill="none" stroke="#f2b01e" stroke-width="2.4"/>' + (pbP.length > 1 ? '<path d="' + frSmooth(pbP) + '" fill="none" stroke="#4da3ff" stroke-width="1.8"/>' : "") +
        '<text x="' + Lm + '" y="' + (Hm - 6) + '" class="tax">' + shortD(hist[0][0]) + '</text><text x="' + (Wm - Rm) + '" y="' + (Hm - 6) + '" class="tax" text-anchor="end">' + shortD(hist[n - 1][0]) + "</text></svg>" +
        '<div class="lg"><span><i style="background:#f2b01e"></i>taux Fed attendu (méthode CME, échelle de gauche)</span><span><i style="background:#4da3ff"></i>taux US 2 ans (Trésor, échelle de droite)</span></div></div>';
    }
    FR_LAST = { rows: rows, X: X, Y: Y, W: W, H: H, F: F };
    return sum + svg + lg + tbl + mini +
      '<p class="hint">Courbe = taux des fonds fédéraux attendu après chaque réunion, calculé avec la méthode CME FedWatch à partir des contrats à terme fed funds (CBOT, via Yahoo, différé). Au-dessus de chaque point : taux attendu en % et variation totale depuis aujourd\'hui ; en bas : les deux issues les plus probables de la réunion en % (H = hausse, M = maintien, B = baisse). Repricing = combien le marché a changé d\'avis depuis la veille ou une semaine (en points de base, 100 pb = 1 %). Dates 2027 en partie provisoires. Ce ne sont pas des prévisions de la Fed.</p>';
  }
  document.addEventListener("pointermove", function (e) {
    var sv = e.target.closest && e.target.closest("[data-frsvg]"); if (!sv || !FR_LAST) return;
    var m = sv.getScreenCTM(); if (!m) return; var pt = sv.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; var q = pt.matrixTransform(m.inverse());
    var best = null; FR_LAST.rows.forEach(function (r, i) { var x = FR_LAST.X(parseD(r.d).getTime()); if (!best || Math.abs(x - q.x) < Math.abs(best.x - q.x)) best = { i: i, x: x, r: r }; });
    if (!best) return; var r = best.r, bp = function (v) { return v === null ? "–" : (v >= 0 ? "+" : "−") + fmt(Math.abs(v), 1) + " pb"; };
    var lines = [parseD(r.d).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }), "Taux attendu " + fmt(r.rate, 3) + " % (" + bp(r.cum) + ")", "Hausse " + Math.round(r.pu * 100) + " % · maintien " + Math.round(r.ph * 100) + " % · baisse " + Math.round(r.pd * 100) + " %", "Repricing : 1 j " + bp(r.d1) + " · 1 sem. " + bp(r.w1)];
    var bw = Math.max.apply(null, lines.map(function (l) { return l.length; })) * 6.2 + 16, bh = lines.length * 15 + 10, bx = Math.max(4, best.x + 12 + bw > FR_LAST.W - 10 ? best.x - 12 - bw : best.x + 12), by = 8;
    sv.querySelector(".frtip").innerHTML = '<line x1="' + best.x.toFixed(1) + '" x2="' + best.x.toFixed(1) + '" y1="20" y2="' + (FR_LAST.H - 46) + '" stroke="#f2b01e" stroke-dasharray="3 3"/><rect x="' + bx.toFixed(1) + '" y="' + by + '" width="' + bw.toFixed(1) + '" height="' + bh + '" rx="6" fill="#14130f" stroke="#f2b01e"/>' + lines.map(function (l, k) { return '<text x="' + (bx + 8).toFixed(1) + '" y="' + (by + 17 + k * 15) + '" class="tax" style="fill:' + (k ? "#ece8dc" : "#f2b01e") + '">' + esc(l) + "</text>"; }).join("");
  });
  /* ---------- Fil de news en direct dans le navigateur (6 nov. 2026) ----------
     Sources lues directement par le navigateur (CORS ouvert, vérifié depuis le site le 6 nov. 2026) :
     FinancialJuice (RSS), CNBC (2 flux RSS), MarketWatch (bulletins), investingLive (via rss2json, toutes les 5 min). */
  var LN = { items: [], at: 0, ok: {}, t0: Date.now(), il: 0 };
  /* FinancialJuice retiré de la lecture directe (28 nov. 2026) : appelé toutes les 60 s par chaque appareil, il répond
     429 « Too Many Requests » sans en-tête CORS, donc « Failed to fetch » dans le navigateur. Le robot le lit sans
     problème (40 flashs par passage, champ flash de macro.json) : le site utilise cette copie. */
  var LN_SRC = [
    ["CNBC Monde", "https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=100727362", "marchés"],
    ["CNBC Finance", "https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=10000664", "marchés"],
    ["MarketWatch", "https://feeds.content.dowjones.io/public/rss/mw_bulletins", "marchés"]
  ];
  var LN_URG = /\b(breaking|urgent|flash|alert|surprise[sd]?|unexpected(ly)?|shock|plunge[sd]?|soar(s|ed)?|surge[sd]?|crash(es|ed)?|tumble[sd]?|rate (cut|hike)|cuts? rates?|hikes? rates?|FOMC|Powell|Lagarde|Ueda|Bailey|intervention|non-?farm|payrolls|CPI|inflation|GDP|war|missile|attack|sanction\w*|tariff\w*)\b/i;
  var LN_AST = [["USD", /\b(dollar|USD|Fed|FOMC|Powell|Treasur\w*|U\.?S\.? (CPI|GDP|jobs|payrolls|yields?))\b/i], ["EUR", /\b(euro|EUR|ECB|Lagarde|eurozone|euro area|German\w*|Bund)\b/i], ["GBP", /\b(sterling|pound|GBP|BoE|Bank of England|Bailey|U\.?K\.?|Brit\w*|gilts?)\b/i], ["JPY", /\b(yen|JPY|BoJ|Bank of Japan|Ueda|Japan\w*|JGBs?)\b/i], ["CHF", /\b(franc|CHF|SNB|Swiss)\b/i], ["AUD", /\b(aussie|AUD|RBA|Australi\w*)\b/i], ["CAD", /\b(loonie|CAD|BoC|Bank of Canada|Canad\w*)\b/i], ["NZD", /\b(kiwi|NZD|RBNZ|New Zealand)\b/i], ["XAU", /\b(gold|XAU|bullion)\b/i]];
  function lnTag(t) { return LN_AST.filter(function (a) { return a[1].test(t); }).map(function (a) { return a[0]; }); }
  function lnParse(xml, src, k) {
    var d = new DOMParser().parseFromString(xml, "text/xml");
    return Array.prototype.slice.call(d.querySelectorAll("item"), 0, 40).map(function (i) {
      var g = function (n) { var e = i.querySelector(n); return e ? e.textContent.trim() : ""; };
      var t = g("title").replace(/^FinancialJuice:\s*/i, ""), ts = Date.parse(g("pubDate"));
      var dx = g("description").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim().slice(0, 600);
      if (dx === t || /^FinancialJuice/i.test(dx)) dx = "";
      return t && !isNaN(ts) ? { t: t, x: dx, l: g("link"), ts: new Date(ts).toISOString().slice(0, 16) + "Z", d: new Date(ts).toISOString().slice(0, 10), src: src, k: k, u: LN_URG.test(t), a: lnTag(t), live: 1 } : null;
    }).filter(function (x) { return x && newsRelevant(x); });
  }
  function lnGet(u, ms) { var c = typeof AbortController === "function" ? new AbortController() : null, tm = setTimeout(function () { if (c) c.abort(); }, ms || 9000); return fetch(u, c ? { signal: c.signal, cache: "no-store" } : { cache: "no-store" }).then(function (r) { clearTimeout(tm); if (!r.ok) throw new Error("http " + r.status); return r.text(); }); }
  function pollNews() {
    if (document.hidden) return;
    LN.wait = LN.wait || {};
    var jobs = LN_SRC.map(function (s) {
      if (LN.wait[s[0]] && Date.now() < LN.wait[s[0]]) return Promise.resolve(LN.cache && LN.cache[s[0]] || null);
      return lnGet(s[1]).then(function (x) { LN.ok[s[0]] = 1; LN.wait[s[0]] = 0; var L = lnParse(x, s[0], s[2]); LN.cache = LN.cache || {}; LN.cache[s[0]] = L; return L; }).catch(function () { LN.ok[s[0]] = 0; LN.wait[s[0]] = Date.now() + 5 * 6e4; return LN.cache && LN.cache[s[0]] || null; });
    });
    if (Date.now() - LN.il > 5 * 6e4) {
      LN.il = Date.now();
      jobs.push(lnGet("https://api.rss2json.com/v1/api.json?rss_url=" + encodeURIComponent("https://investinglive.com/feed/news")).then(function (x) {
        var j = JSON.parse(x); LN.ok.investingLive = 1;
        LN.full = LN.full || {}; (j.items || []).forEach(function (i) { if (i.link && i.content) LN.full[i.link] = i.content; });
        LN.ilItems = (j.items || []).map(function (i) { var ts = Date.parse(String(i.pubDate).replace(" ", "T") + "Z"); return isNaN(ts) ? null : { t: i.title, x: String(i.description || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 600), l: i.link, ts: new Date(ts).toISOString().slice(0, 16) + "Z", d: new Date(ts).toISOString().slice(0, 10), src: "investingLive", k: "marchés", u: LN_URG.test(i.title), a: lnTag(i.title), live: 1 }; }).filter(Boolean);
        return null;
      }).catch(function () { LN.ok.investingLive = 0; return null; }));
    }
    Promise.all(jobs).then(function (all) {
      var seen = {}, out = [];
      all.concat([LN.ilItems || []]).forEach(function (L) { (L || []).forEach(function (x) { var key = x.t.toLowerCase().replace(/\W+/g, " ").trim().slice(0, 70); if (!seen[key]) { seen[key] = 1; out.push(x); } }); });
      if (!out.length && LN.items.length) return;
      out.sort(function (a, b) { return Date.parse(b.ts) - Date.parse(a.ts); });
      LN.items = out.slice(0, 150); LN.at = Date.now();
      renderTicker(); renderDashBlock("flash"); renderDashBlock("recap"); renderDashBlock("wlive"); renderDashBlock("essentiel"); renderDashBlock("articles"); renderDashBlock("fj"); renderDashBlock("jour");
    });
  }
  function allNews() { /* fil direct + fil du robot, sans doublon, du plus récent au plus ancien */
    var seen = {}, out = [];
    LN.items.concat((AUTO && AUTO.flash) || []).forEach(function (x) { if (/^FinancialJuice:\s*/i.test(x.t)) x.t = x.t.replace(/^FinancialJuice:\s*/i, ""); var key = String(x.t).toLowerCase().replace(/\W+/g, " ").trim().slice(0, 70); if (!seen[key]) { seen[key] = 1; out.push(x); } });
    return out.sort(function (a, b) { return (flashTime(b) || 0) - (flashTime(a) || 0); });
  }
  function lnNew(x) { var t = flashTime(x); return x.live && t > LN.t0 - 10 * 6e4 && Date.now() - t < 20 * 6e4; }
  function renderTicker() {
    var el = $("nTicker"); if (!el) return;
    var L = allNews().filter(function (x) { return Date.now() - flashTime(x) < 36 * 36e5; }).slice(0, 18);
    if (!L.length) { el.hidden = true; return; }
    var src = Object.keys(LN.ok).filter(function (k) { return LN.ok[k]; }).length;
    var row = L.map(function (x) { var t = new Date(flashTime(x)); return '<a href="' + esc(x.l) + '" target="_blank" rel="noopener" class="' + (x.u ? "u" : "") + '"><time>' + t.toLocaleTimeString("fr-FR", { timeZone: KIN, hour: "2-digit", minute: "2-digit" }) + "</time>" + (lnNew(x) ? "<em>nouveau</em>" : "") + esc(x.t) + "<small>" + esc(x.src) + "</small></a>"; }).join("");
    el.hidden = false;
    el.innerHTML = '<span class="ntlab"><i></i>' + (src ? "News en direct" : "News (robot)") + '</span><div class="ntvp"><div class="ntrow">' + row + '<span aria-hidden="true" class="ntdup">' + row.replace(/<a /g, '<a tabindex="-1" ') + "</span></div></div>";
    el.title = src ? "Lu par votre navigateur toutes les 60 s (" + Object.keys(LN.ok).filter(function (k) { return LN.ok[k]; }).join(", ") + ")" : "Fil du robot (environ toutes les 12 min)";
  }

  /* ---------- Récap de chaque session (6 nov. 2026) ---------- */
  var RC_S = [["Asie", 22, 7], ["Europe", 7, 13], ["New York", 13, 21]];
  var RC_A = [["gold", "Or", "XAU=", 1], ["dxy", "Dollar (DXY)", ".DXY", 1], ["EURUSD", "EUR/USD", "EUR=", 1], ["GBPUSD", "GBP/USD", "GBP=", 1], ["USDJPY", "USD/JPY", "JPY=", 1], ["AUDUSD", "AUD/USD", "AUD=", 1], ["nq", "Nasdaq 100", "@ND.1", 1], ["es", "S&P 500", "@SP.1", 1], ["oil", "Pétrole WTI", "@CL.1", 1], ["btc", "Bitcoin", "BTC.CM=", 1], ["us10", "Taux US 10 ans", "US10Y", 0]];
  var rcSel = -1;
  function rcWindows() { /* les 5 dernières sessions (hors week-end), de la plus récente à la plus ancienne */
    var out = [], d = new Date(); d.setUTCMinutes(0, 0, 0);
    for (var k = 0; k < 96 * 2 && out.length < 5; k++) {
      var t = new Date(d.getTime() - k * 36e5), h = t.getUTCHours();
      RC_S.forEach(function (s) {
        if (h !== s[1]) return;
        var a = t.getTime(), b = a + ((s[2] - s[1] + 24) % 24) * 36e5, wd = new Date(a + 4 * 36e5).getUTCDay();
        if (wd === 0 || wd === 6) return; /* séance du samedi ou du dimanche : marché fermé */
        if (out.some(function (o) { return o.a === a; })) return;
        out.push({ n: s[0], a: a, b: b, on: Date.now() < b });
      });
    }
    return out.sort(function (x, y) { return y.a - x.a; });
  }
  function rcAt(key, t) { /* dernière cotation horaire terminée à l'instant t */
    var s = AUTO && AUTO.intraday && AUTO.intraday[key] && AUTO.intraday[key].c; if (!s) return null;
    var v = null; for (var i = 0; i < s.length; i++) { var tt = Date.parse(s[i][0]) + 36e5; if (tt <= t + 6e4) v = s[i][1]; else break; } return v;
  }
  function rcMoves(w) {
    return RC_A.map(function (a) {
      var v0 = rcAt(a[0], w.a), v1 = rcAt(a[0], w.b), lq = LIVE.q[a[2]];
      if (w.on && lq && liveFresh(lq)) v1 = lq.v;
      if (v0 === null || v1 === null) return null;
      return { k: a[0], n: a[1], v: v1, ch: a[3] ? (v1 / v0 - 1) * 100 : (v1 - v0) * 100, pct: a[3] };
    }).filter(Boolean);
  }
  function rcCur(w) {
    var P = { EUR: ["EURUSD", 1], GBP: ["GBPUSD", 1], AUD: ["AUDUSD", 1], NZD: ["NZDUSD", 1], JPY: ["USDJPY", -1], CHF: ["USDCHF", -1], CAD: ["USDCAD", -1] }, vs = { USD: 0 };
    for (var c in P) { var a = rcAt(P[c][0], w.a), b = rcAt(P[c][0], w.b); if (a === null || b === null) return null; vs[c] = P[c][1] * (b / a - 1) * 100; }
    var m = 0; Object.keys(vs).forEach(function (k) { m += vs[k] / 8; });
    return Object.keys(vs).map(function (k) { return [k, vs[k] - m]; }).sort(function (x, y) { return y[1] - x[1]; });
  }
  function rcPath(key, w) { /* cotations de fin d'heure dans la session : [[fin, valeur]], la première = départ */
    var s = AUTO && AUTO.intraday && AUTO.intraday[key] && AUTO.intraday[key].c; if (!s) return null;
    var v0 = rcAt(key, w.a); if (v0 === null) return null;
    var out = [[w.a, v0]];
    s.forEach(function (r) { var te = Date.parse(r[0]) + 36e5; if (te > w.a && te <= w.b + 6e4) out.push([te, r[1]]); });
    return out.length > 1 ? out : null;
  }
  var RC_COL = { USD: "#3ddc97", EUR: "#4da3ff", GBP: "#c77dff", JPY: "#f4f1e8", CHF: "#ff6fa5", AUD: "#f2b01e", CAD: "#ff7a45", NZD: "#22d3dd" };
  function rcStrength(w) { /* force cumulée de chaque devise heure par heure depuis le début de la session */
    var P = { EUR: ["EURUSD", 1], GBP: ["GBPUSD", 1], AUD: ["AUDUSD", 1], NZD: ["NZDUSD", 1], JPY: ["USDJPY", -1], CHF: ["USDCHF", -1], CAD: ["USDCAD", -1] }, S = {};
    for (var c in P) { var p = rcPath(P[c][0], w); if (!p) return null; S[c] = p; }
    var T = S.EUR.map(function (x) { return x[0]; }).filter(function (t) { return Object.keys(S).every(function (c) { return S[c].some(function (x) { return x[0] === t; }); }); });
    if (T.length < 2) return null;
    var val = function (c, t) { var r = S[c].filter(function (x) { return x[0] === t; })[0]; return r[1]; };
    var L = {}; TA_CUR.forEach(function (c) { L[c] = []; });
    T.forEach(function (t) {
      var vs = { USD: 0 }; for (var c in P) vs[c] = P[c][1] * (val(c, t) / val(c, T[0]) - 1) * 100;
      var m = 0; TA_CUR.forEach(function (c) { m += vs[c] / 8; }); TA_CUR.forEach(function (c) { L[c].push(vs[c] - m); });
    });
    return { t: T, L: L };
  }
  function rcStrSvg(ST) {
    var W = 640, H = 210, pl = 6, pr = 84, top = 10, bot = 20, n = ST.t.length, all = [];
    TA_CUR.forEach(function (c) { all = all.concat(ST.L[c]); });
    var mx = Math.max(0.05, Math.max.apply(null, all.map(Math.abs))) * 1.1, X = function (i) { return pl + i / (n - 1) * (W - pl - pr); }, Y = function (v) { return top + (mx - v) / (2 * mx) * (H - top - bot); };
    var ends = TA_CUR.map(function (c) { return [c, ST.L[c][n - 1]]; }).sort(function (a, b) { return b[1] - a[1]; }), lab = [], lastY = -99;
    ends.forEach(function (e) { var y = Math.max(Y(e[1]), lastY + 12); lastY = y; lab.push([e[0], y, e[1]]); });
    var hm = function (t) { return new Date(t).toLocaleTimeString("fr-FR", { timeZone: KIN, hour: "2-digit", minute: "2-digit" }); };
    return '<svg class="rcstr" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Force des devises pendant la session">' +
      '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + Y(0) + '" y2="' + Y(0) + '" stroke="#2a2822" stroke-dasharray="3 3"/>' +
      TA_CUR.map(function (c) { return '<polyline fill="none" stroke="' + RC_COL[c] + '" stroke-width="' + (c === ends[0][0] || c === ends[7][0] ? 2.4 : 1.3) + '" opacity="' + (c === ends[0][0] || c === ends[7][0] ? 1 : 0.55) + '" points="' + ST.L[c].map(function (v, i) { return X(i).toFixed(1) + "," + Y(v).toFixed(1); }).join(" ") + '"/>'; }).join("") +
      lab.map(function (l) { return '<text x="' + (W - pr + 6) + '" y="' + (l[1] + 4).toFixed(1) + '" class="tax" style="fill:' + RC_COL[l[0]] + ';font-weight:700">' + l[0] + " " + (l[2] >= 0 ? "+" : "−") + fmt(Math.abs(l[2]), 2) + "</text>"; }).join("") +
      '<text x="' + pl + '" y="' + (H - 4) + '" class="tax">' + hm(ST.t[0]) + '</text><text x="' + (W - pr) + '" y="' + (H - 4) + '" class="tax" text-anchor="end">' + hm(ST.t[n - 1]) + "</text></svg>";
  }
  function rcSpark(p, up) {
    var W = 120, H = 34, v = p.map(function (x) { return x[1]; }), mn = Math.min.apply(null, v), mx = Math.max.apply(null, v), n = v.length;
    return '<svg class="rcsp" viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="none" aria-hidden="true"><polyline fill="none" stroke="' + (up ? "#3ddc97" : "#ff5c4f") + '" stroke-width="1.6" vector-effect="non-scaling-stroke" points="' + v.map(function (y, i) { return (i / (n - 1) * W).toFixed(1) + "," + (3 + (mx - y) / ((mx - mn) || 1) * (H - 6)).toFixed(1); }).join(" ") + '"/></svg>';
  }
  function rcHtml() {
    var W = rcWindows(); if (!W.length) return '<p class="hint">Pas de session récente.</p>';
    var i = rcSel >= 0 && rcSel < W.length ? rcSel : 0, w = W[i];
    var day = function (t) { return new Date(t).toLocaleDateString("fr-FR", { timeZone: KIN, weekday: "long", day: "numeric", month: "long" }); }, hm = function (t) { return new Date(t).toLocaleTimeString("fr-FR", { timeZone: KIN, hour: "2-digit", minute: "2-digit" }); };
    var tabs = '<div class="rctabs" role="tablist" aria-label="Session">' + W.map(function (x, j) { return '<button type="button" role="tab" data-rcs="' + j + '" aria-selected="' + (j === i) + '" class="rctab' + (j === i ? " on" : "") + '"><b>' + x.n + "</b><small>" + new Date(x.a + 4 * 36e5).toLocaleDateString("fr-FR", { timeZone: KIN, weekday: "short", day: "numeric" }) + (x.on ? " · en cours" : "") + "</small></button>"; }).join("") + "</div>";
    var M = RC_A.map(function (a) { var p = rcPath(a[0], w); if (!p) return null; var lq = LIVE.q[a[2]]; if (w.on && lq && liveFresh(lq)) p.push([Date.now(), lq.v]); var v0 = p[0][1], v1 = p[p.length - 1][1], vals = p.map(function (x) { return x[1]; }); return { k: a[0], n: a[1], p: p, ch: a[3] ? (v1 / v0 - 1) * 100 : (v1 - v0) * 100, pct: a[3], hi: Math.max.apply(null, vals), lo: Math.min.apply(null, vals), v: v1 }; }).filter(Boolean);
    var get = function (k) { return M.filter(function (m) { return m.k === k; })[0]; };
    var ST = rcStrength(w), C = ST ? TA_CUR.map(function (c) { return [c, ST.L[c][ST.L[c].length - 1]]; }).sort(function (a, b) { return b[1] - a[1]; }) : null;
    var E = ((AUTO && AUTO.calendar && AUTO.calendar.events) || []).filter(function (e) { var t = Date.parse(e.d); return t >= w.a && t < w.b && (e.i === "High" || e.i === "Medium"); }).sort(function (a, b) { return Date.parse(a.d) - Date.parse(b.d); });
    var tone = function (e) { var a = cfNum(e.a), f = cfNum(e.f || e.p); return a === null || f === null || a === f ? 0 : ((a > f) !== INV_RX.test(e.t)) ? 1 : -1; };
    var N = allNews().filter(function (x) { var t = flashTime(x); return x.ts && t >= w.a && t < Math.min(w.b, Date.now() + 6e4); });
    /* le plus gros mouvement horaire du dollar et de l'or, et ce qui tombait à ce moment-là */
    var spike = function (m) { if (!m || m.p.length < 3) return null; var best = null; for (var j = 1; j < m.p.length; j++) { var d = m.pct ? (m.p[j][1] / m.p[j - 1][1] - 1) * 100 : (m.p[j][1] - m.p[j - 1][1]) * 100; if (!best || Math.abs(d) > Math.abs(best.d)) best = { d: d, t: m.p[j][0] }; } return best; };
    var near = function (t) { /* annonce publiée dans l'heure de la bougie (dollar d'abord), sinon news urgente de la même heure sur le dollar ou l'or */
      var sc = function (e) { return (e.c === "USD" ? 4 : 0) + (e.i === "High" ? 2 : 0) + Date.parse(e.d) / 1e13; };
      var ev = E.filter(function (e) { var x = Date.parse(e.d); return e.a && (e.f || e.p) && cfNum(e.a) !== null && x <= t && x >= t - 65 * 6e4; }).sort(function (a, b) { return sc(b) - sc(a); })[0];
      if (ev) return "juste après " + esc(ev.c) + " " + esc(ev.t) + " (" + esc(ev.a) + (ev.f ? " contre " + esc(ev.f) + " prévu" : "") + ")";
      var nw = N.filter(function (x) { var y = flashTime(x); return x.u && y <= t && y >= t - 65 * 6e4 && (x.a || []).some(function (a) { return a === "USD" || a === "XAU"; }); })[0];
      return nw ? "même heure que cette news : « " + esc(nw.t) + " »" : ""; };
    var dx = get("dxy"), g = get("gold"), nq = get("nq"), oil = get("oil"), us = get("us10");
    var pts = [];
    if (dx) { var sd = spike(dx); pts.push("<b>Dollar " + (Math.abs(dx.ch) < 0.05 ? "stable" : dx.ch > 0 ? "en hausse" : "en baisse") + "</b> (DXY " + pct(dx.ch) + ")" + (sd && Math.abs(sd.d) >= 0.08 ? ", plus fort mouvement vers " + hm(sd.t - 36e5) + " – " + hm(sd.t) + " (" + pct(sd.d) + ")" + (near(sd.t) ? " " + near(sd.t) : "") : "") + "."); }
    if (g) { var sg = spike(g); pts.push("<b>Or " + pct(g.ch) + "</b>, entre " + fmtN(g.lo, 1) + " et " + fmtN(g.hi, 1) + " $ (écart de " + fmtN(g.hi - g.lo, 1) + " $)" + (sg && Math.abs(sg.d) >= 0.25 ? " ; plus forte bougie horaire " + pct(sg.d) + " à " + hm(sg.t) + (near(sg.t) ? ", " + near(sg.t) : "") : "") + "."); }
    if (C) pts.push("<b>Devise la plus forte : " + C[0][0] + "</b> (" + (C[0][1] >= 0 ? "+" : "−") + fmt(Math.abs(C[0][1]), 2) + " %), <b>la plus faible : " + C[7][0] + "</b> (" + (C[7][1] >= 0 ? "+" : "−") + fmt(Math.abs(C[7][1]), 2) + " %). L'écart le plus large de la session était donc " + C[0][0] + "/" + C[7][0] + ".");
    if (nq || us || oil) pts.push([nq ? "Nasdaq " + pct(nq.ch) : "", us ? "taux US 10 ans " + (us.ch >= 0 ? "+" : "−") + fmt(Math.abs(us.ch), 1) + " pb" : "", oil ? "pétrole " + pct(oil.ch) : ""].filter(Boolean).join(", ").replace(/^./, function (c) { return c.toUpperCase(); }) + ".");
    var sur = E.filter(function (e) { return e.a && tone(e); }), up = sur.filter(function (e) { return tone(e) > 0; }).length;
    if (E.length) pts.push(E.length + " annonce" + (E.length > 1 ? "s" : "") + " importante" + (E.length > 1 ? "s" : "") + (sur.length ? " : " + up + " meilleure" + (up > 1 ? "s" : "") + " que prévu, " + (sur.length - up) + " moins bonne" + (sur.length - up > 1 ? "s" : "") : "") + ".");
    var riskOn = (nq ? (nq.ch > 0.2 ? 1 : nq.ch < -0.2 ? -1 : 0) : 0) + (C ? (["AUD", "NZD", "CAD"].indexOf(C[0][0]) >= 0 ? 1 : ["JPY", "CHF", "USD"].indexOf(C[0][0]) >= 0 ? -1 : 0) : 0);
    var mood = riskOn >= 1 ? ["Appétit pour le risque", "on"] : riskOn <= -1 ? ["Recherche de sécurité", "off"] : ["Ambiance mitigée", "mix"];
    var head = '<div class="rchead"><div><h3>Session ' + (w.n === "Asie" ? "asiatique" : w.n === "Europe" ? "européenne" : "de New York") + "</h3><span>" + day(w.a + 4 * 36e5).replace(/^./, function (c) { return c.toUpperCase(); }) + " · " + hm(w.a) + " – " + hm(w.b) + " (Kinshasa)</span></div>" +
      '<div class="rcchips"><span class="rcst ' + (w.on ? "on" : "") + '">' + (w.on ? "● En cours" : "Terminée") + '</span><span class="rcmood ' + mood[1] + '">' + mood[0] + "</span></div></div>";
    var key = pts.length ? '<div class="rckey"><h4>Ce qu\'il faut retenir</h4><ul>' + pts.map(function (p) { return "<li>" + p + "</li>"; }).join("") + "</ul></div>" : '<p class="hint">Cotations horaires pas encore disponibles pour cette session.</p>';
    var grid = M.length ? '<div class="rcgrid">' + M.map(function (m) { return '<div class="rccell"><div><small>' + m.n + '</small><b class="num ' + cls(m.ch) + '">' + (m.pct ? pct(m.ch) : (m.ch >= 0 ? "+" : "−") + fmt(Math.abs(m.ch), 1) + " pb") + "</b></div>" + rcSpark(m.p, m.ch >= 0) + "</div>"; }).join("") + "</div>" : "";
    var str = ST ? '<div class="rcbox"><h4>Force des 8 devises pendant la session</h4>' + rcStrSvg(ST) + "</div>" : "";
    /* moments clés : annonces, news urgentes, grosses bougies, dans l'ordre */
    var mom = [];
    E.forEach(function (e) { var tn = tone(e); mom.push({ t: Date.parse(e.d), k: "ann", h: '<i class="imp ' + (e.i === "High" ? "hi" : "md") + '"></i><b>' + esc(e.c) + "</b> " + esc(e.t) + (e.a ? ' : <b class="num ' + (tn > 0 ? "up" : tn < 0 ? "down" : "") + '">' + esc(e.a) + "</b>" + (e.f ? " <small>prévu " + esc(e.f) + "</small>" : e.p ? " <small>préc. " + esc(e.p) + "</small>" : "") : " <small>(pas encore publié)</small>") }); });
    N.filter(function (x) { return x.u; }).slice(0, 8).forEach(function (x) { mom.push({ t: flashTime(x), k: "news", h: '<a href="' + esc(x.l) + '" target="_blank" rel="noopener">' + esc(x.t) + "</a> <small>" + esc(x.src) + "</small>" }); });
    [dx, g].forEach(function (m) { var sp = spike(m); if (sp && Math.abs(sp.d) >= (m.k === "gold" ? 0.3 : 0.12)) mom.push({ t: sp.t, k: "move", h: "<b>" + m.n + "</b> : plus forte bougie horaire de la session, " + '<b class="num ' + cls(sp.d) + '">' + pct(sp.d) + "</b>" }); });
    mom.sort(function (a, b) { return a.t - b.t; });
    var tl = '<div class="rcbox"><h4>Moments clés</h4>' + (mom.length ? '<ol class="rctl">' + mom.map(function (m) { return '<li class="' + m.k + '"><time>' + hm(m.t) + "</time><span>" + m.h + "</span></li>"; }).join("") + "</ol>" : '<p class="hint">Rien de marquant : pas d\'annonce importante ni de news urgente.</p>') + "</div>";
    var more = N.filter(function (x) { return !x.u; }).slice(0, 12);
    var nw = more.length ? '<details class="rcmore"><summary>Toutes les news de la session (' + N.length + ")</summary>" + '<ul class="flash">' + more.map(function (x) { return '<li><span class="ft num">' + hm(flashTime(x)) + '</span><a href="' + esc(x.l) + '" target="_blank" rel="noopener">' + esc(x.t) + '</a><span class="fs">' + esc(x.src) + "</span></li>"; }).join("") + "</ul></details>" : "";
    return tabs + '<div class="rcrep">' + head + key + grid + '<div class="rccols">' + str + tl + "</div>" + nw + "</div>" +
      '<p class="hint">Rapport calculé automatiquement à partir des cotations horaires (Yahoo Finance, différé)' + (w.on ? " et des cours en direct CNBC" : "") + ", du calendrier économique et des fils d'actualité. Sessions à l'heure de Kinshasa : Asie 23 h – 8 h, Europe 8 h – 14 h, New York 14 h – 22 h. Force d'une devise = sa variation contre la moyenne des 8. Faits, pas des conseils.</p>";
  }

  /* ---------- Carte du monde en direct (6 nov. 2026) ---------- */
  var WL = [
    { c: "USD", n: "États-Unis", iso: "USA", fx: [".DXY", 1], ix: [".SPX", "S&P 500"], y: "US10Y", rx: /\b(U\.?S\.?|United States|America\w*|Fed|Powell|Trump|Washington|Wall Street|Treasur\w*)\b/i },
    { c: "EUR", n: "Zone euro", iso: "EMU", fx: ["EUR=", 1], ix: [".GDAXI", "DAX"], y: "DE10Y-DE", rx: /\b(euro\w*|ECB|Lagarde|German\w*|France|French|Ital\w*|Spain|Spanish)\b/i },
    { c: "GBP", n: "Royaume-Uni", iso: "GBR", fx: ["GBP=", 1], ix: [".FTSE", "FTSE 100"], y: "GB10Y-GB", rx: /\b(U\.?K\.?|Brit\w*|England|BoE|Bailey|sterling|pound|gilts?|London)\b/i },
    { c: "JPY", n: "Japon", iso: "JPN", fx: ["JPY=", -1], ix: [".N225", "Nikkei 225"], y: "JP10Y-JP", rx: /\b(Japan\w*|BoJ|Ueda|yen|Tokyo|Nikkei)\b/i },
    { c: "CHF", n: "Suisse", iso: "CHE", fx: ["CHF=", -1], ix: [".SSMI", "SMI"], y: "CH10Y-CH", rx: /\b(Swiss|Switzerland|SNB|franc)\b/i },
    { c: "AUD", n: "Australie", iso: "AUS", fx: ["AUD=", 1], ix: [".AXJO", "ASX 200"], y: "AU10Y-AU", rx: /\b(Australi\w*|RBA|aussie)\b/i },
    { c: "CAD", n: "Canada", iso: "CAN", fx: ["CAD=", -1], ix: [".GSPTSE", "TSX"], y: "CA10Y-CA", rx: /\b(Canad\w*|BoC|loonie|Ottawa)\b/i },
    { c: "NZD", n: "Nouvelle-Zélande", iso: "NZL", fx: ["NZD=", 1], ix: [".NZ50", "NZX 50"], y: "NZ10Y-NZ", rx: /\b(New Zealand|RBNZ|kiwi)\b/i }
  ];
  var WL_MODE = [["fx", "Devise aujourd'hui"], ["ix", "Bourse aujourd'hui"], ["y", "Taux 10 ans"], ["cpi", "Inflation"], ["rate", "Taux directeur"]];
  var wlMode = "fx", wlSel = "USD";
  try { var wls = JSON.parse(localStorage.getItem("mf-wl") || "null"); if (wls) { wlMode = wls.m || wlMode; wlSel = wls.s || wlSel; } } catch (e) { /* stockage indisponible */ }
  var WL_D = { ".DXY": "dxy", "EUR=": "eur", "GBP=": "gbp", "JPY=": "jpy", "CHF=": "chf", "AUD=": "aud", "CAD=": "cad", "NZD=": "nzd", ".SPX": "es", ".GDAXI": "dax", ".N225": "nikkei", "US10Y": "us10" };
  function wlQ(sym) {
    var q = LIVE.q[sym], dk = WL_D[sym], D = dk && AUTO && AUTO.daily && AUTO.daily[dk] && AUTO.daily[dk].c;
    /* marché fermé (CNBC renvoie souvent une variation nulle) : variation de la dernière séance d'après les clôtures du robot */
    if ((!q || q.p === null || q.p === undefined || (!liveFresh(q) && Math.abs(q.v - q.p) < 1e-12)) && D && D.length > 1) {
      var a = D[D.length - 2][1], b = D[D.length - 1][1], v = q ? q.v : b;
      return { v: v, ch: sym === "US10Y" ? (b - a) : (b - a), pc: (b / a - 1) * 100, fresh: false, t: q ? q.t : null, seance: D[D.length - 1][0] };
    }
    if (!q || q.p === null || q.p === undefined) return null; return { v: q.v, ch: q.v - q.p, pc: (q.v / q.p - 1) * 100, fresh: liveFresh(q), t: q.t };
  }
  function wlRow(x) {
    var f = wlQ(x.fx[0]), i = wlQ(x.ix[0]), y = wlQ(x.y), cpi = g8Now(x.c, "cpi"), rate = g8Now(x.c, "rate"), gdp = g8Now(x.c, "gdp"), un = g8Now(x.c, "unemp");
    return { x: x, fx: f ? f.pc * x.fx[1] : null, fxv: f, ix: i ? i.pc : null, ixv: i, y: y ? y.ch * 100 : null, yv: y, cpi: cpi, rate: rate, gdp: gdp, un: un };
  }
  function wlVal(r, m) { return m === "cpi" ? (r.cpi ? r.cpi.v : null) : m === "rate" ? (r.rate ? r.rate.v : null) : r[m]; }
  function wlHtml() {
    var R = WL.map(wlRow), sel = R.filter(function (r) { return r.x.c === wlSel; })[0] || R[0];
    var vals = R.map(function (r) { return wlVal(r, wlMode); }).filter(function (v) { return v !== null; }), mx = Math.max.apply(null, vals.map(Math.abs).concat([0.0001])), lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
    var lvl = wlMode === "cpi" || wlMode === "rate";
    var col = function (v) { if (v === null) return "#2a2822"; if (lvl) { var t = hi > lo ? (v - lo) / (hi - lo) : 0.5; return "hsl(" + (38 - t * 38).toFixed(0) + ",85%," + (28 + t * 24).toFixed(0) + "%)"; } var a = Math.min(1, Math.abs(v) / mx); return v >= 0 ? "rgba(61,220,151," + (0.22 + a * 0.7).toFixed(2) + ")" : "rgba(255,92,79," + (0.22 + a * 0.7).toFixed(2) + ")"; };
    var fmtV = function (r, m) { var v = wlVal(r, m); if (v === null) return "–"; return m === "y" ? (v >= 0 ? "+" : "−") + fmt(Math.abs(v), 1) + " pb" : lvl ? fmt(v, 2) + " %" : pct(v); };
    var seg = '<div class="seg" role="group" aria-label="Couleur de la carte">' + WL_MODE.map(function (m) { return '<button type="button" data-wlm="' + m[0] + '" aria-pressed="' + (wlMode === m[0]) + '">' + m[1] + "</button>"; }).join("") + "</div>";
    var map = "";
    if (typeof WMAP !== "undefined" && WMAP && WMAP.c) {
      var by = {}; R.forEach(function (r) { by[r.x.iso] = r; });
      map = '<svg class="wlmap" viewBox="0 30 ' + WMAP.w + " " + (WMAP.h - 60) + '" role="img" aria-label="Carte du monde en direct">' + WMAP.c.map(function (p) {
        var r = by[p[0]] || (EZ.indexOf(p[0]) >= 0 ? by.EMU : null), on = r && r.x.c === sel.x.c;
        return '<path d="' + p[2] + '" fill="' + (r ? col(wlVal(r, wlMode)) : "#1d1c18") + '" stroke="' + (on ? "#f2b01e" : "#0b0b0c") + '" stroke-width="' + (on ? 1.6 : 0.4) + '"' + (r ? ' data-wlc="' + r.x.c + '" class="wlc"' : "") + "><title>" + esc(p[1]) + (r ? " : " + fmtV(r, wlMode) : "") + "</title></path>";
      }).join("") + "</svg>";
    } else map = '<p class="hint">Carte en chargement…</p>';
    /* fiche du pays choisi */
    var s = sel, nx = nextEvents(40).filter(function (e) { return e.c === s.x.c && e.i === "High"; })[0], co = AUTO && AUTO.cot && AUTO.cot[s.x.c === "USD" ? "DXY" : s.x.c];
    var news = allNews().filter(function (n) { return s.x.rx.test(n.t) || (n.a && n.a.indexOf(s.x.c) >= 0); }).slice(0, 5);
    var line = function (k, v, cl, sub) { return '<div class="wlk"><small>' + k + '</small><b class="num ' + (cl || "") + '">' + v + "</b>" + (sub ? "<span>" + sub + "</span>" : "") + "</div>"; };
    var fq = s.fxv, iq = s.ixv, yq = s.yv;
    var card = '<div class="wlcard"><h3>' + s.x.n + " <small>" + s.x.c + "</small></h3>" + '<div class="wlgrid">' +
      line(s.x.c === "USD" ? "Dollar (DXY)" : s.x.c + " contre dollar", fq ? pct(s.fx) : "–", fq ? cls(s.fx) : "", fq ? (fq.fresh ? "en direct" : fq.seance ? "séance du " + shortD(fq.seance) : "dernier cours") + " · " + fmtN(fq.v, s.x.c === "JPY" ? 2 : 4) : "") +
      line(s.x.ix[1], iq ? pct(s.ix) : "–", iq ? cls(s.ix) : "", iq ? fmtN(iq.v, 0) + (iq.fresh ? " · en direct" : " · clôture") : "non disponible") +
      line("Taux à 10 ans", yq ? fmt(yq.v, 2) + " %" : "–", yq ? (s.y >= 0 ? "down" : "up") : "", yq ? (s.y >= 0 ? "+" : "−") + fmt(Math.abs(s.y), 1) + " pb aujourd'hui" : "non disponible") +
      line("Taux directeur", s.rate ? fmt(s.rate.v, 2) + " %" : "–", "", s.rate ? s.rate.d : "") +
      line("Inflation", s.cpi ? fmt(s.cpi.v, 1) + " %" : "–", "", s.cpi ? s.cpi.d : "") +
      line("Croissance", s.gdp ? fmt(s.gdp.v, 1) + " %" : "–", "", s.gdp ? s.gdp.d + " · annuel" : "") +
      line("Chômage", s.un ? fmt(s.un.v, 1) + " %" : "–", "", s.un ? s.un.d : "") +
      line("COT (fonds)", co ? (co.net >= 0 ? "+" : "−") + Math.abs(co.net).toLocaleString("fr-FR") : "–", co ? cls(co.net) : "", co ? (co.pctl !== undefined ? "centile 3 ans : " + co.pctl : "") + " · " + shortD(co.date) : "") +
      "</div>" + (nx ? '<p class="wlnx">Prochaine annonce forte : <b>' + esc(nx.t) + "</b>, " + new Date(nx.d).toLocaleString("fr-FR", { timeZone: KIN, weekday: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) + ' (<span class="num" data-cd="' + Date.parse(nx.d) + '">' + cd(Date.parse(nx.d) - Date.now()) + "</span>)</p>" : "") +
      (news.length ? '<ul class="flash wlnews">' + news.map(function (n) { return '<li class="' + (n.u ? "urg" : "") + '"><span class="ft num">' + new Date(flashTime(n)).toLocaleString("fr-FR", { timeZone: KIN, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) + '</span><a href="' + esc(n.l) + '" target="_blank" rel="noopener">' + esc(n.t) + '</a><span class="fs">' + esc(n.src) + "</span></li>"; }).join("") + "</ul>" : '<p class="hint">Pas de news récente sur ce pays.</p>') + "</div>";
    var tbl = '<div class="tbl"><table class="mini wltbl"><thead><tr><th>Pays</th><th>Devise</th><th>Bourse</th><th>10 ans</th><th>Taux dir.</th><th>Inflation</th></tr></thead><tbody>' + R.map(function (r) { return '<tr data-wlc="' + r.x.c + '"' + (r.x.c === sel.x.c ? ' class="on"' : "") + "><td><b>" + r.x.c + "</b> " + r.x.n + '</td><td class="num ' + (r.fx === null ? "" : cls(r.fx)) + '">' + fmtV(r, "fx") + '</td><td class="num ' + (r.ix === null ? "" : cls(r.ix)) + '">' + fmtV(r, "ix") + '</td><td class="num">' + (r.yv ? fmt(r.yv.v, 2) + " %" : "–") + '</td><td class="num">' + fmtV(r, "rate") + '</td><td class="num">' + fmtV(r, "cpi") + "</td></tr>"; }).join("") + "</tbody></table></div>";
    var hot = AUTO && AUTO.geo && AUTO.geo.alerts && AUTO.geo.alerts.length ? '<p class="hint">Alertes géopolitiques : ' + AUTO.geo.alerts.slice(0, 3).map(function (a) { return esc(a[2]); }).join(" · ") + ' (<a href="#/geo">Géopolitique</a>).</p>' : "";
    return seg + '<div class="wlwrap"><div class="wlmapbox">' + map + "</div>" + card + "</div>" + tbl + hot +
      '<p class="hint">Touchez un pays (carte ou tableau) pour sa fiche. Devise, bourse et taux à 10 ans : variation depuis la clôture précédente, cotations CNBC relues toutes les 60 s ; marché fermé : variation de la dernière séance (différé possible, « – » si la cotation n\'est pas disponible). Taux directeurs (BRI et banques centrales), inflation, croissance et chômage : dernier chiffre publié, avec sa date. News : fil en direct et robot.</p>';
  }
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-wlm],[data-wlc],[data-rcs]"); if (!t) return;
    if (t.dataset.rcs) { rcSel = +t.dataset.rcs; renderDashBlock("recap"); return; }
    if (t.dataset.wlm) wlMode = t.dataset.wlm; else wlSel = t.dataset.wlc;
    try { localStorage.setItem("mf-wl", JSON.stringify({ m: wlMode, s: wlSel })); } catch (x) { /* stockage indisponible */ }
    renderDashBlock("wlive");
  });

  /* ---------- Réponse au toucher : effet d'appui sur tous les boutons, tuiles et lignes cliquables ---------- */
  var UACT = 0;
  document.addEventListener("pointerdown", function (e) {
    UACT = Date.now();
    var b = e.target.closest && e.target.closest("button, .g8chip, .kw, .chip"); /* jamais sur les liens du menu : on ne touche pas à leur mise en page */
    if (!b || b.id === "trBtn" || (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches)) return;
    var r = b.getBoundingClientRect(), s = document.createElement("span"), d = Math.max(r.width, r.height) * 1.4;
    s.className = "rip"; s.style.width = s.style.height = d + "px"; s.style.left = (e.clientX - r.left - d / 2) + "px"; s.style.top = (e.clientY - r.top - d / 2) + "px";
    if (getComputedStyle(b).position === "static") b.style.position = "relative";
    b.classList.add("ripb"); b.appendChild(s); setTimeout(function () { if (s.parentNode) s.parentNode.removeChild(s); }, 600);
  }, { passive: true });
  /* ---------- Lecteur intégré : un clic sur une news, une analyse ou une vidéo s'ouvre DANS le terminal (6 nov. 2026) ----------
     Les sites d'information interdisent leur affichage dans une autre page : le lecteur montre donc le titre, la source,
     l'heure, le résumé publié dans le flux, la traduction en français, et un bouton pour ouvrir l'article complet si on le veut. */
  var RD_TR = {};
  function rdIndex() {
    var m = {}, add = function (x, kind) { if (x && x.l && !m[x.l]) m[x.l] = { t: x.t, l: x.l, u: x.u, src: x.src || x.bank || "", ts: x.ts, d: x.d, x: x.x || "", a: x.a || [], kind: kind, bank: x.bank, v: x.v, asset: x.asset, rev: x.rev, alt: x.alt, alts: x.alts }; };
    /* prévisions des banques relevées dans la presse (lien Google Actualités + adresse réelle trouvée par le robot) */
    ((AUTO && AUTO.consensus_auto) || []).forEach(function (c) { var src = (String(c.t).match(/ - ([^-]+)$/) || [])[1] || "presse"; add({ t: String(c.t).replace(/ - [^-]+$/, ""), l: c.l, u: c.u, src: src.trim(), d: c.d, x: "", a: c.asset === "gold" ? ["XAU", "USD"] : c.asset === "eurusd" ? ["EUR", "USD"] : ["USD"], bank: c.bank, v: c.v, asset: c.asset, rev: c.rev }, "prévision"); });
    allNews().forEach(function (x) { add(x, "news"); });
    ((AUTO && AUTO.analyses) || []).forEach(function (x) { add(x, "analyse"); });
    ((AUTO && AUTO.news) || []).forEach(function (x) { add(x, "banque"); });
    var cbn = AUTO && AUTO.cb_news; if (cbn && !Array.isArray(cbn)) cbn = [].concat.apply([], Object.keys(cbn).map(function (k) { return Array.isArray(cbn[k]) ? cbn[k] : []; }));
    (Array.isArray(cbn) ? cbn : []).forEach(function (x) { add(x, "banque"); });
    ((AUTO && AUTO.videos) || []).forEach(function (v) { if (v.id) add({ t: v.t, l: "https://www.youtube.com/watch?v=" + v.id, src: v.ch, d: v.d }, "vidéo"); });
    return m;
  }
  function rdTr(txt) { /* traduction automatique en français (service Google gratuit, sans clé) ; repli : texte original */
    if (!txt) return Promise.resolve("");
    if (RD_TR[txt]) return Promise.resolve(RD_TR[txt]);
    return lnGet("https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=fr&dt=t&q=" + encodeURIComponent(txt.slice(0, 1800)), 8000).then(function (r) {
      var j = JSON.parse(r), out = (j[0] || []).map(function (p) { return p[0]; }).join("");
      if (!out) throw new Error("vide"); RD_TR[txt] = out; return out;
    });
  }
  function rdYt(u) { var m = String(u).match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([\w-]{11})/); return m ? m[1] : null; }
  /* ---------- Articles : lu / non lu, « à lire », médias / banques, et l'essentiel du jour (8 nov. 2026) ---------- */
  var ART = { f: "all", unread: false, star: {}, read: {} };
  try { ART.read = JSON.parse(localStorage.getItem("mf-read") || "{}") || {}; ART.star = JSON.parse(localStorage.getItem("mf-star") || "{}") || {}; } catch (e) { /* stockage indisponible */ }
  function artSave() { try { var k = Object.keys(ART.read); if (k.length > 3000) k.slice(0, k.length - 2500).forEach(function (x) { delete ART.read[x]; }); localStorage.setItem("mf-read", JSON.stringify(ART.read)); localStorage.setItem("mf-star", JSON.stringify(ART.star)); } catch (e) { /* stockage indisponible */ } }
  function artList() {
    var seen = {}, out = [];
    var add = function (x, kind) { if (!x || !x.l || seen[x.l]) return; seen[x.l] = 1; out.push({ t: x.t, l: x.l, x: x.x || "", src: x.src || x.bank || "", ts: x.ts || (x.d ? x.d + "T12:00Z" : null), a: x.a || [], u: x.u, kind: kind }); };
    ((AUTO && AUTO.analyses) || []).forEach(function (x) { add(x, "bank"); });
    ((AUTO && AUTO.news) || []).forEach(function (x) { add(x, "bank"); });
    allNews().forEach(function (x) { add(x, x.k === "trader" ? "trader" : "media"); });
    return out.filter(function (x) { return x.ts; }).sort(function (a, b) { return Date.parse(b.ts) - Date.parse(a.ts); });
  }
  var ESS_CAT = [["Banques centrales et macro des 8 économies", /\b(Fed|FOMC|Powell|ECB|Lagarde|BoE|Bailey|BoJ|Ueda|SNB|RBA|BoC|RBNZ|CPI|inflation|payrolls?|jobs|GDP|PMI|retail sales|unemployment|rate (hike|cut)|central bank)\b/i],
    ["Géopolitique", /\b(war|missile|attack|strike|military|Iran|Israel|Russia|Ukraine|Houthi|Yemen|Saudi|China|Taiwan|sanction\w*|tariff\w*|ceasefire|nuclear)\b/i],
    ["Marchés : or, dollar, actions, pétrole", /\b(gold|dollar|yen|euro|sterling|stocks?|Nasdaq|S&P|Dow|oil|crude|OPEC|yields?|Treasur\w*|bitcoin)\b/i]];
  function artScore(x) { return (x.u ? 3 : 0) + (x.kind === "bank" ? 2 : x.kind === "trader" ? 1 : 0) + (x.x ? 1 : 0) + (x.a ? x.a.length * 0.5 : 0); }
  function essHtml() {
    var day = Date.now() - 24 * 36e5, L = artList().filter(function (x) { return Date.parse(x.ts) >= day; }), used = {};
    var groups = ESS_CAT.map(function (c) {
      var g = L.filter(function (x) { return !used[x.l] && c[1].test(x.t + " " + x.x); }).sort(function (a, b) { return artScore(b) - artScore(a) || Date.parse(b.ts) - Date.parse(a.ts); }).slice(0, 4);
      g.forEach(function (x) { used[x.l] = 1; }); return [c[0], g];
    });
    if (!groups.some(function (g) { return g[1].length; })) return '<p class="hint">Rien de marquant ces dernières 24 heures.</p>';
    return '<div class="essg">' + groups.map(function (g) {
      return '<div class="essc"><h4>' + g[0] + " <small>" + g[1].length + "</small></h4>" + (g[1].length ? '<ul class="flash">' + g[1].map(artLi).join("") + "</ul>" : '<p class="hint">Rien de majeur.</p>') + "</div>";
    }).join("") + '</div><p class="hint">Sélection automatique des 24 dernières heures : les news urgentes, les notes de banques et les articles avec résumé passent en premier.</p>';
  }
  /* ---------- Fil FinancialJuice seul, rapport du jour (ING, investingLive) et projections des banques (8 nov. 2026) ---------- */
  function fjHtml() {
    var L = allNews().filter(function (x) { return /financialjuice/i.test(x.src || "") || /financialjuice\.com/.test(x.l || ""); }).sort(function (a, b) { return (flashTime(b) || 0) - (flashTime(a) || 0); }).slice(0, 40);
    if (!L.length) return '<p class="hint">Le fil FinancialJuice arrive au prochain passage du robot (relevé côté serveur, environ toutes les 12 minutes en semaine).</p>';
    var now = Date.now();
    return '<ul class="flash fjlist">' + L.map(function (x) { var t = flashTime(x), age = (now - t) / 6e4, when = isNaN(t) ? "" : new Date(t).toLocaleTimeString("fr-FR", { timeZone: KIN, hour: "2-digit", minute: "2-digit" });
      return '<li class="' + (x.u ? "urg " : "") + (age < 30 ? "fjnew" : "") + '"><span class="ft num">' + when + "</span>" + '<a href="' + esc(x.l) + '" target="_blank" rel="noopener">' + esc(String(x.t).replace(/^FinancialJuice:\s*/i, "")) + "</a>" + (x.a && x.a.length ? '<span class="fs">' + x.a.join(" ") + "</span>" : "") + "</li>"; }).join("") + '</ul><p class="hint">Titres courts publiés par FinancialJuice (flash de marché), relus toutes les 60 secondes. En rouge : urgent ; surligné : moins de 30 minutes.</p>';
  }
  function jourCol(title, L, empty) {
    return '<div class="essc"><h4>' + title + " <small>" + L.length + "</small></h4>" + (L.length ? '<ul class="flash">' + L.map(artLi).join("") + "</ul>" : '<p class="hint">' + empty + "</p>") + "</div>";
  }
  function jourHtml() {
    var A = artList(), lim = Date.now() - 48 * 36e5;
    var ing = A.filter(function (x) { return /^ING\b/.test(x.src) && Date.parse(x.ts) >= lim - 48 * 36e5; });
    ing.sort(function (a, b) { var d = function (x) { return /FX Daily|Rates Spark|Commodities Feed|Asia Morning Bites|Key Events/i.test(x.t) ? 1 : 0; }; return d(b) - d(a) || Date.parse(b.ts) - Date.parse(a.ts); });
    var il = A.filter(function (x) { return /investingLive/i.test(x.src) && Date.parse(x.ts) >= lim; });
    var ilA = il.filter(function (x) { return /analys|forecast|outlook|technical|levels?|preview|review|wrap|recap|what to watch|chart|support|resistance|trade idea/i.test(x.t); });
    var ilL = (ilA.length >= 4 ? ilA : il).slice(0, 10);
    var C = (AUTO && AUTO.consensus_auto) || [], last = {};
    C.filter(function (c) { return typeof c.v === "number" && ageDays(c.d) <= 60; }).forEach(function (c) { var k = c.bank + "|" + c.asset; if (!last[k] || last[k].d < c.d) last[k] = c; });
    var P = Object.keys(last).map(function (k) { return last[k]; }).sort(function (a, b) { return a.d < b.d ? 1 : -1; }).slice(0, 12);
    var AS = { gold: "Or", eurusd: "EUR/USD", dxy: "Dollar (DXY)", ecb: "Taux BCE", fed: "Taux Fed", brii: "Or (BRI)", usdjpy: "USD/JPY", gbpusd: "GBP/USD" };
    var proj = '<div class="essc"><h4>Projections des banques <small>' + P.length + "</small></h4>" + (P.length ? '<table class="gtbl jproj"><tbody>' + P.map(function (c) {
      var dec = c.asset === "gold" ? 0 : c.asset === "eurusd" || c.asset === "gbpusd" ? 2 : 2;
      return "<tr><td><b>" + esc(c.bank) + "</b><small>" + esc(AS[c.asset] || c.asset) + "</small></td><td class=\"num\"><b>" + fmtN(c.v, dec) + (c.asset === "ecb" || c.asset === "fed" ? " %" : "") + "</b>" + (c.rev ? '<small class="' + (/hausse|relev/i.test(c.rev) ? "up" : /baisse|abaiss/i.test(c.rev) ? "down" : "") + '">' + esc(c.rev) + "</small>" : "") + '</td><td><a href="' + esc(c.u || c.l) + '" target="_blank" rel="noopener">' + esc(String(c.t).replace(/ - [^-]+$/, "").slice(0, 80)) + "</a><small>" + shortD(c.d) + "</small></td></tr>";
    }).join("") + "</tbody></table>" : '<p class="hint">Aucune prévision de banque relevée ces 60 derniers jours.</p>') + "</div>";
    return '<div class="essg jour">' + jourCol("Rapport du jour ING (FX Daily, Rates Spark…)", ing.slice(0, 8), "Pas encore de note ING ces deux derniers jours.") + jourCol("investingLive : analyses du jour", ilL, "Pas encore d'analyse investingLive aujourd'hui.") + proj + '</div><p class="hint">Touchez un titre : la note s\'ouvre en entier dans le terminal. Projections : chiffres publiés par les banques et relevés automatiquement dans la presse, avec l\'article source.</p>';
  }
  function artLi(x) {
    var t = new Date(Date.parse(x.ts)), rd = ART.read[x.l], st = ART.star[x.l];
    return '<li class="' + (x.u ? "urg " : "") + (rd ? "artrd" : "artnew") + '"><span class="ft num">' + t.toLocaleString("fr-FR", { timeZone: KIN, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) + "</span>" +
      '<a href="' + esc(x.l) + '" target="_blank" rel="noopener" data-artl="' + esc(x.l) + '">' + esc(x.t) + "</a>" + (x.x ? '<p class="fx">' + esc(x.x.length > 200 ? x.x.slice(0, 197).replace(/\s+\S*$/, "") + "…" : x.x) + "</p>" : "") +
      '<span class="fs">' + esc(x.src) + (x.kind === "bank" ? ' · <b class="artbk">Banque</b>' : x.kind === "trader" ? ' · <b class="artbk">Traders</b>' : "") + (x.a && x.a.length ? " · " + x.a.join(" ") : "") + (rd ? "" : ' · <b class="artnw">Non lu</b>') + '</span><button type="button" class="artst' + (st ? " on" : "") + '" data-artst="' + esc(x.l) + '" aria-pressed="' + !!st + '" title="' + (st ? "Retirer de « à lire »" : "Garder pour plus tard") + '">' + (st ? "★" : "☆") + "</button></li>";
  }
  function artsHtml() {
    var L = artList(), n = L.length, nu = L.filter(function (x) { return !ART.read[x.l]; }).length, ns = L.filter(function (x) { return ART.star[x.l]; }).length;
    var F = L.filter(function (x) { return (ART.f === "all" || (ART.f === "bank" ? x.kind === "bank" : ART.f === "star" ? ART.star[x.l] : ART.f === "trader" ? x.kind === "trader" : x.kind === "media")) && (!ART.unread || !ART.read[x.l]); });
    var seg = '<div class="cfhead"><div class="seg" role="group" aria-label="Type">' + [["all", "Tout"], ["trader", "Traders"], ["media", "Médias"], ["bank", "Banques"], ["star", "À lire (" + ns + ")"]].map(function (b) { return '<button type="button" data-artf="' + b[0] + '" aria-pressed="' + (ART.f === b[0]) + '">' + b[1] + "</button>"; }).join("") + "</div>" +
      '<button type="button" class="chip" data-artu="1" aria-pressed="' + ART.unread + '">Masquer les lus</button><button type="button" class="chip" data-artall="1">Tout marquer comme lu</button></div>';
    var days = {}, html = "";
    F.slice(0, 60).forEach(function (x) { var d = new Date(Date.parse(x.ts)).toLocaleDateString("fr-FR", { timeZone: KIN, weekday: "long", day: "numeric", month: "long" }); (days[d] = days[d] || []).push(x); });
    Object.keys(days).forEach(function (d) { html += '<h4 class="artday">' + d.replace(/^./, function (c) { return c.toUpperCase(); }) + '</h4><ul class="flash">' + days[d].map(artLi).join("") + "</ul>"; });
    return '<p class="hint" style="margin-top:0">' + n + " articles · <b>" + nu + " non lus</b> · " + ns + " à lire plus tard</p>" + seg + (html || '<p class="hint">Aucun article pour ce filtre.</p>') +
      '<p class="hint">Touchez un titre : l\'article s\'ouvre dans le terminal et passe en « lu ». L\'étoile le garde dans « À lire ». Mémorisé sur cet appareil.</p>';
  }
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-artf],[data-artu],[data-artall],[data-artst]"); if (t) {
      if (t.dataset.artf) ART.f = t.dataset.artf; else if (t.dataset.artu) ART.unread = !ART.unread;
      else if (t.dataset.artall) artList().forEach(function (x) { ART.read[x.l] = 1; });
      else { if (ART.star[t.dataset.artst]) delete ART.star[t.dataset.artst]; else ART.star[t.dataset.artst] = 1; }
      artSave(); renderDashBlock("articles"); renderDashBlock("essentiel"); return;
    }
    var a = e.target.closest && e.target.closest("a[href^='http']");
    if (a && !a.dataset.ext && !a.closest(".rdpan")) { var h = a.getAttribute("href"); if (!ART.read[h]) { ART.read[h] = 1; artSave(); setTimeout(function () { renderDashBlock("articles"); renderDashBlock("essentiel"); }, 50); } }
  }, true);
  /* ---------- Géopolitique en clair (8 nov. 2026) : étape 1.10 du guide, lisible par un débutant ---------- */
  var GC_REG = [
    { n: "Moyen-Orient", c: ["ISR", "PSE", "LBN", "SYR", "IRN", "IRQ", "YEM", "SAU", "ARE", "QAT", "KWT", "OMN", "JOR", "TUR", "EGY", "BHR"], kw: ["iran", "israël", "israel", "gaza", "liban", "hezbollah", "houthi", "yémen", "yemen", "ormuz", "hormuz", "saoudi", "saudi", "riyad", "riyadh", "syrie", "irak", "mer rouge", "red sea"], imp: { or: [1, "monte souvent (refuge)"], usd: [1, "plutôt soutenu"], eur: [-1, "pénalisé si le pétrole monte"] }, canal: "pétrole et gaz, détroits d'Ormuz et de Bab el-Mandeb", st: ["Strait of Hormuz", "Bab el-Mandeb Strait", "Suez Canal"], nrj: "BZ=F" },
    { n: "Europe de l'Est", c: ["UKR", "RUS", "BLR", "POL", "MDA", "GEO", "ARM", "AZE", "ROU", "BGR", "SRB", "HUN", "LTU", "LVA", "EST", "FIN"], kw: ["ukraine", "russie", "russia", "kiev", "kyiv", "moscou", "moscow", "poutine", "putin", "zelensky", "pologne", "poland", "otan", "nato", "biélorussie"], imp: { or: [1, "monte souvent (refuge)"], usd: [1, "plutôt soutenu"], eur: [-1, "pénalisé (guerre aux portes de l'UE, gaz)"] }, canal: "gaz européen, sanctions, défense", st: ["Bosporus Strait", "Kerch Strait"], nrj: "TTF=F" },
    { n: "Asie-Pacifique", c: ["CHN", "TWN", "JPN", "KOR", "PRK", "IND", "PAK", "PHL", "VNM", "AUS", "IDN", "MMR", "AFG", "THA"], kw: ["chine", "china", "taïwan", "taiwan", "pékin", "beijing", "corée", "korea", "japon", "japan", "inde", "india", "pakistan", "mer de chine", "south china sea"], imp: { or: [1, "monte si la tension est forte"], usd: [1, "plutôt soutenu"], eur: [0, "effet indirect"] }, canal: "commerce mondial, semi-conducteurs, détroit de Taïwan", st: ["Taiwan Strait", "Malacca Strait"], nrj: null },
    { n: "Afrique", c: ["SDN", "SSD", "ETH", "SOM", "COD", "NGA", "LBY", "MLI", "NER", "BFA", "KEN", "ZAF", "DZA", "MAR", "TCD", "CAF", "MOZ", "ERI", "DJI"], kw: ["soudan", "sudan", "congo", "rdc", "sahel", "mali", "niger", "libye", "libya", "éthiopie", "ethiopia", "somalie", "somalia", "nigeria"], imp: { or: [0, "effet faible en général"], usd: [0, "effet faible"], eur: [0, "effet faible"] }, canal: "matières premières (or, cuivre, cobalt, cacao), pétrole libyen", st: [], nrj: null },
    { n: "Amériques", c: ["USA", "MEX", "VEN", "COL", "BRA", "ARG", "CAN", "CUB", "HTI", "PER", "ECU", "CHL", "PRY", "GUY"], kw: ["venezuela", "maduro", "mexique", "mexico", "cuba", "haïti", "brésil", "brazil", "colombie", "canada", "washington", "trump"], imp: { or: [1, "monte si les États-Unis sont impliqués"], usd: [0, "dépend du rôle des États-Unis"], eur: [0, "effet indirect"] }, canal: "pétrole (Venezuela), politique américaine, droits de douane", st: ["Panama Canal"], nrj: "CL=F" }
  ];
  var GC_Q = ["Quel est l'événement dominant ?", "Par quel canal touche-t-il les marchés (énergie, commerce, refuge, sanctions) ?", "Des flux physiques sont-ils touchés (pétrole, gaz, fret, détroits) ?", "Le pétrole ou le gaz confirment-ils ?", "Quel marché réagit le plus (or, dollar, euro, actions) ?", "Quelles institutions sont impliquées (ONU, OTAN, G7, OPEP) ?", "Y a-t-il escalade ou désescalade ?", "Qui sont les acteurs clés ?", "Refuge (l'or et le dollar montent ensemble) ou défiance (l'or monte, le dollar baisse) ?", "Quel scénario n'est pas encore pricé, et qu'est-ce qui l'invaliderait ?"];
  var gcAns = {}; try { gcAns = JSON.parse(localStorage.getItem("mf-geoq") || "{}") || {}; } catch (e) { gcAns = {}; }
  function gcRegion(R, G) {
    var C = G.c || {}, TS = G.ts || {}, ser = null;
    R.c.forEach(function (a) { if (TS[a]) { if (!ser) ser = TS[a].slice(); else TS[a].forEach(function (v, i) { ser[i] = (ser[i] || 0) + v; }); } });
    var tr = null; if (ser && ser.length >= 14) { var l7 = ser.slice(-7), p = ser.slice(-30, -7), a = l7.reduce(function (s, x) { return s + x; }, 0) / 7, b = p.reduce(function (s, x) { return s + x; }, 0) / (p.length || 1); tr = b ? (a / b - 1) * 100 : null; }
    var lv = R.c.filter(function (a) { return C[a]; }).map(function (a) { return C[a][0]; }), z = R.c.filter(function (a) { return C[a] && C[a][1] !== null; }).map(function (a) { return C[a][1]; });
    var top = R.c.filter(function (a) { return C[a]; }).sort(function (a, b) { return C[b][3] - C[a][3]; }).slice(0, 2);
    var drop = R.st.map(function (n) { var x = AUTO && AUTO.shipping ? straitStats(n) : null; return x && x.ch !== null ? [shipName(n).fr, x.ch] : null; }).filter(Boolean);
    var flows = drop.filter(function (d) { return d[1] <= -15; });
    var HOT = /attaque|frappe|missile|guerre|war|strike|attack|military|armée|drone|tué|killed|bombard|invasion|offensive|ceasefire|cessez-le-feu|sanction|blocus|blockade|détroit|strait/i;
    var news = allNews().concat(G.news || []).filter(function (n) { return kwHit(n.t, R.kw) && Date.now() - (flashTime(n) || Date.parse((n.d || "") + "T12:00:00Z")) < 3 * 864e5; })
      .sort(function (a, b) { return ((HOT.test(b.t) ? 2 : 0) + (b.u ? 1 : 0)) - ((HOT.test(a.t) ? 2 : 0) + (a.u ? 1 : 0)) || (flashTime(b) || 0) - (flashTime(a) || 0); });
    var mx = lv.length ? Math.max.apply(null, lv) : 0, zmx = z.length ? Math.max.apply(null, z) : null;
    /* intensité : escalade statistique, flux physiques coupés, hausse des incidents, news chaudes (le rang des pays seul ne suffit pas : il y a toujours un premier) */
    var hotN = news.filter(function (n) { return HOT.test(n.t); }).length;
    var inten = flows.length || (zmx !== null && zmx >= 2 && (tr === null || tr > 0)) ? 3 : (tr !== null && tr > 25) || (zmx !== null && zmx >= 1.5) || hotN >= 3 ? 2 : 1;
    var type = /attaque|frappe|missile|guerre|war|strike|attack|military|armée|drone|tué|killed/i.test(news.slice(0, 6).map(function (n) { return n.t; }).join(" ")) ? "conflit armé" : /sanction|tarif|douane|tariff/i.test(news.slice(0, 6).map(function (n) { return n.t; }).join(" ")) ? "sanctions, commerce" : /élection|election|vote|gouvernement|government/i.test(news.slice(0, 6).map(function (n) { return n.t; }).join(" ")) ? "politique, élections" : "tensions";
    return { R: R, tr: tr, inten: inten, type: type, top: top, flows: flows, drop: drop, news: news.slice(0, 3), ser: ser, hotN: hotN };
  }
  function gcHtml() {
    var G = geoData(); if (!G || !G.c) return '<p class="hint">Données géopolitiques en attente du robot.</p>';
    var mk = G.mkt || {}, Rs = GC_REG.map(function (R) { return gcRegion(R, G); });
    /* niveau global */
    var gp = G.gpr && G.gpr.d || [], g7 = gp.slice(-7).map(function (r) { return r[1]; }), all = gp.map(function (r) { return r[1]; }).sort(function (a, b) { return a - b; });
    var gAvg = g7.length ? g7.reduce(function (s, x) { return s + x; }, 0) / g7.length : null, gPct = gAvg !== null && all.length ? Math.round(all.filter(function (x) { return x <= gAvg; }).length / all.length * 100) : null;
    var hi = Rs.filter(function (r) { return r.inten === 3; }), mid = Rs.filter(function (r) { return r.inten === 2; });
    var lvl = hi.length >= 2 || (gPct !== null && gPct >= 85) ? ["ÉLEVÉ", "hi"] : hi.length || mid.length >= 2 || (gPct !== null && gPct >= 60) ? ["MODÉRÉ", "md"] : ["FAIBLE", "lo"];
    var dom = Rs.slice().sort(function (a, b) { return (b.inten + b.hotN * 0.6) - (a.inten + a.hotN * 0.6); })[0];
    var rc = G.react && G.react.d5, rcTxt = rc && rc.code ? { R1: "refuge classique : l'or et le dollar montent ensemble", R2: "défiance envers le dollar : l'or monte, le dollar baisse", R3: "choc d'inflation : pétrole et taux montent", R4: "fuite vers la sécurité : or et obligations montent" }[rc.code] || rc.lecture : rc ? rc.lecture : null;
    var mv = function (k, n) { var m = mk[k]; return m ? '<div class="gcm"><small>' + n + '</small><b class="num ' + cls(m.c5) + '">' + (k === "^TNX" ? (m.c5 >= 0 ? "+" : "−") + Math.abs(m.c5) + " pb" : pct(m.c5)) + "</b><span>1 j : " + (k === "^TNX" ? (m.c1 >= 0 ? "+" : "−") + Math.abs(m.c1) + " pb" : pct(m.c1)) + "</span></div>" : ""; };
    var head = '<div class="gchead"><div class="gclvl ' + lvl[1] + '"><small>Risque géopolitique aujourd\'hui</small><b>' + lvl[0] + "</b>" + (gPct !== null ? "<span>Indice mondial GPR au " + gPct + "<sup>e</sup> centile sur 3 ans</span>" : "") + "</div>" +
      '<div class="gcsum"><p><b>Ce qui compte :</b> ' + esc(dom.R.n) + " — " + esc(dom.type) + (dom.news[0] ? ", « " + esc(String(dom.news[0].t).replace(/ - [^-]+$/, "")) + " »" : "") + ".</p><p><b>Canal vers les marchés :</b> " + esc(dom.R.canal) + ".</p>" +
      (rcTxt ? "<p><b>Le marché sur 5 séances :</b> " + esc(rcTxt) + ".</p>" : "") + (G.note ? '<p><b>Note du pilier Risque et refuge :</b> <span class="' + (G.note.v > 0 ? "up" : G.note.v < 0 ? "down" : "") + '">' + (G.note.v > 0 ? "+" : G.note.v < 0 ? "−" : "") + Math.abs(G.note.v) + "</span> sur une échelle de −2 à +2 (positif = soutien pour l'or).</p>" : "") + "</div></div>";
    var conf = '<h4 class="gch4">Le marché confirme-t-il ? <small>(variation sur 5 séances)</small></h4><div class="gcms">' + mv("BZ=F", "Pétrole Brent") + mv("TTF=F", "Gaz européen") + mv("GC=F", "Or") + mv("DX-Y.NYB", "Dollar") + mv("^TNX", "Taux US 10 ans") + mv("ITA", "Défense (ETF ITA)") + "</div>";
    var tr = function (v) { return v === null ? "→ stable" : v > 20 ? "↑ en hausse" : v < -20 ? "↓ en baisse" : "→ stable"; };
    var chip = function (x, lab) { return '<span class="gci ' + (x[0] > 0 ? "up" : x[0] < 0 ? "down" : "") + '">' + lab + " " + (x[0] > 0 ? "▲" : x[0] < 0 ? "▼" : "=") + "<small>" + esc(x[1]) + "</small></span>"; };
    var regs = '<h4 class="gch4">Tableau par région</h4><div class="gcregs">' + Rs.map(function (r) {
      return '<div class="gcreg i' + r.inten + '"><div class="gcrh"><b>' + esc(r.R.n) + '</b><span class="gcint" title="Intensité de 1 (calme) à 3 (crise active)">' + "●".repeat(r.inten) + '<i>' + "●".repeat(3 - r.inten) + "</i></span></div>" +
        '<div class="gckv"><span>Situation</span><b>' + (r.news[0] ? esc(String(r.news[0].t).replace(/ - [^-]+$/, "")) : "rien de marquant ces 3 derniers jours") + "</b><span>Type</span><b>" + esc(r.type) + '</b><span>Tendance</span><b class="' + (r.tr > 20 ? "down" : r.tr < -20 ? "up" : "") + '">' + tr(r.tr) + (r.tr !== null ? " (" + pct(r.tr) + " d'incidents en 7 j)" : "") + "</b>" +
        (r.top.length ? "<span>Pays les plus touchés</span><b>" + r.top.map(function (a) { return esc(ctyName(a)); }).join(", ") + "</b>" : "") + (r.drop.length ? "<span>Détroits (trafic 7 j)</span><b>" + r.drop.map(function (d) { return esc(d[0]) + ' <span class="' + cls(d[1]) + '">' + pct(d[1]) + "</span>"; }).join(" · ") + "</b>" : "") + "</div>" +
        '<div class="gcimp"><small>Si la tension monte, effet habituel :</small>' + chip(r.R.imp.or, "Or") + chip(r.R.imp.usd, "Dollar") + chip(r.R.imp.eur, "Euro") + "</div>" + (r.ser ? geoSpark(r.ser, 220, 30) + '<small class="gcsp">incidents par jour, 30 jours</small>' : "") + "</div>";
    }).join("") + "</div>";
    /* événements actifs */
    var ev = Rs.filter(function (r) { return r.inten >= 2 || r.news.length >= 2; }).map(function (r) {
      var e = r.R.nrj && mk[r.R.nrj], oilUp = e && e.c5 > 2, note = r.inten === 3 ? (oilUp || (mk["GC=F"] && mk["GC=F"].c5 > 1) ? 2 : 1) : r.inten === 2 ? 1 : 0;
      if (r.R.n === "Afrique" || r.R.imp.or[0] === 0) note = Math.min(note, 1);
      return "<tr><td><b>" + esc(r.R.n) + "</b><br><small>" + esc(r.type) + "</small></td><td>" + esc(r.R.canal) + '</td><td class="num">' + r.inten + " / 3</td><td>" + (r.flows.length ? '<b class="down">oui</b> (' + r.flows.map(function (f) { return esc(f[0]) + " " + pct(f[1]); }).join(", ") + ")" : "non") + "</td><td>" + tr(r.tr) + '</td><td class="num"><b class="' + (note > 0 ? "up" : note < 0 ? "down" : "") + '">' + (note > 0 ? "+" : "") + note + "</b></td></tr>";
    });
    var evt = '<h4 class="gch4">Événements actifs</h4>' + (ev.length ? '<div class="tbl"><table class="mini"><thead><tr><th>Événement</th><th>Canal</th><th class="r">Intensité</th><th>Flux physiques touchés ?</th><th>Tendance</th><th class="r">Note or</th></tr></thead><tbody>' + ev.join("") + "</tbody></table></div><p class=\"hint\">Note or de −2 à +2 : +2 = crise active confirmée par le pétrole ou l'or, +1 = tension qui peut soutenir l'or, 0 = sans effet. Proposition automatique à valider par vous.</p>" : '<p class="hint">Aucun événement actif fort en ce moment.</p>');
    /* marchés de prédiction */
    var pm = (G.pm || []).filter(function (p) { return p.q === p.ev && p.p >= 0.01; }).slice(0, 5);
    var pmh = pm.length ? '<h4 class="gch4">Ce que parient les marchés de prédiction (Polymarket)</h4><ul class="gcpm">' + pm.map(function (p) { return "<li><span>" + esc(p.q) + '</span><b class="num">' + Math.round(p.p * 100) + ' %</b><i style="width:' + Math.max(2, Math.round(p.p * 100)) + '%"></i></li>'; }).join("") + "</ul>" : "";
    /* agenda */
    var cal = (G.cal || []).concat(G.cal_auto_items || []).filter(function (c) { return c[1] >= iso(new Date()); }).sort(function (a, b) { return a[0] < b[0] ? -1 : 1; }).slice(0, 5);
    var calh = cal.length ? '<h4 class="gch4">À venir</h4><ul class="gccal">' + cal.map(function (c) { return "<li><time>" + shortD(c[0]) + (c[1] !== c[0] ? " – " + shortD(c[1]) : "") + "</time><span>" + esc(c[2]) + " <small>(" + esc(c[3]) + ")</small></span></li>"; }).join("") + "</ul>" : "";
    /* les 10 questions */
    var sug = [dom.R.n + " : " + dom.type, dom.R.canal, Rs.some(function (r) { return r.flows.length; }) ? "oui : " + Rs.filter(function (r) { return r.flows.length; }).map(function (r) { return r.flows.map(function (f) { return f[0] + " " + pct(f[1]).replace(/<[^>]+>/g, ""); }).join(", "); }).join(" ; ") : "non, pas de baisse forte du trafic dans les détroits",
      mk["BZ=F"] ? "Brent " + (mk["BZ=F"].c5 >= 0 ? "+" : "") + mk["BZ=F"].c5 + " % sur 5 séances" + (mk["TTF=F"] ? ", gaz TTF " + (mk["TTF=F"].c5 >= 0 ? "+" : "") + mk["TTF=F"].c5 + " %" : "") : "", "", "", dom.tr > 20 ? "escalade (incidents en hausse)" : dom.tr < -20 ? "désescalade (incidents en baisse)" : "stable", dom.top.map(ctyName).join(", "), rcTxt || "", ""];
    var qs = '<details class="gcq"><summary>Les 10 questions du guide (étape 1.10) : réponses proposées et vos notes</summary><ol>' + GC_Q.map(function (q, i) { return "<li><b>" + q + "</b>" + (sug[i] ? '<small class="gcsug">Proposition du terminal : ' + esc(sug[i]) + "</small>" : "") + '<textarea data-gcq="' + i + '" rows="2" placeholder="Votre réponse (enregistrée sur cet appareil)">' + esc(gcAns[i] || "") + "</textarea></li>"; }).join("") + "</ol></details>";
    return head + conf + regs + evt + pmh + calh + qs +
      '<p class="hint">Sources : presse mondiale codée par GDELT (incidents et conflits, mis à jour toutes les 25 min), indice GPR Caldara-Iacoviello, trafic des détroits (FMI PortWatch), cours Yahoo Finance, Polymarket, actualités. « Effet habituel » = ce qui se passe le plus souvent, pas une prévision. Les détails techniques (pays, escalades statistiques, carte) sont plus bas.</p>';
  }
  document.addEventListener("input", function (e) { var t = e.target; if (t.dataset && t.dataset.gcq !== undefined) { gcAns[t.dataset.gcq] = t.value; try { localStorage.setItem("mf-geoq", JSON.stringify(gcAns)); } catch (x) { /* stockage indisponible */ } } });
  /* ---------- Mon biais XAUUSD : le guide en 8 parties (8 nov. 2026, PDF de l'utilisateur) ----------
     Convention du signal : + = soutien pour l'or, 0 = neutre, − = pression sur l'or. Seuils = repères de départ à valider par backtest.
     Aucune valeur inventée : sans source gratuite, la ligne est en « saisie manuelle » (valeur + date + signal, enregistrés sur l'appareil). */
  var GD = { tab: "p1", hide: false, man: {}, note: {}, avis: {}, step: {} };
  try { GD.tab = localStorage.getItem("mf-gtab") || "p1"; GD.hide = localStorage.getItem("mf-ghide") === "1"; GD.man = JSON.parse(localStorage.getItem("mf-gman") || "{}") || {}; GD.note = JSON.parse(localStorage.getItem("mf-gnote") || "{}") || {}; GD.avis = JSON.parse(localStorage.getItem("mf-gavis") || "{}") || {}; } catch (e) { /* stockage indisponible */ }
  function gdSave() { try { localStorage.setItem("mf-gtab", GD.tab); localStorage.setItem("mf-ghide", GD.hide ? "1" : "0"); localStorage.setItem("mf-gman", JSON.stringify(GD.man)); localStorage.setItem("mf-gnote", JSON.stringify(GD.note)); localStorage.setItem("mf-gavis", JSON.stringify(GD.avis)); } catch (e) { /* stockage indisponible */ } }
  /* accès aux données */
  function gTV(rx) { var S = (AUTO && AUTO.ism && AUTO.ism.series) || {}, k = Object.keys(S).filter(function (x) { return rx.test(x); }).sort(function (a, b) { return a.length - b.length; })[0]; if (!k) return null; var L = S[k].filter(function (x) { return x.a !== null && x.a !== undefined && x.a !== ""; }); return L.length ? { k: k, L: L, last: L[L.length - 1] } : null; }
  function gEU(key) { var S = (AUTO && AUTO.eu_guide && AUTO.eu_guide.tv) || {}, L = (S[key] || []).filter(function (x) { return x.a !== null && x.a !== undefined && x.a !== ""; }); return L.length ? { L: L, last: L[L.length - 1] } : null; }
  function gfmt(v, d) { return v === null || v === undefined || isNaN(v) ? "–" : fmt(+v, d === undefined ? 2 : d); }
  function gN(x) { if (x === null || x === undefined || x === "") return null; var v = parseFloat(String(x).replace(/[^\d.\-−]/g, "").replace("−", "-")); return isNaN(v) ? null : v; }
  function gAgo(hist, days) { if (!hist || !hist.length) return null; var lim = new Date(Date.now() - days * 864e5).toISOString().slice(0, 10), v = null; for (var i = 0; i < hist.length; i++) { if (hist[i][0] <= lim) v = hist[i][1]; else break; } return v; }
  function gPctl(arr, v) { if (!arr || !arr.length || v === null) return null; return Math.round(arr.filter(function (x) { return x <= v; }).length / arr.length * 100); }
  function gBp(v) { return v === null || v === undefined || isNaN(v) ? "–" : (v >= 0 ? "+" : "−") + gfmt(Math.abs(v), 0) + " pb"; }
  function gSgn(v, d) { return v === null || v === undefined || isNaN(v) ? "–" : (v >= 0 ? "+" : "−") + gfmt(Math.abs(v), d === undefined ? 2 : d); }
  function gD(t) { return !t ? "–" : /^\d{4}-\d\d-\d\d/.test(String(t)) ? shortD(String(t).slice(0, 10)) : esc(String(t)); }
  function gCorr(a, b) { var n = Math.min(a.length, b.length); if (n < 8) return null; a = a.slice(-n); b = b.slice(-n); var ma = a.reduce(function (s, x) { return s + x; }, 0) / n, mb = b.reduce(function (s, x) { return s + x; }, 0) / n, c = 0, va = 0, vb = 0; for (var i = 0; i < n; i++) { c += (a[i] - ma) * (b[i] - mb); va += (a[i] - ma) * (a[i] - ma); vb += (b[i] - mb) * (b[i] - mb); } return va && vb ? c / Math.sqrt(va * vb) : null; }
  function gDaily(key) { return (AUTO && AUTO.daily && AUTO.daily[key] && AUTO.daily[key].c) || []; }
  function gJoin(A, B) { var m = {}; B.forEach(function (r) { m[r[0]] = r[1]; }); return A.filter(function (r) { return m[r[0]] !== undefined; }).map(function (r) { return [r[0], r[1], m[r[0]]]; }); }
  /* lignes génériques */
  function rTV(rx, unit, th, sigFn, dec) { return function () { var s = gTV(rx); if (!s) return null; var l = s.last, a = gN(l.a), f = gN(l.f), p = gN(l.p); return { v: gfmt(a, dec === undefined ? 1 : dec) + (unit || ""), ch: f !== null ? "prévu " + gfmt(f, dec === undefined ? 1 : dec) + (unit || "") + " · écart " + gSgn(a - f, dec === undefined ? 1 : dec) : p !== null ? "précédent " + gfmt(p, dec === undefined ? 1 : dec) : "", th: th, sig: sigFn ? sigFn(a, f, p, s) : 0, d: l.d, src: "calendrier TradingView" }; }; }
  function rInd(k, c, th, sigFn, unit) { return function () { var x = indAuto(k, c); if (!x) return null; return { v: gfmt(x.v, Math.abs(x.v) >= 100 ? 0 : 2) + (unit === undefined ? " %" : unit), ch: "précédent " + gfmt(x.p, Math.abs(x.p) >= 100 ? 0 : 2) + (unit === undefined ? " %" : unit), th: th, sig: sigFn ? sigFn(x.v, x.p) : 0, d: x.per, src: x.src }; }; }
  var surpInv = function (a, f) { return a === null || f === null ? 0 : a - f >= 0.1 ? -1 : a - f <= -0.1 ? 1 : 0; };
  var lvlInfl = function (v) { return v === null ? 0 : v < 2 ? 1 : v >= 3 ? -1 : 0; };
  function gG() { return (AUTO && AUTO.guide) || {}; }
  function gSep() { return AUTO && AUTO.projections && AUTO.projections.fed && AUTO.projections.fed.median; }
  function TODAYK() { return iso(new Date()); }
  /* lignes « actualités » du guide : titres récents qui correspondent au thème, ouverts dans le lecteur du terminal (8 nov. 2026) */
  function gHead(rx, days, th, need) { return function () {
    var lim = Date.now() - (days || 7) * 864e5, L = artList().filter(function (x) { return Date.parse(x.ts) >= lim && rx.test(x.t + " " + (x.x || "").slice(0, 200)) && (!need || need.test(x.t + " " + (x.x || "").slice(0, 200))); });
    if (!L.length) return { v: "rien de marquant", ch: "aucun titre sur " + (days || 7) + " jours", th: th, sig: 0, d: TODAYK(), src: "fil d'actualités du terminal" };
    return { v: L.length + " titre" + (L.length > 1 ? "s" : "") + " en " + (days || 7) + " j", ch: L.slice(0, 3).map(function (x) { return '<a href="' + esc(x.l) + '" target="_blank" rel="noopener">' + esc(x.t.length > 110 ? x.t.slice(0, 107) + "…" : x.t) + "</a> <span class=\"gsrc\">" + esc(x.src || "") + "</span>"; }).join("<br>"), th: th, sig: 0, d: L[0].ts.slice(0, 10), src: "fil d'actualités du terminal (presse, banques centrales)" };
  }; }
  function gBankFc(rx, unit, dec) { return function () { var A = (AUTO && AUTO.consensus_auto) || [], last = {}; A.filter(function (c) { return rx.test(c.asset) && typeof c.v === "number" && ageDays(c.d) <= 90; }).forEach(function (c) { var k = c.bank + "|" + c.asset; if (!last[k] || last[k].d < c.d) last[k] = c; }); var L = Object.keys(last).map(function (k) { return last[k]; }).sort(function (a, b) { return a.d < b.d ? 1 : -1; }); if (!L.length) return null; return { v: L.slice(0, 4).map(function (c) { return esc(c.bank) + " " + gfmt(c.v, dec) + unit; }).join(" · "), ch: L.slice(0, 3).map(function (c) { return '<a href="' + esc(c.u || c.l) + '" target="_blank" rel="noopener">' + esc(c.t.length > 90 ? c.t.slice(0, 87) + "…" : c.t) + "</a>" + (c.rev ? " (" + esc(c.rev) + ")" : ""); }).join("<br>"), th: "relevé automatique dans la presse : chaque chiffre a son article", sig: 0, d: L[0].d, src: "presse (Google Actualités), prévisions publiées des banques" }; }; }
  function gPmi4() { var T = (AUTO && AUTO.eu_guide && AUTO.eu_guide.tv) || {}, out = [], d = null, real = 0; ["DE", "FR", "IT", "ES"].forEach(function (cc) { var best = null; Object.keys(T).forEach(function (k) { if (!new RegExp("^" + cc + "\\|S&P Global Manufacturing PMI( Final| Flash)?$").test(k)) return; T[k].forEach(function (e) { var v = gN(e.a) !== null ? gN(e.a) : gN(e.f); if (v === null || e.d.slice(0, 10) > TODAYK()) return; if (!best || e.d > best.d) best = { d: e.d, v: v, a: gN(e.a) !== null }; }); }); if (best) { out.push(cc + " " + gfmt(best.v, 1) + (best.a ? "" : "*")); if (best.a) real++; if (!d || best.d > d) d = best.d; } }); if (!out.length) return null; return { v: out.join(" · "), ch: real < out.length ? "* prévision du consensus : le chiffre publié par S&P Global n'est pas diffusé gratuitement" : "chiffres publiés", th: "50 = frontière expansion / contraction (manufacturier)", sig: 0, d: d.slice(0, 10), src: "calendrier économique TradingView" }; }
  function gEcoRow(cur, dk, dir, cb) { return function () { var p = AUTO && AUTO.policy && AUTO.policy[cur], g = gDaily(dk); if (!p && g.length < 25) return null; var v1 = g.length > 22 ? g[g.length - 1][1] / g[g.length - 23][1] - 1 : null, chg = v1 === null ? null : dir * v1 * 100; return { v: cb + " " + (p ? gfmt(p.v, 2) + " %" : "–") + (p && p.prev !== undefined && p.prev !== p.v ? " (" + (p.v > p.prev ? "hausse" : "baisse") + " depuis " + gfmt(p.prev, 2) + " %)" : ""), ch: chg !== null ? cur + " contre dollar sur 1 mois : " + gSgn(chg, 2) + " %" : "", th: "devise forte face au dollar = dollar plus faible (soutien or)", sig: chg === null ? 0 : chg > 1 ? 1 : chg < -1 ? -1 : 0, d: p ? p.asof : null, src: "BRI / banques centrales, Yahoo" }; }; }
  function gSahm() { var s = gTV(/^tv\.Unemployment Rate$/); if (!s || s.L.length < 15) return null; var v = s.L.map(function (x) { return gN(x.a); }), m3 = []; for (var i = 2; i < v.length; i++) m3.push((v[i] + v[i - 1] + v[i - 2]) / 3); var cur = m3[m3.length - 1], prior = m3.slice(-13, -1); return { v: cur - Math.min.apply(null, prior), d: s.last.d }; }
  function gFwAgo(n) { var ds = zqDates(); return ds.length > n ? fedWatchCalc(ds[ds.length - 1 - n]) : null; }
  function gNext(F) { if (!F || !F.res.length) return null; var r = F.res[0], pu = 0, ph = 0, pd = 0; r.single.forEach(function (x) { if (x.s > 0) pu += x.p; else if (x.s < 0) pd += x.p; else ph += x.p; }); return { d: r.d, pu: pu, ph: ph, pd: pd }; }
  function g12m(F) { if (!F) return null; var lim = new Date(Date.now() + 365 * 864e5).toISOString().slice(0, 10), r = F.res.filter(function (x) { return x.d <= lim; }).pop(); return r ? { bp: (r.rate - F.effr) * 100, d: r.d } : null; }
  function gCOT(code, grp) { var c = AUTO && AUTO.cot2 && AUTO.cot2[code] && AUTO.cot2[code].g && AUTO.cot2[code].g[grp]; return c ? { net: c.net, prev: c.prev, pct: c.hist ? gPctl(c.hist, c.net) : c.pct3y, date: AUTO.cot2[code].date } : null; }
  /* définition des parties */
  var GUIDE = [
    { id: "p1", t: "1. Macro", steps: [
      { id: "1.1", t: "Cycle", h: "Phase Early / Mid / Late / Contraction : ne change que si 2 indicateurs sur 3 le disent depuis 3 semaines.", rows: [
        { l: "ISM manufacturier", f: function () { var s = AUTO && AUTO.ism && AUTO.ism.series && AUTO.ism.series["manuf.pmi"], L = s ? s.filter(function (x) { return x.a !== null; }) : []; if (!L.length) return null; var a = gN(L[L.length - 1].a), p = gN(L[L.length - 1].p), f = gN(L[L.length - 1].f); return { v: gfmt(a, 1), ch: "précédent " + gfmt(p, 1) + (f !== null ? " · prévu " + gfmt(f, 1) : ""), th: "50 = frontière expansion / contraction", sig: a < 50 ? 1 : a >= 52 ? -1 : 0, d: L[L.length - 1].d, src: "ISM via TradingView" }; } },
        { l: "ISM services", f: function () { var s = AUTO && AUTO.ism && AUTO.ism.series && AUTO.ism.series["serv.pmi"], L = s ? s.filter(function (x) { return x.a !== null; }) : []; if (!L.length) return null; var a = gN(L[L.length - 1].a), p = gN(L[L.length - 1].p); return { v: gfmt(a, 1), ch: "précédent " + gfmt(p, 1), th: "50", sig: a < 50 ? 1 : a >= 54 ? -1 : 0, d: L[L.length - 1].d, src: "ISM via TradingView" }; } },
        { l: "Inscriptions hebdomadaires au chômage (ICSA)", f: function () { var s = gTV(/^tv\.Initial Jobless Claims$/); if (!s || s.L.length < 4) return null; var v = s.L.slice(-4).map(function (x) { return gN(x.a); }), up = v[3] > v[2] && v[2] > v[1], dn = v[3] < v[2] && v[2] < v[1]; return { v: gfmt(v[3], 0) + " K", ch: "3 dernières : " + v.slice(1).map(function (x) { return gfmt(x, 0); }).join(" → "), th: "tendance sur 3 publications", sig: up ? 1 : dn ? -1 : 0, d: s.last.d, src: "calendrier TradingView" }; } },
        { l: "Règle de Sahm", f: function () { var s = gSahm(); if (!s) return null; return { v: gSgn(s.v, 2) + " pt", ch: "moyenne 3 mois du chômage − plus bas des 12 mois précédents", th: "déclenchement à 0,50 pt", sig: s.v >= 0.5 ? 1 : 0, d: s.d, src: "calcul maison (chômage, TradingView)" }; } },
        { l: "Courbe 2s10s (T10Y2Y)", f: function () { var x = fred("T10Y2Y"); if (!x) return null; var a3 = gAgo(x.hist, 91), neg6 = (x.hist || []).filter(function (r) { return r[0] >= new Date(Date.now() - 182 * 864e5).toISOString().slice(0, 10) && r[1] < 0; }).length; return { v: gSgn(x.v, 2) + " pt", ch: a3 !== null ? "3 mois : " + gBp((x.v - a3) * 100) : "", th: "sous 0 = inversion ; désinversion = contraction proche", sig: x.v > 0 && neg6 ? 1 : 0, d: x.asof, src: "Trésor US" }; } },
        { l: "Spread high yield (BAMLH0A0HYM2)", f: function () { var x = fred("BAMLH0A0HYM2"); if (!x) return null; var a3 = gAgo(x.hist, 91); return { v: gfmt(x.v, 2) + " %", ch: a3 !== null ? "3 mois : " + gBp((x.v - a3) * 100) : "", th: "hausse rapide = stress (refuge)", sig: a3 !== null && x.v - a3 >= 0.5 ? 1 : a3 !== null && x.v - a3 <= -0.5 ? -1 : 0, d: x.asof, src: "ICE BofA (FRED)" }; } },
        { l: "NFCI (conditions financières)", f: function () { var x = fred("NFCI"); if (!x) return null; return { v: gSgn(x.v, 2), ch: x.prev !== undefined ? "précédent " + gSgn(x.prev, 2) : "", th: "sous 0 = plus souples que la moyenne", sig: x.v > 0 ? 1 : 0, d: x.asof, src: "Fed de Chicago" }; } }
      ] },
      { id: "1.2", t: "Croissance et emploi", rows: [
        { l: "PIB réel annualisé (t/t)", f: rTV(/^tv\.GDP Growth Rate QoQ( Adv| 2nd Est| Final)?$/, " %", "zone 1,5 à 2,5 %", function (a) { return a === null ? 0 : a > 2.5 ? -1 : a < 1.5 ? 1 : 0; }) },
        { l: "Ventes au détail m/m (tendance 3 mois)", f: function () { var s = gTV(/^tv\.Retail Sales MoM$/); if (!s) return null; var v = s.L.slice(-3).map(function (x) { return gN(x.a); }), m = v.reduce(function (a, b) { return a + b; }, 0) / v.length; return { v: gfmt(v[v.length - 1], 1) + " %", ch: "moyenne 3 mois " + gSgn(m, 2) + " %", th: "tendance 3 mois", sig: m < 0 ? 1 : m > 0.4 ? -1 : 0, d: s.last.d, src: "calendrier TradingView" }; } },
        { l: "NFP (emplois créés)", f: rTV(/^tv\.Non ?Farm Payrolls$/, " K", "surprise ±50 K vs consensus", function (a, f) { return a === null || f === null ? 0 : a - f >= 50 ? -1 : a - f <= -50 ? 1 : 0; }, 0) },
        { l: "Taux de chômage", f: rInd("unemp", "USD", "4 à 4,5 % = plein emploi", function (v) { return v > 4.5 ? 1 : v < 4 ? -1 : 0; }) },
        { l: "Salaire horaire moyen (AHE) m/m", f: rTV(/^tv\.Average Hourly Earnings MoM$/, " %", "surprise ±0,1 pt", surpInv) },
        { l: "JOLTS (offres d'emploi)", f: rTV(/^tv\.JOLTs Job Openings$/, " M", "baisse = marché du travail qui ralentit", function (a, f, p) { return a === null || p === null ? 0 : a < p ? 1 : -1; }, 2) }
      ] },
      { id: "1.3", t: "Inflation", h: "Lecture : sous 2 % dovish ; environ 2,3 % neutre ; 3 % et plus trop fort.", rows: [
        { l: "CPI a/a", f: rTV(/^tv\.Inflation Rate YoY$/, " %", "écart ±0,1 pt vs consensus", surpInv) },
        { l: "Core CPI a/a", f: rTV(/^tv\.Core Inflation Rate YoY$/, " %", "écart ±0,1 pt vs consensus", surpInv) },
        { l: "PCE a/a", f: rInd("pce", "USD", "cible 2 %", lvlInfl) },
        { l: "Core PCE a/a (préféré de la Fed)", f: rInd("pcec", "USD", "cible 2 %", lvlInfl) },
        { l: "Supercore (services hors logement)", add: 1, f: rInd("supercore", "USD", "repère 3 %", lvlInfl) },
        { l: "Logement (shelter)", add: 1, f: rInd("shelter", "USD", "baisse = désinflation", function (v, p) { return v < p ? 1 : v > p ? -1 : 0; }) },
        { l: "PPI a/a", add: 1, f: rInd("ppi", "USD", "repère 2 %", lvlInfl) },
        { l: "Salaires : AHE a/a", f: rInd("ahe", "USD", "repère 3,5 %", function (v) { return v >= 4 ? -1 : v < 3.3 ? 1 : 0; }) },
        { l: "Coût de l'emploi (ECI) a/a", f: rInd("eci", "USD", "repère 3,5 %", function (v) { return v >= 4 ? -1 : v < 3.3 ? 1 : 0; }) },
        { l: "Breakeven 5y5y (T5YIFR)", f: function () { var x = fred("T5YIFR"); if (!x) return null; var a = gAgo(x.hist, 21); return { v: gfmt(x.v, 2) + " %", ch: a !== null ? "3 sem. : " + gBp((x.v - a) * 100) : "", th: "≈ 2,2–2,5 % ancré", sig: x.v > 2.6 ? 1 : 0, d: x.asof, src: "calcul Trésor US" }; } },
        { l: "Anticipations Michigan 1 an", add: 1, f: rInd("mich1", "USD", "repère 3 %", lvlInfl) },
        { l: "Anticipations Michigan long terme", add: 1, f: rInd("mich5", "USD", "repère 3 %", lvlInfl) },
        { l: "Pétrole WTI", f: rInd("oil", "USD", "hausse = inflation importée", function (v, p) { return 0; }, " $") },
        { l: "Prix à l'importation a/a", add: 1, f: rInd("impp", "USD", "repère 2 %", lvlInfl) }
      ] }
    ] },
    { id: "p2", t: "2. Fed", steps: [
      { id: "1.4", t: "Posture", rows: [
        { l: "Taux Fed Funds", f: function () { var u = fedUp(), p = AUTO && AUTO.policy && AUTO.policy.USD; if (!u) return null; return { v: gfmt(u.v - 0.25, 2) + "–" + gfmt(u.v, 2) + " %", ch: p && p.prev !== undefined ? "dernière décision : " + (p.v > p.prev ? "hausse" : p.v < p.prev ? "baisse" : "maintien") + (p.since ? " (" + gD(p.since) + ")" : "") : "", th: "–", sig: p && p.v > p.prev ? -1 : p && p.v < p.prev ? 1 : 0, d: u.asof, src: u.src || "Fed" }; } },
        { l: "Communiqué FOMC : phrases ajoutées / retirées", f: function () { var F = gG().fomc; if (!F) return null; return { v: "ton " + F.ton + " · " + F.add.length + " phrase(s) ajoutée(s), " + F.rem.length + " retirée(s)", ch: (F.vote ? "<b>Vote " + F.vote.replace("-", " contre ") + (F.vote_prev && F.vote_prev !== F.vote ? " (précédent " + F.vote_prev.replace("-", " contre ") + ")" : "") + "</b>" + (F.diss ? " · Contre : " + esc(F.diss.slice(0, 200)) : "") + "<br>" : "") + (F.add[0] ? "Ajouté : « " + esc(F.add[0].slice(0, 220)) + (F.add[0].length > 220 ? "…" : "") + " »" : "") + (F.rem[0] ? "<br>Retiré : « " + esc(F.rem[0].slice(0, 160)) + (F.rem[0].length > 160 ? "…" : "") + " »" : ""), th: "durcissement du vocabulaire = hawkish (comparé au communiqué du " + gD(F.prev) + ")", sig: F.ton === "hawkish" ? -1 : F.ton === "dovish" ? 1 : 0, d: F.d, src: "Fed (communiqué officiel), calcul maison du ton" }; } },
        { l: "SEP et dot plot (médiane fin d'année)", f: function () { var M = gSep(); if (!M || !M.rows.ffr) return null; var r = M.rows.ffr, y = M.years; return { v: y.slice(0, 3).map(function (yy, i) { return yy + " : " + gfmt(r.v[i], 2) + " %"; }).join(" · "), ch: r.prev && r.prev[0] !== null ? "projection précédente " + y[0] + " : " + gfmt(r.prev[0], 2) + " %" : "", th: "médiane relevée = Fed plus hawkish", sig: r.prev && r.prev[0] !== null ? (r.v[0] > r.prev[0] ? -1 : r.v[0] < r.prev[0] ? 1 : 0) : 0, d: AUTO.projections.fed.date, src: "Fed (SEP, dot plot)" }; } },
        { l: "Minutes (≈ 3 semaines après la réunion)", f: function () { var m = gG().minutes; if (!m) return null; return { v: "réunion du " + gD(m.d), ch: '<a href="' + esc(m.url) + '" target="_blank" rel="noopener">lire les minutes dans le terminal</a>', th: "ton des débats", sig: 0, d: m.d, src: "Fed" }; } },
        { l: "Discours des membres de la Fed", f: function () { var L = gG().speeches; if (!L || !L.length) return null; return { v: esc(L[0].t), ch: L.slice(1, 3).map(function (x) { return '<a href="' + esc(x.l) + '" target="_blank" rel="noopener">' + esc(x.t) + "</a>"; }).join("<br>"), th: "changement de ton = signal", sig: 0, d: L[0].d, src: "Fed (flux des discours)" }; } },
        { l: "Beige Book", f: function () { var b = gG().beige; if (!b) return null; return { v: "édition " + b.ym, ch: b.x ? esc(b.x) : "", th: "activité régionale : ralentissement = soutien or", sig: /declin|decreas|soft|weak|slow/i.test(b.x || "") ? 1 : /increas|grew|expand|strong/i.test(b.x || "") ? -1 : 0, d: b.ym + "-01", src: "Fed (Beige Book)" }; } },
        { l: "Bilan de la Fed (H.4.1, WALCL)", f: function () { var x = fred("WALCL"); if (!x) return null; var a = gAgo(x.hist, 91); return { v: gfmt(x.v / 1e6, 2) + " k Md$", ch: a ? "3 mois : " + gSgn((x.v / a - 1) * 100, 1) + " %" : "", th: "baisse = resserrement quantitatif", sig: a ? (x.v < a * 0.99 ? -1 : x.v > a * 1.01 ? 1 : 0) : 0, d: x.asof, src: "Fed (H.4.1)" }; } },
        { l: "Biais de la Fed (calcul : communiqué + pricing)", f: function () { var F = gG().fomc, m = g12m(fedWatchCalc()), sc = (F ? (F.ton === "hawkish" ? 1 : F.ton === "dovish" ? -1 : 0) : 0) + (m ? (m.bp > 12 ? 1 : m.bp < -12 ? -1 : 0) : 0), b = sc > 0 ? "hawkish" : sc < 0 ? "dovish" : "neutre"; return { v: b, ch: "communiqué " + (F ? F.ton : "–") + " · pricing 12 mois " + (m ? gBp(m.bp) : "–"), th: "hawkish = pression sur l'or", sig: sc > 0 ? -1 : sc < 0 ? 1 : 0, d: F ? F.d : null, src: "calcul maison" }; } },
        { l: "Mon biais retenu (si différent)", man: 1, k: "bias", sel: [["hawkish", -1], ["neutre", 0], ["dovish", 1]], th: "laisser vide pour garder le calcul" }
      ] },
      { id: "1.5", t: "Ce qui est pricé", rows: [
        { l: "Prochaine réunion (méthode CME FedWatch)", f: function () { var F = fedWatchCalc(), n = gNext(F), o = gNext(gFwAgo(5)); if (!n) return null; return { v: "hausse " + Math.round(n.pu * 100) + " % · maintien " + Math.round(n.ph * 100) + " % · baisse " + Math.round(n.pd * 100) + " %", ch: o ? "5 séances : hausse " + gSgn((n.pu - o.pu) * 100, 0) + " pts" : "", th: "variation de 15 pts = signal", sig: o ? ((n.pu - o.pu) * 100 >= 15 ? -1 : (n.pu - o.pu) * 100 <= -15 ? 1 : 0) : 0, d: F.asof, src: "contrats fed funds CBOT" }; } },
        { l: "Mouvements pricés sur 12 mois", f: function () { var F = fedWatchCalc(), a = g12m(F), b = g12m(gFwAgo(5)); if (!a) return null; return { v: gBp(a.bp) + " (" + gSgn(a.bp / 25, 1) + " mouvement de 25 pb)", ch: b ? "5 séances : " + gBp(a.bp - b.bp) : "", th: "repricing de 15 pb = signal", sig: b ? (a.bp - b.bp >= 15 ? -1 : a.bp - b.bp <= -15 ? 1 : 0) : 0, d: F.asof, src: "contrats fed funds CBOT" }; } },
        { l: "Taux terminal pricé", f: function () { var F = fedWatchCalc(); if (!F) return null; var mx = F.res.reduce(function (m, r) { return Math.max(m, r.rate); }, -9), mn = F.res.reduce(function (m, r) { return Math.min(m, r.rate); }, 99), up = mx - F.effr > F.effr - mn; return { v: gfmt(up ? mx : mn, 2) + " %", ch: "à comparer au dot plot (saisie 1.4)", th: "pricé > dot plot = marché plus hawkish", sig: 0, d: F.asof, src: "contrats fed funds CBOT" }; } },
        { l: "Taux US 2 ans", f: function () { var x = fred("DGS2"); if (!x) return null; var a = gAgo(x.hist, 7); return { v: gfmt(x.v, 2) + " %", ch: a !== null ? "5 séances : " + gBp((x.v - a) * 100) : "", th: "±15 pb sur 5 séances = signal", sig: a !== null ? ((x.v - a) * 100 >= 15 ? -1 : (x.v - a) * 100 <= -15 ? 1 : 0) : 0, d: x.asof, src: "Trésor US" }; } },
        { l: "Scénario non pricé : récession (marché de prédiction)", f: function () { var L = (gG().pm || []).filter(function (x) { return x.q === "recession" && /recession/i.test(x.m || x.ev) && /us|u\.s\.|united states|america/i.test((x.m || "") + " " + (x.ev || "")); }); if (!L.length) return null; L.sort(function (a, b) { return (a.end || "9") < (b.end || "9") ? -1 : 1; }); var x = L[0]; return { v: Math.round(x.p * 100) + " %", ch: esc(x.m || x.ev), th: "probabilité élevée = baisses de taux possibles (soutien or)", sig: x.p >= 0.35 ? 1 : 0, d: TODAYK(), src: "Polymarket" }; } },
        { l: "Scénario non pricé : récession (mon estimation)", man: 1, k: "np_rec", th: "probabilité estimée par vous" },
        { l: "Scénario non pricé : réaccélération de l'inflation", man: 1, k: "np_inf", th: "probabilité estimée par vous" },
        { l: "Scénario non pricé : pause longue", man: 1, k: "np_pause", th: "probabilité estimée par vous" }
      ] },
      { id: "1.6", t: "Mon avis (à remplir AVANT le score)", avis: 1 }
    ] },
    { id: "p3", t: "3. Marchés", steps: [
      { id: "1.7", t: "Taux réel et dollar", rows: [
        { l: "TIPS 10 ans (DFII10)", f: function () { var x = fred("DFII10"); if (!x) return null; var a = gAgo(x.hist, 7), d = a !== null ? (x.v - a) * 100 : null; return { v: gfmt(x.v, 2) + " %", ch: d !== null ? "5 séances : " + gBp(d) : "", th: "±15 pb sur 5 séances = note ±2", sig: d === null ? 0 : d <= -15 ? 2 : d <= -5 ? 1 : d >= 15 ? -2 : d >= 5 ? -1 : 0, d: x.asof, src: "Trésor US" }; } },
        { l: "Corrélation or / TIPS (60 j)", f: function () { var x = fred("DFII10"), g = gDaily("gold"); if (!x || !x.hist || g.length < 30) return null; var J = gJoin(g, x.hist).slice(-61), dg = [], dt = []; for (var i = 1; i < J.length; i++) { dg.push(J[i][1] / J[i - 1][1] - 1); dt.push(J[i][2] - J[i - 1][2]); } var c = gCorr(dg, dt), c20 = gCorr(dg.slice(-20), dt.slice(-20)); if (c === null) return null; return { v: gSgn(c, 2) + " (60 j)", ch: c20 !== null ? "20 j : " + gSgn(c20, 2) : "", th: "normale négative ; positive = relation cassée (lecture refuge)", sig: c > 0.1 ? 1 : 0, d: J[J.length - 1][0], src: "calcul maison" }; } },
        { l: "US10Y et décomposition (réel + inflation)", f: function () { var n = fred("DGS10"), r = fred("DFII10"), b = fred("T10YIE"); if (!n) return null; var dn = gAgo(n.hist, 7), dr = r ? gAgo(r.hist, 7) : null, db = b ? gAgo(b.hist, 7) : null; return { v: gfmt(n.v, 2) + " %", ch: dn !== null ? "5 séances : " + gBp((n.v - dn) * 100) + (dr !== null ? " = réel " + gBp((r.v - dr) * 100) : "") + (db !== null ? " + inflation " + gBp((b.v - db) * 100) : "") : "", th: "hausse portée par le réel = pression", sig: dr !== null ? ((r.v - dr) * 100 >= 10 ? -1 : (r.v - dr) * 100 <= -10 ? 1 : 0) : 0, d: n.asof, src: "Trésor US" }; } },
        { l: "DXY", f: function () { var g = gDaily("dxy"); if (g.length < 60) return null; var L = g.slice(-63).map(function (r) { return r[1]; }), v = L[L.length - 1], hi = Math.max.apply(null, L), lo = Math.min.apply(null, L), pos = (v - lo) / ((hi - lo) || 1); return { v: gfmt(v, 2), ch: "3 mois : " + gfmt(lo, 2) + " – " + gfmt(hi, 2) + " (position " + Math.round(pos * 100) + " %)", th: "extrêmes de 3 mois = ±2", sig: pos >= 0.95 ? -2 : pos >= 0.75 ? -1 : pos <= 0.05 ? 2 : pos <= 0.25 ? 1 : 0, d: g[g.length - 1][0], src: "ICE (Yahoo)" }; } },
        { l: "EURUSD", f: function () { var g = gDaily("eur"); if (g.length < 60) return null; var L = g.slice(-63).map(function (r) { return r[1]; }), v = L[L.length - 1], hi = Math.max.apply(null, L), lo = Math.min.apply(null, L), pos = (v - lo) / ((hi - lo) || 1); return { v: gfmt(v, 4), ch: "3 mois : " + gfmt(lo, 4) + " – " + gfmt(hi, 4), th: "euro fort = dollar faible = soutien or", sig: pos >= 0.8 ? 1 : pos <= 0.2 ? -1 : 0, d: g[g.length - 1][0], src: "Yahoo" }; } }
      ] },
      { id: "1.8", t: "Courbe, cycle et actifs", rows: [
        { l: "Type de mouvement de la courbe (5 séances)", f: function () { var a = fred("DGS2"), b = fred("DGS10"); if (!a || !b) return null; var d2 = gAgo(a.hist, 7), d10 = gAgo(b.hist, 7); if (d2 === null || d10 === null) return null; var x2 = (a.v - d2) * 100, x10 = (b.v - d10) * 100, steep = x10 - x2 > 0, bull = (x2 + x10) / 2 < 0, t = (bull ? "bull " : "bear ") + (steep ? "steepening" : "flattening"); return { v: t, ch: "2 ans " + gBp(x2) + " · 10 ans " + gBp(x10), th: "bull steepening = baisses de taux attendues", sig: bull ? 1 : -1, d: b.asof, src: "Trésor US" }; } },
        { l: "MOVE (volatilité des taux)", f: function () { var m = AUTO && AUTO.move; if (!m) return null; return { v: gfmt(m.v, 1), ch: "5 séances : " + gSgn(m.d5, 1) + " %", th: "<80 calme ; 80-120 normal ; 120-150 stress ; >150 crise", sig: m.v > 120 ? 1 : 0, d: m.d, src: m.src }; } },
        { l: "Spread high yield", f: function () { var x = fred("BAMLH0A0HYM2"); if (!x) return null; var a = gAgo(x.hist, 21); return { v: gfmt(x.v, 2) + " %", ch: a !== null ? "3 sem. : " + gBp((x.v - a) * 100) : "", th: "élargissement = stress", sig: a !== null && x.v - a > 0.3 ? 1 : 0, d: x.asof, src: "ICE BofA (FRED)" }; } },
        { l: "Corrélation actions / obligations (20 j)", f: function () { var e = gDaily("es"), b = fred("DGS10"); if (e.length < 25 || !b || !b.hist) return null; var J = gJoin(e, b.hist).slice(-21), de = [], db = [], both = 0; for (var i = 1; i < J.length; i++) { var x = J[i][1] / J[i - 1][1] - 1, y = -(J[i][2] - J[i - 1][2]); de.push(x); db.push(y); if (x < 0 && y < 0) both++; } var c = gCorr(de, db); return { v: gSgn(c, 2), ch: both + " jours sur 20 où actions et obligations ont baissé ensemble", th: "les deux baissent le même jour = risk-off d'inflation", sig: both >= 8 ? -1 : 0, d: J[J.length - 1][0], src: "calcul maison" }; } },
        { l: "Réaction sur 5 séances : actions, obligations, dollar, pétrole", f: function () { var m = AUTO && AUTO.geo && AUTO.geo.mkt; if (!m) return null; var g = function (k) { return m[k] ? m[k].c5 : null; }; return { v: "S&P " + gSgn(g("^GSPC"), 1) + " % · 10 ans " + gBp(g("^TNX")) + " · dollar " + gSgn(g("DX-Y.NYB"), 1) + " % · Brent " + gSgn(g("BZ=F"), 1) + " %", ch: "", th: "à comparer à la phase du cycle (1.1)", sig: 0, d: m["^GSPC"] && m["^GSPC"].d, src: "Yahoo" }; } }
      ] }
    ] },
    { id: "p4", t: "4. Positionnement", steps: [
      { id: "1.9", t: "COT et flux", h: "CFTC, publié le vendredi (positions du mardi). Position nette et percentile sur 3 ans.", rows: [
        { l: "Or COMEX : managed money", f: function () { var c = gCOT("XAU", "mm"); if (!c) return null; return { v: gfmt(c.net, 0) + " contrats", ch: "semaine : " + gSgn(c.net - c.prev, 0) + " · percentile " + c.pct, th: "<20e percentile = soutien ; >90e = pression", sig: c.pct < 20 ? 1 : c.pct > 90 ? -1 : 0, d: c.date, src: "CFTC (désagrégé)" }; } },
        { l: "Or : commerciaux (lecture inverse)", f: function () { var c = AUTO && AUTO.cot && AUTO.cot.XAU; if (!c) return null; return { v: gfmt(c.comm_net, 0), ch: "semaine : " + gSgn(c.comm_net - c.comm_prev, 0), th: "couverture qui se réduit = soutien", sig: c.comm_net > c.comm_prev ? 1 : -1, d: c.date, src: "CFTC" }; } },
        { l: "Dollar (DXY ICE) : spéculateurs", f: function () { var c = AUTO && AUTO.cot && AUTO.cot.DXY; if (!c) return null; return { v: gfmt(c.net, 0), ch: "percentile " + c.pctl + " · semaine " + gSgn(c.net - c.prev_net, 0), th: "dollar très acheté (>90e) = risque de retournement", sig: c.pctl > 90 ? 1 : c.pctl < 10 ? -1 : 0, d: c.date, src: "CFTC" }; } },
        { l: "Euro : fonds à effet de levier", f: function () { var c = gCOT("EUR", "lev"); if (!c) return null; return { v: gfmt(c.net, 0), ch: "percentile " + c.pct, th: "euro très vendu (<10e) = rebond possible de l'euro", sig: c.pct < 10 ? 1 : c.pct > 90 ? -1 : 0, d: c.date, src: "CFTC (TFF)" }; } },
        { l: "Euro : asset managers", f: function () { var c = gCOT("EUR", "am"); if (!c) return null; return { v: gfmt(c.net, 0), ch: "percentile " + c.pct, th: "lecture de fond", sig: 0, d: c.date, src: "CFTC (TFF)" }; } },
        { l: "ETF or (GLD + IAU), 4 semaines", f: function () { var s = AUTO && AUTO.goldetf && AUTO.goldetf.snap; if (!s) return null; var tot = 0, d = null, ok = 0; ["GLD_nq", "IAU_nq"].forEach(function (k) { var L = s[k] || []; if (L.length < 2) return; var a = L[L.length - 1], lim = new Date(Date.parse(a.d) - 28 * 864e5).toISOString().slice(0, 10), b = L.filter(function (x) { return x.d <= lim; }).pop() || L[0]; if (a.aum && b.aum) { tot += (a.aum / b.aum - 1) * 100; ok++; d = a.d; } }); if (!ok) return null; return { v: gSgn(tot / ok, 1) + " % de parts", ch: "variation des encours (parts) sur 4 semaines", th: "entrées = soutien", sig: tot / ok > 1 ? 1 : tot / ok < -1 ? -1 : 0, d: d, src: "Nasdaq (encours ETF)" }; } },
        { l: "Achats des banques centrales (Gold Demand Trends)", f: function () { var w = AUTO && AUTO.wgc; if (!w || !w.fig || !w.fig.cb) return null; return { v: gfmt(w.fig.cb.v, 0) + " t", ch: w.latest, th: "achats forts = soutien de fond", sig: w.fig.cb.v > 200 ? 1 : 0, d: w.latest, src: "World Gold Council" }; } },
        { l: "Achats mensuels des banques centrales (FMI, 3 mois)", f: function () { var c = cbGold(); if (!c) return null; return { v: (c.m3 >= 0 ? "+" : "−") + gfmt(Math.abs(c.m3), 0) + " t", ch: "12 mois " + (c.m12 >= 0 ? "+" : "−") + gfmt(Math.abs(c.m12), 0) + " t · " + c.n + " pays", th: "achats nets soutenus = soutien de fond ; ventes nettes = vent contraire", sig: c.m3 > 30 ? 1 : c.m3 < -30 ? -1 : 0, d: c.asof, src: "FMI (IRFCL)" }; } },
        { l: "Prime Shanghai vs Londres", man: 1, k: "sge", th: "prime élevée = demande chinoise forte" },
        { l: "Décote / prime en Inde", man: 1, k: "inde", th: "prime = demande ; décote = demande faible" }
      ] },
      { id: "1.9b", t: "Particuliers", rows: [
        { l: "COT non-déclarants : or", f: function () { var c = AUTO && AUTO.cot && AUTO.cot.XAU && AUTO.cot.XAU.g && AUTO.cot.XAU.g.small; if (!c) return null; return { v: gfmt(c.long - c.short, 0), ch: c.p4 !== undefined ? "part acheteuse " + gfmt(c.p4, 0) + " %" : "", th: "foule très acheteuse = contrarien", sig: c.p4 > 75 ? -1 : c.p4 < 40 ? 1 : 0, d: AUTO.cot.XAU.date, src: "CFTC" }; } },
        { l: "COT non-déclarants : euro", f: function () { var c = AUTO && AUTO.cot && AUTO.cot.EUR && AUTO.cot.EUR.g && AUTO.cot.EUR.g.small; if (!c) return null; return { v: gfmt(c.long - c.short, 0), ch: "part acheteuse " + gfmt(c.p4, 0) + " %", th: "lecture contrarienne", sig: 0, d: AUTO.cot.EUR.date, src: "CFTC" }; } },
        { l: "% de clients acheteurs XAUUSD (Myfxbook)", f: function () { var r = AUTO && AUTO.retail && AUTO.retail.s && AUTO.retail.s.XAUUSD, th = gN((GD.man.retail_th || {}).v) || 70; if (!r) return null; return { v: gfmt(r.long, 0) + " % acheteurs", ch: "seuil contrarien : " + th + " % (modifiable ci-dessous)", th: "au-delà du seuil = signal contrarien", sig: r.long >= th ? -1 : r.long <= 100 - th ? 1 : 0, d: AUTO.retail.asof, src: AUTO.retail.src }; } },
        { l: "% de clients acheteurs EURUSD (Myfxbook)", f: function () { var r = AUTO && AUTO.retail && AUTO.retail.s && AUTO.retail.s.EURUSD, th = gN((GD.man.retail_th || {}).v) || 70; if (!r) return null; return { v: gfmt(r.long, 0) + " % acheteurs", ch: "IG et OANDA : à comparer (saisie)", th: "seuil contrarien " + th + " %", sig: r.long >= th ? -1 : 0, d: AUTO.retail.asof, src: AUTO.retail.src }; } },
        { l: "Mon seuil contrarien (%)", man: 1, k: "retail_th", th: "par défaut 70 %" },
        { l: "IG / OANDA (% acheteurs, autres sources)", man: 1, k: "retail_ig", th: "comparer plusieurs sources" },
        { l: "Institutions vs particuliers : opposés ?", f: function () { var m = gCOT("XAU", "mm"), r = AUTO && AUTO.retail && AUTO.retail.s && AUTO.retail.s.XAUUSD; if (!m || !r) return null; var inst = m.net > 0 ? "acheteurs" : "vendeurs", ret = r.long >= 50 ? "acheteurs" : "vendeurs"; return { v: inst !== ret ? "oui" : "non", ch: "fonds " + inst + ", particuliers " + ret, th: "opposés = la foule a souvent tort", sig: inst !== ret ? (m.net > 0 ? 1 : -1) : 0, d: AUTO.retail.asof, src: "CFTC + Myfxbook" }; } }
      ] }
    ] },
    { id: "p5", t: "5. Géopolitique", steps: [{ id: "1.10", t: "Géopolitique", geo: 1 }, { id: "1.11", t: "Étape libre", libre: 1 }] },
    { id: "p6", t: "6. Annonces, sentiment, projections", steps: [
      { id: "1.12", t: "Calendrier des annonces", cal: 1 },
      { id: "1.13", t: "Sentiment", rows: [
        { l: "VIX", f: function () { var x = fred("VIXCLS"); if (!x) return null; var a = gAgo(x.hist, 7); return { v: gfmt(x.v, 1), ch: a !== null ? "5 séances : " + gSgn(x.v - a, 1) : "", th: "<15 complaisance ; 20-30 stress ; >30 panique", sig: x.v >= 20 ? 1 : x.v < 15 ? -1 : 0, d: x.asof, src: "CBOE" }; } },
        { l: "GVZ (volatilité de l'or)", add: 1, f: function () { var x = fred("GVZCLS"); if (!x) return null; var a = gAgo(x.hist, 7); return { v: gfmt(x.v, 1), ch: a !== null ? "5 séances : " + gSgn(x.v - a, 1) : "", th: "pic = mouvement violent en cours", sig: 0, d: x.asof, src: "CBOE" }; } },
        { l: "Ratio put/call", add: 1, fb: "putcall", th: ">1 = peur (contrarien)", f: function () { var P = gG().putcall; if (!P || ageDays(P.d) > 10) return null; var t = P.total !== undefined ? P.total : P.equity; return { v: (P.total !== undefined ? "total " + gfmt(P.total, 2) : "") + (P.equity !== undefined ? " · actions " + gfmt(P.equity, 2) : "") + (P.index !== undefined ? " · indices " + gfmt(P.index, 2) : ""), ch: "", th: ">1 = peur (contrarien) ; < 0,7 = complaisance", sig: t > 1 ? 1 : 0, d: P.d, src: "CBOE (statistiques quotidiennes)" }; } },
        { l: "AAII (haussiers − baissiers)", add: 1, fb: "aaii", th: "extrêmes = contrarien", f: function () { var A = gG().aaii; if (!A) return null; var sp = A.bull - A.bear, z = A.sd ? (sp - A.mu) / A.sd : 0; return { v: "haussiers " + gfmt(A.bull, 1) + " % · baissiers " + gfmt(A.bear, 1) + " %", ch: "écart " + gSgn(sp, 1) + " pts (semaine précédente " + gSgn(A.prev[1] - A.prev[3], 1) + ") · moyenne historique " + gSgn(A.mu, 1) + " pts", th: "écart très bas (" + gSgn(A.mu - 1.5 * A.sd, 0) + " pts) = peur des particuliers, très haut (" + gSgn(A.mu + 1.5 * A.sd, 0) + ") = euphorie ; lecture contrarienne", sig: z <= -1.5 ? 1 : z >= 1.5 ? -1 : 0, d: A.d, src: "AAII (enquête hebdomadaire, particuliers américains)" }; } },
        { l: "Fear and Greed (CNN)", f: function () { var f = AUTO && AUTO.fng; if (!f) return null; return { v: gfmt(f.score, 0) + " / 100", ch: "semaine " + gfmt(f.week, 0) + " · mois " + gfmt(f.month, 0), th: "<25 peur extrême ; >75 avidité extrême", sig: f.score < 25 ? 1 : f.score > 75 ? -1 : 0, d: f.asof, src: "CNN" }; } },
        { l: "Enquête gérants BofA", add: 1, man: 1, k: "bofa", th: "réservée aux clients de BofA (reprise par la presse) ; or « most crowded » = risque" },
        { l: "Ton des médias (presse mondiale)", f: function () { var G = geoData(), C = G && G.c; if (!C) return null; var n = 0, t = 0, h = 0; Object.keys(C).forEach(function (k) { var c = C[k]; if (c[6] !== null && c[2]) { n += c[2]; t += c[6] * c[2]; if (c[7] !== null && c[7] !== undefined) h += c[7] * c[2]; } }); if (!n) return null; var now = t / n, hist = h / n; return { v: gSgn(now, 2), ch: "moyenne 30 jours " + gSgn(hist, 2) + " (plus c'est négatif, plus la presse est sombre)", th: "ton qui se dégrade = demande de refuge", sig: now < hist - 0.3 ? 1 : now > hist + 0.3 ? -1 : 0, d: G.asof, src: "GDELT (ton moyen des articles)" }; } },
        { l: "Ton des médias (ma lecture)", man: 1, k: "media", th: "votre lecture" }
      ] },
      { id: "1.14", t: "Projections des banques", rows: [
        { l: "Cibles XAUUSD des banques (médiane)", f: function () { var A = (AUTO && AUTO.consensus_auto) || [], latest = {}; A.filter(function (c) { return c.asset === "gold" && typeof c.v === "number" && ageDays(c.d) <= 75; }).forEach(function (c) { if (!latest[c.bank] || latest[c.bank].d < c.d) latest[c.bank] = c; }); var L = Object.keys(latest).map(function (k) { return latest[k]; }); if (!L.length) return null; var v = L.map(function (c) { return c.v; }).sort(function (a, b) { return a - b; }), med = v.length % 2 ? v[(v.length - 1) / 2] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2, up = A.filter(function (c) { return c.asset === "gold" && c.rev === "hausse" && ageDays(c.d) <= 60; }).length, dn = A.filter(function (c) { return c.asset === "gold" && c.rev === "baisse" && ageDays(c.d) <= 60; }).length, disp = (v[v.length - 1] - v[0]) / med * 100; return { v: gfmt(med, 0) + " $ (" + L.length + " banques)", ch: L.map(function (c) { return c.bank + " " + gfmt(c.v, 0); }).join(" · ") + " · révisions : " + up + " ▲ / " + dn + " ▼ · dispersion " + gfmt(disp, 0) + " %", th: "la direction des révisions compte plus que le niveau ; unanimité = risque", sig: up > dn ? 1 : dn > up ? -1 : 0, d: L.map(function (c) { return c.d; }).sort().pop(), src: "presse (Google Actualités)" }; } },
        { l: "BlackRock Investment Institute (vue macro)", fb: "blk", th: "vue publiée chaque semaine", f: function () { var B = gG().blk; if (!B) return null; var T = [B.t].concat(B.h || []).filter(function (x) { return x && !/no search results|search/i.test(x); }).map(function (x) { return x.replace(/&#x27;|&#39;/g, "'").replace(/&amp;/g, "&"); }); if (!T.length) return null; return { v: esc(T[0]), ch: (B.x ? esc(B.x) + "<br>" : "") + (T.length > 1 ? "Autres thèmes : " + T.slice(1, 4).map(esc).join(" · ") : ""), th: "vue publique du plus grand gérant mondial", sig: 0, d: B.d, src: "BlackRock (page publique du commentaire hebdomadaire)" }; } },
        { l: "Prévisions EURUSD et DXY", fb: "fxfc", th: "voir aussi Actualités → prévisions des banques", f: gBankFc(/^(eurusd|dxy)$/, "", 2) },
        { l: "Fed : dot plot fin d'année vs pricing", f: function () { var M = gSep(), F = fedWatchCalc(); if (!M || !M.rows.ffr || !F) return null; var y = M.years[0], endY = y + "-12", r = F.res.filter(function (x) { return x.d.slice(0, 7) <= endY; }).pop(), dot = M.rows.ffr.v[0]; if (!r || dot === null) return null; return { v: "dot plot " + gfmt(dot, 2) + " % · marché " + gfmt(r.rate, 2) + " %", ch: "écart marché − Fed : " + gBp((r.rate - dot) * 100), th: "marché plus hawkish que la Fed = pression", sig: (r.rate - dot) * 100 > 15 ? -1 : (r.rate - dot) * 100 < -15 ? 1 : 0, d: F.asof, src: "Fed (SEP) + contrats fed funds" }; } },
        { l: "Prévisions d'inflation et de croissance (Fed, BCE)", f: function () { var M = gSep(), E = AUTO && AUTO.projections && AUTO.projections.ecb && AUTO.projections.ecb.tbl; if (!M && !E) return null; var us = M ? "US " + M.years[0] + " : PCE " + gfmt(M.rows.pce && M.rows.pce.v[0], 1) + " %, PIB " + gfmt(M.rows.gdp && M.rows.gdp.v[0], 1) + " %" : "", ez = E ? "zone euro " + E.years[1] + " : HICP " + gfmt(E.rows.hicp[1], 1) + " %, PIB " + gfmt(E.rows.gdp[1], 1) + " %" : ""; var rv = M && M.rows.pce && M.rows.pce.prev && M.rows.pce.prev[0] !== null ? M.rows.pce.v[0] - M.rows.pce.prev[0] : null; return { v: [us, ez].filter(Boolean).join(" · "), ch: rv !== null ? "révision PCE Fed : " + gSgn(rv, 1) + " pt" : "", th: "révisions à la hausse de l'inflation = Fed plus ferme", sig: rv !== null ? (rv > 0 ? -1 : rv < 0 ? 1 : 0) : 0, d: AUTO.projections.fed ? AUTO.projections.fed.date : null, src: "Fed (SEP), BCE (projections des services)" }; } },
        { l: "Prévisions de taux des banques (fin d'année)", fb: "ratefc", th: "banques plus hawkish que le marché = pression", f: gBankFc(/^(fed|ecb|rates?|ust10|us10y)$/, " %", 2) },
        { l: "Consensus Bloomberg / Reuters (médiane, dispersion)", man: 1, k: "cons", th: "réservé aux abonnés ; le « prévu » du calendrier (étape 1.12) en est l'équivalent gratuit" }
      ] },
      { id: "1.15", t: "Structurel (revue trimestrielle)", rows: [
        { l: "Dette fédérale américaine", f: function () { var D = gG().debt; if (!D) return null; return { v: gfmt(D.v / 1e12, 2) + " billions $", ch: D.y1 ? "1 an : " + gSgn((D.v / D.y1 - 1) * 100, 1) + " % (" + gSgn((D.v - D.y1) / 1e12, 2) + " billion)" : "", th: "dette qui gonfle vite = soutien de fond pour l'or", sig: D.y1 && D.v / D.y1 - 1 > 0.05 ? 1 : 0, d: D.d, src: "Trésor US (debt to the penny)" }; } },
        { l: "Diversification des réserves (part de l'or)", f: function () { var R = AUTO && AUTO.reserves; if (!R) return null; var by = {}; Object.keys(R).forEach(function (k) { var c = R[k]; if (k === "EMU" || !c.tot || !c.xg) return; c.tot.forEach(function (t) { var x = (c.xg.filter(function (q) { return q[0] === t[0]; })[0] || [])[1]; if (x !== undefined && t[1] >= x) { by[t[0]] = by[t[0]] || [0, 0]; by[t[0]][0] += t[1]; by[t[0]][1] += t[1] - x; } }); }); var ys = Object.keys(by).sort(); if (ys.length < 2) return null; var a = ys[ys.length - 1], b = ys[ys.length - 2], sa = by[a][1] / by[a][0] * 100, sb = by[b][1] / by[b][0] * 100; return { v: gfmt(sa, 1) + " % des réserves mondiales en or (" + a + ")", ch: b + " : " + gfmt(sb, 1) + " %", th: "part de l'or qui monte = soutien de fond", sig: sa > sb + 0.5 ? 1 : sa < sb - 0.5 ? -1 : 0, d: a + "-12-31", src: "Banque mondiale (réserves totales et hors or)" }; } },
        { l: "Régime de taux réels (relation or / TIPS)", f: function () { var r = GUIDE_ROW("Corrélation or / TIPS (60 j)"); return r ? { v: r.sig > 0 ? "cassée" : "valide", ch: r.v, th: "cassée = l'or ne suit plus les taux réels", sig: r.sig, d: r.d, src: r.src } : null; } },
        { l: "Inflation long terme (5y5y, CPI, Core PCE)", f: function () { var x = fred("T5YIFR"), p = indAuto("pcec", "USD"); if (!x) return null; return { v: "5y5y " + gfmt(x.v, 2) + " %" + (p ? " · Core PCE " + gfmt(p.v, 2) + " %" : ""), ch: "", th: "inflation durablement au-dessus de 2 % = soutien de fond", sig: p && p.v > 2.7 ? 1 : 0, d: x.asof, src: "Trésor, BEA" }; } },
        { l: "Demande physique (bijouterie, barres et pièces, ETF)", f: function () { var w = AUTO && AUTO.wgc; if (!w || !w.fig) return null; var f = w.fig; return { v: Object.keys(f).map(function (k) { return k + " " + gfmt(f[k].v, 0) + " t"; }).join(" · "), ch: w.latest, th: "trimestriel (WGC)", sig: 0, d: w.latest, src: "World Gold Council" }; } },
        { l: "Prime de terme 10 ans (modèle ACM)", add: 1, f: function () { var A = gG().acm; if (!A) return null; return { v: gfmt(A.tp, 2) + " %", ch: (A.y1 !== null && A.y1 !== undefined ? "1 an : " + gBp((A.tp - A.y1) * 100) : "") + (A.y10 !== null && A.y10 !== undefined ? " · part du taux 10 ans " + gfmt(A.y10, 2) + " %" : ""), th: "prime qui monte = les investisseurs exigent plus pour prêter aux États-Unis (doute budgétaire) : soutien de fond pour l'or", sig: A.y1 !== null && A.y1 !== undefined ? (A.tp - A.y1 > 0.25 ? 1 : A.tp - A.y1 < -0.25 ? -1 : 0) : 0, d: A.d, src: "Fed de New York (modèle Adrian-Crump-Moench)" }; } },
        { l: "Offre minière et recyclage", man: 1, k: "st_mine", sel: [["soutien", 1], ["neutre", 0], ["pression", -1]], th: "offre en baisse = soutien" },
        { l: "Crédibilité des institutions monétaires", man: 1, k: "st_cred", sel: [["soutien", 1], ["neutre", 0], ["pression", -1]], th: "doutes sur l'indépendance = soutien or" }
      ] }
    ] },
    { id: "p7", t: "7. États-Unis contre Europe", steps: [
      { id: "3.1", t: "Fed et BCE côte à côte", duo: 1 },
      { id: "3.2", t: "Côté Fed", rows: [
        { l: "PCE a/a", f: rInd("pce", "USD", "cible 2 %", lvlInfl) }, { l: "Core PCE a/a", f: rInd("pcec", "USD", "cible 2 %", lvlInfl) },
        { l: "NFP", f: rTV(/^tv\.Non ?Farm Payrolls$/, " K", "±50 K", function (a, f) { return a === null || f === null ? 0 : a - f >= 50 ? -1 : a - f <= -50 ? 1 : 0; }, 0) },
        { l: "CPI a/a", f: rTV(/^tv\.Inflation Rate YoY$/, " %", "±0,1 pt", surpInv) },
        { l: "ISM services", f: function () { return GUIDE_ROW("ISM services"); } }
      ] },
      { id: "3.3", t: "Économie US", rows: [
        { l: "PIB", f: function () { return GUIDE_ROW("PIB réel annualisé (t/t)"); } },
        { l: "Chômage", f: rInd("unemp", "USD", "4 à 4,5 %", function (v) { return v > 4.5 ? 1 : v < 4 ? -1 : 0; }) },
        { l: "Vitesse de hausse du chômage (Sahm)", f: function () { return GUIDE_ROW("Règle de Sahm"); } }
      ] },
      { id: "3.4", t: "Côté BCE", rows: [
        { l: "HICP flash a/a (zone euro)", f: rInd("cpi", "EUR", "cible 2 % symétrique", function (v) { return v < 1.5 ? -1 : v > 2.5 ? 1 : 0; }) },
        { l: "HICP sous-jacent a/a", f: rInd("core", "EUR", "cible 2 %", function (v) { return v > 2.5 ? 1 : v < 1.5 ? -1 : 0; }) },
        { l: "PMI zone euro (manufacturier et services)", f: function () { var m = indAuto("pmim", "EUR"), sv = indAuto("pmis", "EUR"); if (!m && !sv) return null; return { v: "manuf. " + (m ? gfmt(m.v, 1) : "–") + " · services " + (sv ? gfmt(sv.v, 1) : "–"), ch: "précédents " + (m ? gfmt(m.p, 1) : "–") + " · " + (sv ? gfmt(sv.p, 1) : "–"), th: "50 (le composite n'est pas diffusé gratuitement)", sig: sv ? (sv.v > 50 ? 1 : -1) : 0, d: (sv || m).per, src: (sv || m).src }; } },
        { l: "PMI Allemagne / France / Italie / Espagne", fb: "pmi4", th: "50", f: gPmi4 },
        { l: "Chômage zone euro", f: rInd("unemp", "EUR", "repère 6,5 %", function () { return 0; }) },
        { l: "PIB flash zone euro a/a", f: rInd("gdpy", "EUR", "repère 0,8 à 1,5 %", function (v) { return v > 1.5 ? 1 : v < 0.8 ? -1 : 0; }) },
        { l: "Ventes au détail zone euro a/a", f: function () { var s = gEU("EU|Retail Sales YoY"); if (!s) return null; return { v: gfmt(gN(s.last.a), 1) + " %", ch: "précédent " + gfmt(gN(s.last.p), 1), th: "tendance", sig: 0, d: s.last.d, src: "calendrier TradingView" }; } },
        { l: "Ifo / ZEW / Sentix", f: function () { var i = gEU("DE|Ifo Business Climate"), z = gEU("DE|ZEW Economic Sentiment Index"), s = gEU("EU|Sentix Investor Confidence"); if (!i && !z && !s) return null; return { v: "Ifo " + (i ? gfmt(gN(i.last.a), 1) : "–") + " · ZEW " + (z ? gfmt(gN(z.last.a), 1) : "–") + " · Sentix " + (s ? gfmt(gN(s.last.a), 1) : "–"), ch: "", th: "hausse = confiance qui revient (euro soutenu)", sig: 0, d: ((i || z || s).last.d), src: "calendrier TradingView" }; } },
        { l: "Wage tracker BCE", fb: "wagetr", th: "salaires négociés", f: function () { var W = gG().wts; if (!W || !W.length) return null; var s = W.filter(function (x) { return /\.INWS\./.test(x.k); })[0] || W.filter(function (x) { return /wage/i.test(x.t); })[0]; if (!s) return null; var ym = TODAYK().slice(0, 7), h = s.h, past = h.filter(function (x) { return x[0] <= ym; }), last = past[past.length - 1] || h[0], end = h[h.length - 1]; return { v: gfmt(last[1], 2) + " % (" + esc(last[0]) + ")", ch: end[0] > last[0] ? "projection d'après les accords signés : " + gfmt(end[1], 2) + " % en " + esc(end[0]) : "", th: "> 3,5 % = salaires trop dynamiques pour 2 % d'inflation ; < 3 % = compatible", sig: last[1] > 3.5 ? -1 : last[1] < 3 ? 1 : 0, d: String(last[0]), src: "BCE (wage tracker, primes ponctuelles lissées)" }; } },
        { l: "Gaz TTF", f: function () { var m = AUTO && AUTO.geo && AUTO.geo.mkt && AUTO.geo.mkt["TTF=F"]; if (!m) return null; return { v: gfmt(m.c, 1) + " €/MWh", ch: "5 séances : " + gSgn(m.c5, 1) + " %", th: "gaz cher = euro pénalisé", sig: 0, d: m.d, src: "Yahoo" }; } }
      ] },
      { id: "3.5", t: "Taux européens", rows: [
        { l: "Bund, OAT, BTP 10 ans et écarts", f: function () { var E = AUTO && AUTO.ezspread && AUTO.ezspread.cc; if (!E) return null; var fr = E.filter(function (c) { return c.cc === "FR"; })[0], it = E.filter(function (c) { return c.cc === "IT"; })[0], bund = fr ? fr.y - fr.bp / 100 : null; return { v: "Bund " + gfmt(bund, 2) + " % · OAT " + (fr ? gfmt(fr.y, 2) : "–") + " % · BTP " + (it ? gfmt(it.y, 2) : "–") + " %", ch: "OAT − Bund " + (fr ? gfmt(fr.bp, 0) + " pb" : "–") + " · BTP − Bund " + (it ? gfmt(it.bp, 0) + " pb" : "–"), th: "écarts qui montent vite = stress", sig: 0, d: fr && fr.t, src: "CNBC" }; } },
        { l: "Taux de dépôt et refinancement BCE", f: function () { var d = fred("ECBDFR"), m = AUTO && AUTO.eu_guide && AUTO.eu_guide.ecb && AUTO.eu_guide.ecb.mro; if (!d) return null; return { v: "dépôt " + gfmt(d.v, 2) + " %" + (m ? " · refinancement " + gfmt(m.v, 2) + " %" : ""), ch: "", th: "–", sig: 0, d: d.asof, src: "BCE" }; } },
        { l: "€STR (taux au jour le jour)", f: function () { var E = gG().estr; if (!E) return null; var a = gAgo(E.hist, 30); return { v: gfmt(E.v, 3) + " %", ch: a !== null ? "1 mois : " + gBp((E.v - a) * 100) : "", th: "suit le taux de dépôt (−10 pb environ)", sig: 0, d: E.d, src: "BCE" }; } },
        { l: "BCE : ce que parient les marchés", f: function () { var L = (gG().pm || []).filter(function (x) { return x.q === "ECB" && /ECB|European Central Bank/i.test((x.ev || "") + " " + (x.m || "")); }); if (!L.length) return null; L.sort(function (a, b) { return (a.end || "9") < (b.end || "9") ? -1 : 1; }); var top = L.slice(0, 3); return { v: top.map(function (x) { return esc(x.m) + " : " + Math.round(x.p * 100) + " %"; }).join("<br>"), ch: esc(top[0].ev || ""), th: "hausse de la BCE attendue = euro soutenu", sig: 0, d: TODAYK(), src: "Polymarket" }; } },
      ] },
      { id: "3.6", t: "Cadre BCE", rows: [{ l: "Où se situe la zone euro", f: function () { var c = indAuto("cpi", "EUR"), g = indAuto("gdpy", "EUR"); if (!c) return null; var z = c.v < 1.5 ? "sous la zone confortable (risque déflationniste)" : c.v <= 2.5 ? "dans la zone confortable 1,5-2,5 %" : c.v >= 3 ? "inflation trop forte" : "un peu au-dessus de la zone"; return { v: "inflation " + gfmt(c.v, 1) + " %" + (g ? " · croissance " + gfmt(g.v, 1) + " %" : ""), ch: z, th: "HICP 2 % ; zone 1,5-2,5 % ; croissance 0,8-1,5 %", sig: 0, d: c.per, src: c.src }; } }] },
      { id: "3.7", t: "Discours et mesures BCE", rows: [{ l: "Discours, APP / PEPP, TPI, projections, comptes rendus", fb: "ecbmes", f: gHead(/\b(ECB|BCE|Lagarde|Lane|Schnabel|de Guindos|Nagel|Villeroy|PEPP|TPI|European Central Bank|Banque centrale européenne)\b/i, 14, "pas de dot plot côté BCE : ce sont les discours qui guident") }] },
      { id: "3.8", t: "Vigilance", rows: [
        { l: "Risque déflationniste (inflation < 1,5 %)", f: function () { var c = indAuto("cpi", "EUR"); return c ? { v: c.v < 1.5 ? "oui" : "non", ch: "HICP " + gfmt(c.v, 1) + " %", th: "< 1,5 %", sig: 0, d: c.per, src: c.src } : null; } },
        { l: "Fragmentation (BTP / OAT vs Bund)", f: function () { var E = AUTO && AUTO.ezspread && AUTO.ezspread.cc; if (!E) return null; var it = E.filter(function (c) { return c.cc === "IT"; })[0], fr = E.filter(function (c) { return c.cc === "FR"; })[0]; return { v: "OAT 20 j " + (fr ? gBp(fr.d20) : "–") + " · BTP 20 j " + (it ? gBp(it.d20) : "–"), ch: fr ? "OAT au " + fr.p1y + "e centile sur 1 an" : "", th: "montée rapide = stress", sig: 0, d: fr && fr.t, src: "CNBC" }; } },
        { l: "Budget allemand, euro fort, risque politique", fb: "vigil", f: gHead(/\b(German|Germany|Merz|Bundestag|France|French|Macron|Italy|Meloni|euro|eurozone|euro zone)\b/i, 7, "ce qui peut faire bouger l'euro hors BCE", /\b(budget|debt|fiscal|deficit|government|election|coalition|political|politic\w*|strong euro|euro (rises|jumps|surges|strength))\b/i) }
      ] },
      { id: "3.9", t: "Europe hors taux", rows: [{ l: "Défense, énergie, politique, commerce, stress bancaire", fb: "eurohors", f: gHead(/\b(Europe|European|EU|eurozone|euro zone|Brussels|Germany|France|Italy|Spain)\b/i, 7, "ce qui peut faire baisser / monter l'euro", /\b(defen[cs]e|military|NATO|energy|gas|LNG|tariffs?|trade|banks?|banking|lender)\b/i) }] },
      { id: "3.10", t: "Autres économies", rows: [
        { l: "Japon (yen, BoJ)", f: gEcoRow("JPY", "jpy", -1, "BoJ") }, { l: "Royaume-Uni (livre, BoE)", f: gEcoRow("GBP", "gbp", 1, "BoE") },
        { l: "Suisse (franc, BNS)", f: gEcoRow("CHF", "chf", -1, "BNS") }, { l: "Canada (dollar canadien, BoC)", f: gEcoRow("CAD", "cad", -1, "BoC") },
        { l: "Australie (dollar australien, RBA)", f: gEcoRow("AUD", "aud", 1, "RBA") },
        { l: "Chine (croissance, yuan, immobilier)", fb: "o_cn", f: gHead(/\b(China|Chinese|yuan|renminbi|PBOC|PBoC|Beijing|Xi Jinping|Evergrande|Country Garden)\b/i, 7, "Chine qui ralentit = matières premières et AUD en baisse ; achats d'or de la PBoC = soutien", /\b(econom\w*|markets?|currenc\w*|yuan|rupee|lira|rand|peso|central bank|rates?|inflation|gold|bonds?|stocks?|shares|GDP|growth|investors?|debt|IMF|exports?|imports?|trade|tariffs?|property|factory|output|PMI|PBOC|PBoC|RBI|sanctions?)\b/i) }, { l: "Émergents / Inde", fb: "o_em", f: gHead(/\b(India|Indian|RBI|rupee|emerging markets?|Brazil|Turkey|Turkish|lira|South Africa|Mexico|peso|Indonesia)\b/i, 7, "Inde : 2e acheteur d'or physique ; stress émergent = dollar fort", /\b(econom\w*|markets?|currenc\w*|yuan|rupee|lira|rand|peso|central bank|rates?|inflation|gold|bonds?|stocks?|shares|GDP|growth|investors?|debt|IMF|exports?|imports?|trade|tariffs?|property|factory|output|PMI|PBOC|PBoC|RBI|sanctions?)\b/i) }
      ] },
      { id: "3.11", t: "Synthèse Fed / BCE", rows: [
        { l: "Écart US 2 ans − zone euro 2 ans", f: function () { var a = fred("DGS2"), e = AUTO && AUTO.curves && AUTO.curves.eu && AUTO.curves.eu.now; if (!a || !e) return null; var i = AUTO.curves.eu.tenors.indexOf("2A"), b = e.v[i]; if (b === null || b === undefined) return null; var w = AUTO.curves.eu.w1, bw = w ? w.v[i] : null, aw = gAgo(a.hist, 7); return { v: gBp((a.v - b) * 100), ch: bw !== null && aw !== null ? "1 semaine : " + gBp(((a.v - b) - (aw - bw)) * 100) : "", th: "écart qui s'élargit = dollar soutenu", sig: bw !== null && aw !== null ? (((a.v - b) - (aw - bw)) * 100 > 5 ? -1 : ((a.v - b) - (aw - bw)) * 100 < -5 ? 1 : 0) : 0, d: e.d, src: "Trésor US + courbe AAA BCE (proche du Bund)" }; } },
        { l: "DXY vs extrêmes de 3 mois", f: function () { return GUIDE_ROW("DXY"); } }
      ] }
    ] },
    { id: "p8", t: "8. Conclusion", steps: [{ id: "concl", t: "Conclusion", concl: 1 }] }
  ];
  var GUIDE_MEMO = {};
  function GUIDE_ROW(label) { if (GUIDE_MEMO[label] !== undefined) return GUIDE_MEMO[label]; var r = null; GUIDE.forEach(function (p) { p.steps.forEach(function (s) { (s.rows || []).forEach(function (x) { if (x.l === label && x.f && !r) { try { r = x.f(); } catch (e) { r = null; } } }); }); }); GUIDE_MEMO[label] = r; return r; }
  function gRowEval(x) {
    if (x.man) { var m = GD.man[x.k] || {}; var sig = x.sel ? (m.v !== undefined && m.v !== "" ? (x.sel.filter(function (o) { return o[0] === m.v; })[0] || [0, 0])[1] : null) : (m.s !== undefined && m.s !== "" ? +m.s : null); return { man: 1, v: m.v || "", d: m.d || "", sig: sig, th: x.th }; }
    if (GUIDE_MEMO[x.l] !== undefined) return GUIDE_MEMO[x.l];
    var r = null; try { r = x.f(); } catch (e) { r = null; }
    if (!r && x.fb) r = gRowEval({ man: 1, k: x.fb, th: x.th, l: x.l }); /* source automatique muette : la saisie manuelle reprend la main */
    GUIDE_MEMO[x.l] = r; return r;
  }
  function gSigH(s) { return s === null || s === undefined ? '<span class="gsig n">–</span>' : '<span class="gsig ' + (s > 0 ? "p" : s < 0 ? "m" : "z") + '">' + (s > 0 ? "+" + (s > 1 ? s : "") : s < 0 ? "−" + (s < -1 ? -s : "") : "0") + "</span>"; }
  function gStepNote(st) { /* proposition de note de l'étape : moyenne des signaux, ramenée de −2 à +2 */
    var v = (st.rows || []).map(gRowEval).filter(function (r) { return r && r.sig !== null && r.sig !== undefined; }).map(function (r) { return Math.max(-2, Math.min(2, r.sig)); });
    if (st.geo) { var G = geoData(); return G && G.note ? G.note.v : 0; }
    if (!v.length) return null; var m = v.reduce(function (a, b) { return a + b; }, 0) / v.length; return Math.max(-2, Math.min(2, Math.round(m * 2)));
  }
  function gStepTable(st) {
    var rows = (st.rows || []).filter(function (x) { return !(GD.hide && x.add); });
    return '<div class="tbl"><table class="gtbl"><thead><tr><th>Indicateur</th><th>Valeur</th><th>Variation</th><th>Seuil de lecture</th><th class="c">Signal</th><th>Mise à jour</th></tr></thead><tbody>' + rows.map(function (x) {
      var r = gRowEval(x), tag = x.add ? ' <small class="gadd">ajout</small>' : "";
      if (x.fb && r && r.man) x = { l: x.l, add: x.add, man: 1, k: x.fb, th: x.th };
      if (x.man) {
        var m = GD.man[x.k] || {};
        var sel = x.sel ? '<select data-gman="' + x.k + '" data-gf="v"><option value="">–</option>' + x.sel.map(function (o) { return "<option" + (m.v === o[0] ? " selected" : "") + ">" + o[0] + "</option>"; }).join("") + "</select>" : '<input data-gman="' + x.k + '" data-gf="v" value="' + esc(m.v || "") + '" placeholder="saisie manuelle">';
        var sg = x.sel ? "" : '<select data-gman="' + x.k + '" data-gf="s" aria-label="Signal"><option value="">–</option><option value="1"' + (m.s === "1" ? " selected" : "") + '>+ soutien</option><option value="0"' + (m.s === "0" ? " selected" : "") + '>0 neutre</option><option value="-1"' + (m.s === "-1" ? " selected" : "") + ">− pression</option></select>";
        return '<tr class="gman"><td><b>' + esc(x.l) + "</b>" + tag + '<small class="gsrc">saisie manuelle · à vérifier</small></td><td colspan="2">' + sel + '</td><td><small>' + esc(x.th || "") + '</small></td><td class="c">' + (x.sel ? gSigH(r.sig) : sg) + '</td><td><input type="date" data-gman="' + x.k + '" data-gf="d" value="' + esc(m.d || "") + '"></td></tr>';
      }
      if (!r) return "<tr><td><b>" + esc(x.l) + "</b>" + tag + '</td><td colspan="2"><span class="gmiss">manquant</span> <small>(source pas encore disponible)</small></td><td><small>' + esc(x.th || "") + '</small></td><td class="c">' + gSigH(null) + "</td><td>–</td></tr>";
      var src = String(r.src || ""); return "<tr><td><b>" + esc(x.l) + "</b>" + tag + '<small class="gsrc" title="' + esc(src) + '">' + esc(src.length > 70 ? src.slice(0, 67) + "…" : src) + '</small></td><td class="num"><b>' + r.v + '</b></td><td><small>' + (r.ch || "") + "</small></td><td><small>" + esc(r.th || x.th || "") + '</small></td><td class="c">' + gSigH(r.sig) + "</td><td>" + gD(r.d) + "</td></tr>";
    }).join("") + "</tbody></table></div>";
  }
  function gAvisHtml() {
    var A = GD.avis, lk = !!A.locked, f = function (k, lab, ph, ta) { return '<label class="gav"><span>' + lab + "</span>" + (ta ? '<textarea data-gavis="' + k + '" rows="2"' + (lk ? " disabled" : "") + ' placeholder="' + ph + '">' + esc(A[k] || "") + "</textarea>" : '<input data-gavis="' + k + '"' + (lk ? " disabled" : "") + ' value="' + esc(A[k] || "") + '" placeholder="' + ph + '">') + "</label>"; };
    return '<div class="gavg">' + f("central", "Scénario central", "ex. la Fed monte en décembre puis pause", 1) + f("p_central", "Probabilité (%)", "60") + f("conf", "Confiance (1 à 3)", "2") + f("alt", "Scénario alternatif", "ex. pause dès décembre", 1) + f("p_alt", "Probabilité (%)", "40") + f("diff", "Où je diffère du marché", "", 1) + f("preuve", "Ma preuve", "", 1) + f("invalid", "Ce qui m'invaliderait", "", 1) + "</div>" +
      (lk ? '<p class="hint">🔒 Avis verrouillé le ' + esc(A.locked) + " (règle du guide : non modifiable après le calcul du score). <button type=\"button\" class=\"chip\" data-gunlock=\"1\">Nouvelle analyse (déverrouiller)</button></p>" : '<p class="hint">Remplissez avant de regarder la conclusion : l\'avis se verrouille quand vous calculez le score (partie 8).</p>');
  }
  function gCalHtml() {
    var ev = ((AUTO && AUTO.calendar && AUTO.calendar.events) || []).filter(function (e) { var t = Date.parse(e.d); return e.i === "High" && (e.c === "USD" || e.c === "EUR") && t >= Date.now() - 864e5 && t <= Date.now() + 30 * 864e5; }).sort(function (a, b) { return Date.parse(a.d) - Date.parse(b.d); });
    var rule = function (t) { return /core pce|pce price|cpi|inflation rate/i.test(t) ? ["±0,1 pt", "au-dessus = hawkish (pression or)", "en dessous = dovish (soutien or)"] : /non farm|payroll/i.test(t) ? ["±50 K", "au-dessus = hawkish", "en dessous = dovish"] : /hourly earnings|wage|employment cost/i.test(t) ? ["±0,1 pt", "au-dessus = hawkish", "en dessous = dovish"] : /\bISM\b|PMI/i.test(t) ? ["franchissement de 50", "au-dessus de 50 = hawkish", "sous 50 = dovish"] : /speech|speaks|press conference|testimony|statement/i.test(t) ? ["changement de vocabulaire", "ton plus ferme = hawkish", "ton plus souple = dovish"] : /interest rate|rate decision|deposit/i.test(t) ? ["décision vs pricing", "hausse ou ton ferme = hawkish", "baisse = dovish"] : ["consensus", "au-dessus = plutôt hawkish", "en dessous = plutôt dovish"]; };
    var soon = ev.filter(function (e) { var t = Date.parse(e.d); return t > Date.now() && t < Date.now() + 24 * 36e5; });
    return (soon.length ? '<p class="galertx">⚠ Annonce majeure dans moins de 24 h (' + esc(soon[0].c + " " + soon[0].t) + ") : pas de nouvelle position juste avant.</p>" : "") +
      '<div class="tbl"><table class="gtbl"><thead><tr><th>Date (Kinshasa)</th><th>Annonce</th><th class="r">Consensus</th><th>Seuil de surprise</th><th>Si hawkish</th><th>Si dovish</th><th class="r">Résultat</th></tr></thead><tbody>' + (ev.length ? ev.map(function (e) { var r = rule(e.t); return "<tr><td>" + new Date(e.d).toLocaleString("fr-FR", { timeZone: KIN, weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) + "</td><td><b>" + esc(e.c) + "</b> " + esc(e.t) + '</td><td class="r num">' + esc(e.f || "–") + "</td><td><small>" + r[0] + "</small></td><td><small>" + r[1] + "</small></td><td><small>" + r[2] + '</small></td><td class="r num"><b>' + esc(e.a || "à venir") + "</b></td></tr>"; }).join("") : '<tr><td colspan="7">Aucune annonce majeure USD / EUR relevée.</td></tr>') + "</tbody></table></div><p class=\"hint\">Annonces à fort impact des États-Unis et de la zone euro (calendrier du robot : environ 2 semaines à l'avance).</p>";
  }
  function gDuoHtml() {
    var u = fedUp(), d = fred("ECBDFR"), pu = AUTO && AUTO.policy && AUTO.policy.USD, pe = AUTO && AUTO.policy && AUTO.policy.EUR, today = iso(new Date());
    var nx = function (c) { var m = MEETINGS.filter(function (x) { return x.c === c && x.d >= today; })[0]; return m ? shortD(m.d) : "–"; };
    var F = fedWatchCalc(), m12 = g12m(F), man = GD.man;
    var row = function (l, a, b, gap) { return "<tr><td><b>" + l + '</b></td><td class="num">' + a + '</td><td class="num">' + b + '</td><td class="num">' + (gap || "") + "</td></tr>"; };
    var dec = function (p) { return p && p.prev !== undefined ? (p.v > p.prev ? "hausse" : p.v < p.prev ? "baisse" : "maintien") + (p.since ? " (" + gD(p.since) + ")" : "") : "–"; };
    return '<div class="tbl"><table class="gtbl"><thead><tr><th></th><th>Fed</th><th>BCE</th><th>Écart (Fed − BCE)</th></tr></thead><tbody>' +
      row("Taux directeur (BCE = dépôt)", u ? gfmt(u.v - 0.25, 2) + "–" + gfmt(u.v, 2) + " %" : "–", d ? gfmt(d.v, 2) + " %" : "–", u && d ? gBp((u.v - 0.125 - d.v) * 100) : "") +
      row("Dernière décision", dec(pu), dec(pe)) + row("Prochaine réunion", nx("USD"), nx("EUR")) +
      row("Mouvements pricés sur 12 mois", m12 ? gBp(m12.bp) : "–", '<input data-gman="ecb12" data-gf="v" value="' + esc((man.ecb12 || {}).v || "") + '" placeholder="saisie (€STR / OIS)">') +
      row("Biais", esc((man.bias || {}).v || (GUIDE_ROW("Biais de la Fed (calcul : communiqué + pricing)") || {}).v || "–"), '<select data-gman="ecbbias" data-gf="v"><option value="">–</option>' + ["hawkish", "neutre", "dovish"].map(function (o) { return "<option" + ((man.ecbbias || {}).v === o ? " selected" : "") + ">" + o + "</option>"; }).join("") + "</select>") +
      row("Projections (SEP vs services BCE)", '<input data-gman="sep" data-gf="v" value="' + esc((man.sep || {}).v || "") + '" placeholder="saisie">', '<input data-gman="ecbproj" data-gf="v" value="' + esc((man.ecbproj || {}).v || "") + '" placeholder="voir Banques centrales">') +
      "</tbody></table></div>" + '<p class="hint">Qui est le plus hawkish ? ' + ((man.bias || {}).v && (man.ecbbias || {}).v ? "Fed " + esc(man.bias.v) + ", BCE " + esc(man.ecbbias.v) + "." : "Fed " + esc((GUIDE_ROW("Biais de la Fed (calcul : communiqué + pricing)") || {}).v || "–") + " ; choisissez le biais de la BCE.") + " Une Fed plus hawkish que la BCE soutient le dollar (pression sur l'or).</p>";
  }
  var PILIERS = [["Taux réels", 25, ["1.3", "1.7"]], ["Attentes Fed", 20, ["1.2", "1.4", "1.5", "1.14"]], ["Dollar", 15, ["1.7", "1.9", "3.1", "3.2", "3.3", "3.4", "3.5", "3.6", "3.8", "3.11"]], ["Flux", 15, ["1.9", "1.15"]], ["Risque et refuge", 15, ["1.8", "1.10", "1.13", "3.9", "3.10"]], ["Positionnement", 10, ["1.9", "1.9b", "1.13"]]];
  function gAllSteps() { var L = []; GUIDE.forEach(function (p) { p.steps.forEach(function (s) { if (!s.concl) L.push(s); }); }); return L; }
  function gConcl() {
    var steps = gAllSteps(), sn = {};
    steps.forEach(function (s) { var auto = gStepNote(s), ov = GD.note["s" + s.id]; sn[s.id] = ov !== undefined && ov !== "" ? +ov : auto; s._auto = auto; });
    var P = PILIERS.map(function (p) { var v = p[2].map(function (id) { return sn[id]; }).filter(function (x) { return x !== null && x !== undefined; }), auto = v.length ? Math.max(-2, Math.min(2, Math.round(v.reduce(function (a, b) { return a + b; }, 0) / v.length))) : 0, ov = GD.note["p" + p[0]]; return { n: p[0], w: p[1], auto: auto, v: ov !== undefined && ov !== "" ? +ov : auto }; });
    var S = P.reduce(function (s, p) { return s + p.w / 100 * p.v; }, 0), bias = S >= 0.5 ? "HAUSSIER" : S <= -0.5 ? "BAISSIER" : "NEUTRE", sg = S >= 0 ? 1 : -1, al = P.filter(function (p) { return p.v !== 0 && Math.sign(p.v) === sg; }).length, conv = al >= 5 ? "forte" : al >= 3 ? "moyenne" : "faible";
    return { sn: sn, P: P, S: S, bias: bias, conv: conv, al: al, steps: steps };
  }
  function gConclHtml() {
    var C = gConcl(), sel = function (key, v, auto) { return '<select data-gnote="' + key + '">' + [2, 1, 0, -1, -2].map(function (n) { return '<option value="' + n + '"' + (v === n ? " selected" : "") + ">" + (n > 0 ? "+" : n < 0 ? "−" : "") + Math.abs(n) + (n === auto ? " (auto)" : "") + "</option>"; }).join("") + "</select>"; };
    var t1 = '<h4 class="gch4">Tableau de construction</h4><div class="tbl"><table class="gtbl"><thead><tr><th>Étape</th><th>Conclusion en une ligne</th><th class="c">Impact</th><th class="c">Note</th></tr></thead><tbody>' + C.steps.map(function (s) {
      var v = C.sn[s.id], line = GD.note["c" + s.id] || "";
      return "<tr><td><b>" + s.id + "</b> " + esc(s.t) + '</td><td><input data-gnote="c' + s.id + '" value="' + esc(line) + '" placeholder="votre conclusion"></td><td class="c">' + gSigH(v === null ? null : Math.sign(v)) + '</td><td class="c">' + sel("s" + s.id, v === null ? 0 : v, s._auto) + "</td></tr>";
    }).join("") + "</tbody></table></div>";
    var t2 = '<h4 class="gch4">Score par pilier</h4><div class="tbl"><table class="gtbl"><thead><tr><th>Pilier</th><th class="r">Poids</th><th class="c">Note (−2 à +2)</th><th class="r">Contribution</th></tr></thead><tbody>' + C.P.map(function (p) { return "<tr><td><b>" + p.n + '</b></td><td class="r num">' + p.w + ' %</td><td class="c">' + sel("p" + p.n, p.v, p.auto) + '</td><td class="r num">' + gSgn(p.w / 100 * p.v, 2) + "</td></tr>"; }).join("") + '<tr class="gtot"><td><b>Score S</b></td><td></td><td></td><td class="r num"><b>' + gSgn(C.S, 2) + "</b></td></tr></tbody></table></div>";
    var m = GD.note;
    var res = '<div class="gres ' + (C.bias === "HAUSSIER" ? "up" : C.bias === "BAISSIER" ? "down" : "") + '"><div><small>Biais XAUUSD</small><b>' + C.bias + "</b></div><div><small>Score S</small><b>" + gSgn(C.S, 2) + "</b></div><div><small>Conviction</small><b>" + C.conv + "</b><span>" + C.al + " piliers sur 6 alignés</span></div></div>" +
      '<div class="gavg"><label class="gav"><span>Invalidation (prix XAUUSD)</span><input data-gnote="invalid" value="' + esc(m.invalid || "") + '" placeholder="ex. clôture quotidienne sous 3 950 $"></label><label class="gav"><span>Phrase de conclusion</span><textarea data-gnote="phrase" rows="2" placeholder="votre conclusion">' + esc(m.phrase || "") + "</textarea></label></div>" +
      '<div class="gbtns"><button type="button" class="btn" data-ggen="1">Générer la commande</button>' + (GD.avis.locked ? "" : '<button type="button" class="btn" data-glock="1">Calculer et verrouiller mon avis</button>') + '</div><div class="gout"></div>';
    return t1 + t2 + res + '<p class="hint">Règles : S = somme (poids × note) ; S ≥ +0,5 haussier, S ≤ −0,5 baissier, sinon neutre ; conviction forte si 5-6 piliers alignés, moyenne 3-4, faible 2 ou moins. Les notes « auto » sont des propositions calculées à partir des signaux : changez-les si votre lecture diffère. Repères à valider par backtest, pas un conseil d\'investissement.</p>';
  }
  function gCommand() {
    var C = gConcl(), A = GD.avis, m = GD.note, L = [];
    L.push("BIAIS MENSUEL XAUUSD — " + new Date().toLocaleDateString("fr-FR", { timeZone: KIN, day: "numeric", month: "long", year: "numeric" }));
    L.push(""); L.push("BLOC 1");
    C.steps.filter(function (s) { return /^1\./.test(s.id); }).forEach(function (s) { var v = C.sn[s.id]; L.push(s.id + " " + s.t + " : " + (m["c" + s.id] || "(conclusion à écrire)") + " | impact " + (v > 0 ? "+" : v < 0 ? "−" : "0") + " | note " + (v === null || v === undefined ? "–" : (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v))); });
    L.push(""); L.push("BLOC 3 (États-Unis contre Europe)");
    C.steps.filter(function (s) { return /^3\./.test(s.id); }).forEach(function (s) { var v = C.sn[s.id]; L.push(s.id + " " + s.t + " : " + (m["c" + s.id] || "(conclusion à écrire)") + " | note " + (v === null || v === undefined ? "–" : (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v))); });
    L.push(""); L.push("MON AVIS (1.6) : central = " + (A.central || "–") + " (" + (A.p_central || "–") + " %, confiance " + (A.conf || "–") + ") ; alternatif = " + (A.alt || "–") + " (" + (A.p_alt || "–") + " %) ; différence avec le marché = " + (A.diff || "–") + " ; preuve = " + (A.preuve || "–") + " ; invalidation = " + (A.invalid || "–"));
    L.push(""); L.push("PILIERS : " + C.P.map(function (p) { return p.n + " " + (p.v > 0 ? "+" : p.v < 0 ? "−" : "") + Math.abs(p.v) + " (" + p.w + " %)"; }).join(" ; "));
    L.push("SCORE S = " + C.S.toFixed(2).replace(".", ",") + " → BIAIS " + C.bias + ", conviction " + C.conv + " (" + C.al + "/6 piliers alignés)");
    L.push("INVALIDATION : " + (m.invalid || "–")); L.push("CONCLUSION : " + (m.phrase || "–"));
    L.push(""); L.push("Analyse mes conclusions selon le guide (BLOC 1 et BLOC 3), signale les contradictions et ce qui manque, puis donne ton avis sur le biais et l'invalidation.");
    return L.join("\n");
  }
  function guideHtml() {
    GUIDE_MEMO = {};
    var P = GUIDE.filter(function (p) { return p.id === GD.tab; })[0] || GUIDE[0];
    var tabs = '<div class="gtabs" role="tablist">' + GUIDE.map(function (p) { return '<button type="button" role="tab" data-gtab="' + p.id + '" aria-selected="' + (p.id === P.id) + '" class="' + (p.id === P.id ? "on" : "") + '">' + p.t + "</button>"; }).join("") + "</div>";
    var tools = '<div class="gtools"><button type="button" class="chip" data-ghide="1" aria-pressed="' + GD.hide + '">' + (GD.hide ? "Afficher" : "Masquer") + " les lignes « ajout »</button><small>Signal : <b class=\"gsig p\">+</b> soutien pour l'or · <b class=\"gsig z\">0</b> neutre · <b class=\"gsig m\">−</b> pression</small></div>";
    var body = P.steps.map(function (s) {
      var inner = s.avis ? gAvisHtml() : s.geo ? gcHtml() : s.libre ? '<div class="gavg"><label class="gav"><span>Titre</span><input data-gman="libre_t" data-gf="v" value="' + esc((GD.man.libre_t || {}).v || "") + '"></label><label class="gav"><span>Outils utilisés</span><textarea data-gman="libre_o" data-gf="v" rows="2">' + esc((GD.man.libre_o || {}).v || "") + '</textarea></label><label class="gav"><span>Conclusion</span><textarea data-gman="libre_c" data-gf="v" rows="2">' + esc((GD.man.libre_c || {}).v || "") + "</textarea></label></div>" : s.cal ? gCalHtml() : s.duo ? gDuoHtml() : s.concl ? gConclHtml() : gStepTable(s);
      var n = s.concl || s.avis || s.libre ? null : gStepNote(s);
      return '<section class="gstep"><h3><span>' + s.id + "</span> " + esc(s.t) + (n !== null && n !== undefined ? ' <small class="gsn">proposition de note : ' + gSigH(n) + "</small>" : "") + "</h3>" + (s.h ? '<p class="hint">' + esc(s.h) + "</p>" : "") + inner + "</section>";
    }).join("");
    return tabs + tools + body;
  }
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-gtab],[data-ghide],[data-ggen],[data-glock],[data-gunlock],[data-gcopy]"); if (!t) return;
    if (t.dataset.gtab) { GD.tab = t.dataset.gtab; gdSave(); renderDashBlock("guide"); return; }
    if (t.dataset.ghide) { GD.hide = !GD.hide; gdSave(); renderDashBlock("guide"); return; }
    if (t.dataset.glock) { GD.avis.locked = new Date().toLocaleDateString("fr-FR", { timeZone: KIN }); gdSave(); renderDashBlock("guide"); return; }
    if (t.dataset.gunlock) { delete GD.avis.locked; gdSave(); renderDashBlock("guide"); return; }
    if (t.dataset.ggen) { var o = t.closest(".dbody") && t.closest(".dbody").querySelector(".gout"); if (o) o.innerHTML = '<textarea class="gcmd" rows="16" readonly data-notr="1">' + esc(gCommand()) + '</textarea><button type="button" class="btn" data-gcopy="1">Copier la commande</button>'; return; }
    if (t.dataset.gcopy) { var ta = t.closest(".dbody") && t.closest(".dbody").querySelector(".gcmd"); if (ta) { ta.select(); try { navigator.clipboard.writeText(ta.value); } catch (x) { document.execCommand("copy"); } t.textContent = "Copié ✓"; } }
  });
  document.addEventListener("change", function (e) {
    var t = e.target; if (!t.dataset) return;
    if (t.dataset.gman) { var k = t.dataset.gman, f = t.dataset.gf || "v"; GD.man[k] = GD.man[k] || {}; GD.man[k][f] = t.value; if (f === "v" && !GD.man[k].d) GD.man[k].d = iso(new Date()); gdSave(); if (t.tagName === "SELECT") renderDashBlock("guide"); }
    if (t.dataset.gnote) { GD.note[t.dataset.gnote] = t.value; gdSave(); if (t.tagName === "SELECT") renderDashBlock("guide"); }
    if (t.dataset.gavis && !GD.avis.locked) { GD.avis[t.dataset.gavis] = t.value; gdSave(); }
  });
  /* ---------- Fiche détaillée d'un article, rédigée par le terminal (8 nov. 2026) ----------
     On ne recopie pas le texte des journaux (droits d'auteur) : la fiche assemble le résumé publié par la source,
     les chiffres repérés dans le titre, l'annonce du calendrier correspondante, la réaction des marchés depuis
     la publication et une explication générale du sujet. */
  var RD_TOPIC = [
    [/non-?farm|payroll|jobs report|employment|unemployment|jobless|emploi|chômage/i, "Emploi", "Les chiffres de l'emploi américain font partie des plus suivis. Un emploi plus fort que prévu pousse le marché à attendre des taux plus hauts : le dollar monte souvent et l'or baisse souvent. Un chiffre faible fait en général l'inverse."],
    [/\bCPI\b|inflation|\bPCE\b|\bPPI\b|prices|prix/i, "Inflation", "L'inflation guide les banques centrales. Une inflation plus forte que prévu fait craindre des hausses de taux : le dollar et les rendements montent souvent, l'or est souvent sous pression. Une inflation plus faible fait plutôt l'inverse."],
    [/\bFed\b|FOMC|Powell|rate hike|rate cut|hausse des taux|baisse des taux|Federal Reserve|Réserve fédérale/i, "Fed et taux", "Tout ce qui change ce que le marché attend de la Fed bouge le dollar, les taux et l'or. Plus de hausses attendues : dollar plus fort et or plus faible en général. Moins de hausses : l'inverse. Voir la rubrique Taux et courbes pour les probabilités du jour."],
    [/\bECB\b|Lagarde|BCE|euro area|eurozone|zone euro/i, "BCE et euro", "Les signaux de la BCE font bouger l'euro : un ton plus ferme (hausse des taux) soutient l'euro, un ton plus souple le pèse. EUR/USD dépend de l'écart entre la BCE et la Fed."],
    [/\bBoE\b|Bank of England|Bailey|sterling|pound|livre sterling/i, "BoE et livre", "La livre réagit aux décisions et aux discours de la Banque d'Angleterre, et aux chiffres d'inflation et de salaires britanniques."],
    [/\bBoJ\b|Bank of Japan|Ueda|yen|Japan|Japon/i, "BoJ et yen", "Le yen réagit à la Banque du Japon et à l'écart de taux avec les États-Unis. En cas de stress sur les marchés, le yen sert souvent de refuge."],
    [/tariff|trade war|droits de douane|douane/i, "Commerce et droits de douane", "Les droits de douane renchérissent les importations : ils peuvent pousser l'inflation, freiner la croissance et créer de l'incertitude. L'or profite souvent de l'incertitude, et les devises des pays visés baissent souvent."],
    [/war|missile|attack|strike|military|Iran|Israel|Russia|Ukraine|guerre|attaque|conflit/i, "Géopolitique", "Les tensions géopolitiques poussent souvent vers les valeurs refuges (or, franc suisse, yen, dollar) et font monter le pétrole quand une région productrice est touchée. Voir la rubrique Géopolitique."],
    [/oil|crude|OPEC|pétrole|brut|OPEP/i, "Pétrole", "Le pétrole pèse sur l'inflation et sur les devises des pays producteurs (CAD, NOK). Une hausse du brut soutient en général le dollar canadien."],
    [/gold|bullion|\bor\b|XAU/i, "Or", "L'or monte en général quand les taux réels baissent, quand le dollar faiblit ou quand l'incertitude augmente. Il baisse souvent quand le marché attend des taux plus hauts."],
    [/\bAI\b|Nvidia|tech|chip|semiconductor|\bIA\b|Nasdaq/i, "Actions technologiques", "Les grandes valeurs technologiques pèsent lourd dans le Nasdaq. Une forte baisse peut faire fuir vers les refuges (yen, franc suisse, obligations) et peser sur les devises liées au risque (AUD, NZD)."]
  ];
  var RD_MK = { USD: ["dxy", "Dollar (DXY)", ".DXY", 1], EUR: ["EURUSD", "EUR/USD", "EUR=", 1], GBP: ["GBPUSD", "GBP/USD", "GBP=", 1], JPY: ["USDJPY", "USD/JPY", "JPY=", 1], CHF: ["USDCHF", "USD/CHF", "CHF=", 1], AUD: ["AUDUSD", "AUD/USD", "AUD=", 1], CAD: ["USDCAD", "USD/CAD", "CAD=", 1], NZD: ["NZDUSD", "NZD/USD", "NZD=", 1], XAU: ["gold", "Or", "@GC.1", 1], NAS: ["nq", "Nasdaq 100", "@ND.1", 1], OIL: ["oil", "Pétrole WTI", "@CL.1", 1], US10: ["us10", "Taux US 10 ans", "US10Y", 0] };
  function rdMoves(it) {
    var t0 = it.ts ? Date.parse(it.ts) : it.d ? Date.parse(it.d + "T12:00:00Z") : null; if (!t0 || isNaN(t0)) return "";
    var keys = (it.a || []).slice(), txt = it.t + " " + (it.x || "");
    if (/Nasdaq|tech|Nvidia|AI\b|stocks|actions/i.test(txt)) keys.push("NAS");
    if (/oil|crude|pétrole|OPEC/i.test(txt)) keys.push("OIL");
    if (/yield|Treasur|rendement|taux/i.test(txt)) keys.push("US10");
    ["XAU", "USD"].forEach(function (k) { if (keys.indexOf(k) < 0) keys.push(k); });
    keys = keys.filter(function (k, i) { return RD_MK[k] && keys.indexOf(k) === i; }).slice(0, 6);
    var cells = keys.map(function (k) {
      var m = RD_MK[k], s = AUTO && AUTO.intraday && AUTO.intraday[m[0]] && AUTO.intraday[m[0]].c; if (!s) return "";
      var v0 = null, pts = [];
      s.forEach(function (r) { var te = Date.parse(r[0]) + 36e5; if (te <= t0) v0 = r[1]; else pts.push(r[1]); });
      if (v0 === null) return "";
      var q = LIVE.q[m[2]], v1 = q && liveFresh(q) ? q.v : (pts.length ? pts[pts.length - 1] : null); if (v1 === null) return "";
      pts.unshift(v0); pts.push(v1);
      var ch = m[3] ? (v1 / v0 - 1) * 100 : (v1 - v0) * 100, mn = Math.min.apply(null, pts), mx = Math.max.apply(null, pts), n = pts.length;
      var sp = '<svg viewBox="0 0 100 28" preserveAspectRatio="none" aria-hidden="true"><polyline fill="none" stroke="' + (ch >= 0 ? "#3ddc97" : "#ff5c4f") + '" stroke-width="1.6" vector-effect="non-scaling-stroke" points="' + pts.map(function (y, i) { return (i / (n - 1) * 100).toFixed(1) + "," + (2 + (mx - y) / ((mx - mn) || 1) * 24).toFixed(1); }).join(" ") + '"/></svg>';
      return '<div class="rdmv"><small>' + m[1] + '</small><b class="num ' + cls(ch) + '">' + (m[3] ? pct(ch) : (ch >= 0 ? "+" : "−") + fmt(Math.abs(ch), 1) + " pb") + "</b>" + sp + "</div>";
    }).filter(Boolean);
    if (!cells.length) return "";
    var age = (Date.now() - t0) / 36e5;
    return '<div class="rdsec"><h4>Réaction des marchés depuis la publication</h4><div class="rdmvs">' + cells.join("") + '</div><p class="hint">Variation entre la dernière cotation horaire avant la publication et ' + (age < 72 ? "maintenant" : "la dernière cotation") + " (" + (age < 48 ? Math.round(age) + " h plus tard" : Math.round(age / 24) + " jours plus tard") + "). D'autres nouvelles ont pu jouer entre-temps.</p></div>";
  }
  function rdFigures(it) { /* chiffres « publié contre attendu » repérés dans le titre et le résumé */
    var txt = it.t + " " + (it.x || ""), out = [], rx = /([+−-]?\d[\d.,]*\s*(?:K|M|B|%|bps?|pb)?)\s*(?:vs\.?|versus|contre)\s*([+−-]?\d[\d.,]*\s*(?:K|M|B|%|bps?|pb)?)\s*(?:expected|attendus?|prévus?|estimate[sd]?|consensus|est\.?)/gi, m;
    while ((m = rx.exec(txt)) && out.length < 3) out.push([m[1].trim(), m[2].trim()]);
    var ev = null, t0 = it.ts ? Date.parse(it.ts) : null;
    if (t0) ev = ((AUTO && AUTO.calendar && AUTO.calendar.events) || []).filter(function (e) { var x = Date.parse(e.d); return e.a && x <= t0 + 5 * 6e4 && x >= t0 - 3 * 36e5 && (e.i === "High" || e.i === "Medium") && (it.a || []).indexOf(e.c) >= 0; }).sort(function (a, b) { return Math.abs(Date.parse(a.d) - t0) - Math.abs(Date.parse(b.d) - t0); }).slice(0, 3);
    if (!out.length && !(ev && ev.length)) return "";
    var h = '<div class="rdsec"><h4>Les chiffres</h4>';
    if (out.length) h += '<div class="rdfig">' + out.map(function (f) { var a = cfNum(f[0]), b = cfNum(f[1]), d = a !== null && b !== null ? a - b : null; return '<div><small>Publié</small><b>' + esc(f[0]) + "</b><small>Attendu</small><b>" + esc(f[1]) + "</b>" + (d !== null ? '<span class="' + (d > 0 ? "up" : d < 0 ? "down" : "") + '">' + (d > 0 ? "Au-dessus des attentes" : d < 0 ? "En dessous des attentes" : "Conforme aux attentes") + "</span>" : "") + "</div>"; }).join("") + "</div>";
    if (ev && ev.length) h += '<table class="mini"><thead><tr><th>Annonce du calendrier</th><th class="r">Réel</th><th class="r">Prévu</th><th class="r">Précédent</th></tr></thead><tbody>' + ev.map(function (e) { return "<tr><td><b>" + esc(e.c) + "</b> " + esc(e.t) + ' <small>' + new Date(e.d).toLocaleTimeString("fr-FR", { timeZone: KIN, hour: "2-digit", minute: "2-digit" }) + '</small></td><td class="r num"><b>' + esc(e.a) + '</b></td><td class="r num">' + esc(e.f || "–") + '</td><td class="r num">' + esc(e.p || "–") + "</td></tr>"; }).join("") + "</tbody></table>";
    return h + "</div>";
  }
  function rdBank(it) { /* fiche de la prévision d'une banque : cible, révision, écart avec le cours, comparaison avec les autres banques */
    var A = (AUTO && AUTO.consensus_auto) || [], latest = {};
    A.filter(function (c) { return c.asset === it.asset && typeof c.v === "number" && ageDays(c.d) <= 120; }).forEach(function (c) { if (!latest[c.bank] || latest[c.bank].d < c.d) latest[c.bank] = c; });
    var L = Object.keys(latest).map(function (k) { return latest[k]; }).sort(function (a, b) { return b.v - a.v; });
    var lq = function (sym, ds) { var q = LIVE.q[sym]; return q ? q.v : (dSeries(ds) ? dSeries(ds).last[1] : null); };
    var now = it.asset === "gold" ? lq("XAU=", "gold") : it.asset === "eurusd" ? lq("EUR=", "eur") : null, dec = it.asset === "gold" ? 0 : it.asset === "eurusd" ? 4 : 2, unit = it.asset === "gold" ? " $" : it.asset === "eurusd" ? "" : " %";
    var name = (typeof CONS_ASSET !== "undefined" && CONS_ASSET[it.asset]) || it.asset, gap = now && typeof it.v === "number" ? (it.v / now - 1) * 100 : null;
    var vals = L.map(function (c) { return c.v; }).sort(function (a, b) { return a - b; }), med = vals.length ? (vals.length % 2 ? vals[(vals.length - 1) / 2] : (vals[vals.length / 2 - 1] + vals[vals.length / 2]) / 2) : null;
    var mx = Math.max.apply(null, vals.concat(now ? [now] : [])), mn = Math.min.apply(null, vals.concat(now ? [now] : []));
    var bar = function (v) { return Math.round(((v - mn) / ((mx - mn) || 1)) * 80 + 20); };
    return '<div class="rdsec"><h4>La prévision de ' + esc(it.bank) + "</h4>" +
      '<div class="rdfig"><div><small>Actif</small><b>' + esc(name) + "</b><small>Cible</small><b>" + (typeof it.v === "number" ? fmtN(it.v, dec) + unit : "–") + "</b><small>Révision</small><b class=\"" + (it.rev === "hausse" ? "up" : it.rev === "baisse" ? "down" : "") + "\">" + (it.rev === "hausse" ? "▲ relevée" : it.rev === "baisse" ? "▼ abaissée" : it.rev === "maintien" ? "= maintenue" : "non précisée") + "</b>" +
      (gap !== null ? '<small>Écart avec le cours</small><b class="' + cls(gap) + '">' + pct(gap) + "</b><span>Cours actuel : " + fmtN(now, dec) + unit + (med !== null ? " · médiane des banques : " + fmtN(med, dec) + unit : "") + "</span>" : "") + "</div></div>" +
      (L.length > 1 ? '<h4 style="margin-top:12px">Les autres banques sur ' + esc(name) + '</h4><div class="rdbars">' + L.map(function (c) { return '<div class="' + (c.bank === it.bank ? "on" : "") + '"><span>' + esc(c.bank) + '</span><i style="width:' + bar(c.v) + '%"></i><b class="num">' + fmtN(c.v, dec) + unit + "</b><small>" + shortD(c.d) + "</small></div>"; }).join("") + (now ? '<div class="now"><span>Cours actuel</span><i style="width:' + bar(now) + '%"></i><b class="num">' + fmtN(now, dec) + unit + "</b><small>maintenant</small></div>" : "") + "</div>" : "") +
      '<p class="hint">Prévision relevée automatiquement dans un titre de presse le ' + shortD(it.d).replace(/\.$/, "") + ". C'est une opinion de la banque, pas une donnée ; vérifiez l'horizon (date visée) dans l'article.</p></div>";
  }
  function rdTopic(it) {
    var txt = it.t + " " + (it.x || ""), T = RD_TOPIC.filter(function (r) { return r[0].test(txt); }).slice(0, 2);
    return T.length ? '<div class="rdsec"><h4>Pourquoi c\'est important</h4>' + T.map(function (r) { return '<p><b>' + r[1] + " :</b> " + r[2] + "</p>"; }).join("") + '<p class="hint">Explication générale rédigée par le terminal, pas une prévision ni un conseil.</p></div>' : "";
  }
  /* Texte complet quand la source le publie elle-même en entier dans son fil RSS (investingLive) :
     lu par le navigateur au moment de la lecture, comme un lecteur de flux, jamais recopié dans le dépôt. */
  function rdFullHtml(raw) {
    var d = new DOMParser().parseFromString("<div>" + raw + "</div>", "text/html"), out = [];
    Array.prototype.forEach.call(d.body.querySelectorAll("p, li, h2, h3, h4, blockquote"), function (el) {
      if (el.closest("li") && el.tagName !== "LI") return;
      var t = el.textContent.replace(/\s+/g, " ").trim(); if (!t || t.length < 2) return;
      out.push(el.tagName === "LI" ? "<li>" + esc(t) + "</li>" : /^H/.test(el.tagName) ? "<h5>" + esc(t) + "</h5>" : "<p>" + esc(t) + "</p>");
    });
    if (!out.length) { var t = d.body.textContent.replace(/\s+/g, " ").trim(); if (t) out.push("<p>" + esc(t) + "</p>"); }
    return out.join("").replace(/(<li>[\s\S]*?<\/li>)+/g, function (m) { return "<ul>" + m + "</ul>"; });
  }
  /* Mode lecture : le navigateur demande la page publique de l'article à un service de lecture gratuit (r.jina.ai, CORS ouvert,
     vérifié le 8 nov. 2026) qui renvoie le texte propre. Rien n'est stocké dans le dépôt ; pas de contournement d'abonnement :
     si la page est réservée aux abonnés, seul le début public s'affiche. */
  function rdMdHtml(md) {
    var body = String(md).split(/Markdown Content:\s*/)[1] || md, out = [], stop = /^(Subscribe|Sign up|Related|Read more|More from|Watch:|WATCH:|Get this delivered|Advertisement|Recommended|Share this|Follow us|©|Copyright)/i;
    var lines = body.split(/\n+/), n = 0;
    for (var i = 0; i < lines.length && n < 80; i++) {
      var l = lines[i].trim(); if (!l) continue;
      if (stop.test(l) && out.length > 3) break;
      l = l.replace(/!\[[^\]]*\]\([^)]*\)/g, "").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/[*_]{1,3}([^*_]+)[*_]{1,3}/g, "$1").trim();
      if (!l || /^(watch now|skip navigation|key points|listen|share|close|menu|advertisement)$/i.test(l) || /^[-=_*]{3,}$/.test(l)) continue;
      if (/^#{1,6}\s/.test(l)) { var h = l.replace(/^#+\s*/, ""); if (h.length > 3 && out.length) out.push("<h5>" + esc(h) + "</h5>"); continue; }
      if (/^[-*+]\s|^\d+\.\s/.test(l)) { var li = l.replace(/^([-*+]|\d+\.)\s*/, ""); if (li.length > 20) { out.push("<li>" + esc(li) + "</li>"); n++; } continue; }
      if (l.length < 40 && !/[.!?»"]$/.test(l)) continue;
      out.push("<p>" + esc(l) + "</p>"); n++;
    }
    return out.join("").replace(/(<li>[\s\S]*?<\/li>)+/g, function (m) { return "<ul>" + m + "</ul>"; });
  }
  /* Lecteur d'articles (8 nov. 2026) : plusieurs services de lecture gratuits essayés l'un après l'autre.
     1) r.jina.ai (texte propre) ; 2) relais publics qui renvoient la page HTML, dont le texte est extrait ici même
     (données structurées « articleBody », puis le bloc qui contient le plus de paragraphes). Le dernier service qui a marché passe en premier. */
  function rdExtract(html) {
    var doc; try { doc = new DOMParser().parseFromString(html, "text/html"); } catch (e) { return ""; }
    var esc2 = function (t) { return esc(String(t).replace(/\s+/g, " ").trim()); }, paras = [];
    [].slice.call(doc.querySelectorAll('script[type="application/ld+json"]')).some(function (sc) {
      try {
        var walk = function (o) { if (!o || typeof o !== "object") return null; if (typeof o.articleBody === "string" && o.articleBody.length > 300) return o.articleBody; var r = null; (Array.isArray(o) ? o : Object.keys(o).map(function (k) { return o[k]; })).some(function (v) { r = walk(v); return r; }); return r; };
        var txt = sc.textContent, js; try { js = JSON.parse(txt); } catch (e1) { js = JSON.parse(txt.replace(/\r?\n/g, "\\n").replace(/[\u0000-\u001f]/g, " ")); } var body = walk(js);
        if (body) { paras = body.split(/\n+/).map(function (x) { return x.trim(); }).filter(function (x) { return x.length > 1; }); if (paras.length < 3) paras = body.match(/(?:[^.!?]+[.!?]+["»]?\s*){1,3}/g) || [body]; return true; }
      } catch (e) { /* JSON illisible */ }
      return false;
    });
    if (paras.length >= 2) return paras.map(function (x) { return "<p>" + esc2(x) + "</p>"; }).join("");
    [].slice.call(doc.querySelectorAll("script,style,noscript,nav,header,footer,aside,form,figure,iframe,svg,button,[role=navigation],[aria-hidden=true],.newsletter,.related,.share,.social,.ad,.advert,.promo")).forEach(function (x) { x.remove(); });
    var best = null, score = 0;
    [].slice.call(doc.querySelectorAll("article, [itemprop=articleBody], main, .article-body, .article__body, .story-body, .wysiwyg, .entry-content, .post-content, section, div")).forEach(function (el) {
      var ps = [], t = 0; try { ps = [].slice.call(el.querySelectorAll(":scope > p, :scope > div > p, :scope > section > p")); } catch (e) { ps = [].slice.call(el.getElementsByTagName("p")); }
      ps.forEach(function (q) { var l = q.textContent.trim().length; if (l >= 60) t += l; });
      if (t > score) { score = t; best = el; }
    });
    if (!best || score < 500) return "";
    var out = [];
    [].slice.call(best.querySelectorAll("p, h2, h3, li")).forEach(function (q) {
      var tx = q.textContent.replace(/\s+/g, " ").trim(); if (!tx) return;
      if (/^H[23]$/.test(q.tagName)) { if (tx.length < 120) out.push("<h5>" + esc(tx) + "</h5>"); }
      else if (q.tagName === "LI") { if (tx.length > 40 && q.closest("p") === null) out.push("<p>• " + esc(tx) + "</p>"); }
      else if (tx.length >= 30 && !/^(advertisement|publicité|sign up|subscribe|read more|lire aussi)/i.test(tx)) out.push("<p>" + esc(tx) + "</p>");
    });
    return out.length >= 3 ? out.join("") : "";
  }
  var RD_SVC = [
    { id: "jina", u: function (x) { return "https://r.jina.ai/" + x; }, md: 1, h: { "X-Retain-Images": "none", "X-Target-Selector": "article, [itemprop=articleBody], .ArticleBody-articleBody, .article-body, .wysiwyg, main", "X-Remove-Selector": "nav, header, footer, aside, figure, form, .newsletter, .related, .RelatedContent, .social, .share" } },
    { id: "relais", race: [{ id: "allorigins", u: function (x) { return "https://api.allorigins.win/raw?url=" + encodeURIComponent(x); } }, { id: "codetabs", u: function (x) { return "https://api.codetabs.com/v1/proxy/?quest=" + encodeURIComponent(x); } }] },
    { id: "jina2", u: function (x) { return "https://r.jina.ai/" + x; }, md: 1 }
  ];
  /* pages anti-robot ou réservées aux abonnés renvoyées à la place de l'article : jamais affichées comme « article complet » */
  var RD_BLOCK = /not a robot|are you a robot|are you human|verify you are human|captcha|access denied|block reference id|unusual activity|enable javascript and cookies|supports javascript and cookies|press (&amp;|&) hold|subscribe to (continue|read)|already a subscriber|this content is for subscribers|403 forbidden|attention required|bloomberg anywhere|request a demo|demande de démonstration|customer support|support client|bloomberg professional services|sign in to (continue|read)|create a free account|register to read|to read the full (story|article)/i;
  var RD_WIN = "";
  function rdSvcOrder() { var last = ""; try { last = localStorage.getItem("mf-rdsvc") || ""; } catch (e) { /* stockage indisponible */ } return RD_SVC.slice().sort(function (a, b) { return (b.id === last) - (a.id === last); }); }
  function rdFetchSvc(svc, url) {
    if (svc.race) return new Promise(function (ok, ko) { /* relais lancés en même temps : le premier texte valide gagne */
      var left = svc.race.length, won = false; svc.race.forEach(function (r) { rdFetchSvc(r, url).then(function (h) { if (won) return; won = true; RD_WIN = r.id; ok(h); }, function () { if (--left === 0) ko(new Error("relais")); }); });
    });
    var c = typeof AbortController === "function" ? new AbortController() : null, tm = setTimeout(function () { if (c) c.abort(); }, svc.md ? 20000 : 25000);
    var opt = { signal: c ? c.signal : undefined }; if (svc.h) opt.headers = svc.h;
    return fetch(svc.u(url), opt).then(function (r) { clearTimeout(tm); if (!r.ok) throw new Error("http " + r.status); return r.text(); }).then(function (t) {
      var h = svc.md ? rdMdHtml(t) : rdExtract(t);
      if (!h || (h.match(/<p>/g) || []).length < 3 || h.replace(/<[^>]+>/g, "").length < 400) throw new Error("vide");
      if (RD_BLOCK.test(h.replace(/<[^>]+>/g, " "))) throw new Error("bloqué");
      return h;
    }, function (e) { clearTimeout(tm); throw e; });
  }
  /* Articles réservés aux abonnés (Bloomberg, Reuters…) : même information chez un média dont la page est publique.
     1) équivalent trouvé par le robot (Google Actualités, champ « alt ») ; 2) titre proche dans le fil du terminal. */
  var RD_PW = /(^|\.)(bloomberg|bgov|businessweek|reuters|wsj|ft|barrons|marketwatch|nytimes|washingtonpost|economist|nikkei|businessinsider)\.(com|co\.uk|net)$/;
  function rdHost(u) { try { return new URL(u).hostname.replace(/^www\./, ""); } catch (e) { return ""; } }
  function rdWords(t) { var st = { the: 1, and: 1, for: 1, with: 1, from: 1, after: 1, over: 1, amid: 1, says: 1, said: 1, into: 1, than: 1, its: 1, that: 1, this: 1, are: 1, was: 1, new: 1 }; return (String(t).toLowerCase().match(/[a-z0-9$%']{3,}/g) || []).filter(function (w) { return !st[w]; }); }
  function rdAltLocal(it) {
    var w = rdWords(it.t); if (w.length < 3) return null; var W = {}; w.forEach(function (x) { W[x] = 1; }); var best = null, bs = 0;
    allNews().forEach(function (x) { if (x && x.alt && x.alt.l && RD_PW.test(rdHost(x.l || ""))) x = { l: x.alt.l, src: x.alt.s, t: x.t }; /* titre abonnés déjà relié à un article public */ if (!x.l || x.l === it.l || RD_PW.test(rdHost(x.l)) || /news\.google\.com/.test(x.l)) return; var w2 = rdWords(x.t), inter = 0, U = {}; w2.forEach(function (y) { if (W[y]) inter++; U[y] = 1; }); w.forEach(function (y) { U[y] = 1; }); var sc = inter / Math.max(1, Object.keys(U).length); if (sc > bs) { bs = sc; best = x; } });
    return best && bs >= 0.4 ? { l: best.l, s: best.src || rdHost(best.l), t: best.t } : null;
  }
  function rdReader(it, tryN) {
    var box = $("rdFull"); if (!box) return;
    LN.art = LN.art || {}; tryN = tryN || 0;
    if (!tryN) { try { var cache = JSON.parse(localStorage.getItem("mf-art") || "{}"); if (cache[it.l]) { if (RD_BLOCK.test(String(cache[it.l].h).replace(/<[^>]+>/g, " "))) { delete cache[it.l]; delete LN.art[it.l]; localStorage.setItem("mf-art", JSON.stringify(cache)); } else LN.art[it.l] = cache[it.l].h; } } catch (e) { /* stockage indisponible */ } }
    if (LN.art[it.l] && RD_BLOCK.test(String(LN.art[it.l]).replace(/<[^>]+>/g, " "))) delete LN.art[it.l];
    var show = function (h, how) { if (!$("rdFull") || $("reader")._it !== it) return; box.innerHTML = '<h4>Article complet</h4><div class="rdbody">' + h + '</div><p class="hint">' + how + "</p>"; box.hidden = false; var s = $("rdSum"); if (s) s.hidden = true; };
    if (LN.art[it.l]) return show(LN.art[it.l], "Mode lecture (texte de la page publique, traduit automatiquement).");
    var realU = typeof it.u === "string" && /^https?:/.test(it.u) ? it.u : ""; /* dans le fil, « u » signale une news urgente (vrai / faux), pas une adresse */
    if (/news\.google\.com/.test(it.l) && !realU) { box.hidden = false; box.innerHTML = '<p class="hint">L\'adresse de cet article sera retrouvée au prochain passage du robot ; en attendant, la fiche ci-dessous résume la prévision.</p>'; return; }
    var url = realU || it.l, pw = RD_PW.test(rdHost(url)), alt = pw ? (it.alt && it.alt.l ? it.alt : rdAltLocal(it)) : null;
    /* abonnés : l'article public équivalent d'abord (rapide et lisible), la page d'origine ensuite */
    var altL = alt ? [alt].concat(it.alt === alt ? (it.alts || []) : []) : [];
    if (pw && it.alt) { var loc = rdAltLocal(it); if (loc && !altL.some(function (a) { return a.l === loc.l; })) altL.push(loc); } /* titre proche du fil en dernier recours */
    var own = pw ? ' <a class="chip" data-ext="1" href="' + esc(url) + '" target="_blank" rel="noopener">Lire l\'original sur ' + esc((it.src || rdHost(url)).replace(/ (Monde|Politique|Économie)$/, "")) + " avec mon compte</a>" : "";
    var targets = altL.length ? altL.map(function (a) { return { u: a.l, alt: a }; }) : pw ? [] : [{ u: url }], ti = 0, list = [{ id: "tous", race: rdSvcOrder().filter(function (x) { return x.id !== "jina2"; }) }], i = 0;
    if (pw && !alt) tryN = 1; /* rien à lire : message tout de suite, sans attente */
    var step = function () {
      if (!$("rdFull") || $("reader")._it !== it) return;
      if (i >= list.length) { ti++; i = 0; }
      if (ti >= targets.length) {
        if (tryN < 1) { box.innerHTML = '<div class="rdload"><i></i><i></i><i></i></div><p class="hint">Les services de lecture sont chargés, nouvel essai dans quelques secondes…</p>'; setTimeout(function () { rdReader(it, tryN + 1); }, 5000); return; }
        box.innerHTML = '<p class="hint">' + (pw ? "Le texte de cet article est réservé aux abonnés de " + esc(it.src || "la source") + (alt ? "" : " et aucun média public n'a encore repris cette information") + " : le résumé et la fiche détaillée sont ci-dessous." + own : "Le texte complet de cet article n'a pas pu être lu (page protégée ou services de lecture indisponibles). Le résumé et la fiche détaillée sont ci-dessous.") + ' <button type="button" class="chip" data-rdretry="1">Réessayer</button></p>';
        return;
      }
      var tg = targets[ti], svc = list[i++];
      box.hidden = false; box.innerHTML = '<div class="rdload"><i></i><i></i><i></i></div><p class="hint">' + (tg.alt ? "Article réservé aux abonnés de " + esc(it.src || "la source") + " : chargement de la même information publiée par " + esc(tg.alt.s) + (targets.length > 1 ? " (source " + (ti + 1) + " sur " + targets.length + ")" : "") + "…" : "Chargement de l'article complet…") + "</p>";
      rdFetchSvc(svc, tg.u).then(function (h) {
        if (tg.alt) h = '<p class="rdalt"><b>Même information, article public de ' + esc(tg.alt.s) + "</b> : « " + esc(tg.alt.t) + " ». L'article d'origine de " + esc(it.src || "la source") + " est réservé à ses abonnés." + own + "</p>" + h;
        LN.art[it.l] = h;
        try { localStorage.setItem("mf-rdsvc", RD_WIN || svc.id); var cache = JSON.parse(localStorage.getItem("mf-art") || "{}"), ks = Object.keys(cache); cache[it.l] = { h: h, t: Date.now() }; if (ks.length > 40) ks.sort(function (a, b) { return cache[a].t - cache[b].t; }).slice(0, ks.length - 40).forEach(function (k) { delete cache[k]; }); localStorage.setItem("mf-art", JSON.stringify(cache)); } catch (e) { /* stockage plein */ }
        show(h, "Mode lecture : texte de la page publique de " + esc(tg.alt ? tg.alt.s : (it.src || "la source")) + ", traduit automatiquement.");
      }).catch(step);
    };
    step();
  }
  function rdLoadFull(it) {
    var box = $("rdFull"); if (!box) return;
    var show = function (raw) { if (!$("rdFull") || $("reader")._it !== it) return; var h = rdFullHtml(raw); if (!h) return; box.innerHTML = '<h4>Article complet</h4><div class="rdbody">' + h + '</div><p class="hint">Texte complet publié par ' + esc(it.src) + " dans son propre fil d'actualité, affiché ici comme dans un lecteur de flux (traduit automatiquement).</p>"; box.hidden = false; var s = $("rdSum"); if (s) s.hidden = true; };
    if (LN.full && LN.full[it.l]) return show(LN.full[it.l]);
    box.hidden = false; box.innerHTML = '<p class="hint">Chargement de l\'article complet…</p>';
    lnGet("https://api.rss2json.com/v1/api.json?rss_url=" + encodeURIComponent("https://investinglive.com/feed/news"), 10000).then(function (x) {
      var j = JSON.parse(x); LN.full = LN.full || {}; (j.items || []).forEach(function (i) { if (i.link && i.content) LN.full[i.link] = i.content; });
      if (LN.full[it.l]) show(LN.full[it.l]); else rdReader(it);
    }).catch(function () { rdReader(it); });
  }
  function rdOpen(href, label) {
    var box = $("reader"); if (!box) return;
    var tm = String(href).match(/translate\.google\.com\/translate\?.*?[?&]u=([^&]+)/), orig = tm ? decodeURIComponent(tm[1]) : href;
    var it = rdIndex()[orig] || { t: label || orig, l: orig, src: "", x: "", a: [] };
    var host = ""; try { host = new URL(orig).hostname.replace(/^www\./, ""); } catch (e) { /* adresse invalide */ }
    var when = it.ts ? new Date(Date.parse(it.ts)).toLocaleString("fr-FR", { timeZone: KIN, weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }) : it.d ? longD(it.d) : "";
    var yt = rdYt(orig);
    var body = yt ? '<div class="rdvid"><iframe src="https://www.youtube-nocookie.com/embed/' + yt + '?autoplay=1&rel=0" title="Vidéo" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe></div>' :
      '<div id="rdBank"></div><div class="rdsec rdfull" id="rdFull" hidden></div><div class="rdsec" id="rdSum"><h4>Résumé publié par ' + esc(it.src || host) + '</h4><p class="rdx" id="rdX">' + (it.x ? esc(it.x.length >= 390 ? it.x.replace(/\s+\S*$/, "") + "…" : it.x) : "Cette source ne publie que le titre dans son fil : le terminal complète avec les chiffres, la réaction des marchés et l'explication ci-dessous.") + "</p></div>" + rdFigures(it) + rdMoves(it) + rdTopic(it);
    box.innerHTML = '<div class="rdbg" data-rdclose="1"></div><div class="rdpan" role="document"><div class="rdtop"><span class="rdsrc">' + esc(it.src || host) + (when ? " · " + when + " (Kinshasa)" : "") + '</span><button type="button" class="btn rdx-close" data-rdclose="1" aria-label="Fermer">✕</button></div>' +
      '<h2 class="rdt" id="rdT">' + esc(it.t) + "</h2>" + (it.a && it.a.length ? '<div class="rdtags">' + it.a.map(function (a) { return "<span>" + esc(a) + "</span>"; }).join("") + "</div>" : "") +
      '<p class="rdfr" id="rdFr" hidden></p>' + body +
      '' + rdRelated(it) + '<p class="rdsrcl">' + (yt ? "Vidéo lue dans le terminal. " : (/financialjuice/i.test(orig) ? "FinancialJuice ne publie que des flashs d'une ligne. Page d'origine : " : "Page d'origine : ")) + '<a data-ext="1" href="' + esc(orig) + '" target="_blank" rel="noopener">' + (yt ? "voir sur YouTube" : "le lire là-bas") + "</a>.</p>" + '<p class="hint" hidden>' + (yt ? "Vidéo lue dans le terminal." : "Vous restez dans le terminal. Le bouton « Ouvrir » affiche la page d'origine dans un nouvel onglet ; revenez ici en fermant cet onglet.") + "</p></div>";
    box.hidden = false; document.body.classList.add("rdon");
    box._back = document.activeElement; var c = box.querySelector(".rdx-close"); if (c) c.focus();
    box._it = it;
    if (!yt && /investinglive\.com/i.test(orig) && !/financialjuice/i.test(orig)) rdLoadFull(it);
    else if (!yt && /^https?:\/\//i.test(orig) && !/financialjuice\.com|translate\.google/i.test(orig)) rdReader(it);
    var bk = $("rdBank"); if (bk && it.bank) bk.outerHTML = rdBank(it);
  }
  function rdDoTr() {
    var box = $("reader"), it = box && box._it; if (!it) return;
    var fr = $("rdFr"), b = box.querySelector("[data-rdtr]"); if (b) { b.disabled = true; b.textContent = "Traduction…"; }
    Promise.all([rdTr(it.t), rdTr(it.x)]).then(function (r) {
      if (!$("rdFr") || box._it !== it) return;
      fr.hidden = false; fr.innerHTML = '<small>En français (traduction automatique)</small>' + esc(r[0]) + (r[1] ? '<span class="rdxfr">' + esc(r[1]) + "</span>" : "");
      if (b) { b.textContent = "Traduit"; }
    }).catch(function () { if (b) { b.disabled = false; b.textContent = "Traduction indisponible, réessayer"; } });
  }
  function rdRelated(it) { /* autres news sur le même sujet (même devise ou mots communs), pour lire la suite sans quitter le terminal */
    var STOP = /^(about|after|again|against|amid|could|first|their|there|these|those|which|while|would|years?|today|says?|said|report|reports|rules|people|world|still|other|being|where|since|under|could|should|change|changed|latest|news|update|record|today|times|world|leaders?|week|month|expected|estimate|estimates|forecast|january|february|march|april|june|july|august|september|october|november|december|versus|million|billion|percent)$/;
    var words = (String(it.t).toLowerCase().match(/[a-z]{5,}/g) || []).filter(function (w) { return !STOP.test(w); }), A = it.a || [];
    var L = allNews().filter(function (x) { if (x.l === it.l) return false; var sc = 0, wm = 0; (x.a || []).forEach(function (a) { if (A.indexOf(a) >= 0) sc += 1; }); var lg = 0; words.forEach(function (w) { if (new RegExp("\\b" + w + "\\b").test(String(x.t).toLowerCase())) { sc += 2; wm++; if (w.length >= 7) lg++; } }); x._sc = sc; return wm >= 2 || lg >= 1 || (wm >= 1 && sc >= 3); }).sort(function (a, b) { return b._sc - a._sc || flashTime(b) - flashTime(a); }).slice(0, 5);
    return L.length ? '<div class="rdrel"><h4>Sur le même sujet</h4><ul class="flash">' + L.map(function (x) { return '<li><span class="ft num">' + new Date(flashTime(x)).toLocaleString("fr-FR", { timeZone: KIN, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) + '</span><a href="' + esc(x.l) + '" target="_blank" rel="noopener">' + esc(x.t) + "</a>" + (x.x ? '<p class="fx">' + esc(x.x.slice(0, 180)) + "</p>" : "") + '<span class="fs">' + esc(x.src) + "</span></li>"; }).join("") + "</ul></div>" : "";
  }
  function rdClose() { var box = $("reader"); if (!box || box.hidden) return; box.hidden = true; box.innerHTML = ""; document.body.classList.remove("rdon"); if (box._back && box._back.focus) try { box._back.focus(); } catch (e) { /* élément disparu */ } }
  document.addEventListener("click", function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey) return;
    var c = e.target.closest && e.target.closest("[data-rdclose],[data-rdtr],[data-rdretry]");
    if (c) { if (c.dataset.rdretry) { var bx = $("reader"); if (bx && bx._it) rdReader(bx._it, 0); } else if (c.dataset.rdtr) rdDoTr(); else rdClose(); return; }
    var a = e.target.closest && e.target.closest("a[href]"); if (!a || a.dataset.ext || (a.closest(".rdpan") && !a.closest(".rdrel")) || a.closest(".tradingview-widget-container")) return; /* « Sur le même sujet » s'ouvre aussi dans le lecteur */
    var h = a.getAttribute("href") || ""; if (!/^https?:\/\//i.test(h)) return;
    if (/philippembulu1-dot\.github\.io\/macro-forex/i.test(h)) return;
    e.preventDefault(); rdOpen(h, a.textContent.trim());
  }, true);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") rdClose(); });
  /* ---------- Traduction automatique en français de tout le texte anglais du site (6 nov. 2026) ----------
     Service de traduction Google gratuit et sans clé (translate.googleapis.com, client « gtx »), CORS ouvert vérifié depuis le site.
     Les titres anglais (news, analyses, communiqués, vidéos, calendrier…) sont traduits dès leur affichage ; l'original reste visible
     au survol (info-bulle). Mémoire locale pour ne pas retraduire. Bouton « FR / EN » pour revenir aux textes d'origine. */
  var TRX = { on: true, c: {}, out: {}, q: [], qs: {}, busy: false, tm: null, nodes: [], srv: {}, ready: false, info: null, via: { srv: 0, gtx: 0, mm: 0 } };
  /* 28 nov. 2026 : traduction en 3 niveaux, du plus fiable au moins fiable.
     1) data/tr.json : dictionnaire préparé côté serveur par l'analyste IA (Gemini gratuit, scripts/translate_titles.py) ;
     2) Google « gtx » depuis le navigateur pour ce qui manque encore ;
     3) MyMemory (gratuit, ~5 000 caractères/jour par appareil) quand Google refuse (HTTP 429).
     Sans aucune traduction disponible, le texte reste en anglais (jamais de texte inventé). */
  function trNorm(s) { return String(s || "").replace(/\s+/g, " ").trim(); }
  function trSrv(key) {
    var k = trNorm(key), f = TRX.srv[k];
    if (!f) { var k2 = k.replace(/^[A-Za-z ]{3,20}:\s+/, ""); if (k2 !== k) f = TRX.srv[k2]; }
    return f || null;
  }
  function trLoadSrv() {
    var urls = (typeof AUTO_URLS !== "undefined" ? AUTO_URLS : ["data/macro.json"]).map(function (u) { return u.replace("macro.json", "tr.json"); });
    var p = Promise.reject(new Error("start"));
    urls.forEach(function (u) { p = p.catch(function () { return fetch(u + (u.indexOf("?") < 0 ? "?t=" : "&t=") + Math.floor(Date.now() / 6e5), { cache: "no-store" }).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); }); }); });
    return p.then(function (j) {
      if (j && j.tr) { TRX.srv = j.tr; TRX.info = { generated: j.generated, count: j.count, pending: j.pending, error: j.error, model: j.model }; Object.keys(j.tr).forEach(function (k) { TRX.out[j.tr[k]] = 1; }); }
    }).catch(function () { TRX.info = { error: "dictionnaire de traduction indisponible" }; }).then(function () {
      TRX.ready = true;
      if (TRX.on) { TRX.nodes = TRX.nodes.filter(function (n) { return n.isConnected && !trApply(n); }); TRX.q = TRX.q.filter(function (k) { return !trSrv(k); }); trScan(document.body); trKick(); }
    });
  }
  /* MyMemory : secours quand Google refuse. Budget journalier par appareil pour ne pas dépasser l'offre gratuite. */
  function trMMBudget(n) {
    var d = new Date().toISOString().slice(0, 10), b; try { b = JSON.parse(localStorage.getItem("mf-trmm") || "{}"); } catch (e) { b = {}; }
    if (b.d !== d) b = { d: d, c: 0 };
    if (n === undefined) return 4500 - b.c;
    b.c += n; try { localStorage.setItem("mf-trmm", JSON.stringify(b)); } catch (e) { /* facultatif */ }
  }
  function trMM(txt) {
    if (txt.length > 480 || trMMBudget() < txt.length) return Promise.reject(new Error("budget"));
    trMMBudget(txt.length);
    return lnGet("https://api.mymemory.translated.net/get?langpair=en%7Cfr&q=" + encodeURIComponent(txt), 9000).then(function (r) {
      var j = JSON.parse(r), o = j && j.responseData && j.responseData.translatedText;
      if (!o || j.responseStatus == 429 || /MYMEMORY WARNING|QUERY LENGTH|INVALID/i.test(o)) throw new Error("refus MyMemory");
      return String(o);
    });
  }
  try { TRX.on = localStorage.getItem("mf-tr") !== "0"; TRX.c = JSON.parse(localStorage.getItem("mf-trc") || "{}") || {}; } catch (e) { TRX.c = {}; }
  Object.keys(TRX.c).forEach(function (k) { TRX.out[TRX.c[k]] = 1; });
  var TR_EN = /\b(the|and|of|to|in|for|on|with|is|are|at|by|from|after|over|as|its|says|said|sees|amid|vs|expected|ahead|than|will|could|may|rise[sd]?|fall[s]?|fell|hits?|cuts?|hikes?|week|year|month|rates?|prices?|growth|sales|jobs|stocks?|market[s]?|bank|new|first|up|down|high|low|record|data|report|speech|statement|meeting|minutes|change|index|balance|confidence|sentiment|production|orders|spending|inflation|unemployment|earnings|retail|housing|trade|employment|manufacturing|services|consumer|business|claims|governor|chair|president)\b/i;
  var TR_FR = /\b(le|la|les|des|du|de|une|est|sur|pour|avec|dans|aux|et|ou|en|un|au|ce|qui|que|par|pas|plus|ven|jeu|mer|mar|lun|sam|dim)\b/i;
  var TR_FN = /\b(the|and|of|to|in|for|on|with|is|are|at|by|from|after|over|as|its|says|said|vs|will|than|amid|ahead|could|may|into|about|this|that|has|have|was|were|be)\b/i;
  function trWanted(s) {
    var t = s.trim(); if (t.length < 10 || !/[a-z]{3}/i.test(t) || TR_FR.test(t) || /[éèàùçêâîôû]/i.test(t) || /\s[:;!?»]/.test(t) || /\d\s%/.test(t) || /^https?:/i.test(t) || TRX.out[t]) return false;
    if (TR_FN.test(t)) return true;
    var m = t.match(new RegExp(TR_EN.source, "gi")); if (m && m.length >= 2) return true;
    var w = t.split(/\s+/); return w.length >= 5 && w.filter(function (x) { return /^[a-z]{3,}$/.test(x); }).length >= 2 && /^[\x20-\x7e‘’“”]+$/.test(t); /* phrase anglaise sans mot outil reconnu */
  }
  function trSkip(el) { for (var e = el; e && e !== document.body; e = e.parentNode) { if (e.nodeType !== 1) continue; var tg = e.tagName; if (tg === "SCRIPT" || tg === "STYLE" || tg === "TEXTAREA" || tg === "INPUT" || tg === "SELECT" || tg === "OPTION" || tg === "svg" || tg === "SVG" || tg === "CODE" || tg === "IFRAME") return true; if (e.hasAttribute("data-notr") || (e.classList && (e.classList.contains("num") || e.classList.contains("tradingview-widget-container")))) return true; } return false; }
  function trApply(node) {
    var raw = node.nodeValue, key = raw.trim(), fr = trSrv(key) || TRX.c[key]; if (!fr) return false;
    if (node._orig === undefined) node._orig = raw;
    node.nodeValue = raw.replace(key, fr);
    var p = node.parentNode; if (p && p.nodeType === 1 && !p.getAttribute("title")) p.setAttribute("title", "Original : " + key);
    return true;
  }
  function trScan(root) {
    if (!TRX.on || !root) return;
    var w = document.createTreeWalker(root.nodeType === 3 ? root.parentNode || document.body : root, NodeFilter.SHOW_TEXT, null), n, add = 0;
    while ((n = w.nextNode())) {
      var t = n.nodeValue; if (!t || t.length < 10 || !trWanted(t)) continue;
      if (trSkip(n.parentNode)) continue;
      if (!trApply(n)) { var k = t.trim(); if (!TRX.qs[k]) { TRX.qs[k] = 1; TRX.q.push(k); add++; } TRX.nodes.push(n); }
    }
    if (add) trKick();
  }
  function trKick() { clearTimeout(TRX.tm); if (!TRX.ready) return; TRX.tm = setTimeout(trRun, 350); }
  function trSave() { try { var k = Object.keys(TRX.c); if (k.length > 2500) { k.slice(0, k.length - 2000).forEach(function (x) { delete TRX.c[x]; }); } localStorage.setItem("mf-trc", JSON.stringify(TRX.c)); } catch (e) { /* stockage plein ou indisponible */ } }
  function trRun() {
    if (TRX.busy || !TRX.q.length) return;
    var batch = [], len = 0;
    while (TRX.q.length && batch.length < 25 && len + TRX.q[0].length < 1500) { var x = TRX.q.shift().replace(/\n/g, " "); batch.push(x); len += x.length + 1; }
    if (!batch.length) batch.push(TRX.q.shift().slice(0, 1800));
    TRX.busy = true;
    lnGet("https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=fr&dt=t&q=" + encodeURIComponent(batch.join("\n")), 10000).then(function (r) {
      var j = JSON.parse(r), all = (j[0] || []).map(function (p) { return p[0] || ""; }).join(""), parts = all.split("\n");
      if (parts.length !== batch.length) { if (batch.length > 1) { batch.forEach(function (b) { TRX.q.unshift(b); }); TRX.q._solo = (TRX.q._solo || 0) + batch.length; } return; }
      batch.forEach(function (b, i) { var f = parts[i].trim(); if (f) { TRX.c[b] = f; TRX.out[f] = 1; } });
      trSave();
      TRX.fail = 0;
      TRX.via.gtx += batch.length;
    }).catch(function () {
      TRX.fail = (TRX.fail || 0) + 1;
      /* Google refuse : on passe les 4 premiers textes par MyMemory (dans la limite du budget), le reste attend */
      var mm = batch.splice(0, 4);
      batch.forEach(function (b) { TRX.q.push(b); });
      return mm.reduce(function (pr, b) { return pr.then(function () { return trMM(b).then(function (f) { f = f.trim(); if (f && f !== b) { TRX.c[b] = f; TRX.out[f] = 1; TRX.via.mm++; } }).catch(function () { TRX.q.push(b); }); }); }, Promise.resolve()).then(trSave);
    }).then(function () {
      TRX.busy = false;
      TRX.nodes = TRX.nodes.filter(function (n) { return n.isConnected && !trApply(n); });
      /* service saturé : pause de 4 s, 8 s, 16 s… (2 min au plus), puis on reprend ; sinon un lot toutes les 0,6 s */
      if (TRX.q.length) setTimeout(trRun, TRX.fail ? Math.min(120000, 2000 * Math.pow(2, TRX.fail)) : 600);
    });
  }
  /* lots qui ne se découpent pas proprement : on retraduit un par un */
  var trRun0 = trRun; trRun = function () { if (TRX.q._solo > 0 && !TRX.busy && TRX.q.length) { TRX.q._solo--; var one = TRX.q.shift(); TRX.busy = true; lnGet("https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=fr&dt=t&q=" + encodeURIComponent(one), 10000).then(function (r) { var j = JSON.parse(r), f = (j[0] || []).map(function (p) { return p[0] || ""; }).join("").trim(); if (f) { TRX.c[one] = f; TRX.out[f] = 1; trSave(); } }).catch(function () { }).then(function () { TRX.busy = false; TRX.nodes = TRX.nodes.filter(function (n) { return n.isConnected && !trApply(n); }); if (TRX.q.length) setTimeout(trRun, 150); }); return; } trRun0(); };
  if (typeof MutationObserver === "function") {
    var trPend = [], trT = null;
    new MutationObserver(function (ms) {
      if (!TRX.on) return;
      ms.forEach(function (m) { if (m.type === "characterData") { if (!TRX.out[(m.target.nodeValue || "").trim()]) trPend.push(m.target); } else Array.prototype.forEach.call(m.addedNodes, function (n) { if (n.nodeType === 1 || n.nodeType === 3) trPend.push(n); }); });
      clearTimeout(trT); trT = setTimeout(function () { var L = trPend; trPend = []; L.forEach(function (n) { if (n.isConnected) trScan(n); }); }, 120);
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  }
  function trBtn() {
    var b = $("trBtn"); if (!b) return;
    b.textContent = TRX.on ? "FR" : "EN"; b.setAttribute("aria-pressed", TRX.on ? "true" : "false");
    b.title = TRX.on ? "Textes anglais traduits automatiquement en français (touchez pour voir les originaux)" : "Textes d'origine (touchez pour traduire en français)";
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("#trBtn"); if (!b) return;
    TRX.on = !TRX.on; try { localStorage.setItem("mf-tr", TRX.on ? "1" : "0"); } catch (x) { /* stockage indisponible */ }
    if (TRX.on) trScan(document.body); else location.reload();
    trBtn();
  });
  setTimeout(function () { trBtn(); trScan(document.body); }, 1500);
  trLoadSrv();
  setTimeout(function () { if (!TRX.ready) { TRX.ready = true; trKick(); } }, 6000); /* dictionnaire lent : on n'attend pas plus de 6 s */
  setInterval(function () { if (!document.hidden) trLoadSrv(); }, 30 * 6e4);
  /* ---------- COT élargi : extrêmes sur 3 ans, résumé factuel, direction par catégorie (6 nov. 2026) ---------- */
  var COTN = { XAU: "Or", XAG: "Argent", WTI: "Pétrole WTI", EUR: "Euro", GBP: "Livre sterling", JPY: "Yen", CHF: "Franc suisse", AUD: "Dollar australien", CAD: "Dollar canadien", NZD: "Dollar néo-zélandais", DXY: "Dollar (DXY)", NAS: "Nasdaq 100", DOW: "Dow Jones", SPX: "S&P 500", US10: "Taux US 10 ans (T-Note)", BTC: "Bitcoin" };
  var cotSel = "XAU", cotThr = 80;
  try { cotSel = localStorage.getItem("mf-cotsel") || "XAU"; } catch (e) { /* stockage indisponible */ }
  function cotRows() { var CO = (AUTO && AUTO.cot) || {}; return Object.keys(CO).map(function (k) { var x = CO[k]; return { k: k, n: COTN[k] || k, x: x, pl: x.long / Math.max(1, x.long + x.short) * 100, ch: x.prev_net === null || x.prev_net === undefined ? 0 : x.net - x.prev_net }; }); }
  function cotBrief(L) {
    if (!L.length) return "";
    var big = L.slice().sort(function (a, b) { return Math.abs(b.ch) - Math.abs(a.ch); })[0];
    var hi = L.filter(function (r) { return r.x.idx3y !== null && r.x.idx3y >= 90; }).map(function (r) { return r.n; }), lo = L.filter(function (r) { return r.x.idx3y !== null && r.x.idx3y <= 10; }).map(function (r) { return r.n; });
    var fx = L.filter(function (r) { return ["EUR", "GBP", "JPY", "CHF", "AUD", "CAD", "NZD"].indexOf(r.k) >= 0; }).sort(function (a, b) { return b.pl - a.pl; });
    var st = L.filter(function (r) { return r.x.streak; }).sort(function (a, b) { return Math.abs(b.x.streak) - Math.abs(a.x.streak); })[0];
    var li = ["<li>Plus gros mouvement de la semaine : <b>" + big.n + "</b>, position nette " + (big.ch >= 0 ? "+" : "−") + Math.abs(big.ch).toLocaleString("fr-FR") + " contrats.</li>"];
    if (hi.length || lo.length) li.push("<li>Positions extrêmes sur 3 ans : " + (hi.length ? "au plus haut : <b>" + hi.join(", ") + "</b>" : "") + (hi.length && lo.length ? " ; " : "") + (lo.length ? "au plus bas : <b>" + lo.join(", ") + "</b>" : "") + ".</li>");
    if (fx.length) li.push("<li>Devises : la plus achetée est <b>" + fx[0].n.toLowerCase() + "</b> (" + Math.round(fx[0].pl) + " % acheteurs), la plus vendue <b>" + fx[fx.length - 1].n.toLowerCase() + "</b> (" + Math.round(fx[fx.length - 1].pl) + " %).</li>");
    if (st && Math.abs(st.x.streak) >= 3) li.push("<li>Plus longue série : <b>" + st.n + "</b>, position nette en " + (st.x.streak > 0 ? "hausse" : "baisse") + " depuis " + Math.abs(st.x.streak) + " semaines.</li>");
    return '<ul class="brief">' + li.join("") + "</ul>";
  }
  function cotHtml() {
    var L = cotRows(); if (!L.length) return '<p class="hint">Rapport COT en attente du robot.</p>';
    var dt = L[0].x.date, sel = L.filter(function (r) { return r.k === cotSel; })[0] || L[0];
    var seg = '<div class="seg" role="group" aria-label="Seuil des extrêmes">' + [[80, "80 / 20"], [90, "90 / 10"]].map(function (t) { return '<button type="button" data-cotthr="' + t[0] + '" aria-pressed="' + (cotThr === t[0]) + '">Extrêmes ' + t[1] + "</button>"; }).join("") + "</div>";
    var rows = L.slice().sort(function (a, b) { return (b.x.idx3y || 0) - (a.x.idx3y || 0); }).map(function (r) {
      var ix = r.x.idx3y, ext = ix !== null && (ix >= cotThr || ix <= 100 - cotThr), dIx = ix !== null && r.x.idx_prev !== null && r.x.idx_prev !== undefined ? ix - r.x.idx_prev : null;
      return '<tr class="' + (ext ? "ext" : "") + (r.k === sel.k ? " on" : "") + '" data-cotsel="' + r.k + '"><td><b>' + r.n + '</b></td><td class="num">' + Math.round(r.pl) + ' %</td><td class="num">' + (ix === null ? "–" : ix) + '</td><td class="num">' + (r.x.pctl === undefined ? "–" : r.x.pctl + "e") + '</td><td class="num ' + (dIx === null ? "" : cls(dIx)) + '">' + (dIx === null ? "–" : (dIx >= 0 ? "+" : "−") + Math.abs(dIx) + " pt") + '</td><td class="num ' + cls(r.ch) + '">' + (r.ch >= 0 ? "+" : "−") + Math.abs(r.ch).toLocaleString("fr-FR") + "</td></tr>";
    }).join("");
    var g = sel.x.g, cats = g ? [["spec", "Spéculateurs (non commerciaux)"], ["comm", "Couverture (producteurs, banques)"], ["small", "Petits porteurs (non déclarés)"]].map(function (c) {
      var x = g[c[0]]; if (!x) return ""; var p = x.long / Math.max(1, x.long + x.short) * 100;
      return '<div class="cotcat"><small>' + c[1] + '</small><div class="cotbar"><i class="up" style="width:' + p.toFixed(0) + '%"></i></div><span><b class="num">' + Math.round(p) + " %</b> acheteurs · achats " + x.long.toLocaleString("fr-FR") + (x.dl !== null ? ' (<span class="' + cls(x.dl) + '">' + (x.dl >= 0 ? "+" : "−") + Math.abs(x.dl).toLocaleString("fr-FR") + "</span>)" : "") + " · ventes " + x.short.toLocaleString("fr-FR") + (x.ds !== null ? ' (<span class="' + cls(-x.ds) + '">' + (x.ds >= 0 ? "+" : "−") + Math.abs(x.ds).toLocaleString("fr-FR") + "</span>)" : "") + (x.p4 !== null ? " · il y a 4 semaines : " + fmt(x.p4, 0) + " %" : "") + "</span></div>";
    }).join("") : "";
    var spark = "";
    if (sel.x.h52 && sel.x.h52.length > 4) {
      var H = sel.x.h52, W = 320, Hh = 70, mx = Math.max.apply(null, H.map(function (r) { return Math.max(r[1], r[2]); })), mn = Math.min.apply(null, H.map(function (r) { return Math.min(r[1], r[2]); })), sc = function (v) { return (Hh - 4 - (v - mn) / Math.max(1, mx - mn) * (Hh - 8)).toFixed(1); }, xs = function (i) { return (i / (H.length - 1) * W).toFixed(1); };
      spark = '<svg class="cotsp" viewBox="0 0 ' + W + " " + Hh + '" preserveAspectRatio="none" role="img" aria-label="Acheteurs et vendeurs sur 52 semaines"><polyline fill="none" stroke="var(--up)" stroke-width="1.6" points="' + H.map(function (r, i) { return xs(i) + "," + sc(r[1]); }).join(" ") + '"/><polyline fill="none" stroke="var(--down)" stroke-width="1.6" points="' + H.map(function (r, i) { return xs(i) + "," + sc(r[2]); }).join(" ") + '"/></svg><p class="hint">Achats (vert) et ventes (rouge) des spéculateurs sur ' + H.length + " semaines, du " + shortD(H[0][0]) + " au " + shortD(H[H.length - 1][0]).replace(/\.$/, "") + ".</p>";
    }
    return seg + '<div class="cotwrap"><table class="mini cott"><thead><tr><th>Actif</th><th>Acheteurs</th><th title="Indice COT 3 ans : 0 = position nette la plus basse, 100 = la plus haute">Indice 3 ans</th><th>Centile</th><th>Indice sem.</th><th>Net sem.</th></tr></thead><tbody>' + rows + "</tbody></table></div>" +
      '<div class="cotsel"><h3>' + sel.n + " : direction</h3>" + cats + spark + "</div>" +
      "<h3 class=\"cth\">COT en bref</h3>" + cotBrief(L) +
      '<p class="hint">Rapport CFTC du ' + shortD(dt) + " (positions du mardi, publiées le vendredi). Lignes en surbrillance = extrêmes (indice ≥ " + cotThr + " ou ≤ " + (100 - cotThr) + "). Touchez un actif pour sa direction. Résumé factuel, sans opinion d'achat ou de vente.</p>";
  }

  /* ---------- Dernière publication majeure (chiffre réel contre prévision) ---------- */
  var INV_RX = /Unemployment|Jobless|Claims|U6/i;
  function lastRelease() {
    var E = (AUTO && AUTO.calendar && AUTO.calendar.events) || [], now = Date.now();
    var done = E.filter(function (e) { return e.a && Date.parse(e.d) <= now && (e.i === "High" || e.i === "Medium"); }).sort(function (a, b) { return Date.parse(b.d) - Date.parse(a.d) || (b.i === "High") - (a.i === "High"); });
    return done.slice(0, 6);
  }
  function relHtml() {
    var L = lastRelease(); if (!L.length) return '<p class="hint">Les chiffres réels arrivent avec le robot (TradingView).</p>';
    var tone = function (e) { var a = cfNum(e.a), f = cfNum(e.f || e.p); if (a === null || f === null || a === f) return ""; return ((a > f) !== INV_RX.test(e.t)) ? "up" : "down"; };
    var e = L[0], t = tone(e);
    return '<div class="relbig"><small>' + esc(e.c) + " · " + new Date(e.d).toLocaleString("fr-FR", { timeZone: KIN, weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) + " (Kinshasa)</small><b>" + esc(e.t) + '</b><div class="relv"><span>Réel<b class="num ' + t + '">' + esc(e.a) + "</b></span><span>Prévu<b class=\"num\">" + (e.f ? esc(e.f) : "–") + "</b></span><span>Précédent<b class=\"num\">" + (e.p ? esc(e.p) : "–") + "</b></span></div>" + (t ? '<p class="' + t + '">' + (t === "up" ? "Meilleur que prévu pour " : "Moins bon que prévu pour ") + esc(e.c) + "</p>" : "") + "</div>" +
      '<table class="mini"><tbody>' + L.slice(1).map(function (x) { var tt = tone(x); return '<tr><td class="num">' + new Date(x.d).toLocaleString("fr-FR", { timeZone: KIN, weekday: "short", hour: "2-digit", minute: "2-digit" }) + "</td><td>" + esc(x.c) + "</td><td>" + esc(x.t) + '</td><td class="num ' + tt + '">' + esc(x.a) + '</td><td class="num">' + (x.f ? "prévu " + esc(x.f) : "") + "</td></tr>"; }).join("") + '</tbody></table><p class="hint">Vert = meilleur que prévu pour la devise, rouge = moins bon (chômage et inscriptions : inversé). Calendrier complet : <a href="#calendrier">Calendrier économique</a>.</p>';
  }

  /* ---------- Corrélations d'un actif avec tous les autres (clôtures quotidiennes) ---------- */
  var CORR_W = 60, corrA = "eur";
  try { corrA = localStorage.getItem("mf-corra") || "eur"; } catch (e) { /* stockage indisponible */ }
  var CORR_N = { gold: "Or", silver: "Argent", plat: "Platine", copper: "Cuivre", oil: "WTI", brent: "Brent", nq: "Nasdaq 100", es: "S&P 500", dow: "Dow Jones", dax: "DAX", nikkei: "Nikkei 225", dxy: "Dollar (DXY)", us10: "US 10 ans", vix: "VIX", btc: "Bitcoin", eur: "EUR/USD", gbp: "GBP/USD", aud: "AUD/USD", nzd: "NZD/USD", jpy: "USD/JPY", cad: "USD/CAD", chf: "USD/CHF" };
  function corrSeries() {
    var D = (AUTO && AUTO.daily) || {}, S = {};
    Object.keys(CORR_N).forEach(function (k) { if (D[k] && D[k].c) { var m = {}; D[k].c.forEach(function (p) { m[p[0]] = p[1]; }); S[k] = m; } });
    /* paires croisées calculées à partir des paires contre le dollar */
    var usd = { eur: 1, gbp: 1, aud: 1, nzd: 1, jpy: -1, cad: -1, chf: -1 }, nmC = { eur: "EUR", gbp: "GBP", aud: "AUD", nzd: "NZD", jpy: "JPY", cad: "CAD", chf: "CHF" };
    var xs = [["eur", "jpy"], ["gbp", "jpy"], ["aud", "jpy"], ["eur", "gbp"], ["eur", "chf"], ["gbp", "chf"], ["aud", "nzd"], ["eur", "aud"], ["nzd", "jpy"], ["cad", "jpy"], ["chf", "jpy"], ["eur", "cad"]];
    xs.forEach(function (x) {
      var a = S[x[0]], b = S[x[1]]; if (!a || !b) return; var k = x[0] + x[1], m = {};
      Object.keys(a).forEach(function (d) { if (b[d] === undefined) return; var va = usd[x[0]] > 0 ? a[d] : 1 / a[d], vb = usd[x[1]] > 0 ? b[d] : 1 / b[d]; m[d] = va / vb; });
      S[k] = m; CORR_N[k] = nmC[x[0]] + "/" + nmC[x[1]];
    });
    return S;
  }
  function corrHtml() {
    var S = corrSeries(), base = S[corrA]; if (!base) return '<p class="hint">Clôtures quotidiennes en attente du robot.</p>';
    var ret = function (m, days) { var r = []; for (var i = 1; i < days.length; i++) r.push(Math.log(m[days[i]] / m[days[i - 1]])); return r; };
    var cc = function (a, b) { var ma = mean(a), mb = mean(b), sa = 0, sb = 0, s = 0; for (var i = 0; i < a.length; i++) { s += (a[i] - ma) * (b[i] - mb); sa += (a[i] - ma) * (a[i] - ma); sb += (b[i] - mb) * (b[i] - mb); } return sa && sb ? s / Math.sqrt(sa * sb) : null; };
    var out = [], last = "";
    Object.keys(S).forEach(function (k) {
      if (k === corrA) return; var m = S[k];
      var days = Object.keys(base).filter(function (d) { return m[d] !== undefined; }).sort().slice(-(CORR_W + 1)); if (days.length < Math.min(CORR_W, 20) + 1) return;
      if (days[days.length - 1] > last) last = days[days.length - 1];
      var c = cc(ret(base, days), ret(m, days)); if (c !== null) out.push([k, c]);
    });
    out.sort(function (a, b) { return b[1] - a[1]; });
    var opts = Object.keys(S).sort(function (a, b) { return CORR_N[a].localeCompare(CORR_N[b]); }).map(function (k) { return '<option value="' + k + '"' + (k === corrA ? " selected" : "") + ">" + CORR_N[k] + "</option>"; }).join("");
    var seg = '<div class="cfhead"><select data-corra="1" aria-label="Actif de référence">' + opts + '</select><div class="seg" role="group" aria-label="Fenêtre">' + [20, 60, 120].map(function (w) { return '<button type="button" data-corrw="' + w + '" aria-pressed="' + (CORR_W === w) + '">' + w + " séances</button>"; }).join("") + "</div></div>";
    return seg + '<div class="corrg">' + out.map(function (x) { var v = x[1]; return '<div class="crc" style="background:' + (v >= 0 ? "rgba(61,220,151," : "rgba(255,92,79,") + (Math.abs(v) * 0.55 + 0.05).toFixed(2) + ')"><span>' + CORR_N[x[0]] + '</span><b class="num">' + (v >= 0 ? "+" : "−") + Math.abs(v).toFixed(2).replace(".", ",") + "</b></div>"; }).join("") +
      '</div><p class="hint">Corrélation des variations quotidiennes avec ' + CORR_N[corrA] + " sur " + CORR_W + " séances (dernière : " + (last ? shortD(last) : "–") + "). +1 = bougent ensemble, −1 = en sens inverse, 0 = sans lien. " + out.length + " actifs (Yahoo Finance, non officiel ; paires croisées recalculées).</p>";
  }

  /* ---------- Mots-clés des actualités ---------- */
  var FL_KW = [["Fed", /\b(Fed|FOMC|Powell)\b/i], ["BCE", /\b(ECB|Lagarde|BCE)\b/i], ["BoE", /\b(BoE|Bank of England|Bailey)\b/i], ["BoJ", /\b(BoJ|Bank of Japan|Ueda)\b/i], ["Inflation", /\b(CPI|PCE|inflation|PPI)\b/i], ["Emploi", /\b(jobs?|payrolls?|NFP|employment|unemployment|jobless)\b/i], ["Croissance", /\b(GDP|growth|recession|PMI)\b/i], ["Taux", /\b(rates?|yields?|bonds?|Treasur\w*)\b/i], ["Géopolitique", /\b(war|Iran|Israel|Russia|Ukraine|China|missile|attack|sanction\w*|Gaza|Taiwan|military)\b/i], ["Droits de douane", /\b(tariffs?|trade war|trade deal)\b/i], ["Pétrole", /\b(oil|crude|OPEC|Brent|WTI)\b/i], ["Or", /\b(gold|XAU|bullion)\b/i], ["Actions", /\b(stocks?|Nasdaq|S&P|Wall Street|equities)\b/i]];
  var flKw = "";
  /* ---------- Carte et classement du G8 (6 nov. 2026) ---------- */
  var G8 = [["USD", "États-Unis", "USA", "US"], ["EUR", "Zone euro", "EMU", "EZ"], ["GBP", "Royaume-Uni", "GBR", "GB"], ["JPY", "Japon", "JPN", "JP"], ["CHF", "Suisse", "CHE", "CH"], ["AUD", "Australie", "AUS", "AU"], ["CAD", "Canada", "CAN", "CA"], ["NZD", "Nouvelle-Zélande", "NZL", "NZ"]];
  var G8_IND = [["cpi", "Inflation", " %"], ["rate", "Taux directeur", " %"], ["gdp", "Croissance", " %"], ["unemp", "Chômage", " %"], ["debt", "Dette publique", " % PIB"], ["pmi", "PMI manufacturier", ""]];
  var g8Ind = "cpi", g8Yrs = 5, g8Cmp = ["USD", "EUR", "GBP", "JPY"];
  try { var g8s = JSON.parse(localStorage.getItem("mf-g8") || "null"); if (g8s) { g8Ind = g8s.i || g8Ind; g8Yrs = g8s.y || g8Yrs; g8Cmp = g8s.c || g8Cmp; } } catch (e) { /* stockage indisponible */ }
  function g8Save() { try { localStorage.setItem("mf-g8", JSON.stringify({ i: g8Ind, y: g8Yrs, c: g8Cmp })); } catch (e) { /* stockage indisponible */ } }
  function g8Now(cur, ind) {
    var c = G8.filter(function (x) { return x[0] === cur; })[0], G = AUTO && AUTO.g8 && AUTO.g8.s, last = function (k) { var s = G && G[k] && G[k][cur]; return s && s.length ? { v: s[s.length - 1][1], d: String(s[s.length - 1][0]), src: "Banque mondiale (annuel)" } : null; };
    /* 28 nov. 2026 : même chiffre que le tableau « Indicateurs macro » (avant : Fed 3,875 % = milieu de fourchette BRI
       contre 4,00 % borne haute ailleurs ; chômage et croissance annuels de la Banque mondiale au lieu du dernier publié) */
    var same = { cpi: "cpi", rate: "rate", unemp: "unemp", gdp: "gdpy" }[ind];
    if (same && IND_C.indexOf(cur) >= 0) { var a = indAuto(same, cur); if (a) return { v: a.v, d: a.per, src: (ind === "gdp" ? "PIB sur 1 an ; " : "") + a.src }; }
    if (ind === "rate") { var p = AUTO && AUTO.policy && AUTO.policy[cur]; return p ? { v: p.v, d: shortD(p.asof), src: p.via || "BRI" } : null; }
    if (ind === "cpi") {
      var n = cur === "USD" ? AUTO && AUTO.derived && AUTO.derived.us_cpi : AUTO && AUTO.national && AUTO.national["cpi_" + c[3]];
      if (n && typeof n.v === "number") return { v: n.v, d: new Date(n.asof + "T12:00:00Z").toLocaleDateString("fr-FR", { month: "short", year: "numeric", timeZone: "UTC" }), src: "sur 1 an, dernier mois publié" };
      return last("cpi");
    }
    if (ind === "pmi") {
      var M = (AUTO && AUTO.ffmem) || {}, ks = Object.keys(M).filter(function (k) { return k.indexOf(cur + "|") === 0 && /Manufacturing PMI/.test(k) && !/\[(DE|FR|IT|ES)\]|German|French|Italian|Spanish/.test(k); }).sort(function (a, b) { return (/ISM/.test(b) - /ISM/.test(a)) || (M[a].d < M[b].d ? 1 : -1); });
      var x = ks[0] && M[ks[0]]; return x && cfNum(x.p) !== null ? { v: cfNum(x.p), d: "dernier publié", src: ks[0].split("|")[1] } : null;
    }
    return last(ind);
  }
  function g8Html() {
    var ind = G8_IND.filter(function (x) { return x[0] === g8Ind; })[0];
    var seg = '<div class="seg" role="group" aria-label="Indicateur">' + G8_IND.map(function (x) { return '<button type="button" data-g8i="' + x[0] + '" aria-pressed="' + (x[0] === g8Ind) + '">' + x[1] + "</button>"; }).join("") + "</div>";
    var V = G8.map(function (c) { return { c: c, n: g8Now(c[0], g8Ind) }; }).filter(function (x) { return x.n; });
    if (!V.length) return seg + '<p class="hint">Données en attente du robot.</p>';
    var vals = V.map(function (x) { return x.n.v; }), mn = Math.min.apply(null, vals), mx = Math.max.apply(null, vals), dg = g8Ind === "rate" ? 2 : 1; /* taux directeurs : 1,25 % et non 1,3 % */
    var col = function (v) { var t = mx > mn ? (v - mn) / (mx - mn) : 0.5; return "hsl(" + (38 - t * 38).toFixed(0) + ",85%," + (30 + t * 22).toFixed(0) + "%)"; };
    /* mini-carte : les pays du G8 colorés (zone euro = ses 21 membres) */
    var map = "";
    if (typeof WMAP !== "undefined" && WMAP && WMAP.c) {
      var by = {}; V.forEach(function (x) { by[x.c[2]] = x; }); var ez = by.EMU;
      map = '<svg class="g8map" viewBox="0 30 ' + WMAP.w + " " + (WMAP.h - 60) + '" role="img" aria-label="Carte du G8 : ' + ind[1] + '">' + WMAP.c.map(function (r) {
        var x = by[r[0]] || (ez && EZ.indexOf(r[0]) >= 0 ? ez : null);
        return '<path d="' + r[2] + '" fill="' + (x ? col(x.n.v) : "#24221b") + '" stroke="#0b0b0c" stroke-width=".4"' + (x ? ' data-g8c="' + x.c[0] + '"' : "") + "><title>" + esc(r[1]) + (x ? " : " + fmt(x.n.v, dg) + ind[2] : "") + "</title></path>";
      }).join("") + "</svg>";
    }
    var chips = '<div class="g8chips">' + V.map(function (x) { return '<button type="button" class="g8chip" data-g8c="' + x.c[0] + '" aria-pressed="' + (g8Cmp.indexOf(x.c[0]) >= 0) + '"><i style="background:' + col(x.n.v) + '"></i>' + x.c[1] + ' <b class="num">' + fmt(x.n.v, dg) + ind[2] + "</b></button>"; }).join("") + "</div>";
    var rk = V.slice().sort(function (a, b) { return b.n.v - a.n.v; });
    var rank = '<ol class="g8rank">' + rk.map(function (x) { return "<li><span>" + x.c[1] + ' <small>' + x.c[0] + '</small></span><span class="dt"><i style="width:' + Math.max(3, mx > mn ? (x.n.v - Math.min(0, mn)) / (mx - Math.min(0, mn)) * 100 : 50).toFixed(0) + "%;background:" + col(x.n.v) + '"></i></span><b class="num">' + fmt(x.n.v, dg) + ind[2] + '</b><small class="g8d">' + esc(x.n.d) + "</small></li>"; }).join("") + "</ol>";
    /* comparaison sur 1, 5 ou 10 ans (séries annuelles) */
    var cmp = "", G = AUTO && AUTO.g8 && AUTO.g8.s && AUTO.g8.s[g8Ind];
    if (G) {
      var lastY = Math.max.apply(null, Object.keys(G).map(function (k) { return G[k][G[k].length - 1][0]; })), y0 = lastY - g8Yrs + 1;
      var sel = g8Cmp.filter(function (c) { return G[c]; }), pts = [];
      sel.forEach(function (c) { G[c].forEach(function (p) { if (p[0] >= y0) pts.push(p[1]); }); });
      if (pts.length) {
        var W = 340, H = 140, lo = Math.min.apply(null, pts.concat([0])), hi = Math.max.apply(null, pts), X = function (y) { return g8Yrs === 1 ? W / 2 : 28 + (y - y0) / Math.max(1, lastY - y0) * (W - 40); }, Y = function (v) { return 8 + (hi - v) / Math.max(0.01, hi - lo) * (H - 26); };
        var pal = ["#f2b01e", "#3ddc97", "#5aa9ff", "#ff5c4f", "#c98bff", "#ff9f43", "#9ad0ff", "#e0e0e0"];
        cmp = '<svg class="g8cmp" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Comparaison des pays"><line x1="28" x2="' + W + '" y1="' + Y(0).toFixed(1) + '" y2="' + Y(0).toFixed(1) + '" stroke="#333"/>' +
          [lo, (lo + hi) / 2, hi].map(function (v) { return '<text x="0" y="' + (Y(v) + 3).toFixed(1) + '" class="ax">' + fmt(v, 1) + "</text>"; }).join("") +
          [y0, lastY].map(function (y) { return '<text x="' + X(y).toFixed(1) + '" y="' + (H - 2) + '" class="ax" text-anchor="middle">' + y + "</text>"; }).join("") +
          sel.map(function (c, i) { var s = G[c].filter(function (p) { return p[0] >= y0; }); return '<polyline fill="none" stroke="' + pal[i % 8] + '" stroke-width="2" points="' + s.map(function (p) { return X(p[0]).toFixed(1) + "," + Y(p[1]).toFixed(1); }).join(" ") + '"/>' + s.map(function (p) { return '<circle cx="' + X(p[0]).toFixed(1) + '" cy="' + Y(p[1]).toFixed(1) + '" r="2.5" fill="' + pal[i % 8] + '"><title>' + c + " " + p[0] + " : " + fmt(p[1], 1) + "</title></circle>"; }).join(""); }).join("") + "</svg>" +
          '<div class="g8leg">' + sel.map(function (c, i) { return '<span><i style="background:' + pal[i % 8] + '"></i>' + c + "</span>"; }).join("") + "</div>";
      }
    }
    var yrs = '<div class="seg" role="group" aria-label="Période">' + [1, 5, 10].map(function (y) { return '<button type="button" data-g8y="' + y + '" aria-pressed="' + (g8Yrs === y) + '">' + y + " an" + (y > 1 ? "s" : "") + "</button>"; }).join("") + "</div>";
    return seg + map + chips + '<div class="g8two"><div><h3 class="cth">Classement</h3>' + rank + '</div><div><h3 class="cth">Comparer (touchez les pays)</h3>' + (G ? yrs + cmp : '<p class="hint">' + (g8Ind === "rate" || g8Ind === "pmi" ? "Pas d'historique annuel gratuit pour cet indicateur : seule la dernière valeur est montrée." : "Historique en attente du robot.") + "</p>") + "</div></div>" +
      '<p class="hint">' + (g8Ind === "cpi" ? "Inflation sur 1 an, dernier mois publié (instituts officiels, OCDE) ; courbe = moyennes annuelles (Banque mondiale)." : g8Ind === "rate" ? "Taux directeurs officiels (BRI et banques centrales)." : g8Ind === "pmi" ? "Dernier PMI manufacturier publié (calendrier) : au-dessus de 50 = expansion." : "Banque mondiale, données annuelles (dernière année publiée).") + ' Carte complète : <a href="#/geo">Géopolitique</a>.</p>';
  }

  /* ---------- Particuliers (Myfxbook) : répartition, prix moyens, extrêmes ---------- */
  var dmxPair = "EURUSD";
  try { dmxPair = localStorage.getItem("mf-dmx") || "EURUSD"; } catch (e) { /* stockage indisponible */ }
  function pxOf(pair) {
    var L = { EURUSD: "EUR=", GBPUSD: "GBP=", USDJPY: "JPY=", USDCHF: "CHF=", AUDUSD: "AUD=", USDCAD: "CAD=", NZDUSD: "NZD=", AUDJPY: "AUDJPY=" }[pair];
    if (L && LIVE.q[L]) return LIVE.q[L].v;
    var D = (AUTO && AUTO.daily) || {}, v = function (k) { var x = D[k] && D[k].c; return x && x.length ? x[x.length - 1][1] : null; };
    var usd = { EUR: v("eur"), GBP: v("gbp"), AUD: v("aud"), NZD: v("nzd"), USD: 1, JPY: v("jpy") ? 1 / v("jpy") : null, CAD: v("cad") ? 1 / v("cad") : null, CHF: v("chf") ? 1 / v("chf") : null };
    var a = usd[pair.slice(0, 3)], b = usd[pair.slice(3)]; return a && b ? a / b : null;
  }
  function dmxHtml() {
    var R = AUTO && AUTO.retail && AUTO.retail.s; if (!R) return '<p class="hint">Sentiment des particuliers en attente du robot (Myfxbook).</p>';
    var keys = Object.keys(R).sort(), x = R[dmxPair] || R[keys[0]], pair = R[dmxPair] ? dmxPair : keys[0];
    var sel = '<div class="cfhead"><select data-dmx="1" aria-label="Paire">' + keys.map(function (k) { return '<option value="' + k + '"' + (k === pair ? " selected" : "") + ">" + k.slice(0, 3) + "/" + k.slice(3) + "</option>"; }).join("") + "</select></div>";
    var px = pxOf(pair), pip = /JPY/.test(pair) ? 0.01 : 0.0001, dec = /JPY/.test(pair) ? 3 : 5;
    var pl = px && x.alp ? (px - x.alp) / pip : null, ps = px && x.asp ? (x.asp - px) / pip : null, lots = (x.lvol + x.svol) / Math.max(1, x.lpos + x.spos);
    var pp = x.lpos / Math.max(1, x.lpos + x.spos) * 100;
    var ext = Object.keys(R).filter(function (k) { return Math.max(R[k].long, R[k].short) >= 70; }).sort(function (a, b) { return Math.max(R[b].long, R[b].short) - Math.max(R[a].long, R[a].short); });
    var pips = function (v) { return v === null ? "–" : '<span class="' + cls(v) + '">' + (v >= 0 ? "+" : "−") + Math.abs(Math.round(v)).toLocaleString("fr-FR") + " pips</span>"; };
    return sel + '<div class="dmxg"><div><small>Volume (lots)</small><div class="cotbar big"><i class="up" style="width:' + x.long.toFixed(0) + '%"></i></div><span><b class="up">' + Math.round(x.long) + ' % acheteurs</b> · <b class="down">' + Math.round(x.short) + " % vendeurs</b></span><span class=\"hint\">" + Math.round(x.lvol).toLocaleString("fr-FR") + " lots à l'achat, " + Math.round(x.svol).toLocaleString("fr-FR") + " à la vente</span></div>" +
      "<div><small>Positions ouvertes</small><div class=\"cotbar big\"><i class=\"up\" style=\"width:" + pp.toFixed(0) + '%"></i></div><span><b>' + Math.round(pp) + " %</b> acheteurs · " + x.lpos.toLocaleString("fr-FR") + " / " + x.spos.toLocaleString("fr-FR") + '</span><span class="hint">' + fmt(lots, 2) + " lot par position en moyenne</span></div></div>" +
      '<table class="mini"><tbody><tr><td>Prix moyen des acheteurs</td><td class="num">' + (x.alp ? fmtN(x.alp, dec) : "–") + "</td><td>" + pips(pl) + "</td></tr><tr><td>Prix actuel</td><td class=\"num\">" + (px ? fmtN(px, dec) : "–") + "</td><td></td></tr><tr><td>Prix moyen des vendeurs</td><td class=\"num\">" + (x.asp ? fmtN(x.asp, dec) : "–") + "</td><td>" + pips(ps) + "</td></tr></tbody></table>" +
      (Math.max(x.long, x.short) >= 70 ? '<p class="warnx">Niveau extrême : ' + Math.round(Math.max(x.long, x.short)) + " % du même côté (seuil 70 %). Lecture contrarienne : la foule a souvent tort aux extrêmes.</p>" : "") +
      '<h3 class="cth">Extrêmes (' + ext.length + " paires sur " + keys.length + ")</h3>" + '<div class="kwrow">' + ext.map(function (k) { var y = R[k], lg = y.long >= y.short; return '<button type="button" class="kw" data-dmxk="' + k + '">' + k.slice(0, 3) + "/" + k.slice(3) + ' <small class="' + (lg ? "up" : "down") + '">' + Math.round(Math.max(y.long, y.short)) + " % " + (lg ? "achat" : "vente") + "</small></button>"; }).join("") + "</div>" +
      '<p class="hint">Comptes de particuliers suivis par Myfxbook, relevé du ' + kinTimeStr(Date.parse(AUTO.retail.asof)) + ". Pips latents = écart entre le prix moyen et le prix actuel.</p>";
  }

  /* ---------- Barre des sessions (heure de Kinshasa) ---------- */
  var SESS_UTC = [["Sydney", 21, 6], ["Tokyo", 0, 9], ["Londres", 8, 17], ["New York", 13, 22]];
  function sessHtml() {
    var now = new Date(), h = now.getUTCHours() + now.getUTCMinutes() / 60, on = function (s) { return s[1] < s[2] ? h >= s[1] && h < s[2] : h >= s[1] || h < s[2]; };
    var act = SESS_UTC.filter(on).map(function (s) { return s[0]; }), fw = typeof fxWeekend === "function" && fxWeekend();
    var kin = function (u) { return (u + 1) % 24; }, pos = function (u) { return (kin(u) / 24 * 100).toFixed(2); };
    var bars = SESS_UTC.map(function (s) {
      var a = kin(s[1]), b = kin(s[2]), seg = a < b ? [[a, b]] : [[a, 24], [0, b]];
      return '<div class="srow"><span class="sn' + (!fw && on(s) ? " on" : "") + '">' + s[0] + '</span><span class="strk">' + seg.map(function (g) { return '<i class="' + (!fw && on(s) ? "on" : "") + '" style="left:' + (g[0] / 24 * 100).toFixed(2) + "%;width:" + ((g[1] - g[0]) / 24 * 100).toFixed(2) + '%"></i>'; }).join("") + "</span></div>";
    }).join("");
    return '<div class="sessbar"><div class="shead"><b>' + (fw ? "Marché des changes fermé (week-end)" : act.length ? "Session" + (act.length > 1 ? "s" : "") + " en cours : " + act.join(" + ") : "Entre deux sessions") + '</b><span class="num">' + now.toLocaleTimeString("fr-FR", { timeZone: KIN, hour: "2-digit", minute: "2-digit", second: "2-digit" }) + " · " + now.toLocaleDateString("fr-FR", { timeZone: KIN, weekday: "long", day: "numeric", month: "long" }) + " · Kinshasa</span></div>" + bars +
      '<div class="srow"><span></span><span class="strk axis">' + [0, 6, 12, 18].map(function (x) { return '<em style="left:' + (x / 24 * 100) + '%">' + x + " h</em>"; }).join("") + '<b class="now" style="left:' + pos(h) + '%"></b></span></div></div>';
  }
  var DASH = [
    { id: "brief", t: "Briefing du jour", f: briefHtml, w: 1 },
    { id: "recap", t: "Récap des sessions", f: rcHtml, w: 1 },
    { id: "wlive", t: "Carte du monde en direct", f: wlHtml, w: 1 },
    { id: "next", t: "Prochaines annonces", f: nextHtml },
    { id: "cours", t: "Cours en direct", f: coursHtml, w: 1 },
    { id: "drivers", t: "Drivers et biais par marché", f: function () { return drvHtml(true); }, w: 1 },
    { id: "conf", t: "Confluences", f: confHtml, w: 1 },
    { id: "ta", t: "Analyse technique : graphique et indicateurs", f: taHtml, w: 1 },
    { id: "force", t: "Force et performance des devises", f: forceHtml },
    { id: "cot", t: "COT : positions et extrêmes", f: cotHtml, w: 1 },
    { id: "rel", t: "Dernières publications", f: relHtml },
    { id: "g8", t: "Carte et classement du G8", f: g8Html, w: 1 },
    { id: "dmx", t: "Particuliers : positions et prix moyens", f: dmxHtml },
    { id: "corr", t: "Corrélations", f: corrHtml, w: 1 },
    { id: "risque", t: "Sentiment de risque", f: riskHtml },
    { id: "banques", t: "Banques centrales : prochaines réunions", f: banksHtml },
    { id: "geo", t: "Géopolitique", f: geoHtml },
    { id: "geoclair", nodash: 1, t: "Géopolitique en clair : où ça chauffe et ce que ça change", f: gcHtml, w: 1 },
    { id: "guide", nodash: 1, t: "Mon biais XAUUSD : le guide en 8 parties", f: guideHtml, w: 1 },
    { id: "flash", t: "Actualités", f: function () { return flashHtml(18); }, w: 1 },
    { id: "essentiel", nodash: 1, t: "L'essentiel du jour", f: essHtml, w: 1 },
    { id: "jour", nodash: 1, t: "Rapport du jour : ING, investingLive et projections des banques", f: jourHtml, w: 1 },
    { id: "fj", nodash: 1, t: "Fil FinancialJuice (relevé par le robot)", f: fjHtml, w: 1 },
    { id: "articles", nodash: 1, t: "Articles : à lire et déjà lus", f: artsHtml, w: 1 },
    { id: "tv", t: "Bloomberg TV en direct", f: tvHtml },
    { id: "alertes", t: "Mes alertes", f: alertsHtml }
  ];
  var dashCfg = null;
  try { dashCfg = JSON.parse(localStorage.getItem("mf-dash") || "null"); } catch (e) { dashCfg = null; }
  function dashOrder() {
    var ids = DASH.filter(function (b) { return !b.nodash; }).map(function (b) { return b.id; }), cfg = dashCfg && Array.isArray(dashCfg.order) ? dashCfg.order.filter(function (i) { return ids.indexOf(i) >= 0; }) : [];
    ids.forEach(function (i) { if (cfg.indexOf(i) < 0) cfg.push(i); });
    return cfg;
  }
  function dashHidden(id) { return !!(dashCfg && dashCfg.hide && dashCfg.hide.indexOf(id) >= 0); }
  function saveDash() { try { localStorage.setItem("mf-dash", JSON.stringify(dashCfg)); } catch (e) { /* stockage indisponible */ } }
  var dashEdit = false;
  function renderDashBlock(id) {
    var b = DASH.filter(function (x) { return x.id === id; })[0]; if (!b) return;
    var anim = typeof UACT !== "undefined" && Date.now() - UACT < 900;
    Array.prototype.forEach.call(document.querySelectorAll('.dblk[data-blk="' + id + '"] .dbody'), function (el) { if (el.closest(".branch") && !el.closest(".branch.on")) return; if (id === "ta" && taView === "tv" && !taForce && el.querySelector(".tatvbox[data-m]")) return; if (document.activeElement && /TEXTAREA|INPUT/.test(document.activeElement.tagName) && el.contains(document.activeElement)) return; /* ne pas effacer une saisie en cours */ var y = window.scrollY; try { el.innerHTML = b.f(); } catch (e) { el.innerHTML = '<p class="hint">Bloc indisponible pour le moment.</p>'; } if (anim) { el.classList.remove("swap"); void el.offsetWidth; el.classList.add("swap"); } if (Math.abs(window.scrollY - y) > 2) window.scrollTo(0, y); });
  }
  function dashHtml() {
    var ord = dashOrder();
    var edit = dashEdit ? '<div class="dedit"><b>Composer mon tableau de bord</b> : cochez les blocs à afficher, flèches pour réordonner.<ul>' + ord.map(function (id, i) { var b = DASH.filter(function (x) { return x.id === id; })[0]; return '<li><label class="chk"><input type="checkbox" data-dshow="' + id + '"' + (dashHidden(id) ? "" : " checked") + "> " + b.t + '</label><span><button type="button" class="btn" data-dmv="' + id + ':-1"' + (i ? "" : " disabled") + ' aria-label="Monter">▲</button><button type="button" class="btn" data-dmv="' + id + ':1"' + (i < ord.length - 1 ? "" : " disabled") + ' aria-label="Descendre">▼</button></span></li>'; }).join("") + '</ul><button type="button" class="btn" data-dreset="1">Remettre par défaut</button> <button type="button" class="btn" data-dedit="0">Terminé</button></div>' : "";
    return '<div class="dhead"><h1>MON TABLEAU DE BORD</h1><span>L\'essentiel en un écran · les rubriques détaillées sont en bas</span><button type="button" class="btn" data-dedit="' + (dashEdit ? 0 : 1) + '">' + (dashEdit ? "Terminé" : "✎ Composer mon tableau de bord") + "</button></div>" + edit +
      '<div id="dsess">' + sessHtml() + "</div>" + '<div class="dgrid">' + ord.filter(function (id) { return !dashHidden(id); }).map(function (id) { var b = DASH.filter(function (x) { return x.id === id; })[0]; var body; try { body = b.f(); } catch (e) { body = '<p class="hint">Bloc indisponible pour le moment.</p>'; } return '<section class="dblk' + (b.w ? " dw2" : "") + '" data-blk="' + id + '"><h2>' + b.t + '</h2><div class="dbody">' + body + "</div></section>"; }).join("") + "</div>";
  }
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-g8i],[data-g8y],[data-g8c],[data-dmxk],[data-cotthr],[data-cotsel],[data-corrw],[data-flkw],[data-fhz],[data-drvtab],[data-flf],[data-tvgo],[data-dedit],[data-dshow],[data-dmv],[data-dreset],[data-aldel],[data-alperm]"); if (!t) return;
    if (t.dataset.fhz) { fHz = t.dataset.fhz; renderDashBlock("force"); return; }
    if (t.dataset.g8i) { g8Ind = t.dataset.g8i; g8Save(); renderDashBlock("g8"); return; }
    if (t.dataset.g8y) { g8Yrs = +t.dataset.g8y; g8Save(); renderDashBlock("g8"); return; }
    if (t.dataset.g8c) { var gi = g8Cmp.indexOf(t.dataset.g8c); if (gi >= 0) g8Cmp.splice(gi, 1); else g8Cmp.push(t.dataset.g8c); g8Save(); renderDashBlock("g8"); return; }
    if (t.dataset.dmxk) { dmxPair = t.dataset.dmxk; try { localStorage.setItem("mf-dmx", dmxPair); } catch (x) { } renderDashBlock("dmx"); return; }
    if (t.dataset.cotthr) { cotThr = +t.dataset.cotthr; renderDashBlock("cot"); return; }
    if (t.dataset.cotsel) { cotSel = t.dataset.cotsel; try { localStorage.setItem("mf-cotsel", cotSel); } catch (x) { } renderDashBlock("cot"); return; }
    if (t.dataset.corrw) { CORR_W = +t.dataset.corrw; renderDashBlock("corr"); return; }
    if (t.dataset.flkw) { flKw = flKw === t.dataset.flkw ? "" : t.dataset.flkw; renderDashBlock("flash"); return; }
    if (t.dataset.drvtab) { drvTab = t.dataset.drvtab; try { localStorage.setItem("mf-drvtab", drvTab); } catch (x) { } renderDashBlock("drivers"); }
    else if (t.dataset.flf) { flashF = t.dataset.flf; renderDashBlock("flash"); }
    else if (t.dataset.tvgo) { tvOn = t.dataset.tvgo === "1"; renderDashBlock("tv"); }
    else if (t.dataset.dedit) { dashEdit = t.dataset.dedit === "1"; renderHub(); }
    else if (t.dataset.dshow) { dashCfg = dashCfg || { order: dashOrder(), hide: [] }; dashCfg.hide = dashCfg.hide || []; var i = dashCfg.hide.indexOf(t.dataset.dshow); if (t.checked && i >= 0) dashCfg.hide.splice(i, 1); if (!t.checked && i < 0) dashCfg.hide.push(t.dataset.dshow); saveDash(); renderHub(); }
    else if (t.dataset.dmv) { var p = t.dataset.dmv.split(":"), o = dashOrder(), k = o.indexOf(p[0]), j = k + (+p[1]); if (j >= 0 && j < o.length) { o.splice(k, 1); o.splice(j, 0, p[0]); dashCfg = dashCfg || { hide: [] }; dashCfg.order = o; saveDash(); renderHub(); } }
    else if (t.dataset.dreset) { dashCfg = null; try { localStorage.removeItem("mf-dash"); } catch (x) { } renderHub(); }
    else if (t.dataset.aldel) { ALERTS.splice(+t.dataset.aldel, 1); saveAlerts(); renderDashBlock("alertes"); }
    else if (t.dataset.alperm) { try { Notification.requestPermission().then(function () { renderDashBlock("alertes"); }); } catch (x) { } }
  });
  document.addEventListener("change", function (e) { var f = e.target.closest && e.target.closest("[data-alform]"); if (f && e.target.name === "k") { var k = e.target.value; f.s.style.display = k === "cal" ? "none" : ""; f.dir.style.display = k === "px" ? "" : "none"; f.v.style.display = k === "bias" ? "none" : ""; f.v.placeholder = k === "cal" ? "minutes avant (ex. 15)" : "niveau (ex. 4100)"; if (k === "bias") f.s.innerHTML = DRV_MK.map(function (m) { return '<option value="' + m.id + '">' + m.t + "</option>"; }).join(""); else if (k === "px") f.s.innerHTML = ALERT_SYM.map(function (s) { var d = liveDef(s); return d ? '<option value="' + s + '">' + d[1] + "</option>" : ""; }).join(""); } });
  document.addEventListener("submit", function (e) {
    var f = e.target.closest && e.target.closest("[data-alform]"); if (!f) return; e.preventDefault();
    var k = f.k.value, v = parseFloat(String(f.v.value).replace(/\s/g, "").replace(",", "."));
    if (k !== "bias" && !(v > 0)) { f.v.focus(); f.v.setAttribute("aria-invalid", "true"); return; }
    ALERTS.push(k === "px" ? { k: k, s: f.s.value, dir: f.dir.value, v: v } : k === "cal" ? { k: k, v: Math.round(v) } : { k: k, s: f.s.value });
    saveAlerts(); checkAlerts(); renderDashBlock("alertes");
  });
  setInterval(function () { Array.prototype.forEach.call(document.querySelectorAll("[data-cd]"), function (x) { x.textContent = cd(+x.dataset.cd - Date.now()); }); }, 1000);
  setInterval(function () { if (document.hidden) return; renderDashBlock("cours"); var ds = $("dsess"); if (ds && !curBr) ds.innerHTML = sessHtml(); }, 15000);
  setInterval(function () { if (!document.hidden) { renderDashBlock("next"); renderDashBlock("rel"); } checkAlerts(); }, 30000);

  /* ---------- Tuiles de l'accueil (chiffres vivants) ---------- */
  function renderHub() {
    var hub = $("hub"); if (!hub) return;
    var T = {};
    if (state.gold) { var g = goldStats(state.gold); T.or = [fmtN(g.px, 2) + " $", '<span class="' + cls(g.day) + '">' + pct(g.day) + "</span> jour · PAXG"]; }
    else { var sc = AUTO && AUTO.cot && AUTO.cot.XAU; T.or = ["XAU/USD", "cours en chargement" + (sc ? " · fonds acheteurs nets" : "")]; }
    var eu = pairOf("EURUSD"), s = series(eu); T.drivers = ["EUR/USD " + fmt(s[s.length - 1].v, 4), '<span class="' + cls(change7(s)) + '">' + pct(change7(s)) + "</span> sur 7 j · BCE"];
    var t10 = fred("DGS10"), cv = AUTO && AUTO.curves;
    var l10 = typeof LIVE !== "undefined" && LIVE.q.US10Y; if (l10 && t10 && l10.t && l10.t > Date.parse(t10.asof + "T12:00:00Z")) t10 = { v: l10.v, asof: new Date(l10.t).toISOString().slice(0, 10) };
    if (t10) T.taux = ["US 10 ans " + fmt(t10.v, 2) + " %", cv && cv.us && cv.eu && cv.us.now && cv.eu.now ? "écart 2 ans US − euro " + fmt(cv.us.now.v[4] - cv.eu.now.v[4], 2) + " pt" : "au " + shortD(t10.asof)];
    var t0 = new Date(); t0.setHours(0, 0, 0, 0);
    var nx = MEETINGS.filter(function (m) { return parseD(m.d) >= t0; })[0];
    if (nx) { var dd = Math.round((parseD(nx.d) - t0) / 864e5); T.banques = [nx.b, dd === 0 ? "décision aujourd'hui" : "prochaine décision dans " + dd + " j"]; }
    var cal = AUTO && AUTO.calendar;
    if (cal && cal.events) { var n7 = cal.events.filter(function (e) { var x = Date.parse(e.d); return e.i === "High" && x > Date.now() && x < Date.now() + 7 * 864e5; }).length; T.calendrier = [n7 + " publications", "à fort impact d'ici 7 jours"]; }
    var an = AUTO && AUTO.analyses; if (an && an.length) T.actus = [an.length + " articles", "dernier : " + (an[0].d ? shortD(an[0].d) : "–") + (an[0].bank ? " · " + esc(an[0].bank) : "")];
    var hz = typeof straitStats === "function" && straitStats("Strait of Hormuz"); if (!hz && WMAP) T.carte = ["176 pays", "carte macro et trafic maritime"]; if (hz) T.geo = ["Ormuz " + fmt(hz.a, 0) + " navires/j", hz.ch === null ? "" : '<span class="' + cls(hz.ch) + '">' + pct(hz.ch) + "</span> sur 7 j · FMI"];
    var v = fred("VIXCLS"), fg = AUTO && AUTO.fng; if (v) T.direct = ["VIX " + fmt(v.v, 1), fg ? "Peur et avidité : " + Math.round(fg.score) : ""];
    var cg = AUTO && AUTO.cot && AUTO.cot.XAU; if (cg) T.cot = ["Or : " + (cg.net >= 0 ? "+" : "−") + Math.abs(cg.net).toLocaleString("fr-FR"), "positions nettes des fonds · " + shortD(cg.date)];
    T.outils = ["Lots, pivots", "calculs instantanés"];
    try { var tR = taCalc("EURUSD", "D"); if (tR) { var tn = tR.v.length, trs = tR.rsi[tn - 1]; T.analyse = ["EUR/USD RSI " + (trs === null ? "–" : Math.round(trs)), (tR.ma50[tn - 1] !== null ? (tR.v[tn - 1] >= tR.ma50[tn - 1] ? "au-dessus" : "sous") + " de la MM50" : "moyennes mobiles") + " · 1 h à 1 sem."]; } } catch (e) { /* données absentes */ }
    var calE = (AUTO && AUTO.calendar && AUTO.calendar.events) || [], nT = calE.filter(function (e) { var d = new Date(e.d); return !isNaN(d) && kinDay(d) === kinDay() && e.i === "High"; }).length;
    var gS = dSeries("gold"); T.matin = [nT ? nT + " publication" + (nT > 1 ? "s" : "") + " forte" + (nT > 1 ? "s" : "") : "Pas de publication forte",  gS ? 'or hier <span class="' + cls(gS.last[1] - gS.prev[1]) + '">' + pct((gS.last[1] / gS.prev[1] - 1) * 100) + "</span> · résumé en un écran" : "résumé en un écran"];
    if (AUTO && AUTO.sources) { var tl = srcTally(); T.donnees = [tl.ok + " / " + tl.tot, "sources à jour" + (tl.old + tl.st + tl.ko ? " · " + (tl.old + tl.st + tl.ko) + " à surveiller" : "")]; }
    hub.innerHTML = '<div class="dash" style="grid-column:1/-1">' + dashHtml() + '</div><div class="hubhead" style="grid-column:1/-1"><h1>TOUTES LES RUBRIQUES</h1><span>Touchez une rubrique pour le détail · ou tapez une recherche en haut (ex. zone euro, Ormuz, inflation)</span></div>' + SECT.map(function (s) { /* étape 3c : tuiles rangées par section */
      return '<h2 class="hubgrp" style="grid-column:1/-1">' + s.ic + " " + s.t + "</h2>" + s.p.filter(function (id) { return id; }).map(function (id) { return BR.filter(function (x) { return x.id === id; })[0]; }).filter(Boolean).map(function (b) {
      var gh = "";
      var x = T[b.id] || ["–", ""];
      return gh + '<a class="tilecard" href="#/' + b.id + '"><div class="tk">' + b.t + "<i>" + b.ic + '</i></div><div class="big">' + x[0] + '</div><div class="sub">' + x[1] + '</div><div class="desc">' + b.d + '</div><div class="go">Entrer →</div></a>';
    }).join(""); }).join("");
  }

  /* ---------- Taux & pricing ---------- */
  var cvCmp = "m1";
  function fedPath() {
    var m = AUTO && AUTO.markets && AUTO.markets.kalshi; if (!m) return [];
    var ev = {};
    m.filter(function (x) { return x.s === "KXFED" && x.p !== null; }).forEach(function (x) {
      var src = (x.o || "") + " " + (x.t || ""), n = /(-?\d+(?:\.\d+)?)\s*%/.exec(src); if (!n) return;
      /* Estimation prudente : prix milieu si l'écart achat/vente est serré, sinon le côté le plus proche de 0 ou 1. */
      var pr = x.p;
      if (typeof x.bid === "number" && typeof x.ask === "number" && x.ask - x.bid > 0.12) pr = x.p < 0.5 ? x.bid : x.ask;
      var th = parseFloat(n[1]), below = /below|under|less than/i.test(x.o || "");
      (ev[x.ev] = ev[x.ev] || { close: x.close, th: [] }).th.push([th, below ? 1 - pr : pr]);
    });
    var today = iso(new Date());
    return Object.keys(ev).map(function (k) {
      var e = ev[k], th = e.th.sort(function (a, b) { return a[0] - b[0]; });
      if (th.length < 3 || (e.close || "") < today) return null;
      /* P(taux > seuil) doit diminuer quand le seuil monte : on impose cette logique. */
      var run = 1; th.forEach(function (q) { q[1] = Math.max(0, Math.min(run, q[1])); run = q[1]; });
      if (th[0][1] < 0.5) return null; /* seuils trop hauts : médiane impossible à situer */
      var med = null; for (var i = 0; i < th.length; i++) { if (th[i][1] < 0.5) { med = th[i][0]; break; } }
      if (med === null) return null;
      var curU = fedUp(), cu = curU ? curU.v : null;
      var pAbove = function (x) { var r = null; th.forEach(function (q) { if (Math.abs(q[0] - x) < 1e-6) r = q[1]; }); return r; };
      var up = cu !== null ? pAbove(cu) : null, dn = cu !== null && pAbove(cu - 0.25) !== null ? 1 - pAbove(cu - 0.25) : null;
      var mo = /-(\d{2})([A-Z]{3})/.exec(k);
      return { k: k, close: e.close, label: mo ? (MOIS_EN[mo[2]] || mo[2]) + " " + mo[1] : e.close, exp: med, up: up, dn: dn };
    }).filter(Boolean).sort(function (a, b) { return a.close < b.close ? -1 : 1; }).slice(0, 8);
  }
  function lineChart(svg, W, H, series, opts) {
    var all = []; series.forEach(function (s) { s.pts.forEach(function (p) { if (p[1] !== null && p[1] !== undefined) all.push(p[1]); }); });
    if (opts.ref !== undefined) all.push(opts.ref);
    if (!all.length) { svg.innerHTML = ""; return; }
    var lo = Math.min.apply(null, all), hi = Math.max.apply(null, all), pad = (hi - lo) * 0.15 || 0.2; lo -= pad; hi += pad;
    var L = opts.L || (hi - lo > 100 ? 62 : 36), R = 8, T = 10, B = 22, n = opts.n;
    var sx = function (i) { return L + (W - L - R) * (n > 1 ? i / (n - 1) : 0.5); }, sy = function (v) { return T + (H - T - B) * (1 - (v - lo) / (hi - lo)); };
    var h = "";
    for (var k = 0; k < 4; k++) { var v = lo + (hi - lo) * k / 3; h += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + sy(v).toFixed(1) + '" y2="' + sy(v).toFixed(1) + '" stroke="#1c1a12"/><text x="' + (L - 4) + '" y="' + (sy(v) + 3).toFixed(1) + '" text-anchor="end">' + (hi - lo > 100 ? Math.round(v).toLocaleString("fr-FR") : v.toFixed(2).replace(".", ",")) + "</text>"; }
    if (opts.ref !== undefined) h += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + sy(opts.ref).toFixed(1) + '" y2="' + sy(opts.ref).toFixed(1) + '" stroke="#8d8878" stroke-dasharray="4 4"/>';
    if (opts.zero && lo < 0 && hi > 0) h += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + sy(0).toFixed(1) + '" y2="' + sy(0).toFixed(1) + '" stroke="#4a4430"/>';
    (opts.xl || []).forEach(function (l, i) { if (l) h += '<text x="' + sx(i).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="middle">' + esc(l) + "</text>"; });
    series.forEach(function (s) {
      var d = "", started = false;
      s.pts.forEach(function (p) { if (p[1] === null || p[1] === undefined) return; d += (started ? "L" : "M") + sx(p[0]).toFixed(1) + " " + sy(p[1]).toFixed(1); started = true; });
      if (d) h += '<path d="' + d + '" fill="none" stroke="' + s.c + '" stroke-width="' + (s.w || 1.8) + '"' + (s.dash ? ' stroke-dasharray="5 4" class="fd"' : ' pathLength="1" class="dr"') + ' stroke-linejoin="round"/>';
      if (s.dots) s.pts.forEach(function (p) { if (p[1] !== null) h += '<circle cx="' + sx(p[0]).toFixed(1) + '" cy="' + sy(p[1]).toFixed(1) + '" r="3" fill="' + s.c + '"/>'; });
    });
    svg.innerHTML = h;
    svg.__lc = { sx: sx, sy: sy, series: series, n: n, lab: opts.lab || opts.xl || [], W: W, H: H, L: L, R: R, T: T, B: B, dec: hi - lo > 100 ? 0 : 2 };
    if (!svg.__lcb) { svg.__lcb = 1; crosshair(svg); }
  }
  /* Curseur qui suit la souris ou le doigt : valeur exacte au point survolé */
  function crosshair(svg) {
    var draw = function (ev) {
      var c = svg.__lc; if (!c || !c.n) return;
      var m = svg.getScreenCTM(); if (!m) return;
      var pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY; var q = pt.matrixTransform(m.inverse());
      var i = Math.round((q.x - c.L) / (c.W - c.L - c.R) * (c.n - 1)); i = Math.max(0, Math.min(c.n - 1, i));
      var rows = [], h = "", x = c.sx(i);
      c.series.forEach(function (s) { var p = s.pts.filter(function (p) { return p[0] === i; })[0]; if (!p || p[1] === null || p[1] === undefined) return; rows.push([s.c, p[1]]); h += '<circle class="xc" cx="' + x.toFixed(1) + '" cy="' + c.sy(p[1]).toFixed(1) + '" r="4" fill="' + s.c + '"/>'; });
      if (!rows.length) return;
      var lab = c.lab[i] ? String(c.lab[i]) : "", lines = (lab ? [lab] : []).concat(rows.map(function (r) { return r[1].toLocaleString("fr-FR", { minimumFractionDigits: c.dec, maximumFractionDigits: c.dec }); }));
      var bw = Math.max.apply(null, lines.map(function (t) { return t.length; })) * 6.4 + 14, bh = lines.length * 13 + 8;
      var bx = x + 10 + bw > c.W - c.R ? x - 10 - bw : x + 10, by = c.T + 2;
      var t = '<rect x="' + bx.toFixed(1) + '" y="' + by + '" width="' + bw.toFixed(1) + '" height="' + bh + '" rx="2"/>';
      lines.forEach(function (l, k) { var col = lab && k === 0 ? "#8d8878" : rows[k - (lab ? 1 : 0)][0]; t += '<text x="' + (bx + 7).toFixed(1) + '" y="' + (by + 14 + k * 13) + '" style="fill:' + col + '">' + esc(l) + "</text>"; });
      var g = svg.querySelector("g.xh"); if (!g) { g = document.createElementNS("http://www.w3.org/2000/svg", "g"); g.setAttribute("class", "xh"); g.setAttribute("pointer-events", "none"); svg.appendChild(g); }
      g.innerHTML = '<line x1="' + x.toFixed(1) + '" x2="' + x.toFixed(1) + '" y1="' + c.T + '" y2="' + (c.H - c.B) + '"/>' + h + t;
    };
    var hide = function () { var g = svg.querySelector("g.xh"); if (g) g.parentNode.removeChild(g); };
    svg.addEventListener("pointermove", draw); svg.addEventListener("pointerdown", draw); svg.addEventListener("pointerleave", hide); svg.addEventListener("pointercancel", hide);
  }
  function renderPricing() {
    if (!$("fedPath")) return;
    var cur = fedUp(), fp = fedPath(), ks = AUTO && AUTO.sources ? AUTO.sources.filter(function (s) { return s.id === "pm.kalshi.KXFED"; })[0] : null;
    try { $("fedRep").innerHTML = fedRepHtml(); } catch (e) { $("fedRep").innerHTML = '<p class="hint">Trajectoire indisponible pour le moment.</p>'; }
    if (fp.length) {
      var FW = typeof fedWatchCalc === "function" ? fedWatchCalc() : null, fwAt = function (p) { if (!FW || !p.close) return null; var r = FW.res.filter(function (x) { return x.d.slice(0, 7) === p.close.slice(0, 7); })[0]; if (!r) return null; var e = 0; r.cumul.forEach(function (c) { e += c.s * c.p; }); return FW.up + e * 0.25; };
      var ser = [{ pts: fp.map(function (p, i) { return [i, p.exp]; }), c: "#f2b01e", dots: 1 }], fwPts = fp.map(function (p, i) { return [i, fwAt(p)]; });
      if (fwPts.some(function (q) { return q[1] !== null; })) ser.push({ pts: fwPts, c: "#4da3ff", dots: 1 });
      lineChart($("fedPath"), 400, 190, ser, { n: fp.length, ref: cur ? cur.v : undefined, xl: fp.map(function (p) { return p.label; }) });
      $("fedTbl").innerHTML = '<thead><tr><th>Réunion</th><th class="r" title="Niveau médian de la borne haute">Kalshi</th><th class="r" title="Borne haute moyenne attendue, méthode CME FedWatch (contrats à terme fed funds)">Méthode CME</th><th class="r" title="Probabilité d\'être au-dessus du taux actuel">Hausse</th><th class="r" title="Probabilité d\'être en dessous du taux actuel">Baisse</th></tr></thead><tbody>' + fp.map(function (p) {
        var P = function (v) { return v === null || v === undefined ? "–" : Math.round(v * 100) + " %"; };
        var fv = fwAt(p);
        return "<tr><td>" + esc(p.label) + '</td><td class="r num">' + fmt(p.exp, 2) + ' %</td><td class="r num" style="color:#4da3ff">' + (fv === null ? "–" : fmt(fv, 2) + " %") + '</td><td class="r num up">' + P(p.up) + '</td><td class="r num down">' + P(p.dn) + "</td></tr>";
      }).join("") + "</tbody>";
      $("fedMeta").innerHTML = "ligne pointillée = taux actuel " + (cur ? fmt(cur.v, 2) + " %" : "") + ' · <span style="color:#f2b01e">●</span> Kalshi (médiane) ' + (ks && ks.asof ? shortD(ks.asof) + " " + badge(fresh(ks.asof, "daily")) : "") + (FW ? ' · <span style="color:#4da3ff">●</span> méthode CME (moyenne, contrats à terme) ' + (FW.asof ? shortD(FW.asof.slice(0, 10)) + " " + badge(Date.now() - Date.parse(FW.asof) < 4 * 864e5 ? "ok" : "old") : "") : "");
    } else { $("fedPath").innerHTML = ""; $("fedTbl").innerHTML = ""; $("fedMeta").textContent = "Pas encore de contrats Kalshi exploitables (robot)."; }
    var C = (AUTO && AUTO.curves) || {}, us = C.us, eu = C.eu, ser = [], lg = [];
    if (us && us.now) { ser.push({ pts: us.now.v.map(function (v, i) { return [i, v]; }), c: "#f2b01e" }); lg.push('<span><i style="background:#f2b01e"></i>États-Unis ' + shortD(us.now.d) + "</span>"); if (us[cvCmp]) { ser.push({ pts: us[cvCmp].v.map(function (v, i) { return [i, v]; }), c: "#f2b01e", dash: 1, w: 1.2 }); lg.push('<span><i class="d" style="border-color:#f2b01e"></i>États-Unis ' + shortD(us[cvCmp].d) + "</span>"); } }
    if (eu && eu.now) { ser.push({ pts: eu.now.v.map(function (v, i) { return [i, v]; }), c: "#4da3ff" }); lg.push('<span><i style="background:#4da3ff"></i>Zone euro ' + shortD(eu.now.d) + "</span>"); if (eu[cvCmp]) { ser.push({ pts: eu[cvCmp].v.map(function (v, i) { return [i, v]; }), c: "#4da3ff", dash: 1, w: 1.2 }); lg.push('<span><i class="d" style="border-color:#4da3ff"></i>Zone euro ' + shortD(eu[cvCmp].d) + "</span>"); } }
    var ten = (us && us.tenors) || (eu && eu.tenors) || [];
    lineChart($("crvSvg"), 400, 210, ser, { n: ten.length, xl: ten });
    $("crvLg").innerHTML = lg.join("") || "Courbes pas encore publiées par le robot.";
    $("crvMeta").innerHTML = (us && us.now ? "Trésor US " + badge(fresh(us.now.d, "daily")) : "") + (eu && eu.now ? " · BCE " + badge(fresh(eu.now.d, "daily")) : "") + " · échéances de 1 mois à 30 ans";
    [["2", "sp2"], ["10", "sp10"]].forEach(function (q) {
      var a = us && us["hist" + q[0]], b = eu && eu["hist" + q[0]];
      if (!a || !b || !a.length || !b.length) { $(q[1] + "Svg").innerHTML = ""; $(q[1] + "Txt").textContent = "Données pas encore publiées par le robot."; $(q[1] + "Meta").textContent = ""; return; }
      var mb = {}; b.forEach(function (p) { mb[p[0]] = p[1]; });
      var pts = a.filter(function (p) { return mb[p[0]] !== undefined; }).map(function (p) { return [p[0], Math.round((p[1] - mb[p[0]]) * 100) / 100]; });
      if (pts.length < 3) { $(q[1] + "Txt").textContent = "Pas assez de dates communes."; return; }
      lineChart($(q[1] + "Svg"), 400, 170, [{ pts: pts.map(function (p, i) { return [i, p[1]]; }), c: "#c77dff" }], { n: pts.length, zero: 1, xl: pts.map(function (p, i) { return i === 0 || i === pts.length - 1 || i === Math.floor(pts.length / 2) ? shortD(p[0]) : ""; }) });
      var last = pts[pts.length - 1], m1 = pts[Math.max(0, pts.length - 22)], d = last[1] - m1[1];
      $(q[1] + "Meta").innerHTML = "au " + shortD(last[0]) + " : <b>" + fmt(last[1], 2) + " pt</b> " + badge(fresh(last[0], "daily"));
      $(q[1] + "Txt").innerHTML = "Sur un mois, l'écart a " + (Math.abs(d) < 0.05 ? "peu bougé" : d > 0 ? "<b>augmenté</b> de " + fmt(d, 2) + " pt : plutôt favorable au <b>dollar</b> face à l'euro" : "<b>baissé</b> de " + fmt(-d, 2) + " pt : plutôt favorable à l'<b>euro</b> face au dollar") + ". Une piste de lecture, pas un signal.";
    });
    $("prMeta").textContent = "Kalshi · Trésor US · BCE";
  }
  Array.prototype.forEach.call(document.querySelectorAll(".seg button[data-cv]"), function (b) {
    b.addEventListener("click", function () { cvCmp = b.getAttribute("data-cv"); Array.prototype.forEach.call(document.querySelectorAll(".seg button[data-cv]"), function (x) { x.setAttribute("aria-pressed", String(x === b)); }); renderPricing(); });
  });
  function initRateMinis() { buildMinis($("rateMinis"), RATE_MINIS); }

  /* ---------- Analyses de banques ---------- */
  var anF = "all";
  function renderAnalyses() {
    var a = (AUTO && AUTO.analyses) || [], q = ($("anQ").value || "").trim().toLowerCase();
    var L = a.filter(function (x) { return (anF === "all" || (anF === "usd" && x.usd) || (anF === "eur" && x.eur) || (anF === "bank" && x.bank)) && (!q || (x.t + " " + (x.bank || "") + " " + x.src).toLowerCase().indexOf(q) >= 0); });
    $("anList").innerHTML = L.length ? L.slice(0, 40).map(function (x) {
      var ok = /^https?:\/\//.test(x.l || "");
      return '<li><span class="d mono" style="font-size:11px;color:var(--muted)">' + (x.d ? shortD(x.d) : "–") + "</span><span>" + (ok ? '<a href="' + esc(x.l) + '" target="_blank" rel="noopener">' + esc(x.t) + "</a>" : esc(x.t)) + (x.x ? '<p class="fx">' + esc(x.x.length > 240 ? x.x.slice(0, 237).replace(/\s+\S*$/, "") + "…" : x.x) + "</p>" : "") +
        '<span class="tags"><span class="pill">' + esc(x.src) + "</span>" + (x.bank ? '<span class="pill t-bank">' + esc(x.bank) + "</span>" : "") + (x.usd ? '<span class="pill t-usd">USD</span>' : "") + (x.eur ? '<span class="pill t-eur">EUR</span>' : "") + (x.rate ? '<span class="pill">taux</span>' : "") + "</span></span></li>";
    }).join("") : '<li><span></span><span>' + (a.length ? "Aucun article avec ce filtre." : "Pas encore d'articles du robot. Voir la branche « Données ».") + "</span></li>";
    var srcs = AUTO && AUTO.sources ? AUTO.sources.filter(function (s) { return /^an\./.test(s.id); }) : [], okS = srcs.filter(function (s) { return s.ok; });
    $("anMeta").innerHTML = srcs.length ? okS.length + "/" + srcs.length + " sources · " + a.length + " articles " + (okS.length ? badge("ok") : badge("ko")) : "robot : en attente";
  }
  Array.prototype.forEach.call(document.querySelectorAll(".seg button[data-af]"), function (b) {
    b.addEventListener("click", function () { anF = b.getAttribute("data-af"); Array.prototype.forEach.call(document.querySelectorAll(".seg button[data-af]"), function (x) { x.setAttribute("aria-pressed", String(x === b)); }); renderAnalyses(); });
  });
  $("anQ").addEventListener("input", renderAnalyses);

  /* ---------- Recherche globale ---------- */
  var CUR_AL = { USD: "dollar américain états-unis usa us fed", EUR: "euro zone euro eurozone bce europe", GBP: "livre sterling royaume-uni angleterre boe", JPY: "yen japon boj", CHF: "franc suisse suisse bns",
    AUD: "dollar australien australie rba", CAD: "dollar canadien canada boc", NZD: "dollar néo-zélandais nouvelle-zélande rbnz" };
  var KW = { ezone: "écart de taux spread oat bund btp france allemagne italie espagne grèce portugal fragmentation zone euro sovciss ciss target2 tpi bce stress souverain obligations", deficits: "déficit budgétaire dette publique solde public maastricht 3% 60% eurostat ocde trésor ons emprunt pacte de stabilité", taux_move: "move volatilité obligataire", geopol: "géopolitique geopolitique moniteur risque guerre conflit crise escalade gdelt gpr sanctions prédiction polymarket pétrole brent gaz défense otan iran israël russie ukraine taïwan chine yémen venezuela calendrier géopolitique alertes", scenarios: "scénarios lecture macro or dollar haussier baissier confirmation invalidation facteurs", fstr: "force des devises 1h 4h jour semaine dominante divergence currency strength", flux: "flux or etf gld cot gestionnaires banques centrales demande physique", multi: "moniteur multi-actifs corrélations divergences régime cross asset", regime: "régime macro croissance inflation politique monétaire restrictive accommodante risk-on risk-off", courbe: "courbe des taux pente 2s10s 5s30s 2 ans 5 ans 30 ans taux réel point mort décomposition steepener flattener", moteurs: "moteurs drivers marché facteurs fed taux réels dollar pétrole peur vix inflation emploi", matin: "ce matin résumé hier veille journée aujourd'hui biais brief", reactions: "réactions marché mémoire publication historique or dollar après", dotplot: "dot plot fed projections sep membres fomc taux médiane", bceproj: "bce projections zone euro europe croissance inflation scénarios ecb", cycle: "cycle économique récession sahm horloge expansion ralentissement stagflation reprise", orvol: "volatilité or gvz fourchette mouvement attendu ratio argent régression sensibilité", taylor: "taylor règle taux fed neutre", surprises: "surprise économique réel prévu ecsu", reserves: "réserves banques centrales or achats wira", or: "gold xau or métal précieux", scorecard: "piliers or tableau de bord", saison: "saisonnalité mois historique 20 ans", pricing: "pricing anticipations fed courbe taux trajectoire écart",
    ecarts: "écart différentiel taux carry", taux: "rendement 10 ans vix dollar treasury", desk: "breakeven inflation anticipée gvz conditions financières", banques: "taux directeur décision",
    probas: "probabilité fedwatch kalshi polymarket", agenda: "réunion prochaine décision", comite: "comité hawkish dovish", actus: "communiqué actualité news", calendrier: "calendrier cpi nfp pib pmi publication",
    indicateurs: "inflation chômage pib salaires pmi indicateurs", analyses: "analyse banque note article ing goldman", consensus: "consensus prévision banques", videos: "vidéo youtube",
    monde: "carte monde pays", maritime: "maritime navires détroits pétrole ormuz suez", marches: "marchés direct graphique peur avidité", cot: "cot positions fonds cftc", sentiment: "sentiment retail particuliers",
    calc: "calculateur lot position risque", outils: "pivots convertisseur", robot: "fraîcheur données sources", heat: "carte thermique heatmap", correl: "corrélation", vola: "volatilité pips" };
  function norm(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""); }
  function searchAll(q) {
    var nq = norm(q).trim(), out = []; if (nq.length < 2) return out;
    var hit = function (txt) { return norm(txt).indexOf(nq) >= 0; };
    if (/zone ?euro|eurozone|^euro|bce|^eur/.test(nq)) {
      out.push({ k: "Carte", t: "Zone euro sur la carte", e: "Les 21 pays, taux BCE, inflation", a: function () { mapPt = ""; $("mapInd").value = "1"; mapSel = "EZ"; goBranch("carte"); setTimeout(drawMap, 60); } });
      out.push({ k: "Banque", t: "BCE : taux, réunions, communiqués", e: "Branche Banques centrales", a: function () { openPanel("banques"); } });
      out.push({ k: "Taux", t: "Courbe des taux zone euro vs États-Unis", e: "Branche Taux & pricing", a: function () { openPanel("pricing"); } });
      out.push({ k: "Calendrier", t: "Publications de la zone euro (EUR)", e: "Calendrier filtré sur l'euro", a: function () { CAL_CUR.forEach(function (c) { calCur[c] = c === "EUR"; }); Array.prototype.forEach.call(document.querySelectorAll("#calCur input"), function (i) { i.checked = i.getAttribute("data-c") === "EUR"; }); renderCal(); openPanel("calendrier"); } });
      out.push({ k: "Analyses", t: "Analyses sur l'euro", e: "Notes de banques filtrées", a: function () { anF = "eur"; Array.prototype.forEach.call(document.querySelectorAll(".seg button[data-af]"), function (x) { x.setAttribute("aria-pressed", String(x.getAttribute("data-af") === "eur")); }); renderAnalyses(); openPanel("analyses"); } });
      out.push({ k: "Paire", t: "EUR/USD", e: "Graphique et variation", a: function () { state.sel = "EURUSD"; renderPairs(); drawPair(); openPanel("selPanel"); } });
    }
    BR.forEach(function (b) { if (hit(b.t + " " + b.d)) out.push({ k: "Branche", t: b.t, e: b.d, a: function () { goBranch(b.id); } }); });
    Object.keys(CUR_AL).forEach(function (c) { if (hit(c + " " + CUR_AL[c])) out.push({ k: "Devise", t: c + " : calendrier, banque, analyses", e: CUR_AL[c].split(" ").slice(0, 3).join(" "), a: function () { CAL_CUR.forEach(function (x) { calCur[x] = x === c; }); Array.prototype.forEach.call(document.querySelectorAll("#calCur input"), function (i) { i.checked = i.getAttribute("data-c") === c; }); renderCal(); openPanel("calendrier"); } }); });
    PAIRS.forEach(function (p) { if (hit(p.n) || hit(p.id)) out.push({ k: "Paire", t: p.n, e: "Graphique, force, volatilité", a: function () { state.sel = p.id; renderPairs(); drawPair(); openPanel("selPanel"); } }); });
    SHIPFR.forEach(function (s) { if (hit(s[1]) || hit(s[0])) { var full = WMAP && WMAP.pts ? Object.keys(WMAP.pts).filter(function (k) { return k.indexOf(s[0]) >= 0; })[0] : null; if (full) out.push({ k: "Détroit", t: s[1], e: "Trafic maritime et navires en direct", a: function () { $("mapInd").value = "0"; mapPt = full; goBranch("carte"); setTimeout(drawMap, 60); } }); } });
    Object.keys(KW).forEach(function (id) { var el = $(id), h2 = el && el.querySelector("h2"); if (h2 && hit(h2.textContent + " " + KW[id])) out.push({ k: "Outil", t: h2.textContent, e: "Branche " + (BR.filter(function (b) { return b.id === PANEL_BR[id]; })[0] || {}).t, a: function () { openPanel(id); } }); });
    if (WMAP) WMAP.c.forEach(function (c) { if (c[0] && hit(c[1])) out.push({ k: "Pays", t: c[1], e: "Fiche détaillée : tension géopolitique, avis officiels, économie, historique", a: function () { mapPt = ""; if (MAPIND[+$("mapInd").value][0] === "ship") $("mapInd").value = "1"; mapSel = c[0]; $("mapCty").value = c[0]; goBranch("carte"); setTimeout(drawMap, 60); } }); });
    ((AUTO && AUTO.analyses) || []).forEach(function (x) { if (out.length < 40 && hit(x.t + " " + (x.bank || ""))) out.push({ k: "Analyse", t: x.t, e: x.src + (x.d ? " · " + shortD(x.d) : ""), a: function () { if (/^https?:/.test(x.l)) window.open(x.l, "_blank", "noopener"); } }); });
    var seen = {}; return out.filter(function (r) { var k = r.k + r.t; if (seen[k]) return false; seen[k] = 1; return true; }).slice(0, 14);
  }
  function initSearch() {
    var inp = $("cmdIn"), box = document.createElement("div"); box.className = "sres"; box.id = "sres"; box.hidden = true; box.setAttribute("role", "listbox");
    inp.parentNode.appendChild(box); inp.setAttribute("placeholder", "Rechercher : zone euro, Ormuz, inflation, BCE… (touche /)"); inp.style.textTransform = "none"; inp.style.maxWidth = "none"; inp.removeAttribute("list");
    var res = [], sel = -1;
    var show = function () {
      res = searchAll(inp.value); sel = -1;
      if (!res.length) { box.hidden = !inp.value.trim(); box.innerHTML = inp.value.trim().length >= 2 ? '<button type="button" disabled><small>—</small><span>Aucun résultat. Essayez : euro, or, Ormuz, inflation, COT…</span></button>' : ""; return; }
      box.hidden = false;
      box.innerHTML = res.map(function (r, i) { return '<button type="button" role="option" data-i="' + i + '"><small>' + esc(r.k) + "</small><span><b>" + esc(r.t) + "</b><em>" + esc(r.e || "") + "</em></span></button>"; }).join("");
    };
    var pick = function (i) { var r = res[i]; if (!r) return; box.hidden = true; inp.value = ""; inp.blur(); $("cmdMsg").textContent = r.k + " → " + r.t; r.a(); };
    inp.addEventListener("input", show);
    inp.addEventListener("keydown", function (e) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (!res.length) return; sel = (sel + (e.key === "ArrowDown" ? 1 : -1) + res.length) % res.length; Array.prototype.forEach.call(box.children, function (b, i) { b.classList.toggle("sel", i === sel); }); }
      if (e.key === "Enter" && res.length) { e.preventDefault(); e.stopImmediatePropagation(); pick(sel < 0 ? 0 : sel); }
      if (e.key === "Escape") { box.hidden = true; }
    }, true);
    box.addEventListener("click", function (e) { var b = e.target.closest("button[data-i]"); if (b) pick(+b.getAttribute("data-i")); });
    document.addEventListener("click", function (e) { if (!e.target.closest(".cmdbar")) box.hidden = true; });
  }

  /* ---------- Fiche détaillée : clic sur un indicateur ---------- */
  var DET = {
    DGS10: ["Rendement US 10 ans", " %", 2, "Taux auquel l'État américain emprunte sur 10 ans. Il sert de référence au monde entier (crédits, actions, dollar).", "En hausse : le dollar est souvent soutenu, l'or freiné, les actions de croissance pénalisées. En baisse : l'inverse.", "https://home.treasury.gov/resource-center/data-chart-center/interest-rates"],
    DGS2: ["Rendement US 2 ans", " %", 2, "Taux à 2 ans : le reflet le plus direct de ce que le marché attend de la Fed dans les prochains mois.", "S'il monte, le marché attend une Fed plus ferme (bon pour le dollar). S'il baisse, il attend des baisses de taux (bon pour l'or).", "https://home.treasury.gov/resource-center/data-chart-center/interest-rates"],
    T10Y2Y: ["Écart 10 ans − 2 ans", " pt", 2, "Différence entre taux longs et courts : la « pente » de la courbe des taux.", "Négative (courbe inversée) : le marché anticipe un ralentissement ou des baisses de taux, historiquement un signal avant les récessions. Une pente qui se redresse fortement après une inversion accompagne souvent le début des baisses de taux.", "https://home.treasury.gov/resource-center/data-chart-center/interest-rates"],
    DFII10: ["Rendement réel 10 ans", " %", 2, "Rendement d'une obligation protégée contre l'inflation (TIPS) : ce que rapporte vraiment l'argent placé, inflation déduite.", "Principal moteur de l'or à moyen terme : quand le taux réel monte, détenir de l'or (qui ne rapporte rien) coûte plus cher, l'or baisse souvent ; quand il baisse, l'or est soutenu.", "https://home.treasury.gov/resource-center/data-chart-center/interest-rates"],
    T10YIE: ["Inflation anticipée 10 ans", " %", 2, "Inflation moyenne que le marché obligataire anticipe sur 10 ans (taux nominal − taux réel).", "En hausse : le marché craint plus d'inflation, souvent favorable à l'or. Au-dessus de 2,5 % durablement, la Fed s'inquiète.", "https://home.treasury.gov/"],
    T5YIFR: ["Inflation 5 ans dans 5 ans", " %", 2, "Inflation attendue entre dans 5 ans et dans 10 ans. La Fed la suit pour juger si sa cible de 2 % reste crédible.", "Proche de 2–2,5 % : anticipations bien ancrées. Nettement au-dessus : risque de perte de crédibilité, la Fed doit rester ferme.", "https://home.treasury.gov/"],
    VIXCLS: ["VIX", "", 1, "Volatilité attendue des actions américaines sur 30 jours : le « thermomètre de la peur ».", "Sous 15 : marché calme. 15–20 : normal. 20–30 : tension, réduire la taille des positions. Au-dessus de 30 : stress, l'or et le yen profitent souvent comme refuges.", "https://www.cboe.com/tradable_products/vix/"],
    GVZCLS: ["Volatilité de l'or (GVZ)", "", 1, "Volatilité attendue de l'or sur 30 jours (le « VIX de l'or »).", "Au-dessus de 25 : mouvements violents à prévoir, élargir les stops et réduire la taille. Très bas : marché calme, cassures possibles.", "https://www.cboe.com/"],
    DXY: ["Indice du dollar (DXY)", "", 2, "Valeur du dollar face à 6 grandes devises (euro surtout). Recalculé ici avec les taux de la BCE.", "En hausse : dollar fort, souvent mauvais pour l'or et les paires EUR/USD, GBP/USD. En baisse : l'inverse.", "https://data.ecb.europa.eu/"],
    DTWEXBGS: ["Dollar large (indice Fed)", "", 1, "Indice du dollar face à un large panier de devises, calculé par la Fed.", "Même lecture que le DXY, sur un panier plus large.", "https://fred.stlouisfed.org/series/DTWEXBGS"],
    DFEDTARU: ["Taux de la Fed (borne haute)", " %", 2, "Taux directeur des États-Unis, fixé par la Fed toutes les 6 à 8 semaines.", "C'est la référence de tous les taux en dollar. Les marchés réagissent surtout à l'écart entre la décision et ce qui était attendu (voir la branche Taux & pricing).", "https://www.newyorkfed.org/markets/reference-rates/effr"],
    ECBDFR: ["Taux de dépôt de la BCE", " %", 2, "Taux directeur de la zone euro.", "L'écart avec le taux de la Fed influence EUR/USD : quand il se réduit en faveur de l'euro, l'euro est souvent soutenu.", "https://data.ecb.europa.eu/"],
    NFCI: ["Conditions financières (Fed de Chicago)", "", 2, "Synthèse de 105 indicateurs financiers (crédit, marchés, banques).", "Négatif : conditions plus souples que la moyenne (favorable au risque). Positif : conditions plus tendues (prudence).", "https://www.chicagofed.org/nfci"],
    STLFSI4: ["Stress financier", "", 2, "Indice de stress des marchés financiers (OFR, Office of Financial Research du Trésor américain ; remplace l'indice de la Fed de St. Louis, inaccessible depuis le robot). Composantes : crédit, actions, refuges, financement, volatilité.", "0 = normal. Au-dessus de 0 : stress, souvent favorable aux refuges (or, yen, franc suisse).", "https://fred.stlouisfed.org/series/STLFSI4"],
    BAMLH0A0HYM2: ["Spread de crédit haut rendement", " %", 2, "Prime payée par les entreprises les plus risquées par rapport à l'État américain.", "Sous 3,5 % : crédit détendu. Au-dessus de 5 % : stress de crédit, plutôt risk-off.", "https://fred.stlouisfed.org/series/BAMLH0A0HYM2"],
    OFRCREDIT: ["Stress du crédit (OFR)", "", 2, "Composante « crédit » de l'indice de stress financier de l'OFR (Trésor américain) : écarts de taux des obligations d'entreprises, mesurés par rapport à leur histoire.", "0 = normal. Au-dessus de 0 : crédit sous tension, souvent risk-off. En dessous : crédit détendu.", "https://www.financialresearch.gov/financial-stress-index/"],
    BAMLC0A0CM: ["Spread de crédit qualité", " %", 2, "Prime payée par les entreprises bien notées.", "Une hausse rapide signale une aversion au risque qui monte.", "https://fred.stlouisfed.org/series/BAMLC0A0CM"],
    NETLIQ: ["Liquidité nette de la Fed", " Md $", 0, "Calcul : bilan de la Fed − compte du Trésor à la Fed (TGA) − prises en pension inversées (RRP), chaque mercredi. C'est l'argent réellement disponible pour les banques et les marchés.", "En hausse : plus de liquidités, plutôt favorable aux actifs risqués et à l'or. En baisse rapide (Trésor qui remplit son compte, Fed qui réduit son bilan) : resserrement, prudence.", "https://fred.stlouisfed.org/series/WALCL"],
    ECBASSETSW: ["Bilan de la BCE", " Md €", 0, "Total des actifs de l'Eurosystème (obligations achetées, prêts aux banques), chaque semaine.", "En baisse : resserrement quantitatif de la BCE, plutôt favorable à l'euro et défavorable aux actifs risqués européens.", "https://fred.stlouisfed.org/series/ECBASSETSW"],
    JPNASSETS: ["Bilan de la Banque du Japon", " billions ¥", 1, "Total des actifs de la Banque du Japon (1 billion = 1 000 milliards de yens), chaque mois.", "La BoJ détient environ la moitié de la dette japonaise ; quand elle réduit ses achats, les taux japonais montent et le yen peut se renforcer.", "https://fred.stlouisfed.org/series/JPNASSETS"],
    WTREGEN: ["Compte du Trésor à la Fed (TGA)", " Md $", 0, "Solde du compte courant du Trésor américain auprès de la Fed.", "Il monte quand le Trésor emprunte plus qu'il ne dépense (liquidités retirées du marché) et baisse quand il dépense sa trésorerie (liquidités rendues).", "https://fred.stlouisfed.org/series/WTREGEN"],
    RRPONTSYD: ["Prises en pension inversées (RRP)", " Md $", 1, "Argent que les fonds monétaires placent chaque soir à la Fed.", "Un RRP élevé est un réservoir de liquidité ; proche de zéro, ce coussin est vide et toute ponction (TGA, bilan) touche directement les réserves des banques.", "https://fred.stlouisfed.org/series/RRPONTSYD"],
    WRESBAL: ["Réserves des banques à la Fed", " Md $", 0, "Dépôts des banques auprès de la Fed.", "Quand elles deviennent rares, les taux courts (SOFR) se tendent (septembre 2019) : la Fed arrête alors de réduire son bilan.", "https://fred.stlouisfed.org/series/WRESBAL"],
    ICSA: ["Inscriptions hebdomadaires au chômage", " k", 0, "Nouvelles demandes d'allocations chômage aux États-Unis, publiées chaque jeudi (milliers).", "Indicateur avancé de l'emploi : une hausse durable annonce des NFP plus faibles et une Fed plus accommodante (souvent favorable à l'or, défavorable au dollar).", "https://fred.stlouisfed.org/series/ICSA"],
    CCSA: ["Inscriptions continues au chômage", " k", 0, "Nombre de personnes qui touchent encore l'allocation chômage (milliers).", "En hausse : les chômeurs retrouvent plus difficilement un emploi, le marché du travail se détend.", "https://fred.stlouisfed.org/series/CCSA"],
    JTSJOL: ["Offres d'emploi (JOLTS)", " k", 0, "Postes vacants aux États-Unis (milliers), enquête mensuelle du BLS, publiée avec environ 5 semaines de retard.", "En baisse : moins de tension sur le marché du travail et sur les salaires, la Fed peut assouplir.", "https://www.bls.gov/jlt/"],
    JTSQUR: ["Taux de démission (JOLTS)", " %", 1, "Part des salariés qui démissionnent chaque mois.", "Les salariés partent quand ils trouvent facilement mieux payé : un taux en baisse annonce une hausse des salaires plus lente.", "https://www.bls.gov/jlt/"],
    JTSLDL: ["Licenciements (JOLTS)", " k", 0, "Licenciements et renvois du mois (milliers).", "Une hausse nette et durable marque le début d'une dégradation de l'emploi.", "https://www.bls.gov/jlt/"],
    DRTSCILM: ["SLOOS : durcissement du crédit aux entreprises", " %", 1, "Enquête trimestrielle de la Fed auprès des banques : part de celles qui durcissent leurs conditions de prêt aux grandes et moyennes entreprises, moins celles qui les assouplissent.", "Au-dessus de 0 : crédit plus difficile. Au-dessus de 20 à 30 : niveau historiquement observé avant les récessions.", "https://www.federalreserve.gov/data/sloos.htm"],
    DRSDCILM: ["SLOOS : demande de crédit des entreprises", " %", 1, "Part des banques qui voient la demande de crédit des entreprises augmenter, moins celles qui la voient baisser.", "Négatif : les entreprises investissent et empruntent moins.", "https://www.federalreserve.gov/data/sloos.htm"],
    DRTSCLCC: ["SLOOS : durcissement des cartes de crédit", " %", 1, "Part des banques qui durcissent l'octroi de cartes de crédit, moins celles qui l'assouplissent.", "En hausse : les ménages accèdent plus difficilement au crédit, la consommation risque de ralentir.", "https://www.federalreserve.gov/data/sloos.htm"],
    SOFR: ["Taux SOFR", " %", 2, "Taux des prêts au jour le jour garantis par des titres du Trésor : la référence des taux courts en dollar.", "Il évolue normalement dans la fourchette de la Fed. Au-dessus de la borne haute : tension de liquidité dans le système.", "https://www.newyorkfed.org/markets/reference-rates/sofr"],
    CPFF: ["Écart papier commercial 3 mois − fed funds", " pt", 2, "Coût du financement à court terme des entreprises au-dessus du taux de la Fed.", "Normalement faible (sous 0,5 pt). Il s'envole dans les crises de financement (2008, mars 2020) : signal de stress.", "https://fred.stlouisfed.org/series/CPFF"],
    BAMLC0A4CBBB: ["Spread de crédit BBB", " %", 2, "Prime payée par les entreprises notées BBB (dernière catégorie « qualité ») au-dessus de l'État américain.", "Elle s'élargit tôt quand le cycle se retourne ; une hausse rapide signale une aversion au risque.", "https://fred.stlouisfed.org/series/BAMLC0A4CBBB"],
    BAMLHE00EHYIOAS: ["Spread de crédit haut rendement zone euro", " %", 2, "Prime payée par les entreprises européennes les plus risquées.", "Même lecture que pour les États-Unis ; un stress européen pèse plutôt sur l'euro.", "https://fred.stlouisfed.org/series/BAMLHE00EHYIOAS"],
    M2SL: ["Masse monétaire M2", " Md $", 0, "Monnaie en circulation, dépôts et placements monétaires aux États-Unis.", "Une croissance rapide nourrit l'inflation et les actifs réels comme l'or ; une contraction (2023) freine l'économie.", "https://fred.stlouisfed.org/series/M2SL"],
    TOTALSL: ["Crédit à la consommation", " Md $", 0, "Encours des crédits aux ménages hors immobilier (cartes, automobile, études).", "Un ralentissement net annonce une consommation plus faible ; une accélération forte, un risque de surendettement.", "https://fred.stlouisfed.org/series/TOTALSL"],
    WALCL: ["Bilan de la Fed", " Md $", 0,"Total des actifs détenus par la Fed (obligations achetées, prêts).", "En baisse : la Fed retire des liquidités (resserrement quantitatif), plutôt défavorable aux actifs risqués. En hausse : elle en injecte.", "https://www.federalreserve.gov/releases/h41/current/"],
    PCEPILFE: ["Inflation PCE sous-jacente", " %", 2, "Mesure d'inflation préférée de la Fed (hors énergie et alimentation).", "La Fed vise 2 %. Au-dessus, elle reste ferme.", "https://www.bea.gov/data/personal-consumption-expenditures-price-index-excluding-food-and-energy"]
  };
  function detNow(id, f) {
    var h = (f.hist || []).map(function (p) { return p[1]; }), l = [];
    if (h.length > 20) {
      var mn = Math.min.apply(null, h), mx = Math.max.apply(null, h), pos = mx > mn ? Math.round((f.v - mn) / (mx - mn) * 100) : 50;
      var d20 = f.v - h[Math.max(0, h.length - 21)];
      l.push("Sur la période chargée (" + h.length + " points), le niveau actuel se situe à <b>" + pos + " %</b> de sa fourchette (0 = plus bas, 100 = plus haut).");
      l.push("Variation sur 20 points : <b>" + (d20 >= 0 ? "+" : "−") + fmt(Math.abs(d20), 2) + "</b>.");
      if (id === "DFII10") l.push(d20 > 0.1 ? "Le taux réel monte : contexte plutôt <b>défavorable à l'or</b>." : d20 < -0.1 ? "Le taux réel baisse : contexte plutôt <b>favorable à l'or</b>." : "Taux réel stable : pas de signal net pour l'or.");
      if (id === "DXY" || id === "DTWEXBGS") l.push(d20 > 0 ? "Le dollar se renforce sur un mois." : "Le dollar s'affaiblit sur un mois.");
      if (id === "DGS2") l.push(d20 > 0.1 ? "Le marché durcit ses attentes sur la Fed." : d20 < -0.1 ? "Le marché attend davantage de baisses de taux." : "Attentes sur la Fed stables.");
    }
    if (id === "VIXCLS") l.push(f.v < 15 ? "Marché calme." : f.v < 20 ? "Volatilité normale." : f.v < 30 ? "<b>Tension</b> : réduire les tailles de position." : "<b>Stress élevé</b>.");
    if (id === "T10Y2Y") l.push(f.v < 0 ? "La courbe est <b>inversée</b>." : "La courbe est <b>positive</b>.");
    if (id === "NFCI") l.push(f.v < 0 ? "Conditions financières <b>souples</b>." : "Conditions financières <b>tendues</b>.");
    return l.join(" ") || "Pas assez d'historique pour une lecture automatique.";
  }
  /* Graphiques à vrais axes de dates (29 nov. 2026, docs/ARCHITECTURE.md §3) : uPlot (licence MIT, 50 Ko), chargé à la
     première fiche ouverte, version figée. La courbe SVG maison est dessinée d'abord et reste en place si uPlot ne se charge pas. */
  var UPL = null, UPV = "1.6.32";
  var UFR = { MMMM: ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"],
    MMM: ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."],
    WWWW: ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"], WWW: ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."] };
  function loadUplot() {
    if (UPL) return UPL;
    UPL = new Promise(function (res, rej) {
      if (window.uPlot) return res(window.uPlot);
      var l = document.createElement("link"); l.rel = "stylesheet"; l.href = "https://cdn.jsdelivr.net/npm/uplot@" + UPV + "/dist/uPlot.min.css"; document.head.appendChild(l);
      var s = document.createElement("script"); s.src = "https://cdn.jsdelivr.net/npm/uplot@" + UPV + "/dist/uPlot.iife.min.js";
      s.onload = function () { window.uPlot ? res(window.uPlot) : rej(new Error("uPlot absent")); };
      s.onerror = function () { UPL = null; rej(new Error("uPlot injoignable")); };
      document.head.appendChild(s);
    });
    return UPL;
  }
  function dateChart(svg, pts) {
    if (!svg || !pts || pts.length < 3 || !pts.every(function (p) { return /^\d{4}-\d{2}/.test(String(p[0])); })) return;
    loadUplot().then(function (uPlot) {
      if (!document.body.contains(svg)) return; /* fiche refermée entre-temps */
      var xs = [], ys = [];
      pts.forEach(function (p) { var d = String(p[0]), t = Date.parse((d.length === 7 ? d + "-01" : d.slice(0, 10)) + "T00:00:00Z"); if (!isNaN(t) && p[1] !== null && p[1] !== undefined) { xs.push(t / 1000); ys.push(p[1]); } });
      if (xs.length < 3) return;
      var box = document.createElement("div"); box.className = "uchart"; svg.parentNode.replaceChild(box, svg);
      var ax = { stroke: "#9a9486", grid: { stroke: "rgba(255,255,255,.06)" }, ticks: { stroke: "rgba(255,255,255,.12)" }, font: "11px IBM Plex Mono, monospace" };
      new uPlot({ width: Math.max(260, box.clientWidth || 480), height: 220, fmtDate: function (tpl) { return uPlot.fmtDate(tpl, UFR); }, tzDate: function (ts) { return uPlot.tzDate(new Date(ts * 1e3), "UTC"); },
        cursor: { drag: { x: true, y: false } },
        series: [{ label: "Date", value: function (u, v) { return v == null ? "–" : new Date(v * 1e3).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }); } },
          { label: "Valeur", stroke: "#f2b01e", width: 1.6, points: { show: false }, value: function (u, v) { return v == null ? "–" : fmtN(v, Math.abs(v) >= 100 ? 1 : 2); } }],
        axes: [Object.assign({}, ax), Object.assign({ size: 54 }, ax)], scales: { x: { time: true } } }, [xs, ys], box);
    }).catch(function () { /* hors connexion ou CDN injoignable : la courbe SVG reste affichée */ });
  }
  /* Graphique uPlot à plusieurs courbes (29 nov. 2026) : séries datées [{ label, color, pts: [[« AAAA-MM-JJ » ou « AAAA-MM », valeur]], dash, bars }].
     Aligne toutes les séries sur l'union des dates. Utilisé par r*, la vue d'analyse des indicateurs et les surprises. */
  function multiChart(box, series, opt) {
    opt = opt || {};
    if (!box) return;
    loadUplot().then(function (uPlot) {
      if (!document.body.contains(box)) return;
      var toT = function (d) { d = String(d); var t = Date.parse((d.length === 7 ? d + "-01" : d.slice(0, 10)) + "T00:00:00Z"); return isNaN(t) ? null : t / 1000; };
      var xs = {};
      series.forEach(function (s) { s.pts.forEach(function (p) { var t = toT(p[0]); if (t !== null && p[1] !== null && p[1] !== undefined) xs[t] = 1; }); });
      var X = Object.keys(xs).map(Number).sort(function (a, b) { return a - b; }); if (X.length < 2) return;
      var cols = series.map(function (s) { var m = {}; s.pts.forEach(function (p) { var t = toT(p[0]); if (t !== null) m[t] = p[1]; }); return X.map(function (t) { return m[t] === undefined ? null : m[t]; }); });
      box.innerHTML = "";
      var ax = { stroke: "#9a9486", grid: { stroke: "rgba(255,255,255,.06)" }, ticks: { stroke: "rgba(255,255,255,.12)" }, font: "11px IBM Plex Mono, monospace" };
      var dec = opt.dec === undefined ? 2 : opt.dec, unit = opt.unit || "";
      new uPlot({ width: Math.max(260, box.clientWidth || 600), height: opt.h || 260, fmtDate: function (tpl) { return uPlot.fmtDate(tpl, UFR); }, tzDate: function (ts) { return uPlot.tzDate(new Date(ts * 1e3), "UTC"); },
        cursor: { drag: { x: true, y: false } }, scales: { x: { time: true } },
        series: [{ label: "Date", value: function (u, v) { return v == null ? "–" : new Date(v * 1e3).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }); } }].concat(series.map(function (s) {
          var o = { label: s.label, stroke: s.color, width: s.width || 1.8, spanGaps: true, points: { show: !!s.dots, size: 5, fill: s.color }, value: function (u, v) { return v == null ? "–" : fmtN(v, dec) + unit; } };
          if (s.dash) o.dash = s.dash;
          if (s.fill) o.fill = s.fill;
          if (s.bars) { o.paths = uPlot.paths.bars({ size: [0.6, 18] }); o.fill = s.color; o.points = { show: false }; }
          return o;
        })), axes: [Object.assign({}, ax), Object.assign({ size: 56, values: function (u, v) { return v.map(function (x) { return x == null ? "" : fmtN(x, dec) + unit; }); } }, ax)] }, cols.length ? [X].concat(cols) : [X], box);
    }).catch(function () { box.innerHTML = '<p class="note">Graphique indisponible (bibliothèque uPlot injoignable).</p>'; });
  }
  function openDetail(o) {
    var back = $("dback"), dr = $("drawer");
    dr.innerHTML = '<div class="dtop"><h2>' + esc(o.t) + '</h2><button type="button" class="copybtn" id="dcopy" aria-label="Copier les données de la fiche">Copier</button><button type="button" class="x" id="dclose" aria-label="Fermer">✕</button></div>' +
      '<div class="dval">' + o.val + '</div><div class="dsub">' + (o.sub || "") + "</div>" +
      (o.chart ? '<h3>Historique</h3><svg id="dchart" class="chart" viewBox="0 0 520 210" role="img" aria-label="Historique"></svg>' : "") +
      (o.extra || "") +
      (o.now ? '<h3>Ce que ça dit maintenant</h3><div class="now">' + o.now + "</div>" : "") +
      (o.what ? "<h3>De quoi s'agit-il ?</h3><p>" + o.what + "</p>" : "") + (o.how ? "<h3>Comment le lire</h3><p>" + o.how + "</p>" : "") +
      (o.src ? '<h3>Source</h3><p><a href="' + esc(o.src) + '" target="_blank" rel="noopener">' + esc(o.src.replace(/^https?:\/\//, "").split("/")[0]) + "</a>" + (o.srcTxt ? " · " + o.srcTxt : "") + "</p>" : "") +
      '<p class="fine" style="padding:12px 0 0">Lecture automatique et éducative, pas un conseil d\'investissement.</p>';
    if (o.chart) lineChart($("dchart"), 520, 210, [{ pts: o.chart.map(function (p, i) { return [i, p[1]]; }), c: "#f2b01e" }], { n: o.chart.length, zero: o.zero, xl: o.chart.map(function (p, i) { return i === 0 || i === o.chart.length - 1 || i === Math.floor(o.chart.length / 2) ? (/^\d{4}-\d{2}/.test(p[0]) ? shortD(String(p[0]).slice(0, 10)) : String(p[0])) : ""; }), lab: o.chart.map(function (p) { return /^\d{4}-\d{2}-\d{2}/.test(p[0]) ? longD(String(p[0]).slice(0, 10)) : String(p[0]); }) });
    if (o.chart) dateChart($("dchart"), o.chart); /* remplace la courbe par uPlot (axe de dates) quand c'est possible */
    var ctext = o.copy || [o.t, String(o.val || "").replace(/<[^>]+>/g, ""), String(o.sub || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(), String(o.now || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(), o.src ? "Source : " + o.src : ""].filter(Boolean).join("\n");
    $("dcopy").onclick = function () { copyText(ctext, $("dcopy")); };
    countUp(dr);
    back.classList.add("on"); dr.classList.add("on"); dr.setAttribute("aria-hidden", "false");
    lastFocus = document.activeElement; $("dclose").focus();
  }
  var lastFocus = null;
  function closeDetail() { $("dback").classList.remove("on"); $("drawer").classList.remove("on"); $("drawer").setAttribute("aria-hidden", "true"); if (lastFocus && lastFocus.focus) lastFocus.focus(); }
  function detFor(key) {
    var k = key.split(":"), type = k[0], id = k.slice(1).join(":");
    if (type === "eg") {
      var r = GT[id]; if (!r) return; var o = r.o;
      return openDetail({ t: r.l, val: o ? gtVal(o) : "–", sub: (o && o.d ? "au " + shortD(o.d) + " " + badge(ageDays(o.d) <= 45 ? "ok" : "old") : "") + (o && o.src ? " · " + esc(o.src) : ""),
        chart: o && o.hist && o.hist.length > 3 ? o.hist : null,
        now: o ? [(o.prev !== null && o.prev !== undefined ? "Précédent : <b>" + fmtN(o.prev, o.dec) + o.unit + "</b>" : ""), (o.f !== null && o.f !== undefined ? "Consensus : <b>" + fmtN(o.f, o.dec) + o.unit + "</b>" + (o.v !== undefined ? " (écart " + (o.v - o.f >= 0 ? "+" : "−") + fmt(Math.abs(o.v - o.f), o.dec) + ")" : "") : ""), o.read || "", (o.next ? "Prochaine publication : " + new Date(o.next.d).toLocaleString("fr-FR", { timeZone: KIN, weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }) : "")].filter(Boolean).join(" · ") : "Pas encore relevé par le robot.",
        what: r.r, how: "Étape du guide : " + r.sec + ".", src: o && o.url ? o.url : "", srcTxt: o ? o.src : "", copy: gtText(r) });
    }
    if (type === "fred") {
      var d = DET[id] || [id, "", 2, "", "", ""], f = fred(id), s = srcOf("fred." + id);
      if (!f) return openDetail({ t: d[0], val: "–", sub: s && s.kind === "nofree" ? "Non disponible gratuitement en automatique" : "Indisponible pour l'instant", what: d[3], how: d[4], src: d[5],
        now: s && s.kind === "nofree" ? "Cette série n'est publiée gratuitement que par la Fed de St. Louis (FRED), dont le site refuse les serveurs de GitHub. Consultez-la directement avec le lien ci-dessous ; aucun chiffre n'est inventé ici." : "La source n'a pas répondu au dernier passage du robot (voir la branche Données)." });
      var val = id === "WALCL" ? f.v / 1000 : f.v, h = (f.hist || []).map(function (p) { return [p[0], id === "WALCL" ? p[1] / 1000 : p[1]]; });
      return openDetail({ t: d[0], val: fmtN(val, d[2]) + d[1], sub: "au " + shortD(String(f.asof).slice(0, 10)) + " " + badge(fresh(f.asof, fredKind(id, s))) + (f.via ? " · " + esc(f.via) : ""),
        chart: h.length > 3 ? h : null, zero: id === "T10Y2Y", now: detNow(id, f), what: d[3], how: d[4], src: d[5] });
    }
    if (type === "cot") {
      var x = AUTO && AUTO.cot && AUTO.cot[id]; if (!x) return;
      var ni = function (n) { return (n >= 0 ? "+" : "−") + Math.abs(n).toLocaleString("fr-FR"); };
      return openDetail({ t: "COT · " + COTN[id], val: ni(x.net) + " contrats", sub: "positions des fonds au " + shortD(x.date) + " " + badge(fresh(x.date, "weekly")),
        chart: (x.hist || []).map(function (v, i) { return ["S-" + (x.hist.length - 1 - i), v]; }), zero: 1,
        extra: '<h3>Chiffres</h3><div class="stats"><div class="stat"><small>Acheteurs</small><b>' + x.long.toLocaleString("fr-FR") + '</b></div><div class="stat"><small>Vendeurs</small><b>' + x.short.toLocaleString("fr-FR") + '</b></div><div class="stat"><small>Commerciaux nets</small><b>' + (typeof x.comm_net === "number" ? ni(x.comm_net) : "–") + '</b></div><div class="stat"><small>Indice 3 ans</small><b>' + (typeof x.idx3y === "number" ? x.idx3y + " / 100" : "–") + "</b></div></div>",
        now: (typeof x.idx3y === "number" ? (x.idx3y > 85 ? "Les fonds sont <b>très acheteurs</b> par rapport aux 3 dernières années : marché encombré, risque de reflux." : x.idx3y < 15 ? "Les fonds sont <b>très vendeurs</b> par rapport aux 3 dernières années : un rachat peut provoquer une hausse." : "Positionnement dans la moyenne des 3 dernières années.") : "") + (x.prev_net != null ? " Sur une semaine : " + ni(x.net - x.prev_net) + " contrats." : ""),
        what: "Positions des grands spéculateurs (fonds) sur les contrats à terme, publiées chaque vendredi par la CFTC pour le mardi précédent.", how: "Positif = pari haussier sur l'actif face au dollar. Les extrêmes précèdent souvent les retournements ; ce n'est pas un signal d'entrée.", src: "https://www.cftc.gov/MarketReports/CommitmentsofTraders/index.htm" });
    }
    if (type === "rate") {
      var m = MACRO.filter(function (q) { return q.c === id; })[0], p = policyRate(m), us = policyRate(MACRO[0]), meet = MEETINGS.filter(function (q) { return q.c === id && parseD(q.d) >= new Date(new Date().toDateString()); })[0];
      var fid = id === "USD" ? "DFEDTARU" : id === "EUR" ? "ECBDFR" : null, f2 = fid && fred(fid);
      return openDetail({ t: m.b + " · taux directeur", val: fmt(p.v, 2) + " %", sub: p.src + " · " + shortD(String(p.d).slice(0, 10)) + (p.auto ? " " + badge("ok", "auto") : ' <span class="pill warn">à vérifier</span>'),
        chart: f2 && f2.hist && f2.hist.length > 3 ? f2.hist : null,
        extra: '<h3>Chiffres</h3><div class="stats"><div class="stat"><small>Dernière décision</small><b>' + esc(m.last) + " · " + esc(m.when) + '</b></div><div class="stat"><small>Écart vs Fed</small><b>' + (id === "USD" ? "réf." : (p.v - us.v >= 0 ? "+" : "−") + fmt(Math.abs(p.v - us.v), 2) + " pt") + '</b></div><div class="stat"><small>Prochaine réunion</small><b>' + (meet ? shortD(meet.d) : "–") + '</b></div><div class="stat"><small>Inflation</small><b>' + esc(m.cpi) + "</b></div></div>",
        now: id === "USD" ? "Voir la branche Taux & pricing pour ce que le marché anticipe aux prochaines réunions." : (p.v > us.v ? "Le taux de cette banque est <b>au-dessus</b> de celui de la Fed : cela soutient la devise face au dollar (portage)." : "Le taux est <b>sous</b> celui de la Fed : le dollar rapporte plus, ce qui pèse sur la devise face au dollar."),
        what: "Taux auquel la banque centrale prête aux banques : il oriente tous les taux de l'économie et la valeur de la devise.", how: "Une hausse (ou un discours plus ferme que prévu) soutient souvent la devise ; une baisse l'affaiblit.", src: COMLINK[m.b] });
    }
    if (type === "ret") {
      var rr = AUTO && AUTO.retail && AUTO.retail.s && AUTO.retail.s[id]; if (!rr) return;
      var rd = retRead(rr), pair = id.slice(0, 3) + "/" + id.slice(3), pp = pairOf(id), px = null;
      if (pp) { var ser = series(pp); px = ser[ser.length - 1].v; } else if (id === "XAUUSD" && state.gold) px = state.gold[state.gold.length - 1].c;
      var dd = pp ? pp.dec : 2, gap = function (avg) { return px && avg ? (px > avg ? "+" : "−") + Math.abs((px / avg - 1) * 100).toFixed(2).replace(".", ",") + " %" : "–"; };
      return openDetail({ t: "Sentiment · " + pair, val: Math.round(rr.long) + " % acheteurs", sub: Math.round(rr.short) + " % vendeurs · Myfxbook, " + shortD(AUTO.retail.asof.slice(0, 10)),
        extra: '<h3>Chiffres</h3><div class="stats"><div class="stat"><small>Positions acheteuses</small><b>' + (rr.lpos || 0).toLocaleString("fr-FR") + '</b></div><div class="stat"><small>Positions vendeuses</small><b>' + (rr.spos || 0).toLocaleString("fr-FR") + '</b></div><div class="stat"><small>Prix moyen des acheteurs</small><b>' + (rr.alp ? fmtN(rr.alp, dd) : "–") + '</b><span class="dsub">cours vs moyenne : ' + gap(rr.alp) + '</span></div><div class="stat"><small>Prix moyen des vendeurs</small><b>' + (rr.asp ? fmtN(rr.asp, dd) : "–") + '</b><span class="dsub">cours vs moyenne : ' + gap(rr.asp) + "</span></div></div>",
        now: "Lecture : <b>" + rd[0] + "</b>." + (px && rr.alp ? (px < rr.alp ? " Les acheteurs sont en moyenne <b>en perte</b> : leurs stops peuvent accélérer une baisse." : " Les acheteurs sont en moyenne <b>en gain</b>.") : "") + (px && rr.asp ? (px > rr.asp ? " Les vendeurs sont en moyenne <b>en perte</b> : un rachat forcé peut accélérer une hausse." : " Les vendeurs sont en moyenne <b>en gain</b>.") : ""),
        what: "Part des comptes de particuliers (reliés à Myfxbook) qui sont acheteurs ou vendeurs sur cette paire.", how: "Les particuliers ont souvent tort aux extrêmes : au-delà de 70 % d'un côté, le marché a tendance à aller dans l'autre sens. À combiner avec la tendance et le COT des fonds.", src: "https://www.myfxbook.com/community/outlook", srcTxt: "API officielle, compte gratuit" });
    }
    if (type === "live") return detLive(id);
    if (["ez", "frag", "sov", "tgb", "def", "move"].indexOf(type) >= 0) return detEz(key);
    if (type === "rx") return reactDetail(id);
    if (type === "ph4") return detPhase(id);
    if (type === "fw") return detFedWatch(id);
    if (type === "drv") return detDriver(id);
    if (type === "ev") { var ev_ = AUTO && AUTO.calendar && AUTO.calendar.events[+id]; if (ev_) evAnalysis(ev_); return; }
    if (type === "evspec" || type === "evhist") { var e2 = AUTO && AUTO.calendar && AUTO.calendar.events[+id]; if (!e2) return; var tt = new Date(e2.d);
      return openDetail({ t: frEvent(e2.t).t + " · " + e2.c, val: type === "evspec" ? "Détails de l'indicateur" : "Historique : réel contre prévu", sub: tt.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }) + " " + tt.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) + ' · <span class="more" data-det="ev:' + id + '" style="cursor:pointer">Analyse complète ›</span>',
        extra: type === "evspec" ? evSpecHtml(e2) + '<h3>Historique récent</h3>' + evHistHtml(e2) : evHistHtml(e2) + '<h3>Détails</h3>' + evSpecHtml(e2) }); }
    if (type === "ind") {
      var row = IND[+id]; if (!row || row.g) return;
      var how = (HOW.filter(function (x) { return row.l.toLowerCase().indexOf(x[0].toLowerCase().split(" ")[0]) >= 0; })[0] || ["", ""])[1];
      var cells = IND_C.map(function (c) { var au = row.k ? indAuto(row.k, c) : null, x = row.v[c]; if (au && row.k !== "rate") x = [au.v, au.p, au.per]; return x ? '<div class="stat"><small>' + c + (au ? " · auto" : "") + "</small><b>" + fmtNum(x[0], row) + row.u + '</b><span class="dsub">avant : ' + fmtNum(x[1], row) + " · " + esc(x[2]) + "</span></div>" : '<div class="stat"><small>' + c + "</small><b>–</b></div>"; }).join("");
      var vals = IND_C.map(function (c) { var x = row.v[c]; return x ? [c, x[0] - x[1]] : null; }).filter(Boolean).sort(function (a, b) { return (b[1] - a[1]) * row.dir; });
      var nEco = IND_C.filter(function (c) { return (row.k && indAuto(row.k, c)) || row.v[c]; }).length;
      return openDetail({ t: row.l, val: nEco > 1 ? nEco + " économies" : "États-Unis", sub: "dernier chiffre et précédent", extra: '<h3>Par devise</h3><div class="stats">' + cells + "</div>",
        now: vals.length ? "Meilleure évolution pour la devise : <b>" + vals[0][0] + "</b>. Plus mauvaise : <b>" + vals[vals.length - 1][0] + "</b>. À croiser avec la force des devises." : "",
        how: how || "Le prix réagit surtout à l'écart entre le chiffre publié et la prévision des économistes.", src: "https://www.forexfactory.com/calendar" });
    }
  }
  (function () {
    var b = document.createElement("div"); b.className = "dback"; b.id = "dback"; document.body.appendChild(b);
    var d = document.createElement("aside"); d.className = "drawer"; d.id = "drawer"; d.setAttribute("role", "dialog"); d.setAttribute("aria-modal", "true"); d.setAttribute("aria-hidden", "true"); d.setAttribute("aria-label", "Détail"); document.body.appendChild(d);
    b.addEventListener("click", closeDetail);
    d.addEventListener("click", function (e) { if (e.target.id === "dclose") closeDetail(); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && d.classList.contains("on")) closeDetail(); });
    document.addEventListener("click", function (e) {
      var t = e.target.closest && e.target.closest("[data-det]"), ctl = e.target.closest("a, button, input, select, label");
      if (ctl && ctl !== t) return; /* un bouton porteur de data-det (cours en direct) ouvre aussi sa fiche */
      if (t) detFor(t.getAttribute("data-det"));
    });
    document.addEventListener("keydown", function (e) { var t = e.target; if ((e.key === "Enter" || e.key === " ") && t && t.getAttribute && t.getAttribute("data-det")) { e.preventDefault(); detFor(t.getAttribute("data-det")); } });
    new MutationObserver(function () { Array.prototype.forEach.call(document.querySelectorAll("[data-det]:not([tabindex])"), function (x) { x.setAttribute("tabindex", "0"); x.setAttribute("role", "button"); }); }).observe(document.body, { childList: true, subtree: true });
  })();


  /* =====================================================================
     OUTILS INSPIRÉS DE BLOOMBERG (31 oct. 2026) : FXFM-or, VOLC, HRA, TAYL, ECSU, WIRA
     ===================================================================== */
  function goldCloses() { return (state.gold || []).map(function (k) { return [new Date(k.t).toISOString().slice(0, 10), k.c]; }); }
  function renderOrVol() {
    if (!$("rgTbl")) return;
    var gv = fred("GVZCLS"), gc = goldCloses(), px = gc.length ? gc[gc.length - 1][1] : null;
    /* 1. Fourchette attendue */
    if (gv && px) {
      var sig = gv.v / 100;
      $("rgTbl").innerHTML = '<thead><tr><th>Horizon</th><th class="r">1 écart (≈ 68 %)</th><th class="r">2 écarts (≈ 95 %)</th></tr></thead><tbody>' + [["1 jour", 1], ["1 semaine", 5], ["1 mois", 21]].map(function (hz) {
        var m = px * sig * Math.sqrt(hz[1] / 252);
        return "<tr><td><b>" + hz[0] + '</b><br><small>± ' + fmtN(m, 0) + ' $</small></td><td class="r num">' + fmtN(px - m, 0) + " – " + fmtN(px + m, 0) + '</td><td class="r num">' + fmtN(px - 2 * m, 0) + " – " + fmtN(px + 2 * m, 0) + "</td></tr>";
      }).join("") + "</tbody>";
      $("rgMeta").innerHTML = "cours " + fmtN(px, 2) + (state.goldRobot ? " $ (contrat à terme, clôture)" : " $ (PAXG)") + " · GVZ " + fmt(gv.v, 1) + " au " + shortD(gv.asof) + " " + badge(fresh(gv.asof, "daily"));
    } else { $("rgTbl").innerHTML = '<tbody><tr><td>' + (!gv ? "GVZ pas encore récupéré par le robot." : "Cours de l'or en chargement (Binance)…") + "</td></tr></tbody>"; $("rgMeta").textContent = ""; }
    /* 2. Volatilité attendue contre réelle */
    if (gc.length > 25) {
      var rv = [];
      for (var i = 21; i < gc.length; i++) {
        var r = [];
        for (var j = i - 19; j <= i; j++) r.push(Math.log(gc[j][1] / gc[j - 1][1]));
        var m_ = mean(r), sd = Math.sqrt(r.reduce(function (a, x) { return a + Math.pow(x - m_, 2); }, 0) / (r.length - 1));
        rv.push([gc[i][0], sd * Math.sqrt(252) * 100]);
      }
      var gmap = {}; (gv && gv.hist || []).forEach(function (p) { gmap[p[0]] = p[1]; });
      var dts = rv.map(function (p) { return p[0]; });
      var lastG = null, ser1 = dts.map(function (d, i) { if (gmap[d] !== undefined) lastG = gmap[d]; return [i, gmap[d] !== undefined ? gmap[d] : null]; });
      lineChart($("vvSvg"), 400, 190, [{ pts: ser1, c: "#f2b01e" }, { pts: rv.map(function (p, i) { return [i, p[1]]; }), c: "#4da3ff" }], { n: dts.length, xl: dts.map(function (d, i) { return i === 0 || i === dts.length - 1 || i === Math.floor(dts.length / 2) ? shortD(d) : ""; }) });
      var rNow = rv[rv.length - 1][1];
      $("vvMeta").innerHTML = "réelle 20 j : <b>" + fmt(rNow, 1) + " %</b>" + (gv ? " · attendue : <b>" + fmt(gv.v, 1) + " %</b>" : "");
      if (gv) { var ratio = gv.v / rNow; $("vvTxt").innerHTML = ratio > 1.15 ? "Le marché attend <b>plus</b> de mouvement que ce que l'or fait réellement (×" + fmt(ratio, 2) + ") : nervosité, souvent avant un événement (Fed, inflation, géopolitique)." : ratio < 0.85 ? "L'or bouge <b>plus</b> que ce que le marché attendait (×" + fmt(ratio, 2) + ") : la volatilité attendue risque de remonter." : "Attentes et réalité sont proches (×" + fmt(ratio, 2) + ")."; }
      else $("vvTxt").textContent = "GVZ pas encore disponible pour la comparaison.";
    } else { $("vvSvg").innerHTML = ""; $("vvMeta").textContent = "Historique de l'or en chargement…"; $("vvTxt").textContent = ""; }
    /* 3. Régressions : rendement de l'or contre DXY et taux réel */
    var reg = function (xs, ys) {
      var n = xs.length; if (n < 20) return null;
      var mx = mean(xs), my = mean(ys), sxy = 0, sxx = 0, syy = 0;
      for (var k = 0; k < n; k++) { sxy += (xs[k] - mx) * (ys[k] - my); sxx += Math.pow(xs[k] - mx, 2); syy += Math.pow(ys[k] - my, 2); }
      return sxx && syy ? { b: sxy / sxx, r: sxy / Math.sqrt(sxx * syy), n: n } : null;
    };
    var gr = {}; for (var q = 1; q < gc.length; q++) gr[gc[q][0]] = (gc[q][1] / gc[q - 1][1] - 1) * 100;
    var chg = function (id, pctMode) { var f = fred(id), out = {}; if (!f || !f.hist) return out; for (var z = 1; z < f.hist.length; z++) out[f.hist[z][0]] = pctMode ? (f.hist[z][1] / f.hist[z - 1][1] - 1) * 100 : (f.hist[z][1] - f.hist[z - 1][1]) * 100; return out; };
    var pair = function (m) { var xs = [], ys = []; Object.keys(m).forEach(function (d) { if (gr[d] !== undefined) { xs.push(m[d]); ys.push(gr[d]); } }); return reg(xs, ys); };
    var dId = fred("DTWEXBGS") ? "DTWEXBGS" : "DXY", rD = pair(chg(dId, true)), rR = pair(chg("DFII10", false));
    var row = function (lab, r, unit, mult) { return r ? "<tr><td><b>" + lab + '</b></td><td class="r num ' + cls(-Math.abs(r.b)) + '">' + (r.b * mult >= 0 ? "+" : "−") + fmt(Math.abs(r.b * mult), 2) + " %</td><td class=\"r num\">" + fmt(r.r, 2) + '</td><td class="r num">' + Math.round(r.r * r.r * 100) + " %</td><td class=\"r num\">" + r.n + "</td></tr>" : "<tr><td><b>" + lab + '</b></td><td colspan="4">pas assez de dates communes</td></tr>'; };
    $("rgrTbl").innerHTML = '<thead><tr><th>Si…</th><th class="r">l\'or varie de</th><th class="r">Corrélation</th><th class="r">Part expliquée</th><th class="r">Jours</th></tr></thead><tbody>' +
      row("le dollar (" + (dId === "DXY" ? "DXY" : "indice Fed") + ") monte de 1 %", rD, "%", 1) + row("le taux réel 10 ans monte de 0,10 pt", rR, "pb", 10) + "</tbody>";
    $("rgrMeta").textContent = "régression sur les variations quotidiennes communes (or : PAXG, jusqu'à 200 jours)";
    $("rgrTxt").innerHTML = (rD ? "Sensibilité au dollar : <b>" + fmt(rD.b, 2) + "</b> (" + (rD.b < 0 ? "l'or monte quand le dollar baisse, comme d'habitude" : "relation inhabituelle en ce moment : l'or suit d'autres moteurs") + "). " : "") + (rR ? "Sensibilité aux taux réels : " + (rR.b < 0 ? "l'or recule quand les taux réels montent, relation classique." : "l'or ne réagit pas comme d'habitude aux taux réels (achats des banques centrales, refuge…).") : "") + " Part expliquée = combien des mouvements de l'or ce facteur explique à lui seul.";
  }
  var gsDone = false;
  function initGoldSilver() { if (gsDone || !$("gsBox")) return; gsDone = true; tvEmbed($("gsBox"), "embed-widget-mini-symbol-overview.js", { symbol: "TVC:GOLDSILVER", width: "100%", height: 190, locale: "fr", dateRange: "12M", colorTheme: "dark", isTransparent: true, autosize: false, largeChartUrl: "" }, "Ratio or/argent (symbole TVC:GOLDSILVER)"); $("gsBox").className = "mini"; }

  /* Règle de Taylor */
  function initTaylor() {
    ["tyInf", "tyU", "tyR", "tyUs", "tyT", "tyW"].forEach(function (id) { $(id).addEventListener("input", calcTaylor); $(id).addEventListener("change", calcTaylor); });
    ["tyR", "tyUs"].forEach(function (id) { $(id).addEventListener("input", function () { tyTouched = true; }); });
  }
  var tyAuto = false, tySep = false, tyTouched = false;
  /* Taux neutre et chômage d'équilibre tirés du dot plot (projections « long terme » de la Fed) */
  function sepLR() {
    var f = AUTO && AUTO.projections && AUTO.projections.fed; if (!f || !f.median) return null;
    var M = f.median, i = M.years.indexOf("Longer run"); if (i < 0) return null;
    var g = function (k) { return M.rows[k] && M.rows[k].v[i] !== null && M.rows[k].v[i] !== undefined ? M.rows[k].v[i] : null; };
    var ffr = g("ffr"), pce = g("pce"), un = g("unemp"); if (ffr === null || un === null) return null;
    var y0 = M.years[0], i0 = 0;
    return { date: f.date, url: f.url, ffr: ffr, pce: pce === null ? 2 : pce, rstar: ffr - (pce === null ? 2 : pce), ustar: un, y0: y0, ffr0: M.rows.ffr ? M.rows.ffr.v[i0] : null };
  }
  function fillTaylor() {
    var D = AUTO && AUTO.derived || {};
    if (!tyAuto && D.us_core && D.us_unemp) { $("tyInf").value = String(D.us_core.v).replace(".", ","); $("tyU").value = String(D.us_unemp.v).replace(".", ","); tyAuto = true; }
    var L = sepLR();
    if (L && !tySep && !tyTouched) { $("tyR").value = fmt(L.rstar, 2); $("tyUs").value = fmt(L.ustar, 1); tySep = true; }
    $("tyMeta").innerHTML = (D.us_core ? "inflation sous-jacente IPC " + shortD(D.us_core.asof) + " · chômage " + (D.us_unemp ? shortD(D.us_unemp.asof) : "–") + " (BLS)" : "en attente des chiffres BLS") +
      (L ? " · r* et u* : dot plot du " + shortD(L.date) + " " + badge(ageDays(L.date) <= 100 ? "ok" : "old") : "");
    $("tySrc").innerHTML = L ? "Valeurs de départ tirées des projections « long terme » de la Fed (" + shortD(L.date) + ") : taux directeur de long terme " + fmt(L.ffr, 2) + " % − inflation de long terme " + fmt(L.pce, 1) + " % = <b>r* " + fmt(L.rstar, 2) + " %</b> ; chômage de long terme <b>u* " + fmt(L.ustar, 1) + " %</b>. Mises à jour automatiquement à chaque nouveau dot plot (4 fois par an), sauf si vous modifiez les cases." : "Dot plot pas encore lu par le robot : r* et u* sont des hypothèses à ajuster.";
    calcTaylor();
  }
  function calcTaylor() {
    var pi = num("tyInf"), u = num("tyU"), rs = num("tyR"), us = num("tyUs"), t = num("tyT"), w = parseFloat($("tyW").value), out = $("tyOut");
    if (![pi, u, rs, us, t].every(function (x) { return isFinite(x); })) { out.innerHTML = '<div class="err">Renseignez inflation, chômage, r*, u* et cible.</div>'; return; }
    var gap = 2 * (us - u), rate = rs + pi + 0.5 * (pi - t) + w * gap, cur = fedUp(), lo = cur ? cur.v - 0.25 : null, mid = cur ? cur.v - 0.125 : null, d = mid !== null ? rate - mid : null;
    out.innerHTML = '<div class="stat big"><small>Taux « recommandé » par la règle</small><b>' + fmt(rate, 2) + " %</b></div>" +
      '<div class="stat"><small>Taux actuel de la Fed</small><b>' + (cur ? fmt(lo, 2) + "–" + fmt(cur.v, 2) + " %" : "–") + "</b></div>" +
      '<div class="stat"><small>Écart règle − Fed</small><b class="' + (d === null ? "" : d > 0 ? "up" : "down") + '">' + (d === null ? "–" : (d >= 0 ? "+" : "−") + fmt(Math.abs(d), 2) + " pt") + "</b></div>" +
      (function () { var L = sepLR(); if (!L || L.ffr0 === null) return ""; var dd = rate - L.ffr0; return '<div class="stat"><small>Ce que la Fed prévoit (fin ' + L.y0 + ', dot plot)</small><b>' + fmt(L.ffr0, 2) + ' %</b></div><div class="stat"><small>Écart règle − prévision de la Fed</small><b class="' + (dd > 0 ? "up" : "down") + '">' + (dd >= 0 ? "+" : "−") + fmt(Math.abs(dd), 2) + " pt</b></div>"; })() +
      '<div class="stat"><small>Écart de production estimé</small><b>' + (gap >= 0 ? "+" : "−") + fmt(Math.abs(gap), 1) + " %</b></div>" +
      '<div class="stat"><small>Inflation au-dessus de la cible</small><b>' + (pi - t >= 0 ? "+" : "−") + fmt(Math.abs(pi - t), 1) + " pt</b></div>" +
      (d === null ? "" : '<div class="stat" style="grid-column:1/-1"><small>Lecture</small><b style="font-size:13px;font-family:var(--font-body);font-weight:400">' + (d > 0.5 ? "La règle suggère des taux <b>plus hauts</b> : la Fed est plutôt accommodante par rapport à l'inflation et à l'emploi. Cela peut alimenter des anticipations de hausse (bon pour le dollar, moins pour l'or)." : d < -0.5 ? "La règle suggère des taux <b>plus bas</b> : la Fed est plutôt restrictive. Cela peut alimenter des anticipations de baisse (moins bon pour le dollar, favorable à l'or)." : "La Fed est proche de ce que suggère la règle.") + "</b></div>");
  }

  /* Surprises économiques */
  var SURP = null;
  function loadSurp() {
    var urls = AUTO_URLS.map(function (u) { return u.replace("macro.json", "surprises.json"); }), p = Promise.reject(new Error("start"));
    urls.forEach(function (u) { p = p.catch(function () { return getJson(u).then(function (j) { if (!j || !j.forecasts) throw new Error("format"); return j; }); }); });
    return p.then(function (j) { SURP = j; }).catch(function () { SURP = null; }).then(function () { renderSurp(); if (!curBr) renderDashBlock("conf"); });
  }
  function renderSurp() {
    if (!$("spTbl")) return;
    if (!SURP) { $("spTbl").innerHTML = '<tbody><tr><td>Registre pas encore publié par le robot.</td></tr></tbody>'; $("spMeta").textContent = "robot : en attente"; $("spScore").innerHTML = ""; return; }
    var R = SURP.results.slice().reverse(), done = {}; R.forEach(function (r) { done[r.k + r.period] = 1; });
    var P = SURP.forecasts.filter(function (f) { return !done[f.k + f.period]; }).slice(-8).reverse();
    var num_ = function (v, u) { return fmt(v, u === " k" ? 0 : 2) + u; };
    $("spTbl").innerHTML = '<thead><tr><th>Publication</th><th>Indicateur</th><th class="r">Prévu</th><th class="r">Réel</th><th class="r">Surprise</th></tr></thead><tbody>' +
      R.slice(0, 15).map(function (r) { return "<tr><td>" + shortD(r.d) + " <small>" + esc(r.c) + "</small></td><td>" + esc(r.lab) + " <small>(" + esc(MOIS[parseInt(r.period.slice(5), 10) - 1]) + ")</small></td><td class=\"r num\">" + num_(r.f, r.u) + '</td><td class="r num">' + num_(r.a, r.u) + '</td><td class="r num ' + (r.good ? "up" : "down") + '">' + (r.s >= 0 ? "+" : "−") + num_(Math.abs(r.s), r.u) + "</td></tr>"; }).join("") +
      P.map(function (f) { return '<tr style="opacity:.7"><td>' + shortD(f.d) + " <small>" + esc(f.c) + "</small></td><td>" + esc(f.lab) + " <small>(" + esc(MOIS[parseInt(f.period.slice(5), 10) - 1]) + ')</small></td><td class="r num">' + num_(f.f, f.u) + '</td><td class="r" colspan="2"><small>en attente du chiffre officiel</small></td></tr>'; }).join("") +
      (!R.length && !P.length ? '<tr><td colspan="5">Aucune prévision mémorisée pour l\'instant : le registre se remplit à chaque semaine de publications.</td></tr>' : "") + "</tbody>";
    var sc = {}; R.slice(0, 30).forEach(function (r) { sc[r.c] = sc[r.c] || { s: 0, n: 0 }; sc[r.c].s += r.good ? 1 : -1; sc[r.c].n++; });
    $("spScore").innerHTML = Object.keys(sc).length ? '<div class="pad">Score de surprise récent : ' + Object.keys(sc).map(function (c) { var x = sc[c]; return "<b>" + c + '</b> <span class="' + cls(x.s) + '">' + (x.s > 0 ? "+" : x.s < 0 ? "−" : "") + Math.abs(x.s) + "</span>/" + x.n; }).join(" · ") + "</div>" : "";
    $("spMeta").innerHTML = SURP.forecasts.length + " prévisions · " + SURP.results.length + " résultats · " + shortD(SURP.generated.slice(0, 10)) + " " + badge(ageDays(SURP.generated.slice(0, 10)) <= 2 ? "ok" : "old");
  }

  /* Réserves des banques centrales */
  function resOf(x) { var t = x.tot && x.tot[x.tot.length - 1], g = null, gp = null, prev = x.tot && x.tot.length > 1 ? x.tot[x.tot.length - 2] : null;
    if (t && x.xg) { var xg = x.xg.filter(function (p) { return p[0] === t[0]; })[0]; if (xg) { g = t[1] - xg[1]; gp = g / t[1] * 100; } }
    return t ? { y: t[0], tot: t[1], gold: g, gp: gp, ch: prev && prev[1] ? (t[1] / prev[1] - 1) * 100 : null } : null; }
  var AGG = /^(WLD|HIC|LMY|MIC|UMC|LMC|EAS|EAP|ECS|ECA|EUU|EMU|LCN|LAC|MEA|MNA|NAC|SAS|SSF|SSA|OED|IBT|IBD|IDA|IDB|IDX|LTE|EAR|PST|PRE|TEA|TEC|TLA|TMN|TSA|TSS|ARB|CSS|CEB|FCS|HPC|INX|LDC|LIC|OSS|PSS|SST|AFE|AFW)$/;
  function renderReserves() {
    if (!$("rsTbl")) return;
    var R = AUTO && AUTO.reserves; if (!R) { $("rsTbl").innerHTML = '<tbody><tr><td>Pas encore de données du robot.</td></tr></tbody>'; return; }
    var nm = function (iso) { var c = WMAP && WMAP.c.filter(function (k) { return k[0] === iso; })[0]; return c ? c[1] : (R[iso].n || iso); };
    var rows = Object.keys(R).filter(function (k) { return !AGG.test(k); }).map(function (k) { var o = resOf(R[k]); return o ? { k: k, o: o } : null; }).filter(Boolean).sort(function (a, b) { return b.o.tot - a.o.tot; });
    $("rsTbl").innerHTML = '<thead><tr><th>Pays</th><th class="r">Réserves (Md $)</th><th class="r">dont or (Md $)</th><th class="r">Part de l\'or</th><th class="r col-core">Var. 1 an</th></tr></thead><tbody>' + rows.slice(0, 20).map(function (r, i) {
      return "<tr><td>" + (i + 1) + ". <b>" + esc(nm(r.k)) + "</b> <small>" + r.o.y + '</small></td><td class="r num">' + fmtN(r.o.tot, 0) + '</td><td class="r num">' + (r.o.gold === null ? "–" : fmtN(r.o.gold, 0)) + '</td><td class="r num">' + (r.o.gp === null ? "–" : fmt(r.o.gp, 1) + " %") + '</td><td class="r num col-core ' + (r.o.ch === null ? "" : cls(r.o.ch)) + '">' + (r.o.ch === null ? "–" : pct(r.o.ch)) + "</td></tr>";
    }).join("") + "</tbody>";
    var ss = AUTO.sources.filter(function (s) { return /^wb\.res/.test(s.id); });
    var yr = ss.length && ss[0].asof ? ss[0].asof.slice(0, 4) : "";
    $("rsMeta").innerHTML = "Banque mondiale · chiffres annuels · fin " + yr + " " + (ss.every(function (s) { return s.ok; }) ? badge("ok", "dernière année publiée") : badge("ko"));
    /* Depuis la dernière année publiée : variation du prix de l'or (moyennes mensuelles Banque mondiale) */
    var gx = SEAS && SEAS.series && SEAS.series.XAUUSD, txt = "";
    if (gx && gx.cur && gx.asof && yr && +gx.asof.slice(0, 4) === +yr + 1) {
      var m = 1, last = -1; gx.cur.forEach(function (v, i) { if (v !== null && v !== undefined) { m *= 1 + v / 100; last = i; } });
      if (last >= 0) txt = "Ces chiffres s'arrêtent à fin " + yr + " (la Banque mondiale publie une fois par an ; la Russie est encore à 2024). Depuis, le prix moyen de l'or est passé de décembre " + yr + " à " + MOIS[last] + " " + gx.asof.slice(0, 4) + " : <b class=\"" + cls(m - 1) + "\">" + pct((m - 1) * 100) + "</b>. À quantité d'or inchangée, la colonne « dont or » a donc bougé à peu près d'autant ; les achats ou ventes d'or de " + gx.asof.slice(0, 4) + " ne sont pas encore comptés. ";
    }
    $("rsNow").innerHTML = txt + "La « variation sur 1 an » vient surtout du prix de l'or : les États-Unis, l'Allemagne ou l'Italie n'ont presque pas acheté d'or, leurs réserves ont monté parce que l'or a monté en " + yr + ".";
    /* modes de la carte du monde */
    var W = AUTO.world = AUTO.world || {};
    Object.keys(R).forEach(function (k) { var o = resOf(R[k]); if (!o) return; W[k] = W[k] || {}; W[k].res = [o.tot, String(o.y)]; if (o.gp !== null) W[k].resg = [o.gp, String(o.y)]; });
  }


  /* =====================================================================
     DOT PLOT, PROJECTIONS BCE, CYCLE ÉCONOMIQUE, ANALYSE DES PUBLICATIONS (31 oct. 2026)
     ===================================================================== */
  function renderDotPlot() {
    var f = AUTO && AUTO.projections && AUTO.projections.fed; if (!$("dpSvg")) return;
    if (!f || !f.dots) { $("dpSvg").innerHTML = ""; $("dpSub").textContent = "Pas encore lu par le robot."; return; }
    var yrs = f.dots.years, lv = f.dots.levels.filter(function (r) { return r.slice(1).some(function (n) { return n > 0; }); });
    var vals = lv.map(function (r) { return r[0]; }), lo = Math.min.apply(null, vals) - 0.25, hi = Math.max.apply(null, vals) + 0.25;
    var W = 440, H = 260, L = 42, R = 10, T = 12, B = 26, cw = (W - L - R) / yrs.length;
    var sy = function (v) { return T + (H - T - B) * (1 - (v - lo) / (hi - lo)); }, h = "";
    for (var g = Math.ceil(lo * 4) / 4; g <= hi; g += 0.25) { var y = sy(g); h += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y.toFixed(1) + '" y2="' + y.toFixed(1) + '" stroke="#1c1a12"/>' + (Math.abs(g * 2 - Math.round(g * 2)) < 1e-6 ? '<text x="' + (L - 4) + '" y="' + (y + 3).toFixed(1) + '" text-anchor="end">' + fmt(g, 2) + "</text>" : ""); }
    yrs.forEach(function (yr, i) {
      var cx = L + cw * (i + 0.5);
      h += '<text x="' + cx.toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle">' + (yr === "Longer run" ? "Long terme" : yr) + "</text>";
      lv.forEach(function (r) { var n = r[i + 1]; for (var k = 0; k < n; k++) h += '<circle cx="' + (cx + (k - (n - 1) / 2) * 7).toFixed(1) + '" cy="' + sy(r[0]).toFixed(1) + '" r="3" fill="#ece8dc" style="animation-delay:' + (0.15 + i * 0.12 + k * 0.03).toFixed(2) + 's"><title>' + n + " membre(s) à " + fmt(r[0], 3) + " %</title></circle>"; });
      var md = f.median.rows.ffr && f.median.rows.ffr.v[i];
      if (md !== null && md !== undefined) h += '<line x1="' + (cx - cw * 0.42).toFixed(1) + '" x2="' + (cx + cw * 0.42).toFixed(1) + '" y1="' + sy(md).toFixed(1) + '" y2="' + sy(md).toFixed(1) + '" stroke="#f2b01e" stroke-width="2"><title>Médiane ' + fmt(md, 2) + " %</title></line>";
    });
    /* Marché : médiane Kalshi de la dernière réunion de chaque année (borne haute − 0,125 = milieu de fourchette) */
    var fp = typeof fedPath === "function" ? fedPath() : [], mk = {};
    fp.forEach(function (p) { var yr = "20" + p.label.slice(-2); if (!mk[yr] || p.close > mk[yr].close) mk[yr] = p; });
    yrs.forEach(function (yr, i) { var p = mk[yr]; if (!p) return; var cx = L + cw * (i + 0.5), y = sy(p.exp - 0.125); h += '<path d="M' + (cx + cw * 0.42 - 6) + " " + y.toFixed(1) + " l6 -6 l6 6 l-6 6 z\" fill=\"#c77dff\"><title>Marché (Kalshi, " + esc(p.label) + ") : " + fmt(p.exp - 0.125, 3) + " %</title></path>"; });
    $("dpSvg").innerHTML = h;
    $("dpSub").innerHTML = "projections du " + shortD(f.date) + " " + badge(ageDays(f.date) <= 100 ? "ok" : "old");
    var M = f.median, lab = { gdp: "Croissance du PIB", unemp: "Chômage", pce: "Inflation PCE", core: "Inflation PCE sous-jacente", ffr: "Taux de la Fed" };
    $("sepTbl").innerHTML = "<thead><tr><th></th>" + M.years.map(function (y) { return '<th class="r">' + (y === "Longer run" ? "Long terme" : y) + "</th>"; }).join("") + "</tr></thead><tbody>" + ["gdp", "unemp", "pce", "core", "ffr"].map(function (k) {
      var r = M.rows[k]; if (!r) return "";
      return "<tr><td><b>" + lab[k] + "</b></td>" + r.v.map(function (v, i) { var p = r.prev && r.prev[i]; return '<td class="r num">' + (v === null ? "–" : fmt(v, 1)) + (p !== null && p !== undefined && v !== null && p !== v ? ' <small class="' + (v > p ? "up" : "down") + '">(' + fmt(p, 1) + ")</small>" : "") + "</td>"; }).join("") + "</tr>";
    }).join("") + "</tbody>";
    var cur = fedUp(), mid = cur ? cur.v - 0.125 : null, y0 = M.rows.ffr.v[0], mkt = mk[M.years[0]];
    $("dpTxt").innerHTML = (mid !== null ? "Taux actuel (milieu de fourchette) : <b>" + fmt(mid, 3) + " %</b>. " : "") + "La Fed voit <b>" + fmt(y0, 2) + " %</b> fin " + M.years[0] + (mid !== null ? (y0 > mid + 0.1 ? ", soit encore environ " + Math.round((y0 - mid) / 0.25) + " hausse(s) de 0,25 pt" : y0 < mid - 0.1 ? ", soit environ " + Math.round((mid - y0) / 0.25) + " baisse(s)" : ", soit un statu quo") : "") + "." + (mkt ? " Le marché anticipe <b>" + fmt(mkt.exp - 0.125, 3) + " %</b> : " + (Math.abs(mkt.exp - 0.125 - y0) < 0.1 ? "en ligne avec la Fed." : mkt.exp - 0.125 > y0 ? "plus ferme que la Fed." : "plus accommodant que la Fed : un écart que la Fed peut corriger par son discours.") : "");
    $("dpMeta").innerHTML = '<a href="' + esc(f.url) + '" target="_blank" rel="noopener">Fed</a> · ' + shortD(f.date);
  }

  /* Projections BCE : saisie sourcée (10 sept. 2026) */
  var BCE_P = { date: "2026-09-10", ym: "2026-09", press: "https://lovguiden.dk/en/det-offentlige/den-europaeiske-centralbank/2026-09-11-ecb-projektering-eurozonen-vokser-09-pct-med-3-pct-inflation-i-2026",
    official: "https://www.ecb.europa.eu/press/projections/html/index.en.html", years: [2025, 2026, 2027, 2028],
    rows: [["Croissance du PIB", [1.3, 0.9, 1.4, 1.5]], ["Inflation (IPCH)", [2.1, 3.0, 2.5, 2.1]], ["Inflation hors énergie", [2.5, 2.3, 2.6, 2.3]],
      ["Inflation de l'énergie", [-1.4, 9.3, 1.0, -0.6]], ["Inflation alimentaire", [2.8, 1.9, 2.8, 2.5]], ["Chômage", [6.3, 6.2, 6.1, 5.9]], ["Hypothèse : pétrole ($/baril)", [69.1, 89.5, 78.0, 73.6]], ["Hypothèse : EUR/USD", [1.13, 1.16, 1.16, 1.16]],
      ["Hypothèse : taux à 3 mois", [2.2, 2.4, 3.0, 3.0]], ["Hypothèse : taux à 10 ans", [3.1, 3.5, 3.8, 4.0]]],
    scen: [["Central", [3.0, 2.5, 2.1], [0.9, 1.4, 1.5]], ["Plus favorable", [2.9, 1.9, 1.8], [0.9, 1.5, 1.6]], ["Défavorable", [3.1, 3.2, 2.3], [0.9, 1.1, 1.4]], ["Sévère", [3.3, 5.4, 3.2], [0.8, 0.4, 1.4]], ["Sévère + pénurie de kérosène", [3.4, 5.6, 3.4], [0.8, 0.3, 1.4]]] };
  function renderBceProj() {
    if (!$("bpTbl")) return;
    var P = BCE_P, f = AUTO && AUTO.projections && AUTO.projections.fed, ecb = AUTO && AUTO.projections && AUTO.projections.ecb, off = ecb && ecb.url ? ecb.url : P.official;
    var T = ecb && ecb.tbl, auto = false;
    if (T && T.rows && (T.rows.gdp || T.rows.hicp)) { /* tableau lu automatiquement sur la page officielle de la BCE */
      var same = ecb.latest === BCE_P.ym, base = [["Croissance du PIB", T.rows.gdp], ["Inflation (IPCH)", T.rows.hicp], ["Inflation hors énergie et alimentation", T.rows.core], ["Chômage", T.rows.unemp]].filter(function (r) { return r[1]; });
      P = { years: T.years.map(Number), ym: ecb.latest, rows: base.concat(same ? BCE_P.rows.filter(function (r) { return !/^(Croissance|Inflation \(IPCH\)|Inflation hors|Chômage)/.test(r[0]); }) : []), scen: same ? BCE_P.scen : [], press: BCE_P.press, official: BCE_P.official };
      auto = true;
    }
    $("bpTbl").innerHTML = "<thead><tr><th></th>" + P.years.map(function (y) { return '<th class="r">' + y + "</th>"; }).join("") + "</tr></thead><tbody>" + P.rows.map(function (r) { return "<tr><td>" + r[0] + "</td>" + r[1].map(function (v) { return '<td class="r num">' + (v === null ? "–" : fmt(v, r[0].indexOf("EUR/USD") >= 0 ? 2 : 1)) + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody>";
    $("bpScn").innerHTML = '<thead><tr><th>Scénario</th><th class="r">Inflation 2026</th><th class="r">2027</th><th class="r">2028</th><th class="r">PIB 2026</th><th class="r">2027</th><th class="r">2028</th></tr></thead><tbody>' + P.scen.map(function (s) { return "<tr><td><b>" + s[0] + "</b></td>" + s[1].concat(s[2]).map(function (v) { return '<td class="r num">' + fmt(v, 1) + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody>";
    var getF = function (k, y) { if (!f) return null; var i = f.median.years.indexOf(String(y)); return i >= 0 && f.median.rows[k] ? f.median.rows[k].v[i] : null; };
    var ez = function (lab, y) { var r = P.rows.filter(function (x) { return x[0] === lab; })[0]; return r ? r[1][P.years.indexOf(y)] : null; };
    var c = function (v) { return v === null || v === undefined ? "–" : fmt(v, 1); };
    $("bpCmp").innerHTML = '<thead><tr><th></th><th class="r">2026 US</th><th class="r">2026 €</th><th class="r">2027 US</th><th class="r">2027 €</th><th class="r">2028 US</th><th class="r">2028 €</th></tr></thead><tbody>' +
      [["Croissance", "gdp", "Croissance du PIB"], ["Inflation*", "pce", "Inflation (IPCH)"], ["Chômage", "unemp", "Chômage"]].map(function (r) { return "<tr><td>" + r[0] + "</td>" + [2026, 2027, 2028].map(function (y) { return '<td class="r num">' + c(getF(r[1], y)) + '</td><td class="r num">' + c(ez(r[2], y)) + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody>";
    var gU = getF("gdp", 2027), gE = ez("Croissance du PIB", 2027);
    $("bpTxt").innerHTML = "* PCE pour les États-Unis, IPCH pour la zone euro (mesures proches mais différentes). " + (gU !== null ? "En 2027, la Fed voit une croissance de " + fmt(gU, 1) + " % contre " + fmt(gE, 1) + " % pour la BCE : un écart de croissance en faveur des États-Unis soutient en général le dollar face à l'euro, sauf si l'écart de taux se réduit." : "");
    var newer = ecb && ecb.latest && ecb.latest > P.ym;
    if (!P.scen.length) $("bpScn").innerHTML = '<tbody><tr><td>Scénarios de risque : voir la publication de la BCE (lien ci-dessus).</td></tr></tbody>';
    if (auto) { $("bpWarn").innerHTML = ""; $("bpMeta").innerHTML = "projections de " + esc(ecb.latest) + " " + badge("ok", "lues automatiquement") + ' · <a href="' + esc(off) + '" target="_blank" rel="noopener">BCE</a>'; return; }
    $("bpWarn").innerHTML = newer ? '<p class="warn">Nouvelles projections de la BCE publiées (' + esc(ecb.latest) + ') : les chiffres ci-dessous datent de ' + P.ym + '. <a href="' + esc(off) + '" target="_blank" rel="noopener">Voir la publication</a>.</p>' : "";
    $("bpMeta").innerHTML = "10 sept. 2026 " + (newer ? badge("old", "à mettre à jour") : badge("ok", "dernière publication")) + ' <span class="pill warn">à vérifier</span> · <a href="' + esc(off) + '" target="_blank" rel="noopener">BCE</a> · <a href="' + P.press + '" target="_blank" rel="noopener">résumé</a>';
  }

  /* Cycle économique américain */
  /* Séries mensuelles avec mois manquants (ex. octobre 2025, shutdown) : calculs par date, jamais par position */
  function mIdx(d) { return parseInt(String(d).slice(0, 4), 10) * 12 + parseInt(String(d).slice(5, 7), 10) - 1; }
  function mDiff(s) { var o = []; for (var i = 1; i < s.length; i++) if (mIdx(s[i][0]) - mIdx(s[i - 1][0]) === 1) o.push([s[i][0], s[i][1] - s[i - 1][1]]); return o; }
  function mPct(s, lag) { var by = {}; s.forEach(function (p) { by[mIdx(p[0])] = p[1]; }); var o = []; s.forEach(function (p) { var b = by[mIdx(p[0]) - lag]; if (b) o.push([p[0], (p[1] / b - 1) * 100]); }); return o; }
  function cycleCalc() {
    var c = AUTO && AUTO.cycle_src; if (!c || !c.nfp || c.nfp.length < 16 || !c.unemp || c.unemp.length < 18) return null;
    var nfpCh = mDiff(c.nfp);
    var last = function (a, n) { return a.slice(-n).map(function (p) { return p[1]; }); };
    var a3 = mean(last(nfpCh, 3)), a12 = mean(last(nfpCh, 12));
    var um = {}; c.unemp.forEach(function (p) { um[mIdx(p[0])] = p[1]; });
    var uL = mIdx(c.unemp[c.unemp.length - 1][0]);
    var u3 = function (m) { var v = [m - 2, m - 1, m].map(function (k) { return um[k]; }).filter(function (x) { return x !== undefined; }); return v.length ? mean(v) : null; };
    var u3now = u3(uL), mins = []; for (var k = uL - 12; k < uL; k++) { var x = u3(k); if (x !== null) mins.push(x); }
    var sahm = Math.round((u3now - Math.min.apply(null, mins)) * 100) / 100 + 0, u3_6 = u3(uL - 6);
    var yoy = function (s) { return mPct(s, 12); };
    var core = yoy(c.core || []), head = yoy(c.cpi || []);
    if (core.length < 7) return null;
    var cNow = core[core.length - 1][1], c6p = core.filter(function (p) { return mIdx(p[0]) === mIdx(core[core.length - 1][0]) - 6; })[0];
    if (!c6p) return null; var c6 = c6p[1];
    /* valeur d'une série annuelle n mois avant son dernier point */
    var ago = function (a, n) { if (!a.length) return null; var m = mIdx(a[a.length - 1][0]) - n, f = a.filter(function (p) { return mIdx(p[0]) === m; })[0]; return f ? f[1] : null; };
    var hNow = head.length ? head[head.length - 1][1] : null, h6 = ago(head, 6), h3 = ago(head, 3), c3 = ago(core, 3);
    var clamp = function (x) { return Math.max(-1, Math.min(1, x)); };
    /* Inflation : globale ET sous-jacente, sur 6 mois et sur 3 mois (la globale seule ou la sous-jacente seule peut tromper) */
    var dI6 = h6 !== null && hNow !== null ? ((hNow - h6) + (cNow - c6)) / 2 : cNow - c6;
    var dI3 = h3 !== null && c3 !== null && hNow !== null ? ((hNow - h3) + (cNow - c3)) / 2 : dI6;
    var g = clamp((a3 - a12) / 100) * 0.6 + clamp(-(u3now - u3_6) / 0.5) * 0.4, inf = clamp((dI6 * 0.5 + dI3 * 0.5) / 0.4);
    return { a3: a3, a12: a12, u3: u3now, u3_6: u3_6, sahm: sahm, cNow: cNow, c6: c6, c3: c3, hNow: hNow, h6: h6, h3: h3, g: g, i: inf, asof: c.nfp[c.nfp.length - 1][0], nfpCh: nfpCh, core: core };
  }
  var QUAD = {
    rep: ["Reprise", "croissance qui accélère, inflation qui ralentit", "Phase souvent favorable aux actions ; banques centrales encore souples ; dollar mitigé ; or neutre."],
    sur: ["Expansion / surchauffe", "croissance et inflation qui accélèrent", "Banques centrales qui durcissent (taux en hausse) ; dollar soutenu si la Fed est plus ferme que les autres ; matières premières fortes ; l'or résiste si l'inflation inquiète."],
    sta: ["Ralentissement avec inflation (stagflation)", "croissance qui ralentit, inflation qui accélère", "Phase la plus difficile : actions sous pression ; or souvent recherché comme refuge ; banques centrales coincées entre inflation et croissance."],
    rec: ["Désinflation / ralentissement", "croissance et inflation qui ralentissent", "Baisses de taux attendues : obligations en hausse (taux en baisse) ; or soutenu par la baisse des taux réels ; yen et franc suisse recherchés ; dollar souvent en baisse si la Fed coupe plus que les autres."] };
  /* Sens réel de chaque variable (avec zone « stable »), pour ne jamais affirmer « l'inflation ralentit » quand elle accélère */
  function trendW(d, band) { return d > band ? "en hausse" : d < -band ? "en baisse" : "stable"; }
  function cyDesc(x) {
    var gw = x.g > 0.15 ? "croissance qui accélère" : x.g < -0.15 ? "croissance qui ralentit" : "croissance stable";
    var iw = x.i > 0.15 ? "inflation qui accélère" : x.i < -0.15 ? "inflation qui ralentit" : "inflation stable";
    var det = x.hNow !== null && x.h6 !== null ? " (inflation globale " + fmt(x.hNow, 1) + " % contre " + fmt(x.h6, 1) + " % il y a 6 mois ; sous-jacente " + fmt(x.cNow, 1) + " % contre " + fmt(x.c6, 1) + " %)" : "";
    return gw + ", " + iw + det;
  }
  function renderCycle() {
    if (!$("cyClock")) return;
    var x = cycleCalc();
    if (!x) { $("cyDiag").innerHTML = '<p class="hint">Historique officiel pas encore disponible (robot).</p>'; $("cyClock").innerHTML = ""; return; }
    var q = x.g >= 0 ? (x.i < 0 ? "rep" : "sur") : (x.i >= 0 ? "sta" : "rec"), Q = QUAD[q];
    var S = 320, c = S / 2, r = 130, px = c + x.i * r * 0.9, py = c - x.g * r * 0.9, h = "";
    [["rep", -1, -1], ["sur", 1, -1], ["sta", 1, 1], ["rec", -1, 1]].forEach(function (z) {
      var on = z[0] === q;
      h += '<rect x="' + (z[1] < 0 ? c - r : c) + '" y="' + (z[2] < 0 ? c - r : c) + '" width="' + r + '" height="' + r + '" fill="' + (on ? "rgba(242,176,30,.16)" : "transparent") + '" stroke="#2a2618"/>';
      h += '<text x="' + (c + z[1] * r / 2) + '" y="' + (c + z[2] * r / 2 + 4) + '" text-anchor="middle" style="fill:' + (on ? "#f2b01e" : "#8d8878") + ';font-weight:' + (on ? 600 : 400) + '">' + { rep: "Reprise", sur: "Expansion", sta: "Stagflation", rec: "Désinflation" }[z[0]] + "</text>";
    });
    h += '<line x1="' + (c - r) + '" x2="' + (c + r) + '" y1="' + c + '" y2="' + c + '" stroke="#4a4430"/><line y1="' + (c - r) + '" y2="' + (c + r) + '" x1="' + c + '" x2="' + c + '" stroke="#4a4430"/>';
    h += '<text x="' + c + '" y="' + (c - r - 8) + '" text-anchor="middle">croissance ↑</text><text x="' + c + '" y="' + (c + r + 16) + '" text-anchor="middle">croissance ↓</text><text x="' + (c + r - 4) + '" y="' + (c + 14) + '" text-anchor="end" style="font-size:9px">inflation ↑</text><text x="' + (c - r + 4) + '" y="' + (c + 14) + '" style="font-size:9px">inflation ↓</text>';
    h += '<circle cx="' + px.toFixed(1) + '" cy="' + py.toFixed(1) + '" r="8" class="pulse" fill="#f2b01e" stroke="#0d0d0f" stroke-width="2"><title>Position actuelle</title></circle>';
    $("cyClock").innerHTML = h;
    var curve = fred("T10Y2Y");
    $("cyDiag").innerHTML = '<div class="now"><b style="color:var(--amber);font-family:var(--font-mono)">' + Q[0].toUpperCase() + "</b><br>" + cyDesc(x) + ".</div><h3 style=\"margin:12px 0 4px;font:600 11px var(--font-mono);letter-spacing:.12em\">CE QUE ÇA IMPLIQUE D'HABITUDE</h3><p class=\"hint\" style=\"max-width:none\">" + Q[2] + "</p>" +
      '<p class="hint" style="max-width:none">' + (x.sahm >= 0.5 ? "<b class=\"down\">Règle de Sahm déclenchée (" + fmt(x.sahm, 2) + " pt)</b> : historiquement, un signal de récession." : "Règle de Sahm : " + fmt(x.sahm, 2) + " pt (seuil de récession 0,50) : pas de signal.") + (curve ? " Courbe des taux " + (curve.v < 0 ? "<b>inversée</b>" : "positive") + " (" + fmt(curve.v, 2) + " pt)." : "") + "</p>";
    var row = function (l, v, t) { return "<tr><td>" + l + '</td><td class="r num">' + v + "</td><td><small>" + t + "</small></td></tr>"; };
    $("cyTbl").innerHTML = '<thead><tr><th>Indicateur</th><th class="r">Valeur</th><th>Lecture</th></tr></thead><tbody>' +
      row("Emplois créés, moyenne 3 mois", Math.round(x.a3).toLocaleString("fr-FR") + " k", x.a3 > x.a12 ? "au-dessus de la moyenne 12 mois (" + Math.round(x.a12) + " k) : l'emploi accélère" : "sous la moyenne 12 mois (" + Math.round(x.a12) + " k) : l'emploi ralentit") +
      row("Chômage, moyenne 3 mois", fmt(x.u3, 2) + " %", x.u3 > x.u3_6 + 0.05 ? "en hausse sur 6 mois (" + fmt(x.u3_6, 2) + " %)" : x.u3 < x.u3_6 - 0.05 ? "en baisse sur 6 mois (" + fmt(x.u3_6, 2) + " %)" : "stable sur 6 mois") +
      row("Règle de Sahm", fmt(x.sahm, 2) + " pt", x.sahm >= 0.5 ? "signal de récession" : "pas de signal (seuil 0,50)") +
      row("Inflation sous-jacente (IPC)", fmt(x.cNow, 2) + " %", trendW(x.cNow - x.c6, 0.1) + " sur 6 mois (" + fmt(x.c6, 2) + " %)" + (x.c3 !== null ? ", " + trendW(x.cNow - x.c3, 0.1) + " sur 3 mois (" + fmt(x.c3, 2) + " %)" : "")) +
      (x.hNow !== null ? row("Inflation globale (IPC)", fmt(x.hNow, 2) + " %", (x.h6 !== null ? trendW(x.hNow - x.h6, 0.1) + " sur 6 mois (" + fmt(x.h6, 2) + " %)" : "") + (x.h3 !== null ? ", " + trendW(x.hNow - x.h3, 0.1) + " sur 3 mois (" + fmt(x.h3, 2) + " %)" : "") + " ; y compris énergie et alimentation") : "") +
      (curve ? row("Pente de la courbe (10 ans − 2 ans)", fmt(curve.v, 2) + " pt", curve.v < 0 ? "inversée : annonce souvent un ralentissement" : "positive") : "") + "</tbody>";
    $("cyMeta").innerHTML = "données jusqu'à " + MOIS[parseInt(x.asof.slice(5, 7), 10) - 1] + " " + x.asof.slice(0, 4) + " " + badge(ageDays(x.asof) <= 70 ? "ok" : "old");
  }

  /* Analyse détaillée d'une publication (clic dans le calendrier) */
  var PB = [
    [/Core PCE|PCE Price/i, "Inflation PCE", "Mesure d'inflation préférée de la Fed. Regardez la version sous-jacente en variation mensuelle : 0,2 % par mois correspond à environ 2,4 % par an.", 1],
    [/CPI|HICP|Inflation|Price Index/i, "Inflation", "Regardez d'abord l'inflation sous-jacente (hors énergie et alimentation) et la variation mensuelle, plus parlante que l'annuelle. Aux États-Unis, les desks scrutent les services hors logement (« supercore ») et la part des prix qui accélèrent.", 1],
    [/Non-Farm|Employment Change|Payroll/i, "Emploi", "Au-delà du chiffre, regardez les révisions des deux mois précédents, le salaire horaire (inflation salariale), le taux de chômage et les heures travaillées. Un bon chiffre avec de fortes révisions à la baisse n'est pas un bon rapport.", 1],
    [/Unemployment Claims|Jobless/i, "Inscriptions au chômage", "Chiffre hebdomadaire : suivez la moyenne sur 4 semaines. Une hausse durable annonce un marché du travail qui se dégrade.", -1],
    [/Unemployment Rate/i, "Chômage", "Comparez avec la tendance sur 3 et 12 mois (règle de Sahm : +0,5 point = signal de récession).", -1],
    [/GDP/i, "Croissance (PIB)", "Regardez la composition : consommation, investissement, stocks et commerce extérieur. Une croissance tirée par les stocks est fragile. Les premières estimations sont souvent révisées.", 1],
    [/ISM|PMI/i, "Activité (PMI)", "Le seuil de 50 sépare expansion et contraction. Les desks regardent les sous-indices : nouvelles commandes (activité future), prix payés (inflation) et emploi.", 1],
    [/Retail Sales/i, "Consommation", "Regardez le « groupe de contrôle » (hors autos, essence, matériaux), qui entre dans le PIB. Les chiffres sont volatils : comparez aux deux mois précédents.", 1],
    [/Rate|Statement|Monetary|Press Conference|Minutes|Policy|FOMC/i, "Banque centrale", "Le niveau du taux est souvent attendu : ce qui fait bouger, c'est le ton (communiqué, votes, conférence de presse) et les projections. Plus ferme que prévu = devise en hausse.", 1],
    [/Confidence|Sentiment/i, "Confiance", "Regardez surtout les anticipations d'inflation des ménages et la composante « avenir ».", 1],
    [/Trade Balance|Current Account/i, "Commerce extérieur", "Effet de marché souvent limité, sauf surprise forte ; l'or et le pétrole pèsent sur ces chiffres.", 1]
  ];
  /* Fiche « Détails » de chaque indicateur, comme le dossier de Forex Factory (8 nov. 2026) : ce que ça mesure, source, fréquence,
     effet habituel, pourquoi les traders s'y intéressent. Connaissances générales ; les chiffres viennent du calendrier. */
  var EV_SPEC = [
    [/Non ?Farm Payrolls|Nonfarm Payrolls/i, "Variation du nombre de salariés, hors secteur agricole, sur le mois.", "Bureau of Labor Statistics (BLS)", "Mensuelle, en général le 1er vendredi du mois, à 14 h 30 heure de Kinshasa (13 h 30 quand les États-Unis sont à l'heure d'été)", "Le plus gros rendez-vous du mois : l'emploi crée des revenus, donc de la consommation et de l'inflation, et pilote directement la Fed. Les révisions des deux mois précédents comptent autant que le chiffre."],
    [/Employment Change/i, "Variation du nombre de personnes en emploi sur la période.", "Institut statistique national", "Mensuelle (trimestrielle en Nouvelle-Zélande)", "L'emploi annonce la consommation et l'inflation salariale : il guide la banque centrale."],
    [/Unemployment Rate/i, "Part de la population active qui cherche un emploi sans en avoir.", "Institut statistique national (BLS aux États-Unis)", "Mensuelle", "Indicateur retardé mais très suivi : une hausse rapide (règle de Sahm, +0,5 point) annonce une récession et des baisses de taux."],
    [/Initial Jobless Claims|Unemployment Claims/i, "Nombre de nouvelles inscriptions au chômage sur la semaine.", "Department of Labor (États-Unis)", "Hebdomadaire, le jeudi à 14 h 30 heure de Kinshasa (13 h 30 en été américain)", "Le chiffre le plus récent sur l'emploi américain : une hausse durable au-dessus de 250 000 signale un marché du travail qui casse."],
    [/Continuing Jobless Claims/i, "Nombre de personnes qui touchent toujours l'allocation chômage.", "Department of Labor (États-Unis)", "Hebdomadaire, le jeudi", "Mesure la difficulté à retrouver un emploi."],
    [/Average Hourly Earnings|Average Earnings|Wage/i, "Évolution du salaire moyen.", "Institut statistique national", "Mensuelle (trimestrielle selon les pays)", "Les salaires nourrissent l'inflation des services : très suivis par les banques centrales."],
    [/JOLT/i, "Nombre de postes à pourvoir dans les entreprises.", "Bureau of Labor Statistics (enquête JOLTS)", "Mensuelle, avec deux mois de décalage", "Mesure la tension du marché du travail ; la Fed regarde le ratio postes / chômeurs."],
    [/Core PCE/i, "Prix des dépenses de consommation, hors alimentation et énergie.", "Bureau of Economic Analysis (BEA)", "Mensuelle, fin de mois", "L'indicateur d'inflation préféré de la Fed : sa cible de 2 % porte sur le PCE."],
    [/PCE/i, "Prix de l'ensemble des dépenses de consommation des ménages.", "Bureau of Economic Analysis (BEA)", "Mensuelle", "Inflation suivie par la Fed (cible 2 %)."],
    [/Core (CPI|Inflation)/i, "Évolution des prix à la consommation, hors alimentation et énergie.", "Institut statistique national (BLS, Eurostat, ONS…)", "Mensuelle", "L'inflation de fond : c'est elle qui décide des taux. Un écart de 0,1 point fait bouger fortement devises, taux et or."],
    [/HICP|CPI|Inflation Rate|Consumer Price/i, "Évolution des prix d'un panier de biens et services achetés par les ménages.", "Institut statistique national (BLS, Eurostat, ONS, StatCan…)", "Mensuelle (trimestrielle en Australie et Nouvelle-Zélande)", "L'inflation guide les banques centrales : plus haute que prévu = taux plus hauts plus longtemps = devise plus forte."],
    [/PPI|Producer Price/i, "Prix payés aux producteurs (sortie d'usine).", "Institut statistique national", "Mensuelle", "Annonce l'inflation à la consommation des mois suivants."],
    [/Import Prices|Export Prices/i, "Prix des biens importés / exportés.", "Institut statistique national", "Mensuelle", "Inflation importée ; effet de marché en général faible."],
    [/GDP/i, "Valeur de toute la production du pays ; variation sur le trimestre (ou l'année).", "Institut statistique national (BEA, Eurostat, ONS…)", "Trimestrielle (estimation flash, puis révisions)", "La mesure la plus large de l'économie ; la première estimation fait le plus réagir."],
    [/ISM Manufacturing/i, "Indice de diffusion tiré d'une enquête auprès des directeurs d'achat de l'industrie américaine (production, commandes, emploi, prix).", "Institute for Supply Management (ISM)", "Mensuelle, 1er jour ouvré du mois, 16 h heure de Kinshasa (15 h en été américain)", "Indicateur avancé de la santé de l'économie : les directeurs d'achat voient les changements avant tout le monde. Les sous-indices « prix payés » et « nouvelles commandes » sont les plus regardés."],
    [/ISM Services|ISM Non-Manufacturing/i, "Indice de diffusion tiré d'une enquête auprès des directeurs d'achat des services américains.", "Institute for Supply Management (ISM)", "Mensuelle, 3e jour ouvré du mois, 16 h heure de Kinshasa (15 h en été américain)", "Les services pèsent environ 70 % de l'économie américaine ; le sous-indice des prix payés annonce l'inflation des services."],
    [/Manufacturing PMI/i, "Enquête auprès des directeurs d'achat de l'industrie (production, commandes, emploi, prix).", "S&P Global / HCOB ou institut national", "Mensuelle, 1er jour ouvré du mois", "Indicateur avancé : au-dessus de 50 = expansion. Les sous-indices « prix payés » et « nouvelles commandes » sont les plus regardés."],
    [/ISM Services|Services PMI|Non-Manufacturing/i, "Enquête auprès des directeurs d'achat des services.", "ISM (États-Unis) ou S&P Global / HCOB", "Mensuelle, 3e jour ouvré", "Les services pèsent environ 70 % de l'économie : au-dessus de 50 = expansion ; les prix payés indiquent l'inflation des services."],
    [/Composite PMI|PMI/i, "Enquête auprès des directeurs d'achat (industrie et services).", "S&P Global / HCOB / institut national", "Mensuelle (flash en fin de mois, final au début du suivant)", "Le premier chiffre du mois sur l'activité : 50 = frontière expansion / contraction."],
    [/Retail Sales/i, "Évolution des ventes des commerces de détail.", "Institut statistique national (Census Bureau aux États-Unis)", "Mensuelle", "La consommation est le moteur de la croissance ; le « groupe de contrôle » américain entre directement dans le PIB."],
    [/Michigan|Consumer Sentiment/i, "Enquête auprès des ménages sur leur situation et leurs anticipations.", "Université du Michigan", "Mensuelle (préliminaire mi-mois, finale fin de mois)", "Les anticipations d'inflation à 1 an et 5 ans sont très suivies par la Fed."],
    [/Consumer Confidence|Confidence/i, "Enquête de confiance des ménages ou des entreprises.", "Conference Board, GfK, institut national", "Mensuelle", "Indicateur avancé de la consommation."],
    [/Ifo/i, "Climat des affaires de 9 000 entreprises allemandes.", "Institut Ifo (Munich)", "Mensuelle", "Le baromètre le plus suivi de l'économie allemande, donc de l'euro."],
    [/ZEW/i, "Moral des analystes financiers sur l'économie allemande / européenne.", "Institut ZEW (Mannheim)", "Mensuelle", "Premier indicateur du mois sur l'Allemagne ; au-dessus de 0 = optimisme."],
    [/Sentix/i, "Moral des investisseurs sur la zone euro.", "Sentix", "Mensuelle, 1er lundi", "Très tôt dans le mois, donne le ton pour l'euro."],
    [/Durable Goods/i, "Commandes de biens durables (machines, avions, voitures…).", "Census Bureau (États-Unis)", "Mensuelle", "Indicateur de l'investissement des entreprises ; regardez la version hors transport."],
    [/Industrial Production/i, "Évolution de la production des usines, mines et services publics.", "Institut statistique national (Fed aux États-Unis)", "Mensuelle", "Mesure l'industrie ; effet modéré sur les devises."],
    [/Trade Balance|Balance of Trade/i, "Différence entre exportations et importations.", "Institut statistique national / douanes", "Mensuelle", "Un excédent croissant soutient la demande pour la devise à long terme ; effet immédiat en général limité."],
    [/Housing Starts|Building Permits|Home Sales|House Price|Pending Home/i, "Activité ou prix de l'immobilier.", "Census Bureau / NAR / institut national", "Mensuelle", "L'immobilier réagit vite aux taux : un ralentissement net annonce une économie qui freine."],
    [/Interest Rate Decision|Rate Decision|Cash Rate|Bank Rate|Deposit Facility|Fed Interest/i, "Décision de la banque centrale sur son taux directeur.", "Banque centrale", "Toutes les 6 à 8 semaines selon la banque", "Le rendez-vous le plus important pour une devise : le taux est souvent anticipé, c'est le ton (communiqué, votes, conférence) qui fait bouger."],
    [/Speaks|Speech|Testimony|Press Conference/i, "Discours ou conférence d'un responsable de banque centrale ou de gouvernement.", "Banque centrale / gouvernement", "Ponctuelle", "Peut faire bouger fortement si le ton change par rapport au dernier communiqué."],
    [/Minutes|Summary of Opinions|Statement/i, "Compte rendu ou communiqué de la banque centrale.", "Banque centrale", "Après chaque réunion", "Donne le détail des débats : indices sur les prochaines décisions."],
    [/Crude Oil|EIA|API/i, "Variation des stocks de pétrole brut aux États-Unis.", "EIA (officiel) / API (privé)", "Hebdomadaire, le mercredi (API le mardi soir)", "Fait bouger le pétrole, donc le dollar canadien et l'inflation attendue."],
    [/Auction/i, "Résultat d'une adjudication de titres du Trésor (taux obtenu, demande).", "Trésor (États-Unis ou autre)", "Selon le calendrier du Trésor", "Une demande faible (bid-to-cover bas, taux plus haut que prévu) fait monter les taux longs ; surtout suivi pour les 10 et 30 ans."]
  ];
  function evSpecHtml(e) {
    var sp = EV_SPEC.filter(function (x) { return x[0].test(e.t); })[0], pb = PB.filter(function (p) { return p[0].test(e.t); })[0], dir = pb ? pb[3] : (/Unemployment|Claims|Jobless/i.test(e.t) ? -1 : 1);
    var nxt = ((AUTO && AUTO.calendar && AUTO.calendar.events) || []).filter(function (x) { return x.c === e.c && x.t === e.t && Date.parse(x.d) > Date.parse(e.d); }).sort(function (a, b) { return Date.parse(a.d) - Date.parse(b.d); })[0];
    var row = function (k, v) { return v ? "<tr><th>" + k + "</th><td>" + v + "</td></tr>" : ""; };
    var IMPL = { High: "Fort", Medium: "Moyen", Low: "Faible", Holiday: "Jour férié" };
    return '<div class="tbl"><table class="evspec"><tbody>' +
      row("Indicateur", esc(frEvent(e.t).t) + (frEvent(e.t).t !== e.t ? ' <small>(' + esc(e.t) + ")</small>" : "")) + row("Devise", esc(e.c)) + row("Impact", IMPL[calImpOf(e)] || "Faible") +
      row("Ce que ça mesure", sp ? sp[1] : (pb ? pb[1] : "Indicateur économique publié par une source officielle.")) + row("Source", sp ? sp[2] : "Institut statistique ou banque centrale du pays") +
      row("Fréquence", sp ? sp[3] : "Selon le calendrier de la source") +
      row("Effet habituel", dir > 0 ? "Réel <b>supérieur</b> à la prévision = <b>bon</b> pour " + esc(e.c) : "Réel <b>inférieur</b> à la prévision = <b>bon</b> pour " + esc(e.c) + " (indicateur « inversé »)") +
      row("Pourquoi les traders s'y intéressent", sp ? sp[4] : (pb ? pb[2] : "C'est l'écart entre le chiffre et la prévision qui fait bouger le marché.")) +
      row("Prochaine publication", nxt ? new Date(nxt.d).toLocaleString("fr-FR", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }) + (nxt.f ? " · prévu " + esc(String(nxt.f).replace(/(\d)\.(\d)/g, "$1,$2")) : "") : "pas encore dans le calendrier") +
      "</tbody></table></div>";
  }
  function evHistHtml(e) {
    var H = evHist(e).filter(function (x) { return x.a !== null; }).slice(-14);
    if (!H.length) return '<p class="hint">Pas encore d\'historique relevé pour cet indicateur.</p>';
    var nd = 0; H.forEach(function (x) { [x.a, x.f, x.p].forEach(function (v) { if (v !== null && v !== undefined) { var m = String(v).match(/\.(\d+)/); if (m) nd = Math.max(nd, Math.min(2, m[1].length)); } }); });
    var dec = function (x) { return x === null || x === undefined ? "–" : fmtN(x, nd); };
    var vals = []; H.forEach(function (x) { vals.push(x.a); if (x.f !== null) vals.push(x.f); });
    var mx = Math.max.apply(null, vals.concat([0])), mn = Math.min.apply(null, vals.concat([0])), W = 520, Ht = 200, pad = 24, n = H.length, bw = (W - 2 * pad) / n;
    var y = function (v) { return pad + (mx - v) / ((mx - mn) || 1) * (Ht - 2 * pad); }, y0 = y(0);
    var bars = H.map(function (x, i) { var g = x.f !== null ? calGood(e, x.a, x.f) : 0, c = g > 0 ? "var(--up)" : g < 0 ? "var(--down)" : "var(--amber)", X = pad + i * bw + bw * 0.18, top = Math.min(y(x.a), y0), h = Math.max(1.5, Math.abs(y(x.a) - y0));
      return '<rect x="' + X.toFixed(1) + '" y="' + top.toFixed(1) + '" width="' + (bw * 0.64).toFixed(1) + '" height="' + h.toFixed(1) + '" fill="' + c + '" opacity=".85"><title>' + x.d + " : réel " + dec(x.a) + (x.f !== null ? ", prévu " + dec(x.f) : "") + "</title></rect>" +
        (x.f !== null ? '<line x1="' + (X - 2).toFixed(1) + '" x2="' + (X + bw * 0.64 + 2).toFixed(1) + '" y1="' + y(x.f).toFixed(1) + '" y2="' + y(x.f).toFixed(1) + '" stroke="var(--text,#eee)" stroke-width="2"/>' : "") +
        ((i % Math.ceil(n / 7) === 0 && n - 1 - i >= Math.ceil(n / 7) * 0.7) || i === n - 1 ? '<text x="' + (X + bw * 0.32).toFixed(1) + '" y="' + (Ht - 6) + '" font-size="10" text-anchor="middle" fill="var(--muted)">' + shortD(x.d) + "</text>" : ""); }).join("");
    var svg = '<svg viewBox="0 0 ' + W + " " + Ht + '" class="chart evbars" role="img" aria-label="Historique réel contre prévu"><line x1="' + pad + '" x2="' + (W - pad) + '" y1="' + y0.toFixed(1) + '" y2="' + y0.toFixed(1) + '" stroke="var(--line,#444)"/>' + bars + "</svg>";
    var tbl = '<div class="tbl"><table class="gtbl evhtbl"><thead><tr><th>Date</th><th class="r">Réel</th><th class="r">Prévu</th><th class="r">Précédent</th><th class="r">Surprise</th></tr></thead><tbody>' + H.slice().reverse().map(function (x) { var s = x.f !== null ? x.a - x.f : null, g = s !== null ? calGood(e, x.a, x.f) : 0; return "<tr><td>" + parseD(x.d).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "2-digit" }) + '</td><td class="r num ' + (g > 0 ? "up" : g < 0 ? "down" : "") + '"><b>' + dec(x.a) + '</b></td><td class="r num">' + dec(x.f) + '</td><td class="r num">' + dec(x.p) + '</td><td class="r num ' + (g > 0 ? "up" : g < 0 ? "down" : "") + '">' + (s === null ? "–" : (s >= 0 ? "+" : "−") + dec(Math.abs(s))) + "</td></tr>"; }).join("") + "</tbody></table></div>";
    var nb = H.filter(function (x) { return x.f !== null; }), beat = nb.filter(function (x) { return calGood(e, x.a, x.f) > 0; }).length;
    return svg + '<p class="hint" style="max-width:none">Barres : chiffre réel (vert = meilleur que prévu pour ' + esc(e.c) + ", rouge = moins bon) ; trait blanc : prévision." + (nb.length >= 4 ? " Meilleur que prévu <b>" + beat + " fois sur " + nb.length + "</b>." : "") + "</p>" + tbl;
  }
  /* Détail et graphique ouverts SOUS la ligne, comme sur Forex Factory (observé le 8 nov. 2026) :
     fiche (source, mesure, effet habituel, fréquence, prochaine publication, notes, pourquoi les traders s'y intéressent, méthode),
     historique (réel, prévu, précédent), articles liés ; graphique avec base 50 pour les PMI, prévision en point orange, période et barres / ligne. */
  var EV_NOTE = [[/ISM|PMI/i, "Au-dessus de 50 = expansion, en dessous = contraction."], [/Unemployment Rate/i, "Indicateur « inversé » : plus bas = meilleur pour la devise."], [/Claims/i, "Chiffre hebdomadaire bruité : suivez la moyenne sur 4 semaines."], [/Non ?Farm|Payrolls/i, "Les deux mois précédents sont révisés à chaque publication."], [/GDP/i, "Trois estimations successives (avancée, deuxième, troisième) : la première fait le plus réagir."], [/CPI|HICP|Inflation/i, "La version « sous-jacente » (hors énergie et alimentation) fait souvent plus réagir que l'indice global."], [/Retail Sales/i, "Version hors automobiles souvent plus parlante."], [/Michigan/i, "Deux versions : préliminaire (mi-mois) puis finale (fin de mois)."]];
  var EV_HOW = [[/ISM|PMI/i, "Enquête mensuelle auprès de directeurs d'achat : production, nouvelles commandes, emploi, prix, délais de livraison, stocks."], [/Non ?Farm|Payrolls|Employment Change/i, "Enquête auprès des entreprises (fiches de paie)."], [/Unemployment Rate/i, "Enquête auprès des ménages."], [/CPI|HICP|Inflation Rate/i, "Relevé des prix d'un panier de biens et services, pondéré par les dépenses des ménages."], [/GDP/i, "Somme des dépenses (consommation, investissement, État, commerce extérieur)."], [/Claims/i, "Comptage administratif des inscriptions."], [/Retail Sales/i, "Enquête auprès des commerces."], [/Confidence|Sentiment|Ifo|ZEW|Sentix/i, "Enquête d'opinion (ménages, entreprises ou investisseurs)."]];
  function evRelated(e) {
    var gen = { rate: 1, index: 1, change: 1, final: 1, prel: 1, flash: 1, month: 1, year: 1, total: 1, prices: 0 }, kw = (String(e.t).replace(/^\[[A-Z]{2}\]\s*/, "").toLowerCase().match(/[a-z]{3,}/g) || []).filter(function (w) { return !gen[w]; });
    var CTRY = { USD: /\b(US|U\.S\.|United States|America|American|Fed)\b/i, EUR: /\b(euro|eurozone|euro area|ECB|German|France|Italy|Spain)\b/i, GBP: /\b(UK|Britain|British|BoE)\b/i, JPY: /\b(Japan|Japanese|BoJ)\b/i, CHF: /\b(Swiss|Switzerland|SNB)\b/i, AUD: /\b(Australia\w*|RBA)\b/i, CAD: /\b(Canad\w*|BoC)\b/i, NZD: /\b(New Zealand|RBNZ|Kiwi)\b/i };
    var lim = Date.parse(e.d) - 3 * 864e5, lim2 = Date.parse(e.d) + 5 * 864e5;
    return artList().filter(function (x) { var t = Date.parse(x.ts); if (t < lim || t > lim2) return false; var txt = (x.t + " " + (x.x || "")).toLowerCase(), n = kw.filter(function (w) { return txt.indexOf(w) >= 0; }).length; return n >= 2 || (n >= 1 && kw.length <= 2 && CTRY[e.c] && CTRY[e.c].test(x.t + " " + (x.x || ""))); }).slice(0, 4);
  }
  function evInlineSpec(e) {
    var sp = EV_SPEC.filter(function (x) { return x[0].test(e.t); })[0], pb = PB.filter(function (p) { return p[0].test(e.t); })[0], dir = pb ? pb[3] : (/Unemployment|Claims|Jobless/i.test(e.t) ? -1 : 1);
    var nxt = ((AUTO && AUTO.calendar && AUTO.calendar.events) || []).filter(function (x) { return x.c === e.c && x.t === e.t && Date.parse(x.d) > Date.parse(e.d); }).sort(function (a, b) { return Date.parse(a.d) - Date.parse(b.d); })[0];
    var note = (EV_NOTE.filter(function (x) { return x[0].test(e.t); })[0] || [])[1], how = (EV_HOW.filter(function (x) { return x[0].test(e.t); })[0] || [])[1];
    var row = function (k, v) { return v ? "<tr><th>" + k + "</th><td>" + v + "</td></tr>" : ""; };
    var H = evHist(e).filter(function (x) { return x.a !== null; }).reverse(), nd = 0; H.forEach(function (x) { [x.a, x.f, x.p].forEach(function (v) { if (v !== null && v !== undefined) { var m = String(v).match(/\.(\d+)/); if (m) nd = Math.max(nd, Math.min(2, m[1].length)); } }); });
    var dec = function (x) { return x === null || x === undefined ? "" : fmtN(x, nd); }, unit = (String(e.a || e.f || e.p || "").match(/[%KMBT]$/i) || [""])[0];
    var hist = '<table class="gtbl evhtbl evhmini"><thead><tr><th>Historique</th><th class="r">Réel</th><th class="r">Prévu</th><th class="r">Précédent</th></tr></thead><tbody>' + (H.length ? H.map(function (x, k) { var g = x.f !== null ? calGood(e, x.a, x.f) : 0; return '<tr' + (k >= 6 ? ' class="evmore" hidden' : "") + "><td>" + parseD(x.d).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" }) + '</td><td class="r num ' + (g > 0 ? "up" : g < 0 ? "down" : "") + '"><b>' + dec(x.a) + unit + '</b></td><td class="r num">' + (x.f !== null ? dec(x.f) + unit : "") + '</td><td class="r num">' + (x.p !== null ? dec(x.p) + unit : "") + "</td></tr>"; }).join("") : '<tr><td colspan="4">Pas encore d\'historique relevé.</td></tr>') + "</tbody></table>" + (H.length > 6 ? '<button type="button" class="chip" data-calmore="1">Plus (' + (H.length - 6) + ")</button>" : "");
    var rel = evRelated(e);
    var relH = rel.length ? '<h4>Articles liés</h4><ul class="flash">' + rel.map(artLi).join("") + "</ul>" : "";
    return '<div class="calx"><div class="calxh"><b>' + esc(e.c) + '</b> <span class="ffimp ' + esc(calImpOf(e)) + '"></span> <b>' + esc(frEvent(e.t).t) + '</b> <small>' + esc(e.t) + '</small></div><div class="calxg"><div><table class="evspec"><tbody>' +
      row("Source", sp ? sp[2] : "Institut statistique ou banque centrale du pays") + row("Ce que ça mesure", sp ? sp[1] : (pb ? pb[1] : "")) +
      row("Effet habituel", dir > 0 ? "Réel <b>supérieur</b> à la prévision = <b>bon</b> pour la devise" : "Réel <b>inférieur</b> à la prévision = <b>bon</b> pour la devise") +
      row("Fréquence", sp ? sp[3] : "") + row("Prochaine publication", nxt ? new Date(nxt.d).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) + (nxt.f ? " · prévu " + esc(String(nxt.f).replace(/(\d)\.(\d)/g, "$1,$2")) : "") : "") +
      row("Notes", note) + row("Sous-indices (dernier chiffre)", (function () { if (e.c !== "USD" || !/^ISM (Manufacturing|Services) PMI$/.test(e.t)) return ""; var SS = (AUTO && AUTO.ism && AUTO.ism.series) || {}, pre = /Manufacturing/.test(e.t) ? "manuf." : "serv.", lab = { commandes: "nouvelles commandes", prix: "prix payés", emploi: "emploi", activite: "activité" }; return Object.keys(lab).map(function (k) { var L = SS[pre + k]; if (!L || !L.length) return ""; var x = L[L.length - 1]; return lab[k] + " <b>" + fmtN(x.a, 1) + "</b>" + (x.p !== null && x.p !== undefined ? " (avant " + fmtN(x.p, 1) + ")" : ""); }).filter(Boolean).join(" · "); })()) + row("Pourquoi les traders s'y intéressent", sp ? sp[4] : (pb ? pb[2] : "")) + row("Méthode", how) +
      '</tbody></table></div><div>' + hist + "</div></div>" + relH + '<p class="calxf"><button type="button" class="chip" data-det="ev:' + AUTO.calendar.events.indexOf(e) + '">Analyse complète du chiffre ›</button> <button type="button" class="chip" data-calclose="1">Fermer</button></p></div>';
  }
  function evGraphSvg(e, range, mode) {
    var H = evHist(e).filter(function (x) { return x.a !== null; }), last = H.length ? Date.parse(H[H.length - 1].d) : 0;
    if (range !== "max") H = H.filter(function (x) { return Date.parse(x.d) >= last - range * 365.25 * 864e5; });
    if (H.length < 2) return '<p class="hint">Historique trop court pour un graphique (' + H.length + " publication" + (H.length > 1 ? "s" : "") + ").</p>";
    var base = /ISM|PMI/i.test(e.t) ? 50 : 0, vals = [base]; H.forEach(function (x) { vals.push(x.a); if (x.f !== null) vals.push(x.f); });
    var mx = Math.max.apply(null, vals), mn = Math.min.apply(null, vals), sp_ = (mx - mn) || 1; mx += sp_ * 0.06; mn -= sp_ * 0.06;
    var W = 640, Ht = 240, L = 8, R = 46, T = 10, B = 24, n = H.length, bw = (W - L - R) / n, y = function (v) { return T + (mx - v) / (mx - mn) * (Ht - T - B); }, yb = y(base);
    var g = "";
    for (var k = 0; k <= 4; k++) { var v = mn + (mx - mn) * k / 4, yy = y(v); g += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + yy.toFixed(1) + '" y2="' + yy.toFixed(1) + '" stroke="rgba(255,255,255,.07)"/><text x="' + (W - R + 4) + '" y="' + (yy + 3).toFixed(1) + '" font-size="10" fill="var(--muted)">' + fmtN(v, Math.abs(mx - mn) < 5 ? 1 : 0) + "</text>"; }
    g += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + yb.toFixed(1) + '" y2="' + yb.toFixed(1) + '" stroke="var(--muted)" stroke-dasharray="3 3"/>';
    if (mode === "line") g += '<polyline fill="none" stroke="#4da3ff" stroke-width="2" points="' + H.map(function (x, i) { return (L + i * bw + bw / 2).toFixed(1) + "," + y(x.a).toFixed(1); }).join(" ") + '"/>';
    H.forEach(function (x, i) {
      var X = L + i * bw, gd = x.f !== null ? calGood(e, x.a, x.f) : 0, c = gd > 0 ? "var(--up)" : gd < 0 ? "var(--down)" : "#4da3ff";
      if (mode !== "line") { var top = Math.min(y(x.a), yb), h = Math.max(1, Math.abs(y(x.a) - yb)); g += '<rect x="' + (X + bw * 0.12).toFixed(1) + '" y="' + top.toFixed(1) + '" width="' + Math.max(1, bw * 0.76).toFixed(1) + '" height="' + h.toFixed(1) + '" fill="' + c + '" opacity=".9"><title>' + longD(x.d) + " : réel " + fmtN(x.a, 2) + (x.f !== null ? ", prévu " + fmtN(x.f, 2) : "") + "</title></rect>"; }
      else g += '<circle cx="' + (X + bw / 2).toFixed(1) + '" cy="' + y(x.a).toFixed(1) + '" r="2.5" fill="' + c + '"><title>' + longD(x.d) + " : réel " + fmtN(x.a, 2) + "</title></circle>";
      if (x.f !== null) g += '<rect x="' + (X + bw / 2 - 2.5).toFixed(1) + '" y="' + (y(x.f) - 2.5).toFixed(1) + '" width="5" height="5" fill="#f28c28"><title>Prévu ' + fmtN(x.f, 2) + "</title></rect>";
      if (i % Math.ceil(n / 8) === 0 && n - 1 - i >= Math.ceil(n / 8) * 0.6 || i === n - 1) g += '<text x="' + (X + bw / 2).toFixed(1) + '" y="' + (Ht - 7) + '" font-size="10" text-anchor="middle" fill="var(--muted)">' + parseD(x.d).toLocaleDateString("fr-FR", { month: "short", year: "2-digit" }) + "</text>";
    });
    var lv = H[H.length - 1].a; g += '<text x="' + (W - R + 4) + '" y="' + (y(lv) + 3).toFixed(1) + '" font-size="11" font-weight="700" fill="#4da3ff">' + fmtN(lv, 1) + "</text>";
    return '<svg viewBox="0 0 ' + W + " " + Ht + '" class="evgraph" role="img" aria-label="Graphique de l\'indicateur">' + g + "</svg>";
  }
  function evInlineGraph(e, range, mode) {
    var H = evHist(e).filter(function (x) { return x.a !== null; }), span = H.length ? (Date.parse(H[H.length - 1].d) - Date.parse(H[0].d)) / (365.25 * 864e5) : 0;
    var rg = [[1, "1 an"], [2, "2 ans"], ["max", "Tout"]].filter(function (r) { return r[0] === "max" || span > r[0] - 1 + 0.2 || r[0] === 1; });
    return '<div class="calx"><div class="calxh"><b>' + esc(e.c) + '</b> <span class="ffimp ' + esc(calImpOf(e)) + '"></span> <b>' + esc(frEvent(e.t).t) + "</b>" + (H.length ? ' <small>' + parseD(H[0].d).toLocaleDateString("fr-FR", { month: "short", year: "numeric" }) + " – " + parseD(H[H.length - 1].d).toLocaleDateString("fr-FR", { month: "short", year: "numeric" }) + "</small>" : "") + "</div>" +
      evGraphSvg(e, range, mode) +
      '<div class="calxctl"><span class="seg" role="group" aria-label="Période">' + rg.map(function (r) { return '<button type="button" data-calrg="' + r[0] + '" aria-pressed="' + (String(range) === String(r[0])) + '">' + r[1] + "</button>"; }).join("") + '</span> <span class="seg" role="group" aria-label="Type de graphique"><button type="button" data-calmode="bar" aria-pressed="' + (mode !== "line") + '">Barres</button><button type="button" data-calmode="line" aria-pressed="' + (mode === "line") + '">Ligne</button></span>' +
      ' <small class="hint">Réel en barres (vert = meilleur que prévu, rouge = moins bon) · prévu en carré orange' + (/ISM|PMI/i.test(e.t) ? " · base 50" : "") + '</small></div><p class="calxf"><button type="button" class="chip" data-det="ev:' + AUTO.calendar.events.indexOf(e) + '">Analyse complète du chiffre ›</button> <button type="button" class="chip" data-calclose="1">Fermer</button></p></div>';
  }
  function calDayCell(tr) { var r = tr; while (r && !r.querySelector("td.calday")) r = r.previousElementSibling; return r ? r.querySelector("td.calday") : null; }
  function calXRemove(row) { var dc = calDayCell(row); if (dc && dc.rowSpan > 1) dc.rowSpan--; row.remove(); }
  document.addEventListener("click", function (ev) {
    var b = ev.target.closest && ev.target.closest("[data-calx],[data-calrg],[data-calmode],[data-calclose],[data-calmore]"); if (!b || !b.closest("#calTbl")) return;
    ev.stopPropagation();
    if (b.dataset.calmore) { [].forEach.call(b.parentNode.querySelectorAll(".evmore"), function (r) { r.hidden = false; }); b.remove(); return; }
    var ex = b.closest("tr.calxrow");
    if (b.dataset.calclose) { var prev = ex && ex.previousElementSibling; if (ex) calXRemove(ex); if (prev) [].forEach.call(prev.querySelectorAll("[data-calx]"), function (x) { x.setAttribute("aria-expanded", "false"); }); return; }
    if (b.dataset.calrg || b.dataset.calmode) { var e0 = AUTO.calendar.events[+ex.dataset.ev]; if (b.dataset.calrg) ex.dataset.rg = b.dataset.calrg; if (b.dataset.calmode) ex.dataset.mode = b.dataset.calmode; ex.firstChild.innerHTML = evInlineGraph(e0, ex.dataset.rg === "max" ? "max" : +ex.dataset.rg, ex.dataset.mode); return; }
    var kind = b.dataset.calx.split(":")[0], id = +b.dataset.calx.split(":")[1], tr = b.closest("tr"), e = AUTO.calendar.events[id]; if (!e) return;
    var nx = tr.nextElementSibling, open = nx && nx.classList.contains("calxrow") ? nx : null;
    [].forEach.call(tr.querySelectorAll("[data-calx]"), function (x) { x.setAttribute("aria-expanded", "false"); });
    if (open) { var same = open.dataset.kind === kind; calXRemove(open); if (same) return; }
    var row = document.createElement("tr"); row.className = "calxrow"; row.dataset.kind = kind; row.dataset.ev = id; row.dataset.rg = "max"; row.dataset.mode = "bar";
    var dc = calDayCell(tr); if (dc) dc.rowSpan++;
    var td = document.createElement("td"); td.colSpan = 8; td.innerHTML = kind === "spec" ? evInlineSpec(e) : evInlineGraph(e, "max", "bar"); row.appendChild(td);
    tr.parentNode.insertBefore(row, tr.nextSibling); b.setAttribute("aria-expanded", "true");
  }, true);
  /* Historique d'un indicateur du calendrier (8 nov. 2026) : séries TradingView du robot (États-Unis : ism.series, autres : eu_guide.tv) + calendrier */
  var EV_CC = { EUR: "EU", GBP: "GB", JPY: "JP", CHF: "CH", AUD: "AU", CAD: "CA", NZD: "NZ" };
  function evHist(e) {
    var out = {}, add = function (x) { if (!x || !x.d) return; var a = numOf(x.a), f = numOf(x.f); var k = String(x.d).slice(0, 10); if (a === null && f === null) return; out[k] = { d: k, a: a, f: f, p: numOf(x.p) }; };
    var tt = String(e.t).replace(/^\[([A-Z]{2})\]\s*/, ""), cc = (String(e.t).match(/^\[([A-Z]{2})\]/) || [])[1] || EV_CC[e.c];
    if (e.c === "USD") { var SS = (AUTO && AUTO.ism && AUTO.ism.series) || {}; Object.keys(SS).forEach(function (k) { (SS[k] || []).forEach(function (x) { if (k === "tv." + tt || x.t === tt) add(x); }); }); }
    else if (cc) (((AUTO && AUTO.eu_guide && AUTO.eu_guide.tv) || {})[cc + "|" + tt] || []).forEach(add);
    ((AUTO && AUTO.calendar && AUTO.calendar.events) || []).forEach(function (x) { if (x.c === e.c && x.t === e.t) add(x); });
    return Object.keys(out).sort().map(function (k) { return out[k]; });
  }
  function evDataAnalysis(e) {
    var H = evHist(e), av = numOf(e.a), fv = numOf(e.f), pv = numOf(e.p), unit = (String(e.a || e.f || e.p || "").match(/[%KMBT]$/i) || [""])[0];
    var u = unit === "%" ? " pt" : unit ? " " + unit : "", nd = Math.max.apply(null, [e.a, e.f, e.p].map(function (x) { var m = String(x || "").match(/[.,](\d+)/); return m ? Math.min(3, m[1].length) : 0; }).concat([0]));
    var dec = function (x, d) { return x === null || x === undefined ? "–" : fmt(x, d === undefined ? nd : d); };
    var pb = PB.filter(function (p) { return p[0].test(e.t); })[0], dir = pb ? pb[3] : (/Unemployment|Claims|Jobless/i.test(e.t) ? -1 : 1), isUSD = e.c === "USD";
    var done = H.filter(function (x) { return x.a !== null && x.d < String(e.d).slice(0, 10); });
    var sur = H.filter(function (x) { return x.a !== null && x.f !== null && x.d < String(e.d).slice(0, 10); }).map(function (x) { return x.a - x.f; });
    var sd = sur.length >= 5 ? Math.sqrt(sur.reduce(function (a, x) { return a + x * x; }, 0) / sur.length) : null;
    var L = [];
    if (av === null) {
      if (sd) L.push("Sur les " + sur.length + " dernières publications, l'écart habituel entre le chiffre et la prévision est d'environ <b>± " + dec(sd) + u + "</b> : au-delà, c'est une vraie surprise.");
      if (done.length >= 3) { var l3 = done.slice(-3).map(function (x) { return x.a; }); L.push("Les 3 derniers chiffres : " + l3.map(function (x) { return dec(x) + unit; }).join(" → ") + (l3[2] > l3[0] ? " (tendance en hausse)." : l3[2] < l3[0] ? " (tendance en baisse)." : " (stable).")); }
      return L.length ? '<h3>Avant la publication</h3><ul class="advice" style="padding-top:0">' + L.map(function (x) { return "<li>" + x + "</li>"; }).join("") + "</ul>" : "";
    }
    var g = fv !== null ? calGood(e, av, fv) : 0, s = fv !== null ? av - fv : null, z = s !== null && sd ? Math.abs(s) / sd : null;
    var force = z === null ? (s === null ? "" : Math.abs(s) <= Math.abs(fv) * 0.01 ? "conforme" : "") : z < 0.5 ? "conforme" : z < 1 ? "légère" : z < 2 ? "nette" : "forte";
    var verdict = s === null ? "Pas de prévision publiée : on compare au chiffre précédent." : force === "conforme" ? "Chiffre <b>conforme à la prévision</b> (écart " + (s >= 0 ? "+" : "−") + dec(Math.abs(s)) + u + ")." : "Surprise <b>" + (force || "") + " " + (g > 0 ? "favorable" : "défavorable") + " pour " + esc(e.c) + "</b> : " + dec(av) + unit + " contre " + dec(fv) + unit + " prévu (écart " + (s >= 0 ? "+" : "−") + dec(Math.abs(s)) + u + (z !== null ? ", soit " + fmt(z, 1) + " fois l'écart habituel" : "") + ").";
    L.push(verdict);
    if (pv !== null) L.push("Par rapport à la fois précédente (" + dec(pv) + unit + ") : " + (av > pv ? "en <b>hausse</b>" : av < pv ? "en <b>baisse</b>" : "<b>stable</b>") + (av !== pv ? " de " + dec(Math.abs(av - pv)) + u : "") + ".");
    var pa = numOf(e._prevA); if (pa !== null && pv !== null && Math.abs(pa - pv) > 1e-9) { var gr = calGood(e, pv, pa); L.push("Le chiffre précédent a été <b>révisé</b> de " + dec(pa) + unit + " à " + dec(pv) + unit + " (" + (gr > 0 ? "révision favorable" : "révision défavorable") + ") : à ajouter à la lecture."); }
    if (done.length >= 6) { var vals = done.slice(-12).map(function (x) { return x.a; }), mx = Math.max.apply(null, vals), mn = Math.min.apply(null, vals); L.push("Sur les " + vals.length + " publications d'avant : plus haut " + dec(mx) + unit + ", plus bas " + dec(mn) + unit + (av > mx ? " : ce chiffre est un <b>nouveau plus haut</b>." : av < mn ? " : ce chiffre est un <b>nouveau plus bas</b>." : ".")); }
    if (g !== 0 && force !== "conforme") L.push("Effet attendu : " + esc(e.c) + " plutôt " + (g > 0 ? "<b>en hausse</b>" : "<b>en baisse</b>") + (isUSD ? " ; or plutôt " + (g > 0 ? "<b>sous pression</b> (dollar et taux plus hauts)" : "<b>soutenu</b> (dollar et taux plus bas)") : "") + ".");
    if (isUSD && state.gold && g !== 0 && force !== "conforme") { var dk = new Date(e.d).toISOString().slice(0, 10), gk = state.gold.filter(function (k) { return new Date(k.t).toISOString().slice(0, 10) === dk; })[0]; if (gk) { var r = (gk.c / gk.o - 1) * 100, exp = g > 0 ? -1 : 1; L.push("Le marché a-t-il suivi ? Or " + pct(r) + " ce jour-là : " + ((r > 0 ? 1 : -1) === exp ? "<b>oui</b>, dans le sens attendu." : "<b>non</b> : un autre facteur a dominé (autres nouvelles, positionnement, géopolitique).")); } }
    return '<h3>Analyse du chiffre publié</h3><ul class="advice" style="padding-top:0">' + L.map(function (x) { return "<li>" + x + "</li>"; }).join("") + "</ul>";
  }
  function evAnalysis(e) {
    var pb = PB.filter(function (p) { return p[0].test(e.t); })[0] || [null, "Publication", "Comparez le chiffre publié à la prévision : c'est l'écart (la surprise) qui fait bouger le marché, pas le niveau.", 1];
    var t = new Date(e.d), past = t.getTime() < Date.now(), fv = numOf(e.f), pv = numOf(e.p), av = numOf(e.a), dir = pb[3];
    var cur = e.c, isUSD = cur === "USD";
    var up = cur + (dir > 0 ? " plutôt en hausse" : " plutôt en baisse"), dn = cur + (dir > 0 ? " plutôt en baisse" : " plutôt en hausse");
    var gold = isUSD ? [dir > 0 ? "or plutôt en baisse (taux et dollar plus hauts)" : "or plutôt en hausse", dir > 0 ? "or plutôt en hausse" : "or plutôt en baisse"] : ["", ""];
    var dec = function (x) { return esc(String(x || "").replace(/(\d)\.(\d)/g, "$1,$2")); };
    var extra = '<h3>Chiffres</h3><div class="stats"><div class="stat"><small>Prévu</small><b>' + (dec(e.f) || "–") + '</b></div><div class="stat"><small>Précédent</small><b>' + (dec(e.p) || "–") + '</b></div><div class="stat"><small>Réel</small><b>' + (dec(e.a) || (past ? "voir la source" : "à venir")) + '</b></div><div class="stat"><small>Impact attendu</small><b>' + ({ High: "fort", Medium: "moyen", Low: "faible", Holiday: "férié" }[e.i] || esc(e.i)) + "</b></div></div>";
    extra += evDataAnalysis(e);
    if (fv !== null && pv !== null) extra += '<p class="hint" style="max-width:none;margin-top:8px">Le consensus attend ' + (fv > pv ? "une <b>hausse</b>" : fv < pv ? "une <b>baisse</b>" : "un chiffre <b>stable</b>") + " par rapport au précédent (" + dec(e.p) + " → " + dec(e.f) + ").</p>";
    /* Historique officiel et taille d'une vraie surprise */
    var C = AUTO && AUTO.cycle_src, hist = null, unit = "", note_ = "";
    if (isUSD && C) {
      if (/Non-Farm|Employment Change/i.test(e.t) && C.nfp) { hist = mDiff(C.nfp); unit = " k"; }
      else if (/Unemployment Rate/i.test(e.t) && C.unemp) { hist = C.unemp; unit = " %"; }
      else if (/CPI/i.test(e.t) && C.cpi) { var src = /Core/i.test(e.t) ? C.core : C.cpi; hist = mPct(src, /y\/y/i.test(e.t) ? 12 : 1); unit = " %"; }
      if (hist && hist.length > 6) {
        var ch = []; for (var q = 1; q < hist.length; q++) ch.push(hist[q][1] - hist[q - 1][1]);
        var m = mean(ch), sd = Math.sqrt(ch.reduce(function (a, x) { return a + Math.pow(x - m, 2); }, 0) / (ch.length - 1));
        note_ = "Sur " + ch.length + " mois, ce chiffre varie d'un mois sur l'autre d'environ <b>± " + fmt(sd, unit === " k" ? 0 : 2) + unit + "</b> (écart-type) : un écart à la prévision plus grand que cela est une <b>vraie surprise</b>, qui fait bouger le marché.";
      }
    }
    /* Réaction du marché le jour J (fixings BCE et bougie de l'or) */
    var react = "";
    if (past) {
      var day = iso(t), ds = dates(), idxD = ds.indexOf(day);
      var pair = isUSD ? pairOf("EURUSD") : (pairOf(cur + "USD") || pairOf("USD" + cur));
      if (pair && idxD > 0) {
        var s = series(pair), r1 = (s[idxD].v / s[idxD - 1].v - 1) * 100, rs = []; for (var z = Math.max(1, idxD - 21); z < idxD; z++) rs.push(Math.abs(s[z].v / s[z - 1].v - 1) * 100);
        react += "<li>" + pair.n + " : <b class=\"" + cls(r1) + "\">" + pct(r1) + "</b> ce jour-là (mouvement moyen : " + fmt(mean(rs), 2) + " %, soit " + fmt(Math.abs(r1) / (mean(rs) || 1), 1) + " fois la normale).</li>";
      }
      if (isUSD && state.gold) {
        var gk = state.gold.filter(function (k) { return new Date(k.t).toISOString().slice(0, 10) === t.toISOString().slice(0, 10); })[0];
        if (gk) react += "<li>" + (state.goldRobot ? "Or (contrat à terme)" : "Or (PAXG)") + " : <b class=\"" + cls(gk.c - gk.o) + "\">" + pct((gk.c / gk.o - 1) * 100) + "</b> sur la journée.</li>";
      }
      react = react ? '<h3>Réaction du marché ce jour-là</h3><ul class="advice" style="padding-top:0">' + react + '</ul><p class="hint" style="max-width:none">Cours de clôture quotidiens : d\'autres nouvelles du même jour peuvent aussi jouer.</p>' : "";
    }
    var rst = reactStats(cur, react_type(e.t));
    if (rst) extra += '<h3>Les fois précédentes (' + rst.n + ')</h3><p>Une heure après, en moyenne : ' + RA.map(function (a) { return rst[a[0]] && rst[a[0]].n ? a[1] + " " + mv(rst[a[0]].avg1, a[0]) + " (± " + (a[0] === "us10" ? fmt(rst[a[0]].abs1, 1) + " pb" : fmt(rst[a[0]].abs1, 2) + " %") + ")" : ""; }).filter(Boolean).join(" · ") + '. <span class="more" style="cursor:pointer" data-det="rx:' + cur + "|" + react_type(e.t) + '">Voir chaque fois ›</span></p>';
    var kOf = function (k) { k = String(k).split("|")[1] || ""; return k === "nfp" ? /Non ?Farm|Employment Change/i : k === "unemp" ? /Unemployment Rate/i : k === "core" ? /Core/i : k === "cpi" ? /^(?!.*Core).*(CPI|Inflation Rate)/i : /^$/; };
    var rr = SURP && SURP.results ? SURP.results.filter(function (x) { return x.c === cur && x.d === iso(t) && kOf(x.k).test(e.t); })[0] : null;
    if (rr) extra += '<p class="hint" style="max-width:none">Registre des surprises : réel ' + fmt(rr.a, 2) + rr.u + " contre " + fmt(rr.f, 2) + rr.u + ' prévu, <b class="' + (rr.good ? "up" : "down") + '">surprise ' + (rr.s >= 0 ? "+" : "−") + fmt(Math.abs(rr.s), 2) + rr.u + "</b>.</p>";
    return openDetail({ t: frEvent(e.t).t + " · " + cur, val: t.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }) + " " + t.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }), sub: pb[1] + " · titre original : " + esc(e.t),
      chart: hist && hist.length > 3 ? hist.slice(-24).map(function (p) { return [MOIS[parseInt(String(p[0]).slice(5, 7), 10) - 1] + " " + String(p[0]).slice(2, 4), p[1]]; }) : (function () { var H = evHist(e).filter(function (x) { return x.a !== null; }); return H.length > 3 ? H.slice(-24).map(function (x) { return [x.d, x.a]; }) : null; })(), zero: hist && /Non-Farm|Employment Change/i.test(e.t), extra: extra + (note_ ? '<h3>Taille d\'une vraie surprise</h3><p>' + note_ + "</p>" : "") + react +
        '<h3>Scénarios</h3><div class="tbl"><table><thead><tr><th>Si le chiffre est…</th><th>Réaction habituelle</th></tr></thead><tbody><tr><td><b>au-dessus</b> de la prévision</td><td>' + up + (gold[0] ? " ; " + gold[0] : "") + (isUSD && dir > 0 ? " ; taux à 2 ans en hausse" : "") + "</td></tr><tr><td><b>en dessous</b> de la prévision</td><td>" + dn + (gold[1] ? " ; " + gold[1] : "") + (isUSD && dir > 0 ? " ; taux à 2 ans en baisse" : "") + "</td></tr><tr><td><b>proche</b> de la prévision</td><td>réaction limitée ; le marché regarde les détails et les révisions</td></tr></tbody></table></div>",
      now: pb[2], how: "Méthode des desks : 1) connaître la prévision et la fourchette des économistes avant ; 2) mesurer l'écart au moment de la publication ; 3) lire les détails (sous-jacent, révisions) ; 4) vérifier si le marché confirme (taux à 2 ans, dollar) avant d'agir. Réduisez la taille des positions juste avant les publications à fort impact.", src: "https://www.forexfactory.com/calendar", srcTxt: "calendrier Forex Factory, chiffres officiels BLS" });
  }


  /* ---------- Mouvement : chiffres qui défilent, onde au toucher, reflet, inclinaison ---------- */
  var CALM = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  function countUp(root) {
    if (CALM || !root) return;
    Array.prototype.forEach.call(root.querySelectorAll(".tile b, .stat b, .tilecard .big, .dval"), function (el) {
      if (el.children.length || el.__cu || /\d\s*[–-]\s*\d/.test(el.textContent)) return; /* pas d'animation sur les fourchettes (ex. 3,75–4,00 %) */
      var txt = el.textContent, m = /-?\d{1,3}(?:[\s  ]\d{3})+(?:,\d+)?|-?\d+(?:,\d+)?/.exec(txt); if (!m) return;
      var raw = m[0], sep = /[\s  ]/.test(raw), dec = (raw.split(",")[1] || "").length;
      var target = parseFloat(raw.replace(/[\s  ]/g, "").replace(",", ".")); if (!isFinite(target) || target === 0) return;
      var pre = txt.slice(0, m.index), post = txt.slice(m.index + raw.length), t0 = null, dur = 750, mine = null;
      var f = function (v) { var p_ = Math.abs(v).toFixed(dec).split("."), ip = p_[0]; if (sep) ip = ip.replace(/\B(?=(\d{3})+(?!\d))/g, " "); return (v < 0 ? "-" : "") + ip + (dec ? "," + p_[1] : ""); };
      el.__cu = 1;
      var step = function (ts) {
        if (mine !== null && el.textContent !== mine) { el.__cu = 0; return; } /* contenu remplacé entre-temps : on s'arrête */
        if (t0 === null) t0 = ts; var k = Math.min(1, (ts - t0) / dur), e = 1 - Math.pow(1 - k, 3);
        el.textContent = mine = k < 1 ? pre + f(target * e) + post : txt;
        if (k < 1) requestAnimationFrame(step); else el.__cu = 0;
      };
      requestAnimationFrame(step);
    });
  }
  function initMotion() {
    if (CALM) return;
    /* Onde dorée à l'appui */
    document.addEventListener("pointerdown", function (e) {
      var el = e.target.closest && e.target.closest("button, .tilecard, .bnav a, .bhead a, .tile[data-det], .stat"); if (!el) return;
      var cs = getComputedStyle(el); if (cs.position === "static") el.style.position = "relative"; if (cs.overflow === "visible") el.style.overflow = "hidden";
      var r = el.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2.2, sp = document.createElement("span");
      sp.className = "rip"; sp.style.width = sp.style.height = d + "px"; sp.style.left = (e.clientX - r.left - d / 2) + "px"; sp.style.top = (e.clientY - r.top - d / 2) + "px";
      el.appendChild(sp); setTimeout(function () { if (sp.parentNode) sp.parentNode.removeChild(sp); }, 600);
    }, { passive: true });
    /* Reflet qui suit la souris ou le doigt, et inclinaison des tuiles de l'accueil */
    var raf = 0, last = null;
    document.addEventListener("pointermove", function (e) {
      last = e; if (raf) return;
      raf = requestAnimationFrame(function () {
        raf = 0; var ev = last, t = ev.target.closest && ev.target.closest(".pcard, .tile, .stat, .tilecard"); if (!t) return;
        var r = t.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top;
        t.style.setProperty("--mx", x + "px"); t.style.setProperty("--my", y + "px");
        if (t.classList.contains("tilecard") && ev.pointerType === "mouse") { t.classList.add("tilt"); t.style.transform = "perspective(700px) translateY(-3px) rotateX(" + ((0.5 - y / r.height) * 7).toFixed(2) + "deg) rotateY(" + ((x / r.width - 0.5) * 9).toFixed(2) + "deg)"; }
      });
    }, { passive: true });
    document.addEventListener("pointerout", function (e) {
      var t = e.target.closest && e.target.closest(".tilecard, .pcard, .tile, .stat"); if (!t || (e.relatedTarget && t.contains(e.relatedTarget))) return;
      t.style.removeProperty("--mx"); t.style.removeProperty("--my"); if (t.classList.contains("tilecard")) { t.classList.remove("tilt"); t.style.transform = ""; }
    });
    /* Les résultats des calculateurs « rebondissent » quand on modifie une case */
    document.addEventListener("input", function (e) {
      var box = e.target.closest && e.target.closest(".calc"); if (!box) return;
      var out = box.querySelector(".out"); if (!out) return;
      out.classList.remove("bump"); void out.offsetWidth; out.classList.add("bump");
    });
    /* Apparition douce des panneaux plus bas dans la page, au défilement */
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (es) { es.forEach(function (x) { if (x.isIntersecting) { x.target.classList.add("inview"); countUp(x.target); io.unobserve(x.target); } }); }, { rootMargin: "0px 0px -8% 0px" });
      var watch = function () { Array.prototype.forEach.call(document.querySelectorAll(".branch.on > .panel"), function (p) { if (p.getBoundingClientRect().top > innerHeight) { p.classList.remove("inview"); io.observe(p); } }); };
      window.addEventListener("hashchange", function () { setTimeout(watch, 150); }); setTimeout(watch, 600);
    }
  }

  /* =====================================================================
     CE MATIN (résumé de la veille) ET MÉMOIRE DES RÉACTIONS DU MARCHÉ (31 oct. 2026)
     ===================================================================== */
  var KIN = "Africa/Kinshasa", SCORE_OR = null, REACT = null;
  var KIN_FMT = null; /* formateur réutilisé : toLocaleDateString recréait un formateur à chaque appel (lent sur téléphone) */
  function kinDay(d) { if (!KIN_FMT) { try { KIN_FMT = new Intl.DateTimeFormat("en-CA", { timeZone: KIN, year: "numeric", month: "2-digit", day: "2-digit" }); } catch (e) { return (d || new Date()).toLocaleDateString("en-CA", { timeZone: KIN }); } } return KIN_FMT.format(d || new Date()); }
  function kinTime(d) { return d.toLocaleTimeString("fr-FR", { timeZone: KIN, hour: "2-digit", minute: "2-digit" }); }
  var DL = { gold: ["Or", 2, ""], silver: ["Argent", 2, ""], nq: ["Nasdaq 100", 0, ""], es: ["S&P 500", 0, ""], dxy: ["Dollar (DXY)", 2, ""], us10: ["Taux US 10 ans", 2, " %"],
    eur: ["EUR/USD", 4, ""], gbp: ["GBP/USD", 4, ""], jpy: ["USD/JPY", 2, ""], oil: ["Pétrole WTI", 2, " $"], vix: ["VIX", 1, ""], btc: ["Bitcoin", 0, " $"] };
  /* Dernière séance terminée : on écarte une bougie datée d'aujourd'hui (séance en cours) */
  function dSeries(k) {
    var x = AUTO && AUTO.daily && AUTO.daily[k]; if (!x || !x.c || x.c.length < 22) return null;
    var c = x.c.slice(), today = kinDay();
    var live = x.live; if (c[c.length - 1][0] >= today) { live = live || c[c.length - 1][1]; c.pop(); }
    var last = c[c.length - 1], prev = c[c.length - 2], m20 = mean(c.slice(-20).map(function (p) { return p[1]; })), m20b = mean(c.slice(-25, -5).map(function (p) { return p[1]; }));
    return { c: c, last: last, prev: prev, live: live, m20: m20, m20b: m20b, isRate: k === "us10" || k === "vix" };
  }
  /* VIX le plus récent : clôture Yahoo si plus récente que la série CBOE du robot */
  function vixNow() { var a = fred("VIXCLS"), d = dSeries("vix"); if (d && (!a || d.last[0] > String(a.asof).slice(0, 10))) return { v: d.last[1], asof: d.last[0] }; return a; }
  function trendSig(k, name) {
    var s = dSeries(k); if (!s) return null;
    var up = s.last[1] > s.m20 * 1.002 && s.m20 >= s.m20b, dn = s.last[1] < s.m20 * 0.998 && s.m20 <= s.m20b;
    return { n: "Tendance", s: up ? 1 : dn ? -1 : 0, v: (name || DL[k][0]) + (up ? " au-dessus de sa moyenne 20 j, qui monte" : dn ? " sous sa moyenne 20 j, qui baisse" : " sans tendance nette (autour de sa moyenne 20 j)") };
  }
  function cotSig(k, invert) {
    var g = AUTO && AUTO.cot && AUTO.cot[k]; if (!g || !g.hist || g.hist.length < 5) return null;
    var h = g.hist, c4 = h[h.length - 1] - h[h.length - 5], th = Math.max(Math.abs(h[h.length - 1]) * 0.05, 2000), s = c4 > th ? 1 : c4 < -th ? -1 : 0;
    return { n: "Fonds (COT)", s: invert ? -s : s, v: "fonds " + (c4 > 0 ? "acheteurs" : "vendeurs") + " de " + COTN[k] + " sur 4 semaines (" + (c4 >= 0 ? "+" : "−") + Math.abs(c4).toLocaleString("fr-FR") + " contrats)" };
  }
  function retailSig(p) {
    var r = AUTO && AUTO.retail && AUTO.retail.s && AUTO.retail.s[p]; if (!r) return null;
    return { n: "Particuliers", s: r.long >= 65 ? -1 : r.short >= 65 ? 1 : 0, v: Math.round(r.long) + " % des particuliers acheteurs" + (r.long >= 65 || r.short >= 65 ? " : extrême, lecture à contre-courant" : " : pas d'extrême") };
  }
  function spreadSig() {
    var C = AUTO && AUTO.curves; if (!C || !C.us || !C.eu || !C.us.hist2 || !C.eu.hist2) return null;
    var eu = {}; C.eu.hist2.forEach(function (p) { eu[p[0]] = p[1]; });
    var sp = C.us.hist2.filter(function (p) { return eu[p[0]] !== undefined; }).map(function (p) { return p[1] - eu[p[0]]; });
    if (sp.length < 22) return null;
    var d = sp[sp.length - 1] - sp[sp.length - 21];
    return { n: "Écart de taux 2 ans", s: d < -0.05 ? 1 : d > 0.05 ? -1 : 0, v: "écart US − zone euro " + fmt(sp[sp.length - 1], 2) + " pt, " + (d >= 0 ? "+" : "−") + fmt(Math.abs(d), 2) + " pt en 1 mois" + (d < -0.05 ? " : l'avantage du dollar se réduit" : d > 0.05 ? " : l'avantage du dollar grandit" : "") };
  }
  function biasFor() {
    var B = [], vix = vixNow(), ry = chgN("DFII10", 20), u10 = chgN("DGS10", 20);
    var push = function (id, name, sigs, extra) { sigs = sigs.filter(Boolean); B.push({ id: id, n: name, sig: sigs, extra: extra }); };
    push("gold", "Or", [SCORE_OR && SCORE_OR.n ? { n: "Tableau à 6 piliers", s: SCORE_OR.tot >= 2 ? 1 : SCORE_OR.tot <= -2 ? -1 : 0, v: "bilan " + (SCORE_OR.tot > 0 ? "+" : SCORE_OR.tot < 0 ? "−" : "") + Math.abs(SCORE_OR.tot) + " sur " + SCORE_OR.n + " piliers (taux réels, Fed, dollar, flux, risque, positionnement)" } : null, trendSig("gold"), retailSig("XAUUSD")]);
    push("eur", "EUR/USD", [spreadSig(), trendSig("eur"), cotSig("EUR"), retailSig("EURUSD")]);
    push("gbp", "GBP/USD", [trendSig("gbp"), cotSig("GBP"), retailSig("GBPUSD")]);
    push("jpy", "USD/JPY", [trendSig("jpy"), u10 ? { n: "Taux US 10 ans", s: u10.d > 0.1 ? 1 : u10.d < -0.1 ? -1 : 0, v: (u10.d >= 0 ? "+" : "−") + fmt(Math.abs(u10.d), 2) + " pt en 20 séances (des taux US plus hauts soutiennent l'USD/JPY)" } : null, cotSig("JPY", true),
      vix ? { n: "Refuge", s: vix.v > 22 ? -1 : 0, v: "VIX " + fmt(vix.v, 1) + (vix.v > 22 ? " : stress, le yen est recherché" : " : pas de stress marqué") } : null, retailSig("USDJPY")]);
    push("nq", "Nasdaq 100", [trendSig("nq"), vix ? { n: "Volatilité", s: vix.v < 18 ? 1 : vix.v > 25 ? -1 : 0, v: "VIX " + fmt(vix.v, 1) + (vix.v < 18 ? " : marché calme" : vix.v > 25 ? " : marché nerveux" : " : intermédiaire") } : null,
      ry ? { n: "Taux réels", s: ry.d < -0.1 ? 1 : ry.d > 0.1 ? -1 : 0, v: "taux réel 10 ans " + (ry.d >= 0 ? "+" : "−") + fmt(Math.abs(ry.d), 2) + " pt en 20 séances (en baisse = favorable à la tech)" } : null]);
    B.forEach(function (b) { b.tot = b.sig.reduce(function (a, x) { return a + x.s; }, 0); b.verd = b.sig.length < 2 ? "–" : b.tot >= 2 ? "HAUSSIER" : b.tot <= -2 ? "BAISSIER" : b.tot === 1 ? "LÉGÈREMENT HAUSSIER" : b.tot === -1 ? "LÉGÈREMENT BAISSIER" : "NEUTRE"; });
    return B;
  }
  function renderMatin() {
    if (!$("mtYday")) return;
    var now = new Date();
    $("mtTitle").textContent = "Ce matin · " + now.toLocaleDateString("fr-FR", { timeZone: KIN, weekday: "long", day: "numeric", month: "long" });
    var gen = AUTO && AUTO.generated;
    $("mtMeta").innerHTML = gen ? "robot " + kinTime(new Date(gen)) + " " + badge((Date.now() - Date.parse(gen)) / 36e5 < 2 ? "ok" : "old") : "robot : en attente";
    /* Hier */
    var keys = ["gold", "silver", "nq", "es", "dxy", "us10", "eur", "gbp", "jpy", "oil", "vix", "btc"], rows = [], movers = [], lastD = "";
    var LMAP = { gold: "@GC.1", silver: "@SI.1", nq: "@ND.1", es: "@SP.1", dxy: ".DXY", us10: "US10Y", eur: "EUR=", gbp: "GBP=", jpy: "JPY=", oil: "@CL.1", vix: ".VIX", btc: "BTC.CM=" }, nLive = 0;
    keys.forEach(function (k) {
      var s = dSeries(k); if (!s) return; var L = DL[k];
      var lq = typeof LIVE !== "undefined" && LIVE.q[LMAP[k]]; /* cotation CNBC relue toutes les 60 s : plus récente que le robot */
      if (lq && (k === "btc" ? lq.t && Date.now() - lq.t < 20 * 60 * 1000 : liveFresh(lq))) { s.live = lq.v; nLive++; }
      var ch = s.isRate ? s.last[1] - s.prev[1] : (s.last[1] / s.prev[1] - 1) * 100, nt = s.live ? (s.isRate ? s.live - s.last[1] : (s.live / s.last[1] - 1) * 100) : null;
      var f = function (v) { return v === null ? "–" : s.isRate ? '<span class="' + cls(k === "vix" ? -v : v) + '">' + (v >= 0 ? "+" : "−") + (k === "us10" ? Math.round(Math.abs(v) * 100) + " pb" : fmt(Math.abs(v), 1) + " pt") + "</span>" : '<span class="' + cls(v) + '">' + pct(v) + "</span>"; };
      if (k !== "btc") lastD = s.last[0] > lastD ? s.last[0] : lastD; /* le bitcoin cote le week-end : il ne fixe pas la date de la séance */
      if (!s.isRate) movers.push([L[0], ch]);
      rows.push("<tr><td><b>" + L[0] + '</b></td><td class="r num">' + fmtN(s.last[1], L[1]) + L[2] + '</td><td class="r num">' + f(ch) + '</td><td class="r num col-core">' + f(nt) + "</td></tr>");
    });
    $("mtYday").innerHTML = rows.length ? '<thead><tr><th>Actif</th><th class="r">Clôture</th><th class="r">Séance</th><th class="r col-core">' + (nLive ? "Maintenant" : "Depuis") + '</th></tr></thead><tbody>' + rows.join("") + "</tbody>" : '<tbody><tr><td>Clôtures pas encore publiées par le robot (prochain passage dans moins de 30 min).</td></tr></tbody>';
    $("mtYmeta").innerHTML = lastD ? "séance du " + longD(lastD) + " " + badge(ageDays(lastD) <= 4 ? "ok" : "old") + " · dernière colonne : variation depuis cette clôture" + (nLive ? ", cotations en direct (CNBC, 60 s)" : ", dernier passage du robot") : "";
    /* Aujourd'hui */
    var today = kinDay(), cal = (AUTO && AUTO.calendar && AUTO.calendar.events) || [];
    var td = cal.map(function (e, i) { return [e, i]; }).filter(function (x) { var d = new Date(x[0].d); return !isNaN(d) && kinDay(d) === today && (x[0].i === "High" || x[0].i === "Medium"); });
    $("mtToday").innerHTML = td.length ? '<thead><tr><th>Heure</th><th>Dev.</th><th>Publication</th><th class="r col-core">D\'habitude (or, 1 h)</th></tr></thead><tbody>' + td.map(function (x) {
      var e = x[0], st = reactStats(e.c, react_type(e.t)), past = Date.parse(e.d) < Date.now();
      return '<tr data-det="ev:' + x[1] + '"' + (past ? ' class="past"' : "") + '><td class="num">' + kinTime(new Date(e.d)) + '</td><td><span class="imp ' + esc(e.i) + '"></span>' + esc(e.c) + '</td><td style="white-space:normal">' + esc(frEvent(e.t).t) + ' <span class="more">›</span></td><td class="r num col-core">' + (st && st.gold.abs1 !== null ? "± " + fmt(st.gold.abs1, 2) + " % <small>(" + st.n + ")</small>" : "–") + "</td></tr>";
    }).join("") + "</tbody>" : '<tbody><tr><td>' + (cal.length ? "Aucune publication à impact moyen ou fort aujourd'hui." : "Calendrier pas encore publié par le robot.") + "</td></tr></tbody>";
    var nxt = cal.filter(function (e) { return e.i === "High" && Date.parse(e.d) > Date.now(); })[0];
    $("mtTmeta").innerHTML = td.length + " publication(s) · cliquez pour l'analyse détaillée";
    /* Biais */
    var B = biasFor();
    $("mtBias").innerHTML = B.map(function (b) {
      var c = b.tot >= 2 ? "p" : b.tot <= -2 ? "n" : b.tot > 0 ? "p1" : b.tot < 0 ? "n1" : "z";
      return '<details class="bia ' + c + '"><summary><b>' + b.n + '</b><span class="vd">' + b.verd + '</span><span class="bsc">' + (b.sig.length ? (b.tot > 0 ? "+" : b.tot < 0 ? "−" : "") + Math.abs(b.tot) + " / " + b.sig.length : "") + '</span></summary><ul>' +
        b.sig.map(function (x) { return '<li><span class="' + (x.s > 0 ? "up" : x.s < 0 ? "down" : "") + '">' + (x.s > 0 ? "▲" : x.s < 0 ? "▼" : "■") + "</span> <b>" + x.n + "</b> : " + x.v + "</li>"; }).join("") + (b.sig.length ? "" : "<li>Données insuffisantes pour l'instant.</li>") + "</ul></details>";
    }).join("");
    /* À retenir */
    var pts = [];
    movers.sort(function (a, b) { return Math.abs(b[1]) - Math.abs(a[1]); });
    if (movers.length) pts.push((lastD && lastD < kinDay(new Date(Date.now() - 864e5)) ? "Plus forte variation de la dernière séance (" + parseD(lastD).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }) + ")" : "Plus forte variation hier") + " : <b>" + movers[0][0] + ' <span class="' + cls(movers[0][1]) + '">' + pct(movers[0][1]) + "</span></b>" + (movers[1] ? ", puis " + movers[1][0] + ' <span class="' + cls(movers[1][1]) + '">' + pct(movers[1][1]) + "</span>" : "") + ".");
    var hi = td.filter(function (x) { return x[0].i === "High" && Date.parse(x[0].d) > Date.now(); });
    if (hi.length) pts.push("À surveiller aujourd'hui : <b>" + hi.map(function (x) { return kinTime(new Date(x[0].d)) + " " + esc(frEvent(x[0].t).t) + " (" + x[0].c + ")"; }).slice(0, 3).join(" · ") + "</b>. Réduisez la taille des positions juste avant.");
    else if (nxt) pts.push("Pas de publication à fort impact aujourd'hui. Prochaine : <b>" + new Date(nxt.d).toLocaleDateString("fr-FR", { timeZone: KIN, weekday: "long" }) + " " + kinTime(new Date(nxt.d)) + " · " + esc(frEvent(nxt.t).t) + " (" + nxt.c + ")</b>.");
    var fg = AUTO && AUTO.fng, v = vixNow();
    if (fg || v) pts.push("Ambiance : " + (fg ? "Peur et avidité <b>" + Math.round(fg.score) + "</b> (" + (fg.score < 25 ? "peur extrême" : fg.score < 45 ? "peur" : fg.score <= 55 ? "neutre" : fg.score <= 75 ? "avidité" : "avidité extrême") + ")" : "") + (v ? (fg ? ", " : "") + "VIX <b>" + fmt(v.v, 1) + "</b>" : "") + ".");
    var cy = typeof cycleCalc === "function" ? cycleCalc() : null;
    if (cy) { var q = cy.g >= 0 ? (cy.i < 0 ? "rep" : "sur") : (cy.i >= 0 ? "sta" : "rec"); var c4 = typeof cycle4 === "function" ? cycle4() : null; pts.push("Cycle américain : <b>" + (c4 ? c4.P[c4.best].n.toLowerCase() + "</b> (" + c4.P[c4.best].s + " critères sur 5) ; tendance : " + QUAD[q][0].toLowerCase() + " (" + QUAD[q][1] + ")." : QUAD[q][0].toLowerCase() + "</b> (" + QUAD[q][1] + ").")); }
    var dr = typeof DRV !== "undefined" ? DRV.map(function (d) { var c = drvCalc(d); return c ? { n: d.n, z: Math.abs(c.z) } : null; }).filter(Boolean).sort(function (a, b) { return b.z - a.z; }).slice(0, 4) : [];
    if (dr.length) pts.push("Moteurs du moment : <b>" + dr.map(function (d) { return d.n.toLowerCase(); }).join("</b>, <b>") + "</b>.");
    var strong = B.filter(function (b) { return Math.abs(b.tot) >= 2; });
    if (strong.length) pts.push("Biais les plus nets : " + strong.map(function (b) { return "<b>" + b.n + " " + b.verd.toLowerCase() + "</b>"; }).join(", ") + ".");
    $("mtTop").innerHTML = '<ul class="advice" style="padding:10px 12px 4px 30px;margin:0">' + pts.map(function (p) { return "<li>" + p + "</li>"; }).join("") + "</ul>";
  }

  /* ---------- Mémoire des réactions ---------- */
  var RTYPE = { cpi: "Inflation (IPC)", pce: "Inflation PCE", ppi: "Prix à la production", nfp: "Emploi (NFP)", unemp: "Chômage", claims: "Inscriptions au chômage", gdp: "PIB", retail: "Ventes au détail",
    ism: "Activité (ISM / PMI)", rate: "Décision de taux", presser: "Conférence de presse", conf: "Confiance", jolts: "Offres d'emploi (JOLTS)", wages: "Salaires", autre: "Autre" };
  var RA = [["gold", "Or"], ["dxy", "Dollar"], ["eur", "EUR/USD"], ["nq", "Nasdaq"], ["us10", "Taux 10 ans"]];
  var RTYPES_JS = [["pce", /PCE/i], ["cpi", /CPI|HICP|Consumer Price/i], ["ppi", /PPI|Producer Price/i], ["nfp", /Non-Farm|Employment Situation|Employment Change/i], ["unemp", /Unemployment Rate/i],
    ["claims", /Unemployment Claims|Jobless/i], ["gdp", /GDP/i], ["retail", /Retail Sales/i], ["ism", /ISM|PMI/i], ["rate", /Rate Statement|Interest Rate|Cash Rate|Bank Rate|Policy Rate|Overnight Rate|Federal Funds|Main Refinancing|Monetary Policy/i],
    ["presser", /Press Conference/i], ["conf", /Confidence|Sentiment/i], ["jolts", /JOLTS/i], ["wages", /Earnings|Wage/i]];
  function react_type(t) { for (var i = 0; i < RTYPES_JS.length; i++) if (RTYPES_JS[i][1].test(t || "")) return RTYPES_JS[i][0]; return "autre"; }
  function loadReact() {
    var urls = AUTO_URLS.map(function (u) { return u.replace("macro.json", "reactions.json"); }), p = Promise.reject(new Error("start"));
    urls.forEach(function (u) { p = p.catch(function () { return getJson(u).then(function (j) { if (!j || !j.events) throw new Error("format"); return j; }); }); });
    return p.then(function (j) { REACT = j; }).catch(function () { REACT = null; }).then(function () { renderReact(); renderMatin(); });
  }
  /* ---------- Analyste IA : débriefing du matin (9 nov. 2026) ----------
     Données : data/ai-analyst.json, écrit par scripts/ai_analyst.py (workflow « Analyste IA »). Fichier séparé et petit,
     téléchargé seulement à l'ouverture de la branche « Briefing du matin » : aucun coût au démarrage du site.
     Sans fichier (clé non configurée) ou en cas d'erreur réseau : message clair, le reste du terminal n'est pas touché. */
  var IAD = null, IAT = 0, IAERR = "";
  function loadIA() {
    iaagLoadCfg();
    if (IAT && Date.now() - IAT < 240000 && (IAD || IAERR)) { renderIA(); return; } /* pas plus d'une relecture toutes les 4 minutes */
    IAT = Date.now();
    var urls = AUTO_URLS.map(function (u) { return u.replace("macro.json", "ai-analyst.json"); }), p = Promise.reject(new Error("start"));
    urls.forEach(function (u) { p = p.catch(function () { return getJson(u).then(function (j) { if (!j || typeof j !== "object" || !(j.debrief || j.sessions || j.releases || j.scenarios || j.status)) throw new Error("format"); return j; }); }); });
    p.then(function (j) { IAD = j; IAERR = ""; }).catch(function (e) { IAERR = String((e && e.message) || e); }).then(renderIA);
  }
  /* ---------- Agent IA (chat) : relais Cloudflare lu dans ai/agent.json ; code d'accès gardé dans ce navigateur seulement ---------- */
  var IAG = { url: null, hist: [], busy: false, code: "", bad: false };
  function iaagLoadCfg() {
    if (IAG.url !== null) return;
    IAG.url = "";
    var urls = AUTO_URLS.map(function (u) { return u.replace("data/macro.json", "ai/agent.json").replace("macro.json", "agent.json"); }), p = Promise.reject(new Error("start"));
    urls.forEach(function (u) { p = p.catch(function () { return getJson(u).then(function (j) { if (!j || typeof j !== "object") throw new Error("format"); return j; }); }); });
    p.then(function (j) {
      var u = String((j && j.url) || "").trim();
      if (/^https:\/\/[^\s]+$/.test(u)) { IAG.url = u; iaagReady(); }
    }).catch(function () {});
  }
  function iaagReady() {
    var q = document.getElementById("iaagQ"), b = document.getElementById("iaagBtn"), g = document.getElementById("iaagBadge"), h = document.getElementById("iaagHint");
    if (!q || !IAG.url) return;
    q.disabled = false; b.disabled = false; g.textContent = "en ligne"; q.placeholder = "Pose ta question (ex. : pourquoi l'or baisse ce matin ?)";
    if (h) h.textContent = "Réponses fondées sur les données du terminal (mises à jour toutes les ~15 min). Analyse indicative, pas un conseil financier.";
  }
  function iaagAdd(cls, txt) {
    var l = document.getElementById("iaagLog"); if (!l) return;
    var d = document.createElement("div"); d.className = "iam " + cls; d.textContent = txt; l.appendChild(d); l.scrollTop = l.scrollHeight;
  }
  function iaagCode(force) {
    var c = "";
    try { c = localStorage.getItem("mf_agent_code") || ""; } catch (e) {}
    return c;   /* pas de fenêtre prompt() : elle n'existe pas dans l'application Windows. Le code se saisit dans le cadre ci-dessous. */
  }
  function iaagAskCode(msg) {
    var box = document.getElementById("iaagCode"), f = document.getElementById("iaagForm"); if (!f) return;
    if (!box) {
      box = document.createElement("form"); box.id = "iaagCode"; box.className = "iaag-code"; box.autocomplete = "off";
      box.innerHTML = '<label for="iaagCodeIn"></label><div><input type="password" id="iaagCodeIn" autocomplete="off" aria-label="Code d\'accès de l\'agent" placeholder="Code d\'accès"><button type="submit">Valider</button></div>';
      f.parentNode.insertBefore(box, f);
      box.addEventListener("submit", function (e) {
        e.preventDefault(); var v = document.getElementById("iaagCodeIn").value.trim(); if (!v) return;
        try { localStorage.setItem("mf_agent_code", v); } catch (x) { IAG.code = v; }
        box.remove(); iaagSend({ preventDefault: function () { } });
      });
    }
    box.querySelector("label").textContent = msg || "Entrez le code d'accès de l'agent (une seule fois sur cet appareil), puis validez : votre question partira ensuite.";
    box.hidden = false; document.getElementById("iaagCodeIn").value = ""; document.getElementById("iaagCodeIn").focus();
  }
  function iaagSend(ev) {
    ev.preventDefault();
    var q = document.getElementById("iaagQ"), btn = document.getElementById("iaagBtn"), text = q.value.trim();
    if (!text || IAG.busy || !IAG.url) return;
    var code = iaagCode(false) || IAG.code || ""; if (!code) { iaagAskCode(IAG.bad ? "Code refusé : entrez le bon code d'accès de l'agent, puis validez." : ""); return; }
    IAG.busy = true; btn.disabled = true; q.value = ""; IAG.bad = false; iaagAdd("u", text); iaagAdd("a", "…");
    var wait = document.getElementById("iaagLog").lastChild;
    fetch(IAG.url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: code, question: text, history: IAG.hist.slice(-6) }) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { s: r.status, j: j }; }); })
      .then(function (x) {
        if (x.s === 401) { IAG.bad = true; IAG.code = ""; try { localStorage.removeItem("mf_agent_code"); } catch (e) {} }
        if (x.j && x.j.answer) { wait.textContent = x.j.answer; IAG.hist.push({ r: "u", t: text }, { r: "a", t: x.j.answer }); IAG.hist = IAG.hist.slice(-12); }
        else { wait.className = "iam e"; wait.textContent = (x.j && x.j.error) || "Réponse inattendue du relais."; }
      })
      .catch(function () { wait.className = "iam e"; wait.textContent = "Relais injoignable. Vérifie ta connexion et réessaie."; })
      .then(function () { IAG.busy = false; btn.disabled = false; var l = document.getElementById("iaagLog"); if (l) l.scrollTop = l.scrollHeight; });
  }
  (function () { var f = document.getElementById("iaagForm"); if (f) f.addEventListener("submit", iaagSend); })();
  /* Heure lisible dans le fuseau de l'appareil ; une date sans fuseau est lue comme UTC (c'est le cas du robot) */
  function iaWhen(s) {
    var x = String(s == null ? "" : s).trim(), m = /^(\d{4}-\d\d-\d\d)[ T](\d\d:\d\d)(?::\d\d)?(?:\.\d+)?(Z|[+-]\d\d:?\d\d)?$/.exec(x);
    if (!m) return x;
    var z = m[3] || "Z"; if (z !== "Z" && z.indexOf(":") < 0) z = z.slice(0, 3) + ":" + z.slice(3);
    var t = Date.parse(m[1] + "T" + m[2] + ":00" + z);
    return isNaN(t) ? x : new Date(t).toLocaleString("fr-FR", { weekday: "short", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
  }
  function iaDir(v) {
    v = String(v || "").toLowerCase();
    return /hausse|haussier/.test(v) ? '<span class="up">▲ ' + esc(v) + "</span>" : /baisse|baissier/.test(v) ? '<span class="down">▼ ' + esc(v) + "</span>" : '<span class="iamut">' + esc(v || "–") + "</span>";
  }
  function iaUl(a) { a = (a || []).filter(Boolean); return a.length ? '<ul class="iap">' + a.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>" : ""; }
  function iaWarn(o) { return o && o.a_verifier && o.a_verifier.length ? '<div class="iawarn">Chiffres cités par l\'IA et absents des données du terminal, à vérifier : ' + o.a_verifier.map(esc).join(", ") + ".</div>" : ""; }
  function renderIA() {
    var body = $("iaBody"), meta = $("iaMeta"); if (!body) return;
    var D = IAD, h = [];
    if (!D) {
      var nf = /404|format/.test(IAERR);
      body.innerHTML = '<div class="iast' + (nf ? "" : " bad") + '">' + (nf
        ? "<b>Analyste IA pas encore activé.</b> Pour l'activer : sur GitHub, Settings → Secrets and variables → Actions → New repository secret, nom <b>GEMINI_API_KEY</b> (clé gratuite de Google AI Studio), puis onglet Actions → « Analyste IA » → Run workflow. Le reste du terminal fonctionne normalement."
        : "Impossible de charger l'analyse pour le moment (" + esc(IAERR) + "). Le reste du terminal n'est pas touché : rouvrez cette branche pour réessayer.") + "</div>";
      if (meta) meta.textContent = nf ? "non activé" : "indisponible";
      return;
    }
    var deb = D.debrief, gen = (deb && deb.gen) || D.generated, tg = gen ? Date.parse(String(gen).replace(/Z?$/, "Z")) : NaN, ageH = isNaN(tg) ? null : (Date.now() - tg) / 36e5;
    if (D.status && D.status !== "ok") h.push('<div class="iast">' + ({ quota: "Quota de l'IA atteint pour le moment : la dernière analyse reste affichée, la suivante reprendra automatiquement.", plafond: "Plafond d'appels du jour atteint (économie de quota) : la dernière analyse reste affichée.", erreur: "L'IA est injoignable pour le moment : la dernière analyse reste affichée." }[D.status] || "L'IA est en pause : la dernière analyse reste affichée.") + "</div>");
    if (IAERR) h.push('<div class="iast">Relecture impossible à l\'instant : l\'analyse déjà chargée reste affichée.</div>');
    if (ageH !== null && ageH > 14) h.push('<div class="iast">Cette analyse date d\'environ ' + Math.round(ageH) + " h : elle peut ne plus refléter le marché.</div>");
    if (deb) {
      h.push('<div class="iatitre">' + esc(deb.titre) + "</div>");
      h.push('<div class="iagen">Débriefing généré le ' + esc(iaWhen(deb.gen)) + " (heure de votre appareil) · modèle " + esc(deb.model || "?") + (deb.donnees_du ? " · données du robot du " + esc(iaWhen(deb.donnees_du)) : "") + "</div>");
      h.push(iaWarn(deb));
      h.push('<ol class="ialines">' + (deb.lignes || []).map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ol>");
      var an = deb.analyse;
      if (an) {
        h.push('<h3 class="iah">Analyse : ce qui se passe et pourquoi</h3><div class="iaan">' + (an.situation ? "<p>" + esc(an.situation) + "</p>" : "") +
          ((an.chaine_causale || []).length ? '<div class="iachain"><small>Enchaînement des causes</small><ol>' + an.chaine_causale.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ol></div>" : "") + "</div>");
        var scn = function (t, o, k) { return o ? '<div class="pcard"><h3>' + t + "</h3><p>" + esc(o.description) + "</p>" + (o.conditions ? '<p class="iamut"><b>Conditions :</b> ' + esc(o.conditions) + "</p>" : "") + (o.effet ? iaUl(["Or : " + (o.effet.or || "n.d."), "Dollar : " + (o.effet.dollar || "n.d."), "Euro : " + (o.effet.euro || "n.d.")]) : "") + "</div>" : ""; };
        if (an.scenario_central || an.scenario_alternatif) h.push('<div class="pgrid">' + scn("Scénario central", an.scenario_central) + scn("Scénario alternatif", an.scenario_alternatif) + "</div>");
        if ((an.ce_qui_changerait_la_vue || []).length) h.push('<div class="iaan"><div class="iachain"><small>Ce qui changerait cette lecture</small>' + iaUl(an.ce_qui_changerait_la_vue) + "</div></div>");
        if (an.conclusion) h.push('<p class="iaconc">' + esc(an.conclusion) + "</p>");
      }
      if ((deb.sections || []).length) h.push('<h3 class="iah">Les sujets qui font bouger le marché</h3><div class="pgrid">' + deb.sections.map(function (s) { return '<div class="pcard"><h3>' + esc(s.titre) + "</h3><p>" + esc(s.resume) + "</p>" + iaUl(s.points) + "</div>"; }).join("") + "</div>");
      if ((deb.catalyseurs || []).length) h.push('<h3 class="iah">Catalyseurs à venir (heure de votre appareil)</h3><div class="tbl"><table class="iat"><thead><tr><th>Quand</th><th>Événement</th><th>Pourquoi</th><th>Devise</th></tr></thead><tbody>' + deb.catalyseurs.map(function (c) { return '<tr><td class="iad">' + esc(iaWhen(c.quand)) + "</td><td>" + esc(c.evenement) + "</td><td>" + esc(c.pourquoi) + '</td><td class="iad">' + esc((c.devises || []).join(", ")) + "</td></tr>"; }).join("") + "</tbody></table></div>");
      if ((deb.drivers || []).length) h.push('<h3 class="iah">Drivers : ce qui fait bouger le marché</h3><div class="tbl"><table class="iat"><thead><tr><th>Moteur</th><th>Or</th><th>Dollar</th><th>Euro</th><th>Pourquoi</th></tr></thead><tbody>' + deb.drivers.map(function (r) { return "<tr><td><b>" + esc(r.nom) + "</b></td><td>" + iaDir(r.or) + "</td><td>" + iaDir(r.dollar) + "</td><td>" + iaDir(r.euro) + "</td><td>" + esc(r.pourquoi) + "</td></tr>"; }).join("") + "</tbody></table></div>");
      var A = deb.actifs || {};
      if (A.or || A.dollar || A.euro) h.push('<h3 class="iah">Biais indicatif (jamais un ordre)</h3><div class="iatiles">' + [["or", "Or"], ["dollar", "Dollar"], ["euro", "Euro"]].filter(function (k) { return A[k[0]]; }).map(function (k) { return '<div class="tile"><small>' + k[1] + "</small><b>" + iaDir(A[k[0]].biais) + "</b><span>" + esc(A[k[0]].pourquoi) + "</span></div>"; }).join("") + "</div>");
      if ((deb.a_surveiller || []).length) h.push('<h3 class="iah">À surveiller aujourd\'hui</h3><div style="padding:0 12px 8px">' + iaUl(deb.a_surveiller) + "</div>");
      if (deb.limites) h.push('<p class="hint" style="padding:4px 12px 10px;max-width:none"><b>Limites :</b> ' + esc(deb.limites) + "</p>");
    } else h.push('<p class="hint" style="padding:12px">Pas encore de débriefing : il est généré chaque matin à partir des données du robot.</p>');
    var S = D.sessions || {}, so = ["asia", "europe", "us"].filter(function (k) { return S[k]; });
    function iaSess(s) { /* récap complet d'une séance : marchés, géopolitique, macro, banques centrales, catalyseurs, suite */
      var mv = s.mouvements || [], M = s.marches || {}, rows = [["or", "Or"], ["dollar", "Dollar"], ["devises", "Devises"], ["actions", "Actions"], ["taux", "Taux"], ["energie", "Énergie"]].filter(function (r) { return M[r[0]] && !/^pas de donn/i.test(M[r[0]]); });
      function sec(t, a) { a = (a || []).filter(Boolean); return a.length ? '<h4 class="iah2">' + t + "</h4>" + iaUl(a) : ""; }
      return '<div class="pcard"><h3>' + esc(s.label) + " · " + esc(s.jour) + (s.gen ? ' <span class="m">généré ' + esc(iaWhen(s.gen)) + "</span>" : "") + "</h3>" +
        (mv.length ? '<div class="tbl"><table class="iat"><tbody>' + mv.map(function (m) { return "<tr><td>" + esc(m.actif) + '</td><td class="iad ' + cls(m.pct) + '">' + (m.pct >= 0 ? "+" : "−") + fmt(Math.abs(m.pct), 2) + " %</td></tr>"; }).join("") + '</tbody></table></div><div class="m" style="margin:4px 0 6px">Mouvements calculés par le terminal (bougies horaires du robot).</div>' : "") +
        "<p>" + esc(s.resume) + "</p>" +
        (rows.length ? '<h4 class="iah2">Marchés</h4><ul class="iap">' + rows.map(function (r) { return "<li><b>" + r[1] + " :</b> " + esc(M[r[0]]) + "</li>"; }).join("") + "</ul>" : "") +
        sec("Géopolitique", s.geopolitique) + sec("Macro et publications", s.macro) + sec("Banques centrales", s.banques_centrales) + sec("Ce qui a déclenché les mouvements", s.catalyseurs) +
        (s.points && !s.marches ? iaUl(s.points) : "") +
        (s.lecture ? '<p class="iamut"><b>Pour la suite :</b> ' + esc(s.lecture) + "</p>" : "") + sec("À surveiller", s.a_surveiller) +
        (s.limites ? '<p class="hint" style="max-width:none"><b>Limites :</b> ' + esc(s.limites) + "</p>" : "") + iaWarn(s) + "</div>";
    }
    if (so.length) h.push('<h3 class="iah">Récap par séance</h3><div class="iasess">' + so.map(function (k) { return iaSess(S[k]); }).join("") + "</div>");
    var HS = (D.sessions_hist || []).filter(function (x) { return x && !so.some(function (k) { return S[k] && S[k].gen === x.gen; }); });
    if (HS.length) h.push('<details class="iahist"><summary>Récaps des séances précédentes (' + HS.length + ")</summary>" + HS.map(iaSess).join("") + "</details>");
    var R = D.releases || [];
    if (R.length) h.push('<h3 class="iah">Publications récentes : réel contre prévu</h3>' + R.map(function (r) {
      var ec = r.ecart_calcule || r.ecart || "", im = r.impact || {};
      return '<div class="iaev"><h4>' + esc(r.devise) + " · " + esc(r.titre) + ' <span class="badge">' + esc(ec) + '</span></h4><div class="iaen">' + esc(iaWhen(r.date)) + " · réel " + esc(r.reel || "n.d.") + " · prévu " + esc(r.prevu || "n.d.") + " · précédent " + esc(r.precedent || "n.d.") + "</div><p>" + esc(r.lecture) + "</p>" +
        iaUl([im.dollar && "Dollar : " + im.dollar, im.euro && "Euro : " + im.euro, im.or && "Or : " + im.or]) + (r.reaction_marche ? '<p class="iamut">Réaction du marché : ' + esc(r.reaction_marche) + "</p>" : "") + iaWarn(r) + "</div>";
    }).join(""));
    var C = D.scenarios || [];
    if (C.length) h.push('<h3 class="iah">Scénarios avant les grosses annonces</h3>' + C.map(function (c) {
      var s = c.scenarios || {};
      function col(k, t) { var x = s[k] || {}; return "<div><b>" + t + "</b>" + (x.condition ? '<span class="iamut">' + esc(x.condition) + "</span><br>" : "") + "Dollar : " + esc(x.dollar) + "<br>Euro : " + esc(x.euro) + "<br>Or : " + esc(x.or) + "</div>"; }
      return '<div class="iaev"><h4>' + esc(c.devise) + " · " + esc(c.titre) + '</h4><div class="iaen">' + esc(iaWhen(c.date)) + " · prévu " + esc(c.prevu || "n.d.") + " · précédent " + esc(c.precedent || "n.d.") + "</div><p>" + esc(c.enjeu) + '</p><div class="iasc">' + col("au_dessus", "Au-dessus") + col("dans_les_attentes", "Dans les attentes") + col("en_dessous", "En dessous") + "</div>" + iaWarn(c) + "</div>";
    }).join(""));
    if (!deb && !so.length && !R.length && !C.length) h.push('<p class="hint" style="padding:12px">L\'analyste est activé mais n\'a encore rien produit : la première analyse arrive au prochain passage (toutes les 30 minutes environ).</p>');
    if (typeof D.calls_today === "number") h.push('<div class="iagen" style="padding:8px 12px">Appels à l\'IA aujourd\'hui : ' + D.calls_today + " sur " + (D.cap || "?") + " (plafond réglable dans ai/config.json).</div>");
    body.innerHTML = h.join("");
    if (meta) meta.textContent = "IA · " + (gen ? iaWhen(gen) : "en attente") + (ageH !== null && ageH > 14 ? " · ancien" : "");
  }
  function aggr(evs, k, w) {
    var v = evs.map(function (e) { return e.r && e.r[k] ? e.r[k][w] : null; }).filter(function (x) { return x !== null && x !== undefined; });
    if (!v.length) return { n: 0, avg: null, abs: null, up: null };
    return { n: v.length, avg: mean(v), abs: mean(v.map(Math.abs)), up: v.filter(function (x) { return x > 0; }).length / v.length * 100 };
  }
  function reactStats(c, type) {
    if (!REACT) return null;
    var evs = REACT.events.filter(function (e) { return e.c === c && e.type === type; }); if (!evs.length) return null;
    var o = { n: evs.length, evs: evs }; RA.forEach(function (a) { var x = aggr(evs, a[0], 1); o[a[0]] = { avg1: x.avg, abs1: x.abs, up1: x.up, n: x.n }; });
    var above = evs.filter(function (e) { return typeof e.s === "number" && e.s > 0; }), below = evs.filter(function (e) { return typeof e.s === "number" && e.s < 0; });
    o.above = above; o.below = below; return o;
  }
  function mv(v, k) { return v === null || v === undefined ? "–" : k === "us10" ? '<span class="' + cls(v) + '">' + (v >= 0 ? "+" : "−") + fmt(Math.abs(v), 1) + " pb</span>" : '<span class="' + cls(v) + '">' + (v >= 0 ? "+" : "−") + fmt(Math.abs(v), 2) + " %</span>"; }
  function renderReact() {
    if (!$("rcTbl")) return;
    if (!REACT || !REACT.events.length) { $("rcTbl").innerHTML = '<tbody><tr><td>Registre pas encore publié par le robot.</td></tr></tbody>'; $("rcMeta").textContent = "robot : en attente"; $("rcTop").innerHTML = ""; return; }
    var G = {}; REACT.events.forEach(function (e) { var k = e.c + "|" + e.type; (G[k] = G[k] || []).push(e); });
    var keys = Object.keys(G).sort(function (a, b) { return G[b].length - G[a].length || (a < b ? -1 : 1); });
    $("rcTbl").innerHTML = '<thead><tr><th>Publication</th><th class="r">Fois</th><th class="r">Or 1 h<br><small>mouv. moyen</small></th><th class="r col-core">Or en hausse</th><th class="r">Dollar 1 h</th><th class="r col-core">Nasdaq 1 h</th><th class="r col-core">10 ans 1 h</th><th class="r col-core">Au-dessus du prévu<br><small>or 1 h</small></th><th class="r col-core">En dessous<br><small>or 1 h</small></th></tr></thead><tbody>' +
      keys.map(function (k) {
        var e = G[k], c = k.split("|")[0], t = k.split("|")[1], g = aggr(e, "gold", 1), dx = aggr(e, "dxy", 1), nq = aggr(e, "nq", 1), us = aggr(e, "us10", 1);
        var ab = aggr(e.filter(function (x) { return x.s > 0; }), "gold", 1), be = aggr(e.filter(function (x) { return x.s < 0; }), "gold", 1);
        return '<tr data-det="rx:' + k + '"><td><b>' + esc(c) + "</b> " + (RTYPE[t] || t) + ' <span class="more">›</span></td><td class="r num">' + e.length + '</td><td class="r num">' + (g.abs === null ? "–" : "± " + fmt(g.abs, 2) + " %") + '</td><td class="r num col-core">' + (g.up === null ? "–" : Math.round(g.up) + " %") +
          '</td><td class="r num">' + (dx.abs === null ? "–" : "± " + fmt(dx.abs, 2) + " %") + '</td><td class="r num col-core">' + (nq.abs === null ? "–" : "± " + fmt(nq.abs, 2) + " %") + '</td><td class="r num col-core">' + (us.abs === null ? "–" : "± " + fmt(us.abs, 1) + " pb") +
          '</td><td class="r num col-core">' + (ab.n ? mv(ab.avg, "gold") + " <small>(" + ab.n + ")</small>" : "–") + '</td><td class="r num col-core">' + (be.n ? mv(be.avg, "gold") + " <small>(" + be.n + ")</small>" : "–") + "</td></tr>";
      }).join("") + "</tbody>";
    var last = REACT.events[REACT.events.length - 1], src = REACT.src || {};
    $("rcMeta").innerHTML = REACT.events.length + " publications · " + Object.keys(src).map(function (k) { return src[k]; }).filter(function (v, i, a) { return a.indexOf(v) === i; }).join(", ") + " · " + shortD(REACT.generated.slice(0, 10)) + " " + badge(ageDays(REACT.generated.slice(0, 10)) <= 1 ? "ok" : "old");
    var nS = REACT.events.filter(function (e) { return typeof e.s === "number"; }).length;
    $("rcTop").innerHTML = "Dernière publication enregistrée : <b>" + esc(frEvent(last.t).t) + " (" + esc(last.c) + ")</b>, " + new Date(last.d).toLocaleDateString("fr-FR", { timeZone: KIN, day: "numeric", month: "long" }) + " " + kinTime(new Date(last.d)) + " : or " + mv(last.r.gold ? last.r.gold[1] : null, "gold") + ", dollar " + mv(last.r.dxy ? last.r.dxy[1] : null, "dxy") + " en 1 h." +
      (nS ? "" : ' <span class="pill warn">en construction</span> Les comparaisons « au-dessus / en dessous du prévu » apparaîtront après les prochaines publications américaines (emploi, inflation).');
  }
  function reactDetail(key) {
    var c = key.split("|")[0], t = key.split("|")[1], st = reactStats(c, t); if (!st) return;
    var row = function (lab, evs) { return "<tr><td>" + lab + ' <small>(' + evs.length + ")</small></td>" + RA.map(function (a) { var x = aggr(evs, a[0], 1); return '<td class="r num">' + (x.n ? mv(x.avg, a[0]) : "–") + "</td>"; }).join("") + "</tr>"; };
    var tbl = '<div class="tbl"><table><thead><tr><th>Cas (moyenne à 1 h)</th>' + RA.map(function (a) { return '<th class="r">' + a[1] + "</th>"; }).join("") + "</tr></thead><tbody>" + row("Toutes les fois", st.evs) + (st.above.length ? row("Au-dessus du prévu", st.above) : "") + (st.below.length ? row("En dessous du prévu", st.below) : "") + "</tbody></table></div>";
    var lst = '<div class="tbl"><table><thead><tr><th>Date</th><th class="r">Prévu → réel</th>' + RA.map(function (a) { return '<th class="r">' + a[1] + " 15 min / 1 h / 4 h</th>"; }).join("") + "</tr></thead><tbody>" + st.evs.slice().reverse().slice(0, 40).map(function (e) {
      return "<tr><td>" + new Date(e.d).toLocaleDateString("fr-FR", { timeZone: KIN, day: "numeric", month: "short", year: "2-digit" }) + " " + kinTime(new Date(e.d)) + '</td><td class="r num">' + (typeof e.fv === "number" ? fmt(e.fv, 2) + " → " + fmt(e.av, 2) : esc(e.f || "–")) + "</td>" + RA.map(function (a) { var r = e.r && e.r[a[0]]; return '<td class="r num">' + (r ? r.map(function (v) { return mv(v, a[0]); }).join(" ") : "–") + "</td>"; }).join("") + "</tr>";
    }).join("") + "</tbody></table></div>";
    /* Event study : profil moyen 1 → 240 min et continuation / retournement */
    var WIN = [["1 min", "rf", 0], ["5 min", "rf", 1], ["15 min", "r", 0], ["30 min", "rf", 2], ["1 h", "r", 1], ["4 h", "r", 2]];
    var val = function (e, a, w) { var src = e[w[1]] && e[w[1]][a]; var v = src ? src[w[2]] : null; return typeof v === "number" ? v : null; };
    var prof = '<div class="tbl"><table><thead><tr><th>Moyenne (cas)</th>' + WIN.map(function (w) { return '<th class="r">' + w[0] + "</th>"; }).join("") + "</tr></thead><tbody>" + RA.map(function (a) {
      return "<tr><td>" + a[1] + "</td>" + WIN.map(function (w) { var v = st.evs.map(function (e) { return val(e, a[0], w); }).filter(function (x) { return x !== null; }); return '<td class="r num">' + (v.length ? mv(mean(v), a[0]) + " <small>(" + v.length + ")</small>" : "–") + "</td>"; }).join("") + "</tr>";
    }).join("") + "</tbody></table></div>";
    var cont = RA.map(function (a) {
      var pairs = st.evs.map(function (e) { var x = val(e, a[0], WIN[2]), y = val(e, a[0], WIN[5]); return x !== null && y !== null && Math.abs(x) > 1e-9 ? [x, y] : null; }).filter(Boolean);
      if (!pairs.length) return null;
      var same = pairs.filter(function (p) { return (p[1] - p[0]) * p[0] > 0; }).length, rev = pairs.filter(function (p) { return p[1] * p[0] < 0; }).length;
      return "<li><b>" + a[1] + "</b> : le mouvement des 15 premières minutes s'est <b>prolongé</b> jusqu'à 4 h " + same + " fois, s'est <b>retourné</b> (signe inversé à 4 h) " + rev + " fois, sur " + pairs.length + ".</li>";
    }).filter(Boolean).join("");
    var g = st.gold;
    openDetail({ t: "Réactions · " + c + " " + (RTYPE[t] || t), val: st.n + " publication" + (st.n > 1 ? "s" : ""), sub: "mesures du robot · Yahoo Finance",
      extra: "<h3>En moyenne, 1 h après</h3>" + tbl + "<h3>Profil de la réaction (event study)</h3>" + prof + '<p class="hint" style="max-width:none">1, 5 et 30 min : mesurées depuis le 31 oct. 2026 avec des bougies de 1 min (7 derniers jours) ou 5 min (60 derniers jours). Entre parenthèses : nombre de publications mesurées.</p>' +
        (cont ? '<h3>Continuation ou retournement</h3><ul class="advice" style="padding-top:0">' + cont + "</ul>" : "") + "<h3>Chaque publication</h3>" + lst,
      now: g && g.abs1 !== null ? "Une heure après cette publication, l'or a bougé en moyenne de <b>± " + fmt(g.abs1, 2) + " %</b> et a monté " + Math.round(g.up1) + " % des fois (sur " + g.n + "). " + (st.n < 8 ? "Encore peu de cas : à prendre comme un ordre de grandeur, la statistique s'affinera avec le temps." : "") : "Pas encore assez de mesures.",
      how: "« Prévu → réel » apparaît quand le robot a pu comparer le chiffre officiel à la prévision des économistes. Si l'or monte en moyenne quand le chiffre sort en dessous du prévu, c'est le schéma attendu (taux et dollar en baisse). Un schéma qui s'inverse est une information en soi : le marché regarde autre chose.",
      src: "https://finance.yahoo.com/", srcTxt: "bougies de 15 min et 1 h (non officiel)" });
  }


  /* =====================================================================
     CYCLE EN 4 PHASES (début, milieu, fin, contraction) ET MOTEURS DU MARCHÉ (31 oct. 2026)
     ===================================================================== */
  function cycle4() {
    var c = AUTO && AUTO.cycle_src, x = cycleCalc(); if (!x || !c) return null;
    var um = {}; c.unemp.forEach(function (p) { um[mIdx(p[0])] = p[1]; });
    var uL = mIdx(c.unemp[c.unemp.length - 1][0]), uVals = c.unemp.map(function (p) { return p[1]; }), uMin = Math.min.apply(null, uVals);
    var u3 = function (m) { var v = [m - 2, m - 1, m].map(function (k) { return um[k]; }).filter(function (v) { return v !== undefined; }); return v.length ? mean(v) : null; };
    var sahmAt = function (m) { var now = u3(m), mins = []; for (var k = m - 12; k < m; k++) { var y = u3(k); if (y !== null) mins.push(y); } return now !== null && mins.length ? now - Math.min.apply(null, mins) : null; };
    var recentSahm = false; for (var k = uL - 18; k < uL - 2; k++) { var s = sahmAt(k); if (s !== null && s >= 0.5) recentSahm = true; }
    var curve = fred("T10Y2Y"), cv = curve ? curve.v : null, cur = fedUp(), mid = cur ? cur.v - 0.125 : null;
    var L = typeof sepLR === "function" ? sepLR() : null, f0 = L ? L.ffr0 : null;
    var pol = mid !== null && f0 !== null ? f0 - mid : null; /* > 0 : la Fed prévoit de monter ; < 0 : de baisser */
    var du = x.u3 - x.u3_6, dc = x.h6 !== null && x.hNow !== null ? ((x.hNow - x.h6) + (x.cNow - x.c6)) / 2 : x.cNow - x.c6, head = x.hNow; /* globale + sous-jacente, sur 6 mois */
    var Y = function (ok, txt) { return { ok: !!ok, t: txt }; };
    var P = {
      early: { n: "Début de cycle", en: "Early", c: [
        Y(recentSahm && x.sahm < 0.5, "sortie récente d'un signal de récession (règle de Sahm sur 18 mois)"),
        Y(x.u3 - uMin >= 0.5 && du < 0, "chômage encore élevé mais en baisse"),
        Y(x.a3 > x.a12, "créations d'emplois qui accélèrent"),
        Y(dc < -0.1, "inflation en baisse (moyenne globale et sous-jacente, 6 mois)"),
        Y(pol !== null && pol < -0.1, "Fed qui prévoit de baisser ses taux")] },
      mid: { n: "Milieu de cycle", en: "Mid", c: [
        Y(x.a3 > 0 && x.a3 >= x.a12 * 0.8, "créations d'emplois positives et stables"),
        Y(Math.abs(du) < 0.2, "chômage stable sur 6 mois"),
        Y(x.cNow >= 1.5 && x.cNow <= 3 && Math.abs(dc) < 0.2, "inflation modérée et stable (sous-jacente 1,5 à 3 %)"),
        Y(cv !== null && cv > 0.5, "courbe des taux nettement positive (> 0,5 pt)"),
        Y(pol !== null && Math.abs(pol) <= 0.1, "Fed qui ne prévoit ni hausse ni baisse")] },
      late: { n: "Fin de cycle", en: "Late", c: [
        Y(x.u3 - uMin <= 0.2, "chômage proche de son plus bas du cycle"),
        Y(dc > 0.1 || (head !== null && head > 3), "inflation qui accélère ou inflation globale au-dessus de 3 %"),
        Y(pol !== null && pol > 0.1, "Fed qui prévoit de monter ses taux"),
        Y(cv !== null && cv < 0.5, "courbe des taux plate ou inversée (< 0,5 pt)"),
        Y(x.a3 < x.a12, "créations d'emplois qui ralentissent")] },
      contraction: { n: "Contraction", en: "Contraction", c: [
        Y(x.sahm >= 0.5, "règle de Sahm déclenchée"),
        Y(x.a3 < 0, "destructions d'emplois (moyenne 3 mois négative)"),
        Y(du > 0.3, "chômage en hausse de plus de 0,3 pt sur 6 mois"),
        Y(cv !== null && cv < 0, "courbe des taux inversée"),
        Y(pol !== null && pol < -0.1, "Fed qui prévoit de baisser ses taux")] }
    };
    var order = ["early", "mid", "late", "contraction"], best = null;
    order.forEach(function (k) { P[k].s = P[k].c.filter(function (q) { return q.ok; }).length; if (!best || P[k].s > P[best].s || (P[k].s === P[best].s && order.indexOf(k) > order.indexOf(best))) best = k; });
    return { P: P, order: order, best: best, x: x };
  }
  var PH_IMPL = {
    early: "Historiquement : actions (surtout cycliques et petites capitalisations) en tête, obligations moins recherchées, dollar souvent en baisse, or neutre.",
    mid: "Historiquement : phase la plus longue ; actions encore porteuses (technologie), volatilité basse, dollar stable, or sans tendance nette.",
    late: "Historiquement : matières premières, énergie et or mieux orientés ; actions plus fragiles et défensives préférées ; banques centrales restrictives ; dollar soutenu tant que la Fed monte ses taux.",
    contraction: "Historiquement : obligations d'État et or recherchés, yen et franc suisse en hausse, actions en baisse, banques centrales qui baissent leurs taux."
  };
  function renderCycle4() {
    var box = $("cy4"); if (!box) return;
    var R = cycle4(); if (!R) { box.innerHTML = ""; return; }
    box.innerHTML = '<div class="ph4">' + R.order.map(function (k, i) {
      var p = R.P[k], on = k === R.best;
      return '<div class="ph4c' + (on ? " on" : "") + '" data-det="ph4:' + k + '"><small>' + (i + 1) + ". " + p.en + '</small><b>' + p.n + '</b><span class="ph4s">' + p.s + " / 5 critères</span><i style=\"width:" + (p.s * 20) + '%"></i></div>';
    }).join("") + "</div>" +
      '<p class="hint" style="max-width:none;padding:6px 0 0"><b style="color:var(--amber)">Phase la plus probable : ' + R.P[R.best].n + "</b> (" + R.P[R.best].s + " critères sur 5). " + PH_IMPL[R.best] + " Touchez une phase pour voir chaque critère. L'horloge ci-dessous ne regarde que la direction (accélération ou ralentissement) ; les 4 phases regardent aussi les niveaux (chômage, courbe des taux, politique de la Fed) : les deux lectures peuvent différer.</p>";
  }
  function detPhase(k) {
    var R = cycle4(); if (!R) return;
    var p = R.P[k];
    return openDetail({ t: "Cycle : " + p.n + " (" + p.en + ")", val: p.s + " critère(s) sur 5", sub: k === R.best ? "phase la plus probable aujourd'hui" : "phase la plus probable : " + R.P[R.best].n,
      extra: '<h3>Critères</h3><ul class="advice" style="padding-top:0">' + p.c.map(function (q) { return '<li><b class="' + (q.ok ? "up" : "down") + '">' + (q.ok ? "✓" : "✗") + "</b> " + q.t + "</li>"; }).join("") + "</ul>",
      now: PH_IMPL[k], how: "Les gérants (par exemple Fidelity) découpent le cycle en 4 phases : début (reprise après une récession), milieu (croissance régulière), fin (économie en surchauffe, banque centrale restrictive) et contraction (récession). Ici, chaque phase est testée sur 5 critères mesurés avec les chiffres officiels américains (BLS, Trésor, projections de la Fed) ; la phase qui en coche le plus l'emporte. C'est un repère, pas une prévision.",
      src: "https://www.bls.gov/", srcTxt: "BLS, Trésor américain, projections de la Fed" });
  }

  /* Moteurs du marché : ce qui bouge le plus, comparé à son comportement habituel */
  var DRV = [
    { k: "fed", n: "Fed et taux courts", d: "taux US à 2 ans", get: function () { var f = fred("DGS2"); return f && f.hist; }, pct: false, u: " pt",
      eff: [-1, 1, -1], why: "Le taux à 2 ans suit les anticipations sur la Fed : quand il monte, le marché attend des taux plus hauts." },
    { k: "real", n: "Taux réels", d: "taux réel à 10 ans (TIPS)", get: function () { var f = fred("DFII10"); return f && f.hist; }, pct: false, u: " pt",
      eff: [-1, 1, -1], why: "Le rendement après inflation : c'est le coût d'opportunité de détenir de l'or, qui ne rapporte rien." },
    { k: "usd", n: "Dollar", d: "indice dollar (DXY)", get: function () { var f = fred("DXY"); return f && f.hist; }, pct: true, u: " %",
      eff: [-1, 1, -1], why: "L'or et la plupart des actifs sont cotés en dollars : un dollar fort les renchérit pour le reste du monde." },
    { k: "oil", n: "Pétrole et géopolitique", d: "pétrole WTI", get: function () { var o = AUTO && AUTO.daily && AUTO.daily.oil; return o && o.c; }, pct: true, u: " %",
      eff: [1, 0, -1], why: "Le pétrole nourrit l'inflation et reflète les tensions (détroits, Moyen-Orient)." },
    { k: "fear", n: "Peur et volatilité", d: "VIX", get: function () { var f = fred("VIXCLS"); return f && f.hist; }, pct: false, u: " pt",
      eff: [1, 1, -1], why: "Quand la peur monte, les investisseurs vendent les actions et cherchent les refuges (or, dollar, yen)." },
    { k: "infexp", n: "Anticipations d'inflation", d: "inflation attendue à 10 ans (point mort)", get: function () { var f = fred("T10YIE"); return f && f.hist; }, pct: false, u: " pt",
      eff: [1, 0, -1], why: "Ce que le marché obligataire anticipe comme inflation : quand elle monte, l'or sert de protection." },
    { k: "jobs", n: "Croissance et emploi", d: "créations d'emplois (moyenne 3 mois)", monthly: true, u: " k",
      get: function () { var c = AUTO && AUTO.cycle_src; if (!c || !c.nfp) return null; var ch = mDiff(c.nfp), o = []; for (var i = 2; i < ch.length; i++) o.push([ch[i][0], (ch[i][1] + ch[i - 1][1] + ch[i - 2][1]) / 3]); return o; },
      eff: [-1, 1, 1], why: "Une économie qui crée plus d'emplois pousse la Fed à rester ferme, soutient le dollar et les bénéfices des entreprises." },
    { k: "cpi", n: "Inflation", d: "inflation sous-jacente américaine (sur 1 an)", monthly: true, u: " pt",
      get: function () { var c = AUTO && AUTO.cycle_src; return c && c.core ? mPct(c.core, 12) : null; },
      eff: [1, 1, -1], why: "Une inflation qui accélère oblige la Fed à durcir le ton (dollar soutenu, actions pénalisées) ; l'or sert de protection à long terme." }
  ];
  function drvCalc(dv) {
    var s = dv.get(); if (!s || s.length < (dv.monthly ? 12 : 30)) return null;
    s = s.filter(function (p) { return p[1] !== null && p[1] !== undefined && isFinite(p[1]); });
    var lag = dv.monthly ? 3 : 20, ch = [];
    for (var i = lag; i < s.length; i++) ch.push(dv.pct ? (s[i][1] / s[i - lag][1] - 1) * 100 : s[i][1] - s[i - lag][1]);
    if (dv.monthly) { ch = []; var by = {}; s.forEach(function (p) { by[mIdx(p[0])] = p[1]; }); s.forEach(function (p) { var b = by[mIdx(p[0]) - lag]; if (b !== undefined) ch.push(p[1] - b); }); }
    if (ch.length < 8) return null;
    var last = ch[ch.length - 1], m = mean(ch), sd = Math.sqrt(ch.reduce(function (a, x) { return a + Math.pow(x - m, 2); }, 0) / (ch.length - 1)) || 1;
    /* Lien mesuré avec l'or : corrélation des variations quotidiennes sur les dates communes */
    var corr = null, g = AUTO && AUTO.daily && AUTO.daily.gold;
    if (!dv.monthly && g && g.c) {
      var gm = {}; g.c.forEach(function (p) { gm[p[0]] = p[1]; });
      var xs = [], ys = [];
      for (var j = 1; j < s.length; j++) { var d0 = String(s[j - 1][0]).slice(0, 10), d1 = String(s[j][0]).slice(0, 10); if (gm[d0] && gm[d1]) { xs.push(dv.pct ? s[j][1] / s[j - 1][1] - 1 : s[j][1] - s[j - 1][1]); ys.push(gm[d1] / gm[d0] - 1); } }
      if (xs.length >= 40) { var mx = mean(xs), my = mean(ys), sxy = 0, sx = 0, sy = 0; xs.forEach(function (v, i) { sxy += (v - mx) * (ys[i] - my); sx += Math.pow(v - mx, 2); sy += Math.pow(ys[i] - my, 2); }); corr = { r: sxy / Math.sqrt(sx * sy), n: xs.length }; }
    }
    return { last: last, z: (last - m) / sd, asof: String(s[s.length - 1][0]).slice(0, 10), now: s[s.length - 1][1], corr: corr, lag: lag };
  }
  function renderDrivers() {
    var box = $("drvList"); if (!box) return;
    var rows = DRV.map(function (dv) { var c = drvCalc(dv); return c ? { dv: dv, c: c } : null; }).filter(Boolean).sort(function (a, b) { return Math.abs(b.c.z) - Math.abs(a.c.z); });
    if (!rows.length) { box.innerHTML = '<p class="hint">Données du robot pas encore disponibles.</p>'; return; }
    var arrow = function (e, up) { if (up === null) return '<b style="color:var(--muted)">≈</b>'; var v = e * (up ? 1 : -1); return v > 0 ? '<b class="up">↑</b>' : v < 0 ? '<b class="down">↓</b>' : '<b style="color:var(--muted)">≈</b>'; };
    box.innerHTML = rows.map(function (r, i) {
      var c = r.c, dv = r.dv, up = Math.abs(c.z) < 0.2 || Math.abs(c.last) < 1e-6 ? null : c.last >= 0, major = i < 4 || Math.abs(c.z) >= 1.5, w = Math.min(100, Math.abs(c.z) / 3 * 100);
      var chTxt = (c.last >= 0 ? "+" : "−") + fmt(Math.abs(c.last), dv.u === " k" ? 0 : 2) + dv.u;
      return '<div class="drv' + (major ? " major" : "") + '" data-det="drv:' + dv.k + '"><div class="drvh"><span class="drvr">' + (i + 1) + '</span><b>' + dv.n + "</b>" + (major ? '<span class="pill warn">majeur</span>' : "") + '<span class="drvz">' + (Math.abs(c.z) >= 2 ? "très fort" : Math.abs(c.z) >= 1 ? "fort" : Math.abs(c.z) >= 0.5 ? "modéré" : "calme") + "</span></div>" +
        '<div class="drvbar"><i style="width:' + w.toFixed(0) + '%"></i></div>' +
        '<div class="drvm"><span>' + esc(dv.d) + " : <b class=\"" + cls(c.last) + "\">" + chTxt + "</b> en " + (dv.monthly ? "3 mois" : "20 séances") + "</span><span>effet habituel → or " + arrow(dv.eff[0], up) + " · dollar " + arrow(dv.eff[1], up) + " · Nasdaq " + arrow(dv.eff[2], up) + "</span></div></div>";
    }).join("");
    var top = rows.slice(0, 4).map(function (r) { return r.dv.n.toLowerCase(); });
    $("drvTop").innerHTML = "Les 4 moteurs qui bougent le plus en ce moment : <b>" + top.join("</b>, <b>") + "</b>. Le classement compare le mouvement récent de chaque moteur à ses mouvements habituels de l'année écoulée (écart-type).";
    var g = AUTO && AUTO.daily && AUTO.daily.gold;
    $("drvMeta").innerHTML = "robot · " + (rows[0] ? "jusqu'au " + shortD(rows.map(function (r) { return r.c.asof; }).sort().pop()) + " " + badge(ageDays(rows.map(function (r) { return r.c.asof; }).sort().pop()) <= 4 ? "ok" : "old") : "");
  }
  function detDriver(k) {
    var dv = DRV.filter(function (d) { return d.k === k; })[0]; if (!dv) return; var c = drvCalc(dv); if (!c) return;
    var s = dv.get().filter(function (p) { return p[1] !== null; }).slice(-(dv.monthly ? 24 : 130));
    var eff = function (e) { return e > 0 ? "en hausse" : e < 0 ? "en baisse" : "sans effet net"; };
    return openDetail({ t: "Moteur : " + dv.n, val: fmt(c.now, dv.k === "jobs" ? 0 : 2) + ({ fed: " %", real: " %", infexp: " %", cpi: " %", jobs: " k", oil: " $" }[dv.k] || ""), sub: esc(dv.d) + " · au " + shortD(c.asof),
      chart: s.map(function (p) { return [String(p[0]).slice(0, 10), p[1]]; }),
      extra: '<h3>Intensité</h3><div class="stats"><div class="stat"><small>Mouvement récent</small><b class="' + cls(c.last) + '">' + (c.last >= 0 ? "+" : "−") + fmt(Math.abs(c.last), dv.u === " k" ? 0 : 2) + dv.u + '</b></div><div class="stat"><small>Par rapport à l\'habitude</small><b>' + fmt(Math.abs(c.z), 1) + ' écart-type</b></div>' +
        (c.corr ? '<div class="stat"><small>Lien mesuré avec l\'or</small><b>' + fmt(c.corr.r, 2) + '</b></div><div class="stat"><small>Jours comparés</small><b>' + c.corr.n + "</b></div>" : "") + "</div>" +
        (c.corr ? '<p class="hint" style="max-width:none">Corrélation des variations quotidiennes avec l\'or sur ' + c.corr.n + " jours : " + (Math.abs(c.corr.r) < 0.15 ? "presque aucun lien en ce moment." : (c.corr.r > 0 ? "ils bougent plutôt dans le même sens" : "ils bougent plutôt en sens inverse") + (Math.abs(c.corr.r) >= 0.4 ? ", lien fort." : ", lien modéré.")) + "</p>" : ""),
      now: "Quand ce moteur monte, l'effet habituel est : or " + eff(dv.eff[0]) + ", dollar " + eff(dv.eff[1]) + ", Nasdaq " + eff(dv.eff[2]) + ". " + dv.why,
      how: "Un moteur est « majeur » quand il bouge nettement plus que d'habitude : on compare son mouvement sur " + (dv.monthly ? "3 mois" : "20 séances") + " à tous ses mouvements de même durée sur l'historique disponible (en écarts-types). Les effets indiqués sont les relations habituelles ; elles peuvent s'inverser pendant un temps, d'où la corrélation mesurée.",
      src: dv.monthly ? "https://www.bls.gov/" : (dv.k === "oil" ? "https://finance.yahoo.com/" : "https://home.treasury.gov/"), srcTxt: "chiffres relevés par le robot" });
  }

  /* =====================================================================
     RÉGIME MACRO ET COURBE DES TAUX (pentes, décomposition) — 31 oct. 2026
     ===================================================================== */
  function histAt(h, daysBack) {
    if (!h || !h.length) return null;
    var lastD = Date.parse(String(h[h.length - 1][0]).slice(0, 10)), target = lastD - daysBack * 864e5, best = null;
    for (var i = h.length - 1; i >= 0; i--) { if (Date.parse(String(h[i][0]).slice(0, 10)) <= target) { best = h[i]; break; } }
    return best;
  }
  function renderRegime() {
    var box = $("rgList"); if (!box) return;
    var rows = [], x = typeof cycleCalc === "function" ? cycleCalc() : null, c4 = typeof cycle4 === "function" ? cycle4() : null;
    var add = function (dim, state, tone, why, asof) { rows.push({ dim: dim, state: state, tone: tone, why: why, asof: asof }); };
    if (x) {
      add("Croissance", x.a3 >= 150 ? "forte" : x.a3 >= 50 ? "modérée" : x.a3 >= 0 ? "faible" : "en recul", x.a3 >= 50 ? "up" : "down",
        "emplois créés : " + Math.round(x.a3) + " k par mois (moyenne 3 mois), " + (x.a3 > x.a12 ? "en accélération" : "en ralentissement") + " ; chômage " + fmt(x.u3, 1) + " %", x.asof);
      add("Inflation", x.cNow >= 3 ? "haute" : x.cNow >= 2.3 ? "au-dessus de la cible" : x.cNow >= 1.7 ? "proche de la cible" : "basse", x.cNow >= 2.3 ? "down" : "up",
        "sous-jacente " + fmt(x.cNow, 2) + " % sur 1 an (" + trendW(x.cNow - x.c6, 0.1) + " sur 6 mois) ; globale " + (x.hNow !== null ? fmt(x.hNow, 2) + " %" : "–"), x.asof);
    }
    var cur = fedUp(), L = typeof sepLR === "function" ? sepLR() : null;
    if (cur && x) {
      var real = cur.v - 0.125 - x.cNow, rs = L ? L.rstar : 1, gap = real - rs;
      add("Politique monétaire", gap > 0.5 ? "restrictive" : gap < -0.5 ? "accommodante" : "neutre", gap > 0.5 ? "down" : gap < -0.5 ? "up" : "",
        "taux réel de la Fed " + fmt(real, 2) + " % (taux − inflation sous-jacente) contre un taux neutre r* de " + fmt(rs, 2) + " %" + (L ? " (dot plot)" : "") + (L && L.ffr0 !== null ? " ; la Fed prévoit " + fmt(L.ffr0, 2) + " % fin " + L.y0 : ""), cur.asof);
    }
    var vx = fred("VIXCLS"), fg = AUTO && AUTO.fng;
    if (vx && vx.hist && vx.hist.length > 100) {
      var vs = vx.hist.map(function (p) { return p[1]; }).filter(function (v) { return v !== null; }).sort(function (a, b) { return a - b; }), med = vs[Math.floor(vs.length / 2)];
      var fgv = fg && typeof fg.score === "number" ? fg.score : (fg && typeof fg.v === "number" ? fg.v : null);
      var off = vx.v > med * 1.2 || (fgv !== null && fgv < 30), on = vx.v < med * 0.95 && (fgv === null || fgv > 55);
      add("Appétit pour le risque", off ? "risk-off (prudence)" : on ? "risk-on (appétit)" : "neutre", off ? "down" : on ? "up" : "",
        "VIX " + fmt(vx.v, 1) + " contre une médiane de " + fmt(med, 1) + " sur un an" + (fgv !== null ? " ; peur et avidité " + Math.round(fgv) : ""), vx.asof);
    }
    if (c4) add("Phase du cycle", c4.P[c4.best].n.toLowerCase(), "", c4.P[c4.best].s + " critères sur 5 (voir le panneau Cycle)", x ? x.asof : null);
    box.innerHTML = rows.map(function (r) {
      return '<div class="rg"><small>' + r.dim + '</small><b class="' + r.tone + '">' + r.state.toUpperCase() + "</b><span>" + r.why + "</span><em>" + (r.asof ? "au " + shortD(String(r.asof).slice(0, 10)) : "") + "</em></div>";
    }).join("") || '<p class="hint">Données du robot pas encore disponibles.</p>';
    $("rgMeta2").innerHTML = "calcul maison · robot " + (AUTO && AUTO.generated ? badge(ageDays(AUTO.generated.slice(0, 10)) <= 1 ? "ok" : "old") : "");
  }
  function renderCurveIntel() {
    var box = $("ciTbl"); if (!box) return;
    var C = AUTO && AUTO.curves && AUTO.curves.us; if (!C || !C.now) { box.innerHTML = '<tbody><tr><td>Courbe pas encore publiée par le robot.</td></tr></tbody>'; return; }
    var T = C.tenors, at = function (snap, ten) { var i = T.indexOf(ten); return snap && i >= 0 ? snap.v[i] : null; };
    var bp = function (a, b) { if (a === null || b === null || a === undefined || b === undefined) return "–"; var v = Math.round((a - b) * 100); return '<span class="' + cls(v) + '">' + (v >= 0 ? "+" : "−") + Math.abs(v) + " pb</span>"; };
    var ten = [["2A", "2 ans"], ["5A", "5 ans"], ["10A", "10 ans"], ["30A", "30 ans"]];
    box.innerHTML = '<thead><tr><th>Taux US</th><th class="r">Niveau</th><th class="r">1 semaine</th><th class="r">1 mois</th></tr></thead><tbody>' + ten.map(function (t) {
      return "<tr><td>" + t[1] + '</td><td class="r num">' + fmt(at(C.now, t[0]), 2) + ' %</td><td class="r num">' + bp(at(C.now, t[0]), at(C.w1, t[0])) + '</td><td class="r num">' + bp(at(C.now, t[0]), at(C.m1, t[0])) + "</td></tr>";
    }).join("") + [["2s10s (10 ans − 2 ans)", "10A", "2A"], ["5s30s (30 ans − 5 ans)", "30A", "5A"]].map(function (p) {
      var sp = function (s) { var a = at(s, p[1]), b = at(s, p[2]); return a === null || b === null ? null : a - b; };
      return '<tr><td><b>Pente ' + p[0] + '</b></td><td class="r num"><b>' + (sp(C.now) === null ? "–" : (sp(C.now) >= 0 ? "+" : "−") + Math.round(Math.abs(sp(C.now)) * 100) + " pb") + '</b></td><td class="r num">' + bp(sp(C.now), sp(C.w1)) + '</td><td class="r num">' + bp(sp(C.now), sp(C.m1)) + "</td></tr>";
    }).join("") + "</tbody>";
    /* Type de mouvement sur un mois (vocabulaire des desks) */
    var d2 = at(C.now, "2A") - at(C.m1, "2A"), d10 = at(C.now, "10A") - at(C.m1, "10A"), sh = "";
    if (isFinite(d2) && isFinite(d10)) {
      var steep = d10 - d2 > 0.03, flat = d10 - d2 < -0.03, bull = d2 + d10 < 0;
      sh = steep ? (bull ? "pentification par le bas (« bull steepener ») : les taux courts baissent plus vite, le marché anticipe des baisses de taux de la Fed" : "pentification par le haut (« bear steepener ») : les taux longs montent plus vite, prime de risque ou inflation à long terme") :
        flat ? (bull ? "aplatissement par le bas (« bull flattener ») : les taux longs baissent plus vite, crainte sur la croissance" : "aplatissement par le haut (« bear flattener ») : les taux courts montent, la Fed est perçue plus ferme") : "mouvement parallèle de la courbe";
    }
    /* Décomposition du 10 ans : nominal = taux réel + inflation attendue */
    var N = fred("DGS10"), R = fred("DFII10"), B = fred("T10YIE"), dec = "";
    if (N && R && B && N.hist && R.hist && B.hist) {
      dec = '<table><thead><tr><th>Variation du 10 ans</th><th class="r">Nominal</th><th class="r">dont taux réel</th><th class="r">dont inflation attendue</th></tr></thead><tbody>' + [["1 jour", 1], ["1 semaine", 7], ["1 mois", 30]].map(function (w) {
        var n0 = histAt(N.hist, w[1]), r0 = histAt(R.hist, w[1]), b0 = histAt(B.hist, w[1]);
        return "<tr><td>" + w[0] + '</td><td class="r num">' + (n0 ? bp(N.v, n0[1]) : "–") + '</td><td class="r num">' + (r0 ? bp(R.v, r0[1]) : "–") + '</td><td class="r num">' + (b0 ? bp(B.v, b0[1]) : "–") + "</td></tr>";
      }).join("") + "</tbody></table>";
      var r30 = histAt(R.hist, 30), b30 = histAt(B.hist, 30);
      if (r30 && b30) { var dr = R.v - r30[1], db = B.v - b30[1]; dec += '<p class="hint" style="max-width:none">Sur un mois, le mouvement du 10 ans vient surtout ' + (Math.abs(dr) >= Math.abs(db) ? "du <b>taux réel</b> (" + bp(R.v, r30[1]) + ") : c'est lui qui pèse le plus sur l'or (taux réel en baisse = favorable à l'or)." : "de l'<b>inflation attendue</b> (" + bp(B.v, b30[1]) + ") : le marché révise ses craintes d'inflation.") + "</p>"; }
    }
    /* Taux forward implicites (28 nov. 2026) : ce que la courbe « prévoit » pour plus tard. Calcul sur les rendements au pair
       du Trésor, composés annuellement (approximation usuelle, sans courbe zéro-coupon). */
    var yrs = { "1A": 1, "2A": 2, "3A": 3, "5A": 5, "7A": 7, "10A": 10, "20A": 20, "30A": 30 };
    var fwd = function (s, a, b) { var ya = at(s, a), yb = at(s, b); if (ya === null || yb === null || ya === undefined || yb === undefined) return null; var A = yrs[a], B = yrs[b]; return (Math.pow(Math.pow(1 + yb / 100, B) / Math.pow(1 + ya / 100, A), 1 / (B - A)) - 1) * 100; };
    var FW = [["Taux à 1 an dans 1 an", "1A", "2A"], ["Taux à 3 ans dans 2 ans", "2A", "5A"], ["Taux à 5 ans dans 5 ans", "5A", "10A"], ["Taux à 10 ans dans 10 ans", "10A", "20A"]];
    var f11 = fwd(C.now, "1A", "2A"), fr = fred("DFEDTARU");
    dec += '<table><thead><tr><th>Taux forward implicites</th><th class="r">Niveau</th><th class="r">1 semaine</th><th class="r">1 mois</th></tr></thead><tbody>' + FW.map(function (w) {
      var n = fwd(C.now, w[1], w[2]);
      return "<tr><td>" + w[0] + '</td><td class="r num">' + (n === null ? "–" : fmt(n, 2) + " %") + '</td><td class="r num">' + bp(n, fwd(C.w1, w[1], w[2])) + '</td><td class="r num">' + bp(n, fwd(C.m1, w[1], w[2])) + "</td></tr>";
    }).join("") + "</tbody></table>" +
      '<p class="hint" style="max-width:none">Taux forward = taux que la courbe actuelle implique pour une période future (ex. « 1 an dans 1 an » : le taux à 1 an attendu dans un an). Calcul maison sur les rendements du Trésor (approximation, prime de terme incluse).' +
      (f11 !== null && fr ? " Le taux à 1 an dans 1 an (" + fmt(f11, 2) + " %) est " + (f11 < fr.v - 0.25 ? "<b>sous</b> la borne haute de la Fed (" + fmt(fr.v, 2) + " %) : la courbe intègre des <b>baisses de taux</b> (favorable à l'or, défavorable au dollar)." : f11 > fr.v + 0.1 ? "<b>au-dessus</b> de la borne haute de la Fed (" + fmt(fr.v, 2) + " %) : la courbe intègre des <b>hausses de taux</b> (favorable au dollar)." : "proche de la borne haute de la Fed (" + fmt(fr.v, 2) + " %) : la courbe n'intègre pas de grand changement de taux.") : "") + "</p>";
    $("ciDec").innerHTML = dec;
    $("ciTxt").innerHTML = sh ? "Sur un mois : " + sh + "." : "";
    $("ciMeta").innerHTML = "Trésor US " + shortD(C.now.d) + " " + badge(fresh(C.now.d, "daily")) + (R ? " · réel et inflation attendue " + shortD(R.asof) : "");
  }

  /* =====================================================================
     FORCE DES DEVISES MULTI-HORIZONS, FLUX DE L'OR, MONITEUR MULTI-ACTIFS, LECTURE ET SCÉNARIOS (31 oct. 2026)
     ===================================================================== */
  var FX8 = [["EUR", "EURUSD", 1], ["GBP", "GBPUSD", 1], ["JPY", "USDJPY", -1], ["CHF", "USDCHF", -1], ["AUD", "AUDUSD", 1], ["CAD", "USDCAD", -1], ["NZD", "NZDUSD", 1]];
  function fxRet(key, hours) {
    var s = AUTO && AUTO.intraday && AUTO.intraday[key]; if (!s || !s.c || s.c.length < 2) return null;
    var c = s.c, last = c[c.length - 1], t = Date.parse(last[0]) - hours * 36e5, base = null;
    for (var i = c.length - 1; i >= 0; i--) if (Date.parse(c[i][0]) <= t) { base = c[i]; break; }
    return base ? (last[1] / base[1] - 1) * 100 : null;
  }
  function strengthAt(hours) {
    var r = { USD: 0 }, ok = true;
    FX8.forEach(function (x) { var v = fxRet(x[1], hours); if (v === null) ok = false; else r[x[0]] = x[2] * v; });
    if (!ok) return null;
    var m = mean(Object.keys(r).map(function (k) { return r[k]; })), o = {};
    Object.keys(r).forEach(function (k) { o[k] = r[k] - m; });
    return o;
  }
  function renderFStr() {
    var box = $("fsTbl"); if (!box || !AUTO) return;
    var H = [["1 h", 1], ["4 h", 4], ["1 jour", 24], ["1 semaine", 168]], S = H.map(function (h) { return strengthAt(h[1]); });
    if (!S[2]) { box.innerHTML = '<tbody><tr><td>Cotations heure par heure pas encore publiées par le robot.</td></tr></tbody>'; $("fsTxt").innerHTML = ""; return; }
    var cur = ["USD", "EUR", "GBP", "JPY", "CHF", "AUD", "CAD", "NZD"];
    var score = function (c) { return (S[2] ? S[2][c] : 0) + (S[3] ? S[3][c] : 0); };
    cur.sort(function (a, b) { return score(b) - score(a); });
    var cell = function (v) { if (v === null || v === undefined) return "–"; var a = Math.min(1, Math.abs(v) / 0.8); return '<span class="' + cls(v) + '" style="display:inline-block;min-width:58px;padding:1px 4px;background:' + (v >= 0 ? "rgba(61,220,151," : "rgba(255,90,90,") + (a * 0.28).toFixed(2) + ')">' + (v >= 0 ? "+" : "−") + fmt(Math.abs(v), 2) + " %</span>"; };
    var cot2 = AUTO.cot2 || {};
    box.innerHTML = '<thead><tr><th>Devise</th>' + H.map(function (h) { return '<th class="r">' + h[0] + "</th>"; }).join("") + '<th class="r col-core">Taux directeur</th><th class="r col-core">Inflation</th><th class="r col-core">Fonds à levier (COT)</th></tr></thead><tbody>' + cur.map(function (c, i) {
      var m = MACRO.filter(function (x) { return x.c === c; })[0], pr = m ? policyRate(m) : null;
      var ci = c === "USD" ? AUTO.derived && AUTO.derived.us_cpi : AUTO.national && AUTO.national["cpi_" + ({ EUR: "EZ", GBP: "GB", CAD: "CA", CHF: "CH", AUD: "AU", JPY: "JP", NZD: "NZ" })[c]];
      var lv = cot2[c] && cot2[c].g && cot2[c].g.lev;
      return "<tr><td><b>" + (i + 1) + ". " + c + "</b></td>" + S.map(function (s) { return '<td class="r num">' + cell(s ? s[c] : null) + "</td>"; }).join("") +
        '<td class="r num col-core">' + (pr ? fmt(pr.v, 2) + " %" : "–") + '</td><td class="r num col-core">' + (ci && ageDays(ci.asof) < 120 ? fmt(ci.v, 1) + " %" : (m ? m.cpi + " <small>man.</small>" : "–")) + '</td><td class="r num col-core">' + (lv ? (lv.net >= 0 ? "+" : "−") + Math.abs(lv.net).toLocaleString("fr-FR") + (lv.prev !== null ? ' <small class="' + cls(lv.net - lv.prev) + '">(' + (lv.net - lv.prev >= 0 ? "↑" : "↓") + ")</small>" : "") : c === "USD" ? "<small>réf.</small>" : "–") + "</td></tr>";
    }).join("") + "</tbody>";
    /* Divergences : forte sur une semaine mais faible sur la journée (ou l'inverse) */
    var div = [];
    cur.forEach(function (c) { if (S[3] && S[2] && Math.abs(S[3][c]) > 0.3 && S[2][c] * S[3][c] < 0 && Math.abs(S[2][c]) > 0.15) div.push("<b>" + c + "</b> " + (S[3][c] > 0 ? "forte sur la semaine mais en repli sur la journée" : "faible sur la semaine mais en rebond sur la journée")); });
    $("fsTxt").innerHTML = "Devise dominante : <b>" + cur[0] + "</b> · la plus faible : <b>" + cur[cur.length - 1] + "</b> (classement sur 1 jour + 1 semaine)." + (div.length ? "<br>Divergences : " + div.join(" ; ") + "." : " Pas de divergence nette entre la journée et la semaine.");
    var t = AUTO.intraday.EURUSD && AUTO.intraday.EURUSD.t;
    $("fsMeta").innerHTML = t ? "cotations jusqu'au " + kinTimeStr(t) + " " + badge(Date.now() - Date.parse(t) < 4 * 36e5 ? "ok" : "old", Date.now() - Date.parse(t) < 4 * 36e5 ? "différé" : "marché fermé ou ancien") : "";
  }

  /* Flux de l'or : ce qui est observé, séparé de ce qui n'est pas disponible gratuitement */
  /* Réserves d'or des banques centrales (FMI, robot do_cb_gold) : variation par pays sur 1, 3 et 12 mois, mesurée par date */
  function cbGold() {
    var G = AUTO && AUTO.cbgold; if (!G || !G.c) return null;
    var back = function (h, m) { var l = h[h.length - 1][0], d = new Date(Date.UTC(+l.slice(0, 4), +l.slice(5, 7) - 1 - m, 1)).toISOString().slice(0, 7); for (var i = h.length - 1; i >= 0; i--) if (h[i][0] === d) return h[h.length - 1][1] - h[i][1]; return null; };
    var rows = Object.keys(G.c).map(function (k) { var h = G.c[k].h; return { c: k, n: G.c[k].n, t: h[h.length - 1][1], m: h[h.length - 1][0], d1: back(h, 1), d3: back(h, 3), d12: back(h, 12) }; });
    rows.sort(function (a, b) { return (b.d12 || 0) - (a.d12 || 0); });
    var fresh_ = rows.filter(function (r) { return ageDays(r.m + "-01") <= 150; });
    var sum = function (k) { return fresh_.reduce(function (s, r) { return s + (r[k] || 0); }, 0); };
    return { rows: rows, n: fresh_.length, m3: sum("d3"), m12: sum("d12"), asof: G.asof, top: rows.filter(function (r) { return r.d12 > 0.5; }).slice(0, 3) };
  }
  function renderFlux() {
    var box = $("fxList"); if (!box) return;
    var x = AUTO && AUTO.cot2 && AUTO.cot2.XAU, c1 = AUTO && AUTO.cot && AUTO.cot.XAU, R = AUTO && AUTO.reserves, h = "";
    var row = function (lab, val, read, src, kind) { return "<tr><td><b>" + lab + '</b><br><small>' + src + '</small></td><td class="r num">' + val + "</td><td><small>" + read + '</small></td><td><span class="nat nat-' + (kind === "OBSERVÉ" ? "endirect" : kind === "CALCUL" ? "calcul" : "manuel") + '" style="margin:0">' + kind + "</span></td></tr>"; };
    var nn = function (v) { return (v >= 0 ? "+" : "−") + Math.abs(v).toLocaleString("fr-FR"); };
    if (x && x.g) {
      var mm = x.g.mm, pr = x.g.prod, sw = x.g.swap;
      if (mm) h += row("Gestionnaires de fonds (spéculatifs)", nn(mm.net) + " contrats", (mm.prev !== null ? "variation sur la semaine : " + nn(mm.net - mm.prev) + ". " : "") + (mm.idx1y !== null ? "Position à " + mm.idx1y + " % de sa fourchette d'un an" + (mm.idx1y >= 85 ? " : très chargés à l'achat, risque de prises de bénéfices." : mm.idx1y <= 15 ? " : très peu acheteurs, place pour des rachats." : ".") : ""), "CFTC, rapport détaillé, positions du " + shortD(x.date), "OBSERVÉ");
      if (pr) h += row("Producteurs et négociants", nn(pr.net) + " contrats", "Les mines couvrent leur production : ils sont structurellement vendeurs.", "CFTC", "OBSERVÉ");
      if (sw) h += row("Banques de swap", nn(sw.net) + " contrats", "Contrepartie des produits dérivés vendus aux clients.", "CFTC", "OBSERVÉ");
      if (x.oi) h += row("Positions ouvertes (contrats à terme)", x.oi.toLocaleString("fr-FR"), c1 && c1.oi ? "Mesure de l'engagement total sur le marché à terme (COMEX)." : "", "CFTC", "OBSERVÉ");
    } else if (c1) {
      h += row("Fonds (non commerciaux)", nn(c1.net) + " contrats", "Rapport COT simplifié (le rapport détaillé n'est pas encore disponible).", "CFTC, positions du " + shortD(c1.date), "OBSERVÉ");
    }
    if (R && R.WLD) {
      var o = resOf(R.WLD);
      if (o && o.gold !== null) h += row("Or des banques centrales (monde)", fmtN(o.gold, 0) + " Md $", "Part de l'or dans les réserves mondiales : " + fmt(o.gp, 1) + " % (" + o.y + "). Monte si les banques centrales achètent ou si le prix grimpe.", "Banque mondiale, annuel", "OBSERVÉ");
    }
    var cg = cbGold();
    if (cg) h += row("Achats d'or des banques centrales (" + cg.n + " pays déclarants)", (cg.m3 >= 0 ? "+" : "−") + fmtN(Math.abs(cg.m3), 0) + " t sur 3 mois", "Sur 12 mois : " + (cg.m12 >= 0 ? "+" : "−") + fmtN(Math.abs(cg.m12), 0) + " t. Plus gros acheteurs sur 12 mois : " + cg.top.map(function (x) { return x.n + " " + (x.d12 >= 0 ? "+" : "−") + fmtN(Math.abs(x.d12), 0) + " t"; }).join(", ") + ". Achats soutenus = soutien de fond pour l'or. Détail par pays ci-dessous.", "FMI (réserves internationales), mensuel, dernier mois " + esc(cg.asof), "OBSERVÉ");
    var g = AUTO && AUTO.daily && AUTO.daily.gold;
    if (g && g.c && g.c.length > 21) { var a = g.c[g.c.length - 1][1], b = g.c[g.c.length - 21][1]; h += row("Prix de l'or sur 20 séances", (a / b - 1 >= 0 ? "+" : "−") + fmt(Math.abs(a / b - 1) * 100, 2) + " %", "À comparer aux flux : des fonds acheteurs pendant que le prix baisse signalent une divergence.", "contrat à terme, clôtures (Yahoo)", "CALCUL"); }
    box.innerHTML = '<thead><tr><th>Flux</th><th class="r">Dernier</th><th>Lecture</th><th>Nature</th></tr></thead><tbody>' + h + "</tbody>";
    var cb = $("cbgBody");
    if (cb) cb.innerHTML = cg ? '<h3 class="pad" style="margin:12px 0 4px;font-size:12px">Réserves d\'or des banques centrales par pays (FMI, tonnes)</h3><div class="tbl"><table><thead><tr><th>Pays</th><th class="r">Détenu</th><th class="r">1 mois</th><th class="r">3 mois</th><th class="r">12 mois</th><th>Mois</th></tr></thead><tbody>' +
      cg.rows.map(function (x) { var s = function (v) { return v === null ? "–" : '<span class="' + (v > 0.05 ? "up" : v < -0.05 ? "down" : "") + '">' + (v >= 0 ? "+" : "−") + fmt(Math.abs(v), 1) + "</span>"; };
        return "<tr><td><b>" + esc(x.n) + '</b></td><td class="r num">' + fmtN(x.t, 0) + '</td><td class="r num">' + s(x.d1) + '</td><td class="r num">' + s(x.d3) + '</td><td class="r num">' + s(x.d12) + "</td><td>" + esc(x.m) + (ageDays(x.m + "-01") > 150 ? ' <span class="ck bad" title="Le pays n\'a pas déclaré de chiffre plus récent au FMI">ancien</span>' : "") + "</td></tr>"; }).join("") +
      '</tbody></table></div><p class="note">Chiffres déclarés par chaque banque centrale au FMI (or en onces fines, converti en tonnes), avec environ 2 mois de retard. Classés par achats sur 12 mois. Les mois manifestement erronés côté source sont écartés' + (AUTO.cbgold.bad && AUTO.cbgold.bad.length ? " (" + esc(AUTO.cbgold.bad.join(", ")) + ")" : "") + ". Certains pays acheteurs (Ouzbékistan, Qatar, Irak…) ne publient pas tous les mois. Total trimestriel mondial : World Gold Council (ligne du guide).</p>" : "";
    $("fxMeta2").innerHTML = x ? "COT détaillé du " + shortD(x.date) + " " + badge(fresh(x.date, "weekly")) : "robot";
  }

  /* Moniteur multi-actifs : corrélations glissantes et divergences */
  var MA = [["gold", "Or"], ["dxy", "Dollar"], ["us10", "10 ans"], ["us2", "2 ans"], ["nq", "Nasdaq"], ["es", "S&P 500"], ["vix", "VIX"], ["oil", "Pétrole"], ["btc", "Bitcoin"]];
  function maSeries(k) {
    if (k === "us2") { var f = fred("DGS2"); return f && f.hist ? f.hist.map(function (p) { return [String(p[0]).slice(0, 10), p[1]]; }) : null; }
    var d = AUTO && AUTO.daily && AUTO.daily[k]; return d && d.c;
  }
  function maRets(k) { var s = maSeries(k); if (!s) return null; var lvl = k === "us10" || k === "us2" || k === "vix", o = {}; for (var i = 1; i < s.length; i++) if (s[i][1] !== null && s[i - 1][1] !== null) o[s[i][0]] = lvl ? s[i][1] - s[i - 1][1] : s[i][1] / s[i - 1][1] - 1; return o; }
  function corrN(a, b, n) {
    var ds = Object.keys(a).filter(function (d) { return b[d] !== undefined; }).sort().slice(-n); if (ds.length < Math.min(n, 15)) return null;
    var xs = ds.map(function (d) { return a[d]; }), ys = ds.map(function (d) { return b[d]; }), mx = mean(xs), my = mean(ys), sxy = 0, sx = 0, sy = 0;
    xs.forEach(function (v, i) { sxy += (v - mx) * (ys[i] - my); sx += Math.pow(v - mx, 2); sy += Math.pow(ys[i] - my, 2); });
    return sx && sy ? sxy / Math.sqrt(sx * sy) : null;
  }
  function renderMulti() {
    var box = $("maTbl"); if (!box || !AUTO) return;
    var R = {}; MA.forEach(function (m) { R[m[0]] = maRets(m[0]); });
    var av = MA.filter(function (m) { return R[m[0]]; });
    if (av.length < 4) { box.innerHTML = '<tbody><tr><td>Clôtures pas encore publiées par le robot.</td></tr></tbody>'; return; }
    var col = function (v) { if (v === null) return "–"; var a = Math.min(1, Math.abs(v)); return '<span style="display:inline-block;min-width:38px;padding:1px 3px;background:' + (v >= 0 ? "rgba(61,220,151," : "rgba(255,90,90,") + (a * 0.45).toFixed(2) + ')">' + fmt(v, 2) + "</span>"; };
    box.innerHTML = "<thead><tr><th>20 séances</th>" + av.map(function (m) { return '<th class="r">' + m[1] + "</th>"; }).join("") + "</tr></thead><tbody>" + av.map(function (a) {
      return "<tr><td><b>" + a[1] + "</b></td>" + av.map(function (b) { return '<td class="r num">' + (a[0] === b[0] ? "–" : col(corrN(R[a[0]], R[b[0]], 20))) + "</td>"; }).join("") + "</tr>";
    }).join("") + "</tbody>";
    /* Changements de régime : corrélation sur 20 séances opposée à celle sur 120 séances */
    var chg = [], seen = {};
    av.forEach(function (a) { av.forEach(function (b) {
      if (a[0] === b[0] || seen[b[0] + a[0]]) return; seen[a[0] + b[0]] = 1;
      var s = corrN(R[a[0]], R[b[0]], 20), l = corrN(R[a[0]], R[b[0]], 120);
      if (s !== null && l !== null && s * l < 0 && Math.abs(s - l) > 0.6) chg.push({ t: a[1] + " / " + b[1] + " : " + fmt(l, 2) + " sur 6 mois → " + fmt(s, 2) + " sur 1 mois", d: Math.abs(s - l) });
    }); });
    chg.sort(function (x, y) { return y.d - x.d; });
    /* Divergences de prix sur 5 séances */
    var ch5 = function (k) { var s = maSeries(k); if (!s || s.length < 6) return null; var a = s[s.length - 1][1], b = s[s.length - 6][1]; return k === "us10" || k === "us2" || k === "vix" ? a - b : (a / b - 1) * 100; };
    var rr = fred("DFII10"), dr = rr && rr.hist && rr.hist.length > 6 ? rr.v - rr.hist[rr.hist.length - 6][1] : null, dv = [];
    var g5 = ch5("gold"), d5 = ch5("dxy"), n5 = ch5("nq"), v5 = ch5("vix"), y2 = ch5("us2");
    if (g5 !== null && dr !== null && g5 > 1 && dr > 0.05) dv.push("l'or monte (" + pct(g5) + ") alors que le taux réel monte aussi (+" + fmt(dr * 100, 0) + " pb) : achat de refuge ou d'achats de banques centrales plutôt que logique de taux");
    if (g5 !== null && dr !== null && g5 < -1 && dr < -0.05) dv.push("l'or baisse (" + pct(g5) + ") malgré un taux réel en baisse (" + fmt(dr * 100, 0) + " pb) : prises de bénéfices ou dollar fort");
    if (n5 !== null && v5 !== null && n5 > 1 && v5 > 1.5) dv.push("le Nasdaq monte (" + pct(n5) + ") en même temps que le VIX (+" + fmt(v5, 1) + " pt) : hausse fragile, protection achetée");
    if (d5 !== null && y2 !== null && d5 > 0.7 && y2 < -0.08) dv.push("le dollar monte (" + pct(d5) + ") alors que le taux à 2 ans baisse (" + fmt(y2 * 100, 0) + " pb) : demande de refuge plutôt que de rendement");
    if (d5 !== null && g5 !== null && d5 > 0.7 && g5 > 1) dv.push("le dollar et l'or montent ensemble (" + pct(d5) + " / " + pct(g5) + ") : recherche de refuges");
    $("maTxt").innerHTML = "<b>Divergences sur 5 séances :</b> " + (dv.length ? dv.join(" ; ") + "." : "aucune divergence notable entre l'or, le dollar, les taux, le Nasdaq et le VIX.") +
      "<br><b>Changements de régime de corrélation :</b> " + (chg.length ? chg.slice(0, 4).map(function (c) { return c.t; }).join(" ; ") + "." : "aucun : les relations du dernier mois ressemblent à celles des 6 derniers mois.");
    var last = AUTO.daily.gold && AUTO.daily.gold.c[AUTO.daily.gold.c.length - 1][0];
    $("maMeta").innerHTML = last ? "clôtures jusqu'au " + shortD(last) + " " + badge(fresh(last, "daily")) : "";
  }

  /* Lecture macro interconnectée et scénarios (or, dollar) */
  function readFactors(asset) {
    var F = [], miss = [];
    var add = function (n, sign, txt, w) { F.push({ n: n, s: sign, t: txt, w: w || 1 }); };
    var x = typeof cycleCalc === "function" ? cycleCalc() : null;
    var d20 = function (id) { var f = fred(id); if (!f || !f.hist || f.hist.length < 22) return null; return f.v - f.hist[f.hist.length - 21][1]; };
    var g = function (v, gold, usd) { return asset === "gold" ? gold * v : usd * v; };
    if (x) { var di = x.h6 !== null && x.hNow !== null ? ((x.hNow - x.h6) + (x.cNow - x.c6)) / 2 : x.cNow - x.c6; add("Inflation américaine", g(di > 0.1 ? 1 : di < -0.1 ? -1 : 0, asset === "gold" ? 1 : 1, 1), (x.hNow !== null ? "globale " + fmt(x.hNow, 2) + " % (" + trendW(x.hNow - (x.h6 === null ? x.hNow : x.h6), 0.1) + "), " : "") + "sous-jacente " + fmt(x.cNow, 2) + " % (" + trendW(x.cNow - x.c6, 0.1) + ") sur 6 mois" + (asset === "gold" ? " (protection contre l'inflation, mais pousse la Fed à durcir)" : " (oblige la Fed à rester ferme)")); } else miss.push("inflation");
    var y2 = d20("DGS2"); if (y2 !== null) add("Anticipations sur la Fed", y2 > 0.1 ? (asset === "gold" ? -1 : 1) : y2 < -0.1 ? (asset === "gold" ? 1 : -1) : 0, "taux à 2 ans " + (y2 >= 0 ? "+" : "−") + fmt(Math.abs(y2) * 100, 0) + " pb en 20 séances : le marché " + (y2 > 0.1 ? "repousse les baisses de taux" : y2 < -0.1 ? "anticipe davantage de baisses de taux" : "ne change guère ses anticipations"), 1.5); else miss.push("taux à 2 ans");
    var rr = d20("DFII10"); if (rr !== null) add("Taux réels", rr > 0.1 ? -1 : rr < -0.1 ? 1 : 0, "taux réel 10 ans " + (rr >= 0 ? "+" : "−") + fmt(Math.abs(rr) * 100, 0) + " pb en 20 séances" + (asset === "gold" ? " : coût d'opportunité de l'or " + (rr > 0 ? "en hausse" : "en baisse") : " : rendement réel offert par le dollar " + (rr > 0 ? "en hausse" : "en baisse")), asset === "gold" ? 2 : 1); else miss.push("taux réels");
    if (asset === "usd" && rr !== null) F[F.length - 1].s = -F[F.length - 1].s;
    var dx = fred("DXY"); if (dx && dx.hist && dx.hist.length > 21) { var dd = (dx.v / dx.hist[dx.hist.length - 21][1] - 1) * 100; add(asset === "gold" ? "Dollar" : "Tendance du dollar", asset === "gold" ? (dd > 1 ? -1 : dd < -1 ? 1 : 0) : (dd > 1 ? 1 : dd < -1 ? -1 : 0), "DXY " + pct(dd) + " en 20 séances", 1.5); } else miss.push("dollar");
    var vx = fred("VIXCLS"); if (vx) add("Risque / refuge", vx.v > 25 ? 1 : vx.v < 15 ? (asset === "gold" ? -1 : -1) : 0, "VIX " + fmt(vx.v, 1) + (vx.v > 25 ? " : stress, recherche de refuges" : vx.v < 15 ? " : marché calme, peu de demande de refuge" : " : niveau intermédiaire"), 1); else miss.push("VIX");
    var cot = asset === "gold" ? (AUTO.cot2 && AUTO.cot2.XAU && AUTO.cot2.XAU.g.mm) : null;
    if (asset === "gold") { if (cot && cot.idx1y !== null) add("Positionnement des fonds", cot.idx1y >= 85 ? -1 : cot.idx1y <= 15 ? 1 : 0, "gestionnaires de fonds à " + cot.idx1y + " % de leur fourchette d'un an" + (cot.idx1y >= 85 ? " : très chargés, risque de ventes" : cot.idx1y <= 15 ? " : peu chargés, place pour des achats" : ""), 1); else miss.push("COT détaillé"); }
    var sent = AUTO.retail && AUTO.retail.s ? AUTO.retail.s.XAUUSD : null;
    if (asset === "gold") { if (sent) add("Sentiment des particuliers", sent.long >= 70 ? -1 : sent.short >= 70 ? 1 : 0, Math.round(sent.long) + " % des particuliers acheteurs" + (sent.long >= 70 ? " : foule très acheteuse, lecture à contre-courant plutôt baissière" : sent.short >= 70 ? " : foule très vendeuse, lecture à contre-courant plutôt haussière" : " : pas d'excès"), 0.5); else miss.push("sentiment des particuliers"); }
    /* Confirmation par le prix */
    var pk = asset === "gold" ? "gold" : "dxy", ps = AUTO.daily && AUTO.daily[pk];
    var trend = ps && ps.c && ps.c.length > 21 ? (ps.c[ps.c.length - 1][1] / ps.c[ps.c.length - 21][1] - 1) * 100 : null;
    return { F: F, miss: miss, trend: trend };
  }
  function renderScenarios() {
    var box = $("scnBody"); if (!box || !AUTO) return;
    box.innerHTML = [["gold", "Or (XAU/USD)"], ["usd", "Dollar (DXY)"]].map(function (A) {
      var R = readFactors(A[0]), tot = 0, wt = 0;
      R.F.forEach(function (f) { tot += f.s * f.w; wt += f.w; });
      var sc = wt ? tot / wt : 0, view = sc > 0.25 ? "haussier" : sc < -0.25 ? "baissier" : "neutre";
      var contra = R.F.filter(function (f) { return f.s !== 0 && (sc > 0 ? f.s < 0 : sc < 0 ? f.s > 0 : false); });
      var conf = R.trend === null ? "prix indisponible" : (R.trend > 0.5 && view === "haussier") || (R.trend < -0.5 && view === "baissier") ? "le prix <b>confirme</b> (" + pct(R.trend) + " en 20 séances)" : (R.trend > 0.5 && view === "baissier") || (R.trend < -0.5 && view === "haussier") ? "le prix <b>contredit</b> les fondamentaux (" + pct(R.trend) + " en 20 séances) : soit les facteurs n'ont pas encore agi, soit le marché regarde autre chose" : "le prix n'a pas de tendance nette (" + pct(R.trend) + ")";
      var rr = fred("DFII10"), y2 = fred("DGS2"), dx = fred("DXY");
      var lvl = function (f, d) { return f ? fmt(f.v + d, 2) : "–"; };
      var up = A[0] === "gold" ? ["taux réel 10 ans sous " + lvl(rr, -0.15) + " %", "taux à 2 ans sous " + lvl(y2, -0.15) + " %", "DXY sous " + lvl(dx, -1.5)] : ["taux à 2 ans au-dessus de " + lvl(y2, 0.15) + " %", "taux réel 10 ans au-dessus de " + lvl(rr, 0.15) + " %", "inflation sous-jacente américaine en hausse au prochain IPC"];
      var dn = A[0] === "gold" ? ["taux réel 10 ans au-dessus de " + lvl(rr, 0.15) + " %", "DXY au-dessus de " + lvl(dx, 1.5), "fonds très chargés à l'achat (COT ≥ 85 %) qui commencent à vendre"] : ["taux à 2 ans sous " + lvl(y2, -0.15) + " %", "IPC ou emploi américains nettement sous les prévisions", "VIX en baisse sous 15 avec actions en hausse (moins de demande de refuge)"];
      return '<div class="pcard"><h3>' + A[1] + ' · lecture <span class="' + (view === "haussier" ? "up" : view === "baissier" ? "down" : "") + '">' + view.toUpperCase() + "</span></h3>" +
        '<ul class="advice" style="padding-top:0">' + R.F.map(function (f) { return '<li><b class="' + (f.s > 0 ? "up" : f.s < 0 ? "down" : "") + '">' + (f.s > 0 ? "↑" : f.s < 0 ? "↓" : "·") + "</b> <b>" + f.n + "</b> : " + f.t + "</li>"; }).join("") + "</ul>" +
        '<p class="hint" style="max-width:none"><b>Confirmation :</b> ' + conf + ".</p>" +
        (contra.length ? '<p class="hint" style="max-width:none"><b>Facteurs contradictoires :</b> ' + contra.map(function (f) { return f.n.toLowerCase(); }).join(", ") + ".</p>" : "") +
        (R.miss.length ? '<p class="hint" style="max-width:none"><b>Données manquantes :</b> ' + R.miss.join(", ") + ".</p>" : "") +
        '<div class="tbl"><table><thead><tr><th>Scénario</th><th>Ce qui le confirmerait</th></tr></thead><tbody><tr><td><b class="up">Haussier</b></td><td>' + up.join(" ; ") + '</td></tr><tr><td><b class="down">Baissier</b></td><td>' + dn.join(" ; ") + "</td></tr><tr><td><b>Neutre</b></td><td>les facteurs restent partagés et le prix reste dans sa fourchette des 20 dernières séances</td></tr></tbody></table></div>" +
        '<p class="hint" style="max-width:none">La lecture actuelle est <b>invalidée</b> si les conditions du scénario opposé se réalisent. Aucune probabilité chiffrée : le terminal n\'a pas encore assez d\'historique pour en calculer une honnêtement.</p></div>';
    }).join("");
    $("scnMeta").innerHTML = "calcul maison · " + (AUTO && AUTO.generated ? "robot " + badge(ageDays(AUTO.generated.slice(0, 10)) <= 1 ? "ok" : "old") : "");
  }

  /* =====================================================================
     PROBABILITÉS DE LA FED RECALCULÉES SELON LA MÉTHODE CME FEDWATCH (contrats à terme fed funds, CBOT)
     ===================================================================== */
  function fedWatchCalc(asOf) { /* asOf (AAAA-MM-JJ) : recalcul avec les clôtures de ce jour-là, pour le repricing */
    var Z = AUTO && AUTO.zq; if (!Z || Object.keys(Z).length < 4) return null;
    var cur = fedUp(); if (!cur) return null;
    var months = Object.keys(Z).sort().filter(function (ym) { return zqAt(Z[ym], asOf) !== null; }), today = asOf || iso(new Date());
    var meet = {}; MEETINGS.filter(function (m) { return m.c === "USD" && m.d > today; }).forEach(function (m) { meet[m.d.slice(0, 7)] = m; });
    var dim = function (ym) { var y = +ym.slice(0, 4), m = +ym.slice(5, 7); return new Date(Date.UTC(y, m, 0)).getUTCDate(); };
    var avg = {}; months.forEach(function (ym) { avg[ym] = 100 - zqAt(Z[ym], asOf); });
    var start = {}, end = {};
    /* Mois sans réunion : le taux moyen du mois est à la fois le début et la fin (« ancre ») */
    months.forEach(function (ym) { if (!meet[ym]) { start[ym] = end[ym] = avg[ym]; } });
    var nextYm = function (ym) { var y = +ym.slice(0, 4), m = +ym.slice(5, 7) + 1; if (m > 12) { m = 1; y++; } return y + "-" + String(m).padStart(2, "0"); };
    var prevYm = function (ym) { var y = +ym.slice(0, 4), m = +ym.slice(5, 7) - 1; if (m < 1) { m = 12; y--; } return y + "-" + String(m).padStart(2, "0"); };
    /* Mois avec réunion : à rebours depuis une ancre si le mois suivant n'a pas de réunion, sinon à partir de la fin du mois précédent */
    var out = [];
    months.forEach(function (ym) {
      var mt = meet[ym]; if (!mt || avg[ym] === undefined) return;
      var D = dim(ym), day = +mt.d.slice(8, 10), N = day, M = D - day;
      var nx = nextYm(ym), pv = prevYm(ym);
      if (avg[nx] !== undefined && !meet[nx]) { end[ym] = avg[nx]; start[ym] = (avg[ym] - (M / D) * end[ym]) / (N / D); }
      else if (end[pv] !== undefined) { start[ym] = end[pv]; end[ym] = (avg[ym] - (N / D) * start[ym]) / (M / D); }
      else if (avg[pv] !== undefined) { start[ym] = avg[pv]; end[ym] = (avg[ym] - (N / D) * start[ym]) / (M / D); }
      else return;
      out.push({ ym: ym, d: mt.d, t: mt.t, start: start[ym], end: end[ym], chg: end[ym] - start[ym] });
    });
    if (!out.length) return null;
    /* Arbre de probabilités : chaque réunion = deux issues voisines (méthode CME), combinées d'une réunion à l'autre */
    var dist = { 0: 1 }, res = [];
    out.forEach(function (o) {
      var steps = o.chg / 0.25, k = Math.floor(steps), r = steps - k, one = {}; one[k] = 1 - r; if (r > 1e-9) one[k + 1] = r;
      var nd = {}; Object.keys(dist).forEach(function (a) { Object.keys(one).forEach(function (b) { var s = +a + +b; nd[s] = (nd[s] || 0) + dist[a] * one[b]; }); });
      dist = nd;
      var cumul = Object.keys(dist).map(function (s) { return { s: +s, p: dist[s] }; }).filter(function (x) { return x.p > 0.005; }).sort(function (a, b) { return a.s - b.s; });
      res.push({ d: o.d, t: o.t, chg: o.chg, single: Object.keys(one).map(function (s) { return { s: +s, p: one[s] }; }), cumul: cumul, rate: o.end });
    });
    var lastT = months.map(function (ym) { return Z[ym].t; }).filter(Boolean).sort().pop();
    return { res: res, up: cur.v, asof: asOf || lastT, effr: avg[months[0]] };
  }
  function renderFedWatch() {
    var box = $("fwBody"); if (!box) return;
    var F = fedWatchCalc();
    if (!F) { box.innerHTML = '<p class="hint" style="padding:8px 12px">Contrats à terme fed funds pas encore relevés par le robot.</p>'; return; }
    var rng = function (s) { var u = F.up + s * 0.25; return fmt(u - 0.25, 2) + "–" + fmt(u, 2) + " %"; };
    var mv = function (s) { return s === 0 ? "maintien" : (s > 0 ? "hausse de " : "baisse de ") + fmt(Math.abs(s) * 0.25, 2) + " pt"; };
    var kal = typeof fedPath === "function" ? fedPath() : [];
    box.innerHTML = '<div class="tbl"><table><thead><tr><th>Réunion de la Fed</th><th>Issue la plus probable (cumulée)</th><th class="r">Probabilité</th><th class="r col-core">Taux implicite</th><th class="r col-core">Kalshi (médian)</th></tr></thead><tbody>' + F.res.map(function (r) {
      var best = r.cumul.slice().sort(function (a, b) { return b.p - a.p; })[0];
      var dt = parseD(r.d).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "2-digit" });
      var k = kal.filter(function (x) { return x.close && x.close.slice(0, 7) === r.d.slice(0, 7); })[0];
      return '<tr data-det="fw:' + r.d + '"><td><b>' + dt + "</b>" + (r.t ? " <small>(date provisoire)</small>" : "") + ' <span class="more">›</span></td><td>' + rng(best.s) + " <small>(" + mv(best.s) + " depuis aujourd'hui)</small></td><td class=\"r num\"><b>" + Math.round(best.p * 100) + ' %</b></td><td class="r num col-core">' + fmt(r.rate, 3) + ' %</td><td class="r num col-core">' + (k ? fmt(k.exp - 0.125, 3) + " %" : "–") + "</td></tr>";
    }).join("") + "</tbody></table></div>";
    var n0 = F.res[0], s0 = n0.single.slice().sort(function (a, b) { return b.p - a.p; });
    $("fwTxt").innerHTML = "Prochaine réunion (" + parseD(n0.d).toLocaleDateString("fr-FR", { day: "numeric", month: "long" }) + ") : " + s0.map(function (x) { return "<b>" + mv(x.s) + " " + Math.round(x.p * 100) + " %</b>"; }).join(" · ") + ". Taux effectif implicite ce mois-ci : " + fmt(F.effr, 3) + " %.";
    $("fwMeta").innerHTML = "contrats à terme CBOT (Yahoo, différé) · " + (F.asof ? kinTimeStr(F.asof) + " " + badge(Date.now() - Date.parse(F.asof) < 4 * 864e5 ? "ok" : "old") : "");
  }
  function detFedWatch(d) {
    var F = fedWatchCalc(); if (!F) return; var r = F.res.filter(function (x) { return x.d === d; })[0]; if (!r) return;
    var rng = function (s) { var u = F.up + s * 0.25; return fmt(u - 0.25, 2) + "–" + fmt(u, 2) + " %"; };
    return openDetail({ t: "Fed · réunion du " + parseD(d).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }), val: fmt(r.rate, 3) + " %", sub: "taux effectif implicite après la réunion (contrats à terme fed funds)",
      extra: '<h3>Fourchette de taux après cette réunion</h3><div class="tbl"><table><thead><tr><th>Fourchette cible</th><th class="r">Probabilité</th></tr></thead><tbody>' + r.cumul.map(function (c) { return "<tr><td>" + rng(c.s) + (c.s === 0 ? " <small>(actuelle)</small>" : "") + '</td><td class="r num">' + fmt(c.p * 100, 1) + " %</td></tr>"; }).join("") + "</tbody></table></div>" +
        '<h3>À cette réunion seule</h3><p>' + r.single.map(function (x) { return (x.s === 0 ? "pas de changement" : (x.s > 0 ? "+" : "−") + fmt(Math.abs(x.s) * 0.25, 2) + " pt par rapport au taux attendu juste avant") + " : " + fmt(x.p * 100, 1) + " %"; }).join(" ; ") + ".</p>",
      now: "Variation attendue à cette réunion : " + (r.chg >= 0 ? "+" : "−") + fmt(Math.abs(r.chg) * 100, 1) + " pb.",
      how: "Même méthode que l'outil CME FedWatch : prix des contrats à terme sur le taux des fonds fédéraux (CBOT) → taux moyen de chaque mois (100 − prix) → taux avant et après chaque réunion selon le nombre de jours → probabilités des deux issues voisines, combinées d'une réunion à l'autre. Les chiffres peuvent différer de quelques points de l'outil officiel (heure des prix, dates provisoires de 2027, arrondis).",
      src: "https://www.cmegroup.com/articles/2023/understanding-the-cme-group-fedwatch-tool-methodology.html", srcTxt: "méthode publiée par le CME" });
  }

  /* Flux des ETF d'or et demande physique : relevés automatiques + derniers chiffres officiels du World Gold Council (saisie datée) */
  var WGC = [
    { q: "T2 2026", pub: "2026-07-30", tot: 1269, totYoY: 0, jew: 278.2, bar: null, etf: -44.8, cb: 288.9, tech: null, src: "https://www.gold.org/goldhub/research/gold-demand-trends/gold-demand-trends-q2-2026", src2: "https://upstox.com/news/personal-finance/commodities/3-gold-demand-trends-in-q2-2026-jewellery-and-et-fs-fall-central-bank-buying-soars-411/article-198103/" },
    { q: "T1 2026", pub: "2026-04-30", tot: 1231, totYoY: 2, jew: null, bar: 474, etf: 62.4, cb: 244, tech: 82, src: "https://www.coinworld.com/news/precious-metals/world-gold-council-publishes-global-gold-demand-trends" }
  ];
  function etfFlows(tick) {
    var s = AUTO && AUTO.goldetf && AUTO.goldetf.snap && AUTO.goldetf.snap[tick + "_nq"]; if (!s || !s.length) return null;
    var fl = [];
    for (var i = 1; i < s.length; i++) {
      var a = s[i - 1], b = s[i]; if (!b.mcap) continue;
      /* flux = variation des parts en circulation × valeur ; parts inchangées = aucun flux (évite les faux flux dus au décalage prix / capitalisation) */
      var f = a.aum && b.aum ? (b.aum / a.aum - 1) * b.mcap / 1e9 : (a.mcap && a.px && b.px ? (b.mcap - a.mcap * (b.px / a.px)) / 1e9 : 0); if (Math.abs(f) > 1e-6) fl.push([b.d, f]);
    }
    return { last: s[s.length - 1], flows: fl, days: s.length };
  }
  function renderGoldDemand() {
    var box = $("gdBody"); if (!box) return;
    var g = etfFlows("GLD"), ia = etfFlows("IAU"), wl = AUTO && AUTO.wgc;
    var cols = WGC.slice(), autoQ = null;
    if (wl && wl.fig && wl.latest) {
      autoQ = wl.latest.replace(/^Q(\d) (\d{4})$/, "T$1 $2");
      var F = wl.fig, v = function (k) { return F[k] ? F[k].v : null; };
      cols = [{ q: autoQ, tot: v("tot"), jew: v("jew"), bar: v("bar"), etf: v("etf"), cb: v("cb"), tech: v("tech"), src: wl.url, auto: true }].concat(WGC.filter(function (w) { return w.q !== autoQ; }));
    }
    var W = cols[0];
    var n = function (v, d) { return v === null || v === undefined ? "–" : (v >= 0 && d ? "+" : "") + fmt(v, 1); };
    var etfRow = function (lab, e) {
      if (!e) return "<tr><td>" + lab + '</td><td colspan="3"><small>pas encore relevé</small></td></tr>';
      var f5 = e.flows.slice(-5).reduce(function (a, x) { return a + x[1]; }, 0);
      return "<tr><td><b>" + lab + '</b></td><td class="r num">' + fmt(e.last.mcap / 1e9, 1) + ' Md $</td><td class="r num">' + (e.flows.length ? '<span class="' + cls(f5) + '">' + (f5 >= 0 ? "+" : "−") + fmt(Math.abs(f5), 2) + " Md $</span> <small>(" + e.flows.length + " j)</small>" : "<small>mémoire en construction (" + e.days + " relevé" + (e.days > 1 ? "s" : "") + ")</small>") + '</td><td><small>' + shortD(e.last.d) + "</small></td></tr>";
    };
    box.innerHTML = '<div class="pgrid"><div class="pcard"><h3>Flux des ETF d\'or <span class="nat nat-diffr">AUTO</span></h3><div class="tbl"><table><thead><tr><th>ETF</th><th class="r">Taille</th><th class="r">Flux récents</th><th>Relevé</th></tr></thead><tbody>' + etfRow("GLD (SPDR)", g) + etfRow("IAU (iShares)", ia) + "</tbody></table></div>" +
      '<p class="hint" style="max-width:none">Flux = variation de la taille du fonds qui ne vient pas du prix (taille d\'aujourd\'hui − taille d\'hier × variation du cours) : de l\'argent qui entre (+) ou sort (−). Taille relevée chaque jour par le robot (Nasdaq) ; les flux apparaissent à partir du deuxième jour de bourse relevé.</p>' +
      (W && W.etf !== null && W.etf !== undefined ? '<p class="hint" style="max-width:none">ETF d\'or dans le monde au ' + W.q + " : <b class=\"" + cls(W.etf) + "\">" + (W.etf >= 0 ? "+" : "−") + fmt(Math.abs(W.etf), 0) + " t</b> (World Gold Council" + (W.auto ? ", lu automatiquement" : "") + ").</p>" : "") + "</div>" +
      '<div class="pcard"><h3>Demande physique (World Gold Council) <span class="nat ' + (W && W.auto ? 'nat-diffr">AUTO' : 'nat-manuel">MANUEL') + '</span></h3>' +
      '<div class="tbl"><table><thead><tr><th>Tonnes</th>' + cols.map(function (w) { return '<th class="r">' + w.q + (w.auto ? " <small>auto</small>" : "") + "</th>"; }).join("") + "</tr></thead><tbody>" +
      [["Demande totale", "tot"], ["Bijouterie", "jew"], ["Lingots et pièces", "bar"], ["ETF", "etf"], ["Banques centrales", "cb"], ["Technologie", "tech"]].map(function (r) { return "<tr><td>" + r[0] + "</td>" + cols.map(function (w) { return '<td class="r num">' + n(w[r[1]], r[1] === "etf") + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table></div>" +
      '<p class="hint" style="max-width:none">Chiffres trimestriels du rapport « Gold Demand Trends » : la dernière édition est <b>lue automatiquement</b> par le robot dans le résumé public du World Gold Council (colonne « auto ») dès sa parution ; les colonnes plus anciennes restent pour comparer. <a href="' + (W && W.src ? esc(W.src) : "https://www.gold.org/goldhub/research/gold-demand-trends") + '" target="_blank" rel="noopener">Rapport</a></p></div></div>';
  }
  /* ---------- Rendu groupé ---------- */
  function renderTerminal() { renderScore(); renderDesk(); renderDiff(); renderCal(); renderCons(); renderCom(); renderPM(); renderSent(); drawMap(); }
  function renderFx2() { renderHeat(); renderCorr(); renderVol(); renderPiv(); conv(); }
  Array.prototype.forEach.call(document.querySelectorAll(".seg button[data-hw]"), function (b, i, all) {
    b.addEventListener("click", function () {
      hmWin = parseInt(b.getAttribute("data-hw"), 10);
      Array.prototype.forEach.call(document.querySelectorAll(".seg button[data-hw]"), function (x) { x.setAttribute("aria-pressed", String(x === b)); });
      renderHeat();
    });
  });
  $("hmTVfx").addEventListener("click", function () { tvEmbed($("hmTVBox"), "embed-widget-forex-heat-map.js", { width: "100%", height: 420, currencies: ["EUR", "USD", "JPY", "GBP", "CHF", "AUD", "CAD", "NZD"], isTransparent: true, colorTheme: "dark", locale: "fr" }, "Carte TradingView"); });
  $("hmTVspx").addEventListener("click", function () { tvEmbed($("hmTVBox"), "embed-widget-stock-heatmap.js", { dataSource: "SPX500", grouping: "sector", blockSize: "market_cap_basic", blockColor: "change", locale: "fr", colorTheme: "dark", hasTopBar: false, isZoomEnabled: true, width: "100%", height: 460 }, "Carte TradingView"); });

  /* DXY : le vrai indice (ICE, clôture via Yahoo) quand le robot l'a ; sinon le recalcul à partir des taux BCE, étiqueté */
  function preferRealDxy() {
    var F = AUTO && AUTO.fred, d = AUTO && AUTO.daily && AUTO.daily.dxy; if (!F || !d || !d.c || d.c.length < 60) return;
    var last = d.c[d.c.length - 1]; if (ageDays(last[0]) > 6) return;
    if (F.DXY && !F.DXY.real) F.DXY_BCE = F.DXY;
    var bce = F.DXY_BCE;
    F.DXY = { v: last[1], asof: last[0], hist: d.c, real: true, via: "ICE, clôture (Yahoo Finance, non officiel)" + (bce ? " · recalcul BCE : " + fmt(bce.v, 2) + " au " + shortD(bce.asof) : "") };
    DET.DXY[3] = "Valeur du dollar face à 6 grandes devises (euro surtout). Ici : clôture du vrai indice ICE relevée par le robot (Yahoo Finance) ; à défaut, recalculé avec les taux de la BCE (même formule officielle).";
  }
  function applyFomc() {
    var F = AUTO && AUTO.fomc; if (!F || F.length < 4 || applyFomc.done) return;
    for (var i = MEETINGS.length - 1; i >= 0; i--) if (MEETINGS[i].c === "USD" && MEETINGS[i].d >= F[0]) MEETINGS.splice(i, 1);
    F.forEach(function (d) { MEETINGS.push({ d: d, b: "Fed", c: "USD" }); });
    MEETINGS.sort(function (a, b) { return a.d < b.d ? -1 : 1; });
    applyFomc.done = true; renderAgenda();
  }
  /* ===== Zone euro : écarts de taux contre le Bund, fragmentation ; déficits publics ; MOVE ===== */
  var EZC = { FR: "#4da3ff", IT: "#3ddc97", ES: "#f2b01e", PT: "#c084fc", GR: "#ff7a6e", BE: "#9aa4b2" }, ezView = "1y", ezHide = {};
  var EZFR = { FR: "France", IT: "Italie", ES: "Espagne", PT: "Portugal", GR: "Grèce", BE: "Belgique", NL: "Pays-Bas", AT: "Autriche", IE: "Irlande", FI: "Finlande", DE: "Allemagne", EL: "Grèce", SK: "Slovaquie", BG: "Bulgarie", HR: "Croatie", LV: "Lettonie", SI: "Slovénie", MT: "Malte", EE: "Estonie", LT: "Lituanie", LU: "Luxembourg", CY: "Chypre" };
  function bp(v, sign) { if (typeof v !== "number") return "–"; var a = Math.round(Math.abs(v)); return (sign ? (v > 0 ? "+" : v < 0 ? "−" : "") : (v < 0 ? "−" : "")) + a + " pb"; }
  function rk(p) { return typeof p === "number" ? p + "/100" : "–"; }
  function mLab(m) { var d = new Date(m.slice(0, 7) + "-01T00:00:00"); return d.toLocaleDateString("fr-FR", { month: "short", year: "numeric" }); }
  var MOFR = { October: "oct.", November: "nov.", December: "déc.", January: "janv.", February: "févr.", March: "mars", April: "avr.", May: "mai", June: "juin", July: "juil.", August: "août", September: "sept." };
  function ezData() { return AUTO && AUTO.ezspread && AUTO.ezspread.cc && AUTO.ezspread.cc.length ? AUTO.ezspread : null; }
  function ezBy(c) { var E = ezData(); return E ? E.cc.filter(function (r) { return r.cc === c; })[0] : null; }
  function fragState() { var R = AUTO && AUTO.frag && AUTO.frag.rule; return R || null; }
  function stCls(st) { return st === "Fragmentation" ? "down" : st === "Tension" ? "amb" : "up"; }
  function renderEzone() {
    if (!$("ezTbl")) return;
    var E = ezData(), F = (AUTO && AUTO.frag) || {}, R = F.rule;
    if (!E) { $("ezState").innerHTML = '<p class="note pad">Pas encore de données : le robot les ajoute à son prochain passage.</p>'; $("ezTbl").innerHTML = ""; $("ezChart").innerHTML = ""; $("ezMeta").textContent = "robot : en attente"; return; }
    var s1 = srcOf("ez.quotes"), de = E.de || {};
    $("ezMeta").innerHTML = "Bund " + (typeof de.y === "number" ? fmt(de.y, 2) + " %" : "–") + (de.t ? " · " + shortD(de.t.slice(0, 10)) + " " + badge(s1 && s1.ok ? fresh(de.t.slice(0, 10), "daily") : "old") : "");
    /* État de la zone euro */
    if (R) {
      var c = stCls(R.state);
      $("ezState").innerHTML = '<div class="ez-state ' + c + '" data-det="frag:1"><div><small>État de la zone euro (règle du terminal)</small><b>' + esc(R.state) + '</b><span>' + R.score + " point" + (R.score > 1 ? "s" : "") + " sur " + R.max + ' · détail ›</span></div><ul>' +
        R.crit.map(function (k) { return '<li><span class="pts p' + k.pts + '">' + (k.pts ? "+" + k.pts : "0") + "</span>" + esc(k.l) + " : <b>" + esc(k.v) + "</b></li>"; }).join("") + "</ul></div>" +
        '<p class="hint pad">Seuils : 0 à 2 points = calme ; 3 à 4 = tension ; 5 et plus = fragmentation. ' + (R.state === "Calme" ? "Les écarts et le stress souverain sont dans leur zone habituelle." : R.state === "Tension" ? "Plusieurs signaux de tension : surveillez l'écart France − Allemagne et Italie − Allemagne, et l'euro." : "<b>Plusieurs signaux de fragmentation en même temps</b> : historiquement, l'euro souffre et la BCE peut être poussée à agir (TPI).") + "</p>";
    } else $("ezState").innerHTML = "";
    /* Tableau des écarts */
    $("ezTbl").innerHTML = '<thead><tr><th>Pays</th><th class="r">10 ans</th><th class="r" title="Rendement du pays − rendement allemand">Écart vs Bund</th><th class="r">1 j</th><th class="r">5 j</th><th class="r">20 j</th><th class="r" title="Rang de l\'écart actuel sur un an (0 = plus bas, 100 = plus haut)">Rang 1 an</th><th class="r" title="Rang par rapport aux moyennes mensuelles officielles de la BCE depuis 2005">Rang depuis 2005</th><th class="r">Record (mois)</th></tr></thead><tbody>' +
      E.cc.map(function (r) {
        var ch = function (v) { return typeof v === "number" ? '<span class="' + (v > 0 ? "down" : v < 0 ? "up" : "") + '">' + bp(v, 1) + "</span>" : "–"; };
        return '<tr data-det="ez:' + r.cc + '"><td><b>' + esc(r.name) + '</b> <span class="more">›</span>' + (r.src && r.src !== "CNBC" ? ' <span class="pill">' + esc(r.src) + "</span>" : "") + '</td><td class="r num">' + (typeof r.y === "number" ? fmt(r.y, 2) + " %" : "–") + '</td><td class="r num"><b>' + bp(r.bp) + '</b></td><td class="r num">' + ch(r.d1) + '</td><td class="r num">' + ch(r.d5) + '</td><td class="r num">' + ch(r.d20) + '</td><td class="r num">' + rk(r.p1y) + '</td><td class="r num">' + rk(r.plong) + '</td><td class="r num">' + (r.maxlong ? bp(r.maxlong[1]) + " <small>" + esc(mLab(r.maxlong[0])) + "</small>" : "–") + "</td></tr>";
      }).join("") + "</tbody>";
    drawEz();
    /* SovCISS */
    var sv = F.sov, ci = F.ciss, cc = F.cc || {};
    if (sv) {
      var order = Object.keys(cc).sort(function (a, b) { return (cc[b].p || 0) - (cc[a].p || 0); });
      $("ezSov").innerHTML = '<div class="tiles"><div class="tile" data-det="sov:U2"><small>SovCISS zone euro <span class="more">›</span></small><b>' + fmt(sv.v, 3) + '</b><span class="dl">rang ' + rk(sv.p) + " depuis " + (sv.since || "2008").slice(0, 4) + '</span><span class="asof">au ' + shortD(sv.d) + " " + badge(F.stale ? "old" : fresh(sv.d, "daily")) + "</span></div>" +
        (ci ? '<div class="tile" data-det="sov:CISS"><small>Stress systémique CISS <span class="more">›</span></small><b>' + fmt(ci.v, 3) + '</b><span class="dl">rang ' + rk(ci.p) + '</span><span class="asof">au ' + shortD(ci.d) + "</span></div>" : "") +
        order.slice(0, 6).map(function (k) { var x = cc[k]; return '<div class="tile" data-det="sov:' + k + '"><small>' + esc(EZFR[k] || k) + ' <span class="more">›</span></small><b class="' + ((x.p || 0) >= 90 ? "down" : (x.p || 0) >= 75 ? "amb" : "") + '">' + fmt(x.v, 3) + '</b><span class="dl">rang ' + rk(x.p) + '</span><span class="asof">au ' + shortD(x.d) + "</span></div>"; }).join("") + "</div>" +
        '<p class="hint pad">Indice de stress souverain de la BCE (0 = aucun stress, 1 = stress maximal) : il combine rendements, écarts, volatilité et liquidité des obligations d\'État. Le rang compare la valeur actuelle à tout l\'historique depuis 2008 (crise de la dette 2011-2012 comprise). Rang ≥ 90 = stress rare.</p>';
    } else $("ezSov").innerHTML = '<p class="note pad">Indice SovCISS indisponible au dernier passage du robot.</p>';
    /* TARGET */
    var T = F.tgb;
    if (T) {
      var ks = ["DE", "IT", "ES", "FR", "GR", "PT", "NL", "BE"].filter(function (k) { return T[k]; });
      $("ezTgb").innerHTML = '<thead><tr><th>Banque centrale</th><th class="r">Solde (Md€)</th><th class="r">3 mois</th><th class="r">12 mois</th><th class="r">Au</th></tr></thead><tbody>' + ks.map(function (k) {
        var x = T[k], d = function (v) { return typeof v === "number" ? (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(Math.round(v)).toLocaleString("fr-FR") : "–"; };
        return '<tr data-det="tgb:' + k + '"><td><b>' + esc(EZFR[k] || k) + '</b> <span class="more">›</span></td><td class="r num ' + (x.v >= 0 ? "up" : "down") + '">' + d(x.v) + '</td><td class="r num">' + d(x.d3) + '</td><td class="r num">' + d(x.d12) + '</td><td class="r">' + esc(mLab(x.d)) + "</td></tr>";
      }).join("") + '</tbody><caption class="cap">Solde positif = la banque centrale du pays prête au reste de l\'Eurosystème (l\'argent afflue, ex. Allemagne) ; solde qui plonge = les capitaux quittent le pays. En 2011-2012, la chute des soldes italien et espagnol a signalé la fragmentation. Mensuel (BCE).</caption>';
    } else $("ezTgb").innerHTML = "";
  }
  function drawEz() {
    var E = ezData(); if (!E || !$("ezChart")) return;
    var rows = E.cc.filter(function (r) { return EZC[r.cc] && (ezView === "1y" ? r.hist : r.long); });
    var ax = []; rows.forEach(function (r) { (ezView === "1y" ? r.hist : r.long).forEach(function (p) { if (ax.indexOf(p[0]) < 0) ax.push(p[0]); }); }); ax.sort();
    var ser = rows.filter(function (r) { return !ezHide[r.cc]; }).map(function (r) { var m = {}; (ezView === "1y" ? r.hist : r.long).forEach(function (p) { m[p[0]] = p[1]; }); return { pts: ax.map(function (d, i) { return [i, m[d] === undefined ? null : m[d]]; }), c: EZC[r.cc], w: 1.6 }; });
    var n = ax.length, xl = ax.map(function (d, i) { return i === 0 || i === n - 1 || i === Math.floor(n / 2) ? (ezView === "1y" ? shortD(d) : d.slice(0, 4)) : ""; });
    lineChart($("ezChart"), 640, 220, ser, { n: n, xl: xl, lab: ax.map(function (d) { return ezView === "1y" ? longD(d) : mLab(d); }), zero: true });
    $("ezLeg").innerHTML = rows.map(function (r) { return '<button type="button" class="' + (ezHide[r.cc] ? "off" : "") + '" data-c="' + r.cc + '"><i style="background:' + EZC[r.cc] + '"></i>' + esc(r.name) + " − Allemagne</button>"; }).join("") + '<span class="hint">en points de base ; touchez un pays pour le masquer</span>';
  }
  function initEz() {
    if (!$("ezTabs")) return;
    $("ezTabs").addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return; ezView = b.getAttribute("data-v"); [].forEach.call($("ezTabs").querySelectorAll("button"), function (x) { x.className = x === b ? "on" : ""; }); drawEz(); });
    $("ezLeg").addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return; var c = b.getAttribute("data-c"); ezHide[c] = !ezHide[c]; drawEz(); });
    if ($("defEu")) $("defEu").addEventListener("click", function (e) { var th = e.target.closest("th[data-s]"); if (!th) return; defSort = th.getAttribute("data-s"); renderDeficits(); });
  }
  var defSort = "b9";
  function renderDeficits() {
    if (!$("defEu")) return;
    var D = AUTO && AUTO.deficits; if (!D) { $("defTiles").innerHTML = '<p class="note pad">Pas encore de données : le robot les ajoute à son prochain passage.</p>'; $("defMeta").textContent = "robot : en attente"; return; }
    var bn = function (v, cur) { return typeof v === "number" ? Math.abs(v).toLocaleString("fr-FR", { maximumFractionDigits: 0 }) + " " + cur : "–"; };
    var t = "", U = D.us, K = D.uk, EA = null, EAk = null;
    if (D.eu) Object.keys(D.eu).forEach(function (g) { if (/^EA/.test(g) && (!EAk || g > EAk)) { EAk = g; EA = D.eu[g]; } });
    if (U) t += '<div class="tile" data-det="def:US"><small>États-Unis · ' + esc(mLab(U.d)) + ' <span class="more">›</span></small><b class="' + (U.m > 0 ? "down" : "up") + '">' + (U.m > 0 ? "déficit " : "excédent ") + bn(U.m, "Md$") + '</b><span class="dl">sur 12 mois : ' + (typeof U.r12 === "number" ? "déficit " + bn(U.r12, "Md$") : "–") + '</span><span class="asof">exercice ' + esc(U.fy) + " à date : " + bn(U.ytd, "Md$") + (typeof U.pytd === "number" ? " (" + (U.ytd > U.pytd ? "plus" : "moins") + " que l'an dernier : " + bn(U.pytd, "Md$") + ")" : "") + "</span></div>";
    if (K) t += '<div class="tile" data-det="def:GB"><small>Royaume-Uni · ' + esc(mLab(K.d)) + ' <span class="more">›</span></small><b class="' + (K.m > 0 ? "down" : "up") + '">' + (K.m > 0 ? "emprunt " : "excédent ") + bn(K.m, "Md£") + '</b><span class="dl">sur 12 mois : ' + bn(K.r12, "Md£") + '</span><span class="asof">exercice (avril →) : ' + bn(K.ytd, "Md£") + (typeof K.pytd === "number" ? " (an dernier : " + bn(K.pytd, "Md£") + ")" : "") + "</span></div>";
    if (EA) { var yrs = Object.keys(EA.b9 || {}).sort(), y = yrs[yrs.length - 1], q = D.euq && D.euq[EAk], qk = q ? Object.keys(q).sort().pop() : null;
      t += '<div class="tile" data-det="def:' + EAk + '"><small>Zone euro · ' + esc(y) + ' <span class="more">›</span></small><b class="' + (EA.b9[y] <= -3 ? "down" : EA.b9[y] < 0 ? "amb" : "up") + '">' + fmt(EA.b9[y], 1) + ' % du PIB</b><span class="dl">dette ' + (EA.gd && EA.gd[y] ? fmt(EA.gd[y], 1) + " %" : "–") + '</span><span class="asof">' + (qk ? "dernier trimestre (" + esc(qk.replace("-", " ")) + ") : " + fmt(q[qk], 1) + " %" : "") + "</span></div>"; }
    $("defTiles").innerHTML = t ? '<div class="tiles">' + t + "</div>" : "";
    var se = srcOf("es.edp"); $("defMeta").innerHTML = se && se.asof ? "Eurostat " + se.asof.slice(0, 4) + " · " + badge(se.ok ? "ok" : "old") : "robot";
    /* OCDE */
    var O = D.oecd;
    if (O && O.cc) {
      var Y = O.yr || new Date().getFullYear(), cols = [Y - 2, Y - 1, Y, Y + 1], NM = { US: "États-Unis", EA: "Zone euro", JP: "Japon", GB: "Royaume-Uni", CA: "Canada", AU: "Australie", NZ: "Nouvelle-Zélande", CH: "Suisse" };
      $("defOecd").innerHTML = '<thead><tr><th>Économie</th>' + cols.map(function (c) { return '<th class="r">Solde ' + c + (c >= Y ? " <small>prév.</small>" : c === Y - 1 ? " <small>est.</small>" : "") + "</th>"; }).join("") + '<th class="r">Dette ' + (Y - 1) + "</th><th>Lecture (" + Y + ")</th></tr></thead><tbody>" +
        ["US", "EA", "JP", "GB", "CA", "AU", "NZ", "CH"].filter(function (k) { return O.cc[k]; }).map(function (k) {
          var x = O.cc[k], b = x.bal || {}, dv = (x.debt || {})[String(Y - 1)], cur = b[String(Y)], prv = b[String(Y - 1)];
          var lec = typeof cur !== "number" ? "" : cur >= 0 ? "excédent" : cur > -3 ? "déficit modéré" : "<b class=\"down\">déficit élevé (> 3 %)</b>";
          if (typeof cur === "number" && typeof prv === "number") lec += cur < prv - 0.3 ? " · se creuse" : cur > prv + 0.3 ? " · se réduit" : " · stable";
          return "<tr><td><b>" + NM[k] + "</b></td>" + cols.map(function (c) { var v = b[String(c)]; return '<td class="r num ' + (typeof v !== "number" ? "" : v <= -3 ? "down" : v < 0 ? "amb" : "up") + '">' + (typeof v === "number" ? fmt(v, 1) + " %" : "–") + "</td>"; }).join("") + '<td class="r num">' + (typeof dv === "number" ? fmt(dv, 0) + " %" : "–") + "</td><td>" + lec + "</td></tr>";
        }).join("") + '</tbody><caption class="cap">' + esc(O.ed || "OCDE, Perspectives économiques") + " · solde en % du PIB (négatif = déficit) ; dette brute des administrations en % du PIB (définition OCDE, différente de la dette « Maastricht »).</caption>";
    } else $("defOecd").innerHTML = '<tbody><tr><td>OCDE indisponible au dernier passage du robot.</td></tr></tbody>';
    /* Zone euro */
    var A = D.eu;
    if (A) {
      var keys = Object.keys(A).filter(function (g) { return g !== "EU27_2020" && !/^EA/.test(g); }), y0 = null;
      keys.forEach(function (g) { Object.keys(A[g].b9 || {}).forEach(function (yy) { if (!y0 || yy > y0) y0 = yy; }); });
      var yP = String(+y0 - 1), Qk = D.euq || {};
      keys.sort(function (a, b) { var va = defSort === "gd" ? -((A[a].gd || {})[y0] || 0) : ((A[a].b9 || {})[y0] || 0), vb = defSort === "gd" ? -((A[b].gd || {})[y0] || 0) : ((A[b].b9 || {})[y0] || 0); return va - vb; });
      if (EAk) keys.unshift(EAk);
      $("defSortLab").textContent = "· triés par " + (defSort === "gd" ? "dette" : "déficit") + " (touchez l'en-tête pour changer)";
      $("defEu").innerHTML = '<thead><tr><th>Pays</th><th class="r" data-s="b9" style="cursor:pointer">Solde ' + y0 + ' ▾</th><th class="r">Solde ' + yP + '</th><th class="r">Dernier trim.</th><th class="r" data-s="gd" style="cursor:pointer">Dette ' + y0 + " ▾</th><th>Règles UE</th></tr></thead><tbody>" + keys.map(function (g) {
        var x = A[g], b = (x.b9 || {})[y0], bp_ = (x.b9 || {})[yP], d = (x.gd || {})[y0], qq = Qk[g], qk = qq ? Object.keys(qq).sort().pop() : null;
        var fl = []; if (typeof b === "number" && b < -3) fl.push('<span class="pill bad">déficit > 3 %</span>'); if (typeof d === "number" && d > 60) fl.push('<span class="pill warn">dette > 60 %</span>'); if (!fl.length) fl.push('<span class="pill okp">dans les règles</span>');
        var nm = /^EA/.test(g) ? "Zone euro (" + g + ")" : (x.name || g).replace("Euro area", "Zone euro");
        return '<tr data-det="def:' + g + '"' + (/^EA/.test(g) ? ' class="hl"' : "") + "><td><b>" + esc(EZFR[g] || nm) + '</b> <span class="more">›</span></td><td class="r num ' + (typeof b !== "number" ? "" : b <= -3 ? "down" : b < 0 ? "amb" : "up") + '">' + (typeof b === "number" ? fmt(b, 1) + " %" : "–") + '</td><td class="r num">' + (typeof bp_ === "number" ? fmt(bp_, 1) + " %" : "–") + '</td><td class="r num">' + (qk && typeof qq[qk] === "number" ? fmt(qq[qk], 1) + " % <small>" + esc(qk.replace("-", " ")) + "</small>" : "–") + '</td><td class="r num">' + (typeof d === "number" ? fmt(d, 1) + " %" : "–") + "</td><td>" + fl.join(" ") + "</td></tr>";
      }).join("") + '</tbody><caption class="cap">Eurostat (notification de déficit excessif), données annuelles ; dernier trimestre corrigé des variations saisonnières quand disponible. ' + keys.filter(function (g) { var b = (A[g].b9 || {})[y0]; return !/^EA/.test(g) && typeof b === "number" && b < -3; }).length + " pays de la zone euro au-delà de 3 % de déficit en " + y0 + ".</caption>";
    }
  }
  function renderMove() {
    var M = AUTO && AUTO.move, el = $("moveTile"); if (!el) return;
    if (!M || typeof M.v !== "number") { el.innerHTML = '<small>MOVE (volatilité obligataire)</small><b>–</b><span class="asof">indisponible</span>'; return; }
    var h = M.hist ? M.hist.slice(-40).map(function (p) { return { v: p[1] }; }) : null;
    el.innerHTML = '<small>MOVE (vol. obligataire) <span class="more">›</span></small><b class="' + (M.v >= 130 ? "down" : M.v >= 100 ? "amb" : "") + '">' + fmt(M.v, 1) + "</b>" + (typeof M.d1 === "number" ? '<span class="dl ' + (M.d1 > 0 ? "down" : "up") + '">' + (M.d1 >= 0 ? "+" : "−") + fmt(Math.abs(M.d1), 1) + "</span>" : "") + (h && h.length > 3 ? spark(h) : "") + '<span class="asof">au ' + shortD(M.d) + (M.stale ? " " + badge("old") : "") + " · rang 1 an " + rk(M.p1y) + "</span>";
  }
  function moveLine() {
    var M = AUTO && AUTO.move; if (!M || typeof M.v !== "number") return "";
    return "MOVE à " + fmt(M.v, 0) + " : " + (M.v < 80 ? "obligations américaines calmes." : M.v < 100 ? "volatilité obligataire normale." : M.v < 130 ? "<b>obligations agitées</b> : taux plus imprévisibles, l'or et le dollar bougent davantage." : "<b>stress obligataire élevé</b> (niveau de crise) : prudence sur les tailles de position.");
  }
  function detEz(key) {
    var k = key.split(":"), type = k[0], id = k[1], F = (AUTO && AUTO.frag) || {};
    if (type === "ez") {
      var r = ezBy(id); if (!r) return;
      return openDetail({ t: "Écart " + r.name + " − Allemagne (10 ans)", val: bp(r.bp), sub: (typeof r.y === "number" ? r.name + " " + fmt(r.y, 2) + " % · Bund " + fmt(AUTO.ezspread.de.y, 2) + " % · " : "") + (r.t ? "au " + shortD(String(r.t).slice(0, 10)) + " · " : "") + esc(r.src || ""),
        chart: r.long && r.long.length ? r.long : r.hist, zero: true,
        now: [typeof r.d20 === "number" ? "Sur 20 séances, l'écart a " + (r.d20 > 0 ? "augmenté" : "baissé") + " de " + bp(Math.abs(r.d20)) + "." : "", typeof r.p1y === "number" ? "Rang sur un an : " + r.p1y + "/100 (plus bas " + bp(r.lo1y) + ", plus haut " + bp(r.hi1y) + ")." : "", typeof r.plong === "number" ? "Rang depuis " + (r.since || "2005").slice(0, 4) + " (moyennes mensuelles BCE) : " + r.plong + "/100 ; record " + bp(r.maxlong[1]) + " en " + mLab(r.maxlong[0]) + "." : "", r.irs ? "Dernière moyenne mensuelle officielle (BCE, " + mLab(r.irs[0]) + ") : " + bp(r.irs[1]) + "." : ""].filter(Boolean).join(" "),
        what: "La prime que les investisseurs exigent pour prêter 10 ans à " + r.name + " plutôt qu'à l'Allemagne, jugée la plus sûre de la zone euro. 100 points de base = 1 point de pourcentage.",
        how: "Un écart qui monte vite = inquiétude sur les finances publiques ou la politique du pays (élections, budget, note de crédit). Si plusieurs écarts montent ensemble, on parle de fragmentation : souvent négatif pour l'euro (EUR/USD) et favorable aux valeurs refuges comme l'or. Un écart qui se resserre = confiance qui revient.",
        src: "https://data.ecb.europa.eu/data/datasets/IRS", srcTxt: "BCE (officiel, mensuel) ; rendements du jour : CNBC (secondaire, différé)" });
    }
    if (type === "frag") {
      var R = F.rule; if (!R) return;
      return openDetail({ t: "Fragmentation de la zone euro", val: esc(R.state), sub: R.score + " point(s) sur " + R.max + " · règle fixe du terminal",
        extra: '<h3>Critères</h3><div class="tbl"><table><tbody>' + R.crit.map(function (c) { return "<tr><td>" + esc(c.l) + '</td><td class="r num"><b>' + esc(c.v) + '</b></td><td class="r">' + (c.pts ? "+" + c.pts : "0") + " pt</td><td><small>" + esc(c.r) + "</small></td></tr>"; }).join("") + "</tbody></table></div>",
        what: "La fragmentation, c'est quand les pays de la zone euro empruntent à des conditions de plus en plus différentes : les écarts de taux s'écartent, le stress souverain monte, les capitaux fuient le Sud vers le Nord (soldes TARGET). La politique de la BCE ne se transmet alors plus de la même manière partout.",
        how: "0 à 2 points = calme ; 3 à 4 = tension ; 5 et plus = fragmentation. Ce n'est qu'une règle de lecture transparente : regardez chaque critère. En cas de fragmentation « désordonnée », la BCE peut acheter les obligations du pays touché avec son instrument TPI (créé en juillet 2022).",
        src: R.tpi, srcTxt: "BCE, communiqué de création du TPI" });
    }
    if (type === "sov") {
      var x = id === "U2" ? F.sov : id === "CISS" ? F.ciss : (F.cc || {})[id]; if (!x) return;
      return openDetail({ t: id === "U2" ? "Stress souverain zone euro (SovCISS)" : id === "CISS" ? "Stress systémique zone euro (CISS)" : "Stress souverain : " + (EZFR[id] || id), val: fmt(x.v, 3), sub: "rang " + rk(x.p) + " depuis 2008 · au " + shortD(x.d),
        chart: x.hist, now: (typeof x.d20 === "number" ? "Variation sur 20 séances : " + (x.d20 >= 0 ? "+" : "−") + fmt(Math.abs(x.d20), 3) + ". " : "") + (x.max ? "Record : " + fmt(x.max[1], 3) + " le " + longD(x.max[0]) + "." : ""),
        what: id === "CISS" ? "Indice de stress de tout le système financier de la zone euro (actions, obligations, monnaie, change, banques), calculé chaque jour par la BCE." : "Indice de la BCE qui mesure le stress sur les obligations d'État : niveaux de rendement, écarts, volatilité, liquidité, à 2, 5 et 10 ans.",
        how: "Entre 0 et 1 : plus c'est haut, plus il y a de stress. Comparez au rang : au-dessus de 90/100, le stress n'a été dépassé que dans les grandes crises (2011-2012, 2020, 2022).", src: "https://data.ecb.europa.eu/data/datasets/CISS", srcTxt: "BCE, quotidien" });
    }
    if (type === "tgb") {
      var tg = (F.tgb || {})[id]; if (!tg) return;
      return openDetail({ t: "Solde TARGET : " + (EZFR[id] || id), val: Math.round(tg.v).toLocaleString("fr-FR") + " Md€", sub: "fin " + mLab(tg.d) + " · BCE, mensuel", chart: tg.hist, zero: true,
        what: "Créance (+) ou dette (−) de la banque centrale nationale envers le reste de l'Eurosystème, née des paiements entre pays.", how: "Quand les capitaux fuient un pays (Italie, Espagne) vers un pays sûr (Allemagne), le solde du premier baisse et celui du second monte : signe de fragmentation financière.", src: "https://data.ecb.europa.eu/data/datasets/TGB", srcTxt: "BCE" });
    }
    if (type === "def") {
      var D = AUTO.deficits || {};
      if (id === "US" && D.us) { var U = D.us; return openDetail({ t: "Déficit fédéral américain", val: (U.m > 0 ? "déficit " : "excédent ") + Math.abs(U.m).toLocaleString("fr-FR") + " Md$", sub: "mois de " + mLab(U.d) + " · Trésor américain (Monthly Treasury Statement)", chart: (U.months || []).map(function (m) { return [MOFR[m[0]] || m[0], m[1]]; }), zero: true,
        now: "Exercice " + U.fy + " à date (octobre → " + mLab(U.d) + ") : recettes " + Math.round(U.rcpt).toLocaleString("fr-FR") + " Md$, dépenses " + Math.round(U.outl).toLocaleString("fr-FR") + " Md$, déficit " + Math.round(U.ytd).toLocaleString("fr-FR") + " Md$" + (typeof U.pytd === "number" ? " contre " + Math.round(U.pytd).toLocaleString("fr-FR") + " Md$ un an plus tôt." : ".") + (typeof U.r12 === "number" ? " Sur 12 mois glissants : " + Math.round(U.r12).toLocaleString("fr-FR") + " Md$." : ""),
        what: "Écart entre les dépenses et les recettes de l'État fédéral, publié chaque mois vers le 8e jour ouvré. Le graphique montre le déficit de chaque mois de l'exercice (octobre → septembre ; négatif = excédent du mois).", how: "Un déficit qui grossit oblige le Trésor à émettre plus d'obligations : pression à la hausse sur les taux longs américains, parfois favorable à l'or (inquiétude sur la dette).", src: "https://fiscaldata.treasury.gov/datasets/monthly-treasury-statement/", srcTxt: "Trésor US (officiel)" }); }
      if (id === "GB" && D.uk) { var K = D.uk; return openDetail({ t: "Emprunt net du secteur public britannique", val: Math.abs(K.m).toLocaleString("fr-FR") + " Md£", sub: "mois de " + mLab(K.d) + " · ONS", now: "Exercice en cours (depuis avril) : " + K.ytd.toLocaleString("fr-FR") + " Md£" + (typeof K.pytd === "number" ? " contre " + K.pytd.toLocaleString("fr-FR") + " Md£ un an plus tôt." : ".") + " Sur 12 mois : " + K.r12.toLocaleString("fr-FR") + " Md£.", what: "Ce que l'État britannique a dû emprunter (hors banques publiques) : c'est le déficit au sens britannique.", how: "Un dérapage par rapport aux prévisions de l'OBR inquiète le marché des Gilts et peut peser sur la livre (souvenir de l'automne 2022).", src: "https://www.ons.gov.uk/economy/governmentpublicsectorandtaxes/publicsectorfinance", srcTxt: "ONS (officiel)" }); }
      var x2 = (D.eu || {})[id]; if (!x2) return;
      var yrs = Object.keys(x2.b9 || {}).sort();
      return openDetail({ t: "Finances publiques : " + (EZFR[id] || x2.name || id), val: fmt(x2.b9[yrs[yrs.length - 1]], 1) + " % du PIB", sub: "solde public " + yrs[yrs.length - 1] + " · Eurostat",
        now: yrs.map(function (y) { return y + " : solde " + fmt(x2.b9[y], 1) + " %" + (x2.gd && typeof x2.gd[y] === "number" ? ", dette " + fmt(x2.gd[y], 1) + " %" : ""); }).join(" · "),
        what: "Solde (négatif = déficit) et dette des administrations publiques, au sens des règles européennes.", how: "Au-delà de 3 % de déficit ou 60 % de dette, la Commission peut ouvrir une procédure pour déficit excessif. Un déficit qui dérape fait souvent monter l'écart de taux du pays avec l'Allemagne.", src: "https://ec.europa.eu/eurostat/databrowser/view/gov_10dd_edpt1/default/table", srcTxt: "Eurostat (officiel)" });
    }
    if (type === "move") {
      var M = AUTO.move; if (!M) return;
      return openDetail({ t: "Indice MOVE (volatilité des obligations US)", val: fmt(M.v, 1), sub: "au " + shortD(M.d) + " · " + esc(M.src) + (M.stale ? " · ancienne valeur" : ""), chart: M.hist,
        now: moveLine() + (typeof M.d5 === "number" ? " Sur 5 séances : " + (M.d5 >= 0 ? "+" : "−") + fmt(Math.abs(M.d5), 1) + "." : "") + (typeof M.p1y === "number" ? " Rang sur un an : " + M.p1y + "/100 (plus bas " + fmt(M.lo1y, 0) + ", plus haut " + fmt(M.hi1y, 0) + ")." : "") + (M.ratio_vix ? " Rapport MOVE/VIX : " + fmt(M.ratio_vix, 1) + "." : ""),
        what: "Le « VIX des obligations » : volatilité attendue des Treasuries américains sur un mois, tirée des options (indice ICE BofA). Moyenne historique autour de 100.", how: "Sous 80 : calme. 100 à 130 : agitation. Au-dessus de 130-150 : stress (2008, mars 2020, mars 2023 avec SVB). Un MOVE élevé rend les taux réels et le dollar plus nerveux, donc l'or aussi.", src: "https://finance.yahoo.com/quote/%5EMOVE/", srcTxt: "valeur relevée par le robot (source non officielle) ; l'indice appartient à ICE" });
    }
  }
  function renderMtEz() {
    var el = $("mtEz"); if (!el) return;
    var R = fragState(), fr = ezBy("FR"), it = ezBy("IT"), M = AUTO && AUTO.move, D = AUTO && AUTO.deficits, l = [];
    if (!R && !fr && !M) { el.innerHTML = ""; return; }
    if (R) l.push('Zone euro : <b class="' + stCls(R.state) + '">' + esc(R.state) + "</b> (" + R.score + "/" + R.max + ")");
    if (fr) l.push("France − Allemagne " + bp(fr.bp) + (typeof fr.d1 === "number" ? " (" + bp(fr.d1, 1) + " sur 1 j)" : ""));
    if (it) l.push("Italie − Allemagne " + bp(it.bp) + (typeof it.d1 === "number" ? " (" + bp(it.d1, 1) + ")" : ""));
    if (M && typeof M.v === "number") l.push("MOVE " + fmt(M.v, 0));
    if (D && D.us && typeof D.us.r12 === "number") l.push("déficit US 12 mois " + Math.round(D.us.r12).toLocaleString("fr-FR") + " Md$");
    el.innerHTML = '<h3>Obligations et finances publiques</h3><div class="m">' + l.join(" · ") + ' · <a href="#/taux">ouvrir</a></div>' + (R && R.state !== "Calme" ? '<div class="galert">⚠ Zone euro en ' + esc(R.state.toLowerCase()) + " : surveillez EUR/USD et l'or.</div>" : "");
  }
  /* ===== Couche « direct » : cotations CNBC lues par le navigateur toutes les 60 s (CORS ouvert, vérifié le 31 oct. 2026) ===== */
  var LIVE = { q: {}, at: 0, err: "" };
  var LIVE_SYM = [
    ["XAU=", "Or spot", 2, "$"], ["@GC.1", "Or COMEX", 1, "$"], ["@SI.1", "Argent", 2, "$"], [".DXY", "DXY", 2, ""], ["EUR=", "EUR/USD", 4, ""], ["JPY=", "USD/JPY", 2, ""], ["GBP=", "GBP/USD", 4, ""],
    ["CHF=", "USD/CHF", 4, ""], ["AUD=", "AUD/USD", 4, ""], ["CAD=", "USD/CAD", 4, ""], ["NZD=", "NZD/USD", 4, ""],
    ["US2Y", "US 2 ans", 3, "%"], ["US5Y", "US 5 ans", 3, "%"], ["US10Y", "US 10 ans", 3, "%"], ["US30Y", "US 30 ans", 3, "%"], ["DE10Y-DE", "Bund 10 ans", 3, "%"], ["DE2Y-DE", "Schatz 2 ans", 3, "%"],
    ["FR10Y-FR", "OAT 10 ans", 3, "%"], ["IT10Y-IT", "BTP 10 ans", 3, "%"], ["ES10Y-ES", "Bonos 10 ans", 3, "%"], ["GB10Y-GB", "Gilt 10 ans", 3, "%"],
    [".VIX", "VIX", 2, ""], [".MOVE", "MOVE", 1, ""], [".GVZ", "GVZ (vol. or)", 2, ""], ["@LCO.1", "Brent", 2, "$"], ["@CL.1", "WTI", 2, "$"], ["@NG.1", "Gaz US", 3, "$"],
    [".SPX", "S&P 500", 0, ""], ["@SP.1", "S&P fut.", 0, ""], [".NDX", "Nasdaq 100", 0, ""], ["@ND.1", "Nasdaq fut.", 0, ""], ["BTC.CM=", "Bitcoin", 0, "$"], ["AUDJPY=", "AUD/JPY", 3, ""],
    [".GDAXI", "DAX", 0, ""], [".FTSE", "FTSE 100", 0, ""], [".N225", "Nikkei 225", 0, ""], [".SSMI", "SMI", 0, ""], [".AXJO", "ASX 200", 0, ""], [".GSPTSE", "TSX", 0, ""], [".NZ50", "NZX 50", 0, ""],
    ["JP10Y-JP", "Japon 10 ans", 3, "%"], ["CH10Y-CH", "Suisse 10 ans", 3, "%"], ["AU10Y-AU", "Australie 10 ans", 3, "%"], ["CA10Y-CA", "Canada 10 ans", 3, "%"], ["NZ10Y-NZ", "N.-Zélande 10 ans", 3, "%"]
  ];
  var LIVE_BAR = ["XAU=", "US10Y", "US2Y", ".DXY", "EUR=", ".VIX", ".MOVE", "~FRDE", "@LCO.1", "@ND.1"];
  function liveNum(s) { if (s === undefined || s === null || s === "UNCH") return s === "UNCH" ? 0 : null; var v = parseFloat(String(s).replace(/[%,\s]/g, "")); return isNaN(v) ? null : v; }
  function liveTime(s) { if (!s) return null; var t = String(s).replace(/([+-]\d{2})(\d{2})$/, "$1:$2"); var d = Date.parse(/^\d{4}-\d{2}-\d{2}$/.test(t) ? t + "T21:00:00Z" : t); return isNaN(d) ? null : d; }
  function pollLive() {
    if (document.hidden) return;
    var syms = LIVE_SYM.map(function (x) { return x[0]; }), chunks = [];
    for (var i = 0; i < syms.length; i += 12) chunks.push(syms.slice(i, i + 12));
    Promise.all(chunks.map(function (ch) {
      var u = "https://quote.cnbc.com/quote-html-webservice/restQuote/symbolType/symbol?symbols=" + ch.map(encodeURIComponent).join("%7C") + "&requestMethod=itv&noform=1&partnerId=2&fund=1&exthrs=1&output=json";
      var ctl = typeof AbortController === "function" ? new AbortController() : null, tm = setTimeout(function () { if (ctl) ctl.abort(); }, 9000);
      return fetch(u, ctl ? { signal: ctl.signal, cache: "no-store" } : { cache: "no-store" }).then(function (r) { clearTimeout(tm); if (!r.ok) throw new Error("http " + r.status); return r.json(); });
    })).then(function (all) {
      var n = 0;
      all.forEach(function (j) { ((j.FormattedQuoteResult || {}).FormattedQuote || []).forEach(function (q) {
        var v = liveNum(q.last); if (v === null || q.code) return;
        var p = liveNum(q.previous_day_closing), c = liveNum(q.change);
        LIVE.q[q.symbol] = { v: v, c: c, p: p !== null ? p : (c !== null ? v - c : null), t: liveTime(q.last_time), st: q.curmktstatus, name: q.name };
        n++;
      }); });
      if (!n) throw new Error("aucune cotation");
      LIVE.at = Date.now(); LIVE.err = "";
      renderLive(); renderDashBlock("wlive"); renderDashBlock("recap"); renderDashBlock("ta"); MINI_BOXES.forEach(function (b) { if (b.offsetParent) drawMini(b); });
    }).catch(function (e) { LIVE.err = String(e && e.message || e); renderLive(); });
  }
  function fxWeekend() { var d = new Date(), w = d.getUTCDay(), h = d.getUTCHours(); return w === 6 || (w === 0 && h < 21) || (w === 5 && h >= 21); }
  function liveOpen() { return !fxWeekend() && ["EUR=", "US10Y", "XAU=", "@GC.1", "@ND.1"].some(function (k) { return liveFresh(LIVE.q[k]); }); }
  function liveDef(s) { return LIVE_SYM.filter(function (x) { return x[0] === s; })[0]; }
  function liveFresh(q) { if (!q || !q.t || fxWeekend()) return false; var a = Date.now() - q.t; return a > -3 * 60 * 1000 && a < 20 * 60 * 1000; }
  function ago(ms) { var s = Math.round(ms / 1000); return s < 60 ? s + " s" : s < 3600 ? Math.round(s / 60) + " min" : s < 86400 ? Math.round(s / 3600) + " h" : Math.round(s / 86400) + " j"; }
  function liveSpread(c) { var a = LIVE.q[c + "10Y-" + c], b = LIVE.q["DE10Y-DE"]; if (!a || !b) return null; return { v: (a.v - b.v) * 100, c: a.p !== null && b.p !== null ? (a.v - b.v - (a.p - b.p)) * 100 : null, t: Math.min(a.t || 0, b.t || 0) }; }
  function renderLive() {
    var el = $("liveBar"); if (!el) return;
    var any = Object.keys(LIVE.q).length, fresh = liveOpen();
    var st = !any ? (LIVE.err ? '<span class="lst ko">● DIRECT indisponible</span>' : '<span class="lst">● DIRECT : chargement…</span>') : fresh ? '<span class="lst on">● DIRECT</span>' : '<span class="lst off">● MARCHÉS FERMÉS</span>';
    var h = '<div class="li lhead" data-det="live:info">' + st + "<small>" + (LIVE.at ? "relu il y a " + ago(Date.now() - LIVE.at) : "") + "</small></div>";
    LIVE_BAR.forEach(function (s) {
      if (s === "~FRDE") { var sp = liveSpread("FR"); if (sp) h += '<div class="li" data-det="ez:FR"><b>OAT−Bund</b><span>' + Math.round(sp.v) + " pb</span>" + (sp.c !== null ? '<small class="' + (sp.c > 0 ? "down" : sp.c < 0 ? "up" : "") + '">' + (sp.c >= 0 ? "+" : "−") + Math.abs(Math.round(sp.c)) + " pb</small>" : "") + "</div>"; return; }
      var q = LIVE.q[s], d = liveDef(s); if (!q || !d) return;
      var ch = q.p ? (d[3] === "%" ? (q.v - q.p) * 100 : (q.v / q.p - 1) * 100) : null;
      h += '<div class="li' + (liveFresh(q) ? "" : " stale") + '" data-det="live:' + s + '"><b>' + esc(d[1]) + "</b><span>" + fmt(q.v, d[2]) + (d[3] === "%" ? " %" : "") + "</span>" + (ch !== null ? '<small class="' + (ch > 0 ? "up" : ch < 0 ? "down" : "") + '">' + (d[3] === "%" ? (ch >= 0 ? "+" : "−") + Math.abs(Math.round(ch)) + " pb" : pct(ch)) + "</small>" : "") + "</div>";
    });
    el.innerHTML = h;
    liveOverlay(); if (typeof refreshMinis === "function") refreshMinis();
    renderBrStatus();
  }
  /* Les panneaux qui ont un équivalent en direct l'affichent (avec l'heure) */
  function liveOverlay() {
    if (curBr === "matin") { try { renderMatin(); } catch (e) { /* le résumé reste celui du robot */ } }
    var M = LIVE.q[".MOVE"], mt = $("moveTile");
    if (M && mt && AUTO && AUTO.move && M.t && Date.parse(AUTO.move.d + "T21:00:00Z") <= M.t + 36e5) {
      var b = mt.querySelector("b"); if (b) b.textContent = fmt(M.v, 1);
      var a = mt.querySelector(".asof"); if (a && a.textContent.indexOf("direct") < 0) a.innerHTML = "direct · " + new Date(M.t).toLocaleString("fr-FR", { timeZone: KIN, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) + " · rang 1 an " + rk(AUTO.move.p1y);
    }
    var tb = $("ezTbl"); if (!tb) return;
    ["FR", "IT", "ES"].forEach(function (c) {
      var sp = liveSpread(c), row = tb.querySelector('tr[data-det="ez:' + c + '"]'), r = ezBy(c); if (!sp || !row || !r) return;
      var cell = row.children[2], yc = row.children[1], q = LIVE.q[c + "10Y-" + c];
      if (cell) cell.innerHTML = "<b>" + bp(sp.v) + '</b> <span class="lv" title="Calcul en direct (CNBC)">●</span>';
      if (yc && q) yc.textContent = fmt(q.v, 2) + " %";
    });
    var de = LIVE.q["DE10Y-DE"]; if (de && $("ezMeta")) $("ezMeta").innerHTML = "Bund " + fmt(de.v, 2) + ' % · <span class="lv">●</span> direct ' + (de.t ? new Date(de.t).toLocaleString("fr-FR", { timeZone: KIN, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "");
  }
  function detLive(id) {
    if (id === "info") return openDetail({ t: "Cotations en direct", val: Object.keys(LIVE.q).length + " cotations", sub: LIVE.at ? "relues il y a " + ago(Date.now() - LIVE.at) + " · toutes les 60 s quand la page est ouverte" : "en attente",
      now: LIVE.err ? "Dernière erreur : " + esc(LIVE.err) + ". Le reste du terminal continue avec les données du robot." : "Point vert = cotation de moins de 20 minutes ; gris = marché fermé (week-end, nuit) : la dernière cotation reste affichée avec son heure.",
      what: "Votre navigateur lit lui-même les cotations publiques de CNBC (taux, indices, matières premières, devises), sans passer par le robot : c'est la couche « direct » du terminal.", how: "Les cotations sont différées de quelques secondes à quelques minutes selon l'actif ; les contrats à terme (or COMEX, pétrole, Nasdaq) sont souvent différés de 10 à 15 minutes. Source secondaire, non officielle : pour un chiffre officiel, voir les panneaux (Trésor US, BCE, etc.).", src: "https://www.cnbc.com/markets/", srcTxt: "CNBC (non officiel)" });
    var q = LIVE.q[id], d = liveDef(id); if (!q || !d) return;
    var ch = q.p ? (d[3] === "%" ? (q.v - q.p) * 100 : (q.v / q.p - 1) * 100) : null;
    return openDetail({ t: d[1] + " · direct", val: fmt(q.v, d[2]) + (d[3] === "%" ? " %" : d[3] ? " " + d[3] : ""), sub: (q.name ? esc(q.name) + " · " : "") + (q.t ? new Date(q.t).toLocaleString("fr-FR", { timeZone: KIN, weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) + " (Kinshasa)" : ""),
      now: (ch !== null ? "Depuis la clôture précédente : " + (d[3] === "%" ? (ch >= 0 ? "+" : "−") + Math.abs(ch).toFixed(1).replace(".", ",") + " pb" : pct(ch)) + ". " : "") + (liveFresh(q) ? "Cotation récente." : "Marché fermé ou cotation ancienne : dernière valeur connue."),
      what: "Cotation lue directement par votre navigateur toutes les 60 secondes.", how: "Pour l'historique et l'analyse, ouvrez le panneau correspondant (Taux, Or, Devises, Marchés).", src: "https://www.cnbc.com/quotes/" + encodeURIComponent(id), srcTxt: "CNBC (non officiel, différé)" });
  }
  /* Barre d'état de chaque branche : direct, robot, relecture */
  function renderBrStatus() {
    try { liveNature(); } catch (e) { /* badge seulement */ }
    var gen = AUTO && AUTO.generated ? Date.parse(AUTO.generated) : null, bad = AUTO && AUTO.sources ? AUTO.sources.filter(function (s) { return !s.ok; }).length : null, tot = AUTO && AUTO.sources ? AUTO.sources.length : 0;
    var live = Object.keys(LIVE.q).length, fresh = liveOpen();
    var txt = '<span class="bs ' + (live ? (fresh ? "on" : "off") : "ko") + '">● Direct ' + (live ? (fresh ? "· relu il y a " + ago(Date.now() - LIVE.at) : "· marchés fermés") : "indisponible") + "</span>" +
      '<span class="bs ' + (gen && Date.now() - gen < 2 * 36e5 ? "on" : "old") + '">● Robot ' + (gen ? "· " + new Date(gen).toLocaleTimeString("fr-FR", { timeZone: KIN, hour: "2-digit", minute: "2-digit" }) + " (il y a " + ago(Date.now() - gen) + ")" : "· en attente") + "</span>" +
      (function () { var c = srcTally(); return '<span class="bs ' + (!c.tot ? "" : c.ko || c.st ? "old" : "on") + '" title="Fraîcheur calculée selon le rythme de publication de chaque source (détail : page Données)">Sources : ' + (c.tot ? tallyTxt(c) : "–") + "</span>"; })() + '<span class="bs">Site relu toutes les 5 min</span>';
    Array.prototype.forEach.call(document.querySelectorAll(".bstat"), function (e) { e.innerHTML = txt; });
  }
  /* Rendu des panneaux par petites tranches : la page reste réactive pendant que les données arrivent
     (avant : un seul calcul de plusieurs centaines de ms sur téléphone). Une erreur dans un panneau n'arrête plus les suivants. */
  var AQ = { steps: [], timer: null };
  function runAQ() {
    clearTimeout(AQ.timer); AQ.timer = null; var t0 = performance.now();
    while (AQ.steps.length) {
      var f = AQ.steps.shift(); try { f(); } catch (e) { if (window.console) console.error("renderAuto", e); }
      if (AQ.steps.length && performance.now() - t0 > 12) { AQ.timer = setTimeout(runAQ, 0); return; }
    }
  }
  function renderAuto() {
    AQ.steps = [
    function () { applyFomc(); },
    function () { preferRealDxy(); },
    function () { if (!state.goldLive && goldFromRobot()) { renderGold(); renderPiv(); } renderMacro(); },
    function () { renderFG(); },
    function () { renderTaux(); },
    function () { renderCot(); },
    function () { renderNews(); },
    function () { renderRobot(); },
    function () { renderReserves(); },
    function () { renderTerminal(); },
    function () { renderInd(); },
    function () { renderWeek(); },
    function () { renderVid(); },
    function () { renderShip(); },
    function () { renderSentWidget(); },
    function () { renderGeo(); },
    function () { renderGeo2(); },
    function () { if (WMAP && ["geo", "gpr", "adv"].indexOf(MAPIND[+$("mapInd").value][0]) >= 0) drawMap(); },
    function () { renderAnalyses(); },
    function () { renderRetail(); },
    function () { renderOrVol(); },
    function () { fillTaylor(); },
    function () { renderDotPlot(); },
    function () { renderBceProj(); },
    function () { renderCycle(); },
    function () { renderCycle4(); },
    function () { renderDrivers(); },
    function () { renderRegime(); },
    function () { renderCurveIntel(); },
    function () { renderFStr(); },
    function () { renderFlux(); },
    function () { renderMulti(); },
    function () { renderSignaux(); },
    function () { renderE19(); },
    function () { renderBce(); },
    function () { renderScenarios(); },
    function () { renderGoldFut(); },
    function () { renderFedWatch(); },
    function () { renderGoldDemand(); },
    function () { renderReact(); },
    function () { renderMatin(); },
    function () { renderEzone(); },
    function () { renderDeficits(); },
    function () { renderMove(); },
    function () { renderMtEz(); },
    function () { if (curBr === "courbes") renderCourbes(); },
    function () { liveOverlay(); },
    function () { renderBrStatus(); },
    function () { tagNature(); },
    function () { if (curBr === "taux") renderPricing(); },
    function () { if (!curBr) renderHub(); else { var cb_ = BR.filter(function (x) { return x.id === curBr; })[0]; if (cb_ && cb_.blocks) cb_.blocks.forEach(renderDashBlock); } }
    ];
    runAQ();
  }
  function getJson(url) {
    var ctl = typeof AbortController === "function" ? new AbortController() : null, tm = setTimeout(function () { if (ctl) ctl.abort(); }, 8000);
    return fetch(url + (url.indexOf("?") < 0 ? "?" : "&") + "t=" + Math.floor(Date.now() / 120000), ctl ? { signal: ctl.signal, cache: "no-store" } : { cache: "no-store" })
      .then(function (r) { clearTimeout(tm); if (!r.ok) throw new Error("http " + r.status); return r.json(); });
  }
  function validAuto(j) { return j && typeof j === "object" && j.generated && Array.isArray(j.sources); }
  /* NFCI (28 nov. 2026) : le fichier de la Fed de Chicago est figé au 24 avr. 2026 alors que l'API FRED est à jour.
     Le robot corrigé choisit déjà la plus récente ; ceci corrige aussi les fichiers produits avant ce correctif. */
  /* Pertinence marchés des titres des médias généralistes (même règle que flash_relevant() du robot) */
  var NEWS_GEN = /^(BBC|Al Jazeera|The Guardian|France 24|DW|NPR|AP Monde|CNBC Monde)/;
  var NEWS_REL = /\b(econom\w*|market\w*|stock\w*|shares?|equit\w*|bonds?|yields?|inflation|deflation|interest rates?|rates?|central bank\w*|banks?|banking|financ\w*|invest\w*|currenc\w*|exchange rate|trade|trading|tariffs?|exports?|imports?|GDP|growth|recession|jobs|unemployment|wages?|prices?|cost of living|budget|deficit|debt|tax\w*|fiscal|spending|treasury|chancellor|IMF|World Bank|OPEC\+?|oil|crude|gas|LNG|energy|electricity|commodit\w*|metals?|gold|copper|silver|mining|shipping|supply chains?|semiconductors?|chips?|AI|tech|compan(y|ies)|profits?|earnings|revenue|merger|takeover|bankrupt\w*|layoffs?|strikes?|Dow|Nasdaq|S&P|Wall Street|IPO|refiner\w*|utilit(y|ies)|data ?cent(er|re)s?|labou?r|airlines?|aviation|cyber\w*|hack\w*|voters?|votes?|prime minister|PM|war|military|army|troops|missiles?|drones?|attacks?|ceasefire|truce|peace talks|sanction\w*|nuclear|election\w*|government|minister|president|parliament|congress|senate|coup|protests?|China|Chinese|Russia\w*|Ukrain\w*|Iran\w*|Israel\w*|Gaza|Taiwan|North Korea|Venezuela\w*|Saudi|Gulf|Hormuz|NATO|EU|Trump|Xi|Putin|Netanyahu|Fed|FOMC|ECB|BoE|BoJ|dollar|euro|yen|sterling)\b/i;
  function newsRelevant(x) { return !NEWS_GEN.test(x.src || "") || NEWS_REL.test(x.t || ""); }
  function fixAuto(j) {
    if (Array.isArray(j.flash)) j.flash = j.flash.filter(newsRelevant);
    var nf = j.sources.filter(function (x) { return x.ok && /^(fredapi|signals)\.NFCI$/.test(x.id); }).map(function (x) { return String(x.asof || ""); }).sort().pop() || "";
    j.sources = j.sources.filter(function (x) { return !(x.id === "chifed.nfci" && nf > String(x.asof || "")); });
    var L = j.signals && j.signals.long && j.signals.long.NFCI, F = j.fred && j.fred.NFCI;
    if (L && L.length > 5 && F && L[L.length - 1][0] > String(F.asof || "")) {
      var last = L[L.length - 1], m1d = new Date(Date.parse(last[0]) - 30 * 864e5).toISOString().slice(0, 10), m1 = null;
      for (var i = L.length - 1; i >= 0; i--) if (L[i][0] <= m1d) { m1 = L[i][1]; break; }
      j.fred.NFCI = { v: last[1], prev: L[L.length - 2][1], asof: last[0], hist: L.slice(-260), via: "FRED (API officielle, hebdomadaire)" };
      if (j.signals.nfci) { j.signals.nfci.v = last[1]; j.signals.nfci.asof = last[0]; j.signals.nfci.d1m = m1 === null ? null : Math.round((last[1] - m1) * 1000) / 1000; }
    }
    return j;
  }
  function loadAuto() {
    var p = Promise.reject(new Error("start")), pick = function (u) { return function () { return getJson(u).then(function (j) { if (!validAuto(j)) throw new Error("format"); return fixAuto(j); }); }; };
    AUTO_URLS.forEach(function (u) { p = p.catch(pick(u)); });
    return p.then(function (j) { if (AUTO && AUTO.generated === j.generated && !autoErr) { autoSame = true; return; } autoSame = false; AUTO = j; autoErr = ""; var save = function () { try { localStorage.setItem("mf-macro", JSON.stringify(j)); } catch (e) { } }; clearTimeout(loadAuto.sv); loadAuto.sv = setTimeout(function () { if (window.requestIdleCallback) requestIdleCallback(save, { timeout: 10000 }); else save(); }, 15000); /* copie de secours : jamais pendant l'ouverture du site */ })
      .catch(function (e) {
        autoErr = String(e && e.message || e); autoSame = false;
        if (!AUTO) { try { var c = JSON.parse(localStorage.getItem("mf-macro")); if (validAuto(c)) AUTO = fixAuto(c); } catch (x) { } }
      }).then(function () { if (!autoSame) renderAuto(); });
  }

  $("agendaMore").addEventListener("click", function () { agendaAll = !agendaAll; renderAgenda(); });
  renderMacro(); renderAgenda(); renderInd(); renderHow(); renderWeek(); renderClocks(); setInterval(renderClocks, 1000);
  loadChecks(); renderChecks(); loadCache(); renderAll(); initCalc();
  buildBranches(); tagNature(); initMotion();
  initCmd(); initCal(); initCalViews(); initEz(); initMap(); initGeo(); initPop(); initConv(); initSearch(); initTaylor(); loadSurp(); loadReact();
  setTimeout(initTV, 3500); refreshGold(); renderAuto(); loadAuto(); loadSeas(); loadMap(); setInterval(function () { if (!document.hidden) loadAuto(); }, 5 * 60 * 1000); pollLive(); setInterval(function () { if (!document.hidden) pollLive(); }, 60000); setTimeout(pollNews, 3000); setInterval(function () { if (!document.hidden) pollNews(); }, 60000); setInterval(function () { if (!document.hidden) renderTicker(); }, 60000); setInterval(function () { if (!document.hidden) renderBrStatus(); }, 15000);
  setInterval(function () { if (!document.hidden) refreshGold(); }, 30000);
  /* Application installable : mémoire de l'appareil (sw.js) + prévenir quand du neuf est arrivé */
  (function () {
    if (!("serviceWorker" in navigator) || !/^(https:|http:)$/.test(location.protocol) || (location.protocol === "http:" && location.hostname !== "localhost")) return;
    window.addEventListener("load", function () { setTimeout(function () { navigator.serviceWorker.register("sw.js").catch(function () { }); }, 1500); });
    navigator.serviceWorker.addEventListener("message", function (e) {
      var m = e.data || {};
      if (m.t === "data" && /\/macro\.json$/.test(m.url || "")) { loadAuto(); }
      if (m.t === "page" && !document.getElementById("mfNew")) {
        var b = document.createElement("div"); b.id = "mfNew"; b.setAttribute("role", "status");
        b.style.cssText = "position:fixed;left:12px;right:12px;bottom:12px;z-index:99999;background:#131316;color:#ece8dc;border:1px solid #f2b01e;border-radius:8px;padding:10px 14px;display:flex;gap:12px;align-items:center;justify-content:space-between;font:14px system-ui,sans-serif";
        b.innerHTML = "<span>Nouvelle version du terminal disponible.</span><button type=\"button\" style=\"background:#f2b01e;color:#060607;border:0;border-radius:6px;padding:7px 14px;font:inherit;font-weight:600;cursor:pointer\">Mettre à jour</button>";
        b.querySelector("button").addEventListener("click", function () { location.reload(); }); document.body.appendChild(b);
      }
    });
  })();
  document.addEventListener("visibilitychange", function () { if (!document.hidden) { refreshGold(); pollLive(); pollNews(); if (!AUTO || !AUTO.generated || Date.now() - Date.parse(AUTO.generated) > 30 * 6e4) loadAuto(); } });
  $("gChart").addEventListener("pointermove", function (e) { if (gCur) gShow(idx(e, $("gChart"), gCur.W, gCur.L, gCur.Rm, gCur.s.length), false); });
  $("gChart").addEventListener("pointerleave", function () { if (gCur) gShow(gCur.s.length - 1, true); });
  var rzT = null;
  window.addEventListener("resize", function () {
    clearTimeout(rzT);
    rzT = setTimeout(function () { if (state.gold && gCur) { drawGoldChart(state.gold); gShow(gCur.s.length - 1, true); } }, 150);
  });
  function refresh() { loadLive().then(renderAll).catch(function () { /* garde les données en place */ }); }
  route();
  refresh();
  setInterval(function () { if (state.live) refresh(); }, 15 * 60 * 1000);
})();
