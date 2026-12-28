/* Programme principal du terminal (sorti d'index.html le 29 nov. 2026, étape 3c). Script classique, même ordre d'exécution qu'avant.
   8 déc. 2026 : FICHIER ASSEMBLÉ. Ne pas modifier src/app.js : modifier les modules de src/parts/ puis lancer python scripts/build_app.py. */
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
    { d: "2026-12-08", b: "RBA", c: "AUD" }, /* calendrier officiel rba.gov.au relu le 29 nov. 2026 */
    { d: "2027-02-09", b: "RBA", c: "AUD" },
    { d: "2027-03-23", b: "RBA", c: "AUD" },
    { d: "2027-05-04", b: "RBA", c: "AUD" },
    { d: "2027-06-22", b: "RBA", c: "AUD" },
    { d: "2027-08-10", b: "RBA", c: "AUD" },
    { d: "2027-09-28", b: "RBA", c: "AUD" },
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

  function fmt(v, d) { if (typeof v !== "number" || !isFinite(v)) return "–"; return v.toFixed(d).replace(".", ","); } /* 18 déc. 2026 : chiffre absent = « – » au lieu d'arrêter tout l'affichage */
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
  function riskScore(ds) {
    var s = strengthOver(ds || windowDates(92)), end = function (c) { var a = s[c]; return a[a.length - 1]; };
    var on = (end("AUD") + end("NZD") + end("CAD")) / 3, off = (end("JPY") + end("CHF")) / 2;
    return Math.max(0, Math.min(100, Math.round(50 + (on - off) * 8)));
  }
  /* Historique (30 nov. 2026) : la même mesure recalculée pour chaque jour de fixing, sur la fenêtre qui finit ce jour-là */
  function winEnding(d, days) { var t = parseD(d).getTime(); return dates().filter(function (x) { var u = parseD(x).getTime(); return u <= t && u >= t - days * 864e5; }); }
  function riskHist(n) {
    var ds = dates(), out = []; ds.slice(-n).forEach(function (d) { var w = winEnding(d, 92); if (w.length < 20) return; var s = strengthOver(w), e = function (c) { return s[c][s[c].length - 1]; };
      out.push({ d: d, v: riskScore(w), on: (e("AUD") + e("NZD") + e("CAD")) / 3, off: (e("JPY") + e("CHF")) / 2 }); }); return out;
  }
  function rankHist(n) {
    var ds = dates(); return ds.slice(-n).map(function (d) { var w = winEnding(d, state.win), s = strengthOver(w), v = {}; CUR.forEach(function (c) { v[c] = s[c][s[c].length - 1]; });
      var ord = CUR.slice().sort(function (a, b) { return v[b] - v[a]; }), rk = {}; ord.forEach(function (c, i) { rk[c] = i + 1; }); return { d: d, v: v, rk: rk }; });
  }
  function drawGaugeHist() {
    var box = $("gaugeHist"); if (!box) return; var H = riskHist(70); if (H.length < 2) { box.innerHTML = ""; return; }
    var lbl = function (v) { return v < 40 ? ["RISK-OFF", "down"] : v > 60 ? ["RISK-ON", "up"] : ["NEUTRE", "amber"]; };
    var rows = H.slice(-12).reverse();
    box.innerHTML = '<div class="uchart" id="gaugeHistCh"></div><div class="tbl"><table class="perf ghist"><thead><tr><th>Jour</th><th class="r">Indice</th><th>Zone</th><th class="r">Variation</th><th class="r">AUD, NZD, CAD</th><th class="r">JPY, CHF</th></tr></thead><tbody>' +
      rows.map(function (r, i) { var p = rows[i + 1], dv = p ? r.v - p.v : null, z = lbl(r.v);
        return "<tr><td>" + shortD(r.d) + '</td><td class="r num">' + r.v + '</td><td><span class="' + z[1] + '">' + z[0] + '</span></td><td class="r num ' + (dv > 0 ? "up" : dv < 0 ? "down" : "") + '">' + (dv === null ? "–" : (dv > 0 ? "+" : "") + dv) + '</td><td class="r num ' + cls(r.on) + '">' + pct(r.on) + '</td><td class="r num ' + cls(r.off) + '">' + pct(r.off) + "</td></tr>"; }).join("") +
      '</tbody></table></div><p class="hint">Même indice recalculé chaque jour de fixing sur les 3 mois qui finissent ce jour-là. Courbe : ' + H.length + " derniers jours. Colonnes de droite : force moyenne des devises liées au risque et des refuges.</p>";
    if (typeof anaChart === "function") anaChart($("gaugeHistCh"), [{ main: true, label: "Indice", color: "#f2b01e", width: 2, pts: H.map(function (r) { return [r.d, r.v]; }) }], { h: 150, dec: 0, tags: true });
  }
  function drawRankHist() {
    var box = $("rankHist"); if (!box) return; var H = rankHist(12); if (H.length < 2) { box.innerHTML = ""; return; }
    var last = H[H.length - 1], order = CUR.slice().sort(function (a, b) { return last.rk[a] - last.rk[b]; }), rows = H.slice().reverse();
    box.innerHTML = '<h3 class="rkh">Rang jour par jour (' + (state.win === 30 ? "1 mois" : "3 mois") + ')</h3><div class="tbl"><table class="perf rhist"><thead><tr><th>Jour</th>' + order.map(function (c) { return '<th class="r"><span style="color:' + COL[c] + '">' + c + "</span></th>"; }).join("") + "</tr></thead><tbody>" +
      rows.map(function (r, i) { var p = rows[i + 1]; return "<tr><td>" + shortD(r.d) + "</td>" + order.map(function (c) { var k = r.rk[c], dk = p ? p.rk[c] - k : 0;
        return '<td class="r num rk' + k + '" title="' + c + " : " + pct(r.v[c]) + '">' + k + (dk > 0 ? '<small class="up">▲</small>' : dk < 0 ? '<small class="down">▼</small>' : "") + "</td>"; }).join("") + "</tr>"; }).join("") +
      '</tbody></table></div><p class="hint">1 = la plus forte, 8 = la plus faible, recalculé chaque jour de fixing sur la même fenêtre que le classement. ▲ / ▼ : gagne ou perd des places par rapport au jour précédent. Survolez un rang pour la variation.</p>';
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
    var W = 760, H = 340, L = 50, Rm = 112, T = 12, B = 24, min = 0, max = 0;   /* 13 déc. 2026 : place pour « USD +0,63 % » au bout des courbes */
    CUR.forEach(function (c) { S[c].forEach(function (v) { if (v < min) min = v; if (v > max) max = v; }); });
    var pad = (max - min) * 0.1 || 0.1; min -= pad; max += pad;
    var sx = function (i) { return L + (W - L - Rm) * i / (n - 1); };
    var sy = function (v) { return T + (H - T - B) * (1 - (v - min) / (max - min)); };
    svg.textContent = "";
    var step = (max - min) > 6 ? 2 : (max - min) > 3 ? 1 : 0.5;
    for (var g = Math.ceil(min / step) * step; g <= max; g += step) {
      el("line", { x1: L, x2: W - Rm, y1: sy(g), y2: sy(g), stroke: g === 0 ? "#8d877a" : "#1c1a12", "stroke-width": 1, "stroke-dasharray": "" }, svg);
      txt(svg, L - 6, sy(g) + 3, (g > 0 ? "+" : g < 0 ? "−" : "") + Math.abs(g).toFixed(1).replace(".", ",") + " %", "end");
    }
    var order = CUR.slice().sort(function (a, b) { return S[b][n - 1] - S[a][n - 1]; });
    order.forEach(function (c) {
      var d = S[c].map(function (v, i) { return (i ? "L" : "M") + sx(i).toFixed(1) + " " + sy(v).toFixed(1); }).join(" ");
      el("path", { d: d, fill: "none", stroke: COL[c], "stroke-width": 1.6, "stroke-linejoin": "round", "stroke-linecap": "round" }, svg);
    });
    order.forEach(function (c) { var x = sx(n - 1), y = sy(S[c][n - 1]); el("line", { x1: x, x2: W - Rm + 4, y1: y, y2: y, stroke: COL[c], "stroke-width": 1, "stroke-dasharray": "2 3", opacity: .5 }, svg);
      el("circle", { cx: x, cy: y, r: 4, fill: COL[c] }, svg); el("circle", { cx: x, cy: y, r: 1.7, fill: "#0b0a09" }, svg); });
    var ys = order.map(function (c) { return { c: c, y: sy(S[c][n - 1]) }; });
    for (var i = 1; i < ys.length; i++) { if (ys[i].y - ys[i - 1].y < 15) ys[i].y = ys[i - 1].y + 15; }
    var over = ys[ys.length - 1].y - (H - B); if (over > 0) ys.forEach(function (o) { o.y -= over; });
    ys.forEach(function (o) {
      var v = S[o.c][n - 1];
      el("rect", { x: W - Rm + 6, y: o.y - 7, width: Rm - 8, height: 14, rx: 3, fill: COL[o.c] }, svg);
      txt(svg, W - Rm + 10, o.y + 3.5, o.c, "start", { style: "fill:#0a0a0a;font-weight:600" });
      txt(svg, W - 6, o.y + 3.5, (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toFixed(2).replace(".", ",") + " %", "end", { style: "fill:#0a0a0a;font-weight:600" });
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
    try { drawRankHist(); } catch (e) { /* idem */ }
    try { drawRankCurve(S); } catch (e) { /* idem */ }
    var top = order[0], bot = order[order.length - 1], pr = pairName(top, bot), buy = pr[0] === top;
    $("idea").innerHTML = "Écart maximal : <b>" + top + "</b> fort, <b>" + bot + "</b> faible. Paire à surveiller : <b>" + pr[0] + "/" + pr[1] + "</b>, biais " + (buy ? "haussier" : "baissier") + ". C'est une piste de lecture, pas un signal : confirmez avec le graphique et l'agenda.";
  }

  /* 13 déc. 2026 : force des 8 devises en courbes, façon terminal de trading (variation en % depuis le début de la période,
     étiquette « USD +0,63 % » au bout de chaque courbe, ligne du zéro, réticule et valeur au doigt) */
  function drawRankCurve(S) {
    if (!SW || !SW.ds || !$("rankHist")) return;
    var box = $("rankCurve");
    if (!box) { var w = document.createElement("div"); w.innerHTML = '<h3 class="rkh">force des 8 devises, en courbes</h3><p class="hint">Variation de chaque devise contre la moyenne des 7 autres depuis le ' + shortD(SW.ds[0]) + ' (au-dessus de 0 : elle se renforce). Touchez une courbe pour lire les valeurs d’un jour.</p><div class="uchart" id="rankCurve"></div>';
      $("rankHist").parentNode.insertBefore(w, $("rankHist")); box = $("rankCurve"); }
    else box.previousElementSibling.textContent = "Variation de chaque devise contre la moyenne des 7 autres depuis le " + shortD(SW.ds[0]) + " (au-dessus de 0 : elle se renforce). Touchez une courbe pour lire les valeurs d'un jour.";
    var order = CUR.slice().sort(function (a, b) { return S[b][S[b].length - 1] - S[a][S[a].length - 1]; });
    anaChart(box, order.map(function (c) { return { label: c, color: COL[c], width: 1.6, pts: SW.ds.map(function (d, i) { return [d, S[c][i]]; }) }; }), { h: 320, dec: 2, unit: " %", tags: true, price: true });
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
    try { drawGaugeHist(); } catch (e) { /* l'historique ne doit jamais bloquer la jauge */ }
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
    var h = '<div class="row head"><span>Paire</span><span class="r">Cours</span><span class="r">7 j</span><span></span></div>', tape = '<div class="t lbl">sur 7 jours</div>';
    PAIRS.forEach(function (p) {
      var s = series(p), last = s[s.length - 1].v, c7 = change7(s);
      h += '<button class="row" type="button" data-id="' + p.id + '" aria-pressed="' + (p.id === state.sel) + '"><span class="pn">' + p.n + '</span><span class="r">' + fmt(last, p.dec) +
        '</span><span class="r ' + cls(c7) + '">' + pct(c7) + "</span>" + spark(s) + "</button>";
      tape += '<div class="t"><b>' + p.n.replace("/", "") + "</b><span>" + fmt(last, p.dec) + '</span><small class="' + cls(c7) + '">' + pct(c7) + "</small></div>";
    });
    $("pairs").innerHTML = h; tapePairs = tape; renderTape();
  }

  /* 29 nov. 2026 : dates des réunions relevées par le robot (Central Bank Watch : prochaine réunion et chemin des taux ;
     Fed : calendrier officiel du FOMC). Une date du robot remplace la date écrite à moins de 4 jours d'écart. */
  var MEET_SYNC = "";
  function syncMeetings() {
    if (!AUTO || MEET_SYNC === AUTO.generated) return; MEET_SYNC = AUTO.generated;
    var P = (AUTO.cbprob && AUTO.cbprob.b) || {}, add = function (c, d) {
      if (!d || !/^\d{4}-\d{2}-\d{2}/.test(d)) return; d = String(d).slice(0, 10);
      var t = Date.parse(d), near = MEETINGS.filter(function (x) { return x.c === c && Math.abs(Date.parse(x.d) - t) <= 4 * 864e5; })[0];
      if (near) near.auto = 1; else MEETINGS.push({ d: d, b: CBN[c], c: c, auto: 1 }); /* date officielle connue gardée (ex. BoJ : le robot donne le 1er jour de réunion) */
    };
    var fo = (AUTO.fomc || []).length >= 4; /* Fed : calendrier officiel seul (le site tiers annonce des dates différentes fin 2027) */
    Object.keys(P).forEach(function (c) { if (c === "USD" && fo) return; add(c, P[c].meet); (P[c].path || []).forEach(function (r) { add(c, r.d); }); });
    (AUTO.fomc || []).forEach(function (d) { add("USD", d); });
  }
  function renderMacro() {
    syncMeetings();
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
        if (ic) cpiCell = fmt(ic.v, 1) + ' %<br><small title="' + esc(ic.src) + '">auto · ' + esc(ic.per) + "</small>"; else cpiCell = '–<br><small>aucune source automatique à jour</small>'; }
      if (!(pr && pr.auto)) rateCell = '–<br><small>aucune source automatique à jour</small>';
      var cr = AUTO && AUTO.core && AUTO.core[({ USD: "US", EUR: "EZ", GBP: "GB", JPY: "JP", CHF: "CH", AUD: "AU", CAD: "CA", NZD: "NZ" })[m.c]], coreCell = "–";
      /* même règle que le tableau « Indicateurs macro » (indAuto), pour afficher partout le même chiffre */
      var ia = indAuto("core", m.c);
      if (ia) coreCell = fmt(ia.v, 1) + ' %<br><small title="' + esc(ia.src) + '">auto · ' + esc(ia.per) + "</small>";
      else if (cr && ageDays(cr.asof) <= 150) coreCell = fmt(cr.v, 1) + ' %<br><small title="' + esc(cr.via) + '">auto · ' + MOIS[parseInt(String(cr.asof).slice(5, 7), 10) - 1] + "</small>";
      /* taux réel = taux directeur (Fed : milieu de fourchette) − inflation sous-jacente */
      var rv = pr && pr.auto ? (m.c === "USD" ? pr.v - 0.125 : pr.v) : null, cv = ia ? ia.v : cr && ageDays(cr.asof) <= 150 ? cr.v : null, real = cv === null || rv === null || rv === undefined ? null : rv - cv;
      var realCell = real === null ? "–" : '<span class="' + (real > 0.5 ? "up" : real < -0.5 ? "down" : "") + '">' + (real >= 0 ? "+" : "−") + fmt(Math.abs(real), 1) + " pt</span><br><small>" + (real > 0.5 ? "restrictif" : real < -0.5 ? "accommodant" : "neutre") + "</small>";
      var nx = nextOf(m.c), nd = nx ? Math.round((parseD(nx.d) - today) / 864e5) : null, nextCell = nx ? parseD(nx.d).toLocaleDateString("fr-FR", { day: "numeric", month: "short" }) + "<br><small>" + (nd === 0 ? "aujourd'hui" : nd === 1 ? "demain" : "dans " + nd + " j") + (nx.t ? " · provisoire" : "") + "</small>" : "–";
      return '<tr data-det="rate:' + m.c + '"><td><b>' + m.b + "</b> <small>" + m.c + '</small> <span class="more">›</span></td><td class="r num">' + rateCell + "</td><td>" + dec + '</td><td class="r num">' + nextCell + '</td><td class="r num">' + cpiCell + '</td><td class="r num col-core">' + coreCell + '</td><td class="r num">' + realCell + "</td></tr>";
    }).join("");
    renderCbHist(); renderProbasX(); renderCbPath(); renderCbHawk(); renderRdiff(); renderFedSpeak(); renderCbSurp(); renderCbVotes(); renderRstar(); renderMof();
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
    h += '<p class="note">Probabilités implicites calculées et publiées gratuitement chaque jour par <a href="https://centralbank.watch/" target="_blank" rel="noopener">Central Bank Watch</a> (site tiers, non officiel) à partir des contrats à terme de taux courts de chaque devise ; BCE : contrats €STR. Les colonnes « plus haut / inchangé / plus bas » sont cumulées depuis aujourd\'hui : la probabilité d\'une réunion inclut les mouvements attendus avant elle. Pour la Fed, le calcul du terminal sur les contrats fed funds (panneau ci-dessus) reste la référence. Banque du Canada : ce site ne publie rien, le chiffre vient des marchés de prévision Kalshi et Polymarket (moyenne).</p>';
    box.innerHTML = h;
    $("probasxMeta").innerHTML = "Central Bank Watch · " + shortD(AUTO.cbprob.fetched.slice(0, 10));
  }
  /* ---------- Taux attendus à 6 et 12 mois, écart de taux contre la paire, Fed contre marché (29 nov. 2026) ----------
     Sources : chemin réunion par réunion publié chaque jour par Central Bank Watch (robot do_cbwatch → AUTO.cbprob),
     taux directeurs (policyRate, BRI), clôtures quotidiennes (AUTO.daily), contrats fed funds (AUTO.zq). Rien n'est saisi à la main. */
  function cbCur(c) { /* taux actuel dans les mêmes termes que le chemin publié (Fed : milieu de fourchette) */
    var m = MACRO.filter(function (x) { return x.c === c; })[0], pr = m && AUTO ? policyRate(m) : null;
    if (!pr || !pr.auto) return null; return c === "USD" ? pr.v - 0.125 : pr.v;
  }
  function cbHz(path, days) { /* même règle que le robot (at_horizon) : le chemin doit aller jusqu'à moins de 75 j de l'horizon */
    var now = Date.now(), hz = new Date(now + days * 864e5).toISOString().slice(0, 10), lim = new Date(now + (days - 75) * 864e5).toISOString().slice(0, 10);
    var pts = (path || []).filter(function (x) { return x.d && x.rate !== null && x.rate !== undefined; });
    if (!pts.length || pts[pts.length - 1].d < lim) return null;
    var b = pts.filter(function (x) { return x.d <= hz; }); return b.length ? b[b.length - 1] : null;
  }
  function cbBp(v) { return (v >= 0 ? "+" : "−") + fmtN(Math.abs(v) * 100, 0) + " pb"; }
  function cbPt(v) { return (v >= 0 ? "+" : "−") + fmt(Math.abs(v), 2) + " pt"; }
  function cbMoves(d) { if (d === null) return "–"; var n = d / 0.25; return Math.abs(d) < 0.08 ? "statu quo" : "≈ " + fmtN(Math.abs(n), 1) + (d > 0 ? " hausse" : " baisse") + (Math.abs(n) >= 1.5 ? "s" : "") + " de 0,25 pt"; }
  var CB_ORD = ["USD", "EUR", "GBP", "JPY", "CHF", "AUD", "CAD", "NZD"];
  /* 12 déc. 2026 : classement des 8 banques centrales, de la plus hawkish (envisage de monter ses taux) à la plus dovish.
     Données réelles seulement : chemin de taux du marché (Central Bank Watch), dernière décision (BRI / communiqués), inflation sous-jacente. */
  var CBH_SEL = "all", CBH_PER = 3;
  document.addEventListener("click", function (e) { var t = e.target.closest && e.target.closest("[data-cbhp]"); if (!t) return; e.preventDefault(); CBH_PER = +t.getAttribute("data-cbhp"); renderCbHawk(); var v = document.querySelector(".cbhviz"); if (v) v.scrollIntoView({ block: "start" }); });
  document.addEventListener("click", function (e) { var t = e.target.closest && e.target.closest("[data-cbh]"); if (!t) return; e.preventDefault(); CBH_SEL = t.getAttribute("data-cbh"); renderCbHawk(); var v = document.querySelector(".cbhviz"); if (v) v.scrollIntoView({ block: "start" }); });
  var CBH_CC = { USD: "US", EUR: "EZ", GBP: "GB", JPY: "JP", CHF: "CH", AUD: "AU", CAD: "CA", NZD: "NZ" };
  function renderCbHawk() {
    var box = $("cbhawkBody"); if (!box || !AUTO) return;
    var P = (AUTO.cbprob && AUTO.cbprob.b) || {}, POL = AUTO.policy || {}, NEWS = AUTO.cb_news || {}, CORE = AUTO.core || {}, H = (AUTO.cbprob && AUTO.cbprob.hist) || {};
    var wk = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10), lim = new Date(Date.now() - 400 * 864e5).toISOString().slice(0, 10);
    var L = CB_ORD.map(function (c) {
      var x = P[c] || {}, cur = cbCur(c), path = x.path || [], h12 = cbHz(path, 365);
      var m = MACRO.filter(function (y) { return y.c === c; })[0], pr = m ? policyRate(m) : null;   // même taux que le reste de la page (source la plus récente)
      var rate = pr && pr.auto ? pr.v : null, rd = pr && pr.since, last = pr && pr.auto && pr.prev !== null && pr.prev !== undefined ? pr.v - pr.prev : null;
      var hz = 12; if (!h12) { h12 = cbHz(path, 182); hz = 6; }
      var d12 = h12 && cur !== null ? h12.rate - cur : null;
      var old = (H[c] || []).filter(function (e) { return e.d <= wk && e.r12 !== null && e.r12 !== undefined; }).pop(), drift = old && h12 ? h12.rate - old.r12 : null;
      var nx = null; if (x.what && typeof x.p === "number") nx = { up: /hike/i.test(x.what), dn: /cut/i.test(x.what), p: x.p, d: x.meet };
      var co = CORE[CBH_CC[c]], real = co && co.asof >= lim && typeof rate === "number" ? rate - co.v : null;
      var sc = d12 !== null ? d12 * 4 * (hz === 6 ? 1.5 : 1) : nx ? (nx.up ? 1 : nx.dn ? -1 : 0) * nx.p / 100 : 0;   // en nombre de hausses de 0,25 attendues
      if (d12 === null && last !== null) sc += last > 0 ? 0.3 : last < 0 ? -0.3 : 0;
      return { c: c, hz: hz, rate: rate, rd: rd, last: last, d12: d12, drift: drift, nx: nx, real: real, co: co, sc: sc, has: d12 !== null || !!nx };
    });
    L.sort(function (a, b) { return b.sc - a.sc; });
    var lab = function (r) { return r.d12 === null && !r.nx && r.last === null ? ["", "données insuffisantes"] : r.sc >= 0.6 ? ["up", "hawkish"] : r.sc >= 0.2 ? ["up", "plutôt hawkish"] : r.sc <= -0.6 ? ["down", "dovish"] : r.sc <= -0.2 ? ["down", "plutôt dovish"] : ["", "neutre"]; };
    var rows = L.map(function (r, i) {
      var b = lab(r);
      return "<tr><td class=\"num\">" + (i + 1) + "</td><td><b>" + CBN[r.c] + "</b> <small>" + r.c + "</small></td>" +
        '<td><b class="' + b[0] + '">' + b[1] + "</b></td>" +
        '<td class="r num">' + (typeof r.rate === "number" ? fmt(r.rate, 2) + " %" : "–") + "</td>" +
        "<td>" + (r.last === null ? "–" : r.last > 0 ? '<span class="up">hausse</span>' : r.last < 0 ? '<span class="down">baisse</span>' : "maintien") + (r.rd ? "<br><small>" + shortD(r.rd) + "</small>" : "") + "</td>" +
        "<td>" + (r.nx ? (r.nx.up ? '<span class="up">hausse</span>' : r.nx.dn ? '<span class="down">baisse</span>' : "maintien") + " à " + fmtN(r.nx.p, 0) + " %<br><small>" + shortD(r.nx.d) + "</small>" : "<small>non publié</small>") + "</td>" +
        '<td class="r num">' + (r.d12 !== null ? '<b class="' + (Math.abs(r.d12) < 0.005 ? "" : cls(r.d12)) + '">' + cbBp(r.d12) + "</b><br><small>" + cbMoves(r.d12) + (r.hz === 6 ? " (sur 6 mois)" : "") + "</small>" : "<small>non publié</small>") + "</td>" +
        '<td class="r num">' + (r.drift !== null ? '<span class="' + (Math.abs(r.drift) < 0.005 ? "" : cls(r.drift)) + '">' + cbBp(r.drift) + "</span>" : "–") + "</td>" +
        '<td class="r num">' + (r.real !== null ? fmt(r.real, 2) + " pt<br><small>sous-jacente " + fmt(r.co.v, 1) + " %</small>" : "–") + "</td></tr>";
    }).join("");
    var top = L.filter(function (r) { return r.has; }), hi = top[0], lo = top[top.length - 1];
    var txt = '<p class="cxclair"><b>En clair :</b> une banque centrale « hawkish » (faucon) veut freiner l\'inflation : elle monte ses taux ou s\'apprête à le faire. Sa monnaie a alors tendance à <b>monter</b>. Une banque « dovish » (colombe) baisse ses taux ou s\'apprête à le faire : sa monnaie a tendance à <b>baisser</b>. Le classement se base surtout sur ce que le marché attend dans les 12 prochains mois.' +
      (hi && lo && hi !== lo ? "<br>Aujourd'hui, la plus hawkish est <b>" + CBN[hi.c] + "</b> (" + hi.c + ")" + (hi.d12 !== null ? " : le marché attend " + cbMoves(hi.d12) + " sur " + hi.hz + " mois" : "") + ". " + (lo.sc > 0.2 ? "Toutes vont plutôt vers des hausses ; la moins hawkish est <b>" : lo.sc >= -0.2 ? "La moins hawkish est <b>" : "La plus dovish est <b>") + CBN[lo.c] + "</b> (" + lo.c + ")" + (lo.d12 !== null ? " : " + cbMoves(lo.d12) : "") + ". Pour une paire de devises, acheter la monnaie de la banque la plus hawkish contre celle de la moins hawkish va dans le sens des taux (" + hi.c + "/" + lo.c + ") ; ce n'est pas un conseil, seulement une lecture." + (lo.d12 === null ? " Attention : pour " + CBN[lo.c] + ", les attentes du marché sur 12 mois ne sont pas publiées, son rang est moins sûr." : "") : "") + "</p>";
    box.innerHTML = txt + '<div class="tbl"><table><thead><tr><th>#</th><th>Banque</th><th>Ton</th><th class="r">Taux</th><th>Dernière décision</th><th>Prochaine réunion (marché)</th><th class="r">Attendu sur 12 mois</th><th class="r">Changement en 7 j</th><th class="r">Taux réel</th></tr></thead><tbody>' + rows + "</tbody></table></div>" +
      '<p class="note">Attendu sur 12 mois et prochaine réunion : contrats à terme de taux courts, via <a href="https://centralbank.watch/" target="_blank" rel="noopener">Central Bank Watch</a> (mis à jour chaque jour). « Changement en 7 j » positif = le marché devient plus hawkish. Taux réel = taux directeur moins inflation sous-jacente (positif = politique restrictive). Banques sans chemin publié (« non publié ») : classées d\'après la prochaine réunion et la dernière décision.</p>';
    /* Visuel des cycles : taux directeur de chaque banque depuis 2024 (marches = décisions réelles), prolongé en pointillé par le chemin attendu par le marché */
    var today = new Date().toISOString().slice(0, 10), S1 = [], S2 = [];
    var y0 = new Date(Date.now() - CBH_PER * 365.25 * 864e5).toISOString().slice(0, 10);
    var stepsOf = function (c) {
      var pol = POL[c] || {}, long = pol.dall && pol.dall.length && pol.d0, D = ((long ? pol.dall : pol.dec) || []).slice(), cur = cbCur(c), lv = [];
      var m = MACRO.filter(function (y) { return y.c === c; })[0], pr = m ? policyRate(m) : null;
      if (pr && pr.auto && pr.since && D.length && pr.since > D[D.length - 1][0] && cur !== null) D.push([pr.since, cur, cur - D[D.length - 1][1]]);
      if (!D.length) return [];
      /* avant la fenêtre quotidienne (3 ans) : niveaux de fin de mois (BRI mensuel, 20 ans), seulement quand le niveau change */
      if (long && pol.mlong) { var pv = null; pol.mlong.forEach(function (x) { var d = x[0] + "-28"; if (d < pol.d0[0] && x[1] !== pv) { lv.push([d, x[1]]); pv = x[1]; } }); }
      if (long) lv.push([pol.d0[0], pol.d0[1]]); else if (typeof D[0][2] === "number") lv.push(["2000-01-01", Math.round((D[0][1] - D[0][2]) * 1000) / 1000]);
      D.forEach(function (x) { lv.push([x[0], x[1]]); });
      /* coupe à la période choisie : niveau en vigueur au début de la période, puis les décisions suivantes */
      var before = lv.filter(function (x) { return x[0] <= y0; }), after = lv.filter(function (x) { return x[0] > y0; });
      var pts = (before.length ? [[y0 < lv[0][0] ? lv[0][0] : y0, before[before.length - 1][1]]] : []).concat(after), out = [];
      pts.forEach(function (x, i) { if (i) { var dm = new Date(Date.parse(x[0]) - 864e5).toISOString().slice(0, 10); out.push([dm, pts[i - 1][1]]); } out.push([x[0], x[1]]); });
      if (out.length) out.push([today, out[out.length - 1][1]]);
      return out;
    };
    var rateAt = function (st, d) { var v = null; st.forEach(function (p) { if (p[0] <= d) v = p[1]; }); return v; };
    var sel = CBH_SEL, ST = {}, GA = {};
    CB_ORD.forEach(function (c) {
      var st = stepsOf(c); if (st.length < 2) return; ST[c] = st;
      GA[c] = (H[c] || []).filter(function (e) { return e.r12 !== null && e.r12 !== undefined; }).map(function (e) { var r = rateAt(st, e.d); return r === null ? null : [e.d, Math.round((e.r12 - r) * 100)]; }).filter(Boolean);
    });
    var show = sel === "all" ? CB_ORD.filter(function (c) { return ST[c]; }) : [sel];
    show.forEach(function (c) {
      var st = ST[c]; if (!st) return; var one = sel !== "all";
      S1.push({ label: c, color: ANA_COL[c], width: one ? 2 : 1.6, pts: st });   /* 20 déc. 2026 : traits comme la page Charts */
      var path = (P[c] && P[c].path) || [];
      if (path.length && one) S1.push({ label: c + " →", color: ANA_COL[c], width: one ? 2.6 : 1.6, dash: [6, 5], dots: one, pts: [[today, st[st.length - 1][1]]].concat(path.map(function (p) { return [p.d, p.rate]; })) });
      if (GA[c] && GA[c].length >= 3) S2.push({ label: c, color: ANA_COL[c], width: one ? 3 : 2, dots: true, pts: GA[c] });
    });
    /* Résumé en clair du cycle de la banque choisie */
    var cyc = "";
    if (sel !== "all" && ST[sel]) {
      /* découpe en cycles : suite de décisions dans le même sens ; les petits allers-retours (< 0,3 pt) ne comptent pas comme un cycle */
      var st = ST[sel], lv = [], cyl = [], MO = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
      var md = function (d) { return MO[+d.slice(5, 7) - 1] + " " + d.slice(0, 4); };
      st.forEach(function (p) { if (!lv.length || Math.abs(p[1] - lv[lv.length - 1][1]) > 1e-9) lv.push(p); });
      var a = lv[0], b = lv[0], dir = 0, f0 = null;   // f0 = date de la première décision du cycle
      for (var k = 1; k < lv.length; k++) { var dd = lv[k][1] > b[1] ? 1 : -1;
        if (dir && dd !== dir) { if (Math.abs(b[1] - a[1]) >= 0.3) cyl.push([dir, a, b, f0]); a = b; f0 = null; }
        if (f0 === null) f0 = lv[k][0];
        dir = dd; b = lv[k]; }
      if (dir && Math.abs(b[1] - a[1]) >= 0.3) cyl.push([dir, a, b, f0]);
      var rr = L.filter(function (r) { return r.c === sel; })[0], last = st[st.length - 1];
      var fu = rr && rr.d12 !== null ? " <b>Ensuite</b>, le marché attend " + cbMoves(rr.d12) + " sur " + rr.hz + " mois." : rr && rr.nx ? " Prochaine réunion (" + shortD(rr.nx.d) + ") : " + (rr.nx.up ? "hausse" : rr.nx.dn ? "baisse" : "maintien") + " probable à " + fmtN(rr.nx.p, 0) + " %." : "";
      var txc = cyl.slice(-5).map(function (c) { return "<li>" + (c[0] > 0 ? '<span class="up">hausse</span>' : '<span class="down">baisse</span>') + " de " + fmt(c[1][1], 2) + " % à " + fmt(c[2][1], 2) + " % (" + md(c[3] || c[1][0]) + " → " + md(c[2][0]) + ", " + (c[0] > 0 ? "+" : "−") + fmtN(Math.abs(c[2][1] - c[1][1]) * 100, 0) + " pb)</li>"; }).join("");
      cyc = '<div class="cxclair"><b>' + CBN[sel] + "</b> : " + (cyl.length ? cyl.length + " cycle" + (cyl.length > 1 ? "s" : "") + " sur la période" + (cyl.length > 5 ? " (les 5 derniers)" : "") + "<ul style=\"margin:6px 0 6px 18px;padding:0\">" + txc + "</ul>" : "pas de cycle marqué sur la période. ") +
        "Taux aujourd'hui : <b>" + fmt(last[1], 2) + " %</b>." + fu + "</div>";
    }
    var seg = '<div class="seg cbhseg" role="group" aria-label="Banque">' + [["all", "Toutes"]].concat(CB_ORD.filter(function (c) { return ST[c]; }).map(function (c) { return [c, { USD: "Fed", EUR: "BCE", GBP: "BoE", JPY: "BoJ", CHF: "BNS", AUD: "RBA", CAD: "BoC", NZD: "RBNZ" }[c]]; })).map(function (x) {
      return '<button type="button" data-cbh="' + x[0] + '" aria-pressed="' + (sel === x[0]) + '">' + (x[0] !== "all" ? '<i style="background:' + ANA_COL[x[0]] + '"></i>' : "") + esc(x[1]) + "</button>"; }).join("") + "</div>";
    var per = '<div class="seg cbhper" role="group" aria-label="Période">' + [[1, "1 an"], [3, "3 ans"], [5, "5 ans"], [10, "10 ans"], [20, "20 ans"]].map(function (x) {
      return '<button type="button" data-cbhp="' + x[0] + '" aria-pressed="' + (CBH_PER === x[0]) + '">' + x[1] + "</button>"; }).join("") + "</div>";
    box.insertAdjacentHTML("beforeend",
      '<div class="cbhviz"><h3 class="sub">Les cycles de taux : qui monte, qui baisse</h3><p class="hint">Touchez une banque pour voir sa courbe seule. Ligne pleine = taux décidé (chaque marche est une décision). Pointillé « → » (quand une banque est choisie) = ce que le marché attend.</p>' + per + seg + cyc +
      '<div class="uchart" id="cbhawkChart"></div>' +
      '<h3 class="sub">Hausse attendue sur 12 mois, jour après jour</h3><p class="hint">En points de base (100 pb = 1 point de taux). Plus haut = plus hawkish ; courbe qui monte = la banque devient plus hawkish ; sous zéro = baisses attendues (dovish).</p><div class="uchart" id="cbhawkGauge"></div></div>');
    anaChart($("cbhawkChart"), S1, { tagW: [116, 150], h: 420, dec: 2, unit: " %", tags: true, price: true, empty: "Historique des décisions pas encore disponible." });
    anaChart($("cbhawkGauge"), S2, { tagW: [116, 150], h: 240, dec: 0, unit: " pb", tags: true, empty: sel === "all" ? "L'historique des attentes se remplit chaque jour (il faut au moins 3 jours)." : "Pas d'attentes de marché publiées pour cette banque." });
    $("cbhawkMeta").innerHTML = AUTO.cbprob && AUTO.cbprob.fetched ? "Central Bank Watch · " + shortD(AUTO.cbprob.fetched.slice(0, 10)) : "robot";
  }
  function renderCbPath() {
    var box = $("cbpathBody"); if (!box) return;
    var P = AUTO && AUTO.cbprob && AUTO.cbprob.b;
    if (!P) { box.innerHTML = '<p class="note pad">Les attentes du marché arrivent au prochain passage du robot.</p>'; return; }
    var H = AUTO.cbprob.hist || {}, wk = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10), best = null, ser = [], today = new Date().toISOString().slice(0, 10);
    var rows = CB_ORD.map(function (c) {
      var x = P[c], cur = cbCur(c), path = (x && x.path) || [], h6 = cbHz(path, 182), h12 = cbHz(path, 365), nx = path[0];
      var old = (H[c] || []).filter(function (e) { return e.d <= wk && e.r12 !== null && e.r12 !== undefined; }).pop();
      var d12 = h12 && cur !== null ? h12.rate - cur : null;
      if (d12 !== null && (!best || Math.abs(d12) > Math.abs(best.d))) best = { c: c, d: d12 };
      if (path.length >= 2 && cur !== null) ser.push({ label: c, color: ANA_COL[c], width: c === "USD" ? 2.2 : 1.6, main: c === "USD", dots: true, pts: [[today, cur]].concat(path.map(function (p) { return [p.d, p.rate]; })) });
      var cell = function (h) { return h ? "<b>" + fmt(h.rate, 2) + " %</b>" + (cur !== null ? '<br><small class="' + (Math.abs(h.rate - cur) < 0.005 ? "" : cls(h.rate - cur)) + '">' + cbBp(h.rate - cur) + "</small>" : "") : '<small title="Le chemin publié par la source ne va pas jusqu\'à cet horizon">au-delà du chemin publié</small>'; };
      var mid = !path.length ? '<td colspan="4"><small>La source ne publie pas de chemin de taux pour cette banque' + (x && x.meet ? " (prochaine réunion le " + shortD(x.meet) + ")" : "") + ".</small></td>" :
        '<td class="r num">' + (nx ? fmt(nx.rate, 2) + " %<br><small>" + shortD(nx.d) + "</small>" : "–") + '</td><td class="r num">' + cell(h6) + '</td><td class="r num">' + cell(h12) + "</td><td>" + cbMoves(d12) +
        (old && h12 ? '<br><small class="' + (Math.abs(h12.rate - old.r12) < 0.005 ? "" : cls(h12.rate - old.r12)) + '">' + cbBp(h12.rate - old.r12) + " en 7 j</small>" : "") + "</td>";
      return "<tr><td><b>" + CBN[c] + "</b> <small>" + c + '</small></td><td class="r num">' + (cur === null ? "–" : fmt(cur, 2) + " %") + "</td>" + mid +
        "<td><small>" + (x && x.asof ? shortD(x.asof) + " " + badge(ageDays(x.asof) <= 4 ? "ok" : "old") : "–") + "</small></td></tr>";
    }).join("");
    var txt = best ? "Sur 12 mois, le marché attend le plus gros mouvement chez <b>" + CBN[best.c] + "</b> : " + cbMoves(best.d) + " (" + cbBp(best.d) + "). Une banque dont le marché attend plus de hausses que les autres soutient en général sa devise." : "";
    box.innerHTML = (txt ? '<p class="hint" style="max-width:none;padding:10px 14px 0">' + txt + "</p>" : "") +
      '<div class="tbl"><table><thead><tr><th>Banque</th><th class="r">Taux actuel</th><th class="r">Prochaine réunion</th><th class="r">Dans 6 mois</th><th class="r">Dans 12 mois</th><th>Lecture sur 12 mois</th><th>Calcul du</th></tr></thead><tbody>' + rows + "</tbody></table></div>" +
      '<div class="uchart" id="cbpathChart" style="padding:4px 10px 0"></div>' +
      '<p class="note">Taux attendu après la dernière réunion avant l\'horizon, recalculé chaque jour à partir des contrats à terme de taux courts par <a href="https://centralbank.watch/" target="_blank" rel="noopener">Central Bank Watch</a> (site tiers, non officiel). Fed : milieu de fourchette ; BCE : taux de dépôt. Écart en points de base (pb) par rapport au taux actuel. « En 7 j » : changement des attentes en une semaine (historique relevé par le robot depuis le 29 nov. 2026, visible à partir du 6 déc.). Courbe : chemin attendu, réunion par réunion.</p>';
    anaChart($("cbpathChart"), ser, { h: 280, dec: 2, unit: " %", tags: true, empty: "Pas encore de chemin de taux publié." });
    $("cbpathMeta").innerHTML = "Central Bank Watch · " + shortD(AUTO.cbprob.fetched.slice(0, 10));
  }
  /* Écart de taux directeurs entre les deux devises d'une paire, comparé au cours de la paire (1 an) */
  var RD_PAIRS = [["eur", "EUR/USD", "EUR", "USD"], ["gbp", "GBP/USD", "GBP", "USD"], ["jpy", "USD/JPY", "USD", "JPY"], ["aud", "AUD/USD", "AUD", "USD"], ["nzd", "NZD/USD", "NZD", "USD"], ["cad", "USD/CAD", "USD", "CAD"], ["chf", "USD/CHF", "USD", "CHF"]];
  var rdPair = "eur"; try { rdPair = localStorage.getItem("mf-rdpair") || "eur"; } catch (e) { /* stockage indisponible */ }
  function rdRateAt(c, d) { /* taux en vigueur le jour d d'après l'historique des décisions (BRI) */
    var p = AUTO && AUTO.policy && AUTO.policy[c]; if (!p || !p.dec || !p.dec.length) return null;
    var r = null; p.dec.forEach(function (x) { if (x[0] <= d) r = x[1]; }); return r;
  }
  function renderRdiff() {
    var box = $("rdiffBody"); if (!box) return;
    var pr = RD_PAIRS.filter(function (x) { return x[0] === rdPair; })[0] || RD_PAIRS[0], k = pr[0], A = pr[2], B = pr[3];
    var S = AUTO && AUTO.daily && AUTO.daily[k] && AUTO.daily[k].c;
    var seg = '<div class="seg" role="group" aria-label="Paire" style="margin:12px 14px 4px;width:max-content;max-width:calc(100% - 28px);overflow-x:auto">' + RD_PAIRS.map(function (x) { return '<button type="button" data-rdp="' + x[0] + '" aria-pressed="' + (x[0] === k) + '">' + x[1] + "</button>"; }).join("") + "</div>";
    if (!S || S.length < 30 || !AUTO.policy) { box.innerHTML = seg + '<p class="note pad">Cours ou taux pas encore relevés par le robot.</p>'; return; }
    var lim = new Date(Date.now() - 366 * 864e5).toISOString().slice(0, 10), px = S.filter(function (r) { return r[0] >= lim; });
    var dif = px.map(function (r) { var a = rdRateAt(A, r[0]), b = rdRateAt(B, r[0]); return [r[0], a === null || b === null ? null : a - b]; });
    var ca = cbCur(A), cb = cbCur(B), now = ca !== null && cb !== null ? ca - cb : null, today = new Date().toISOString().slice(0, 10);
    if (now !== null) dif.push([today, now]);
    var P = (AUTO.cbprob && AUTO.cbprob.b) || {}, fut = [], exp = {};
    [182, 365].forEach(function (n) { var ha = cbHz(P[A] && P[A].path, n), hb = cbHz(P[B] && P[B].path, n); if (ha && hb) { exp[n] = ha.rate - hb.rate; fut.push([new Date(Date.now() + n * 864e5).toISOString().slice(0, 10), exp[n]]); } });
    var d0 = dif.filter(function (r) { return r[1] !== null; })[0], p0 = px[0][1], p1 = px[px.length - 1][1], chg = (p1 / p0 - 1) * 100, dd = d0 && now !== null ? now - d0[1] : null;
    var fav = function (v) { return v > 0 ? A : B; }, t = [];
    if (now !== null) t.push("Aujourd'hui, le taux " + A + " est " + (Math.abs(now) < 0.005 ? "égal au" : now > 0 ? "au-dessus du" : "en dessous du") + " taux " + B + (Math.abs(now) < 0.005 ? "" : " de <b>" + fmt(Math.abs(now), 2) + " pt</b>") + ".");
    if (dd !== null) t.push("En 1 an, l'écart a " + (Math.abs(dd) < 0.005 ? "peu bougé" : "bougé de " + cbBp(dd) + " en faveur de " + fav(dd)) + " ; " + pr[1] + " a " + (chg >= 0 ? "monté" : "baissé") + " de <b>" + fmt(Math.abs(chg), 1) + " %</b>.");
    if (exp[365] !== undefined && now !== null) t.push("D'ici 12 mois, le marché attend un écart de <b>" + cbPt(exp[365]) + "</b> (" + (Math.abs(exp[365] - now) < 0.05 ? "presque inchangé" : cbBp(exp[365] - now) + ", en faveur de " + fav(exp[365] - now)) + ").");
    else t.push("Écart attendu dans 12 mois : la source ne publie pas le chemin de taux des deux banques.");
    t.push("En général, la devise dont le taux monte par rapport à l'autre a tendance à s'apprécier, mais ce n'est pas une règle : le risque et la croissance comptent aussi.");
    var tile = function (l, v) { return '<div class="stat"><small>' + l + "</small><b>" + v + "</b></div>"; };
    box.innerHTML = seg + '<div style="padding:8px 14px;display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px">' +
      tile("Écart " + A + " − " + B, now === null ? "–" : cbPt(now)) +
      tile("Attendu dans 6 mois", exp[182] === undefined ? "–" : cbPt(exp[182])) +
      tile("Attendu dans 12 mois", exp[365] === undefined ? "–" : cbPt(exp[365])) +
      tile(pr[1] + " sur 1 an", '<span class="' + cls(chg) + '">' + (chg >= 0 ? "+" : "−") + fmt(Math.abs(chg), 1) + " %</span>") + "</div>" +
      '<p class="hint" style="max-width:none;padding:0 14px">' + t.join(" ") + "</p>" +
      '<div class="uchart" id="rdiffChart1" style="padding:4px 10px 0"></div><div class="uchart" id="rdiffChart2" style="padding:4px 10px 0"></div>' +
      '<p class="note">Écart = taux directeur ' + A + " − taux directeur " + B + " (Fed : milieu de fourchette), d'après l'historique des décisions de la BRI et le taux actuel. Pointillés : écart attendu par le marché dans 6 et 12 mois (Central Bank Watch, site tiers). Cours : clôtures quotidiennes relues par le robot (dernière : " + shortD(p1 === undefined ? today : px[px.length - 1][0]) + ").</p>";
    anaChart($("rdiffChart1"), [{ main: true, label: "Écart", color: "#f2b01e", width: 2, pts: dif }, { label: "Attendu", color: "#8d877a", dash: [5, 5], dots: true, pts: fut.length && now !== null ? [[today, now]].concat(fut) : [] }], { h: 210, dec: 2, unit: " pt", tags: true });
    anaChart($("rdiffChart2"), [{ main: true, label: pr[1], color: ANA_COL[A === "USD" ? B : A], width: 1.8, pts: px }], { h: 210, dec: k === "jpy" ? 2 : 4, tags: true, price: true });
    $("rdiffMeta").innerHTML = "robot · BRI, Central Bank Watch, clôtures";
  }
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-rdp]"); if (!t) return;
    rdPair = t.dataset.rdp; try { localStorage.setItem("mf-rdpair", rdPair); } catch (x) { /* stockage indisponible */ } renderRdiff();
  });
  /* Dot plot contre le marché : médiane de la Fed (fin d'année) contre trois mesures de marché */
  function renderDotMkt() {
    var box = $("dpMkt"), f = AUTO && AUTO.projections && AUTO.projections.fed; if (!box) return;
    if (!f || !f.median || !f.median.rows.ffr) { box.innerHTML = ""; return; }
    var yrs = f.median.years, med = f.median.rows.ffr.v, Z = AUTO.zq || {}, cw = (AUTO.cbprob && AUTO.cbprob.b && AUTO.cbprob.b.USD && AUTO.cbprob.b.USD.path) || [];
    var kal = {}; (typeof fedPath === "function" ? fedPath() : []).forEach(function (p) { var yr = "20" + p.label.slice(-2); if (!kal[yr] || p.close > kal[yr].close) kal[yr] = p; });
    var fut = function (y) { var z = Z[(+y + 1) + "-01"]; return z && typeof z.p === "number" ? 100 - z.p : null; };
    var cbw = function (y) { var r = cw.filter(function (p) { return p.d.slice(0, 4) === y; }); return r.length && r[r.length - 1].d.slice(5, 7) >= "11" ? r[r.length - 1].rate : null; };
    var cell = function (v) { return v === null || v === undefined ? "<small>pas encore coté</small>" : fmt(v, 2) + " %"; };
    var gap = [], cols = yrs.filter(function (y) { return /^\d{4}$/.test(y); });
    var rowsH = [["Médiane de la Fed (dot plot)", function (y, i) { return med[i]; }], ["Contrats à terme fed funds (janvier suivant)", fut], ["Central Bank Watch (dernière réunion de l'année)", cbw], ["Kalshi (dernière réunion de l'année)", function (y) { return kal[y] ? kal[y].exp - 0.125 : null; }]];
    var h = '<div class="tbl"><table><thead><tr><th>Fin d\'année</th>' + cols.map(function (y) { return '<th class="r">' + y + "</th>"; }).join("") + "</tr></thead><tbody>" +
      rowsH.map(function (r, j) { return "<tr><td>" + (j ? "" : "<b>") + r[0] + (j ? "" : "</b>") + "</td>" + cols.map(function (y) { return '<td class="r num">' + cell(r[1](y, yrs.indexOf(y))) + "</td>"; }).join("") + "</tr>"; }).join("") +
      "<tr><td><b>Écart marché − Fed</b></td>" + cols.map(function (y) { var m = fut(y), md = med[yrs.indexOf(y)]; if (m === null) m = cbw(y); if (m === null || md === null || md === undefined) return '<td class="r num">–</td>'; var g = m - md; gap.push([y, g]); return '<td class="r num"><b class="' + (Math.abs(g) < 0.05 ? "" : cls(g)) + '">' + cbBp(g) + "</b></td>"; }).join("") + "</tr></tbody></table></div>";
    var g0 = gap[0], txt = g0 ? "Fin " + g0[0] + ", le marché voit le taux de la Fed " + (Math.abs(g0[1]) < 0.05 ? "<b>au même niveau</b> que la Fed elle-même" : "<b>" + fmtN(Math.abs(g0[1]) * 100, 0) + " pb " + (g0[1] > 0 ? "au-dessus" : "en dessous") + "</b> de la médiane de la Fed") + "." + (gap[1] ? " Fin " + gap[1][0] + " : " + cbBp(gap[1][1]) + "." : "") + " Un marché plus haut que la Fed signifie qu'il anticipe une Fed plus ferme qu'elle ne l'annonce (plutôt favorable au dollar) ; plus bas, l'inverse." : "";
    var ser = [{ label: "Fed", color: "#f2b01e", width: 0, dots: true, main: true, pts: cols.map(function (y) { return [y + "-12-31", med[yrs.indexOf(y)]]; }) },
      { label: "Contrats", color: "#5aa9e6", width: 1.8, pts: Object.keys(Z).sort().map(function (m) { return [m + "-15", typeof Z[m].p === "number" ? 100 - Z[m].p : null]; }) },
      { label: "CBW", color: "#8d877a", width: 1.4, dash: [4, 4], dots: true, pts: cw.map(function (p) { return [p.d, p.rate]; }) }];
    var zt = Z["2027-01"] || Z[Object.keys(Z).sort()[0]];
    box.innerHTML = '<div class="pcard" style="margin-top:12px"><h3>Fed contre marché</h3><p class="hint" style="max-width:none">' + txt + "</p>" + h + '<div class="uchart" id="dpMktChart" style="margin-top:8px"></div><p class="note">Médiane du dot plot : milieu de fourchette en fin d\'année. Contrats à terme fed funds (CME, relus par le robot) : taux effectif moyen attendu sur le mois de janvier suivant (la réunion de janvier tombe en fin de mois). Écart calculé avec les contrats, sinon Central Bank Watch. Courbe : points ambre = Fed, bleu = contrats mois par mois, gris = Central Bank Watch réunion par réunion.' + (zt && zt.t ? " Contrats relevés le " + shortD(String(zt.t).slice(0, 10)) + "." : "") + "</p></div>";
    anaChart($("dpMktChart"), ser, { h: 250, dec: 2, unit: " %", tags: true });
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
    var sg = function (v, u, dd) { return v === null || v === undefined || isNaN(v) ? "–" : '<span class="' + (v > 0 ? "up" : v < 0 ? "down" : "") + '">' + (v >= 0 ? "+" : "−") + fmt(Math.abs(v), dd) + u + "</span>"; };
    box.innerHTML = rows.length ? '<div class="tbl"><table><thead><tr><th>Réunion</th><th>Banque</th><th class="r">Décision</th><th>Attendu la veille</th><th class="r">Devise le jour même</th><th class="r">Or</th><th class="r">US 10 ans</th></tr></thead><tbody>' +
      rows.slice(0, 20).map(function (r) { return "<tr><td>" + parseD(r.md).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "2-digit" }) + "</td><td><b>" + r.b + "</b> <small>" + r.c + '</small></td><td class="r num">' + (r.ch > 0 ? "hausse " : "baisse ") + fmt(Math.abs(r.ch), 2) + " pt</td><td>" + (r.exp && r.exp.p !== null && r.exp.p !== undefined ? esc(cbWhat(r.exp.what) || "–") + " " + fmt(r.exp.p, 0) + ' % · <b class="' + (r.s === "surprise" ? "down" : "") + '">' + r.s + "</b>" : "<small>non relevé</small>") + '</td><td class="r num" title="' + esc(r.fxn) + '">' + sg(r.fx, " %", 2) + '</td><td class="r num">' + sg(r.g, " %", 2) + '</td><td class="r num">' + sg(r.y, " pb", 0) + "</td></tr>"; }).join("") + "</tbody></table></div>" +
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
    { k: "retail", l: "Ventes au détail m/m (CH : a/a ; AU : dépenses des ménages)", u: " %", d: 1, dir: 1, v: { USD: [0.8, 1.3, "sept."], EUR: [0.1, -0.6, "août"], GBP: [-0.4, 0.7, "sept."], JPY: [-1.2, 2.1, "août"], CHF: [3.2, 2.6, "août"], AUD: null, CAD: [0.7, 1.2, "sept."], NZD: [-0.5, 1.0, "juin"] } },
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
    var RX = { pmim: /(^|\s)Manufacturing PMI( Final| Flash)?$|^Business NZ PMI$/, pmis: /Services PMI( Final| Flash)?$/, /* 21 déc. 2026 : le flash de décembre passe avant le final de novembre */ trade: /^Balance of Trade$/,
      conf: /^(GfK|Gfk) Consumer Confidence$|^Consumer Confidence( Flash| Final| Index)?$|^Westpac Consumer Confidence Index$|^ANZ Roy Morgan Consumer Confidence$/,
      retail: c === "CHF" ? /^Retail Sales YoY$/ : c === "NZD" ? /^Retail Sales QoQ$/ : /^Retail Sales MoM( Final)?$/, core: /^Core Inflation Rate YoY( Final| Flash)?$/,
      /* 28 nov. 2026 : inflation, chômage et salaires suivent aussi le calendrier (chiffre du jour de publication) */
      cpi: /^Inflation Rate YoY( Final| Flash)?$/, unemp: /^Unemployment Rate$/,
      wage: c === "CAD" ? /^Average Hourly Wages YoY$/ : c === "AUD" || c === "EUR" ? /^Wage Growth YoY$/ : null }[k];
    if (!RX) return null;
    var x = tvEU(cc, RX); if (!x || (x.d && ageDays(x.d) > 120)) return null;
    /* 16 déc. 2026 : la balance suisse arrive en millions (« 4089M ») et s'affichait 4089 dans une colonne en milliards */
    if (k === "trade" && x.sc && x.sc !== "B") { var f_ = { K: 1e-6, M: 1e-3, T: 1e3 }[x.sc] || 1, r_ = function (v) { return v === null || v === undefined ? v : Math.round(v * f_ * 1000) / 1000; }; x = Object.assign({}, x, { v: r_(x.v), prev: r_(x.prev) }); }
    return { v: x.v, p: x.prev !== null && x.prev !== undefined ? x.prev : x.v, dd: x.d || null, per: x.d ? shortD(x.d) : "dernier publié", src: "calendrier économique (TradingView), « " + x.t + " »" + (x.d ? ", publié le " + x.d : ", dernier chiffre publié") };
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
    return { v: l.a, p: pv, dd: l.d, per: shortD(l.d), src: "calendrier économique (TradingView), « " + l.t + " », publié le " + l.d };
  }
  /* 21 déc. 2026 (demande : « dès qu'une donnée sort, elle doit être actualisée aussi dans les données macro ») : quand le calendrier
     a déjà le chiffre d'un mois plus récent que la source officielle (BLS, BEA, FRED, Eurostat, OCDE), le tableau prend celui du
     calendrier ; la source officielle reprend la main dès qu'elle est relue. Nombre : décalage habituel, en mois, entre le mois
     mesuré et la date de publication. */
  var REL_US = { cpi: [/^Inflation Rate YoY$/, 1], core: [/^Core Inflation Rate YoY$/, 1], unemp: [/^Unemployment Rate$/, 1], nfp: [/^Non Farm Payrolls$/, 1], pce: [/^PCE Price Index YoY$/, 1], pcec: [/^Core PCE Price Index YoY$/, 1],
    ppi: [/^PPI YoY$/, 1], ahe: [/^Average Hourly Earnings YoY$/, 1], wage: [/^Average Hourly Earnings YoY$/, 1], claims: [/^Initial Jobless Claims$/, 0], jolts: [/^JOLTs Job Openings$/, 2] };
  var REL_GDP = { gdpq: /^GDP Growth Rate QoQ( Flash| Prel| Adv| 2nd Est| 3rd Est| Final)?$/, gdpy: /^GDP Growth Rate YoY( Flash| Prel| Adv| 2nd Est| 3rd Est| Final)?$/ };
  function relAsof(k, c) {
    var D = AUTO.derived || {}, I = (AUTO.infl_us && AUTO.infl_us.s) || {}, N = AUTO.national || {}, o = null;
    if (c === "USD") o = { cpi: D.us_cpi, core: D.us_core, unemp: D.us_unemp, nfp: D.us_nfp, pce: D.us_pce, pcec: D.us_pce_core, ppi: I.ppi, ahe: I.ahe, wage: I.ahe, claims: fred("ICSA"), jolts: fred("JTSJOL") }[k];
    else if (k === "cpi") o = N["cpi_" + CCODE[c]];
    else if (k === "core" && c === "EUR") o = AUTO.core && AUTO.core.EZ;
    return o ? String(o.last_obs || o.asof || "").slice(0, 10) : "";
  }
  function relNewer(k, c, o) {
    if (!AUTO || !o) return null; var t = null, mref, as, q;
    if (REL_GDP[k]) {
      if (c === "USD" || !(q = /^(\d{4})-Q(\d)$/.exec(o.t || ""))) return null; /* États-Unis : le calendrier donne un rythme annualisé, autre mesure */
      var x = tvEU(IND_CC[c], REL_GDP[k]); if (!x || !x.d || ageDays(x.d) > 120) return null;
      var y = +x.d.slice(0, 4), qq = Math.ceil(+x.d.slice(5, 7) / 3) - 1; if (!qq) { qq = 4; y--; }
      /* 22 déc. 2026 : une révision du même trimestre (2e estimation, chiffre définitif) remplace aussi l'ancien chiffre (Royaume-Uni : T3 définitif 0,6 % le 22 déc., l'OCDE avait encore 0,7 %) */
      var cq = y * 4 + qq, oq = +q[1] * 4 + +q[2], rev = cq === oq && Math.abs(x.v - o.v) >= 0.05 && ageDays(x.d) <= 60;
      return cq > oq || rev ? { v: x.v, p: x.prev !== null && x.prev !== undefined ? x.prev : rev ? o.p : o.v, per: "T" + qq + " " + y, src: "calendrier économique (TradingView), « " + x.t + " », publié le " + x.d + (rev ? " (chiffre plus récent pour le même trimestre)" : "") } : null;
    }
    var R = c === "USD" ? REL_US[k] : k === "cpi" || (k === "core" && c === "EUR") ? [null, 1] : null; if (!R) return null;
    as = relAsof(k, c); t = c === "USD" ? tvUS(R[0]) : tvInd(k, c); if (!as || !t || !t.dd) return null;
    if (k === "claims") { if ((Date.parse(t.dd) - Date.parse(as)) / 864e5 < 8) return null; }
    else {
      mref = +t.dd.slice(0, 4) * 12 + +t.dd.slice(5, 7) - R[1]; if (c === "EUR" && +t.dd.slice(8, 10) >= 25) mref++; /* estimation flash publiée en fin de mois */
      if (mref <= +as.slice(0, 4) * 12 + +as.slice(5, 7)) return null;
    }
    var f = k === "jolts" ? 1000 : 1, r = { v: Math.round(t.v * f * 1000) / 1000, p: t.p === null || t.p === undefined ? o.v : Math.round(t.p * f * 1000) / 1000, per: t.per, src: t.src + " ; la source officielle prendra le relais à sa prochaine lecture", lvl: null };
    if (k !== "claims" && Math.abs(r.v - o.v) < 0.06 && Math.abs(r.p - o.p) < 0.06) return null; /* même publication déjà lue à la source */
    if (k === "claims") { var h = (fred("ICSA") || {}).hist || []; if (h.length > 3) r.p = h[h.length - 4][1]; } /* comme la case habituelle : il y a environ 1 mois */
    if (["cpi", "core", "pce", "pcec"].indexOf(k) >= 0 && c === "USD") r.lvl = inflLvl(r.v);
    return r;
  }
  function indAuto(k, c) {
    /* chiffre réel du calendrier en priorité (le plus récent), puis sources officielles, puis dernier chiffre publié */
    if (c === "USD" && k === "retail") { var ur = tvUS(/^Retail Sales MoM$/); if (ur) return ur; }
    if (c === "USD" && k === "conf") { var uc = tvUS(/^Michigan Consumer Sentiment (Final|Prel)$/); if (uc) { uc.src = "Université du Michigan, sentiment des consommateurs ; " + uc.src; return uc; } }
    var t = c !== "USD" && ["pmim", "pmis", "retail", "trade", "conf", "unemp", "wage"].indexOf(k) >= 0 ? tvInd(k, c) : null;
    if (t && t.per !== "dernier publié") return t;
    var o_ = indAuto0(k, c), nw_ = null; try { nw_ = relNewer(k, c, o_); } catch (x) { /* calendrier pas encore lu */ }
    return nw_ || o_ || t || (c !== "USD" ? tvInd(k, c) : null);
  }
  /* mémoire du calendrier + chiffres sortis depuis (3 derniers jours), lus en direct (21 déc. 2026) */
  function ffLive() {
    var M = AUTO.ffmem || {}, C = typeof CAL === "function" ? CAL() : null, now = Date.now(), O = null; if (!C || !C.events) return M;
    C.events.forEach(function (e) {
      if (!e.a) return; var t = Date.parse(e.d); if (!(t <= now) || t < now - 3 * 864e5) return;
      var key = e.c + "|" + e.t, d = new Date(t).toISOString().slice(0, 10), m = M[key]; if (m && (m.d > d || (m.d === d && m.a !== undefined && m.a !== ""))) return;
      if (!O) O = Object.assign({}, M); O[key] = { d: d, p: e.rv || e.p, a: e.a };
    });
    return O || M;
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
    var M = ffLive(), ff = function (rx) {
      /* 28 nov. 2026 : la zone euro ne prend plus le PMI français ou allemand (« French Flash Manufacturing PMI »),
         et l'indice LSEG/Ipsos n'est pas la confiance des consommateurs suivie (GfK, Westpac, Michigan…). */
      var best = null; Object.keys(M).forEach(function (key) { var p = key.split("|"), tt = p.slice(1).join("|"); if (p[0] === c && !/^\[/.test(tt) && !/^(French|German|Italian|Spanish) /.test(tt) && !/LSEG|Ipsos/.test(tt) && rx.test(tt) && (!best || M[key].d > best.d)) best = { d: M[key].d, p: M[key].p, a: M[key].a, t: tt }; });
      if (!best || ageDays(best.d) > 75) return null;
      /* 29 nov. 2026 : chiffre réel publié ce jour-là quand le calendrier l'a relevé (a), sinon dernier chiffre avant la date (p) */
      var va = best.a !== undefined && best.a !== "" && best.d <= new Date().toISOString().slice(0, 10) ? numOf(best.a) : null; /* jamais un « réel » daté du futur */
      if (va !== null) { var vp = numOf(best.p); return { v: va, p: vp === null ? va : vp, per: shortD(best.d), src: "chiffre publié le " + best.d + " (« " + best.t + " », calendrier Forex Factory)" }; }
      var v = numOf(best.p); if (v === null) return null;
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
    /* Australie : l'ABS a remplacé l'enquête mensuelle sur le commerce de détail par l'indicateur des dépenses des ménages (2025) */
    if (k === "retail" && c === "AUD") return ff(/^Household Spending (m\/m|MoM)$/);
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
  /* =====================================================================
     VUE D'ANALYSE D'UN INDICATEUR (29 nov. 2026) : chaque indicateur du tableau macro, analysé seul, plein écran :
     8 économies, réel contre consensus, surprises, composantes (États-Unis), statistiques. Sources : calendrier économique
     relevé par le robot (TradingView : réel, prévu, précédent), BLS (composantes), FRED (inscriptions, JOLTS), ISM.
     ===================================================================== */
  var ANA_CC = { USD: "US", EUR: "EU", GBP: "GB", JPY: "JP", CHF: "CH", AUD: "AU", CAD: "CA", NZD: "NZ" };
  var ANA_COL = { USD: "#f2b01e", EUR: "#5aa9e6", GBP: "#e0607e", JPY: "#c084fc", CHF: "#ef4444", AUD: "#34d399", CAD: "#fb923c", NZD: "#94a3b8" };
  /* main : titre du calendrier (expression) pour les 8 économies, ou par devise ; comps : composantes des États-Unis */
  var ANA = {
    cpi: { main: /^Inflation Rate YoY( Final| Flash| Prel)?$/, comps: [["Sous-jacente a/a", "tv:^Core Inflation Rate YoY$"], ["IPC sur 1 mois", "tv:^Inflation Rate MoM$"], ["Logement a/a", "iu:shelter"], ["Services hors logement (supercore) a/a", "iu:supercore"]] },
    core: { main: /^Core Inflation Rate YoY( Final| Flash| Prel)?$/, comps: [["Sous-jacente sur 1 mois", "tv:^Core Inflation Rate MoM$"], ["Supercore a/a", "iu:supercore"], ["Logement a/a", "iu:shelter"], ["IPC global a/a", "tv:^Inflation Rate YoY$"]] },
    pce: { main: { USD: /^PCE Price Index YoY$/ }, comps: [["PCE sous-jacent a/a", "tv:^Core PCE Price Index YoY$"], ["PCE sur 1 mois", "tv:^PCE Price Index MoM$"], ["PCE moyenne tronquée (Fed de Dallas)", "tv:^Dallas Fed Trimmed Mean PCE$"], ["Services hors énergie et logement, 1 mois", "tv:^PCE Services Prices ex Energy & Housing MoM$"]] },
    pcec: { main: { USD: /^Core PCE Price Index YoY$/ }, comps: [["PCE sous-jacent sur 1 mois", "tv:^Core PCE Price Index MoM$"], ["PCE global a/a", "tv:^PCE Price Index YoY$"], ["Moyenne tronquée (Dallas)", "tv:^Dallas Fed Trimmed Mean PCE$"], ["Hors alimentation, énergie, logement, 1 mois", "tv:^PCE Prices ex Food, Energy & Housing MoM$"]] },
    supercore: { main: { USD: "iu:supercore" }, comps: [["Logement a/a", "iu:shelter"], ["Sous-jacente a/a", "tv:^Core Inflation Rate YoY$"], ["IPC global a/a", "tv:^Inflation Rate YoY$"]] },
    shelter: { main: { USD: "iu:shelter" }, comps: [["Supercore a/a", "iu:supercore"], ["Sous-jacente a/a", "tv:^Core Inflation Rate YoY$"]] },
    ppi: { main: { USD: /^PPI YoY$/ }, comps: [["PPI sous-jacent a/a", "tv:^Core PPI YoY$"], ["PPI sur 1 mois", "tv:^PPI MoM$"], ["Hors alimentation, énergie, commerce a/a", "tv:^PPI Ex Food Energy and Trade Services YoY$"]] },
    impp: { main: { USD: /^Import Prices YoY$/ }, comps: [["Prix à l'export a/a", "tv:^Export Prices YoY$"], ["Prix à l'import sur 1 mois", "tv:^Import Prices MoM$"]] },
    mich1: { main: { USD: /^Michigan Inflation Expectations (Final|Prel)$/ }, comps: [["Anticipations 5-10 ans", "tv:^Michigan 5 Year Inflation Expectations (Final|Prel)$"], ["Sentiment des consommateurs", "tv:^Michigan Consumer Sentiment (Final|Prel)$"], ["Conditions actuelles", "tv:^Michigan Current Conditions (Final|Prel)$"]] },
    mich5: { main: { USD: /^Michigan 5 Year Inflation Expectations (Final|Prel)$/ }, comps: [["Anticipations à 1 an", "tv:^Michigan Inflation Expectations (Final|Prel)$"], ["Sentiment des consommateurs", "tv:^Michigan Consumer Sentiment (Final|Prel)$"]] },
    unemp: { main: /^Unemployment Rate$/, comps: [["Chômage large (U6)", "tv:^U6 Unemployment Rate$"], ["Inscriptions hebdomadaires (milliers)", "fred:ICSA"], ["Inscriptions continues (milliers)", "fred:CCSA"], ["Offres d'emploi JOLTS (milliers)", "fred:JTSJOL"]] },
    nfp: { main: { USD: /^Non Farm Payrolls$/ }, comps: [["Emplois privés", "tv:^Nonfarm Payrolls Private$"], ["Taux de chômage", "tv:^Unemployment Rate$"], ["Salaire horaire sur 1 mois", "tv:^Average Hourly Earnings MoM$"]] },
    wage: { main: { USD: /^Average Hourly Earnings YoY$/, CAD: /^Average Hourly Wages YoY$/, AUD: /^Wage Growth YoY$/, EUR: /^Wage Growth YoY$/ }, comps: [["Salaire horaire sur 1 mois", "tv:^Average Hourly Earnings MoM$"], ["Coût de l'emploi sur 1 trimestre", "tv:^Employment Cost Index QoQ$"]] },
    ahe: { main: { USD: /^Average Hourly Earnings YoY$/ }, comps: [["Sur 1 mois", "tv:^Average Hourly Earnings MoM$"], ["Coût de l'emploi : salaires, 1 trimestre", "tv:^Employment Cost - Wages QoQ$"]] },
    eci: { main: { USD: /^Employment Cost Index QoQ$/ }, comps: [["Salaires", "tv:^Employment Cost - Wages QoQ$"], ["Avantages sociaux", "tv:^Employment Cost - Benefits QoQ$"]] },
    jolts: { main: { USD: "fred:JTSJOL" }, /* 19 déc. 2026 : série officielle en milliers (le calendrier donnait des millions, affichés « 8 k ») */ comps: [["Démissions", "tv:^JOLTs Job Quits$"], ["Taux de chômage", "tv:^Unemployment Rate$"]] },
    claims: { main: { USD: /^Initial Jobless Claims$/ }, comps: [["Moyenne sur 4 semaines", "tv:^Jobless Claims 4-week Average$"], ["Inscriptions continues", "tv:^Continuing Jobless Claims$"]] },
    gdpq: { main: /^GDP Growth Rate QoQ( Adv| 2nd Est| 3rd Est| Final| Flash| Prel)?$/, comps: [["Prix PCE sur 1 trimestre", "tv:^PCE Prices QoQ (Adv|2nd Est|Final)$"]] },
    gdpy: { main: /^GDP Growth Rate YoY( Adv| 2nd Est| 3rd Est| Final| Flash| Prel)?$|^GDP YoY$/, comps: [] },
    pmim: { main: /(^|\s)Manufacturing PMI( Final| Flash)?$|^Business NZ PMI$/, comps: [["ISM manufacturier", "ism:manuf.pmi"], ["Prix payés", "ism:manuf.prix"], ["Nouvelles commandes", "ism:manuf.commandes"], ["Emploi", "ism:manuf.emploi"]] },
    pmis: { main: /Services PMI( Final| Flash)?$/, comps: [["ISM services", "ism:serv.pmi"], ["Prix payés", "ism:serv.prix"], ["Nouvelles commandes", "ism:serv.commandes"], ["Emploi", "ism:serv.emploi"]] },
    ismm: { main: { USD: "ism:manuf.pmi" }, comps: [["Prix payés", "ism:manuf.prix"], ["Nouvelles commandes", "ism:manuf.commandes"], ["Emploi", "ism:manuf.emploi"]] },
    isms: { main: { USD: "ism:serv.pmi" }, comps: [["Prix payés", "ism:serv.prix"], ["Nouvelles commandes", "ism:serv.commandes"], ["Emploi", "ism:serv.emploi"], ["Activité", "ism:serv.activite"]] },
    retail: { main: { USD: /^Retail Sales MoM$/, EUR: /^Retail Sales MoM$/, GBP: /^Retail Sales MoM$/, JPY: /^Retail Sales YoY$/, CHF: /^Retail Sales YoY$/, CAD: /^Retail Sales MoM$/, NZD: /^Retail Sales QoQ$/ }, comps: [["Groupe de contrôle (entre dans le PIB)", "tv:^Retail Sales Control Group$"], ["Hors automobiles", "tv:^Retail Sales Ex Autos MoM$"], ["Hors essence et automobiles", "tv:^Retail Sales Ex Gas/Autos MoM$"], ["Sur 1 an", "tv:^Retail Sales YoY$"]] },
    trade: { main: /^Balance of Trade$/, comps: [] },
    conf: { main: { USD: /^Michigan Consumer Sentiment (Final|Prel)$/, EUR: /^Consumer Confidence( Flash| Final)?$/, GBP: /^Consumer Confidence Index$/, JPY: /^Consumer Confidence$/, CHF: /^Consumer Confidence$/, CAD: /^Consumer Confidence Index$/, NZD: /^Westpac Consumer Confidence$/ }, comps: [["Confiance du Conference Board", "tv:^CB Consumer Confidence$"], ["Conditions actuelles (Michigan)", "tv:^Michigan Current Conditions (Final|Prel)$"], ["Anticipations (Michigan)", "tv:^Michigan Consumer Expectations (Final|Prel)$"]] }
  };
  /* ---------- Composantes réelles par pays (29 nov. 2026, demande de l'utilisateur) ----------
     Zone euro : séries du calendrier (EU, DE, FR, IT) et postes Eurostat (hz:) ; États-Unis : séries TradingView, ISM, BLS (iu:). */
  var ANA_EU = {
    cpi: [["Sous-jacente a/a", "tve:^Core Inflation Rate YoY( Flash| Final)?$"], ["IPC sur 1 mois", "tve:^Inflation Rate MoM( Flash| Final)?$"], ["Énergie a/a (Eurostat)", "hz:NRG"], ["Services a/a (Eurostat)", "hz:SERV"],
      ["Alimentation, alcool, tabac a/a", "hz:FOOD"], ["Biens industriels hors énergie a/a", "hz:IGD_NNRG"], ["Électricité et gaz a/a", "hz:ELC_GAS"], ["Carburants a/a", "hz:FUEL"], ["Allemagne (IPCH) a/a", "tvc:DE:^Harmonised Inflation Rate YoY( Prel| Final)?$"],
      ["France (IPCH) a/a", "tvc:FR:^Harmonised Inflation Rate YoY( Prel| Final)?$"], ["Italie (IPCH) a/a", "tvc:IT:^Harmonised Inflation Rate YoY( Prel| Final)?$"], ["Salaires négociés a/a", "tve:^Wage Growth YoY$"]],
    core: [["Services a/a (Eurostat)", "hz:SERV"], ["Biens industriels hors énergie a/a", "hz:IGD_NNRG"], ["Services du logement a/a", "hz:SERV_HOUS"], ["Services de transport a/a", "hz:SERV_TRA"], ["Loisirs et services personnels a/a", "hz:SERV_REC"],
      ["Sous-jacente sur 1 mois", "tve:^Core Inflation Rate MoM( Flash| Final)?$"], ["IPCH global a/a", "tve:^Inflation Rate YoY( Flash| Final)?$"], ["Salaires négociés a/a", "tve:^Wage Growth YoY$"]],
    unemp: [["Allemagne", "tvc:DE:^Unemployment Rate$"], ["France", "tvc:FR:^Unemployment Rate$"], ["Italie", "tvc:IT:^Unemployment Rate$"], ["Salaires a/a", "tve:^Wage Growth YoY$"], ["PIB a/a", "tve:^GDP Growth Rate YoY( Flash| 2nd Est| 3rd Est)?$"]],
    gdpq: [["Allemagne t/t", "tvc:DE:^GDP Growth Rate QoQ( Flash| Final)?$"], ["France t/t", "tvc:FR:^GDP Growth Rate QoQ( Prel| Final)?$"], ["Italie t/t", "tvc:IT:^GDP Growth Rate QoQ( Adv| Final)?$"], ["Zone euro a/a", "tve:^GDP Growth Rate YoY( Flash| 2nd Est| 3rd Est)?$"], ["PMI composite", "tve:^S&P Global Composite PMI( Final| Flash)?$"]],
    gdpy: [["Allemagne a/a", "tvc:DE:^GDP Growth Rate YoY( Flash| Final)?$"], ["France a/a", "tvc:FR:^GDP Growth Rate YoY( Prel| Final)?$"], ["Italie a/a", "tvc:IT:^GDP Growth Rate YoY( Adv| Final)?$"], ["Zone euro t/t", "tve:^GDP Growth Rate QoQ( Flash| 2nd Est| 3rd Est)?$"]],
    pmim: [["Allemagne", "tvc:DE:^S&P Global Manufacturing PMI( Final| Flash)?$"], ["France", "tvc:FR:^S&P Global Manufacturing PMI( Final| Flash)?$"], ["PMI services", "tve:^S&P Global Services PMI( Final| Flash)?$"], ["PMI composite", "tve:^S&P Global Composite PMI( Final| Flash)?$"], ["Ifo (Allemagne)", "tvc:DE:^Ifo Business Climate$"]],
    pmis: [["Allemagne", "tvc:DE:^S&P Global Services PMI( Final| Flash)?$"], ["France", "tvc:FR:^S&P Global Services PMI( Final| Flash)?$"], ["PMI manufacturier", "tve:^S&P Global Manufacturing PMI( Final| Flash)?$"], ["PMI composite", "tve:^S&P Global Composite PMI( Final| Flash)?$"], ["Services a/a (prix, Eurostat)", "hz:SERV"]],
    retail: [["Sur 1 an", "tve:^Retail Sales YoY$"], ["Allemagne m/m", "tvc:DE:^Retail Sales MoM Real$"], ["France m/m", "tvc:FR:^Retail Sales MoM$"], ["Confiance des consommateurs", "tve:^Consumer Confidence( Flash| Final)?$"]],
    trade: [["Allemagne", "tvc:DE:^Balance of Trade$"], ["France", "tvc:FR:^Balance of Trade$"], ["Italie", "tvc:IT:^Balance of Trade$"]],
    conf: [["Sentix (investisseurs)", "tve:^Sentix Investor Confidence$"], ["ZEW (analystes)", "tve:^ZEW Economic Sentiment Index$"], ["Ifo (entreprises allemandes)", "tvc:DE:^Ifo Business Climate$"], ["Ifo : anticipations", "tvc:DE:^Ifo Expectations$"], ["GfK (ménages allemands)", "tvc:DE:^GfK Consumer Confidence$"], ["France", "tvc:FR:^Consumer Confidence$"]],
    wage: [["IPCH a/a", "tve:^Inflation Rate YoY( Flash| Final)?$"], ["Sous-jacente a/a", "tve:^Core Inflation Rate YoY( Flash| Final)?$"], ["Services a/a (Eurostat)", "hz:SERV"], ["Chômage", "tve:^Unemployment Rate$"]]
  };
  (function () { /* États-Unis : d'où vient l'inflation (BLS) */
    var add = function (k, L) { if (ANA[k]) ANA[k].comps = (ANA[k].comps || []).concat(L); };
    add("cpi", [["Énergie a/a", "iu:cpi_energy"], ["Alimentation a/a", "iu:cpi_food"], ["Biens hors alim. et énergie a/a", "iu:cpi_goods"], ["Services hors énergie a/a", "iu:cpi_serv"], ["Loyer imputé des propriétaires a/a", "iu:cpi_oer"], ["Voitures d'occasion a/a", "iu:cpi_usedcars"]]);
    add("core", [["Biens hors alim. et énergie a/a", "iu:cpi_goods"], ["Services hors énergie a/a", "iu:cpi_serv"], ["Loyer imputé a/a", "iu:cpi_oer"], ["Loyers a/a", "iu:cpi_rent"], ["Services de transport a/a", "iu:cpi_transp"], ["Services médicaux a/a", "iu:cpi_medsrv"], ["Voitures d'occasion a/a", "iu:cpi_usedcars"]]);
  })();
  /* Analyse des composantes : dernier chiffre, mois d'avant, moyenne sur 1 an, tendance (accélère / ralentit) */
  function compAnalysis(comps, cc) {
    if (!comps.length) return "";
    var acc = 0, dec_ = 0, hot = [];
    var rows = comps.map(function (cp) {
      var R = cp.rows, L = R[R.length - 1], P = R.length > 1 ? R[R.length - 2] : null, lim = new Date(Date.parse(L.d) - 366 * 864e5).toISOString().slice(0, 10);
      var Y = R.filter(function (e) { return e.d > lim; }).map(function (e) { return e.a; }), avg = Y.length ? Y.reduce(function (s, v) { return s + v; }, 0) / Y.length : null;
      var t3 = R.length >= 4 ? L.a - R[R.length - 4].a : null, d = P ? L.a - P.a : null, gap = avg === null ? null : L.a - avg;
      var trend = t3 === null ? "–" : Math.abs(t3) < Math.max(0.05, Math.abs(avg || 0) * 0.02) ? "stable" : t3 > 0 ? "accélère" : "ralentit";
      if (trend === "accélère") acc++; else if (trend === "ralentit") dec_++;
      if (gap !== null) hot.push({ l: cp.l, g: gap, rel: avg ? gap / Math.max(0.1, Math.abs(avg)) : 0 });
      return "<tr><td>" + esc(cp.l) + '</td><td class="r num"><b>' + anaNum(L.a) + "</b><br><small>" + shortD(L.d) + '</small></td><td class="r num ' + (d === null || Math.abs(d) < 1e-9 ? "" : d > 0 ? "up" : "down") + '">' + (d === null ? "–" : Math.abs(d) < 1e-9 ? "=" : (d > 0 ? "+" : "−") + anaNum(Math.abs(d))) + '</td><td class="r num">' + (avg === null ? "–" : anaNum(avg)) + '</td><td class="r num ' + (gap === null || Math.abs(gap) < 1e-9 ? "" : gap > 0 ? "up" : "down") + '">' + (gap === null ? "–" : Math.abs(gap) < 1e-9 ? "=" : (gap > 0 ? "+" : "−") + anaNum(Math.abs(gap))) + "</td><td>" + (trend === "accélère" ? '<span class="up">▲ accélère</span>' : trend === "ralentit" ? '<span class="down">▼ ralentit</span>' : trend) + "</td></tr>";
    }).join("");
    hot.sort(function (a, b) { return b.rel - a.rel; });
    var txt = "Sur " + comps.length + " composantes : <b>" + acc + " accélèrent</b> et <b>" + dec_ + " ralentissent</b> sur les 3 dernières publications." +
      (hot.length >= 2 ? " Le plus au-dessus de sa moyenne d'un an : <b>" + esc(hot[0].l) + "</b> ; le plus en dessous : <b>" + esc(hot[hot.length - 1].l) + "</b>." : "") +
      (acc > dec_ + 1 ? " Lecture : la pression se <b>diffuse</b> (plus de composantes qui montent que qui baissent)." : dec_ > acc + 1 ? " Lecture : la pression se <b>calme</b> dans la plupart des composantes." : " Lecture : signaux <b>partagés</b> entre composantes.");
    return '<section class="anap"><header><h2>Analyse des composantes (' + (cc === "EUR" ? "zone euro" : "États-Unis") + ')</h2><em>Chaque composante comparée à son mois d\'avant et à sa moyenne d\'un an ; tendance sur 3 publications.</em></header><p class="anatxt">' + txt +
      '</p><div class="anascroll"><table class="anat"><thead><tr><th>Composante</th><th class="r">Dernier</th><th class="r">Sur 1 publication</th><th class="r">Moyenne 1 an</th><th class="r">Écart à la moyenne</th><th>Tendance</th></tr></thead><tbody>' + rows + "</tbody></table></div></section>";
  }
  /* Dernier communiqué et prochain, en détail (Econoday) : toutes les lignes avec leur bande */
  var ECO_IND = { cpi: /^CPI$|^HICP|Consumer Price/i, core: /^CPI$|^HICP|Consumer Price/i, supercore: /^CPI$/i, shelter: /^CPI$/i, pce: /Personal Income/i, pcec: /Personal Income/i, ppi: /^PPI/i, impp: /Import and Export/i,
    nfp: /Employment Situation/i, unemp: /Employment Situation|^Unemployment Rate/i, ahe: /Employment Situation/i, wage: /Employment Situation|Labour Costs|Negotiated/i, claims: /Jobless Claims/i, jolts: /JOLTS/i,
    gdpq: /^GDP/i, gdpy: /^GDP/i, ismm: /ISM Manufacturing/i, isms: /ISM Services/i, pmim: /PMI Manufacturing|PMI Composite/i, pmis: /PMI Services|PMI Composite/i, retail: /Retail Sales/i,
    trade: /International Trade|Merchandise Trade|Trade Balance/i, conf: /Consumer Sentiment|Consumer Confidence|Ifo|ZEW|Sentix|Economic Sentiment/i, eci: /Employment Cost/i, mich1: /Consumer Sentiment/i, mich5: /Consumer Sentiment/i };
  function ecoAll() { var o = {}, a = (AUTO && AUTO.econoday && AUTO.econoday.ev) || {}, b = (CALF && CALF.eco) || {}; Object.keys(a).forEach(function (k) { o[k] = a[k]; }); Object.keys(b).forEach(function (k) { o[k] = b[k]; }); return o; }
  function ecoTab(ev) {
    var dec = function (s) { return esc(String(s === null || s === undefined || s === "" ? "–" : s).replace(/(\d)\.(\d)/g, "$1,$2")); };
    return '<div class="anascroll"><table class="anat"><thead><tr><th>Composante</th><th class="r">Précédent</th><th class="r">Consensus</th><th class="r">Bande basse</th><th class="r">Bande haute</th><th class="r">Réel</th><th>Lecture</th></tr></thead><tbody>' + ev.rows.map(function (r) {
      var lo = ecoVal(r.lo), hi = ecoVal(r.hi), a = ecoVal(r.a), cs = ecoVal(r.cs), ps = ecoPos(a, lo, hi);
      var tag = ps ? '<span class="' + (ps.indexOf("dessus") >= 0 ? "up" : ps.indexOf("sous") >= 0 ? "down" : "") + '">' + (ps === "dans la fourchette" && cs !== null ? (a > cs ? "dans la bande, au-dessus de la médiane" : a < cs ? "dans la bande, sous la médiane" : "sur la médiane") : ps) + "</span>" : a !== null && cs !== null ? (a > cs ? "au-dessus du consensus" : a < cs ? "sous le consensus" : "conforme") : a === null ? "à venir" : "–";
      return "<tr><td>" + esc(r.n) + '</td><td class="r">' + dec(r.pr) + (r.rv && r.rv !== r.pr ? "<br><small>révisé " + dec(r.rv) + "</small>" : "") + '</td><td class="r">' + dec(r.cs) + '</td><td class="r">' + dec(r.lo) + '</td><td class="r">' + dec(r.hi) + '</td><td class="r"><b>' + dec(r.a) + "</b></td><td>" + tag + "</td></tr>";
    }).join("") + "</tbody></table></div>";
  }
  function ecoLatest(k, c) {
    var rx = ECO_IND[k]; if (!rx || (c !== "USD" && c !== "EUR")) return "";
    var E = ecoAll(), now = new Date().toISOString(), rank = { US: 0, EZ: 0, DE: 1, FR: 2, IT: 3 };
    var L = Object.keys(E).map(function (x) { return E[x]; }).filter(function (x) { return x && (x.c || "USD") === c && rx.test(x.n || "") && (x.rows || []).length; }).sort(function (a, b) { return (rank[a.cc] || 0) - (rank[b.cc] || 0) || String(b.d).localeCompare(String(a.d)); });
    var cc0 = L.length ? L[0].cc : null; L = L.filter(function (x) { return x.cc === cc0; });
    var past = L.filter(function (x) { return String(x.d) <= now; }).sort(function (a, b) { return String(b.d).localeCompare(String(a.d)); })[0], next = L.filter(function (x) { return String(x.d) > now; }).sort(function (a, b) { return String(a.d).localeCompare(String(b.d)); })[0];
    if (!past && !next) return "";
    var CCN = { US: "États-Unis", EZ: "zone euro", DE: "Allemagne", FR: "France", IT: "Italie" }, h = "";
    var lbl = function (x) { return esc(x.n) + " · " + (CCN[x.cc] || x.cc) + (x.per ? " · " + esc(x.per) : "") + " · " + new Date(x.d).toLocaleString("fr-FR", { timeZone: KIN, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) + " (Kinshasa)"; };
    if (next) h += "<h3 class=\"anah3\">Prochain communiqué : " + lbl(next) + "</h3>" + ecoTab(next) + (next.out ? '<div class="instbox"><small>Ce qu\'attendent les prévisionnistes</small>' + ecoText(next.out) + "</div>" : "");
    if (past) h += "<h3 class=\"anah3\">Dernier communiqué : " + lbl(past) + "</h3>" + ecoTab(past) + (past.hl ? '<div class="instbox"><small>Analyse Econoday après la publication</small>' + ecoText(past.hl) + "</div>" : "");
    return '<section class="anap"><header><h2>Communiqué en détail et bande des prévisions</h2><em>Toutes les lignes publiées le même jour, avec la prévision la plus basse et la plus haute des économistes (sondage Econoday).</em></header>' + h + "</section>";
  }
  /* Relevés du calendrier : [{ d, a (réel), f (prévu), p (précédent), t }] triés par date de publication */
  function anaRows(c, rx) {
    /* 19 déc. 2026 : un chiffre daté dans le futur n'est pas publié (TradingView datait la confiance Westpac NZ du 20 déc.) ;
       balance commerciale ramenée en milliards quand la source la donne en millions (Suisse : « 4089M ») */
    var now_ = Date.now() + 36e5, tr_ = /Balance of Trade/i;
    var out = [], push = function (t, arr) { arr.forEach(function (e) {
      var a = e.a !== null && e.a !== undefined && Date.parse(e.d) > now_ ? null : e.a, f = e.f, pv = e.p;
      if (tr_.test(t) && e.sc && e.sc !== "B") { var k_ = { K: 1e-6, M: 1e-3, T: 1e3 }[e.sc] || 1, r_ = function (v) { return typeof v === "number" ? Math.round(v * k_ * 1000) / 1000 : v; }; a = r_(a); f = r_(f); pv = r_(pv); }
      out.push({ d: String(e.d).slice(0, 10), a: a, f: f, p: pv, t: t }); }); };
    if (c === "USD") { var S = (AUTO && AUTO.ism && AUTO.ism.series) || {}; Object.keys(S).forEach(function (k) { if (/^tv\./.test(k) && rx.test(k.slice(3))) push(k.slice(3), S[k]); }); }
    else { var T = (AUTO && AUTO.eu_guide && AUTO.eu_guide.tv) || {}, cc = ANA_CC[c]; Object.keys(T).forEach(function (k) { var p = k.split("|"); if (p[0] === cc && rx.test(p.slice(1).join("|"))) push(p.slice(1).join("|"), T[k]); }); }
    out.sort(function (a, b) { return a.d < b.d ? -1 : 1; });
    var m = {}; out.forEach(function (e) { var key = e.d; if (!m[key] || (e.a !== null && e.a !== undefined)) m[key] = e; }); /* une ligne par jour (flash / final) */
    return Object.keys(m).sort().map(function (k) { return m[k]; });
  }
  /* Une source « tv:…, ism:…, iu:…, fred:… » ou une expression → relevés */
  function anaSrc(src, c) {
    if (src instanceof RegExp) return anaRows(c, src);
    var p = String(src).split(":"), kind = p[0], key = p.slice(1).join(":");
    if (kind === "tv") return anaRows("USD", new RegExp(key));
    if (kind === "tve") return anaRows("EUR", new RegExp(key));
    if (kind === "tvc") { var q_ = key.split(":"), cc_ = q_[0], rx_ = new RegExp(q_.slice(1).join(":")), T_ = (AUTO && AUTO.eu_guide && AUTO.eu_guide.tv) || {}, o_ = [];
      Object.keys(T_).forEach(function (k_) { var p_ = k_.split("|"); if (p_[0] === cc_ && rx_.test(p_.slice(1).join("|"))) T_[k_].forEach(function (e) { if (e.a !== null && e.a !== undefined) o_.push({ d: String(e.d).slice(0, 10), a: e.a, f: e.f, p: e.p, t: k_ }); }); });
      o_.sort(function (a, b) { return a.d < b.d ? -1 : 1; }); var m_ = {}; o_.forEach(function (e) { m_[e.d] = e; }); return Object.keys(m_).sort().map(function (x) { return m_[x]; }); }
    if (kind === "hz") { var H_ = AUTO && AUTO.hicp_ez && AUTO.hicp_ez.rate && AUTO.hicp_ez.rate[key]; return H_ ? H_.map(function (x) { return { d: x[0] + "-01", a: x[1], f: null, p: null, t: key, ref: 1 }; }) : []; }
    if (kind === "ism") return (((AUTO && AUTO.ism && AUTO.ism.series) || {})[key] || []).map(function (e) { return { d: String(e.d).slice(0, 10), a: e.a, f: e.f, p: e.p, t: key }; });
    if (kind === "iu") { var o = AUTO && AUTO.infl_us && AUTO.infl_us.s && AUTO.infl_us.s[key]; return o && o.hist ? o.hist.map(function (x) { return { d: x[0], a: x[1], f: null, p: null, t: key, ref: 1 }; }) : []; }
    if (kind === "fred") { var f = fred(key); return f && f.hist ? f.hist.slice(-80).map(function (x) { return { d: x[0], a: x[1], f: null, p: null, t: key, ref: 1 }; }) : []; }
    return [];
  }
  function anaMain(k, c) { var s = ANA[k] && ANA[k].main; if (!s) return []; var r = s instanceof RegExp ? s : s[c]; return r ? anaSrc(r, c) : []; }
  function anaStats(rows) {
    var done = rows.filter(function (e) { return e.a !== null && e.a !== undefined; }); if (!done.length) return null;
    var vals = done.map(function (e) { return e.a; }), last = done[done.length - 1], prev = done.length > 1 ? done[done.length - 2] : null;
    var sorted = vals.slice().sort(function (a, b) { return a - b; }), rank = Math.round(sorted.filter(function (v) { return v <= last.a; }).length / sorted.length * 100);
    var mean = vals.reduce(function (s, v) { return s + v; }, 0) / vals.length, sd = Math.sqrt(vals.reduce(function (s, v) { return s + Math.pow(v - mean, 2); }, 0) / Math.max(1, vals.length - 1));
    var sur = done.filter(function (e) { return e.f !== null && e.f !== undefined; }).map(function (e) { return e.a - e.f; }), s6 = sur.slice(-6);
    var nx = rows.filter(function (e) { return (e.a === null || e.a === undefined) && e.d >= new Date().toISOString().slice(0, 10); })[0];
    return { last: last, prev: prev, n: vals.length, min: sorted[0], max: sorted[sorted.length - 1], rank: rank, z: sd ? (last.a - mean) / sd : 0,
      sLast: last.f !== null && last.f !== undefined ? last.a - last.f : null, sAvg: s6.length ? s6.reduce(function (s, v) { return s + v; }, 0) / s6.length : null,
      beat: sur.length ? Math.round(sur.filter(function (v) { return v > 0; }).length / sur.length * 100) : null, nSur: sur.length, next: nx };
  }
  /* État de la vue : indicateur, pays principal, pays comparés, période, consensus affiché */
  var anaCur = { k: null, c: "USD", cmp: [], per: "1a", cons: true }, anaRO = [];
  var ANA_PER = [["6m", "6 mois", 183], ["1a", "1 an", 366], ["2a", "2 ans", 731], ["max", "Tout", 0]];
  function anaCut(rows) { var p = ANA_PER.filter(function (x) { return x[0] === anaCur.per; })[0]; if (!p || !p[2]) return rows; var lim = new Date(Date.now() - p[2] * 864e5).toISOString().slice(0, 10); return rows.filter(function (e) { return e.d >= lim; }); }
  function anaNum(v, dec) { return v === null || v === undefined ? "–" : fmtN(v, dec === undefined ? (Math.abs(v) >= 100 ? 0 : Math.abs(v) >= 10 ? 1 : 2) : dec); }
  /* 13 déc. 2026 : dates de l'axe horizontal en français (« 2 nov. », « nov. 2026 », « 2025 ») au lieu du format américain « 11/2 » */
  var ANA_MO = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
  function anaXDays(u, v) {
    var st = v.length > 1 ? v[1] - v[0] : 864e2;
    return v.map(function (t, i) { if (t == null) return ""; var d = new Date(t * 1e3), m = d.getUTCMonth(), y = d.getUTCFullYear();
      if (st >= 300 * 864e2) return String(y);
      if (st >= 27 * 864e2) return ANA_MO[m] + (m === 0 || i === 0 ? " " + y : "");
      return d.getUTCDate() + " " + ANA_MO[m]; });
  }
  /* Graphique uPlot net (écrans haute définition), sans légende encombrante : info-bulle au survol et redessin à chaque changement de taille */
  function anaChart(box, series, opt) {
    opt = opt || {}; if (!box) return;
    loadUplot().then(function (uPlot) {
      if (!document.body.contains(box)) return;
      var toT = function (d) { var t = opt.hourly ? Date.parse(String(d)) : Date.parse(String(d).slice(0, 10) + "T00:00:00Z"); return isNaN(t) ? null : t / 1000; };
      var xs = {}; series.forEach(function (s) { s.pts.forEach(function (p) { var t = toT(p[0]); if (t !== null && p[1] !== null && p[1] !== undefined) xs[t] = 1; }); });
      var X = Object.keys(xs).map(Number).sort(function (a, b) { return a - b; });
      if (X.length < (opt.spark ? 2 : 2)) { box.innerHTML = '<p class="anaempty">' + (opt.empty || "Pas assez de publications relevées pour tracer cette courbe.") + "</p>"; return; }
      var cols = series.map(function (s) { var m = {}; s.pts.forEach(function (p) { var t = toT(p[0]); if (t !== null) m[t] = p[1]; }); return X.map(function (t) { return m[t] === undefined ? null : m[t]; }); });
      box.innerHTML = "";
      var dec = opt.dec, unit = opt.unit || "", fv = function (v) { return anaNum(v, dec) + unit; };
      var tip = document.createElement("div"); tip.className = "anatip"; var yl = document.createElement("div"); yl.className = "anayl";
      var pr = uPlot.pxRatio || 1;
      /* 7 déc. 2026 : courbes d'analyse (pas les prix) : apparition animée, date épinglée au clic, variations sur 1 j / 1 sem. / 1 mois / 3 mois / 1 an */
      var fx = !opt.spark && !opt.price && !opt.hourly && !series.some(function (x) { return x.bars; }), pin = null, mi = 0;
      for (var q0 = 0; q0 < series.length; q0++) if (series[q0].main) { mi = q0; break; }
      var plug = { hooks: {
        draw: function (u) {
          if (pin !== null) { var px = u.valToPos(X[pin], "x", true), c0 = u.ctx; c0.save(); c0.strokeStyle = "#f2b01e"; c0.globalAlpha = .7; c0.lineWidth = pr; c0.setLineDash([4 * pr, 4 * pr]);
            c0.beginPath(); c0.moveTo(px, u.bbox.top); c0.lineTo(px, u.bbox.top + u.bbox.height); c0.stroke(); c0.setLineDash([]); c0.globalAlpha = 1;
            for (var s0 = 1; s0 < u.series.length; s0++) { var v0 = u.data[s0][pin]; if (v0 === null || v0 === undefined) continue; c0.fillStyle = series[s0 - 1].color; c0.beginPath(); c0.arc(px, u.valToPos(v0, "y", true), 4 * pr, 0, 7); c0.fill(); }
            c0.restore(); }
          /* 13 déc. 2026 (style « force des devises ») : ligne du zéro bien visible et point au bout de chaque courbe */
          if (!opt.spark) { var c1 = u.ctx, b1 = u.bbox, sy = u.scales.y;
            if (sy && sy.min < 0 && sy.max > 0) { var y0 = Math.round(u.valToPos(0, "y", true)) + .5; c1.save(); c1.strokeStyle = "rgba(246,241,230,.36)"; c1.lineWidth = pr; c1.beginPath(); c1.moveTo(b1.left, y0); c1.lineTo(b1.left + b1.width, y0); c1.stroke(); c1.restore(); }
            c1.save();
            for (var e1 = 1; e1 < u.series.length; e1++) { var S1 = series[e1 - 1]; if (!S1 || S1.bars || S1.noDot || !S1.color || !u.series[e1].show) continue; var d1 = u.data[e1], k1 = d1.length - 1; while (k1 >= 0 && (d1[k1] === null || d1[k1] === undefined)) k1--; if (k1 < 0) continue;
              var ex = u.valToPos(u.data[0][k1], "x", true), ey = u.valToPos(d1[k1], "y", true); if (ex < b1.left - 1 || ex > b1.left + b1.width + 1) continue;
              c1.fillStyle = S1.color; c1.beginPath(); c1.arc(ex, ey, 4 * pr, 0, 7); c1.fill(); c1.fillStyle = "#0b0a09"; c1.beginPath(); c1.arc(ex, ey, 1.7 * pr, 0, 7); c1.fill(); }
            c1.restore(); }
          if (!opt.tags) return;
          var ctx = u.ctx, bb = u.bbox, tags = [];
          for (var s = 1; s < u.series.length; s++) { if (series[s - 1].noTag) continue; var col = u.data[s], j = col.length - 1; while (j >= 0 && (col[j] === null || col[j] === undefined)) j--; if (j < 0) continue;
            tags.push({ y: u.valToPos(col[j], "y", true), x: u.valToPos(u.data[0][j], "x", true), c: series[s - 1].color, t: tagTxt(series[s - 1], col[j]), main: !!series[s - 1].main }); }
          ctx.save();
          tags.forEach(function (g) { if (!g.main) return; ctx.strokeStyle = g.c; ctx.globalAlpha = .55; ctx.lineWidth = pr; ctx.setLineDash([3 * pr, 4 * pr]); ctx.beginPath(); ctx.moveTo(g.x, g.y); ctx.lineTo(bb.left + bb.width, g.y); ctx.stroke(); });
          ctx.globalAlpha = 1; ctx.setLineDash([]);
          tags.sort(function (a, b) { return a.y - b.y; });
          var hT = 20 * pr; for (var i = 1; i < tags.length; i++) if (tags[i].y - tags[i - 1].y < hT + 2 * pr) tags[i].y = tags[i - 1].y + hT + 2 * pr;
          ctx.font = "600 " + (12 * pr) + "px IBM Plex Mono, monospace"; ctx.textBaseline = "middle"; ctx.textAlign = "left";
          tags.forEach(function (g) { var w = ctx.measureText(g.t).width + 14 * pr, x = bb.left + bb.width + 6 * pr, y = g.y - hT / 2;
            ctx.fillStyle = g.c; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, hT, 6 * pr); else ctx.rect(x, y, w, hT); ctx.fill();
            ctx.fillStyle = "#0b0a09"; ctx.fillText(g.t, x + 7 * pr, g.y + .5 * pr); });
          ctx.restore();
        },
        setScale: function (u, k) { if (k === "x" && opt.onRange) opt.onRange(u); },
        ready: function (u) { if (opt.onRange) opt.onRange(u); },
        init: function (u) { u.over.appendChild(tip); u.over.appendChild(yl); },
        setCursor: function (u) {
          var i = u.cursor.idx, ct = u.cursor.top;   /* valeur sous le curseur, à droite, comme sur les terminaux de trading */
          if (i === null || i === undefined || ct === null || ct === undefined || ct < 0) yl.style.display = "none"; else { yl.textContent = fv(u.posToVal(ct, "y")); yl.style.top = ct + "px"; yl.style.display = "block"; }
          if (i === null || i === undefined) { tip.style.display = "none"; return; }
          var h = "";
          for (var s = 1; s < u.series.length; s++) { var col = u.data[s], j = i; while (j >= 0 && (col[j] === null || col[j] === undefined)) j--; if (j < 0 || (opt.exact && j !== i)) continue;
            h += '<div><i style="background:' + series[s - 1].color + '"></i>' + esc(series[s - 1].label) + "<b>" + fv(col[j]) + "</b></div>"; }
          if (!h) { tip.style.display = "none"; return; }
          tip.innerHTML = "<em>" + (opt.hourly ? new Date(u.data[0][i] * 1e3).toLocaleString("fr-FR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Kinshasa" }) + " (Kinshasa)" : new Date(u.data[0][i] * 1e3).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })) + "</em>" + h;
          tip.style.display = "block"; var L = u.cursor.left, W = u.over.clientWidth, tw = tip.offsetWidth;
          tip.style.left = (L + 14 + tw > W ? Math.max(0, L - tw - 14) : L + 14) + "px"; tip.style.top = Math.max(0, (u.cursor.top || 0) - 10) + "px";
        } } };
      /* 13 déc. 2026 : étiquettes de fin de courbe à la bonne largeur ; sur un écran étroit (téléphone), seulement la valeur,
         pour que la courbe garde la place (le nom est dans le titre de la carte ou la légende) */
      var bw0 = box.clientWidth || 640, narrow = bw0 < 420 && series.filter(function (s0) { return !s0.noTag; }).length === 1, tagTxt = function (s0, v) { return (narrow ? "" : s0.label + "  ") + fv(v); }, padR = 12;
      if (opt.tags) { var mc = document.createElement("canvas").getContext("2d"), mw = 0; mc.font = "600 12px IBM Plex Mono, monospace";
        series.forEach(function (s0, k0) { if (s0.noTag) return; var c0 = cols[k0], j0 = c0.length - 1; while (j0 >= 0 && (c0[j0] === null || c0[j0] === undefined)) j0--; if (j0 >= 0) mw = Math.max(mw, mc.measureText(tagTxt(s0, c0[j0])).width); });
        padR = Math.min(Math.ceil(mw + 26), Math.round(Math.max(bw0, 360) * (narrow ? .3 : .45))); }
      var ax = { stroke: "#8f897b", grid: { stroke: "rgba(255,255,255,.055)", width: 1 }, ticks: { show: false }, font: "12px IBM Plex Sans, system-ui, sans-serif" };
      var u = new uPlot({ width: Math.max(200, box.clientWidth), height: opt.h || 300, plugins: [plug], legend: { show: false }, padding: [14, 6, 0, 10],
        fmtDate: function (tpl) { return uPlot.fmtDate(tpl, UFR); }, tzDate: function (ts) { return uPlot.tzDate(new Date(ts * 1e3), opt.hourly ? "Africa/Kinshasa" : "UTC"); },
        cursor: { drag: opt.zoom ? { x: true, y: false, setScale: true } : { x: false, y: false }, points: { size: 7 } }, scales: { x: { time: true } },
        series: [{}].concat(series.map(function (s) {
          var o = { label: s.label, stroke: s.color, width: s.width || 1.6, spanGaps: true, points: { show: !!s.dots, size: 4, fill: s.color } };
          if (s.dash) o.dash = s.dash; if (s.fill) o.fill = s.fill;
          if (s.bars) { o.paths = uPlot.paths.bars({ size: [0.55, 22] }); o.fill = s.color; o.fillTo = 0; o.points = { show: false }; o.width = 0; }
          return o; })),
        axes: opt.spark ? [{ show: false }, { show: false }] : [Object.assign({}, ax, { grid: { show: false } }, opt.hourly ? { values: function (u, v) { return v.map(function (t) { var d = new Date(t * 1e3 + 36e5), h = d.getUTCHours(); return h === 0 ? d.getUTCDate() + "/" + (d.getUTCMonth() + 1) : String(h).padStart(2, "0") + "h"; }); } } : { values: anaXDays }), Object.assign({ side: 1, size: opt.tags ? Math.max(54, padR) : 58, values: function (u, v) {
          /* 13 déc. 2026 : axe des valeurs avec juste assez de décimales (« 178 » et non « 178,000 », qu'on lirait comme 178 mille) */
          var st = v.length > 1 ? Math.abs(v[1] - v[0]) : 0, ad = dec === undefined ? undefined : Math.min(dec, st >= 1 ? 0 : st >= .1 ? 1 : st >= .01 ? 2 : st >= .001 ? 3 : 4);
          return v.map(function (x) { return x == null ? "" : anaNum(x, ad) + unit; }); } }, ax)] }, [X].concat(cols), box);
      anaTouch(u);
      if (window.ResizeObserver) { var ro = new ResizeObserver(function () { var w = box.clientWidth; if (w && Math.abs(w - u.width) > 2) u.setSize({ width: w, height: opt.h || 300 }); }); ro.observe(box); anaRO.push(ro); }
      if (!fx) { if (box.__bar && box.__bar.parentNode) box.__bar.remove(); return; }
      box.classList.add("anafx");
      var bar = box.__bar || (box.__bar = document.createElement("div")); bar.className = "anvb";
      if (bar.previousSibling !== box && box.parentNode) box.parentNode.insertBefore(bar, box.nextSibling);
      var render = function () { bar.innerHTML = anaBarHtml(X, cols, series, mi, pin, opt); };
      u.over.addEventListener("click", function (e) { var i = u.posToIdx(e.clientX - u.over.getBoundingClientRect().left); if (i === null || i === undefined || i < 0) return; pin = pin === i ? null : i; u.redraw(false); render(); });
      bar.onclick = function (e) { if (e.target.closest("[data-anax]")) { pin = null; u.redraw(false); render(); } };
      render();
    }).catch(function () { box.innerHTML = '<p class="anaempty">Graphique indisponible : la bibliothèque uPlot n\'a pas pu être chargée.</p>'; });
  }
  /* 13 déc. 2026 : courbes uPlot au doigt. On touche la courbe ou on glisse le doigt de gauche à droite : le curseur suit
     et la bulle donne la date et les valeurs exactes (glisser vers le haut ou le bas fait toujours défiler la page). */
  function anaTouch(u) {
    if (!u || !u.over) return u; var o = u.over; o.style.touchAction = "pan-y";
    var mv = function (e) { if (e.pointerType !== "touch") return; var r = o.getBoundingClientRect(); u.setCursor({ left: Math.max(0, Math.min(r.width, e.clientX - r.left)), top: Math.max(0, Math.min(r.height, e.clientY - r.top)) }); };
    o.addEventListener("pointerdown", mv); o.addEventListener("pointermove", mv);
    return u;
  }
  /* 13 déc. 2026 : bulle au toucher et au survol pour tous les graphiques dessinés en SVG (barres, anneaux, aires, jauges) et les
     éléments qui portent une explication (data-tip ou title) : on touche, ou on glisse le doigt sur les barres, pour lire les chiffres exacts.
     Les <title> deviennent des data-tip : une seule bulle, la même sur ordinateur et sur téléphone. */
  (function () {
    var tipEl = null, on = null;
    function find(el) {
      for (var n = el, d = 0; n && n.nodeType === 1 && n !== document.body && d < 7; n = n.parentNode, d++) {
        if (n.hasAttribute("data-tip")) return n;
        var t = n.querySelector && n.querySelector(":scope > title");
        if (t && n.closest("svg")) { n.setAttribute("data-tip", t.textContent); if (!n.hasAttribute("aria-label")) n.setAttribute("aria-label", t.textContent); t.remove(); return n; }
        if (n.hasAttribute("title") && !n.closest("button,a,input,select,textarea,label,iframe") && n.getAttribute("title")) { n.setAttribute("data-tip", n.getAttribute("title")); n.removeAttribute("title"); return n; }
        if (n.tagName === "BUTTON" || n.tagName === "A" || n.classList.contains("gxsec")) return null;
      }
      return null;
    }
    function show(n, x, y) {
      if (!tipEl) { tipEl = document.createElement("div"); tipEl.id = "mftip"; tipEl.setAttribute("role", "tooltip"); document.body.appendChild(tipEl); }
      if (on !== n) { if (on) on.classList.remove("mftipon"); on = n; n.classList.add("mftipon");
        var L = String(n.getAttribute("data-tip")).split("\n"); tipEl.innerHTML = "<b>" + esc(L[0]) + "</b>" + L.slice(1).map(function (l) { return "<span>" + esc(l) + "</span>"; }).join(""); }
      tipEl.style.display = "block"; var w = tipEl.offsetWidth, h = tipEl.offsetHeight, X = x + 14, Y = y - h - 14;
      if (X + w > window.innerWidth - 6) X = Math.max(6, x - w - 14); if (Y < 6) Y = y + 22;
      tipEl.style.left = X + "px"; tipEl.style.top = Y + "px";
    }
    function hide() { if (on) on.classList.remove("mftipon"); on = null; if (tipEl) tipEl.style.display = "none"; }
    document.addEventListener("pointermove", function (e) {
      var el = e.pointerType === "touch" ? document.elementFromPoint(e.clientX, e.clientY) : e.target, n = el && find(el);
      if (n) show(n, e.clientX, e.clientY); else if (e.pointerType !== "touch") hide();
    }, { passive: true });
    document.addEventListener("pointerdown", function (e) { var n = find(e.target); if (n) show(n, e.clientX, e.clientY); else hide(); }, { passive: true });
    window.addEventListener("scroll", function () { if (on) hide(); }, { passive: true, capture: true });
  })();
  /* Bandeau sous une courbe d'analyse : variations de la série principale (1 j à 1 an) jusqu'au dernier point ou à la date épinglée */
  var ANA_CHG = [["1 j", 1], ["1 sem.", 7], ["1 mois", 30], ["3 mois", 91], ["1 an", 365]];
  function anaBarHtml(X, cols, series, mi, pin, opt) {
    var col = cols[mi], dec = opt.dec, unit = opt.unit || "";
    var end = pin !== null ? pin : X.length - 1; while (end >= 0 && (col[end] === null || col[end] === undefined)) end--;
    if (end < 0) return "";
    var dfmt = function (d) { var pb = unit === " %" && (dec || 0) >= 2, v = pb ? d * 100 : d, t = pb ? fmt(Math.abs(v), 0) + " pb" : anaNum(Math.abs(v), dec) + unit;
      return Math.abs(v) < (pb ? 0.5 : Math.pow(10, -(dec || 0)) / 2) ? '<b class="num">= 0</b>' : '<b class="num">' + (v > 0 ? "▲ +" : "▼ −") + t.trim() + "</b>"; };
    var fut = X[end] * 1e3 > Date.now() + 2 * 864e5; /* projection (dates futures) : pas de variation dans le temps */
    var chg = fut ? "" : ANA_CHG.map(function (p) {
      var tgt = X[end] - p[1] * 86400, tol = Math.max(3, p[1] * 0.35) * 86400, j = end - 1;
      while (j >= 0 && (X[j] > tgt || col[j] === null || col[j] === undefined)) j--;
      if (j < 0 || X[j] < tgt - tol) return "";
      return "<span><small>" + p[0] + "</small>" + dfmt(col[end] - col[j]) + "</span>"; }).filter(Boolean).join("");
    var dt = new Date(X[end] * 1e3).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
    var vals = pin === null ? "" : series.map(function (s, k) { var v = cols[k][pin]; return v === null || v === undefined ? "" : '<span class="anav"><i style="background:' + s.color + '"></i>' + esc(s.label) + ' <b class="num">' + anaNum(v, dec) + unit + "</b></span>"; }).join("");
    return '<div class="anvb-h">' + (pin === null ? '<span class="muted">' + (fut ? "Projection jusqu'au " + dt : "Variation" + (series[mi].label ? " de « " + esc(series[mi].label) + " »" : "") + " jusqu'au " + dt) + "</span>" : '<span class="anapin">📌 ' + dt + "</span>" + vals) +
      (pin === null ? '<span class="muted anahint">Touchez ou cliquez la courbe pour épingler une date</span>' : '<button type="button" class="anax" data-anax="1" aria-label="Retirer la date épinglée">×</button>') + "</div>" +
      (chg ? '<div class="anachg">' + (pin === null ? "" : '<small class="muted">variation' + (series[mi].label ? " de « " + esc(series[mi].label) + " »" : "") + " sur</small>") + chg + "</div>" : "");
  }
  /* Phrase de lecture automatique, en français simple */
  function anaRead(s, row, f) {
    if (!s) return "";
    var dir = row.dir || 1, out = [], dv = s.prev ? s.last.a - s.prev.a : null;
    out.push("Dernier chiffre : <b>" + f(s.last.a) + "</b>" + (dv === null ? "." : dv > 0 ? ", en hausse par rapport au précédent (" + f(s.prev.a) + ")." : dv < 0 ? ", en baisse par rapport au précédent (" + f(s.prev.a) + ")." : ", stable par rapport au précédent."));
    if (s.sLast !== null) out.push(Math.abs(s.sLast) < 1e-9 ? "Il est conforme au consensus." : "Il est <b>" + (s.sLast > 0 ? "au-dessus" : "en dessous") + " du consensus</b> de " + anaNum(Math.abs(s.sLast), row.d === "auto" ? 1 : row.d) + (row.u || "") + (s.sLast * dir > 0 ? " : bonne surprise pour l'économie." : " : déception pour l'économie."));
    out.push(s.rank >= 80 ? "Il se situe dans le haut de l'historique relevé (rang " + s.rank + " %)." : s.rank <= 20 ? "Il se situe dans le bas de l'historique relevé (rang " + s.rank + " %)." : "Il reste dans la zone habituelle de l'historique relevé (rang " + s.rank + " %).");
    if (s.beat !== null && s.nSur >= 4) out.push("Sur les " + s.nSur + " dernières publications, " + s.beat + " % ont dépassé le consensus.");
    if (s.next) out.push("Prochaine publication le <b>" + shortD(s.next.d) + "</b>" + (s.next.f !== null && s.next.f !== undefined ? ", consensus " + f(s.next.f) + "." : "."));
    return out.join(" ");
  }
  function openAna(k, c) {
    var row = IND.filter(function (r) { return r.k === k; })[0]; if (!row || !ANA[k]) return false;
    if (anaCur.k !== k) anaCur.cmp = [];
    anaCur.k = k; if (c) anaCur.c = c;
    anaRO.forEach(function (r) { r.disconnect(); }); anaRO = [];
    var ov = $("anaOv"), keepScroll = ov && ov.classList.contains("on") ? ov.scrollTop : 0;
    if (!ov) { ov = document.createElement("div"); ov.id = "anaOv"; ov.className = "anaov"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true"); ov.setAttribute("aria-label", "Analyse de l'indicateur"); document.body.appendChild(ov); }
    var dec = row.d === "auto" ? 1 : row.d, u = row.u || "", f = function (v) { return v === null || v === undefined ? "–" : fmtN(v, dec) + u; },
      sg = function (v) { return v === null || v === undefined ? "–" : '<span class="' + (v * (row.dir || 1) > 0 ? "up" : v * (row.dir || 1) < 0 ? "down" : "") + '">' + (v >= 0 ? "+" : "−") + fmtN(Math.abs(v), dec) + "</span>"; };
    var ST = {}, have = IND_C.filter(function (cc) { ST[cc] = anaStats(anaMain(k, cc)); return ST[cc]; });
    if (have.indexOf(anaCur.c) < 0) anaCur.c = have[0] || "USD";
    anaCur.cmp = anaCur.cmp.filter(function (cc) { return cc !== anaCur.c && have.indexOf(cc) >= 0; });
    var sel = ST[anaCur.c], how = HOW.filter(function (x) { return row.l.toLowerCase().indexOf(x[0].toLowerCase().split(" ")[0]) >= 0; })[0];
    var chip = function (cc, attr, on, dis) { var s = ST[cc]; return '<button type="button" class="anachip' + (on ? " on" : "") + '" ' + attr + '="' + cc + '" style="--cc:' + ANA_COL[cc] + '"' + (dis ? " disabled" : "") + ' aria-pressed="' + (on ? "true" : "false") + '">' + (attr === "data-anacmp" ? '<i class="anadot"></i>' : "") + cc + (attr === "data-anacmp" && s ? " <b>" + f(s.last.a) + "</b>" : "") + "</button>"; };
    var tools = '<div class="anatools">' +
      '<div class="anagrp"><span>Pays analysé</span><div class="anachips anaseg">' + IND_C.map(function (cc) { return chip(cc, "data-anac", cc === anaCur.c, have.indexOf(cc) < 0); }).join("") + "</div></div>" +
      '<div class="anagrp"><span>Comparer avec</span><div class="anachips">' + IND_C.filter(function (cc) { return cc !== anaCur.c; }).map(function (cc) { return chip(cc, "data-anacmp", anaCur.cmp.indexOf(cc) >= 0, have.indexOf(cc) < 0); }).join("") +
        (have.length > 2 ? '<button type="button" class="anachip anaall" data-anacmp="*">' + (anaCur.cmp.length >= have.length - 1 ? "Aucun" : "Tous") + "</button>" : "") + "</div></div>" +
      '<div class="anagrp"><span>Période</span><div class="anachips anaseg">' + ANA_PER.map(function (p) { return '<button type="button" class="anachip anaper' + (p[0] === anaCur.per ? " on" : "") + '" data-anaper="' + p[0] + '" aria-pressed="' + (p[0] === anaCur.per) + '">' + p[1] + "</button>"; }).join("") + "</div></div>" +
      '<label class="anachk"><input type="checkbox" id="anaCons"' + (anaCur.cons ? " checked" : "") + "> Consensus</label></div>";
    var kpi = function (lab, val, sub) { return '<div class="anakpi"><span>' + lab + "</span><b>" + val + "</b>" + (sub ? "<small>" + sub + "</small>" : "") + "</div>"; };
    var kpis = sel ? '<div class="anakpis" style="--cc:' + ANA_COL[anaCur.c] + '">' +
      '<div class="anakpi main"><span>' + anaCur.c + ", dernier chiffre</span><b>" + f(sel.last.a) + "</b><small>publié le " + shortD(sel.last.d) + "</small></div>" +
      kpi("Consensus", f(sel.last.f), sel.sLast !== null ? "surprise " + sg(sel.sLast) : "pas de consensus") +
      kpi("Précédent", f(sel.prev ? sel.prev.a : sel.last.p), sel.prev ? "variation " + sg(sel.last.a - sel.prev.a) : "") +
      kpi("Prochain chiffre", sel.next ? shortD(sel.next.d) : "–", sel.next && sel.next.f !== null && sel.next.f !== undefined ? "attendu à " + f(sel.next.f) : "date non publiée") +
      '<div class="anakpi"><span>Position dans l\'historique</span><b>' + sel.rank + ' %</b><small><span class="anagauge"><i style="left:' + sel.rank + '%"></i></span>entre ' + f(sel.min) + " et " + f(sel.max) + "</small></div></div>"
      : '<p class="anaempty">Pas de publication relevée pour ' + anaCur.c + ".</p>";
    /* Classement des 8 économies : barres horizontales à partir de zéro */
    var vals = have.map(function (cc) { return [cc, ST[cc].last.a]; }).sort(function (a, b) { return b[1] - a[1]; });
    var lo = Math.min(0, Math.min.apply(null, vals.map(function (v) { return v[1]; }))), hi = Math.max(0, Math.max.apply(null, vals.map(function (v) { return v[1]; }))), span = hi - lo || 1, z0 = (0 - lo) / span * 100;
    var rank = vals.map(function (v) { var w = Math.abs(v[1]) / span * 100, l = v[1] >= 0 ? z0 : z0 - w;
      return '<button type="button" class="anarank' + (v[0] === anaCur.c ? " on" : "") + '" data-anac="' + v[0] + '"><span>' + v[0] + '</span><span class="anabar2"><i style="left:' + l + "%;width:" + Math.max(w, .6) + "%;background:" + ANA_COL[v[0]] + '"></i>' + (lo < 0 ? '<em style="left:' + z0 + '%"></em>' : "") + "</span><b>" + f(v[1]) + "</b><small>" + shortD(ST[v[0]].last.d) + "</small></button>"; }).join("");
    var comps = (anaCur.c === "EUR" ? (ANA_EU[k] || []) : anaCur.c === "USD" ? (ANA[k].comps || []) : []).map(function (cp) { return { l: cp[0], rows: anaSrc(cp[1], anaCur.c).filter(function (e) { return e.a !== null && e.a !== undefined; }) }; }).filter(function (cp) { return cp.rows.length; });
    var compH = comps.map(function (cp, i) { var L = cp.rows[cp.rows.length - 1], P = cp.rows.length > 1 ? cp.rows[cp.rows.length - 2] : null, d = P ? L.a - P.a : null;
      return '<div class="anacmp"><div class="anacmph"><span>' + esc(cp.l) + "</span><b>" + anaNum(L.a) + "</b></div><small>" + shortD(L.d) + (d === null ? "" : ', <span class="' + (d > 0 ? "up" : d < 0 ? "down" : "") + '">' + (d > 0 ? "▲ +" : d < 0 ? "▼ −" : "= ") + anaNum(Math.abs(d)) + "</span> vs préc.") + '</small><div class="anaspark" id="anaSp' + i + '"></div></div>'; }).join("");
    var stRows = have.map(function (cc) { var s = ST[cc]; return '<tr><td><i style="background:' + ANA_COL[cc] + '"></i>' + cc + '</td><td class="r">' + f(s.last.a) + '</td><td class="r">' + f(s.min) + '</td><td class="r">' + f(s.max) + '</td><td class="r">' + s.rank + ' %</td><td class="r">' + fmtN(s.z, 1) + '</td><td class="r">' + sg(s.sAvg) + '</td><td class="r">' + (s.beat === null ? "–" : s.beat + " %") + '</td><td class="r">' + s.n + "</td></tr>"; }).join("");
    var shown = [anaCur.c].concat(anaCur.cmp);
    ov.innerHTML = '<div class="anain">' +
      '<div class="anabar"><div class="anattl"><h1>' + esc(row.l) + "</h1>" + (row.h ? "<p>" + esc(row.h) + "</p>" : "") + '</div><button type="button" class="anax2" id="anaClose" aria-label="Fermer l\'analyse (Échap)">Fermer</button></div>' +
      tools + kpis +
      (sel ? '<p class="anaread">' + anaRead(sel, row, f) + "</p>" : "") +
      '<section class="anap"><header><h2>' + (shown.length > 1 ? "Comparaison : " + shown.join(", ") : "Évolution " + anaCur.c) + "</h2><em>" + (anaCur.cons ? "tirets : consensus de " + anaCur.c + ". " : "") + "Survolez la courbe pour lire les valeurs.</em></header>" +
        '<div class="anachart" id="anaMain"></div></section>' +
      '<div class="ana2">' +
        '<section class="anap"><header><h2>Surprises de ' + anaCur.c + "</h2><em>Écart entre le chiffre publié et le consensus. Vert : au-dessus ; rouge : en dessous.</em></header><div class=\"anachart\" id=\"anaSur\"></div></section>" +
        '<section class="anap"><header><h2>Classement des 8 économies</h2><em>Dernier chiffre publié. Cliquez un pays pour l\'analyser.</em></header><div class="anaranks">' + (rank || '<p class="anaempty">Aucune donnée.</p>') + "</div></section>" +
      "</div>" +
      (comps.length ? '<section class="anap"><header><h2>Composantes (' + (anaCur.c === "EUR" ? "zone euro" : "États-Unis") + ')</h2><em>Chaque morceau a sa propre échelle : on voit d\'où vient le mouvement.</em></header><div class="anacmps">' + compH + "</div></section>" : "") +
      compAnalysis(comps, anaCur.c) +
      ((k === "cpi" || k === "core") ? (function () { var hz = anaCur.c === "EUR" ? evInflEZ() : anaCur.c === "USD" ? evInflUS() : ""; return hz ? '<section class="anap anainfl">' + hz + "</section>" : ""; })() : "") +
      (anaCur.c === "USD" && /^(nfp|unemp|ahe|wage)$/.test(k) ? (function () { var j = evJobsUS(); return j ? '<section class="anap anainfl">' + j + "</section>" : ""; })() : "") +
      (anaCur.c === "USD" && /^gdp/.test(k) ? (function () { var j = evGdpUS(); return j ? '<section class="anap anainfl">' + j + "</section>" : ""; })() : "") +
      ecoLatest(k, anaCur.c) +
      '<details class="anap anadet"><summary>Statistiques détaillées des ' + have.length + ' économies</summary><div class="anascroll"><table class="anat"><thead><tr><th>Pays</th><th class="r">Dernier</th><th class="r">Plus bas</th><th class="r">Plus haut</th><th class="r" title="Part des publications inférieures ou égales">Rang</th><th class="r" title="Écart à la moyenne, en écarts-types">Écart-type</th><th class="r">Surprise moyenne (6)</th><th class="r">Au-dessus du consensus</th><th class="r">Publications</th></tr></thead><tbody>' + stRows + "</tbody></table></div></details>" +
      (how ? '<section class="anap"><header><h2>Comment le lire</h2></header><p class="anatxt">' + esc(how[1]) + "</p></section>" : "") +
      '<p class="anasrc">Chiffres publiés, consensus et précédents : calendrier économique relevé par le robot (TradingView, non officiel, environ 14 publications par indicateur). Composantes : ' + (anaCur.c === "EUR" ? "Eurostat (postes de l'IPCH), calendrier des pays de la zone euro" : "BLS, FRED, ISM") + ' ; fourchettes des prévisions : Econoday. Lecture éducative, pas un conseil.</p></div>';
    if (!ov.classList.contains("on")) ficheFx(ov);
    ov.classList.add("on"); document.documentElement.classList.add("anaopen"); ov.scrollTop = keepScroll;
    var H = window.innerWidth >= 2600 ? 560 : window.innerWidth >= 1900 ? 440 : window.innerWidth >= 1100 ? 360 : 260;
    var mainS = [];
    anaCur.cmp.forEach(function (cc) { mainS.push({ label: cc, color: ANA_COL[cc], width: 1.6, pts: anaCut(anaMain(k, cc)).filter(function (e) { return e.a !== null && e.a !== undefined; }).map(function (e) { return [e.d, e.a]; }) }); });
    var rc = anaCut(anaMain(k, anaCur.c));
    if (anaCur.cons) mainS.push({ noTag: true, label: "Consensus " + anaCur.c, color: "rgba(220,214,200,.55)", dash: [5, 5], width: 1.3, pts: rc.filter(function (e) { return e.f !== null && e.f !== undefined; }).map(function (e) { return [e.d, e.f]; }) });
    var hexA = function (h, a) { var n = parseInt(h.slice(1), 16); return "rgba(" + (n >> 16) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + a + ")"; };
    mainS.push({ main: true, label: anaCur.c, color: ANA_COL[anaCur.c], width: 2.4, dots: true, fill: shown.length === 1 ? hexA(ANA_COL[anaCur.c], .08) : null, pts: rc.filter(function (e) { return e.a !== null && e.a !== undefined; }).map(function (e) { return [e.d, e.a]; }) });
    anaChart($("anaMain"), mainS, { h: H, dec: dec, unit: u, tags: true });
    var surp = rc.filter(function (e) { return e.a !== null && e.a !== undefined && e.f !== null && e.f !== undefined; }).map(function (e) { return [e.d, Math.round((e.a - e.f) * 1000) / 1000]; });
    anaChart($("anaSur"), [{ label: "Au-dessus du consensus", color: "#3fbf86", bars: true, pts: surp.map(function (p) { return [p[0], p[1] >= 0 ? p[1] : null]; }) }, { label: "En dessous du consensus", color: "#e5586c", bars: true, pts: surp.map(function (p) { return [p[0], p[1] < 0 ? p[1] : null]; }) }], { h: Math.round(H * .75), dec: dec, unit: u, exact: true, empty: "Pas de consensus relevé pour " + anaCur.c + " sur cette période." });
    comps.forEach(function (cp, i) { anaChart($("anaSp" + i), [{ label: cp.l, color: "#f2b01e", width: 1.6, fill: "rgba(242,176,30,.08)", pts: anaCut(cp.rows).map(function (e) { return [e.d, e.a]; }) }], { h: 70, spark: true, empty: "Trop peu de points sur cette période." }); });
    if (!keepScroll) $("anaClose").focus({ preventScroll: true });
    return true;
  }
  function closeAna() { anaRO.forEach(function (r) { r.disconnect(); }); anaRO = []; var ov = $("anaOv"); var fin = function () { if (ov && ov.classList.contains("on")) return; if (ov) ov.innerHTML = ""; document.documentElement.classList.remove("anaopen"); }; if (ov && ov.classList.contains("on")) { ov.classList.remove("on"); ficheOut(ov, fin); } else if (!ov || !ov._fo) fin(); }
  document.addEventListener("click", function (e) {
    var t = e.target; if (!t || !t.closest) return;
    var ov = $("anaOv"), inside = ov && ov.contains(t);
    if (inside) {
      if (t.closest("#anaClose")) { closeAna(); return; }
      var b = t.closest("[data-anac]"); if (b && !b.disabled) { openAna(anaCur.k, b.getAttribute("data-anac")); return; }
      b = t.closest("[data-anacmp]"); if (b && !b.disabled) { var cc = b.getAttribute("data-anacmp");
        if (cc === "*") anaCur.cmp = anaCur.cmp.length >= IND_C.filter(function (x) { return x !== anaCur.c && anaStats(anaMain(anaCur.k, x)); }).length ? [] : IND_C.filter(function (x) { return x !== anaCur.c; });
        else { var i = anaCur.cmp.indexOf(cc); if (i >= 0) anaCur.cmp.splice(i, 1); else anaCur.cmp.push(cc); }
        openAna(anaCur.k); return; }
      b = t.closest("[data-anaper]"); if (b) { anaCur.per = b.getAttribute("data-anaper"); openAna(anaCur.k); return; }
      if (t.id === "anaCons") { anaCur.cons = t.checked; openAna(anaCur.k); return; }
      return;
    }
    var tr = t.closest("#indTable tr[data-k]"); if (tr && !t.closest("a")) { if (openAna(tr.getAttribute("data-k"))) { e.preventDefault(); e.stopPropagation(); } }
  }, true);
  document.addEventListener("keydown", function (e) { var ov = $("anaOv"); if (ov && ov.classList.contains("on") && e.key === "Escape") closeAna(); });
  function renderInd() {
    IND_STAT = { auto: 0, tot: 0 };
    var tally = {}, count = {};
    IND_C.forEach(function (c) { tally[c] = 0; count[c] = 0; });
    var h = '<thead><tr><th class="lab">Indicateur</th>' + IND_C.map(function (c) {
      return '<th class="r"><span class="dot" style="background:' + COL[c] + '"></span>' + c + "</th>";
    }).join("") + "</tr></thead><tbody>";
    IND.forEach(function (row) {
      if (row.g) { h += '<tr class="grp"><td colspan="9">' + row.g + (row.gh ? '<small class="ih">' + row.gh + "</small>" : "") + "</td></tr>"; return; }
      h += '<tr data-k="' + row.k + '" data-det="' + (row.fid ? "fred:" + row.fid : "ind:" + IND.indexOf(row)) + '"><td class="lab">' + row.l + ' <span class="more">analyser ›</span>' + (row.h ? '<small class="ih">' + row.h + "</small>" : "") + "</td>";
      IND_C.forEach(function (c) {
        var x = row.v[c], au = row.k ? indAuto(row.k, c) : null;
        if (au && row.k === "rate" && x) {
          /* Taux : si le chiffre officiel confirme la saisie, on garde la variation de la dernière décision ; sinon, l'ancien niveau saisi devient le précédent. */
          x = Math.abs(au.v - x[0]) < 0.005 ? [x[0], x[1], x[2]] : [au.v, x[0], au.per];
        } else if (au) x = [au.v, au.p, au.per];
        else x = null; /* 29 nov. 2026 : plus de saisie à la main ; case vide quand aucune source automatique n'a publié le chiffre */
        IND_STAT.tot++; if (au) IND_STAT.auto++;
        if (!x) { h += '<td class="c"><div class="cell" title="Aucune source automatique gratuite n\'a publié ce chiffre récemment"><b style="color:var(--muted)">–</b></div></td>'; return; }
        var dl = x[0] - x[1], flat = Math.abs(dl) < 1e-9, s = flat ? 0 : (dl > 0 ? 1 : -1) * row.dir;
        var cl = s > 0 ? "f" : s < 0 ? "u" : "z";
        if (au && au.lvl) cl = au.lvl[1];
        if (!row.nt) { tally[c] += s; count[c] += 1; }
        var ar = flat ? "=" : dl > 0 ? "▲" : "▼";
        h += '<td class="c"><div class="cell ' + cl + '"' + (au ? ' title="Chiffre automatique : ' + esc(au.src) + '"' : "") + '><b>' + fmtNum(x[0], row) + row.u + (au ? ' <span class="ck ok">auto</span>' : "") + '</b><small><span class="a ' + cl + '">' + ar + "</span> " + fmtNum(x[1], row) + " · " + x[2] + (au && au.lvl ? '<br><i class="lvl">' + au.lvl[0] + "</i>" : "") + (au && au.note ? '<br><i class="lvl" style="color:var(--amber,#f5b400)" title="' + esc(au.note) + '">ⓘ dernier glissement annuel officiel</i>' : "") + "</small></div></td>";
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
    var h = '<div class="t lbl"><span class="ld' + (state.goldLive ? " on" : "") + '"></span>sur 1 jour</div>';
    /* 21 déc. 2026 : vrai cours au comptant s'il est frais ; sinon le jeton PAXG (avec *) */
    var gs = typeof LIVE !== "undefined" && LIVE && LIVE.q && LIVE.q["XAU="];
    if (gs && gs.spot && gs.p && liveFresh(gs)) h += tItem("XAUUSD", fmtN(gs.v, 2), (gs.v / gs.p - 1) * 100);
    else if (state.gold) { var g = goldStats(state.gold); h += tItem("XAUUSD*", fmtN(g.px, 2), g.day); }
    var dx = dxySeries(); if (dx) h += tItem("DXY*", fmtN(dx.v, 2), dx.chg);
    if (state.btc) h += tItem("BTCUSD", fmtN(state.btc.p, 0), state.btc.c);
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
    /* 20 déc. 2026 (lenteur) : seule l'heure change chaque seconde ; le reste n'est réécrit que s'il a changé */
    var ck_ = pad(now.getUTCHours()) + ":" + pad(now.getUTCMinutes()) + ":" + pad(now.getUTCSeconds()), cb_ = $("clocks").querySelector("b");
    if (cb_) cb_.textContent = ck_; else $("clocks").innerHTML = "<span>UTC <b>" + ck_ + "</b></span>";
    var d = now.getUTCDay(), h = now.getUTCHours(), closed = d === 6 || (d === 5 && h >= 22) || (d === 0 && h < 22);
    var fs_ = closed ? "Forex fermé (week-end)" : "Forex ouvert"; if ($("fxState").textContent !== fs_) $("fxState").textContent = fs_;
    var sh_ = SESS.map(function (s) {
      var p = localParts(s[1], now), open = p.wd !== "Sat" && p.wd !== "Sun" && p.h >= s[2] && p.h < s[3];
      return '<div class="srow"><span>' + s[0] + '</span><span class="num" style="color:var(--muted)">' + pad(p.h) + ":" + p.m + '</span><span class="badge' + (open ? " on" : "") + '">' + (open ? "OUVERT" : "FERMÉ") + "</span></div>";
    }).join("");
    if ($("sess").__h !== sh_) { $("sess").__h = sh_; $("sess").innerHTML = sh_; }
  }

  /* ---------- Calculateur ---------- */
  var touched = false;
  /* 11 déc. 2026 : autres actifs (or, argent, pétrole, indices, Bitcoin). Taille de contrat = convention usuelle des CFD,
     modifiable car elle change d'un courtier à l'autre ; prix de départ = dernière clôture relevée par le robot. */
  var XCALC = [["gold", "Or (XAU/USD)", 100, "once", 2], ["silver", "Argent (XAG/USD)", 5000, "once", 3], ["oil", "Pétrole WTI", 1000, "baril", 2], ["brent", "Pétrole Brent", 1000, "baril", 2],
    ["es", "S&P 500", 1, "point", 1], ["nq", "Nasdaq 100", 1, "point", 1], ["dow", "Dow Jones", 1, "point", 0], ["dax", "DAX 40 (en euros)", 1, "point", 1], ["btc", "Bitcoin (BTC/USD)", 1, "bitcoin", 0]];
  function xOf(v) { var m = /^x:(\w+)$/.exec(v || ""); return m ? XCALC.filter(function (x) { return x[0] === m[1]; })[0] : null; }
  function xPrice(k) { var x = typeof AUTO !== "undefined" && AUTO && AUTO.daily && AUTO.daily[k]; var c = x && x.c; return c && c.length ? (x.live || c[c.length - 1][1]) : null; }
  function xDay(k) { var x = typeof AUTO !== "undefined" && AUTO && AUTO.daily && AUTO.daily[k]; var c = x && x.c; return c && c.length ? c[c.length - 1][0] : ""; }
  function xCalc(X) {
    var bal = num("cBal"), rk = num("cRisk"), en = num("cEntry"), st = num("cStop"), rr = num("cRR"), sz = num("cSize"), buy = $("cDir").value === "buy", out = $("cOut");
    if (!(bal > 0) || !(rk > 0) || !(en > 0) || !(st > 0) || !(rr > 0) || !(sz > 0)) { out.innerHTML = '<div class="err">Renseignez un capital, un risque, un prix d’entrée, un stop, un ratio et une taille de contrat supérieurs à zéro.</div>'; return; }
    var dist = buy ? en - st : st - en; if (!(dist > 0)) { out.innerHTML = '<div class="err">' + (buy ? "Pour un achat, le stop doit être sous le prix d'entrée." : "Pour une vente, le stop doit être au-dessus du prix d'entrée.") + "</div>"; return; }
    var fx = 1, eurN = "";
    if (X[0] === "dax") { var ds = dates(), r = state.data[ds[ds.length - 1]]; fx = r ? usdPer("EUR", r) : NaN; eurN = " (1 € = " + fmt(fx, 4) + " $)"; }
    if (!(fx > 0)) { out.innerHTML = '<div class="err">Taux euro / dollar : Donnée non disponible.</div>'; return; }
    var perLot = dist * sz * fx, riskUSD = bal * rk / 100, lots = Math.floor(riskUSD / perLot * 100 + 1e-6) / 100, real = lots * perLot, money = function (v) { return "$" + v.toFixed(2).replace(".", ","); };
    out.innerHTML = '<div class="stat big"><small>Taille de position</small><b>' + fmt(lots, 2) + " lot" + (lots >= 2 ? "s" : "") + "</b></div>" +
      (X[3] === "point" ? "" : '<div class="stat"><small>Quantité</small><b>' + fmt(lots * sz, 2) + " " + X[3] + (lots * sz >= 2 ? "s" : "") + "</b></div>") +
      '<div class="stat"><small>Stop</small><b>' + fmt(dist, X[4]) + "</b></div>" +
      '<div class="stat"><small>Risque réel</small><b class="down">' + money(real) + "</b></div>" +
      '<div class="stat"><small>Gain visé</small><b class="up">' + money(real * rr) + "</b></div>" +
      '<div class="stat"><small>Objectif (prix)</small><b>' + fmt(buy ? en + dist * rr : en - dist * rr, X[4]) + "</b></div>" +
      '<div class="stat"><small>Réussite minimale</small><b>' + fmt(100 / (1 + rr), 1) + " %</b></div>" +
      '<div class="stat"><small>Valeur de 1 ' + (X[3] === "point" ? "point" : "dollar de variation") + ' / lot</small><b>' + money(sz * fx) + "</b></div>" +
      (lots === 0 ? '<div class="err">Le risque choisi est trop faible pour 0,01 lot avec ce stop. Réduisez le stop ou augmentez le capital.</div>' : "") +
      '<p class="hint" style="grid-column:1/-1">Contrat de ' + sz + " " + X[3] + (sz > 1 ? "s" : "") + " par lot" + eurN + (xDay(X[0]) ? " ; prix de départ : clôture du " + shortD(xDay(X[0])) : "") + " : convention courante, vérifiez la taille exacte chez votre courtier et corrigez-la au besoin.</p>";
  }
  function num(id) { return parseFloat(String($(id).value).replace(",", ".").replace(/\s/g, "")); }
  function resetEntry() {
    var X = xOf($("cPair").value), sw = $("cSizeW");
    if (sw) sw.hidden = !X;
    if (X) {
      $("cSize").value = X[2]; var px = xPrice(X[0]), b = $("cDir").value === "buy";
      if (!px) { $("cEntry").value = ""; $("cStop").value = ""; touched = false; return; }
      var dd = Math.max(0, X[4]), d = px * 0.005; $("cEntry").value = px.toFixed(dd); $("cStop").value = (b ? px - d : px + d).toFixed(dd); touched = false; return;
    }
    var p = pairOf($("cPair").value), s = series(p), price = s[s.length - 1].v, buy = $("cDir").value === "buy", d = 25 * pipSize(p);
    $("cEntry").value = price.toFixed(p.dec === 2 ? 3 : 5);
    $("cStop").value = (buy ? price - d : price + d).toFixed(p.dec === 2 ? 3 : 5);
    touched = false;
  }
  function calc() {
    var X = xOf($("cPair").value); if (X) { xCalc(X); return; }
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
    $("cPair").innerHTML = '<optgroup label="Devises">' + PAIRS.map(function (p) { return '<option value="' + p.id + '">' + p.n + "</option>"; }).join("") + '</optgroup><optgroup label="Or, matières premières, indices, crypto">' + XCALC.map(function (x) { return '<option value="x:' + x[0] + '">' + x[1] + "</option>"; }).join("") + "</optgroup>";
    resetEntry(); calc();
    ["cBal", "cRisk", "cRR", "cStop", "cSize"].forEach(function (id) { $(id).addEventListener("input", calc); });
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
    /* 20 déc. 2026 : libellé clair (l'ancien « FIXINGS BCE du 18 déc. » ne disait rien) ; jour de la semaine, car la BCE ne publie pas le week-end */
    var wd_ = last ? parseD(last).toLocaleDateString("fr-FR", { weekday: "short" }) + " " : "";
    $("statusText").textContent = state.live ? "Taux de change du " + wd_ + shortD(last) : "Taux de change : copie du " + wd_ + shortD(last);
    s.title = state.live ? "Taux de change officiels publiés par la Banque centrale européenne chaque jour ouvré vers 16 h (heure de Kinshasa), rien le week-end. Ils servent à la force des devises, aux corrélations et aux heatmaps. Les cours en direct sont dans la bande des cours." : "Le site de la Banque centrale européenne ne répond pas : le terminal utilise la copie intégrée de ses taux de change (date affichée). Les cours en direct ne sont pas concernés.";
  }
  function iso(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function loadLive() {
    var start = new Date(Date.now() - 200 * 864e5), ctl = typeof AbortController === "function" ? new AbortController() : null;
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


