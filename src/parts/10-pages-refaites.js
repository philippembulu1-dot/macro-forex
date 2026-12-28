  /* ---------- En direct, en détail (2 déc. 2026) : tableau des marchés par catégorie, mini-graphique du jour, plage du jour,
     mouvement comparé à l'habitude, ce qui bouge maintenant, fiche d'un marché (graphique 1 j / 5 j / 1 mois, statistiques du jour). ---------- */
  var LV = { cat: "Tout", sel: "XAU=", rg: "1d", I: {}, Iat: 0, D: {}, Y: {}, Yat: 0, err: "" };
  try { var lvS = JSON.parse(localStorage.getItem("mf-lv") || "{}"); if (lvS.cat) LV.cat = lvS.cat; if (lvS.sel) LV.sel = lvS.sel; } catch (x) { /* facultatif */ }
  /* code du relais, nom, catégorie, décimales, unité, clé des clôtures quotidiennes du robot (pour le mouvement habituel), taux (variation en points) */
  var LV_L = [["XAU=", "Or au comptant (XAU/USD)", "Métaux", 2, "$", "gold"], ["@GC.1", "Or COMEX (contrat à terme)", "Métaux", 2, "$", "gold"], ["@SI.1", "Argent", "Métaux", 3, "$", "silver"],
    [".DXY", "Dollar (DXY)", "Devises", 2, "", "dxy"], ["EUR=", "EUR/USD", "Devises", 5, "", "eur"], ["GBP=", "GBP/USD", "Devises", 5, "", "gbp"], ["JPY=", "USD/JPY", "Devises", 3, "", "jpy"], ["CHF=", "USD/CHF", "Devises", 5, "", "chf"],
    ["AUD=", "AUD/USD", "Devises", 5, "", "aud"], ["CAD=", "USD/CAD", "Devises", 5, "", "cad"], ["NZD=", "NZD/USD", "Devises", 5, "", "nzd"], ["AUDJPY=", "AUD/JPY", "Devises", 3, "", ""],
    ["@SP.1", "S&P 500 (contrat à terme)", "Indices", 2, "", "es"], ["@ND.1", "Nasdaq 100 (contrat à terme)", "Indices", 2, "", "nq"], [".GDAXI", "DAX", "Indices", 1, "", "dax"], [".FTSE", "FTSE 100", "Indices", 1, "", ""], [".N225", "Nikkei 225", "Indices", 0, "", "nikkei"],
    ["US2Y", "Taux US 2 ans", "Taux", 3, "%", "", 1], ["US10Y", "Taux US 10 ans", "Taux", 3, "%", "us10", 1], ["US30Y", "Taux US 30 ans", "Taux", 3, "%", "", 1],
    ["@CL.1", "Pétrole WTI", "Énergie", 2, "$", "oil"], ["@LCO.1", "Brent", "Énergie", 2, "$", "brent"], ["@NG.1", "Gaz naturel US", "Énergie", 3, "$", ""],
    [".VIX", "VIX (peur sur les actions)", "Volatilité", 2, "", "vix"], [".MOVE", "MOVE (peur sur les taux)", "Volatilité", 1, "", ""], [".GVZ", "GVZ (peur sur l'or)", "Volatilité", 2, "", ""],
    ["BTC.CM=", "Bitcoin", "Crypto", 0, "$", "btc"]];
  /* heure d'ouverture habituelle (heure de Kinshasa) des marchés qui ne cotent pas en continu */
  var LV_OPEN = { "US2Y": "14 h", "US10Y": "14 h", "US30Y": "14 h", ".MOVE": "15 h 30", ".GVZ": "15 h 30", ".N225": "1 h", ".GDAXI": "9 h", ".FTSE": "9 h" };
  var LV_CATS = ["Tout", "Métaux", "Devises", "Indices", "Taux", "Énergie", "Volatilité", "Crypto"];
  /* ---------- Or, vue d'ensemble (3 déc. 2026) : cours et variations, graphique interactif de 1 jour à tout l'historique,
     échelle des niveaux clés (plus hauts / plus bas, moyennes, pivots, record), lecture en une phrase. ---------- */
  var OG = { rg: "1d", ma: 1, I: {}, at: {} };
  /* page Or : tout est calculé sur le contrat COMEX (niveaux, moyennes, historique) ; le comptant est donné à côté, avec l'écart */
  function ogSpot(px) { var q = LIVE && LIVE.q && LIVE.q["XAU="]; if (!q || !q.spot || !px || !/COMEX/.test(px.src)) return ""; var e = px.v - q.v;
    return '<p class="hint"><b>Au comptant (XAU/USD, proche du prix de ton courtier) : <span class="num">' + fmt(q.v, 2) + " $</span></b>" + (q.t ? " à " + new Date(q.t).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Kinshasa" }) : "") + " (CNBC). Cette page suit le contrat à terme COMEX (différé d\'environ 10 min), qui cote environ <b>" + fmt(Math.abs(e), 0) + " $ " + (e >= 0 ? "au-dessus" : "en dessous") + "</b> : " + (e >= 0 ? "retire" : "ajoute") + " cet écart aux niveaux ci-dessous pour les comparer à ton graphique XAU/USD.</p>"; }
  function ogPx() { var q = LIVE && LIVE.q && LIVE.q["@GC.1"]; if (q && typeof q.v === "number") return { v: q.v, p: q.p, t: q.t, src: "contrat à terme COMEX (Yahoo, via le relais)" };
    var k = state && state.gold; if (k && k.length) return { v: k[k.length - 1].c, p: k.length > 1 ? k[k.length - 2].c : null, t: state.goldTs, src: "PAXG (Binance)" }; return null; }
  function ogSma(C, n) { if (C.length < n) return null; var s = 0; for (var i = C.length - n; i < C.length; i++) s += C[i]; return s / n; }
  function ogRet(C, D, days) { if (!C.length) return null; var lim = new Date(Date.now() - days * 864e5).toISOString().slice(0, 10), i = D.length - 1; while (i > 0 && D[i] > lim) i--; return C[i] ? C[C.length - 1] / C[i] - 1 : null; }
  function ogRender() {
    var box = $("ogx"); if (!box) return;
    sdLoad("GOLD").then(function (P) { ogDraw(P); }).catch(function () { ogDraw(null); });
  }
  function ogDraw(P) {
    var box = $("ogx"); if (!box) return;
    var px = ogPx(), g = AUTO && AUTO.daily && AUTO.daily.gold, D = [], C = [];
    if (P) { var t = Date.parse(P.j.t0 + "T00:00:00Z"); P.j.o.forEach(function (o, i) { t += o * 864e5; D.push(new Date(t).toISOString().slice(0, 10)); C.push(P.j.c[i]); }); }
    var v = px ? px.v : C[C.length - 1]; if (!v) { box.innerHTML = '<section class="gxsec"><p class="hint">Cours de l\'or en attente.</p></section>'; return; }
    var I = OG.I["1d"], ch = px && px.p ? v / px.p - 1 : null, ytd = null;
    if (D.length) { var y0 = new Date().getUTCFullYear() + "-01-01", j = D.length - 1; while (j > 0 && D[j] >= y0) j--; ytd = v / C[j] - 1; }
    var r = function (days) { var x = ogRet(C, D, days); return x === null ? null : (v / C[C.length - 1]) * (1 + x) - 1; };
    var ath = C.length ? Math.max.apply(null, C) : null, athD = ath ? D[C.indexOf(ath)] : null;
    /* niveaux clés */
    var L = [], add = function (n, val, kind, note) { if (val && isFinite(val)) L.push({ n: n, v: val, k: kind, note: note || "" }); };
    if (I && I.hi > I.lo) { add("Plus haut du jour", I.hi, "jour"); add("Plus bas du jour", I.lo, "jour"); }
    /* bougies quotidiennes sur un an : g.ohl = [ouverture, plus haut, plus bas] (260 séances) ; g.ohlc (130 séances, datées) sert aux pivots */
    var OHL = g && g.ohlc ? g.ohlc : [], HL = g && g.ohl && g.ohl.length ? g.ohl : OHL.map(function (x) { return [x[1], x[2], x[3]]; });
    var hiN = function (n) { var s = HL.slice(-n); return s.length ? Math.max.apply(null, s.map(function (x) { return x[1]; })) : null; }, loN = function (n) { var s = HL.slice(-n); return s.length ? Math.min.apply(null, s.map(function (x) { return x[2]; })) : null; };
    add("Plus haut 5 séances", hiN(5), "semaine"); add("Plus bas 5 séances", loN(5), "semaine"); add("Plus haut 1 mois", hiN(21), "mois"); add("Plus bas 1 mois", loN(21), "mois");
    add("Plus haut 1 an", hiN(252), "an"); add("Plus bas 1 an", loN(252), "an");
    add("Moyenne 20 jours", ogSma(C, 20), "moyenne", "tendance courte"); add("Moyenne 50 jours", ogSma(C, 50), "moyenne", "tendance moyenne"); add("Moyenne 200 jours", ogSma(C, 200), "moyenne", "grande tendance");
    if (ath) add("Record (plus haute clôture)", ath, "record", shortD(athD));
    /* pivots : dernière séance terminée (pas la bougie du jour en cours) */
    var today = new Date().toISOString().slice(0, 10), done = OHL.filter(function (x) { return x[0] < today; }), last = done[done.length - 1], clr = last && g && g.c ? g.c.filter(function (x) { return x[0] === last[0]; })[0] : null, cl = clr ? clr[1] : null;
    if (last && cl) { var Pp = (last[2] + last[3] + cl) / 3, Rg = last[2] - last[3]; add("Pivot du jour", Pp, "pivot", "calculé sur la séance du " + shortD(last[0])); add("Résistance 1 (pivot)", 2 * Pp - last[3], "pivot"); add("Support 1 (pivot)", 2 * Pp - last[2], "pivot"); add("Résistance 2 (pivot)", Pp + Rg, "pivot"); add("Support 2 (pivot)", Pp - Rg, "pivot"); }
    L.sort(function (a, b) { return b.v - a.v; });
    var up = L.filter(function (x) { return x.v > v; }), dn = L.filter(function (x) { return x.v <= v; }), nR = up[up.length - 1], nS = dn[0];
    var ma200 = ogSma(C, 200), ma50 = ogSma(C, 50), ma20 = ogSma(C, 20);
    var trend = ma200 && ma50 ? (v > ma50 && ma50 > ma200 ? "<b class=\"up\">tendance de fond haussière</b> (cours au-dessus des moyennes 50 et 200 jours)" : v < ma50 && ma50 < ma200 ? "<b class=\"down\">tendance de fond baissière</b> (cours sous les moyennes 50 et 200 jours)" : v > ma200 ? "tendance de fond encore haussière (au-dessus de la moyenne 200 jours) mais <b>affaiblie</b> à moyen terme" : "<b class=\"down\">sous la moyenne 200 jours</b> : la grande tendance est menacée") : "";
    var sent = (px && /COMEX/.test(px.src) ? "Le contrat à terme sur l'or vaut" : "L'or vaut") + " <b class=\"num\">" + fmt(v, 2) + " $</b>" + (ch !== null ? ", " + (ch >= 0 ? '<b class="up">en hausse de ' : '<b class="down">en baisse de ') + fmt(Math.abs(ch) * 100, 2) + " %</b> depuis la clôture d'hier" : "") + "." + (trend ? " Sur le graphique long : " + trend + "." : "") +
      (nR ? " Prochaine résistance : <b>" + esc(nR.n.toLowerCase()) + "</b> à " + fmt(nR.v, 2) + " $ (" + sdP(nR.v / v - 1) + ")." : " Le cours est au-dessus de tous les niveaux relevés.") + (nS ? " Premier support : <b>" + esc(nS.n.toLowerCase()) + "</b> à " + fmt(nS.v, 2) + " $ (" + sdP(nS.v / v - 1) + ")." : "") +
      (ath ? " Record : " + fmt(ath, 2) + " $ le " + shortD(athD) + " (" + (v >= ath ? "<b class=\"up\">nouveau record</b>" : "à " + sdP(v / ath - 1)) + ")." : "");
    var tiles = kTile("Aujourd'hui", sdP(ch), px && px.t ? "à " + new Date(px.t).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Kinshasa" }) : "", sdCol(ch)) + kTile("1 semaine", sdP(r(7)), "", sdCol(r(7))) + kTile("1 mois", sdP(r(30)), "", sdCol(r(30))) +
      kTile("Depuis le 1er janvier", sdP(ytd), "", sdCol(ytd)) + kTile("1 an", sdP(r(365)), "", sdCol(r(365))) + kTile("5 ans", sdP(r(1826)), "", sdCol(r(1826))) + kTile("Écart au record", ath ? sdP(v / ath - 1) : "–", ath ? "record " + fmt(ath, 0) + " $ (" + shortD(athD) + ")" : "", v >= (ath || 0) ? "up" : "down");
    var ladder = '<div class="oglad">' + up.map(function (x) { return ogLvl(x, v, 1); }).join("") + '<div class="ogcur"><span>Cours actuel</span><b class="num">' + fmt(v, 2) + " $</b></div>" + dn.map(function (x) { return ogLvl(x, v, 0); }).join("") + "</div>";
    var rgs = [["1d", "1 jour"], ["5d", "5 jours"], ["1mo", "1 mois"], ["1y", "1 an"], ["5y", "5 ans"], ["max", "Tout"]];
    box.innerHTML = '<section class="gxsec"><div class="sdhead"><h3>L\'or maintenant</h3><span class="gxfresh"><span><small>' + esc(px ? px.src : "clôtures") + "</small></span></span></div><p>" + sent + "</p>" + ogSpot(px) + '<div class="ksts">' + tiles + "</div></section>" +
      '<section class="gxsec"><div class="sdhead"><h3>Graphique</h3>' + kSeg("data-ogrg", OG.rg, rgs) + "</div>" + kInterHtml("ogCh", "Cours de l'or" + (OG.rg === "1d" ? " aujourd'hui (5 min)" : OG.rg === "5d" ? " sur 5 jours" : OG.rg === "1mo" ? " sur 1 mois" : " (clôtures quotidiennes)") + (/1y|5y|max/.test(OG.rg) ? " ; pointillés : moyennes 50 et 200 jours" : ""), OG.rg === "1d" ? 12 : 20) + "</section>" +
      '<section class="gxsec"><h3>Les niveaux clés</h3><p class="hint">Au-dessus du cours (en rouge) : les niveaux qui peuvent freiner une hausse (résistances). En dessous (en vert) : ceux qui peuvent freiner une baisse (supports). Plus hauts et plus bas : bougies quotidiennes du contrat à terme ; moyennes : moyennes des clôtures ; pivots : formule classique sur la séance précédente.</p>' + ladder + "</section>";
    setTimeout(function () { ogChart(D, C); }, 40);
  }
  function ogLvl(x, v, above) { var d = x.v / v - 1;
    return '<div class="oglv ' + (above ? "res" : "sup") + '"><span>' + esc(x.n) + (x.note ? ' <small class="muted">' + esc(x.note) + "</small>" : "") + '</span><b class="num">' + fmt(x.v, 2) + ' $</b><small class="num ' + (above ? "down" : "up") + '">' + sdP(d) + "</small></div>"; }
  function ogChart(D, C) {
    var el = $("ogCh"); if (!el) return;
    if (/1y|5y|max/.test(OG.rg)) {
      if (!C.length) { el.innerHTML = '<p class="anaempty">Historique long pas encore chargé.</p>'; return; }
      var n = OG.rg === "1y" ? 260 : OG.rg === "5y" ? 1300 : C.length, i0 = Math.max(0, C.length - n), pts = [], m50 = [], m200 = [];
      for (var i = i0; i < C.length; i++) { pts.push([D[i], C[i]]); if (i >= 49) { var s = 0; for (var k = i - 49; k <= i; k++) s += C[k]; m50.push([D[i], s / 50]); } if (i >= 199) { var s2 = 0; for (var k2 = i - 199; k2 <= i; k2++) s2 += C[k2]; m200.push([D[i], s2 / 200]); } }
      kInterDraw("ogCh", [{ main: true, label: "Or", color: "#f2b01e", width: 1.8, pts: pts }, { label: "moyenne 50 j", color: "#5aa9e6", width: 1.2, dash: [5, 4], pts: m50, noTag: true }, { label: "moyenne 200 j", color: "#c9a0ff", width: 1.2, dash: [5, 4], pts: m200, noTag: true }], { maN: 20, dec: 2, h: 300 });
      return;
    }
    var key = OG.rg, draw = function (I) { if (!I || !I.t || I.t.length < 2) { el.innerHTML = '<p class="anaempty">Pas encore de cours pour cette période.</p>'; return; }
      var pts = I.t.map(function (t, j) { return [new Date(t * 1e3).toISOString(), I.c[j]]; }), S = [{ main: true, label: "Or", color: "#f2b01e", width: 1.8, pts: pts }];
      if (key === "1d" && I.p) S.push({ label: "clôture d'hier", color: "#8d877a", width: 1, dash: [4, 4], pts: [[pts[0][0], I.p], [pts[pts.length - 1][0], I.p]], noTag: true });
      kInterDraw("ogCh", S, { hourly: true, maN: 12, dec: 2, h: 300 }); };
    if (OG.I[key] && Date.now() - (OG.at[key] || 0) < 6e4) return draw(OG.I[key]);
    fetch(LIVE_RELAY.replace(/\/q$/, "/i") + "?r=" + key + "&s=" + encodeURIComponent("@GC.1"), { cache: "no-store" }).then(function (x) { return x.json(); }).then(function (j) { var I = j && j.q && j.q["@GC.1"]; OG.I[key] = I; OG.at[key] = Date.now(); draw(I); if (key === "1d" && I && !OG.dayDone) { OG.dayDone = 1; ogRender(); } })
      .catch(function () { el.innerHTML = '<p class="anaempty">Relais injoignable : nouvel essai à la prochaine mise à jour.</p>'; });
  }
  setInterval(function () { if (curBr === "or" && !document.hidden) { OG.dayDone = 0; OG.at = {}; ogRender(); } }, 120000);
  document.addEventListener("click", function (e) { var t = e.target.closest && e.target.closest("[data-ogrg]"); if (!t) return; e.preventDefault(); OG.rg = t.dataset.ogrg; ogRender(); });
  /* ---------- Banques centrales (refaites le 3 déc. 2026) : vue d'ensemble des 8 banques, fiche détaillée, comprendre ---------- */
  var BC = { tab: "vue", c: "USD" };
  try { var bcS = JSON.parse(localStorage.getItem("mf-bc") || "{}"); if (bcS.tab) BC.tab = bcS.tab; if (bcS.c) BC.c = bcS.c; } catch (x) { /* facultatif */ }
  var BC_L = { USD: ["Fed", "Réserve fédérale (États-Unis)", "dollar", "us_cpi", 2], EUR: ["BCE", "Banque centrale européenne", "euro", "cpi_EZ", 2], GBP: ["BoE", "Banque d'Angleterre", "livre", "cpi_GB", 2], JPY: ["BoJ", "Banque du Japon", "yen", "cpi_JP", 2],
    CHF: ["BNS", "Banque nationale suisse", "franc suisse", "cpi_CH", 2], AUD: ["RBA", "Banque de réserve d'Australie", "dollar australien", "cpi_AU", 2.5], CAD: ["BoC", "Banque du Canada", "dollar canadien", "cpi_CA", 2], NZD: ["RBNZ", "Banque de réserve de Nouvelle-Zélande", "dollar néo-zélandais", "cpi_NZ", 2] };
  var BC_TO = { USD: "au dollar", EUR: "à l'euro", GBP: "à la livre", JPY: "au yen", CHF: "au franc suisse", AUD: "au dollar australien", CAD: "au dollar canadien", NZD: "au dollar néo-zélandais" };
  function bcSave() { try { localStorage.setItem("mf-bc", JSON.stringify({ tab: BC.tab, c: BC.c })); } catch (x) { /* facultatif */ } }
  function bcRate(c) { var m = MACRO.filter(function (x) { return x.c === c; })[0]; return m ? policyRate(m) : null; }
  function bcCpi(c) { var k = BC_L[c][3], x = k === "us_cpi" ? AUTO && AUTO.derived && AUTO.derived.us_cpi : AUTO && AUTO.national && AUTO.national[k]; return x && typeof x.v === "number" ? x : null; }
  function bcNext(c) { var t0 = new Date(); t0.setHours(0, 0, 0, 0); return MEETINGS.filter(function (m) { return m.c === c && parseD(m.d) >= t0; })[0] || null; }
  function bcMkt(c) { var b = AUTO && AUTO.cbprob && AUTO.cbprob.b && AUTO.cbprob.b[c], H = AUTO && AUTO.cbprob && AUTO.cbprob.hist && AUTO.cbprob.hist[c], h = H && H[H.length - 1]; return { b: b, h: h, H: H || [] }; }
  /* lecture simple de ce que le marché attend à la prochaine réunion */
  function bcNextTxt(c) { var M = bcMkt(c), b = M.b; if (!b || !b.what) return null; var w = /hike/i.test(b.what) ? "une hausse" : /cut/i.test(b.what) ? "une baisse" : "un maintien", n = b.what.match(/(\d+)\s*bp/);
    return { w: w, p: b.p, d: b.meet, s: /hike/i.test(b.what) ? 1 : /cut/i.test(b.what) ? -1 : 0, t: "le marché parie sur <b>" + w + (n && !/^un maintien/.test(w) ? " de " + (+n[1] / 100).toLocaleString("fr-FR") + " point" : "") + "</b>" + (b.p !== null && b.p !== undefined ? " à <b>" + Math.round(b.p) + " %</b>" : "") }; }
  function bcPath(c) { var M = bcMkt(c), h = M.h; if (!h || h.rate === null || h.rate === undefined) return null; var hz = h.r12 !== null && h.r12 !== undefined ? ["r12", "12 mois"] : h.r6 !== null && h.r6 !== undefined ? ["r6", "6 mois"] : null; return hz ? { pb: (h[hz[0]] - h.rate) * 100, h: hz[1], to: h[hz[0]] } : null; }
  function bcTone(pb) { return pb === null || pb === undefined ? ["–", "#8d877a"] : pb >= 40 ? ["hausses de taux attendues", "#ff5c4f"] : pb >= 10 ? ["légère hausse attendue", "#f29a90"] : pb <= -40 ? ["baisses de taux attendues", "#3ddc97"] : pb <= -10 ? ["légère baisse attendue", "#8fd9b6"] : ["taux stables attendus", "#bdb6a6"]; }
  function bcRender() {
    var box = $("bcx"); if (!box) return;
    if (!AUTO) { box.innerHTML = '<section class="gxsec"><p class="hint">Données du robot en attente.</p></section>'; return; }
    var tabs = [["vue", "1. Vue d'ensemble"], ["banque", "2. Une banque en détail"], ["fed", "3. Membres de la Fed"], ["pari", "4. Paris sur la Fed"], ["votes", "5. Votes BoE"], ["proj", "6. Prévisions Fed et BCE"], ["neutre", "7. Taux neutre"], ["liq", "8. Liquidité"], ["ze", "9. Zone euro"], ["jp", "10. Japon"], ["comprendre", "Comprendre"]];
    var head = '<div class="gxhead"><div class="seg gxtabs" role="group">' + tabs.map(function (t) { return '<button type="button" data-bctab="' + t[0] + '" aria-pressed="' + (BC.tab === t[0]) + '">' + t[1] + "</button>"; }).join("") + '</div><p class="hint bcordre">Ordre de lecture : où en sont les banques (1-2) → ce que disent les membres avant la réunion (3) → ce que le marché parie (4) → la décision et les votes (5) → les prévisions publiées après (6) → les outils de fond (7-10).</p></div>' +
      '<p class="cxclair"><b>En clair :</b> une banque centrale fixe le taux d\'intérêt de sa monnaie. Quand elle monte ses taux (ou que le marché s\'attend à ce qu\'elle les monte), sa monnaie devient plus attirante et a tendance à monter ; quand elle les baisse, sa monnaie a tendance à baisser, et l\'or à monter. Ce qui compte surtout : ce que le marché <b>attend</b>, et la comparaison avec la Fed.</p>';
    var TB = { banque: bcTabBank, fed: bcTabFed, pari: bcTabPari, proj: bcTabProj, neutre: bcTabNeutre, liq: bcTabLiq, votes: bcTabVotes, ze: bcTabZe, jp: bcTabJp, comprendre: bcTabLearn };
    box.innerHTML = head + (TB[BC.tab] || bcTabAll)() + '<p class="gxfoot">Sources : taux directeurs (sources officielles, BRI), anticipations (Central Bank Watch, calculées sur les contrats à terme de taux courts), inflation (BLS, Eurostat, offices nationaux), calendriers officiels. Ce n\'est pas un conseil d\'investissement.</p>';
    if (BC.tab === "banque") { setTimeout(bcCharts, 40); bcCount(box.querySelector(".bchero")); } else if (/^(proj|neutre|liq|ze)$/.test(BC.tab)) setTimeout(bcCharts2, 40);
  }
  function bcTabAll() {
    var fedP = bcPath("USD"), rows = Object.keys(BC_L).map(function (c) { var p = bcPath(c); return { c: c, r: bcRate(c), n: bcNextTxt(c), nx: bcNext(c), p: p, cpi: bcCpi(c), d: p && fedP ? p.pb - fedP.pb : null }; });
    var cards = rows.map(function (x) { var L = BC_L[x.c], tn = x.p ? bcTone(x.p.pb) : x.n ? (x.n.s > 0 ? ["hausse attendue", "#f29a90"] : x.n.s < 0 ? ["baisse attendue", "#8fd9b6"] : ["maintien attendu", "#bdb6a6"]) : ["–", "#8d877a"], dd = x.nx ? Math.round((parseD(x.nx.d) - new Date().setHours(0, 0, 0, 0)) / 864e5) : null;
      return '<button type="button" class="bccard" data-bcsel="' + x.c + '"><div class="bch"><b>' + L[0] + '</b><small>' + x.c + '</small><span class="vpill" style="color:' + tn[1] + ";border-color:" + tn[1] + '">' + tn[0] + "</span></div>" +
        '<div class="bcrate"><b class="num">' + (x.r ? fmt(x.r.v, 2) + " %" : "–") + "</b><small>taux directeur" + (x.r && x.r.since ? ", depuis le " + shortD(x.r.since) : "") + "</small></div>" +
        "<p>" + (x.nx ? "Prochaine réunion : <b>" + shortD(x.nx.d) + "</b>" + (dd !== null ? " (dans " + dd + " j)" : "") + (x.n ? " ; " + x.n.t + "." : ".") : "Prochaine réunion non relevée.") + "</p>" +
        "<p>" + (x.p ? "Sur " + x.p.h + " : " + (Math.abs(x.p.pb) < 10 ? "taux à peu près stables" : (x.p.pb > 0 ? "<b class=\"down\">+" : "<b class=\"up\">−") + Math.round(Math.abs(x.p.pb)) + " pb</b> attendus") + (x.c !== "USD" && x.d !== null ? " (" + (x.d >= 0 ? "+" : "−") + Math.round(Math.abs(x.d)) + " pb par rapport à la Fed : " + (x.d > 15 ? "<b class=\"up\">favorable " + BC_TO[x.c] + "</b>" : x.d < -15 ? "<b class=\"down\">défavorable " + BC_TO[x.c] + "</b>" : "neutre") + ")" : "") + "." : "Trajectoire du marché non disponible.") + "</p>" +
        (x.cpi ? '<p><small class="muted">Inflation ' + fmt(x.cpi.v, 1) + " % (cible " + fmt(L[4], 1).replace(",0", "") + " %) · " + (x.cpi.v > L[4] + 0.5 ? "au-dessus de la cible : pousse à monter les taux" : x.cpi.v < L[4] - 0.5 ? "sous la cible : laisse de la place pour baisser" : "proche de la cible") + "</small></p>" : "") + "</button>"; }).join("");
    var rk = rows.filter(function (x) { return x.p; }).sort(function (a, b) { return b.p.pb - a.p.pb; });
    var rank = rk.length ? '<div class="tbl"><table class="gxt"><thead><tr><th>Banque</th><th class="r">Taux actuel</th><th class="r">Attendu dans ' + "12 mois</th><th class=\"r\">Variation</th><th class=\"r\">Écart avec la Fed</th><th>Effet sur la devise face au dollar</th></tr></thead><tbody>" +
      rk.map(function (x) { var L = BC_L[x.c]; return "<tr><td><button type=\"button\" class=\"gxlink\" data-bcsel=\"" + x.c + "\">" + L[0] + "</button> <small class=\"muted\">" + x.c + "</small></td><td class=\"r num\">" + (x.r ? fmt(x.r.v, 2) + " %" : "–") + '</td><td class="r num">' + fmt(x.p.to, 2) + ' % <small class="muted">(' + x.p.h + ')</small></td><td class="r num ' + (x.p.pb > 0 ? "down" : x.p.pb < 0 ? "up" : "") + '">' + cqPb(x.p.pb) + '</td><td class="r num">' + (x.c === "USD" ? "–" : x.d === null ? "–" : cqPb(x.d)) + "</td><td><small>" + (x.c === "USD" ? "référence" : x.d > 15 ? '<span class="up">favorable ' + BC_TO[x.c] + "</span>" : x.d < -15 ? '<span class="down">défavorable ' + BC_TO[x.c] + "</span>" : "neutre") + "</small></td></tr>"; }).join("") + "</tbody></table></div>" : "";
    return '<section class="gxsec"><h3>Les 8 banques centrales en un coup d\'œil</h3><p class="hint">Touchez une carte pour la fiche détaillée. « pb » = point de base (0,01 %) : +25 pb = une hausse classique de 0,25 point.</p><div class="bccards">' + cards + "</div></section>" +
      (rank ? '<section class="gxsec"><h3>Qui va monter ses taux, qui va les baisser ?</h3><p class="hint">Classement selon ce que le marché attend sur 12 mois (6 mois quand l\'horizon 12 mois manque). Une devise dont la banque centrale monte ses taux <b>plus que la Fed</b> a un avantage face au dollar.</p>' + rank + "</section>" : "");
  }
  function bcTabBank() {
    var c = BC_L[BC.c] ? BC.c : "USD", L = BC_L[c], r = bcRate(c), M = bcMkt(c), n = bcNextTxt(c), nx = bcNext(c), p = bcPath(c), fedP = bcPath("USD"), cpi = bcCpi(c), pol = AUTO.policy && AUTO.policy[c];
    var chips = '<div class="gxfil"><div class="seg" role="group">' + Object.keys(BC_L).map(function (k) { return '<button type="button" data-bcc="' + k + '" aria-pressed="' + (k === c) + '">' + BC_L[k][0] + "</button>"; }).join("") + "</div></div>";
    var LDt = bcLastDec(c), dec = LDt.dec;   /* 20 déc. 2026 : tient compte d'une décision annoncée dans la presse */
    var txt = "<b>" + L[1] + "</b> : taux directeur à <b class=\"num\">" + (r ? fmt(r.v, 2) + " %" : "–") + "</b>" + (dec ? ", dernière décision le " + shortD(dec[0]) + " (" + (dec[2] > 0 ? '<span class="down">hausse de ' + fmt(dec[2], 2) + " pt</span>" : dec[2] < 0 ? '<span class="up">baisse de ' + fmt(-dec[2], 2) + " pt</span>" : "maintien") + ")" : "") + "." +
      (nx ? " Prochaine réunion le <b>" + shortD(nx.d) + "</b>" + (n ? " : " + n.t : "") + "." : "") + (p ? " Sur " + p.h + ", le marché attend " + (Math.abs(p.pb) < 10 ? "des taux à peu près stables" : (p.pb > 0 ? "<b>" + cqPb(p.pb) + "</b> de hausses" : "<b>" + cqPb(p.pb).replace("−", "") + "</b> de baisses")) + " (vers " + fmt(p.to, 2) + " %)." : "") +
      (c !== "USD" && p && fedP ? " Face à la Fed (" + cqPb(fedP.pb) + " sur la même période selon son propre horizon) : " + (p.pb - fedP.pb > 15 ? '<b class="up">favorable ' + BC_TO[c] + "</b>" : p.pb - fedP.pb < -15 ? '<b class="down">défavorable ' + BC_TO[c] + "</b>" : "pas d'avantage net") + "." : "") +
      (cpi ? " Inflation : " + fmt(cpi.v, 1) + " % (" + (cpi.v > L[4] + 0.5 ? "au-dessus" : cpi.v < L[4] - 0.5 ? "en dessous" : "proche") + " de la cible de " + fmt(L[4], 1).replace(",0", "") + " %)." : "");
    var pathT = M.b && M.b.path && M.b.path.length ? '<div class="tbl"><table class="gxt"><thead><tr><th>Réunion</th><th class="r">Taux attendu après</th><th>Probabilité à cette réunion</th><th>Lecture</th></tr></thead><tbody>' + M.b.path.map(function (q) {
      /* probabilité de bouger À CETTE réunion (pmove), dans le sens du pas attendu (step) ; q.up / q.down sont des cumuls depuis aujourd'hui */
      var mv = Math.round(q.pmove || 0), up = q.step > 0 ? mv : 0, dn = q.step < 0 ? mv : 0, sm = Math.max(0, 100 - up - dn);
      return "<tr><td>" + shortD(q.d) + '</td><td class="r num">' + fmt(q.rate, 2) + ' %</td><td><span class="bcprob"><i class="u" style="width:' + up + '%"></i><i class="s" style="width:' + sm + '%"></i><i class="d" style="width:' + dn + '%"></i></span><small class="muted num">hausse ' + up + " % · maintien " + sm + " % · baisse " + dn + " %</small></td><td><small>" + (up >= 50 ? '<span class="down">hausse probable</span>' : dn >= 50 ? '<span class="up">baisse probable</span>' : up >= 25 ? "maintien probable, hausse possible" : dn >= 25 ? "maintien probable, baisse possible" : "maintien probable") + "</small></td></tr>"; }).join("") + "</tbody></table></div>" : '<p class="hint">Trajectoire réunion par réunion non disponible pour cette banque.</p>';
    var BC_RX = { USD: /\b(Fed|FOMC|Federal Reserve|Powell|Warsh)\b/i, EUR: /\b(ECB|Lagarde|European Central Bank)\b/i, GBP: /\b(BoE|Bank of England|Bailey)\b/i, JPY: /\b(BOJ|BoJ|Bank of Japan|Ueda)\b/i, CHF: /\b(SNB|Swiss National Bank|Schlegel)\b/i, AUD: /\b(RBA|Reserve Bank of Australia|Bullock)\b/i, CAD: /\b(Bank of Canada|BoC|Macklem)\b/i, NZD: /\b(RBNZ|Reserve Bank of New Zealand|Orr)\b/i };
    var fl = ((AUTO.flash || []).filter(function (q) { return BC_RX[c].test(q.t || ""); }).sort(function (a, b) { return String(b.ts || b.d).localeCompare(String(a.ts || a.d)); }).slice(0, 6));
    var news = AUTO.cb_news && AUTO.cb_news[c], nh = news ? '<p><small class="muted">' + shortD(news.d) + " · presse</small><br>" + (typeof gxFI === "function" ? gxFI({ t: news.t, l: news.l, ts: news.d }) : esc(news.t)) + "</p>" : "";
    nh += fl.map(function (q) { return '<p><small class="muted">' + esc(q.src || "") + (q.ts ? " · " + gxWhen(Date.parse(q.ts)) : "") + "</small><br>" + (typeof gxFI === "function" ? gxFI({ t: q.t, l: q.l, src: q.src, ts: q.ts }) : esc(q.t)) + "</p>"; }).join("");
    if (c === "USD" && AUTO.fedspeak && AUTO.fedspeak.m) { var it = []; AUTO.fedspeak.m.forEach(function (mm) { (mm.items || []).slice(0, 1).forEach(function (q) { it.push({ n: mm.n, t: q.t, l: q.l, d: q.d || q.ts || "" }); }); }); it.sort(function (a, b) { return String(b.d).localeCompare(String(a.d)); });
      nh += it.slice(0, 5).map(function (q) { return '<p><small class="muted">' + esc(q.n) + (q.d ? " · " + shortD(String(q.d).slice(0, 10)) : "") + "</small><br>" + (typeof gxFI === "function" ? gxFI({ t: q.t, l: q.l, ts: q.d }) : esc(q.t)) + "</p>"; }).join(""); }
    return chips + bcHero(c) + '<section class="gxsec"><h3>' + L[1] + "</h3><p>" + txt + "</p></section>" +
      '<section class="gxsec"><h3>Ce que le marché attend, réunion par réunion</h3><p class="hint">Calculé sur les contrats à terme de taux courts (Central Bank Watch' + (M.b && M.b.asof ? ", relevé du " + shortD(M.b.asof) : "") + '). Orange : probabilité de hausse ; gris : maintien ; bleu : baisse.</p>' + pathT + "</section>" +
      '<section class="gxsec"><h3>Le taux directeur depuis 2024</h3><div class="uchart" id="bcRate"></div><p class="hint">Chaque marche = une décision (BRI et sources officielles).</p></section>' +
      (M.H.filter(function (q) { return q.r12 != null || q.r6 != null || q.rate != null; }).length >= 2 ? '<section class="gxsec"><h3>Comment les attentes ont évolué</h3><div class="uchart" id="bcExp"></div><p class="hint">Taux attendu dans 6 et 12 mois, relevé chaque jour depuis le ' + shortD(M.H[0].d) + " : une courbe qui monte = le marché attend de plus en plus de hausses.</p></section>" : "") +
'<section class="gxsec"><h3>Dernières nouvelles</h3>' + (nh || '<p class="hint">Aucun titre récent sur ' + L[1] + " dans les fils suivis par le terminal.</p>") + "</section>";
  }
  function bcCharts() {
    var c = BC_L[BC.c] ? BC.c : "USD", pol = AUTO.policy && AUTO.policy[c], r = bcRate(c), M = bcMkt(c);
    if ($("bcRate") && pol && pol.dec && pol.dec.length) { var pts = [], adj = c === "USD" ? 0.125 : 0; pol.dec.forEach(function (d, i) { if (i) pts.push([d[0], pol.dec[i - 1][1] + adj]); pts.push([d[0], d[1] + adj]); }); pts.push([new Date().toISOString().slice(0, 10), r ? r.v : pol.dec[pol.dec.length - 1][1] + adj]);
      anaChart($("bcRate"), [{ main: true, label: BC_L[c][0], color: "#f2b01e", width: 2, pts: pts }], { h: 200, dec: 2, unit: " %", tags: true }); }
    if ($("bcExp") && M.H.filter(function (q) { return q.r12 != null || q.r6 != null || q.rate != null; }).length >= 2) anaChart($("bcExp"), [{ main: true, label: "dans 12 mois", color: "#ff5c4f", width: 2, pts: M.H.filter(function (q) { return q.r12 !== null && q.r12 !== undefined; }).map(function (q) { return [q.d, q.r12]; }) }, { label: "dans 6 mois", color: "#f2b01e", width: 1.6, pts: M.H.filter(function (q) { return q.r6 !== null && q.r6 !== undefined; }).map(function (q) { return [q.d, q.r6]; }) }, { label: "prochaine réunion", color: "#5aa9e6", width: 1.4, pts: M.H.filter(function (q) { return q.rate !== null && q.rate !== undefined; }).map(function (q) { return [q.d, q.rate]; }) }], { h: 200, dec: 2, unit: " %", tags: true });
  }
  /* ---------- Banques centrales : les outils détaillés (3 déc. 2026), même style que le reste ---------- */
  function bcDY(d) { var t = parseD(String(d).length === 7 ? d + "-01" : d); return String(d).length === 7 ? t.toLocaleDateString("fr-FR", { month: "long", year: "numeric" }) : t.toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" }); }
  function bcSer(id, mul) { var f = typeof fred === "function" ? fred(id) : null; return f && f.hist ? f.hist.map(function (p) { return [p[0], p[1] * (mul || 1)]; }) : []; }
  function bcChg(S, n) { if (S.length <= n) return null; return S[S.length - 1][1] - S[S.length - 1 - n][1]; }
  /* Membres de la Fed : ton de leurs déclarations (faucon = veut des taux plus hauts, colombe = plus bas) */
  function bcTabFed() {
    var F = AUTO.fedspeak; if (!F || !F.m) return '<section class="gxsec"><p class="hint">Déclarations des membres de la Fed en attente du robot.</p></section>';
    /* tendance de chacun d'après ses déclarations récentes : nombre de messages fermes (faucon) contre souples (colombe) */
    var PC = { faucon: [1, "#ff5c4f"], colombe: [-1, "#3ddc97"], neutre: [0, "#bdb6a6"] };
    var lean = function (m) { var q = m.post; if (q && q.p && PC[q.p]) return { k: PC[q.p][0], lab: q.p, col: PC[q.p][1], f: q.old ? "" : q.f || "", since: q.since, prev: q.prev, old: q.old, seen: q.seen };
      var h = m.hawk || 0, d = m.dove || 0, n = h + d; if (n < 1) return { k: 0, s: null, lab: "pas d'avis récent", col: "#8d877a", f: "" };
      var s = (h - d) / n, f = n >= 4 ? "fort" : "léger";
      return s > 0.3 ? { k: 1, s: s, lab: "faucon", col: "#ff5c4f", f: f } : s < -0.3 ? { k: -1, s: s, lab: "colombe", col: "#3ddc97", f: f } : { k: 0, s: s, lab: "neutre", col: "#bdb6a6", f: "" }; };
    var M = F.m.map(function (m) { return { m: m, l: lean(m) }; }), V = M.filter(function (x) { return x.m.voter; }), N = M.filter(function (x) { return !x.m.voter; });
    var hk = V.filter(function (x) { return x.l.k > 0; }), dv = V.filter(function (x) { return x.l.k < 0; }), nt = V.filter(function (x) { return x.l.k === 0; });
    /* ce que le marché attend pour la prochaine réunion (contrats à terme fed funds) */
    var FW = typeof fedWatchCalc === "function" ? fedWatchCalc() : null, nx = FW && FW.res[0], pu = 0, ph = 0, pd = 0;
    if (nx) nx.single.forEach(function (x) { if (x.s > 0) pu += x.p; else if (x.s < 0) pd += x.p; else ph += x.p; });
    var exp = !nx ? null : pu > Math.max(ph, pd) ? "hike" : pd > Math.max(ph, pu) ? "cut" : "hold", P = function (v) { return Math.round(v * 100) + " %"; };
    var expTxt = !nx ? "" : exp === "hike" ? "une <b>hausse</b> (" + P(pu) + ")" : exp === "cut" ? "une <b>baisse</b> (" + P(pd) + ")" : "un <b>maintien</b> (" + P(ph) + ")";
    /* qui pourrait voter contre ce que le marché attend : c'est de là que vient la surprise */
    var against = exp === "hike" ? dv : exp === "cut" ? hk : hk.concat(dv), nm = function (L) { return L.map(function (x) { return esc(x.m.last || x.m.n); }).join(", "); };
    var side = hk.length > dv.length + 2 ? 1 : dv.length > hk.length + 2 ? -1 : 0;
    var surp = !nx ? "Pricing du marché indisponible : impossible de mesurer le risque de surprise." :
      exp === "hike" && side > 0 ? "Le comité penche du même côté que le marché : <b>une hausse ne serait pas une surprise</b>. La surprise viendrait plutôt d'un <b>maintien</b> (baisse du dollar) ou d'un discours encore plus ferme que prévu (hausse du dollar)." :
      exp === "hike" ? "Le marché attend une hausse mais le comité n'est <b>pas clairement faucon</b> : risque de <b>surprise souple</b> (maintien), qui ferait baisser le dollar et monter l'or." :
      exp === "cut" && side < 0 ? "Le comité penche du même côté que le marché : <b>une baisse ne serait pas une surprise</b>. La surprise viendrait d'un <b>maintien</b> (hausse du dollar)." :
      exp === "cut" ? "Le marché attend une baisse mais le comité n'est <b>pas clairement colombe</b> : risque de <b>surprise ferme</b> (maintien), qui ferait monter le dollar." :
      side > 0 ? "Le marché attend un maintien alors que le comité <b>penche faucon</b> : risque de <b>surprise ferme</b> (hausse ou ton plus dur), favorable au dollar." :
      side < 0 ? "Le marché attend un maintien alors que le comité <b>penche colombe</b> : risque de <b>surprise souple</b> (baisse ou ton plus doux), défavorable au dollar." : "Le comité est partagé et le marché attend un maintien : la surprise dépendra surtout des chiffres publiés d'ici la réunion.";
    var sent = (nx ? "Prochaine réunion de la Fed le <b>" + bcDY(nx.d) + "</b> : le marché attend " + expTxt + ". " : "") + "Parmi les <b>" + V.length + " membres qui votent</b> cette année : <b class=\"down\">" + hk.length + " faucon" + (hk.length > 1 ? "s" : "") + "</b> (veulent des taux plus hauts), <b class=\"up\">" + dv.length + " colombe" + (dv.length > 1 ? "s" : "") + "</b> (veulent des taux plus bas), " + nt.length + " neutre" + (nt.length > 1 ? "s" : "") + " ou sans avis récent.";
    var chip = function (x) { return '<span class="bcchip" style="border-color:' + x.l.col + '"><b>' + esc(x.m.last || x.m.n) + "</b>" + (x.l.f ? ' <small style="color:' + x.l.col + '">' + x.l.f + "</small>" : "") + "</span>"; };
    var col = function (t, L, c) { return '<div class="bccol"><h4 style="color:' + c + '">' + t + " <small>(" + L.length + ")</small></h4>" + (L.length ? L.map(chip).join("") : '<p class="hint">personne</p>') + "</div>"; };
    var bar = function (x) { var h = x.m.hawk || 0, d = x.m.dove || 0, n = Math.max(1, h + d); return '<div class="bclean"><span class="bclh" style="width:' + Math.round(d / n * 100) + '%;background:#3ddc97"></span><span class="bclh" style="width:' + Math.round(h / n * 100) + '%;background:#ff5c4f"></span></div><small class="muted">' + d + " message" + (d > 1 ? "s" : "") + " souple" + (d > 1 ? "s" : "") + " · " + h + " ferme" + (h > 1 ? "s" : "") + "</small>"; };
    var card = function (x) { var m = x.m, it = (m.items || [])[0];
      return '<div class="bcmem"><div class="bch"><b>' + esc(m.n) + "</b>" + (m.voter ? '<span class="vpill" style="color:#f2b01e;border-color:#f2b01e">vote en ' + esc(String(F.year || "")) + "</span>" : '<small class="muted">ne vote pas cette année</small>') + '</div><small class="muted">' + esc(m.role || "") + '</small><div><span class="vpill" style="color:' + x.l.col + ";border-color:" + x.l.col + '">' + x.l.lab + (x.l.f ? " " + x.l.f : "") + "</span>" + (x.l.since ? ' <small class="muted">' + (x.l.old ? "dernière posture connue (vue le " + shortD(x.l.seen) + ")" : "depuis le " + shortD(x.l.since)) + (x.l.prev ? " · avant : " + esc(x.l.prev) : "") + "</small>" : "") + "</div>" + bar(x) +
        (it ? '<p><small class="muted">' + (it.d ? shortD(String(it.d).slice(0, 10)) + " · " : "") + esc(it.src || "") + "</small><br>" + (typeof gxFI === "function" ? gxFI({ t: it.t, l: it.l, ts: it.d }) : esc(it.t)) + "</p>" : '<p class="hint">Aucune déclaration relevée sur la période.</p>') + "</div>"; };
    var ord = function (a, b) { return (b.l.k - a.l.k) || (((b.m.hawk || 0) - (b.m.dove || 0)) - ((a.m.hawk || 0) - (a.m.dove || 0))); };
    return '<section class="gxsec"><h3>Membres de la Fed : qui vote et dans quel sens ?</h3><p>' + sent + '</p><div class="bccols">' + col("Colombes", dv, "#3ddc97") + col("Neutres ou sans avis", nt, "#bdb6a6") + col("Faucons", hk, "#ff5c4f") + "</div></section>" +
      '<section class="gxsec"><h3>D\'où peut venir la surprise ?</h3><p>' + surp + "</p>" + (nx && against.length ? '<p>Votants qui pourraient voter <b>contre</b> ce que le marché attend (« dissidence ») : <b>' + nm(against) + "</b>. Une ou plusieurs dissidences annoncent souvent un changement de cap aux réunions suivantes.</p>" : nx ? "<p>Aucun votant ne penche clairement contre ce que le marché attend : <b>décision probablement unanime</b>.</p>" : "") +
      '<p class="hint">Règle simple : le marché réagit à l\'écart entre ce qu\'il attend et ce qui est décidé ou dit. Une décision ou un ton <b>plus ferme</b> qu\'attendu fait monter le dollar et baisser l\'or ; <b>plus souple</b>, l\'inverse.</p></section>' +
      bcChgHtml(F) + '<section class="gxsec"><h3>Les votants, un par un</h3><div class="bcmems">' + V.slice().sort(ord).map(card).join("") + "</div></section>" +
      '<section class="gxsec"><h3>Les autres membres (ne votent pas cette année)</h3><p class="hint">Ils participent aux débats et leurs discours comptent, mais ils ne votent pas. Les présidents des Fed régionales votent par rotation.</p><div class="bcmems">' + N.slice().sort(ord).map(card).join("") + "</div>" +
      '<p class="hint">Tendance calculée automatiquement sur les titres des discours officiels et de la presse des ' + (F.since ? "messages depuis le " + shortD(F.since) : "3 dernières semaines") + ' : un message « ferme » parle de hausse, d\'inflation trop forte, de ne pas baisser ; « souple », de baisse ou de ralentissement. « Fort » = au moins 4 messages dans le même sens. Sources : ' + esc(F.src || "Fed, presse") + ", relevé du " + shortD(String(F.fetched || "").slice(0, 10)) + ".</p></section>";
  }
  /* changements de posture relevés par le robot (aussi envoyés en alerte sur le téléphone) */
  function bcChgHtml(F) {
    var C = F.chg || [], nm = { faucon: "faucon", colombe: "colombe", neutre: "neutre" }, col = { faucon: "#ff5c4f", colombe: "#3ddc97", neutre: "#bdb6a6" };
    var mv = function (c) { var o = { colombe: -1, neutre: 0, faucon: 1 }; return o[c.to] > o[c.from] ? ["plus ferme", "down", "favorable au dollar"] : ["plus souple", "up", "défavorable au dollar"]; };
    /* 11 déc. 2026 : message inhabituel = un membre dit l'inverse de sa posture habituelle (une colombe qui parle ferme, un faucon qui parle souple).
       C'est souvent plus important qu'un message attendu. Posture et ton viennent du relevé du robot (titres des discours et de la presse). */
    var P = F.post || {}, lim = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10), U = [];
    (F.m || []).forEach(function (m) {
      var po = P[m.last] && P[m.last].p, h = po === "colombe" ? -1 : po === "faucon" ? 1 : 0; if (!h) return;
      (m.items || []).forEach(function (it) { if (it.tone && it.tone === -h && String(it.d || "") >= lim) U.push({ m: m, it: it, po: po }); });
    });
    U.sort(function (a, b) { return (b.m.voter ? 1 : 0) - (a.m.voter ? 1 : 0) || String(b.it.d).localeCompare(String(a.it.d)); });
    var inh = '<section class="gxsec"><h3>Messages inhabituels (7 derniers jours)</h3><p>Un membre qui dit l’inverse de son habitude compte plus qu’un message attendu : une colombe qui parle ferme, ou un faucon qui parle souple. Un votant pèse plus qu’un non-votant.</p>' +
      (U.length ? '<div class="tbl"><table class="gxt"><thead><tr><th>Date</th><th>Membre</th><th>Habitude → ce message</th><th>Titre</th></tr></thead><tbody>' + U.slice(0, 12).map(function (u) {
        return "<tr><td>" + shortD(u.it.d) + "</td><td><b>" + esc(u.m.n) + "</b>" + (u.m.voter ? ' <span class="vpill" style="color:#f2b01e;border-color:#f2b01e">votant</span>' : " <small class=\"muted\">non votant</small>") + '</td><td><span style="color:' + col[u.po] + '">' + nm[u.po] + '</span> → <b style="color:' + (u.it.tone > 0 ? col.faucon : col.colombe) + '">' + (u.it.tone > 0 ? "message ferme" : "message souple") + "</b></td><td>" + (u.it.l ? '<a href="' + esc(u.it.l) + '" target="_blank" rel="noopener">' + esc(u.it.t) + "</a>" : esc(u.it.t)) + ' <small class="muted">' + esc(u.it.src || "") + "</small></td></tr>";
      }).join("") + "</tbody></table></div>" : '<p class="hint">Aucun message inhabituel ces 7 derniers jours : chaque membre parle comme d’habitude.</p>') + "</section>";
    return inh + '<section class="gxsec"><h3>Changements de posture</h3>' + (C.length ? "<p>Quand un membre change de camp, surtout un votant, le comité peut basculer : c'est souvent le premier signe d'une surprise. Chaque changement est aussi envoyé en alerte sur votre téléphone (ntfy).</p>" + '<div class="tbl"><table class="gxt"><thead><tr><th>Date</th><th>Membre</th><th>Changement</th><th>Effet</th></tr></thead><tbody>' +
      C.map(function (c) { var m = mv(c); return "<tr><td>" + shortD(c.d) + "</td><td><b>" + esc(c.n) + "</b>" + (c.voter ? ' <span class="vpill" style="color:#f2b01e;border-color:#f2b01e">votant</span>' : "") + '</td><td><span style="color:' + col[c.from] + '">' + nm[c.from] + '</span> → <b style="color:' + col[c.to] + '">' + nm[c.to] + '</b><br><small class="muted">' + esc(c.why || "") + '</small></td><td class="' + m[1] + '">' + m[0] + " : " + m[2] + "</td></tr>"; }).join("") + "</tbody></table></div>"
      : '<p class="hint">Aucun changement de posture relevé pour l\'instant. Le robot compare la posture de chaque membre à chaque relevé (toutes les 2 heures environ) ; dès qu\'un membre change de camp, il apparaît ici et une alerte part sur votre téléphone.</p>') + "</section>";
  }
  /* Votes de la Banque d'Angleterre : un comité partagé annonce souvent un changement */
  function bcTabVotes() {
    var B = AUTO.cbtools && AUTO.cbtools.boe_votes; if (!B || !B.length) return '<section class="gxsec"><p class="hint">Votes de la Banque d\'Angleterre en attente du robot.</p></section>';
    var rows = B.map(function (v) { var m = String(v.split || "").match(/(\d+)\D+(\d+)(?:\D+(\d+))?/), a = m ? +m[1] : null, b = m ? +m[2] : 0, c = m && m[3] ? +m[3] : 0, t = v.txt || "", act = /increase|raise/i.test(t) ? ["hausse", "down"] : /reduce|cut|lower/i.test(t) ? ["baisse", "up"] : ["maintien", ""], to = t.match(/to ([\d.]+)%/);
      return { d: v.d, a: a, b: b + c, act: act, to: to ? to[1] : null, url: v.url, unan: !(b + c) }; });
    var L = rows[0], sent = L ? "Dernière réunion (" + bcDY(L.d) + ") : <b class=\"" + L.act[1] + "\">" + L.act[0] + "</b>" + (L.to ? " (taux à " + L.to.replace(".", ",") + " %)" : "") + ", vote <b>" + (L.unan ? "unanime" : L.a + " contre " + L.b) + "</b>. " + (L.unan ? "Un comité uni : peu de chance de changement de cap rapide." : "Un comité divisé : les membres en minorité montrent dans quel sens la prochaine décision pourrait aller.") : "";
    return '<section class="gxsec"><h3>Banque d\'Angleterre : les votes du comité</h3><p>' + sent + '</p><div class="tbl"><table class="gxt"><thead><tr><th>Réunion</th><th>Décision</th><th>Vote</th><th>Répartition</th></tr></thead><tbody>' + rows.map(function (r) { var tot = (r.a || 0) + r.b || 1;
      return "<tr><td>" + bcDY(r.d) + '</td><td><b class="' + r.act[1] + '">' + r.act[0] + "</b>" + (r.to ? ' <small class="muted">à ' + r.to.replace(".", ",") + " %</small>" : "") + '</td><td class="num">' + (r.a === null ? "–" : r.unan ? "unanime (" + r.a + "–0)" : r.a + "–" + r.b) + '</td><td><span class="bcvote"><i style="width:' + Math.round((r.a || 0) / tot * 100) + '%"></i></span></td></tr>'; }).join("") + '</tbody></table></div><p class="hint">Barre : part du comité qui a voté pour la décision (9 membres). Source : procès-verbaux officiels de la Banque d\'Angleterre.</p></section>';
  }
  /* Projections officielles : où la Fed et la BCE voient l'économie et leurs taux */
  function bcTabProj() {
    var P = AUTO.projections || {}, F = P.fed, E = P.ecb, h = "";
    if (F && F.median) { var R = F.median.rows, Y = F.median.years, lab = { ffr: "Taux de la Fed (fin d'année)", pce: "Inflation (PCE)", core: "Inflation sous-jacente", unemp: "Chômage", gdp: "Croissance" };
      var ff = R.ffr && R.ffr.v, sent = ff ? "Selon la médiane des membres (" + shortD(F.date) + "), le taux de la Fed serait à <b>" + fmt(ff[0], 2) + " %</b> fin " + Y[0] + ", <b>" + fmt(ff[1], 2) + " %</b> fin " + Y[1] + " et <b>" + fmt(ff[2], 2) + " %</b> fin " + Y[2] + (R.ffr.prev && R.ffr.prev[1] !== null ? " (contre " + fmt(R.ffr.prev[1], 2) + " % pour " + Y[1] + " à la réunion précédente : " + (ff[1] > R.ffr.prev[1] ? '<b class="down">plus de hausses prévues</b>' : ff[1] < R.ffr.prev[1] ? '<b class="up">moins de hausses prévues</b>' : "inchangé") + ")" : "") + "." : "";
      h += '<section class="gxsec"><h3>Fed : ses propres prévisions</h3><p>' + sent + '</p><div class="tbl"><table class="gxt"><thead><tr><th></th>' + Y.map(function (y) { return '<th class="r">' + esc(y === "Longer run" ? "long terme" : y) + "</th>"; }).join("") + "</tr></thead><tbody>" +
        ["ffr", "pce", "core", "unemp", "gdp"].filter(function (k) { return R[k]; }).map(function (k) { return "<tr><td>" + lab[k] + "</td>" + R[k].v.map(function (v, i) { var pv = R[k].prev && R[k].prev[i]; return '<td class="r num">' + (v === null ? "–" : fmt(v, 1) + " %") + (pv !== null && pv !== undefined && v !== null && v !== pv ? ' <small class="' + (v > pv ? "down" : "up") + '">(' + (v > pv ? "↑" : "↓") + ")</small>" : "") + "</td>"; }).join("") + "</tr>"; }).join("") +
        '</tbody></table></div><p class="hint">↑ / ↓ : prévision relevée ou abaissée depuis la réunion précédente. <a href="' + esc(F.url) + '" target="_blank" rel="noopener">source officielle</a></p>' + (F.dots ? '<h4>Le « dot plot » : où chaque membre voit le taux</h4><div class="uchart" id="bcDots"></div><p class="hint">Chaque point = un membre ; plus il y a de membres sur un niveau, plus le point est gros.</p>' : "") + "</section>"; }
    if (E && E.tbl) { var T = E.tbl, lb = { hicp: "Inflation", core: "Inflation sous-jacente", gdp: "Croissance", unemp: "Chômage" };
      h += '<section class="gxsec"><h3>BCE : ses prévisions</h3><p>Projections des équipes de la BCE (' + esc(E.latest) + ") : inflation à <b>" + fmt(T.rows.hicp[1], 1) + " %</b> en " + T.years[1] + " puis " + fmt(T.rows.hicp[2], 1) + " % en " + T.years[2] + " et " + fmt(T.rows.hicp[3], 1) + " % en " + T.years[3] + (T.rows.hicp[3] <= 2.1 ? " : retour vers la cible de 2 %, la BCE n'a pas besoin de monter beaucoup plus." : " : encore au-dessus de la cible de 2 %.") + '</p><div class="tbl"><table class="gxt"><thead><tr><th></th>' + T.years.map(function (y) { return '<th class="r">' + y + "</th>"; }).join("") + "</tr></thead><tbody>" +
        ["hicp", "core", "gdp", "unemp"].filter(function (k) { return T.rows[k]; }).map(function (k) { return "<tr><td>" + lb[k] + "</td>" + T.rows[k].map(function (v) { return '<td class="r num">' + (v === null ? "–" : fmt(v, 1) + " %") + "</td>"; }).join("") + "</tr>"; }).join("") + '</tbody></table></div><p class="hint"><a href="' + esc(E.url) + '" target="_blank" rel="noopener">source officielle</a></p></section>'; }
    return h || '<section class="gxsec"><p class="hint">Projections en attente du robot.</p></section>';
  }
  function bcDotsSvg(D) {
    var Y = D.years, L = D.levels, W = Math.max(320, SD.W || 700), H = 260, pl = 50, pr = 10, pt = 10, pb = 26, lo = Math.min.apply(null, L.map(function (x) { return x[0]; })), hi = Math.max.apply(null, L.map(function (x) { return x[0]; })), cw = (W - pl - pr) / Y.length;
    var Yp = function (v) { return pt + (1 - (v - lo) / ((hi - lo) || 1)) * (H - pt - pb); }, g = "";
    L.forEach(function (x) { if (Math.round(x[0] * 8) % 2 === 0) g += '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + Yp(x[0]).toFixed(1) + '" y2="' + Yp(x[0]).toFixed(1) + '" stroke="rgba(255,255,255,.06)"/><text x="' + (pl - 6) + '" y="' + (Yp(x[0]) + 3).toFixed(1) + '" text-anchor="end" class="ksvt">' + fmt(x[0], 2) + " %</text>"; });
    var dots = ""; Y.forEach(function (y, j) { var cx = pl + cw * j + cw / 2; L.forEach(function (x) { var n = x[j + 1]; if (!n) return; dots += '<circle cx="' + cx.toFixed(1) + '" cy="' + Yp(x[0]).toFixed(1) + '" r="' + (3 + Math.sqrt(n) * 2.2).toFixed(1) + '" fill="#f2b01e" opacity=".85"><title>' + y + " : " + n + " membre(s) à " + fmt(x[0], 3) + " %</title></circle>" + (n > 1 ? '<text x="' + (cx + 12 + Math.sqrt(n) * 2).toFixed(1) + '" y="' + (Yp(x[0]) + 3).toFixed(1) + '" class="ksvt">' + n + "</text>" : ""); });
      dots += '<text x="' + cx.toFixed(1) + '" y="' + (H - 6) + '" text-anchor="middle" class="ksvt">' + esc(y === "Longer run" ? "long terme" : y) + "</text>"; });
    return '<svg class="sdsvg" viewBox="0 0 ' + W + " " + H + '">' + g + dots + "</svg>";
  }
  /* Taux neutre r* : le taux qui ne freine ni ne stimule l'économie */
  function bcTabNeutre() {
    var R = AUTO.cbtools && AUTO.cbtools.rstar; if (!R || !R.s) return '<section class="gxsec"><p class="hint">Taux neutre en attente du robot.</p></section>';
    var us = R.s.US || [], lastR = us.length ? us[us.length - 1][1] : null, ff = bcRate("USD"), core = AUTO.derived && AUTO.derived.us_pce_core, real = ff && core ? ff.v - core.v : null;
    var sent = lastR !== null ? "Le taux neutre « réel » des États-Unis est estimé à <b>" + fmt(lastR, 2) + " %</b> (modèle de la Fed de New York, " + esc(R.final || "") + ")." + (real !== null ? " Le taux réel actuel de la Fed (taux directeur " + fmt(ff.v, 2) + " % moins inflation sous-jacente " + fmt(core.v, 2) + " %) est de <b>" + fmt(real, 2) + " %</b> : " + (real > lastR + 0.5 ? "<b class=\"down\">au-dessus du neutre, la Fed freine l'économie</b> (politique restrictive)." : real < lastR - 0.5 ? "<b class=\"up\">sous le neutre, la Fed stimule l'économie</b> (politique accommodante)." : "proche du neutre : ni frein ni accélérateur.") : "") : "";
    return '<section class="gxsec"><h3>Le taux neutre : la Fed freine-t-elle ou accélère-t-elle ?</h3><p>' + sent + '</p><div class="uchart" id="bcRstar"></div><p class="hint">Le taux neutre (r*) est le taux d\'intérêt réel qui ne freine ni ne stimule l\'économie. Estimations trimestrielles Holston-Laubach-Williams (Fed de New York) pour les États-Unis, la zone euro et le Canada.</p></section>';
  }
  /* Liquidité : la taille des bilans des banques centrales (plus d'argent en circulation soutient les actions et l'or) */
  function bcTabLiq() {
    var A = bcSer("WALCL", 1e-3), T = bcSer("WTREGEN"), R = bcSer("RRPONTSYD"), RS = bcSer("WRESBAL");
    var net = []; if (A.length && T.length) { var tm = {}, rm = {}; T.forEach(function (p) { tm[p[0]] = p[1]; }); R.forEach(function (p) { rm[p[0]] = p[1]; }); var lt = null, lr = 0; A.forEach(function (p) { if (tm[p[0]] !== undefined) lt = tm[p[0]]; var rr = rm[p[0]]; if (rr !== undefined) lr = rr; if (lt !== null) net.push([p[0], p[1] - lt - lr]); }); }
    var c4 = bcChg(net, 4), last = net.length ? net[net.length - 1] : null;
    var sent = last ? "Liquidité nette de la Fed (bilan − compte du Trésor − prises en pension) : <b class=\"num\">" + fmt(last[1] / 1000, 2) + " billions $</b> au " + shortD(last[0]) + (c4 !== null ? ", <b class=\"" + (c4 >= 0 ? "up" : "down") + "\">" + (c4 >= 0 ? "+" : "−") + fmt(Math.abs(c4), 0) + " milliards $</b> en 4 semaines : " + (c4 > 50 ? "plus d'argent dans le système, un vent porteur pour les actions et l'or." : c4 < -50 ? "moins d'argent dans le système, un vent contraire pour les actions et l'or." : "à peu près stable.") : "") : "";
    var tile = function (lab, S, unit, mul, dec) { if (!S.length) return ""; var v = S[S.length - 1], c = bcChg(S, 4); return kTile(lab, fmt(v[1] * (mul || 1), dec === undefined ? 0 : dec) + unit, (c === null ? "" : (c >= 0 ? "+" : "−") + fmt(Math.abs(c) * (mul || 1), dec === undefined ? 0 : dec) + unit + " en 4 sem. · ") + shortD(v[0]), c > 0 ? "up" : c < 0 ? "down" : ""); };
    var ecb = bcSer("ECBASSETSW"), boj = bcSer("JPNASSETS");
    return '<section class="gxsec"><h3>Liquidité : combien d\'argent les banques centrales mettent dans le système</h3><p>' + sent + '</p><div class="ksts">' + tile("Bilan de la Fed", A, " Md $") + tile("Réserves des banques", RS, " Md $") + tile("Compte du Trésor (TGA)", T, " Md $") + tile("Prises en pension (RRP)", R, " Md $", 1, 1) + tile("Bilan de la BCE", ecb, " Md €") + tile("Bilan de la BoJ", boj, " billions ¥", 1, 1) + "</div>" +
      kInterHtml("bcLiq", "Liquidité nette de la Fed (milliards de dollars)", 4) + '<p class="hint">Quand la Fed achète des titres (son bilan grossit) ou que le Trésor dépense son compte, plus d\'argent circule : historiquement favorable aux actifs risqués et à l\'or. Données hebdomadaires (Fed H.4.1, FRED).</p></section>';
  }
  /* Japon : interventions du ministère des Finances pour soutenir le yen */
  function bcTabJp() {
    var M = AUTO.cbtools && AUTO.cbtools.mof; if (!M || !M.last) return '<section class="gxsec"><p class="hint">Interventions du Japon en attente du robot.</p></section>';
    var q = LIVE && LIVE.q && LIVE.q["JPY="], uj = q && q.v, R = (M.recent || []).slice().reverse().slice(0, 10), sold = function (p) { return /dollar \(sold\)/i.test(p) ? ["achat de yens", "up"] : ["vente de yens", "down"]; };
    var sent = "Dernière intervention : <b>" + bcDY(M.last.d) + "</b>, " + fmt(M.last.bn_yen / 1000, 1) + " billions de yens (" + sold(M.last.pair)[0] + ", pour faire remonter le yen)." + (uj ? " USD/JPY est à <b class=\"num\">" + fmt(uj, 2) + "</b> : " + (uj >= 158 ? "<b class=\"down\">dans la zone où le Japon est déjà intervenu (au-dessus de 158)</b>, risque d'intervention surprise qui ferait chuter USD/JPY de plusieurs yens en quelques minutes." : uj >= 152 ? "en approche de la zone sensible (158-162)." : "loin de la zone d'intervention.") : "");
    return '<section class="gxsec"><h3>Japon : le ministère des Finances intervient-il pour le yen ?</h3><p>' + sent + '</p><div class="tbl"><table class="gxt"><thead><tr><th>Date</th><th class="r">Montant</th><th>Action</th></tr></thead><tbody>' + R.map(function (r) { var s = sold(r.pair); return "<tr><td>" + bcDY(r.d) + '</td><td class="r num">' + fmt(r.bn_yen / 1000, 2) + ' billions ¥</td><td><span class="' + s[1] + '">' + s[0] + "</span></td></tr>"; }).join("") + '</tbody></table></div><p class="hint">Source officielle : ministère des Finances du Japon (données publiées avec retard). Une intervention fait souvent bouger USD/JPY de 3 à 5 yens en quelques heures.</p></section>';
  }
  /* Zone euro : les taux de la BCE et les salaires négociés (ce qui fait l'inflation de demain) */
  function bcTabZe() {
    var G = AUTO.eu_guide && AUTO.eu_guide.ecb, dfr = typeof fred === "function" ? fred("ECBDFR") : null; if (!G) return '<section class="gxsec"><p class="hint">Données de la BCE en attente du robot.</p></section>';
    var t = function (lab, x, dec, sub) { return x ? kTile(lab, fmt(x.v, dec) + " %", (sub || "") + (x.asof ? shortD(srcDate(x.asof)) : ""), "") : ""; };
    var w = G.negwage, sent = (dfr ? "Taux de dépôt de la BCE (le taux qui compte) : <b>" + fmt(dfr.v, 2) + " %</b>. " : "") + (G.estr ? "Le taux au jour le jour (€STR) est à <b>" + fmt(G.estr.v, 3) + " %</b>. " : "") + (w ? "Salaires négociés : <b>" + fmt(w.v, 2) + " %</b> sur un an (" + esc(w.asof) + ") : " + (w.v > 3.5 ? "<b class=\"down\">forte hausse des salaires, elle entretient l'inflation</b>." : w.v < 2.5 ? "<b class=\"up\">salaires calmes, l'inflation devrait refluer</b>." : "hausse modérée.") : "");
    return '<section class="gxsec"><h3>Zone euro : les taux de la BCE</h3><p>' + sent + '</p><div class="ksts">' + (dfr ? kTile("Taux de dépôt", fmt(dfr.v, 2) + " %", shortD(dfr.asof), "") : "") + t("Refinancement", G.mro, 2) + t("Prêt marginal", G.mlf, 2) + t("€STR (jour le jour)", G.estr, 3) + (w ? kTile("Salaires négociés", fmt(w.v, 2) + " %", "sur un an · " + esc(w.asof), w.v > 3.5 ? "down" : "") : "") + '</div><div class="uchart" id="bcEstr"></div>' + (w && w.hist ? '<h4>Salaires négociés (hausse sur un an)</h4><div class="uchart" id="bcWage"></div>' : "") + '<p class="hint">Sources : BCE (taux et €STR), salaires négociés (BCE, trimestriel).</p></section>';
  }
  function bcCharts2() {
    var R = AUTO.cbtools && AUTO.cbtools.rstar, P = AUTO.projections && AUTO.projections.fed, G = AUTO.eu_guide && AUTO.eu_guide.ecb;
    if ($("bcRstar") && R && R.s) { var col = { US: "#f2b01e", EA: "#5aa9e6", CA: "#c9a0ff" }, nm = { US: "États-Unis", EA: "zone euro", CA: "Canada" }; anaChart($("bcRstar"), Object.keys(R.s).map(function (k, i) { return { main: !i, label: nm[k] || k, color: col[k] || "#bdb6a6", width: 1.8, pts: R.s[k] }; }), { h: 230, dec: 2, unit: " %", tags: true }); }
    if ($("bcDots") && P && P.dots) $("bcDots").innerHTML = bcDotsSvg(P.dots);
    if ($("bcLiq")) { var A = bcSer("WALCL", 1e-3), T = bcSer("WTREGEN"), Rr = bcSer("RRPONTSYD"), tm = {}, rm = {}, lt = null, lr = 0, net = []; T.forEach(function (p) { tm[p[0]] = p[1]; }); Rr.forEach(function (p) { rm[p[0]] = p[1]; });
      A.forEach(function (p) { if (tm[p[0]] !== undefined) lt = tm[p[0]]; if (rm[p[0]] !== undefined) lr = rm[p[0]]; if (lt !== null) net.push([p[0], p[1] - lt - lr]); });
      if (net.length > 2) kInterDraw("bcLiq", [{ main: true, label: "Liquidité nette", color: "#3ddc97", width: 2, pts: net }, { label: "Bilan de la Fed", color: "#5aa9e6", width: 1.4, pts: A }], { maN: 4, dec: 0, h: 240 }); }
    if ($("bcEstr") && G && G.estr && G.estr.hist) anaChart($("bcEstr"), [{ main: true, label: "€STR", color: "#5aa9e6", width: 1.8, pts: G.estr.hist }].concat(G.mro && G.mro.hist ? [{ label: "refinancement", color: "#f2b01e", width: 1.4, pts: G.mro.hist }] : []), { h: 180, dec: 3, unit: " %", tags: true });
    if ($("bcWage") && G && G.negwage && G.negwage.hist) anaChart($("bcWage"), [{ main: true, label: "salaires", color: "#ff5c4f", width: 2, dots: true, pts: G.negwage.hist.map(function (p) { return [srcDate(p[0]), p[1]]; }) }], { h: 170, dec: 2, unit: " %", tags: true });
  }
  /* Paris sur la Fed (Kalshi, marché de prédiction réglementé aux États-Unis) : décision attendue à chaque réunion */
  function bcTabPari() {
    var K = AUTO.markets && AUTO.markets.kalshi; if (!K || !K.length) return '<section class="gxsec"><p class="hint">Paris Kalshi en attente du robot.</p></section>';
    var today = new Date().toISOString().slice(0, 10), ev = {};
    K.forEach(function (x) { if (x.s === "KXFEDDECISION" && x.p !== null && (x.close || "") >= today) (ev[x.ev] = ev[x.ev] || []).push(x); });
    var E = Object.keys(ev).sort(function (a, b) { return ev[a][0].close < ev[b][0].close ? -1 : 1; }).slice(0, 4);
    if (!E.length) return '<section class="gxsec"><p class="hint">Aucun pari ouvert sur les prochaines réunions de la Fed.</p></section>';
    var lab = function (o) { var t = String(o || ""); return /maintain|0bps/i.test(t) ? ["maintien", "#bdb6a6"] : /hike.*>\s*25|hike >25/i.test(t) ? ["hausse de plus de 0,25 pt", "#ff5c4f"] : /hike/i.test(t) ? ["hausse de 0,25 pt", "#f29a90"] : /cut.*>\s*25|cut >25/i.test(t) ? ["baisse de plus de 0,25 pt", "#3ddc97"] : /cut/i.test(t) ? ["baisse de 0,25 pt", "#8fd9b6"] : [typeof kalshiOut === "function" ? kalshiOut(t) : t, "#bdb6a6"]; };
    var first = ev[E[0]].slice().sort(function (a, b) { return b.p - a.p; })[0];
    var sent = "Pour la prochaine réunion de la Fed (vote le " + shortD(first.close) + "), les parieurs donnent <b>" + Math.round(first.p * 100) + " %</b> à <b>" + lab(first.o)[0] + "</b>. Ces probabilités viennent de paris en argent réel ; elles complètent celles calculées sur les contrats à terme (onglet « Une banque en détail »).";
    return '<section class="gxsec"><h3>Fed : ce que parient les marchés de prédiction</h3><p>' + sent + "</p>" + E.map(function (k) { var L = ev[k].slice().sort(function (a, b) { return b.p - a.p; }).slice(0, 5);
      return '<div class="bcpari"><h4>Réunion du ' + shortD(L[0].close) + '</h4>' + L.map(function (x) { var l = lab(x.o), pc = Math.round(x.p * 100);
        return '<div class="bcpr"><span>' + esc(l[0]) + '</span><span class="bcpb"><i style="width:' + pc + "%;background:" + l[1] + '"></i></span><b class="num">' + pc + " %</b></div>"; }).join("") + "</div>"; }).join("") +
      '<p class="hint">Source : Kalshi (marché de prédiction réglementé aux États-Unis), relevé par le robot. Prix moyen entre l\'offre et la demande ; un pari peu échangé peut être imprécis.</p></section>';
  }
  function bcTabLearn() {
    return '<section class="gxsec"><h3>Pourquoi les banques centrales comptent tant</h3><ul class="gxlist"><li><b>Le taux directeur</b> est le prix de l\'argent dans une monnaie. Plus il est haut, plus placer son argent dans cette monnaie rapporte : les capitaux arrivent, la monnaie monte.</li><li><b>Ce qui fait bouger le marché, c\'est la surprise</b> : une hausse déjà attendue à 99 % ne fait presque rien ; une décision inattendue fait bouger fortement la devise.</li><li><b>On compare toujours à la Fed</b> : EUR/USD dépend de l\'écart entre la BCE et la Fed. Si la BCE monte plus vite que la Fed, l\'euro a un avantage.</li><li><b>Pour l\'or</b> : des taux américains qui montent pèsent sur l\'or (il ne rapporte pas d\'intérêts) ; des baisses le soutiennent.</li></ul></section>' +
      '<section class="gxsec"><h3>Comment lire cette rubrique</h3><ul class="gxlist"><li><b>Taux directeur</b> : le taux actuel et la date du dernier changement.</li><li><b>« Le marché parie sur… »</b> : la probabilité de la prochaine décision, calculée à partir des contrats à terme sur les taux courts.</li><li><b>Attendu sur 12 mois</b> : où le marché voit le taux dans un an ; la différence avec aujourd\'hui dit si la banque est plutôt en train de monter (« faucon ») ou de baisser (« colombe ») ses taux.</li><li><b>Inflation contre cible</b> : une inflation au-dessus de la cible pousse la banque à monter ses taux.</li></ul></section>';
  }
  document.addEventListener("click", function (e) { var t = e.target.closest && e.target.closest("[data-bctab],[data-bcsel],[data-bcc]"); if (!t) return; e.preventDefault();
    var was = BC.tab; if (t.dataset.bctab) BC.tab = t.dataset.bctab; else { BC.c = t.dataset.bcsel || t.dataset.bcc; BC.tab = "banque"; }
    bcSave(); bcRender(); if (!t.dataset.bctab) ficheFx($("bcx")); else if (was === "banque" && BC.tab !== "banque") ficheBack($("bcx")); if (t.dataset.bcsel) { var b = $("bcx"); if (b && b.scrollIntoView) b.scrollIntoView({ block: "start" }); } });
  /* ---------- Taux et courbes (refait le 3 déc. 2026) : les taux maintenant, courbes, règle de Taylor, zone euro, écarts entre pays ---------- */
  var TC = { tab: "now", cmp: "m1", per: 182, rper: 365 }, TC_CV = {};
  try { TC.tab = localStorage.getItem("mf-tc") || "now"; var tq = JSON.parse(localStorage.getItem("mf-tc2") || "{}"); ["cmp", "per", "rper"].forEach(function (k) { if (tq[k]) TC[k] = tq[k]; }); } catch (x) { /* facultatif */ }
  function tcSave() { try { localStorage.setItem("mf-tc", TC.tab); localStorage.setItem("mf-tc2", JSON.stringify({ cmp: TC.cmp, per: TC.per, rper: TC.rper })); } catch (x) { /* facultatif */ } }
  function tcCut(pts, days) { if (!pts || !pts.length) return []; var last = Date.parse(String(pts[pts.length - 1][0]).slice(0, 10)), cut = last - days * 864e5; return pts.filter(function (r) { return Date.parse(String(r[0]).slice(0, 10)) >= cut; }); }
  function tcSeg(attr, cur, list) { return '<div class="seg tcseg" role="group">' + list.map(function (o) { return '<button type="button" ' + attr + '="' + o[0] + '" aria-pressed="' + (String(cur) === String(o[0])) + '">' + o[1] + "</button>"; }).join("") + "</div>"; }
  var TC_NM = { now: "aujourd'hui", w1: "il y a 1 sem.", m1: "il y a 1 mois", m3: "il y a 3 mois" };
  function tcRef() { return TC.cmp === "all" ? "m1" : TC.cmp; }
  function tcCv(k) { var c = AUTO && AUTO.curves && AUTO.curves[k]; return c && c.now ? c : null; }
  function tcAt(c, lab, key) { var i = c.tenors.indexOf(lab); return i >= 0 && c[key] ? c[key].v[i] : null; }
  function tcPb(v) { return v === null || v === undefined ? "–" : (v > 0 ? "+" : v < 0 ? "−" : "") + fmt(Math.abs(v), 0) + " pb"; }
  /* ---------- Pricing de la Fed en direct (3 déc. 2026), comme CME FedWatch : contrats à terme fed funds, réunion par réunion, repricing séance par séance ---------- */
  var FZ = { j: null, err: "", busy: false, timer: null, cmp: "d1", sel: null, memo: null };
  try { var fzq = JSON.parse(localStorage.getItem("mf-fz") || "{}"); if (fzq.cmp) FZ.cmp = fzq.cmp; } catch (x) { /* facultatif */ }
  function fzSave() { try { localStorage.setItem("mf-fz", JSON.stringify({ cmp: FZ.cmp })); } catch (x) { /* facultatif */ } }
  function fzOn() { return curBr === "taux" && TC.tab === "pricing" && !document.hidden; }
  function fzPoll() {
    if (FZ.busy) return; FZ.busy = true;
    fetch("https://macro-agent.philippembulu1.workers.dev/z", { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) { FZ.busy = false; if (j && j.z && Object.keys(j.z).length >= 4) { FZ.j = j; FZ.err = ""; FZ.memo = null; } else FZ.err = "relais sans cotations"; if (fzOn()) fzDraw(); })
      .catch(function () { FZ.busy = false; FZ.err = "relais indisponible"; if (fzOn() && !FZ.j) fzDraw(); });
  }
  function fzStart() { if (!FZ.timer) FZ.timer = setInterval(function () { if (fzOn()) fzPoll(); }, 60000); fzPoll(); }
  /* contrats du robot (clôtures de chaque séance) + cotation en direct du relais pour la séance du jour */
  function fzZq() {
    var Z = AUTO && AUTO.zq, L = FZ.j && FZ.j.z, o = {}; if (!Z) return null;
    Object.keys(Z).forEach(function (ym) { var z = Z[ym]; o[ym] = { p: z.p, t: z.t, sym: z.sym, h: (z.h || []).slice() }; });
    if (L) Object.keys(L).forEach(function (ym) { var q = L[ym]; if (!q || !q.t) return; var d = new Date(q.t - 5 * 3600e3).toISOString().slice(0, 10), z = o[ym] || (o[ym] = { sym: q.sym, h: [] });
      z.h = z.h.filter(function (r) { return r[0] < d; }).concat([[d, q.v]]); z.p = q.v; z.t = new Date(q.t).toISOString(); });
    return o;
  }
  function fzWith(fn) { var keep = AUTO.zq; AUTO.zq = fzZq(); try { return fn(); } finally { AUTO.zq = keep; } }
  function fzCalc() {
    if (FZ.memo) return FZ.memo; if (!AUTO || !AUTO.zq) return null;
    var M = fzWith(function () {
      var F = fedWatchCalc(); if (!F) return null; var ds = zqDates(), by = {};
      ds.forEach(function (d) { by[d] = fedWatchCalc(d); });
      return { F: F, ds: ds, by: by };
    });
    FZ.memo = M; return M;
  }
  function fzAt(G, d) { if (!G) return null; var r = G.res.filter(function (x) { return x.d === d; })[0]; return r ? r.rate : null; }
  function fzRef(M, k) { var ds = M.ds, n = ds.length; return k === "d1" ? ds[n - 2] : k === "w1" ? ds[Math.max(0, n - 6)] : ds[0]; }
  var FZ_NM = { d1: "la veille", w1: "il y a 1 semaine", m1: "il y a 1 mois" };
  function fzLab(d) { var t = parseD(d); return t.toLocaleDateString("fr-FR", { day: "numeric", month: "short" }) + (t.getFullYear() !== new Date().getFullYear() ? " " + String(t.getFullYear()).slice(2) : ""); }
  function fzHtml() {
    var M = fzCalc(); if (!M) return '<section class="gxsec"><h3>Fed : ce que le marché attend</h3><p class="hint">Contrats à terme fed funds pas encore relevés par le robot.</p></section>';
    var F = M.F, rows = F.res.slice(0, 9), live = FZ.j && FZ.j.z && Object.keys(FZ.j.z).length >= 4, ref = fzRef(M, FZ.cmp === "all" ? "d1" : FZ.cmp);
    if (!FZ.sel || !rows.some(function (r) { return r.d === FZ.sel; })) FZ.sel = rows[0].d;
    var P = function (v) { return Math.round(v * 100) + " %"; }, one = function (r) { var u = 0, h = 0, d = 0; r.single.forEach(function (x) { if (x.s > 0) u += x.p; else if (x.s < 0) d += x.p; else h += x.p; }); return { u: u, h: h, d: d }; };
    var rng = function (s) { var u = F.up + s * 0.25; return fmt(u - 0.25, 2) + "–" + fmt(u, 2) + " %"; };
    var top = function (r) { var b = r.cumul[0]; r.cumul.forEach(function (x) { if (x.p > b.p) b = x; }); return b; };
    var r0 = rows[0], o0 = one(r0), far = rows.filter(function (r) { return parseD(r.d) - Date.now() < 370 * 864e5; }).pop() || rows[rows.length - 1];
    var cumFar = (far.rate - F.effr) * 100, nCut = Math.round(-cumFar / 25);
    var rep = function (k) { var d = fzRef(M, k), G = M.by[d], a = fzAt(G, far.d); return a === null ? null : (far.rate - a) * 100; }, rd = rep("d1"), rw = rep("w1"), rm = rep("m1");
    var lead = o0.h >= Math.max(o0.u, o0.d) ? "un <b>maintien</b> des taux (" + P(o0.h) + ")" : o0.d > o0.u ? "une <b>baisse</b> des taux (" + P(o0.d) + ")" : "une <b>hausse</b> des taux (" + P(o0.u) + ")";
    var sent = "Pour la prochaine réunion (" + fzLab(r0.d) + "), le marché parie sur " + lead + ". D'ici " + fzLab(far.d) + ", il attend <b>" + tcPb(cumFar) + "</b>" + (Math.abs(nCut) >= 1 ? " (environ " + Math.abs(nCut) + " " + (nCut > 0 ? "baisse" : "hausse") + (Math.abs(nCut) > 1 ? "s" : "") + " de 0,25)" : " (pas de changement net)") + ". " +
      (rw !== null ? "Depuis une semaine, ce pricing a bougé de <b>" + tcPb(rw) + "</b> : " + (rw > 5 ? "le marché voit une Fed <b class=\"down\">plus ferme</b> (moins de baisses) : <b>favorable au dollar</b>, pèse sur l'or et les actions." : rw < -5 ? "le marché voit une Fed <b class=\"up\">plus souple</b> (plus de baisses) : <b>défavorable au dollar</b>, soutient l'or et les actions." : "pas de changement notable.") : "");
    var st = live ? '<span class="lv">●</span> en direct · contrats cotés à ' + new Date(Math.max.apply(null, Object.keys(FZ.j.z).map(function (k) { return FZ.j.z[k].t || 0; }))).toLocaleTimeString("fr-FR", { timeZone: KIN, hour: "2-digit", minute: "2-digit" }) + " (Kinshasa, différé ~10 min), relu chaque minute" : "clôture du " + shortD(M.ds[M.ds.length - 1]) + " (robot)" + (FZ.err ? " · direct : " + FZ.err : " · direct en chargement…");
    var cmpBtns = tcSeg("data-fzcmp", FZ.cmp, [["d1", "la veille"], ["w1", "1 semaine"], ["m1", "1 mois"], ["all", "les trois"]]);
    var tbl = '<div class="tbl"><table class="gxt fzt"><thead><tr><th>Réunion</th><th class="r">Taux attendu</th><th class="r">Changement attendu</th><th>Fourchette la plus probable</th><th class="r">Maintien</th><th class="r">Baisse</th><th class="r">Hausse</th><th class="r">Depuis la veille</th><th class="r">1 sem.</th><th class="r">1 mois</th></tr></thead><tbody>' +
      rows.map(function (r) { var o = one(r), t = top(r), cum = (r.rate - F.effr) * 100, dd = function (k) { var a = fzAt(M.by[fzRef(M, k)], r.d); if (a === null) return '<td class="r">–</td>'; var v = (r.rate - a) * 100; return '<td class="r num ' + (v > 1 ? "down" : v < -1 ? "up" : "") + '">' + tcPb(v) + "</td>"; };
        return '<tr data-fzsel="' + r.d + '"' + (r.d === FZ.sel ? ' class="on"' : "") + "><td><b>" + fzLab(r.d) + "</b></td><td class=\"r num\">" + fmt(r.rate, 3) + ' %</td><td class="r num">' + tcPb(cum) + "</td><td>" + rng(t.s) + ' <small class="muted">' + P(t.p) + '</small></td><td class="r num">' + P(o.h) + '</td><td class="r num up">' + P(o.d) + '</td><td class="r num down">' + P(o.u) + "</td>" + dd("d1") + dd("w1") + dd("m1") + "</tr>"; }).join("") + "</tbody></table></div>";
    return '<section class="gxsec" id="fzsec"><h3>Fed : ce que le marché attend (pricing)</h3><p class="fzst">' + st + "</p><p>" + sent + '</p><div class="ksts">' +
      kTile("Prochaine réunion · " + fzLab(r0.d), o0.h >= Math.max(o0.u, o0.d) ? "maintien " + P(o0.h) : o0.d > o0.u ? "baisse " + P(o0.d) : "hausse " + P(o0.u), "fourchette actuelle " + rng(0)) +
      kTile("Attendu d'ici " + fzLab(far.d), tcPb(cumFar), "par rapport au taux actuel") +
      kTile("Repricing depuis la veille", tcPb(rd), rd === null ? "" : rd > 2 ? "plus ferme" : rd < -2 ? "plus souple" : "stable", rd > 2 ? "down" : rd < -2 ? "up" : "") +
      kTile("Repricing sur 1 semaine", tcPb(rw), rw === null ? "" : rw > 2 ? "plus ferme" : rw < -2 ? "plus souple" : "stable", rw > 2 ? "down" : rw < -2 ? "up" : "") +
      kTile("Repricing sur 1 mois", tcPb(rm), rm === null ? "" : rm > 2 ? "plus ferme" : rm < -2 ? "plus souple" : "stable", rm > 2 ? "down" : rm < -2 ? "up" : "") + "</div>" +
      '<div class="tchd"><h4>La trajectoire attendue, réunion par réunion</h4></div><div class="tchd"><span class="muted">Comparer avec</span>' + cmpBtns + '</div><div class="chart"><svg class="fzsvg" id="fzPath" viewBox="0 0 1000 300" role="img" aria-label="Trajectoire attendue des taux de la Fed"></svg></div><div class="fzlg" id="fzLg"></div>' +
      '<p class="hint">Chaque point = le taux moyen attendu juste après la réunion (contrats à terme fed funds, méthode CME FedWatch). Ligne pointillée = taux actuel. Si la courbe du jour est <b>au-dessus</b> de l\'ancienne, le marché attend une Fed plus ferme qu\'avant (repricing « hawkish ») ; <b>en dessous</b>, plus souple (« dovish »).</p>' +
      "<h4>Réunion par réunion</h4>" + tbl + '<p class="hint">Cliquez sur une réunion pour voir son évolution séance par séance. Maintien / baisse / hausse = probabilités pour cette réunion-là. Repricing : rouge = taux attendu plus haut (Fed plus ferme), vert = plus bas (Fed plus souple). 1 pb = 0,01 %.</p>' +
      '<div class="tchd"><h4 id="fzEvT">Évolution séance par séance</h4></div><div class="uchart" id="fzEv"></div><p id="fzEvTxt"></p></section>';
  }
  function fzCharts() {
    var M = fzCalc(); if (!M || !$("fzPath")) return; var F = M.F, rows = F.res.slice(0, 9), n = rows.length;
    var cols = { d1: "#5aa9e6", w1: "#c9a0ff", m1: "#8d877a" }, keys = FZ.cmp === "all" ? ["m1", "w1", "d1"] : [FZ.cmp], ser = [], lg = [];
    keys.forEach(function (k) { var G = M.by[fzRef(M, k)]; if (!G) return; ser.push({ pts: rows.map(function (r, i) { return [i, fzAt(G, r.d)]; }), c: cols[k], w: 1.6 }); lg.push('<span><i style="background:' + cols[k] + '"></i>' + FZ_NM[k] + " (" + shortD(fzRef(M, k)) + ")</span>"); });
    ser.push({ pts: rows.map(function (r, i) { return [i, r.rate]; }), c: "#f2b01e", w: 2.6 }); lg.unshift('<span><i style="background:#f2b01e"></i>aujourd\'hui</span>');
    lineChart($("fzPath"), 1000, 300, ser, { n: n, ref: F.effr, L: 46, xl: rows.map(function (r) { return fzLab(r.d); }), lab: rows.map(function (r) { return "réunion du " + fzLab(r.d); }) });
    $("fzLg").innerHTML = lg.join("");
    /* une réunion : son taux attendu à chaque séance */
    var sel = FZ.sel, pts = M.ds.map(function (d) { var v = fzAt(M.by[d], sel); return v === null ? null : [d, Math.round(v * 1000) / 1000]; }).filter(Boolean);
    $("fzEvT").textContent = "Évolution séance par séance : réunion du " + fzLab(sel);
    if (pts.length >= 2) {
      anaChart($("fzEv"), [{ main: true, label: "attendu", color: "#f2b01e", width: 2.2, pts: pts }], { h: 200, dec: 3, unit: " %", tags: true, zoom: true });
      var a = pts[0][1], b = pts[pts.length - 1][1], mx = pts.reduce(function (m, p) { return p[1] > m[1] ? p : m; }), mn = pts.reduce(function (m, p) { return p[1] < m[1] ? p : m; }), d = (b - a) * 100;
      $("fzEvTxt").innerHTML = "Depuis le " + shortD(pts[0][0]) + ", le taux attendu pour cette réunion est passé de " + fmt(a, 3) + " % à <b>" + fmt(b, 3) + " %</b> (" + tcPb(d) + ") : " + (d > 5 ? "le marché a <b class=\"down\">retiré des baisses</b> (Fed vue plus ferme)." : d < -5 ? "le marché a <b class=\"up\">ajouté des baisses</b> (Fed vue plus souple)." : "peu de changement.") + " Plus haut " + fmt(mx[1], 3) + " % le " + shortD(mx[0]) + ", plus bas " + fmt(mn[1], 3) + " % le " + shortD(mn[0]) + ". Glissez sur le graphique pour zoomer.";
    } else { $("fzEv").innerHTML = ""; $("fzEvTxt").textContent = "Pas assez de séances pour cette réunion."; }
  }
  function fzDraw() { if ($("pzsec")) { if (PZ.c === "USD") pzDraw(); return; } var s = $("fzsec"); if (!s) return; var y = window.scrollY, tmp = document.createElement("div"); tmp.innerHTML = fzHtml(); s.parentNode.replaceChild(tmp.firstChild, s); fzCharts(); window.scrollTo(0, y); }
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-fzcmp],[data-fzsel]"); if (!t) return; e.preventDefault();
    if (t.dataset.fzcmp) { FZ.cmp = t.dataset.fzcmp; fzSave(); } if (t.dataset.fzsel) FZ.sel = t.dataset.fzsel; fzDraw();
  });
  document.addEventListener("visibilitychange", function () { if (fzOn()) fzPoll(); });
  /* ---------- Pricing des 8 banques centrales, façon FedWatch (refait le 7 déc. 2026) ----------
     Sources : Fed = contrats à terme fed funds (CBOT, en direct via le relais, méthode CME) ; autres banques = Central Bank Watch
     (contrats de taux courts), photographié chaque jour par le robot (cbprob.ph : trajectoire complète, depuis le 7 déc. ;
     cbprob.hist : prochaine réunion seulement, depuis le 29 nov.). Probabilités : méthode CME (la variation attendue se répartit
     entre les deux pas de 25 pb voisins), combinées d'une réunion à l'autre.
     Organisation : 1. données (pzModel) → 2. vue (pzView, calculée une fois par rendu) → 3. blocs HTML → 4. assemblage,
     graphiques et interactions. */

  /* ===== état et réglages ===== */
  var PZ = { c: "USD", m: 0, lv: null, chart: null, cmp: { d1: 1, w1: 1, m1: 1 } };
  try { var pzq = JSON.parse(localStorage.getItem("mf-pz") || "{}"); if (pzq.c) PZ.c = pzq.c; if (pzq.cmp) PZ.cmp = pzq.cmp; } catch (x) { /* facultatif */ }
  function pzSave() { try { localStorage.setItem("mf-pz", JSON.stringify({ c: PZ.c, cmp: PZ.cmp })); } catch (x) { /* facultatif */ } }
  var PZ_BANKS = ["USD", "EUR", "GBP", "JPY", "CHF", "CAD", "AUD", "NZD"];
  var PZ_NOW = "#f2b01e";
  /* périodes de comparaison : clé, libellé, couleur, recul en jours */
  var PZ_AGO = [["d1", "hier", "#f6d48a", 1], ["w1", "il y a 1 sem.", "#a39a88", 7], ["m1", "il y a 1 mois", "#5b564c", 30]];
  /* issues d'une réunion : clé, libellé, couleur, test sur le nombre de pas de 25 pb */
  var PZ_OUT = [["c2", "−50 pb et plus", "#2a8a60", function (k) { return k <= -2; }], ["c1", "−25 pb", "#3fbf86", function (k) { return k === -1; }],
    ["h", "statu quo", "#8d877a", function (k) { return k === 0; }], ["u1", "+25 pb", "#e5586c", function (k) { return k === 1; }], ["u2", "+50 pb et plus", "#a8394a", function (k) { return k >= 2; }]];
  var PZ_WHAT = { "no change": "statu quo", hike: "hausse", cut: "baisse" };

  /* ===== petits outils ===== */
  function pzName(c) { return BC_L[c] ? BC_L[c][0] : c; }
  function pzLong(c) { return BC_L[c] ? BC_L[c][1] : c; }
  function pzPct(v) { return fmt(v * 100, 1) + " %"; }
  function pzDays(d) { return Math.round((Date.parse(d) - Date.now()) / 864e5); }
  function pzIso(daysBack) { return new Date(Date.now() - daysBack * 864e5).toISOString().slice(0, 10); }
  function pzSum(o, f) { var s = 0; Object.keys(o).forEach(function (k) { if (f(+k)) s += o[k]; }); return s; }
  function pzCbw(url) { return '<a href="' + esc(url) + '" target="_blank" rel="noopener">Central Bank Watch</a>'; }
  function pzTone(pb) { return pb > 1 ? "down" : pb < -1 ? "up" : ""; } /* rouge = plus ferme, vert = plus souple */

  /* ===== 1. données ===== */
  /* arbre de probabilités : variations attendues (pb) réunion par réunion → distribution simple et cumulée */
  function pzTree(steps) {
    var dist = { 0: 1 };
    return steps.map(function (st) {
      var x = (st || 0) / 25, k = Math.floor(x + 1e-9), r = x - k, one = {};
      one[k] = 1 - r; if (r > 1e-9) one[k + 1] = r;
      var nd = {};
      Object.keys(dist).forEach(function (a) { Object.keys(one).forEach(function (b) { var s = +a + +b; nd[s] = (nd[s] || 0) + dist[a] * one[b]; }); });
      dist = nd;
      return { single: one, cumul: Object.assign({}, nd) };
    });
  }
  function pzFromPath(path, up, src, asof) {
    path = path.filter(function (x) { return x[0] && x[1] !== null && x[1] !== undefined; }).slice(0, 9);
    if (!path.length) return null;
    var T = pzTree(path.map(function (x) { return x[2]; })), cs = 0;
    return { up: up, src: src, asof: asof, meets: path.map(function (x, i) { cs += x[2] || 0; return { d: x[0], rate: x[1], cum: cs, single: T[i].single, cumul: T[i].cumul }; }) };
  }
  function pzModelFed(back) {
    var M = fzCalc(); if (!M) return null;
    var ref = null;
    if (back === "d1") ref = M.ds[M.ds.length - 2];
    else if (back) { var tgt = pzIso(back === "w1" ? 7 : 30); ref = M.ds.filter(function (d) { return d <= tgt; }).pop(); }
    var F = back ? (ref && M.by[ref]) : M.F; if (!F) return null;
    if (back) return pzRebase(F.res.map(function (r) { return [r.d, r.rate, r.chg * 100]; }), M.F.effr, M.F.up, "contrats à terme fed funds (CBOT)", ref);
    var toObj = function (arr) { var o = {}; arr.forEach(function (x) { o[x.s] = x.p; }); return o; };
    return { up: F.up, src: "contrats à terme fed funds (CBOT)", asof: ref, meets: F.res.slice(0, 9).map(function (r) {
      return { d: r.d, rate: r.rate, cum: (r.rate - F.effr) * 100, single: toObj(r.single), cumul: toObj(r.cumul) }; }) };
  }
  /* 27 déc. 2026 : trajectoire ancienne mesurée depuis le taux ACTUEL (base), sinon une décision prise entre-temps
     passait pour un changement d'avis du marché */
  function pzRebase(path, base, up, src, asof) {
    path = path.filter(function (x) { return x[0] && x[1] !== null && x[1] !== undefined; });
    if (!path.length) return null;
    return pzFromPath([[path[0][0], path[0][1], (path[0][1] - base) * 100]].concat(path.slice(1)), up, src, asof);
  }
  /* photos à écarter : après une décision, la source garde quelques jours ses anciens contrats et ajoute la hausse déjà faite
     à la réunion suivante (ex. BoJ du 18 au 22 déc. 2026 : 39,8 = 16,0 déjà décidés + 23,8) */
  function pzPhotos(c) {
    var L = (AUTO.cbprob.ph && AUTO.cbprob.ph[c]) || [], gone = null, firsts = [], prev = null;
    return L.filter(function (x) {
      var f = x.p && x.p[0]; if (!f || f[2] === null || f[2] === undefined) return !!f;
      if (prev && f[0] > prev[0]) { gone = prev[2]; firsts = []; }
      prev = f;
      if (gone !== null && Math.abs(gone) >= 3 && firsts.some(function (s) { return Math.abs(f[2] - s - gone) <= 0.4; })) return false;
      firsts.push(f[2]); return true;
    });
  }
  function pzModelCbw(c, back) {
    var CB = AUTO && AUTO.cbprob, B = CB && CB.b && CB.b[c], R = bcRate(c), src = (B && B.via) || "Central Bank Watch (contrats de taux courts)";
    if (!B || !R) return null;
    var now = (B.path || []).map(function (x) { return [x.d, x.rate, x.step]; });
    if (!back) return pzFromPath(now, R.v, src, B.asof);
    var tgt = pzIso(back === "d1" ? 1 : back === "w1" ? 7 : 30);
    /* trajectoire complète photographiée ce jour-là */
    var e = pzPhotos(c).filter(function (x) { return x.d <= tgt; }).pop();
    if (e && now.length && now[0][2] !== null && now[0][2] !== undefined) return pzRebase(e.p, now[0][1] - now[0][2] / 100, R.v, src, e.d);
    /* sinon, prochaine réunion seule (historique quotidien) : même réunion, même taux de départ, donc
       variation attendue d'alors = variation d'aujourd'hui + écart des taux implicites */
    var h = ((CB.hist && CB.hist[c]) || []).filter(function (x) { return x.d <= tgt; }).pop();
    if (!h || !now.length || h.meet !== now[0][0] || h.rate === null || h.rate === undefined || now[0][2] === null) return null;
    return pzFromPath([[h.meet, h.rate, now[0][2] + (h.rate - now[0][1]) * 100]], R.v, src, h.d);
  }
  function pzModel(c, back) { return c === "USD" ? pzModelFed(back) : pzModelCbw(c, back); }
  /* même réunion dans un modèle plus ancien : date exacte, sinon même mois */
  function pzFind(Mx, d) {
    if (!Mx) return null;
    return Mx.meets.filter(function (x) { return x.d === d; })[0] || Mx.meets.filter(function (x) { return x.d.slice(0, 7) === d.slice(0, 7); })[0] || null;
  }

  /* ===== 2. vue : tout ce que l'affichage utilise, calculé une seule fois ===== */
  function pzOutcomes(single) { var o = {}; PZ_OUT.forEach(function (k) { o[k[0]] = pzSum(single, k[3]); }); return o; }
  function pzView(c) {
    var M = pzModel(c); if (!M || !M.meets.length) return null;
    if (PZ.m >= M.meets.length) PZ.m = 0;
    var ago = {}; PZ_AGO.forEach(function (k) { ago[k[0]] = pzModel(c, k[0]); });
    var mt = M.meets[PZ.m], o = pzOutcomes(mt.single), best = PZ_OUT.reduce(function (b, k) { return o[k[0]] > o[b[0]] ? k : b; });
    return { c: c, M: M, ago: ago, mt: mt, o: o, best: best, w: pzFind(ago.w1, mt.d),
      sq: o.h, hk: o.u1 + o.u2, ct: o.c1 + o.c2, live: c === "USD" && !!(FZ.j && FZ.j.z) };
  }

  /* ===== 3. blocs HTML ===== */
  function pzBanks(c) {
    return '<div class="seg pzbanks" role="group" aria-label="Banque centrale">' + PZ_BANKS.map(function (k) { var r = bcRate(k);
      return '<button type="button" data-pzc="' + k + '" aria-pressed="' + (k === c) + '"><i style="background:' + (ANA_COL[k] || "#888") + '"></i>' + pzName(k) +
        (r ? ' <small class="num">' + fmt(r.v, 2) + "</small>" : "") + "</button>"; }).join("") + "</div>";
  }
  /* banque sans trajectoire : prochaine réunion seule si la source la donne, sinon message */
  function pzEmpty(c) {
    var B = AUTO.cbprob && AUTO.cbprob.b && AUTO.cbprob.b[c], nm = esc(pzName(c)), cbw = B && B.url ? pzCbw(B.url) : "";
    var head = '<div class="pzhero"><div><h3>' + esc(pzLong(c)) + " : probabilités de taux</h3></div></div>";
    if (B && B.meet && B.p !== null && B.p !== undefined && B.what)
      return head + '<div class="ksts">' + kTile("Prochaine réunion", fzLab(B.meet), "dans " + pzDays(B.meet) + " j") +
        kTile("Issue la plus probable", (PZ_WHAT[B.what] || esc(B.what)) + " " + fmt(B.p, 0) + " %", "relevé du " + shortD(B.asof)) +
        '</div><p class="hint">La source (' + cbw + ") ne publie pas encore le détail réunion par réunion pour " + nm + " : seule la prochaine réunion est affichée.</p>";
    return head + '<p class="pzempty">Pas encore de pricing disponible pour ' + nm + (cbw ? " : " + cbw + " ne publie pas de probabilités pour l'instant." : " : notre source gratuite (Central Bank Watch) ne publie pas de chiffres pour cette banque.") + "</p>";
  }
  function pzStatus(V) {
    if (V.live) return '<span class="lv">●</span> en direct · contrats cotés, différé ~10 min';
    return "relevé du " + shortD(String(V.M.asof || "").slice(0, 10) || pzIso(0)) + " · " + V.M.src;
  }
  function pzMeetNav(V) {
    var n = V.M.meets.length;
    return '<div class="pzmeet"><button type="button" class="pzstep" data-pzstep="-1" aria-label="Réunion précédente"' + (PZ.m <= 0 ? " disabled" : "") + ">‹</button>" +
      '<select data-pzm="1" aria-label="Réunion">' + V.M.meets.map(function (x, i) { return '<option value="' + i + '"' + (i === PZ.m ? " selected" : "") + ">" + fzLab(x.d) + "</option>"; }).join("") + "</select>" +
      '<button type="button" class="pzstep" data-pzstep="1" aria-label="Réunion suivante"' + (PZ.m >= n - 1 ? " disabled" : "") + ">›</button></div>";
  }
  function pzHero(V) {
    return '<div class="pzhero"><div><h3>' + esc(pzLong(V.c)) + ' : probabilités de taux par réunion</h3><p class="pzsub">' + pzStatus(V) + "</p></div>" + pzMeetNav(V) + "</div>";
  }
  /* barre empilée : les cinq issues possibles de la réunion choisie, d'un coup d'œil */
  function pzStack(V) {
    var seg = PZ_OUT.filter(function (k) { return V.o[k[0]] >= 0.005; }).map(function (k) { var v = V.o[k[0]];
      return '<div class="pzseg" style="flex:' + v.toFixed(4) + ";background:" + k[2] + '" title="' + k[1] + " : " + pzPct(v) + '">' + (v >= 0.09 ? "<b>" + k[1] + "</b><span class=\"num\">" + pzPct(v) + "</span>" : "") + "</div>"; }).join("");
    var leg = PZ_OUT.map(function (k) { return '<span class="' + (V.o[k[0]] < 0.0005 ? "off" : "") + '"><i style="background:' + k[2] + '"></i>' + k[1] + ' <b class="num">' + pzPct(V.o[k[0]]) + "</b></span>"; }).join("");
    return '<div class="pzstackw"><div class="pzstack">' + seg + '</div><div class="pzleg">' + leg + "</div></div>";
  }
  function pzLead(V) {
    var mt = V.mt, w = V.w, nm = esc(pzName(V.c)), dv = w ? mt.cum - w.cum : 0;
    var s = "Pour la réunion du <b>" + fzLab(mt.d) + "</b>, le marché donne <b>" + pzPct(V.sq) + "</b> au maintien, <b>" + pzPct(V.hk) + "</b> à une hausse et <b>" + pzPct(V.ct) + "</b> à une baisse.";
    if (!w) return s;
    return s + " Il y a une semaine, la variation attendue était de " + tcPb(w.cum) + " contre " + tcPb(mt.cum) + " aujourd'hui : " +
      (dv > 5 ? "le marché voit " + nm + ' <b class="down">plus ferme</b>.' : dv < -5 ? "le marché voit " + nm + ' <b class="up">plus souple</b>.' : "peu de changement.");
  }
  function pzKpis(V) {
    var mt = V.mt, days = pzDays(mt.d), chg = function (k) { var x = pzFind(V.ago[k], mt.d); return x ? mt.cum - x.cum : null; }, d1 = chg("d1"), w1 = chg("w1");
    return '<div class="ksts pzk">' +
      kTile("Réunion", fzLab(mt.d), days >= 0 ? "dans " + days + " j" : "passée") +
      kTile("Issue la plus probable", V.best[1], pzPct(V.o[V.best[0]])) +
      kTile("Variation attendue", tcPb(mt.cum), "depuis le taux actuel") +
      kTile("Depuis hier", tcPb(d1), d1 === null ? "historique en cours" : d1 > 1 ? "plus ferme" : d1 < -1 ? "plus souple" : "stable", pzTone(d1)) +
      kTile("Sur 1 semaine", tcPb(w1), w1 === null ? "historique en cours" : w1 > 1 ? "plus ferme" : w1 < -1 ? "plus souple" : "stable", pzTone(w1)) +
      kTile("Taux implicite", fmt(mt.rate, 3) + " %", V.c === "USD" ? "taux effectif des fed funds" : "taux directeur attendu") + "</div>";
  }
  function pzCmpBtns(V) {
    return '<div class="pzcmps"><span class="pzlab"><i style="background:' + PZ_NOW + '"></i>aujourd\'hui</span>' + PZ_AGO.map(function (k) { var x = pzFind(V.ago[k[0]], V.mt.d), on = !!PZ.cmp[k[0]] && !!x;
      return '<button type="button" class="pzchip" data-pzcmp="' + k[0] + '" aria-pressed="' + on + '"' + (x ? ' title="relevé du ' + shortD(String(V.ago[k[0]].asof || "").slice(0, 10)) + '"' : ' disabled title="historique pas encore disponible"') +
        '><i style="background:' + k[2] + '"></i>' + k[1] + "</button>"; }).join("") + "</div>";
  }
  /* graphique en barres : probabilité de chaque niveau de taux juste après la réunion choisie */
  function pzBars(V) {
    var c = V.c, up = V.M.up, series = [{ m: V.mt, col: PZ_NOW, lab: "aujourd'hui" }];
    PZ_AGO.forEach(function (k) { var x = PZ.cmp[k[0]] && pzFind(V.ago[k[0]], V.mt.d); if (x) series.push({ m: x, col: k[2], lab: k[1] }); });
    var ks = [-2, 0, 2]; series.forEach(function (s) { Object.keys(s.m.cumul).forEach(function (k) { if (s.m.cumul[k] > 0.004) ks.push(+k); }); });
    var L = []; for (var q = Math.min.apply(null, ks); q <= Math.max.apply(null, ks); q++) L.push(q);
    if (PZ.lv !== null && L.indexOf(PZ.lv) < 0) PZ.lv = null;
    var W = 760, H = 260, pl = 42, pr = 8, pb = 44, pt = 20, gw = (W - pl - pr) / L.length, bw = Math.min(30, gw * 0.78 / series.length);
    var Y = function (v) { return pt + (1 - v) * (H - pt - pb); }, f1 = function (v) { return v.toFixed(1); }, g = "";
    var lvLab = function (s) { var l = up + s * 0.25; return c === "USD" ? fmt(l - 0.25, 2) + "–" + fmt(l, 2) : fmt(l, 2); };
    var mvLab = function (s) { return s === 0 ? "actuel" : (s > 0 ? "+" : "−") + Math.abs(s * 25) + " pb"; };
    PZ.chart = { d: V.mt.d, L: L, lv: lvLab, mv: mvLab, series: series.map(function (s) { return { col: s.col, lab: s.lab, cumul: s.m.cumul }; }) };
    [0, 0.25, 0.5, 0.75, 1].forEach(function (v) {
      g += '<line class="pzgl" x1="' + pl + '" x2="' + (W - pr) + '" y1="' + f1(Y(v)) + '" y2="' + f1(Y(v)) + '"/><text class="pzax" x="' + (pl - 8) + '" y="' + f1(Y(v) + 3) + '" text-anchor="end">' + v * 100 + "</text>"; });
    L.forEach(function (s, i) {
      var gx = pl + i * gw, x0 = gx + (gw - bw * series.length) / 2, xc = f1(gx + gw / 2), cur = s === 0 ? " cur" : "";
      g += '<g class="pzg' + (s === PZ.lv ? " on" : "") + cur + '" data-pzl="' + s + '"><rect class="pzband" x="' + f1(gx + 3) + '" y="' + (pt - 12) + '" width="' + f1(gw - 6) + '" height="' + (H - pt + 8) + '" rx="10"/>';
      series.forEach(function (se, j) {
        var v = se.m.cumul[s] || 0, x = x0 + j * bw, y = Y(v), dl = (i * 0.05 + j * 0.04).toFixed(2);
        g += '<rect class="pzbar" style="animation-delay:' + dl + 's" x="' + f1(x + 1) + '" y="' + f1(y) + '" width="' + f1(bw - 3) + '" height="' + f1(Math.max(1, Y(0) - y)) + '" rx="3" fill="' + se.col + '"/>';
        if (j === 0 && v >= 0.01) g += '<text class="pzval" style="animation-delay:' + dl + 's" x="' + f1(x + bw / 2 - 0.5) + '" y="' + f1(y - 6) + '" text-anchor="middle">' + fmt(v * 100, 1) + "</text>";
      });
      g += '<text class="pzx" x="' + xc + '" y="' + (H - 24) + '" text-anchor="middle">' + lvLab(s) + '</text><text class="pzx2" x="' + xc + '" y="' + (H - 9) + '" text-anchor="middle">' + mvLab(s) + "</text></g>";
    });
    return '<div class="pzcw"><svg class="pzchart" tabindex="0" role="img" aria-label="Probabilité de chaque niveau de taux. Flèches gauche et droite pour parcourir." viewBox="0 0 ' + W + " " + H + '">' + g +
      '</svg><div class="pztip" hidden></div></div><p class="pzdet" id="pzdet">' + pzDet() + "</p>";
  }
  /* bulle : toutes les séries pour un niveau, et l'écart avec la plus ancienne */
  function pzTip(s) {
    var C = PZ.chart; if (!C) return "";
    var rows = C.series.map(function (se) { return '<div><i style="background:' + se.col + '"></i>' + se.lab + '<b class="num">' + fmt((se.cumul[s] || 0) * 100, 1) + " %</b></div>"; }).join("");
    var a = C.series[0].cumul[s] || 0, o = C.series.length > 1 ? C.series[C.series.length - 1] : null, dv = o ? (a - (o.cumul[s] || 0)) * 100 : null;
    return "<h5>" + C.lv(s) + " % <small>" + C.mv(s) + "</small></h5>" + rows +
      (o && Math.abs(dv) >= 0.05 ? '<div class="pzdv ' + (dv > 0 ? "up" : "down") + '">' + (dv > 0 ? "+" : "−") + fmt(Math.abs(dv), 1) + " pts depuis " + o.lab.replace("il y a ", "") + "</div>" : "");
  }
  /* texte sous le graphique : le niveau épinglé, expliqué */
  function pzDet() {
    var C = PZ.chart, s = PZ.lv; if (!C) return "";
    if (s === null) return '<span class="muted">Cliquez sur un niveau (ou flèches ← →) pour l\'épingler et lire son détail.</span>';
    var cu = C.series[0].cumul, p = cu[s] || 0, above = pzSum(cu, function (k) { return k > s; }), below = pzSum(cu, function (k) { return k < s; });
    var ago = C.series.slice(1).map(function (se) { return se.lab + " " + fmt((se.cumul[s] || 0) * 100, 1) + " %"; }).join(" · ");
    var what = s === 0 ? "aucun changement" : (s > 0 ? "hausse cumulée de " : "baisse cumulée de ") + Math.abs(s * 25) + " pb";
    return "<b>" + C.lv(s) + " %</b> après la réunion du " + fzLab(C.d) + " (" + what + ") : <b>" + pzPct(p) + "</b> aujourd'hui" + (ago ? " (" + ago + ")" : "") +
      ". Taux plus haut : <b>" + pzPct(above) + "</b> · plus bas : <b>" + pzPct(below) + '</b> <button type="button" class="pzx0" data-pzl0="1" aria-label="Retirer">×</button>';
  }
  /* tableau : probabilité de chaque décision, réunion par réunion (non cumulée) */
  function pzTable(V) {
    var cell = function (v, col) { return '<td class="r"><span class="pzh num" style="--a:' + (Math.min(1, v) * 0.9 + (v >= 0.0005 ? 0.08 : 0)).toFixed(2) + ";--c:" + col + '">' + (v >= 0.0005 ? fmt(v * 100, 1) : "–") + "</span></td>"; };
    var head = PZ_OUT.map(function (k) { return '<th class="r">' + k[1] + "</th>"; }).join("") + '<th class="r">Taux implicite</th><th class="r">Cumul</th><th class="r">vs 1 sem.</th>';
    var rows = V.M.meets.map(function (x, i) {
      var o = pzOutcomes(x.single), wk = pzFind(V.ago.w1, x.d), dv = wk ? (x.rate - wk.rate) * 100 : null;
      return '<tr data-pzm2="' + i + '"' + (i === PZ.m ? ' class="on"' : "") + "><td><b>" + fzLab(x.d) + "</b></td>" +
        PZ_OUT.map(function (k) { return cell(o[k[0]], k[2]); }).join("") +
        '<td class="r num">' + fmt(x.rate, 3) + '</td><td class="r num">' + tcPb(x.cum) + '</td><td class="r num ' + (dv === null ? "" : pzTone(dv)) + '">' + (dv === null ? "–" : tcPb(dv)) + "</td></tr>"; }).join("");
    return '<div class="tbl"><table class="gxt pztbl"><thead><tr><th>Réunion</th>' + head + "</tr></thead><tbody>" + rows + "</tbody></table></div>";
  }
  /* ===== page « Bourse et taux » (28 déc. 2026) : probabilités de taux de chaque banque face à l'indice boursier de son pays.
     Probabilités : pzModel (mêmes chiffres que le pricing). Réactions : mesurées sur les clôtures de l'année écoulée, jamais supposées. ===== */
  var BS_IDX = { USD: [".SPX", "S&P 500", "es"], EUR: [".GDAXI", "DAX", "dax"], GBP: [".FTSE", "FTSE 100", ""], JPY: [".N225", "Nikkei 225", "nikkei"], CHF: [".SSMI", "SMI", ""], CAD: [".GSPTSE", "TSX", ""], AUD: [".AXJO", "ASX 200", ""], NZD: [".NZ50", "NZX 50", ""] };
  var BS_M = [["es", "S&P 500"], ["nq", "Nasdaq 100"], ["dow", "Dow Jones"], ["dax", "DAX"], ["nikkei", "Nikkei 225"]];
  var BS_FOMC = ["2026-01-28", "2026-03-18", "2026-04-29", "2026-06-17", "2026-07-29", "2026-09-16", "2026-10-28", "2026-12-09"]; /* calendrier officiel de la Fed */
  function bsSg(v, u, d) { return v === null || v === undefined || isNaN(v) ? "–" : '<span class="' + (Math.abs(v) < 0.005 ? "" : v > 0 ? "up" : "down") + '">' + (v < 0 ? "−" : "+") + fmt(Math.abs(v), d) + u + "</span>"; }
  function bsIdx(c) {
    var x = BS_IDX[c], q = LIVE && LIVE.q && LIVE.q[x[0]], s = x[2] && AUTO.daily && AUTO.daily[x[2]] && AUTO.daily[x[2]].c;
    if (q && typeof q.v === "number") return { v: q.v, ch: q.p ? (q.v / q.p - 1) * 100 : null, t: q.t ? new Date(q.t).toISOString().slice(0, 10) : "" };
    if (s && s.length > 1) { var a = s[s.length - 1], b = s[s.length - 2]; return { v: a[1], ch: (a[1] / b[1] - 1) * 100, t: a[0] }; }
    return null;
  }
  /* variation quotidienne de l'indice rapprochée de celle du taux US à 2 ans ; Tokyo ferme avant New York : comparé à la veille américaine */
  function bsSens(k) {
    var C = AUTO.daily && AUTO.daily[k] && AUTO.daily[k].c, Y = (fred("DGS2") || {}).hist; if (!C || !Y || Y.length < 60) return null;
    var dy = {}; for (var i = 1; i < Y.length; i++) dy[Y[i][0]] = (Y[i][1] - Y[i - 1][1]) * 100;
    var up = [], dn = [], A = [], B = [];
    for (var j = 1; j < C.length; j++) { var a = dy[k === "nikkei" ? C[j - 1][0] : C[j][0]], r = (C[j][1] / C[j - 1][1] - 1) * 100; if (a === undefined) continue; A.push(a); B.push(r); if (a >= 4.5) up.push(r); if (a <= -4.5) dn.push(r); }
    var av = function (L) { return L.length ? L.reduce(function (s, x) { return s + x; }, 0) / L.length : null; };
    if (A.length < 60) return null;
    var ma = av(A), mb = av(B), sx = 0, sa = 0, sb = 0; A.forEach(function (x, i2) { sx += (x - ma) * (B[i2] - mb); sa += (x - ma) * (x - ma); sb += (B[i2] - mb) * (B[i2] - mb); });
    return { up: av(up), nu: up.length, dn: av(dn), nd: dn.length, r: sx / Math.sqrt(sa * sb), n: A.length };
  }
  function bsRender() {
    var box = $("bsx"); if (!box || !AUTO) return;
    var L = PZ_BANKS.map(function (c) {
      var M = pzModel(c); if (!M || !M.meets.length) return { c: c };
      var m = M.meets[0], o = pzOutcomes(m.single), z = M.meets[M.meets.length - 1];
      return { c: c, m: m, up: o.u1 + o.u2, sq: o.h, dn: o.c1 + o.c2, z: z, r: bcRate(c) };
    });
    var S = BS_M.map(function (x) { return [x[1], bsSens(x[0])]; }).filter(function (x) { return x[1]; });
    var rd = function (pb) { return pb >= 40 ? ['<b class="down">frein</b>', "hausses de taux attendues"] : pb >= 10 ? ['<span class="down">léger frein</span>', "légère hausse attendue"] : pb <= -40 ? ['<b class="up">soutien</b>', "baisses de taux attendues"] : pb <= -10 ? ['<span class="up">léger soutien</span>', "légère baisse attendue"] : ["neutre", "taux stables attendus"]; };
    var bar = function (x) { return '<div class="bsbar" role="img" aria-label="Baisse ' + pzPct(x.dn) + ", statu quo " + pzPct(x.sq) + ", hausse " + pzPct(x.up) + '"><i style="width:' + (x.dn * 100).toFixed(1) + '%;background:#3fbf86"></i><i style="width:' + (x.sq * 100).toFixed(1) + '%;background:#8d877a"></i><i style="width:' + (x.up * 100).toFixed(1) + '%;background:#e5586c"></i></div>'; };
    var fed = L[0], nr = L.filter(function (x) { return x.m; }).sort(function (a, b) { return a.m.d < b.m.d ? -1 : 1; })[0], h = "";
    h += '<section class="gxsec"><h3>Probabilités de taux des banques centrales et bourse de chaque pays</h3>' +
      (fed.m ? "<p>Fed, réunion du <b>" + fzLab(fed.m.d) + "</b> : <b>" + pzPct(fed.up) + "</b> de chances de hausse, <b>" + pzPct(fed.sq) + "</b> de statu quo, <b>" + pzPct(fed.dn) + "</b> de baisse." + (nr && nr.c !== "USD" ? " Première banque à décider : <b>" + esc(pzName(nr.c)) + "</b>, le " + fzLab(nr.m.d) + "." : "") + "</p>" : "") +
      '<div class="tbl"><table class="gxt"><thead><tr><th>Banque</th><th>Réunion</th><th>Baisse · statu quo · hausse</th><th>Indice</th><th class="r">Séance</th><th>Pour la bourse</th><th class="r">Attendu</th></tr></thead><tbody>' +
      L.map(function (x) {
        var I = bsIdx(x.c), nm = BS_IDX[x.c][1], ix = "<td class=\"bsnw\"><b>" + esc(nm) + "</b>" + (I ? '<br><small class="muted num">' + fmt(I.v, 0) + "</small>" : "") + '</td><td class="r num bsnw">' + (I ? bsSg(I.ch, " %", 2) + '<br><small class="muted">' + shortD(I.t) + "</small>" : "–") + "</td>";
        if (!x.m) return "<tr><td><b>" + esc(pzName(x.c)) + '</b></td><td colspan="2"><small>probabilités non disponibles</small></td>' + ix + '<td colspan="2">–</td></tr>';
        var t = rd(x.z.cum); return "<tr><td><b>" + esc(pzName(x.c)) + "</b>" + (x.r ? ' <small class="muted num">' + fmt(x.r.v, 2) + " %</small>" : "") + "</td><td class=\"bsnw\">" + fzLab(x.m.d) + "<br><small class=\"muted\">dans " + pzDays(x.m.d) + " j</small></td><td>" + bar(x) + '<div class="bspc num"><span class="up">' + pzPct(x.dn) + "</span><span>" + pzPct(x.sq) + '</span><span class="down">' + pzPct(x.up) + "</span></div></td>" + ix + "<td>" + t[0] + '<br><small class="muted">' + t[1] + '</small></td><td class="r num bsnw">' + tcPb(x.z.cum) + '<br><small class="muted">d\'ici ' + fzLab(x.z.d) + "</small></td></tr>"; }).join("") +
      '</tbody></table></div><p class="hint"><b>En clair :</b> en théorie, des taux qui montent rendent le crédit plus cher et les obligations plus intéressantes : c\'est un frein pour les actions ; des baisses les soutiennent. « Pour la bourse » applique seulement cette règle à la variation attendue d\'ici la dernière réunion connue. Les indices bougent aussi avec les bénéfices, la croissance et la géopolitique. Ce n\'est pas un conseil. Détail par réunion : <a href="#/taux">Taux et courbes</a>, onglet Pricing. Sources : contrats fed funds (CBOT), Central Bank Watch, contrats ASX (Australie), Kalshi et Polymarket (Canada).</p></section>';
    if (S.length) {
      var ab = S.map(function (x) { return Math.abs(x[1].r); }), mx = Math.max.apply(null, ab);
      h += '<section class="gxsec"><h3>La règle marche-t-elle vraiment ? Mesure sur un an</h3><p>' + (mx < 0.15 ? "Depuis un an, le lien au jour le jour entre le taux US à 2 ans et les grands indices est <b>presque nul</b> : une hausse des taux n\'a pas suffi, à elle seule, à faire baisser les actions." : mx < 0.35 ? "Depuis un an, le lien au jour le jour entre le taux US à 2 ans et les indices est <b>faible</b> : d\'autres causes ont compté davantage." : "Depuis un an, le taux US à 2 ans et certains indices bougent <b>nettement ensemble ou à l\'opposé</b> : voir la colonne « Lien ».") +
        '</p><div class="tbl"><table class="gxt"><thead><tr><th>Indice</th><th class="r">Jours où le 2 ans monte de 5 pb ou plus</th><th class="r">Jours où il baisse de 5 pb ou plus</th><th class="r">Lien (−1 à +1)</th></tr></thead><tbody>' + S.map(function (x) { var s = x[1]; return "<tr><td><b>" + esc(x[0]) + '</b></td><td class="r num">' + bsSg(s.up, " %", 2) + ' <small class="muted">' + s.nu + ' j</small></td><td class="r num">' + bsSg(s.dn, " %", 2) + ' <small class="muted">' + s.nd + ' j</small></td><td class="r num">' + (s.r < 0 ? "−" : "+") + fmt(Math.abs(s.r), 2) + "</td></tr>"; }).join("") +
        '</tbody></table></div><p class="hint">Variation moyenne de l\'indice ces jours-là, sur environ ' + S[0][1].n + " séances (taux à 2 ans : FRED ; indices : clôtures quotidiennes, contrats à terme pour les indices américains). Le Nikkei ferme avant New York : il est comparé au taux américain de la veille.</p></section>";
    }
    var P = ((AUTO.policy && AUTO.policy.USD && AUTO.policy.USD.dec) || []), past = BS_FOMC.concat((AUTO.fomc || []).filter(function (d) { return d > "2026-12-09"; })).filter(function (d) { return dayMove("es", d) !== null && d < new Date().toISOString().slice(0, 10); }).reverse();
    if (past.length) h += '<section class="gxsec"><h3>Ce que la bourse a fait les jours de décision de la Fed</h3><div class="tbl"><table class="gxt"><thead><tr><th>Décision</th><th>Fed</th>' + BS_M.slice(0, 3).map(function (x) { return '<th class="r">' + esc(x[1]) + "</th>"; }).join("") + '<th class="r">US 10 ans</th></tr></thead><tbody>' + past.map(function (d) {
      var k = P.filter(function (x) { var g = (Date.parse(x[0]) - Date.parse(d)) / 864e5; return g >= 0 && g <= 2; })[0];
      return "<tr><td><b>" + fzLab(d) + "</b></td><td>" + (k ? '<span class="' + (k[2] > 0 ? "down" : "up") + '">' + (k[2] > 0 ? "hausse +" : "baisse −") + fmt(Math.abs(k[2]), 2) + "</span>" : "statu quo") + "</td>" + BS_M.slice(0, 3).map(function (x) { return '<td class="r num">' + bsSg(dayMove(x[0], d), " %", 2) + "</td>"; }).join("") + '<td class="r num">' + bsSg(dayMove("us10", d), " pb", 0) + "</td></tr>"; }).join("") +
      '</tbody></table></div><p class="hint">Clôture du jour de la décision contre la séance précédente. La réaction dépend surtout de la surprise : une hausse déjà attendue par le marché peut laisser les indices calmes. Dates : calendrier officiel de la Fed ; décisions : BRI.</p></section>';
    box.innerHTML = h;
  }
  function pzCard(title, how, body, extra) {
    return '<div class="pzcard"><div class="pzcard-h"><div><h4>' + title + "</h4>" + (how ? '<p class="pzhow">' + how + "</p>" : "") + "</div>" + (extra || "") + "</div>" + body + "</div>";
  }

  /* ===== 4. assemblage, graphiques, interactions ===== */
  function pzHtml() {
    var c = PZ.c, V = pzView(c), open = '<section class="gxsec pz" id="pzsec">' + pzBanks(c);
    if (!V) return open + pzEmpty(c) + "</section>";
    return open + pzHero(V) +
      '<div class="pzcard pztop">' + pzStack(V) + '<p class="pzlead">' + pzLead(V) + "</p></div>" + pzKpis(V) +
      pzCard("Probabilité de chaque niveau de taux après la réunion", "Barres ambre = aujourd'hui ; plus claires ou grises = avant. Survolez pour le détail, cliquez pour épingler.", pzBars(V), pzCmpBtns(V)) +
      pzCard("Probabilité de chaque décision, réunion par réunion", "Pour la réunion elle-même (pas cumulé). Cliquez une ligne pour l'afficher au-dessus. Cumul = variation attendue depuis le taux actuel.", pzTable(V)) +
      (c === "USD" || V.M.meets.length < 2 ? "" : pzCard("Trajectoire attendue du taux", "Taux implicite après chaque réunion. Si la courbe du jour passe au-dessus de l'ancienne, le marché attend une banque plus ferme.", '<div class="uchart" id="pzPath"></div>')) +
      (AUTO.cbprob && AUTO.cbprob.b && AUTO.cbprob.b[c] && AUTO.cbprob.b[c].pm ? '<p class="hint"><b>Attention :</b> pour cette banque, les probabilités viennent de marchés de prévision publics (Kalshi et Polymarket, moyenne des deux), pas de contrats de taux. Les réunions suivantes viennent de Polymarket seul et sont peu échangées : à lire avec prudence.</p>' : "") +
      '<p class="hint pzmeth">Méthode CME : la variation attendue à chaque réunion se répartit entre les deux pas de 25 pb voisins, puis se combine d\'une réunion à l\'autre. Comparaisons : photos quotidiennes du robot (trajectoire complète depuis le 7 déc., prochaine réunion depuis le 29 nov. pour les banques hors Fed).</p></section>' +
      (c === "USD" ? fzHtml().replace('<section class="gxsec" id="fzsec">', '<section class="gxsec" id="fzsec"><p class="hint">Détail Fed : trajectoire comparée et évolution séance par séance.</p>') : "");
  }
  /* trajectoire (hors Fed : la Fed a déjà la sienne, plus détaillée, juste en dessous) */
  function pzCharts() {
    if (PZ.c === "USD") { fzCharts(); return; }
    var box = $("pzPath"), M = pzModel(PZ.c); if (!box || !M) return;
    var ser = [{ main: true, label: "aujourd'hui", color: PZ_NOW, width: 2.4, pts: M.meets.map(function (x) { return [x.d, x.rate]; }) }];
    PZ_AGO.forEach(function (k) { var A = PZ.cmp[k[0]] && pzModel(PZ.c, k[0]); if (!A) return;
      var pts = M.meets.map(function (x) { var y = pzFind(A, x.d); return y ? [x.d, y.rate] : null; }).filter(Boolean);
      if (pts.length >= 2) ser.push({ label: k[1], color: k[2], width: 1.4, pts: pts }); });
    anaChart(box, ser, { h: 220, dec: 2, unit: " %", tags: true });
  }
  function pzDraw() {
    var s = $("pzsec"); if (!s) return;
    var y = window.scrollY, tmp = document.createElement("div"), f = $("fzsec");
    tmp.innerHTML = pzHtml(); if (f) f.remove();
    s.replaceWith.apply(s, [].slice.call(tmp.children));
    pzCharts();
    window.scrollTo(0, y);
  }
  function pzPin(s) {
    PZ.lv = s;
    var box = document.querySelector(".pzcw"); if (!box) return;
    box.querySelectorAll(".pzg").forEach(function (g) { g.classList.toggle("on", s !== null && +g.dataset.pzl === s); });
    var d = $("pzdet"); if (d) d.innerHTML = pzDet();
  }
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-pzc],[data-pzcmp],[data-pzm2],[data-pzstep],[data-pzl],[data-pzl0]"); if (!t) return; e.preventDefault();
    var d = t.dataset;
    if (d.pzl0) return pzPin(null);
    if (d.pzl !== undefined) { var lv = +d.pzl; return pzPin(PZ.lv === lv ? null : lv); }
    if (d.pzstep) PZ.m = Math.max(0, PZ.m + +d.pzstep);
    if (d.pzc) { PZ.c = d.pzc; PZ.m = 0; PZ.lv = null; }
    if (d.pzcmp) PZ.cmp[d.pzcmp] = PZ.cmp[d.pzcmp] ? 0 : 1;
    if (d.pzm2) PZ.m = +d.pzm2;
    pzSave(); pzDraw();
  });
  /* bulle qui suit la souris sur le graphique */
  document.addEventListener("mousemove", function (e) {
    var tip = document.querySelector(".pztip"); if (!tip) return;
    var box = e.target.closest && e.target.closest(".pzcw"), g = box && e.target.closest(".pzg");
    if (!g) { tip.hidden = true; return; }
    var r = box.getBoundingClientRect(), x = e.clientX - r.left + 16, y = e.clientY - r.top + 14;
    tip.innerHTML = pzTip(+g.dataset.pzl); tip.hidden = false;
    if (x + tip.offsetWidth > r.width) x = e.clientX - r.left - tip.offsetWidth - 16;
    tip.style.left = Math.max(0, x) + "px"; tip.style.top = Math.max(0, Math.min(y, r.height - tip.offsetHeight)) + "px";
  });
  document.addEventListener("keydown", function (e) {
    if (!e.target.classList || !e.target.classList.contains("pzchart") || !PZ.chart) return;
    var L = PZ.chart.L, i = L.indexOf(PZ.lv);
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); i = i < 0 ? L.indexOf(0) : Math.max(0, Math.min(L.length - 1, i + (e.key === "ArrowRight" ? 1 : -1))); pzPin(L[i]); }
    else if (e.key === "Escape") pzPin(null);
  });
  document.addEventListener("change", function (e) { if (e.target && e.target.dataset && e.target.dataset.pzm) { PZ.m = +e.target.value; pzDraw(); } });
  function tcRender() {
    var box = $("tcx"); if (!box) return; if (!AUTO) { box.innerHTML = '<section class="gxsec"><p class="hint">Données du robot en attente.</p></section>'; return; }
    var tabs = [["now", "1. Les taux maintenant"], ["pricing", "2. Pricing des banques centrales"], ["courbes", "3. Courbes des taux"], ["ecarts", "4. Écarts avec le dollar"], ["ze", "5. Zone euro : écarts"], ["taylor", "6. Règle de Taylor"], ["comprendre", "Comprendre"]];
    var T = { pricing: pzHtml, courbes: tcTabCurves, taylor: tcTabTaylor, ze: tcTabZe, ecarts: tcTabGap, comprendre: tcTabLearn };
    box.innerHTML = '<div class="gxhead"><div class="seg gxtabs" role="group">' + tabs.map(function (t) { return '<button type="button" data-tctab="' + t[0] + '" aria-pressed="' + (TC.tab === t[0]) + '">' + t[1] + "</button>"; }).join("") + '</div><p class="hint bcordre">Ordre de lecture : les taux du jour (1) → ce que le marché attend de la Fed (2) → la forme des courbes (3) → l\'effet sur les devises (4-5) → le repère de fond (6).</p></div>' +
      '<p class="cxclair"><b>En clair :</b> les taux d\'intérêt des obligations d\'État disent combien coûte l\'argent. Quand les taux américains montent, le dollar a tendance à monter et l\'or à baisser (l\'or ne rapporte pas d\'intérêts). Le taux à 2 ans suit surtout la Fed ; le taux à 10 ans, la croissance et l\'inflation attendues.</p>' +
      (T[TC.tab] || tcTabNow)() + '<p class="gxfoot">Sources : Trésor américain et FRED (taux US, taux réels, inflation attendue), BCE (courbe de la zone euro), cotations du moment (relais du terminal), Bundesbank et CNBC (taux européens). Ce n\'est pas un conseil d\'investissement.</p>';
    if (TC.tab === "now") setTimeout(tcChartsNow, 40);
    if (TC.tab === "pricing") { setTimeout(pzCharts, 40); fzStart(); }
    if (TC.tab === "courbes") setTimeout(tcChartsCurves, 40);
  }
  function tcTabNow() {
    var us = tcCv("us"), L = function (k) { var q = LIVE && LIVE.q && LIVE.q[k]; return q && typeof q.v === "number" && typeof liveFresh === "function" && liveFresh(q) ? q.v : null; };
    var y2 = L("US2Y") || (us && tcAt(us, "2A", "now")), y10 = L("US10Y") || (us && tcAt(us, "10A", "now")), y30 = L("US30Y") || (us && tcAt(us, "30A", "now"));
    var ch = function (lab, key) { if (!us) return null; var a = tcAt(us, lab, "now"), b = tcAt(us, lab, key); return a !== null && b !== null ? (a - b) * 100 : null; };
    var re = fred("DFII10"), be = fred("T10YIE"), sp = y10 !== null && y2 !== null ? (y10 - y2) * 100 : null, de = AUTO.ezspread && AUTO.ezspread.de;
    var c10 = ch("10A", "m1"), c2 = ch("2A", "m1");
    var sent = "Le taux américain à 10 ans est à <b>" + fmt(y10, 2) + " %</b>" + (c10 !== null ? " (" + tcPb(c10) + " en un mois)" : "") + ", celui à 2 ans à <b>" + fmt(y2, 2) + " %</b>" + (c2 !== null ? " (" + tcPb(c2) + ")" : "") + ". " +
      (c10 !== null && c2 !== null ? (c10 > 10 && c2 > 10 ? "Les taux <b class=\"down\">montent</b> sur toute la courbe : marché qui attend une Fed plus ferme, <b>favorable au dollar, défavorable à l'or et aux actions</b>." : c10 < -10 && c2 < -10 ? "Les taux <b class=\"up\">baissent</b> : marché qui attend une Fed plus souple, <b>défavorable au dollar, favorable à l'or</b>." : c2 > 10 ? "Les taux à court terme <b class=\"down\">montent</b> : le marché attend une Fed plus ferme, <b>plutôt favorable au dollar</b>." : c2 < -10 ? "Les taux à court terme <b class=\"up\">baissent</b> : le marché attend une Fed plus souple, <b>plutôt défavorable au dollar</b>." : "Les taux bougent peu sur un mois.") : "") +
      (re ? " Le taux réel (après inflation) à 10 ans est à <b>" + fmt(re.v, 2) + " %</b> : " + (re.v > 2 ? "élevé, ce qui pèse sur l'or." : re.v < 1 ? "bas, ce qui soutient l'or." : "dans la moyenne.") : "") + (sp !== null ? " L'écart 10 ans − 2 ans est de " + tcPb(sp) + " : " + (sp < 0 ? "<b>courbe inversée</b>, signal historique de récession à venir." : sp < 50 ? "courbe plate." : "courbe pentue (croissance attendue).") : "");
    var tile = function (lab, v, unit, sub, c) { return kTile(lab, v === null || v === undefined ? "–" : fmt(v, unit === " pb" ? 0 : 2) + unit, sub || "", c || ""); };
    var sub = function (lab) { var a = ch(lab, "w1"), b = ch(lab, "m1"); return (a !== null ? tcPb(a) + " en 1 sem. · " : "") + (b !== null ? tcPb(b) + " en 1 mois" : ""); };
    return '<section class="gxsec"><h3>Les taux maintenant</h3><p>' + sent + '</p><div class="ksts">' + tile("US 2 ans", y2, " %", sub("2A")) + tile("US 10 ans", y10, " %", sub("10A")) + tile("US 30 ans", y30, " %", sub("30A")) +
      kTile("Écart 10 ans − 2 ans", tcPb(sp), sp !== null ? (sp < 0 ? "courbe inversée" : "courbe normale") : "", sp < 0 ? "down" : "") + (re ? tile("Taux réel 10 ans", re.v, " %", "après inflation · " + shortD(re.asof)) : "") + (be ? tile("Inflation attendue 10 ans", be.v, " %", "par le marché · " + shortD(be.asof)) : "") +
      (de ? tile("Allemagne 10 ans (Bund)", de.y, " %", "écart avec les US : " + tcPb(y10 !== null ? (y10 - de.y) * 100 : null)) : "") + "</div>" +
      '<div class="tchd"><h4>Taux réel et inflation attendue (10 ans)</h4>' + tcSeg("data-tcrper", TC.rper, [[91, "3 mois"], [182, "6 mois"], [365, "1 an"]]) + '</div><div class="uchart" id="tcReal"></div><p class="hint">Glissez sur le graphique pour zoomer sur une période ; double-clic pour revenir.</p><p class="hint">Taux nominal = taux réel + inflation attendue. C\'est surtout le taux réel qui fait bouger l\'or : quand il monte, l\'or a tendance à baisser.</p></section>';
  }
  function tcChartsNow() { var re = fred("DFII10"), be = fred("T10YIE"); if ($("tcReal") && re && re.hist) anaChart($("tcReal"), [{ main: true, label: "taux réel", color: "#f2b01e", width: 2, pts: tcCut(re.hist, TC.rper) }].concat(be && be.hist ? [{ label: "inflation attendue", color: "#5aa9e6", width: 1.6, pts: tcCut(be.hist, TC.rper) }] : []), { h: 220, dec: 2, unit: " %", tags: true, zoom: true }); }
  function tcCurveSvg(c, id) {
    var W = 720, H = 250, pl = 44, pr = 96, pt = 14, pb = 26, keys = [["now", "#f2b01e", 2.6], ["w1", "#5aa9e6", 1.6], ["m1", "#c9a0ff", 1.6], ["m3", "#8d877a", 1.6]].filter(function (k) { return c[k[0]] && (k[0] === "now" || TC.cmp === "all" || TC.cmp === k[0]); });
    var all = []; keys.forEach(function (k) { c[k[0]].v.forEach(function (v) { if (v !== null) all.push(v); }); }); var lo = Math.min.apply(null, all) - 0.1, hi = Math.max.apply(null, all) + 0.1, n = c.tenors.length;
    var X = function (i) { return pl + i / (n - 1) * (W - pl - pr); }, Y = function (v) { return pt + (1 - (v - lo) / (hi - lo)) * (H - pt - pb); }, g = "";
    for (var q = Math.ceil(lo * 4) / 4; q <= hi; q += 0.25) g += '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + Y(q).toFixed(1) + '" y2="' + Y(q).toFixed(1) + '" stroke="rgba(255,255,255,.06)"/><text x="' + (pl - 6) + '" y="' + (Y(q) + 3).toFixed(1) + '" text-anchor="end" class="ksvt">' + fmt(q, 2) + "</text>";
    var lab = c.tenors.map(function (t, i) { return '<text x="' + X(i).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle" class="ksvt">' + (t === "1A" ? "1 an" : t.replace("A", " ans").replace("M", " mois")) + "</text>"; }).join("");
    var nm = { now: "aujourd'hui", w1: "il y a 1 sem.", m1: "il y a 1 mois", m3: "il y a 3 mois" };
    var LY = {}, ord = keys.filter(function (k) { return c[k[0]].v[n - 1] !== null; }).map(function (k) { return [k[0], Y(c[k[0]].v[n - 1]) + 4]; }).sort(function (p, q) { return p[1] - q[1]; });
    ord.forEach(function (o, j) { if (j && o[1] < ord[j - 1][1] + 12) o[1] = ord[j - 1][1] + 12; LY[o[0]] = o[1]; });
    var lines = keys.slice().reverse().map(function (k, ki) { var d = "", seg = []; c[k[0]].v.concat([null]).forEach(function (v, i) { if (v === null) { if (seg.length) d += kSmooth(seg); seg = []; return; } seg.push([X(i), Y(v)]); }); var lv = c[k[0]].v[n - 1];
      return '<path class="cvln" pathLength="1" d="' + d + '" fill="none" stroke="' + k[1] + '" stroke-width="' + k[2] + '" stroke-linecap="round" style="animation-delay:' + (ki * 0.18) + 's' + (k[0] === "now" ? "" : ";opacity:.85") + '"/>' + (lv !== null ? '<text x="' + (W - pr + 6) + '" y="' + LY[k[0]].toFixed(1) + '" class="ksvt" fill="' + k[1] + '">' + nm[k[0]] + "</text>" : "") + c[k[0]].v.map(function (v, i) { return v === null ? "" : '<circle cx="' + X(i).toFixed(1) + '" cy="' + Y(v).toFixed(1) + '" r="' + (k[0] === "now" ? 3 : 2) + '" fill="' + k[1] + '"><title>' + c.tenors[i] + " " + nm[k[0]] + " : " + fmt(v, 2) + " %</title></circle>"; }).join(""); }).join("");
    TC_CV[id] = { c: c, X: X, Y: Y, n: n, keys: keys, W: W, H: H, pt: pt, pb: pb };
    return '<div class="tcwrap"><svg class="sdsvg tccv" data-tccv="' + id + '" viewBox="0 0 ' + W + " " + H + '">' + g + lab + lines + '<line class="tcguide" x1="0" x2="0" y1="' + pt + '" y2="' + (H - pb) + '" style="display:none"/></svg><div class="tcread" id="tcrd-' + id + '">Passez la souris (ou le doigt) sur la courbe pour lire chaque durée.</div></div>';
  }
  function tcHover(e) {
    var sv = e.target.closest && e.target.closest(".tccv"); if (!sv) return; var D = TC_CV[sv.getAttribute("data-tccv")]; if (!D) return;
    var bb = sv.getBoundingClientRect(), x = (e.clientX - bb.left) / bb.width * D.W, i = 0, best = 1e9;
    for (var j = 0; j < D.n; j++) { var dd = Math.abs(D.X(j) - x); if (dd < best) { best = dd; i = j; } }
    var g = sv.querySelector(".tcguide"); g.setAttribute("x1", D.X(i)); g.setAttribute("x2", D.X(i)); g.style.display = "";
    var t = D.c.tenors[i], now = D.c.now.v[i], nm = t === "1A" ? "1 an" : t.replace("A", " ans").replace("M", " mois");
    $("tcrd-" + sv.getAttribute("data-tccv")).innerHTML = "<b>" + nm + "</b> : " + D.keys.map(function (k) { var v = D.c[k[0]].v[i]; if (v === null || v === undefined) return ""; return '<span style="color:' + k[1] + '">' + TC_NM[k[0]] + " " + fmt(v, 2) + " %</span>" + (k[0] !== "now" && now !== null ? " (" + tcPb((now - v) * 100) + " depuis)" : ""); }).filter(Boolean).join(" · ");
  }
  document.addEventListener("mousemove", tcHover); document.addEventListener("touchstart", function (e) { if (e.touches && e.touches[0]) tcHover({ target: e.target, clientX: e.touches[0].clientX }); }, { passive: true });
  /* ce qui a bougé : variation de chaque durée depuis la date choisie */
  function tcMoveSvg(c) {
    var ref = tcRef(), R = c[ref]; if (!R) return ""; var n = c.tenors.length, d = c.tenors.map(function (t, i) { var a = c.now.v[i], b = R.v[i]; return a === null || b === null || a === undefined || b === undefined ? null : (a - b) * 100; });
    var mx = Math.max.apply(null, d.map(function (v) { return Math.abs(v || 0); }).concat([5])), W = 720, pl = 10, pr = 10, bw = (W - pl - pr) / n, hasP = d.some(function (v) { return v > 0; }), hasN = d.some(function (v) { return v < 0; }), H = hasP && hasN ? 170 : 112, mid = hasP && hasN ? 80 : hasP ? 84 : 18;
    var bars = d.map(function (v, i) { var x = pl + i * bw + bw * 0.18, w = bw * 0.64, t = c.tenors[i], nm = t === "1A" ? "1 an" : t.replace("A", " ans").replace("M", " mois"); if (v === null) return '<text x="' + (x + w / 2).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="middle" class="ksvt">' + nm + "</text>";
      var h = Math.abs(v) / mx * 62, y = v >= 0 ? mid - h : mid, col = v >= 0 ? "#ff8a5c" : "#5aa9e6";
      return '<rect class="tcbarv" x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + w.toFixed(1) + '" height="' + Math.max(1, h).toFixed(1) + '" rx="3" fill="' + col + '" style="animation-delay:' + (i * 0.04) + 's"/><text x="' + (x + w / 2).toFixed(1) + '" y="' + (v >= 0 ? y - 4 : y + h + 11).toFixed(1) + '" text-anchor="middle" class="ksvt" fill="' + col + '">' + (v > 0 ? "+" : v < 0 ? "−" : "") + Math.round(Math.abs(v)) + '</text><text x="' + (x + w / 2).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="middle" class="ksvt">' + nm + "</text>"; }).join("");
    return '<svg class="sdsvg" viewBox="0 0 ' + W + " " + H + '"><line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + mid + '" y2="' + mid + '" stroke="rgba(255,255,255,.18)"/>' + bars + "</svg>";
  }
  function tcMoveRead(c) { var ref = tcRef(), R = c[ref]; if (!R) return ""; var i2 = c.tenors.indexOf("2A"), i10 = c.tenors.indexOf("10A"); var a = (c.now.v[i2] - R.v[i2]) * 100, b = (c.now.v[i10] - R.v[i10]) * 100; if (isNaN(a) || isNaN(b)) return "";
    return "Depuis " + TC_NM[ref].replace("il y a ", "") + " : 2 ans " + tcPb(a) + ", 10 ans " + tcPb(b) + ". " + (a > 5 && b > 5 ? (a > b + 5 ? "Hausse menée par les taux courts (<b>aplatissement baissier</b>) : le marché attend une banque centrale plus ferme." : b > a + 5 ? "Hausse menée par les taux longs (<b>pentification baissière</b>) : inflation ou dette inquiètent." : "Hausse parallèle des taux.") : a < -5 && b < -5 ? (a < b - 5 ? "Baisse menée par les taux courts (<b>pentification haussière</b>) : le marché attend des baisses de taux." : b < a - 5 ? "Baisse menée par les taux longs (<b>aplatissement haussier</b>) : on craint un ralentissement." : "Baisse parallèle des taux.") : "Mouvements faibles ou dans des sens opposés."); }
  function tcRead(c, nm) { var a = tcAt(c, "2A", "now"), b = tcAt(c, "10A", "now"), a1 = tcAt(c, "2A", "m1"), b1 = tcAt(c, "10A", "m1"); if (a === null || b === null) return "";
    var s = (b - a) * 100, s1 = a1 !== null && b1 !== null ? (b1 - a1) * 100 : null;
    return nm + " : écart 10 ans − 2 ans de <b>" + tcPb(s) + "</b> (" + (s < 0 ? "courbe inversée" : s < 50 ? "courbe plate" : "courbe pentue") + ")" + (s1 !== null ? ", contre " + tcPb(s1) + " il y a un mois : la courbe " + (s - s1 > 8 ? "<b>se pentifie</b> (taux longs qui montent plus vite : on anticipe plus de croissance ou d'inflation, ou on se méfie de la dette)" : s - s1 < -8 ? "<b>s'aplatit</b> (taux courts qui montent plus vite : banque centrale plus ferme, ou ralentissement attendu)" : "bouge peu") : "") + "."; }
  function tcTbl(c) {
    var nm = function (t) { return t === "1A" ? "1 an" : t.replace("A", " ans").replace("M", " mois"); }, cell = function (k, i) { var a = c.now.v[i], b = c[k] && c[k].v[i]; if (a === null || b === null || b === undefined) return '<td class="r">–</td>'; var v = (a - b) * 100; return '<td class="r num ' + (v > 1 ? "down" : v < -1 ? "up" : "") + '">' + tcPb(v) + "</td>"; };
    return '<details class="tcdet"><summary>Les chiffres, durée par durée</summary><div class="tbl"><table class="gxt"><thead><tr><th>Durée</th><th class="r">Aujourd\'hui</th><th class="r">sur 1 sem.</th><th class="r">sur 1 mois</th><th class="r">sur 3 mois</th></tr></thead><tbody>' +
      c.tenors.map(function (t, i) { var a = c.now.v[i]; return a === null || a === undefined ? "" : "<tr><td>" + nm(t) + '</td><td class="r num"><b>' + fmt(a, 2) + " %</b></td>" + cell("w1", i) + cell("m1", i) + cell("m3", i) + "</tr>"; }).join("") + "</tbody></table></div></details>";
  }
  function tcTabCurves() {
    var us = tcCv("us"), eu = tcCv("eu"); if (!us && !eu) return '<section class="gxsec"><p class="hint">Courbes en attente du robot.</p></section>';
    var tools = '<section class="gxsec tctools"><div class="tchd"><span class="muted">Comparer aujourd\'hui avec</span>' + tcSeg("data-tccmp", TC.cmp, [["w1", "1 semaine"], ["m1", "1 mois"], ["m3", "3 mois"], ["all", "les trois"]]) + '</div><div class="tchd"><span class="muted">Historique sur</span>' + tcSeg("data-tcper", TC.per, [[30, "1 mois"], [91, "3 mois"], [182, "6 mois"]]) + "</div></section>";
    var blk = function (c, id, nm, title, hint) { return '<section class="gxsec"><h3>' + title + "</h3><p>" + tcRead(c, nm) + "</p>" + tcCurveSvg(c, id) + '<p class="hint">' + hint + "</p>" + tcTbl(c) + '<h4>Ce qui a bougé depuis ' + TC_NM[tcRef()].replace("il y a ", "") + ' (en points de base)</h4><p>' + tcMoveRead(c) + "</p>" + tcMoveSvg(c) + '<p class="hint">Orange = le taux a monté, bleu = il a baissé (1 pb = 0,01 %).</p>' +
      (c.hist2 && c.hist10 ? '<h4>Taux à 2 et 10 ans dans le temps</h4><div class="uchart" id="tch-' + id + '"></div><h4>Écart 10 ans − 2 ans (la pente)</h4><div class="uchart" id="tcs-' + id + '"></div><p class="hint">Sous zéro = courbe inversée. Glissez sur un graphique pour zoomer ; double-clic pour revenir.</p>' : "") + "</section>"; };
    return tools + (us ? blk(us, "us", "États-Unis", "Courbe des taux américains", "Chaque point = le taux d'une obligation du Trésor selon sa durée (au " + shortD(us.now.d) + "). Normalement, plus c'est long, plus le taux est haut.") : "") +
      (eu ? blk(eu, "eu", "Zone euro", "Courbe des taux de la zone euro", "Courbe des obligations notées AAA de la zone euro calculée par la BCE (au " + shortD(eu.now.d) + ").") : "");
  }
  function tcChartsCurves() {
    ["us", "eu"].forEach(function (id) { var c = tcCv(id); if (!c || !c.hist2 || !c.hist10 || !$("tch-" + id)) return;
      var h2 = tcCut(c.hist2, TC.per), h10 = tcCut(c.hist10, TC.per), m = {}; h2.forEach(function (r) { m[r[0]] = r[1]; });
      var sp = h10.filter(function (r) { return m[r[0]] !== undefined && r[1] !== null && m[r[0]] !== null; }).map(function (r) { return [r[0], Math.round((r[1] - m[r[0]]) * 1000) / 10]; });
      anaChart($("tch-" + id), [{ main: true, label: "10 ans", color: "#f2b01e", width: 2, pts: h10 }, { label: "2 ans", color: "#5aa9e6", width: 1.8, pts: h2 }], { h: 220, dec: 2, unit: " %", tags: true, zoom: true });
      anaChart($("tcs-" + id), [{ main: true, label: "pente", color: "#c9a0ff", width: 2, pts: sp }], { h: 170, dec: 0, unit: " pb", tags: true, zoom: true, ref: 0 }); });
  }
  /* Règle de Taylor : le taux « juste » selon l'inflation et le chômage */
  function tcTabTaylor() {
    var R = AUTO.cbtools && AUTO.cbtools.rstar && AUTO.cbtools.rstar.s && AUTO.cbtools.rstar.s.US, rs = R && R.length ? R[R.length - 1][1] : 0.8, core = AUTO.derived && AUTO.derived.us_pce_core, un = AUTO.derived && AUTO.derived.us_unemp, ff = bcRate("USD");
    if (!core || !un || !ff) return '<section class="gxsec"><p class="hint">Inflation ou chômage américains en attente du robot.</p></section>';
    var nairu = 4.2, gap = -2 * (un.v - nairu), tay = rs + core.v + 0.5 * (core.v - 2) + 0.5 * gap, d = ff.v - tay;
    var rows = [["Taux neutre réel (r*)", fmt(rs, 2) + " %", "Fed de New York"], ["Inflation sous-jacente (PCE)", fmt(core.v, 2) + " %", "au " + shortD(srcDate(core.asof))], ["Écart à la cible de 2 %", (core.v - 2 >= 0 ? "+" : "−") + fmt(Math.abs(core.v - 2), 2) + " pt", "× 0,5"], ["Chômage", fmt(un.v, 1) + " %", "au " + shortD(srcDate(un.asof))], ["Écart de production estimé", (gap >= 0 ? "+" : "−") + fmt(Math.abs(gap), 2) + " pt", "chômage vs " + fmt(nairu, 1) + " % (loi d'Okun) × 0,5"]];
    return '<section class="gxsec"><h3>Règle de Taylor : quel taux pour la Fed ?</h3><div class="ksts">' + kTile("Taux selon Taylor", fmt(tay, 2) + " %", "calcul ci-dessous") + kTile("Taux actuel de la Fed", fmt(ff.v, 2) + " %", "") + kTile("Écart", (d >= 0 ? "+" : "−") + fmt(Math.abs(d), 2) + " pt", d > 0.5 ? "Fed plus ferme que la règle" : d < -0.5 ? "Fed plus souple que la règle" : "Fed en ligne", d < -0.5 ? "down" : d > 0.5 ? "up" : "") + "</div><p>" +
      (d < -0.5 ? "La règle de Taylor dit que le taux de la Fed devrait être <b>plus haut</b> (" + fmt(tay, 2) + " % contre " + fmt(ff.v, 2) + " %) : il y a encore de la place pour des <b>hausses de taux</b>, favorable au dollar." : d > 0.5 ? "La Fed est déjà <b>plus ferme</b> que ce que dit la règle : la place pour de nouvelles hausses est limitée, des baisses deviennent possibles." : "La Fed est à peu près au taux indiqué par la règle : pas de pression nette dans un sens.") +
      '</p><div class="tbl"><table class="gxt"><tbody>' + rows.map(function (r) { return "<tr><td>" + r[0] + '</td><td class="r num">' + r[1] + '</td><td><small class="muted">' + r[2] + "</small></td></tr>"; }).join("") + '</tbody></table></div><p class="hint">Formule de Taylor (1993) : taux = taux neutre réel + inflation + 0,5 × (inflation − 2 %) + 0,5 × écart de production. Calcul maison, simplifié : un repère, pas une prévision officielle.</p></section>';
  }
  /* Zone euro : écarts de taux des pays avec l'Allemagne (le « spread ») */
  function tcTabZe() {
    var Z = AUTO.ezspread, F = AUTO.frag; if (!Z || !Z.cc) return '<section class="gxsec"><p class="hint">Écarts de la zone euro en attente du robot.</p></section>';
    var L = Z.cc.slice().sort(function (a, b) { return b.bp - a.bp; }), mx = Math.max.apply(null, L.map(function (x) { return x.bp; }).concat([1])), it = L.filter(function (x) { return x.cc === "IT"; })[0], fr = L.filter(function (x) { return x.cc === "FR"; })[0], sv = F && F.sov;
    var sent = "Écart avec l'Allemagne à 10 ans : " + (fr ? "France <b>" + fmt(fr.bp, 0) + " pb</b>" + (fr.d5 !== null && fr.d5 !== undefined ? " (" + tcPb(fr.d5) + " en 5 jours)" : "") : "") + (it ? ", Italie <b>" + fmt(it.bp, 0) + " pb</b>" + (it.d5 !== null && it.d5 !== undefined ? " (" + tcPb(it.d5) + ")" : "") : "") + ". " +
      (sv ? "Indice de stress souverain de la BCE (SovCISS) : " + fmt(sv.v, 3) + ", rang " + sv.p + "/100 depuis 2008 : " + (sv.p >= 80 ? "<b class=\"down\">tension forte, mauvais pour l'euro</b>." : sv.p <= 30 ? "<b class=\"up\">calme</b>." : "tension modérée.") : "") + " Des écarts qui montent = les investisseurs s'inquiètent de la dette d'un pays, ce qui pèse sur l'euro.";
    return '<section class="gxsec"><h3>Zone euro : les écarts de taux avec l\'Allemagne</h3><p>' + sent + '</p><div class="tbl"><table class="gxt"><thead><tr><th>Pays</th><th class="r">Taux 10 ans</th><th>Écart avec l\'Allemagne</th><th class="r">5 jours</th><th class="r">Rang 1 an</th></tr></thead><tbody>' +
      L.map(function (x) { return "<tr><td>" + esc(x.name) + '</td><td class="r num">' + fmt(x.y, 2) + ' %</td><td><span class="tcbar"><i style="width:' + Math.round(x.bp / mx * 100) + '%"></i></span> <b class="num">' + fmt(x.bp, 0) + ' pb</b></td><td class="r num ' + (x.d5 > 0 ? "down" : x.d5 < 0 ? "up" : "") + '">' + tcPb(x.d5) + '</td><td class="r num">' + (x.p1y === null || x.p1y === undefined ? "–" : x.p1y + "/100") + "</td></tr>"; }).join("") +
      '</tbody></table></div><p class="hint">pb = points de base (0,01 %). Rang 1 an : 100 = écart le plus large de l\'année. Taux du Bund allemand : ' + (Z.de ? fmt(Z.de.y, 2) + " %" : "–") + ".</p></section>";
  }
  /* Écarts de taux directeur avec la Fed : ce qui attire l'argent vers une devise */
  function tcTabGap() {
    var us = bcRate("USD"); if (!us) return '<section class="gxsec"><p class="hint">Taux directeurs en attente.</p></section>';
    var L = Object.keys(BC_L).filter(function (c) { return c !== "USD"; }).map(function (c) { var r = bcRate(c), p = bcPath(c), fp = bcPath("USD"); return { c: c, r: r, d: r ? (r.v - us.v) * 100 : null, e: p && fp ? p.pb - fp.pb : null }; });
    var mx = Math.max.apply(null, L.map(function (x) { return Math.abs(x.d || 0); }).concat([1]));
    return '<section class="gxsec"><h3>Écarts de taux avec les États-Unis</h3><p>Taux de la Fed : <b>' + fmt(us.v, 2) + ' %</b>. Une devise dont le taux est <b>plus haut</b> que celui du dollar rapporte plus (« portage ») ; si l\'écart <b>se creuse en sa faveur</b> dans les mois à venir, elle a un avantage.</p><div class="tbl"><table class="gxt"><thead><tr><th>Devise</th><th class="r">Taux</th><th>Écart actuel avec le dollar</th><th class="r">Évolution attendue de l\'écart</th></tr></thead><tbody>' +
      L.map(function (x) { var w = Math.round(Math.abs(x.d || 0) / mx * 50); return "<tr><td><b>" + x.c + '</b> <small class="muted">' + BC_L[x.c][0] + '</small></td><td class="r num">' + (x.r ? fmt(x.r.v, 2) + " %" : "–") + '</td><td><span class="tcgap"><i style="' + (x.d >= 0 ? "left:50%" : "right:50%") + ";width:" + w + "%;background:" + (x.d >= 0 ? "#3ddc97" : "#ff5c4f") + '"></i></span> <b class="num ' + (x.d >= 0 ? "up" : "down") + '">' + tcPb(x.d) + '</b></td><td class="r num ' + (x.e > 15 ? "up" : x.e < -15 ? "down" : "") + '">' + (x.e === null ? "–" : tcPb(x.e) + (x.e > 15 ? " ↑" : x.e < -15 ? " ↓" : "")) + "</td></tr>"; }).join("") +
      '</tbody></table></div><p class="hint">Évolution attendue : différence entre les hausses (ou baisses) de taux attendues pour cette banque centrale et pour la Fed (contrats à terme, 12 mois ou 6 mois). ↑ = l\'écart va dans le sens de la devise.</p></section>';
  }
  function tcTabLearn() {
    return '<section class="gxsec"><h3>Les taux en 4 idées</h3><ul class="gxlist"><li><b>Taux à 2 ans</b> : suit ce que le marché attend de la banque centrale dans les deux ans.</li><li><b>Taux à 10 ans</b> : reflète la croissance et l\'inflation attendues, et la confiance dans la dette de l\'État.</li><li><b>Taux réel</b> : le taux après inflation. C\'est lui qui compte pour l\'or : un taux réel élevé rend l\'or moins attirant.</li><li><b>Courbe inversée</b> (taux à 2 ans au-dessus du 10 ans) : le marché anticipe des baisses de taux futures, souvent avant une récession.</li></ul></section>' +
      '<section class="gxsec"><h3>Ce que ça change pour vos marchés</h3><ul class="gxlist"><li><b>Dollar</b> : taux américains en hausse = dollar soutenu.</li><li><b>Or</b> : taux réels en hausse = or sous pression.</li><li><b>EUR/USD</b> : suit l\'écart de taux entre l\'Allemagne et les États-Unis.</li><li><b>USD/JPY</b> : très sensible à l\'écart entre les taux américains et japonais.</li></ul></section>';
  }
  document.addEventListener("click", function (e) { var t = e.target.closest && e.target.closest("[data-tctab],[data-tccmp],[data-tcper],[data-tcrper]"); if (!t) return; e.preventDefault();
    if (t.dataset.tctab) TC.tab = t.dataset.tctab; if (t.dataset.tccmp) TC.cmp = t.dataset.tccmp; if (t.dataset.tcper) TC.per = +t.dataset.tcper; if (t.dataset.tcrper) TC.rper = +t.dataset.tcrper;
    tcSave(); var y = window.scrollY; tcRender(); if (!t.dataset.tctab) window.scrollTo(0, y); });
  /* ---------- Actualités (refait le 3 déc. 2026) : l'essentiel, le fil, banques et analyses, à lire, vidéos, d'où viennent les articles ---------- */
  var NW = { tab: "ess", k: "all", a: "all", urg: false, vid: null, chip: "all" };
  try { var nwq = JSON.parse(localStorage.getItem("mf-nw") || "{}"); ["tab", "k", "a", "urg"].forEach(function (k) { if (nwq[k] !== undefined) NW[k] = nwq[k]; }); } catch (x) { /* facultatif */ }
  function nwSave() { try { localStorage.setItem("mf-nw", JSON.stringify({ tab: NW.tab, k: NW.k, a: NW.a, urg: NW.urg })); } catch (x) { /* facultatif */ } }
  var NW_K = { "marchés": "Marchés", trader: "Traders", monde: "Monde" };
  var NW_AN = { USD: "Dollar", EUR: "Euro", GBP: "Livre", JPY: "Yen", CHF: "Franc suisse", AUD: "Dollar australien", CAD: "Dollar canadien", NZD: "Dollar néo-zélandais", XAU: "Or", XAG: "Argent", NAS: "Nasdaq", SPX: "S&P 500", DOW: "Dow Jones", OIL: "Pétrole", BTC: "Bitcoin", BCE: "BCE", GAS: "Gaz" };
  function nwAn(a) { return NW_AN[a] || a; }
  function nwAge(t) { var m = Math.round((Date.now() - t) / 6e4); return m < 1 ? "à l'instant" : m < 60 ? "il y a " + m + " min" : m < 1440 ? "il y a " + Math.round(m / 60) + " h" : "il y a " + Math.round(m / 1440) + " j"; }
  /* ---------- Fiche de fiabilité de chaque information (phase 3 de l'audit, 3 déc. 2026) ----------
     4 niveaux : 1 source officielle ; 2 agence ou média professionnel ; 3 analyse ou commentaire ; 4 non confirmé.
     Une analyse de banque n'est jamais un fait officiel ; un « selon des sources » n'est jamais présenté comme confirmé. */
  var REL_OFF = /^(Fed|BCE|BoE|BoJ|BNS|RBA|BoC|RBNZ|EIA|AIE|OPEP|AIEA|OCHA|OMC|CNUCED|BRI|Trésor|Maison Blanche|Département d'État|Conseil de l'UE|Commission européenne|ONU|Affaires étrangères|World Gold Council)/i;
  var REL_HOSTOFF = /(^|\.)(federalreserve\.gov|ecb\.europa\.eu|bankofengland\.co\.uk|boj\.or\.jp|snb\.ch|rba\.gov\.au|bankofcanada\.ca|rbnz\.govt\.nz|eia\.gov|iea\.org|opec\.org|iaea\.org|reliefweb\.int|wto\.org|unctad\.org|un\.org|bis\.org|treasury\.gov|treasurydirect\.gov|whitehouse\.gov|state\.gov|consilium\.europa\.eu|ec\.europa\.eu|imf\.org|worldbank\.org|oecd\.org|bls\.gov|bea\.gov|gold\.org)$/;
  var REL_AG = /^(Reuters|AP |AP$|AFP|Bloomberg|BNN Bloomberg|CNBC|BBC|The Guardian|France 24|DW|NPR|Al Jazeera|MarketWatch|Investing\.com|Nikkei|Financial Times|Wall Street Journal)/i;
  var REL_AN = /^(FXStreet|FXEmpire|Action ?Forex|MarketPulse|ZeroHedge|Wolf Street|MishTalk|Real Investment|Marc to Market|MacroMicro|Employ America|BabyPips|Econbrowser|Calculated Risk|Fed de New York|ING|UBS|Saxo|Rabobank|Goldman|JPMorgan|Morgan Stanley|Wells Fargo|BlackRock|Deutsche Bank|HSBC|Kitco)/i;
  var REL_RUM = /\b(reportedly|sources? (say|said|tell|told|familiar)|people familiar|according to (a )?(person|people|sources?)|rumou?rs?|unconfirmed|said to be|is said to|mulls?|weighs?|considering|per sources|citing (sources|people)|- (report|sources)$|\breport:)/i;
  var REL_OPIN = /\b(opinion|column|analysis|outlook|forecast|preview|review|technical|chart|levels?|what to watch|trade idea|could|why|how)\b/i;
  var REL_REG = [["États-Unis", /\b(US|U\.S\.|United States|America\w*|Fed|FOMC|Powell|Warsh|Treasur\w*|Wall Street|Trump|Washington|White House|Congress|Senat\w*|NFP|payrolls?)\b/i], ["Zone euro", /\b(ECB|eurozone|euro area|Lagarde|German\w*|France|French|Ital\w*|Spain|EU\b|Brussels)\b/i],
    ["Royaume-Uni", /\b(UK|Britain|British|BoE|Bailey|sterling|London)\b/i], ["Japon", /\b(Japan\w*|BoJ|Ueda|yen|Tokyo|Takaichi|Katayama)\b/i], ["Chine", /\b(China|Chinese|Beijing|Xi\b|yuan|PBOC|Taiwan)\b/i],
    ["Moyen-Orient", /\b(Iran\w*|Israel\w*|Gaza|Saudi|Houthi\w*|Yemen|Hormuz|Red Sea|Qatar|UAE|Iraq|Syria|Lebanon|OPEC)\b/i], ["Russie / Ukraine", /\b(Russia\w*|Ukrain\w*|Kremlin|Putin|Moscow|Kyiv)\b/i],
    ["Canada", /\b(Canad\w*|BoC|Ottawa|loonie)\b/i], ["Australie / N.-Z.", /\b(Australi\w*|RBA|New Zealand|RBNZ|Kiwi)\b/i], ["Suisse", /\b(Swiss|SNB|Switzerland|franc)\b/i], ["Afrique", /\b(Africa\w*|Congo|Nigeria|Egypt|Kenya|Ethiopia|Sudan|Sahel)\b/i]];
  var REL_ACT = [["Fed", /\b(Fed|FOMC|Powell|Warsh|Waller|Williams)\b/], ["BCE", /\b(ECB|Lagarde)\b/], ["BoE", /\b(BoE|Bank of England|Bailey)\b/], ["BoJ", /\b(BoJ|Bank of Japan|Ueda)\b/], ["Trésor US", /\b(Treasury|Bessent)\b/],
    ["Maison Blanche", /\b(Trump|White House)\b/], ["OPEP", /\b(OPEC\+?)\b/], ["Chine", /\b(Xi Jinping|Beijing|PBOC)\b/], ["Russie", /\b(Putin|Kremlin)\b/], ["Iran", /\bIran\w*\b/], ["Israël", /\bIsrael\w*\b/]];
  function relInfo(x) {
    var src = String(x.src || x.bank || ""), t = String(x.t || ""), host = ""; try { host = new URL(x.l).hostname.replace(/^www\./, ""); } catch (e) { /* lien absent */ }
    var lvl = 2, why = "média professionnel";
    if (x.lvl === 1 || x.o || REL_OFF.test(src) || REL_HOSTOFF.test(host)) { lvl = 1; why = "publication de l'organisme lui-même"; }
    else if (x.kind === "bank" || REL_AN.test(src) || (/investingLive/i.test(src) && REL_OPIN.test(t))) { lvl = 3; why = x.kind === "bank" ? "note ou recherche de banque : une opinion, pas un fait" : "analyse ou commentaire de marché"; }
    else if (REL_AG.test(src)) { lvl = 2; why = "agence de presse ou grand média"; }
    else if (/FinancialJuice|investingLive/i.test(src)) { lvl = 2; why = "flash de marché relayé"; }
    if (lvl !== 1 && REL_RUM.test(t)) { lvl = 4; why = "« selon des sources », rumeur ou intention : pas encore confirmé"; }
    var reg = REL_REG.filter(function (r) { return r[1].test(t); }).map(function (r) { return r[0]; }), act = REL_ACT.filter(function (r) { return r[1].test(t); }).map(function (r) { return r[0]; });
    var LAB = { 1: ["source officielle", "l1"], 2: ["agence / média pro", "l2"], 3: ["analyse / opinion", "l3"], 4: ["non confirmé", "l4"] };
    var st = lvl === 1 ? "officiel" : lvl === 2 ? "rapporté par " + (src || host) : lvl === 3 ? "interprétation, à recouper" : "à confirmer";
    return { lvl: lvl, lab: LAB[lvl][0], cls: LAB[lvl][1], why: why, st: st, reg: reg, act: act, host: host, src: src || host };
  }
  function relBadge(x) { var r = relInfo(x); return '<span class="nwlvl ' + r.cls + '" title="' + esc(r.why) + '">N' + r.lvl + " · " + r.lab + "</span>"; }
  function relSheet(x) {
    var r = relInfo(x), f = function (t) { return t ? new Date(t).toLocaleString("fr-FR", { timeZone: KIN, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "–"; };
    var pub = Date.parse(x.ts || (x.d ? x.d + "T12:00Z" : "")), got = Date.parse(x.got || "") || (x.live ? LN.at : NaN), cat = { "marchés": "marchés", monde: "monde / géopolitique", trader: "trading" }[x.k] || x.cat || (x.kind === "bank" ? "recherche bancaire" : "–");
    var rows = [["Fiabilité", '<span class="nwlvl ' + r.cls + '">Niveau ' + r.lvl + " · " + r.lab + '</span> <small class="muted">' + esc(r.why) + "</small>"], ["Statut", esc(r.st)], ["Source d'origine", esc(r.src) + (x.via ? ' <small class="muted">(trouvée via ' + esc(x.via) + ")</small>" : "")],
      ["Publié", f(pub) + " (Kinshasa)"], ["Collecté", isNaN(got) ? "–" : f(got) + (x.live ? " (relais, en direct)" : " (robot)")], ["Catégorie", esc(cat)], ["Pays / région", r.reg.length ? r.reg.map(esc).join(", ") : "–"], ["Acteurs", r.act.length ? r.act.map(esc).join(", ") : "–"]];
    return '<details class="relsheet"' + (r.lvl >= 3 ? " open" : "") + '><summary>Fiche de fiabilité : <span class="nwlvl ' + r.cls + '">N' + r.lvl + " · " + r.lab + "</span></summary><table><tbody>" + rows.map(function (q) { return "<tr><th>" + q[0] + "</th><td>" + q[1] + "</td></tr>"; }).join("") + '</tbody></table>' + (function () { var e = evBuild().byL[x.l]; if (!e || e.n < 2) return '<p class="hint">Aucune autre source n\'a encore publié ce fait dans les 48 dernières heures : une seule origine.</p>'; var st = evStatus(e); return '<p><b class="' + st[1] + '">' + st[0] + "</b> · " + e.n + " titres sur cet événement, première publication par " + esc(e.first.src) + " · origines : " + e.origs.map(esc).join(", ") + (e.relays ? " (+ " + e.relays + " reprise(s) par des fils de flashs, non comptées)" : "") + "</p>"; })() + "</details>";
  }
  /* ---------- Regroupement par événement (phase 4 de l'audit, 3 déc. 2026) ----------
     Des titres différents qui parlent du même fait (mêmes mots importants, mêmes acteurs, moins de 36 h d'écart) forment un seul
     événement. On compte les confirmations INDÉPENDANTES : dix médias qui reprennent la même dépêche Reuters = une seule origine. */
  var EV_STOP = {}; "the a an of to in on for and or with as at by from is are be after over amid says said say new its it this that will than into about more most has have was were what when how why who not but his her their they them he she we you our your you've up down out off can could may might would should just also amid against before ever since still yet ahead live latest update updates news report reports week today day year years one two first last per via vs".split(" ").forEach(function (w) { EV_STOP[w] = 1; });
  /* origine réelle d'une source : les reprises d'une même agence ne comptent qu'une fois ; les fils de flashs relaient d'autres médias */
  var EV_ORIG = [[/^Reuters|US News/i, "Reuters"], [/^Bloomberg|^BNN Bloomberg/i, "Bloomberg"], [/^AP\b|^AP News|^AP Monde/i, "AP"], [/^CNBC/i, "CNBC"], [/^BBC/i, "BBC"], [/^The Guardian/i, "The Guardian"], [/^MarketWatch/i, "MarketWatch (Dow Jones)"]];
  var EV_RELAY = /^(FinancialJuice|investingLive)/i;
  function evOrig(src) { for (var i = 0; i < EV_ORIG.length; i++) if (EV_ORIG[i][0].test(src)) return EV_ORIG[i][1]; return src; }
  function evWords(t) { var o = {}; (String(t).replace(/^FinancialJuice:\s*/i, "").toLowerCase().match(/[a-z0-9][a-z0-9.%$'-]{2,}/g) || []).forEach(function (w) { w = w.replace(/['’]s$/, "").replace(/[.'-]+$/, ""); if (w.length >= 3 && !EV_STOP[w]) o[w] = 1; }); return o; }
  var EV = { key: "", list: [], byL: {} };
  function evBuild() {
    var N = allNews(), key = N.length + "|" + (N[0] ? N[0].l : "") + "|" + (AUTO && AUTO.generated);
    if (EV.key === key) return EV;
    var lim = Date.now() - 48 * 36e5, L = N.filter(function (x) { return flashTime(x) >= lim; }).slice(0, 450), W = L.map(function (x) { return evWords(x.t); }), K = W.map(function (w) { return Object.keys(w); }), T = L.map(flashTime);
    /* chaque titre est comparé au premier titre de chaque événement (pas de proche en proche : évite qu'un sujet large avale tout) */
    var ord = L.map(function (x, i) { return i; }).sort(function (a, b) { return T[a] - T[b]; }), C = [];
    ord.forEach(function (i) {
      var best = null, bs = 0;
      if (K[i].length >= 4) C.forEach(function (c) {
        if (Math.abs(T[i] - c.t) > 36 * 36e5) return;
        var a = K[i].length <= c.k.length ? K[i] : c.k, b = a === K[i] ? c.w : W[i], n = 0;
        for (var k = 0; k < a.length; k++) if (b[a[k]]) n++;
        var sc = n / a.length; if (n >= 3 && sc >= 0.5 && sc > bs) { bs = sc; best = c; }
      });
      if (best) best.m.push(L[i]); else C.push({ w: W[i], k: K[i], t: T[i], m: [L[i]] });
    });
    var G = {}; C.forEach(function (c, n) { G[n] = c.m; });
    var list = Object.keys(G).map(function (r) {
      var it = G[r].slice().sort(function (a, b) { return flashTime(a) - flashTime(b); }), orig = {}, rel = 0, off = false;
      it.forEach(function (x) { var ri = relInfo(x); if (ri.lvl === 1) off = true; if (EV_RELAY.test(x.src || "")) { rel++; return; } if (ri.lvl <= 2) orig[evOrig(x.src || "")] = 1; });
      var first = it[0], seen = evWords(first.t), news = [];
      it.slice(1).forEach(function (x) { var w = evWords(x.t), add = Object.keys(w).filter(function (k) { return !seen[k]; }); if (add.length >= 2) { news.push(x); add.forEach(function (k) { seen[k] = 1; }); } });
      return { items: it, first: first, last: it[it.length - 1], n: it.length, ind: Object.keys(orig).length, origs: Object.keys(orig), relays: rel, off: off, news: news.slice(0, 4), t0: flashTime(first), t1: flashTime(it[it.length - 1]) };
    });
    var byL = {}; list.forEach(function (e) { e.items.forEach(function (x) { byL[x.l] = e; }); });
    EV = { key: key, list: list, byL: byL }; return EV;
  }
  function evStatus(e) { return e.off ? ["confirmé par une source officielle", "up"] : e.ind >= 3 ? ["confirmé par " + e.ind + " sources indépendantes", "up"] : e.ind === 2 ? ["2 sources indépendantes", ""] : ["une seule origine : à confirmer", "down"]; }
  function evCard(e) {
    var f = function (t) { return new Date(t).toLocaleString("fr-FR", { timeZone: KIN, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }); }, st = evStatus(e), srcs = {}; e.items.forEach(function (x) { srcs[x.src] = 1; });
    var eph = e.items.filter(function (x) { return x.img; })[0];
    return '<div class="evcard' + (eph ? " hasph" : "") + '">' + (eph ? nwPh(eph, "evph") : "") + '<div class="nwm"><span class="num">' + f(e.t0) + (e.t1 - e.t0 > 6e4 ? " → " + f(e.t1) : "") + '</span><b class="' + st[1] + '">' + st[0] + "</b>" + relBadge(e.first) + "</div>" +
      '<a href="' + esc(e.first.l) + '" data-nwl="' + esc(e.first.l) + '">' + esc(String(e.first.t).replace(/^FinancialJuice:\s*/i, "")) + "</a>" +
      '<p class="evsrc">Première publication : <b>' + esc(e.first.src) + "</b> · " + e.n + " titre" + (e.n > 1 ? "s" : "") + " · origines indépendantes : " + (e.origs.length ? e.origs.map(esc).join(", ") : "aucune agence") + (e.relays ? " · " + e.relays + " reprise" + (e.relays > 1 ? "s" : "") + " par des fils de flashs (non comptées)" : "") + "</p>" +
      (e.news.length ? '<ul class="evnew">' + e.news.map(function (x) { return '<li><span class="num">' + f(flashTime(x)) + "</span> " + esc(x.src) + ' : <a href="' + esc(x.l) + '" data-nwl="' + esc(x.l) + '">' + esc(String(x.t).replace(/^FinancialJuice:\s*/i, "")) + "</a></li>"; }).join("") + '</ul><p class="hint">Éléments nouveaux apparus depuis la première publication.</p>' : "") + "</div>";
  }
  /* ---------- Phase 6 de l'audit (3 déc. 2026) : les faits vérifiés reliés aux pages Drivers, Ce matin et Géopolitique ----------
     Le terminal montre les faits, les mécanismes et la réaction du marché ; il ne décide pas à la place de l'utilisateur et ne tire
     jamais un biais d'un seul titre. */
  var P6_TH = [
    ["Fed et taux", /\b(Fed|FOMC|Powell|Warsh|Waller|rate (cut|hike)s?|interest rates?|yields?|Treasur\w*)\b/i, "Fed plus ferme (moins de baisses) → taux réels en hausse → dollar soutenu → l'or recule ; Fed plus souple → l'inverse.", "le pricing de la Fed, les taux réels et le dollar ne bougent pas dans le sens attendu"],
    ["Inflation", /\b(CPI|PCE|inflation|consumer prices|price index)\b/i, "Inflation plus forte que prévu → Fed plus ferme attendue → taux en hausse → pression sur l'or à court terme (l'or reste une protection contre une inflation durable).", "les anticipations d'inflation (point mort à 10 ans) et le pricing de la Fed ne réagissent pas"],
    ["Emploi", /\b(payrolls?|NFP|jobs report|unemployment|jobless|labor market|hiring)\b/i, "Emploi solide → Fed plus ferme → dollar soutenu, or sous pression ; emploi faible → baisses de taux attendues → soutien pour l'or.", "le taux à 2 ans et le pricing de la Fed restent stables après le chiffre"],
    ["Géopolitique", /\b(war|attack\w*|missile\w*|strikes?|drone\w*|invasion|sanctions?|Iran\w*|Israel\w*|Russia\w*|Ukrain\w*|Houthi\w*|Hormuz|Red Sea|Taiwan|ceasefire|nuclear)\b/i, "Tension → demande de valeur refuge → l'or monte ; si l'offre de pétrole est menacée, le pétrole monte aussi.", "l'or, le pétrole et le VIX ne réagissent pas, ou un apaisement rapide est annoncé (cessez-le-feu, démenti)"],
    ["Pétrole et énergie", /\b(oil|crude|OPEC\+?|Brent|WTI|gasoline|natural gas|LNG|refiner\w*|inventor\w*)\b/i, "Pétrole en hausse → inflation attendue en hausse → taux en hausse (pèse sur l'or) ; mais s'il monte par peur géopolitique, il accompagne souvent l'or.", "le pétrole ne suit pas, ou les stocks EIA montrent l'inverse"],
    ["Or et banques centrales", /\b(gold|bullion|central bank\w* (buy|purchas)\w*|reserves)\b/i, "Achats des banques centrales et entrées dans les fonds or → demande de fond → soutien durable pour l'or.", "les achats officiels ou les positions des fonds (CFTC) reculent"],
    ["Dollar", /\b(dollar|DXY|greenback|yen|euro|yuan|currenc\w*)\b/i, "Dollar en hausse → l'or (coté en dollars) devient plus cher pour le reste du monde → il recule ; dollar en baisse → l'inverse.", "le dollar se retourne dans la séance"]];
  function p6Theme(e) { var t = e.items.map(function (x) { return x.t; }).join(" "); return P6_TH.filter(function (h) { return h[1].test(t); }); }
  function p6Score(e) { var th = p6Theme(e), age = (Date.now() - e.t1) / 36e5; return (e.off ? 3 : 0) + Math.min(e.ind, 4) * 1.5 + th.length * 0.8 + (e.items.some(function (x) { return x.u; }) ? 1 : 0) - Math.min(3, age / 8); }
  /* Les 7 critères d'un vrai driver, pour un événement */
  function p6Driver(e) {
    var th = p6Theme(e), st = evStatus(e), r = relInfo(e.first), ok = function (b) { return b ? '<b class="up">✓</b>' : '<b class="down">✗</b>'; };
    var rows = [["1. Événement nouveau", ok((Date.now() - e.t0) < 36 * 36e5), "première publication " + nwAge(e.t0) + " par " + esc(e.first.src)],
      ["2. Source vérifiable", ok(r.lvl <= 2), "niveau " + r.lvl + " · " + r.lab],
      ["3. Importance", ok(th.length > 0), th.length ? th.map(function (h) { return h[0]; }).join(", ") : "aucun thème macro ou géopolitique majeur reconnu"],
      ["4. Mécanisme de transmission", ok(th.length > 0), th.length ? esc(th[0][2]) : "–"],
      ["5. Confirmations indépendantes", ok(e.ind >= 2 || e.off), st[0]],
      ["6. Réaction effective du marché", '<span data-p6rs="' + e.t0 + '">' + (P6R[e.t0] ? P6R[e.t0][1] : "…") + "</span>", '<span class="p6re" data-p6o="' + e.t0 + '">' + (P6R[e.t0] ? P6R[e.t0][0] : "mesure automatique en cours (or, dollar, taux, pétrole)…") + '</span><button type="button" class="chip" data-p6r="' + e.t0 + '" hidden></button>'],
      ["7. Ce qui invaliderait la lecture", "", th.length ? "si " + esc(th[0][3]) + "." : "–"]];
    return '<div class="evcard p6d"><div class="nwm"><span class="num">' + nwAge(e.t1) + "</span>" + relBadge(e.first) + '<b class="' + st[1] + '">' + st[0] + "</b></div>" + '<a href="' + esc(e.first.l) + '" data-nwl="' + esc(e.first.l) + '">' + esc(String(e.first.t).replace(/^FinancialJuice:\s*/i, "")) + "</a>" +
      '<table class="p6crit"><tbody>' + rows.map(function (q) { return "<tr><th>" + q[0] + '</th><td class="c">' + q[1] + "</td><td>" + q[2] + "</td></tr>"; }).join("") + "</tbody></table></div>";
  }
  function p6Events(filter, n) { return evBuild().list.filter(filter).sort(function (a, b) { return p6Score(b) - p6Score(a); }).slice(0, n); }
  /* Surveillance de l'or : les 11 facteurs, chacun avec sa date et son effet habituel (pas de signal) */
  function p6Xau() {
    var L = function (k) { var q = LIVE && LIVE.q && LIVE.q[k]; return q && typeof q.v === "number" ? q : null; }, D = (AUTO && AUTO.derived) || {}, rows = [];
    var add = function (n, v, d, ch, eff, read) { rows.push([n, v, d, ch, eff, read]); };
    var dx = L(".DXY"); if (dx) { var c = dx.p ? (dx.v / dx.p - 1) * 100 : null; add("Dollar (DXY)", fmt(dx.v, 2), dx.t ? new Date(dx.t).toLocaleString("fr-FR", { timeZone: KIN, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "–", c === null ? "–" : (c >= 0 ? "+" : "−") + fmt(Math.abs(c), 2) + " % aujourd'hui", "dollar ↑ → or ↓", c === null ? 0 : c > 0.15 ? -1 : c < -0.15 ? 1 : 0); }
    var y10 = L("US10Y"); if (y10) { var c2 = y10.p ? (y10.v - y10.p) * 100 : null; add("Taux US 10 ans", fmt(y10.v, 3) + " %", "en séance", c2 === null ? "–" : tcPb(c2) + " aujourd'hui", "taux ↑ → or ↓", c2 === null ? 0 : c2 > 3 ? -1 : c2 < -3 ? 1 : 0); }
    var re = fred("DFII10"); if (re) { var h = re.hist || [], m1 = h.length > 21 ? h[h.length - 22][1] : null, c3 = m1 !== null ? (re.v - m1) * 100 : null; add("Taux réel 10 ans", fmt(re.v, 2) + " %", shortD(re.asof), c3 === null ? "–" : tcPb(c3) + " sur 1 mois", "taux réel ↑ → or ↓ (le facteur le plus suivi)", c3 === null ? 0 : c3 > 10 ? -1 : c3 < -10 ? 1 : 0); }
    var F = typeof fedWatchCalc === "function" ? fedWatchCalc() : null; if (F && F.res.length) { var nx = F.res[0], pu = 0, pd = 0, ph = 0; nx.single.forEach(function (x) { if (x.s > 0) pu += x.p; else if (x.s < 0) pd += x.p; else ph += x.p; }); var y12 = g12m(F);
      add("Anticipations de la Fed", (pu > Math.max(ph, pd) ? "hausse " + Math.round(pu * 100) : pd > Math.max(ph, pu) ? "baisse " + Math.round(pd * 100) : "maintien " + Math.round(ph * 100)) + " % le " + shortD(nx.d), "contrats fed funds", y12 ? tcPb(y12.bp) + " attendus sur 12 mois" : "–", "Fed plus ferme → or ↓", y12 ? (y12.bp > 15 ? -1 : y12.bp < -15 ? 1 : 0) : 0); }
    if (D.us_cpi) add("Inflation (IPC, sur 12 mois)", fmt(D.us_cpi.v, 2) + " %", shortD(D.us_cpi.asof), "avant : " + fmt(D.us_cpi.prev, 2) + " %", "inflation ↑ → Fed plus ferme → or ↓ à court terme", D.us_cpi.v > D.us_cpi.prev ? -1 : 1);
    if (D.us_pce_core) add("Inflation sous-jacente PCE", fmt(D.us_pce_core.v, 2) + " %", shortD(D.us_pce_core.asof), "avant : " + fmt(D.us_pce_core.prev, 2) + " %", "idem (mesure suivie par la Fed)", D.us_pce_core.v > D.us_pce_core.prev ? -1 : 1);
    if (D.us_nfp) add("Emplois créés (NFP)", (D.us_nfp.v >= 0 ? "+" : "") + fmt(D.us_nfp.v, 0) + " k", shortD(D.us_nfp.asof), "chômage " + (D.us_unemp ? fmt(D.us_unemp.v, 1) + " %" : "–"), "emploi fort → or ↓", D.us_nfp.v > 150 ? -1 : D.us_nfp.v < 50 ? 1 : 0);
    var cx = AUTO && AUTO.cot2 && AUTO.cot2.XAU, mm = cx && cx.g && cx.g.mm; if (mm) add("Fonds spéculatifs (CFTC)", (mm.net >= 0 ? "+" : "−") + fmt(Math.abs(mm.net), 0) + " contrats", shortD(cx.date), (mm.net - mm.prev >= 0 ? "+" : "−") + fmt(Math.abs(mm.net - mm.prev), 0) + " sur la semaine · rang 3 ans " + mm.pct3y + "/100", "achats des fonds → or ↑ (extrême = risque de retournement)", mm.pct3y >= 90 || mm.pct3y <= 10 ? 0 : mm.net > mm.prev ? 1 : -1);
    var G = typeof cbGold === "function" ? cbGold() : null; if (G) add("Achats des banques centrales", (G.m3 >= 0 ? "+" : "−") + fmt(Math.abs(G.m3), 0) + " t sur 3 mois", "FMI, mensuel", fmt(G.m12, 0) + " t sur 12 mois", "achats officiels → or ↑", G.m3 > 5 ? 1 : G.m3 < -5 ? -1 : 0);
    var rt = AUTO && AUTO.risk_thermo; if (rt) add("Risque géopolitique et volatilité", rt.score + "/100", shortD(String(rt.asof).slice(0, 10)), "thermomètre du terminal", "tension ↑ → or ↑", rt.score >= 65 ? 1 : 0);
    var oil = L("@CL.1"), E = AUTO && AUTO.eia, ec = E && E.rows && E.rows.filter(function (r) { return /Commercial/.test(r.k); })[0]; if (oil || ec) add("Pétrole (WTI)", oil ? fmt(oil.v, 2) + " $" : "–", oil ? "en séance" : "–", (oil && oil.p ? ((oil.v / oil.p - 1) * 100 >= 0 ? "+" : "−") + fmt(Math.abs((oil.v / oil.p - 1) * 100), 2) + " % aujourd'hui" : "") + (ec ? " · stocks EIA " + (ec.ch >= 0 ? "+" : "−") + fmt(Math.abs(ec.ch), 1) + " M (" + shortD(E.asof) + ")" : ""), "pétrole ↑ → inflation ↑ → taux ↑ (pèse) ; si peur géopolitique, il accompagne l'or", 0);
    var R = { "1": ['<b class="up">soutient l\'or</b>'], "-1": ['<b class="down">pèse sur l\'or</b>'], "0": ['<span class="muted">neutre / ambigu</span>'] };
    var s = rows.reduce(function (a, r) { return a + r[5]; }, 0), up = rows.filter(function (r) { return r[5] > 0; }).length, dn = rows.filter(function (r) { return r[5] < 0; }).length;
    return '<section class="gxsec" id="p6x"><h3>Surveillance de l\'or : les faits du moment</h3><p>' + rows.length + " facteurs suivis : <b class=\"up\">" + up + " soutiennent</b>, <b class=\"down\">" + dn + " pèsent</b>, " + (rows.length - up - dn) + " neutres ou ambigus. Ce décompte n'est <b>pas un signal</b> : les facteurs n'ont pas le même poids et peuvent changer dans la journée. C'est à vous de juger.</p>" +
      '<div class="tbl"><table class="gxt"><thead><tr><th>Facteur</th><th class="r">Valeur</th><th>Date</th><th>Variation</th><th>Effet habituel</th><th>Lecture actuelle</th></tr></thead><tbody>' +
      rows.map(function (r) { return "<tr><td><b>" + r[0] + '</b></td><td class="r num">' + r[1] + "</td><td><small>" + r[2] + "</small></td><td><small>" + r[3] + "</small></td><td><small>" + r[4] + "</small></td><td>" + R[String(r[5])] + "</td></tr>"; }).join("") +
      '</tbody></table></div><p class="hint">Sources : cotations du relais (différé), FRED (taux réels), contrats fed funds (CBOT), BLS et BEA (inflation, emploi : chiffres mensuels, pas du temps réel), CFTC (positions du mardi), FMI (réserves d\'or, mensuel), EIA (stocks hebdomadaires). La lecture « soutient / pèse » applique seulement l\'effet habituel à la variation récente.</p></section>';
  }
  function p6Render(id) {
    if (!AUTO) return;
    if (id === "drivers" && $("p6drv")) {
      var E = p6Events(function (e) { return e.t1 >= Date.now() - 36 * 36e5 && p6Theme(e).length > 0 && (e.ind >= 2 || e.off || e.n >= 2); }, 5);
      setTimeout(function () { document.querySelectorAll("#p6drv [data-p6r]").forEach(function (b) { var t = b.getAttribute("data-p6r"); if (!P6R[t] || Date.now() - P6R[t][2] > 15 * 6e4) b.click(); }); }, 60);
      $("p6drv").innerHTML = p6Xau() + '<section class="gxsec"><h3>Les événements du moment, passés aux 7 critères d\'un driver</h3><p class="hint">Un titre ne devient pas un driver tout seul : il faut un fait nouveau, une source vérifiable, une importance macro ou géopolitique, un mécanisme, des confirmations indépendantes et une vraie réaction du marché. Le point 7 dit ce qui invaliderait la lecture.</p>' + (E.length ? E.map(p6Driver).join("") : '<p class="hint">Aucun événement des 36 dernières heures ne réunit plusieurs sources sur un thème macro ou géopolitique.</p>') + "</section>";
    }
    if (id === "matin" && $("p6mat")) {
      var M = p6Events(function (e) { return e.t1 >= Date.now() - 16 * 36e5 && (e.ind >= 2 || e.off || p6Theme(e).length); }, 6);
      $("p6mat").innerHTML = '<section class="gxsec"><h3>Les faits des dernières heures, vérifiés</h3><p class="hint">Événements regroupés (plusieurs titres = un fait), classés par sources indépendantes, présence d\'une source officielle et importance pour l\'or, le dollar et les taux.</p>' + (M.length ? '<div class="evlist">' + M.map(evCard).join("") + "</div>" : '<p class="hint">Rien de confirmé ces 16 dernières heures.</p>') + "</section>";
    }
    if (id === "geo" && $("p6geo")) {
      var GE = p6Events(function (e) { return e.t1 >= Date.now() - 48 * 36e5 && P6_TH[3][1].test(e.items.map(function (x) { return x.t; }).join(" ")); }, 8);
      $("p6geo").innerHTML = '<section class="gxsec"><h3>Événements géopolitiques : combien de sources indépendantes ?</h3><p class="hint">Conflits, sanctions, menaces sur les infrastructures et les routes commerciales, regroupés et comptés. Une seule origine = à confirmer ; une source officielle (gouvernement, ONU, AIEA…) = confirmé.</p>' + (GE.length ? '<div class="evlist">' + GE.map(evCard).join("") + "</div>" : '<p class="hint">Aucun événement géopolitique regroupé sur 48 heures.</p>') + "</section>";
    }
  }
  /* réaction effective du marché depuis la première publication (relais, Yahoo, différé) : mesurée automatiquement, gardée 15 min */
  var P6R = {};
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-p6r]"); if (!b) return; e.preventDefault(); var t = b.getAttribute("data-p6r"), o = document.querySelector('[data-p6o="' + t + '"]'), s = document.querySelector('[data-p6rs="' + t + '"]'); if (o) o.textContent = " mesure en cours…";
    lnGet(MF_RELAY + "/h?t=" + t + "&s=" + encodeURIComponent("GC=F,DX-Y.NYB,^TNX,CL=F"), 15000).then(function (x) { var j = JSON.parse(x).q || {}, nm = { "GC=F": "or", "DX-Y.NYB": "dollar", "^TNX": "taux 10 ans", "CL=F": "pétrole" }, pc = function (v) { return v === null || v === undefined ? "–" : (v >= 0 ? "+" : "−") + fmt(Math.abs(v), 2) + " %"; };
      var parts = Object.keys(nm).filter(function (k) { return j[k]; }).map(function (k) { return nm[k] + " " + pc(j[k].h1) + " en 1 h, " + pc(j[k].now) + " depuis"; }), g = j["GC=F"];
      var txt = parts.length ? parts.join(" · ") : "pas de cours disponibles pour cette heure", mk = g ? (Math.abs(g.now || 0) >= 0.5 || Math.abs(g.h1 || 0) >= 0.3 ? '<b class="up">✓</b>' : '<span class="muted">faible</span>') : "–";
      P6R[t] = [txt, mk, Date.now()]; if (o) o.textContent = txt; if (s) s.innerHTML = mk;
    }).catch(function () { if (o) o.textContent = " relais indisponible, réessayez"; });
  });
  function nwItem(x, big) {
    var t = flashTime(x), rd = ART.read[x.l], tm = isNaN(t) ? "" : new Date(t).toLocaleString("fr-FR", { timeZone: KIN, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
    return '<li class="nwit nwit-ph' + (x.u ? " urg" : "") + (rd ? " rd" : "") + '">' + nwPh(x, "nwit-th") + '<div class="nwit-b"><div class="nwm"><span class="num">' + tm + "</span><span>" + esc(x.src || "") + "</span>" + relBadge(x) + (function () { var e = evBuild().byL[x.l]; return e && e.n > 1 ? '<span class="evn" title="' + esc(evStatus(e)[0]) + '">' + e.n + " titres · " + e.ind + " origine" + (e.ind > 1 ? "s" : "") + "</span>" : ""; })() + (x.u ? '<b class="nwu">urgent</b>' : "") + (x.a && x.a.length ? x.a.map(function (a) { return '<span class="nwa">' + esc(nwAn(a)) + "</span>"; }).join("") : "") + (rd ? "" : '<span class="nwnew">non lu</span>') + "</div>" +
      '<a href="' + esc(x.l) + '" data-nwl="' + esc(x.l) + '">' + esc(String(x.t).replace(/^FinancialJuice:\s*/i, "")) + "</a>" + (big && x.x ? '<p class="nwx">' + esc(x.x.length > 220 ? x.x.slice(0, 217).replace(/\s+\S*$/, "") + "…" : x.x) + "</p>" : "") + "</div></li>";
  }
  function nwRender() {
    var box = $("nwx"); if (!box) return;
    var tabs = [["ess", "1. L'essentiel"], ["fil", "2. Le fil en direct"], ["officiel", "3. Sources officielles"], ["banques", "4. Banques et analyses"], ["articles", "Articles du jour"], ["lire", "5. À lire (non lus)"], ["videos", "Vidéos"], ["sources", "D'où viennent les articles"]];
    var T = { fil: nwTabFeed, officiel: nwTabOff, banques: nwTabBanks, articles: nwTabArt, lire: nwTabRead, videos: nwTabVid, sources: nwTabSrc };
    box.innerHTML = '<div class="gxhead"><div class="seg gxtabs" role="group">' + tabs.map(function (t) { return '<button type="button" data-nwtab="' + t[0] + '" aria-pressed="' + (NW.tab === t[0]) + '">' + t[1] + "</button>"; }).join("") + "</div></div>" +
      '<p class="cxclair"><b>En clair :</b> toutes les nouvelles qui peuvent faire bouger l\'or, le dollar et les devises, rassemblées en un seul endroit. Touchez un titre : l\'article s\'ouvre dans le terminal, traduit en français, et passe en « lu ». Ce sont des informations, pas des conseils.</p>' +
      (T[NW.tab] || nwTabEss)();
    if (NW.tab === "officiel") setTimeout(p2Charts, 40);
  }
  /* 1. L'essentiel des dernières 24 heures */
  function nwTabEss() {
    var N = allNews(), day = Date.now() - 24 * 36e5, L = N.filter(function (x) { return flashTime(x) >= day; }), U = L.filter(function (x) { return x.u; }), A = artList(), B = A.filter(function (x) { return x.kind === "bank" && Date.parse(x.ts) >= Date.now() - 48 * 36e5; });
    var srcs = {}; L.forEach(function (x) { srcs[x.src] = 1; });
    var tag = {}; L.forEach(function (x) { (x.a || []).forEach(function (a) { tag[a] = (tag[a] || 0) + 1; }); });
    var TG = Object.keys(tag).sort(function (a, b) { return tag[b] - tag[a]; }).slice(0, 10), mx = TG.length ? tag[TG[0]] : 1;
    var used = {}, groups = ESS_CAT.map(function (c) { var g = A.filter(function (x) { return Date.parse(x.ts) >= day && !used[x.l] && c[1].test(x.t + " " + x.x); }).sort(function (a, b) { return artScore(b) - artScore(a) || Date.parse(b.ts) - Date.parse(a.ts); }).slice(0, 6).sort(function (a, b) { return Date.parse(b.ts) - Date.parse(a.ts); }); g.forEach(function (x) { used[x.l] = 1; }); return [c[0], g]; });
    var top = TG[0], sent = L.length ? "<b>" + L.length + " nouvelles</b> ces dernières 24 heures, dont <b class=\"down\">" + U.length + " urgente" + (U.length > 1 ? "s" : "") + "</b>, venant de " + Object.keys(srcs).length + " sources. " + (top ? "Le marché dont on parle le plus : <b>" + esc(nwAn(top)) + "</b> (" + tag[top] + " titres)" + (TG[1] ? ", puis " + esc(nwAn(TG[1])) + " (" + tag[TG[1]] + ")" : "") + "." : "") : "Pas encore de nouvelles sur les dernières 24 heures.";
    return nwLead() + '<section class="gxsec"><h3>L\'essentiel des dernières 24 heures</h3><p>' + sent + '</p><div class="ksts">' + kTile("Nouvelles (24 h)", String(L.length), Object.keys(srcs).length + " sources") + kTile("Urgentes", String(U.length), "titres marqués urgents", U.length ? "down" : "") + kTile("Notes de banques (48 h)", String(B.length), "recherche, discours, communiqués") + kTile("Non lus", String(A.filter(function (x) { return !ART.read[x.l]; }).length), "sur " + A.length + " articles") + "</div>" +
      (TG.length ? '<h4>De quoi parle-t-on ? (nombre de titres par marché, 24 h)</h4><div class="nwbars">' + TG.map(function (a) { return '<button type="button" class="nwbar" data-nwgo="' + esc(a) + '"><span>' + esc(nwAn(a)) + '</span><i style="width:' + Math.round(tag[a] / mx * 100) + '%"></i><b class="num">' + tag[a] + "</b></button>"; }).join("") + '</div><p class="hint">Touchez un marché pour voir ses nouvelles dans le fil.</p>' : "") + "</section>" +
      (function () { var E = evBuild().list.filter(function (e) { return e.n >= 2 && e.t1 >= Date.now() - 24 * 36e5; }).sort(function (a, b) { return (b.ind + (b.off ? 2 : 0)) - (a.ind + (a.off ? 2 : 0)) || b.n - a.n || b.t1 - a.t1; }).slice(0, 8).sort(function (a, b) { return b.t1 - a.t1; });
        return E.length ? '<section class="gxsec"><h3>Les événements du jour, regroupés</h3><p class="hint">Chaque carte = un même fait raconté par plusieurs titres. Seules les origines <b>indépendantes</b> comptent comme confirmations (plusieurs reprises d\'une même dépêche = une seule origine).</p><div class="evlist">' + E.map(evCard).join("") + "</div></section>" : ""; })() +
      (U.length ? nwSec("Les urgences", U.length, "Titres marqués urgents ces dernières 24 heures.", nwGrid(U.slice(0, 6))) : "") +
      groups.map(function (g) { return nwSec(g[0], g[1].length, "", nwGrid(g[1], null, "Rien de majeur.")); }).join("") +
      '<p class="hint">Sélection automatique : les urgences, les notes de banques et les articles avec résumé passent en premier.</p>';
  }
  /* 2. Le fil complet, avec filtres */
  function nwTabFeed() {
    var N = allNews(), tags = {}; N.forEach(function (x) { (x.a || []).forEach(function (a) { tags[a] = (tags[a] || 0) + 1; }); });
    var F = N.filter(function (x) { return (NW.k === "all" || x.k === NW.k) && (NW.a === "all" || (x.a || []).indexOf(NW.a) >= 0) && (!NW.urg || x.u); }).slice(0, 80);
    var live = Object.keys(LN.ok).filter(function (k) { return LN.ok[k]; }), last = N.length ? flashTime(N[0]) : null;
    var hours = {}; F.forEach(function (x) { var t = flashTime(x), d = new Date(t).toLocaleDateString("fr-FR", { timeZone: KIN, weekday: "long", day: "numeric", month: "long" }); (hours[d] = hours[d] || []).push(x); });
    return '<section class="gxsec"><h3>Le fil en direct</h3><p class="fzst">' + (live.length ? '<span class="lv">●</span> en direct : ' + live.join(", ") + (LN.via === "relais" ? " relus chaque minute par le relais du terminal ; " : " relus par votre navigateur chaque minute ; ") : "") + "les autres sources relevées par le robot (toutes les 15 min en journée, 30 min la nuit, 1 h le week-end)" + (last ? " · dernier titre " + nwAge(last) : "") + "</p>" +
      '<div class="tchd"><span class="muted">Type</span>' + tcSeg("data-nwk", NW.k, [["all", "Tout"], ["marchés", "Marchés"], ["trader", "Traders"], ["monde", "Monde"]]) + '<button type="button" class="chip" data-nwurg="1" aria-pressed="' + NW.urg + '">Urgentes seulement</button></div>' +
      '<div class="tchd"><span class="muted">Marché</span>' + tcSeg("data-nwa", NW.a, [["all", "Tous"]].concat(Object.keys(tags).sort(function (a, b) { return tags[b] - tags[a]; }).slice(0, 12).map(function (a) { return [a, nwAn(a) + " (" + tags[a] + ")"]; }))) + "</div>" +
      (F.length ? Object.keys(hours).map(function (d) { return '<h4 class="artday">' + d.replace(/^./, function (c) { return c.toUpperCase(); }) + ' <small class="muted">' + hours[d].length + '</small></h4><ul class="nwlist">' + hours[d].map(function (x) { return nwItem(x, false); }).join("") + "</ul>"; }).join("") : '<p class="hint">Aucune nouvelle pour ce filtre.</p>') + "</section>";
  }
  /* Sources officielles (3 déc. 2026) : stocks pétroliers EIA, adjudications et dette du Trésor, publications des institutions (niveau 1) */
  /* ---------- Sources officielles sans clé (21 déc. 2026) : pétrole (JODI), commerce mondial (CPB), conflits (UCDP). Bloc « altsrc » du robot ---------- */
  var ALT_CTY; /* nom français d'un pays (code à 3 lettres) */
  function altCty(a3, en) {
    if (!ALT_CTY) { ALT_CTY = {}; "AFG AF,AZE AZ,BGD BD,BEN BJ,BRA BR,BFA BF,BDI BI,CMR CM,CAF CF,TCD TD,COL CO,COD CD,ECU EC,EGY EG,ETH ET,HTI HT,HND HN,IND IN,IDN ID,IRN IR,IRQ IQ,ISR IL,JOR JO,KEN KE,KWT KW,LBN LB,LBY LY,MLI ML,MEX MX,MOZ MZ,MMR MM,NER NE,NGA NG,PAK PK,PHL PH,RUS RU,SAU SA,SOM SO,ZAF ZA,SSD SS,SDN SD,SYR SY,THA TH,TGO TG,TUR TR,UGA UG,UKR UA,VEN VE,YEM YE,ARE AE,QAT QA,OMN OM,BHR BH,ERI ER,GHA GH,PNG PG".split(",").forEach(function (x) { ALT_CTY[x.slice(0, 3)] = x.slice(4); }); }
    try { return ALT_CTY[a3] ? new Intl.DisplayNames(["fr"], { type: "region" }).of(ALT_CTY[a3]) : en; } catch (x) { return en; }
  }
  function altMon(d) { return new Date(String(d).slice(0, 7) + "-15T12:00:00Z").toLocaleDateString("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" }); }
  function altSec() {
    var X = AUTO && AUTO.altsrc, h = ""; if (!X) return "";
    var lvl = '<span class="nwlvl l1">niveau 1 · source officielle</span>', nf = function (n) { return Math.round(n).toLocaleString("fr-FR"); };
    var sg = function (n, d, u, inv) { return n === null || n === undefined ? "–" : '<span class="' + (n === 0 ? "" : (n > 0) !== !!inv ? "up" : "down") + '">' + (n > 0 ? "+" : n < 0 ? "−" : "") + (d ? fmt(Math.abs(n), d) : nf(Math.abs(n))) + (u || "") + "</span>"; };
    var J = X.jodi; if (J && J.rows) {
      var bg = J.rows.filter(function (r) { return r[2] + "-01" === J.asof && r[4] !== null; }).sort(function (a, b) { return Math.abs(b[3] - b[4]) - Math.abs(a[3] - a[4]); })[0];
      h += '<section class="gxsec"><div class="nwhd"><h3>Production de pétrole brut par pays</h3>' + lvl + "</div>" +
        (bg ? "<p>En " + altMon(J.asof) + ", le plus gros changement vient de : <b>" + esc(bg[1]) + "</b>, " + (bg[3] > bg[4] ? "+" : "−") + nf(Math.abs(bg[3] - bg[4])) + " milliers de barils par jour sur un mois. Plus de production pèse sur le prix du pétrole, moins de production le soutient.</p>" : "") +
        '<div class="tbl"><table class="gxt"><thead><tr><th>Pays</th><th>Mois</th><th class="r">Production (milliers b/j)</th><th class="r">Sur 1 mois</th><th class="r">Sur 1 an</th></tr></thead><tbody>' +
        J.rows.slice(0, 14).map(function (r) { return "<tr><td><b>" + esc(r[1]) + "</b></td><td><small>" + esc(altMon(r[2])) + '</small></td><td class="r num">' + nf(r[3]) + '</td><td class="r num">' + sg(r[4] === null ? null : r[3] - r[4], 0) + '</td><td class="r num">' + sg(r[5] === null ? null : r[3] - r[5], 0) + "</td></tr>"; }).join("") +
        '</tbody></table></div><p class="hint">Source : <a href="https://www.jodidata.org/oil/" data-ext="1" target="_blank" rel="noopener">JODI ↗</a>, chiffres déclarés par les États eux-mêmes, environ deux mois après. Sans chiffre récent : ' + esc((J.abs || []).join(", ")) + ".</p></section>"; }
    var C = X.cpb; if (C && C.rows && C.rows.length) { var w = C.rows[0];
      h += '<section class="gxsec"><div class="nwhd"><h3>Commerce mondial de marchandises</h3>' + lvl + '</div><div class="ksts">' + kTile("Volume en " + altMon(C.asof), fmt(w[1], 1), "indice, 2021 = 100") + kTile("Sur 1 mois", (w[2] >= 0 ? "+" : "−") + fmt(Math.abs(w[2]), 1) + " %", "", w[2] >= 0 ? "up" : "down") + kTile("Sur 1 an", (w[3] >= 0 ? "+" : "−") + fmt(Math.abs(w[3]), 1) + " %", "", w[3] >= 0 ? "up" : "down") + kTile("3 mois contre les 3 précédents", (C.m3 >= 0 ? "+" : "−") + fmt(Math.abs(C.m3), 1) + " %", "", C.m3 >= 0 ? "up" : "down") + "</div>" +
        '<div class="uchart" id="p2cpb"></div><div class="tbl"><table class="gxt"><thead><tr><th>Volume</th><th class="r">Indice</th><th class="r">Sur 1 mois</th><th class="r">Sur 1 an</th></tr></thead><tbody>' +
        C.rows.slice(1).map(function (r) { return "<tr><td><b>" + esc(r[0]) + '</b></td><td class="r num">' + fmt(r[1], 1) + '</td><td class="r num">' + sg(r[2], 1, " %") + '</td><td class="r num">' + sg(r[3], 1, " %") + "</td></tr>"; }).join("") +
        '</tbody></table></div><p class="hint">Source : <a href="' + esc(C.url || "https://www.cpb.nl/en") + '" data-ext="1" target="_blank" rel="noopener">CPB World Trade Monitor ↗</a> (Pays-Bas), volumes corrigés des saisons, environ deux mois après. Un commerce qui accélère aide surtout les monnaies liées aux exportations (AUD, NZD, CAD).</p></section>'; }
    var U = X.ucdp; if (U && U.rows) {
      h += '<section class="gxsec"><div class="nwhd"><h3>Conflits armés par pays</h3><span class="nwlvl l1">niveau 1 · université d\'Uppsala</span></div><div class="ksts">' + kTile("Morts en " + altMon(U.asof), nf(U.dead), U.dead_prev ? "mois précédent : " + nf(U.dead_prev) : "") + kTile("dont civils", nf(U.civ), "identifiés comme tels") + kTile("Événements violents", nf(U.n), "") + "</div>" +
        '<div class="tbl"><table class="gxt"><thead><tr><th>Pays</th><th class="r">Morts</th><th class="r">Mois précédent</th><th class="r">Événements</th></tr></thead><tbody>' +
        U.rows.slice(0, 12).map(function (r) { return "<tr><td><b>" + esc(altCty(r[0], r[1])) + '</b></td><td class="r num">' + nf(r[3]) + '</td><td class="r num">' + (r[5] === null ? "–" : nf(r[5])) + '</td><td class="r num">' + nf(r[2]) + "</td></tr>"; }).join("") +
        '</tbody></table></div><p class="hint">Source : <a href="https://ucdp.uu.se/" data-ext="1" target="_blank" rel="noopener">UCDP ↗</a> (licence CC BY 4.0). Sont comptés les événements commencés dans le mois. Estimations provisoires, révisées ensuite ; une partie des événements est encore en vérification.</p></section>'; }
    return h;
  }
  /* ---------- Phase 2 des sources (7 déc. 2026) : données officielles ajoutées, affichées avec leur date et leur limite ---------- */
  function p2Off() {
    var h = "", A = AUTO || {}, lvl = '<span class="nwlvl l1">niveau 1 · source officielle</span>';
    var C = A.china; if (C) { var K = [["pmi", "%"], ["nmpmi", "%"], ["cpi", " %"], ["ppi", " %"], ["ip", " %"], ["retail", " %"], ["fai", " %"]];
      h += '<section class="gxsec"><div class="nwhd"><h3>Chine : statistiques officielles (NBS)</h3>' + lvl + '</div><div class="tbl"><table class="gxt"><thead><tr><th>Indicateur</th><th class="r">Chiffre publié</th><th>Période</th><th>Publié le</th><th>Communiqué</th></tr></thead><tbody>' +
        K.filter(function (k) { return C[k[0]]; }).map(function (k) { var x = C[k[0]], pm = /pmi/.test(k[0]); return "<tr><td><b>" + esc(x.label) + '</b></td><td class="r num ' + (pm ? (x.v >= 50 ? "up" : "down") : x.v >= 0 ? "up" : "down") + '">' + (pm ? fmt(x.v, 1) : (x.v >= 0 ? "+" : "−") + fmt(Math.abs(x.v), 1) + " %") + "</td><td>" + esc(x.period) + "</td><td>" + shortD(x.pub) + '</td><td><a href="' + esc(x.l) + '" data-nwl="' + esc(x.l) + '">' + esc(String(x.title).slice(0, 60)) + "</a></td></tr>"; }).join("") +
        '</tbody></table></div><p class="hint">Chiffres relevés dans le texte des communiqués officiels du NBS (pas d\'estimation de presse). PMI : au-dessus de 50 = expansion. Commerce extérieur : publié par les Douanes chinoises, pas encore intégré.</p></section>'; }
    var B = A.boc; if (B && B.rate) { var dec = (B.rate.dec || []).slice(-4).reverse();
      h += '<section class="gxsec"><div class="nwhd"><h3>Banque du Canada (API Valet officielle)</h3>' + lvl + '</div><div class="ksts">' + kTile("Taux directeur", fmt(B.rate.v, 2) + " %", "au " + shortD(B.rate.asof)) + (B.cpi ? kTile("Inflation (IPC sur 12 mois)", fmt(B.cpi.v, 1) + " %", "médiane " + fmt(B.cpi.median, 1) + " % · tronquée " + fmt(B.cpi.trim, 1) + " % · " + shortD(B.cpi.asof)) : "") + (B.usdcad ? kTile("USD/CAD", fmt(B.usdcad.v, 4), "taux de la Banque · " + shortD(B.usdcad.asof)) : "") + (B.y2 ? kTile("Canada 2 ans", fmt(B.y2.v, 2) + " %", shortD(B.y2.asof)) : "") + (B.y10 ? kTile("Canada 10 ans", fmt(B.y10.v, 2) + " %", shortD(B.y10.asof)) : "") + "</div>" +
        (dec.length ? "<p>Dernières décisions : " + dec.map(function (d) { return shortD(d[0]) + " " + (d[2] > 0 ? '<b class="down">+' : '<b class="up">−') + fmt(Math.abs(d[2]), 2) + "</b> → " + fmt(d[1], 2) + " %"; }).join(" · ") + "</p>" : "") + '<p class="hint">Source : Banque du Canada, API Valet (gratuite, sans clé). La BRI et l\'OCDE restent en secours.</p></section>'; }
    var S = A.spg_pmi; if (S) { var rows = Object.keys(S).filter(function (k) { return S[k] && S[k].label; });
      h += '<section class="gxsec"><div class="nwhd"><h3>PMI S&amp;P Global (communiqués publics)</h3><span class="nwlvl l2">publication privée</span></div><div class="tbl"><table class="gxt"><thead><tr><th>Indice</th><th class="r">Chiffre principal</th><th>Publié</th><th>Communiqué</th></tr></thead><tbody>' +
        rows.map(function (k) { var x = S[k], v = x.v, via = "communiqué";
          if (v === null || v === undefined) { var cc = { ez: "EUR", uk: "GBP", cn: "CNY" }[k.slice(0, 2)], kind = { man: /Manufacturing PMI/i, ser: /Services PMI/i, cmp: /Composite PMI/i }[k.slice(3)], ev = ((AUTO.calendar && AUTO.calendar.events) || []).filter(function (e) { return e.c === cc && kind && kind.test(e.t) && e.a && !/Flash/i.test(e.t) && !/^\[/.test(e.t) && !/NBS|official/i.test(e.t); }).sort(function (a, b) { return Date.parse(b.d) - Date.parse(a.d); })[0]; if (ev) { v = parseFloat(String(ev.a).replace(",", ".")); via = "calendrier (" + shortD(String(ev.d).slice(0, 10)) + ")"; } }
          return "<tr><td><b>" + esc(x.label) + '</b></td><td class="r num ' + (v === null || v === undefined || isNaN(v) ? "" : v >= 50 ? "up" : "down") + '">' + (v === null || v === undefined || isNaN(v) ? "–" : fmt(v, 1) + ' <small class="muted">' + via + "</small>") + "</td><td>" + esc(x.date) + '</td><td><a href="' + esc(x.l) + '" data-ext="1" target="_blank" rel="noopener">' + esc(x.title) + " ↗</a></td></tr>"; }).join("") +
        '</tbody></table></div><p class="hint">Le communiqué public de S&amp;P Global est un PDF : la date et le lien viennent de S&amp;P, le chiffre réel vient du calendrier économique. Les données détaillées de S&amp;P Global sont sous licence et ne sont pas collectées.</p></section>'; }
    var W = A.wgc; if (W && W.prem) { var P = W.prem, li = (P.india || []).slice(-1)[0], lc = (P.china || []).slice(-1)[0], stale = (Date.now() - Date.parse(P.asof)) / 864e5 > 10;
      h += '<section class="gxsec"><div class="nwhd"><h3>Or : prime ou décote locale en Inde et en Chine</h3><span class="nwlvl l2">World Gold Council</span></div><div class="ksts">' + (li ? kTile("Inde", (li[1] >= 0 ? "+" : "−") + fmt(Math.abs(li[1]), 1) + " $/once", (li[1] >= 0 ? "prime" : "décote") + " · " + shortD(li[0]), li[1] >= 0 ? "up" : "down") : "") + (lc ? kTile("Chine", (lc[1] >= 0 ? "+" : "−") + fmt(Math.abs(lc[1]), 1) + " $/once", (lc[1] >= 0 ? "prime" : "décote") + " · " + shortD(lc[0]), lc[1] >= 0 ? "up" : "down") : "") + "</div>" +
        '<div class="uchart" id="p2prem"></div><p class="hint">Série quotidienne publiée par le World Gold Council et mise à jour chaque semaine : dernière donnée le <b>' + shortD(P.asof) + "</b>" + (stale ? ' <b class="down">(plus de 10 jours : en retard)</b>' : "") + ", relevée le " + shortD(String(P.got).slice(0, 10)) + ". Prime = la demande locale paie plus que le prix de Londres.</p></section>"; }
    if (W && W.etf && W.etf.flows && W.etf.flows.weekly) { var F = W.etf.flows.weekly, R = Object.keys(F).filter(function (r) { return !/price/i.test(r); }), dates = ((F[R[0]] || {}).tonnes || []).slice(-6).map(function (x) { return x[0]; });
      h += '<section class="gxsec"><div class="nwhd"><h3>Or : flux des ETF physiques par région (hebdomadaire)</h3><span class="nwlvl l2">World Gold Council</span></div><div class="tbl"><table class="gxt"><thead><tr><th>Région</th>' + dates.map(function (d) { return '<th class="r">' + shortD(d) + "</th>"; }).join("") + "</tr></thead><tbody>" +
        R.map(function (r) { var t = (F[r].tonnes || []).slice(-6), u = (F[r].usd || []).slice(-6); return "<tr><td><b>" + esc({ "North America": "Amérique du Nord", Europe: "Europe", Asia: "Asie", Other: "Autres" }[r] || r) + "</b></td>" + t.map(function (x, i) { var us = u[i] ? u[i][1] : null; return '<td class="r num ' + (x[1] >= 0 ? "up" : "down") + '">' + (x[1] >= 0 ? "+" : "−") + fmt(Math.abs(x[1]), 1) + " t" + (us !== null ? '<br><small class="muted">' + (us >= 0 ? "+" : "−") + fmt(Math.abs(us) / 1e9, 2) + " Md$</small>" : "") + "</td>"; }).join("") + "</tr>"; }).join("") +
        '</tbody></table></div><p class="hint">Flux hebdomadaires (pas quotidiens), semaine close le ' + shortD(W.etf.asof) + ". Entrées = demande d'investissement pour l'or. Source : World Gold Council, Goldhub.</p></section>"; }
    var U = A.ukho; if (U && U.it && U.it.length) { var M = U.it.filter(function (x) { return /exercice|tirs/.test(x.cat); }).concat(U.it.filter(function (x) { return !/exercice|tirs/.test(x.cat); })).slice(0, 10);
      h += '<section class="gxsec"><div class="nwhd"><h3>Avis de navigation en vigueur (UKHO)</h3>' + lvl + '</div><div class="tbl"><table class="gxt"><thead><tr><th>Référence</th><th>Émis</th><th>Zone</th><th>Type</th><th>Avis</th></tr></thead><tbody>' +
        M.map(function (x) { return "<tr><td>" + esc(x.ref) + "</td><td><small>" + esc(x.dtg) + "</small></td><td><small>" + esc(x.zone) + "</small></td><td><small>" + esc(x.cat) + "</small></td><td>" + esc(x.t) + "</td></tr>"; }).join("") +
        '</tbody></table></div><p class="hint">Couvre l\'Atlantique Nord-Est et les côtes britanniques. Pour le Golfe, la mer Rouge et Ormuz : avis UKMTO, MARAD et CENTCOM dans la rubrique Géopolitique (NGA, le service mondial américain, est remis en essai).</p></section>'; }
    return h + altSec();
  }
  function p2Charts() {
    var CW = AUTO && AUTO.altsrc && AUTO.altsrc.cpb; if (CW && CW.hist && $("p2cpb")) anaChart($("p2cpb"), [{ main: true, label: "Commerce mondial", color: "#5aa9e6", width: 2, pts: CW.hist }], { h: 200, dec: 1, tags: true, zoom: true });
    refsDraw();
    var P = AUTO && AUTO.wgc && AUTO.wgc.prem; if (!P || !$("p2prem")) return; anaChart($("p2prem"), [{ main: true, label: "Inde", color: "#f2b01e", width: 2, pts: (P.india || []).slice(-90) }, { label: "Chine", color: "#5aa9e6", width: 1.8, pts: (P.china || []).slice(-90) }], { h: 200, dec: 1, unit: " $", tags: true, zoom: true }); }
  /* Suivi des intégrations (phase 2) : statut réel relevé par le robot, jamais déclaré sans test */
  var P2_INT = [["boc.rate", "Banque du Canada : taux directeur", "Banque centrale", "API Valet", "non", "https://www.bankofcanada.ca/valet/docs", ""], ["boc.cpi", "Banque du Canada : inflation", "Banque centrale", "API Valet", "non", "https://www.bankofcanada.ca/valet/docs", ""],
    ["boc.usdcad", "Banque du Canada : USD/CAD", "Banque centrale", "API Valet", "non", "https://www.bankofcanada.ca/valet/docs", ""], ["nbs.china", "Chine : NBS (IPC, PPI, PMI, production, ventes, investissement)", "Statistique officielle", "communiqués publics, texte", "non", "https://www.stats.gov.cn/english/PressRelease/", "commerce extérieur (Douanes) non couvert"],
    ["wgc.premium", "Or : prime Inde et Chine", "Or", "interface publique Goldhub", "non", "https://www.gold.org/goldhub/data/gold-premium", "mis à jour chaque semaine"], ["wgc.etf", "Or : flux des ETF par région", "Or", "interface publique Goldhub", "non", "https://www.gold.org/goldhub/data/gold-etfs-holdings-and-flows", "hebdomadaire, pas quotidien"],
    ["spg.pmi", "PMI S&P Global (zone euro, Royaume-Uni, Chine)", "Enquêtes", "communiqués publics", "non", "https://www.pmi.spglobal.com/Public/Release/PressReleases", "chiffre principal seulement ; détail sous licence"], ["ukho.nav", "Avis de navigation UKHO", "Maritime", "page publique", "non", "https://msi.admiralty.co.uk/RadioNavigationalWarnings", "Atlantique Nord-Est seulement"],
    ["nga.warn", "Avis de navigation NGA (monde)", "Maritime", "API publique", "non", "https://msi.nga.mil/", "service en maintenance au 7 déc."], ["estat.csv.jp", "Japon : IPC officiel (e-Stat)", "Statistique officielle", "fichier public", "non", "https://www.e-stat.go.jp/en/statistics/00200573", "ancienne base 2020 : le chiffre annoncé (calendrier) est affiché en priorité"],
    ["ucdp.ged", "Conflits armés (UCDP, université d'Uppsala)", "Géopolitique", "fichiers publics", "non", "https://ucdp.uu.se/downloads/", "remplace ACLED ; mensuel, chiffres provisoires"], ["cpb.wtm", "Commerce mondial (CPB World Trade Monitor)", "Commerce", "fichier public", "non", "https://www.cpb.nl/en", "remplace l'API de l'OMC ; environ deux mois de retard"],
    ["jodi.crude", "Production de pétrole par pays (JODI)", "Énergie", "fichier public", "non", "https://www.jodidata.org/oil/", "remplace les tableaux OPEP et AIE ; Russie, Irak, Iran et Émirats ne déclarent pas"],
    ["eia.steo", "Pétrole mondial (EIA, rapport STEO)", "Énergie", "téléchargement officiel", "non", "https://www.eia.gov/outlooks/steo/", "remplace les rapports AIE (payant) et OPEP (fermé aux robots) ; derniers mois estimés par l'EIA"],
    ["nbp.gold", "Or : prix officiel quotidien (Banque de Pologne)", "Or", "API publique", "non", "https://nbp.pl/en/statistic-and-financial-reporting/price-of-gold/", "remplace le prix LBMA (licence payante) ; converti en dollars par le terminal"],
    ["wb.gold", "Or : moyenne mensuelle (Banque mondiale)", "Or", "fichier public", "non", "https://www.worldbank.org/en/research/commodity-markets", "un chiffre par mois"],
    ["cad.mkt", "Banque du Canada : probabilités", "Banque centrale", "API publiques Kalshi et Polymarket", "non", "https://kalshi.com/markets/kxcbdecisioncanada", "3 réunions au plus ; peu échangé après la première"],
    ["bis.cbta", "Bilans des banques centrales (BRI)", "Banque centrale", "fichier public", "non", "https://data.bis.org/topics/CBTA", "chiffres mensuels, environ 2 mois de retard"]];
  function p2Track() {
    var S = {}; ((AUTO && AUTO.sources) || []).forEach(function (x) { S[x.id] = x; });
    var lim = { daily: 5, weekly: 14, monthly: 75, monthlylag2: 140 }, st = function (r) { /* la date d'une donnée mensuelle est celle du mois mesuré, publié 1 à 2 mois plus tard */ var s = S[r[0]]; if (!s) return ["pas encore testé", "#8d877a"];
      if (s.state === "attente_cle") return ["en attente de clé", "#f2b01e"]; if (s.state === "licence") return ["licence nécessaire", "#c9a0ff"]; if (s.state === "indisponible") return ["indisponible", "#ff5c4f"];
      if (!s.ok) return [(s.fails || 1) >= 6 ? "indisponible" : "erreur au dernier passage", "#ff5c4f"]; if (s.state === "partiel") return ["partiellement opérationnel", "#f2b01e"];
      var a = s.asof ? (Date.now() - Date.parse(String(s.asof).slice(0, 10))) / 864e5 : 0; return a > (lim[s.kind] || 60) ? ["données retardées", "#f2b01e"] : ["opérationnel", "#3ddc97"]; };
    var f = function (t) { return t ? new Date(Date.parse(t)).toLocaleString("fr-FR", { timeZone: KIN, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "–"; };
    return '<section class="gxsec"><h3>Suivi des nouvelles intégrations (phase 2)</h3><p class="hint">Statut relevé par le robot à chaque passage depuis GitHub : rien n\'est « opérationnel » sans un vrai relevé réussi. Les clés se créent dans les secrets GitHub, jamais dans le terminal.</p><div class="tbl"><table class="gxt nwsrc"><thead><tr><th>Source</th><th>Catégorie</th><th>Méthode</th><th>Clé</th><th>Statut</th><th>Dernière collecte réussie</th><th>Dernière donnée</th><th>Fréquence</th><th>Limites</th><th>Dernière erreur</th></tr></thead><tbody>' +
      P2_INT.map(function (r) { var s = S[r[0]] || {}, z = st(r); return '<tr><td><a href="' + esc(r[5]) + '" data-ext="1" target="_blank" rel="noopener"><b>' + esc(r[1]) + "</b> ↗</a></td><td><small>" + esc(r[2]) + "</small></td><td><small>" + esc(r[3]) + "</small></td><td><small>" + esc(r[4]) + '</small></td><td><span style="color:' + z[1] + '">● ' + z[0] + "</span></td><td><small>" + f(s.okat) + "</small></td><td><small>" + esc(s.asof ? String(s.asof).slice(0, 10) : "–") + "</small></td><td><small>" + esc({ daily: "quotidienne", weekly: "hebdomadaire", monthly: "mensuelle", monthlylag2: "mensuelle" }[s.kind] || s.kind || "–") + "</small></td><td><small>" + esc(r[6] || "–") + '</small></td><td><small class="muted">' + esc(s.ok ? "–" : String(s.err || "–").slice(0, 90)) + "</small></td></tr>"; }).join("") + "</tbody></table></div></section>";
  }
  /* 28 déc. 2026 : pétrole mondial (EIA STEO) et or de référence (Banque de Pologne, Banque mondiale), robot do_refs → AUTO.refs */
  function refsHtml(lvl) {
    var R = (AUTO && AUTO.refs) || {}, O = R.oil, G = R.gold, h = "", mo = function (d) { return new Date(d.slice(0, 7) + "-15T12:00Z").toLocaleDateString("fr-FR", { month: "short", year: "numeric" }); };
    if (O && O.s && O.s.sup) {
      var cur = O.asof.slice(0, 7), ends = O.s.sup.h[O.s.sup.h.length - 1][0].slice(0, 7), mes = O.s.sup.last || cur, at = function (k, m) { var x = O.s[k] && O.s[k].h.filter(function (r) { return r[0].slice(0, 7) === m; })[0]; return x ? x[1] : null; };
      var su = at("sup", cur), de = at("dem", cur), gap = su !== null && de !== null ? su - de : null;
      var row = function (k) { var x = O.s[k]; if (!x) return ""; var dc = k === "oecd" ? 0 : k === "brent" ? 0 : 1; return "<tr><td>" + esc(x.n) + ' <small class="muted">' + esc(x.u) + "</small></td>" + [mes, cur, ends].map(function (m) { var v = at(k, m); return '<td class="r num">' + (v === null ? "–" : fmt(v, k === "spare" ? 2 : dc)) + "</td>"; }).join("") + "</tr>"; };
      h += '<section class="gxsec"><div class="nwhd"><h3>Pétrole mondial : offre, demande et OPEP (EIA, chaque mois)</h3>' + lvl + "</div>" +
        (gap === null ? "" : "<p>En " + mo(cur) + ", l'EIA estime la production mondiale à <b>" + fmt(su, 1) + "</b> millions de barils par jour et la consommation à <b>" + fmt(de, 1) + "</b> : " + (Math.abs(gap) < 0.3 ? "marché presque <b>équilibré</b>." : gap > 0 ? "<b>surplus de " + fmt(gap, 1) + "</b>, plutôt baissier pour le pétrole." : "<b>déficit de " + fmt(-gap, 1) + "</b>, plutôt haussier pour le pétrole.") + "</p>") +
        '<div class="tbl"><table class="gxt"><thead><tr><th>Mesure</th><th class="r">' + mo(mes) + '<br><small>dernier mois mesuré *</small></th><th class="r">' + mo(cur) + '<br><small>estimation</small></th><th class="r">' + mo(ends) + '<br><small>prévision</small></th></tr></thead><tbody>' + ["sup", "dem", "opec", "opecp", "spare", "oecd", "brent"].map(row).join("") +
        '</tbody></table></div><h4>Production de brut des pays de l\'OPEP</h4><div class="tbl"><table class="gxt"><tbody>' + ["sa", "iq", "ir", "kw", "ng", "ly", "ve"].map(function (k) { var x = O.s[k]; if (!x) return ""; var L = x.h.filter(function (r) { return r[0].slice(0, 7) <= cur; }), a = L[L.length - 1], b = L.filter(function (r) { return r[0].slice(0, 7) === mes; })[0]; return a ? "<tr><td>" + esc(x.n) + '</td><td class="r num">' + fmt(a[1], 2) + '</td><td class="r"><small>' + mo(a[0]) + (a[0].slice(0, 7) > mes ? ", estimation" : "") + '</small></td><td class="r"><small>' + (b ? mo(b[0]) + " : " + fmt(b[1], 2) : "") + "</small></td></tr>" : ""; }).join("") +
        '</tbody></table></div><h4>Offre et demande mondiales</h4><div class="uchart" id="refOil"></div><p class="hint">Source : <a href="' + esc(O.url) + '" data-ext="1" target="_blank" rel="noopener">' + esc(O.src) + "</a>, publié le " + shortD(O.asof).replace(/\.$/, "") + ". * Pour la consommation mondiale, le dernier mois mesuré est plus ancien" + (O.s.dem.last ? " (" + mo(O.s.dem.last) + ")" : "") + " : le reste est estimé par l'EIA. Ce rapport remplace ceux de l'AIE (payant) et de l'OPEP (fermé aux robots) ; leurs chiffres peuvent être un peu différents.</p></section>";
    }
    if (G && (G.d || G.m)) {
      var d = G.d && G.d[G.d.length - 1], p = G.d && G.d[G.d.length - 2], m = G.m && G.m[G.m.length - 1], m0 = G.m && G.m[G.m.length - 2], ch = function (a, b) { var x = (a / b - 1) * 100; return (x >= 0 ? "+" : "−") + fmt(Math.abs(x), 1) + " %"; };
      h += '<section class="gxsec"><div class="nwhd"><h3>Or : prix officiels de référence</h3>' + lvl + '</div><div class="ksts">' +
        (d ? kTile("Dernier prix officiel (Banque de Pologne)", fmt(d[1], 0) + " $", "publié le " + shortD(d[0]) + (p ? " · " + ch(d[1], p[1]) + " sur un jour" : "")) : "") + (m ? kTile("Moyenne du mois (Banque mondiale)", fmt(m[1], 0) + " $", mo(m[0]) + (m0 ? " · " + ch(m[1], m0[1]) + " sur un mois" : "")) : "") +
        '</div><div class="uchart" id="refGold"></div><p class="hint">Le prix LBMA de Londres est sous licence payante. La Banque nationale de Pologne publie chaque jour ouvré le prix du gramme d\'or en zlotys ; le terminal le convertit en dollars l\'once avec le taux officiel du même jour. Il reflète surtout la séance de la veille : c\'est un repère officiel, pas le prix exact de Londres ni un cours en direct (environ 1 % d\'écart en moyenne avec la clôture de la veille).</p></section>';
    }
    return h;
  }
  function refsDraw() {
    var R = (AUTO && AUTO.refs) || {}, S = R.oil && R.oil.s, G = R.gold;
    if (S && $("refOil")) anaChart($("refOil"), [{ main: true, label: "Production", color: "#5aa9e6", width: 2, pts: S.sup.h }, { label: "Consommation", color: "#f2b01e", width: 2, pts: S.dem.h }], { h: 220, dec: 1, tags: true, zoom: true });
    if (G && G.d && $("refGold")) anaChart($("refGold"), [{ main: true, label: "Or", color: "#f2b01e", width: 2, pts: G.d }], { h: 200, dec: 0, unit: " $", tags: true, zoom: true });
  }
  function nwTabOff() {
    var E = AUTO && AUTO.eia, U = (AUTO && AUTO.ust_auct) || {}, O = (AUTO && AUTO.officials) || [], h = p2Off();
    var lvl = '<span class="nwlvl l1">niveau 1 · source officielle</span>';
    if (E && E.rows) {
      var cr = E.rows.filter(function (r) { return /Commercial/.test(r.k); })[0], g = E.rows.filter(function (r) { return /Gasoline/.test(r.k); })[0], ds = E.rows.filter(function (r) { return /Distillate/.test(r.k); })[0];
      var mv = function (r, nm) { return r ? nm + " " + (r.ch >= 0 ? "<b class=\"down\">+" : "<b class=\"up\">−") + fmt(Math.abs(r.ch), 1) + " M</b>" : ""; };
      var sent = "Semaine au <b>" + shortD(E.asof) + "</b> : " + [mv(cr, "pétrole brut commercial"), mv(g, "essence"), mv(ds, "distillats")].filter(Boolean).join(", ") + " de barils. " +
        (cr ? (cr.ch > 1 ? "Les stocks de brut <b>augmentent</b> : offre abondante ou demande faible, plutôt <b>baissier pour le pétrole</b>." : cr.ch < -1 ? "Les stocks de brut <b>baissent</b> : demande soutenue ou offre plus faible, plutôt <b>haussier pour le pétrole</b>." : "Les stocks de brut bougent peu.") + " Le pétrole pèse sur l'inflation attendue, donc sur les taux et le dollar." : "");
      h += '<section class="gxsec"><div class="nwhd"><h3>Stocks pétroliers américains (EIA, chaque semaine)</h3>' + lvl + "</div><p>" + sent + '</p><div class="tbl"><table class="gxt"><thead><tr><th>Stock</th><th class="r">Niveau (M barils)</th><th class="r">Sur la semaine</th><th class="r">Sur un an</th></tr></thead><tbody>' +
        E.rows.map(function (r) { return "<tr><td>" + esc(r.n) + '</td><td class="r num">' + fmt(r.v, 1) + '</td><td class="r num ' + (r.ch > 0 ? "down" : r.ch < 0 ? "up" : "") + '">' + (r.ch >= 0 ? "+" : "−") + fmt(Math.abs(r.ch), 1) + '</td><td class="r num">' + (typeof r.chy === "number" ? (r.chy >= 0 ? "+" : "−") + fmt(Math.abs(r.chy), 1) : "–") + "</td></tr>"; }).join("") +
        '</tbody></table></div><p class="hint">Source : ' + esc(E.src) + ", semaine close le " + shortD(E.asof) + " (publié le mercredi suivant, données hebdomadaires : pas du temps réel). Comparaison : semaine du " + shortD(E.prev) + " et même semaine il y a un an (" + shortD(E.yago) + ").</p></section>";
    }
    h += refsHtml(lvl);
    if (U.auctions && U.auctions.length) {
      var cp = U.auctions.filter(function (r) { return r.type !== "Bill"; }).slice(0, 8), bl = U.auctions.filter(function (r) { return r.type === "Bill"; }).slice(0, 6);
      var row = function (r) { return "<tr><td>" + shortD(r.d) + "</td><td><b>" + esc(r.term) + '</b> <small class="muted">' + esc(r.type === "Bill" ? "bon" : r.type === "Note" ? "note" : r.type === "Bond" ? "obligation" : r.type) + '</small></td><td class="r num">' + fmt(r.y, 3) + ' %</td><td class="r num">' + (r.btc ? fmt(r.btc, 2) : "–") + '</td><td class="r num">' + (r.ind !== null && r.ind !== undefined ? fmt(r.ind, 1) + " %" : "–") + '</td><td class="r num">' + (r.amt ? fmt(r.amt, 0) + " Md$" : "–") + "</td></tr>"; };
      var last = cp[0], sent2 = last ? "Dernière adjudication longue : <b>" + esc(last.term) + "</b> le " + shortD(last.d) + " à " + fmt(last.y, 3) + " %, demande de " + fmt(last.btc, 2) + " fois l'offre" + (last.ind ? " et " + fmt(last.ind, 0) + " % pris par les « indirects » (surtout des investisseurs étrangers)" : "") + ". Une demande faible (moins de 2,3 fois l'offre) fait monter les taux et soutient le dollar ; une demande forte rassure le marché obligataire." : "";
      var D = U.debt;
      h += '<section class="gxsec"><div class="nwhd"><h3>Adjudications du Trésor américain</h3>' + lvl + "</div><p>" + sent2 + "</p>" + (D ? '<div class="ksts">' + kTile("Dette fédérale", fmt(D.v * 1000, 0) + " Md$", "au " + shortD(D.asof) + " (Fiscal Data)") + "</div>" : "") +
        '<h4>Notes et obligations (2 à 30 ans)</h4><div class="tbl"><table class="gxt"><thead><tr><th>Date</th><th>Titre</th><th class="r">Rendement</th><th class="r">Demande / offre</th><th class="r">Indirects</th><th class="r">Montant</th></tr></thead><tbody>' + cp.map(row).join("") + "</tbody></table></div>" +
        '<h4>Bons du Trésor (moins d\'un an)</h4><div class="tbl"><table class="gxt"><thead><tr><th>Date</th><th>Titre</th><th class="r">Rendement</th><th class="r">Demande / offre</th><th class="r">Indirects</th><th class="r">Montant</th></tr></thead><tbody>' + bl.map(row).join("") + '</tbody></table></div><p class="hint">Sources : TreasuryDirect (résultats officiels des adjudications, le jour même), Fiscal Data (dette). Pour les bons : taux équivalent obligataire.</p></section>';
    }
    var CAT = [["énergie", "Énergie"], ["géopolitique", "Géopolitique et crises"], ["commerce", "Commerce mondial"]], wk = Date.now() - 7 * 864e5;
    h += CAT.map(function (c) { var L = O.filter(function (x) { return x.cat === c[0]; }).slice(0, 9);
      return nwSec("Publications officielles : " + c[1].toLowerCase(), O.filter(function (x) { return x.cat === c[0] && Date.parse(x.ts || x.d) >= wk; }).length + " en 7 jours", "", nwGrid(L.map(function (x) { return { t: x.t, l: x.l, x: x.x, src: x.src + (x.via ? " (via " + x.via + ")" : ""), ts: x.ts || (x.d ? x.d + "T12:00Z" : null), img: x.img || "", lvl: 1 }; }))); }).join("");
    return (h || '<section class="gxsec"><p class="hint">Sources officielles en attente du prochain passage du robot.</p></section>') +
      '<p class="hint">Niveau 1 = publication de l\'organisme lui-même (EIA, Trésor, AIE, OPEP, AIEA, OCHA, OMC, CNUCED). Quand un site refuse les robots, ses titres sont trouvés via Google Actualités, avec le lien réel vers l\'organisme.</p>';
  }
  /* ---------- Actualités, nouveau découpage (7 déc. 2026) : cartes en grille, sections pleine largeur, tout se met à jour seul ---------- */
  function nwAuto() { var rdr = $("reader"); if (curBr !== "actus" || document.hidden || (rdr && !rdr.hidden) || (NW.tab === "videos" && NW.vid)) return; var y = window.scrollY; nwRender(); window.scrollTo(0, y); }
  /* ---------- News en photos, façon journal (13 déc. 2026) ----------
     Photo = celle que le média publie lui-même dans son flux (relevée par le robot) ; sans photo, une vignette
     avec le nom de la source (jamais d'image inventée). Images chargées seulement quand elles arrivent à l'écran. */
  var NWC_CAT = [["all", "Tout", null], ["urg", "Urgent", null],
    ["bc", "Banques centrales", /\b(Fed|FOMC|Powell|ECB|Lagarde|BoE|Bailey|BoJ|Ueda|SNB|RBA|BoC|RBNZ|central bank|rate (hike|cut)s?|interest rates?)\b/i],
    ["infl", "Inflation", /\b(inflation|CPI|PCE|prices? (index|rise|fall)|HICP)\b/i],
    ["emploi", "Emploi", /\b(jobs?|payrolls?|unemployment|jobless|labou?r market|hiring|wages?)\b/i],
    ["crois", "Croissance", /\b(GDP|PMI|growth|recession|retail sales|economy|manufacturing)\b/i],
    ["or", "Or et métaux", /\b(gold|silver|bullion|precious metals?|copper)\b/i],
    ["petrole", "Pétrole et énergie", /\b(oil|crude|OPEC|Brent|WTI|gas|LNG|energy)\b/i],
    ["fx", "Devises", /\b(dollar|euro|yen|sterling|pound|franc|forex|FX|currenc\w+|EUR\/USD|USD\/JPY|GBP\/USD)\b/i],
    ["geo", "Géopolitique", /\b(war|missile|attack|strike|military|Iran|Israel|Russia|Ukraine|Houthi|China|Taiwan|sanction\w*|tariff\w*|ceasefire|nuclear)\b/i]];
  function nwInit(src) { return String(src || "?").replace(/[^A-Za-zÀ-ÿ0-9 ]/g, " ").split(/\s+/).filter(Boolean).slice(0, 2).map(function (w) { return w.charAt(0); }).join("").toUpperCase() || "?"; }
  /* 13 déc. 2026 : sans photo publiée par le média, un visuel du thème de l'article (dessin, pas une photo : aucune image inventée) */
  var NWV = { or: ["Or", '<path d="M3 19h8l-1.6-5H4.6zM13 19h8l-1.6-5h-4.8zM8 12h8l-1.6-5H9.6z"/>'],
    petrole: ["Pétrole", '<path d="M12 3c3 4.5 6 7.6 6 11a6 6 0 0 1-12 0c0-3.4 3-6.5 6-11z"/><path d="M9.5 15a2.5 2.5 0 0 0 2.5 2.5"/>'],
    bc: ["Banque centrale", '<path d="M3 10l9-6 9 6M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18"/>'],
    infl: ["Inflation", '<path d="M19 5L5 19"/><circle cx="7" cy="7" r="2.5"/><circle cx="17" cy="17" r="2.5"/>'],
    emploi: ["Emploi", '<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17" cy="9" r="2.4"/><path d="M15.5 14.2c2.9-.6 5.5 1.6 5.5 4.8"/>'],
    fx: ["Devises", '<path d="M4 8h14l-3.5-3.5M20 16H6l3.5 3.5"/>'],
    ind: ["Actions", '<path d="M3 20h18M4 16l5-5 4 3 7-8"/><path d="M16 6h4v4"/>'],
    geo: ["Géopolitique", '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.2 3 14.8 0 18M12 3c-3 3.2-3 14.8 0 18"/>'],
    crois: ["Croissance", '<path d="M5 20v-6M10 20V9M15 20v-4M20 20V5"/>'],
    gen: ["Actualité", '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 9h10M7 13h6M7 16h8"/>'] };
  function nwVis(x) {
    var s = x.t + " " + (x.x || ""), a = x.a || [], has = function (c) { return a.indexOf(c) >= 0; }, cat = function (id) { var c = NWC_CAT.filter(function (k) { return k[0] === id; })[0]; return c && c[2].test(s); };
    return has("XAU") || cat("or") ? "or" : has("OIL") || cat("petrole") ? "petrole" : cat("bc") || x.kind === "bank" && /Fed|BCE|ECB|BoE|BoJ|BNS|SNB|RBA|BoC|RBNZ|BRI|BIS/.test(x.src || "") ? "bc" : cat("infl") ? "infl" : cat("emploi") ? "emploi" :
      has("USD") || has("EUR") || has("GBP") || has("JPY") || cat("fx") ? "fx" : has("NAS") || /\b(stocks?|shares|Nasdaq|S&P|Dow|equit\w+|Wall Street)\b/i.test(s) ? "ind" : cat("geo") || x.geo ? "geo" : cat("crois") ? "crois" : "gen";
  }
  function nwPh(x, cls, attr) {
    var v = nwVis(x), V = NWV[v];
    return '<a class="nwph ' + (cls || "") + (x.img ? "" : " noimg") + '" href="' + esc(x.l) + '" ' + (attr || "data-nwl") + '="' + esc(x.l) + '" tabindex="-1" aria-hidden="true">' +
      '<span class="nwph-ph nwv-' + v + '"><svg class="nwv-i" viewBox="0 0 24 24" aria-hidden="true">' + V[1] + "</svg><small>" + V[0] + " · " + esc(x.src || "") + "</small></span>" +
      (x.img ? '<img src="' + esc(x.img) + '" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">' : "") + "</a>";
  }
  /* une photo qui ne se charge pas (lien expiré, site qui refuse) laisse place à la vignette */
  document.addEventListener("error", function (e) { var t = e.target; if (t && t.tagName === "IMG" && t.parentNode && t.parentNode.classList && t.parentNode.classList.contains("nwph")) { t.parentNode.classList.add("noimg"); t.parentNode.removeChild(t); } }, true);
  function nwImpact(x) { return x.u ? '<span class="nwimp hi">urgent</span>' : (x.a && x.a.length >= 2) ? '<span class="nwimp md">important</span>' : ""; }
  function nwAgo(x) { var t = flashTime(x); return isNaN(t) ? "" : "il y a " + ago(Math.max(0, Date.now() - t)); }
  /* pertinence pour un trader or / devises : urgence, marchés cités, thème (banques centrales, inflation…), fraîcheur */
  function nwTheme(x) { var s = x.t + " " + (x.x || ""), n = 0; for (var i = 2; i < NWC_CAT.length; i++) if (NWC_CAT[i][0] !== "geo" && NWC_CAT[i][2].test(s)) n++; return n; }
  function nwRank(x) { var age = (Date.now() - flashTime(x)) / 36e5, th = nwTheme(x), na = x.a ? x.a.length : 0; return (x.u ? 3 : 0) + Math.min(3, na) * 1.2 + Math.min(2, th) * 0.9 + (na || th ? 0 : -4) + (x.x ? 0.4 : 0) + Math.max(0, 3 * (1 - age / 8)); }
  function nwTitle(x) { return esc(String(x.t).replace(/^FinancialJuice:\s*/i, "")); }
  function nwLead() {
    var now = Date.now(), N = allNews().filter(function (x) { var t = flashTime(x); return !isNaN(t) && now - t < 24 * 36e5 && x.l; });
    if (!N.length) return "";
    var withPh = N.filter(function (x) { return x.img; }), mk = withPh.filter(function (x) { return (x.a && x.a.length) || nwTheme(x); });
    var lead = (mk.length ? mk : withPh.length ? withPh : N).slice().sort(function (a, b) { return nwRank(b) - nwRank(a); })[0];
    var side = N.filter(function (x) { return x !== lead; }).slice(0, 7);
    var c = NWC_CAT.filter(function (z) { return z[0] === NW.chip; })[0] || NWC_CAT[0];
    var F = N.filter(function (x) { return x !== lead && (c[0] === "all" || (c[0] === "urg" ? x.u : (c[0] === "geo" && x.geo) || c[2].test(x.t + " " + (x.x || "")))); });
    var cnt = function (z) { return z[0] === "all" ? N.length : N.filter(function (x) { return z[0] === "urg" ? x.u : (z[0] === "geo" && x.geo) || z[2].test(x.t + " " + (x.x || "")); }).length; };
    var ex = lead.x ? String(lead.x).replace(/\s+/g, " ").trim() : "";
    return '<section class="nwlead"><article class="nwlead-main' + (lead.img ? "" : " noph") + '"><span class="nwlab"><i></i>à la une</span>' + nwPh(lead, "nwlead-ph") +
      '<div class="nwlead-tx"><a class="nwlead-h" href="' + esc(lead.l) + '" data-nwl="' + esc(lead.l) + '">' + nwTitle(lead) + "</a>" +
      (ex ? '<p class="nwlead-x">' + esc(ex.length > 240 ? ex.slice(0, 237).replace(/\s+\S*$/, "") + "…" : ex) + "</p>" : "") +
      '<div class="nwlead-m"><b>' + esc(lead.src || "") + '</b><span class="num">' + nwAgo(lead) + "</span>" + nwImpact(lead) + (lead.a || []).slice(0, 3).map(function (a) { return '<span class="nwa">' + esc(nwAn(a)) + "</span>"; }).join("") + "</div></div></article>" +
      '<aside class="nwlead-side"><span class="nwlab"><i></i>derniers titres</span><ul>' + side.map(function (x) {
        return '<li>' + '<div class="nwls-m">' + nwImpact(x) + "<b>" + esc(x.src || "") + '</b><span class="num">' + nwAgo(x) + '</span></div><a href="' + esc(x.l) + '" data-nwl="' + esc(x.l) + '">' + nwTitle(x) + "</a></li>";
      }).join("") + "</ul></aside></section>" +
      '<section class="gxsec nwphoto"><div class="nwchips" role="group" aria-label="Thème">' + NWC_CAT.map(function (z) { var n = cnt(z); return n || z[0] === "all" ? '<button type="button" class="nwchip" data-nwchip="' + z[0] + '" aria-pressed="' + (z[0] === c[0]) + '">' + z[1] + ' <small class="num">' + n + "</small></button>" : ""; }).join("") + "</div>" +
      (F.length ? '<ul class="nwrows">' + F.slice(0, 24).map(function (x) {
        return '<li class="' + (x.u ? "urg" : "") + (ART.read[x.l] ? " rd" : "") + '">' + nwPh(x, "nwrow-th") + '<div class="nwrow-b"><a href="' + esc(x.l) + '" data-nwl="' + esc(x.l) + '">' + nwTitle(x) + '</a><div class="nwrow-m"><b>' + esc(x.src || "") + '</b><span class="num">' + nwAgo(x) + "</span>" + nwImpact(x) + "</div></div></li>";
      }).join("") + "</ul>" + (F.length > 24 ? '<p class="hint">' + (F.length - 24) + ' autres titres dans « 2. Le fil en direct ».</p>' : "") : '<p class="hint">Aucun titre sur ce thème ces dernières 24 heures.</p>') + "</section>";
  }
  function nwCard(x, opt) {
    opt = opt || {}; var t = flashTime(x), rd = ART.read[x.l], e = evBuild().byL[x.l], tm = isNaN(t) ? "" : new Date(t).toLocaleString("fr-FR", { timeZone: KIN, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
    var ex = x.x ? String(x.x).replace(/\s+/g, " ").trim() : "";
    return '<article class="nwc' + (x.u ? " urg" : "") + (rd ? " rd" : "") + (opt.short ? "" : x.img ? " hasph" : " noph") + '">' + (!opt.short ? nwPh(x, "nwc-ph" + (x.img ? "" : " slim")) : "") + '<div class="nwc-top"><span class="nwc-src">' + esc(x.src || "") + '</span><span class="num nwc-t">' + tm + "</span></div>" +
      '<a class="nwc-h" href="' + esc(x.l) + '" data-nwl="' + esc(x.l) + '">' + esc(String(x.t).replace(/^FinancialJuice:\s*/i, "")) + "</a>" + (ex && !opt.short ? '<p class="nwc-x">' + esc(ex.length > 260 ? ex.slice(0, 257).replace(/\s+\S*$/, "") + "…" : ex) + "</p>" : "") +
      '<div class="nwc-b">' + relBadge(x) + (e && e.n > 1 ? '<span class="evn">' + e.n + " titres · " + e.ind + " origine" + (e.ind > 1 ? "s" : "") + "</span>" : "") + (x.u ? '<b class="nwu">urgent</b>' : "") + (x.a && x.a.length ? x.a.map(function (a) { return '<span class="nwa">' + esc(nwAn(a)) + "</span>"; }).join("") : "") + (rd ? "" : '<span class="nwnew">non lu</span>') + "</div></article>";
  }
  function nwGrid(L, opt, empty) { return L.length ? '<div class="nwgrid">' + L.map(function (x) { return nwCard(x, opt); }).join("") + "</div>" : '<p class="hint">' + (empty || "Rien de récent.") + "</p>"; }
  function nwSec(title, n, hint, body) { return '<section class="gxsec nwsec"><div class="nwsec-h"><h3>' + title + (n !== null && n !== undefined ? ' <small class="muted">' + n + "</small>" : "") + "</h3>" + (hint ? '<p class="hint">' + hint + "</p>" : "") + "</div>" + body + "</section>"; }
  /* 4. Banques et analyses, tout en sections pleine largeur */
  function nwTabBanks() {
    var A = artList(), lim2 = Date.now() - 96 * 36e5, map = function (x) { return { t: x.t, l: x.l, x: x.x || "", src: x.src || x.bank || "", ts: x.ts || (x.d ? x.d + "T12:00Z" : null), img: x.img || "", kind: "bank" }; };
    var ing = A.filter(function (x) { return /^ING\b/.test(x.src) && Date.parse(x.ts) >= lim2; }).sort(function (a, b) { return Date.parse(b.ts) - Date.parse(a.ts); }).slice(0, 6);
    var il = A.filter(function (x) { return /investingLive/i.test(x.src) && Date.parse(x.ts) >= Date.now() - 48 * 36e5 && /analys|forecast|outlook|technical|levels?|preview|review|wrap|recap|what to watch|chart|support|resistance|trade idea/i.test(x.t); }).slice(0, 6);
    var an = ((AUTO && AUTO.analyses) || []).slice().sort(function (a, b) { return (b.ts || b.d || "") < (a.ts || a.d || "") ? -1 : 1; });
    var res = an.filter(function (x) { return !/^ING|investingLive|BRI/i.test(x.src || ""); }).slice(0, 9).map(map), bri = an.filter(function (x) { return /BRI/.test(x.src || ""); }).slice(0, 6).map(map);
    var cb = ((AUTO && AUTO.news) || []).slice().sort(function (a, b) { return (b.ts || "") < (a.ts || "") ? -1 : 1; }).slice(0, 9).map(function (x) { return Object.assign(map(x), { kind: "", lvl: 1 }); });
    var bkN = function (b) { return ({ "JP Morgan": "JPMorgan", "J.P. Morgan": "JPMorgan", "Goldman Sachs": "Goldman", "BofA": "Bank of America" })[b] || b; };
    var C = ((AUTO && AUTO.consensus_auto) || []).map(function (c) { return Object.assign({}, c, { bank: bkN(c.bank) }); }), last = {}, hist = {};
    C.filter(function (c) { return typeof c.v === "number" && ageDays(c.d) <= 120; }).forEach(function (c) { var k = c.bank + "|" + c.asset; (hist[k] = hist[k] || []).push(c); });
    C.filter(function (c) { return typeof c.v === "number" && ageDays(c.d) <= 60; }).forEach(function (c) { var k = c.bank + "|" + c.asset; if (!last[k] || last[k].d < c.d) last[k] = c; });
    /* 11 déc. 2026 : trajectoire = les prévisions successives de la même banque pour le même marché (120 derniers jours) */
    var traj = function (c, dec) { var H = (hist[c.bank + "|" + c.asset] || []).slice().sort(function (a, b) { return a.d < b.d ? -1 : 1; }), seq = [];
      H.forEach(function (x) { if (!seq.length || seq[seq.length - 1].v !== x.v) seq.push(x); });
      return seq.length > 1 ? seq.slice(-4).map(function (x) { return '<span class="num" title="' + esc(shortD(x.d)) + '">' + fmtN(x.v, dec) + "</span>"; }).join(" → ") : '<small class="muted">une seule prévision relevée</small>'; };
    var P = Object.keys(last).map(function (k) { return last[k]; }).sort(function (a, b) { return a.d < b.d ? 1 : -1; }).slice(0, 14), AS = { gold: "Or", eurusd: "EUR/USD", dxy: "Dollar (DXY)", ecb: "Taux BCE", fed: "Taux Fed", brii: "Or (BRI)", usdjpy: "USD/JPY", gbpusd: "GBP/USD" };
    var proj = P.length ? '<div class="tbl"><table class="gxt"><thead><tr><th>Banque</th><th>Marché</th><th class="r">Prévision</th><th>Trajectoire</th><th>Sens</th><th>Date</th><th>Article source</th></tr></thead><tbody>' + P.map(function (c) { var dec = c.asset === "gold" ? 0 : c.asset === "eurusd" ? 3 : 2;
        return "<tr><td><b>" + esc(c.bank) + "</b></td><td>" + esc(AS[c.asset] || c.asset) + '</td><td class="r num"><b>' + fmtN(c.v, dec) + (c.asset === "ecb" || c.asset === "fed" ? " %" : "") + "</b></td><td>" + traj(c, dec) + "</td><td>" + (c.rev ? '<small class="' + (/hausse|relev/i.test(c.rev) ? "up" : /baisse|abaiss/i.test(c.rev) ? "down" : "") + '">' + esc(c.rev) + "</small>" : "–") + "</td><td>" + shortD(c.d) + "</td><td>" + (c.l ? '<a href="' + esc(c.l) + '" data-nwl="' + esc(c.l) + '">' + esc(String(c.t || "lire").slice(0, 90)) + "</a>" : "–") + "</td></tr>"; }).join("") + "</tbody></table></div>" : '<p class="hint">Aucune prévision de banque relevée ces 60 derniers jours.</p>';
    /* 11 déc. 2026 : pages publiques gratuites des banques, testées depuis GitHub (sonde.yml, 11 déc. 2026). Liens seulement :
       ces pages ne donnent pas toujours une date sûre, donc aucun chiffre n'en est recopié (risque de prévision périmée). */
    var BP = [["JPMorgan", "Prévisions du prix de l’or", "https://www.jpmorgan.com/insights/global-research/commodities/gold-prices"],
      ["JPMorgan", "Devises et dollar", "https://www.jpmorgan.com/insights/global-research/currencies"],
      ["JPMorgan", "Recherche mondiale (perspectives)", "https://www.jpmorgan.com/insights/global-research"],
      ["Morgan Stanley", "Idées et perspectives", "https://www.morganstanley.com/ideas"],
      ["MUFG", "Recherche devises (FX)", "https://www.mufgresearch.com/fx/"],
      ["Scotiabank", "Économie et tableaux de prévisions", "https://www.scotiabank.com/ca/en/about/economics.html"],
      ["ABN AMRO", "FX Weekly et recherche", "https://www.abnamro.com/research/en/our-research"],
      ["Danske Bank", "Recherche marchés", "https://research.danskebank.com/research/"],
      ["Wells Fargo", "Économie", "https://www.wellsfargo.com/cib/insights/economics/"],
      ["HSBC", "Recherche mondiale", "https://www.gbm.hsbc.com/en-gb/insights"],
      ["Nomura", "Perspectives (Japon, yen)", "https://www.nomuraconnects.com/"],
      ["Bank of America", "Institut (économie américaine)", "https://institute.bankofamerica.com/"]];
    var bpH = '<div class="tbl"><table class="gxt"><thead><tr><th>Banque</th><th>Page</th></tr></thead><tbody>' + BP.map(function (x) { return "<tr><td><b>" + esc(x[0]) + '</b></td><td><a href="' + esc(x[2]) + '" target="_blank" rel="noopener">' + esc(x[1]) + "</a></td></tr>"; }).join("") + "</tbody></table></div>";
    return nwSec("Projections des banques", P.length, "Dernière prévision de chaque grande banque pour l'or, le dollar et les taux, relevée automatiquement dans la presse (niveau 3 : une opinion, pas un fait).", proj) +
      nwSec("Pages de prévisions des banques", BP.length, "Pages publiques et gratuites, joignables depuis le robot (vérifié le 11 déc. 2026). Goldman Sachs et Rabobank refusent l’accès automatique. Ouvrez la page pour lire la prévision et sa date.", bpH) +
      nwSec("Rapport du jour ING", ing.length, "FX Daily, Rates Spark, Commodities Feed… publiés chaque matin par ING THINK.", nwGrid(ing, null, "Pas de note ING ces 4 derniers jours.")) +
      nwSec("Analyses de marché investingLive", il.length, "Analyses, niveaux techniques et récapitulatifs des 48 dernières heures.", nwGrid(il, null, "Pas d'analyse investingLive ces 48 dernières heures.")) +
      nwSec("Recherche des banques", res.length, "Notes publiques de grandes banques (UBS, Saxo, Rabobank, Goldman, JPMorgan…), trouvées automatiquement.", nwGrid(res)) +
      nwSec("Communiqués des banques centrales", cb.length, "Publications officielles des 8 banques centrales (Fed, BCE, BoE, BoJ, BNS, RBA, BoC, RBNZ) : niveau 1.", nwGrid(cb)) +
      nwSec("Discours des banquiers centraux", bri.length, "Recueil de la BRI (Banque des règlements internationaux).", nwGrid(bri));
  }
  /* 5. Non lus importants : choisis automatiquement (fiabilité, urgence, résumé, confirmations), lus dès qu'on les ouvre */
  function nwTabRead() {
    var L = artList(), U = L.filter(function (x) { return !ART.read[x.l] && Date.parse(x.ts) >= Date.now() - 72 * 36e5; });
    var sc = function (x) { var r = relInfo(x), e = evBuild().byL[x.l]; return (5 - r.lvl) * 2 + artScore(x) + (e ? Math.min(e.ind, 4) : 0) - (Date.now() - Date.parse(x.ts)) / 36e5 / 24; };
    var top = U.slice().sort(function (a, b) { return sc(b) - sc(a); }).slice(0, 24).sort(function (a, b) { return Date.parse(b.ts) - Date.parse(a.ts); }), days = {}, lu = L.filter(function (x) { return ART.read[x.l]; }).length;
    top.forEach(function (x) { var d = new Date(Date.parse(x.ts)).toLocaleDateString("fr-FR", { timeZone: KIN, weekday: "long", day: "numeric", month: "long" }); (days[d] = days[d] || []).push(x); });
    return '<section class="gxsec"><h3>À lire : les plus importants que vous n\'avez pas encore ouverts</h3><p class="hint">Choisis automatiquement parmi ' + U.length + " articles non lus des 3 derniers jours : sources officielles et agences d'abord, urgences, articles avec résumé et faits confirmés par plusieurs sources. Un article ouvert passe en « lu » tout seul. Déjà lus : " + lu + ".</p></section>" +
      (top.length ? Object.keys(days).map(function (d) { return nwSec(d.replace(/^./, function (c) { return c.toUpperCase(); }), days[d].length, "", nwGrid(days[d])); }).join("") : '<section class="gxsec"><p class="hint">Vous avez tout lu.</p></section>');
  }
  /* 5. Vidéos des chaînes financières */
  /* 11 déc. 2026 : articles du jour (36 dernières heures) des grandes sources forex et macro, récoltés par le robot (ARTICLE_FEEDS) */
  var ART_K = [["all", "Tout"], ["forex", "Forex"], ["macro", "Macro"], ["matières", "Or et matières"], ["géopolitique", "Géopolitique"], ["marchés", "Marchés"], ["banque", "Banque (ING)"]];
  function nwTabArt() {
    var A = ((AUTO && AUTO.articles) || []).filter(function (x) { return !nwOff(x.t); }), k = NW.ak || "all", src = NW.as || "";
    var L = A.filter(function (x) { return (k === "all" || x.k === k) && (!src || x.src === src); });
    var by = {}; A.forEach(function (x) { by[x.src] = (by[x.src] || 0) + 1; });
    var seg = '<div class="seg" role="group" aria-label="Type">' + ART_K.map(function (x) { return '<button type="button" data-nwak="' + x[0] + '" aria-pressed="' + (k === x[0]) + '">' + x[1] + "</button>"; }).join("") + "</div>";
    var chips = '<div class="seg" role="group" aria-label="Source" style="margin-top:8px;flex-wrap:wrap"><button type="button" data-nwas="" aria-pressed="' + !src + '">Toutes les sources</button>' +
      Object.keys(by).sort().map(function (n) { return '<button type="button" data-nwas="' + esc(n) + '" aria-pressed="' + (src === n) + '">' + esc(n) + " <small>" + by[n] + "</small></button>"; }).join("") + "</div>";
    var M = L.map(function (x) { return { t: x.t, l: x.l, x: x.x || "", src: x.src, ts: x.ts, img: x.img || "", a: x.a, kind: "" }; });
    return nwSec("Articles du jour", L.length, "En direct : tant que cette page est ouverte, chaque source est relue toutes les minutes (toutes les 3 minutes sur les autres pages) et un nouvel article apparaît quelques minutes après sa sortie" + (LA.at ? " (dernière lecture " + new Date(LA.at).toLocaleTimeString("fr-FR", { timeZone: KIN, hour: "2-digit", minute: "2-digit" }) + ")" : "") + ". Les articles des 36 dernières heures ouvrées (le week-end ne compte pas) : forex (investingLive, FXStreet, FXEmpire, ActionForex, MarketPulse, BabyPips, Marc to Market), or et matières (Mining.com, Nasdaq, Investing.com, OilPrice), macro (ING, Fed de New York, SCMP, Employ America, Calculated Risk, Econbrowser), géopolitique (Reuters, Bloomberg, Al-Monitor) et marchés. Touchez un titre : l’article s’ouvre traduit. ZeroHedge, Wolf Street et Real Investment Advice sont des blogs d’opinion (niveau 3).", seg + chips) +
      (A.length ? nwGrid(M, null, "Aucun article pour ce choix.") : '<p class="hint">Donnée non disponible : les articles arrivent au prochain passage du robot.</p>');
  }
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-nwak],[data-nwas]"); if (!t) return; e.preventDefault();
    if (t.dataset.nwak !== undefined) NW.ak = t.dataset.nwak; if (t.dataset.nwas !== undefined) NW.as = t.dataset.nwas;
    var y = window.scrollY; nwRender(); window.scrollTo(0, y);
  });
  function nwTabVid() {
    var V = ((AUTO && AUTO.videos) || []).filter(function (x) { return /^[\w-]{11}$/.test(x.id || ""); }), ch = {}; V.forEach(function (x) { ch[x.ch] = 1; });
    return '<section class="gxsec"><h3>Vidéos</h3><p class="hint">Dernières vidéos de ' + Object.keys(ch).map(esc).join(", ") + ". Touchez une vidéo pour la regarder ici (sous-titres en français quand YouTube les propose).</p>" +
      (NW.vid ? '<div class="vplay nwplay"><iframe src="https://www.youtube-nocookie.com/embed/' + NW.vid + '?autoplay=1&hl=fr&cc_lang_pref=fr" title="Vidéo" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe></div>' : "") +
      '<div class="nwvids">' + V.slice(0, 24).map(function (x) { return '<button type="button" class="nwv' + (NW.vid === x.id ? " on" : "") + '" data-nwvid="' + x.id + '"><img loading="lazy" alt="" src="https://i.ytimg.com/vi/' + x.id + '/mqdefault.jpg"><b>' + esc(x.t) + "</b><small>" + esc(x.ch) + (x.d ? " · " + shortD(x.d) : "") + (x.lang === "fr" ? " · français" : " · anglais") + "</small></button>"; }).join("") + "</div></section>";
  }
  /* 6. Tableau de surveillance des sources (phase 5, 3 déc. 2026) : état réel relevé par le robot et le relais, jamais supposé */
  function nwTabSrc() {
    var S = (AUTO && AUTO.sources) || [], day = Date.now() - 24 * 36e5, ev = evBuild(), rows = [];
    var items = allNews().concat(((AUTO && AUTO.officials) || []).map(function (x) { return Object.assign({ lvl: 1 }, x); }), ((AUTO && AUTO.news) || []).map(function (x) { return Object.assign({ lvl: 1 }, x); }), ((AUTO && AUTO.analyses) || []).map(function (x) { return Object.assign({ kind: "bank" }, x); }));
    var stat = function (match) { var o = { n: 0, d: 0, last: 0, dup: 0, ex: null }; items.forEach(function (x) { if (!match(x)) return; o.n++; o.ex = o.ex || x; var t = Date.parse(x.ts || (x.d ? x.d + "T12:00Z" : "")); if (t >= day) o.d++; if (t > o.last) o.last = t; var e = ev.byL[x.l]; if (e && e.n > 1 && e.first !== x) o.dup++; }); return o; };
    var fam = { fl: "Actualités", off: "Institution officielle", rss: "Banque centrale", an: "Recherche et analyses", yt: "Vidéos" };
    S.filter(function (s) { return /^(fl|off|rss|an|yt)\./.test(s.id); }).forEach(function (s) {
      var f = s.id.split(".")[0], name = String(s.label || s.id).replace(/^Fil flash : |^Communiqués /, "").replace(/ \(via .*\)$/, ""), key = s.id.slice(f.length + 1);
      var m = f === "fl" ? function (x) { return !x.live && (x.feed || x.src) === name; } : f === "off" ? function (x) { return x.fid === key; } : f === "rss" ? function (x) { return x.src === name && x.c; } : f === "an" ? function (x) { var sx = String(x.src || ""); return x.kind === "bank" && (/^banques/.test(key) ? /recherche/i.test(sx) : /^bri/.test(key) ? /^BRI/.test(sx) : /^ing/.test(key) ? /^ING/.test(sx) : /^investing/.test(key) ? /investingLive/i.test(sx) : false); } : function () { return false; };
      rows.push({ name: name, f: fam[f], s: s, st: stat(m), path: f === "off" && /via /.test(s.label || "") ? "robot, via " + (s.label.match(/via ([^)]+)/) || [])[1] : "robot" });
    });
    Object.keys(LN.ok || {}).forEach(function (k) { rows.push({ name: k, f: "Actualités", live: true, ok: LN.ok[k], st: stat(function (x) { return x.live && x.src === k; }), path: LN.via === "relais" ? "relais, chaque minute" : "navigateur, chaque minute" }); });
    var f = function (t) { return t ? new Date(t).toLocaleString("fr-FR", { timeZone: KIN, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "–"; };
    var state = function (r) { var s = r.s; if (r.live) return r.ok ? null : LN.relayOff && Date.now() < LN.relayOff ? ["relais injoignable", "#8d877a", "le relais du terminal ne répond pas : nouvel essai dans 3 minutes (ce n'est pas une panne de la source)"] : ["erreur", "#ff5c4f", "le relais n'a pas pu lire ce flux à la dernière minute"];
      if (s && !s.ok) return (s.fails || 1) >= 6 ? ["indisponible", "#ff5c4f", "en échec depuis " + s.fails + " contrôles : " + (s.err || "")] : ["erreur", "#ff8a5c", (s.err || "échec") + " (dernière collecte réussie : " + f(Date.parse(s.okat || "")) + ")"]; return null; };
    var age = function (r) { var e = state(r); if (e) return e; var h = (Date.now() - r.st.last) / 36e5; return !r.st.last ? ["vide", "#8d877a", "aucun titre gardé pour l'instant"] : h < 6 ? ["actif", "#3ddc97", "dernier titre il y a moins de 6 h"] : h < 48 ? ["calme", "#f2b01e", "rien depuis plus de 6 h : normal pour une source qui publie peu"] : ["ancien", "#8d877a", "dernier titre il y a plus de 2 jours"]; };
    rows.forEach(function (r) { r.a = age(r); r.rel = r.st.ex ? relInfo(r.st.ex) : null; });
    var ord = { erreur: 0, indisponible: 0, ancien: 1, vide: 2, calme: 3, actif: 4 };
    rows.sort(function (a, b) { return ord[a.a[0]] - ord[b.a[0]] || b.st.d - a.st.d; });
    var cnt = {}; rows.forEach(function (r) { cnt[r.a[0]] = (cnt[r.a[0]] || 0) + 1; });
    var tile = function (k, c) { return kTile(k.replace(/^./, function (x) { return x.toUpperCase(); }), String(cnt[k] || 0), "", c); };
    return '<section class="gxsec"><h3>D\'où viennent les articles ?</h3><p>Le terminal n\'écrit aucun article : il <b>rassemble des publications publiques et gratuites</b>. Trois chemins : le <b>robot</b> (programme sur GitHub, environ toutes les 15 minutes), le <b>relais</b> (serveur Cloudflare, chaque minute pour les flux rapides) et des moteurs d\'actualités (Google, Bing) quand un site refuse les robots, avec le lien réel. Rien n\'est déclaré « actif » sans un vrai relevé réussi.</p>' +
      '<div class="ksts">' + tile("actif", "up") + tile("calme", "") + tile("ancien", "") + tile("erreur", "down") + tile("indisponible", "down") + "</div></section>" +
      '<section class="gxsec"><h3>Les sources une par une</h3><div class="tbl"><table class="gxt nwsrc"><thead><tr><th>Source</th><th>Type</th><th>Fiabilité</th><th class="r">24 h</th><th class="r">Gardés</th><th class="r">Reprises</th><th>Dernière publication</th><th>Dernière collecte réussie</th><th>Chemin</th><th>État</th></tr></thead><tbody>' +
      rows.map(function (r) { var s = r.s || {}; return "<tr><td><b>" + esc(r.name) + "</b></td><td><small>" + esc(r.f) + "</small></td><td>" + (r.rel ? '<span class="nwlvl ' + r.rel.cls + '">N' + r.rel.lvl + "</span>" : "–") + '</td><td class="r num">' + r.st.d + '</td><td class="r num">' + r.st.n + '</td><td class="r num">' + (r.st.dup || "–") + "</td><td>" + (r.st.last ? nwAge(r.st.last) : "–") + "</td><td>" + (r.live ? (r.ok ? f(LN.at) : "–") : f(Date.parse(s.okat || "") || (s.ok ? Date.parse(s.at || AUTO.generated) : NaN))) + '</td><td><small class="muted">' + esc(r.path) + '</small></td><td title="' + esc(r.a[2]) + '"><span style="color:' + r.a[1] + '">● ' + r.a[0] + "</span></td></tr>"; }).join("") +
      '</tbody></table></div><p class="hint"><b>Actif</b> = titre dans les 6 dernières heures. <b>Calme</b> = rien depuis 6 h, souvent normal (banques centrales, institutions). <b>Ancien</b> = plus de 2 jours sans titre, mais la source répond. <b>Erreur</b> = le dernier relevé a échoué (survolez pour la cause). <b>Indisponible</b> = au moins 6 échecs d\'affilée. <b>Reprises</b> = titres sur un événement déjà publié par une autre source. Le détail technique de toutes les sources (données de marché et statistiques comprises) est dans « Sources et qualité ».</p></section>' + p2Track();
  }
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("[data-nwl]"); if (a) { ART.read[a.dataset.nwl] = 1; artSave(); var li = a.closest(".nwit"); if (li) { li.classList.add("rd"); var nn = li.querySelector(".nwnew"); if (nn) nn.remove(); } return; }
    if (e.target.closest && e.target.closest("[data-artf],[data-artu],[data-artall],[data-artst]") && curBr === "actus") { setTimeout(nwRender, 0); return; }
    var ch = e.target.closest && e.target.closest("[data-nwchip]"); if (ch) { e.preventDefault(); NW.chip = ch.dataset.nwchip; var yy = window.scrollY; nwRender(); window.scrollTo(0, yy); return; }
    var t = e.target.closest && e.target.closest("[data-nwtab],[data-nwk],[data-nwa],[data-nwurg],[data-nwvid],[data-nwgo]"); if (!t) return; e.preventDefault();
    if (t.dataset.nwtab) NW.tab = t.dataset.nwtab; if (t.dataset.nwk) NW.k = t.dataset.nwk; if (t.dataset.nwa) NW.a = t.dataset.nwa; if (t.dataset.nwurg) NW.urg = !NW.urg; if (t.dataset.nwvid) NW.vid = t.dataset.nwvid; if (t.dataset.nwgo) { NW.tab = "fil"; NW.a = t.dataset.nwgo; NW.k = "all"; }
    nwSave(); var y = window.scrollY; nwRender(); if (t.dataset.nwk || t.dataset.nwa || t.dataset.nwurg) window.scrollTo(0, y); else if (t.dataset.nwvid) { var p = document.querySelector(".nwplay"); if (p) p.scrollIntoView({ behavior: "smooth", block: "center" }); }
  });
  function lvRow(k) { for (var i = 0; i < LV_L.length; i++) if (LV_L[i][0] === k) return LV_L[i]; return null; }
  function lvSave() { try { localStorage.setItem("mf-lv", JSON.stringify({ cat: LV.cat, sel: LV.sel })); } catch (x) { /* facultatif */ } }
  /* mouvement habituel : moyenne des variations quotidiennes (en valeur absolue) sur 60 séances, et amplitude moyenne du jour */
  function lvUsual(r) {
    if (LV.D[r[0]] !== undefined) return LV.D[r[0]];
    var d = r[5] && AUTO && AUTO.daily && AUTO.daily[r[5]], o = null;
    if ((!d || !d.c) && LV.Y[r[0]]) d = LV.Y[r[0]];
    if (d && d.c && d.c.length > 30) { var c = d.c.slice(-61).map(function (p) { return p[1]; }), m = 0, n = 0; for (var i = 1; i < c.length; i++) { m += r[6] ? Math.abs(c[i] - c[i - 1]) : Math.abs(c[i] / c[i - 1] - 1); n++; }
      var rg = 0, nr = 0; (d.ohl || []).slice(-60).forEach(function (x, i) { var cl = c[c.length - 60 + i] || x[0]; if (x[1] && x[2] && cl) { rg += r[6] ? x[1] - x[2] : (x[1] - x[2]) / cl; nr++; } });
      o = { mv: m / n, rg: nr ? rg / nr : null }; }
    if (o) LV.D[r[0]] = o; return o;
  }
  function lvQ(k) { var q = LIVE && LIVE.q && LIVE.q[k], I = LV.I[k]; var v = q && typeof q.v === "number" ? q.v : I && I.v, p = q && q.p !== undefined && q.p !== null ? q.p : I && I.p; if (v === undefined || v === null) return null;
    var t = q && q.t ? q.t : I && I.t && I.t.length ? I.t[I.t.length - 1] * 1e3 : null, day = function (x) { return new Date(x + 36e5).toISOString().slice(0, 10); };
    var st = !!t && day(t) !== day(Date.now()), done = !st && !!t && Date.now() - t > 45 * 6e4 + ((q && q.dl) || 0) * 1e3;
    return { v: v, p: p, t: t, dl: q ? q.dl : I && I.dl, st: st, done: done }; }
  function lvI(k) { var I = LV.I[k]; return I && I.c && I.c.length >= 2 ? I : null; }
  function lvChg(r, q) { if (!q || q.p === null || q.p === undefined) return null; return r[6] ? (q.v - q.p) * 100 : (q.v / q.p - 1) * 100; } /* taux : en points de base */
  function lvMove(r, ch, q) { var u = lvUsual(r); if (!u || ch === null || (q && q.st)) return null; var z = Math.abs(ch) / (r[6] ? u.mv * 100 : u.mv * 100); return { z: z, t: z >= 2.5 ? "exceptionnel" : z >= 1.5 ? "fort" : z >= 0.6 ? "normal" : "calme", c: z >= 2.5 ? "#ff5c4f" : z >= 1.5 ? "#f2b01e" : z >= 0.6 ? "#bdb6a6" : "#8d877a" }; }
  function lvSpark(I, p) {
    if (!I || !I.c || I.c.length < 2) return '<span class="lvsp muted">–</span>';
    var c = I.c, lo = Math.min.apply(null, c.concat(p ? [p] : [])), hi = Math.max.apply(null, c.concat(p ? [p] : [])), W = 120, H = 30, X = function (i) { return (i / (c.length - 1) * W).toFixed(1); }, Y = function (v) { return (H - 2 - (v - lo) / ((hi - lo) || 1) * (H - 4)).toFixed(1); };
    var up = c[c.length - 1] >= (p || c[0]), col = up ? "#3ddc97" : "#ff5c4f";
    return '<svg class="lvsp" viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="none">' + (p ? '<line x1="0" x2="' + W + '" y1="' + Y(p) + '" y2="' + Y(p) + '" stroke="rgba(255,255,255,.25)" stroke-dasharray="2 3"/>' : "") + '<path d="M' + c.map(function (v, i) { return X(i) + " " + Y(v); }).join(" L") + '" fill="none" stroke="' + col + '" stroke-width="1.6"/></svg>';
  }
  function lvRange(I, v) { if (!I || I.hi === undefined || I.lo === undefined || v === null || I.hi <= I.lo) return '<span class="muted">–</span>'; var pc = Math.max(0, Math.min(100, (v - I.lo) / (I.hi - I.lo) * 100));
    return '<span class="lvrg" title="plus bas ' + I.lo + " · plus haut " + I.hi + '"><i style="left:' + pc.toFixed(0) + '%"></i></span>'; }
  function lvFmt(r, v) { return v === null || v === undefined ? "–" : fmt(v, r[3]); }
  function lvChgTxt(r, ch) { return ch === null ? "–" : (ch > 0 ? "+" : ch < 0 ? "−" : "") + (r[6] ? fmt(Math.abs(ch), 1) + " pb" : fmt(Math.abs(ch), 2) + " %"); }
  function lvRender() {
    var box = $("lvx"); if (!box) return;
    var rows = LV_L.filter(function (r) { return LV.cat === "Tout" || r[2] === LV.cat; });
    var all = LV_L.map(function (r) { var q = lvQ(r[0]), ch = lvChg(r, q); return { r: r, q: q, ch: ch, mv: lvMove(r, ch, q) }; });
    var movers = all.filter(function (x) { return x.mv && x.mv.z >= 1.5; }).sort(function (a, b) { return b.mv.z - a.mv.z; }).slice(0, 5);
    var open = typeof SESS_UTC !== "undefined" ? SESS_UTC.filter(function (s) { var h = new Date().getUTCHours(); return s[1] < s[2] ? h >= s[1] && h < s[2] : h >= s[1] || h < s[2]; }).map(function (s) { return s[0]; }) : [];
    var wk = new Date().getUTCDay(), closed = wk === 6 || (wk === 0 && new Date().getUTCHours() < 21) || (wk === 5 && new Date().getUTCHours() >= 22);
    var head = '<section class="gxsec"><div class="sdhead"><h3>Les marchés maintenant</h3><span class="gxfresh"><span>Cours : <b>' + (LIVE && LIVE.at ? gxWhen(LIVE.at) : "–") + '</b> <small>' + esc((LIVE && LIVE.src) || "") + " · relus chaque minute</small></span></span></div>" +
      "<p>" + (closed ? "<b>Marché des changes fermé</b> (week-end) : les cours affichés sont ceux de la dernière séance." : "Places ouvertes : <b>" + (open.length ? open.join(", ") : "aucune") + "</b>.") + " " +
      (movers.length ? "Ce qui bouge le plus par rapport à d'habitude : " + movers.map(function (x) { return '<button type="button" class="gxlink" data-lvsel="' + x.r[0] + '">' + esc(x.r[1]) + "</button> " + '<b class="' + (x.ch >= 0 ? "up" : "down") + '">' + lvChgTxt(x.r, x.ch) + "</b> (" + x.mv.t + ")"; }).join(", ") + "." : "Aucun mouvement inhabituel pour l'instant : les marchés bougent dans leur rythme normal.") + "</p>" +
      '<div class="seg lvcats">' + LV_CATS.map(function (c) { return '<button type="button" data-lvcat="' + c + '" aria-pressed="' + (c === LV.cat) + '">' + c + "</button>"; }).join("") + "</div>" +
      '<div class="tbl"><table class="gxt lvt"><thead><tr><th>Marché</th><th class="r">Dernier</th><th class="r">Aujourd\'hui</th><th>Depuis la clôture d\'hier</th><th>Plage du jour</th><th>Mouvement</th></tr></thead><tbody>' +
      rows.map(function (r) { var q = lvQ(r[0]), ch = lvChg(r, q), mv = lvMove(r, ch, q), I = lvI(r[0]);
        return '<tr class="lvr' + (r[0] === LV.sel ? " on" : "") + '" data-lvsel="' + r[0] + '"><td><b>' + esc(r[1]) + "</b>" + (q && q.dl ? ' <small class="muted">différé ' + Math.round(q.dl / 60) + " min</small>" : "") + '</td><td class="r num lvv">' + lvFmt(r, q && q.v) + (r[4] && r[4] !== "$" ? " " + r[4] : "") + '</td><td class="r"><span class="lvch ' + (q && q.st ? "" : ch > 0 ? "up" : ch < 0 ? "dn" : "") + '">' + lvChgTxt(r, ch) + "</span>" + (q && q.st ? '<br><small class="muted">dernière séance</small>' : q && q.done ? '<br><small class="muted">séance terminée</small>' : "") + "</td><td>" + (q && q.st ? '<small class="muted">' + (LV_OPEN[r[0]] ? "ouvre vers " + LV_OPEN[r[0]] + " (Kinshasa)" : "pas encore ouvert aujourd'hui") + "</small>" : lvSpark(I, q && q.p)) + "</td><td>" + (q && q.st ? '<small class="muted">–</small>' : lvRange(I, q && q.v)) + "</td><td>" + (mv ? '<small style="color:' + mv.c + '">' + mv.t + "</small>" : '<small class="muted">–</small>') + "</td></tr>"; }).join("") +
      '</tbody></table></div><p class="hint">« Depuis la clôture d\'hier » : mini-graphique de la journée (5 min), la ligne pointillée est la clôture d\'hier. « Plage du jour » : où se trouve le cours entre le plus bas (à gauche) et le plus haut (à droite) du jour. « Mouvement » : la variation du jour comparée à la variation moyenne des 60 dernières séances (calme, normal, fort, exceptionnel). Les taux sont en points de base (0,01 %). Touchez un marché pour sa fiche.</p></section>';
    box.innerHTML = head + lvDetail();
    setTimeout(lvChart, 30);
  }
  function lvDetail() {
    var r = lvRow(LV.sel) || LV_L[0], q = lvQ(r[0]), ch = lvChg(r, q), I = q && q.st ? null : lvI(r[0]), u = lvUsual(r), mv = lvMove(r, ch, q);
    var dayRg = I && I.hi > I.lo ? I.hi - I.lo : null, rgP = dayRg !== null && q ? (r[6] ? dayRg * 100 : dayRg / q.v * 100) : null, uR = u && u.rg !== null ? (r[6] ? u.rg * 100 : u.rg * 100) : null;
    var pos = I && dayRg && q ? (q.v - I.lo) / dayRg : null;
    var open0 = I && I.c && I.c.length ? I.c[0] : null, fromOpen = open0 && q ? (r[6] ? (q.v - open0) * 100 : (q.v / open0 - 1) * 100) : null;
    var txt = (q && q.st ? '<b>Ce marché n\'a pas encore coté aujourd\'hui</b> (ou il est fermé) : chiffres de la dernière séance, ' + (q.t ? "cours du " + new Date(q.t).toLocaleString("fr-FR", { weekday: "long", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Kinshasa" }) : "") + ". " : "") + esc(r[1]) + (q && q.st ? " a fini " : " est ") + (ch === null ? "sans variation connue" : ch >= 0 ? '<b class="up">en hausse de ' + lvChgTxt(r, ch).replace("+", "") + "</b>" : '<b class="down">en baisse de ' + lvChgTxt(r, ch).replace("−", "") + "</b>") + (q && q.st ? " sur cette séance" : " depuis la clôture d'hier") +
      (mv ? ", un mouvement <b style=\"color:" + mv.c + "\">" + mv.t + "</b> (" + fmt(mv.z, 1) + " fois la variation moyenne)" : "") + "." +
      (pos !== null ? " Le cours est " + (pos >= 0.8 ? "<b>près du plus haut du jour</b>" : pos <= 0.2 ? "<b>près du plus bas du jour</b>" : "au milieu de sa plage du jour") + "." : "") +
      (rgP !== null && uR ? " La plage du jour (" + (r[6] ? fmt(rgP, 1) + " pb" : fmt(rgP, 2) + " %") + ") représente " + Math.round(rgP / uR * 100) + " % de la plage moyenne d'une journée : " + (rgP / uR >= 1 ? "la journée a déjà bougé plus que d'habitude." : "il reste de la marge par rapport à une journée normale.") : "");
    var tiles = kTile("Dernier cours", lvFmt(r, q && q.v), q && q.t ? "à " + new Date(q.t).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Kinshasa" }) + " (Kinshasa)" : "") +
      kTile(q && q.st ? "Clôture précédente" : "Clôture d'hier", lvFmt(r, q && q.p), "") + kTile(q && q.st ? "Variation de la dernière séance" : "Variation du jour", lvChgTxt(r, ch), mv ? mv.t : "", ch > 0 ? "up" : ch < 0 ? "down" : "") +
      kTile("Plus haut du jour", I ? lvFmt(r, I.hi) : "–", "") + kTile("Plus bas du jour", I ? lvFmt(r, I.lo) : "–", "") +
      kTile("Plage du jour", rgP === null ? "–" : r[6] ? fmt(rgP, 1) + " pb" : fmt(rgP, 2) + " %", uR ? "moyenne " + (r[6] ? fmt(uR, 1) + " pb" : fmt(uR, 2) + " %") : "") +
      kTile("Depuis le 1er cours du jour", fromOpen === null ? "–" : lvChgTxt(r, fromOpen), I && I.t && I.t.length ? "depuis " + new Date(I.t[0] * 1e3).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Kinshasa" }) : "", fromOpen > 0 ? "up" : fromOpen < 0 ? "down" : "") +
      kTile("Variation moyenne d'un jour", u ? (r[6] ? fmt(u.mv * 100, 1) + " pb" : fmt(u.mv * 100, 2) + " %") : "–", "60 dernières séances");
    return '<section class="gxsec" id="lvdet"><div class="sdhead"><h3>' + esc(r[1]) + " en détail</h3>" + kSeg("data-lvrg", LV.rg, [["1d", "Aujourd'hui"], ["5d", "5 jours"], ["1mo", "1 mois"]]) + "</div><p>" + txt + '</p><div class="ksts">' + tiles + "</div>" +
      kInterHtml("lvCh", "Le cours, " + (LV.rg === "1d" ? "aujourd'hui (5 min)" : LV.rg === "5d" ? "sur 5 jours (15 min)" : "sur 1 mois (1 h)") + " ; pointillés : clôture d'hier", 12) + "</section>";
  }
  var LV_CH = {};
  function lvChart() {
    var r = lvRow(LV.sel) || LV_L[0], key = r[0] + "|" + LV.rg, el = $("lvCh"); if (!el) return;
    var draw = function (I) { if (!I || !I.t || I.t.length < 2) { if (LV.rg === "1d") { el.innerHTML = '<p class="anaempty">Pas encore de cours aujourd\'hui pour ce marché : choisissez « 5 jours » pour voir les dernières séances.</p>'; return; } el.innerHTML = '<p class="anaempty">Pas de cours intrajournaliers pour ce marché pour l\'instant.</p>'; return; }
      var pts = I.t.map(function (t, i) { return [new Date(t * 1e3).toISOString(), I.c[i]]; }), S = [{ main: true, label: r[1], color: "#5aa9e6", width: 1.8, pts: pts }];
      if (I.p && LV.rg === "1d") S.push({ label: "clôture d'hier", color: "#8d877a", width: 1, dash: [4, 4], pts: [[pts[0][0], I.p], [pts[pts.length - 1][0], I.p]], noTag: true });
      kInterDraw("lvCh", S, { hourly: true, maN: 12, dec: r[3], h: 260 }); };
    var c = LV_CH[key]; if (c && Date.now() - c.at < 60000) return draw(c.I);
    fetch(LIVE_RELAY.replace(/\/q$/, "/i") + "?r=" + LV.rg + "&s=" + encodeURIComponent(r[0]), { cache: "no-store" }).then(function (x) { return x.json(); }).then(function (j) { var I = j && j.q && j.q[r[0]]; LV_CH[key] = { at: Date.now(), I: I }; if (LV.rg === "1d" && I) LV.I[r[0]] = I; draw(I); })
      .catch(function () { el.innerHTML = '<p class="anaempty">Relais injoignable pour le graphique : nouvel essai à la prochaine mise à jour.</p>'; });
  }
  /* mini-graphiques et plages du jour : relus toutes les 2 minutes, par paquets de 12 */
  function lvPollY() {
    if (LV.Yat) return; LV.Yat = Date.now();
    var codes = LV_L.filter(function (r) { return !(r[5] && AUTO && AUTO.daily && AUTO.daily[r[5]]); }).map(function (r) { return r[0]; });
    for (var i = 0; i < codes.length; i += 12) fetch(LIVE_RELAY.replace(/\/q$/, "/i") + "?r=1y&s=" + codes.slice(i, i + 12).map(encodeURIComponent).join(","), { cache: "no-store" }).then(function (x) { return x.json(); }).then(function (j) {
      if (!j || j.r !== "1y" || !j.q) return; Object.keys(j.q).forEach(function (k) { var I = j.q[k]; if (I && I.t && I.t.length > 30) { LV.Y[k] = { c: I.t.map(function (t, n) { return [new Date(t * 1e3).toISOString().slice(0, 10), I.c[n]]; }), ohl: [] }; delete LV.D[k]; } });
      if (curBr === "direct") lvRender(); }).catch(function () { LV.Yat = 0; });
  }
  function lvPollI(force) { lvPollY();
    if (curBr !== "direct" || document.hidden || (!force && Date.now() - LV.Iat < 12e4)) return;
    LV.Iat = Date.now(); var codes = LV_L.map(function (r) { return r[0]; }), packs = [];
    for (var i = 0; i < codes.length; i += 12) packs.push(codes.slice(i, i + 12));
    Promise.all(packs.map(function (p) { return fetch(LIVE_RELAY.replace(/\/q$/, "/i") + "?r=1d&s=" + p.map(encodeURIComponent).join(","), { cache: "no-store" }).then(function (x) { return x.json(); }).catch(function () { return null; }); })).then(function (L) {
      var n = 0; L.forEach(function (j) { if (j && j.q) Object.keys(j.q).forEach(function (k) { LV.I[k] = j.q[k]; n++; }); }); LV.err = n ? "" : "relais injoignable"; if (curBr === "direct") lvRender(); });
  }
  setInterval(function () { lvPollI(false); }, 30000);
  setInterval(function () { if (curBr === "direct" && !document.hidden && !(document.activeElement && document.activeElement.closest && document.activeElement.closest("#lvx .kint"))) lvRender(); }, 60000);
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-lvcat],[data-lvsel],[data-lvrg]"); if (!t) return; var d = t.dataset;
    if (d.lvcat) LV.cat = d.lvcat; else if (d.lvsel) { LV.sel = d.lvsel; setTimeout(function () { var x = $("lvdet"); if (x) x.scrollIntoView({ block: "start", behavior: "smooth" }); }, 60); } else if (d.lvrg) LV.rg = d.lvrg;
    e.preventDefault(); lvSave(); lvRender();
  });
  function renderLive() {
    var el = $("liveBar"); if (!el) return;
    var any = Object.keys(LIVE.q).length, fresh = liveOpen();
    var st = !any ? (LIVE.err ? '<span class="lst ko">● DIRECT indisponible</span>' : '<span class="lst">● DIRECT : chargement…</span>') : fresh ? '<span class="lst on">● DIRECT</span>' : '<span class="lst off">● MARCHÉS FERMÉS</span>';
    var h = '<div class="li lhead" data-det="live:info">' + st + "<small>" + (LIVE.at ? "relu il y a " + ago(Date.now() - LIVE.at) : "") + "</small></div>";
    var grp = "";
    LIVE_BAR.forEach(function (s) {
      if (s.charAt(0) === "|") { grp = '<div class="lgrp" aria-hidden="true">' + s.slice(1) + "</div>"; return; }
      h += grp; grp = "";
      if (s === "~FRDE") { var sp = liveSpread("FR"); if (sp) h += '<div class="li" data-det="ez:FR"><b>OAT−Bund</b><span>' + Math.round(sp.v) + " pb</span>" + (sp.c !== null ? '<small class="' + (sp.c > 0 ? "down" : sp.c < 0 ? "up" : "") + '">' + (sp.c >= 0 ? "+" : "−") + Math.abs(Math.round(sp.c)) + " pb</small>" : "") + "</div>"; return; }
      var q = LIVE.q[s], d = liveDef(s); if (!q || !d) return;
      var ch = q.p ? (d[3] === "%" ? (q.v - q.p) * 100 : (q.v / q.p - 1) * 100) : null;
      h += '<div class="li' + (liveFresh(q) ? "" : " stale") + '" data-det="live:' + s + '"><b>' + esc(d[1]) + "</b><span>" + fmt(q.v, d[2]) + (d[3] === "%" ? " %" : "") + "</span>" + (ch !== null ? '<small class="' + (ch > 0 ? "up" : ch < 0 ? "down" : "") + '">' + (d[3] === "%" ? (ch >= 0 ? "+" : "−") + Math.abs(Math.round(ch)) + " pb" : pct(ch)) + "</small>" : "") + "</div>";
    });
    el.innerHTML = h.replace(/(<div class="lgrp"[^>]*>[^<]*<\/div>)+(?=<div class="lgrp"|$)/g, "");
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
    function () { if (curBr === "geo") renderGeoX(); },
    function () { if (curBr === "drivers") dxRender(); },
    function () { if (curBr === "correl") cxRender(); },
    function () { if (curBr === "saison") snRender(); },
    function () { if (curBr === "direct") { lvRender(); lvPollI(false); } },
    function () { if (curBr === "or") ogRender(); },
    function () { if (curBr === "banques") bcRender(); },
    function () { laMerge(); if (curBr === "actus") nwAuto(); },
    function () { if (curBr === "recherche" && !document.querySelector(".rbwrap")) rbRender(); },
    function () { if (curBr === "heatmap") hmRender(); },
    function () { if (curBr === "alfred") alRefresh(); },
    function () { if (curBr === "bourse") bsRender(); },
    function () { if (curBr === "heures") hrRender(); }, function () { if (curBr === "matin") mbRender(); }, function () { if (curBr === "or") obRender(); }, /* 20 déc. 2026 : tableau de bord de l'or */ /* 19 déc. 2026 : page ouverte avant l'arrivée des données */ /* 18 déc. 2026 : les articles lus en direct restent après chaque relecture du robot */
    function () { if (curBr === "drivers" || curBr === "matin" || curBr === "geo") p6Render(curBr); },
    function () { if (curBr === "taux") tcRender(); },
    function () { if (curBr === "macro") mcxRender(); },
    function () { if (WMAP && ["geo", "gpr", "adv"].indexOf(MAPIND[+$("mapInd").value][0]) >= 0) drawMap(); },
    function () { renderAnalyses(); },
    function () { renderRetail(); },
    function () { renderOrVol(); },
    function () { fillTaylor(); },
    function () { renderDotPlot(); },
    function () { renderDotMkt(); },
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
  var NEWS_GEN = /^(BBC|Al Jazeera|The Guardian|France 24|DW|NPR|AP Monde|CNBC Monde)/;  /* CNBC monde : src « CNBC » + catégorie « monde » (3 déc. 2026) */
  var NEWS_REL = /\b(econom\w*|market\w*|stock\w*|shares?|equit\w*|bonds?|yields?|inflation|deflation|interest rates?|rates?|central bank\w*|banks?|banking|financ\w*|invest\w*|currenc\w*|exchange rate|trade|trading|tariffs?|exports?|imports?|GDP|growth|recession|jobs|unemployment|wages?|prices?|cost of living|budget|deficit|debt|tax\w*|fiscal|spending|treasury|chancellor|IMF|World Bank|OPEC\+?|oil|crude|gas|LNG|energy|electricity|commodit\w*|metals?|gold|copper|silver|mining|shipping|supply chains?|semiconductors?|chips?|AI|tech|compan(y|ies)|profits?|earnings|revenue|merger|takeover|bankrupt\w*|layoffs?|strikes?|Dow|Nasdaq|S&P|Wall Street|IPO|refiner\w*|utilit(y|ies)|data ?cent(er|re)s?|labou?r|airlines?|aviation|cyber\w*|hack\w*|voters?|votes?|prime minister|PM|war|military|army|troops|missiles?|drones?|attacks?|ceasefire|truce|peace talks|sanction\w*|nuclear|election\w*|government|minister|president|parliament|congress|senate|coup|protests?|China|Chinese|Russia\w*|Ukrain\w*|Iran\w*|Israel\w*|Gaza|Taiwan|North Korea|Venezuela\w*|Saudi|Gulf|Hormuz|NATO|EU|Trump|Xi|Putin|Netanyahu|Fed|FOMC|ECB|BoE|BoJ|dollar|euro|yen|sterling)\b/i;
  function newsRelevant(x) { return !(NEWS_GEN.test(x.src || "") || (x.src === "CNBC" && x.k === "monde")) || NEWS_REL.test(x.t || ""); }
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
    return p.then(function (j) { if (AUTO && AUTO.generated === j.generated && !autoErr) { autoSame = true; return; } autoSame = false; AUTO = j; tvKeep(); autoErr = ""; var save = function () { if (Date.now() - (loadAuto.ls || 0) < 3600e3) return; loadAuto.ls = Date.now(); try { localStorage.setItem("mf-macro", JSON.stringify(j)); } catch (e) { } };   /* 20 déc. 2026 (lenteur) : copie de secours (3,8 Mo, 0,2 s) une fois par heure au plus */ clearTimeout(loadAuto.sv); loadAuto.sv = setTimeout(function () { if (window.requestIdleCallback) requestIdleCallback(save, { timeout: 10000 }); else save(); }, 15000); /* copie de secours : jamais pendant l'ouverture du site */ })
      .catch(function (e) {
        autoErr = String(e && e.message || e); autoSame = false;
        if (!AUTO) { try { var c = JSON.parse(localStorage.getItem("mf-macro")); if (validAuto(c)) AUTO = fixAuto(c); } catch (x) { } }
      }).then(function () { if (!autoSame) { renderAuto(); if (IAD && IAV === "jour") renderIA(); } }); /* 11 déc. 2026 : « la semaine qui vient » lit le calendrier du robot */
  }

  $("agendaMore").addEventListener("click", function () { agendaAll = !agendaAll; renderAgenda(); });
  renderMacro(); renderAgenda(); renderInd(); renderHow(); renderWeek(); renderClocks(); setInterval(renderClocks, 1000);
  loadChecks(); renderChecks(); loadCache(); renderAll(); initCalc();
  buildBranches(); tagNature(); initMotion();
  initCmd(); initCal(); initCalViews(); initEz(); initMap(); initGeo(); initPop(); initConv(); initSearch(); initTaylor(); loadSurp(); loadReact();
  /* 7 déc. 2026 : barre TradingView (fond blanc) retirée à la demande de l'utilisateur, doublon de la bande des cours */ refreshGold(); renderAuto(); loadCalF(); loadAuto(); loadSeas(); loadMap(); setInterval(function () { if (!document.hidden) loadAuto(); }, 5 * 60 * 1000); pollLive(); setInterval(function () { if (!document.hidden) pollLive(); }, 60000); setTimeout(pollNews, 3000); setInterval(function () { if (!document.hidden) pollNews(); }, 60000); setInterval(function () { if (!document.hidden) renderTicker(); }, 60000); setInterval(function () { if (!document.hidden) renderBrStatus(); }, 15000);
  setInterval(function () { if (!document.hidden) refreshGold(); }, 30000);
  /* ---------- Refonte « Trade Sider », étape 3 (19 déc. 2026) : page « Charts » ----------
     Comme la page Charts de Trade Sider : liste des marchés à gauche (valeur, variation sur la période), courbes comparées à droite
     (variation depuis le premier point de la période, étiquette au bout de chaque courbe), périodes 1 jour à 1 an.
     Cours : Yahoo via le relais du terminal (route /i, bougies 5 min à 1 jour). « Devises » = indice de chaque devise contre
     les 7 autres, calculé ici à partir des 7 paires contre le dollar (rien d'inventé : moyenne des variations). */
  var CH_CATS = [
    ["ccy", "Devises (indices)", ["EUR=", "GBP=", "JPY=", "CHF=", "AUD=", "CAD=", "NZD="]],
    ["fx", "Paires", [".DXY", "EUR=", "GBP=", "JPY=", "CHF=", "AUD=", "CAD=", "NZD=", "AUDJPY="]],
    ["idx", "Indices", [".SPX", ".NDX", ".GDAXI", ".FTSE", ".N225", ".SSMI", ".AXJO", ".GSPTSE", ".NZ50"]],
    ["rates", "Taux US", ["US2Y", "US5Y", "US10Y", "US30Y"]],
    ["cmd", "Matières premières", ["XAU=", "@SI.1", "@CL.1", "@LCO.1", "@NG.1"]],
    ["vol", "Volatilité", [".VIX", ".MOVE", ".GVZ"]],
    ["crypto", "Crypto", ["BTC.CM="]]];
  var CH_NM = { ".SPX": "S&P 500", ".NDX": "Nasdaq 100", ".GDAXI": "DAX (Allemagne)", ".FTSE": "FTSE 100 (R.-U.)", ".N225": "Nikkei 225 (Japon)", ".SSMI": "SMI (Suisse)", ".AXJO": "ASX 200 (Australie)", ".GSPTSE": "TSX (Canada)", ".NZ50": "NZX 50 (N.-Zélande)", "US5Y": "Taux US 5 ans" };
  var CH_PAL = ["#f2b01e", "#5aa9e6", "#e0607e", "#c084fc", "#34d399", "#fb923c", "#94a3b8", "#ef4444", "#22d3ee", "#a3e635"];
  var CH_RG = [["1d", "1 jour"], ["5d", "5 jours"], ["1mo", "1 mois"], ["3mo", "3 mois"], ["1y", "1 an"]];
  var CH = { cat: "ccy", rg: "5d", off: {}, D: {}, at: {}, fb: {}, busy: false };
  /* 20 déc. 2026 : repli sur les clôtures quotidiennes du robot (1 mois, 3 mois, 1 an) quand le relais en direct ne répond pas */
  var CH_FB = { ".SPX": "es", ".NDX": "nq" }, CH_FBN = { "1mo": 23, "3mo": 64, "1y": 253 };
  function chFbKey(k) { if (CH_FB[k]) return CH_FB[k]; var r = LV_L.filter(function (x) { return x[0] === k; })[0]; return (r && r[5]) || ""; }
  function chFill(codes) {
    var n = CH_FBN[CH.rg]; if (!n || !AUTO || !AUTO.daily) return;
    codes.forEach(function (k) { var key = CH.rg + "|" + k; if (CH.D[key] && !CH.fb[key]) return; var dk = chFbKey(k), d = dk && AUTO.daily[dk]; if (!d || !d.c || d.c.length < 2) return;
      var P = d.c.slice(-n); CH.D[key] = { t: P.map(function (x) { return Date.parse(x[0] + "T00:00:00Z") / 1000; }), c: P.map(function (x) { return x[1]; }), v: P[P.length - 1][1], fbd: P[P.length - 1][0] }; CH.fb[key] = 1; });
  }
  function chSp(v, w, h, col) {
    var P = []; v.forEach(function (x, i) { if (x !== null && x !== undefined) P.push([i, x]); }); if (P.length < 2) return "";
    var lo = Math.min.apply(null, P.map(function (p) { return p[1]; })), hi = Math.max.apply(null, P.map(function (p) { return p[1]; })), r = hi - lo || 1, L = v.length - 1 || 1;
    var pts = P.map(function (p) { return (p[0] / L * w).toFixed(1) + "," + (h - 2 - (p[1] - lo) / r * (h - 4)).toFixed(1); }).join(" ");
    var z = lo < 0 && hi > 0 ? '<line x1="0" x2="' + w + '" y1="' + (h - 2 - (0 - lo) / r * (h - 4)).toFixed(1) + '" y2="' + (h - 2 - (0 - lo) / r * (h - 4)).toFixed(1) + '" class="z"/>' : "";
    return '<svg class="chsp" viewBox="0 0 ' + w + " " + h + '" preserveAspectRatio="none" aria-hidden="true">' + z + '<polyline pathLength="1" points="' + pts + '" style="stroke:' + col + '"/></svg>';
  }
  function chRgBar(v) {   /* fourchette de la période : plus bas à gauche, plus haut à droite, trait = dernier point */
    var V = v.filter(function (x) { return x !== null && x !== undefined; }); if (V.length < 2) return "";
    var lo = Math.min.apply(null, V), hi = Math.max.apply(null, V), x = hi > lo ? (V[V.length - 1] - lo) / (hi - lo) * 100 : 50;
    return '<span class="chrg" title="Plus bas et plus haut de la période ; le trait marque le dernier point"><em style="left:' + x.toFixed(1) + '%"></em></span>';
  }
  function chTiles(S) {
    var R = S.rows.filter(function (r) { return typeof r.chg === "number"; }); if (R.length < 2) return "";
    var u = S.unit || " %", isR = CH.cat === "rates", f = function (x) { return (x > 0 ? "+" : "") + fmtN(x, isR ? 1 : 2) + u; };
    var best = R.reduce(function (a, b) { return b.chg > a.chg ? b : a; }), worst = R.reduce(function (a, b) { return b.chg < a.chg ? b : a; });
    var amp = function (r) { var V = r.v.filter(function (x) { return x !== null && x !== undefined; }); return V.length ? Math.max.apply(null, V) - Math.min.apply(null, V) : 0; };
    var wild = R.reduce(function (a, b) { return amp(b) > amp(a) ? b : a; }), nm = function (r) { return CH.cat === "ccy" ? r.k : r.n; };
    var T = [["En tête", nm(best), f(best.chg), "u", chSp(best.v, 120, 30, best.col)], ["En queue", nm(worst), f(worst.chg), "d", chSp(worst.v, 120, 30, worst.col)],
      ["Écart tête-queue", nm(best) + " / " + nm(worst), fmtN(best.chg - worst.chg, isR ? 1 : 2) + u, "", ""], ["Plus agité", nm(wild), "amplitude " + fmtN(amp(wild), isR ? 1 : 2) + u, "", chSp(wild.v, 120, 30, wild.col)]];
    return '<div class="chks">' + T.map(function (t, i) { return '<div class="chk ' + t[3] + '" style="--i:' + i + '"><small>' + t[0] + "</small><b>" + esc(t[1]) + '</b><span class="num">' + t[2] + "</span>" + t[4] + "</div>"; }).join("") + "</div>";
  }
  try { var chs = JSON.parse(localStorage.getItem("mf-ch") || "{}"); if (chs.cat) CH.cat = chs.cat; if (chs.rg) CH.rg = chs.rg; if (chs.off) CH.off = chs.off; } catch (e) { /* facultatif */ }
  function chSave() { try { localStorage.setItem("mf-ch", JSON.stringify({ cat: CH.cat, rg: CH.rg, off: CH.off })); } catch (e) { /* facultatif */ } }
  function chName(k) { var r = LV_L.filter(function (x) { return x[0] === k; })[0]; return CH_NM[k] || (r ? r[1] : k); }
  function chDec(k) { var r = LV_L.filter(function (x) { return x[0] === k; })[0]; return r ? r[3] : 2; }
  function chCat() { return CH_CATS.filter(function (c) { return c[0] === CH.cat; })[0] || CH_CATS[0]; }
  function chLoad(force) {
    var cat = chCat(), key = function (k) { return CH.rg + "|" + k; }, need = cat[2].filter(function (k) { return force || !CH.D[key(k)] || Date.now() - (CH.at[key(k)] || 0) > 9e4; });
    if (!need.length) { chDraw(); return; }
    if (CH.busy) return; CH.busy = true;
    var packs = []; for (var i = 0; i < need.length; i += 12) packs.push(need.slice(i, i + 12));
    Promise.all(packs.map(function (p) { return lnGet(LIVE_RELAY.replace(/\/q$/, "/i") + "?r=" + CH.rg + "&s=" + p.map(encodeURIComponent).join(","), 15000).then(function (x) { return JSON.parse(x); }).catch(function () { return null; }); }))
      .then(function (L) { var n = 0; L.forEach(function (j) { if (j && j.q) Object.keys(j.q).forEach(function (k) { CH.D[key(k)] = j.q[k]; CH.at[key(k)] = Date.now(); delete CH.fb[key(k)]; n++; }); }); CH.err = n ? "" : "relais injoignable"; CH.busy = false; chDraw(); });
  }
  /* séries alignées sur les mêmes instants (dernier cours connu reporté) */
  function chAlign(codes) {
    var S = {}, T = {}; codes.forEach(function (k) { var d = CH.D[CH.rg + "|" + k]; if (d && d.t && d.t.length > 1) { S[k] = d; d.t.forEach(function (t) { T[t] = 1; }); } });
    var X = Object.keys(T).map(Number).sort(function (a, b) { return a - b; }), out = {};
    Object.keys(S).forEach(function (k) { var d = S[k], j = 0, v = null, arr = []; X.forEach(function (t) { while (j < d.t.length && d.t[j] <= t) { v = d.c[j]; j++; } arr.push(v); }); out[k] = arr; });
    return { X: X, V: out };
  }
  /* indice de chaque devise contre les 7 autres : valeur de la devise en dollars (EUR=, GBP=, AUD=, NZD= : dollars par devise ; JPY=, CHF=, CAD= : devise par dollar) */
  function chCcy() {
    var A = chAlign(["EUR=", "GBP=", "JPY=", "CHF=", "AUD=", "CAD=", "NZD="]), inv = { "JPY=": 1, "CHF=": 1, "CAD=": 1 }, map = { "EUR=": "EUR", "GBP=": "GBP", "JPY=": "JPY", "CHF=": "CHF", "AUD=": "AUD", "CAD=": "CAD", "NZD=": "NZD" };
    var lv = { USD: A.X.map(function () { return 0; }) }; Object.keys(A.V).forEach(function (k) { lv[map[k]] = A.V[k].map(function (v) { return v ? Math.log(inv[k] ? 1 / v : v) : null; }); });
    var cs = Object.keys(lv); if (cs.length < 8) return null;
    var first = A.X.findIndex(function (t, i) { return cs.every(function (c) { return lv[c][i] !== null; }); }); if (first < 0) return null;
    var out = {}; cs.forEach(function (c) { out[c] = A.X.map(function (t, i) { if (i < first || cs.some(function (y) { return lv[y][i] === null; })) return null; var s = 0; cs.forEach(function (y) { if (y !== c) s += (lv[c][i] - lv[c][first]) - (lv[y][i] - lv[y][first]); }); return (Math.exp(s / 7) - 1) * 100; }); });
    return { X: A.X, V: out };
  }
  function chSeries() {
    var cat = chCat(), isR = cat[0] === "rates", rows = [];
    if (cat[0] === "ccy") { var C = chCcy(); if (!C) return { rows: [], X: [] }; ["USD", "EUR", "GBP", "JPY", "CHF", "AUD", "CAD", "NZD"].forEach(function (c) { var v = C.V[c]; rows.push({ k: c, n: c + " (indice)", col: ANA_COL[c], v: v, last: v[v.length - 1], chg: v[v.length - 1], u: " %" }); }); return { rows: rows, X: C.X, unit: " %" }; }
    var A = chAlign(cat[2]);
    cat[2].forEach(function (k, i) { var v = A.V[k]; if (!v) return; var f = null; for (var j = 0; j < v.length; j++) if (v[j] !== null) { f = v[j]; break; } if (f === null) return;
      var s = v.map(function (x) { return x === null ? null : isR ? (x - f) * 100 : (x / f - 1) * 100; }), raw = CH.D[CH.rg + "|" + k];
      rows.push({ k: k, n: chName(k) + (CH.fb[CH.rg + "|" + k] && CH_FB[k] ? " (contrat à terme)" : ""), col: CH_PAL[i % CH_PAL.length], v: s, last: raw && typeof raw.v === "number" ? raw.v : v[v.length - 1], chg: s[s.length - 1], dec: chDec(k) }); });
    return { rows: rows, X: A.X, unit: isR ? " pb" : " %" };
  }
  function chHtml() {
    var cat = chCat();
    return '<div class="chwrap"><aside class="chside"><div class="chcats">' + CH_CATS.map(function (c) { return '<button type="button" data-chcat="' + c[0] + '" aria-pressed="' + (c[0] === CH.cat) + '">' + c[1] + '<small class="num">' + (c[0] === "ccy" ? 8 : c[2].length) + "</small></button>"; }).join("") + '</div><ul class="chlist" id="chList"></ul></aside>' +
      '<section class="chmain"><div class="chtop"><h2 class="ovp-h">' + esc(cat[1]) + '</h2><div class="seg" role="group" aria-label="Période">' + CH_RG.map(function (r) { return '<button type="button" data-chrg="' + r[0] + '" aria-pressed="' + (r[0] === CH.rg) + '">' + r[1] + "</button>"; }).join("") + '</div></div>' +
      '<div id="chTiles"></div><p class="hint" id="chHint"></p><div id="chChart" class="chchart"></div></section></div>';
  }
  function chDraw() {
    var box = $("chChart"), list = $("chList"); if (!box || !list) return;
    chFill(chCat()[2]); var S = chSeries(), isR = CH.cat === "rates", nfb = chCat()[2].filter(function (k) { return CH.fb[CH.rg + "|" + k]; }).length;
    if ($("chTiles")) $("chTiles").innerHTML = chTiles(S);
    $("chHint").textContent = (CH.cat === "ccy" ? "Chaque devise contre la moyenne des 7 autres, " : isR ? "Variation des taux en points de base (1 pb = 0,01 point), " : "Variation en % ") + "depuis le premier point de la période · " + (CH_RG.filter(function (r) { return r[0] === CH.rg; })[0] || [])[1] + (CH.err ? " · " + CH.err : "") + (nfb ? " · clôtures quotidiennes du robot (" + nfb + " marché" + (nfb > 1 ? "s" : "") + ")" : CH.err && !CH_FBN[CH.rg] ? " · choisissez 1 mois ou plus pour voir les clôtures du robot" : "") + " · touchez une ligne de la liste pour la masquer ou l'afficher.";
    var rows = S.rows.slice().sort(function (a, b) { return (b.chg || 0) - (a.chg || 0); });
    list.innerHTML = rows.length ? rows.map(function (r) { var off = CH.off[CH.cat + "|" + r.k]; return '<li><button type="button" data-chk="' + esc(r.k) + '" class="' + (off ? "off" : "") + '"><i style="background:' + r.col + '"></i><span class="chn">' + esc(r.n) + '</span><span class="num chv">' + (CH.cat === "ccy" ? "" : fmtN(r.last, r.dec === undefined ? 2 : r.dec)) + '</span><b class="num ' + (r.chg > 0 ? "up" : r.chg < 0 ? "down" : "") + '">' + (r.chg === null || r.chg === undefined ? "–" : (r.chg > 0 ? "+" : "") + fmtN(r.chg, isR ? 1 : 2) + (isR ? " pb" : " %")) + "</b>" + chRgBar(r.v) + "</button></li>"; }).join("") : '<li class="chnone">' + (CH.busy ? "Chargement des cours…" : "Cours indisponibles pour le moment.") + "</li>";
    var vis = rows.filter(function (r) { return !CH.off[CH.cat + "|" + r.k]; });
    if (!vis.length || !S.X.length) { box.innerHTML = '<p class="hint">' + (CH.busy ? "Chargement des cours…" : "Choisissez au moins une ligne.") + "</p>"; return; }
    var iso = S.X.map(function (t) { return new Date(t * 1000).toISOString(); }), daily = CH.rg === "3mo" || CH.rg === "1y";
    anaChart(box, vis.map(function (r) { return { label: CH.cat === "ccy" ? r.k : r.n, color: r.col, width: 1.6, pts: iso.map(function (d, i) { return [daily ? d.slice(0, 10) : d, r.v[i]]; }) }; }), { h: 420, dec: isR ? 1 : 2, unit: isR ? " pb" : " %", tags: true, price: true, hourly: !daily });
  }
  function chRender() { var box = $("chx"); if (!box) return; box.innerHTML = chHtml(); chDraw(); chLoad(false); }
  setInterval(function () { if (curBr === "charts" && !document.hidden && (CH.rg === "1d" || CH.rg === "5d")) chLoad(true); }, 9e4);
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-chcat],[data-chrg],[data-chk]"); if (!t) return; e.preventDefault();
    if (t.dataset.chcat) { CH.cat = t.dataset.chcat; chSave(); chRender(); return; }
    if (t.dataset.chrg) { CH.rg = t.dataset.chrg; chSave(); Array.prototype.forEach.call(document.querySelectorAll("[data-chrg]"), function (b) { b.setAttribute("aria-pressed", String(b.dataset.chrg === CH.rg)); }); chDraw(); chLoad(false); return; }
    if (t.dataset.chk) { var k = CH.cat + "|" + t.dataset.chk; if (CH.off[k]) delete CH.off[k]; else CH.off[k] = 1; chSave(); chDraw(); }
  });
  /* ---------- Refonte « Trade Sider », étape 3 (19 déc. 2026) : page « Recherche des banques » ----------
     Comme la page Bank Research de Trade Sider : notes et prévisions des banques à gauche, globe en pointillés avec le siège de
     chaque banque citée au centre, liste des banques à droite. Rassemble ce que le robot relève déjà : notes publiques des banques
     (analyses), articles d'ING THINK, prévisions chiffrées relevées dans la presse (consensus_auto) et phrases des avant-premières
     d'investingLive qui citent une banque (bankcalls). Rien n'est ajouté ni recalculé. */
  var RB_HQ = { "Goldman Sachs": [-74.01, 40.71, "New York"], "JPMorgan": [-74.0, 40.75, "New York"], "Morgan Stanley": [-73.98, 40.76, "New York"], "Citi": [-74.01, 40.72, "New York"], "Bank of America": [-80.84, 35.23, "Charlotte"],
    "BlackRock": [-73.98, 40.74, "New York"], "Wells Fargo": [-122.4, 37.79, "San Francisco"], "Jefferies": [-73.97, 40.76, "New York"], "UBS": [8.54, 47.37, "Zurich"], "BRI": [7.59, 47.56, "Bâle"],
    "ING": [4.9, 52.37, "Amsterdam"], "ABN Amro": [4.88, 52.34, "Amsterdam"], "Rabobank": [5.12, 52.09, "Utrecht"], "Saxo": [12.57, 55.68, "Copenhague"], "Danske Bank": [12.59, 55.68, "Copenhague"],
    "HSBC": [-0.02, 51.5, "Londres"], "Barclays": [-0.02, 51.51, "Londres"], "Standard Chartered": [-0.09, 51.52, "Londres"], "Lloyds": [-0.09, 51.51, "Londres"], "NatWest": [-3.19, 55.95, "Édimbourg"],
    "Deutsche Bank": [8.67, 50.11, "Francfort"], "Commerzbank": [8.68, 50.11, "Francfort"], "BNP Paribas": [2.33, 48.87, "Paris"], "Société Générale": [2.24, 48.89, "Paris"], "Natixis": [2.37, 48.83, "Paris"], "Crédit Agricole": [2.32, 48.82, "Montrouge"],
    "MUFG": [139.76, 35.68, "Tokyo"], "Mizuho": [139.77, 35.69, "Tokyo"], "Nomura": [139.77, 35.68, "Tokyo"], "SMBC": [139.75, 35.68, "Tokyo"], "Daiwa": [139.77, 35.68, "Tokyo"],
    "Westpac": [151.21, -33.87, "Sydney"], "Commonwealth Bank": [151.21, -33.88, "Sydney"], "Macquarie": [151.2, -33.86, "Sydney"], "NAB": [144.96, -37.81, "Melbourne"], "ANZ": [144.95, -37.82, "Melbourne"],
    "RBC": [-79.38, 43.65, "Toronto"], "TD Securities": [-79.38, 43.65, "Toronto"], "BMO": [-79.38, 43.65, "Toronto"], "Scotiabank": [-79.38, 43.65, "Toronto"], "CIBC": [-79.38, 43.65, "Toronto"], "National Bank of Canada": [-73.57, 45.5, "Montréal"], "Desjardins": [-71.18, 46.81, "Lévis"],
    "ASB": [174.76, -36.85, "Auckland"], "BNZ": [174.78, -41.29, "Wellington"], "Kiwibank": [174.78, -41.29, "Wellington"], "Nordea": [24.94, 60.17, "Helsinki"], "SEB": [18.07, 59.33, "Stockholm"], "Handelsbanken": [18.07, 59.33, "Stockholm"],
    "UniCredit": [9.19, 45.46, "Milan"], "Intesa Sanpaolo": [7.69, 45.07, "Turin"], "BBVA": [-3.69, 40.47, "Madrid"], "Santander": [-3.7, 40.42, "Madrid"], "DBS": [103.85, 1.28, "Singapour"], "OCBC": [103.85, 1.29, "Singapour"] };
  var RB_ALIAS = { "Goldman": "Goldman Sachs", "JP Morgan": "JPMorgan", "J.P. Morgan": "JPMorgan", "BofA": "Bank of America", "ING THINK": "ING" };
  var RB = { f: "", k: "all", rot: [-10, -30], zoom: 1, drag: null, raf: 0, auto: true };
  function rbBank(n) { n = String(n || "").trim(); return RB_ALIAS[n] || n; }
  function rbItems() {
    var out = [], add = function (b, t, l, d, kind, extra) { b = rbBank(b); if (!b || !RB_HQ[b] || !t || !l) return; out.push({ b: b, t: t, l: l, d: String(d || "").slice(0, 10), kind: kind, x: extra || "" }); };
    ((AUTO && AUTO.analyses) || []).forEach(function (a) { add(a.bank || a.src, a.t, a.l, a.ts || a.d, "Note", a.x); });
    ((AUTO && AUTO.articles) || []).forEach(function (a) { if (a.src === "ING THINK") add("ING", a.t, a.l, a.ts || a.d, "Note", a.x); });
    ((AUTO && AUTO.consensus_auto) || []).forEach(function (c) { add(c.bank, String(c.t || "").replace(/ - [^-]+$/, ""), c.l, c.d, "Prévision", typeof c.v === "number" ? (c.asset === "gold" ? "Or : " + fmtN(c.v, 0) + " $" : (c.asset || "").toUpperCase() + " : " + fmtN(c.v, c.v < 10 ? 4 : 2)) : ""); });
    ((AUTO && AUTO.bankcalls) || []).forEach(function (x) { (x.rows || []).forEach(function (r) { (r.b || []).forEach(function (b) { add(b, r.s, x.l, x.ts || x.d, "Citation", x.t); }); }); });
    var seen = {}; out = out.filter(function (x) { var k = x.b + "|" + x.t; if (seen[k]) return false; seen[k] = 1; return true; });
    return out.sort(function (a, b) { return a.d < b.d ? 1 : a.d > b.d ? -1 : 0; });
  }
  function rbHtml() {
    var I = rbItems(), byB = {}; I.forEach(function (x) { (byB[x.b] = byB[x.b] || []).push(x); });
    var banks = Object.keys(byB).sort(function (a, b) { return byB[b].length - byB[a].length || (a < b ? -1 : 1); });
    var L = I.filter(function (x) { return (!RB.f || x.b === RB.f) && (RB.k === "all" || x.kind === RB.k); }).slice(0, 80);
    var tabs = [["all", "Tout"], ["Note", "Notes"], ["Prévision", "Prévisions"], ["Citation", "Citations"]];
    var left = '<section class="ovp-p rb-l"><h2 class="ovp-h">Recherche des banques</h2><div class="seg" role="group" aria-label="Type">' + tabs.map(function (t) { return '<button type="button" data-rbk="' + t[0] + '" aria-pressed="' + (RB.k === t[0]) + '">' + t[1] + "</button>"; }).join("") + "</div>" +
      (RB.f ? '<p class="hint">Filtre : <b>' + esc(RB.f) + '</b> · <button type="button" class="gxlink" data-rbb="">tout afficher</button></p>' : "") +
      '<ul class="rblist">' + (L.length ? L.map(function (x) { return '<li><a href="' + esc(x.l) + '" data-nwl="' + esc(x.l) + '"><span class="rbtag rb-' + (x.kind === "Note" ? "n" : x.kind === "Prévision" ? "p" : "c") + '">' + x.kind + '</span><b class="rbbk">' + esc(x.b) + '</b><span class="rbt">' + esc(x.t) + "</span>" + (x.x && x.kind !== "Note" ? '<small class="rbx">' + esc(x.x) + "</small>" : "") + '<small class="num rbd">' + (x.d ? shortD(x.d) : "") + "</small></a></li>"; }).join("") : '<li class="chnone">Rien pour ce choix.</li>') + "</ul></section>";
    var mid = '<section class="ovp-p rb-g"><h2 class="ovp-h">Sièges des banques citées</h2><div class="rbgw"><canvas id="rbGlobe" aria-label="Globe des banques"></canvas></div><p class="hint">Point doré = banque avec au moins une note, prévision ou citation relevée. Touchez un point ou une banque pour filtrer. Faites glisser pour tourner le globe.</p></section>';
    var right = '<section class="ovp-p rb-r"><h2 class="ovp-h">Banques · ' + banks.length + '</h2><ul class="rbbanks">' + banks.map(function (b) { var h = RB_HQ[b]; return '<li><button type="button" data-rbb="' + esc(b) + '" aria-pressed="' + (RB.f === b) + '"><span>' + esc(b) + "</span><small>" + esc(h[2]) + '</small><b class="num">' + byB[b].length + "</b></button></li>"; }).join("") + "</ul></section>";
    return '<div class="rbwrap">' + left + mid + right + "</div>";
  }
  function rbDraw() {
    var cv = $("rbGlobe"); if (!cv || !GLB.land || !window.d3) return;
    var d3 = window.d3, dpr = Math.min(2, window.devicePixelRatio || 1), W = cv.clientWidth || 420, H = Math.min(W, 520);
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.height = H + "px"; }
    var ctx = cv.getContext("2d"); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    var R = Math.min(W, H) / 2 - 8, pr = d3.geoOrthographic().scale(R * RB.zoom).translate([W / 2, H / 2]).rotate(RB.rot).clipAngle(90), path = d3.geoPath(pr, ctx), ctr = [-RB.rot[0], -RB.rot[1]];
    var g = ctx.createRadialGradient(W / 2, H / 2, R * 0.2, W / 2, H / 2, R * 1.05); g.addColorStop(0, "rgba(242,176,30,.10)"); g.addColorStop(1, "rgba(242,176,30,0)");
    ctx.beginPath(); path({ type: "Sphere" }); ctx.fillStyle = "#07070a"; ctx.fill(); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = "rgba(242,176,30,.35)"; ctx.lineWidth = 1; ctx.stroke();
    ctx.save(); ctx.beginPath(); path(GLB.land); ctx.clip(); ctx.fillStyle = "rgba(242,176,30,.55)";
    for (var y = 0; y < H; y += 5) for (var x = (y / 5) % 2 ? 2.5 : 0; x < W; x += 5) ctx.fillRect(x, y, 1.4, 1.4);
    ctx.restore();
    var I = rbItems(), cnt = {}; I.forEach(function (x) { cnt[x.b] = (cnt[x.b] || 0) + 1; }); RB.pts = [];
    var cities = {}; Object.keys(cnt).forEach(function (b) { var h = RB_HQ[b]; (cities[h[2]] = cities[h[2]] || { ll: [h[0], h[1]], b: [], n: 0 }).b.push(b); cities[h[2]].n += cnt[b]; });
    var lab = []; /* étiquettes sans chevauchement : la ville la plus citée d'abord, la banque choisie toujours */
    Object.keys(cities).sort(function (a, b) { var fa = RB.f && cities[a].b.indexOf(RB.f) >= 0, fb = RB.f && cities[b].b.indexOf(RB.f) >= 0; return (fb - fa) || cities[b].n - cities[a].n; }).forEach(function (c) { var o = cities[c]; if (d3.geoDistance(o.ll, ctr) > Math.PI / 2 - 0.03) return; var p = pr(o.ll); if (!p) return;
      var on = RB.f && o.b.indexOf(RB.f) >= 0, r = Math.min(9, 3 + Math.sqrt(o.n) * 1.4);
      ctx.beginPath(); ctx.arc(p[0], p[1], r + 5, 0, 7); ctx.fillStyle = on ? "rgba(242,176,30,.35)" : "rgba(242,176,30,.15)"; ctx.fill();
      ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 7); ctx.fillStyle = on ? "#ffd166" : "#f2b01e"; ctx.fill();
      ctx.font = "600 10px 'IBM Plex Mono', monospace"; var tx = c + " · " + o.b.slice(0, 2).join(", ") + (o.b.length > 2 ? "…" : ""), tw = ctx.measureText(tx).width, bx = [p[0] + r + 3, p[1] - 8, tw + 8, 15];
      if (!lab.some(function (q) { return bx[0] < q[0] + q[2] && q[0] < bx[0] + bx[2] && bx[1] < q[1] + q[3] && q[1] < bx[1] + bx[3]; })) { lab.push(bx); ctx.fillStyle = "rgba(8,7,6,.82)"; ctx.fillRect(bx[0], bx[1], bx[2], bx[3]); ctx.fillStyle = on ? "#ffd166" : "#f6f1e6"; ctx.fillText(tx, bx[0] + 4, p[1] + 3); }
      RB.pts.push({ x: p[0], y: p[1], r: r + 6, b: o.b });
    });
  }
  function rbLoop() {
    cancelAnimationFrame(RB.raf); var last = 0;
    var step = function (ts) { var cv = $("rbGlobe"); if (!cv || !cv.isConnected || curBr !== "recherche") return;
      if (!ts || ts - last > 50) { last = ts || 0; if (RB.auto && !RB.drag && !document.hidden) RB.rot[0] += 0.25; rbDraw(); }
      RB.raf = requestAnimationFrame(step); };
    step();
  }
  function rbBind() {
    var cv = $("rbGlobe"); if (!cv || cv.__rb) return; cv.__rb = 1;
    cv.addEventListener("pointerdown", function (e) { RB.drag = { x: e.clientX, y: e.clientY, r: RB.rot.slice(), m: 0 }; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener("pointermove", function (e) { if (!RB.drag) return; var dx = e.clientX - RB.drag.x, dy = e.clientY - RB.drag.y; RB.drag.m = Math.max(RB.drag.m, Math.abs(dx) + Math.abs(dy)); RB.rot = [RB.drag.r[0] + dx * 0.35, Math.max(-80, Math.min(80, RB.drag.r[1] - dy * 0.35))]; rbDraw(); });
    cv.addEventListener("pointerup", function (e) {
      var d = RB.drag; RB.drag = null; if (!d || d.m > 6) { RB.auto = false; return; }
      var b = cv.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, hit = (RB.pts || []).filter(function (p) { return Math.hypot(p.x - x, p.y - y) <= p.r; })[0];
      if (hit) { RB.f = hit.b[0]; rbRender(); }
    });
  }
  function rbRender() {
    var box = $("rbx"); if (!box) return;
    if (!AUTO) { box.innerHTML = '<p class="hint">Données du robot en attente.</p>'; return; }
    box.innerHTML = rbHtml();
    if (RB.f && RB_HQ[RB.f]) { RB.rot = [-RB_HQ[RB.f][0], -RB_HQ[RB.f][1] * 0.6]; RB.auto = false; }
    gxGlobeLib().then(function () { rbBind(); rbLoop(); }).catch(function () { var w = document.querySelector(".rbgw"); if (w) w.innerHTML = '<p class="hint">Le globe n\'a pas pu être chargé (fond de carte injoignable).</p>'; });
  }
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-rbb],[data-rbk]"); if (!t) return; e.preventDefault();
    if (t.dataset.rbk) RB.k = t.dataset.rbk; else { RB.f = RB.f === t.dataset.rbb ? "" : t.dataset.rbb; if (!RB.f) RB.auto = true; }
    rbRender();
  });
  /* ---------- Refonte « Trade Sider », étape 3 (19 déc. 2026) : page « Heatmaps » (fondamentale et technique) ----------
     Fondamentale : les 8 devises en lignes, les indicateurs en colonnes. Chaque case = dernier chiffre publié ; sa couleur dit si
     ce chiffre soutient la devise (vert) ou la pèse (rouge), selon sa place dans l'historique relevé (rang 0-100 %) et le sens
     favorable de l'indicateur. Score = moyenne des cases. Technique : chaque marché sur 1 h, 4 h, 1 jour : position contre les
     moyennes 20 et 50, MACD, RSI. Tout est calculé ici sur les séries déjà relevées : aucun chiffre ajouté. */
  var HM = { tab: "fond" };
  try { var hms = JSON.parse(localStorage.getItem("mf-hm") || "{}"); if (hms.tab) HM.tab = hms.tab; } catch (e) { /* facultatif */ }
  var HM_COLS = [["rate", "Taux"], ["cpi", "Inflation"], ["core", "Sous-jac."], ["gdpy", "PIB a/a"], ["gdpq", "PIB t/t"], ["unemp", "Chômage"], ["pmim", "PMI / ISM", "ismm"], ["retail", "Ventes"], ["trade", "Balance"], ["conf", "Confiance"], ["wage", "Salaires"]];
  function hmCol(v) { if (v === null || v === undefined || isNaN(v)) return "transparent"; var a = Math.min(1, Math.abs(v)); return v > 0 ? "rgba(63,191,134," + (0.12 + a * 0.55).toFixed(2) + ")" : "rgba(229,88,108," + (0.12 + a * 0.55).toFixed(2) + ")"; }
  function hmFond() {
    var rows = IND_C.map(function (c) {
      var cells = HM_COLS.map(function (col) {
        var S = null; try { S = mcxSer(col[0], c) || (col[2] ? mcxSer(col[2], c) : null); } catch (e) { S = null; }
        if (!S || S.rows.length < 2) return { s: null };
        var R = S.rows, l = R[R.length - 1], vals = R.map(function (e) { return e.a; }).filter(function (v) { return typeof v === "number"; });
        var rk = vals.filter(function (v) { return v <= l.a; }).length / vals.length, dir = col[0] === "rate" ? 1 : mpDir(S.k), p = R[R.length - 2];
        /* taux : place dans l'historique + sens du dernier mouvement ; autres : place dans l'historique selon le sens favorable */
        var sc = col[0] === "rate" ? Math.max(-1, Math.min(1, (rk - 0.5) * 2 * 0.5 + (l.a > p.a ? 0.5 : l.a < p.a ? -0.5 : 0))) : dir ? (rk - 0.5) * 2 * dir : 0;
        return { s: sc, v: mcxNum(S, l.a).replace(/ %$/, " %"), d: l.d, k: S.k, l: S.l, fresh: mcxFresh(S).st };
      });
      var ok = cells.filter(function (x) { return x.s !== null; }), tot = ok.length ? ok.reduce(function (a, x) { return a + x.s; }, 0) / ok.length : null;
      return { c: c, cells: cells, tot: tot, n: ok.length };
    }).sort(function (a, b) { return (b.tot || -9) - (a.tot || -9); });
    return '<div class="tbl hmtbl"><table class="hm"><thead><tr><th>Devise</th><th class="c">Score</th>' + HM_COLS.map(function (c) { return '<th class="c">' + c[1] + "</th>"; }).join("") + "</tr></thead><tbody>" +
      rows.map(function (r, i) { return '<tr><td class="hmc"><span class="num hmrk">' + (i + 1) + "</span>" + calFlag(r.c) + " <b>" + r.c + '</b></td><td class="c num hmtot" style="background:' + hmCol(r.tot) + '">' + (r.tot === null ? "–" : (r.tot > 0 ? "+" : "") + fmtN(r.tot * 100, 0)) + "</td>" +
        r.cells.map(function (x) { return x.s === null ? '<td class="c hmna">–</td>' : '<td class="c num hmcell" style="background:' + hmCol(x.s) + '" title="' + esc(x.l) + " · " + mcxDate(x.d) + '">' + esc(x.v) + "</td>"; }).join("") + "</tr>"; }).join("") +
      '</tbody></table></div><p class="hint">Vert = le dernier chiffre soutient la devise (haut dans son historique pour un indicateur où « plus haut » aide la devise, bas pour le chômage) ; rouge = il la pèse ; plus la couleur est franche, plus le chiffre est extrême. Taux : niveau dans l\'historique et sens de la dernière décision. Score = moyenne des cases, de −100 à +100. Survolez une case pour le nom exact et la date. Ce n\'est pas un signal de trading.</p>';
  }
  var HM_MK = TA_PAIRS.slice(0, 7).concat(["XAUUSD", "DXY", "NAS100", "SPX500"]).concat(TA_PAIRS.slice(7));
  function hmTech() {
    var TF = [["H1", "1 heure"], ["H4", "4 heures"], ["D", "1 jour"]];
    var rows = HM_MK.map(function (m) {
      var cells = TF.map(function (tf) {
        var R = null; try { R = taCalc(m, tf[0]); } catch (e) { R = null; } if (!R) return null;
        var n = R.v.length - 1, px = R.v[n], a20 = R.ma20[n], a50 = R.ma50[n], rsi = R.rsi[n], mh = R.macd && R.macd.m ? R.macd.m[n] : null; /* ligne MACD (moyenne 12 − moyenne 26) */
        var s = 0, k = 0; if (a20 !== null && a20 !== undefined) { s += px > a20 ? 1 : -1; k++; } if (a20 && a50) { s += a20 > a50 ? 1 : -1; k++; } if (mh !== null && mh !== undefined) { s += mh > 0 ? 1 : -1; k++; }
        return { s: k ? s / k : null, rsi: rsi };
      });
      return { m: m, cells: cells };
    }).filter(function (r) { return r.cells.some(Boolean); });
    var lab = function (s) { return s === null ? "–" : s >= 0.99 ? "▲▲ haussier" : s > 0 ? "▲ plutôt haussier" : s <= -0.99 ? "▼▼ baissier" : s < 0 ? "▼ plutôt baissier" : "= neutre"; };
    return '<div class="tbl hmtbl"><table class="hm"><thead><tr><th>Marché</th>' + TF.map(function (t) { return '<th class="c">' + t[1] + "</th>"; }).join("") + "</tr></thead><tbody>" +
      rows.map(function (r) { return "<tr><td class=\"hmc\"><b>" + esc(TA_OTHER[r.m] ? TA_OTHER[r.m][2] : r.m.slice(0, 3) + "/" + r.m.slice(3)) + "</b></td>" + r.cells.map(function (x) { return !x || x.s === null ? '<td class="c hmna">–</td>' : '<td class="c hmcell" style="background:' + hmCol(x.s) + '"><span>' + lab(x.s) + '</span><small class="num">RSI ' + (x.rsi === null || x.rsi === undefined ? "–" : Math.round(x.rsi)) + (x.rsi >= 70 ? " · suracheté" : x.rsi <= 30 && x.rsi !== null ? " · survendu" : "") + "</small></td>"; }).join("") + "</tr>"; }).join("") +
      '</tbody></table></div><p class="hint">Pour chaque unité de temps : cours au-dessus de sa moyenne 20, moyenne 20 au-dessus de la 50, MACD positif ; 3 sur 3 = haussier, 0 sur 3 = baissier. RSI au-dessus de 70 = suracheté, sous 30 = survendu. Bougies Yahoo relevées par le robot (paires croisées recalculées) : en différé, pas en temps réel. Ce n\'est pas un signal de trading.</p>';
  }
  function hmRender() {
    var box = $("hmx"); if (!box) return;
    if (!AUTO) { box.innerHTML = '<p class="hint">Données du robot en attente.</p>'; return; }
    var body = ""; try { body = HM.tab === "tech" ? hmTech() : hmFond(); } catch (e) { body = '<p class="hint">Tableau indisponible (' + esc(e && e.message) + ").</p>"; }
    box.innerHTML = '<section class="ovp-p"><div class="chtop"><h2 class="ovp-h">' + (HM.tab === "tech" ? "Heatmap technique" : "Heatmap fondamentale") + '</h2><div class="seg" role="group" aria-label="Heatmap"><button type="button" data-hmt="fond" aria-pressed="' + (HM.tab === "fond") + '">Fondamentale</button><button type="button" data-hmt="tech" aria-pressed="' + (HM.tab === "tech") + '">Technique</button></div></div>' + body + "</section>";
  }
  document.addEventListener("click", function (e) { var t = e.target.closest && e.target.closest("[data-hmt]"); if (!t) return; e.preventDefault(); HM.tab = t.dataset.hmt; try { localStorage.setItem("mf-hm", JSON.stringify(HM)); } catch (x) { /* facultatif */ } if (HM.tab === "tech") loadTa(); hmRender(); });
  /* ---------- Refonte « Trade Sider », étape 3 (19 déc. 2026) : page « Alfred » (analyste IA) ----------
     Comme l'écran Alfred de Trade Sider : anneau doré avec le nom de l'agent, lignes de démarrage qui s'affichent une à une, barre
     de progression, puis la discussion. Les lignes sont de VRAIS contrôles (âge des données du robot, sources à jour, calendrier,
     cours en direct, relais de l'agent, dernier débriefing IA), jamais un décor. La discussion est celle de l'agent existant
     (#iaAgent, relais Cloudflare, code d'accès gardé sur l'appareil) : déplacée ici, remise dans le Briefing du matin ensuite. */
  var AL = { at: 0, mark: null };
  var AL_Q = ["Pourquoi l'or bouge aujourd'hui ?", "Résume ce qu'attendent les banques centrales", "Que dois-je surveiller cette semaine ?", "Quelle devise est la plus forte en ce moment, et pourquoi ?", "Quels chiffres sortent aujourd'hui et lesquels comptent ?"];
  function alName() { var n = typeof agName === "function" ? agName() : "Agent IA"; return n === "Agent IA" ? "Alfred" : n; }
  function alChecks() {
    var L = [], age = AUTO && AUTO.generated ? Math.round((Date.now() - Date.parse(AUTO.generated)) / 6e4) : null;
    L.push(["Données du robot", age === null ? "en attente" : "relevées il y a " + age + " min", age !== null && age < 45]);
    try { var tl = srcTally(); L.push(["Sources contrôlées", tl.ok + " / " + tl.tot + " à jour", tl.ok / Math.max(1, tl.tot) > 0.9]); } catch (e) { L.push(["Sources contrôlées", "en attente", false]); }
    var E = (AUTO && AUTO.calendar && AUTO.calendar.events) || []; L.push(["Calendrier économique", E.length + " annonces chargées", E.length > 0]);
    var lq = typeof LIVE !== "undefined" && LIVE && LIVE.at ? Math.round((Date.now() - LIVE.at) / 1e3) : null, wk = typeof fxWeekend === "function" && fxWeekend();
    L.push(["Cours en direct", lq === null ? (wk ? "marchés fermés (week-end)" : "en attente") : wk ? "marchés fermés (week-end)" : "relus il y a " + lq + " s", lq !== null && lq < 180 && !wk ? true : wk ? null : false]);
    L.push(["Relais de l'analyste", IAG.url ? "en ligne" : "désactivé", !!IAG.url]);
    var ia = typeof IAD !== "undefined" && IAD && IAD.generated; L.push(["Dernier débriefing IA", ia ? iaWhen(ia) : "en attente", !!ia]);
    return L;
  }
  function alHtml(boot) {
    var nm = alName();
    return '<section class="ovp-p alwrap"><div class="alstage' + (boot ? " boot" : " done") + '" id="alStage"><div class="alring"><i></i><i></i><b>' + esc(nm.toUpperCase()) + '</b></div>' +
      '<ul class="alboot" id="alBoot">' + alChecks().map(function (c, i) { return '<li style="--i:' + i + '"><span>' + esc(c[0]) + '</span><span class="aldots"></span><span class="alv">' + esc(c[1]) + '</span><b class="' + (c[2] === true ? "ok" : c[2] === null ? "nt" : "ko") + '">' + (c[2] === true ? "OK" : c[2] === null ? "—" : "!") + "</b></li>"; }).join("") + '</ul><div class="albar"><i></i></div></div>' +
      '<div class="alchat" id="alChat"><div class="alsug">' + AL_Q.map(function (q) { return '<button type="button" class="chip" data-alq="' + esc(q) + '">' + esc(q) + "</button>"; }).join("") + '</div><div id="alSlot"></div>' +
      '<p class="hint">' + esc(nm) + " répond à partir des données du terminal (robot, calendrier, banques centrales, actualités), sans inventer de chiffre. Analyse indicative, pas un conseil financier. Le nom se change avec le crayon ✎.</p></div></section>";
  }
  /* met à jour les lignes de contrôle sans relancer l'animation (données du robot arrivées, débriefing lu…) */
  function alRefresh() {
    var ul = $("alBoot"); if (!ul) return;
    alChecks().forEach(function (c, i) { var li = ul.children[i]; if (!li) return; li.querySelector(".alv").textContent = c[1]; var bb = li.querySelector("b"); bb.className = c[2] === true ? "ok" : c[2] === null ? "nt" : "ko"; bb.textContent = c[2] === true ? "OK" : c[2] === null ? "—" : "!"; });
  }
  function alRender() {
    var box = $("alx"); if (!box) return;
    if ($("alStage") && $("alSlot") && $("alSlot").querySelector("#iaAgent")) { alRefresh(); return; }
    var boot = Date.now() - AL.at > 10 * 6e4; AL.at = Date.now();
    box.innerHTML = alHtml(boot);
    var ag = $("iaAgent"), slot = $("alSlot");
    if (ag && slot) { if (!AL.mark && ag.parentNode) { AL.mark = document.createComment("iaAgent"); ag.parentNode.insertBefore(AL.mark, ag); } slot.appendChild(ag); }
    try { iaagLoadCfg(); iaagReady(); } catch (e) { /* relais non configuré */ }
    /* le débriefing IA n'est chargé qu'avec le Briefing du matin : on le lit ici aussi, puis on met la ligne à jour */
    if (!IAD) try { loadIA(true); var tries = 0, iv = setInterval(function () { tries++; if (IAD || tries > 20 || !$("alBoot")) { clearInterval(iv); alRefresh(); } }, 500); } catch (e) { /* facultatif */ }
    var lg = $("iaagLog"); if (lg && !lg.children.length) { var w = document.createElement("div"); w.className = "iam a alhi"; w.textContent = "Bonjour, je suis " + alName() + ". Posez-moi une question sur l'or, les devises, les indices, les banques centrales ou les chiffres du jour : je réponds avec les données du terminal. Touchez une suggestion ci-dessus pour commencer."; lg.appendChild(w); }
    if (boot) setTimeout(function () { var s = $("alStage"); if (s) { s.classList.remove("boot"); s.classList.add("done"); } }, 2600);
  }
  /* en quittant la page, la discussion retourne dans le Briefing du matin (même élément, même historique) */
  window.addEventListener("hashchange", function () {
    if (/^#\/alfred\b/.test(location.hash)) return;
    var ag = $("iaAgent"); if (ag && AL.mark && AL.mark.parentNode && ag.parentNode !== AL.mark.parentNode) AL.mark.parentNode.insertBefore(ag, AL.mark.nextSibling);
  });
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-alq]"); if (!t) return; e.preventDefault();
    var q = $("iaagQ"); if (!q) return; q.value = t.dataset.alq; if (!q.disabled) { var f = $("iaagForm"); if (f) f.requestSubmit ? f.requestSubmit() : f.dispatchEvent(new Event("submit", { cancelable: true })); } else q.focus();
  });
  /* ---------- Refonte « Trade Sider », étape 3 (19 déc. 2026) : page « Heures des marchés » ----------
     Comme l'écran Market Hours de Trade Sider : horloge de Kinshasa, frise de la journée (heure de Kinshasa) avec les 4 séances
     du forex et les grandes bourses, chevauchements, compte à rebours avant chaque ouverture / fermeture, jours fériés à venir,
     et l'agitation moyenne de l'or et de l'euro heure par heure (calculée sur les bougies d'une heure relevées par le robot).
     Horaires officiels en heure locale de chaque place : changements d'heure d'été gérés par le navigateur (Intl). */
  var HR_M = [
    ["fx", "Forex · Sydney", "Australia/Sydney", 420, 960],
    ["fx", "Forex · Tokyo", "Asia/Tokyo", 540, 1080],
    ["fx", "Forex · Londres", "Europe/London", 480, 1020],
    ["fx", "Forex · New York", "America/New_York", 480, 1020],
    ["bx", "Bourse de Sydney (ASX)", "Australia/Sydney", 600, 960],
    ["bx", "Bourse de Tokyo (TSE)", "Asia/Tokyo", 540, 930, [690, 750]],
    ["bx", "Bourse de Francfort (Xetra)", "Europe/Berlin", 540, 1050],
    ["bx", "Bourse de Londres (LSE)", "Europe/London", 480, 990],
    ["bx", "Bourse de New York (NYSE)", "America/New_York", 570, 960, null, "USD"],
    ["cme", "Or et indices · CME Globex", "America/Chicago", 1020, 960]
  ];
  var HR_F = {};
  function hrLoc(tz, t) {
    var f = HR_F[tz] || (HR_F[tz] = new Intl.DateTimeFormat("en-GB", { timeZone: tz, hourCycle: "h23", weekday: "short", hour: "2-digit", minute: "2-digit", year: "numeric", month: "2-digit", day: "2-digit" }));
    var o = {}; f.formatToParts(new Date(t)).forEach(function (x) { o[x.type] = x.value; });
    return { wd: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(o.weekday), mn: parseInt(o.hour, 10) * 60 + parseInt(o.minute, 10), d: o.year + "-" + o.month + "-" + o.day };
  }
  var HR_HOL = null;
  function hrHol() { if (HR_HOL) return HR_HOL; HR_HOL = {}; var y = new Date().getUTCFullYear(); try { holidays(y).concat(holidays(y + 1)).forEach(function (h) { var m = /ferm\u00e9e? \u00e0 (\d+) h/i.exec(h.w); if (m) HR_HOL[h.c + "|" + h.d] = { c: parseInt(m[1], 10) * 60 }; else if (/ferm\u00e9/i.test(h.w)) HR_HOL[h.c + "|" + h.d] = { full: 1 }; }); } catch (e) { /* facultatif */ } return HR_HOL; }
  /* 1 = ouvert, 0 = fermé, 2 = pause de midi */
  function hrSt(m, t) {
    var p = hrLoc(m[2], t);
    if (m[0] === "cme") { /* dimanche 17 h → vendredi 16 h (Chicago), pause chaque jour de 16 h à 17 h */
      if (p.wd === 6 || (p.wd === 0 && p.mn < 1020) || (p.wd === 5 && p.mn >= 960)) return 0;
      return p.mn >= 960 && p.mn < 1020 ? 2 : 1;
    }
    if (p.wd === 0 || p.wd === 6 || p.mn < m[3] || p.mn >= m[4]) return 0;
    var ho = m[6] && hrHol()[m[6] + "|" + p.d]; if (ho && (ho.full || p.mn >= ho.c)) return 0; /* jour férié ou séance courte */
    return m[5] && p.mn >= m[5][0] && p.mn < m[5][1] ? 2 : 1;
  }
  var HR_NX = { at: 0, v: [] };
  /* prochain changement d'état de chaque place : pas de 30 min alignés sur l'heure UTC (toutes les places ouvrent à l'heure ou à la demie) */
  function hrNext(now) {
    if (now - HR_NX.at < 60e3 && HR_NX.v.length) return HR_NX.v;
    var t0 = Math.floor(now / 18e5) * 18e5;
    HR_NX.v = HR_M.map(function (m) { var s = hrSt(m, now); for (var k = 1; k <= 300; k++) { var t = t0 + k * 18e5, x = hrSt(m, t); if (x !== s) return { t: t, to: x }; } return null; });
    HR_NX.at = now; return HR_NX.v;
  }
  function hrDur(ms) { var mn = Math.max(0, Math.round(ms / 6e4)), d = Math.floor(mn / 1440), h = Math.floor((mn % 1440) / 60), r = mn % 60; return (d ? d + " j " : "") + (d || h ? h + " h " : "") + (d ? "" : String(r).padStart(2, "0") + " min"); }
  function hrDay0() { var p = hrLoc(KIN, Date.now()); return Date.now() - p.mn * 6e4 - (Date.now() % 6e4); }
  /* le week-end, la frise montre la prochaine journée de cotation (sinon elle serait vide) */
  function hrShowDay() { var d0 = hrDay0(); for (var k = 0; k < 4; k++) { var t = d0 + k * 864e5; for (var i = 0; i < 48; i++) if (hrSt(HR_M[3], t + i * 18e5 + 9e5) === 1 || hrSt(HR_M[2], t + i * 18e5 + 9e5) === 1) return { d0: t, k: k }; } return { d0: d0, k: 0 }; }
  /* agitation moyenne par heure de Kinshasa : moyenne des écarts absolus d'une heure à l'autre, en % */
  function hrVol(k) {
    var x = AUTO && AUTO.intraday && AUTO.intraday[k], c = x && x.c; if (!c || c.length < 48) return null;
    var S = [], N = [], days = {};
    for (var i = 0; i < 24; i++) { S.push(0); N.push(0); }
    for (var j = 1; j < c.length; j++) {
      var t = Date.parse(c[j][0]), tp = Date.parse(c[j - 1][0]); if (t - tp !== 36e5 || !(c[j][1] > 0) || !(c[j - 1][1] > 0)) continue;
      var h = Math.floor(hrLoc(KIN, tp).mn / 60); S[h] += Math.abs(Math.log(c[j][1] / c[j - 1][1])) * 100; N[h]++; days[c[j][0].slice(0, 10)] = 1;
    }
    return { v: S.map(function (s, i) { return N[i] >= 3 ? s / N[i] : null; }), days: Object.keys(days).length, sym: x.sym || k };
  }
  function hrHtml() {
    var now = Date.now(), SD = hrShowDay(), d0 = SD.d0, nx = hrNext(now), pos = (now - d0) / 864e5 * 100, kin = hrLoc(KIN, now);
    var d = new Date(), w = d.getUTCDay(), uh = d.getUTCHours(), wk = w === 6 || (w === 5 && uh >= 22) || (w === 0 && uh < 22);
    var slots = function (m) { var out = [], cur = null; for (var i = 0; i < 48; i++) { var s = hrSt(m, d0 + i * 18e5 + 9e5); if (cur && cur.s === s) cur.n++; else { cur = { s: s, a: i, n: 1 }; out.push(cur); } } return out; };
    var bar = function (sl, cls) { return sl.filter(function (x) { return x.s; }).map(function (x) { return '<i class="' + (x.s === 2 ? "hrp" : cls) + '" style="left:' + (x.a / 48 * 100).toFixed(3) + "%;width:" + (x.n / 48 * 100).toFixed(3) + '%"></i>'; }).join(""); };
    var rows = HR_M.map(function (m, i) {
      var s = hrSt(m, now), n = nx[i], loc = hrLoc(m[2], now), hh = String(Math.floor(loc.mn / 60)).padStart(2, "0") + ":" + String(loc.mn % 60).padStart(2, "0");
      var st = s === 1 ? '<b class="hron">● ouvert</b>' : s === 2 ? '<b class="hrps">◐ pause</b>' : '<b class="hroff">○ fermé</b>';
      var cd = n ? (n.to === 1 ? "ouvre dans " : n.to === 2 ? "pause dans " : "ferme dans ") + hrDur(n.t - now) : "";
      return '<div class="hrrow' + (s === 1 ? " on" : "") + '"><div class="hrl"><span>' + esc(m[1]) + '</span><small class="num">' + hh + " sur place · " + st + "</small></div>" +
        '<div class="hrtrk' + (m[0] === "fx" ? " fx" : "") + '">' + bar(slots(m), m[0] === "fx" ? "hrfx" : m[0] === "cme" ? "hrcme" : "hrbx") + '</div><div class="hrcd num">' + cd + "</div></div>";
    });
    var lon = slots(HR_M[2]), ny = slots(HR_M[3]), ov = [];
    for (var i = 0; i < 48; i++) { var a = hrSt(HR_M[2], d0 + i * 18e5 + 9e5) === 1 && hrSt(HR_M[3], d0 + i * 18e5 + 9e5) === 1, b = hrSt(HR_M[1], d0 + i * 18e5 + 9e5) === 1 && hrSt(HR_M[2], d0 + i * 18e5 + 9e5) === 1; ov.push(a ? 2 : b ? 1 : 0); }
    var ovb = ov.map(function (v, i) { return v ? '<i class="' + (v === 2 ? "hrov2" : "hrov1") + '" style="left:' + (i / 48 * 100).toFixed(3) + "%;width:" + (100 / 48).toFixed(3) + '%"></i>' : ""; }).join("");
    var axis = ""; for (var h = 0; h <= 24; h += 3) axis += '<span style="left:' + (h / 24 * 100) + '%">' + String(h).padStart(2, "0") + "h</span>";
    var vol = function (k, lab) {
      var V = hrVol(k); if (!V) return "";
      var mx = Math.max.apply(null, V.v.filter(function (x) { return x !== null; }));
      return '<div class="hrrow hrvol"><div class="hrl"><span>' + lab + '</span><small>agitation moyenne · ' + V.days + ' jours</small></div><div class="hrtrk hrheat">' +
        V.v.map(function (x, i) { return '<i title="' + String(i).padStart(2, "0") + " h – " + String(i + 1).padStart(2, "0") + " h (Kinshasa) : " + (x === null ? "pas assez de bougies" : "± " + fmtN(x, 3) + " % en moyenne") + '" style="left:' + (i / 24 * 100).toFixed(3) + "%;width:" + (100 / 24).toFixed(3) + "%;opacity:" + (x === null ? 0.06 : (0.12 + 0.88 * x / mx).toFixed(2)) + '"></i>'; }).join("") +
        '</div><div class="hrcd num">pic ' + String(V.v.indexOf(mx)).padStart(2, "0") + " h</div></div>";
    };
    var hol = []; try { var t0 = new Date().toISOString().slice(0, 10), y = new Date().getUTCFullYear(); hol = holidays(y).concat(holidays(y + 1)).filter(function (h) { return h.d >= t0; }).sort(function (a, b) { return a.d < b.d ? -1 : 1; }).slice(0, 8); } catch (e) { hol = []; }
    var fxNext = wk ? "Le forex rouvre dimanche soir vers 23:00 (heure de Kinshasa) ; Sydney ouvre un peu avant, avec très peu d'échanges." : "Le forex ferme vendredi vers 23:00 (heure de Kinshasa ; 22:00 l'été), à la fermeture de New York.";
    return '<div class="hrgrid"><section class="ovp-p hrclock"><h2 class="ovp-h">Heure de Kinshasa</h2><div class="hrbig num">' + String(Math.floor(kin.mn / 60)).padStart(2, "0") + ":" + String(kin.mn % 60).padStart(2, "0") + "</div>" +
      '<p class="hrfx ' + (wk ? "off" : "on") + '">' + (wk ? "○ Forex fermé (week-end)" : "● Forex ouvert") + "</p><p class=\"hint\">" + fxNext + "</p>" +
      '<p class="hint">Les meilleurs moments pour l\'or et les devises : le chevauchement <b>Londres + New York</b> (en doré sur la frise), où l\'on trouve le plus d\'échanges et les grands chiffres américains (14:30 à Kinshasa).</p></section>' +
      '<section class="ovp-p hrmain"><div class="chtop"><h2 class="ovp-h">' + (SD.k ? "Prochaine journée de cotation" : "La journée en heure de Kinshasa") + '</h2><span class="hint">' + new Date(d0 + 432e5).toLocaleDateString("fr-FR", { timeZone: KIN, weekday: "long", day: "numeric", month: "long" }) + " · heure de Kinshasa</span></div>" +
      '<div class="hrtl"><div class="hrrow hrax"><div class="hrl"></div><div class="hrtrk hraxis">' + axis + '</div><div class="hrcd"></div></div>' + rows.join("") +
      '<div class="hrrow"><div class="hrl"><span>Chevauchements</span><small>Tokyo + Londres · Londres + New York</small></div><div class="hrtrk">' + ovb + '</div><div class="hrcd"></div></div>' +
      vol("gold", "Or (XAU/USD)") + vol("EURUSD", "Euro / dollar") +
      (SD.k ? "" : '<div class="hrnow" style="left:calc(var(--hrl) + (100% - var(--hrl) - var(--hrc)) * ' + (pos / 100).toFixed(4) + ')"><span class="num">' + String(Math.floor(kin.mn / 60)).padStart(2, "0") + ":" + String(kin.mn % 60).padStart(2, "0") + "</span></div>") + "</div>" +
      '<p class="hint">' + (SD.k ? "Marchés fermés aujourd'hui : la frise montre la prochaine journée de cotation. " : "") + 'Barres = heures d\'ouverture officielles de chaque place, en heure locale converties à l\'heure de Kinshasa (heure d\'été comprise) ; hachures = pause de midi ou pause quotidienne. « Agitation » = écart moyen d\'une heure à l\'autre sur les bougies d\'une heure relevées par le robot (Yahoo Finance, non officiel) : plus la case est claire, plus le marché bouge à cette heure. Fermetures de New York les jours fériés américains comprises.</p></section>' +
      '<section class="ovp-p hrhol"><h2 class="ovp-h">Jours fériés à venir</h2>' + (hol.length ? '<ul class="hrhl">' + hol.map(function (h) { return "<li>" + calFlag(h.c) + ' <b class="num">' + new Date(h.d + "T12:00:00Z").toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" }) + "</b> " + esc(h.t) + "<small>" + esc(h.w) + "</small></li>"; }).join("") + "</ul>" : '<p class="hint">Aucun jour férié calculé.</p>') +
      '<p class="hint">États-Unis : règles officielles de la Bourse de New York ; zone euro : jours de fermeture du système de paiement TARGET. Liquidité faible et écarts plus larges ces jours-là.</p></section></div>';
  }
  function hrRender() {
    var box = $("hrx"); if (!box) return;
    box.innerHTML = hrHtml();
    clearInterval(hrRender.iv); hrRender.iv = setInterval(function () { if (curBr !== "heures" || !$("hrx")) { clearInterval(hrRender.iv); return; } var y = window.scrollY; $("hrx").innerHTML = hrHtml(); if (window.scrollY !== y) window.scrollTo(0, y); }, 30e3);
  }
  /* ---------- Refonte « Trade Sider », étape 3 (19 déc. 2026) : COT, onglet « Vue d'ensemble » ----------
     Comme l'écran de positionnement de Trade Sider : les 16 marchés sur un seul tableau, par famille. Pour chacun : position
     nette des fonds, variation de la semaine, part acheteurs / vendeurs, niveau sur 3 ans (repère de la semaine d'avant),
     12 dernières semaines, position des commerciaux. Tri par colonne ; un clic sur une ligne ouvre la fiche du marché.
     Uniquement les chiffres du rapport CFTC relevé par le robot. */
  var CB = { s: "fam", d: -1 };
  var CB_FAM = [["Devises", ["EUR", "GBP", "JPY", "CHF", "AUD", "CAD", "NZD", "DXY"]], ["Matières premières", ["XAU", "XAG", "WTI"]], ["Indices, taux et crypto", ["SPX", "NAS", "DOW", "US10", "BTC"]]];
  function cbSpark(H) {
    H = (H || []).filter(function (v) { return typeof v === "number"; }); if (H.length < 2) return "";
    var mn = Math.min.apply(null, H.concat([0])), mx = Math.max.apply(null, H.concat([0])), w = 96, h = 26, rg = mx - mn || 1;
    var y = function (v) { return (h - 2 - (v - mn) / rg * (h - 4)).toFixed(1); }, pts = H.map(function (v, i) { return (i / (H.length - 1) * w).toFixed(1) + "," + y(v); }).join(" ");
    var up = H[H.length - 1] >= H[0];
    return '<svg class="cbsp" viewBox="0 0 ' + w + " " + h + '" preserveAspectRatio="none" aria-hidden="true"><line x1="0" x2="' + w + '" y1="' + y(0) + '" y2="' + y(0) + '" class="z"/><polyline points="' + pts + '" class="' + (up ? "u" : "d") + '"/><circle cx="' + w + '" cy="' + y(H[H.length - 1]) + '" r="2.2" class="' + (up ? "u" : "d") + '"/></svg>';
  }
  function cbRow(r) {
    var x = r.x, d = x.prev_net === null || x.prev_net === undefined ? null : x.net - x.prev_net, lp = x.long + x.short > 0 ? x.long / (x.long + x.short) * 100 : null;
    var ix = x.idx3y, ip = x.idx_prev, lv = cqLvl(ix), dp = d !== null && x.oi ? d / x.oi * 100 : null;
    return '<tr data-cqa="' + r.k + '" tabindex="0" title="Ouvrir la fiche : ' + esc(r.m[0]) + '"><td class="cbm"><b>' + esc(r.m[0]) + "</b><small>" + esc(r.m[3]) + "</small></td>" +
      '<td class="r num ' + (x.net >= 0 ? "up" : "down") + '">' + cqN(x.net) + "</td>" +
      '<td class="r num"><span class="' + (d > 0 ? "up" : d < 0 ? "down" : "") + '">' + cqN(d) + '</span><small class="cbsub">' + (dp === null ? "" : (dp >= 0 ? "+" : "−") + fmtN(Math.abs(dp), 1) + " % des contrats") + "</small></td>" +
      '<td><div class="cbls">' + (lp === null ? "–" : '<i class="l" style="width:' + lp.toFixed(1) + '%"></i><i class="s" style="width:' + (100 - lp).toFixed(1) + '%"></i>') + '</div><small class="cbsub num">' + (lp === null ? "" : Math.round(lp) + " % acheteurs · " + Math.round(100 - lp) + " % vendeurs") + "</small></td>" +
      '<td><div class="cbix">' + (ix === null || ix === undefined ? "" : (ip !== null && ip !== undefined ? '<i class="p" style="left:' + ip + '%"></i>' : "") + '<i class="m" style="left:' + ix + "%;background:" + lv[1] + '"></i>') + '</div><small class="cbsub"><b class="num" style="color:' + lv[1] + '">' + (ix === null || ix === undefined ? "–" : ix + "/100") + "</b> " + esc(lv[0]) + "</small></td>" +
      "<td>" + cbSpark(x.hist) + "</td>" +
      '<td class="r num ' + (x.comm_net >= 0 ? "up" : "down") + '">' + cqN(x.comm_net) + "</td></tr>";
  }
  function cbBoard() {
    var L = cqAll(); if (!L.length) return '<p class="hint">Rapport COT en attente du robot.</p>';
    var by = {}; L.forEach(function (r) { by[r.k] = r; });
    var key = function (r) { var x = r.x; return CB.s === "net" ? x.net : CB.s === "wk" ? (x.prev_net === null || x.prev_net === undefined || !x.oi ? -1e9 : (x.net - x.prev_net) / x.oi) : CB.s === "ls" ? x.long / Math.max(1, x.long + x.short) : CB.s === "ix" ? (x.idx3y === null || x.idx3y === undefined ? -1 : x.idx3y) : CB.s === "cm" ? x.comm_net : 0; };
    var th = function (k, t, c) { return '<th class="' + (c || "") + (CB.s === k ? " on" : "") + '" data-cbs="' + k + '">' + t + (CB.s === k ? (CB.d < 0 ? " ▼" : " ▲") : "") + "</th>"; };
    var head = "<thead><tr>" + th("fam", "Marché") + th("net", "Fonds : position nette", "r") + th("wk", "Cette semaine", "r") + th("ls", "Acheteurs / vendeurs") + th("ix", "Niveau sur 3 ans") + '<th>12 semaines</th>' + th("cm", "Commerciaux", "r") + "</tr></thead>";
    var body;
    if (CB.s === "fam") body = CB_FAM.map(function (f) { var R = f[1].filter(function (k) { return by[k]; }).map(function (k) { return by[k]; }); return R.length ? '<tbody><tr class="cbfam"><td colspan="7">' + f[0] + "</td></tr>" + R.map(cbRow).join("") + "</tbody>" : ""; }).join("");
    else body = "<tbody>" + L.slice().sort(function (a, b) { return (key(a) - key(b)) * CB.d; }).map(cbRow).join("") + "</tbody>";
    /* 4 repères en haut : extrêmes et plus gros mouvements de la semaine */
    var W = L.filter(function (r) { return r.x.prev_net !== null && r.x.prev_net !== undefined && r.x.oi; }), I = L.filter(function (r) { return r.x.idx3y !== null && r.x.idx3y !== undefined; });
    var pick = function (A, f, s) { return A.length ? A.slice().sort(function (a, b) { return (f(b) - f(a)) * s; })[0] : null; };
    var hi = pick(I, function (r) { return r.x.idx3y; }, 1), lo = pick(I, function (r) { return r.x.idx3y; }, -1), buy = pick(W, function (r) { return (r.x.net - r.x.prev_net) / r.x.oi; }, 1), sel = pick(W, function (r) { return (r.x.net - r.x.prev_net) / r.x.oi; }, -1);
    var kpi = function (t, r, v, c) { return r ? '<button type="button" class="cbk" data-cqa="' + r.k + '"><small>' + t + "</small><b>" + esc(r.m[0]) + '</b><span class="num ' + c + '">' + v + "</span></button>" : ""; };
    var dt = L.map(function (r) { return r.x.date; }).sort().pop();
    return '<div class="cbkp">' + kpi("Fonds les plus acheteurs (3 ans)", hi, hi && hi.x.idx3y + "/100", "up") + kpi("Fonds les plus vendeurs (3 ans)", lo, lo && lo.x.idx3y + "/100", "down") +
      kpi("Plus gros achats de la semaine", buy, buy && cqN(buy.x.net - buy.x.prev_net) + " contrats", "up") + kpi("Plus grosses ventes de la semaine", sel, sel && cqN(sel.x.net - sel.x.prev_net) + " contrats", "down") + "</div>" +
      '<div class="tbl cbtbl"><table class="cbt">' + head + body + "</table></div>" +
      '<p class="hint">Positions du mardi ' + shortD(dt) + ' (rapport CFTC). <b>Fonds</b> = spéculateurs (gérants, hedge funds) ; <b>commerciaux</b> = producteurs et banques qui se couvrent, souvent à l\'opposé. <b>Niveau sur 3 ans</b> : 0 = jamais aussi vendeurs, 100 = jamais aussi acheteurs depuis 3 ans ; le trait gris marque la semaine d\'avant. Touchez un titre de colonne pour trier, une ligne pour ouvrir la fiche du marché.</p>';
  }
  document.addEventListener("click", function (e) { var t = e.target.closest && e.target.closest("[data-cbs]"); if (!t) return; e.preventDefault(); var k = t.dataset.cbs; if (CB.s === k) CB.d = -CB.d; else { CB.s = k; CB.d = -1; } cqRender(); });
  document.addEventListener("keydown", function (e) { if (e.key !== "Enter") return; var t = e.target.closest && e.target.closest("tr[data-cqa]"); if (t) t.click(); });
  /* ---------- Refonte « Trade Sider », étape 3 (19 déc. 2026) : Particuliers, onglet « Sentiment » ----------
     Comme l'écran Retail Sentiment de Trade Sider : une carte par marché (part d'acheteurs et de vendeurs, variation sur 24 h,
     courbe des 7 derniers jours, prix moyens d'entrée et gain ou perte moyen, lecture à contre-courant), triées de la plus
     extrême à la plus équilibrée, avec un filtre par famille. Un clic sur une carte ouvre la fiche de la paire.
     Uniquement les chiffres Myfxbook relevés par le robot (et le direct du relais quand il est là). */
  var RTB = { f: "main" };
  try { RTB.f = localStorage.getItem("mf-pb-f") || "main"; } catch (e) { /* facultatif */ }
  var RTB_F = [["main", "Principales"], ["met", "Or et métaux"], ["cross", "Autres devises"], ["crypto", "Crypto"], ["all", "Toutes"]];
  function pbIn(k, x) {
    if (RTB.f === "all") return true;
    if ((x.lpos || 0) + (x.spos || 0) < 100) return false;   /* moins de 100 positions : pourcentage sans valeur, montré seulement dans « Toutes » */
    if (RTB.f === "met") return /^X(AU|AG|PT|PD)/.test(k);
    if (RTB.f === "crypto") return /^(BTC|ETH|LTC|XRP|SOL|ADA|DOT|BCH|UNI|FIL|GRT|ICP|IMX|NEO|QTM|VET|YFI|ZEC|CHZ|AXS)/.test(k);
    if (RTB.f === "main") return pqMain(k, x);
    return !pqMain(k, x) && !/^X(AU|AG|PT|PD)/.test(k) && !/^(BTC|ETH|LTC|XRP|SOL|ADA|DOT|BCH|UNI|FIL|GRT|ICP|IMX|NEO|QTM|VET|YFI|ZEC|CHZ|AXS)/.test(k);
  }
  function pbSpark(k) {
    var r = pqR(), H = r && r.h && r.h[k]; if (!H || H.length < 6) return "";
    var lim = new Date(Date.parse(H[H.length - 1][0] + ":00Z") - 7 * 864e5).toISOString().slice(0, 13), P = H.filter(function (e) { return e[0] >= lim; }).map(function (e) { return e[1]; });
    if (P.length < 4) return "";
    var w = 120, h = 30, y = function (v) { return (h - 2 - v / 100 * (h - 4)).toFixed(1); };
    return '<svg class="pbsp" viewBox="0 0 ' + w + " " + h + '" preserveAspectRatio="none" aria-hidden="true"><line x1="0" x2="' + w + '" y1="' + y(50) + '" y2="' + y(50) + '" class="z"/><polyline points="' + P.map(function (v, i) { return (i / (P.length - 1) * w).toFixed(1) + "," + y(v); }).join(" ") + '"/></svg>';
  }
  function pbCard(k, x) {
    var n = (x.lpos || 0) + (x.spos || 0), rd = n >= 300 ? pqRead(x) : { s: 9, c: "#5d584c" }, ch = pqChg(k, 24), pl = pqPL(k, x), dec = pqDec(k);
    return '<button type="button" class="pbc" data-pqa="' + k + '" style="--pbc:' + rd.c + '"><div class="pbh"><b>' + pqName(k) + '</b><span class="pbsig">' + esc(rd.s === 9 ? "échantillon faible" : rd.s <= -2 ? "▼ contraire : baisse" : rd.s >= 2 ? "▲ contraire : hausse" : rd.s === -1 ? "↘ penchant baisse" : rd.s === 1 ? "↗ penchant hausse" : "= pas de signal") + "</span></div>" +
      '<div class="pbbar"><i class="l" style="width:' + x.long + '%"></i><i class="s" style="width:' + x.short + '%"></i></div>' +
      '<div class="pbn num"><span class="up">' + Math.round(x.long) + " % achètent</span><span>" + pqCh(ch) + ' <small>24 h</small></span><span class="down">' + Math.round(x.short) + " % vendent</span></div>" + pbSpark(k) +
      '<div class="pbf num">' + (x.alp && x.asp ? "<span>entrée moy. achat " + fmt(x.alp, dec) + (pl ? ' <b class="' + (pl.l >= 0 ? "up" : "down") + '">' + (pl.l >= 0 ? "+" : "−") + fmt(Math.abs(pl.l), 1) + " %</b>" : "") + "</span><span>vente " + fmt(x.asp, dec) + (pl ? ' <b class="' + (pl.s >= 0 ? "up" : "down") + '">' + (pl.s >= 0 ? "+" : "−") + fmt(Math.abs(pl.s), 1) + " %</b>" : "") + "</span>" : "") +
      "<span>" + n.toLocaleString("fr-FR") + " positions</span></div></button>";
  }
  function pbBoard() {
    var r = pqR(), S = (r && r.s) || {}, K = Object.keys(S).filter(function (k) { return pbIn(k, S[k]); }).sort(function (a, b) { return Math.abs(S[b].long - 50) - Math.abs(S[a].long - 50); });
    var M = Object.keys(S).filter(function (k) { return pqMain(k, S[k]); }), up = M.filter(function (k) { return S[k].long >= 75; }), dn = M.filter(function (k) { return S[k].short >= 75; });
    var most = M.slice().sort(function (a, b) { return S[b].long - S[a].long; })[0], least = M.slice().sort(function (a, b) { return S[a].long - S[b].long; })[0];
    var kp = function (t, v, s, k) { return '<button type="button" class="cbk"' + (k ? ' data-pqa="' + k + '"' : "") + "><small>" + t + "</small><b>" + v + '</b><span class="num">' + s + "</span></button>"; };
    return '<div class="cbkp">' + kp("Foule la plus acheteuse", most ? pqName(most) : "–", most ? Math.round(S[most].long) + " % achètent" : "", most) + kp("Foule la plus vendeuse", least ? pqName(least) : "–", least ? Math.round(S[least].short) + " % vendent" : "", least) +
      kp("Signaux « plutôt baisse »", up.length + " paire" + (up.length > 1 ? "s" : ""), up.slice(0, 4).map(pqName).join(", ") || "aucune") + kp("Signaux « plutôt hausse »", dn.length + " paire" + (dn.length > 1 ? "s" : ""), dn.slice(0, 4).map(pqName).join(", ") || "aucune") + "</div>" +
      '<div class="seg pbseg" role="group" aria-label="Famille">' + RTB_F.map(function (f) { return '<button type="button" data-pbf="' + f[0] + '" aria-pressed="' + (RTB.f === f[0]) + '">' + f[1] + "</button>"; }).join("") + "</div>" +
      (K.length ? '<div class="pbgrid">' + K.map(function (k) { return pbCard(k, S[k]); }).join("") + "</div>" : '<p class="hint">Aucune paire dans cette famille.</p>') +
      '<p class="hint">Relevé Myfxbook du ' + esc(iaWhen(r && r.asof)) + ". Cartes rangées de la plus déséquilibrée à la plus équilibrée. <b>Contre-courant</b> : à partir de 75 % du même côté, la foule se trompe souvent ; le signal pointe dans l'autre sens. Prix moyens d'entrée des acheteurs et des vendeurs, et leur gain ou perte moyen au dernier cours relevé. Moins de 300 positions : « échantillon faible », sans signal ; moins de 100 : seulement dans « Toutes ». Courbe = part d'acheteurs sur 7 jours (trait pointillé = 50 %). Touchez une carte pour la fiche de la paire.</p>";
  }
  document.addEventListener("click", function (e) { var t = e.target.closest && e.target.closest("[data-pbf]"); if (!t) return; e.preventDefault(); RTB.f = t.dataset.pbf; try { localStorage.setItem("mf-pb-f", RTB.f); } catch (x) { /* facultatif */ } pqRender(); });
  /* ---------- Refonte « Trade Sider », étape 3 (20 déc. 2026) : calendrier, fiche d'une annonce ----------
     Comme le panneau de Trade Sider : en tête de la fiche, drapeau, devise, impact et, selon le moment, un compte à rebours
     qui défile à la seconde ou le verdict du chiffre publié (meilleur / moins bon que prévu pour la devise) ; boutons
     « précédente / suivante » (et flèches du clavier) pour passer d'une annonce à l'autre dans l'ordre du calendrier affiché. */
  var EVD = { ix: null, iv: 0 };
  function evList() { return [].slice.call(document.querySelectorAll('#calendrier tr[data-det^="ev:"]')).map(function (r) { return +r.getAttribute("data-det").slice(3); }); }
  function evLeft(t) { var s = Math.max(0, Math.round((t - Date.now()) / 1e3)), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (d ? d + " j " : "") + (d || h ? h + " h " : "") + String(m).padStart(2, "0") + " min " + (d ? "" : String(x).padStart(2, "0") + " s"); }
  function evDeco(ix) {
    var e = CAL() && CAL().events[ix], dr = $("drawer"); if (!e || !dr || !dr.classList.contains("on")) return;
    EVD.ix = ix; clearInterval(EVD.iv);
    var t = Date.parse(e.d), ie = calImpOf(e), IL = { High: ["fort", 3], Medium: ["moyen", 2], Low: ["faible", 1] }[ie] || ["faible", 1];
    var a = numOf(e.a), f = numOf(e.f), p = numOf(e.p), g = a !== null && f !== null ? calGood(e, a, f) : null, st;
    if (t > Date.now()) st = '<div class="evst wait"><small>publication dans</small><b class="num" id="evLeft">' + evLeft(t) + "</b></div>";
    else if (a !== null) st = '<div class="evst ' + (g > 0 ? "good" : g < 0 ? "bad" : "flat") + '"><small>' + (f === null ? "chiffre publié" : g > 0 ? "meilleur que prévu pour " + esc(e.c) : g < 0 ? "moins bon que prévu pour " + esc(e.c) : "conforme à la prévision") + '</small><b class="num">' + esc(String(e.a).replace(/(\d)\.(\d)/g, "$1,$2")) + (f !== null ? ' <span>contre ' + esc(String(e.f).replace(/(\d)\.(\d)/g, "$1,$2")) + " prévu</span>" : "") + "</b></div>";
    else st = '<div class="evst flat"><small>publié</small><b>chiffre réel en attente</b></div>';
    var L = evList(), k = L.indexOf(ix), nav = k >= 0 && L.length > 1 ? '<div class="evnav"><button type="button" data-evgo="' + (k > 0 ? L[k - 1] : "") + '"' + (k > 0 ? "" : " disabled") + '>◀ précédente</button><span class="num">' + (k + 1) + " / " + L.length + '</span><button type="button" data-evgo="' + (k < L.length - 1 ? L[k + 1] : "") + '"' + (k < L.length - 1 ? "" : " disabled") + ">suivante ▶</button></div>" : "";
    var hd = document.createElement("div"); hd.className = "evhd";
    hd.innerHTML = '<div class="evid">' + calFlag(e.c) + "<b>" + esc(e.c) + '</b><span class="evimp i' + IL[1] + '" title="Impact ' + IL[0] + '"><i></i><i></i><i></i></span><small>impact ' + IL[0] + "</small></div>" + st + nav;
    var top = dr.querySelector(".dtop"); if (top) top.parentNode.insertBefore(hd, top.nextSibling);
    if (t > Date.now()) EVD.iv = setInterval(function () { var el = $("evLeft"); if (!el || !dr.classList.contains("on")) { clearInterval(EVD.iv); return; } if (Date.now() >= t) { clearInterval(EVD.iv); el.textContent = "maintenant"; return; } el.textContent = evLeft(t); }, 1000);
  }
  function evGo(ix) { var e = CAL() && CAL().events[ix]; if (!e) return; var dr = $("drawer"), y = dr ? dr.scrollTop : 0; evAnalysis(e); evDeco(ix); if (dr) dr.scrollTop = 0; var row = document.querySelector('#calendrier tr[data-det="ev:' + ix + '"]'); if (row) { document.querySelectorAll("#calendrier tr.evsel").forEach(function (r) { r.classList.remove("evsel"); }); row.classList.add("evsel"); } }
  document.addEventListener("click", function (e) { var b = e.target.closest && e.target.closest("[data-evgo]"); if (!b || b.disabled || b.dataset.evgo === "") return; e.preventDefault(); evGo(+b.dataset.evgo); });
  document.addEventListener("keydown", function (e) {
    var dr = $("drawer"); if (!dr || !dr.classList.contains("on") || !dr.querySelector(".evnav") || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return;
    var b = dr.querySelectorAll(".evnav [data-evgo]")[e.key === "ArrowLeft" ? 0 : 1]; if (b && !b.disabled) { e.preventDefault(); b.click(); }
  });
  /* ---------- Refonte « Trade Sider », étape 3 (20 déc. 2026) : page Or, tableau de bord ----------
     Sous le cours : le bilan des 6 piliers, les moteurs de l'or (taux réels, 2 ans, dollar, inflation attendue, volatilité de l'or)
     avec leur courbe sur 3 mois et leur effet (favorable / défavorable), puis les flux (ETF, fonds COT, particuliers, banques
     centrales) et les corrélations sur 60 séances. Uniquement des chiffres déjà relevés par le robot ; un clic ouvre le détail. */
  function obSpark(h, n) {
    if (!h || h.length < 5) return ""; var P = h.slice(-n).map(function (p) { return p[1]; }).filter(function (v) { return v !== null && isFinite(v); }); if (P.length < 5) return "";
    var lo = Math.min.apply(null, P), hi = Math.max.apply(null, P), w = 140, ht = 34, y = function (v) { return (ht - 3 - (hi > lo ? (v - lo) / (hi - lo) : .5) * (ht - 6)).toFixed(1); };
    return '<svg class="obsp" viewBox="0 0 ' + w + " " + ht + '" preserveAspectRatio="none" aria-hidden="true"><polyline points="' + P.map(function (v, i) { return (i / (P.length - 1) * w).toFixed(1) + "," + y(v); }).join(" ") + '"/></svg>';
  }
  function obCorr(a, b) {
    var A = maRets(a), B = maRets(b); if (!A || !B) return null;
    var K = Object.keys(A).filter(function (k) { return B[k] !== undefined && isFinite(A[k]) && isFinite(B[k]); }).sort().slice(-60); if (K.length < 30) return null;
    var x = K.map(function (k) { return A[k]; }), y = K.map(function (k) { return B[k]; }), mx = mean(x), my = mean(y), sxy = 0, sx = 0, sy = 0;
    for (var i = 0; i < K.length; i++) { sxy += (x[i] - mx) * (y[i] - my); sx += Math.pow(x[i] - mx, 2); sy += Math.pow(y[i] - my, 2); }
    return sx && sy ? { r: sxy / Math.sqrt(sx * sy), n: K.length, d: K[K.length - 1] } : null;
  }
  function obBoard() {
    if (!AUTO || !AUTO.fred) return '<p class="hint">En attente des données du robot.</p>';
    var sgn = function (v, d) { return (v >= 0 ? "+" : "−") + (d ? fmt(Math.abs(v), d) : Math.round(Math.abs(v)).toLocaleString("fr-FR")); };
    var drv = [
      ["DFII10", "Taux réels 10 ans", " %", 2, "pt", -1, "Taux d'intérêt après inflation : quand il baisse, garder de l'or (qui ne rapporte rien) coûte moins cher."],
      ["DGS2", "Taux américain 2 ans", " %", 2, "pt", -1, "Reflète les baisses ou hausses de taux attendues de la Fed."],
      [fred("DTWEXBGS") ? "DTWEXBGS" : "DXY", "Dollar", "", 2, "%", -1, "L'or est coté en dollars : un dollar plus faible le rend moins cher pour le reste du monde."],
      ["T10YIE", "Inflation attendue 10 ans", " %", 2, "pt", 1, "Inflation que le marché anticipe : quand elle monte, l'or sert de protection."],
      ["GVZCLS", "Volatilité de l'or (GVZ)", "", 1, "pt", 0, "Amplitude des mouvements attendue par les options sur l'or : élevée = marché nerveux."]
    ].map(function (D) {
      var f = fred(D[0]), c = chgN(D[0], 20); if (!f) return "";
      var mv = c ? (D[4] === "%" ? c.p : c.d) : null, eff = mv === null || !D[5] ? 0 : (Math.abs(mv) < (D[4] === "%" ? 0.5 : 0.05) ? 0 : (mv > 0 ? D[5] : -D[5]));
      return '<button type="button" class="obd ' + (eff > 0 ? "p" : eff < 0 ? "n" : "z") + '" data-det="fred:' + D[0] + '" title="' + esc(D[6]) + '"><small>' + D[1] + '</small><b class="num">' + fmt(f.v, D[3]) + D[2] + "</b>" +
        '<span class="num">' + (mv === null ? "–" : sgn(mv, 2) + (D[4] === "%" ? " %" : " pt")) + " <i>20 séances</i></span>" + obSpark(f.hist, 65) +
        '<em>' + (D[5] ? (eff > 0 ? "▲ favorable à l'or" : eff < 0 ? "▼ défavorable à l'or" : "= sans effet net") : (f.v > 25 ? "marché nerveux" : f.v < 15 ? "marché calme" : "nervosité normale")) + "</em><u>" + shortD(f.asof) + "</u></button>";
    }).join("");
    var fl = [], g = AUTO.cot && AUTO.cot.XAU, rt = AUTO.retail && AUTO.retail.s && AUTO.retail.s.XAUUSD, cg = cbGold();
    var ef = ["GLD", "IAU"].map(etfFlows).filter(Boolean), efs = 0, efd = null, efn = 0;
    ef.forEach(function (e) { var L = e.flows, lim = new Date(Date.parse(e.last.d) - 28 * 864e5).toISOString().slice(0, 10); L.forEach(function (p) { if (p[0] > lim) { efs += p[1]; efn++; } }); efd = e.last.d; });
    if (ef.length) fl.push('<a class="obf ' + (efs > 0.3 ? "p" : efs < -0.3 ? "n" : "z") + '" href="#/or" data-obgo="gdBody"><small>ETF or (GLD + IAU), 4 semaines</small><b class="num">' + sgn(efs, 2) + " Md $</b><span>" + (efs > 0.3 ? "entrées d'argent : soutien" : efs < -0.3 ? "sorties d'argent : pression" : "flux faibles") + "</span><u>" + shortD(efd) + "</u></a>");
    if (g) fl.push('<button type="button" class="obf ' + (g.idx3y > 85 ? "n" : g.idx3y < 15 ? "p" : "z") + '" data-det="cot:XAU"><small>Fonds (COT), position nette</small><b class="num">' + sgn(g.net, 0) + " contrats</b><span>niveau sur 3 ans : " + g.idx3y + "/100 · semaine " + sgn(g.net - g.prev_net, 0) + "</span><u>" + shortD(g.date) + "</u></button>");
    if (rt) { var rd = pqRead(rt); fl.push('<a class="obf ' + (rd.s < 0 ? "n" : rd.s > 0 ? "p" : "z") + '" href="#/dmx"><small>Particuliers (Myfxbook)</small><b class="num">' + Math.round(rt.long) + " % acheteurs</b><span>" + esc(rd.t) + "</span><u>" + shortD(String(AUTO.retail.asof).slice(0, 10)) + "</u></a>"); }
    if (cg) fl.push('<a class="obf ' + (cg.m3 > 5 ? "p" : cg.m3 < -5 ? "n" : "z") + '" href="#/or" data-obgo="cbgBody"><small>Banques centrales (' + cg.n + " pays déclarants)</small><b class=\"num\">" + sgn(cg.m3, 0) + " t sur 3 mois</b><span>sur 12 mois : " + sgn(cg.m12, 0) + " t" + (cg.top.length ? " · " + cg.top.map(function (r) { return esc(r.n); }).join(", ") : "") + "</span><u>FMI, " + esc(/^\d{4}-\d{2}$/.test(cg.asof || "") ? MOIS[+cg.asof.slice(5, 7) - 1] + " " + cg.asof.slice(0, 4) : cg.asof || "") + "</u></a>");
    var co = [["dxy", "Dollar"], ["us10", "Taux 10 ans"], ["es", "S&P 500"], ["silver", "Argent"]].map(function (k) {
      var c = obCorr("gold", k[0]); if (!c) return "";
      var r = c.r, w = Math.round(Math.abs(r) * 50);
      return '<div class="obc"><span>Or – ' + k[1] + '</span><div class="obcb"><i style="' + (r >= 0 ? "left:50%" : "right:50%") + ";width:" + w + "%;background:" + (r >= 0 ? "#3fbf86" : "#e5586c") + '"></i></div><b class="num">' + (r >= 0 ? "+" : "−") + fmt(Math.abs(r), 2) + "</b></div>";
    }).join("");
    var S = SCORE_OR, st = S && S.n ? (S.tot >= 3 ? ["plutôt porteur", "p"] : S.tot <= -3 ? ["plutôt défavorable", "n"] : ["mitigé", "z"]) : null;
    return '<div class="obtop"><a class="obsc ' + (st ? st[1] : "z") + '" href="#/or" data-obgo="scBody"><small>Bilan des 6 piliers</small><b class="num">' + (S && S.n ? (S.tot > 0 ? "+" : S.tot < 0 ? "−" : "") + Math.abs(S.tot) + "<i> / " + S.n + "</i>" : "–") + "</b><span>" + (st ? "contexte " + st[0] + " pour l'or" : "en calcul") + "</span></a>" +
      '<div class="obcor"><small>Corrélation sur 60 séances</small>' + (co || '<span class="hint">historique insuffisant</span>') + '<p>+1 = bougent ensemble, −1 = en sens inverse.</p></div></div>' +
      '<h4 class="obh">• Moteurs de l\'or</h4><div class="obgrid">' + drv + "</div>" +
      '<h4 class="obh">• Flux et positionnement</h4><div class="obgrid obflux">' + fl.join("") + "</div>" +
      '<p class="hint">Moteurs : niveau, variation sur 20 séances, courbe sur 3 mois et effet habituel sur l\'or (vert = favorable, rouge = défavorable). Touchez une carte pour le détail. Règles fixes et éducatives, pas un conseil d\'investissement.</p>';
  }
  function obRender() { var b = $("obx"); if (!b) return; b.innerHTML = '<div class="gxsec"><h3>Or · tableau de bord</h3>' + obBoard() + "</div>"; }
  document.addEventListener("click", function (e) { var t = e.target.closest && e.target.closest("[data-obgo]"); if (!t) return; var el = $(t.dataset.obgo); if (!el) return; e.preventDefault(); (el.closest("section") || el).scrollIntoView({ behavior: "smooth", block: "start" }); });
  /* ---------- Refonte « Trade Sider », étape 3 (20 déc. 2026) : fiche d'une banque centrale, en-tête animé et manipulable ----------
     Grand titre avec drapeau, puis 6 tuiles : taux directeur (marches des décisions), dernière décision, prochaine réunion
     (compte à rebours à la seconde), pari du marché (jauge, réunion par réunion avec ◀ ▶), taux attendu (trajectoire),
     inflation contre la cible. Glisser sur une courbe affiche la valeur ; toucher une tuile descend au graphique détaillé ;
     flèches ← → du clavier : banque précédente / suivante. Chiffres déjà affichés plus bas dans la fiche. */
  var BCH = { k: 0, c: null };
  function bcLastDec(c) {
    var r = bcRate(c), pol = AUTO && AUTO.policy && AUTO.policy[c], dec = pol && pol.dec ? pol.dec.slice(-1)[0] : null, press = false;
    if (r && r.recent && r.prev !== null && r.prev !== undefined && r.since && (!dec || r.since > dec[0])) { dec = [r.since, r.v, Math.round((r.v - r.prev) * 100) / 100]; press = true; }   /* annoncée dans la presse, pas encore dans la série officielle */
    return { dec: dec, press: press };
  }
  function bcSvg(V, w, h, pts, extra) {   /* V : valeurs, pts : [[x 0..1, libellé]] pour le survol */
    return '<svg class="obsp bcdraw" viewBox="0 0 ' + w + " " + h + '" preserveAspectRatio="none" data-bcpts="' + esc(JSON.stringify(pts)) + '" aria-hidden="true">' + (extra || "") + '<polyline pathLength="1" points="' + V + '"/><line class="bcx" x1="-5" x2="-5" y1="0" y2="' + h + '"/></svg>';
  }
  function bcSteps(c) {
    var pol = AUTO && AUTO.policy && AUTO.policy[c], D = pol && (pol.dall || pol.dec); if (!D || D.length < 2) return "";
    if (c === "USD") D = D.map(function (d) { return [d[0], d[1] + 0.125, d[2]]; });   /* série BRI = milieu de la fourchette de la Fed ; la tuile affiche le haut de la fourchette */
    var t0 = Date.parse("2024-01-01"), t1 = Date.now(), P = D.filter(function (d) { return Date.parse(d[0]) >= t0; }), LD = bcLastDec(c);
    if (LD.press) P = P.concat([LD.dec]); if (!P.length) return "";
    var first = D.filter(function (d) { return Date.parse(d[0]) < t0; }).pop(), v0 = first ? first[1] : P[0][1] - P[0][2], V = [v0].concat(P.map(function (d) { return d[1]; }));
    var lo = Math.min.apply(null, V), hi = Math.max.apply(null, V), w = 160, h = 36, xf = function (t) { return (t - t0) / (t1 - t0); }, y = function (v) { return (h - 3 - (hi > lo ? (v - lo) / (hi - lo) : .5) * (h - 6)).toFixed(1); };
    var pts = "0," + y(v0), cur = v0, hv = [[0, "janv. 2024 : " + fmt(v0, 2) + " %"]];
    P.forEach(function (d) { var x = (xf(Date.parse(d[0])) * w).toFixed(1); pts += " " + x + "," + y(cur) + " " + x + "," + y(d[1]); cur = d[1]; hv.push([xf(Date.parse(d[0])), shortD(d[0]) + " " + String(d[0]).slice(0, 4) + " : " + fmt(d[1], 2) + " % (" + (d[2] > 0 ? "+" : d[2] < 0 ? "−" : "") + fmt(Math.abs(d[2]) * 100, 0) + " pb)"]); });
    pts += " " + w + "," + y(cur);
    return bcSvg(pts, w, h, hv);
  }
  function bcPari(c, k) {
    var M = bcMkt(c), P = M.b && M.b.path || [], q = P[k];
    if (!q) { var n = bcNextTxt(c); return n && n.p !== null && n.p !== undefined ? { s: n.s, p: n.p, d: n.d, lab: n.s > 0 ? "hausse" : n.s < 0 ? "baisse" : "maintien", N: 0 } : null; }
    var mv = Math.round(q.pmove || 0), dir = q.step > 0 ? 1 : q.step < 0 ? -1 : 0, s = mv >= 50 ? dir : 0;
    return { s: s, p: s ? mv : 100 - mv, d: q.d, lab: s > 0 ? "hausse" : s < 0 ? "baisse" : "maintien", N: P.length, rate: q.rate };
  }
  function bcPariHtml(c, k) {
    var x = bcPari(c, k), C = 2 * Math.PI * 22; if (!x) return '<small>Pari du marché</small><b class="num">–</b><span>pas de relevé</span>';
    return '<small>Pari du marché</small><b class="num">' + x.lab + "</b><span>" + (x.N ? "réunion du " + shortD(x.d) + (x.rate !== undefined ? "<br>taux attendu " + fmt(x.rate, 2) + " %" : "") : "à la prochaine réunion") + "</span>" +
      '<svg class="bcring" viewBox="0 0 54 54" aria-hidden="true"><circle cx="27" cy="27" r="22" class="bk"/><circle cx="27" cy="27" r="22" class="fg" style="--off:' + (C * (1 - Math.max(0, Math.min(100, x.p)) / 100)).toFixed(1) + ";stroke-dasharray:" + C.toFixed(1) + ";stroke-dashoffset:" + C.toFixed(1) + '"/><text x="27" y="31" text-anchor="middle">' + Math.round(x.p) + "%</text></svg>" +
      (x.N > 1 ? '<div class="bcnav"><button type="button" data-bcpm="-1" aria-label="Réunion précédente"' + (k > 0 ? "" : " disabled") + '>◀</button><span class="num">' + (k + 1) + " / " + x.N + '</span><button type="button" data-bcpm="1" aria-label="Réunion suivante"' + (k < x.N - 1 ? "" : " disabled") + ">▶</button></div>" : "");
  }
  function bcHero(c) {
    var L = BC_L[c], r = bcRate(c), pol = AUTO.policy && AUTO.policy[c], LD = bcLastDec(c), dec = LD.dec, nx = bcNext(c), p = bcPath(c), cpi = bcCpi(c), M = bcMkt(c);
    if (BCH.c !== c) { BCH.c = c; BCH.k = 0; }
    var real = r && cpi ? r.v - cpi.v : null, i = 0, px = bcPari(c, BCH.k);
    var tile = function (cl, lab, val, sub, extra, go) { return '<div class="bch ' + cl + (go ? " go" : "") + '" style="--i:' + (i++) + '"' + (go ? ' data-bcgo="' + go + '" role="button" tabindex="0"' : "") + "><small>" + lab + (go ? ' <em class="more">›</em>' : "") + '</small><b class="num">' + val + '</b><span class="bchv" data-def="' + esc(sub) + '">' + sub + "</span>" + (extra || "") + "</div>"; };
    var P = M.b && M.b.path || [], traj = "";
    if (r && P.length > 1) { var V = [r.v].concat(P.map(function (q) { return q.rate; })), lo = Math.min.apply(null, V), hi = Math.max.apply(null, V), w = 160, h = 36, y = function (v) { return (h - 4 - (hi > lo ? (v - lo) / (hi - lo) : .5) * (h - 8)).toFixed(1); };
      traj = bcSvg(V.map(function (v, k) { return (k / (V.length - 1) * w).toFixed(1) + "," + y(v); }).join(" "), w, h, V.map(function (v, k) { return [k / (V.length - 1), (k ? shortD(P[k - 1].d) : "aujourd'hui") + " : " + fmt(v, 2) + " %"]; }), '<line x1="0" x2="' + w + '" y1="' + y(r.v) + '" y2="' + y(r.v) + '" class="z"/>'); }
    var ib = cpi ? (function () { var mx = Math.max(6, cpi.v + 1, L[4] * 2), f = Math.max(0, cpi.v) / mx * 100, t = L[4] / mx * 100; return '<div class="bcinf" title="trait blanc = cible"><i style="--w:' + f.toFixed(1) + '%"></i><em style="left:' + t.toFixed(1) + '%"></em></div>'; })() : "";
    var nT = nx ? parseD(nx.d).getTime() : null;
    return '<div class="bchero"><div class="bchid">' + calFlag(c) + "<div><h2>" + esc(L[1]) + '</h2><small><span class="bclive"></span>' + esc(L[0]) + " · " + esc(L[2]) + (r ? " · relevé " + shortD(r.asof || (pol && pol.asof) || "") : "") + ' · <span class="muted">← → pour changer de banque</span></small></div></div>' +
      '<div class="bchgrid">' +
      tile("", "Taux directeur", r ? fmt(r.v, 2) + " %" : "–", "marches des décisions depuis 2024", bcSteps(c), "Le taux directeur depuis") +
      tile(dec ? (dec[2] > 0 ? "n" : dec[2] < 0 ? "p" : "") : "", "Dernière décision", dec ? (dec[2] > 0 ? "+" : dec[2] < 0 ? "−" : "") + fmt(Math.abs(dec[2]) * 100, 0) + " pb" : "–", dec ? (dec[2] > 0 ? "hausse" : dec[2] < 0 ? "baisse" : "maintien") + " le " + shortD(dec[0]) + (LD.press ? " (presse)" : "") : "", dec ? '<div class="bcarrow ' + (dec[2] > 0 ? "up" : dec[2] < 0 ? "dn" : "") + '">' + (dec[2] > 0 ? "▲" : dec[2] < 0 ? "▼" : "■") + "</div>" : "", "Le taux directeur depuis") +
      tile("g", "Prochaine réunion", nx ? shortD(nx.d) : "–", nT ? "compte à rebours" : "date non publiée", nT ? '<span class="num bccd" data-bccd="' + nT + '">' + bcCd(nT) + '</span><div class="bcpulse"><i></i></div>' : "", "Ce que le marché attend") +
      '<div class="bch bcpari ' + (px ? (px.s > 0 ? "n" : px.s < 0 ? "p" : "") : "") + '" style="--i:' + (i++) + '" data-bcpc="' + c + '">' + bcPariHtml(c, BCH.k) + "</div>" +
      tile(p ? (p.pb > 10 ? "n" : p.pb < -10 ? "p" : "") : "", "Dans " + (p ? p.h : "12 mois"), p ? fmt(p.to, 2) + " %" : "–", p ? cqPb(p.pb) + " attendus" : "pas de relevé", traj, "Comment les attentes") +
      tile(cpi ? (cpi.v > L[4] + 0.5 ? "n" : "") : "", "Inflation / cible", cpi ? fmt(cpi.v, 1) + " %" : "–", "cible " + fmt(L[4], 1).replace(",0", "") + " %" + (real !== null ? " · taux réel " + (real >= 0 ? "+" : "−") + fmt(Math.abs(real), 2) + " pt" : ""), ib) +
      "</div></div>";
  }
  function bcCd(t) { var s = Math.max(0, Math.round((t - Date.now()) / 1e3)), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60), x = s % 60, z = function (v) { return String(v).padStart(2, "0"); }; return s ? "dans " + (d ? d + " j " : "") + z(h) + " h " + z(m) + " min " + z(x) + " s" : "aujourd'hui"; }
  var BCH_IV = setInterval(function () { var L = document.querySelectorAll("[data-bccd]"); for (var k = 0; k < L.length; k++) L[k].textContent = bcCd(+L[k].getAttribute("data-bccd")); }, 1000);
  function bcCount(root) {
    if (CALM || !root) return;
    Array.prototype.forEach.call(root.querySelectorAll(".bch b.num"), function (el) {
      var txt = el.textContent, m = /-?\d+(?:,\d+)?/.exec(txt); if (!m) return; var v = parseFloat(m[0].replace(",", ".")), dec = (m[0].split(",")[1] || "").length, t0 = performance.now();
      (function step(t) { var k = Math.min(1, (t - t0) / 900), e = 1 - Math.pow(1 - k, 3); el.textContent = txt.replace(m[0], (v * e).toFixed(dec).replace(".", ",")); if (k < 1) requestAnimationFrame(step); else el.textContent = txt; })(t0);
    });
  }
  /* survol ou glissement du doigt sur une courbe : valeur à cette date */
  function bcHover(e) {
    var s = e.target.closest && e.target.closest("svg[data-bcpts]"); if (!s) return;
    var R = s.getBoundingClientRect(), f = Math.max(0, Math.min(1, (e.clientX - R.left) / R.width)), P = JSON.parse(s.getAttribute("data-bcpts")), best = P[0];
    P.forEach(function (p) { if (p[0] <= f + 0.02) best = p; });
    if (s.closest(".bch, .mbt, .mbfgsp") && s.closest(".bch, .mbt, .mbfgsp").querySelector(".bchv")) { var t = s.closest(".bch, .mbt, .mbfgsp"), cell = t.querySelector(".bchv"); cell.textContent = best[1]; t.classList.add("hov"); }
    var ln = s.querySelector(".bcx"), vb = s.viewBox.baseVal, x = (best[0] * vb.width).toFixed(1); ln.setAttribute("x1", x); ln.setAttribute("x2", x);
  }
  function bcHoverOut(e) { var s = e.target.closest && e.target.closest("svg[data-bcpts]"); if (!s || (e.relatedTarget && s.contains(e.relatedTarget))) return; var t = s.closest(".bch, .mbt, .mbfgsp"); if (t) { t.classList.remove("hov"); var c = t.querySelector(".bchv"); if (c) c.innerHTML = c.getAttribute("data-def"); } var ln = s.querySelector(".bcx"); if (ln) { ln.setAttribute("x1", -5); ln.setAttribute("x2", -5); } }
  document.addEventListener("pointermove", bcHover); document.addEventListener("pointerdown", bcHover); document.addEventListener("pointerout", bcHoverOut);
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-bcpm]");
    if (b) { e.preventDefault(); e.stopPropagation(); var t = b.closest(".bcpari"), c = t.getAttribute("data-bcpc"), x0 = bcPari(c, BCH.k); BCH.k = Math.max(0, Math.min(((x0 && x0.N) || 1) - 1, BCH.k + (+b.dataset.bcpm))); var x = bcPari(c, BCH.k); t.className = "bch bcpari " + (x ? (x.s > 0 ? "n" : x.s < 0 ? "p" : "") : "") + " flip"; t.innerHTML = bcPariHtml(c, BCH.k); var nb = t.querySelector('[data-bcpm="' + b.dataset.bcpm + '"]'); if (nb && !nb.disabled) nb.focus(); return; }
    var g = e.target.closest && e.target.closest("[data-bcgo]"); if (!g || (e.target.closest && e.target.closest("svg[data-bcpts]") && e.pointerType === "touch")) return;
    var h = [].slice.call(document.querySelectorAll("#bcx h3")).filter(function (x) { return x.textContent.indexOf(g.dataset.bcgo) === 0; })[0];
    if (h) { var sec = h.closest("section") || h; sec.scrollIntoView({ behavior: CALM ? "auto" : "smooth", block: "start" }); sec.classList.remove("bcflash"); void sec.offsetWidth; sec.classList.add("bcflash"); }
  });
  document.addEventListener("keydown", function (e) {
    var t = e.target; if (curBr !== "banques" || BC.tab !== "banque" || (e.key !== "ArrowLeft" && e.key !== "ArrowRight" && e.key !== "Enter") || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === "Enter") { if (t && t.getAttribute && t.getAttribute("data-bcgo")) { e.preventDefault(); t.click(); } return; }
    if (t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable) || ($("drawer") && $("drawer").classList.contains("on"))) return;
    if (t && t.closest && t.closest(".bcpari")) return;
    var K = Object.keys(BC_L), k = K.indexOf(BC.c); if (k < 0) return; e.preventDefault();
    BC.c = K[(k + (e.key === "ArrowRight" ? 1 : K.length - 1)) % K.length]; bcSave(); bcRender();
  });
  /* ---------- Refonte « Trade Sider », étape 3 (20 déc. 2026) : Briefing du matin, en-tête « la séance en un coup d'œil » ----------
     6 marchés (dernière clôture, variation de la séance, courbe sur 10 séances ; valeur au survol), l'ambiance (peur et avidité
     en jauge, VIX) et la frise des publications de la journée à l'heure de Kinshasa (ou de la prochaine journée qui en a),
     avec le trait « maintenant ». Toucher une publication ouvre sa fiche. Uniquement des chiffres déjà relevés par le robot. */
  var MB_K = [["gold", "Or", 2, " $"], ["dxy", "Dollar (DXY)", 2, ""], ["eur", "EUR/USD", 4, ""], ["us10", "US 10 ans", 3, " %"], ["es", "S&P 500", 0, ""], ["vix", "VIX", 2, ""]];
  var MB = (function () { try { return JSON.parse(localStorage.getItem("mf-mb")) || { p: "1m" }; } catch (e) { return { p: "1m" }; } })();
  var MB_P = [["10j", "10 séances", 11], ["1m", "1 mois", 22], ["3m", "3 mois", 64], ["1a", "1 an", 253]];
  function mbF(v, d) { return v.toLocaleString("fr-FR", { minimumFractionDigits: d, maximumFractionDigits: d }); }
  /* repères usuels du VIX (pas des chiffres de marché) : sous 15 calme, 15-20 normal, 20-30 nervosité, au-dessus de 30 panique */
  var VIX_Z = [[0, 15, "calme", "#2ec4d6"], [15, 20, "normal", "#8d877a"], [20, 30, "nervosité", "#c26a76"], [30, 99, "panique", "#e5586c"]];
  function vixZone(v) { return VIX_Z.filter(function (z) { return v >= z[0] && v < z[1]; })[0] || VIX_Z[3]; }
  function mbTile(K, i) {
    var d = AUTO && AUTO.daily && AUTO.daily[K[0]], C = d && d.c && d.c.filter(function (p) { return p[1] !== null; }); if (!C || C.length < 3) return "";
    var P = MB_P.filter(function (p) { return p[0] === MB.p; })[0] || MB_P[1], lvl = K[0] === "us10";
    var dif = function (x, y) { return lvl ? (x - y) * 100 : (x / y - 1) * 100; }, sg = function (x) { return (x >= 0 ? "+" : "−") + mbF(Math.abs(x), 2) + (lvl ? " pb" : " %"); };
    var a = C[C.length - 1], b = C[C.length - 2], ch = dif(a[1], b[1]), S = C.slice(-P[2]), f0 = S[0][1], chP = dif(a[1], f0);
    var V = S.map(function (p) { return p[1]; }), lo = Math.min.apply(null, V), hi = Math.max.apply(null, V), w = 160, h = 50, pad = 5;
    var y = function (v) { return (h - pad - (hi > lo ? (v - lo) / (hi - lo) : .5) * (h - 2 * pad)).toFixed(1); }, x = function (k) { return (k / (S.length - 1) * w).toFixed(1); };
    var pts = S.map(function (p, k) { return x(k) + "," + y(p[1]); }).join(" ");
    var extra = '<polygon class="mbar ' + (chP >= 0 ? "u" : "d") + '" points="0,' + h + " " + pts + " " + w + "," + h + '"/><line class="mbref" x1="0" x2="' + w + '" y1="' + y(f0) + '" y2="' + y(f0) + '"/>';
    if (K[0] === "vix") [15, 20, 30].forEach(function (t) { if (t > lo && t < hi) extra += '<line class="mbthr" x1="0" x2="' + w + '" y1="' + y(t) + '" y2="' + y(t) + '"/>'; });
    var ki = V.indexOf(hi), kl = V.indexOf(lo);
    extra += '<circle class="mbhl" cx="' + x(ki) + '" cy="' + y(hi) + '" r="2"/><circle class="mbhl lo" cx="' + x(kl) + '" cy="' + y(lo) + '" r="2"/>';
    var hv = S.map(function (p, k) { return [k / (S.length - 1), shortD(p[0]) + " : " + mbF(p[1], K[2]) + K[3] + " (" + sg(dif(p[1], f0)) + ")"]; });
    var svg = bcSvg(pts, w, h, hv, extra).replace("</svg>", '<circle class="mblast" cx="' + w + '" cy="' + y(a[1]) + '" r="2.6"/></svg>');
    var pos = hi > lo ? Math.round((a[1] - lo) / (hi - lo) * 100) : 50, def = sg(ch) + " · séance du " + shortD(a[0]);
    var zone = K[0] === "vix" ? vixZone(a[1]) : null;
    return '<div class="mbt ' + (Math.abs(ch) < (lvl ? 1 : 0.05) ? "" : ch >= 0 ? "u" : "d") + '" style="--i:' + i + '"><small>' + K[1] + (zone ? ' <em style="color:' + zone[3] + '">' + zone[2] + "</em>" : "") + '</small><b class="num">' + mbF(a[1], K[2]) + K[3] + '</b><span class="bchv num" data-def="' + esc(def) + '">' + def + "</span>" + svg +
      '<div class="mbper num"><span>' + P[1] + '</span><span class="' + (chP >= 0 ? "u" : "d") + '">' + sg(chP) + "</span></div>" +
      '<div class="mbrg" title="Position du dernier cours dans la fourchette ' + esc(P[1]) + ' : ' + pos + ' %"><span class="num">' + mbF(lo, K[2]) + '</span><i><b style="left:' + pos + '%"></b></i><span class="num">' + mbF(hi, K[2]) + "</span></div></div>";
  }
  /* bandes officielles de l'indice de CNN : 0-25 peur extrême, 25-45 peur, 45-55 neutre, 55-75 avidité, 75-100 avidité extrême */
  var FG_Z = [[0, 25, "peur extrême", "#e5586c"], [25, 45, "peur", "#c26a76"], [45, 55, "neutre", "#8d877a"], [55, 75, "avidité", "#3ea3b0"], [75, 100, "avidité extrême", "#2ec4d6"]];
  function fgZone(v) { return FG_Z.filter(function (z) { return v >= z[0] && v < z[1]; })[0] || FG_Z[4]; }
  /* courbe peur et avidité à bandes (seuils CNN 25 / 45 / 55 / 75), partagée par le Briefing et la vue d'ensemble */
  function fgChart(Hs, sc, asof, w, h, title) {
    Hs = (Hs || []).filter(function (p) { return typeof p[1] === "number"; }); if (Hs.length < 6) return "";
    var yy = function (v) { return (h - 2 - v / 100 * (h - 4)).toFixed(1); }, xx = function (k) { return (k / (Hs.length - 1) * w).toFixed(1); };
    var bands = FG_Z.map(function (z) { return '<rect x="0" width="' + w + '" y="' + yy(z[1]) + '" height="' + (yy(z[0]) - yy(z[1])).toFixed(1) + '" fill="' + z[3] + '" class="bd"/>'; }).join("") + [25, 45, 55, 75].map(function (t) { return '<line class="mbthr" x1="0" x2="' + w + '" y1="' + yy(t) + '" y2="' + yy(t) + '"/>'; }).join("");
    var svg = bcSvg(Hs.map(function (p, k) { return xx(k) + "," + yy(p[1]); }).join(" "), w, h, Hs.map(function (p, k) { return [k / (Hs.length - 1), shortD(p[0]) + " : " + Math.round(p[1]) + " (" + fgZone(p[1])[2] + ")"]; }), bands).replace("</svg>", '<circle class="mblast" cx="' + w + '" cy="' + yy(sc) + '" r="2.6"/></svg>');
    var lab = [[87.5, "avidité extrême"], [65, "avidité"], [50, "neutre"], [35, "peur"], [12.5, "peur extrême"]].map(function (q) { return '<span style="top:' + (100 - q[0]) + '%;color:' + fgZone(q[0])[3] + '">' + q[1] + "</span>"; }).join("");
    var def = "le " + shortD(asof) + " : " + Math.round(sc) + " (" + fgZone(sc)[2] + ")";
    return '<div class="mbfgsp"><small>' + title + '</small><div class="fgc">' + svg + '<div class="fgcl">' + lab + '</div></div><span class="bchv num" data-def="' + esc(def) + '">' + def + "</span></div>";
  }
  function zBar(Z, v, lo, hi, ticks) {
    var pc = function (t) { return Math.max(0, Math.min(100, (t - lo) / (hi - lo) * 100)).toFixed(1); };
    return '<div class="zbar">' + Z.map(function (z) { return '<i style="left:' + pc(Math.max(z[0], lo)) + "%;width:" + (pc(Math.min(z[1], hi)) - pc(Math.max(z[0], lo))).toFixed(1) + "%;background:" + z[3] + '"></i>'; }).join("") + '<b style="left:' + pc(v) + '%"></b></div>' +
      (ticks ? '<div class="zbarl num">' + ticks.map(function (t) { return '<span style="left:' + pc(t) + '%">' + t + "</span>"; }).join("") + "</div>" : "");
  }
  function mbFg() {
    var f = AUTO && AUTO.fng; if (!f || typeof f.score !== "number") return '<div class="mbsent"><p class="hint">Peur et avidité : en attente du robot.</p></div>';
    var sc = f.score, Z = fgZone(sc), R = 78, cx = 100, cy = 96, P = function (v, r) { var a = Math.PI * (1 - v / 100); return (cx + r * Math.cos(a)).toFixed(1) + "," + (cy - r * Math.sin(a)).toFixed(1); };
    var arcs = FG_Z.map(function (z) { return '<path d="M' + P(z[0] + .8, R) + " A" + R + " " + R + " 0 0 1 " + P(z[1] - .8, R) + '" stroke="' + z[3] + '" class="' + (z === Z ? "on" : "") + '"/>'; }).join("");
    var ticks = [0, 25, 45, 55, 75, 100].map(function (v) { var p = P(v, R + 13).split(","); return '<text x="' + p[0] + '" y="' + (+p[1] + 3) + '" text-anchor="middle">' + v + "</text>"; }).join("");
    var H = [["veille", f.prev_close], ["1 sem.", f.week], ["1 mois", f.month], ["1 an", f.year]].filter(function (q) { return typeof q[1] === "number"; });
    var marks = H.map(function (q) { var p = P(q[1], R - 13).split(","); return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="3" class="mk"><title>' + q[0] + " : " + Math.round(q[1]) + "</title></circle>"; }).join("");
    var gauge = '<svg class="mbgauge" viewBox="0 0 200 112" aria-hidden="true">' + arcs + ticks + '<g class="mbneedle" style="--a:' + (sc / 100 * 180 - 90).toFixed(1) + 'deg"><line x1="' + cx + '" y1="' + cy + '" x2="' + cx + '" y2="' + (cy - R + 20) + '"/><circle cx="' + cx + '" cy="' + cy + '" r="5"/></g></svg>';
    var hist = H.map(function (q) { var z = fgZone(q[1]); return '<li><span>' + q[0] + '</span><b class="num" style="color:' + z[3] + '">' + Math.round(q[1]) + "</b><em>" + z[2] + "</em></li>"; }).join("");
    var sp = fgChart(f.hist, sc, f.asof, 300, 64, "3 derniers mois");
    var v = fred("VIXCLS"), vx = "";
    if (v && typeof v.v === "number") {
      var vz = vixZone(v.v), lo = 10, hi = 45, pc = function (t) { return Math.max(0, Math.min(100, (t - lo) / (hi - lo) * 100)).toFixed(1); };
      vx = '<div class="mbvix"><div class="mbvixh"><small>VIX, peur des actions</small><b class="num" style="color:' + vz[3] + '">' + mbF(v.v, 1) + "</b><em>" + vz[2] + '</em><span class="num">' + shortD(v.asof) + '</span></div><div class="mbvixbar">' +
        VIX_Z.map(function (z) { return '<i style="left:' + pc(z[0]) + "%;width:" + (pc(Math.min(z[1], hi)) - pc(z[0])).toFixed(1) + "%;background:" + z[3] + '"></i>'; }).join("") + '<b style="left:' + pc(v.v) + '%"></b></div><div class="mbvixl num"><span style="left:' + pc(15) + '%">15</span><span style="left:' + pc(20) + '%">20</span><span style="left:' + pc(30) + '%">30</span></div><p class="hint">Repères usuels : sous 15 calme, 15 à 20 normal, 20 à 30 nervosité, plus de 30 panique.</p></div>';
    }
    return '<div class="mbsent"><div class="mbfgh"><small>Peur et avidité (CNN)</small><span class="num">' + shortD(f.asof) + '</span></div><div class="mbfgtop"><div class="mbfgg">' + gauge + '<div class="mbfgv"><b class="num" style="color:' + Z[3] + '">' + Math.round(sc) + '</b><em style="color:' + Z[3] + '">' + Z[2] + '</em></div></div><ul class="mbfgl">' + hist + "</ul></div>" +
      '<div class="mbfgleg">' + FG_Z.map(function (z) { return '<span><i style="background:' + z[3] + '"></i>' + z[2] + " " + z[0] + "–" + z[1] + "</span>"; }).join("") + "</div>" + sp + vx + "</div>";
  }
  function mbAgenda() {
    var c = CAL(); if (!c || !c.events) return "";
    var day = function (t) { return new Date(t).toLocaleDateString("fr-CA", { timeZone: KIN }); }, now = Date.now(), today = day(now);
    var E = c.events.map(function (e, ix) { return { e: e, ix: ix, t: Date.parse(e.d) }; }).filter(function (x) { return !x.e.hol && !isNaN(x.t) && /High|Medium/.test(calImpOf(x.e)) && day(x.t) >= today; }).sort(function (a, b) { return a.t - b.t; });
    if (!E.length) return '<p class="hint">Aucune publication à impact moyen ou fort à venir dans le calendrier.</p>';
    var D = day(E[0].t), L = E.filter(function (x) { return day(x.t) === D; }), isToday = D === today;
    var hm = function (t) { var p = new Date(t).toLocaleTimeString("fr-FR", { timeZone: KIN, hour: "2-digit", minute: "2-digit" }).split(":"); return +p[0] * 60 + +p[1]; };
    var lo = Math.max(0, Math.min.apply(null, L.map(function (x) { return hm(x.t); })) - 60), hi = Math.min(1440, Math.max.apply(null, L.map(function (x) { return hm(x.t); })) + 60), span = Math.max(120, hi - lo), pos = function (m) { return ((m - lo) / span * 100).toFixed(2); };
    var ticks = ""; for (var m = Math.ceil(lo / 60) * 60; m <= lo + span; m += 60) ticks += '<i style="left:' + pos(m) + '%"><u>' + String(m / 60 % 24).padStart(2, "0") + "h</u></i>";
    var ends = [], CW = 25, lane = {}, dots = L.map(function (x) { var m = hm(x.t), ps = +pos(m), right = ps > 100 - CW, st = right ? ps - CW : ps, ln = 0; while (ends[ln] !== undefined && ends[ln] > st) ln++; ends[ln] = st + CW + 1; lane[ln] = 1; var hi_ = calImpOf(x.e) === "High", f = frEvent(x.e.t).t, a = numOf(x.e.a), fv = numOf(x.e.f), g = a !== null && fv !== null ? calGood(x.e, a, fv) : null;
      return '<button type="button" class="mbev ' + (hi_ ? "hi" : "md") + (g === null ? "" : g > 0 ? " good" : g < 0 ? " bad" : " flat") + (right ? " rt" : "") + '" style="left:' + pos(m) + "%;--ln:" + ln + '" data-det="ev:' + x.ix + '" title="' + esc(new Date(x.t).toLocaleTimeString("fr-FR", { timeZone: KIN, hour: "2-digit", minute: "2-digit" }) + " · " + x.e.c + " · " + f + (x.e.a ? " · publié " + x.e.a : x.e.f ? " · prévu " + x.e.f : "")) + '"><span class="num">' + new Date(x.t).toLocaleTimeString("fr-FR", { timeZone: KIN, hour: "2-digit", minute: "2-digit" }) + "</span>" + calFlag(x.e.c) + "<b>" + esc(f.length > 34 ? f.slice(0, 32) + "…" : f) + "</b></button>"; }).join("");
    var nowM = hm(now), nowL = isToday && nowM >= lo && nowM <= lo + span ? '<div class="mbnow" style="left:' + pos(nowM) + '%"><em>maintenant</em></div>' : "";
    var lbl = new Date(E[0].t).toLocaleDateString("fr-FR", { timeZone: KIN, weekday: "long", day: "numeric", month: "long" }), maxLn = Object.keys(lane).length;
    return '<div class="mbag"><div class="mbagh"><small>' + (isToday ? "Publications d'aujourd'hui" : "Prochaine journée de publications") + "</small><b>" + lbl.charAt(0).toUpperCase() + lbl.slice(1) + '</b><span class="num" data-bccd="' + E.filter(function (x) { return x.t > now; }).concat([{ t: now }])[0].t + '"></span></div>' +
      '<div class="mbtl" style="--lanes:' + maxLn + '"><div class="mbax">' + ticks + "</div>" + dots + nowL + "</div>" +
      '<p class="hint">' + L.length + " publication" + (L.length > 1 ? "s" : "") + " à impact moyen ou fort, heure de Kinshasa (rouge = fort). Touchez une publication pour sa fiche.</p></div>";
  }
  function mbHero() {
    if (!AUTO || !AUTO.daily) return '<p class="hint">En attente des données du robot.</p>';
    var d = new Date().toLocaleDateString("fr-FR", { timeZone: KIN, weekday: "long", day: "numeric", month: "long" });
    return '<div class="mbhero"><div class="mbhead"><div><h2>Briefing · ' + d + '</h2><small><span class="bclive"></span>la séance en un coup d\'œil · heure de Kinshasa · glissez sur une courbe pour lire un jour</small></div>' +
      '<div class="mbps" role="group" aria-label="Période des courbes">' + MB_P.map(function (p) { return '<button type="button" data-mbp="' + p[0] + '"' + (p[0] === MB.p ? ' class="on"' : "") + ">" + p[1] + "</button>"; }).join("") + "</div></div>" +
      '<div class="mbgrid">' + MB_K.map(mbTile).join("") + "</div>" +
      '<div class="mbrow">' + mbFg() + mbAgenda() + "</div></div>";
  }
  function mbRender() { var b = $("mbx"); if (!b) return; b.innerHTML = mbHero(); bcCount(b.querySelector(".mbgrid")); }
  document.addEventListener("click", function (e) { var b = e.target.closest && e.target.closest("[data-mbp]"); if (!b) return; MB.p = b.dataset.mbp; try { localStorage.setItem("mf-mb", JSON.stringify(MB)); } catch (x) {} var g = $("mbx") && $("mbx").querySelector(".mbgrid"); if (!g) return mbRender(); g.innerHTML = MB_K.map(mbTile).join(""); g.classList.add("nofx"); [].forEach.call($("mbx").querySelectorAll("[data-mbp]"), function (x) { x.classList.toggle("on", x === b); }); });
