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
    var al = geoAlerts(g).slice(0, 4), gp = g.gpr && g.gpr.d && g.gpr.d[g.gpr.d.length - 1];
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
  taView = "tv"; /* 3 déc. 2026 : seul le graphique TradingView est gardé (demande de l'utilisateur) */
  try { taDraws = JSON.parse(localStorage.getItem("mf-tadraw") || "{}") || {}; } catch (e) { taDraws = {}; }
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
    [["ma20", 20], ["ma50", 50], ["ma100", 100]].forEach(function (m) { var x = R[m[0]][n - 1]; if (x === null) out.push({ t: "Moyenne " + m[1] + " : historique trop court (" + n + " " + u + ").", d: 0 }); else { var dv = (p / x - 1) * 100; out.push({ t: "Prix " + (dv >= 0 ? "au-dessus de" : "sous") + " la moyenne " + m[1] + " (" + pct(dv) + ").", d: dv > 0.1 ? 1 : dv < -0.1 ? -1 : 0, k: m[0] }); } });
    var r = R.rsi[n - 1]; if (r !== null) out.push({ t: "RSI 14 à " + Math.round(r) + (r >= 70 ? " : zone de surachat (le prix a beaucoup monté, risque de pause)." : r <= 30 ? " : zone de survente (le prix a beaucoup baissé, risque de rebond)." : r >= 50 ? " : élan plutôt acheteur." : " : élan plutôt vendeur."), d: r >= 70 ? -1 : r <= 30 ? 1 : r >= 55 ? 1 : r <= 45 ? -1 : 0, k: "rsi" });
    var bu = R.bb.up[n - 1], bl = R.bb.lo[n - 1]; if (bu !== null) { var pb = (p - bl) / (bu - bl) * 100; out.push({ t: "Bollinger : prix à " + Math.round(pb) + " % de la bande (0 = bande basse, 100 = bande haute)" + (pb > 100 ? ", sorti par le haut." : pb < 0 ? ", sorti par le bas." : ".") + " Largeur " + fmtN((bu - bl) / R.bb.m[n - 1] * 100, 2) + " % du prix.", d: pb > 100 ? -1 : pb < 0 ? 1 : 0, k: "bb" }); }
    var M = R.macd, mh = M.h[n - 1], mp = M.h[n - 2]; if (mh !== null && mp !== null) out.push({ t: "MACD " + (mh >= 0 ? "au-dessus de" : "sous") + " son signal" + ((mh >= 0) !== (mp >= 0) ? " (croisement sur la dernière bougie)" : "") + (Math.abs(mh) > Math.abs(mp) ? ", écart qui grandit." : ", écart qui se réduit."), d: mh > 0 ? 1 : mh < 0 ? -1 : 0, k: "macd" });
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
    if (taView === "tv") { setTimeout(taMountTv, 0); return '<div class="cfhead"><select data-tasym="1" aria-label="Marché">' + opts + '</select></div><div class="tatvbox"></div><p class="tatvnote">Graphique TradingView (gratuit) : choisissez le marché ci-dessus ou dans le graphique ; unité de temps, indicateurs (bouton « Indicateurs ») et outils de dessin (barre de gauche) sont dans le graphique. Sans compte TradingView, les dessins ne sont pas gardés d\'une visite à l\'autre.</p>'; }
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
  document.addEventListener("change", function (e) { if (e.target.dataset && e.target.dataset.tasym) { taSym = e.target.value; taSave(); taForce = true; renderDashBlock("ta"); taForce = false; } });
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
  function pollNewsDirect() {
    LN.wait = LN.wait || {};
    var jobs = LN_SRC.map(function (s) {
      if (LN.wait[s[0]] && Date.now() < LN.wait[s[0]]) return Promise.resolve(LN.cache && LN.cache[s[0]] || null);
      return lnGet(s[1]).then(function (x) { LN.ok[s[0]] = 1; LN.wait[s[0]] = 0; var L = lnParse(x, s[0], s[2]); LN.cache = LN.cache || {}; LN.cache[s[0]] = L; return L; }).catch(function () { LN.ok[s[0]] = 0; LN.wait[s[0]] = Date.now() + 5 * 6e4; return LN.cache && LN.cache[s[0]] || null; });
    });
    if (Date.now() - LN.il > 5 * 6e4) {
      LN.il = Date.now();
      jobs.push(lnGet("https://api.rss2json.com/v1/api.json?rss_url=" + encodeURIComponent("https://investinglive.com/feed/")).then(function (x) {
        var j = JSON.parse(x); LN.ok.investingLive = 1;
        LN.full = LN.full || {}; (j.items || []).forEach(function (i) { if (i.link && i.content) LN.full[i.link] = i.content; });
        LN.ilItems = (j.items || []).map(function (i) { var ts = Date.parse(String(i.pubDate).replace(" ", "T") + "Z"); return isNaN(ts) ? null : { t: i.title, x: String(i.description || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 600), l: i.link, ts: new Date(ts).toISOString().slice(0, 16) + "Z", d: new Date(ts).toISOString().slice(0, 10), src: "investingLive", k: "marchés", u: LN_URG.test(i.title), a: lnTag(i.title), live: 1 }; }).filter(Boolean);
        return null;
      }).catch(function () { LN.ok.investingLive = 0; return null; }));
    }
    Promise.all(jobs).then(function (all) {
      var seen = {}, out = [];
      all.concat([LN.ilItems || []]).forEach(function (L) { (L || []).forEach(function (x) { var key = x.t.toLowerCase().replace(/\W+/g, " ").trim().slice(0, 70); if (!seen[key]) { seen[key] = 1; out.push(x); } }); });
      LN.via = "direct"; lnDone(out);
    });
  }
  function lnDone(out) {
    if (!out.length && LN.items.length) return;
    out.sort(function (a, b) { return Date.parse(b.ts) - Date.parse(a.ts); });
    LN.items = out.slice(0, 320); LN.at = Date.now();
    nwAuto();
    renderTicker(); renderDashBlock("flash"); renderDashBlock("recap"); renderDashBlock("wlive"); renderDashBlock("essentiel"); renderDashBlock("articles"); renderDashBlock("fj"); renderDashBlock("jour");
  }
  /* 3 déc. 2026 : le fil en direct passe par le relais du terminal (9 flux lus côté serveur, une fois par minute pour tous).
     Si le relais ne répond pas, retour 3 minutes à l'ancienne lecture directe par le navigateur. */
  var MF_RELAY = "https://macro-agent.philippembulu1.workers.dev";
  function pollNews() {
    if (document.hidden) return;
    if (LN.relayOff && Date.now() < LN.relayOff) return pollNewsDirect();
    lnGet(MF_RELAY + "/n", 12000).then(function (x) {
      var j = JSON.parse(x); if (!j.items || j.items.length < 5) throw new Error("vide");
      LN.g = LN.g || {}; LN.g[0] = j; LN.via = "relais"; LN.relayAt = j.at; lnRelay();
    }).catch(function () { LN.relayOff = Date.now() + 3 * 6e4; pollNewsDirect(); });
    /* 21 déc. 2026 : Reuters, AP, The Guardian, BBC Monde, France 24, NPR, Bloomberg Économie et Politique aussi en direct (avant : robot seul).
       22 déc. 2026 : groupe 3 = Action Forex, FXEmpire, Investing.com, MarketPulse, DW ; groupe 4 = dépêches Reuters republiées par Investing.com.
       Un groupe en panne garde sa dernière réponse 15 min ; le robot reste la 2e source. */
    [1, 2, 3, 4].forEach(function (g) { lnGet(MF_RELAY + "/n?g=" + g, 15000).then(function (x) { var j = JSON.parse(x); if (!j.items || !j.items.length) return; LN.g = LN.g || {}; LN.g[g] = j; if (LN.via === "relais" && LN.g[0]) lnRelay(); }).catch(function () { /* groupe suivant à la prochaine minute */ }); });
  }
  function lnRelay() {
      var ok = {}, seen = {}, out = [], all = [];
      [0, 1, 2, 3, 4].forEach(function (g) { var j = LN.g[g]; if (!j || (g && Date.now() - j.at > 15 * 6e4)) return; all = all.concat(j.items); Object.keys(j.ok || {}).forEach(function (k) { if (k === "Reuters + AP") return; /* Google refuse par moments le relais : le robot fournit alors Reuters et AP */ ok[k] = typeof j.ok[k] === "number" && j.ok[k] > 0 ? 1 : 0; }); });
      LN.ok = ok;
      all.forEach(function (i) { if (/^(Reuters|AP News)$/.test(i.src) && !NEWS_REL.test(i.t)) return; /* fil complet de l'agence : sujets de marché et géopolitique seulement */
        var x = { t: i.t, x: i.x || "", l: i.l, ts: i.ts, d: String(i.ts).slice(0, 10), src: i.src, k: i.k, u: LN_URG.test(i.t), a: lnTag(i.t), live: 1 };
        if (!newsRelevant(x)) return; var key = x.t.toLowerCase().replace(/\W+/g, " ").trim().slice(0, 70); if (!seen[key]) { seen[key] = 1; out.push(x); } });
      lnDone(out);
  }
  /* 18 déc. 2026 (demande : « les articles à la sortie de chaque article ») : quand la page Actualités est ouverte, les flux des
     « Articles du jour » sont relus par le relais (5 groupes, un toutes les 12 s : chaque source une fois par minute). Un nouvel
     article s'ajoute tout de suite à la liste du robot (sans doublon) ; le robot le reprend ensuite à son passage. */
  var LA = { items: {}, ok: {}, at: 0, g: 0 };
  function laKey(t) { return "k:" + String(t || "").toLowerCase().replace(/\W+/g, " ").trim().slice(0, 70); }
  function laSince() { var t = Date.now(), left = 36; while (left > 0) { t -= 36e5; var w = new Date(t).getUTCDay(); if (w !== 0 && w !== 6) left--; } return new Date(t).toISOString().slice(0, 16) + "Z"; }
  function laMerge() {
    if (!AUTO) return 0; var A = AUTO.articles = AUTO.articles || [], seen = {}, n = 0, lim = laSince();
    A.forEach(function (x) { seen[x.l] = 1; seen[laKey(x.t)] = 1; });
    Object.keys(LA.items).forEach(function (l) { var x = LA.items[l]; if (seen[x.l] || seen[laKey(x.t)] || x.ts < lim || nwOff(x.t)) return; A.push(x); seen[x.l] = 1; seen[laKey(x.t)] = 1; n++; });
    if (n) A.sort(function (a, b) { return (b.ts || "") < (a.ts || "") ? -1 : (b.ts || "") > (a.ts || "") ? 1 : 0; });
    return n;
  }
  function pollArtsAll() { for (var k = 0; k < 5; k++) setTimeout(function () { pollArts(true); }, k * 700); } /* ouverture du site, retour sur l'onglet, page Actualités : les 5 groupes tout de suite */
  function pollArts(now) {
    if (document.hidden) return;
    /* 21 déc. 2026 (demande : « pas être en retard ») : relus sur toutes les pages. Page Actualités : chaque source une fois par minute ; ailleurs : toutes les 3 minutes. */
    LA.n = (LA.n || 0) + 1; if (!now && curBr !== "actus" && LA.n % 3) return;
    var g = LA.g; LA.g = (LA.g + 1) % 5;
    lnGet(MF_RELAY + "/art?g=" + g, 15000).then(function (x) {
      var j = JSON.parse(x); if (!j.items) return;
      Object.keys(j.ok || {}).forEach(function (k) { LA.ok[k] = j.ok[k]; }); LA.at = Date.now();
      j.items.forEach(function (i) { if (i.l && i.t && i.ts && !LA.items[i.l]) LA.items[i.l] = { t: i.t, l: i.l, x: i.x || "", ts: i.ts, d: String(i.ts).slice(0, 10), src: i.src, k: i.k, img: i.img || "", live: 1 }; });
      var lim = laSince(); Object.keys(LA.items).forEach(function (l) { if (LA.items[l].ts < lim) delete LA.items[l]; });
      if (laMerge()) { nwAuto(); renderTicker(); renderDashBlock("essentiel"); renderDashBlock("articles"); }
    }).catch(function () { /* relais injoignable : le robot reste la source (toutes les 15 min) */ });
  }
  setInterval(function () { pollArts(); }, 12000); setTimeout(pollArtsAll, 5000);
  /* traduction (21 déc. 2026) : Google directement depuis cet appareil (0,5 s) ; le relais ne sert plus que de secours, car Google limite
     l'adresse partagée de Cloudflare (429). Si Google refuse cet appareil, le relais passe en premier pendant 10 minutes. */
  var GTX_KO = 0;
  function gtxGet(q, sl, ms) {
    var eq = encodeURIComponent(q), T = ms || 10000;
    var chk = function (via) { return function (r) { if (String(r).charAt(0) !== "[") throw new Error(via); TRX.via[via] = (TRX.via[via] || 0) + 1; return r; }; };
    var direct = function () { return lnGet("https://translate.googleapis.com/translate_a/single?client=gtx&sl=" + sl + "&tl=fr&dt=t&q=" + eq, T).then(chk("direct")).then(function (r) { GTX_KO = 0; return r; }, function (e) { GTX_KO = Date.now() + 10 * 6e4; throw e; }); };
    var relais = function () { return lnGet(MF_RELAY + "/t?sl=" + sl + "&q=" + eq, T).then(chk("relais")); };
    return Date.now() < GTX_KO ? relais().catch(direct) : direct().catch(relais);
  }
  /* 13 déc. 2026 : hors sujet pour un terminal de trading (sport, spectacle, faits divers), sauf si le titre parle aussi d'économie ; même règle que le robot */
  var NW_OFF = /\b(football|soccer|Premier League|Champions League|Europa League|La Liga|Serie A|Bundesliga|Ligue 1|World Cup|FIFA|UEFA|Ballon d.Or|goalkeeper|striker|midfielder|hat-?trick|penalty shoot-?out|transfer window|NFL|NBA|MLB|NHL|WNBA|Super Bowl|touchdown|quarterback|QB|playoffs?|tennis|Wimbledon|Roland[- ]Garros|Grand Slam|cricket|Ashes|rugby|Six Nations|Formula (One|1)|F1|Grand Prix|MotoGP|NASCAR|Olympics?|Olympic Games|Paralympic\w*|athletics|marathon|boxing|boxer|UFC|heavyweight title|golfer|PGA|LIV Golf|Ryder Cup|cyclist|Tour de France|snooker|darts|jockey|horse racing|Arsenal|Chelsea FC|Liverpool FC|Manchester United|Manchester City|Man Utd|Tottenham|Real Madrid|FC Barcelona|PSG|Bayern Munich|Juventus|Messi|Ronaldo|Mbapp\w*|Haaland|celebrit\w*|Hollywood|Oscars?|Grammys?|Emmys?|Golden Globes?|box office|red carpet|actor|actress|pop star|singer|rapper|album|film festival|TV series|reality (TV|show)|Eurovision|Kardashian\w*|Taylor Swift|Prince Harry|Meghan Markle|royal baby|horoscope|recipes?|crossword|Wordle|quiz|pantomime|fashion week|wedding|zoo|murder\w*|stabb\w*|rape[sd]?|sexual assault|manslaughter|inquest|serial killer|police hunt|knife attack|car crash|road crash|obituary|dies aged|died aged|funeral|coupe du monde|ligue des champions|jeux olympiques|meurtre|faits? divers)\b/i,
    NW_KEEP = /\b(econom\w*|GDP|inflation|tariffs?|sanctions?|central bank|interest rates?|currenc\w*|dollar|yen|bond yields?|oil prices?|recession|stocks?|shares|investors?|markets?|Wall Street|budget|deficit|sovereign)\b/i;
  function nwOff(t) { t = String(t || ""); if (/\([A-Z0-9]{1,8}\.[A-Z]{1,3}\)\s*\|/.test(t)) return true; /* fiche de cotation Reuters */ return NW_OFF.test(t) && !NW_KEEP.test(t); }
  /* 20 déc. 2026 (lenteur) : le fil complet est recalculé au plus une fois toutes les 5 s tant que rien ne change (il était refait des dizaines de fois par page) */
  var MF_ANC = { k: "", t: 0, v: null }, MF_ALC = { k: "", t: 0, v: null };
  function mfNewsKey() { var f = (AUTO && AUTO.flash) || [], a = (AUTO && AUTO.articles) || []; return LN.items.length + "|" + (LN.items[0] ? LN.items[0].l + LN.items[0].t : "") + "|" + (AUTO && AUTO.generated) + "|" + f.length + "|" + (f[0] ? f[0].l : "") + "|" + a.length; }
  function allNews() { var k = mfNewsKey(); if (MF_ANC.v && MF_ANC.k === k && Date.now() - MF_ANC.t < 5000) return MF_ANC.v.slice(); MF_ANC.v = allNewsRaw(); MF_ANC.k = k; MF_ANC.t = Date.now(); return MF_ANC.v.slice(); }
  function allNewsRaw() { /* fil direct + fil du robot, sans doublon, du plus récent au plus ancien */
    var seen = {}, out = [];
    /* 14 déc. 2026 : les articles géopolitiques (Reuters géopolitique, Al-Monitor) entrent aussi dans le fil : L'essentiel, filtre Géopolitique, bandeau, page Géopolitique */
    var GEOA = ((AUTO && AUTO.articles) || []).filter(function (x) { return x.k === "géopolitique" && x.t && x.l; }).map(function (x) { return Object.assign({}, x, { k: "monde", geo: true }); });
    LN.items.concat((AUTO && AUTO.flash) || [], GEOA).forEach(function (x) { if (/^FinancialJuice:\s*/i.test(x.t)) x.t = x.t.replace(/^FinancialJuice:\s*/i, ""); if (nwOff(x.t)) return; var key = String(x.t).toLowerCase().replace(/\W+/g, " ").trim().slice(0, 70); if (!seen[key]) { seen[key] = out.length + 1; out.push(x); } else { var o = out[seen[key] - 1]; if (o.live && /^https:\/\/news\.google\./.test(o.l) && !/^https:\/\/news\.google\./.test(x.l)) out[seen[key] - 1] = Object.assign({}, x, { live: 1, ts: o.ts, d: o.d }); /* même titre chez le robot : son lien réel et son résumé */ } });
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
    el.title = src ? "Lu par votre navigateur toutes les 60 s (" + Object.keys(LN.ok).filter(function (k) { return LN.ok[k]; }).join(", ") + ")" : "Fil du robot (toutes les 15 min en journée)";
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
  /* ---------- Graphiques du récap (refaits le 7 déc. 2026) : courbes lissées, survol avec heure et valeur, devises à mettre en avant ---------- */
  var RCX = { n: 0, hl: null };
  var RCX_DEC = { gold: 1, dxy: 2, EURUSD: 4, GBPUSD: 4, USDJPY: 2, AUDUSD: 4, nq: 0, es: 0, oil: 2, btc: 0, us10: 3 };
  /* l'animation de tracé ne se joue qu'au premier affichage ou après un clic, pas à chaque cotation */
  function rcxA() { var a = !RCX.at || Date.now() - RCX.at < 400 || (typeof UACT !== "undefined" && Date.now() - UACT < 900); if (!RCX.at) RCX.at = Date.now(); return a ? " rcx-ln" : ""; }
  function rcxHm(t) { return new Date(t).toLocaleTimeString("fr-FR", { timeZone: KIN, hour: "2-digit", minute: "2-digit" }); }
  function rcSpark(p, up, m) {
    var W = 220, H = 64, v = p.map(function (x) { return x[1]; }), mn = Math.min.apply(null, v), mx = Math.max.apply(null, v), n = v.length, r = (mx - mn) || Math.abs(mx) * 1e-4 || 1;
    var X = function (i) { return 4 + i / (n - 1) * (W - 8); }, Y = function (y) { return 6 + (mx - y) / r * (H - 14); };
    var P = v.map(function (y, i) { return [X(i), Y(y)]; }), d = kSmooth(P), col = up ? "#3fbf86" : "#e5586c", id = "rcg" + (++RCX.n);
    var hi = v.indexOf(mx), lo = v.indexOf(mn);
    var meta = esc(JSON.stringify({ t: p.map(function (x) { return x[0]; }), v: v, d: m ? (RCX_DEC[m.k] === undefined ? 2 : RCX_DEC[m.k]) : 2, pc: m ? m.pct : 1 }));
    return '<div class="rcx-sp"><svg class="rcsp2" viewBox="0 0 ' + W + " " + H + '" data-rcx="' + meta + '" aria-hidden="true"><defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + col + '" stop-opacity=".32"/><stop offset="1" stop-color="' + col + '" stop-opacity="0"/></linearGradient></defs>' +
      '<line x1="4" x2="' + (W - 4) + '" y1="' + Y(v[0]).toFixed(1) + '" y2="' + Y(v[0]).toFixed(1) + '" stroke="#5b564c" stroke-dasharray="3 3" stroke-width="1"/>' +
      '<path d="' + d + "L" + X(n - 1).toFixed(1) + " " + H + "L" + X(0).toFixed(1) + " " + H + 'Z" fill="url(#' + id + ')"/>' +
      '<path class="' + rcxA().trim() + '" d="' + d + '" fill="none" stroke="' + col + '" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" pathLength="1"/>' +
      (n > 3 ? '<circle cx="' + X(hi).toFixed(1) + '" cy="' + Y(mx).toFixed(1) + '" r="2.2" fill="#f6f1e6" opacity=".7"/><circle cx="' + X(lo).toFixed(1) + '" cy="' + Y(mn).toFixed(1) + '" r="2.2" fill="#f6f1e6" opacity=".7"/>' : "") +
      '<circle cx="' + X(n - 1).toFixed(1) + '" cy="' + Y(v[n - 1]).toFixed(1) + '" r="3.2" fill="' + col + '" stroke="#0b0a09" stroke-width="1.5"/><g class="rcx-cur"></g></svg>' +
      '<div class="rcx-cap num">' + rcxHm(p[0][0]) + " → " + rcxHm(p[n - 1][0]) + " · haut " + fmtN(mx, m ? RCX_DEC[m.k] : 2) + " · bas " + fmtN(mn, m ? RCX_DEC[m.k] : 2) + "</div></div>";
  }
  function rcStrSvg(ST) {
    var W = 720, H = 270, pl = 44, pr = 96, top = 12, bot = 26, n = ST.t.length, all = [];
    TA_CUR.forEach(function (c) { all = all.concat(ST.L[c]); });
    var mx = Math.max(0.05, Math.max.apply(null, all.map(Math.abs))) * 1.12, X = function (i) { return pl + i / (n - 1) * (W - pl - pr); }, Y = function (v) { return top + (mx - v) / (2 * mx) * (H - top - bot); };
    var ends = TA_CUR.map(function (c) { return [c, ST.L[c][n - 1]]; }).sort(function (a, b) { return b[1] - a[1]; });
    var hl = RCX.hl && TA_CUR.indexOf(RCX.hl) >= 0 ? [RCX.hl] : [ends[0][0], ends[7][0]];
    var stp = [0.05, 0.1, 0.2, 0.25, 0.5, 1, 2].filter(function (s) { return mx / s <= 3; })[0] || 2, g = "";
    for (var k = -Math.floor(mx / stp); k <= Math.floor(mx / stp); k++) { var y = Y(k * stp); g += '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + y.toFixed(1) + '" y2="' + y.toFixed(1) + '" stroke="' + (k ? "rgba(255,255,255,.05)" : "#3a362e") + '"' + (k ? "" : ' stroke-dasharray="4 4"') + '/><text x="' + (pl - 6) + '" y="' + (y + 4).toFixed(1) + '" text-anchor="end" class="rcx-ax">' + (k > 0 ? "+" : k < 0 ? "−" : "") + fmt(Math.abs(k * stp), stp < 0.1 ? 2 : 1) + "</text>"; }
    var every = Math.max(1, Math.ceil(n / 9));
    ST.t.forEach(function (t, i) { if (i % every && i !== n - 1) return; g += '<text x="' + X(i).toFixed(1) + '" y="' + (H - 7) + '" text-anchor="middle" class="rcx-ax">' + rcxHm(t) + "</text>"; });
    var anim = rcxA().trim();
    var lines = TA_CUR.map(function (c) { var on = hl.indexOf(c) >= 0; return '<path class="' + anim + (on ? " on" : "") + '" d="' + kSmooth(ST.L[c].map(function (v, i) { return [X(i), Y(v)]; })) + '" fill="none" stroke="' + RC_COL[c] + '" stroke-width="' + (on ? 2.8 : 1.4) + '" opacity="' + (on ? 1 : 0.32) + '" stroke-linejoin="round" stroke-linecap="round" pathLength="1"/>'; });
    /* les courbes mises en avant sont dessinées en dernier, au-dessus des autres */
    lines = TA_CUR.map(function (c, i) { return [hl.indexOf(c) >= 0 ? 1 : 0, lines[i]]; }).sort(function (a, b) { return a[0] - b[0]; }).map(function (x) { return x[1]; }).join("");
    var lab = [], lastY = -99;
    ends.forEach(function (e) { var y = Math.max(Y(e[1]), lastY + 15); lastY = y; lab.push([e[0], y, e[1]]); });
    var tags = lab.map(function (l) { var on = hl.indexOf(l[0]) >= 0, w = 82, x = W - pr + 8; return '<g opacity="' + (on ? 1 : 0.6) + '"><rect x="' + x + '" y="' + (l[1] - 7).toFixed(1) + '" width="' + w + '" height="14" rx="4" fill="' + (on ? RC_COL[l[0]] : "#161512") + '" stroke="' + RC_COL[l[0]] + '" stroke-width="' + (on ? 0 : 1) + '"/><text x="' + (x + 6) + '" y="' + (l[1] + 3.5).toFixed(1) + '" class="rcx-tg" style="fill:' + (on ? "#0b0a09" : RC_COL[l[0]]) + '">' + l[0] + " " + (l[2] >= 0 ? "+" : "−") + fmt(Math.abs(l[2]), 2) + " %</text></g>"; }).join("");
    var meta = esc(JSON.stringify({ t: ST.t, L: ST.L, pl: pl, pr: pr, W: W, H: H, top: top, bot: bot, mx: mx }));
    var chips = '<div class="rcx-chips" role="group" aria-label="Devise à mettre en avant"><button type="button" data-rcxh="" aria-pressed="' + !RCX.hl + '">Plus forte et plus faible</button>' + TA_CUR.map(function (c) { return '<button type="button" data-rcxh="' + c + '" aria-pressed="' + (RCX.hl === c) + '"><i style="background:' + RC_COL[c] + '"></i>' + c + "</button>"; }).join("") + "</div>";
    return chips + '<div class="rcx-wrap"><svg class="rcstr2" viewBox="0 0 ' + W + " " + H + '" data-rcx="' + meta + '" role="img" aria-label="Force des devises pendant la session">' + g + lines + tags + '<g class="rcx-cur"></g></svg><div class="rcx-tip" hidden></div></div>' +
      '<p class="rcx-note">Au-dessus de 0 : la devise a gagné face à la moyenne des 8. Survolez pour lire chaque heure ; touchez une devise pour la suivre.</p>';
  }
  /* survol (souris ou doigt) des graphiques du récap */
  function rcxMove(e) {
    var svg = e.target.closest && e.target.closest(".rcsp2, .rcstr2"); if (!svg) return;
    var M; try { M = JSON.parse(svg.getAttribute("data-rcx")); } catch (x) { return; }
    var r = svg.getBoundingClientRect(), vb = svg.viewBox.baseVal, px = ((e.touches ? e.touches[0].clientX : e.clientX) - r.left) / r.width * vb.width, cur = svg.querySelector(".rcx-cur");
    if (svg.classList.contains("rcsp2")) {
      var n = M.v.length, i = Math.max(0, Math.min(n - 1, Math.round((px - 4) / (vb.width - 8) * (n - 1)))), mn = Math.min.apply(null, M.v), mx = Math.max.apply(null, M.v), rr = (mx - mn) || Math.abs(mx) * 1e-4 || 1;
      var x = 4 + i / (n - 1) * (vb.width - 8), y = 6 + (mx - M.v[i]) / rr * (vb.height - 14);
      cur.innerHTML = '<line x1="' + x.toFixed(1) + '" x2="' + x.toFixed(1) + '" y1="0" y2="' + vb.height + '" stroke="#f2b01e" stroke-width="1" opacity=".6"/><circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="3.5" fill="#f2b01e"/>';
      var ch = M.pc ? (M.v[i] / M.v[0] - 1) * 100 : (M.v[i] - M.v[0]) * 100, cap = svg.parentNode.querySelector(".rcx-cap");
      if (cap) { if (!cap.dataset.def) cap.dataset.def = cap.innerHTML; cap.innerHTML = "<b>" + rcxHm(M.t[i]) + "</b> · " + fmtN(M.v[i], M.d) + ' · <span class="' + (ch >= 0 ? "up" : "down") + '">' + (ch >= 0 ? "+" : "−") + fmt(Math.abs(ch), M.pc ? 2 : 1) + (M.pc ? " %" : " pb") + "</span> depuis le début"; }
      return;
    }
    var nn = M.t.length, j = Math.max(0, Math.min(nn - 1, Math.round((px - M.pl) / (M.W - M.pl - M.pr) * (nn - 1)))), xx = M.pl + j / (nn - 1) * (M.W - M.pl - M.pr);
    var Yv = function (v) { return M.top + (M.mx - v) / (2 * M.mx) * (M.H - M.top - M.bot); };
    cur.innerHTML = '<line x1="' + xx.toFixed(1) + '" x2="' + xx.toFixed(1) + '" y1="' + M.top + '" y2="' + (M.H - M.bot) + '" stroke="#f2b01e" stroke-width="1" opacity=".55" stroke-dasharray="3 3"/>' + TA_CUR.map(function (c) { return '<circle cx="' + xx.toFixed(1) + '" cy="' + Yv(M.L[c][j]).toFixed(1) + '" r="3" fill="' + RC_COL[c] + '"/>'; }).join("");
    var tip = svg.parentNode.querySelector(".rcx-tip"); if (!tip) return;
    tip.innerHTML = "<em>" + rcxHm(M.t[j]) + " (Kinshasa)</em>" + TA_CUR.map(function (c) { return [c, M.L[c][j]]; }).sort(function (a, b) { return b[1] - a[1]; }).map(function (q) { return '<div><i style="background:' + RC_COL[q[0]] + '"></i>' + q[0] + '<b class="num ' + (q[1] >= 0 ? "up" : "down") + '">' + (q[1] >= 0 ? "+" : "−") + fmt(Math.abs(q[1]), 2) + " %</b></div>"; }).join("");
    tip.hidden = false; var left = xx / M.W * r.width; tip.style.left = (left > r.width * 0.6 ? left - tip.offsetWidth - 12 : left + 12) + "px";
  }
  function rcxOut(e) {
    var svg = e.target.closest && e.target.closest(".rcsp2, .rcstr2"); if (!svg || (e.relatedTarget && svg.contains(e.relatedTarget))) return;
    var cur = svg.querySelector(".rcx-cur"); if (cur) cur.innerHTML = "";
    var cap = svg.parentNode.querySelector(".rcx-cap"); if (cap && cap.dataset.def) cap.innerHTML = cap.dataset.def;
    var tip = svg.parentNode.querySelector(".rcx-tip"); if (tip) tip.hidden = true;
  }
  document.addEventListener("mousemove", rcxMove); document.addEventListener("mouseout", rcxOut);
  document.addEventListener("touchstart", rcxMove, { passive: true }); document.addEventListener("touchmove", rcxMove, { passive: true });
  document.addEventListener("click", function (e) { var t = e.target.closest && e.target.closest("[data-rcxh]"); if (!t) return; RCX.hl = t.dataset.rcxh || null; renderDashBlock("recap"); });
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
    var grid = M.length ? '<div class="rcgrid">' + M.map(function (m) { return '<div class="rccell"><div><small>' + m.n + '</small><b class="num ' + cls(m.ch) + '">' + (m.pct ? pct(m.ch) : (m.ch >= 0 ? "+" : "−") + fmt(Math.abs(m.ch), 1) + " pb") + "</b></div>" + rcSpark(m.p, m.ch >= 0, m) + "</div>"; }).join("") + "</div>" : "";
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

  /* ---------- Animation commune de tous les outils (7 déc. 2026) ----------
     Courbes qui se tracent, barres qui poussent, points et textes qui apparaissent, graphiques uPlot dévoilés de gauche à droite,
     cartes qui montent en douceur au défilement. Se joue à l'ouverture d'une page, après un clic, ou quand l'élément arrive à l'écran ;
     jamais lors des mises à jour automatiques d'un élément déjà visible (pas de clignotement toutes les 15 s). */
  var MX = { nav: Date.now(), q: [], raf: 0, io: null, seen: [] };
  var MX_CARD = ".dk-b, .dk-p, .dk-t, .dbf-c, .dbfa, .dbf-hero, .cvk-c, .pzcard, .rccell, .rcbox, .kst, .brblk > .dblk";
  var MX_EASE = "cubic-bezier(.25,.8,.25,1)";
  window.addEventListener("hashchange", function () { MX.nav = Date.now(); });
  function mxRecent() { return Date.now() - MX.nav < 1800 || (typeof UACT !== "undefined" && Date.now() - UACT < 1200); }
  function mxVisible(el) { if (!el.isConnected || el.offsetParent === null && getComputedStyle(el).position !== "fixed") return false; var r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && r.width > 0; }
  function mxFade(el, delay, dur) { try { el.animate([{ opacity: 0 }, { opacity: getComputedStyle(el).opacity || 1 }], { duration: dur || 500, delay: delay || 0, easing: "ease-out", fill: "backwards" }); } catch (e) { /* ancien navigateur */ } }
  function mxSvg(svg) {
    if (svg.__mx || svg.querySelector(".pzbar, .rcx-ln, .dr, .fd, .dbf-needle, .anafx")) return; svg.__mx = 1;
    var vb = svg.viewBox && svg.viewBox.baseVal, vw = vb && vb.width ? vb.width : svg.clientWidth || 300;
    var els = svg.querySelectorAll("path, polyline, polygon, line, rect, circle, text"); if (!els.length || els.length > 1200) return;
    var nb = 0;
    Array.prototype.forEach.call(els, function (el) {
      if (el.closest("defs, clipPath, mask, .rcx-cur, .xc")) return;
      var tag = el.tagName.toLowerCase(), cs = getComputedStyle(el), dashed = cs.strokeDasharray && cs.strokeDasharray !== "none";
      try {
        if ((tag === "path" || tag === "polyline") && cs.fill === "none" && cs.stroke !== "none" && !dashed) {
          var L = el.getTotalLength ? el.getTotalLength() : 0; if (L < 24) { mxFade(el, 200); return; }
          el.animate([{ strokeDasharray: L + " " + L, strokeDashoffset: L }, { strokeDasharray: L + " " + L, strokeDashoffset: 0 }], { duration: Math.min(1500, 700 + L * 0.6), easing: MX_EASE, fill: "backwards" });
        } else if (tag === "rect") {
          var bb = el.getBBox(); if (bb.width > vw * 0.45 || bb.height < 1.5) { mxFade(el, 0, 400); return; }
          el.animate([{ transform: "scaleY(0)", transformOrigin: "50% 100%", transformBox: "fill-box" }, { transform: "scaleY(1)", transformOrigin: "50% 100%", transformBox: "fill-box" }], { duration: 650, delay: Math.min(500, nb++ * 18), easing: MX_EASE, fill: "backwards" });
        } else if (tag === "path" || tag === "polygon") mxFade(el, 250, 900);   /* zones colorées sous les courbes */
        else if (tag === "circle") mxFade(el, 650, 400);
        else mxFade(el, tag === "text" ? 300 : 100, 500);
      } catch (e) { /* élément sans géométrie */ }
    });
  }
  function mxPlot(u) { if (u.__mx) return; u.__mx = 1; if (u.closest(".anafx")) return; try { u.animate([{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0 0 0)" }], { duration: 1000, easing: MX_EASE, fill: "backwards" }); } catch (e) { /* clip-path non animable */ } }
  function mxCard(el, i) { if (el.__mx) return; el.__mx = 1; try { el.animate([{ opacity: 0, transform: "translateY(18px) scale(.985)" }, { opacity: 1, transform: "none" }], { duration: 620, delay: Math.min(8, i || 0) * 55, easing: MX_EASE, fill: "backwards" }); } catch (e) { /* ancien navigateur */ } }
  function mxPlay(el, i) { if (el.tagName && el.tagName.toLowerCase() === "svg") mxSvg(el); else if (el.classList.contains("uplot")) mxPlot(el); else mxCard(el, i); }
  function mxTargets(root) {
    var out = [];
    var add = function (el) { if (out.indexOf(el) < 0) out.push(el); };
    var svgOk = function (s) { if (s.closest("button, a.btn, .bnav, header, nav, .rip")) return false; var vb = s.viewBox && s.viewBox.baseVal; return !!(vb && vb.width >= 90) || s.clientWidth >= 90; };
    if (root.matches) {
      if (root.matches("svg") && svgOk(root)) add(root);
      if (root.matches(".uplot")) add(root);
      if (root.matches(MX_CARD) && !root.closest(".panel")) add(root);
    }
    if (root.querySelectorAll) {
      Array.prototype.forEach.call(root.querySelectorAll("svg"), function (s) { if (svgOk(s) && !s.parentNode.closest("svg")) add(s); });
      Array.prototype.forEach.call(root.querySelectorAll(".uplot"), add);
      Array.prototype.forEach.call(root.querySelectorAll(MX_CARD), function (c) { if (!c.closest(".panel")) add(c); });
    }
    return out;
  }
  function mxFlush() {
    MX.raf = 0; var roots = MX.q; MX.q = []; var recent = mxRecent(), k = 0;
    roots.forEach(function (r) {
      if (!r.isConnected) return;
      mxTargets(r).forEach(function (el) {
        if (el.__mx) return;
        if (mxVisible(el)) { if (recent && !(el.matches && el.matches(MX_CARD))) mxPlay(el, k++); else el.__mx = 1; }   /* déjà à l'écran : seulement à l'ouverture d'une page (les cartes ont déjà leur entrée de page) */
        else if (MX.io) { MX.io.observe(el); MX.seen.push(el); }
      });
    });
  }
  if (!CALM && "MutationObserver" in window && Element.prototype.animate) {
    if ("IntersectionObserver" in window) MX.io = new IntersectionObserver(function (es) {
      var k = 0; es.forEach(function (x) { if (!x.isIntersecting) return; MX.io.unobserve(x.target); if (!x.target.__mx) mxPlay(x.target, k++); });
    }, { rootMargin: "0px 0px -6% 0px" });
    new MutationObserver(function (ms) {
      ms.forEach(function (m) { Array.prototype.forEach.call(m.addedNodes, function (n) { if (n.nodeType === 1) MX.q.push(n); }); });
      if (MX.q.length && !MX.raf) MX.raf = requestAnimationFrame(mxFlush);
    }).observe(document.body, { childList: true, subtree: true });
    /* ménage : les éléments remplacés avant d'avoir été vus ne restent pas surveillés */
    setInterval(function () { MX.seen = MX.seen.filter(function (el) { if (el.isConnected && !el.__mx) return true; if (MX.io) MX.io.unobserve(el); return false; }); }, 60000);
  }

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
    var m = {}, add = function (x, kind) { if (x && x.l && !m[x.l]) m[x.l] = { t: x.t, l: x.l, u: x.u, src: x.src || x.bank || "", ts: x.ts, d: x.d, x: x.x || "", a: x.a || [], kind: kind, bank: x.bank, v: x.v, asset: x.asset, rev: x.rev, alt: x.alt, alts: x.alts, img: x.img || "", img_src: x.img_src || "" }; };
    /* prévisions des banques relevées dans la presse (lien Google Actualités + adresse réelle trouvée par le robot) */
    ((AUTO && AUTO.consensus_auto) || []).forEach(function (c) { var src = (String(c.t).match(/ - ([^-]+)$/) || [])[1] || "presse"; add({ t: String(c.t).replace(/ - [^-]+$/, ""), l: c.l, u: c.u, src: src.trim(), d: c.d, x: "", a: c.asset === "gold" ? ["XAU", "USD"] : c.asset === "eurusd" ? ["EUR", "USD"] : ["USD"], bank: c.bank, v: c.v, asset: c.asset, rev: c.rev }, "prévision"); });
    allNews().forEach(function (x) { add(x, "news"); });
    ((AUTO && AUTO.analyses) || []).forEach(function (x) { add(x, "analyse"); });
    ((AUTO && AUTO.articles) || []).forEach(function (x) { if (!nwOff(x.t)) add(x, "article"); }); /* 13 déc. 2026 : articles du jour (source, résumé et photo dans le lecteur) */
    ((AUTO && AUTO.news) || []).forEach(function (x) { add(x, "banque"); });
    ((AUTO && AUTO.officials) || []).forEach(function (x) { add(x, "officiel"); if (x.full && m[x.l]) m[x.l].full = x.full; }); /* 7 déc. 2026 : texte récupéré par le robot (OMC) */
    var cbn = AUTO && AUTO.cb_news; if (cbn && !Array.isArray(cbn)) cbn = [].concat.apply([], Object.keys(cbn).map(function (k) { return Array.isArray(cbn[k]) ? cbn[k] : []; }));
    (Array.isArray(cbn) ? cbn : []).forEach(function (x) { add(x, "banque"); });
    ((AUTO && AUTO.videos) || []).forEach(function (v) { if (v.id) add({ t: v.t, l: "https://www.youtube.com/watch?v=" + v.id, src: v.ch, d: v.d }, "vidéo"); });
    return m;
  }
  function rdTr(txt) { /* traduction automatique en français (service Google gratuit, sans clé) ; repli : texte original */
    if (!txt) return Promise.resolve("");
    if (RD_TR[txt]) return Promise.resolve(RD_TR[txt]);
    return gtxGet(txt.slice(0, 1800), "auto", 9000).then(function (r) {
      var j = JSON.parse(r), out = (j[0] || []).map(function (p) { return p[0]; }).join("");
      if (!out) throw new Error("vide"); RD_TR[txt] = out; return out;
    });
  }
  function rdYt(u) { var m = String(u).match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([\w-]{11})/); return m ? m[1] : null; }
  /* ---------- Articles : lu / non lu, « à lire », médias / banques, et l'essentiel du jour (8 nov. 2026) ---------- */
  var ART = { f: "all", unread: false, star: {}, read: {} };
  try { ART.read = JSON.parse(localStorage.getItem("mf-read") || "{}") || {}; ART.star = JSON.parse(localStorage.getItem("mf-star") || "{}") || {}; } catch (e) { /* stockage indisponible */ }
  function artSave() { try { var k = Object.keys(ART.read); if (k.length > 3000) k.slice(0, k.length - 2500).forEach(function (x) { delete ART.read[x]; }); localStorage.setItem("mf-read", JSON.stringify(ART.read)); localStorage.setItem("mf-star", JSON.stringify(ART.star)); } catch (e) { /* stockage indisponible */ } }
  function artList() { var k = mfNewsKey() + "|" + ((AUTO && AUTO.analyses) || []).length + "|" + ((AUTO && AUTO.news) || []).length; if (MF_ALC.v && MF_ALC.k === k && Date.now() - MF_ALC.t < 5000) return MF_ALC.v.slice(); MF_ALC.v = artListRaw(); MF_ALC.k = k; MF_ALC.t = Date.now(); return MF_ALC.v.slice(); }
  function artListRaw() {
    var seen = {}, out = [];
    var add = function (x, kind) { if (!x || !x.l || seen[x.l]) return; seen[x.l] = 1; out.push({ t: x.t, l: x.l, x: x.x || "", src: x.src || x.bank || "", ts: x.ts || (x.d ? x.d + "T12:00Z" : null), a: x.a || [], u: x.u, img: x.img || "", kind: kind }); };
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
    return '<li class="artli-ph ' + (x.u ? "urg " : "") + (rd ? "artrd" : "artnew") + '">' + (typeof nwPh === "function" ? nwPh(x, "artth", "data-artl") : "") + '<span class="ft num">' + t.toLocaleString("fr-FR", { timeZone: KIN, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) + "</span>" +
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
  /* ==================== Géopolitique, nouvelle page (29 nov. 2026) ====================
     Vue d'ensemble → dossiers → fiche d'un dossier → outils et données. Titres pris seulement chez les agences et médias pro
     (Reuters, Bloomberg, AP, BBC, Guardian, Al Jazeera, DW, France 24, NPR, CNBC) et chez des sources officielles
     (journal du robot data/geo-journal.json, 90 jours). Aucun score affiché, aucun signal d'achat ou de vente. */
  var GJ = null, GJ_LOAD = 0, GX = { tab: "vue", f: { reg: "", cat: "", per: "7", st: "", q: "" }, prevSeen: null };
  try { GX.prevSeen = localStorage.getItem("mf-geo-seen"); GX.tab = localStorage.getItem("mf-geo-tab") || "jour"; } catch (e) { /* facultatif */ }
  var GX_PRO = /^(Reuters|Bloomberg|AP |AP$|AP News|AP Monde|BBC|The Guardian|Al Jazeera|DW|France 24|NPR|CNBC|Financial Times|AFP|Associated Press)/;
  function loadGJ() {
    if (GJ_LOAD === 1 || (GJ && Date.now() - GJ_LOAD < 10 * 6e4)) return; GJ_LOAD = 1;
    var p = Promise.reject(new Error("start")), t = Math.floor(Date.now() / 3e5);
    AUTO_URLS.forEach(function (u) { p = p.catch(function () { return fetch(u.replace("macro.json", "geo-journal.json") + "?t=" + t, { cache: "no-store" }).then(function (r) { if (!r.ok) throw new Error("http " + r.status); return r.json(); }).then(function (j) { if (!j || !j.it) throw new Error("format"); return j; }); }); });
    return p.then(function (j) { GJ = j; GJ_LOAD = Date.now(); gxPrecompute(renderGeoX); }).catch(function () { GJ_LOAD = Date.now(); renderGeoX(); });
  }
  /* Dossiers suivis : régions et catégories demandées. kw = mots du titre ; st = passages PortWatch ; as = actifs concernés */
  var GX_D = [
    { id: "iran", t: "Iran, Israël, Golfe et mer Rouge", reg: "Moyen-Orient et Afrique du Nord", cat: "Conflits armés", major: 1,
      kw: /\b(iran\w*|israel\w*|isra[eé]l\w*|gaza|hezbollah|leban\w*|liban\w*|houthis?|yemen\w*|y[eé]men\w*|red sea|mer rouge|hormuz|ormuz|saudi|saoudi\w*|riyadh|riyad|qatar\w*|syria\w*|syrie\w*|iraq\w*|irak\w*|tehran|t[eé]h[eé]ran|netanyahu|idf|west bank|cisjordanie)\b/i,
      cty: ["IRN", "ISR", "PSE", "LBN", "YEM", "SAU", "SYR", "IRQ"], st: ["Strait of Hormuz", "Bab el-Mandeb Strait", "Suez Canal"], res: "pétrole, gaz naturel liquéfié, fret entre l'Asie et l'Europe",
      as: [["BZ=F"], ["TTF=F"], ["GC=F"], ["DX-Y.NYB"], ["^TNX"]],
      tr: [["Énergie", "Une menace sur Ormuz ou sur les installations du Golfe fait monter la prime de risque du pétrole et du gaz.", "Trafic d'Ormuz en baisse durable, attaque confirmée sur une installation, ou sanctions sur les exportations."],
        ["Transport maritime", "Les attaques en mer Rouge détournent les navires par le cap de Bonne-Espérance : délais et coût du fret en hausse.", "Baisse du trafic de Bab el-Mandeb et de Suez, hausse au cap de Bonne-Espérance."],
        ["Inflation", "Un pétrole plus cher se transmet aux prix de l'énergie en quelques semaines.", "Hausse du Brent qui dure plusieurs semaines, pas un pic d'un jour."],
        ["Politique monétaire", "Un choc pétrolier durable peut retarder les baisses de taux ou justifier des hausses.", "Commentaires des banques centrales sur l'énergie."],
        ["Actifs refuges", "Une escalade confirmée attire souvent vers l'or et les obligations.", "Or en hausse le même jour sans autre explication (données, Fed)."]],
      sc: [["Désescalade", "cessez-le-feu annoncé par les parties, reprise du trafic d'Ormuz et de la mer Rouge", "nouvelles frappes, rupture des discussions"],
        ["Maintien", "incidents limités, trafic stable, pas de nouvelle sanction majeure", "attaque contre des installations pétrolières ou des navires"],
        ["Escalade", "frappes directes entre États, implication militaire américaine, menaces officielles sur Ormuz", "médiation acceptée, retrait annoncé"],
        ["Perturbation des flux", "trafic d'Ormuz ou de Bab el-Mandeb en forte baisse plusieurs semaines, assurances maritimes relevées", "trafic revenu à la normale"]],
      watch: ["Trafic d'Ormuz et de Bab el-Mandeb (données de la semaine)", "Déclarations officielles des États-Unis, d'Israël, de l'Iran et des Houthis", "Décisions de l'OPEP+ et prix du Brent"] },
    { id: "russie", t: "Russie, Ukraine, OTAN", reg: "Europe et Russie", cat: "Conflits armés", major: 1,
      kw: /\b(ukrain\w*|russia\w*|russie\w*|russe\w*|kremlin|putin|poutine|zelensk\w*|kyiv|kiev|moscow|moscou|nato|otan|crimea|crim[eé]e|donbas|donetsk|kharkiv|zaporizh\w*|belarus|bi[eé]lorussie)\b/i,
      cty: ["RUS", "UKR", "BLR"], st: ["Bosporus Strait", "Kerch Strait", "Oresund Strait"], res: "gaz européen, pétrole russe, blé, engrais, métaux",
      as: [["TTF=F"], ["BZ=F"], ["GC=F"], ["eur", 1], ["^TNX"]],
      tr: [["Énergie", "Les attaques sur les infrastructures et les sanctions sur le pétrole et le gaz russes pèsent sur l'offre européenne.", "Prix du gaz européen (TTF) en hausse, nouvelles sanctions énergétiques."],
        ["Commerce", "Blé, engrais et métaux transitent par la mer Noire et la Russie.", "Attaques sur les ports de la mer Noire, restrictions d'exportation."],
        ["Croissance", "Une énergie plus chère freine l'industrie européenne.", "Indicateurs d'activité européens (PMI) en baisse."],
        ["Actifs refuges", "Un risque d'extension du conflit à l'OTAN soutient l'or et pèse sur l'euro.", "Mouvement de l'or et de l'euro le jour de l'annonce."]],
      sc: [["Désescalade", "négociations officielles, cessez-le-feu signé et respecté", "reprise des offensives"],
        ["Maintien", "front stable, frappes régulières, sanctions inchangées", "percée militaire ou accord"],
        ["Escalade", "incident avec un pays de l'OTAN, mobilisation, nouvelles armes", "désescalade confirmée par les deux parties"],
        ["Perturbation des flux", "coupure d'un gazoduc ou d'un port majeur, sanctions sur le transport", "flux rétablis"]],
      watch: ["Prix du gaz européen", "Déclarations de l'OTAN et du Conseil de l'UE", "Nouvelles sanctions européennes et américaines"] },
    { id: "chine", t: "Chine, Taïwan, mer de Chine", reg: "Asie de l'Est et Pacifique", cat: "Rivalités entre grandes puissances", major: 1,
      kw: /\b(china|chinese|beijing|p[eé]kin|chine|chinois\w*|taiwan\w*|ta[iï]wan\w*|south china sea|mer de chine|xi jinping|philippin\w*|scarborough|pla navy|japan.{0,20}china)\b/i,
      cty: ["CHN", "TWN", "PHL", "JPN"], st: ["Taiwan Strait", "Luzon Strait", "Malacca Strait"], res: "semi-conducteurs, terres rares, commerce asiatique",
      as: [["GC=F"], ["DX-Y.NYB"], ["^GSPC"], ["nikkei", 1], ["copper", 1]],
      tr: [["Chaînes d'approvisionnement", "Taïwan produit une grande part des puces avancées : une tension militaire menace l'électronique mondiale.", "Exercices militaires autour de Taïwan, restrictions sur les puces."],
        ["Commerce", "Le détroit de Taïwan et Malacca portent une grande part du commerce asiatique.", "Baisse du trafic, inspections ou blocus."],
        ["Actifs refuges", "Une crise sino-américaine pèse sur les actions et soutient l'or.", "Baisse des bourses asiatiques et hausse de l'or le même jour."]],
      sc: [["Désescalade", "rencontre officielle, accord commercial, baisse des patrouilles", "nouveaux exercices"],
        ["Maintien", "patrouilles habituelles, déclarations sans mesure", "incident naval ou aérien"],
        ["Escalade", "exercices de blocus, incident armé, sanctions croisées", "canal diplomatique rouvert"],
        ["Perturbation des flux", "blocus ou inspection des navires, trafic du détroit en baisse", "trafic normal"]],
      watch: ["Exercices militaires annoncés autour de Taïwan", "Contrôles américains sur les puces", "Trafic du détroit de Taïwan"] },
    { id: "commerce", t: "Guerres commerciales et contrôles à l'export", reg: "Monde", cat: "Guerres commerciales", major: 1,
      kw: /\b(tariffs?|trade war|trade (deal|talks|truce|pact)|export controls?|export (ban|curbs?|restrictions?)|import (ban|curbs?)|duties|anti-dumping|countervailing|droits de douane|guerre commerciale|chips? (export|curbs?|ban)|rare earths?|terres rares|critical minerals?|entity list)\b/i,
      cty: ["USA", "CHN"], st: [], res: "semi-conducteurs, terres rares, acier, automobile, agriculture",
      as: [["DX-Y.NYB"], ["^GSPC"], ["GC=F"], ["copper", 1]],
      tr: [["Commerce", "Des droits de douane renchérissent les importations et réduisent les échanges.", "Mesure adoptée et date d'entrée en vigueur connue."],
        ["Inflation", "Les droits de douane se répercutent sur les prix à la consommation.", "Hausse des prix à l'importation dans les publications officielles."],
        ["Croissance", "Moins d'échanges et plus d'incertitude freinent l'investissement.", "Baisse des commandes (PMI) dans les pays visés."],
        ["Politique monétaire", "Les banques centrales doivent arbitrer entre inflation importée et croissance plus faible.", "Commentaires de la Fed ou de la BCE sur les droits de douane."]],
      sc: [["Désescalade", "accord signé, suspension des droits de douane", "nouvelle menace"],
        ["Maintien", "mesures en place, négociations en cours", "nouvelle mesure adoptée"],
        ["Escalade", "nouveaux droits adoptés, représailles", "trêve annoncée"],
        ["Perturbation des flux", "interdiction d'exporter un produit stratégique (puces, terres rares)", "licences accordées"]],
      watch: ["Statut des mesures annoncées : menace, adoptée ou appliquée", "Dates d'entrée en vigueur", "Mesures de rétorsion"] },
    { id: "energie", t: "OPEP+ et sécurité énergétique", reg: "Monde", cat: "Énergie et ressources", major: 0,
      kw: /\b(opec\+?|opep\+?|oil (output|production|supply|exports?)|production cuts?|pipelines?|ol[eé]oducs?|gazoducs?|lng|gnl|gas supply|refiner(y|ies) (attack|strike|fire)|energy security)\b/i,
      cty: [], st: ["Strait of Hormuz", "Suez Canal"], res: "pétrole, gaz", as: [["BZ=F"], ["CL=F"], ["TTF=F"]],
      tr: [["Énergie", "Une baisse de production ou une coupure d'oléoduc réduit l'offre et fait monter les prix.", "Décision officielle de l'OPEP+, incident confirmé sur une infrastructure."],
        ["Inflation", "Les prix de l'énergie pèsent directement sur l'inflation globale.", "Hausse durable du Brent et du gaz."]],
      watch: ["Réunions de l'OPEP+", "Incidents sur les oléoducs et gazoducs"] },
    { id: "coree", need: /\b(army|military|troops|soldiers|border|strikes?|attacks?|terror\w*|missiles?|clash\w*|ceasefire|killed|drones?|navy|naval|sanctions?|blockade|coup|invasion|rebels?|militants?|insurgents?|armée|frappes?|attaques?|attentat\w*|tués?|sanctions?|blocus|coup d.état|rebelles|cessez-le-feu)\b/i, t: "Péninsule coréenne", reg: "Asie de l'Est et Pacifique", cat: "Tensions militaires", major: 0,
      kw: /\b(north korea\w*|pyongyang|kim jong|cor[eé]e du nord|nord-cor[eé]\w*)\b/i, cty: ["PRK", "KOR"], st: ["Korea Strait", "Tsugaru Strait"], res: "semi-conducteurs (Corée du Sud), commerce asiatique",
      as: [["GC=F"], ["jpy", 1], ["nikkei", 1]],
      tr: [["Actifs refuges", "Un essai nucléaire ou un tir de missile soutient souvent le yen et l'or quelques heures.", "Tir confirmé par la Corée du Sud ou le Japon."]], watch: ["Tirs de missiles confirmés", "Déclarations de Séoul et Tokyo"] },
    { id: "asiesud", need: /\b(army|military|troops|soldiers|border|strikes?|attacks?|terror\w*|missiles?|clash\w*|ceasefire|killed|drones?|navy|naval|sanctions?|blockade|coup|invasion|rebels?|militants?|insurgents?|armée|frappes?|attaques?|attentat\w*|tués?|sanctions?|blocus|coup d.état|rebelles|cessez-le-feu)\b/i, t: "Inde, Pakistan, Afghanistan", reg: "Asie du Sud", cat: "Tensions militaires", major: 0,
      kw: /\b(india|indian (army|military)|pakistan\w*|kashmir|cachemire|afghan\w*|taliban|inde\b|new delhi|islamabad)\b/i, cty: ["IND", "PAK", "AFG"], st: [], res: "commerce, riz, textile",
      as: [["GC=F"], ["DX-Y.NYB"]], tr: [["Actifs refuges", "Une confrontation entre deux puissances nucléaires attire vers l'or.", "Frappes confirmées par les deux gouvernements."]], watch: ["Incidents au Cachemire", "Déclarations officielles"] },
    { id: "ameriques", need: /\b(army|military|troops|soldiers|border|strikes?|attacks?|terror\w*|missiles?|clash\w*|ceasefire|killed|drones?|navy|naval|sanctions?|blockade|coup|invasion|rebels?|militants?|insurgents?|armée|frappes?|attaques?|attentat\w*|tués?|sanctions?|blocus|coup d.état|rebelles|cessez-le-feu)\b/i, t: "Venezuela, Cuba et Amérique latine", reg: "États-Unis et Amériques", cat: "Crises politiques", major: 0,
      kw: /\b(venezuela\w*|maduro|caracas|cuba\w*|havana|la havane|colombia\w*|colombie|guyana|essequibo|panama canal|canal de panama|cartels?)\b/i, cty: ["VEN", "CUB", "COL", "MEX", "GUY"], st: ["Panama Canal", "Windward Passage", "Yucatan Channel"], res: "pétrole lourd vénézuélien, canal de Panama",
      as: [["CL=F"], ["DX-Y.NYB"]], tr: [["Énergie", "Les sanctions sur le pétrole vénézuélien jouent sur l'offre de brut lourd.", "Licences ou sanctions du Trésor américain."]], watch: ["Sanctions américaines (OFAC)", "Trafic du canal de Panama"] },
    { id: "afrique", need: /\b(army|military|troops|soldiers|border|strikes?|attacks?|terror\w*|missiles?|clash\w*|ceasefire|killed|drones?|navy|naval|sanctions?|blockade|coup|invasion|rebels?|militants?|insurgents?|armée|frappes?|attaques?|attentat\w*|tués?|sanctions?|blocus|coup d.état|rebelles|cessez-le-feu)\b/i, t: "Sahel, Soudan, Corne de l'Afrique, Libye", reg: "Afrique subsaharienne", cat: "Conflits armés", major: 0,
      kw: /\b(sudan\w*|soudan\w*|sahel|mali\b|niger\b|burkina|ethiopia\w*|[eé]thiopie|somali\w*|al-shabaab|libya\w*|libye\w*|congo\w*|rdc|m23|chad|tchad|eritrea\w*|[eé]rythr[eé]e)\b/i, cty: ["SDN", "SSD", "MLI", "NER", "BFA", "ETH", "SOM", "LBY", "COD", "TCD"], st: ["Bab el-Mandeb Strait"], res: "or, cobalt, uranium, pétrole libyen, cacao",
      as: [["BZ=F"], ["GC=F"]], tr: [["Matières premières", "Les conflits touchent l'or, le cobalt, l'uranium et le pétrole libyen.", "Arrêt confirmé d'une mine ou d'un terminal pétrolier."]], watch: ["Production pétrolière libyenne", "Coups d'État et sanctions"] },
    { id: "arctique", t: "Arctique et Groenland", reg: "Arctique", cat: "Rivalités entre grandes puissances", major: 0,
      kw: /\b(arctic|arctique|greenland|groenland|svalbard|northern sea route|route maritime du nord|bering)\b/i, cty: [], st: ["Bering Strait"], res: "routes maritimes du nord, minerais, hydrocarbures",
      as: [], tr: [["Ressources stratégiques", "Les minerais et routes arctiques deviennent un enjeu entre grandes puissances.", "Accords ou déploiements militaires officiels."]], watch: ["Déclarations sur le Groenland", "Activité militaire dans l'Arctique"] },
    { id: "asiec", need: /\b(army|military|troops|soldiers|border|strikes?|attacks?|terror\w*|missiles?|clash\w*|ceasefire|killed|drones?|navy|naval|sanctions?|blockade|coup|invasion|rebels?|militants?|insurgents?|armée|frappes?|attaques?|attentat\w*|tués?|sanctions?|blocus|coup d.état|rebelles|cessez-le-feu)\b/i, t: "Asie centrale et Caucase", reg: "Asie centrale", cat: "Tensions militaires", major: 0,
      kw: /\b(kazakh\w*|uzbek\w*|kyrgyz\w*|tajik\w*|turkmen\w*|azerbaijan\w*|azerba[iï]djan|armenia\w*|arm[eé]nie|georgia\b|g[eé]orgie|caucas\w*|nagorno)\b/i, cty: ["KAZ", "AZE", "ARM", "GEO"], st: [], res: "pétrole et gaz de la Caspienne, uranium",
      as: [["BZ=F"]], tr: [["Énergie", "Les oléoducs de la Caspienne contournent la Russie vers l'Europe.", "Incident sur un oléoduc ou une frontière."]], watch: ["Oléoducs de la Caspienne", "Tensions Arménie-Azerbaïdjan"] },
    { id: "cyber", t: "Infrastructures critiques et cyberattaques", reg: "Monde", cat: "Infrastructures et technologie", major: 0,
      kw: /\b(cyber\w*|hack(ed|ers?)?|ransomware|undersea cables?|c[aâ]bles? sous-marins?|sabotage|gps jamming|brouillage|power grid attack)\b/i, cty: [], st: [], res: "câbles sous-marins, réseaux électriques, paiements",
      as: [["^GSPC"]], tr: [["Infrastructures", "Une coupure de câble ou une cyberattaque majeure peut bloquer paiements, énergie ou transport.", "Attribution officielle et durée de la coupure."]], watch: ["Attributions officielles", "Coupures de câbles sous-marins"] },
    { id: "politique", t: "Crises politiques et élections", reg: "Monde", cat: "Crises politiques", major: 0,
      kw: /\b(coup|coup d.[eé]tat|impeach\w*|destitution|snap election|[eé]lections? anticip[eé]es|government collapse|chute du gouvernement|martial law|loi martiale|mass protests?)\b/i, cty: [], st: [], res: "devise et dette du pays concerné",
      as: [["eur", 1], ["DX-Y.NYB"]], tr: [["Devises", "Une crise politique dans une grande économie pèse sur sa devise et ses taux.", "Écart de taux avec l'Allemagne ou les États-Unis en hausse."]], watch: ["Résultats officiels", "Réaction des taux souverains"] }
  ];
  var GX_REG = ["États-Unis et Amériques", "Europe et Russie", "Moyen-Orient et Afrique du Nord", "Afrique subsaharienne", "Asie de l'Est et Pacifique", "Asie du Sud", "Asie centrale", "Arctique", "Monde"];
  var GX_CAT = ["Conflits armés", "Tensions militaires", "Rivalités entre grandes puissances", "Guerres commerciales", "Énergie et ressources", "Infrastructures et technologie", "Crises politiques"];
  var GX_DENY = /\b(den(y|ies|ied)|rejects? (claims?|reports?)|dismiss(es|ed)? (claims?|reports?)|d[eé]men\w*|disputed?|contest(e|é|s)|unverified|could not (be )?(independently )?verif\w*|false claims?)\b/i;
  var GX_STOP = { the: 1, and: 1, for: 1, with: 1, from: 1, that: 1, this: 1, after: 1, over: 1, into: 1, says: 1, said: 1, will: 1, amid: 1, about: 1, what: 1, have: 1, has: 1, are: 1, was: 1, were: 1, des: 1, les: 1, une: 1, dans: 1, pour: 1, avec: 1, sur: 1, aux: 1, par: 1, qui: 1, que: 1, est: 1 };
  function gxWords(t) { var o = {}; String(t || "").toLowerCase().replace(/[’']/g, " ").split(/[^a-zà-ÿ0-9]+/).forEach(function (w) { if (w.length > 3 && !GX_STOP[w]) o[w] = 1; }); return o; }
  function gxSim(a, b) { var n = 0, u = 0, k; for (k in a) { u++; if (b[k]) n++; } for (k in b) if (!a[k]) u++; return n >= 4 ? Math.max(0.3, u ? n / u : 0) : u ? n / u : 0; }
  function gxSrc(s) { return String(s || "").replace(/ (Monde|Politique|Économie|Business|Marchés|News)$/, ""); }
  /* Titres retenus : journal du robot (90 j) sinon fil du jour ; seulement presse pro et sources officielles */
  function gxItems() {
    var L = (GJ && GJ.it) || [], seen = {}, out = [];
    L.concat(((AUTO && AUTO.flash) || []).filter(function (x) { return GX_PRO.test(x.src || ""); })).forEach(function (x) {
      if (!x || !x.t || !x.ts || seen[x.l || x.t]) return; seen[x.l || x.t] = 1;
      if (x.o || x.m || GX_PRO.test(x.src || "")) out.push(x);
    });
    return out.sort(function (a, b) { return a.ts < b.ts ? 1 : -1; });
  }
  /* Regroupe les titres d'un même fait (mots communs, 36 h) et lui donne un statut de confirmation */
  function gxIdx(idx, c, w) { var e = { c: c, w: w, i: c.ws.length - 1, s: 0, n: 0, nw: Object.keys(w).length }; Object.keys(w).forEach(function (k) { (idx[k] = idx[k] || []).push(e); }); }
  function gxClusters(items) {
    /* 16 déc. 2026 (« le terminal ne doit jamais bégayer ») : 2,9 s pour 60 h de titres. Index mot → titres déjà groupés : on ne
       compare un titre qu'aux titres qui partagent au moins un mot avec lui (les autres ont une similarité nulle). Même résultat :
       à score égal, le groupe le plus ancien et son titre le plus ancien l'emportent, comme avant. */
    var C = [], idx = {}, stamp = 0, W = 36 * 36e5;
    items.slice().sort(function (a, b) { return a.ts < b.ts ? -1 : 1; }).forEach(function (x) {
      var w = GX_WM.get(x), t = Date.parse(x.ts), best = null, bs = 0, bk = null, ks = null, hit = []; stamp++; if (!w) { w = gxWords(x.t); GX_WM.set(x, w); } ks = Object.keys(w);
      /* 20 déc. 2026 (lenteur) : on compte les mots communs en parcourant l'index une seule fois, au lieu de comparer chaque paire
         de titres mot à mot ; similarité identique à gxSim (mots communs / mots distincts des deux titres) → mêmes regroupements */
      for (var q = 0; q < ks.length; q++) {
        var L = idx[ks[q]]; if (!L) continue;
        if (L.length > 40) L = idx[ks[q]] = L.filter(function (e) { var ok = t - e.c.t1 <= W; if (!ok) e.pr = 1; return ok; });
        for (var z = 0; z < L.length; z++) { var e = L[z]; if (Math.abs(t - e.c.t1) > W) continue; if (e.s !== stamp) { e.s = stamp; e.n = 0; hit.push(e); } e.n++; }
      }
      for (var h = 0; h < hit.length; h++) {
        var e2 = hit[h], un = ks.length + e2.nw - e2.n, sc = e2.pr ? gxSim(w, e2.w) : e2.n >= 4 ? Math.max(0.3, un ? e2.n / un : 0) : un ? e2.n / un : 0;   /* entrée retirée d'un index : calcul complet, comme avant */
        if (sc > bs || (sc === bs && sc > 0 && (e2.c.n < bk[0] || e2.c.n === bk[0] && e2.i < bk[1]))) { bs = sc; best = e2.c; bk = [e2.c.n, e2.i]; }
      }
      if (best && bs >= 0.3) { best.it.push(x); best.t1 = Math.max(best.t1, t); best.ws.push(w); gxIdx(idx, best, w); }
      else { var nc = { it: [x], t0: t, t1: t, ws: [w], n: C.length }; C.push(nc); gxIdx(idx, nc, w); }
    });
    C.forEach(function (c) {
      var src = {}; c.it.forEach(function (x) { src[gxSrc(x.src)] = 1; });
      c.src = Object.keys(src); c.off = c.it.some(function (x) { return x.o; }); c.deny = c.it.some(function (x) { return GX_DENY.test(x.t); });
      c.st = c.off ? "off" : c.src.length >= 2 ? "multi" : "one";
      var lead = c.it.filter(function (x) { return x.o; })[0] || c.it.filter(function (x) { return /^(Reuters|AP|Bloomberg)/.test(x.src || ""); })[0] || c.it[0];
      c.title = lead.t; c.l = lead.l; c.key = gxSrc(lead.src) + "|" + String(lead.t).slice(0, 60);
    });
    return C.sort(function (a, b) { return b.t1 - a.t1; });
  }
  var GX_ST = { off: ["source officielle", "off"], multi: ["plusieurs sources", "multi"], one: ["une seule source", "one"] };
  function gxPill(c) { var s = GX_ST[c.st]; return '<span class="gxpill ' + s[1] + '" title="' + (c.st === "off" ? "Publié par une source officielle" : c.st === "multi" ? c.src.length + " médias professionnels différents rapportent ce fait" : "Un seul média professionnel : à confirmer") + '">' + s[0] + "</span>" + (c.deny ? ' <span class="gxpill cont" title="Le titre parle de démenti ou de contestation">contesté (d\'après le titre)</span>' : ""); }
  function gxWhen(t) { return new Date(t).toLocaleString("fr-FR", { timeZone: KIN, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }); }
  function gxNewSince() { return GX.prevSeen ? Date.parse(GX.prevSeen) : Date.now() - 864e5; }
  /* Construit tous les dossiers à partir des titres */
  /* 20 déc. 2026 (lenteur) : les dossiers étaient recalculés à chaque affichage de la page Géopolitique (0,9 s pour 5 000 titres).
     Résultat gardé tant que le journal, les données du robot et l'heure de dernière visite ne changent pas (1 min au plus) ;
     mots de chaque titre gardés une fois pour toutes (GX_WM). Même résultat qu'avant. */
  var GX_WM = typeof WeakMap === "function" ? new WeakMap() : { get: function () { return null; }, set: function () { } }, GX_BC = { k: "", t: 0, v: null };
  function gxBuild() {
    var bk_ = (GJ ? GJ.generated + "|" + (GJ.it || []).length : "") + "|" + (AUTO && AUTO.generated) + "|" + ((AUTO && AUTO.flash) || []).length + "|" + Math.floor(gxNewSince() / 6e4);
    if (GX_BC.v && GX_BC.k === bk_ && Date.now() - GX_BC.t < 60000) return GX_BC.v.slice();
    GX_BC.v = gxBuildRaw(); GX_BC.k = bk_; GX_BC.t = Date.now(); return GX_BC.v.slice();
  }
  /* Groupes de titres de chaque dossier, gardés tant que les données ne changent pas (le calcul coûteux) ; gxPrecompute les prépare
     dossier par dossier, en petits morceaux, quand le journal arrive : l'écran ne se fige plus à l'ouverture de la page Géopolitique */
  var GX_CC = { k: "", C: {}, items: null };
  function gxDataKey() { return (GJ ? GJ.generated + "|" + (GJ.it || []).length : "") + "|" + (AUTO && AUTO.generated) + "|" + ((AUTO && AUTO.flash) || []).length; }
  function gxDosC(d) {
    var k = gxDataKey(); if (GX_CC.k !== k) { GX_CC = { k: k, C: {}, items: null }; }
    if (GX_CC.C[d.id]) return GX_CC.C[d.id];
    var items = GX_CC.items || (GX_CC.items = gxItems());
    var its = items.filter(function (x) { var tx = x.t + (x.o ? " " + (x.x || "") : ""); return d.kw.test(tx) && (!d.need || d.need.test(tx)); });
    return (GX_CC.C[d.id] = gxClusters(its));
  }
  function gxPrecompute(cb) {
    var i = 0, step = function () { var t0 = performance.now(); while (i < GX_D.length && performance.now() - t0 < 12) gxDosC(GX_D[i++]); if (i < GX_D.length) setTimeout(step, 0); else cb(); };
    setTimeout(step, 0);
  }
  function gxBuildRaw() {
    var out = GX_D.map(function (d) {
      var C = gxDosC(d), now = Date.now();
      var c72 = C.filter(function (c) { return now - c.t1 < 72 * 36e5; }), nw = C.filter(function (c) { return c.t0 > gxNewSince(); });
      var flows = d.st.map(function (n) { var x = gxStrait(n); return x ? { n: n, x: x } : null; }).filter(Boolean);
      /* ordre d'affichage (non affiché) : faits récents, confirmés, flux qui s'écartent de la normale */
      var w = c72.reduce(function (s, c) { return s + 1 + (c.st === "multi" ? 1 : 0) + (c.st === "off" ? 1.5 : 0); }, 0) + flows.filter(function (f) { return f.x.dev !== null && Math.abs(f.x.dev) >= 25; }).length * 2 + (d.major ? 1 : 0);
      return { d: d, C: C, c72: c72, nw: nw, flows: flows, w: c72.length ? w : 0 };
    });
    return out.sort(function (a, b) { return b.w - a.w; });
  }
  /* Trafic d'un passage : dernière semaine contre la normale (moyenne des 60 jours précédents) */
  function gxStrait(n) {
    var s = AUTO && AUTO.shipping && AUTO.shipping.c && AUTO.shipping.c[n]; if (!s || s.length < 14) return null;
    var av = function (a) { a = a.filter(function (x) { return typeof x === "number"; }); return a.length ? a.reduce(function (p, q) { return p + q; }, 0) / a.length : null; };
    var l7 = av(s.slice(-7).map(function (x) { return x[1]; })), p7 = av(s.slice(-14, -7).map(function (x) { return x[1]; })), base = av(s.slice(-67, -7).map(function (x) { return x[1]; }));
    return { a: l7, w: p7 && l7 !== null ? (l7 / p7 - 1) * 100 : null, base: base, dev: base && l7 !== null ? (l7 / base - 1) * 100 : null, last: s[s.length - 1][0], first: s[0][0], fr: shipName(n).fr };
  }
  function gxStraitTxt(x) { if (!x || x.dev === null) return "données insuffisantes"; if (x.base !== null && x.base < 5) return "trafic quasi nul sur toute la période disponible (depuis le " + shortD(x.first) + ") : pas de normale d'avant à comparer"; return x.dev <= -40 ? "trafic très inférieur à la normale" : x.dev <= -20 ? "trafic nettement inférieur à la normale" : x.dev >= 20 ? "trafic supérieur à la normale" : "trafic proche de la normale"; }
  function gxSign(v, d) { return v === null || v === undefined ? "–" : (v >= 0 ? "+" : "−") + fmt(Math.abs(v), d === undefined ? 1 : d); }
  /* Actif : cours du robot (G.mkt, clôtures Yahoo) ou série quotidienne (AUTO.daily) */
  var GX_DN = { eur: "EUR/USD", jpy: "USD/JPY", nikkei: "Nikkei 225", copper: "Cuivre", dax: "DAX", gold: "Or" };
  function gxAsset(a) {
    var G = geoData(), m;
    if (!a[1]) { m = (G.mkt || {})[a[0]]; return m ? { n: m.n, c: m.c, d: m.d, c1: m.c1, c5: m.c5, c20: m.c20, bp: a[0] === "^TNX", k: a[0], dl: 0 } : null; }
    var S = AUTO && AUTO.daily && AUTO.daily[a[0]] && AUTO.daily[a[0]].c; if (!S || S.length < 22) return null;
    var L = S[S.length - 1], r = function (k) { var p = S[S.length - 1 - k]; return p ? (L[1] / p[1] - 1) * 100 : null; };
    return { n: GX_DN[a[0]] || a[0], c: L[1], d: L[0], c1: r(1), c5: r(5), c20: r(20), k: a[0], dl: 1 };
  }
