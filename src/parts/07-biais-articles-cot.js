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
  function gSahm() { var cy = typeof cycleCalc === "function" ? cycleCalc() : null; if (cy && typeof cy.sahm === "number") return { v: cy.sahm, d: AUTO.cycle_src.unemp[AUTO.cycle_src.unemp.length - 1][0] }; /* 3 déc. 2026 : chômage officiel (BLS), sinon série du calendrier */ var s = gTV(/^tv\.Unemployment Rate$/); if (!s || s.L.length < 15) return null; var v = s.L.map(function (x) { return gN(x.a); }), m3 = []; for (var i = 2; i < v.length; i++) m3.push((v[i] + v[i - 1] + v[i - 2]) / 3); var cur = m3[m3.length - 1], prior = m3.slice(-13, -1); return { v: cur - Math.min.apply(null, prior), d: s.last.d }; }
  function gFwAgo(n) { var ds = zqDates(); return ds.length > n ? fedWatchCalc(ds[ds.length - 1 - n]) : null; }
  function gNext(F) { if (!F || !F.res.length) return null; var r = F.res[0], pu = 0, ph = 0, pd = 0; r.single.forEach(function (x) { if (x.s > 0) pu += x.p; else if (x.s < 0) pd += x.p; else ph += x.p; }); return { d: r.d, pu: pu, ph: ph, pd: pd }; }
  function g12m(F) { if (!F) return null; var lim = new Date(Date.now() + 365 * 864e5).toISOString().slice(0, 10), r = F.res.filter(function (x) { return x.d <= lim; }).pop(); return r ? { bp: (r.rate - F.effr) * 100, d: r.d } : null; }
  function gCOT(code, grp) { var c = AUTO && AUTO.cot2 && AUTO.cot2[code] && AUTO.cot2[code].g && AUTO.cot2[code].g[grp]; return c ? { net: c.net, prev: c.prev, pct: c.hist ? gPctl(c.hist, c.net) : c.pct3y, date: AUTO.cot2[code].date } : null; }
  /* 12 déc. 2026 : étape 1.9 expliquée en français simple, à partir des chiffres du jour */
  function gCotNiv(p) { return p < 10 ? "presque au plus bas de 3 ans" : p < 20 ? "très bas" : p < 40 ? "plutôt bas" : p <= 60 ? "dans la moyenne" : p <= 80 ? "plutôt haut" : p <= 90 ? "très haut" : "presque au plus haut de 3 ans"; }
  function gCotClair() {
    var g = gCOT("XAU", "mm"), e = gCOT("EUR", "lev"), u = AUTO && AUTO.cot && AUTO.cot.DXY, L = [];
    var intro = "<b>En clair :</b> chaque semaine, les grands acteurs (fonds, banques) doivent déclarer leurs paris aux États-Unis (rapport COT de la CFTC). Le « percentile » dit où se situe leur pari par rapport aux 3 dernières années : 0 = jamais aussi peu acheteurs, 100 = jamais autant. Quand presque tout le monde a déjà acheté (au-dessus de 90), il reste peu d'acheteurs et le prix peut se retourner à la baisse. Quand presque personne n'a acheté (sous 20), il y a de la place pour acheter : c'est plutôt un soutien.";
    if (g) L.push("<b>Or :</b> les fonds spéculatifs sont " + gCotNiv(g.pct) + " (" + g.pct + " sur 100). " + (g.pct < 20 ? "Ils ont peu acheté : ils ont de la marge pour acheter, c'est plutôt bon pour l'or." : g.pct > 90 ? "Ils ont déjà beaucoup acheté : attention à une baisse si des vendeurs arrivent." : "Rien d'extrême : pas de signal fort.") + " Cette semaine ils ont " + (g.net >= g.prev ? "un peu racheté." : "un peu vendu."));
    if (u) L.push("<b>Dollar :</b> les spéculateurs sont " + gCotNiv(u.pctl) + " (" + u.pctl + " sur 100). " + (u.pctl > 90 ? "Le dollar est très acheté : il pourrait baisser, ce qui aiderait l'or." : u.pctl < 10 ? "Le dollar est très vendu : il pourrait rebondir, ce qui gênerait l'or." : "Pas d'extrême."));
    if (e) L.push("<b>Euro :</b> les fonds à effet de levier sont " + gCotNiv(e.pct) + " (" + e.pct + " sur 100). " + (e.pct < 10 ? "L'euro est très vendu : un rebond de l'euro est possible." : e.pct > 90 ? "L'euro est très acheté : risque de baisse de l'euro." : "Pas d'extrême."));
    if (g && e && u) { var gl = g.pct >= 50, el = e.pct >= 50, ul = u.pctl >= 50, ok = (gl && el && !ul) || (!gl && !el && ul);
      L.push("<b>Ensemble :</b> " + (ok ? "les trois racontent la même histoire (" + (gl ? "fonds acheteurs d'or et d'euro, vendeurs de dollar" : "fonds peu acheteurs d'or et d'euro, plutôt acheteurs de dollar") + "), le signal est clair." : "les trois ne racontent pas la même histoire : il faut chercher pourquoi avant de conclure.")); }
    L.push("<b>Flux physiques</b> (lignes du bas) : ETF = ce que les investisseurs mettent ou retirent de l'or ; banques centrales = leurs achats d'or ; prime de Shanghai et prime en Inde = si les Chinois et les Indiens paient l'or plus cher que Londres (forte demande) ou moins cher (demande faible).");
    return '<p class="cxclair">' + intro + "</p>" + (g || u || e ? '<p class="cxclair">' + L.join("<br>") + "</p>" : "");
  }
  /* définition des parties */
  var GUIDE = [
    { id: "p1", t: "1. Macro", steps: [
      { id: "1.1", t: "Cycle", h: "Phase Early / Mid / Late / Contraction : ne change que si 2 indicateurs sur 3 le disent depuis 3 semaines.", rows: [
        { l: "ISM manufacturier", f: function () { var s = AUTO && AUTO.ism && AUTO.ism.series && AUTO.ism.series["manuf.pmi"], L = s ? s.filter(function (x) { return x.a !== null; }) : []; if (!L.length) return null; var a = gN(L[L.length - 1].a), p = gN(L[L.length - 1].p), f = gN(L[L.length - 1].f); return { v: gfmt(a, 1), ch: "précédent " + gfmt(p, 1) + (f !== null ? " · prévu " + gfmt(f, 1) : ""), th: "50 = frontière expansion / contraction", sig: a < 50 ? 1 : a >= 52 ? -1 : 0, d: L[L.length - 1].d, src: "ISM via TradingView" }; } },
        { l: "ISM services", f: function () { var s = AUTO && AUTO.ism && AUTO.ism.series && AUTO.ism.series["serv.pmi"], L = s ? s.filter(function (x) { return x.a !== null; }) : []; if (!L.length) return null; var a = gN(L[L.length - 1].a), p = gN(L[L.length - 1].p); return { v: gfmt(a, 1), ch: "précédent " + gfmt(p, 1), th: "50", sig: a < 50 ? 1 : a >= 54 ? -1 : 0, d: L[L.length - 1].d, src: "ISM via TradingView" }; } },
        { l: "Inscriptions hebdomadaires au chômage (ICSA)", f: function () { var s = gTV(/^tv\.Initial Jobless Claims$/); if (!s || s.L.length < 4) return null; var v = s.L.slice(-4).map(function (x) { return gN(x.a); }), up = v[3] > v[2] && v[2] > v[1], dn = v[3] < v[2] && v[2] < v[1]; return { v: gfmt(v[3], 0) + " K", ch: "3 dernières : " + v.slice(1).map(function (x) { return gfmt(x, 0); }).join(" → "), th: "tendance sur 3 publications", sig: up ? 1 : dn ? -1 : 0, d: s.last.d, src: "calendrier TradingView" }; } },
        { l: "Règle de Sahm", f: function () { var s = gSahm(); if (!s) return null; return { v: gSgn(s.v, 2) + " pt", ch: "moyenne 3 mois du chômage − plus bas des 12 mois précédents", th: "déclenchement à 0,50 pt", sig: s.v >= 0.5 ? 1 : 0, d: s.d, src: "calcul maison (chômage officiel BLS)" }; } },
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
        { l: "Mon biais retenu (si différent)", man: 1, opt: 1, k: "bias", sel: [["hawkish", -1], ["neutre", 0], ["dovish", 1]], th: "laisser vide pour garder le calcul" }
      ] },
      { id: "1.5", t: "Ce qui est pricé", rows: [
        { l: "Prochaine réunion (méthode CME FedWatch)", f: function () { var F = fedWatchCalc(), n = gNext(F), o = gNext(gFwAgo(5)); if (!n) return null; return { v: "hausse " + Math.round(n.pu * 100) + " % · maintien " + Math.round(n.ph * 100) + " % · baisse " + Math.round(n.pd * 100) + " %", ch: o ? "5 séances : hausse " + gSgn((n.pu - o.pu) * 100, 0) + " pts" : "", th: "variation de 15 pts = signal", sig: o ? ((n.pu - o.pu) * 100 >= 15 ? -1 : (n.pu - o.pu) * 100 <= -15 ? 1 : 0) : 0, d: F.asof, src: "contrats fed funds CBOT" }; } },
        { l: "Mouvements pricés sur 12 mois", f: function () { var F = fedWatchCalc(), a = g12m(F), b = g12m(gFwAgo(5)); if (!a) return null; return { v: gBp(a.bp) + " (" + gSgn(a.bp / 25, 1) + " mouvement de 25 pb)", ch: b ? "5 séances : " + gBp(a.bp - b.bp) : "", th: "repricing de 15 pb = signal", sig: b ? (a.bp - b.bp >= 15 ? -1 : a.bp - b.bp <= -15 ? 1 : 0) : 0, d: F.asof, src: "contrats fed funds CBOT" }; } },
        { l: "Taux terminal pricé", f: function () { var F = fedWatchCalc(); if (!F) return null; var mx = F.res.reduce(function (m, r) { return Math.max(m, r.rate); }, -9), mn = F.res.reduce(function (m, r) { return Math.min(m, r.rate); }, 99), up = mx - F.effr > F.effr - mn; return { v: gfmt(up ? mx : mn, 2) + " %", ch: "à comparer au dot plot (saisie 1.4)", th: "pricé > dot plot = marché plus hawkish", sig: 0, d: F.asof, src: "contrats fed funds CBOT" }; } },
        { l: "Taux US 2 ans", f: function () { var x = fred("DGS2"); if (!x) return null; var a = gAgo(x.hist, 7); return { v: gfmt(x.v, 2) + " %", ch: a !== null ? "5 séances : " + gBp((x.v - a) * 100) : "", th: "±15 pb sur 5 séances = signal", sig: a !== null ? ((x.v - a) * 100 >= 15 ? -1 : (x.v - a) * 100 <= -15 ? 1 : 0) : 0, d: x.asof, src: "Trésor US" }; } },
        { l: "Scénario non pricé : récession (marché de prédiction)", f: function () { var L = (gG().pm || []).filter(function (x) { return x.q === "recession" && /recession/i.test(x.m || x.ev) && /us|u\.s\.|united states|america/i.test((x.m || "") + " " + (x.ev || "")); }); if (!L.length) return null; L.sort(function (a, b) { return (a.end || "9") < (b.end || "9") ? -1 : 1; }); var x = L[0]; return { v: Math.round(x.p * 100) + " %", ch: esc(x.m || x.ev), th: "probabilité élevée = baisses de taux possibles (soutien or)", sig: x.p >= 0.35 ? 1 : 0, d: TODAYK(), src: "Polymarket" }; } },
        { l: "Scénario non pricé : récession aux États-Unis", f: function () { var GX = (AUTO && AUTO.gold_extra) || {}; var R = GX.recession; if (!R || !R.m || !R.m.length) return null; var last = R.m[R.m.length - 1]; return { v: fmt(last.p, 0) + " % (" + last.y + ")", ch: R.m.map(function (m) { return m.y + " : " + fmt(m.p, 1) + " %"; }).join(" · "), th: "probabilité payée par le marché Kalshi (règle NBER) ; récession = baisses de taux = soutien pour l'or", sig: last.p >= 35 ? 1 : 0, d: String(R.asof).slice(0, 10), src: "Kalshi, marché réglementé (automatique)" }; } },
        { l: "Scénario non pricé : réaccélération de l'inflation", f: function () { var E = ((AUTO && AUTO.markets && AUTO.markets.eco) || []).filter(function (e) { return e.s === "KXCPIYOY" && e.st && e.st.length; }).sort(function (a, b) { return a.close < b.close ? 1 : -1; })[0], cur = AUTO && AUTO.derived && AUTO.derived.us_cpi; if (!E || !cur) return null; var lim = Math.round((cur.v + 0.3) * 10) / 10, k = E.st.filter(function (x) { return x[0] >= lim - 1e-9; })[0]; if (!k) return null; return { v: fmt(k[1] * 100, 0) + " %", ch: "probabilité que l'inflation dépasse " + fmt(k[0], 1) + " % (" + esc(E.per) + "), contre " + fmt(cur.v, 2) + " % au dernier chiffre officiel", th: "marché Kalshi ; inflation qui réaccélère = Fed plus ferme = pression sur l'or à court terme", sig: k[1] >= 0.3 ? -1 : 0, d: String(E.asof).slice(0, 10), src: "Kalshi (automatique)" }; } },
        { l: "Scénario non pricé : pause longue de la Fed", f: function () { var F = typeof fedWatchCalc === "function" ? fedWatchCalc() : null; if (!F || F.res.length < 3) return null; var r = F.res[2], p0 = 0; r.cumul.forEach(function (x) { if (x.s === 0) p0 += x.p; }); return { v: fmt(p0 * 100, 0) + " %", ch: "probabilité que le taux de la Fed soit inchangé après la réunion du " + shortD(r.d) + " (3 réunions)", th: "contrats à terme fed funds ; une pause longue alors que le marché attend un mouvement = surprise", sig: 0, d: shortD(new Date().toISOString().slice(0, 10)), src: "CBOT, méthode CME FedWatch (automatique)" }; } }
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
      { id: "1.9", t: "COT et flux", h: "CFTC, publié le vendredi (positions du mardi). Position nette et percentile sur 3 ans.", clair: gCotClair, rows: [
        { l: "Or COMEX : managed money", f: function () { var c = gCOT("XAU", "mm"); if (!c) return null; return { v: gfmt(c.net, 0) + " contrats", ch: "semaine : " + gSgn(c.net - c.prev, 0) + " · percentile " + c.pct, th: "<20e percentile = soutien ; >90e = pression", sig: c.pct < 20 ? 1 : c.pct > 90 ? -1 : 0, d: c.date, src: "CFTC (désagrégé)" }; } },
        { l: "Or : commerciaux (lecture inverse)", f: function () { var c = AUTO && AUTO.cot && AUTO.cot.XAU; if (!c) return null; return { v: gfmt(c.comm_net, 0), ch: "semaine : " + gSgn(c.comm_net - c.comm_prev, 0), th: "couverture qui se réduit = soutien", sig: c.comm_net > c.comm_prev ? 1 : -1, d: c.date, src: "CFTC" }; } },
        { l: "Dollar (DXY ICE) : spéculateurs", f: function () { var c = AUTO && AUTO.cot && AUTO.cot.DXY; if (!c) return null; return { v: gfmt(c.net, 0), ch: "percentile " + c.pctl + " · semaine " + gSgn(c.net - c.prev_net, 0), th: "dollar très acheté (>90e) = risque de retournement", sig: c.pctl > 90 ? 1 : c.pctl < 10 ? -1 : 0, d: c.date, src: "CFTC" }; } },
        { l: "Euro : fonds à effet de levier", f: function () { var c = gCOT("EUR", "lev"); if (!c) return null; return { v: gfmt(c.net, 0), ch: "percentile " + c.pct, th: "euro très vendu (<10e) = rebond possible de l'euro", sig: c.pct < 10 ? 1 : c.pct > 90 ? -1 : 0, d: c.date, src: "CFTC (TFF)" }; } },
        { l: "Euro : asset managers", f: function () { var c = gCOT("EUR", "am"); if (!c) return null; return { v: gfmt(c.net, 0), ch: "percentile " + c.pct, th: "lecture de fond", sig: 0, d: c.date, src: "CFTC (TFF)" }; } },
        { l: "Cohérence or / dollar / euro", f: function () { var g = gCOT("XAU", "mm"), e = gCOT("EUR", "lev"), u = AUTO && AUTO.cot && AUTO.cot.DXY; if (!g || !e || !u) return null; var gl = g.pct >= 50, el = e.pct >= 50, ul = u.pctl >= 50, ok = (gl && el && !ul) || (!gl && !el && ul); return { v: ok ? "cohérent" : "incohérent", ch: "or " + g.pct + "e · euro " + e.pct + "e · dollar " + u.pctl + "e percentile", th: "or long, euro long et dollar court : cohérent ; sinon chercher la cause", sig: 0, d: g.date, src: "CFTC (calcul)" }; } },
        { l: "ETF or (GLD + IAU), 4 semaines", f: function () { var s = AUTO && AUTO.goldetf && AUTO.goldetf.snap; if (!s) return null; var tot = 0, d = null, ok = 0; ["GLD_nq", "IAU_nq"].forEach(function (k) { var L = s[k] || []; if (L.length < 2) return; var a = L[L.length - 1], lim = new Date(Date.parse(a.d) - 28 * 864e5).toISOString().slice(0, 10), b = L.filter(function (x) { return x.d <= lim; }).pop() || L[0]; if (a.aum && b.aum) { tot += (a.aum / b.aum - 1) * 100; ok++; d = a.d; } }); if (!ok) return null; return { v: gSgn(tot / ok, 1) + " % de parts", ch: "variation du nombre de parts sur 4 semaines", th: "entrées = soutien", sig: tot / ok > 1 ? 1 : tot / ok < -1 ? -1 : 0, d: d, src: "State Street et iShares (parts des ETF)" }; } },
        { l: "Achats des banques centrales (Gold Demand Trends)", f: function () { var w = AUTO && AUTO.wgc; if (!w || !w.fig || !w.fig.cb) return null; return { v: gfmt(w.fig.cb.v, 0) + " t", ch: w.latest, th: "achats forts = soutien de fond", sig: w.fig.cb.v > 200 ? 1 : 0, d: w.latest, src: "World Gold Council" }; } },
        { l: "Achats mensuels des banques centrales (FMI, 3 mois)", f: function () { var c = cbGold(); if (!c) return null; return { v: (c.m3 >= 0 ? "+" : "−") + gfmt(Math.abs(c.m3), 0) + " t", ch: "12 mois " + (c.m12 >= 0 ? "+" : "−") + gfmt(Math.abs(c.m12), 0) + " t · " + c.n + " pays", th: "achats nets soutenus = soutien de fond ; ventes nettes = vent contraire", sig: c.m3 > 30 ? 1 : c.m3 < -30 ? -1 : 0, d: c.asof, src: "FMI (IRFCL)" }; } },
        { l: "Prime Shanghai vs Londres", f: function () { var GX = (AUTO && AUTO.gold_extra) || {}; var S = GX.sge; if (!S || !S.h) return null; var h = S.h.slice(-10), avg = h.reduce(function (a, x) { return a + x[1]; }, 0) / h.length; return { v: (S.usd >= 0 ? "+" : "−") + fmt(Math.abs(S.usd), 1) + " $/once (" + (S.pct >= 0 ? "+" : "−") + fmt(Math.abs(S.pct), 2) + " %)", ch: "moyenne des 10 dernières séances : " + (avg >= 0 ? "+" : "−") + fmt(Math.abs(avg), 1) + " $", th: "prime élevée = demande chinoise forte ; décote = demande faible", sig: avg > 10 ? 1 : avg < -10 ? -1 : 0, d: S.asof, src: "Bourse de l'or de Shanghai, prix officiel, comparé à l'or COMEX à la même heure (automatique)" }; } },
        { l: "Décote / prime en Inde", f: function () { var WP = AUTO && AUTO.wgc && AUTO.wgc.prem, wl = WP && (WP.india || []).slice(-1)[0]; if (wl) { var w5 = (WP.india || []).slice(-5), av = w5.reduce(function (a, x) { return a + x[1]; }, 0) / w5.length; return { v: (wl[1] >= 0 ? "prime de " : "décote de ") + fmt(Math.abs(wl[1]), 1) + " $/once", ch: "moyenne des 5 dernières séances : " + (av >= 0 ? "+" : "−") + fmt(Math.abs(av), 1) + " $", th: "prime = demande ; décote = demande faible", sig: av > 2 ? 1 : av < -10 ? -1 : 0, d: wl[0], src: "World Gold Council (série officielle, mise à jour chaque semaine, automatique)" }; } var GX = (AUTO && AUTO.gold_extra) || {}; var I = GX.inde; if (!I || I.v === undefined) return null; return { v: (I.v >= 0 ? "prime de " : "décote de ") + Math.abs(I.v) + " $/once", ch: "« " + esc(String(I.phrase || "").slice(0, 140)) + " »", th: "prime = demande ; décote = demande faible", sig: I.v > 0 ? 1 : I.v < -15 ? -1 : 0, d: I.d, src: "négociants indiens, relevé dans la dépêche hebdomadaire (automatique)" }; } }
      ] },
      { id: "1.9b", t: "Particuliers", rows: [
        { l: "COT non-déclarants : or", f: function () { var c = AUTO && AUTO.cot && AUTO.cot.XAU && AUTO.cot.XAU.g && AUTO.cot.XAU.g.small; if (!c) return null; return { v: gfmt(c.long - c.short, 0), ch: c.p4 !== undefined ? "part acheteuse " + gfmt(c.p4, 0) + " %" : "", th: "foule très acheteuse = contrarien", sig: c.p4 > 75 ? -1 : c.p4 < 40 ? 1 : 0, d: AUTO.cot.XAU.date, src: "CFTC" }; } },
        { l: "COT non-déclarants : euro", f: function () { var c = AUTO && AUTO.cot && AUTO.cot.EUR && AUTO.cot.EUR.g && AUTO.cot.EUR.g.small; if (!c) return null; return { v: gfmt(c.long - c.short, 0), ch: "part acheteuse " + gfmt(c.p4, 0) + " %", th: "lecture contrarienne", sig: 0, d: AUTO.cot.EUR.date, src: "CFTC" }; } },
        { l: "% de clients acheteurs XAUUSD (Myfxbook)", f: function () { var r = AUTO && AUTO.retail && AUTO.retail.s && AUTO.retail.s.XAUUSD, th = gN((GD.man.retail_th || {}).v) || 70; if (!r) return null; return { v: gfmt(r.long, 0) + " % acheteurs", ch: "seuil contrarien : " + th + " % (modifiable ci-dessous)", th: "au-delà du seuil = signal contrarien", sig: r.long >= th ? -1 : r.long <= 100 - th ? 1 : 0, d: AUTO.retail.asof, src: AUTO.retail.src }; } },
        { l: "% de clients acheteurs EURUSD (Myfxbook)", f: function () { var r = AUTO && AUTO.retail && AUTO.retail.s && AUTO.retail.s.EURUSD, th = gN((GD.man.retail_th || {}).v) || 70; if (!r) return null; return { v: gfmt(r.long, 0) + " % acheteurs", ch: "IG et OANDA : à comparer (saisie)", th: "seuil contrarien " + th + " %", sig: r.long >= th ? -1 : 0, d: AUTO.retail.asof, src: AUTO.retail.src }; } },
        { l: "Mon seuil contrarien (%)", man: 1, opt: 1, k: "retail_th", th: "par défaut 70 %" },
        { l: "Particuliers acheteurs d'or (Myfxbook)", f: function () { var R = AUTO && AUTO.retail && AUTO.retail.s && AUTO.retail.s.XAUUSD; if (!R) return null; return { v: fmt(R.long, 0) + " % acheteurs", ch: fmt(R.lpos, 0) + " positions acheteuses, " + fmt(R.spos, 0) + " vendeuses", th: "lecture contrarienne : plus de 70 % d'acheteurs = risque de baisse", sig: R.long >= 70 ? -1 : R.long <= 30 ? 1 : 0, d: String(AUTO.retail.asof).slice(0, 10), src: "Myfxbook Community Outlook (automatique)" }; } },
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
        { l: "Enquête gérants BofA", add: 1, f: function () { var GX = (AUTO && AUTO.gold_extra) || {}; var B = GX.bofa; if (!B) return null; return { v: B.gold ? "l'or est le trade le plus encombré" : "trade le plus encombré : " + esc(B.what), ch: "« " + esc(B.t) + " »", th: "or « most crowded » = beaucoup de monde du même côté = risque de correction", sig: B.gold ? -1 : 0, d: B.d, src: "enquête mensuelle BofA, reprise par la presse (automatique)" }; } },
        { l: "Ton des médias (presse mondiale)", f: function () { var G = geoData(), C = G && G.c; if (!C) return null; var n = 0, t = 0, h = 0; Object.keys(C).forEach(function (k) { var c = C[k]; if (c[6] !== null && c[2]) { n += c[2]; t += c[6] * c[2]; if (c[7] !== null && c[7] !== undefined) h += c[7] * c[2]; } }); if (!n) return null; var now = t / n, hist = h / n; return { v: gSgn(now, 2), ch: "moyenne 30 jours " + gSgn(hist, 2) + " (plus c'est négatif, plus la presse est sombre)", th: "ton qui se dégrade = demande de refuge", sig: now < hist - 0.3 ? 1 : now > hist + 0.3 ? -1 : 0, d: G.asof, src: "GDELT (ton moyen des articles)" }; } },
        { l: "Ton des médias sur l'or (48 h)", f: function () { var lim = Date.now() - 48 * 36e5, L = allNews().filter(function (x) { return flashTime(x) >= lim && /\bgold\b|\bXAU|bullion/i.test(x.t); }); if (L.length < 4) return null; var up = L.filter(function (x) { return /\b(rise|rises|rising|gain|gains|jump|jumps|rall(y|ies)|surge|surges|record|climb|climbs|soar|higher|up \d)/i.test(x.t); }).length, dn = L.filter(function (x) { return /\b(fall|falls|falling|drop|drops|slip|slips|slide|slides|decline|declines|tumble|plunge|lower|retreat|down \d)/i.test(x.t); }).length; return { v: up + " titres positifs, " + dn + " négatifs", ch: "sur " + L.length + " titres consacrés à l'or en 48 h", th: "ton très positif = enthousiasme (à surveiller) ; ton négatif = découragement", sig: up > dn * 2 ? 1 : dn > up * 2 ? -1 : 0, d: new Date().toISOString().slice(0, 10), src: "titres du fil d'actualités du terminal (automatique)" }; } }
      ] },
      { id: "1.14", t: "Projections des banques", rows: [
        { l: "Cibles XAUUSD des banques (médiane)", f: function () { var A = (AUTO && AUTO.consensus_auto) || [], latest = {}; A.filter(function (c) { return c.asset === "gold" && typeof c.v === "number" && ageDays(c.d) <= 75; }).forEach(function (c) { if (!latest[c.bank] || latest[c.bank].d < c.d) latest[c.bank] = c; }); var L = Object.keys(latest).map(function (k) { return latest[k]; }); if (!L.length) return null; var v = L.map(function (c) { return c.v; }).sort(function (a, b) { return a - b; }), med = v.length % 2 ? v[(v.length - 1) / 2] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2, up = A.filter(function (c) { return c.asset === "gold" && c.rev === "hausse" && ageDays(c.d) <= 60; }).length, dn = A.filter(function (c) { return c.asset === "gold" && c.rev === "baisse" && ageDays(c.d) <= 60; }).length, disp = (v[v.length - 1] - v[0]) / med * 100; return { v: gfmt(med, 0) + " $ (" + L.length + " banques)", ch: L.map(function (c) { return c.bank + " " + gfmt(c.v, 0); }).join(" · ") + " · révisions : " + up + " ▲ / " + dn + " ▼ · dispersion " + gfmt(disp, 0) + " %", th: "la direction des révisions compte plus que le niveau ; unanimité = risque", sig: up > dn ? 1 : dn > up ? -1 : 0, d: L.map(function (c) { return c.d; }).sort().pop(), src: "presse (Google Actualités)" }; } },
        { l: "BlackRock Investment Institute (vue macro)", fb: "blk", th: "vue publiée chaque semaine", f: function () { var B = gG().blk; if (!B) return null; var T = [B.t].concat(B.h || []).filter(function (x) { return x && !/no search results|search/i.test(x); }).map(function (x) { return x.replace(/&#x27;|&#39;/g, "'").replace(/&amp;/g, "&"); }); if (!T.length) return null; return { v: esc(T[0]), ch: (B.x ? esc(B.x) + "<br>" : "") + (T.length > 1 ? "Autres thèmes : " + T.slice(1, 4).map(esc).join(" · ") : ""), th: "vue publique du plus grand gérant mondial", sig: 0, d: B.d, src: "BlackRock (page publique du commentaire hebdomadaire)" }; } },
        { l: "Prévisions EURUSD et DXY", fb: "fxfc", th: "voir aussi Actualités → prévisions des banques", f: gBankFc(/^(eurusd|dxy)$/, "", 2) },
        { l: "Fed : dot plot fin d'année vs pricing", f: function () { var M = gSep(), F = fedWatchCalc(); if (!M || !M.rows.ffr || !F) return null; var y = M.years[0], endY = y + "-12", r = F.res.filter(function (x) { return x.d.slice(0, 7) <= endY; }).pop(), dot = M.rows.ffr.v[0]; if (!r || dot === null) return null; return { v: "dot plot " + gfmt(dot, 2) + " % · marché " + gfmt(r.rate, 2) + " %", ch: "écart marché − Fed : " + gBp((r.rate - dot) * 100), th: "marché plus hawkish que la Fed = pression", sig: (r.rate - dot) * 100 > 15 ? -1 : (r.rate - dot) * 100 < -15 ? 1 : 0, d: F.asof, src: "Fed (SEP) + contrats fed funds" }; } },
        { l: "Prévisions d'inflation et de croissance (Fed, BCE)", f: function () { var M = gSep(), E = AUTO && AUTO.projections && AUTO.projections.ecb && AUTO.projections.ecb.tbl; if (!M && !E) return null; var us = M ? "US " + M.years[0] + " : PCE " + gfmt(M.rows.pce && M.rows.pce.v[0], 1) + " %, PIB " + gfmt(M.rows.gdp && M.rows.gdp.v[0], 1) + " %" : "", ez = E ? "zone euro " + E.years[1] + " : HICP " + gfmt(E.rows.hicp[1], 1) + " %, PIB " + gfmt(E.rows.gdp[1], 1) + " %" : ""; var rv = M && M.rows.pce && M.rows.pce.prev && M.rows.pce.prev[0] !== null ? M.rows.pce.v[0] - M.rows.pce.prev[0] : null; return { v: [us, ez].filter(Boolean).join(" · "), ch: rv !== null ? "révision PCE Fed : " + gSgn(rv, 1) + " pt" : "", th: "révisions à la hausse de l'inflation = Fed plus ferme", sig: rv !== null ? (rv > 0 ? -1 : rv < 0 ? 1 : 0) : 0, d: AUTO.projections.fed ? AUTO.projections.fed.date : null, src: "Fed (SEP), BCE (projections des services)" }; } },
        { l: "Prévisions de taux des banques (fin d'année)", fb: "ratefc", th: "banques plus hawkish que le marché = pression", f: gBankFc(/^(fed|ecb|rates?|ust10|us10y)$/, " %", 2) },
        { l: "Consensus des économistes (prévu du calendrier)", f: function () { var C = ((AUTO && AUTO.calendar && AUTO.calendar.events) || []).filter(function (e) { return e.c === "USD" && e.f && e.i === "High" && Date.parse(e.d) >= Date.now() - 36e5; }).sort(function (a, b) { return Date.parse(a.d) - Date.parse(b.d); }).slice(0, 3); if (!C.length) return null; return { v: C.map(function (e) { return esc(e.t) + " (" + shortD(String(e.d).slice(0, 10)) + ") : " + esc(String(e.f)); }).join(" · "), ch: "prochaines publications américaines", th: "le « prévu » est la médiane des économistes interrogés (équivalent gratuit du consensus Bloomberg / Reuters)", sig: 0, d: String(C[0].d || "").slice(0, 10), src: "calendrier économique (automatique)" }; } }
      ] },
      { id: "1.15", t: "Structurel (revue trimestrielle)", rows: [
        { l: "Dette fédérale américaine", f: function () { var D = gG().debt; if (!D) return null; return { v: gfmt(D.v / 1e12, 2) + " billions $", ch: D.y1 ? "1 an : " + gSgn((D.v / D.y1 - 1) * 100, 1) + " % (" + gSgn((D.v - D.y1) / 1e12, 2) + " billion)" : "", th: "dette qui gonfle vite = soutien de fond pour l'or", sig: D.y1 && D.v / D.y1 - 1 > 0.05 ? 1 : 0, d: D.d, src: "Trésor US (debt to the penny)" }; } },
        { l: "Diversification des réserves (part de l'or)", f: function () { var R = AUTO && AUTO.reserves; if (!R) return null; var by = {}; Object.keys(R).forEach(function (k) { var c = R[k]; if (k === "EMU" || !c.tot || !c.xg) return; c.tot.forEach(function (t) { var x = (c.xg.filter(function (q) { return q[0] === t[0]; })[0] || [])[1]; if (x !== undefined && t[1] >= x) { by[t[0]] = by[t[0]] || [0, 0]; by[t[0]][0] += t[1]; by[t[0]][1] += t[1] - x; } }); }); var ys = Object.keys(by).sort(); if (ys.length < 2) return null; var a = ys[ys.length - 1], b = ys[ys.length - 2], sa = by[a][1] / by[a][0] * 100, sb = by[b][1] / by[b][0] * 100; return { v: gfmt(sa, 1) + " % des réserves mondiales en or (" + a + ")", ch: b + " : " + gfmt(sb, 1) + " %", th: "part de l'or qui monte = soutien de fond", sig: sa > sb + 0.5 ? 1 : sa < sb - 0.5 ? -1 : 0, d: a + "-12-31", src: "Banque mondiale (réserves totales et hors or)" }; } },
        { l: "Régime de taux réels (relation or / TIPS)", f: function () { var r = GUIDE_ROW("Corrélation or / TIPS (60 j)"); return r ? { v: r.sig > 0 ? "cassée" : "valide", ch: r.v, th: "cassée = l'or ne suit plus les taux réels", sig: r.sig, d: r.d, src: r.src } : null; } },
        { l: "Inflation long terme (5y5y, CPI, Core PCE)", f: function () { var x = fred("T5YIFR"), p = indAuto("pcec", "USD"); if (!x) return null; return { v: "5y5y " + gfmt(x.v, 2) + " %" + (p ? " · Core PCE " + gfmt(p.v, 2) + " %" : ""), ch: "", th: "inflation durablement au-dessus de 2 % = soutien de fond", sig: p && p.v > 2.7 ? 1 : 0, d: x.asof, src: "Trésor, BEA" }; } },
        { l: "Demande physique (bijouterie, barres et pièces, ETF)", f: function () { var w = AUTO && AUTO.wgc; if (!w || !w.fig) return null; var f = w.fig; return { v: Object.keys(f).map(function (k) { return k + " " + gfmt(f[k].v, 0) + " t"; }).join(" · "), ch: w.latest, th: "trimestriel (WGC)", sig: 0, d: w.latest, src: "World Gold Council" }; } },
        { l: "Prime de terme 10 ans (modèle ACM)", add: 1, f: function () { var A = gG().acm; if (!A) return null; return { v: gfmt(A.tp, 2) + " %", ch: (A.y1 !== null && A.y1 !== undefined ? "1 an : " + gBp((A.tp - A.y1) * 100) : "") + (A.y10 !== null && A.y10 !== undefined ? " · part du taux 10 ans " + gfmt(A.y10, 2) + " %" : ""), th: "prime qui monte = les investisseurs exigent plus pour prêter aux États-Unis (doute budgétaire) : soutien de fond pour l'or", sig: A.y1 !== null && A.y1 !== undefined ? (A.tp - A.y1 > 0.25 ? 1 : A.tp - A.y1 < -0.25 ? -1 : 0) : 0, d: A.d, src: "Fed de New York (modèle Adrian-Crump-Moench)" }; } },
        { l: "Offre minière et recyclage (presse, 30 j)", f: function () { var lim = Date.now() - 30 * 864e5, L = allNews().filter(function (x) { return flashTime(x) >= lim && /\bgold\b/i.test(x.t) && /\b(mine|mines|mining|miner|output|production|recycl\w*|scrap)\b/i.test(x.t); }); if (!L.length) return null; var dn = L.filter(function (x) { return /\b(fall|falls|drop|drops|decline|declines|cut|cuts|halt|halts|suspend\w*|strike|shut\w*|lower)\b/i.test(x.t); }).length, up = L.filter(function (x) { return /\b(rise|rises|record|boost|increase|expand\w*|higher|ramp)\b/i.test(x.t); }).length; return { v: L.length + " titres", ch: dn + " parlent de baisse ou d'arrêt, " + up + " de hausse", th: "offre en baisse = soutien ; l'offre minière bouge lentement (environ 1 à 2 % par an)", sig: dn > up + 1 ? 1 : up > dn + 1 ? -1 : 0, d: new Date().toISOString().slice(0, 10), src: "titres du fil d'actualités (automatique, indicatif)" }; } },
        { l: "Crédibilité des institutions monétaires (presse, 7 j)", f: function () { var lim = Date.now() - 7 * 864e5, L = allNews().filter(function (x) { return flashTime(x) >= lim && /(Fed|central bank|ECB|BoJ)/.test(x.t) && /\b(independence|interference|pressure|attack\w*|fire|firing|oust|criticiz\w*|politic\w*)\b/i.test(x.t); }); return { v: L.length + " titres", ch: L.length ? "« " + esc(L[0].t) + " »" : "aucun titre sur la pression politique", th: "doutes sur l'indépendance des banques centrales = soutien pour l'or", sig: L.length >= 5 ? 1 : 0, d: new Date().toISOString().slice(0, 10), src: "titres du fil d'actualités (automatique)" }; } }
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
        return '<tr class="gman"><td><b>' + esc(x.l) + "</b>" + tag + '<small class="gsrc">' + (x.opt ? "votre réglage (facultatif) : le calcul automatique s'applique si vide" : "saisie manuelle · à vérifier") + '</small></td><td colspan="2">' + sel + '</td><td><small>' + esc(x.th || "") + '</small></td><td class="c">' + (x.sel ? gSigH(r.sig) : sg) + '</td><td><input type="date" data-gman="' + x.k + '" data-gf="d" value="' + esc(m.d || "") + '"></td></tr>';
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
      return '<section class="gstep"><h3><span>' + s.id + "</span> " + esc(s.t) + (n !== null && n !== undefined ? ' <small class="gsn">proposition de note : ' + gSigH(n) + "</small>" : "") + "</h3>" + (s.h ? '<p class="hint">' + esc(s.h) + "</p>" : "") + (s.clair ? s.clair() : "") + inner + "</section>";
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
  /* Réaction des marchés depuis la publication (dessin refait le 7 déc. 2026) : 6 h avant en gris, ligne « publication »,
     niveau de départ en pointillé, zone colorée de l'écart, prix avant et maintenant, variations à +1 h, +4 h, +24 h. */
  function rdMoves(it) {
    var t0 = it.ts ? Date.parse(it.ts) : it.d ? Date.parse(it.d + "T12:00:00Z") : null; if (!t0 || isNaN(t0)) return "";
    var keys = (it.a || []).slice(), txt = it.t + " " + (it.x || "");
    if (/Nasdaq|tech|Nvidia|AI\b|stocks|actions/i.test(txt)) keys.push("NAS");
    if (/oil|crude|pétrole|OPEC/i.test(txt)) keys.push("OIL");
    if (/yield|Treasur|rendement|taux/i.test(txt)) keys.push("US10");
    ["XAU", "USD"].forEach(function (k) { if (keys.indexOf(k) < 0) keys.push(k); });
    keys = keys.filter(function (k, i) { return RD_MK[k] && keys.indexOf(k) === i; }).slice(0, 6);
    var tEnd = Math.min(Date.now(), t0 + 48 * 36e5), W = 300, H = 110, L = 6, R = 6, T = 14, B = 18;
    var cells = keys.map(function (k) {
      var m = RD_MK[k], s = AUTO && AUTO.intraday && AUTO.intraday[m[0]] && AUTO.intraday[m[0]].c; if (!s) return "";
      var P = s.map(function (r) { return [Date.parse(r[0]) + 36e5, r[1]]; }).filter(function (p) { return p[0] >= t0 - 6 * 36e5 && p[0] <= tEnd; });
      var before = s.map(function (r) { return [Date.parse(r[0]) + 36e5, r[1]]; }).filter(function (p) { return p[0] <= t0; }).pop(); if (!before) return "";
      var v0 = before[1], q = LIVE.q[m[2]], live = q && liveFresh(q) && Date.now() - t0 < 48 * 36e5;
      if (live) P.push([Date.now(), q.v]);
      var post = P.filter(function (p) { return p[0] > t0; }); if (!post.length) return "";
      var v1 = post[post.length - 1][1], chg = function (v) { return m[3] ? (v / v0 - 1) * 100 : (v - v0) * 100; }, ch = chg(v1);
      var at = function (h) { var p = post.filter(function (x) { return x[0] >= t0 + h * 36e5; })[0]; return p ? chg(p[1]) : null; };
      var fm = function (v) { return v === null ? "–" : m[3] ? (v >= 0 ? "+" : "−") + fmt(Math.abs(v), 2) + " %" : (v >= 0 ? "+" : "−") + fmt(Math.abs(v), 1) + " pb"; };
      var ys = P.map(function (p) { return p[1]; }).concat([v0]), lo = Math.min.apply(null, ys), hi = Math.max.apply(null, ys), sp = (hi - lo) || Math.abs(v0) * 0.001 || 1; lo -= sp * 0.12; hi += sp * 0.12;
      var ta = Math.min(P[0][0], t0), tb = Math.max(P[P.length - 1][0], t0 + 3 * 36e5), X = function (t) { return L + (t - ta) / (tb - ta) * (W - L - R); }, Y = function (v) { return T + (hi - v) / (hi - lo) * (H - T - B); };
      var col = ch >= 0 ? "#3ddc97" : "#ff5c4f", xs = X(t0), y0 = Y(v0), pre = P.filter(function (p) { return p[0] <= t0; }).concat([[t0, v0]]), pst = [[t0, v0]].concat(post);
      var path = function (A) { return A.map(function (p, i) { return (i ? "L" : "M") + X(p[0]).toFixed(1) + " " + Y(p[1]).toFixed(1); }).join(""); };
      var area = path(pst) + "L" + X(pst[pst.length - 1][0]).toFixed(1) + " " + y0.toFixed(1) + "L" + xs.toFixed(1) + " " + y0.toFixed(1) + "Z", gid = "rdg" + k + String(t0).slice(-5), ex = X(pst[pst.length - 1][0]), ey = Y(v1);
      var dp = m[3] ? (Math.abs(v0) >= 1000 ? 0 : Math.abs(v0) >= 50 ? 2 : 4) : 3;
      var svg = '<svg class="rdmv-g" viewBox="0 0 ' + W + " " + H + '" aria-hidden="true"><defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + col + '" stop-opacity="' + (ch >= 0 ? .35 : .05) + '"/><stop offset="1" stop-color="' + col + '" stop-opacity="' + (ch >= 0 ? .05 : .35) + '"/></linearGradient></defs>' +
        '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y0.toFixed(1) + '" y2="' + y0.toFixed(1) + '" stroke="#8d877a" stroke-dasharray="3 4" stroke-width="1"/>' +
        '<path d="' + area + '" fill="url(#' + gid + ')"/>' + (pre.length > 1 ? '<path d="' + path(pre) + '" fill="none" stroke="#6b665a" stroke-width="1.6" stroke-linejoin="round"/>' : "") +
        '<path d="' + path(pst) + '" fill="none" stroke="' + col + '" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>' +
        '<line x1="' + xs.toFixed(1) + '" x2="' + xs.toFixed(1) + '" y1="' + (T - 6) + '" y2="' + (H - B + 4) + '" stroke="#f2b01e" stroke-width="1.2"/><text x="' + (xs > W * 0.62 ? xs - 3 : xs + 3).toFixed(1) + '" y="' + (T - 4) + '" class="rdmv-l" fill="#f2b01e"' + (xs > W * 0.62 ? ' text-anchor="end"' : "") + '>publication</text>' +
        '<circle cx="' + xs.toFixed(1) + '" cy="' + y0.toFixed(1) + '" r="3" fill="#12110e" stroke="#f2b01e" stroke-width="1.5"/><circle cx="' + ex.toFixed(1) + '" cy="' + ey.toFixed(1) + '" r="3.6" fill="' + col + '" stroke="#12110e" stroke-width="1.5"/>' +
        '<text x="' + L + '" y="' + (H - 4) + '" class="rdmv-l">avant ' + fmt(v0, dp) + '</text><text x="' + (W - R) + '" y="' + (H - 4) + '" class="rdmv-l" text-anchor="end" fill="' + col + '">' + (live ? "maintenant " : Date.now() - t0 > 48 * 36e5 ? "48 h après " : "dernier cours ") + fmt(v1, dp) + "</text></svg>";
      var chip = function (lab, v) { return '<span class="rdmv-c' + (v === null ? " na" : v >= 0 ? " up" : " down") + '"><small>' + lab + "</small>" + fm(v) + "</span>"; };
      return '<div class="rdmv2"><div class="rdmv-h"><span>' + m[1] + '</span><b class="num ' + (ch >= 0 ? "up" : "down") + '">' + fm(ch) + "</b></div>" + svg + '<div class="rdmv-cs">' + chip("+1 h", at(1)) + chip("+4 h", at(4)) + chip("+24 h", at(24)) + "</div></div>";
    }).filter(Boolean);
    if (!cells.length) return "";
    var age = (Date.now() - t0) / 36e5;
    return '<div class="rdsec"><h4>Réaction des marchés depuis la publication</h4><div class="rdmvs2">' + cells.join("") + '</div><p class="hint">Gris : les 6 heures avant la publication. Couleur : le mouvement depuis (vert = hausse, rouge = baisse), mesuré à partir du dernier cours horaire avant la publication' + (age > 48 ? ", sur les 48 heures qui ont suivi" : "") + ". D'autres nouvelles ont pu jouer entre-temps : c'est une observation, pas une preuve de cause.</p></div>";
  }
  function rdFigures(it) { /* chiffres « publié contre attendu » repérés dans le titre et le résumé */
    var txt = it.t + " " + (it.x || ""), out = [], rx = /([+−-]?\d[\d.,]*\s*(?:K|M|B|%|bps?|pb)?)\s*(?:vs\.?|versus|contre)\s*([+−-]?\d[\d.,]*\s*(?:K|M|B|%|bps?|pb)?)\s*(?:expected|attendus?|prévus?|estimate[sd]?|consensus|est\.?)/gi, m;
    while ((m = rx.exec(txt)) && out.length < 3) { var pre = txt.slice(0, m.index).replace(/^FinancialJuice:\s*/i, "").split(/[.;|]|\bvs\b/).pop().replace(/[:\s]+$/, "").trim().split(/\s+/).slice(-7).join(" "); out.push([m[1].trim(), m[2].trim(), pre]); }
    var ev = null, t0 = it.ts ? Date.parse(it.ts) : null;
    if (t0) ev = ((AUTO && AUTO.calendar && AUTO.calendar.events) || []).filter(function (e) { var x = Date.parse(e.d); return e.a && x <= t0 + 5 * 6e4 && x >= t0 - 3 * 36e5 && (e.i === "High" || e.i === "Medium") && (it.a || []).indexOf(e.c) >= 0; }).sort(function (a, b) { return Math.abs(Date.parse(a.d) - t0) - Math.abs(Date.parse(b.d) - t0); }).slice(0, 3);
    if (!out.length && !(ev && ev.length)) return "";
    var h = '<div class="rdsec"><h4>Les chiffres</h4>';
    if (out.length) h += '<div class="rdfig">' + out.map(function (f) { var a = cfNum(f[0]), b = cfNum(f[1]), d = a !== null && b !== null ? a - b : null; return '<div>' + (f[2] ? '<em class="rdfig-n">' + esc(f[2]) + "</em>" : "") + '<small>Publié</small><b>' + esc(f[0]) + "</b><small>Attendu</small><b>" + esc(f[1]) + "</b>" + (d !== null ? '<span class="' + (d > 0 ? "up" : d < 0 ? "down" : "") + '">' + (d > 0 ? "Au-dessus des attentes" : d < 0 ? "En dessous des attentes" : "Conforme aux attentes") + "</span>" : "") + "</div>"; }).join("") + "</div>";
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
        if (body) { paras = body.split(/\n+/).map(function (x) { return x.trim(); }).filter(function (x) { return x.length > 1; }); if (paras.length < 3) paras = rdSents(body); return true; }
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
    { id: "mf", u: function (x) { return MF_RELAY + "/a?x=1&u=" + encodeURIComponent(x); } },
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
    var c = typeof AbortController === "function" ? new AbortController() : null, tm = setTimeout(function () { if (c) c.abort(); }, 12000);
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
  /* 21 déc. 2026 : paragraphes de 3 phrases sans couper « 0.5 percent », « U.S. » ni « p.m. » (même règle que le relais ; sans « lookbehind », refusé par les vieux iPhone) */
  function rdSents(t) {
    var L = [], keep = false, out = [];
    String(t).replace(/([.!?]["»”’)]?)\s+(?=["“«‘(]?[A-ZÀ-Þ0-9])/g, "$1\u0001").split("\u0001").forEach(function (x) {
      if (keep) L[L.length - 1] += " " + x; else L.push(x);
      keep = /(?:^|[\s(."“])(?:[A-Z]|[ap]\.m|Mr|Mrs|Ms|Dr|St|Gov|Sen|Rep|Gen|Col|Lt|Sgt|Prof|Jr|Sr|vs|No|Nos|Jan|Feb|Aug|Sept|Oct|Nov|Dec)\.$/.test(x);
    });
    for (var i = 0; i < L.length; i += 3) out.push(L.slice(i, i + 3).join(" ").trim());
    return out.filter(Boolean);
  }
  function rdHost(u) { try { return new URL(u).hostname.replace(/^www\./, ""); } catch (e) { return ""; } }
  function rdWords(t) { var st = { the: 1, and: 1, for: 1, with: 1, from: 1, after: 1, over: 1, amid: 1, says: 1, said: 1, into: 1, than: 1, its: 1, that: 1, this: 1, are: 1, was: 1, new: 1 }; return (String(t).toLowerCase().match(/[a-z0-9$%']{3,}/g) || []).filter(function (w) { return !st[w]; }); }
  /* 21 déc. 2026 : « même information » seulement si les deux titres partagent au moins la moitié de leurs mots ; sinon l'article trouvé parle du même sujet */
  function rdSame(a, b) { var A = rdWords(a), B = {}; rdWords(b).forEach(function (w) { B[w] = 1; }); var n = A.filter(function (w) { return B[w]; }).length; return A.length && n / A.length >= 0.5 ? "Même information" : "Article sur le même sujet (pas la même dépêche)"; }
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
    var show = function (h, how) { if (!$("rdFull") || $("reader")._it !== it) return; box.innerHTML = '<h4>Article complet</h4><div class="rdbody">' + h + '</div><p class="hint">' + how + "</p>"; box.hidden = false; var s = $("rdSum"); if (s) s.hidden = true; setTimeout(rdTrBody, 0); };
    if (LN.art[it.l]) return show(LN.art[it.l], "Mode lecture (texte de la page publique, traduit automatiquement).");
    var realU = typeof it.u === "string" && /^https?:/.test(it.u) ? it.u : ""; /* dans le fil, « u » signale une news urgente (vrai / faux), pas une adresse */
    if (/news\.google\.com/.test(it.l) && !realU && !it.gnTry) { it.gnTry = 1; rdGn(it); return; }
    /* 21 déc. 2026 : Google refuse souvent de donner la vraie adresse (titres AP et Reuters récents) : le relais cherche le même article chez un média public, d'après son titre */
    if (/news\.google\.com/.test(it.l) && !realU && !it.sTry) {
      it.sTry = 1; box.hidden = false; box.innerHTML = '<div class="rdload"><i></i><i></i><i></i></div><p class="hint">Recherche du même article chez un média public…</p>';
      lnGet(MF_RELAY + "/s?q=" + encodeURIComponent(it.t) + (/^Reuters/.test(it.src || "") ? "&src=Reuters" : ""), 15000).then(function (x) { var j = JSON.parse(x); if (!j.html) throw new Error("rien");
        LN.art[it.l] = '<p class="rdalt"><b>' + rdSame(it.t, j.t) + ', article public de ' + esc(j.s) + "</b> : « " + esc(j.t) + " ».</p>" + rdMdSafe(j.html);
        if ($("reader")._it === it) rdReader(it, 0);
      }).catch(function () { if ($("reader")._it === it) rdReader(it, 0); });
      return;
    }
    if (/news\.google\.com/.test(it.l) && !realU) { box.hidden = false; box.innerHTML = '<p class="hint">Le texte de cet article n\'est pas encore lisible ici ; la fiche ci-dessous donne l\'essentiel, et le lien « Page d\'origine » l\'ouvre chez la source.</p>'; return; }
    var url = realU || it.l, pw = RD_PW.test(rdHost(url)), alt = pw ? (it.alt && it.alt.l ? it.alt : rdAltLocal(it)) : null;
    /* abonnés : l'article public équivalent d'abord (rapide et lisible), la page d'origine ensuite */
    var altL = alt ? [alt].concat(it.alt === alt ? (it.alts || []) : []) : [];
    if (pw && it.alt) { var loc = rdAltLocal(it); if (loc && !altL.some(function (a) { return a.l === loc.l; })) altL.push(loc); } /* titre proche du fil en dernier recours */
    /* 3 déc. 2026 : abonnés -> le relais cherche la même information chez un média public et renvoie directement son texte */
    if (pw && !it.sTry) {
      it.sTry = 1; box.hidden = false; box.innerHTML = '<div class="rdload"><i></i><i></i><i></i></div><p class="hint">Article réservé aux abonnés de ' + esc(it.src || "la source") + ' : recherche de la même information chez un média public…</p>';
      /* 14 déc. 2026 : le nom de la source (Reuters / Bloomberg) aide le relais à trouver les journaux qui reprennent la dépêche */
      var srcN = (/^(Reuters|Bloomberg)/.exec(it.src || "") || /(reuters|bloomberg)\.com$/.exec(rdHost(url)) || [])[1] || "";
      lnGet(MF_RELAY + "/s?q=" + encodeURIComponent(it.t) + (srcN ? "&src=" + srcN.charAt(0).toUpperCase() + srcN.slice(1).toLowerCase() : ""), 15000).then(function (x) { var j = JSON.parse(x); if (!j.html) throw new Error("rien");
        var hh = '<p class="rdalt"><b>' + rdSame(it.t, j.t) + ', article public de ' + esc(j.s) + "</b> : « " + esc(j.t) + " ». L" + "\'article d" + "\'origine de " + esc(it.src || "la source") + " est réservé à ses abonnés.</p>" + rdMdSafe(j.html);
        LN.art[it.l] = hh; if ($("reader")._it === it) rdReader(it, 0);
      }).catch(function () { if ($("reader")._it === it) rdReader(it, 0); });
      return;
    }
    var own = pw ? ' <a class="chip" data-ext="1" href="' + esc(url) + '" target="_blank" rel="noopener">Lire l\'original sur ' + esc((it.src || rdHost(url)).replace(/ (Monde|Politique|Économie)$/, "")) + " avec mon compte</a>" : "";
    var orig = ' <a class="chip" data-ext="1" href="' + esc(url) + '" target="_blank" rel="noopener">Lire sur ' + esc((it.src || rdHost(url)).replace(/ (Monde|Politique|Économie)$/, "")) + " ↗</a>";
    if (/\/(video|videos|watch|live|program|podcasts?)\//i.test(url) || /youtube\.com|youtu\.be/.test(url)) { box.hidden = false; box.innerHTML = '<p class="hint">Ce lien est une vidéo : il n\'y a pas de texte à lire ici. Le résumé est ci-dessous.' + orig + "</p>"; return; }
    var t0 = Date.now();
    var targets = altL.length ? altL.map(function (a) { return { u: a.l, alt: a }; }) : pw ? [] : [{ u: url }], ti = 0, list = [{ id: "tous", race: rdSvcOrder().filter(function (x) { return x.id !== "jina2"; }) }], i = 0;
    if (pw && !alt) tryN = 1; /* rien à lire : message tout de suite, sans attente */
    var step = function () {
      if (!$("rdFull") || $("reader")._it !== it) return;
      if (i >= list.length) { ti++; i = 0; }
      if (Date.now() - t0 > 15000) ti = targets.length; /* au-delà de 15 s : on s'arrête et on le dit */
      if (ti >= targets.length) {
        if (tryN < 0) { box.innerHTML = '<div class="rdload"><i></i><i></i><i></i></div><p class="hint">Les services de lecture sont chargés, nouvel essai dans quelques secondes…</p>'; setTimeout(function () { rdReader(it, tryN + 1); }, 5000); return; }
        box.innerHTML = '<p class="hint">' + (pw ? "Le texte de cet article est réservé aux abonnés de " + esc(it.src || "la source") + (alt ? "" : " et aucun média public n'a encore repris cette information") + " : le résumé et la fiche détaillée sont ci-dessous." + own : "Le texte complet n'a pas pu être chargé : le site refuse les services de lecture ou ils sont trop lents. Le résumé est ci-dessous." + orig) + ' <button type="button" class="chip" data-rdretry="1">Réessayer</button></p>';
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
  /* 3 déc. 2026 : lien Google Actualités -> le relais retrouve l'article réel et renvoie son texte */
  function rdMdSafe(h) { var d = document.createElement("div"); d.innerHTML = String(h); d.querySelectorAll("script,style,iframe,img,a").forEach(function (x) { x.replaceWith(document.createTextNode(x.textContent || "")); }); return d.innerHTML; }
  function rdGn(it) {
    var box = $("rdFull"); box.hidden = false; box.innerHTML = '<div class="rdload"><i></i><i></i><i></i></div><p class="hint">Recherche de l\'article d\'origine…</p>';
    rdFetchSvc(RD_SVC[0], it.l).then(function (h) { if ($("reader")._it !== it) return; LN.art[it.l] = h; rdReader(it, 0); }, function () { if ($("reader")._it === it) rdReader(it, 0); });
  }
  /* Préchargement : dès que le doigt ou la souris se pose sur un titre, le texte est demandé au relais ; au clic, il s'affiche tout de suite */
  var RD_PRE = {};
  function rdPrefetch(u) {
    LN.art = LN.art || {}; if (!u || LN.art[u] || RD_PRE[u] || RD_PW.test(rdHost(u)) || /youtube|\/video/.test(u)) return;
    RD_PRE[u] = 1; rdFetchSvc(RD_SVC[0], u).then(function (h) { if (!LN.art[u]) LN.art[u] = h; }, function () { /* le lecteur réessaiera au clic avec les autres services */ });
  }
  var rdPreT = null;
  document.addEventListener("pointerdown", function (e) { var a = e.target.closest && e.target.closest('a[href^="http"]'); if (a && !a.dataset.ext && !/philippembulu1-dot\.github\.io/.test(a.href)) rdPrefetch(a.getAttribute("href")); }, true);
  document.addEventListener("mouseover", function (e) { var a = e.target.closest && e.target.closest('a[href^="http"]'); clearTimeout(rdPreT); if (a && !a.dataset.ext && !/philippembulu1-dot\.github\.io/.test(a.href)) rdPreT = setTimeout(function () { rdPrefetch(a.getAttribute("href")); }, 180); }, true);
  function rdLoadFull(it) {
    var box = $("rdFull"); if (!box) return;
    var show = function (raw) { if (!$("rdFull") || $("reader")._it !== it) return; var h = rdFullHtml(raw); if (!h) return; box.innerHTML = '<h4>Article complet</h4><div class="rdbody">' + h + '</div><p class="hint">Texte complet publié par ' + esc(it.src) + " dans son propre fil d'actualité, affiché ici comme dans un lecteur de flux (traduit automatiquement).</p>"; box.hidden = false; setTimeout(rdTrBody, 0); var s = $("rdSum"); if (s) s.hidden = true; };
    if (LN.full && LN.full[it.l]) return show(LN.full[it.l]);
    box.hidden = false; box.innerHTML = '<p class="hint">Chargement de l\'article complet…</p>';
    lnGet("https://api.rss2json.com/v1/api.json?rss_url=" + encodeURIComponent("https://investinglive.com/feed/"), 10000).then(function (x) {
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
      /* 14 déc. 2026 : vignette Bing (640 px) montrée à sa vraie taille, entière, sur un fond flou de la même photo : ni étirée ni recadrée */
      (it.img ? (/bing\.com\/th\?/.test(it.img) ? '<figure class="nwph rdph rdsmall"><img class="rdbg" src="' + esc(it.img.replace(/&w=\d+&h=\d+&c=\d+$/, "")) + '" alt="" aria-hidden="true" decoding="async" referrerpolicy="no-referrer"><img class="rdfg" src="' + esc(it.img.replace(/&w=\d+&h=\d+&c=\d+$/, "")) + '" alt="" decoding="async" referrerpolicy="no-referrer"><figcaption>' : '<figure class="nwph rdph"><img src="' + esc(it.img) + '" alt="" decoding="async" referrerpolicy="no-referrer"><figcaption>') + 'Photo : ' + esc(it.img_src || it.src || host) + "</figcaption></figure>" : "") +
      '<div id="rdBank"></div><div class="rdsec rdfull" id="rdFull" hidden></div><div class="rdsec" id="rdSum"><h4>Résumé publié par ' + esc(it.src || host) + '</h4><p class="rdx" id="rdX">' + (it.x ? esc(it.x.length >= 390 ? it.x.replace(/\s+\S*$/, "") + "…" : it.x) : "Cette source ne publie que le titre dans son fil : le terminal complète avec les chiffres, la réaction des marchés et l'explication ci-dessous.") + "</p></div>";
    var srcl = '<p class="rdsrcl">' + (yt ? "Vidéo lue dans le terminal. " : (/financialjuice/i.test(orig) ? "FinancialJuice ne publie que des flashs d'une ligne. Page d'origine : " : "Page d'origine : ")) + '<a data-ext="1" href="' + esc(orig) + '" target="_blank" rel="noopener">' + esc(host || "lien") + " ↗</a></p>";
    var side = yt ? "" : relSheet(it) + rdFigures(it) + rdMoves(it) + rdTopic(it) + rdRelated(it);
    box.innerHTML = '<div class="rdbg" data-rdclose="1"></div><div class="rdpan rd2" role="document">' +
      '<header class="rdhead"><div class="rdtop"><span class="rdchip">' + esc(it.src || host) + "</span>" + relBadge(it) + (when ? '<span class="rdwhen">' + when + " · heure de Kinshasa</span>" : "") + '<button type="button" class="btn rdx-close" data-rdclose="1" aria-label="Fermer">✕</button></div>' +
      '<h2 class="rdt" id="rdT">' + esc(it.t) + "</h2>" + (it.a && it.a.length ? '<div class="rdtags">' + it.a.map(function (a) { return "<span>" + esc(typeof nwAn === "function" ? nwAn(a) : a) + "</span>"; }).join("") + "</div>" : "") + "</header>" +
      '<div class="rdcols' + (side ? "" : " one") + '"><main class="rdmain"><p class="rdfr" id="rdFr" hidden></p>' + body + '<p class="rdtrst" id="rdTrSt" hidden></p>' + srcl + "</main>" + (side ? '<aside class="rdside">' + side + "</aside>" : "") + "</div></div>";
    box.hidden = false; document.body.classList.add("rdon"); ficheFx(box);
    box._back = document.activeElement; var c = box.querySelector(".rdx-close"); if (c) c.focus();
    box._it = it;
    if (it.full) { LN.art = LN.art || {}; LN.art[it.l] = it.full; } /* texte déjà récupéré par le robot (sites qui refusent le relais) */
    if (!yt && /investinglive\.com/i.test(orig) && !/financialjuice/i.test(orig)) rdLoadFull(it);
    else if (!yt && /^https?:\/\//i.test(orig) && !/financialjuice\.com|translate\.google/i.test(orig)) rdReader(it);
    var bk = $("rdBank"); if (bk && it.bank && it.asset && typeof it.v === "number") bk.outerHTML = rdBank(it); /* fiche seulement s'il y a une vraie cible chiffrée */
  }
  /* 7 déc. 2026 : tout le texte de l'article est traduit d'un bloc (relais, sinon Google), l'original reste au survol */
  function rdTrBody() {
    var b = document.querySelector("#rdFull .rdbody"); if (!b || b.dataset.tr) return; b.dataset.tr = "1";
    var els = [].slice.call(b.querySelectorAll("p, h5, li")).filter(function (e) { var t = e.textContent.trim(); return t.length > 2 && /[a-z]{3}/i.test(t) && !/[éèàùçêâ]/.test(t) && !e.querySelector("p, li"); });
    if (!els.length) return; var st = $("rdTrSt"); if (st) { st.hidden = false; st.textContent = "Traduction en français de l'article…"; }
    var batches = [], cur = [], len = 0; els.forEach(function (e) { var t = e.textContent.replace(/\s+/g, " ").trim(); if (len + t.length > 1500 && cur.length) { batches.push(cur); cur = []; len = 0; } cur.push([e, t]); len += t.length + 1; }); if (cur.length) batches.push(cur);
    var done = 0, okN = 0;
    batches.forEach(function (bt) {
      var one = function (pair) { return gtxGet(pair[1].slice(0, 1800), "auto", 12000).then(function (r) { var f = (JSON.parse(r)[0] || []).map(function (q) { return q[0] || ""; }).join("").trim(); if (f) { pair[0].title = pair[1]; pair[0].textContent = f; TRX.c[pair[1]] = f; TRX.out[f] = 1; okN++; } }).catch(function () { /* reste en anglais */ }); };
      var p = bt.length === 1 ? one(bt[0]) : gtxGet(bt.map(function (x) { return x[1]; }).join("\n"), "auto", 15000).then(function (r) {
        var parts = (JSON.parse(r)[0] || []).map(function (q) { return q[0] || ""; }).join("").split("\n");
        if (parts.length !== bt.length) return Promise.all(bt.map(one));
        bt.forEach(function (x, k) { var f = parts[k].trim(); if (f) { x[0].title = x[1]; x[0].textContent = f; TRX.c[x[1]] = f; TRX.out[f] = 1; okN++; } });
      }).catch(function () { return Promise.all(bt.map(one)); });
      p.then(function () { done++; if (done === batches.length && st) st.textContent = okN >= els.length ? "Article traduit en français automatiquement (texte original au survol d'un paragraphe)." : "Traduit en partie (" + okN + " sur " + els.length + " paragraphes) : le service de traduction est saturé, réessai automatique."; if (done === batches.length && okN < els.length) setTimeout(function () { var bb = document.querySelector("#rdFull .rdbody"); if (bb) { delete bb.dataset.tr; rdTrBody(); } }, 20000); });
    });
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
    return L.length ? '<div class="rdrel"><h4>Sur le même sujet</h4><ul class="flash">' + L.map(function (x) { return '<li class="artli-ph">' + (typeof nwPh === "function" ? nwPh(x, "artth") : "") + '<span class="ft num">' + new Date(flashTime(x)).toLocaleString("fr-FR", { timeZone: KIN, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) + '</span><a href="' + esc(x.l) + '" target="_blank" rel="noopener">' + esc(x.t) + "</a>" + (x.x ? '<p class="fx">' + esc(x.x.slice(0, 180)) + "</p>" : "") + '<span class="fs">' + esc(x.src) + "</span></li>"; }).join("") + "</ul></div>" : "";
  }
  function rdClose() { var box = $("reader"); if (!box || box.hidden) return; box.hidden = true; ficheOut(box, function () { if (!box.hidden) return; box.innerHTML = ""; document.body.classList.remove("rdon"); }); if (box._back && box._back.focus) try { box._back.focus(); } catch (e) { /* élément disparu */ } }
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
      /* 20 déc. 2026 : dictionnaire inchangé depuis la dernière lecture → rien à refaire (évitait un parcours complet de la page toutes les 30 min) */
      if (j && TRX.ready && TRX.info && TRX.info.generated && TRX.info.generated === j.generated) return "same";
      if (j && j.tr) { TRX.srv = j.tr; TRX.info = { generated: j.generated, count: j.count, pending: j.pending, error: j.error, model: j.model }; Object.keys(j.tr).forEach(function (k) { TRX.out[j.tr[k]] = 1; }); }
    }).catch(function () { TRX.info = { error: "dictionnaire de traduction indisponible" }; }).then(function (same) {
      if (same === "same") return;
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
  /* 8 déc. 2026 : les noms de sources gardent leur langue d'origine (« The Guardian World » ne devient plus « Le Monde Gardien ») */
  var TR_SRCNAME = /^(The |)(Guardian|BBC|Reuters|Bloomberg|BNN Bloomberg|AP|AP News|Associated Press|AFP|Al Jazeera|CNBC|NPR|DW|France 24|MarketWatch|Financial Times|Wall Street Journal|Investing\.com|investingLive|ForexLive|FXStreet|Kitco|Nikkei|ING|Federal Reserve|White House|State Department|US Treasury|Bank of [A-Z][a-z]+|European [A-Z][a-z]+|Council of the EU|Economist|Fed|ECB|BoE|BoJ|SNB|RBA|BoC|RBNZ|IMF|OECD|BIS|World Bank|EIA|USNI|Splash247|gCaptain|Lloyd's List|TradingView|Myfxbook|CFTC|CME|Polymarket|Kalshi|GDELT|ACLED|UN News|NATO|Yahoo Finance|Google News|Seeking Alpha|Zero Hedge|Business Insider|Axios|Politico|CNN|Fox Business|Barron's|Morningstar|S&P Global|Moody's|Fitch)\b/;
  function trWanted(s) {
    var t = s.trim(); if (TR_SRCNAME.test(t) && t.split(/\s+/).length <= 6 && !/[.!?]$/.test(t)) return false;
    if (t.length < 10 || !/[a-z]{3}/i.test(t) || TR_FR.test(t) || /[éèàùçêâîôû]/i.test(t) || /\s[:;!?»]/.test(t) || /\d\s%/.test(t) || /^https?:/i.test(t) || TRX.out[t]) return false;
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
  /* 20 déc. 2026 : le parcours de toute la page (des milliers de textes) bloquait l'écran 0,5 à 0,8 s ; il se fait maintenant par petits
     morceaux de 8 ms, l'écran reste fluide entre deux morceaux. Les petits parcours (un bloc qui vient d'apparaître) restent immédiats. */
  function trScan(root) {
    if (!TRX.on || !root) return;
    var w = document.createTreeWalker(root.nodeType === 3 ? root.parentNode || document.body : root, NodeFilter.SHOW_TEXT, null), add = 0, big = root.nodeType === 1;
    var step = function () {
      var t0 = performance.now(), n;
      while ((n = w.nextNode())) {
        var t = n.nodeValue; if (t && t.length >= 10 && trWanted(t) && n.isConnected && !trSkip(n.parentNode)) {
          if (!trApply(n)) { var k = t.trim(); if (!TRX.qs[k]) { TRX.qs[k] = 1; TRX.q.push(k); add++; } TRX.nodes.push(n); } }
        if (big && performance.now() - t0 > 8) { setTimeout(step, 0); return; }
      }
      if (add) trKick();
    };
    step();
  }
  function trKick() { clearTimeout(TRX.tm); if (!TRX.ready) return; TRX.tm = setTimeout(trRun, 350); }
  function trSave() { try { var k = Object.keys(TRX.c); if (k.length > 2500) { k.slice(0, k.length - 2000).forEach(function (x) { delete TRX.c[x]; }); } localStorage.setItem("mf-trc", JSON.stringify(TRX.c)); } catch (e) { /* stockage plein ou indisponible */ } }
  function trRun() {
    if (TRX.busy || !TRX.q.length) return;
    var batch = [], len = 0;
    while (TRX.q.length && batch.length < 25 && len + TRX.q[0].length < 1500) { var x = TRX.q.shift().replace(/\n/g, " "); batch.push(x); len += x.length + 1; }
    if (!batch.length) batch.push(TRX.q.shift().slice(0, 1800));
    TRX.busy = true;
    gtxGet(batch.join("\n"), "en", 10000).then(function (r) {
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
  var trRun0 = trRun; trRun = function () { if (TRX.q._solo > 0 && !TRX.busy && TRX.q.length) { TRX.q._solo--; var one = TRX.q.shift(); TRX.busy = true; gtxGet(one, "en", 10000).then(function (r) { var j = JSON.parse(r), f = (j[0] || []).map(function (p) { return p[0] || ""; }).join("").trim(); if (f) { TRX.c[one] = f; TRX.out[f] = 1; trSave(); } }).catch(function () { }).then(function () { TRX.busy = false; TRX.nodes = TRX.nodes.filter(function (n) { return n.isConnected && !trApply(n); }); if (TRX.q.length) setTimeout(trRun, 150); }); return; } trRun0(); };
  if (typeof MutationObserver === "function") {
    var trPend = [], trT = null;
    new MutationObserver(function (ms) {
      if (!TRX.on) return;
      ms.forEach(function (m) { if (m.type === "characterData") { if (!TRX.out[(m.target.nodeValue || "").trim()]) trPend.push(m.target); } else Array.prototype.forEach.call(m.addedNodes, function (n) { if (n.nodeType === 1 || n.nodeType === 3) trPend.push(n); }); });
      clearTimeout(trT); trT = setTimeout(function () {
        /* 20 déc. 2026 : chaque bloc n'est parcouru qu'une fois (un bloc dont le parent est déjà dans la liste est sauté),
           et le tout par morceaux de 8 ms : changer de page ne fige plus l'écran le temps de chercher les textes à traduire */
        var L = trPend; trPend = []; var S = new Set(L), R = L.filter(function (n) { if (!n.isConnected) return false; for (var p = n.parentNode; p; p = p.parentNode) if (S.has(p)) return false; return true; });
        var i = 0, run = function () { var t0 = performance.now(); while (i < R.length && performance.now() - t0 < 8) trScan(R[i++]); if (i < R.length) setTimeout(run, 0); }; run();
      }, 120);
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  }
  /* 11 déc. 2026 : thème clair (inversion des couleurs du site, photos et vidéos gardées) et nom de l’agent IA choisi par l’utilisateur */
  function thApply() {
    var on = false; try { on = localStorage.getItem("mf-theme") === "clair"; } catch (e) { /* stockage indisponible */ }
    document.documentElement.classList.toggle("theme-clair", on);
    var b = $("thBtn"); if (b) { b.textContent = on ? "☾" : "☀"; b.setAttribute("aria-pressed", on ? "true" : "false"); b.title = on ? "Revenir au thème sombre" : "Passer au thème clair"; }
  }
  function agName() { var n = ""; try { n = localStorage.getItem("mf-agent-nom") || ""; } catch (e) { /* stockage indisponible */ } return n.trim() || "Alfred"; } /* 19 déc. 2026 : nom par défaut de l'analyste, comme sur Trade Sider */
  function agApply() { var s = $("iaagName"); if (s) s.textContent = agName(); }
  /* 20 déc. 2026 : taille d'affichage au choix (normal, compact, très compact), gardée sur chaque appareil */
  var DN = [["normal", 1, "A", "Affichage normal"], ["compact", 0.86, "A−", "Affichage compact"], ["tres", 0.76, "A=", "Affichage très compact"]];
  function dnCur() { var k = "normal"; try { k = localStorage.getItem("mf-dens") || "normal"; } catch (e) { /* stockage indisponible */ } return DN.filter(function (d) { return d[0] === k; })[0] || DN[0]; }
  function dnApply() {
    var d = dnCur(); document.documentElement.style.zoom = d[1] === 1 ? "" : String(d[1]); document.documentElement.setAttribute("data-dens", d[0]);
    var b = $("dnBtn"); if (b) { b.textContent = d[2]; b.setAttribute("aria-pressed", d[1] === 1 ? "false" : "true"); b.title = d[3] + " (toucher pour changer)"; }
  }
  thApply(); agApply(); dnApply();
  document.addEventListener("click", function (e) {
    if (e.target.closest && e.target.closest("#thBtn")) {
      try { localStorage.setItem("mf-theme", document.documentElement.classList.contains("theme-clair") ? "sombre" : "clair"); } catch (x) { /* stockage indisponible */ }
      location.reload(); return; /* 21 déc. 2026 : chaque thème a ses propres fichiers */
      thApply(); return;
    }
    if (e.target.closest && e.target.closest("#dnBtn")) {
      var i = DN.indexOf(dnCur()), nx = DN[(i + 1) % DN.length]; try { localStorage.setItem("mf-dens", nx[0]); } catch (x) { /* stockage indisponible */ }
      dnApply(); try { window.dispatchEvent(new Event("resize")); } catch (x) { /* ancien navigateur */ } if (typeof toast === "function") toast(nx[3]); return;
    }
    if (e.target.closest && e.target.closest("#iaagRen")) {
      var n = window.prompt("Nom de votre agent IA :", agName()); if (n === null) return;
      try { localStorage.setItem("mf-agent-nom", n.trim().slice(0, 30)); } catch (x) { /* stockage indisponible */ }
      agApply();
    }
  });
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
    var E = (CAL() && CAL().events) || [], now = Date.now();
    var done = E.filter(function (e) { return calOk(e) && e.a && Date.parse(e.d) <= now && (e.i === "High" || e.i === "Medium"); }).sort(function (a, b) { return Date.parse(b.d) - Date.parse(a.d) || (b.i === "High") - (a.i === "High"); });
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
  var G8_IND = [["cpi", "Inflation", " %"], ["core", "Inflation sous-jacente", " %"], ["rate", "Taux directeur", " %"], ["gdp", "Croissance", " %"], ["unemp", "Chômage", " %"], ["debt", "Dette publique", " % PIB"], ["pmi", "PMI manufacturier", ""]];
  var g8Ind = "cpi", g8Yrs = 5, g8Cmp = ["USD", "EUR", "GBP", "JPY"];
  try { var g8s = JSON.parse(localStorage.getItem("mf-g8") || "null"); if (g8s) { g8Ind = g8s.i || g8Ind; g8Yrs = g8s.y || g8Yrs; g8Cmp = g8s.c || g8Cmp; } } catch (e) { /* stockage indisponible */ }
  function g8Save() { try { localStorage.setItem("mf-g8", JSON.stringify({ i: g8Ind, y: g8Yrs, c: g8Cmp })); } catch (e) { /* stockage indisponible */ } }
  function g8Now(cur, ind) {
    var c = G8.filter(function (x) { return x[0] === cur; })[0], G = AUTO && AUTO.g8 && AUTO.g8.s, last = function (k) { var s = G && G[k] && G[k][cur]; return s && s.length ? { v: s[s.length - 1][1], d: String(s[s.length - 1][0]), src: "Banque mondiale (annuel)" } : null; };
    /* 28 nov. 2026 : même chiffre que le tableau « Indicateurs macro » (avant : Fed 3,875 % = milieu de fourchette BRI
       contre 4,00 % borne haute ailleurs ; chômage et croissance annuels de la Banque mondiale au lieu du dernier publié) */
    var same = { cpi: "cpi", rate: "rate", unemp: "unemp", gdp: "gdpy" }[ind];
    if (same && IND_C.indexOf(cur) >= 0) { var a = indAuto(same, cur); if (a) return { v: a.v, d: a.per, src: (ind === "gdp" ? "PIB sur 1 an ; " : "") + a.src }; }
    if (ind === "core") { var k = AUTO && AUTO.core && AUTO.core[c[3]]; return k && typeof k.v === "number" ? { v: k.v, d: new Date(k.asof + "T12:00:00Z").toLocaleDateString("fr-FR", { month: "short", year: "numeric", timeZone: "UTC" }), src: "sur 1 an, " + (k.via || "") } : null; } /* 11 déc. 2026 */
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
    var cmp = "", G = g8Ind === "core" ? AUTO && AUTO.core_hist : AUTO && AUTO.g8 && AUTO.g8.s && AUTO.g8.s[g8Ind]; /* 11 déc. 2026 : sous-jacente = moyennes annuelles OCDE */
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
      '<p class="hint">' + (g8Ind === "cpi" ? "Inflation sur 1 an, dernier mois publié (instituts officiels, OCDE) ; courbe = moyennes annuelles (Banque mondiale)." : g8Ind === "core" ? "Inflation hors alimentation et énergie sur 1 an, dernier mois publié (OCDE, Eurostat, BLS, BNS, Banque du Canada) ; courbe = moyennes annuelles OCDE (années complètes)." : g8Ind === "rate" ? "Taux directeurs officiels (BRI et banques centrales)." : g8Ind === "pmi" ? "Dernier PMI manufacturier publié (calendrier) : au-dessus de 50 = expansion." : "Banque mondiale, données annuelles (dernière année publiée).") + ' Carte complète : <a href="#/geo">Géopolitique</a>.</p>';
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
