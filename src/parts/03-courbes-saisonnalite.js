  /* ---------- Courbes : historiques du robot, sans rien inventer ---------- */
  var CV_PER = "1A", CV_PERS = [["3M", "3 mois", 92], ["6M", "6 mois", 183], ["1A", "1 an", 366], ["MAX", "Maximum", 0]];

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
  /* courbe lisse (spline monotone de Fritsch-Carlson) : passe par chaque point, sans faux creux ni fausses bosses */
  function kSmooth(P) {
    var n = P.length; if (!n) return ""; if (n < 3) return "M" + P.map(function (q) { return q[0].toFixed(1) + " " + q[1].toFixed(1); }).join("L");
    var d = [], m = [], i;
    for (i = 0; i < n - 1; i++) { var dx = P[i + 1][0] - P[i][0]; d.push(dx ? (P[i + 1][1] - P[i][1]) / dx : 0); }
    m[0] = d[0]; m[n - 1] = d[n - 2];
    for (i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
    for (i = 0; i < n - 1; i++) { if (!d[i]) { m[i] = m[i + 1] = 0; continue; } var a = m[i] / d[i], b = m[i + 1] / d[i], h = a * a + b * b; if (h > 9) { var t = 3 / Math.sqrt(h); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; } }
    var s = "M" + P[0][0].toFixed(1) + " " + P[0][1].toFixed(1);
    for (i = 0; i < n - 1; i++) { var w = (P[i + 1][0] - P[i][0]) / 3; s += "C" + (P[i][0] + w).toFixed(1) + " " + (P[i][1] + m[i] * w).toFixed(1) + " " + (P[i + 1][0] - w).toFixed(1) + " " + (P[i + 1][1] - m[i + 1] * w).toFixed(1) + " " + P[i + 1][0].toFixed(1) + " " + P[i + 1][1].toFixed(1); }
    return s;
  }
  /* allège une courbe très dense pour un tracé propre : garde des points réguliers, le premier, le dernier, le plus haut et le plus bas (valeurs réelles, rien d'inventé) */
  function kThin(P, max) {
    var n = P.length; if (n <= max) return P; var st = (n - 1) / (max - 1), keep = {}, i, lo = 0, hi = 0;
    for (i = 0; i < max; i++) keep[Math.round(i * st)] = 1;
    for (i = 0; i < n; i++) { if (P[i][1] > P[lo][1]) lo = i; if (P[i][1] < P[hi][1]) hi = i; }
    keep[lo] = keep[hi] = keep[n - 1] = 1;
    return P.filter(function (q, j) { return keep[j]; });
  }
  /* ---------- Page Courbes, refaite le 8 déc. 2026 ----------
     Deux vues : « Une économie » (tous les indicateurs relevés d'un pays, par thème, avec une lecture du cycle et la
     comparaison avec un autre pays) et « Marchés et taux » (les séries de marché du robot, groupées).
     Toutes les courbes passent par anaChart (uPlot) : bulle au survol, date épinglée au clic, variations 1 j à 1 an
     (sauf les prix). Données : historiques du robot (calendrier économique, FRED, CFTC, Yahoo) ; rien n'est inventé. */
  var CVK = { v: "eco", c: "USD", cmp: "", per: "2a" };
  try { var cvkq = JSON.parse(localStorage.getItem("mf-cvk") || "{}"); ["v", "c", "cmp", "per"].forEach(function (k) { if (cvkq[k] !== undefined) CVK[k] = cvkq[k]; }); } catch (x) { /* facultatif */ }
  function cvkSave() { try { localStorage.setItem("mf-cvk", JSON.stringify(CVK)); } catch (x) { /* facultatif */ } }
  var CVK_NAME = { USD: "États-Unis", EUR: "Zone euro", GBP: "Royaume-Uni", JPY: "Japon", CHF: "Suisse", AUD: "Australie", CAD: "Canada", NZD: "Nouvelle-Zélande" };
  var CVK_PERS = [["1a", "1 an", 366], ["2a", "2 ans", 731], ["max", "Tout", 0]];
  /* thèmes de la vue « Une économie » : titre, comment lire, indicateurs (clés de IND) */
  var CVK_TH = [
    ["Croissance et activité", "Le PIB mesure la production. Un PMI au-dessus de 50 annonce une activité qui progresse, en dessous une activité qui recule.", ["gdpy", "gdpq", "pmim", "pmis", "ismm", "isms", "retail", "conf"]],
    ["Inflation", "La hausse des prix sur 12 mois. Au-dessus de la cible (2 % en général), la banque centrale a des raisons de garder des taux élevés.", ["cpi", "core", "pce", "pcec", "supercore", "shelter", "ppi", "impp", "mich1", "mich5"]],
    ["Emploi et salaires", "Un chômage bas et des salaires qui montent soutiennent la consommation, mais peuvent entretenir l'inflation.", ["unemp", "nfp", "claims", "jolts", "wage", "ahe", "eci"]],
    ["Commerce extérieur", "Un excédent (chiffre positif) fait entrer des devises dans le pays.", ["trade"]]
  ];
  /* groupes de prix de la vue « Marchés » : pas de bandeau de variations (règle des courbes de prix) */
  var CVK_PRICE = { "Or et dollar": 1, "Devises (clôtures quotidiennes)": 1, "Actions, énergie, bitcoin": 1 };

  /* ===== données ===== */
  function cvkInd(k) { return IND.filter(function (r) { return r.k === k; })[0]; }
  function cvkGet(k, c) {
    var row = cvkInd(k); if (!row || !ANA[k]) return null;
    var rows = anaMain(k, c), st = anaStats(rows); if (!st) return null;
    var dec = row.d === "auto" ? 1 : row.d;
    return { k: k, row: row, rows: rows, st: st, dec: dec, u: row.u || "", f: function (v) { return v === null || v === undefined ? "–" : fmtN(v, dec) + (row.u || ""); } };
  }
  function cvkCut(rows) {
    var p = CVK_PERS.filter(function (x) { return x[0] === CVK.per; })[0], lim = p && p[2] ? new Date(Date.now() - p[2] * 864e5).toISOString().slice(0, 10) : "";
    return rows.filter(function (e) { return e.a !== null && e.a !== undefined && e.d >= lim; });
  }
  /* tendance : dernier chiffre comparé à celui d'il y a n publications */
  function cvkTrend(G, n) { if (!G) return null; var d = G.rows.filter(function (e) { return e.a !== null && e.a !== undefined; }); if (d.length <= n) return null; return d[d.length - 1].a - d[d.length - 1 - n].a; }
  /* lecture du cycle : croissance (PIB a/a, sinon PMI) et inflation (IPC a/a), chacune comparée à 3 publications plus tôt */
  function cvkCycle(c) {
    var pick = function (list) { for (var i = 0; i < list.length; i++) { var G = cvkGet(list[i][0], c), d = cvkTrend(G, list[i][1]); if (d !== null) return { G: G, d: d, n: list[i][1] }; } return null; };
    var P = pick([["gdpy", 2], ["pmim", 3], ["pmis", 3], ["gdpy", 1], ["pmim", 1], ["pmis", 1]]), Q0 = pick([["cpi", 3], ["cpi", 1]]);
    if (!P || !Q0) return null;
    var g = P.G, i = Q0.G, dg = P.d, di = Q0.d, gl = (g.k === "gdpy" ? "PIB sur un an" : g.row.l.split(" (")[0]) + (P.n > 1 ? "" : " (vs précédent)");
    var tg = g.k.indexOf("pm") === 0 ? 0.5 : 0.1, gu = dg > tg, gd = dg < -tg, iu = di > 0.1, id = di < -0.1; /* un PMI bouge de quelques dixièmes sans signal */
    var Q = gu && iu ? ["Surchauffe", "l'activité accélère et l'inflation monte : la banque centrale a des raisons de rester ferme, ce qui soutient en général la devise.", "#e5586c"]
      : gu && !iu ? ["Reprise saine", "l'activité accélère sans que l'inflation monte : le scénario le plus favorable pour l'économie.", "#3fbf86"]
      : !gu && iu ? ["Stagflation", "l'activité " + (gd ? "ralentit" : "stagne") + " alors que l'inflation monte : cas difficile pour la banque centrale.", "#f2b01e"]
      : gd && id ? ["Ralentissement", "l'activité et l'inflation ralentissent : la porte s'ouvre à des baisses de taux, ce qui pèse en général sur la devise.", "#5aa9e6"]
      : ["Stabilité", "pas de mouvement net de l'activité ni de l'inflation sur les dernières publications.", "#8d877a"];
    return { q: Q, g: g, i: i, dg: dg, di: di, gl: gl };
  }

  /* ===== blocs HTML ===== */
  function cvkSeg(attr, cur, list) { return '<div class="cvk-seg" role="group">' + list.map(function (x) { return '<button type="button" ' + attr + '="' + x[0] + '" aria-pressed="' + (x[0] === cur) + '">' + x[1] + "</button>"; }).join("") + "</div>"; }
  function cvkArrow(v, dec, u) { if (v === null || v === undefined) return ""; var a = Math.abs(v) < Math.pow(10, -dec) / 2 ? "= " : v > 0 ? "▲ +" : "▼ −"; return a + fmtN(Math.abs(v), dec) + (u || ""); }
  function cvkCountries() {
    return '<div class="cvk-ctys">' + IND_C.map(function (c) { return '<button type="button" data-cvkc="' + c + '" aria-pressed="' + (c === CVK.c) + '"><i style="background:' + ANA_COL[c] + '"></i>' + CVK_NAME[c] + "</button>"; }).join("") + "</div>";
  }
  function cvkCmpChips() {
    return '<div class="cvk-cmp"><span class="muted">Comparer avec</span>' + [["", "personne"]].concat(IND_C.filter(function (c) { return c !== CVK.c; }).map(function (c) { return [c, c]; })).map(function (x) {
      return '<button type="button" class="pzchip" data-cvkcmp="' + x[0] + '" aria-pressed="' + (x[0] === CVK.cmp) + '">' + (x[0] ? '<i style="background:' + ANA_COL[x[0]] + '"></i>' : "") + x[1] + "</button>"; }).join("") + "</div>";
  }
  function cvkSummary(c) {
    var C = cvkCycle(c), R = bcRate(c), tile = function (lab, G, n) {
      if (!G) return kTile(lab, "–", "non relevé");
      var d = cvkTrend(G, n || 1);
      return kTile(lab, G.f(G.st.last.a), shortD(G.st.last.d) + (d === null ? "" : " · " + cvkArrow(d, G.dec)) + " · rang " + G.st.rank + " %");
    };
    var g = cvkGet("gdpy", c) || cvkGet("pmim", c);
    var tiles = '<div class="ksts cvk-k">' + tile(g && g.k === "gdpy" ? "PIB sur un an" : "PMI manufacturier", g) + tile("Inflation (IPC)", cvkGet("cpi", c)) + tile("Inflation sous-jacente", cvkGet("core", c)) +
      tile("Chômage", cvkGet("unemp", c)) + kTile("Taux directeur", R ? fmt(R.v, 2) + " %" : "–", R ? (BC_L[c] ? BC_L[c][0] + " · " : "") + shortD(R.d) : "non relevé") + "</div>";
    var cyc = C ? '<div class="cvk-cyc" style="--qc:' + C.q[2] + '"><div class="cvk-q"><small>Phase du cycle (lecture automatique)</small><b>' + C.q[0] + "</b></div><p><b>" + esc(CVK_NAME[c]) + "</b> : " + C.q[1] +
      ' <span class="muted">' + esc(C.gl) + " " + cvkArrow(C.dg, C.g.dec) + ", inflation " + cvkArrow(C.di, C.i.dec, " pt") + ". Ce n'est pas un conseil d'investissement.</span></p></div>"
      : '<div class="cvk-cyc"><p class="muted">Pas assez de publications relevées pour lire la phase du cycle de ' + esc(CVK_NAME[c]) + ".</p></div>";
    return '<div class="pzcard cvk-top">' + cyc + tiles + "</div>";
  }
  function cvkCard(G, c) {
    var st = G.st, d = cvkTrend(G, 1), tone = d === null ? "" : d * (G.row.dir || 1) > 0 ? "up" : d * (G.row.dir || 1) < 0 ? "down" : "";
    var sur = st.sLast === null ? "" : '<span class="cvk-t">surprise <b class="num ' + (st.sLast * (G.row.dir || 1) > 0 ? "up" : st.sLast * (G.row.dir || 1) < 0 ? "down" : "") + '">' + cvkArrow(st.sLast, G.dec) + "</b></span>";
    return '<div class="cvk-c"><div class="cvk-ch"><div><b>' + esc(G.row.l) + "</b><small>publié le " + shortD(st.last.d) + (st.next ? " · prochain le " + shortD(st.next.d) : "") + '</small></div><div class="cvk-v"><b class="num">' + G.f(st.last.a) + '</b><span class="num ' + tone + '">' + (d === null ? "" : cvkArrow(d, G.dec) + " vs précédent") + "</span></div></div>" +
      '<div class="cvk-tags">' + sur + '<span class="cvk-t">rang <b class="num">' + st.rank + ' %</b> de l\'historique</span><span class="cvk-t">' + st.n + " publications</span></div>" +
      '<div class="uchart cvk-ch2" id="cvkc-' + G.k + '"></div><button type="button" class="cvk-more" data-cvkana="' + G.k + '">Analyse complète ›</button></div>';
  }
  function cvkEco() {
    var c = CVK.c, n = 0, body = CVK_TH.map(function (th) {
      var cards = th[2].map(function (k) { var G = cvkGet(k, c); if (!G) return ""; n++; return cvkCard(G, c); }).join("");
      return cards ? '<section class="cvk-th"><div class="cvk-thh"><h3>' + th[0] + '</h3><p class="pzhow">' + th[1] + '</p></div><div class="cvk-grid">' + cards + "</div></section>" : "";
    }).join("");
    return cvkCountries() + '<div class="cvk-bar">' + cvkCmpChips() + cvkSeg("data-cvkper", CVK.per, CVK_PERS) + "</div>" + cvkSummary(c) +
      (body || '<p class="pzempty">Aucun indicateur relevé pour ' + esc(CVK_NAME[c]) + " pour le moment.</p>") +
      '<p class="hint">' + n + " indicateurs pour " + esc(CVK_NAME[c]) + " · source : calendrier économique relevé par le robot (chiffres publiés, consensus quand il existe). Pointillés gris = consensus. Cliquez une courbe pour épingler une date, « Analyse complète » pour l'historique détaillé.</p>";
  }
  function cvkMarkets() {
    var h = "", n = 0, miss = [];
    CV.forEach(function (grp, gi) {
      var price = !!CVK_PRICE[grp[0]], cards = "";
      grp[1].forEach(function (c, ci) {
        var ser = []; c.s().forEach(function (x) { var p = cvCut(x.p); if (p && p.length >= 3) ser.push({ p: p, nm: x.nm, c: x.c }); });
        if (!ser.length) { miss.push(c.n); return; }
        n++; var f = ser[0].p, a = f[0][1], z = f[f.length - 1][1], ch = z - a, pctU = !(c.u === " %" || c.u === " pt" || (c.zero && Math.abs(a) < 20));
        var chTxt = pctU ? (a ? (ch >= 0 ? "▲ +" : "▼ −") + fmt(Math.abs(ch / Math.abs(a)) * 100, 1) + " %" : "–") : (ch >= 0 ? "▲ +" : "▼ −") + fmt(Math.abs(ch), c.d < 1 ? 1 : 2) + (c.u === " %" ? " pt" : c.u);
        var unit = c.u && c.u.charAt(0) !== " " ? " " + c.u : c.u;
        cards += '<div class="cvk-c"><div class="cvk-ch"><div><b>' + esc(c.n) + "</b><small>dernier point le " + shortD(f[f.length - 1][0].slice(0, 10)) + "</small></div>" +
          (ser.length > 1 ? "" : '<div class="cvk-v"><b class="num">' + cvFmt(z, c.d) + esc(unit) + '</b><span class="num ' + (ch > 0 ? "up" : ch < 0 ? "down" : "") + '">' + chTxt + " sur la période</span></div>") + "</div>" +
          '<div class="uchart cvk-ch2" id="cvkm-' + gi + "-" + ci + '" data-price="' + (price && ser.length === 1 ? 1 : 0) + '"></div></div>';
      });
      if (cards) h += '<section class="cvk-th"><div class="cvk-thh"><h3>' + esc(grp[0]) + "</h3></div><div class=\"cvk-grid\">" + cards + "</div></section>";
    });
    CVK.miss = miss; CVK.n = n;
    return '<div class="cvk-bar"><span class="muted">Période</span>' + cvkSeg("data-cvper", CV_PER, CV_PERS) + "</div>" + (h || '<p class="pzempty">Aucune série disponible pour le moment.</p>') +
      '<p class="hint">Séries relevées par le robot (Fed, Trésor US, CBOE, BLS, BEA, CFTC, Yahoo Finance). COT = position nette des spéculateurs (longs − courts), publiée le vendredi pour le mardi précédent.' + (miss.length ? " Indisponibles pour l'instant : " + esc(miss.join(", ")) + "." : "") + "</p>";
  }

  /* ===== dessin des courbes ===== */
  function cvkCharts() {
    if (CVK.v === "eco") {
      var c = CVK.c, k2 = CVK.cmp;
      CVK_TH.forEach(function (th) { th[2].forEach(function (k) {
        var el = $("cvkc-" + k), G = el && cvkGet(k, c); if (!G) return;
        var rows = cvkCut(G.rows), S = [{ main: true, label: c, color: ANA_COL[c], width: 2.2, dots: rows.length <= 40, pts: rows.map(function (e) { return [e.d, e.a]; }) }];
        var cons = rows.filter(function (e) { return e.f !== null && e.f !== undefined; });
        if (cons.length >= 2) S.push({ label: "consensus", color: "#8d877a", width: 1.2, dash: [4, 4], noTag: true, pts: cons.map(function (e) { return [e.d, e.f]; }) });
        var H = k2 && cvkGet(k, k2); if (H) S.push({ label: k2, color: ANA_COL[k2], width: 1.6, pts: cvkCut(H.rows).map(function (e) { return [e.d, e.a]; }) });
        anaChart(el, S, { h: 170, dec: G.dec, unit: G.u, tags: true });
      }); });
      return;
    }
    CV.forEach(function (grp, gi) { grp[1].forEach(function (c, ci) {
      var el = $("cvkm-" + gi + "-" + ci); if (!el) return;
      var ser = []; c.s().forEach(function (x) { var p = cvCut(x.p); if (p && p.length >= 3) ser.push({ p: p, nm: x.nm, c: x.c }); });
      var unit = c.u && c.u.charAt(0) !== " " ? " " + c.u : c.u;
      anaChart(el, ser.map(function (x, i) { return { main: i === 0, label: ser.length === 1 ? "" : x.nm, color: x.c || "#f2b01e", width: i ? 1.6 : 2.2, fill: ser.length === 1 && !c.zero ? "rgba(242,176,30,.07)" : undefined, pts: x.p }; }),
        { h: 170, dec: Math.abs(ser[0].p[ser[0].p.length - 1][1]) >= 1000 ? 0 : c.d, unit: unit === " $" ? "" : unit, tags: true, zoom: true, price: el.getAttribute("data-price") === "1" });
    }); });
  }

  /* ===== assemblage et interactions ===== */
  var cvKey = "";
  function renderCourbes() {
    var host = $("courbes"); if (!host) return;
    var body = $("cvBody"), bar = $("cvBar"), key = (AUTO && AUTO.generated) + "|" + JSON.stringify(CVK) + "|" + CV_PER;
    if (bar) bar.hidden = true; /* ancienne barre de périodes : gardée invisible (anciennes versions du programme en mémoire) */
    if (!AUTO) { $("cvMeta").textContent = "en attente des données du robot"; return; }
    if (cvKey === key && body.firstChild) return; cvKey = key;
    if (!body.__cvk) { body.__cvk = 1; body.addEventListener("click", cvkClick); }
    anaRO.forEach(function (r) { r.disconnect(); }); anaRO = [];
    var y = window.scrollY;
    body.innerHTML = '<div class="cvk">' + '<div class="cvk-head">' + cvkSeg("data-cvkv", CVK.v, [["eco", "Une économie"], ["mkt", "Marchés et taux"]]) +
      '<p class="pzhow">' + (CVK.v === "eco" ? "Choisissez un pays : sa croissance, son inflation, son emploi et son commerce, avec la phase du cycle et la comparaison avec un autre pays." : "Or, dollar, taux, volatilité, conditions financières, devises, actions et positionnement des spéculateurs.") + "</p></div>" +
      (CVK.v === "eco" ? cvkEco() : cvkMarkets()) + "</div>";
    $("cvMeta").textContent = (CVK.v === "eco" ? CVK_NAME[CVK.c] : (CVK.n || 0) + " courbes") + " · robot " + (AUTO.generated || "").slice(0, 16).replace("T", " ") + " UTC";
    setTimeout(cvkCharts, 30);
    window.scrollTo(0, y);
  }
  function cvkClick(e) {
    var t = e.target.closest && e.target.closest("[data-cvkv],[data-cvkc],[data-cvkcmp],[data-cvkper],[data-cvper],[data-cvkana]"); if (!t) return;
    var d = t.dataset; e.preventDefault();
    if (d.cvkana) { openAna(d.cvkana, CVK.c); return; }
    if (d.cvkv) CVK.v = d.cvkv;
    if (d.cvkc) { CVK.c = d.cvkc; if (CVK.cmp === CVK.c) CVK.cmp = ""; }
    if (d.cvkcmp !== undefined) CVK.cmp = d.cvkcmp;
    if (d.cvkper) CVK.per = d.cvkper;
    if (d.cvper) CV_PER = d.cvper;
    cvkSave(); renderCourbes();
  }
  /* ---------- Saisonnalité (réécrite le 30 nov. 2026) : ce mois-ci, par actif année par année, comprendre ---------- */
  var SN = { tab: "mois", a: "GOLD" };
  try { SN.tab = localStorage.getItem("mf-sn-tab2") || "courbe"; SN.a = localStorage.getItem("mf-sn-a") || "GOLD"; } catch (x) { /* facultatif */ }
  var SN_A = [["GOLD", "Or (XAU/USD)"], ["EURUSD", "EUR/USD"], ["GBPUSD", "GBP/USD"], ["USDJPY", "USD/JPY"], ["USDCHF", "USD/CHF"], ["AUDUSD", "AUD/USD"], ["USDCAD", "USD/CAD"], ["NZDUSD", "NZD/USD"], ["DXY", "Dollar (DXY)"], ["SPX", "S&P 500"], ["NDX", "Nasdaq 100"]];
  var MOISL = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
  function snSer(k) { var S = (SEAS && SEAS.series) || {}; return k === "GOLD" ? S.GOLD || S.XAUUSD : S[k]; }
  function snName(k) { for (var i = 0; i < SN_A.length; i++) if (SN_A[i][0] === k) return SN_A[i][1]; return k; }
  function snList() { return SN_A.filter(function (a) { return snSer(a[0]); }); }
  function snPct(v, d) { return v === null || v === undefined ? "–" : (v > 0 ? "+" : "") + fmt(v, d === undefined ? 2 : d) + " %"; }
  /* tendance d'un mois : nombre d'années en hausse, avec la médiane pour ne pas se laisser tromper par une seule année extrême */
  function snRead(x) {
    if (!x || !x.n || x.n < 10) return { t: "données insuffisantes", c: "#8d877a", s: 0, up: 0 };
    var up = Math.round(x.win * x.n / 100), w = x.win;
    if (w >= 70 && x.med > 0) return { t: "souvent en hausse", c: "#3ddc97", s: 2, up: up };
    if (w <= 30 && x.med < 0) return { t: "souvent en baisse", c: "#ff5c4f", s: -2, up: up };
    if (w >= 60 && x.med > 0) return { t: "plutôt en hausse", c: "#8fd9b6", s: 1, up: up };
    if (w <= 40 && x.med < 0) return { t: "plutôt en baisse", c: "#f29a90", s: -1, up: up };
    return { t: "pas de tendance nette", c: "#8d877a", s: 0, up: up };
  }
  function snYears(s, m) { var Y = s.ym || {}, L = []; Object.keys(Y).forEach(function (y) { var v = Y[y][m]; if (v !== null && v !== undefined && +y >= SEAS.years[0] && +y <= SEAS.years[1]) L.push([+y, v]); }); return L; }
  function snBW(s, m) { var L = snYears(s, m); if (!L.length) return null; L.sort(function (a, b) { return b[1] - a[1]; }); return { best: L[0], worst: L[L.length - 1] }; }
  function snHeatCol(v, mx) { if (v === null || v === undefined) return "transparent"; var a = Math.min(1, Math.abs(v) / (mx || 1)); return (v >= 0 ? "rgba(61,220,151," : "rgba(255,92,79,") + (0.12 + 0.6 * a).toFixed(2) + ")"; }
  function snRender() {
    var box = $("snx"); if (!box) return;
    if (!SEAS || !SEAS.series) { box.innerHTML = '<section class="gxsec"><p class="hint">' + (seasErr ? "Fichier de saisonnalité indisponible (" + esc(seasErr) + ")." : "Chargement de la saisonnalité…") + "</p></section>"; return; }
    if (!snSer(SN.a)) SN.a = (snList()[0] || [""])[0];
    var tabs = [["courbe", "Courbe saisonnière"], ["mois", "Ce mois-ci"], ["actif", "Par actif, année par année"], ["comprendre", "Comprendre"]], age = ageDays(SEAS.generated.slice(0, 10));
    var head = '<div class="gxhead"><div class="seg gxtabs" role="group" aria-label="Vue">' + tabs.map(function (t) { return '<button type="button" data-sntab="' + t[0] + '" aria-pressed="' + (SN.tab === t[0]) + '">' + t[1] + "</button>"; }).join("") + '</div><div class="gxfresh"><span>Calculé le <b>' + shortD(SEAS.generated.slice(0, 10)) + "</b> " + badge(age <= 10 ? "ok" : age <= 30 ? "old" : "ko") + ' <small>robot, recalcul chaque semaine</small></span><span>Période : <b>' + SEAS.years[0] + "–" + SEAS.years[1] + "</b> <small>20 années complètes</small></span></div></div>" +
      '<p class="cxclair"><b>En clair :</b> la saisonnalité regarde ce qu\'un marché a fait le même mois chaque année depuis 20 ans. Si l\'or a monté en janvier 15 années sur 20, janvier est un mois « souvent en hausse » pour l\'or. C\'est une habitude passée, pas une prévision : elle dit si le calendrier joue pour ou contre une idée de trade.</p>';
    var T = SN.tab, body = T === "courbe" ? snTabCurve() : T === "actif" ? sdTabAsset() : T === "comprendre" ? snTabLearn() : snTabMonth();
    box.innerHTML = head + body + '<p class="gxfoot">Variation d\'un mois = dernière clôture du mois contre dernière clôture du mois précédent. Sources : Fed (série H.10) pour les paires, Yahoo pour l\'or (contrat à terme), le dollar DXY et les indices ; mois en cours provisoire. Une saisonnalité décrit le passé ; ce n\'est pas un conseil d\'investissement.</p>';
  }
  function renderSeas() { if (curBr === "saison") snRender(); }
  /* ---------- Courbe saisonnière (2 déc. 2026) : clôtures quotidiennes longues (data/sd-*.json, robot), fenêtre glissable,
     statistiques de la fenêtre, rendement année par année, meilleures fenêtres. Tout est calculé ici, à partir des vraies clôtures. ---------- */
  var SD = { W: 900, a: "GOLD", lb: 20, y0: null, y1: null, ex: [], w0: null, w1: null, bf: { all: 0, dir: 1, len: "15-35", hz: 30 }, idx: null, cache: {}, cat: "" };
  try { var sdS = JSON.parse(localStorage.getItem("mf-sd") || "{}"); if (sdS.a) SD.a = sdS.a; if (sdS.lb) SD.lb = sdS.lb; if (sdS.y0) SD.y0 = sdS.y0; if (sdS.y1) SD.y1 = sdS.y1; if (sdS.ex) SD.ex = sdS.ex; } catch (x) { /* facultatif */ }
  function sdSave() { try { localStorage.setItem("mf-sd", JSON.stringify({ a: SD.a, lb: SD.lb, y0: SD.y0, y1: SD.y1, ex: SD.ex })); } catch (x) { /* facultatif */ } }
  var SD_CUM = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
  function sdDoy(m, d) { return SD_CUM[m] + Math.min(d, m === 1 ? 28 : 31) - 1; } /* 0..364, le 29 février compte comme le 28 */
  function sdLabel(i) { var m = 11; while (m > 0 && SD_CUM[m] > i) m--; return (i - SD_CUM[m] + 1) + " " + MOIS[m]; }
  function sdToday() { var n = new Date(); return sdDoy(n.getMonth(), n.getDate()); }
  function sdUrl(f) { return AUTO_URLS.map(function (u) { return u.replace("macro.json", f); }); }
  function sdGet(f) { var p = Promise.reject(new Error("start")); sdUrl(f).forEach(function (u) { p = p.catch(function () { return getJson(u).then(function (j) { if (!j) throw new Error("vide"); return j; }); }); }); return p; }
  function sdIndex() { if (SD.idx) return Promise.resolve(SD.idx); return sdGet("sd-index.json").then(function (j) { SD.idx = j; return j; }); }
  /* une série → par année : 365 clôtures (dernier cours connu reporté sur les jours sans cotation) + clôture de fin de l'année précédente */
  function sdPrep(j) {
    var t = Date.parse(j.t0 + "T00:00:00Z"), Y = {}, last = null, lastY = null, base = {};
    for (var i = 0; i < j.o.length; i++) {
      t += j.o[i] * 864e5; var d = new Date(t), y = d.getUTCFullYear(), c = j.c[i];
      if (y !== lastY) { if (last !== null) base[y] = last; Y[y] = new Array(365).fill(null); lastY = y; }
      Y[y][sdDoy(d.getUTCMonth(), d.getUTCDate())] = c; last = c;
    }
    Object.keys(Y).forEach(function (y) { var A = Y[y], v = base[y] === undefined ? null : base[y]; for (var k = 0; k < 365; k++) { if (A[k] !== null) v = A[k]; else A[k] = v; } });
    var cy = new Date().getUTCFullYear(), full = Object.keys(Y).map(Number).filter(function (y) { return y < cy && base[y] !== undefined && Y[y][9] !== null; }).sort(function (a, b) { return a - b; });
    return { j: j, Y: Y, base: base, full: full, cy: cy };
  }
  function sdLoad(k) { if (SD.cache[k]) return Promise.resolve(SD.cache[k]); return sdGet("sd-" + k + ".json").then(function (j) { if (!j || !j.o) throw new Error("format"); SD.cache[k] = sdPrep(j); return SD.cache[k]; }); }
  function sdYears(P) {
    var f = P.full, L = SD.lb === "max" ? f.slice() : SD.lb === "perso" ? f.filter(function (y) { return (!SD.y0 || y >= SD.y0) && (!SD.y1 || y <= SD.y1); }) : f.slice(-SD.lb);
    return L.filter(function (y) { return SD.ex.indexOf(y) < 0; });
  }
  function sdStart(P, y, a) { return a === 0 ? P.base[y] : P.Y[y][a - 1]; }
  function sdRet(P, y, a, b) { var s = sdStart(P, y, a), e = P.Y[y] && P.Y[y][b]; return s && e ? e / s - 1 : null; }
  function sdStats(P, a, b, yrs) {
    var R = []; yrs.forEach(function (y) { var r = sdRet(P, y, a, b); if (r !== null) R.push([y, r]); });
    if (!R.length) return null;
    var v = R.map(function (x) { return x[1]; }), n = v.length, mean = v.reduce(function (s, x) { return s + x; }, 0) / n, so = v.slice().sort(function (p, q) { return p - q; }), med = n % 2 ? so[(n - 1) / 2] : (so[n / 2 - 1] + so[n / 2]) / 2;
    var sd = Math.sqrt(v.reduce(function (s, x) { return s + (x - mean) * (x - mean); }, 0) / Math.max(1, n - 1)), G = v.filter(function (x) { return x > 0; }), L = v.filter(function (x) { return x <= 0; });
    var best = R.reduce(function (p, q) { return q[1] > p[1] ? q : p; }), worst = R.reduce(function (p, q) { return q[1] < p[1] ? q : p; }), days = b - a + 1;
    return { R: R, n: n, up: G.length, hit: G.length / n, mean: mean, med: med, sd: sd, ag: G.length ? G.reduce(function (s, x) { return s + x; }, 0) / G.length : null, al: L.length ? L.reduce(function (s, x) { return s + x; }, 0) / L.length : null, best: best, worst: worst, ann: Math.pow(1 + mean, 365 / days) - 1, rr: sd ? mean / sd : null, days: days };
  }
  function sdP(v, d) { return v === null || v === undefined || isNaN(v) ? "–" : (v > 0 ? "+" : v < 0 ? "−" : "") + fmt(Math.abs(v * 100), d === undefined ? 2 : d) + " %"; }
  function sdCol(v) { return v > 0 ? "up" : v < 0 ? "down" : ""; }
  /* courbe moyenne (en % depuis le 1er janvier) et courbe de l'année en cours */
  function sdCurves(P, yrs) {
    var avg = new Array(365).fill(0), cnt = new Array(365).fill(0);
    yrs.forEach(function (y) { var b = P.base[y], A = P.Y[y]; for (var i = 0; i < 365; i++) if (A[i] !== null) { avg[i] += A[i] / b - 1; cnt[i]++; } });
    avg = avg.map(function (s, i) { return cnt[i] ? s / cnt[i] : null; });
    var td = sdToday(), cur = null, cb = P.base[P.cy], CA = P.Y[P.cy];
    if (cb && CA) cur = CA.map(function (v, i) { return i <= td && v !== null ? v / cb - 1 : null; });
    return { avg: avg, cur: cur, td: td };
  }
  function sdChartSvg(C, a, b) {
    var W = SD.W, H = 300, pl = 44, pr = 70, pt = 16, pb = 26, all = [];
    C.avg.forEach(function (v) { if (v !== null) all.push(v); }); if (C.cur) C.cur.forEach(function (v) { if (v !== null) all.push(v); });
    var lo = Math.min.apply(null, all.concat([0])), hi = Math.max.apply(null, all.concat([0])), pad = (hi - lo) * 0.1 || 0.01; lo -= pad; hi += pad;
    var X = function (i) { return pl + i / 364 * (W - pl - pr); }, Y = function (v) { return pt + (1 - (v - lo) / (hi - lo)) * (H - pt - pb); };
    var path = function (A) { var d = "", on = false; A.forEach(function (v, i) { if (v === null) { on = false; return; } d += (on ? "L" : "M") + X(i).toFixed(1) + " " + Y(v).toFixed(1); on = true; }); return d; };
    var step = (hi - lo) > 0.2 ? 0.05 : (hi - lo) > 0.08 ? 0.02 : 0.01, g = "";
    for (var q0 = Math.ceil(lo / step); q0 * step <= hi; q0++) { var q = Math.abs(q0) < 1e-9 ? 0 : q0 * step; g += '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + Y(q).toFixed(1) + '" y2="' + Y(q).toFixed(1) + '" stroke="' + (Math.abs(q) < 1e-9 ? "rgba(255,255,255,.25)" : "rgba(255,255,255,.06)") + '"/><text x="' + (pl - 6) + '" y="' + (Y(q) + 3).toFixed(1) + '" text-anchor="end" class="ksvt">' + (q > 0 ? "+" : "") + fmt(q * 100, step < 0.02 ? 0 : 0) + " %</text>"; }
    var mx = SD_CUM.map(function (c, m) { return '<text x="' + X(c + 14).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle" class="ksvt">' + MOIS[m].replace(".", "") + "</text>"; }).join("");
    var la = C.avg[364] !== null ? C.avg[364] : 0, lc = C.cur ? C.cur[Math.min(C.td, 364)] : null;
    var tags = '<rect x="' + (W - pr + 6) + '" y="' + (Y(la) - 10).toFixed(1) + '" width="60" height="20" rx="6" fill="#f6f1e6"/><text x="' + (W - pr + 36) + '" y="' + (Y(la) + 4).toFixed(1) + '" text-anchor="middle" class="kgt">' + sdP(la, 1) + "</text>" +
      (lc !== null && lc !== undefined ? '<rect x="' + (X(C.td) + 6).toFixed(1) + '" y="' + (Y(lc) - 10).toFixed(1) + '" width="64" height="20" rx="6" fill="#f2b01e"/><text x="' + (X(C.td) + 38).toFixed(1) + '" y="' + (Y(lc) + 4).toFixed(1) + '" text-anchor="middle" class="kgt">' + new Date().getFullYear() + " " + sdP(lc, 1) + "</text>" : "");
    return '<svg class="sdsvg" id="sdSvg" viewBox="0 0 ' + W + " " + H + '" data-lo="' + lo + '" data-hi="' + hi + '">' + g + mx +
      '<rect id="sdWin" x="' + X(a).toFixed(1) + '" y="' + pt + '" width="' + Math.max(1, X(b) - X(a)).toFixed(1) + '" height="' + (H - pt - pb) + '" fill="rgba(242,176,30,.16)" stroke="rgba(242,176,30,.6)"/>' +
      '<line id="sdH0" x1="' + X(a).toFixed(1) + '" x2="' + X(a).toFixed(1) + '" y1="' + pt + '" y2="' + (H - pb) + '" stroke="#f2b01e" stroke-width="3"/><line id="sdH1" x1="' + X(b).toFixed(1) + '" x2="' + X(b).toFixed(1) + '" y1="' + pt + '" y2="' + (H - pb) + '" stroke="#f2b01e" stroke-width="3"/>' +
      '<text id="sdL0" x="' + X(a).toFixed(1) + '" y="12" text-anchor="middle" class="sdhl">' + sdLabel(a) + '</text><text id="sdL1" x="' + X(b).toFixed(1) + '" y="12" text-anchor="middle" class="sdhl">' + sdLabel(b) + "</text>" +
      '<line x1="' + X(C.td).toFixed(1) + '" x2="' + X(C.td).toFixed(1) + '" y1="' + pt + '" y2="' + (H - pb) + '" stroke="rgba(255,255,255,.35)" stroke-dasharray="3 4"/><text x="' + (X(C.td) - 4).toFixed(1) + '" y="' + (H - pb - 4) + '" text-anchor="end" class="ksvt">aujourd\'hui</text>' +
      '<path d="' + path(C.avg) + '" fill="none" stroke="#f6f1e6" stroke-width="2.4"/>' + (C.cur ? '<path d="' + path(C.cur) + '" fill="none" stroke="#f2b01e" stroke-width="1.8"/>' : "") + tags +
      '<line id="sdCx" x1="0" x2="0" y1="' + pt + '" y2="' + (H - pb) + '" stroke="rgba(255,255,255,.4)" style="display:none"/></svg><div class="sdtip" id="sdTip"></div>';
  }
  function sdYearBars(S, P) {
    if (!S) return "";
    var R = S.R.slice(), cyR = sdRet(P, P.cy, SD.w0, Math.min(SD.w1, sdToday())), W = SD.W, H = 220, pl = 44, pr = 10, pt = 14, pb = 30;
    if (cyR !== null && SD.w0 <= sdToday()) R.push([P.cy, cyR, 1]);
    var mx = Math.max.apply(null, R.map(function (x) { return Math.abs(x[1]); }).concat([0.001])), n = R.length, bw = (W - pl - pr) / n;
    var Y = function (v) { return pt + (1 - (v + mx) / (2 * mx)) * (H - pt - pb); };
    var bars = R.map(function (x, i) { var y0 = Y(0), y1 = Y(x[1]), c = x[2] ? "#f2b01e" : x[1] > 0 ? "#3ddc97" : "#ff5c4f";
      return '<rect x="' + (pl + i * bw + 1).toFixed(1) + '" y="' + Math.min(y0, y1).toFixed(1) + '" width="' + Math.max(1, bw - 2).toFixed(1) + '" height="' + Math.max(1, Math.abs(y1 - y0)).toFixed(1) + '" rx="2" fill="' + c + '"><title>' + x[0] + (x[2] ? " (en cours)" : "") + " : " + sdP(x[1]) + "</title></rect>" +
        (n <= 30 || i % Math.ceil(n / 25) === 0 ? '<text x="' + (pl + i * bw + bw / 2).toFixed(1) + '" y="' + (H - 10) + '" text-anchor="middle" class="ksvt">' + String(x[0]).slice(2) + "</text>" : ""); }).join("");
    var g = [-mx, -mx / 2, 0, mx / 2, mx].map(function (v) { return '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + Y(v).toFixed(1) + '" y2="' + Y(v).toFixed(1) + '" stroke="' + (v === 0 ? "rgba(255,255,255,.3)" : "rgba(255,255,255,.06)") + '"/><text x="' + (pl - 6) + '" y="' + (Y(v) + 3).toFixed(1) + '" text-anchor="end" class="ksvt">' + sdP(v, 1) + "</text>"; }).join("");
    var avgY = Y(S.mean);
    return '<svg class="sdsvg sdbars" viewBox="0 0 ' + W + " " + H + '">' + g + bars + '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + avgY.toFixed(1) + '" y2="' + avgY.toFixed(1) + '" stroke="#f6f1e6" stroke-dasharray="5 4"/><text x="' + (W - pr - 4) + '" y="' + (avgY - 5).toFixed(1) + '" text-anchor="end" class="ksvt">moyenne ' + sdP(S.mean) + "</text></svg>" +
      '<p class="klegend"><span><i style="background:#3ddc97"></i>année en hausse</span><span><i style="background:#ff5c4f"></i>année en baisse</span><span><i style="background:#f2b01e"></i>' + P.cy + " (en cours)</span><span>Survolez une barre pour le chiffre.</span></p>";
  }
  function sdRing(h) { var r = 34, c = 2 * Math.PI * r, col = h >= 0.7 ? "#3ddc97" : h <= 0.3 ? "#ff5c4f" : "#f2b01e";
    return '<svg viewBox="0 0 90 90" class="sdring"><circle cx="45" cy="45" r="' + r + '" fill="none" stroke="#26231e" stroke-width="9"/><circle cx="45" cy="45" r="' + r + '" fill="none" stroke="' + col + '" stroke-width="9" stroke-linecap="round" stroke-dasharray="' + (c * h).toFixed(1) + " " + c.toFixed(1) + '" transform="rotate(-90 45 45)"/><text x="45" y="47" text-anchor="middle" class="sdrv">' + Math.round(h * 100) + '%</text><text x="45" y="61" text-anchor="middle" class="ksvt">réussite</text></svg>'; }
  function sdPreset(p) {
    var n = new Date(), td = sdToday(), m = n.getMonth();
    if (p === "mois") { SD.w0 = SD_CUM[m]; SD.w1 = m === 11 ? 364 : SD_CUM[m + 1] - 1; }
    else if (p === "next") { var m2 = (m + 1) % 12; SD.w0 = SD_CUM[m2]; SD.w1 = m2 === 11 ? 364 : SD_CUM[m2 + 1] - 1; }
    else if (p === "30") { SD.w0 = td; SD.w1 = Math.min(364, td + 29); }
    else if (p === "trim") { var q = Math.floor(m / 3); SD.w0 = SD_CUM[q * 3]; SD.w1 = q === 3 ? 364 : SD_CUM[q * 3 + 3] - 1; }
    else if (p === "fin") { SD.w0 = td; SD.w1 = 364; }
    else if (p === "an") { SD.w0 = 0; SD.w1 = 364; }
  }
  /* meilleures fenêtres : départ dans les H prochains jours, durée choisie, classées par taux de réussite puis par rendement moyen */
  function sdBest(Ps, dir, lr, hz) {
    var td = sdToday(), L = lr.split("-").map(Number), out = [];
    Ps.forEach(function (P) { var yrs = sdYears(P); if (yrs.length < 5) return;
      for (var s = td; s <= Math.min(364 - L[0], td + hz); s++) for (var l = L[0]; l <= L[1]; l += (L[1] - L[0] > 20 ? 2 : 1)) { var e = s + l - 1; if (e > 364) break;
        var up = 0, n = 0, sum = 0; for (var i = 0; i < yrs.length; i++) { var r = sdRet(P, yrs[i], s, e); if (r === null) continue; n++; sum += r; if (r > 0) up++; }
        if (n < 5) continue; var hit = dir > 0 ? up / n : (n - up) / n, mean = sum / n; if (mean * dir <= 0) continue;
        out.push({ k: P.j.k, n: P.j.n, s: s, e: e, hit: hit, mean: mean, yrs: n, up: dir > 0 ? up : n - up }); } });
    out.sort(function (p, q) { return q.hit - p.hit || Math.abs(q.mean) - Math.abs(p.mean); });
    var res = [], seen = {}; out.forEach(function (o) { var key = o.k + ":" + Math.round(o.s / 7); if (seen[key] || res.length >= 12) return; seen[key] = 1; res.push(o); });
    return res;
  }
  function sdBestHtml(list) {
    if (!list) return '<p class="hint">Calcul en cours…</p>';
    if (!list.length) return '<p class="hint">Aucune fenêtre nette trouvée avec ces réglages.</p>';
    return '<div class="tbl"><table class="gxt"><thead><tr><th>Marché</th><th>Fenêtre</th><th class="r">Durée</th><th class="r">Réussite</th><th class="r">Moyenne</th><th></th></tr></thead><tbody>' + list.map(function (o) {
      return "<tr><td>" + esc(o.n) + "</td><td>" + sdLabel(o.s) + " → " + sdLabel(o.e) + '</td><td class="r num">' + (o.e - o.s + 1) + ' j</td><td class="r num"><b>' + Math.round(o.hit * 100) + ' %</b> <small class="muted">' + o.up + "/" + o.yrs + '</small></td><td class="r num ' + sdCol(o.mean) + '">' + sdP(o.mean) + '</td><td><button type="button" class="kbtn" data-sdgo="' + o.k + "|" + o.s + "|" + o.e + '">Voir</button></td></tr>'; }).join("") + "</tbody></table></div>";
  }
  /* Période historique au choix : de telle année à telle année, et années à exclure (crises, années hors norme) */
  function sdPeriodHtml(P, yrs) {
    var f = P.full; if (!f.length) return "";
    var y0 = SD.y0 || f[Math.max(0, f.length - 20)], y1 = SD.y1 || f[f.length - 1], opt = function (cur) { return f.map(function (y) { return '<option value="' + y + '"' + (y === cur ? " selected" : "") + ">" + y + "</option>"; }).join(""); };
    var shown = SD.lb === "max" ? f : SD.lb === "perso" ? f.filter(function (y) { return y >= y0 && y <= y1; }) : f.slice(-SD.lb);
    return '<div class="sdper">' + (SD.lb === "perso" ? '<span class="sddates">de <select id="sdY0">' + opt(y0) + '</select> à <select id="sdY1">' + opt(y1) + "</select></span>" : "") +
      '<span class="sdexl">Années prises en compte (<b>' + yrs.length + "</b>) — touchez une année pour l'exclure ou la remettre :</span><div class=\"sdyrs\">" +
      shown.map(function (y) { var off = SD.ex.indexOf(y) >= 0; return '<button type="button" class="sdy' + (off ? " off" : "") + '" data-sdex="' + y + '" title="' + (off ? "exclue : toucher pour la remettre" : "toucher pour l'exclure") + '">' + y + "</button>"; }).join("") +
      (SD.ex.length ? '<button type="button" class="kbtn" data-sdexr="1">Tout remettre</button>' : "") + "</div></div>";
  }
  function snTabCurve() {
    var box = '<div id="sdBox"><section class="gxsec"><p class="hint">Chargement des clôtures quotidiennes…</p></section></div>';
    setTimeout(sdDraw, 0); return box;
  }
  function sdDraw() {
    var host = $("sdBox"); if (!host) return;
    sdIndex().then(function (I) { return sdLoad(I.a.some(function (x) { return x.k === SD.a; }) ? SD.a : (SD.a = I.a[0].k)).then(function (P) { return [I, P]; }); }).then(function (r) {
      var I = r[0], P = r[1], host2 = $("sdBox"); if (!host2) return; SD.W = Math.max(320, Math.round((host2.clientWidth || 940) - 42));
      if (SD.w0 === null) sdPreset("30");
      var yrs = sdYears(P), C = sdCurves(P, yrs), S = sdStats(P, SD.w0, SD.w1, yrs), td = C.td, nm = P.j.n;
      var cats = []; I.a.forEach(function (x) { if (cats.indexOf(x.cat) < 0) cats.push(x.cat); });
      var catSel = SD.cat || (I.a.filter(function (x) { return x.k === SD.a; })[0] || {}).cat || cats[0];
      var head = '<section class="gxsec"><div class="sdpick"><div class="seg">' + cats.map(function (c) { return '<button type="button" data-sdcat="' + esc(c) + '" aria-pressed="' + (c === catSel) + '">' + esc(c) + "</button>"; }).join("") + '</div><div class="sdassets">' +
        I.a.filter(function (x) { return x.cat === catSel; }).map(function (x) { return '<button type="button" class="kbtn" data-sda="' + x.k + '" aria-pressed="' + (x.k === SD.a) + '">' + esc(x.n) + "</button>"; }).join("") + "</div></div>";
      var ytd = C.cur ? C.cur[Math.min(td, 364)] : null, avgTd = C.avg[td], toEnd = null;
      var se = sdStats(P, Math.min(td + 1, 364), 364, yrs); if (se) toEnd = se.mean;
      head += '<div class="ksts">' + kTile(P.cy + " depuis le 1er janv.", sdP(ytd), "au " + shortD((P.j.asof || "")), sdCol(ytd)) + kTile("Moyenne saisonnière", sdP(avgTd), "même date, " + yrs.length + " ans", sdCol(avgTd)) +
        kTile("Écart à la moyenne", ytd === null || avgTd === null ? "–" : (ytd - avgTd > 0 ? "+" : "−") + fmt(Math.abs(ytd - avgTd) * 100, 2) + " pts", P.cy + " contre moyenne", ytd - avgTd > 0 ? "up" : "down") + kTile("D'ici au 31 déc.", sdP(toEnd), "moyenne historique", sdCol(toEnd)) + "</div></section>";
      var lbs = [[5, "5 ans"], [10, "10 ans"], [15, "15 ans"], [20, "20 ans"], [25, "25 ans"], ["max", "Max"], ["perso", "Choisir"]];
      var sent = S ? "Sur " + S.n + " ans, " + esc(nm) + " a <b>" + (S.up >= S.n / 2 ? "monté " + S.up : "baissé " + (S.n - S.up)) + " fois</b> entre le " + sdLabel(SD.w0) + " et le " + sdLabel(SD.w1) + ', avec <b class="' + sdCol(S.mean) + '">' + sdP(S.mean) + "</b> en moyenne (médiane " + sdP(S.med) + ")." : "Pas assez d'années pour cette fenêtre.";
      var cyR = sdRet(P, P.cy, SD.w0, Math.min(SD.w1, td));
      if (cyR !== null && SD.w0 <= td) sent += " En " + P.cy + " : <b class=\"" + sdCol(cyR) + "\">" + sdP(cyR) + "</b>" + (SD.w1 > td ? " depuis le début de la fenêtre (en cours)." : " sur la fenêtre.");
      var presets = [["mois", "Ce mois-ci"], ["next", "Mois prochain"], ["30", "30 prochains jours"], ["trim", "Trimestre en cours"], ["fin", "Fin d'année"], ["an", "Toute l'année"], ["reg", "La plus régulière"]];
      var y0 = new Date().getFullYear(), di = function (i) { var m = 11; while (m > 0 && SD_CUM[m] > i) m--; return y0 + "-" + String(m + 1).padStart(2, "0") + "-" + String(i - SD_CUM[m] + 1).padStart(2, "0"); };
      var main = '<section class="gxsec"><div class="sdhead"><h3>Courbe saisonnière · ' + esc(nm) + ' <small class="muted">' + (yrs[0] || "") + "–" + (yrs[yrs.length - 1] || "") + ", depuis le 1er janv.</small></h3>" + kSeg("data-sdlb", SD.lb, lbs) + "</div>" + sdPeriodHtml(P, yrs) + "<p>" + sent + "</p>" +
        '<div class="sdpre">' + presets.map(function (p) { return '<button type="button" class="kbtn" data-sdpre="' + p[0] + '">' + p[1] + "</button>"; }).join("") + '<span class="sddates">du <input type="date" id="sdD0" value="' + di(SD.w0) + '"> au <input type="date" id="sdD1" value="' + di(SD.w1) + '"></span></div>' +
        '<div class="sdwrap">' + sdChartSvg(C, SD.w0, SD.w1) + "</div>" +
        '<p class="klegend"><span><i style="background:#f6f1e6"></i>moyenne ' + yrs.length + ' ans</span><span><i style="background:#f2b01e"></i>' + P.cy + '</span><span><i style="background:rgba(242,176,30,.35)"></i>fenêtre étudiée</span><span>Glissez sur la courbe pour choisir une période, ou tirez les poignées orange.</span></p></section>';
      var st = S ? '<section class="gxsec"><div class="sdhead"><h3>Statistiques de la fenêtre <small class="muted">' + sdLabel(SD.w0) + " → " + sdLabel(SD.w1) + " · " + S.days + " jours</small></h3></div>" +
        '<div class="sdstat">' + sdRing(S.hit) + "<div><b>" + S.up + " hausses sur " + S.n + " années</b><br><small class=\"muted\">" + esc(nm) + ", du " + sdLabel(SD.w0) + " au " + sdLabel(SD.w1) + ", de " + S.R[0][0] + " à " + S.R[S.R.length - 1][0] + ".</small></div></div><div class=\"ksts\">" +
        kTile("Rendement moyen", sdP(S.mean), "", sdCol(S.mean)) + kTile("Rendement médian", sdP(S.med), "la moitié des années au-dessus", sdCol(S.med)) + kTile("Annualisé", sdP(S.ann), "si répété toute l'année", sdCol(S.ann)) + kTile("Écart-type", fmt(S.sd * 100, 2) + " %", "dispersion d'une année à l'autre") +
        kTile("Gains", S.up + " années", "gain moyen " + sdP(S.ag), "up") + kTile("Pertes", (S.n - S.up) + " années", "perte moyenne " + sdP(S.al), "down") + kTile("Meilleure année", sdP(S.best[1]), String(S.best[0]), "up") + kTile("Pire année", sdP(S.worst[1]), String(S.worst[0]), "down") +
        kTile("Rendement / risque", S.rr === null ? "–" : fmt(S.rr, 2), Math.abs(S.rr || 0) >= 0.5 ? "habitude assez régulière" : "habitude peu fiable") + "</div></section>" : "";
      var yb = S ? '<section class="gxsec"><h3>Rendement de la fenêtre, année par année <small class="muted">' + sdLabel(SD.w0) + " → " + sdLabel(SD.w1) + "</small></h3>" + sdYearBars(S, P) + "</section>" : "";
      var bf = SD.bf, bw = '<section class="gxsec"><div class="sdhead"><h3>Meilleures fenêtres à venir</h3></div><div class="sdpre">' + kSeg("data-sdbfa", bf.all, [[0, "Ce marché"], [1, "Tous les marchés"]]) + kSeg("data-sdbfd", bf.dir, [[1, "Hausse"], [-1, "Baisse"]]) +
        kSeg("data-sdbfl", bf.len, [["5-10", "5–10 j"], ["15-35", "15–35 j"], ["30-60", "30–60 j"]]) + kSeg("data-sdbfh", bf.hz, [[7, "dans 7 j"], [30, "dans 30 j"], [90, "dans 90 j"]]) + '</div><div id="sdBest"><p class="hint">Calcul en cours…</p></div><p class="hint">Fenêtres qui commencent dans la période choisie, classées par taux de réussite sur ' + (SD.lb === "max" ? "tout l'historique" : SD.lb === "perso" ? "la période choisie" : SD.lb + " ans") + (SD.ex.length ? " (" + SD.ex.length + " année" + (SD.ex.length > 1 ? "s" : "") + " exclue" + (SD.ex.length > 1 ? "s" : "") + ")" : "") + " puis par rendement moyen. « Voir » les ouvre dans la courbe.</p></section>";
      host2.innerHTML = head + main + st + yb + bw + '<p class="gxfoot">Clôtures quotidiennes Yahoo relevées par le robot (' + esc(P.j.sym) + ", depuis " + P.j.t0.slice(0, 4) + ", dernière le " + shortD(P.j.asof) + "). Le 29 février compte comme le 28. Une saisonnalité décrit le passé ; ce n'est pas un conseil d'investissement.</p>";
      sdBind(C, P, yrs);
      setTimeout(function () { var go = function (Ps) { var el = $("sdBest"); if (el) el.innerHTML = sdBestHtml(sdBest(Ps, bf.dir, bf.len, bf.hz)); };
        if (bf.all) Promise.all(I.a.map(function (x) { return sdLoad(x.k).catch(function () { return null; }); })).then(function (L) { go(L.filter(Boolean)); }); else go([P]); }, 30);
    }).catch(function (e) { var h = $("sdBox"); if (h) h.innerHTML = '<section class="gxsec"><p class="hint">Clôtures quotidiennes pas encore publiées par le robot (' + esc(String(e && e.message || e)) + "). Elles arrivent au prochain passage ; les onglets « Ce mois-ci » et « Par actif » restent disponibles.</p></section>"; });
  }
  /* glisser sur la courbe : nouvelle fenêtre ; tirer une poignée : la déplacer ; survol : valeurs du jour */
  function sdBind(C, P, yrs) {
    var svg = $("sdSvg"), tip = $("sdTip"); if (!svg) return;
    var W = SD.W, pl = 44, pr = 70, idxOf = function (ev) { var r = svg.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width * W; return Math.max(0, Math.min(364, Math.round((x - pl) / (W - pl - pr) * 364))); };
    var Xp = function (i) { return pl + i / 364 * (W - pl - pr); }, mode = null, anchor = 0;
    var show = function (a, b) { var w = $("sdWin"), h0 = $("sdH0"), h1 = $("sdH1"), l0 = $("sdL0"), l1 = $("sdL1"); w.setAttribute("x", Xp(a)); w.setAttribute("width", Math.max(1, Xp(b) - Xp(a))); h0.setAttribute("x1", Xp(a)); h0.setAttribute("x2", Xp(a)); h1.setAttribute("x1", Xp(b)); h1.setAttribute("x2", Xp(b)); l0.setAttribute("x", Xp(a)); l0.textContent = sdLabel(a); l1.setAttribute("x", Xp(b)); l1.textContent = sdLabel(b); };
    svg.addEventListener("pointerdown", function (ev) { var i = idxOf(ev); ev.preventDefault(); svg.setPointerCapture(ev.pointerId);
      if (Math.abs(i - SD.w0) <= 4) { mode = "h0"; } else if (Math.abs(i - SD.w1) <= 4) { mode = "h1"; } else { mode = "new"; anchor = i; SD.w0 = i; SD.w1 = i; } show(SD.w0, SD.w1); });
    svg.addEventListener("pointermove", function (ev) { var i = idxOf(ev), cx = $("sdCx");
      if (mode) { if (mode === "h0") SD.w0 = Math.min(i, SD.w1 - 1); else if (mode === "h1") SD.w1 = Math.max(i, SD.w0 + 1); else { SD.w0 = Math.min(anchor, i); SD.w1 = Math.max(anchor, i); } show(SD.w0, SD.w1); }
      cx.style.display = ""; cx.setAttribute("x1", Xp(i)); cx.setAttribute("x2", Xp(i));
      var r = svg.getBoundingClientRect(); tip.style.display = "block"; tip.style.left = Math.min(r.width - 170, Math.max(0, ev.clientX - r.left + 12)) + "px";
      tip.innerHTML = "<em>" + sdLabel(i) + "</em><div>moyenne " + yrs.length + " ans <b>" + sdP(C.avg[i]) + "</b></div>" + (C.cur && C.cur[i] !== null ? "<div>" + P.cy + " <b>" + sdP(C.cur[i]) + "</b></div>" : ""); });
    svg.addEventListener("pointerleave", function () { tip.style.display = "none"; $("sdCx").style.display = "none"; });
    var end = function () { if (!mode) return; mode = null; if (SD.w1 - SD.w0 < 1) SD.w1 = Math.min(364, SD.w0 + 1); sdDraw(); };
    svg.addEventListener("pointerup", end); svg.addEventListener("pointercancel", end);
  }
  document.addEventListener("click", function (e) {
    var mo = e.target.closest && e.target.closest("[data-sdmo]"); if (mo) { e.preventDefault(); var mm = +mo.dataset.sdmo; SD.w0 = SD_CUM[mm]; SD.w1 = sdMonthEnd(mm); SN.tab = "courbe"; try { localStorage.setItem("mf-sn-tab2", SN.tab); } catch (x) { /* facultatif */ } snRender(); var bx = $("snx"); if (bx) bx.scrollIntoView({ block: "start" }); return; }
    var t = e.target.closest && e.target.closest("[data-sda],[data-sdcat],[data-sdlb],[data-sdpre],[data-sdgo],[data-sdbfa],[data-sdbfd],[data-sdbfl],[data-sdbfh],[data-sdex],[data-sdexr]"); if (!t) return; e.preventDefault(); var d = t.dataset;
    if (d.sdex) { var yy = +d.sdex, ix = SD.ex.indexOf(yy); if (ix >= 0) SD.ex.splice(ix, 1); else SD.ex.push(yy); sdSave(); sdRedraw(); return; }
    if (d.sdexr) { SD.ex = []; sdSave(); sdRedraw(); return; }
    if (d.sda) { SD.a = d.sda; SD.cat = ""; sdSave(); }
    else if (d.sdcat) SD.cat = d.sdcat;
    else if (d.sdlb) { SD.lb = d.sdlb === "max" || d.sdlb === "perso" ? d.sdlb : +d.sdlb; sdSave(); }
    else if (d.sdpre) { if (d.sdpre === "reg") { var P = SD.cache[SD.a]; if (P) { var b = sdBest([P], 1, "15-35", 60).concat(sdBest([P], -1, "15-35", 60)).sort(function (p, q) { return q.hit - p.hit; })[0]; if (b) { SD.w0 = b.s; SD.w1 = b.e; } } } else sdPreset(d.sdpre); }
    else if (d.sdgo) { var q = d.sdgo.split("|"); SD.a = q[0]; SD.w0 = +q[1]; SD.w1 = +q[2]; SD.cat = ""; sdSave(); var bx = $("sdBox"); if (bx) bx.scrollIntoView({ block: "start" }); }
    else if (d.sdbfa !== undefined) SD.bf.all = +d.sdbfa; else if (d.sdbfd !== undefined) SD.bf.dir = +d.sdbfd; else if (d.sdbfl) SD.bf.len = d.sdbfl; else if (d.sdbfh) SD.bf.hz = +d.sdbfh;
    sdRedraw();
  });
  document.addEventListener("change", function (e) { var t = e.target;
    if (t.id === "sdY0" || t.id === "sdY1") { var a0 = +$("sdY0").value, a1 = +$("sdY1").value; SD.y0 = Math.min(a0, a1); SD.y1 = Math.max(a0, a1); sdSave(); sdRedraw(); return; }
    if (t.id !== "sdD0" && t.id !== "sdD1") return; var v = t.value; if (!/^\d{4}-\d\d-\d\d$/.test(v)) return; var i = sdDoy(+v.slice(5, 7) - 1, +v.slice(8, 10));
    if (t.id === "sdD0") SD.w0 = Math.min(i, SD.w1 - 1); else SD.w1 = Math.max(i, SD.w0 + 1); sdDraw(); });
  /* ---------- « Par actif, année par année » (refait le 2 déc. 2026) : mêmes clôtures quotidiennes, même marché et même période
     que la courbe saisonnière ; l'année type mois par mois, le tableau année × mois, le détail de chaque mois. ---------- */
  function sdMonthEnd(m) { return m === 11 ? 364 : SD_CUM[m + 1] - 1; }
  function sdPickHtml(I) {
    var cats = []; I.a.forEach(function (x) { if (cats.indexOf(x.cat) < 0) cats.push(x.cat); });
    var catSel = SD.cat || (I.a.filter(function (x) { return x.k === SD.a; })[0] || {}).cat || cats[0];
    return '<div class="sdpick"><div class="seg">' + cats.map(function (c) { return '<button type="button" data-sdcat="' + esc(c) + '" aria-pressed="' + (c === catSel) + '">' + esc(c) + "</button>"; }).join("") + '</div><div class="sdassets">' +
      I.a.filter(function (x) { return x.cat === catSel; }).map(function (x) { return '<button type="button" class="kbtn" data-sda="' + x.k + '" aria-pressed="' + (x.k === SD.a) + '">' + esc(x.n) + "</button>"; }).join("") + "</div></div>";
  }
  function sdTabAsset() { setTimeout(sdDrawAsset, 0); return '<div id="sdBox2"><section class="gxsec"><p class="hint">Chargement des clôtures quotidiennes…</p></section></div>'; }
  function sdDrawAsset() {
    if (!$("sdBox2")) return;
    sdIndex().then(function (I) { return sdLoad(I.a.some(function (x) { return x.k === SD.a; }) ? SD.a : (SD.a = I.a[0].k)).then(function (P) { return [I, P]; }); }).then(function (r) {
      var I = r[0], P = r[1], host = $("sdBox2"); if (!host) return; SD.W = Math.max(320, Math.round((host.clientWidth || 940) - 42));
      var yrs = sdYears(P), nm = P.j.n, mo = new Date().getMonth(), td = sdToday();
      var M = MOISL.map(function (x, m) { return sdStats(P, SD_CUM[m], sdMonthEnd(m), yrs); });
      var cur = MOISL.map(function (x, m) { return SD_CUM[m] <= td ? sdRet(P, P.cy, SD_CUM[m], Math.min(sdMonthEnd(m), td)) : null; });
      var rd = function (S) { if (!S || S.n < 5) return { t: "trop peu d'années", c: "#8d877a", s: 0 }; var h = S.hit;
        return h >= 0.7 && S.med > 0 ? { t: "souvent en hausse", c: "#3ddc97", s: 2 } : h <= 0.3 && S.med < 0 ? { t: "souvent en baisse", c: "#ff5c4f", s: -2 } : h >= 0.6 && S.med > 0 ? { t: "plutôt en hausse", c: "#8fd9b6", s: 1 } : h <= 0.4 && S.med < 0 ? { t: "plutôt en baisse", c: "#f29a90", s: -1 } : { t: "pas de tendance nette", c: "#8d877a", s: 0 }; };
      /* l'année type en une phrase */
      var ups = [], dns = []; M.forEach(function (S, m) { var q = rd(S); if (q.s >= 1) ups.push([m, S]); if (q.s <= -1) dns.push([m, S]); });
      ups.sort(function (a, b) { return b[1].hit - a[1].hit; }); dns.sort(function (a, b) { return a[1].hit - b[1].hit; });
      var lst = function (L, up) { return L.slice(0, 3).map(function (x) { return "<b>" + MOISL[x[0]] + "</b> (" + (up ? x[1].up : x[1].n - x[1].up) + "/" + x[1].n + ")"; }).join(", "); };
      var ok = 0, tot = 0; cur.forEach(function (v, m) { var q = rd(M[m]); if (v === null || !q.s || m === mo) return; tot++; if ((v > 0) === (q.s > 0)) ok++; });
      var sent = "Sur " + yrs.length + " ans (" + (yrs[0] || "") + "–" + (yrs[yrs.length - 1] || "") + "), " + esc(nm) + " : " + (ups.length ? "mois favorables " + lst(ups, 1) : "aucun mois nettement favorable") + " ; " + (dns.length ? "mois défavorables " + lst(dns, 0) : "aucun mois nettement défavorable") + "." +
        (tot ? " En " + P.cy + ", l'habitude a été respectée <b>" + ok + " fois sur " + tot + "</b> (mois en cours exclu)." : "");
      /* 12 cartes : un mois chacune, on touche pour l'étudier dans la courbe */
      var cards = '<div class="sdmcards">' + M.map(function (S, m) { var q = rd(S);
        return '<button type="button" class="sdmc' + (m === mo ? " cur" : "") + '" data-sdmo="' + m + '" style="border-color:' + (q.s ? q.c : "#26231e") + '"><span class="sdmn">' + MOISL[m] + '</span><b class="num ' + sdCol(S && S.mean) + '">' + sdP(S && S.mean, 2) + '</b><span class="sdmh">' + (S ? S.up + "/" + S.n + " en hausse" : "–") + '</span><span class="sdmbar"><i style="width:' + (S ? Math.round(S.hit * 100) : 0) + '%"></i></span><small style="color:' + q.c + '">' + q.t + "</small>" +
          (cur[m] !== null ? '<small class="num ' + sdCol(cur[m]) + '">' + P.cy + " : " + sdP(cur[m], 1) + (m === mo ? " (en cours)" : "") + "</small>" : "") + "</button>"; }).join("") + "</div>";
      /* barres : moyenne (barre) et médiane (point) de chaque mois */
      var W = SD.W, H = 230, pl = 46, pr = 10, pt = 16, pb = 30, mx = Math.max.apply(null, M.map(function (S) { return S ? Math.max(Math.abs(S.mean), Math.abs(S.med)) : 0; }).concat([0.002]));
      var bw = (W - pl - pr) / 12, Y = function (v) { return pt + (1 - (v + mx) / (2 * mx)) * (H - pt - pb); };
      var bars = M.map(function (S, m) { if (!S) return ""; var x = pl + m * bw, y0 = Y(0), y1 = Y(S.mean);
        return (m === mo ? '<rect x="' + x.toFixed(1) + '" y="' + pt + '" width="' + bw.toFixed(1) + '" height="' + (H - pt - pb) + '" fill="rgba(242,176,30,.07)"/>' : "") +
          '<rect x="' + (x + bw * 0.18).toFixed(1) + '" y="' + Math.min(y0, y1).toFixed(1) + '" width="' + (bw * 0.64).toFixed(1) + '" height="' + Math.max(1, Math.abs(y1 - y0)).toFixed(1) + '" rx="3" fill="' + (S.mean >= 0 ? "#3ddc97" : "#ff5c4f") + '" opacity=".85"><title>' + MOISL[m] + " : moyenne " + sdP(S.mean) + ", médiane " + sdP(S.med) + ", " + S.up + "/" + S.n + " en hausse</title></rect>" +
          '<circle cx="' + (x + bw / 2).toFixed(1) + '" cy="' + Y(S.med).toFixed(1) + '" r="4" fill="#f6f1e6" stroke="#0b0a09" stroke-width="2"/>' +
          '<text x="' + (x + bw / 2).toFixed(1) + '" y="' + (H - 16) + '" text-anchor="middle" class="ksvt"' + (m === mo ? ' fill="#f2b01e"' : "") + ">" + MOIS[m].replace(".", "") + '</text><text x="' + (x + bw / 2).toFixed(1) + '" y="' + (H - 4) + '" text-anchor="middle" class="ksvt">' + S.up + "/" + S.n + "</text>"; }).join("");
      var gl = [-mx, -mx / 2, 0, mx / 2, mx].map(function (v) { return '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + Y(v).toFixed(1) + '" y2="' + Y(v).toFixed(1) + '" stroke="' + (v === 0 ? "rgba(255,255,255,.3)" : "rgba(255,255,255,.06)") + '"/><text x="' + (pl - 6) + '" y="' + (Y(v) + 3).toFixed(1) + '" text-anchor="end" class="ksvt">' + sdP(v, 1) + "</text>"; }).join("");
      var chart = '<svg class="sdsvg sdbars" viewBox="0 0 ' + W + " " + H + '">' + gl + bars + "</svg>" + '<p class="klegend"><span><i style="background:#3ddc97"></i>moyenne positive</span><span><i style="background:#ff5c4f"></i>moyenne négative</span><span><i style="background:#f6f1e6;border-radius:50%"></i>médiane (la moitié des années au-dessus)</span><span>sous chaque mois : années en hausse / années</span></p>';
      /* tableau année × mois */
      var rows = yrs.slice().reverse(); if (P.Y[P.cy]) rows.unshift(P.cy);
      var cell = function (y, m) { if (y === P.cy && SD_CUM[m] > td) return null; return sdRet(P, y, SD_CUM[m], y === P.cy ? Math.min(sdMonthEnd(m), td) : sdMonthEnd(m)); };
      var all = []; rows.forEach(function (y) { for (var m = 0; m < 12; m++) { var v = cell(y, m); if (v !== null) all.push(Math.abs(v)); } }); all.sort(function (a, b) { return a - b; }); var hm = all.length ? all[Math.floor(all.length * 0.9)] : 0.01;
      var col = function (v) { if (v === null) return "transparent"; var a = Math.min(1, Math.abs(v) / hm); return (v >= 0 ? "rgba(61,220,151," : "rgba(255,92,79,") + (0.1 + 0.62 * a).toFixed(2) + ")"; };
      var heat = '<div class="tbl"><table class="gxt snheat sdheat"><thead><tr><th>Année</th>' + MOIS.map(function (x, m) { return '<th class="r' + (m === mo ? " cur" : "") + '">' + x.replace(".", "") + "</th>"; }).join("") + '<th class="r">Année</th></tr></thead><tbody>' +
        rows.map(function (y) { var yr = y === P.cy ? sdRet(P, y, 0, td) : sdRet(P, y, 0, 364), off = SD.ex.indexOf(y) >= 0;
          return "<tr" + (y === P.cy ? ' class="snnow"' : "") + "><td>" + y + (y === P.cy ? " <small>en cours</small>" : "") + "</td>" + MOISL.map(function (x, m) { var v = cell(y, m); return '<td class="r num" style="background:' + col(v) + '" title="' + MOISL[m] + " " + y + (v === null ? "" : " : " + sdP(v)) + '">' + (v === null ? "" : fmt(v * 100, 1)) + "</td>"; }).join("") + '<td class="r num ' + sdCol(yr) + '"><b>' + sdP(yr, 1) + "</b></td></tr>"; }).join("") +
        '<tr class="sdavg"><td>Moyenne</td>' + M.map(function (S) { return '<td class="r num ' + sdCol(S && S.mean) + '">' + (S ? fmt(S.mean * 100, 1) : "") + "</td>"; }).join("") + '<td class="r num">' + sdP((sdStats(P, 0, 364, yrs) || {}).mean, 1) + '</td></tr><tr class="sdavg"><td>En hausse</td>' + M.map(function (S) { return '<td class="r num">' + (S ? Math.round(S.hit * 100) + "%" : "") + "</td>"; }).join("") + "<td></td></tr></tbody></table></div>";
      host.innerHTML = '<section class="gxsec">' + sdPickHtml(I) + '<div class="sdhead"><h3>' + esc(nm) + " : l'année type, mois par mois</h3>" + kSeg("data-sdlb", SD.lb, [[5, "5 ans"], [10, "10 ans"], [15, "15 ans"], [20, "20 ans"], [25, "25 ans"], ["max", "Max"], ["perso", "Choisir"]]) + "</div>" + sdPeriodHtml(P, yrs) + "<p>" + sent + "</p>" + cards + '<p class="hint">Touchez un mois pour l\'étudier jour par jour dans la courbe saisonnière (statistiques, année par année).</p></section>' +
        '<section class="gxsec"><h3>Moyenne et médiane de chaque mois</h3>' + chart + "</section>" +
        '<section class="gxsec"><h3>Année par année <small class="muted">variation de chaque mois en %</small></h3>' + heat + '<p class="hint">Vert : mois en hausse, rouge : en baisse ; plus la couleur est forte, plus le mouvement est grand. Dernière colonne : variation sur l\'année. Les deux dernières lignes résument la période choisie (années exclues non comptées). Survolez une case pour le détail.</p></section>' +
        '<p class="gxfoot">Variation d\'un mois = dernière clôture du mois contre dernière clôture du mois précédent. Clôtures quotidiennes Yahoo relevées par le robot (' + esc(P.j.sym) + ", depuis " + P.j.t0.slice(0, 4) + ", dernière le " + shortD(P.j.asof) + "). Ce n'est pas un conseil d'investissement.</p>";
    }).catch(function (e) { var h = $("sdBox2"); if (h) h.innerHTML = '<section class="gxsec"><p class="hint">Clôtures quotidiennes indisponibles (' + esc(String(e && e.message || e)) + ").</p></section>"; });
  }
  function sdRedraw() { sdDraw(); sdDrawAsset(); }
  function snTabMonth() {
    var mo = new Date().getMonth(), nx = (mo + 1) % 12, L = snList().map(function (a) { var s = snSer(a[0]), x = s.monthly[mo]; return { k: a[0], s: s, x: x, r: snRead(x), nr: snRead(s.monthly[nx]), bw: snBW(s, mo), cur: s.cur ? s.cur[mo] : null }; });
    L.sort(function (a, b) { return Math.abs(((b.x || {}).win || 50) - 50) - Math.abs(((a.x || {}).win || 50) - 50); });
    var strong = L.filter(function (z) { return Math.abs(z.r.s) === 2; });
    var sum = strong.length ? "En " + MOISL[mo] + ", " + strong.map(function (z) { return "<b>" + esc(snName(z.k)) + "</b> " + (z.r.s > 0 ? "a monté " + z.r.up : "a baissé " + (z.x.n - z.r.up)) + " années sur " + z.x.n; }).join(" ; ") + "." : "En " + MOISL[mo] + ", aucun des marchés suivis n'a d'habitude nette (au moins 7 années sur 10 dans le même sens) : le calendrier ne donne pas d'avantage ce mois-ci.";
    return '<section class="gxsec"><h3>' + MOISL[mo].replace(/^./, function (c) { return c.toUpperCase(); }) + " : ce que font les marchés d'habitude</h3><p>" + sum + "</p>" +
      '<div class="tbl"><table class="gxt"><thead><tr><th>Marché</th><th class="r">Variation moyenne</th><th class="r">Années en hausse</th><th>Lecture</th><th class="r">Meilleure année</th><th class="r">Pire année</th><th class="r">' + new Date().getFullYear() + ' (en cours)</th><th>Mois prochain</th></tr></thead><tbody>' +
      L.map(function (z) { var x = z.x || {};
        return '<tr><td><button type="button" class="gxlink" data-sna="' + z.k + '">' + esc(snName(z.k)) + '</button></td><td class="r num ' + (x.avg >= 0 ? "up" : "down") + '">' + snPct(x.avg) + '</td><td class="r num">' + (x.n ? z.r.up + " / " + x.n : "–") + '</td><td><span style="color:' + z.r.c + '">' + z.r.t + '</span></td><td class="r num">' + (z.bw ? '<span class="up">' + snPct(z.bw.best[1], 1) + '</span> <small class="muted">' + z.bw.best[0] + "</small>" : "–") + '</td><td class="r num">' + (z.bw ? '<span class="down">' + snPct(z.bw.worst[1], 1) + '</span> <small class="muted">' + z.bw.worst[0] + "</small>" : "–") + '</td><td class="r num ' + (z.cur > 0 ? "up" : z.cur < 0 ? "down" : "") + '">' + snPct(z.cur) + '</td><td><small style="color:' + z.nr.c + '">' + MOISL[nx] + " : " + z.nr.t + "</small></td></tr>"; }).join("") +
      '</tbody></table></div><p class="hint">« Souvent » = au moins 7 années sur 10 dans le même sens ; « plutôt » = 6 sur 10. La moyenne peut être tirée par une seule année extrême : regardez surtout le nombre d\'années en hausse. Touchez un marché pour son détail année par année.</p></section>';
  }
  function snTabLearn() {
    var best = null;
    snList().forEach(function (a) { var s = snSer(a[0]); s.monthly.forEach(function (x, i) { if (!x || x.n < 15) return; var r = snRead(x); if (!r.s) return; var d = Math.abs(x.win - 50); if (!best || d > best.d) best = { d: d, k: a[0], i: i, x: x, s: s, r: r }; }); });
    var ex = best ? '<div class="cxex"><b>L\'habitude la plus marquée dans les données</b><p>' + esc(snName(best.k)) + " en " + MOISL[best.i] + " : " + (best.r.s > 0 ? "en hausse " + best.r.up : "en baisse " + (best.x.n - best.r.up)) + " années sur " + best.x.n + ", variation moyenne " + snPct(best.x.avg) + ". Années à contre-courant : " +
      (snYears(best.s, best.i).filter(function (p) { return best.r.s > 0 ? p[1] < 0 : p[1] > 0; }).map(function (p) { return p[0] + " (" + snPct(p[1], 1) + ")"; }).join(", ") || "aucune") + '. <button type="button" class="gxlink" data-sna="' + best.k + '">voir le détail ›</button></p></div>' : "";
    return '<section class="gxsec"><h3>Comment ça se calcule</h3><p>Pour chaque année depuis ' + SEAS.years[0] + ", on prend la dernière clôture du mois et on la compare à celle du mois précédent. On obtient 20 variations pour janvier, 20 pour février, etc. On compte combien sont positives et on calcule leur moyenne.</p>" + ex + "</section>" +
      '<section class="gxsec"><h3>Comment s\'en servir</h3><ul class="gxlist"><li><b>Comme un vent de dos ou de face :</b> si votre analyse dit « acheter l\'or » et que le mois est souvent en hausse pour l\'or, le calendrier va dans votre sens ; sinon, soyez plus prudent.</li><li><b>Le nombre d\'années compte plus que la moyenne :</b> 16 années sur 20 en hausse, c\'est solide ; une moyenne de +2 % faite par une seule année à +15 % ne l\'est pas.</li><li><b>Les drivers passent avant :</b> une décision de la Fed ou une crise pèse bien plus qu\'une habitude de calendrier (onglet Drivers et devises).</li><li><b>Vérifiez l\'année en cours :</b> l\'onglet « Par actif » montre si les habitudes ont été respectées cette année.</li></ul></section>' +
      '<section class="gxsec"><h3>Les limites</h3><ul class="gxlist"><li>20 ans, c\'est seulement 20 exemples par mois : le hasard peut créer une fausse habitude.</li><li>Une habitude connue de tous peut disparaître : les marchés l\'anticipent.</li><li>Les paires viennent de la Fed (cours de midi à New York), l\'or et les indices de Yahoo : les chiffres peuvent différer un peu de ceux de votre courtier.</li></ul></section>';
  }
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-sntab],[data-sna]"); if (!t) return; e.preventDefault();
    if (t.dataset.sntab) SN.tab = t.dataset.sntab; else { SN.a = t.dataset.sna; SD.a = t.dataset.sna; SD.cat = ""; sdSave(); SN.tab = "actif"; try { localStorage.setItem("mf-sn-a", SN.a); } catch (x) { /* facultatif */ } }
    try { localStorage.setItem("mf-sn-tab2", SN.tab); } catch (x) { /* facultatif */ }
    snRender(); if (t.dataset.sna) { var b = $("snx"); if (b && b.scrollIntoView) b.scrollIntoView({ block: "start" }); }
  });
  document.addEventListener("change", function (e) { var t = e.target; if (t.dataset && t.dataset.snsel) { SN.a = t.value; try { localStorage.setItem("mf-sn-a", SN.a); } catch (x) { /* facultatif */ } snRender(); } });
  function isoWeek(d) { var t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())), dn = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - dn); var y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1)); return Math.ceil(((t - y0) / 864e5 + 1) / 7); }

  /* ---------- Données macro : onglet « Comparateur » (14 déc. 2026, demande de l'utilisateur) ----------
     2 à 4 séries (un indicateur d'un pays) côte à côte : courbes superposées (anaChart), tableau des derniers chiffres
     avec leur date et leur fraîcheur, écart entre deux séries. Données : historiques du robot (calendrier économique,
     ISM, BLS) et décisions de taux des banques centrales (BRI). L'écart à une date prend le dernier chiffre publié de
     chaque série à cette date : aucun chiffre n'est inventé. */
  var MCX = { tab: "globe", s: [["cpi", "USD"], ["cpi", "EUR"]], per: "2a", pair: "" };
  try { var mcxq = JSON.parse(localStorage.getItem("mf-mcx") || "{}"); ["tab", "s", "per", "pair"].forEach(function (k) { if (mcxq[k] !== undefined) MCX[k] = mcxq[k]; }); } catch (x) { /* facultatif */ }
  if (!Array.isArray(MCX.s)) MCX.s = [];
  var mcxKey = "", mcxAddK = MCX.s.length ? MCX.s[0][0] : "cpi", mcxAv = null, mcxAvKey = "";
  function mcxSave() { try { localStorage.setItem("mf-mcx", JSON.stringify(MCX)); } catch (x) { /* facultatif */ } }
  var MCX_PERS = [["1a", "1 an", 366], ["2a", "2 ans", 731], ["5a", "5 ans", 1827], ["10a", "10 ans", 3653], ["max", "Tout", 0]];
  var MCX_SH = { rate: "Taux directeur", cpi: "IPC", core: "Sous-jacente", pce: "PCE", pcec: "PCE sous-jacent", supercore: "Supercore", shelter: "Logement", ppi: "PPI", impp: "Prix import", mich1: "Michigan 1 an", mich5: "Michigan 5-10 ans",
    unemp: "Chômage", nfp: "NFP", wage: "Salaires", ahe: "AHE", eci: "ECI", jolts: "JOLTS", claims: "Inscriptions", gdpq: "PIB t/t", gdpy: "PIB a/a", pmim: "PMI manuf.", pmis: "PMI services", ismm: "ISM manuf.", isms: "ISM services", retail: "Ventes au détail", trade: "Balance comm.", conf: "Confiance" };
  var MCX_PAL2 = ["#f6f1e6", "#a3e635", "#22d3ee", "#f472b6"]; /* couleur d'une 2e série du même pays (la 1re garde la couleur du pays) */
  var MCX_DIFF = { pmim: 1, pmis: 1, ismm: 1, isms: 1 }; /* indices de diffusion (50 = stabilité) : comparables entre eux */
  var MCX_RET = { USD: "m", EUR: "m", GBP: "m", CAD: "m", JPY: "a", CHF: "a" }; /* ventes au détail : sur 1 mois ou sur 1 an selon le pays */
  var MCX_INF = { cpi: 1, core: 1, pce: 1, pcec: 1 };
  var MCX_PRE = [
    ["Inflation : États-Unis et zone euro", [["cpi", "USD"], ["cpi", "EUR"]]],
    ["Inflation et taux directeur (États-Unis)", [["cpi", "USD"], ["rate", "USD"]]],
    ["Taux directeurs : Fed, BCE, BoE, BoJ", [["rate", "USD"], ["rate", "EUR"], ["rate", "GBP"], ["rate", "JPY"]]],
    ["Inflation sous-jacente : 4 économies", [["core", "USD"], ["core", "EUR"], ["core", "GBP"], ["core", "JPY"]]],
    ["Chômage : 4 économies", [["unemp", "USD"], ["unemp", "EUR"], ["unemp", "GBP"], ["unemp", "CAD"]]],
    /* 14 déc. 2026 : les PMI S&P Global (US, zone euro, R.-U., Japon) sont sous licence, le calendrier n'en donne pas le chiffre :
       on compare les indices d'industrie réellement relevés (ISM, procure.ch, BusinessNZ), tous lus avec le repère 50 */
    ["Industrie : ISM (US), PMI Suisse et Nouvelle-Zélande", [["ismm", "USD"], ["pmim", "CHF"], ["pmim", "NZD"]]]
  ];
  function mcxDate(d) { return parseD(String(d).slice(0, 10)).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" }).replace(/^1 /, "1er "); }
  /* taux directeur : niveau d'avant la fenêtre BRI (d0), puis chaque décision ; Fed exprimée en haut de fourchette comme ailleurs sur le site */
  function mcxRate(c) {
    var P = AUTO && AUTO.policy && AUTO.policy[c]; if (!P || !P.d0 || P.d0.length < 2) return null;
    /* BRI donne le milieu de fourchette de la Fed depuis le 16 déc. 2008 (avant : un seul taux cible) */
    var d0 = String(P.d0[0]).slice(0, 10), add = function (d) { return c === "USD" && d >= "2008-12-16" ? 0.125 : 0; }, L = [];
    var put = function (d, v) { v = Math.round((v + add(d)) * 1000) / 1000; if (!L.length || (d > L[L.length - 1][0] && Math.abs(v - L[L.length - 1][1]) > 1e-9)) L.push([d, v]); };
    /* avant la fenêtre quotidienne : niveaux de fin de mois de la BRI (même règle que le graphique des cycles de taux), seulement quand le niveau change */
    (P.mlong || []).forEach(function (x) { var d = x[0] + "-28"; if (d < d0) put(d, x[1]); });
    put(d0, P.d0[1]);
    ((P.dall && P.dall.length ? P.dall : P.dec) || []).forEach(function (x) { put(String(x[0]).slice(0, 10), x[1]); });
    var m = MACRO.filter(function (y) { return y.c === c; })[0], pr = m ? policyRate(m) : null;
    if (pr && pr.auto && pr.since && String(pr.since).slice(0, 10) > L[L.length - 1][0] && Math.abs(pr.v - L[L.length - 1][1]) > 1e-9) L.push([String(pr.since).slice(0, 10), pr.v]);
    if (L.length < 2) return null;
    var rows = L.map(function (x) { return { d: x[0], a: Math.round(x[1] * 1000) / 1000, f: null, p: null }; }), st = anaStats(rows), nx = typeof bcNext === "function" ? bcNext(c) : null;
    return { k: "rate", c: c, l: "Taux directeur" + (c === "USD" ? " (haut de fourchette)" : ""), u: " %", dec: 2, rows: rows, st: st, step: true,
      src: "BRI : décisions depuis " + mcxDate(d0) + ((P.mlong || []).length ? ", niveaux de fin de mois avant" : "") + (pr && pr.auto ? " · relevé le " + mcxDate(pr.d) + " (" + pr.src + ")" : ""), asof: pr && pr.auto ? String(pr.d).slice(0, 10) : String(P.asof || "").slice(0, 10),
      next: nx ? nx.d : null };
  }
  function mcxSer(k, c) {
    if (k === "rate") return mcxRate(c);
    var G = cvkGet(k, c); if (!G || G.st.n < 2) return null;
    var mn = ANA[k].main, s = mn instanceof RegExp ? mn : mn[c], kind = typeof s === "string" ? s.split(":")[0] : "";
    var lt = G.rows.filter(function (e) { return e.a !== null && e.a !== undefined; }).slice(-1)[0];
    return { k: k, c: c, l: c === "USD" ? G.row.l : G.row.l.replace(/ \(US : [^)]*\)/, ""), u: G.u, dec: G.dec, rows: G.rows.filter(function (e) { return e.a !== null && e.a !== undefined; }), st: G.st, step: false,
      src: ({ iu: "BLS", ism: "ISM", fred: "FRED", hz: "Eurostat" }[kind] || "calendrier économique") + (lt && lt.t && !kind && (MCX_DIFF[k] || k === "conf" || k === "retail" || k === "wage") ? " (« " + lt.t + " »)" : "") + ", relevé par le robot", asof: G.st.last.d, next: G.st.next ? G.st.next.d : null };
  }
  /* indicateurs et pays qui ont au moins 2 chiffres relevés (calculé une fois par passage du robot) */
  function mcxAvail() {
    var key = String(AUTO && AUTO.generated); if (mcxAv && mcxAvKey === key) return mcxAv;
    var ks = ["rate"].concat(IND.filter(function (r) { return r.k && ANA[r.k]; }).map(function (r) { return r.k; })), out = [];
    ks.forEach(function (k) { var cs = IND_C.filter(function (c) { try { return !!mcxSer(k, c); } catch (e) { return false; } }); if (cs.length) out.push([k, cs]); });
    mcxAv = out; mcxAvKey = key; return out;
  }
  function mcxKL(k) { if (k === "rate") return "Taux directeur"; var r = cvkInd(k); return r ? r.l : k; }
  /* fraîcheur : âge du dernier chiffre comparé au rythme habituel de publication de la série */
  function mcxFresh(S) {
    var age = ageDays(S.asof);
    if (S.step) { var q = age <= 10 ? "ok" : age <= 45 ? "old" : "st"; return { st: q, t: "Taux relevé il y a " + age + " j (le taux ne change qu'aux décisions de la banque centrale)." }; }
    var R = S.rows, df = []; for (var i = 1; i < R.length; i++) df.push((Date.parse(R[i].d) - Date.parse(R[i - 1].d)) / 864e5);
    df.sort(function (a, b) { return a - b; }); var gp = df.length ? df[Math.floor(df.length / 2)] : 30;
    if (gp > 10 && gp < 25) gp = 30; /* estimation rapide puis définitive du même mois : rythme mensuel */
    gp = Math.max(7, Math.min(gp, 95));
    return { st: age <= gp * 1.5 + 7 ? "ok" : age <= gp * 3 + 7 ? "old" : "st", t: "Dernier chiffre publié il y a " + age + " j ; rythme habituel : environ tous les " + Math.round(gp) + " j." };
  }
  function mcxLim() { var p = MCX_PERS.filter(function (x) { return x[0] === MCX.per; })[0]; return p && p[2] ? new Date(Date.now() - p[2] * 864e5).toISOString().slice(0, 10) : ""; }
  function mcxPts(S, lim) {
    if (!S.step) return S.rows.filter(function (e) { return e.d >= lim; }).map(function (e) { return [e.d, e.a]; });
    var today = new Date().toISOString().slice(0, 10), pre = null, P = [], out = [];
    S.rows.forEach(function (e) { if (e.d < lim) pre = e; else P.push(e); });
    if (pre) P.unshift({ d: lim, a: pre.a });
    P.forEach(function (e, i) { if (i) out.push([new Date(Date.parse(e.d) - 864e5).toISOString().slice(0, 10), P[i - 1].a]); out.push([e.d, e.a]); });
    if (out.length) out.push([today, out[out.length - 1][1]]);
    return out;
  }
  /* valeur en vigueur à une date : dernier chiffre publié (un chiffre de calendrier n'est pas prolongé plus de 100 jours) */
  function mcxAt(S, d) {
    var v = null, ld = null; for (var i = 0; i < S.rows.length && S.rows[i].d <= d; i++) { v = S.rows[i].a; ld = S.rows[i].d; }
    if (v !== null && !S.step && (Date.parse(d) - Date.parse(ld)) / 864e5 > 100) return null;
    return v;
  }
  function mcxGap(A, B) {
    var ds = {}; A.rows.concat(B.rows).forEach(function (e) { ds[e.d] = 1; }); if (A.step || B.step) ds[new Date().toISOString().slice(0, 10)] = 1;
    return Object.keys(ds).sort().map(function (d) { var a = mcxAt(A, d), b = mcxAt(B, d); return a === null || b === null ? null : [d, Math.round((b - a) * 1000) / 1000]; }).filter(Boolean);
  }
  function mcxCmp(A, B) {
    if (A.u !== B.u) return false;
    if (A.k === B.k) { if (A.c === B.c) return false; if (A.k === "trade" || A.k === "conf") return false; return A.k !== "retail" || (!!MCX_RET[A.c] && MCX_RET[A.c] === MCX_RET[B.c]); }
    return A.u.indexOf("%") >= 0 ? A.k !== "retail" && B.k !== "retail" : !!(MCX_DIFF[A.k] && MCX_DIFF[B.k]);
  }
  function mcxGU(S) { return S.u.indexOf("%") >= 0 || !S.u ? " pt" : S.u; }
  /* noms courts (étiquettes en bout de courbe) : le pays si toutes les séries ont le même indicateur, l'indicateur si toutes sont du même pays */
  /* sur un écran étroit (téléphone), noms très courts pour que l'étiquette tienne en entier au bout de la courbe */
  var MCX_XS = { rate: "Taux", core: "S-jac.", pcec: "PCE s-j", supercore: "Superc.", shelter: "Logem.", mich1: "Mich. 1a", mich5: "Mich. 5a", impp: "Import", unemp: "Chôm.", wage: "Salaires", claims: "Inscr.",
    gdpq: "PIB t/t", gdpy: "PIB a/a", pmim: "PMI", pmis: "PMI serv.", ismm: "ISM", isms: "ISM serv.", retail: "Ventes", trade: "Balance", conf: "Conf." };
  function mcxNames(L) {
    var sameK = L.every(function (S) { return S.k === L[0].k; }), sameC = L.every(function (S) { return S.c === L[0].c; }), xs = (($("mcx") || {}).clientWidth || window.innerWidth) < 560;
    return L.map(function (S) { var sh = (xs && MCX_XS[S.k]) || MCX_SH[S.k] || S.k; return sameK ? S.c : sameC ? sh : S.c + " " + sh; });
  }
  function mcxCols(L) {
    var used = {}, out = [];
    L.forEach(function (S) { var c = ANA_COL[S.c]; if (used[c]) c = MCX_PAL2.filter(function (p) { return !used[p]; })[0] || "#8d877a"; used[c] = 1; out.push(c); });
    return out;
  }
  function mcxNum(S, v) { return v === null || v === undefined ? "–" : fmtN(v, S.dec) + S.u; }
  function mcxArrow(v, dec, u) { if (v === null || v === undefined) return "–"; var z = Math.abs(v) < Math.pow(10, -dec) / 2; return '<span class="num ' + (z ? "" : v > 0 ? "up" : "down") + '">' + (z ? "= 0" : (v > 0 ? "▲ +" : "▼ −") + fmtN(Math.abs(v), dec)) + (z ? "" : u) + "</span>"; }

  function mcxPick(av) {
    var cur = av.filter(function (x) { return x[0] === mcxAddK; })[0] || av[0]; if (!cur) return "";
    mcxAddK = cur[0];
    var have = {}; MCX.s.forEach(function (x) { have[x[0] + "|" + x[1]] = 1; });
    var cs = cur[1].filter(function (c) { return !have[cur[0] + "|" + c]; }), full = MCX.s.length >= 4;
    return '<div class="mcxrow mcxform"><select class="mcxsel" data-mcxk="1" aria-label="Indicateur">' + av.map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === cur[0] ? " selected" : "") + ">" + esc(mcxKL(x[0])) + "</option>"; }).join("") + "</select>" +
      '<select class="mcxsel" data-mcxc="1" aria-label="Pays"' + (cs.length ? "" : " disabled") + ">" + (cs.length ? cs.map(function (c) { return '<option value="' + c + '">' + esc(CVK_NAME[c]) + " (" + c + ")</option>"; }).join("") : "<option>déjà dans la liste</option>") + "</select>" +
      '<button type="button" class="mcxadd" data-mcxadd="1"' + (full || !cs.length ? " disabled" : "") + ">" + (full ? "4 séries au maximum" : "Ajouter") + "</button></div>";
  }
  function mcxHtml() {
    var av = mcxAvail(), lim = mcxLim(), L = [], miss = [];
    MCX.s.forEach(function (x) { var S = null; try { S = mcxSer(x[0], x[1]); } catch (e) { S = null; } if (S) L.push(S); else miss.push(x); });
    var N = mcxNames(L), C = mcxCols(L), sig = MCX.s.map(function (x) { return x.join("|"); }).join(",");
    var chips = L.map(function (S, i) { return '<span class="pzlab mcxs"><i style="background:' + C[i] + '"></i>' + esc(CVK_NAME[S.c]) + " · " + esc(MCX_SH[S.k] || S.l) + (i === 0 ? ' <small class="muted">référence</small>' : "") +
      '<button type="button" data-mcxdel="' + i + '" aria-label="Retirer ' + esc(CVK_NAME[S.c] + " " + (MCX_SH[S.k] || S.l)) + '">×</button></span>'; }).join("");
    var pre = MCX_PRE.map(function (p) { var ok = p[1].filter(function (x) { return av.some(function (a) { return a[0] === x[0] && a[1].indexOf(x[1]) >= 0; }); }); return ok.length >= 2 ? [p[0], ok] : null; }).filter(Boolean);
    var h = '<section class="gxsec"><h3>Comparateur d\'indicateurs</h3><p class="hint">Choisissez 2 à 4 séries (un indicateur d\'un pays) pour les voir côte à côte : courbes superposées, derniers chiffres avec leur date, et écart entre deux séries. La première série sert de référence.</p>' +
      '<div class="mcxrow">' + (chips || '<span class="muted">Aucune série choisie.</span>') + "</div>" + mcxPick(av) +
      (pre.length ? '<div class="mcxrow"><small class="muted">Comparaisons toutes prêtes :</small>' + pre.map(function (p, i) { return '<button type="button" class="pzchip" data-mcxpre="' + i + '" aria-pressed="' + (p[1].map(function (x) { return x.join("|"); }).join(",") === sig) + '">' + esc(p[0]) + "</button>"; }).join("") + "</div>" : "") +
      (miss.length ? '<p class="hint">Sans données relevées pour le moment : ' + miss.map(function (x) { return esc(CVK_NAME[x[1]] + " · " + (MCX_SH[x[0]] || x[0])); }).join(", ") + ".</p>" : "") + "</section>";
    if (L.length < 2) return h + '<section class="gxsec"><p class="pzempty">Ajoutez au moins 2 séries pour les comparer.</p></section>';
    var sameU = L.every(function (S) { return S.u === L[0].u; });
    h += '<section class="gxsec"><div class="mcxhd"><h3>Courbes superposées</h3>' + cvkSeg("data-mcxper", MCX.per, MCX_PERS) + "</div>" +
      '<p class="hint">Chaque point est un chiffre publié, placé à sa date de publication. Taux directeur : niveau en vigueur entre deux décisions. Survolez ou touchez la courbe pour lire les valeurs.' +
      (sameU ? "" : " <b>Attention :</b> unités différentes sur le même axe (" + L.map(function (S, i) { return N[i] + " en " + (S.u.trim() || "points d'indice"); }).join(", ") + ") : comparez surtout les tendances.") + "</p>" +
      '<div class="uchart" id="mcxch"></div></section>';
    /* tableau des derniers chiffres */
    h += '<section class="gxsec"><h3>Derniers chiffres</h3><p class="hint">Fraîcheur : « à jour » si le dernier chiffre est récent pour le rythme de la série, « en retard » si une publication attendue manque, « périmé » au-delà. Plus bas et plus haut : sur la période choisie.</p>' +
      '<div class="tbl"><table class="gxt mcxt"><thead><tr><th>Série</th><th class="r">Dernier chiffre</th><th>Publié le</th><th class="r">Précédent</th><th class="r">Variation</th><th class="r">Plus bas · plus haut</th><th>Prochain chiffre</th></tr></thead><tbody>' +
      L.map(function (S, i) {
        var st = S.st, F = mcxFresh(S), P = S.rows.filter(function (e) { return e.d >= lim; }), vs = P.map(function (e) { return e.a; });
        var lo = vs.length ? Math.min.apply(null, vs) : null, hi = vs.length ? Math.max.apply(null, vs) : null, dv = st.prev ? st.last.a - st.prev.a : null;
        return '<tr><td><span class="mcxdot" style="background:' + C[i] + '"></span><b>' + esc(CVK_NAME[S.c]) + "</b> · " + esc(S.l) + "<br><small>" + esc(S.src) + "</small></td>" +
          '<td class="r"><b class="num">' + mcxNum(S, st.last.a) + "</b></td>" +
          '<td class="num">' + (S.step ? "décision du " : "") + mcxDate(st.last.d) + " " + '<span class="badge ' + F.st + '" title="' + esc(F.t) + '">' + BL[F.st] + "</span></td>" +
          '<td class="r num">' + (st.prev ? mcxNum(S, st.prev.a) : "–") + "</td><td class=\"r\">" + mcxArrow(dv, S.dec, S.step ? " pt" : mcxGU(S)) + "</td>" +
          '<td class="r num">' + (lo === null ? "–" : mcxNum(S, lo) + " · " + mcxNum(S, hi)) + "</td>" +
          '<td class="num">' + (S.next ? (S.step ? "réunion du " : "") + mcxDate(S.next) : "–") + "</td></tr>";
      }).join("") + "</tbody></table></div></section>";
    /* écart entre deux séries */
    var pairs = []; L.forEach(function (A, i) { L.forEach(function (B, j) { if (j > i && mcxCmp(A, B)) pairs.push([i, j]); }); });
    if (!pairs.length) return h + '<section class="gxsec"><h3>Écart entre deux séries</h3><p class="hint">Pas d\'écart calculable : les séries choisies ne se mesurent pas dans la même unité (par exemple un pourcentage et un indice), ou ne sont pas comparables d\'un pays à l\'autre (balance commerciale en devise locale, indices de confiance).</p></section>';
    var pk = function (p) { return L[p[0]].k + "|" + L[p[0]].c + ">" + L[p[1]].k + "|" + L[p[1]].c; }, cur = pairs.filter(function (p) { return pk(p) === MCX.pair; })[0] || pairs[0];
    var gd = function (p) { return Math.min(2, Math.max(L[p[0]].dec, L[p[1]].dec)); };
    var seg = '<div class="seg gxtabs mcxpairs" role="group" aria-label="Paire de séries">' + pairs.map(function (p) {
      var G = mcxGap(L[p[0]], L[p[1]]), g = G.length ? G[G.length - 1][1] : null;
      return '<button type="button" data-mcxpair="' + esc(pk(p)) + '" aria-pressed="' + (p === cur) + '">' + esc(N[p[1]] + " − " + N[p[0]]) + (g === null ? "" : ' <b class="num">' + (g > 0 ? "+" : g < 0 ? "−" : "") + fmtN(Math.abs(g), gd(p)) + mcxGU(L[p[0]]) + "</b>") + "</button>"; }).join("") + "</div>";
    var A = L[cur[0]], B = L[cur[1]], G = mcxGap(A, B), dec = gd(cur), gu = mcxGU(A), la = "« " + CVK_NAME[A.c] + " · " + (MCX_SH[A.k] || A.l) + " »", lb = "« " + CVK_NAME[B.c] + " · " + (MCX_SH[B.k] || B.l) + " »", rd = "";
    if (G.length) {
      var last = G[G.length - 1], g = last[1], d6 = new Date(Date.parse(last[0]) - 182 * 864e5).toISOString().slice(0, 10), past = null;
      G.forEach(function (x) { if (x[0] <= d6) past = x[1]; });
      var tol = Math.pow(10, -dec) * 1.5, ab = function (v) { return fmtN(Math.abs(v), dec) + gu; };
      rd = "Au " + mcxDate(last[0]) + ", " + esc(lb) + (Math.abs(g) < tol / 3 ? " est au même niveau que " + esc(la) + "." : " est " + (g > 0 ? "au-dessus" : "en dessous") + " de " + esc(la) + " de <b class=\"num\">" + ab(g) + "</b>.");
      if (past !== null) rd += " Il y a 6 mois, l'écart était de <b class=\"num\">" + (past > 0 ? "+" : past < 0 ? "−" : "") + ab(past) + "</b> : " + (past * g < 0 ? "il a changé de sens." : Math.abs(g) - Math.abs(past) > tol ? "il se creuse." : Math.abs(past) - Math.abs(g) > tol ? "il se resserre." : "il est stable.");
      var ri = A.k === "rate" && MCX_INF[B.k] ? -1 : B.k === "rate" && MCX_INF[A.k] ? 1 : 0;
      if (ri && A.c === B.c) { var rr = g * ri; rd += " Taux directeur moins inflation = taux d'intérêt réel approximatif : <b class=\"num\">" + (rr > 0 ? "+" : rr < 0 ? "−" : "") + ab(rr) + "</b>. Positif : la politique monétaire freine l'économie ; négatif : elle la soutient."; }
      rd += " Lecture factuelle, ce n'est pas un conseil d'investissement.";
    }
    h += '<section class="gxsec"><h3>Écart entre deux séries</h3><p class="hint">Écart = deuxième série moins la première, en points (pt), calculé à chaque date avec le dernier chiffre publié de chacune. Choisissez la paire :</p>' + seg +
      (rd ? '<p class="mcxread">' + rd + "</p>" : "") + '<div class="uchart" id="mcxgap"></div></section>';
    return h;
  }
  function mcxDraw() {
    var lim = mcxLim(), L = [], cur = null;
    MCX.s.forEach(function (x) { var S = null; try { S = mcxSer(x[0], x[1]); } catch (e) { S = null; } if (S) L.push(S); });
    if (L.length < 2) return;
    var N = mcxNames(L), C = mcxCols(L), sameU = L.every(function (S) { return S.u === L[0].u; }), dec = Math.min(2, Math.max.apply(null, L.map(function (S) { return S.dec; })));
    anaChart($("mcxch"), L.map(function (S, i) { return { label: N[i], color: C[i], width: i ? 2 : 2.6, dots: !S.step, main: i === 0, pts: mcxPts(S, lim) }; }), { dec: dec, unit: sameU ? L[0].u : "", tags: true, h: 320 });
    var pairs = []; L.forEach(function (A, i) { L.forEach(function (B, j) { if (j > i && mcxCmp(A, B)) pairs.push([i, j]); }); });
    if (!pairs.length || !$("mcxgap")) return;
    cur = pairs.filter(function (p) { return L[p[0]].k + "|" + L[p[0]].c + ">" + L[p[1]].k + "|" + L[p[1]].c === MCX.pair; })[0] || pairs[0];
    var A = L[cur[0]], B = L[cur[1]], G = mcxGap(A, B).filter(function (x) { return x[0] >= lim; });
    anaChart($("mcxgap"), [{ label: N[cur[1]] + " − " + N[cur[0]], color: C[cur[1]], width: 2.4, dots: !A.step && !B.step, main: true, pts: G }],
      { dec: Math.min(2, Math.max(A.dec, B.dec)), unit: mcxGU(A), tags: true, h: 240, empty: "Pas assez de dates communes aux deux séries pour tracer l'écart." });
  }
  /* barre d'onglets en haut de la page Données macro : « Vue d'ensemble » (contenu habituel) ou « Comparateur » */
  function mcxEnsure() {
    var br = $("br-macro"); if (!br) return null;
    if (!$("mcx")) {
      var bar = document.createElement("div"); bar.className = "mcxbar wide"; bar.id = "mcxbar";
      bar.innerHTML = '<div class="seg gxtabs" role="group" aria-label="Onglets des données macro">' + [["globe", "Globe"], ["vue", "Vue d'ensemble"], ["pays", "Pays"], ["cmp", "Comparateur"], ["res", "Réserves et or"], ["qe", "QE / QT"], ["bud", "Budgets et dettes"]].map(function (t) { return '<button type="button" data-mcxtab="' + t[0] + '" aria-pressed="false">' + t[1] + "</button>"; }).join("") + "</div>";
      var head = br.querySelector(":scope > .bhead"); br.insertBefore(bar, head ? head.nextSibling : br.firstChild);
      var sec = document.createElement("section"); sec.className = "mcx wide"; sec.id = "mcx"; sec.setAttribute("aria-label", "Comparateur d'indicateurs");
      br.insertBefore(sec, bar.nextSibling);
      bar.addEventListener("click", function (e) { var b = e.target.closest && e.target.closest("[data-mcxtab]"); if (!b) return; MCX.tab = b.getAttribute("data-mcxtab"); mcxSave(); mcxRender(true); });
      sec.addEventListener("click", mcxClick); sec.addEventListener("change", mcxChange);
      var sec2 = document.createElement("section"); sec2.className = "mcx wide"; sec2.id = "mcx2"; sec2.setAttribute("aria-label", "Articles du dossier"); br.appendChild(sec2); sec2.addEventListener("click", mcxClick);
    }
    if (["globe", "vue", "pays", "cmp", "res", "qe", "bud"].indexOf(MCX.tab) < 0) MCX.tab = "globe";
    br.classList.toggle("mcxon", MCX.tab !== "vue"); br.classList.toggle("mcxbud", MCX.tab === "bud"); /* Budgets : le panneau détaillé « déficits » reste affiché */
    Array.prototype.forEach.call(document.querySelectorAll("#mcxbar [data-mcxtab]"), function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-mcxtab") === MCX.tab)); });
    return br;
  }
  function mcxRender(force) {
    if (!mcxEnsure() || MCX.tab === "vue") return;
    var box = $("mcx"), box2 = $("mcx2");
    if (!AUTO) { box.innerHTML = '<section class="gxsec"><p class="hint">Données du robot en attente.</p></section>'; return; }
    var key = AUTO.generated + "|" + JSON.stringify(MCX) + "|" + mcxAddK + "|" + JSON.stringify([DOS.bud, DOS.moreres, DOS.moreqe, DOS.morebud, !!DOS.ia]) + (typeof IAD !== "undefined" && IAD ? IAD.generated : "");
    if (!force && key === mcxKey && box.firstChild) return; mcxKey = key;
    var y = window.scrollY;
    try {
      if (MCX.tab === "globe") { if (box2) box2.innerHTML = ""; mgRender(); }
      else if (MCX.tab === "pays") { box.innerHTML = mpHtml(); if (box2) box2.innerHTML = ""; setTimeout(mpDraw, 20); }
      else if (MCX.tab === "cmp") { box.innerHTML = mcxHtml(); if (box2) box2.innerHTML = ""; mcxDraw(); }
      else { box.innerHTML = dosHtml(MCX.tab); if (box2) box2.innerHTML = dosArtHtml(MCX.tab); dosDraw(MCX.tab); }
    } catch (e) { box.innerHTML = '<section class="gxsec"><p class="hint">Onglet indisponible (' + esc(e && e.message) + ").</p></section>"; if (window.console) console.error("mcx", e); }
    if (Math.abs(window.scrollY - y) > 2) window.scrollTo(0, y);
  }
  function mcxClick(e) {
    var t = e.target.closest && e.target.closest("button"); if (!t || t.disabled) return;
    if (t.hasAttribute("data-dosbud")) { DOS.bud = t.getAttribute("data-dosbud"); mcxRender(true); return; }
    if (t.hasAttribute("data-dosmore")) { var dk = t.getAttribute("data-dosmore"); DOS["more" + dk] = !DOS["more" + dk]; mcxRender(true); return; }
    if (t.hasAttribute("data-mcxdel")) { MCX.s.splice(+t.getAttribute("data-mcxdel"), 1); }
    else if (t.hasAttribute("data-mcxadd")) { var sc = document.querySelector("#mcx [data-mcxc]"); if (!sc || !sc.value || MCX.s.length >= 4) return; MCX.s.push([mcxAddK, sc.value]); }
    else if (t.hasAttribute("data-mcxpre")) {
      var av = mcxAvail(), pre = MCX_PRE.map(function (p) { var ok = p[1].filter(function (x) { return av.some(function (a) { return a[0] === x[0] && a[1].indexOf(x[1]) >= 0; }); }); return ok.length >= 2 ? ok : null; }).filter(Boolean)[+t.getAttribute("data-mcxpre")];
      if (!pre) return; MCX.s = pre.map(function (x) { return x.slice(); }); MCX.pair = "";
    }
    else if (t.hasAttribute("data-mcxper")) MCX.per = t.getAttribute("data-mcxper");
    else if (t.hasAttribute("data-mcxpair")) MCX.pair = t.getAttribute("data-mcxpair");
    else return;
    mcxSave(); mcxRender(true);
  }
  /* ---------- Refonte « Trade Sider », étape 3 (19 déc. 2026) : onglet « Pays » de Données macro ----------
     Comme la page pays de Trade Sider : grand titre avec drapeau, sous-onglets (indicateurs principaux, prix, croissance, emploi),
     tuiles chiffrées avec mini-courbe (dernier chiffre, écart au précédent, date), grand graphique de l'indicateur choisi et
     « politique monétaire » (taux directeur contre inflation). Uniquement les séries déjà relevées par le robot (mcxSer). */
  var MP_PAYS = { USD: ["États-Unis", "Fed", "dollar américain"], EUR: ["Zone euro", "BCE", "euro"], GBP: ["Royaume-Uni", "Banque d'Angleterre", "livre sterling"], JPY: ["Japon", "Banque du Japon", "yen"],
    CHF: ["Suisse", "Banque nationale suisse", "franc suisse"], AUD: ["Australie", "Banque de réserve d'Australie", "dollar australien"], CAD: ["Canada", "Banque du Canada", "dollar canadien"], NZD: ["Nouvelle-Zélande", "Banque de réserve de Nouvelle-Zélande", "dollar néo-zélandais"] };
  var MP_GRP = [["main", "Indicateurs principaux", ["rate", "cpi", "core", "unemp", "gdpq", "gdpy", "ismm", "pmim", "retail", "trade"]],
    ["prix", "Prix", ["cpi", "core", "pce", "pcec", "supercore", "shelter", "ppi", "impp", "mich1", "mich5"]],
    ["croiss", "Croissance", ["gdpq", "gdpy", "ismm", "pmim", "isms", "pmis", "retail", "conf", "trade"]],
    ["emploi", "Emploi", ["unemp", "nfp", "wage", "ahe", "eci", "jolts", "claims"]]];
  if (!MCX.cc) MCX.cc = "USD"; if (!MCX.pg) MCX.pg = "main";
  function mpDir(k) { var r = IND.filter(function (x) { return x.k === k; })[0]; return k === "rate" ? 0 : r ? r.dir || 0 : 0; }
  function mpSpark(rows) {
    var P = rows.slice(-24).map(function (e) { return e.a; }).filter(function (v) { return typeof v === "number"; }); if (P.length < 2) return "";
    var mn = Math.min.apply(null, P), mx = Math.max.apply(null, P), w = 120, h = 30, sp = mx - mn || 1;
    var pts = P.map(function (v, i) { return (i * w / (P.length - 1)).toFixed(1) + "," + (h - 2 - (v - mn) / sp * (h - 4)).toFixed(1); }).join(" ");
    var up = P[P.length - 1] >= P[0];
    return '<svg class="mpspk" viewBox="0 0 ' + w + " " + h + '" preserveAspectRatio="none" aria-hidden="true"><polyline points="' + pts + '" fill="none" stroke="' + (up ? "#f2b01e" : "#8d877a") + '" stroke-width="1.6" vector-effect="non-scaling-stroke"/></svg>';
  }
  function mpTiles() {
    var g = MP_GRP.filter(function (x) { return x[0] === MCX.pg; })[0] || MP_GRP[0], out = [];
    g[2].forEach(function (k) { var S = null; try { S = mcxSer(k, MCX.cc); } catch (e) { S = null; } if (S && S.rows.length >= 2) out.push(S); });
    return out;
  }
  function mpHtml(bare) {
    var c = MCX.cc, P = MP_PAYS[c], T = mpTiles();
    if (!MCX.mk || !T.some(function (S) { return S.k === MCX.mk; })) MCX.mk = T.length ? T[0].k : "";
    var pick = '<div class="mpcc" role="group" aria-label="Pays">' + IND_C.map(function (x) { return '<button type="button" data-mpcc="' + x + '" aria-pressed="' + (x === c) + '">' + calFlag(x) + "<span>" + MP_PAYS[x][0] + "</span></button>"; }).join("") + "</div>";
    var head = '<div class="mphead"><span class="mpflag">' + calFlag(c) + '</span><div><small class="mpkick">Fiche pays · ' + c + '</small><h2 class="mptitle">' + P[0] + '</h2><p class="mpsub">' + P[2] + " · " + P[1] + "</p></div></div>";
    var tabs = '<div class="seg mptabs" role="group" aria-label="Thème">' + MP_GRP.map(function (g) { return '<button type="button" data-mppg="' + g[0] + '" aria-pressed="' + (MCX.pg === g[0]) + '">' + g[1] + "</button>"; }).join("") + "</div>";
    var tiles = T.length ? '<div class="mptiles">' + T.map(function (S) {
      var R = S.rows, l = R[R.length - 1], p = R[R.length - 2], ch = typeof l.a === "number" && typeof p.a === "number" ? l.a - p.a : null, dr = mpDir(S.k), good = ch === null || dr === 0 ? 0 : ch * dr;
      var fr = mcxFresh(S);
      return '<button type="button" class="mptile' + (MCX.mk === S.k ? " on" : "") + '" data-mpk="' + S.k + '"><span class="mpt-l">' + esc(MCX_SH[S.k] || S.l) + '</span><b class="num">' + mcxNum(S, l.a) + '</b><span class="mpt-ch num ' + (good > 0 ? "up" : good < 0 ? "down" : "") + '">' + (ch === null ? "–" : (ch > 0 ? "▲ " : ch < 0 ? "▼ " : "= ") + fmtN(Math.abs(ch), S.dec) + (S.k === "trade" ? "" : mcxGU(S))) + '</span>' + mpSpark(R) +
        '<small class="mpt-d"><i class="mfd ' + fr.st + '"></i>' + mcxDate(l.d) + "</small></button>";
    }).join("") + "</div>" : '<p class="hint">Aucun indicateur de ce thème n\'est relevé pour ce pays.</p>';
    var S0 = T.filter(function (S) { return S.k === MCX.mk; })[0];
    var big = S0 ? '<section class="gxsec"><h3>' + esc(S0.l) + " · " + P[0] + '</h3><p class="hint">Source : ' + esc(S0.src) + ". Dernier chiffre : " + mcxDate(S0.asof) + (S0.next ? " · prochain : " + mcxDate(S0.next) : "") + '.</p><div id="mpBig" class="mpbig"></div></section>' : "";
    var cpi = null, rate = null; try { cpi = mcxSer("cpi", c); rate = mcxSer("rate", c); } catch (e) { /* séries absentes */ }
    var mon = cpi && rate ? '<section class="gxsec"><h3>Politique monétaire · taux directeur contre inflation</h3><p class="hint">Quand le taux directeur est au-dessus de l\'inflation, la politique est restrictive (taux réel positif) ; en dessous, elle reste accommodante. Dernier écart : <b class="num">' +
      fmtN(rate.rows[rate.rows.length - 1].a - cpi.rows[cpi.rows.length - 1].a, 2) + ' pt</b>.</p><div id="mpMon" class="mpbig"></div></section>' : "";
    if (bare) return '<section class="gxsec mpbox">' + tabs + tiles + "</section>" + big + mon; /* 21 déc. 2026 : fiche du globe (sans choix du pays ni en-tête) */
    return '<section class="gxsec mpbox">' + pick + head + tabs + tiles + "</section>" + big + mon;
  }
  function mpDraw() {
    var c = MCX.cc, lim = new Date(Date.now() - 1827 * 864e5).toISOString().slice(0, 10);
    var S0 = null; try { S0 = mcxSer(MCX.mk, c); } catch (e) { S0 = null; }
    if (S0 && $("mpBig")) anaChart($("mpBig"), [{ label: MCX_SH[S0.k] || S0.l, color: ANA_COL[c] || "#f2b01e", width: 2, main: true, pts: mcxPts(S0, lim) }], { h: 300, dec: S0.dec, unit: S0.u, tags: true });
    var cpi = null, rate = null; try { cpi = mcxSer("cpi", c); rate = mcxSer("rate", c); } catch (e) { /* séries absentes */ }
    if (cpi && rate && $("mpMon")) anaChart($("mpMon"), [{ label: "Taux directeur", color: "#f2b01e", width: 2, main: true, pts: mcxPts(rate, lim) }, { label: "Inflation", color: "#e5586c", width: 1.6, pts: mcxPts(cpi, lim) }], { h: 280, dec: 2, unit: " %", tags: true });
  }
  /* 21 déc. 2026 : onglet « Globe » de la page Macro (façon Trade Sider) : globe réaliste (image NASA « Blue Marble », domaine public)
     qu'on tourne et zoome, survol d'une économie, liste des 8 économies à droite, et clic = fiche pays par-dessus le globe flouté.
     Dessin WebGL (carte graphique) : rien n'est calculé par le processeur quand le globe est immobile. */
  var MG_POS = { USD: [39, -98], EUR: [50, 9], GBP: [53.5, -2], JPY: [36.5, 138.5], CHF: [46.8, 8.2], AUD: [-25, 134], CAD: [57, -103], NZD: [-41.5, 173] };
  var MG = { lon: -0.7, lat: -0.38, z: 1, cc: "", typed: "", drag: null, auto: true, gl: null, raf: 0, last: 0, hov: "", anim: null };
  function mgRow(c) {
    var r = null, p = null; try { r = mcxSer("rate", c); } catch (e) { r = null; } try { p = mcxSer("cpi", c); } catch (e) { p = null; }
    var lr = r && r.rows.length ? r.rows[r.rows.length - 1] : null, lp = p && p.rows.length ? p.rows[p.rows.length - 1] : null;
    return { rate: lr ? lr.a : null, cpi: lp ? lp.a : null, rd: lr ? lr.d : "", pd: lp ? lp.d : "" };
  }
  function mgSide() {
    return '<aside class="mgside"><div class="mgsh"><b>Économies suivies</b><small>taux directeur · inflation</small></div><ul class="mglist">' + IND_C.map(function (c) {
      var R = mgRow(c), P = MP_PAYS[c];
      return '<li><button type="button" data-mgcc="' + c + '" class="' + (MG.cc === c ? "on" : "") + '">' + calFlag(c) + '<span class="mgn">' + esc(P[0]) + '<small>' + esc(P[1]) + '</small></span><span class="num mgr">' + (R.rate === null ? "–" : fmtN(R.rate, 2) + " %") + '</span><span class="num mgp">' + (R.cpi === null ? "–" : fmtN(R.cpi, 1) + " %") + "</span></button></li>";
    }).join("") + '</ul><p class="hint">Touchez une économie (ici ou sur le globe) pour ouvrir sa fiche. Faites glisser le globe pour le tourner ; molette ou deux doigts pour zoomer.</p></aside>';
  }
  function mgFileHtml() {
    var c = MG.cc; if (!c) return "";
    var P = MP_PAYS[c], R = mgRow(c), save = MCX.cc; MCX.cc = c;
    var parts = mpHtml(true); MCX.cc = save;
    var real = R.rate !== null && R.cpi !== null ? R.rate - R.cpi : null;
    var sum = '<div class="mgsum"><div class="mgbig"><small>' + esc(P[1]) + ' · taux directeur</small><b class="num">' + (R.rate === null ? "–" : fmtN(R.rate, 2)) + '<i>%</i></b><small>' + (R.rd ? mcxDate(R.rd) : "") + '</small></div>' +
      '<div class="mgbig"><small>Inflation (IPC sur un an)</small><b class="num">' + (R.cpi === null ? "–" : fmtN(R.cpi, 1)) + '<i>%</i></b><small>' + (R.pd ? mcxDate(R.pd) : "") + '</small></div>' +
      '<div class="mgbig"><small>Taux réel (taux − inflation)</small><b class="num ' + (real === null ? "" : real >= 0 ? "up" : "down") + '">' + (real === null ? "–" : (real > 0 ? "+" : "") + fmtN(real, 2)) + '<i>pt</i></b><small>' + (real === null ? "" : real >= 0 ? "politique restrictive" : "politique accommodante") + "</small></div></div>";
    var title = MG.typed === c ? esc(P[0].toUpperCase()) : "";
    return '<div class="mgfile" role="dialog" aria-label="Fiche ' + esc(P[0]) + '"><button type="button" class="mgx" data-mgclose="1" aria-label="Fermer la fiche">×</button>' +
      '<small class="mgkick">Fiche pays · ' + c + ' <i class="mgcur">▮</i></small><h2 class="mgtitle">' + calFlag(c) + '<span id="mgTitle">' + title + "</span></h2>" +
      '<div class="mgbody' + (MG.typed === c ? " on" : "") + '"><h3 class="mgsec">• Résumé</h3>' + sum + '<h3 class="mgsec">• Indicateurs</h3>' + parts + "</div></div>";
  }
  function mgHtml() {
    return '<section class="gxsec mgwrap' + (MG.cc ? " open" : "") + '" id="mgWrap"><div class="mgstage"><div class="mghalo"></div><canvas id="mgCv" aria-label="Globe : faites-le glisser pour le tourner"></canvas>' +
      '<div class="mgpins" id="mgPins">' + IND_C.map(function (c) { return '<button type="button" class="mgpin" data-mgcc="' + c + '" title="' + esc(MP_PAYS[c][0] + " · " + MP_PAYS[c][1]) + '"><i></i></button>'; }).join("") + "</div>" +
      '<div class="mgtip" id="mgTip" hidden></div><small class="mgcred">Image de la Terre : NASA, Blue Marble (domaine public)</small></div>' + mgSide() + '<div class="mgover" id="mgOver">' + mgFileHtml() + "</div></section>";
  }
  var MG_VS = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
  var MG_FS = "precision highp float;uniform sampler2D t;uniform vec2 res;uniform vec2 ctr;uniform float rad;uniform float lon;uniform float lat;uniform float has;" +
    "void main(){vec2 q=(gl_FragCoord.xy-ctr)/rad;float r2=dot(q,q);if(r2>1.){float g=smoothstep(1.16,1.,sqrt(r2));gl_FragColor=vec4(.95,.69,.12,1.)*g*g*.42;return;}" +
    "float z=sqrt(1.-r2);vec3 n=vec3(q.x,q.y,z);float cl=cos(lat),sl=sin(lat);vec3 a=vec3(n.x,n.y*cl-n.z*sl,n.y*sl+n.z*cl);float co=cos(lon),so=sin(lon);vec3 b=vec3(a.x*co+a.z*so,a.y,-a.x*so+a.z*co);" +
    "float la=asin(clamp(b.y,-1.,1.));float lo=atan(b.x,b.z);vec2 uv=vec2(lo/6.2831853+.5,.5-la/3.1415927);vec3 c=has>.5?texture2D(t,uv).rgb:vec3(.08,.07,.05);" +
    "c=mix(c,c*vec3(1.12,.98,.66),.38);float d=.42+.58*max(dot(n,normalize(vec3(-.35,.45,.85))),0.);c*=d;float rim=pow(1.-z,2.6);c+=vec3(.95,.69,.12)*rim*.55;gl_FragColor=vec4(c,1.);}";
  function mgGL(cv) {
    var gl = cv.getContext("webgl", { antialias: true, premultipliedAlpha: true, alpha: true }); if (!gl) return null;
    var sh = function (ty, src) { var s = gl.createShader(ty); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    var pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, MG_VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, MG_FS)); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
    gl.useProgram(pr);
    var bf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    var ap = gl.getAttribLocation(pr, "p"); gl.enableVertexAttribArray(ap); gl.vertexAttribPointer(ap, 2, gl.FLOAT, false, 0, 0);
    var U = {}; ["t", "res", "ctr", "rad", "lon", "lat", "has"].forEach(function (k) { U[k] = gl.getUniformLocation(pr, k); });
    var G = { gl: gl, U: U, has: 0, cv: cv };
    var img = new Image(); img.onload = function () {
      var tx = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tx); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      G.has = 1; mgKick();
    };
    img.src = "img/terre-nasa.jpg";
    return G;
  }
  function mgSize() {
    var cv = $("mgCv"); if (!cv) return null;
    var w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    return { w: w, h: h, dpr: dpr, r: Math.min(w, h) * 0.4 * MG.z };
  }
  /* projection d'un point (latitude, longitude) sur l'écran, même calcul que le dessin (inverse de la rotation du globe) */
  function mgProj(la, lo, S) {
    var L = la * Math.PI / 180, O = lo * Math.PI / 180, x = Math.cos(L) * Math.sin(O), y = Math.sin(L), z = Math.cos(L) * Math.cos(O);
    var co = Math.cos(MG.lon), so = Math.sin(MG.lon), ax = x * co - z * so, az = x * so + z * co;
    var cl = Math.cos(MG.lat), sl = Math.sin(MG.lat), ay = y * cl + az * sl, bz = -y * sl + az * cl;
    return { x: S.w / 2 + ax * S.r, y: S.h / 2 - ay * S.r, v: bz > 0.12 };
  }
  function mgDraw() {
    var G = MG.gl, S = mgSize(); if (!G || !S) return;
    var gl = G.gl; gl.viewport(0, 0, G.cv.width, G.cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(G.U.res, G.cv.width, G.cv.height); gl.uniform2f(G.U.ctr, G.cv.width / 2, G.cv.height / 2); gl.uniform1f(G.U.rad, S.r * S.dpr);
    gl.uniform1f(G.U.lon, MG.lon); gl.uniform1f(G.U.lat, MG.lat); gl.uniform1f(G.U.has, G.has); gl.uniform1i(G.U.t, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    var pins = document.querySelectorAll("#mgPins .mgpin");
    Array.prototype.forEach.call(pins, function (b) { var c = b.getAttribute("data-mgcc"), p = mgProj(MG_POS[c][0], MG_POS[c][1], S); b.style.transform = "translate(" + p.x.toFixed(1) + "px," + p.y.toFixed(1) + "px)"; b.classList.toggle("off", !p.v); b.classList.toggle("on", MG.hov === c || MG.cc === c); });
  }
  function mgLive() { var cv = $("mgCv"); return cv && cv.isConnected && curBr === "macro" && MCX.tab === "globe" && !document.hidden; }
  function mgLoop(t) {
    MG.raf = 0; if (!mgLive()) return;
    var dt = MG.last ? Math.min(t - MG.last, 80) : 16; MG.last = t;
    var move = false;
    if (MG.anim) { var A = MG.anim, k = Math.min((t - A.t0) / 650, 1), e = 1 - Math.pow(1 - k, 3); MG.lon = A.l0 + (A.l1 - A.l0) * e; MG.lat = A.a0 + (A.a1 - A.a0) * e; move = true; if (k >= 1) { MG.anim = null; if (A.then) A.then(); } }
    else if (MG.auto && !MG.drag && !MG.cc) { MG.lon += dt * 0.00009; move = true; }
    if (move || MG.dirty) { MG.dirty = false; mgDraw(); }
    if (move || MG.drag) MG.raf = requestAnimationFrame(mgLoop); else MG.last = 0;
  }
  function mgKick() { MG.dirty = true; if (!MG.raf && mgLive()) MG.raf = requestAnimationFrame(mgLoop); }
  function mgGoTo(c, then) {
    var p = MG_POS[c]; if (!p) return;
    var l1 = p[1] * Math.PI / 180, a1 = -p[0] * Math.PI / 180 * 0.85, l0 = MG.lon;
    while (l1 - l0 > Math.PI) l1 -= 2 * Math.PI; while (l1 - l0 < -Math.PI) l1 += 2 * Math.PI;
    MG.anim = { t0: performance.now(), l0: l0, l1: l1, a0: MG.lat, a1: a1, then: then }; MG.last = 0; mgKick();
  }
  function mgOpen(c) {
    if (MG.out) MG.out(true); /* fermeture en cours : terminée tout de suite */
    if (!MG.cc) MG.back = [MG.lon, MG.lat];
    MG.auto = false;
    mgGoTo(c, function () {
      MG.cc = c; MG.typed = ""; var w = $("mgWrap"), o = $("mgOver"); if (!w || !o) return;
      w.classList.add("open"); o.innerHTML = mgFileHtml(); mgMarkList(); mgKick();
      var name = MP_PAYS[c][0].toUpperCase(), i = 0, el = $("mgTitle");
      clearInterval(MG.tw); MG.tw = setInterval(function () { if (!el || !el.isConnected) { clearInterval(MG.tw); return; } i++; el.textContent = name.slice(0, i); if (i >= name.length) { clearInterval(MG.tw); MG.typed = c; var bd = o.querySelector(".mgbody"); if (bd) bd.classList.add("on"); mgDrawFile(); } }, 38);
      var wr = $("mgWrap"); if (wr && wr.getBoundingClientRect().top < 0) wr.scrollIntoView({ block: "start" });
    });
  }
  /* 21 déc. 2026 : fermeture = l'ouverture à l'envers (le contenu s'efface, le nom du pays se détape, le globe revient où il était) */
  function mgClose() {
    if (MG.out) return; clearInterval(MG.tw);
    var w = $("mgWrap"), o = $("mgOver"), el = $("mgTitle"), bd = o && o.querySelector(".mgbody");
    var fin = MG.out = function (vite) {
      MG.out = null; clearInterval(MG.tw); MG.cc = ""; MG.typed = ""; if (w) w.classList.remove("open"); if (o) { o.classList.remove("mgout"); o.innerHTML = ""; } mgMarkList();
      if (vite) return; var b = MG.back; MG.back = null; if (!b || !mgLive()) { MG.auto = true; mgKick(); return; }
      var l0 = MG.lon, l1 = b[0]; while (l1 - l0 > Math.PI) l1 -= 2 * Math.PI; while (l1 - l0 < -Math.PI) l1 += 2 * Math.PI;
      MG.anim = { t0: performance.now(), l0: l0, l1: l1, a0: MG.lat, a1: b[1], then: function () { MG.auto = true; } }; MG.last = 0; mgKick();
    };
    if (!el || (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches)) { fin(); return; }
    if (bd) bd.classList.remove("on"); var t = el.textContent, i = t.length, pas = Math.max(1, Math.ceil(i / 9));
    MG.tw = setInterval(function () { i -= pas; el.textContent = t.slice(0, Math.max(0, i)); if (i > 0) return; clearInterval(MG.tw); if (o) o.classList.add("mgout"); setTimeout(function () { if (MG.out === fin) fin(); }, 150); }, 28);
  }
  function mgMarkList() { Array.prototype.forEach.call(document.querySelectorAll(".mglist [data-mgcc]"), function (b) { b.classList.toggle("on", b.getAttribute("data-mgcc") === MG.cc); }); }
  function mgDrawFile() { if (!MG.cc || MG.typed !== MG.cc) return; var save = MCX.cc; MCX.cc = MG.cc; try { mpDraw(); } finally { MCX.cc = save; } }
  function mgHit(ev) {
    var cv = $("mgCv"), S = mgSize(); if (!cv || !S) return "";
    var r = cv.getBoundingClientRect(), z = parseFloat(document.documentElement.style.zoom) || 1, x = (ev.clientX - r.left) / z, y = (ev.clientY - r.top) / z, best = "", bd = 30;
    IND_C.forEach(function (c) { var p = mgProj(MG_POS[c][0], MG_POS[c][1], S); if (!p.v) return; var d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; best = c; } });
    return best;
  }
  function mgTip(c, ev) {
    var tp = $("mgTip"), st = document.querySelector(".mgstage"); if (!tp || !st) return;
    if (!c) { tp.hidden = true; return; }
    var r = st.getBoundingClientRect(), z = parseFloat(document.documentElement.style.zoom) || 1, R = mgRow(c);
    tp.innerHTML = "<b>" + esc(MP_PAYS[c][0].toUpperCase()) + "</b><small>" + esc(MP_PAYS[c][1]) + " · taux " + (R.rate === null ? "–" : fmtN(R.rate, 2) + " %") + "</small>";
    tp.hidden = false; tp.style.left = ((ev.clientX - r.left) / z + 14) + "px"; tp.style.top = ((ev.clientY - r.top) / z + 10) + "px";
  }
  function mgBind() {
    var cv = $("mgCv"); if (!cv || cv.__b) return; cv.__b = 1;
    var P = {};
    cv.addEventListener("pointerdown", function (e) { if (MG.cc) return; P[e.pointerId] = { x: e.clientX, y: e.clientY }; MG.drag = { x: e.clientX, y: e.clientY, moved: 0, d0: 0, z0: MG.z }; MG.anim = null; try { cv.setPointerCapture(e.pointerId); } catch (x) { /* facultatif */ } mgKick(); });
    cv.addEventListener("pointermove", function (e) {
      if (MG.cc) return;
      if (!MG.drag) { var h = mgHit(e); if (h !== MG.hov) { MG.hov = h; mgKick(); } cv.style.cursor = h ? "pointer" : "grab"; mgTip(h, e); return; }
      P[e.pointerId] = { x: e.clientX, y: e.clientY }; var ids = Object.keys(P);
      if (ids.length >= 2) { var a = P[ids[0]], b = P[ids[1]], d = Math.hypot(a.x - b.x, a.y - b.y); if (!MG.drag.d0) { MG.drag.d0 = d; MG.drag.z0 = MG.z; } MG.z = Math.max(0.8, Math.min(2.6, MG.drag.z0 * d / MG.drag.d0)); MG.drag.moved = 99; mgKick(); return; }
      var S = mgSize(), k = S ? 1 / S.r : 0.005, dx = e.clientX - MG.drag.x, dy = e.clientY - MG.drag.y;
      MG.drag.x = e.clientX; MG.drag.y = e.clientY; MG.drag.moved += Math.abs(dx) + Math.abs(dy);
      MG.lon -= dx * k; MG.lat = Math.max(-1.2, Math.min(1.2, MG.lat - dy * k)); MG.auto = false; mgTip("", e); mgKick();
    });
    var up = function (e) {
      delete P[e.pointerId]; if (!MG.drag) return; var moved = MG.drag.moved; if (Object.keys(P).length) return;
      MG.drag = null; if (moved < 6) { var h = mgHit(e); if (h) mgOpen(h); } mgKick();
    };
    cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
    cv.addEventListener("pointerleave", function () { if (!MG.drag) { MG.hov = ""; mgTip("", null); mgKick(); } });
    cv.addEventListener("wheel", function (e) { if (MG.cc) return; e.preventDefault(); MG.z = Math.max(0.8, Math.min(2.6, MG.z * Math.exp(-e.deltaY * 0.0012))); MG.auto = false; mgKick(); }, { passive: false });
  }
  function mgRender() {
    var box = $("mcx"); if (!box) return;
    if (!$("mgWrap")) { box.innerHTML = mgHtml(); MG.gl = mgGL($("mgCv")); if (!MG.gl) { var st = box.querySelector(".mgstage"); if (st) st.innerHTML = '<p class="hint">Le globe demande WebGL, indisponible sur cet appareil. Utilisez la liste des économies.</p>'; } mgBind(); }
    else { var sd = box.querySelector(".mgside"); if (sd) sd.outerHTML = mgSide(); var o = $("mgOver"); if (o) { o.innerHTML = mgFileHtml(); } }
    $("mgWrap").classList.toggle("open", !!MG.cc);
    if (MG.cc && MG.typed === MG.cc) setTimeout(mgDrawFile, 20);
    mgKick();
  }
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-mgcc],[data-mgclose]"); if (!t) return; e.preventDefault();
    if (t.dataset.mgclose) mgClose(); else mgOpen(t.getAttribute("data-mgcc"));
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && MG.cc && curBr === "macro") mgClose(); });
  document.addEventListener("visibilitychange", function () { if (!document.hidden) { MG.last = 0; mgKick(); } });
  window.addEventListener("resize", function () { if (mgLive()) mgKick(); });
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-mpcc],[data-mppg],[data-mpk],[data-tsreg]"); if (!t) return;
    if (t.dataset.tsreg) { MCX.tab = "pays"; MCX.cc = t.dataset.tsreg; mcxSave(); if (location.hash === "#/macro") mcxRender(true); return; } /* registre de la vue d'ensemble : fiche du pays */
    e.preventDefault();
    if (t.dataset.mpcc) { MCX.cc = t.dataset.mpcc; MCX.mk = ""; } else if (t.dataset.mppg) { MCX.pg = t.dataset.mppg; MCX.mk = ""; } else if (t.dataset.mpk) MCX.mk = t.dataset.mpk;
    mcxSave(); mcxRender(true);
  });
  function mcxChange(e) { var t = e.target; if (t && t.hasAttribute && t.hasAttribute("data-mcxk")) { mcxAddK = t.value; mcxRender(true); } }

  /* =====================================================================
     14 déc. 2026 (demande de l'utilisateur) : onglets « Réserves et or », « QE / QT » et « Budgets et dettes » de la page Données macro.
     Uniquement les chiffres du robot (FMI, Trésor américain, Banque mondiale, FRED, OCDE, Trésor US, ONS, Eurostat), chacun avec sa date
     et son état ; petite analyse IA (débriefing du matin : parties « reserves », « bilans », « budget ») ; articles dédiés (recherche du
     robot sur Bing Actualités + titres des fils du terminal qui parlent du sujet).
     ===================================================================== */
  var DOS = { ia: null, iaT: 0, bud: "debt" };
  var DOS_COL = ["#f2b01e", "#5aa9e6", "#ff5c4f", "#3ddc97", "#c77dff", "#ff9f43", "#8fd9b6", "#bdb6a6"];
  var DOS_TIC = { "Japan": "Japon", "United Kingdom": "Royaume-Uni", "China, Mainland": "Chine", "Belgium": "Belgique", "Cayman Islands": "Îles Caïmans", "Canada": "Canada", "Luxembourg": "Luxembourg",
    "Ireland": "Irlande", "France": "France", "Taiwan": "Taïwan", "Switzerland": "Suisse", "Singapore": "Singapour", "Hong Kong": "Hong Kong", "India": "Inde", "Norway": "Norvège", "Brazil": "Brésil",
    "Korea, South": "Corée du Sud", "Saudi Arabia": "Arabie saoudite", "Bermuda": "Bermudes", "United Arab Emirates": "Émirats arabes unis", "Germany": "Allemagne", "Israel": "Israël", "Mexico": "Mexique",
    "Thailand": "Thaïlande", "Philippines": "Philippines", "Australia": "Australie", "Netherlands": "Pays-Bas", "Sweden": "Suède", "Kuwait": "Koweït", "Poland": "Pologne", "Spain": "Espagne", "Italy": "Italie" };
  var DOS_CUST = { "Belgium": 1, "Luxembourg": 1, "Cayman Islands": 1, "Ireland": 1, "Bermuda": 1 };
  var DOS_ISO = { CHN: "Chine", JPN: "Japon", CHE: "Suisse", IND: "Inde", RUS: "Russie", SAU: "Arabie saoudite", HKG: "Hong Kong", KOR: "Corée du Sud", USA: "États-Unis", DEU: "Allemagne",
    SGP: "Singapour", BRA: "Brésil", ITA: "Italie", FRA: "France", THA: "Thaïlande", MEX: "Mexique", GBR: "Royaume-Uni", ISR: "Israël", CZE: "Tchéquie", POL: "Pologne", IDN: "Indonésie", TUR: "Turquie",
    CAN: "Canada", AUS: "Australie", NOR: "Norvège", EMU: "Zone euro", MYS: "Malaisie", PHL: "Philippines", VNM: "Viêt Nam", ARE: "Émirats arabes unis", KAZ: "Kazakhstan", DZA: "Algérie", ESP: "Espagne", NLD: "Pays-Bas" };
  var DOS_RX = {
    res: /gold reserve|foreign[- ]exchange reserve|\bfx reserve|forex reserve|foreign reserve|reserve currenc|de-?dollari|treasury holdings|holdings of (u\.?s\.? )?treasur|(central bank|pboc|people's bank|bank of \w+|\brbi\b|reserve bank|national bank).{0,80}\bgold\b|\bgold\b.{0,80}(central banks?|reserves)|réserves? (d'or|de change)/i,
    qe: /balance[- ]sheet|quantitative (tightening|easing)|\bQT\b|\bQE\b|bond[- ](buying|purchas\w*)|asset purchas\w*|bill purchas\w*|treasur\w* purchas\w*|JGB (buying|purchas\w*)|gilt sales|run-?off|reserve management|standing repo|reverse repo|bilan de la (Fed|BCE)|rachats? d'(actifs|obligations)/i,
    bud: /budget|deficit|fiscal|public debt|government debt|national debt|sovereign debt|debt ceiling|shutdown|treasury auction|bond auction|refunding|\bgilts?\b|\bOATs?\b|\bJGBs?\b|spending bill|funding bill|déficit|dette publique|loi de finances/i
  };
  var DOS_CTX = { qe: /\b(Fed|Federal Reserve|FOMC|ECB|BCE|BOJ|BoJ|Bank of Japan|BoE|Bank of England|SNB|BNS|RBA|RBNZ|Bank of Canada|PBOC|central banks?|banques? centrales?)\b/i };
  var DOS_NOT = { bud: /trade deficit|current account|déficit commercial|balance commerciale|price prediction|crypto|bitcoin/i, res: /price prediction|crypto|bitcoin/i, qe: /price prediction|crypto|bitcoin|altcoin/i };
  function dosSg(v, dec, unit, inv) { if (v === null || v === undefined || isNaN(v)) return "–"; var c = Math.abs(v) < Math.pow(10, -(dec || 0)) / 2 ? "" : (v > 0) !== !!inv ? "up" : "down"; return '<span class="num ' + c + '">' + (v > 0 ? "+" : v < 0 ? "−" : "") + fmtN(Math.abs(v), dec) + (unit || "") + "</span>"; }
  function dosSrc(id) { var s = srcOf(id); return s ? badge(s.ok ? "ok" : "old", s.ok ? "à jour" : "dernier relevé raté") : ""; }
  function dosMon(m) { return mcxDate(m + "-01").replace(/^1er /, "").replace(/^\d+ /, ""); }
  function dosT(m) { return m && /^\d{4}-\d{2}$/.test(m) ? new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7), 0)).toISOString().slice(0, 10) : m; } /* fin du mois : avoirs « en fin de mois » */
  function dosTv(v, dec, unit) { return v === null || v === undefined || isNaN(v) ? "–" : (v > 0 ? "+" : v < 0 ? "−" : "") + fmtN(Math.abs(v), dec) + (unit || ""); }
  function dosCl(v) { return v === null || v === undefined || isNaN(v) || Math.abs(v) < 0.05 ? "" : v > 0 ? "up" : "down"; }
  /* ---------- petite analyse IA : parties du débriefing du matin (scripts/ai_analyst.py) ---------- */
  function dosIA() {
    var j = (typeof IAD !== "undefined" && IAD && IAD.debrief) ? IAD : DOS.ia; if (j) return j;
    if (Date.now() - DOS.iaT < 120000) return null; DOS.iaT = Date.now();
    var urls = AUTO_URLS.map(function (u) { return u.replace("macro.json", "ai-analyst.json"); }), p = Promise.reject(new Error("start"));
    urls.forEach(function (u) { p = p.catch(function () { return getJson(u).then(function (x) { if (!x || !x.debrief) throw new Error("format"); return x; }); }); });
    p.then(function (x) { DOS.ia = x; if (curBr === "macro") mcxRender(true); }).catch(function () { DOS.ia = { none: 1 }; if (curBr === "macro") mcxRender(true); });
    return null;
  }
  function dosAI(id) {
    var j = dosIA(), D = j && j.debrief, s = D && (D.sections || []).filter(function (x) { return x.id === id; })[0], h = '<section class="gxsec dosia"><h3>Petite analyse IA</h3>';
    if (!j) return h + '<p class="hint">Chargement de l\'analyse IA…</p></section>';
    if (!s) return h + '<p class="hint">' + (j.none ? "Analyse IA indisponible pour le moment." : "L'analyste IA écrira cette partie à son prochain débriefing du matin (vers 6 h, heure de Kinshasa).") + " En attendant, la lecture ci-dessus est calculée directement à partir des chiffres.</p></section>";
    var txt = (s.resume || "") + " " + (s.points || []).join(" "), av = (D.a_verifier || []).filter(function (n) { return txt.indexOf(n) >= 0; }), age = ageDays(D.gen);
    return h + '<p class="dosmeta">Débriefing du ' + esc(kinTimeStr(D.gen)) + " " + badge(age <= 1 ? "ok" : "old", age <= 1 ? "du jour" : "ancien") + "</p><p>" + esc(s.resume || "") + "</p>" + iaUl(s.points) +
      (av.length ? '<div class="iawarn">Chiffres de l\'IA à vérifier (introuvables dans les données du terminal) : ' + av.map(esc).join(", ") + ".</div>" : "") + '<p class="hint">' + esc(j.disclaimer || "Analyse indicative générée par IA, pas un conseil financier.") + "</p></section>";
  }
  /* ---------- articles dédiés ---------- */
  function dosArts(k) {
    var lim = new Date(Date.now() - (k === "qe" ? 30 : 10) * 864e5).toISOString().slice(0, 16), seen = {}, L = [];
    var push = function (x) { if (!x || !x.l || !x.t || (x.ts || x.d || "") < lim.slice(0, (x.ts ? 16 : 10))) return; var n = String(x.t).toLowerCase().replace(/\W+/g, " ").trim().slice(0, 70); if (seen[x.l] || seen[n]) return; seen[x.l] = seen[n] = 1; L.push(x); };
    ((AUTO.dossiers || {})[k] || []).forEach(push);
    ["articles", "analyses", "flash"].forEach(function (f) { (AUTO[f] || []).forEach(function (x) { var t = (x.t || "") + " " + (x.x || ""); if (DOS_RX[k].test(x.t || "") && !DOS_NOT[k].test(x.t || "") && (!DOS_CTX[k] || DOS_CTX[k].test(t))) push(x); }); });
    L.sort(function (a, b) { return (flashTime(b) || 0) - (flashTime(a) || 0); });
    return L;
  }
  function dosArtHtml(k) {
    var L = dosArts(k), more = DOS["more" + k], N = more ? 40 : 12;
    var h = '<section class="gxsec dosart"><h3>Articles pour savoir ce qui se passe</h3><p class="hint">' + L.length + " titre" + (L.length > 1 ? "s" : "") + " des " + (k === "qe" ? 30 : 10) + " derniers jours : recherche dédiée du robot (Bing Actualités) " + dosSrc("dossier." + k) + " et fils d'actualité du terminal. Un clic ouvre l'article dans le lecteur.</p>";
    if (!L.length) return h + '<p class="hint">Aucun titre sur ce sujet pour l\'instant : le robot cherche toutes les heures.</p></section>';
    return h + '<ul class="nwlist">' + L.slice(0, N).map(function (x) { return nwItem(x, true); }).join("") + "</ul>" + (L.length > 12 ? '<button type="button" class="cvk-more" data-dosmore="' + k + '">' + (more ? "Moins d'articles" : "Voir les " + (Math.min(40, L.length) - 12) + " autres") + "</button>" : "") + "</section>";
  }
  /* ---------- onglet Réserves et or ---------- */
  function dosTic() {
    var T = AUTO.tic; if (!T || !T.c || !T.m) return null;
    var rows = Object.keys(T.c).filter(function (k) { return !/^(All Other|Grand Total|Of Which)/.test(k); }).map(function (k) { var v = T.c[k], n = v.length; return { k: k, n: DOS_TIC[k] || k, v: v[n - 1], d1: v[n - 2] !== null && v[n - 1] !== null ? v[n - 1] - v[n - 2] : null, d12: v[0] !== null && v[n - 1] !== null ? v[n - 1] - v[0] : null, h: v }; }).filter(function (r) { return r.v !== null; });
    rows.sort(function (a, b) { return b.v - a.v; });
    var ag = function (k) { var v = T.c[k]; if (!v) return null; var n = v.length; return { v: v[n - 1], d1: v[n - 1] - v[n - 2], d12: v[n - 1] - v[0] }; };
    return { rows: rows, m: T.m, off: ag("Of Which: Foreign Official"), tot: ag("Grand Total"), asof: T.asof };
  }
  /* Dette de l'État japonais : qui la détient (16 déc. 2026, demande de l'utilisateur). Robot : do_jgb (Banque du Japon + FMI). */
  var DOS_PCUST = { CYM: 1, JEY: 1, LUX: 1, IRL: 1, BMU: 1, GGY: 1, IMN: 1, VGB: 1, BHS: 1, CUW: 1 };
  function dosJgb() {
    var J = AUTO.jgb || {}, F = J.fof, P = J.pip, o = {};
    if (F && F.s && F.s["700"]) {
      var n = F.q.length, tot = F.s["700"][n - 1], k4 = n >= 5 ? n - 5 : 0, sum = 0;
      o.f = { asof: F.asof, from: F.q[k4], tot: tot, d4: tot - F.s["700"][k4], rows: Object.keys(F.n).filter(function (c) { return c !== "700" && F.s[c] && F.s[c][n - 1] !== null; }).map(function (c) {
        var v = F.s[c][n - 1], a = F.s[c][k4]; sum += v; return { c: c, n: F.n[c], v: v, sh: 100 * v / tot, d4: a === null ? null : v - a, dsh: a === null || !F.s["700"][k4] ? null : 100 * v / tot - 100 * a / F.s["700"][k4] };
      }) };
      o.f.rows.sort(function (a, b) { return b.v - a.v; });
      if (tot - sum > 0.5) o.f.rows.push({ c: "oth", n: "Autres (État, entreprises, divers)", v: tot - sum, sh: 100 * (tot - sum) / tot, d4: null, dsh: null });
      o.f.boj = o.f.rows.filter(function (r) { return r.c === "110"; })[0]; o.f.ext = o.f.rows.filter(function (r) { return r.c === "500"; })[0];
    }
    if (P && P.c && P.p) {
      var m = P.p.length, k2 = m >= 3 ? m - 3 : 0;
      o.p = { asof: P.asof, from: P.p[k2], world: P.c.G001 ? P.c.G001[m - 1] : null, cb: P.c.TX093 ? P.c.TX093[m - 1] : null, cbd: P.c.TX093 && P.c.TX093[k2] !== null ? P.c.TX093[m - 1] - P.c.TX093[k2] : null,
        rows: Object.keys(P.c).filter(function (c) { return c !== "G001" && c !== "TX093" && P.c[c][m - 1] !== null; }).map(function (c) {
          var v = P.c[c][m - 1], a = P.c[c][k2], g = P.g && P.g[c] ? P.g[c][m - 1] : null; return { c: c, n: (P.n && P.n[c]) || c, v: v, d: a === null ? null : v - a, g: g };
        }).sort(function (a, b) { return b.v - a.v; }) };
    }
    return o.f || o.p ? o : null;
  }
  function dosQ(q) { var x = String(q || "").split("-T"); return (["", "mars", "juin", "sept.", "déc."][+x[1]] || "") + " " + x[0]; }
  function dosSem(p) { var x = String(p || "").split("-S"); return x[1] === "1" ? "juin " + x[0] : "déc. " + x[0]; }
  function dosJgbHtml(o) {
    var h = "";
    if (o.f) {
      h += '<section class="gxsec"><h3>Yen : qui détient la dette de l\'État japonais</h3><p class="hint">Obligations de l\'État japonais (et du FILP), encours en billions de yens, fin ' + esc(dosQ(o.f.asof)) + ". Source : Banque du Japon, comptes financiers trimestriels (publiés environ 3 mois après) " + dosSrc("boj.fof.jgb") + "</p>" +
        '<div class="ksts">' + (o.f.boj ? kTile("Part de la Banque du Japon", fmtN(o.f.boj.sh, 1) + " %", dosTv(o.f.boj.dsh, 1, " pt") + " sur un an", "") : "") + (o.f.ext ? kTile("Part des étrangers", fmtN(o.f.ext.sh, 1) + " %", dosTv(o.f.ext.dsh, 1, " pt") + " sur un an", "") : "") + kTile("Encours total", fmtN(o.f.tot, 0) + " billions ¥", dosTv(o.f.d4, 0, " billions ¥") + " sur un an", "") + "</div>" +
        '<div class="tbl"><table class="gxt dost"><thead><tr><th>Détenteur</th><th class="r">Détenu</th><th class="r">Part</th><th class="r">Part, 1 an</th><th>Ce qu\'il fait</th></tr></thead><tbody>' +
        o.f.rows.map(function (r) {
          var act = r.dsh === null ? "" : r.dsh > 0.3 ? '<b class="up">augmente</b>' : r.dsh < -0.3 ? '<b class="down">réduit</b>' : '<span class="muted">stable</span>';
          return "<tr><td><b>" + esc(r.n) + '</b></td><td class="r num">' + fmtN(r.v, 1) + ' billions ¥</td><td class="r num">' + fmtN(r.sh, 1) + ' %</td><td class="r">' + dosSg(r.dsh, 1, " pt") + "</td><td>" + act + "</td></tr>";
        }).join("") + '</tbody></table></div><p class="hint"><b>En clair :</b> la Banque du Japon réduit ses achats (resserrement), les banques, les ménages et les étrangers doivent prendre le relais. Si les investisseurs japonais rapatrient leur argent pour acheter cette dette, le yen peut monter et les taux mondiaux aussi (1 billion de yens = 1 000 milliards de yens). Comparaison avec fin ' + esc(dosQ(o.f.from)) + ".</p></section>";
    }
    if (o.p) {
      h += '<section class="gxsec"><h3>Yen : quels pays détiennent de la dette japonaise</h3><p class="hint">Titres de dette japonais (État et entreprises) détenus par les investisseurs de chaque pays, milliards de dollars, fin ' + esc(dosSem(o.p.asof)) + ". Source : FMI, enquête PIP (chaque pays déclare deux fois par an, environ un an de retard) " + dosSrc("imf.pip.jpn") + "</p>" +
        '<div class="tbl"><table class="gxt dost"><thead><tr><th>Pays</th><th class="r">Détenu</th><th class="r">dont État japonais</th><th class="r">1 an</th><th>Ce qu\'il fait</th></tr></thead><tbody>' +
        o.p.rows.slice(0, 20).map(function (r, i) {
          var act = r.d === null ? "" : r.d > 0.05 * r.v ? '<b class="up">augmente</b>' : r.d < -0.05 * r.v ? '<b class="down">réduit</b>' : '<span class="muted">stable</span>';
          return "<tr><td>" + (i + 1) + ". <b>" + esc(r.n) + "</b>" + (DOS_PCUST[r.c] ? ' <small class="muted">place de garde</small>' : "") + '</td><td class="r num">' + fmtN(r.v, 1) + ' Md$</td><td class="r num">' + (r.g === null ? "–" : fmtN(r.g, 1) + " Md$") + '</td><td class="r">' + dosSg(r.d, 1, "") + "</td><td>" + act + "</td></tr>";
        }).join("") +
        (o.p.cb !== null ? '<tr class="dostot"><td><b>Banques centrales étrangères (réserves, Chine comprise) et organisations internationales</b></td><td class="r num">' + fmtN(o.p.cb, 1) + ' Md$</td><td class="r">–</td><td class="r">' + dosSg(o.p.cbd, 1, "") + "</td><td></td></tr>" : "") +
        (o.p.world !== null ? '<tr class="dostot"><td><b>Tous les étrangers déclarés</b></td><td class="r num">' + fmtN(o.p.world, 1) + ' Md$</td><td></td><td></td><td></td></tr>' : "") +
        '</tbody></table></div><p class="hint">Variation sur un an depuis fin ' + esc(dosSem(o.p.from)) + ". Les montants sont en dollars : une baisse du yen les fait baisser même sans vente. Les banques centrales ne donnent pas le détail par pays (la Chine n\'est donc pas visible à part). « Place de garde » : fonds enregistrés dans ce pays pour le compte d\'investisseurs du monde entier. « dont État japonais » : seulement pour les pays qui donnent ce détail.</p></section>";
    }
    return h;
  }
  function dosResHtml() {
    var G = typeof cbGold === "function" ? cbGold() : null, T = dosTic(), R = AUTO.reserves, h = "", rd = [];
    if (G) {
      var buy = G.rows.filter(function (r) { return r.d12 !== null && r.d12 > 0.5 && ageDays(r.m + "-01") <= 150; }).slice(0, 3), sell = G.rows.filter(function (r) { return r.d12 !== null && r.d12 < -0.5 && ageDays(r.m + "-01") <= 150; }).reverse().slice(0, 2);
      rd.push("<b>Or :</b> les " + G.n + " banques centrales qui déclarent au FMI ont " + (G.m12 >= 0 ? "acheté" : "vendu") + " au total <b>" + fmtN(Math.abs(G.m12), 0) + " t</b> net sur 12 mois (" + dosSg(G.m3, 0, " t") + " sur 3 mois, dernier mois connu : " + esc(dosMon(G.asof)) + ")." +
        (buy.length ? " Plus gros acheteurs : " + buy.map(function (r) { return esc(r.n) + " (" + dosSg(r.d12, 0, " t") + ")"; }).join(", ") + "." : "") + (sell.length ? " Vendeurs : " + sell.map(function (r) { return esc(r.n) + " (" + dosSg(r.d12, 0, " t") + ")"; }).join(", ") + "." : ""));
    }
    if (T && T.off) {
      var c3 = T.rows.slice(0, 3), up = T.rows.filter(function (r) { return r.d12 !== null && !DOS_CUST[r.k]; }).sort(function (a, b) { return b.d12 - a.d12; });
      rd.push("<b>Dollars :</b> fin " + esc(dosMon(T.asof)) + ", les banques centrales et États étrangers détenaient <b>" + fmtN(T.off.v, 0) + " Md$</b> de bons du Trésor américain (" + dosSg(T.off.d1, 0, " Md$") + " en un mois, " + dosSg(T.off.d12, 0, " Md$") + " en un an)." +
        " Plus gros détenteurs : " + c3.map(function (r) { return esc(r.n) + " " + fmtN(r.v, 0) + " Md$ (" + dosSg(r.d12, 0, "") + " sur un an)"; }).join(", ") + "." +
        (up.length > 1 ? " Hausse la plus forte sur un an : " + esc(up[0].n) + " (" + dosSg(up[0].d12, 0, " Md$") + ") ; baisse la plus forte : " + esc(up[up.length - 1].n) + " (" + dosSg(up[up.length - 1].d12, 0, " Md$") + ")." : ""));
    }
        var JG = dosJgb();
    if (JG && JG.f) rd.push("<b>Yen :</b> fin " + esc(dosQ(JG.f.asof)) + ", la Banque du Japon détenait <b>" + fmtN(JG.f.boj ? JG.f.boj.sh : 0, 1) + " %</b> de la dette de l'État japonais (" + dosTv(JG.f.boj ? JG.f.boj.dsh : null, 1, " pt") + " sur un an) et les étrangers " + fmtN(JG.f.ext ? JG.f.ext.sh : 0, 1) + " %." + (JG.p && JG.p.rows.length ? " Premier pays détenteur déclaré : " + esc(JG.p.rows[0].n) + " (" + fmtN(JG.p.rows[0].v, 0) + " Md$ de titres japonais, fin " + esc(dosSem(JG.p.asof)) + ")." : ""));
    h += '<section class="gxsec"><h3>Réserves des banques centrales : or et dollars</h3>' + (rd.length ? rd.map(function (x) { return "<p>" + x + "</p>"; }).join("") : '<p class="hint">Données du robot en attente.</p>') +
      '<p class="hint"><b>En clair :</b> quand les banques centrales achètent de l\'or et réduisent leurs bons du Trésor américain, elles diversifient leurs réserves hors du dollar : c\'est un soutien de fond pour l\'or. Ces chiffres arrivent avec 1 à 2 mois de retard : ils montrent une tendance, pas le mouvement du jour. Lecture calculée à partir des chiffres ci-dessous.</p>';
    var tl = "";
    if (G) tl += kTile("Or acheté net · 3 mois", dosTv(G.m3, 0, " t"), G.n + " pays (FMI)", dosCl(G.m3)) + kTile("Or acheté net · 12 mois", dosTv(G.m12, 0, " t"), "fin " + esc(dosMon(G.asof)), dosCl(G.m12));
    if (T && T.off) tl += kTile("Bons du Trésor US · officiels étrangers", fmtN(T.off.v, 0) + " Md$", "fin " + esc(dosMon(T.asof)), "") + kTile("Variation sur 1 an", dosTv(T.off.d12, 0, " Md$"), "depuis fin " + esc(dosMon(T.m[0])), dosCl(T.off.d12));
    h += (tl ? '<div class="ksts">' + tl + "</div>" : "") + "</section>";
    h += dosAI("reserves");
    if (G) {
      h += '<section class="gxsec"><h3>Or : qui achète, qui vend ?</h3><p class="hint">Variation de l\'or détenu depuis le début de la période (tonnes), pour les pays qui ont le plus bougé sur 12 mois. Source : FMI (chaque banque centrale déclare avec environ 2 mois de retard) ' + dosSrc("imf.cbgold") + '</p><div class="uchart" id="dosGold"></div>' +
        '<div class="tbl"><table class="gxt dost"><thead><tr><th>Pays</th><th class="r">Or détenu</th><th class="r">1 mois</th><th class="r">3 mois</th><th class="r">12 mois</th><th>Ce qu\'il fait</th><th>Dernier mois</th></tr></thead><tbody>' +
        G.rows.map(function (r) {
          var old = ageDays(r.m + "-01") > 150, act = old ? '<span class="muted">chiffre ancien</span>' : r.d3 !== null && r.d3 > 0.5 ? '<b class="up">achète</b>' : r.d3 !== null && r.d3 < -0.5 ? '<b class="down">vend</b>' : '<span class="muted">stable</span>';
          return "<tr><td><b>" + esc(r.n) + '</b></td><td class="r num">' + fmtN(r.t, 0) + ' t</td><td class="r">' + dosSg(r.d1, 1, "") + '</td><td class="r">' + dosSg(r.d3, 1, "") + '</td><td class="r">' + dosSg(r.d12, 1, "") + "</td><td>" + act + "</td><td>" + esc(dosMon(r.m)) + " " + badge(old ? "st" : ageDays(r.m + "-01") > 100 ? "old" : "ok") + "</td></tr>";
        }).join("") + "</tbody></table></div></section>";
    }
    if (T) {
      h += '<section class="gxsec"><h3>Dollars : les bons du Trésor américain détenus par chaque pays</h3><p class="hint">Avoirs en fin de mois (milliards de dollars). Source : Trésor américain, système TIC (publié vers le 15 de chaque mois, environ 6 semaines de retard) ' + dosSrc("ust.tic") + '</p><div class="uchart" id="dosTic"></div>' +
        '<div class="tbl"><table class="gxt dost"><thead><tr><th>Pays</th><th class="r">Détenu</th><th class="r">1 mois</th><th class="r">12 mois</th><th>Ce qu\'il fait</th></tr></thead><tbody>' +
        T.rows.map(function (r) {
          var act = r.d12 === null ? "" : r.d12 > 0.03 * r.v ? '<b class="up">augmente</b>' : r.d12 < -0.03 * r.v ? '<b class="down">réduit</b>' : '<span class="muted">stable</span>';
          return "<tr><td><b>" + esc(r.n) + "</b>" + (DOS_CUST[r.k] ? ' <small class="muted">place de garde</small>' : "") + '</td><td class="r num">' + fmtN(r.v, 0) + ' Md$</td><td class="r">' + dosSg(r.d1, 1, "") + '</td><td class="r">' + dosSg(r.d12, 1, "") + "</td><td>" + act + "</td></tr>";
        }).join("") +
        (T.off ? '<tr class="dostot"><td><b>Banques centrales et États étrangers</b></td><td class="r num">' + fmtN(T.off.v, 0) + ' Md$</td><td class="r">' + dosSg(T.off.d1, 1, "") + '</td><td class="r">' + dosSg(T.off.d12, 1, "") + "</td><td></td></tr>" : "") +
        (T.tot ? '<tr class="dostot"><td><b>Tous les étrangers</b></td><td class="r num">' + fmtN(T.tot.v, 0) + ' Md$</td><td class="r">' + dosSg(T.tot.d1, 1, "") + '</td><td class="r">' + dosSg(T.tot.d12, 1, "") + "</td><td></td></tr>" : "") +
        '</tbody></table></div><p class="hint">Fin ' + esc(dosMon(T.asof)) + ", variation sur 12 mois depuis fin " + esc(dosMon(T.m[0])) + ". « Place de garde » : titres conservés par des banques de ce pays pour le compte d'autres investisseurs ; le Trésor américain prévient lui-même que le vrai propriétaire n'est pas toujours connu.</p></section>";
    }
    if (JG) h += dosJgbHtml(JG);
    if (R) {
      var rows = Object.keys(R).filter(function (k) { return !AGG.test(k); }).map(function (k) { var o = resOf(R[k]); return o ? { k: k, o: o } : null; }).filter(Boolean).sort(function (a, b) { return b.o.tot - a.o.tot; }).slice(0, 15);
      var nm = function (iso) { var c = WMAP && WMAP.c && WMAP.c.filter(function (k) { return k[0] === iso; })[0]; return c ? c[1] : DOS_ISO[iso] || (R[iso] && R[iso].n) || iso; };
      var ss = (AUTO.sources || []).filter(function (s) { return /^wb\.res/.test(s.id); }), yr = rows.length ? rows[0].o.y : "";
      h += '<section class="gxsec"><h3>Réserves totales par pays (or compris)</h3><p class="hint">Banque mondiale, chiffres annuels, fin ' + esc(String(yr)) + " " + (ss.length ? badge(ss.every(function (s) { return s.ok; }) ? "ok" : "old", "dernière année publiée") : "") + " : publiés une fois par an, donc en retard sur les tableaux ci-dessus.</p>" +
        '<div class="tbl"><table class="gxt dost"><thead><tr><th>Pays</th><th class="r">Réserves totales</th><th class="r">Devises (hors or)</th><th class="r">Or</th><th class="r">Part de l\'or</th><th class="r">Var. 1 an</th></tr></thead><tbody>' +
        rows.map(function (r, i) { return "<tr><td>" + (i + 1) + ". <b>" + esc(nm(r.k)) + "</b> <small class=\"muted\">" + r.o.y + '</small></td><td class="r num">' + fmtN(r.o.tot, 0) + ' Md$</td><td class="r num">' + (r.o.gold === null ? "–" : fmtN(r.o.tot - r.o.gold, 0) + " Md$") + '</td><td class="r num">' + (r.o.gold === null ? "–" : fmtN(r.o.gold, 0) + " Md$") + '</td><td class="r num">' + (r.o.gp === null ? "–" : fmt(r.o.gp, 1) + " %") + '</td><td class="r">' + dosSg(r.o.ch, 1, " %") + "</td></tr>"; }).join("") +
        '</tbody></table></div><p class="hint">Or valorisé au prix du marché : sa part monte quand les banques centrales en achètent ou quand le prix de l\'or grimpe.</p></section>';
    }
    return h;
  }
  function dosResDraw() {
    var G = typeof cbGold === "function" ? cbGold() : null, T = dosTic();
    if (G && $("dosGold")) {
      var pick = G.rows.filter(function (r) { return r.d12 !== null && ageDays(r.m + "-01") <= 150; }).sort(function (a, b) { return Math.abs(b.d12) - Math.abs(a.d12); }).slice(0, 6);
      anaChart($("dosGold"), pick.map(function (r, i) { var h = AUTO.cbgold.c[r.c].h, b = h[0][1]; return { label: r.n, color: DOS_COL[i], width: i ? 1.8 : 2.4, main: i === 0, pts: h.map(function (p) { return [dosT(p[0]), Math.round((p[1] - b) * 10) / 10]; }) }; }), { dec: 0, unit: " t", tags: true, h: 300 });
    }
    if (T && $("dosTic")) {
      var top = T.rows.filter(function (r) { return !DOS_CUST[r.k]; }).slice(0, 5);
      anaChart($("dosTic"), top.map(function (r, i) { return { label: r.n, color: DOS_COL[i], width: i ? 1.8 : 2.4, main: i === 0, pts: T.m.map(function (m, j) { return [dosT(m), r.h[j]]; }).filter(function (p) { return p[1] !== null; }) }; }), { dec: 0, unit: " Md$", tags: true, h: 300 });
    }
  }
  /* ---------- onglet QE / QT ---------- */
  var DOS_BS = [["WALCL", "Fed", "Réserve fédérale (Fed)", 1e-3, " Md$", 4, 13, 52], ["ECBASSETSW", "BCE", "Banque centrale européenne", 1, " Md€", 4, 13, 52], ["JPNASSETS", "BoJ", "Banque du Japon", 1, " billions ¥", 1, 3, 12],
    ["BIS:GBP", "BoE", "Banque d'Angleterre", 1, " Md£", 1, 3, 12], ["BIS:CHF", "BNS", "Banque nationale suisse", 1, " MdCHF", 1, 3, 12], ["BIS:CAD", "BoC", "Banque du Canada", 1, " Md$ CA", 1, 3, 12], ["BIS:AUD", "RBA", "Banque de réserve d'Australie", 1, " Md$ AU", 1, 3, 12], ["BIS:NZD", "RBNZ", "Banque de réserve de Nouvelle-Zélande", 1, " Md$ NZ", 1, 3, 12]];
  function dosM(b) { return b[0] === "JPNASSETS" || /^BIS:/.test(b[0]); } /* séries mensuelles */
  function dosBs(b) {
    var bt = /^BIS:/.test(b[0]) && AUTO.refs && AUTO.refs.cbta && AUTO.refs.cbta.s[b[0].slice(4)], f = bt ? { hist: bt } : fred(b[0]); if (!f || !f.hist || f.hist.length < 3) return null;
    var h = f.hist.filter(function (p) { return typeof p[1] === "number"; }).map(function (p) { return [p[0], p[1] * b[3]]; }), n = h.length, ch = function (k) { return n > k ? h[n - 1][1] - h[n - 1 - k][1] : null; };
    var mid = n > b[6] ? (h[n - 1][1] / h[n - 1 - b[6]][1] - 1) * 100 : null;
    var yr = n > b[7] ? (h[n - 1][1] / h[n - 1 - b[7]][1] - 1) * 100 : null;
    return { b: b, h: h, v: h[n - 1][1], asof: h[n - 1][0], c1: ch(b[5]), c2: ch(b[7]), mid: mid, st: mid === null ? "" : mid > 1 ? "up" : mid < -1 ? "down" : "flat", sty: yr === null ? "" : yr > 2 ? "up" : yr < -2 ? "down" : "flat" };
  }
  function dosBd(x) { return dosM(x.b) ? dosMon(x.asof.slice(0, 7)) : mcxDate(x.asof); } /* série mensuelle : le mois, pas le 1er du mois */
  function dosQeHtml() {
    var S = DOS_BS.map(dosBs).filter(Boolean), h = "", per = function (b, k) { return dosM(b) ? (k === 1 ? "1 mois" : "12 mois") : (k === 1 ? "4 semaines" : "52 semaines"); };
    var lab = { up: ['<b class="up">bilan en hausse</b>, la banque a ajouté de l\'argent dans le système (côté QE)', "côté QE"], down: ['<b class="down">bilan en baisse</b>, la banque a retiré de l\'argent du système (côté QT)', "côté QT"], flat: ["bilan à peu près stable", "stable"] },
      rec = { up: "en hausse", down: "en baisse", flat: "stable" };
    var rd = S.map(function (x) { var b = x.b; return "<b>" + b[1] + " :</b> " + fmtN(x.v, dosM(b) ? 1 : 0) + b[4] + (dosM(b) ? " en " : " au ") + esc(dosBd(x)) + " (" + dosSg(x.c1, dosM(b) ? 1 : 0, b[4]) + " sur " + per(b, 1) + ", " + dosSg(x.c2, dosM(b) ? 1 : 0, b[4]) + " sur " + per(b, 2) + ")." + (x.sty ? " Sur un an : " + lab[x.sty][0] : "") + (x.st ? (x.sty ? " ; " : " ") + (dosM(b) ? "ces 3 derniers mois" : "ces 13 dernières semaines") + " : " + rec[x.st] : "") + "."; });
    var tl = S.map(function (x) { var b = x.b; return kTile("Bilan " + b[1], fmtN(x.v, dosM(b) ? 1 : 0) + b[4], esc(dosBd(x)) + (x.sty ? " · sur 1 an : " + lab[x.sty][1] : ""), x.sty === "up" ? "up" : x.sty === "down" ? "down" : ""); }).join("");
    h += '<section class="gxsec"><h3>QE ou QT : que font les banques centrales de leur bilan ?</h3>' + (rd.length ? rd.map(function (x) { return "<p>" + x + "</p>"; }).join("") : '<p class="hint">Données du robot en attente.</p>') + (tl ? '<div class="ksts">' + tl + "</div>" : "") +
      '<p class="hint"><b>En clair :</b> QE (assouplissement quantitatif) = la banque centrale achète des obligations avec de la monnaie qu\'elle crée ; son bilan grossit et il y a plus de liquidités, ce qui aide en général les actions et l\'or et pèse sur sa devise. QT (resserrement quantitatif) = elle laisse ses obligations arriver à échéance sans les remplacer, ou les vend ; son bilan baisse : c\'est l\'inverse. Un bilan peut aussi bouger à cause des prêts aux banques : la lecture « côté QE / côté QT » ci-dessus ne regarde que la direction. Sources : FRED (Fed H.4.1, BCE, Banque du Japon) ' + dosSrc("fed.h41") + " ; BRI (Banque d'Angleterre, BNS, Canada, Australie, Nouvelle-Zélande : chiffres mensuels, environ 2 mois de retard) " + dosSrc("bis.cbta") + "</p></section>";
    h += dosAI("bilans");
    h += '<section class="gxsec"><h3>Taille des bilans (base 100 au début)</h3><p class="hint">Pour comparer des monnaies différentes : chaque bilan vaut 100 à la première date affichée. Au-dessus de 100 : le bilan a grossi.</p><div class="uchart" id="dosBs"></div></section>';
    h += '<section class="gxsec"><h3>Fed : l\'argent qui circule vraiment (liquidité)</h3><p class="hint">Liquidité nette = bilan de la Fed − compte du Trésor (TGA) − prises en pension inversées (RRP). Quand elle monte, plus d\'argent circule dans le système financier. Milliards de dollars, chaque semaine (FRED).</p><div class="uchart" id="dosLiq"></div>' +
      '<p class="hint">Détail de la Fed (réserves des banques, TGA, RRP) aussi dans Banques centrales, onglet « 8. Liquidité ».</p></section>';
    return h;
  }
  function dosQeDraw() {
    var S = DOS_BS.map(dosBs).filter(Boolean);
    if (S.length && $("dosBs")) {
      var d0 = S.map(function (x) { return x.h[0][0]; }).sort().pop();
      anaChart($("dosBs"), S.map(function (x, i) { var p = x.h.filter(function (q) { return q[0] >= d0; }), b = p.length ? p[0][1] : 1; return { label: x.b[1], color: DOS_COL[i], width: i ? 1.8 : 2.4, main: i === 0, pts: p.map(function (q) { return [q[0], Math.round(q[1] / b * 1000) / 10]; }) }; }), { dec: 1, unit: "", tags: true, h: 300 });
    }
    if ($("dosLiq")) {
      var A = (fred("WALCL") || {}).hist || [], N = (fred("NETLIQ") || {}).hist || [], RS = (fred("WRESBAL") || {}).hist || [], TG = (fred("WTREGEN") || {}).hist || [], L = [];
      if (A.length) L.push({ label: "Bilan de la Fed", color: DOS_COL[1], width: 1.8, pts: A.map(function (p) { return [p[0], p[1] / 1000]; }) });
      if (N.length) L.unshift({ label: "Liquidité nette", color: DOS_COL[3], width: 2.4, main: true, pts: N });
      if (RS.length) L.push({ label: "Réserves des banques", color: DOS_COL[0], width: 1.6, pts: RS });
      if (TG.length) L.push({ label: "Compte du Trésor (TGA)", color: DOS_COL[2], width: 1.4, pts: TG });
      if (L.length) { if (!L[0].main) L[0].main = true; anaChart($("dosLiq"), L, { dec: 0, unit: " Md$", tags: true, h: 300 }); }
    }
  }
  /* ---------- onglet Budgets et dettes ---------- */
  var DOS_OECD = { US: "États-Unis", JP: "Japon", GB: "Royaume-Uni", EA: "Zone euro", CA: "Canada", AU: "Australie", NZ: "Nouvelle-Zélande", CH: "Suisse" };
  function dosBudHtml() {
    var D = AUTO.deficits || {}, U = D.us, K = D.uk, O = D.oecd, h = "", rd = [], tl = "";
    if (U) {
      var g = U.pytd ? (U.ytd / U.pytd - 1) * 100 : null;
      rd.push("<b>États-Unis :</b> déficit de <b>" + fmtN(U.r12, 0) + " Md$</b> sur les 12 derniers mois (fin " + esc(dosMon(U.d.slice(0, 7))) + "). Depuis le début de l'exercice " + esc(U.fy || "") + " (1er octobre) : " + fmtN(U.ytd, 1) + " Md$, contre " + fmtN(U.pytd, 1) + " Md$ un an plus tôt" + (g === null ? "." : " (" + dosSg(g, 0, " %", true) + ") : le déficit " + (g > 3 ? "se creuse" : g < -3 ? "se réduit" : "est stable") + "."));
      tl += kTile("Déficit US · 12 mois", fmtN(U.r12, 0) + " Md$", "fin " + esc(dosMon(U.d.slice(0, 7))), "down") + kTile("Déficit US · exercice " + esc(U.fy || ""), fmtN(U.ytd, 1) + " Md$", "an dernier : " + fmtN(U.pytd, 1), U.ytd > U.pytd ? "down" : "up");
    }
    if (K) {
      var g2 = K.pytd ? (K.ytd / K.pytd - 1) * 100 : null;
      rd.push("<b>Royaume-Uni :</b> l'État a emprunté " + fmtN(K.r12, 1) + " Md£ sur 12 mois (fin " + esc(dosMon(String(K.d).slice(0, 7))) + ") ; depuis avril : " + fmtN(K.ytd, 1) + " Md£ contre " + fmtN(K.pytd, 1) + " Md£ un an plus tôt" + (g2 === null ? "." : " (" + dosSg(g2, 0, " %", true) + ")."));
      tl += kTile("Emprunt R.-U. · 12 mois", fmtN(K.r12, 1) + " Md£", "fin " + esc(dosMon(String(K.d).slice(0, 7))), "down");
    }
    if (O && O.cc) {
      var Y = String(O.yr || new Date().getFullYear()), ks = Object.keys(DOS_OECD).filter(function (k) { return O.cc[k] && O.cc[k].debt && typeof O.cc[k].debt[Y] === "number"; });
      var bd = ks.slice().sort(function (a, b) { return O.cc[b].debt[Y] - O.cc[a].debt[Y]; }), bb = ks.filter(function (k) { return O.cc[k].bal && typeof O.cc[k].bal[Y] === "number"; }).sort(function (a, b) { return O.cc[a].bal[Y] - O.cc[b].bal[Y]; });
      if (bd.length) rd.push("<b>Les 8 économies (OCDE, " + esc(O.ed || "Perspectives économiques") + ", année " + Y + ") :</b> dette publique la plus lourde : " + bd.slice(0, 3).map(function (k) { return DOS_OECD[k] + " (" + fmt(O.cc[k].debt[Y], 0) + " % du PIB)"; }).join(", ") + (bb.length ? " ; plus gros déficits : " + bb.slice(0, 3).map(function (k) { return DOS_OECD[k] + " (" + fmt(O.cc[k].bal[Y], 1) + " %)"; }).join(", ") : "") + ".");
    }
    h += '<section class="gxsec"><h3>Budgets et dettes des États</h3>' + (rd.length ? rd.map(function (x) { return "<p>" + x + "</p>"; }).join("") : '<p class="hint">Données du robot en attente.</p>') + (tl ? '<div class="ksts">' + tl + "</div>" : "") +
      '<p class="hint"><b>En clair :</b> un gros déficit oblige l\'État à emprunter davantage (plus d\'obligations à vendre), ce qui peut faire monter les taux longs. Si les marchés doutent de la dette, la devise peut baisser et l\'or sert de refuge. Sources : Trésor américain ' + dosSrc("ust.mts") + ", ONS " + dosSrc("ons.psnb") + ", OCDE, Eurostat. Lecture calculée à partir des chiffres.</p></section>";
    h += dosAI("budget");
    if (O && O.cc) h += '<section class="gxsec"><h3>Dette et déficit des 8 économies (OCDE)</h3><div class="seg gxtabs mcxpairs">' + [["debt", "Dette publique"], ["bal", "Solde budgétaire"]].map(function (t) { return '<button type="button" data-dosbud="' + t[0] + '" aria-pressed="' + (DOS.bud === t[0]) + '">' + t[1] + "</button>"; }).join("") + "</div>" +
      '<div class="uchart" id="dosBud"></div><p class="hint">En % du PIB. ' + (DOS.bud === "bal" ? "Solde négatif = déficit. " : "Dette brute des administrations (définition OCDE). ") + "À partir de " + esc(String(O.yr || "")) + " : estimations et prévisions de l'OCDE (" + esc(O.ed || "") + "). Le détail par pays de la zone euro est juste en dessous.</p></section>";
    return h;
  }
  function dosBudDraw() {
    var O = AUTO.deficits && AUTO.deficits.oecd; if (!O || !O.cc || !$("dosBud")) return;
    var k0 = DOS.bud, ks = Object.keys(DOS_OECD).filter(function (k) { return O.cc[k] && O.cc[k][k0]; });
    anaChart($("dosBud"), ks.map(function (k, i) { var o = O.cc[k][k0]; return { label: DOS_OECD[k], color: (DOS_COL.concat(["#9aa4b2", "#e6e1d3"]))[i], width: i ? 1.8 : 2.4, main: i === 0, dots: true, pts: Object.keys(o).sort().filter(function (y) { return typeof o[y] === "number"; }).map(function (y) { return [y + "-12-31", o[y]]; }) }; }), { dec: 1, unit: " %", tags: true, h: 320 });
  }
  function dosHtml(t) { return t === "res" ? dosResHtml() : t === "qe" ? dosQeHtml() : dosBudHtml(); }
  function dosDraw(t) { if (t === "res") dosResDraw(); else if (t === "qe") dosQeDraw(); else dosBudDraw(); }

