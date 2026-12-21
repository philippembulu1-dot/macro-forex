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
  var MAXAGE = { daily: 6, weekly: 12, weeklylag: 19, monthly: 80, monthlylag: 105, monthlylag2: 140, quarterly: 215, news: 3, cbrss: 45, calendar: 8, annual: 800 };
  var STALE = { daily: 15, weekly: 30, weeklylag: 35, monthly: 120, monthlylag: 150, monthlylag2: 200, quarterly: 300, news: 10, cbrss: 90, calendar: 21, annual: 1100 };
  /* Type réel d'une source, y compris pour les états anciens repris tels quels par le robot (blocs non relancés) :
     communiqués des banques centrales (rss.*) et séries hebdomadaires de l'API FRED (signals.*, NFCI). */
  function srcKind(s) {
    var id = String(s.id || "");
    if (/^rss\./.test(id) && s.kind === "news") return "cbrss";
    if ((/^signals\./.test(id) || id === "fredapi.NFCI") && s.kind === "daily") return "weekly";
    return s.kind;
  }
  var IND_STAT = { auto: 0, tot: 0 };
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
    /* 13 déc. 2026 : une clé ou un secret pas encore créé n'est pas une panne (« à configurer ») ; un site protégé ou sous licence
       non plus (« non gratuit ») : seules les vraies pannes comptent « en échec » */
    if (!s.ok && (s.state === "attente_cle" || /secret[^.;]{0,60}absent|en attente (de la clé|des identifiants)/i.test((s.err || "") + " " + (s.label || "")))) return "cf";
    if (!s.ok && (s.state === "licence" || s.state === "indisponible" && /protégé|licence/i.test(s.label || ""))) return "nf";
    if (!s.ok) return "ko";
    if (!s.asof) return "old";
    var d = srcDate(s.asof);
    if (d > new Date().toISOString().slice(0, 10)) return "ok"; /* date future = horizon d'une projection : seul l'appel compte */
    var a = ageDays(d), k = srcKind(s);
    /* 13 déc. 2026 : pour les sources quotidiennes et les fils d'actualité, les samedis et dimanches ne comptent pas
       (rien n'est publié le week-end : un article du mercredi n'est pas « en retard » le dimanche) */
    if (k === "news" || k === "daily" || k === "calendar") a = workDays(d);
    return a <= (MAXAGE[k] || 30) ? "ok" : a <= (STALE[k] || 90) ? "old" : "st";
  }
  function workDays(d) {
    var t = Date.parse(String(d).slice(0, 10) + "T00:00:00Z"); if (isNaN(t)) return Infinity;
    var n = 0, now = Date.now(); for (t += 864e5; t <= now && n < 400; t += 864e5) { var w = new Date(t).getUTCDay(); if (w !== 0 && w !== 6) n++; }
    return n;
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

  function renderCot() { if (curBr === "cot") cqRender(); }
  /* ---------- COT (réécrit le 30 nov. 2026) : qui achète et qui vend sur les contrats à terme, en clair ---------- */
  var CQ = { tab: "vue", a: "XAU" };
  try { CQ.tab = localStorage.getItem("mf-cq-tab") || "tableau"; CQ.a = localStorage.getItem("mf-cq-a") || "XAU";
    if (!localStorage.getItem("mf-cqt-vu")) { CQ.tab = "tableau"; localStorage.setItem("mf-cqt-vu", "1"); localStorage.setItem("mf-cq-tab", "tableau"); }
    if (!localStorage.getItem("mf-cqb-vu")) { CQ.tab = "board"; localStorage.setItem("mf-cqb-vu", "1"); localStorage.setItem("mf-cq-tab", "board"); } } catch (x) { /* facultatif */ }   // 19 déc. 2026 : vue d'ensemble façon Trade Sider montrée une première fois   // 13 déc. 2026 : nouvelle vue « Tableau » montrée une première fois
  /* marché COT → [nom, série de prix quotidienne du robot, sens (+1 : acheter le contrat = le prix affiché monte), nom du prix] */
  var CQ_M = { XAU: ["Or", "gold", 1, "Or (XAU/USD)"], XAG: ["Argent", "silver", 1, "Argent"], WTI: ["Pétrole WTI", "oil", 1, "Pétrole WTI"], EUR: ["Euro", "eur", 1, "EUR/USD"], GBP: ["Livre sterling", "gbp", 1, "GBP/USD"],
    JPY: ["Yen", "jpy", -1, "USD/JPY"], CHF: ["Franc suisse", "chf", -1, "USD/CHF"], AUD: ["Dollar australien", "aud", 1, "AUD/USD"], CAD: ["Dollar canadien", "cad", -1, "USD/CAD"], NZD: ["Dollar néo-zélandais", "nzd", 1, "NZD/USD"],
    DXY: ["Dollar (DXY)", "dxy", 1, "Dollar (DXY)"], SPX: ["S&P 500", "es", 1, "S&P 500"], NAS: ["Nasdaq 100", "nq", 1, "Nasdaq 100"], DOW: ["Dow Jones", "dow", 1, "Dow Jones"], US10: ["Obligation US 10 ans", "us10", -1, "Taux US 10 ans"], BTC: ["Bitcoin", "btc", 1, "Bitcoin"] };
  var CQ_G = { mm: ["Fonds gérés (hedge funds, CTA)", "spéculent : suivent la tendance"], prod: ["Producteurs et négociants", "couvrent leur production : vendent quand le prix monte"], swap: ["Banques (swap dealers)", "contreparties de leurs clients"],
    am: ["Gérants d'actifs (fonds de pension, assureurs)", "investissent à long terme"], lev: ["Fonds à effet de levier (hedge funds)", "spéculent : rapides, suivent la tendance"], dealer: ["Banques (dealers)", "contreparties de leurs clients"] };
  function cqAll() { var C = (AUTO && AUTO.cot) || {}; return Object.keys(CQ_M).filter(function (k) { return C[k]; }).map(function (k) { return { k: k, x: C[k], m: CQ_M[k] }; }); }
  function cqN(v) { return v === null || v === undefined ? "–" : (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(Math.round(v)).toLocaleString("fr-FR"); }
  function cqLvl(ix) { if (ix === null || ix === undefined) return ["–", "#8d877a"]; return ix >= 90 ? ["au plus haut", "#3ddc97"] : ix >= 75 ? ["haute", "#8fd9b6"] : ix <= 10 ? ["au plus bas", "#ff5c4f"] : ix <= 25 ? ["basse", "#f29a90"] : ["dans la moyenne", "#bdb6a6"]; }
  function cqWeek(x) { var d = x.prev_net === null || x.prev_net === undefined ? null : x.net - x.prev_net; if (d === null) return ["–", ""];
    return x.net >= 0 ? (d >= 0 ? ["achètent davantage", "up"] : ["allègent leurs achats", "down"]) : (d <= 0 ? ["vendent davantage", "down"] : ["rachètent une partie de leurs ventes", "up"]); }
  function cqStreak(x) { var H = x.hist || []; if (H.length < 3) return 0; var s = 0, dir = 0; for (var i = H.length - 1; i > 0; i--) { var d = H[i] - H[i - 1], g = d > 0 ? 1 : d < 0 ? -1 : 0; if (!g) break; if (!dir) dir = g; if (g !== dir) break; s += g; } return s; }
  function cqPx(key) { var D = (AUTO && AUTO.daily && AUTO.daily[key]) || null; return D && D.c ? D.c : []; }
  function cqPxAt(P, d) { var v = null; for (var i = 0; i < P.length && P[i][0] <= d; i++) v = P[i][1]; return v; }
  function cqNext(d) { var t = parseD(d).getTime() + 10 * 864e5, nx = iso(new Date(parseD(d).getTime() + 7 * 864e5));
    return t >= Date.now() - 864e5 ? "Prochain rapport : <b>" + shortD(iso(new Date(t))) + "</b> <small>(positions du " + shortD(nx) + ")</small>" : "Rapport des positions du <b>" + shortD(nx) + "</b> : <b>attendu</b> <small>(en retard sur le vendredi habituel, souvent à cause d'un jour férié américain)</small>"; }
  /* position contre prix sur 4 semaines : les fonds suivent-ils le prix ou s'en écartent-ils ? */
  function cqDiv(r) { var H = r.x.h52 || [], P = cqPx(r.m[1]); if (H.length < 5 || !P.length || r.m[1] === "us10") return null; var a = H[H.length - 5], b = H[H.length - 1], pa = cqPxAt(P, a[0]), pb = cqPxAt(P, b[0]); if (!pa || !pb) return null;
    var dn = (b[1] - b[2]) - (a[1] - a[2]), am = (pb / pa - 1) * 100 * r.m[2]; return { dn: dn, am: am, same: (dn > 0) === (am > 0) }; }
  function cqRender() {
    var box = $("cqx"); if (!box) return;
    var L = cqAll(); if (!L.length) { box.innerHTML = '<section class="gxsec"><p class="hint">Rapport COT en attente du robot.</p></section>'; return; }
    var dt = L.map(function (r) { return r.x.date; }).sort().pop(), pub = iso(new Date(parseD(dt).getTime() + 3 * 864e5));
    var tabs = [["board", "Vue d'ensemble"], ["tableau", "Tableau"], ["vue", "Résumé"], ["marche", "Un marché en détail"], ["banques", "Banques"], ["comprendre", "Comprendre"]];
    var head = '<div class="gxhead"><div class="seg gxtabs" role="group" aria-label="Vue">' + tabs.map(function (t) { return '<button type="button" data-cqtab="' + t[0] + '" aria-pressed="' + (CQ.tab === t[0]) + '">' + t[1] + "</button>"; }).join("") + '</div><div class="gxfresh"><span>Positions du <b>' + shortD(dt) + "</b> " + badge(fresh(dt, "weekly")) + ' <small>CFTC, publiées le ' + shortD(pub) + '</small></span><span>' + cqNext(dt) + "</span></div></div>" +
      '<p class="cxclair"><b>En clair :</b> chaque vendredi, le régulateur américain (CFTC) publie qui achète et qui vend sur les contrats à terme (or, devises, indices…) au mardi précédent. On suit surtout les <b>spéculateurs</b> (fonds) : quand ils sont massivement acheteurs, beaucoup ont déjà acheté, et il reste peu d\'acheteurs pour pousser le prix ; au record, le risque de retournement augmente.</p>';
    var T = CQ.tab, body = T === "board" ? cbBoard() : T === "tableau" ? cqtTab() : T === "marche" ? cqTabMkt() : T === "banques" ? cqTabBank() : T === "comprendre" ? cqTabLearn() : cqTabAll(L);
    if (T !== "tableau" && T !== "comprendre" && T !== "board") body = aipSec("cot", CQ.a) + body;   /* 13 déc. 2026 : analyse IA en haut de chaque onglet */
    box.innerHTML = head + body + '<p class="gxfoot">Source : CFTC (rapports « Legacy », « Disaggregated » pour les métaux et le pétrole, « Traders in Financial Futures » pour les devises et les indices, « Bank Participation » mensuel), relevés par le robot. Contrats à terme américains seulement. Ce n\'est pas un conseil d\'investissement.</p>';
    if (T !== "board") setTimeout(T === "tableau" ? cqtDraw : cqCharts, 60);
  }
  /* verdict en une phrase, pour un débutant : que font les fonds et qu'est-ce que ça veut dire pour le prix */
  var CQ_INV = { JPY: "USD/JPY", CHF: "USD/CHF", CAD: "USD/CAD", US10: "le taux à 10 ans" };
  function cqVerdict(r) {
    var x = r.x, ix = x.idx3y, d = x.prev_net === null || x.prev_net === undefined ? 0 : x.net - x.prev_net, st = cqStreak(x), nm = r.m[0], up = x.net >= 0;
    var v;
    if (ix >= 90) v = { p: "attention : trop d'acheteurs", c: "#f2b01e", s: up ? "Les fonds n'ont jamais autant parié sur la hausse " + "depuis 3 ans. Presque tout le monde a déjà acheté : il reste peu d'acheteurs, une mauvaise nouvelle peut faire chuter le prix." : "Les fonds restent vendeurs, mais ils ne l'ont jamais été aussi peu depuis 3 ans : la pression à la baisse a presque disparu." };
    else if (ix <= 10) v = { p: "attention : trop de vendeurs", c: "#f2b01e", s: !up ? "Les fonds n'ont jamais autant parié sur la baisse depuis 3 ans. Presque tout le monde a déjà vendu : une bonne nouvelle peut faire remonter le prix très vite (rachats en urgence)." : "Les fonds restent acheteurs, mais ils ne l'ont jamais été aussi peu depuis 3 ans : le soutien à la hausse a presque disparu." };
    else if (up && d > 0) v = { p: "soutient la hausse", c: "#3ddc97", s: "Les fonds parient sur la hausse et en rajoutent" + (st >= 2 ? " depuis " + st + " semaines" : " cette semaine") + " : ils poussent le prix vers le haut." };
    else if (up && d < 0) v = { p: "la hausse s'essouffle", c: "#8fd9b6", s: "Les fonds parient encore sur la hausse mais réduisent leurs paris" + (st <= -2 ? " depuis " + (-st) + " semaines" : "") + " : la hausse perd du soutien." };
    else if (!up && d < 0) v = { p: "soutient la baisse", c: "#ff5c4f", s: "Les fonds parient sur la baisse et en rajoutent" + (st <= -2 ? " depuis " + (-st) + " semaines" : " cette semaine") + " : ils poussent le prix vers le bas." };
    else if (!up && d > 0) v = { p: "la baisse s'essouffle", c: "#f29a90", s: "Les fonds parient encore sur la baisse mais rachètent une partie de leurs paris" + (st >= 2 ? " depuis " + st + " semaines" : "") + " : la baisse perd de la force." };
    else v = { p: "rien de net", c: "#8d877a", s: "Les fonds n'ont presque pas bougé cette semaine." };
    if (CQ_INV[r.k]) v.s += " Attention, sens inverse : quand " + (r.k === "US10" ? "l'obligation" : "le " + nm.toLowerCase()) + " monte, " + CQ_INV[r.k] + " baisse.";
    return v;
  }
  function cqPill(v) { return '<span class="vpill" style="color:' + v.c + ";border-color:" + v.c + '">' + v.p + "</span>"; }
  /* ---------- Biais des institutionnels (3 déc. 2026) : les fonds (COT) + les banques centrales, en une carte par marché ---------- */
  var CQ_CB = { EUR: ["EUR", "la BCE", "l'euro"], GBP: ["GBP", "la Banque d'Angleterre", "la livre"], JPY: ["JPY", "la Banque du Japon", "le yen"], CHF: ["CHF", "la BNS", "le franc suisse"], AUD: ["AUD", "la RBA", "le dollar australien"], CAD: ["CAD", "la Banque du Canada", "le dollar canadien"], NZD: ["NZD", "la RBNZ", "le dollar néo-zélandais"] };
  /* resserrement attendu (en points de base) : taux attendu dans 12 mois (ou 6) moins le taux actuel, d'après les contrats à terme de taux courts */
  function cqTight(c, hz) {
    var H = AUTO && AUTO.cbprob && AUTO.cbprob.hist && AUTO.cbprob.hist[c], x = H && H[H.length - 1]; if (!x) return null;
    if (hz) return x.rate !== null && x.rate !== undefined && x[hz] !== null && x[hz] !== undefined ? { pb: (x[hz] - x.rate) * 100, h: hz === "r12" ? "12 mois" : "6 mois", d: x.d } : null;
    if (x.rate !== null && x.rate !== undefined && x.r12 !== null && x.r12 !== undefined) return { pb: (x.r12 - x.rate) * 100, h: "12 mois", d: x.d };
    if (x.rate !== null && x.rate !== undefined && x.r6 !== null && x.r6 !== undefined) return { pb: (x.r6 - x.rate) * 100, h: "6 mois", d: x.d };
    if (x.what && x.p !== null && x.p !== undefined) { var w = /hike/i.test(x.what) ? 25 : /cut/i.test(x.what) ? -25 : 0; return { pb: w * x.p / 100, h: "prochaine réunion", d: x.d }; }
    return null;
  }
  function cqPb(v) { return (v > 0 ? "+" : v < 0 ? "−" : "") + Math.round(Math.abs(v)) + " pb"; }
  function cqCB(k) {
    var fed = cqTight("USD"), m = CQ_CB[k];
    var fedTxt = fed ? (Math.abs(fed.pb) < 10 ? "la Fed devrait garder ses taux" : "la Fed devrait " + (fed.pb > 0 ? "monter" : "baisser") + " ses taux d'environ " + Math.round(Math.abs(fed.pb)) + " pb sur " + fed.h) : null;
    if (m) { var t = null; ["r12", "r6"].some(function (hz) { var a = cqTight(m[0], hz), b = cqTight("USD", hz); if (a && b) { t = a; fed = b; return true; } return false; }); if (!t) t = cqTight(m[0]);
      if (fed) fedTxt = Math.abs(fed.pb) < 10 ? "la Fed devrait garder ses taux" : "la Fed devrait " + (fed.pb > 0 ? "monter" : "baisser") + " ses taux d'environ " + Math.round(Math.abs(fed.pb)) + " pb sur " + fed.h;
      if (!t || !fed) return { s: 0, t: "Pas d'anticipation de taux disponible pour " + m[1] + "." };
      var d = t.pb - fed.pb, s = d > 15 ? 1 : d < -15 ? -1 : 0;
      return { s: s, t: (Math.abs(t.pb) < 10 ? m[1].replace(/^./, function (c) { return c.toUpperCase(); }) + " devrait garder ses taux" : m[1].replace(/^./, function (c) { return c.toUpperCase(); }) + " devrait " + (t.pb > 0 ? "monter" : "baisser") + " ses taux d'environ " + Math.round(Math.abs(t.pb)) + " pb sur " + t.h) + ", " + fedTxt + " : écart " + cqPb(d) + ", " + (s > 0 ? "<b class=\"up\">favorable à " + m[2] + "</b>" : s < 0 ? "<b class=\"down\">défavorable à " + m[2] + "</b>" : "sans avantage net") + "." }; }
    if (k === "DXY") { if (!fed) return { s: 0, t: "Anticipations de la Fed indisponibles." }; var o = ["EUR", "GBP", "JPY", "CHF"].map(function (c) { return cqTight(c); }).filter(Boolean), avg = o.length ? o.reduce(function (s, x) { return s + x.pb; }, 0) / o.length : 0, dd = fed.pb - avg, s2 = dd > 15 ? 1 : dd < -15 ? -1 : 0;
      return { s: s2, t: fedTxt.replace(/^./, function (c) { return c.toUpperCase(); }) + ", contre " + cqPb(avg) + " en moyenne pour la BCE, la BoE, la BoJ et la BNS : " + (s2 > 0 ? "<b class=\"up\">favorable au dollar</b>" : s2 < 0 ? "<b class=\"down\">défavorable au dollar</b>" : "sans avantage net pour le dollar") + "." }; }
    if (k === "XAU") { var G = typeof cbGold === "function" ? cbGold() : null; if (!G) return { s: 0, t: "Achats d'or des banques centrales indisponibles." };
      var s3 = G.m3 > 5 ? 1 : G.m3 < -5 ? -1 : 0; return { s: s3, t: "Les banques centrales " + (G.m3 >= 0 ? "ont <b class=\"up\">acheté " + fmt(G.m3, 0) + " tonnes</b>" : "ont <b class=\"down\">vendu " + fmt(-G.m3, 0) + " tonnes</b>") + " d'or sur 3 mois (" + fmt(G.m12, 0) + " t sur 12 mois, FMI)" + (G.top && G.top.length ? " ; plus gros acheteurs : " + G.top.map(function (r) { return esc(r.n); }).join(", ") : "") + ". " + (s3 > 0 ? "Un soutien de fond pour l'or." : "") }; }
    if (/^(SPX|NAS|DOW|BTC|XAG|US10)$/.test(k)) { if (!fed) return { s: 0, t: "Anticipations de la Fed indisponibles." }; var s4 = fed.pb > 15 ? -1 : fed.pb < -15 ? 1 : 0;
      return { s: s4, t: fedTxt.replace(/^./, function (c) { return c.toUpperCase(); }) + " : " + (s4 < 0 ? "des taux plus hauts <b class=\"down\">pèsent</b> sur " + (k === "US10" ? "le prix des obligations" : k === "XAG" ? "les métaux" : k === "BTC" ? "le Bitcoin" : "les actions") : s4 > 0 ? "des baisses de taux <b class=\"up\">soutiennent</b> " + (k === "US10" ? "le prix des obligations" : k === "XAG" ? "les métaux" : k === "BTC" ? "le Bitcoin" : "les actions") : "pas d'effet net attendu") + "." }; }
    return { s: 0, t: "Pas de banque centrale directement liée à ce marché." };
  }
  /* biais des fonds : direction de leurs paris et de leurs achats récents ; à un extrême, on neutralise (risque de retournement) */
  function cqFundBias(r) { var x = r.x, H = x.h52 || [], up = x.net >= 0, d4 = H.length > 4 ? (H[H.length - 1][1] - H[H.length - 1][2]) - (H[H.length - 5][1] - H[H.length - 5][2]) : 0, ix = x.idx3y;
    if (ix >= 90 || ix <= 10) return { s: 0, t: "Les fonds sont à un extrême sur 3 ans (" + ix + "/100) : beaucoup de monde du même côté, risque de retournement." };
    var s = up && d4 >= 0 ? 1 : !up && d4 <= 0 ? -1 : 0;
    return { s: s, t: "Les fonds parient sur la " + (up ? "hausse" : "baisse") + " et, sur 4 semaines, ils " + (d4 >= 0 ? "achètent" : "vendent") + " (" + cqN(d4) + " contrats) : " + (s > 0 ? "<b class=\"up\">ils poussent à la hausse</b>" : s < 0 ? "<b class=\"down\">ils poussent à la baisse</b>" : "leurs paris s'essoufflent") + "." }; }
  function cqInst(r) {
    var f = cqFundBias(r), c = cqCB(r.k), sc = f.s + c.s, inv = r.m[2] < 0;
    var lab = sc >= 2 ? ["biais haussier fort", "#3ddc97"] : sc === 1 ? ["biais plutôt haussier", "#8fd9b6"] : sc <= -2 ? ["biais baissier fort", "#ff5c4f"] : sc === -1 ? ["biais plutôt baissier", "#f29a90"] : ["pas de biais net", "#8d877a"];
    return { sc: sc, lab: lab, f: f, c: c, inv: inv };
  }
  function cqFr(t) { return String(t).replace(/ à le /g, " au ").replace(/ à les /g, " aux "); }
  function cqInstCard(r, big) { var b = cqInst(r); b.f.t = cqFr(b.f.t); b.c.t = cqFr(b.c.t);
    return '<div class="cqinst' + (big ? " big" : "") + '"><div class="cqih"><b>' + esc(r.m[0]) + '</b><span class="vpill" style="color:' + b.lab[1] + ";border-color:" + b.lab[1] + '">' + b.lab[0] + "</span></div>" +
      '<p><span class="cqit">Les fonds (COT)</span>' + b.f.t + '</p><p><span class="cqit">Les banques centrales</span>' + b.c.t + "</p>" + (b.inv ? '<p class="hint">Biais exprimé pour ' + esc(r.m[0].toLowerCase()) + " : effet inverse sur " + esc(r.m[3]) + ".</p>" : "") + "</div>"; }
  function cqInstHtml(L) {
    var main = ["XAU", "EUR", "GBP", "JPY", "CHF", "AUD", "CAD", "DXY", "SPX", "NAS"], byk = {}; L.forEach(function (r) { byk[r.k] = r; });
    return '<section class="gxsec"><h3>Le biais des institutionnels</h3><p class="hint">Deux types de gros acteurs donnent un biais : les <b>fonds</b> (rapport COT : dans quel sens ils parient et s\'ils en rajoutent) et les <b>banques centrales</b> (si elles vont monter ou baisser leurs taux plus que la Fed, d\'après les contrats à terme de taux ; pour l\'or, si elles achètent). Quand les deux vont dans le même sens, le biais est fort.</p><div class="cqinsts">' +
      main.filter(function (k) { return byk[k]; }).map(function (k) { return cqInstCard(byk[k]); }).join("") + '</div><p class="hint">Sources : CFTC (positions du mardi), Central Bank Watch (anticipations de taux, ' + (AUTO && AUTO.cbprob && AUTO.cbprob.hist && AUTO.cbprob.hist.USD ? "relevé du " + shortD(AUTO.cbprob.hist.USD[AUTO.cbprob.hist.USD.length - 1].d) : "") + "), FMI (réserves d'or). Un biais n'est pas un signal d'entrée.</p></section>";
  }
  /* ---------- 13 déc. 2026 : onglets Résumé, Un marché en détail, Banques et Comprendre dans le style du Tableau ---------- */
  function cqtHead(k) {
    var C = (AUTO && AUTO.cot) || {}, fam = CQT_FAM.filter(function (f) { return f[2].indexOf(k) >= 0; })[0] || CQT_FAM[0];
    var list = fam[2].filter(function (x) { return C[x]; });
    return '<div class="cqthd"><div class="seg" role="group" aria-label="Famille">' + CQT_FAM.map(function (f) { return '<button type="button" data-cqtf="' + f[0] + '" aria-pressed="' + (f[0] === fam[0]) + '">' + f[1] + "</button>"; }).join("") + "</div></div>" +
      '<div class="seg cqtmk" role="group" aria-label="Marché">' + list.map(function (x) { return '<button type="button" data-cqv="' + x + '" aria-pressed="' + (x === k) + '">' + esc(CQT_SHORT[x] || x) + "</button>"; }).join("") + "</div>";
  }
  function cqTile(r) {
    var x = r.x, v = cqVerdict(r), w = x.prev_net === null || x.prev_net === undefined ? null : x.net - x.prev_net, lv = cqLvl(x.idx3y), ix = x.idx3y === null || x.idx3y === undefined ? 50 : x.idx3y;
    var L = x.long || 0, S = x.short || 0, pl = Math.round(L / Math.max(1, L + S) * 100);
    return '<button type="button" class="cqtile" data-cqgo="' + r.k + '" aria-label="' + esc(r.m[0]) + ' : ouvrir le tableau">' +
      '<span class="cqtn"><b>' + esc(CQT_SHORT[r.k] || r.m[0]) + "</b><small>" + esc(r.m[3]) + "</small></span>" + cqPill(v) +
      '<span class="cqtrow">' + cqtDonut(L, S, 62) + '<span class="cqtnum"><small>' + (pl >= 50 ? pl + " % des fonds à l'achat" : (100 - pl) + " % des fonds à la vente") + '</small><b class="num ' + (x.net >= 0 ? "up" : "down") + '">' + cqN(x.net) + "</b>" +
      (w === null ? "" : '<small class="num ' + (w >= 0 ? "up" : "down") + '">' + (w >= 0 ? "▲ " : "▼ ") + cqN(w) + " sur 1 sem.</small>") + "</span></span>" +
      '<span class="cqtlv2"><small>niveau sur 3 ans <b style="color:' + lv[1] + '">' + (x.idx3y === null || x.idx3y === undefined ? "–" : x.idx3y + "/100") + "</b> · " + lv[0] + '</small><span class="cqgauge"><i style="left:' + ix + "%;background:" + lv[1] + '"></i></span></span>' +
      (x.hist && x.hist.length > 3 ? '<span class="cqtsp2">' + geoSpark(x.hist, 200, 26) + "<small>net des fonds, 3 derniers mois</small></span>" : "") +
      '<small class="cqtsay">' + v.s + "</small></button>";
  }
  function cqKpis(L) {
    var up = L.filter(function (r) { return r.x.net >= 0; }), ext = L.filter(function (r) { return r.x.idx3y !== undefined && r.x.idx3y !== null && (r.x.idx3y >= 90 || r.x.idx3y <= 10); });
    var dv = L.filter(function (r) { var d = cqDiv(r); return d && !d.same && Math.abs(d.am) >= 1; });
    var nm = function (a) { return a.length ? a.map(function (r) { return esc(CQT_SHORT[r.k] || r.m[0]); }).join(", ") : "aucun"; };
    var k = function (t, n, s, c) { return '<div class="cqkpi"><small>' + t + '</small><b class="num"' + (c ? ' style="color:' + c + '"' : "") + ">" + n + "</b><span>" + s + "</span></div>"; };
    return '<div class="cqkpis">' + k("fonds acheteurs", up.length + "/" + L.length, nm(up), "#3fbf86") + k("fonds vendeurs", (L.length - up.length) + "/" + L.length, nm(L.filter(function (r) { return r.x.net < 0; })), "#e5586c") +
      k("positions extrêmes (3 ans)", ext.length, nm(ext), "#f2b01e") + k("prix contre les fonds", dv.length, nm(dv), "") + "</div>";
  }
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-cqgo]"); if (!t) return; e.preventDefault();
    CQ.a = t.dataset.cqgo; CQ.tab = "tableau"; try { localStorage.setItem("mf-cq-a", CQ.a); localStorage.setItem("mf-cq-tab", "tableau"); } catch (x) { /* facultatif */ }
    cqRender(); var b = $("cqx"); if (b && b.scrollIntoView) b.scrollIntoView({ block: "start" });
  });
  function cqBankViz(B, K, NM, ds) {
    var dl = ds[ds.length - 1], last = ds.slice(-12), rows = K.filter(function (k) { return B[dl][k] && B[dl][k].net_pct !== null && B[dl][k].net_pct !== undefined; });
    var mx = Math.max(30, Math.max.apply(null, rows.map(function (k) { return Math.abs(B[dl][k].net_pct); })));
    rows.sort(function (a, b) { return B[dl][b].net_pct - B[dl][a].net_pct; });
    return rows.map(function (k) {
      var p = B[dl][k].net_pct, wd = Math.abs(p) / mx * 50, hist = last.map(function (d) { var y = B[d] && B[d][k]; return y && y.net_pct !== null && y.net_pct !== undefined ? y.net_pct : null; }).filter(function (v) { return v !== null; });
      var ago = function (n) { var d = ds[ds.length - 1 - n], y = d && B[d][k]; return y && y.net_pct !== null && y.net_pct !== undefined ? (y.net_pct > 0 ? "+" : "") + fmt(y.net_pct, 0) + " % (" + shortD(d) + ")" : "–"; };
      var tip = NM[k] + " : banques " + (p >= 0 ? "acheteuses" : "vendeuses") + ", " + (p > 0 ? "+" : "") + fmt(p, 0) + " % des contrats ouverts\nIl y a 1 mois : " + ago(1) + "\nIl y a 3 mois : " + ago(3) + "\nIl y a 6 mois : " + ago(6);
      return '<div class="cqbk" data-tip="' + esc(tip) + '"><span class="cqbn">' + esc(NM[k]) + '</span><span class="cqbb"><i style="left:' + (p >= 0 ? 50 : 50 - wd).toFixed(1) + "%;width:" + wd.toFixed(1) + "%;background:" + (p >= 0 ? "#3fbf86" : "#e5586c") + '"></i></span><b class="num ' + (p >= 0 ? "up" : "down") + '">' + (p > 0 ? "+" : "") + fmt(p, 0) + ' %</b><span class="cqbs">' + (hist.length > 2 ? geoSpark(hist, 90, 22) : "") + "</span></div>";
    }).join("");
  }
  function cqTabAll(L) {
    L = L.slice().sort(function (a, b) { return Math.abs((b.x.idx3y === undefined ? 50 : b.x.idx3y) - 50) - Math.abs((a.x.idx3y === undefined ? 50 : a.x.idx3y) - 50); });
    var main = ["XAU", "EUR", "GBP", "JPY", "DXY", "SPX", "NAS", "XAG"], byk = {}; L.forEach(function (r) { byk[r.k] = r; });
    var cards = main.filter(function (k) { return byk[k]; }).map(function (k) { var r = byk[k], v = cqVerdict(r);
      return '<button type="button" class="vcard" data-cqa="' + k + '"><span class="vn">' + esc(r.m[0]) + "</span>" + cqPill(v) + "<small>" + v.s + "</small></button>"; }).join("");
    var dv = L.map(function (r) { return { r: r, d: cqDiv(r) }; }).filter(function (z) { return z.d && !z.d.same && Math.abs(z.d.am) >= 1; });
    var fk = byk[CQ.a] ? CQ.a : "XAU", chips = '<div class="gxfil"><div class="seg" role="group" aria-label="Marché">' + main.filter(function (k) { return byk[k]; }).map(function (k) { return '<button type="button" data-cqv="' + k + '" aria-pressed="' + (k === fk) + '">' + esc(byk[k].m[0]) + "</button>"; }).join("") + "</div></div>";
    var tiles = CQT_FAM.map(function (f) { var rs = f[2].filter(function (k) { return byk[k]; }).map(function (k) { return byk[k]; }); return rs.length ? '<h3 class="cqtsec">' + f[1].toLowerCase() + '</h3><div class="cqtiles">' + rs.map(cqTile).join("") + "</div>" : ""; }).join("");
    return '<h3 class="cqtsec">en chiffres</h3>' + cqKpis(L) + tiles +
      (dv.length ? '<section class="gxsec"><h3>prix contre les fonds</h3><p>' + dv.map(function (z) { return '<button type="button" class="gxlink" data-cqgo="' + z.r.k + '">' + esc(z.r.m[0]) + "</button> " + (z.d.am > 0 ? "monte" : "baisse") + " (" + fmt(Math.abs(z.d.am), 1) + " % en 4 semaines) alors que les fonds " + (z.d.dn > 0 ? "achètent" : "vendent"); }).join(" ; ") + '.</p><p class="hint">Quand le prix va dans un sens et les fonds dans l\'autre, le mouvement est fragile.</p></section>' : "") +
      '<h3 class="cqtsec">tous les marchés</h3>' + '<section class="gxsec"><div class="tbl"><table class="gxt"><thead><tr><th>Marché</th><th>Les gros investisseurs parient sur…</th><th>Cette semaine</th><th>Par rapport aux 3 dernières années</th><th>Ce que ça veut dire</th><th>3 derniers mois</th></tr></thead><tbody>' +
      L.map(function (r) { var x = r.x, pl = x.long / Math.max(1, x.long + x.short) * 100, w = cqWeek(x), lv = cqLvl(x.idx3y), st = cqStreak(x), v = cqVerdict(r), up = x.net >= 0;
        return '<tr><td><button type="button" class="gxlink" data-cqa="' + r.k + '">' + esc(r.m[0]) + '</button></td><td><b class="' + (up ? "up" : "down") + '">' + (up ? "la hausse" : "la baisse") + '</b><br><small class="muted">' + fmt(up ? pl : 100 - pl, 0) + " % de leurs paris</small></td><td><span class=\"" + w[1] + '">' + w[0] + "</span>" + (Math.abs(st) >= 2 ? '<br><small class="muted">' + (st > 0 ? "achats" : "ventes") + " depuis " + Math.abs(st) + " semaines</small>" : "") + "</td>" +
          '<td><div class="cqgauge"><i style="left:' + (x.idx3y === undefined ? 50 : x.idx3y) + "%;background:" + lv[1] + '"></i></div><small style="color:' + lv[1] + '">' + lv[0] + "</small></td><td>" + cqPill(v) + "</td><td>" + (x.hist && x.hist.length > 3 ? geoSpark(x.hist, 100, 22) : "") + "</td></tr>"; }).join("") +
      '</tbody></table></div><p class="hint">« Les fonds » = les spéculateurs (fonds d\'investissement qui parient sur la direction). « Comparé aux 3 dernières années » : la jauge va de « au plus bas » (jamais autant parié sur la baisse) à « au plus haut » (jamais autant parié sur la hausse). Touchez un marché pour sa fiche avec les chiffres.</p></section>' + '<h3 class="cqtsec">fonds et banques centrales</h3>' + cqInstHtml(L);
  }
  /* Fiche d'un marché (refaite le 2 déc. 2026) : 4 questions simples ; tous les chiffres détaillés sont repliés en bas */
  document.addEventListener("toggle", function (e) { if (e.target && e.target.classList && e.target.classList.contains("cqmore") && e.target.open) setTimeout(cqCharts, 30); }, true);
  function cqTabMkt() {
    var C = (AUTO && AUTO.cot) || {}, k = C[CQ.a] ? CQ.a : "XAU", x = C[k], m = CQ_M[k]; if (!x) return '<section class="gxsec"><p class="hint">Marché indisponible.</p></section>';
    var L = cqAll(), chips = cqtHead(k);
    var H = x.h52 || [], P = cqPx(m[1]), inv = m[2] < 0 ? ' <small class="muted">(attention, sens inverse : quand ' + esc(m[0].toLowerCase()) + " monte, " + esc(m[3]) + " baisse)</small>" : "";
    /* 2. semaine par semaine, en phrases */
    var W = []; for (var i = Math.max(1, H.length - 8); i < H.length; i++) { var a = H[i - 1], b = H[i], dn = (b[1] - b[2]) - (a[1] - a[2]), pa = cqPxAt(P, a[0]), pb = cqPxAt(P, b[0]); W.push({ d: b[0], dn: dn, dp: pa && pb ? (pb / pa - 1) * 100 : null }); }
    var mx = Math.max.apply(null, W.map(function (w) { return Math.abs(w.dn); }).concat([1]));
    var a4 = W.slice(-4).reduce(function (s, w) { return s + w.dn; }, 0), nb = W.slice(-4).filter(function (w) { return w.dn > 0; }).length;
    var q2 = '<section class="gxsec"><h3>2. Achètent-ils ou vendent-ils en ce moment ?</h3><p>Sur les 4 dernières semaines, les gros investisseurs ont <b class="' + (a4 >= 0 ? "up" : "down") + '">' + (a4 >= 0 ? "acheté" : "vendu") + " " + Math.abs(Math.round(a4)).toLocaleString("fr-FR") + " contrats</b> au total (" + nb + " semaine" + (nb > 1 ? "s" : "") + " d'achats sur 4)." + inv + "</p>" +
      '<div class="cqweeks">' + W.slice().reverse().map(function (w) { var up = w.dn >= 0, pc = Math.round(Math.abs(w.dn) / mx * 100);
        return '<div class="cqwk"><span class="cqwd">semaine du ' + shortD(w.d) + '</span><span class="cqwbar"><i class="' + (up ? "up" : "dn") + '" style="width:' + pc + '%"></i></span><span class="cqwt"><b class="' + (up ? "up" : "down") + '">' + (up ? "ont acheté" : "ont vendu") + "</b> " + Math.abs(Math.round(w.dn)).toLocaleString("fr-FR") + " contrats</span>" +
          '<span class="cqwp">' + (w.dp === null ? "" : esc(m[3]) + ' <b class="' + (w.dp >= 0 ? "up" : "down") + '">' + (w.dp >= 0 ? "+" : "−") + fmt(Math.abs(w.dp), 1) + " %</b>") + "</span></div>"; }).join("") + "</div>" +
      '<p class="hint">Un « contrat » est un pari standard sur le marché à terme (pour l\'or, 100 onces). Chaque ligne compare la position du mardi à celle du mardi précédent ; à droite, le mouvement du prix la même semaine.</p></section>';
    /* 3. le prix suit-il ? */
    var dn = [], dp = []; for (var j = 1; j < H.length; j++) { var p0 = cqPxAt(P, H[j - 1][0]), p1 = cqPxAt(P, H[j][0]); if (p0 && p1) { dn.push((H[j][1] - H[j][2]) - (H[j - 1][1] - H[j - 1][2])); dp.push(p1 / p0 - 1); } }
    var cr = kCorr(dn, dp), crr = cr === null ? null : cr * m[2];
    var q3 = '<section class="gxsec"><h3>3. Le prix suit-il les gros investisseurs ?</h3><p>' + (crr === null ? "Pas assez de semaines pour le dire." : crr >= 0.3 ? "<b>Oui</b> : sur l'année, les semaines où les fonds achètent, " + esc(m[0].toLowerCase()) + " monte le plus souvent (lien " + fmt(cr, 2) + "). Suivre leurs achats a du sens sur ce marché." : crr <= -0.3 ? "<b>Plutôt l'inverse</b> : sur l'année, le prix va souvent contre les achats des fonds (lien " + fmt(cr, 2) + ")." : "<b>Pas vraiment</b> : sur l'année, le lien entre leurs achats et le prix est faible (" + fmt(cr, 2) + "). Le COT seul ne suffit pas ici.") + inv + "</p>" +
      kInterHtml("cqNet2", "Position des gros investisseurs (au-dessus de 0 : ils parient sur la hausse)", 4) + '<h4><span class="pqkey" style="background:#5aa9e6"></span>Le prix : ' + esc(m[3]) + '</h4><div class="uchart" id="cqPx2"></div></section>';
    /* 4. qui sont les acteurs ? en phrases */
    var g = x.g || {}, side = function (y) { var p = y.long / Math.max(1, y.long + y.short) * 100; return y.long >= y.short ? '<b class="up">parient sur la hausse</b> (' + Math.round(p) + " % de leurs paris)" : '<b class="down">parient sur la baisse</b> (' + Math.round(100 - p) + " % de leurs paris)"; };
    var wk = function (y) { var d = y.dl - y.ds; return d === 0 ? "" : " ; cette semaine ils ont " + (d > 0 ? '<span class="up">acheté</span> ' : '<span class="down">vendu</span> ') + Math.abs(d).toLocaleString("fr-FR") + " contrats"; };
    var grp = [["spec", "Les fonds spéculatifs", "parient sur la direction du prix ; ce sont eux qu'on suit"], ["comm", "Les entreprises et les banques (« commerciaux »)", "se protègent contre les variations de prix : souvent à l'opposé des fonds, c'est normal"], ["small", "Les petits porteurs", "petits comptes non détaillés"]];
    var q4 = '<section class="gxsec"><h3>4. Qui sont les acteurs ?</h3><ul class="cqwho">' + grp.map(function (c) { var y = g[c[0]]; if (!y) return ""; return "<li><b>" + c[1] + "</b> " + side(y) + wk(y) + '.<br><small class="muted">' + c[2] + ".</small></li>"; }).join("") + "</ul>";
    var c2 = ((AUTO && AUTO.cot2) || {})[k === "DXY" ? "USD" : k];
    if (c2 && c2.g) q4 += '<p class="hint">Plus précisément (rapport détaillé du ' + shortD(c2.date) + ") : " + Object.keys(c2.g).map(function (q) { var y = c2.g[q], nm = CQ_G[q] || [q, ""]; return "<b>" + nm[0] + "</b> " + (y.net >= 0 ? '<span class="up">acheteurs</span>' : '<span class="down">vendeurs</span>') + (y.pct3y !== undefined && y.pct3y !== null ? " (" + cqLvl(y.pct3y)[0] + " sur 3 ans)" : ""); }).join(" · ") + ".</p>";
    q4 += "</section>";
    /* tout le reste, pour aller plus loin, replié */
    var lv = cqLvl(x.idx3y), w = cqWeek(x), pl = x.long / Math.max(1, x.long + x.short) * 100;
    var rows = [["spec", "Spéculateurs (fonds)"], ["comm", "Commerciaux"], ["small", "Petits porteurs"]];
    var who = '<div class="tbl"><table class="gxt"><thead><tr><th>Qui</th><th class="r">Acheteurs</th><th class="r">Vendeurs</th><th class="r">Net</th><th class="r">% acheteurs</th><th class="r">Sur la semaine</th></tr></thead><tbody>' + rows.map(function (c) { var y = g[c[0]]; if (!y) return ""; var p = y.long / Math.max(1, y.long + y.short) * 100;
      return "<tr><td>" + c[1] + '</td><td class="r num">' + y.long.toLocaleString("fr-FR") + '</td><td class="r num">' + y.short.toLocaleString("fr-FR") + '</td><td class="r num ' + (y.long >= y.short ? "up" : "down") + '">' + cqN(y.long - y.short) + '</td><td class="r num">' + fmt(p, 0) + ' %</td><td class="r num">' + cqN(y.dl - y.ds) + "</td></tr>"; }).join("") + "</tbody></table></div>";
    var HW = H.slice().reverse().slice(0, 26), wkt = '<div class="tbl"><table class="gxt"><thead><tr><th>Semaine (mardi)</th><th class="r">Achats</th><th class="r">Ventes</th><th class="r">Net</th><th class="r">Variation</th><th class="r">' + esc(m[3]) + "</th></tr></thead><tbody>" +
      HW.map(function (h, i) { var n = h[1] - h[2], nx = HW[i + 1], d = nx ? n - (nx[1] - nx[2]) : null, px = cqPxAt(P, h[0]); return "<tr><td>" + shortD(h[0]) + '</td><td class="r num">' + h[1].toLocaleString("fr-FR") + '</td><td class="r num">' + h[2].toLocaleString("fr-FR") + '</td><td class="r num ' + (n >= 0 ? "up" : "down") + '">' + cqN(n) + '</td><td class="r num">' + cqN(d) + '</td><td class="r num">' + (px === null ? "–" : fmt(px, px > 100 ? 1 : 4)) + "</td></tr>"; }).join("") + "</tbody></table></div>";
    var more = '<details class="cqmore"><summary>Pour aller plus loin : tous les chiffres (statistiques, courbes détaillées, tableaux)</summary><div class="cqmorein">' +
      '<p>Les spéculateurs sont ' + (x.net >= 0 ? "acheteurs nets" : "vendeurs nets") + " (" + fmt(pl, 0) + " % de positions acheteuses) ; cette semaine ils " + w[0] + " ; position " + lv[0] + " sur 3 ans" + (x.idx3y === undefined ? "" : " (" + x.idx3y + "/100)") + ".</p>" +
      cqSC(k, x, m) + "<h4>Achats et ventes séparés, semaine par semaine</h4>" + cqFlows(x, m).replace(/<\/?section[^>]*>/g, "") + "<h4>Positions par catégorie</h4>" + who + "<h4>Semaine par semaine (6 mois)</h4>" + wkt + "</div></details>";
    return chips + '<section class="gxsec"><h3>' + esc(m[0]) + " · le biais des institutionnels</h3>" + cqInstCard({ k: k, x: x, m: m }, 1) + "</section>" + cqBlock(k, "1. que font les gros investisseurs ?") + q2 + q3 + q4 + (k === "XAU" ? cqGoldFlows() : "") + '<section class="gxsec">' + more + "</section>";
  }
  /* ce que les fonds ont acheté et vendu chaque semaine (achats et ventes séparés, tirés des positions du mardi) */
  function cqFlows(x, m) {
    var H = x.h52 || []; if (H.length < 3) return "";
    var R = []; for (var i = 1; i < H.length; i++) R.push({ d: H[i][0], dl: H[i][1] - H[i - 1][1], ds: H[i][2] - H[i - 1][2] });
    var mx = 1; R.forEach(function (r) { mx = Math.max(mx, Math.abs(r.dl), Math.abs(r.ds)); });
    var rd = function (r) { return r.dl > 0 && r.ds < 0 ? ["achètent et rachètent leurs ventes : élan haussier fort", "up"] : r.dl < 0 && r.ds > 0 ? ["vendent et ferment leurs achats : élan baissier fort", "down"] : r.dl > 0 && r.ds > 0 ? (r.dl > r.ds ? ["ouvrent des deux côtés, surtout à l'achat", "up"] : ["ouvrent des deux côtés, surtout à la vente", "down"]) : r.dl < 0 && r.ds < 0 ? (-r.ds > -2 * r.dl ? ["ferment surtout des ventes (rachats) : plutôt haussier", "up"] : -r.dl > -2 * r.ds ? ["ferment surtout des achats : plutôt baissier", "down"] : ["se retirent des deux côtés : moins d'intérêt", "muted"]) : ["peu de changement", "muted"]; };
    var bar = function (v, c) { return '<span class="pqdb"><i style="width:' + (Math.abs(v) / mx * 100).toFixed(0) + "%;background:" + c + '"></i></span>'; };
    var l4 = R.slice(-4), a4 = 0, s4 = 0; l4.forEach(function (r) { a4 += r.dl; s4 += r.ds; });
    var sum = "Sur les 4 dernières semaines, les fonds ont " + (a4 >= 0 ? "ouvert <b class=\"up\">" + cqN(a4).replace("+", "") + "</b> contrats d'achat en plus" : "fermé <b class=\"down\">" + cqN(-a4).replace("+", "") + "</b> contrats d'achat") + " et " + (s4 >= 0 ? "ouvert <b class=\"down\">" + cqN(s4).replace("+", "") + "</b> contrats de vente en plus" : "fermé <b class=\"up\">" + cqN(-s4).replace("+", "") + "</b> contrats de vente") + " : " +
      (a4 - s4 > 0 ? "<b>ils achètent</b>, ce qui pousse le prix vers le haut." : a4 - s4 < 0 ? "<b>ils vendent</b>, ce qui pousse le prix vers le bas." : "achats et ventes s'équilibrent.") + (m[2] < 0 ? " (Sens inverse pour " + esc(m[3]) + ".)" : "");
    return '<section class="gxsec"><h3>Ce que les fonds ont acheté et vendu, semaine par semaine</h3><p>' + sum + '</p><div class="tbl"><table class="gxt"><thead><tr><th>Semaine (mardi)</th><th>Achats</th><th>Ventes</th><th class="r">Effet net</th><th>Ce que ça veut dire</th></tr></thead><tbody>' +
      R.slice(-12).reverse().map(function (r) { var n = r.dl - r.ds, q = rd(r);
        return "<tr><td>" + shortD(r.d) + '</td><td><span class="num ' + (r.dl >= 0 ? "up" : "down") + '">' + cqN(r.dl) + "</span> " + bar(r.dl, "#3ddc97") + '</td><td><span class="num ' + (r.ds >= 0 ? "down" : "up") + '">' + cqN(r.ds) + "</span> " + bar(r.ds, "#ff5c4f") + '</td><td class="r num ' + (n >= 0 ? "up" : "down") + '">' + cqN(n) + '</td><td><small class="' + q[1] + '">' + q[0] + "</small></td></tr>"; }).join("") +
      '</tbody></table></div><p class="hint">Achats : contrats acheteurs ouverts (+) ou fermés (−) dans la semaine ; ventes : contrats vendeurs ouverts (+) ou fermés (−). Le COT est publié une fois par semaine : il n\'existe aucune donnée publique et gratuite des ordres des institutions heure par heure (pour la journée, voir les petits traders dans « Particuliers »).</p></section>';
  }
  /* ---------- Statistiques et courbes (COT et particuliers) ---------- */
  function kTile(lab, val, sub, cls) { return '<div class="kst"><small>' + lab + '</small><b class="num ' + (cls || "") + '">' + val + "</b>" + (sub ? "<span>" + sub + "</span>" : "") + "</div>"; }
  function kSeg(attr, cur, L) { return '<div class="seg" role="group">' + L.map(function (o) { return '<button type="button" ' + attr + '="' + o[0] + '" aria-pressed="' + (cur === o[0]) + '">' + o[1] + "</button>"; }).join("") + "</div>"; }
  function kCorr(a, b) { if (a.length < 6 || typeof cxR !== "function") return null; return cxR(a, b); }
  function cqSC(k, x, m) {
    var w = CQ.w || 52, H = (x.h52 || []).slice(-w); if (H.length < 3) return "";
    var N = H.map(function (h) { return h[1] - h[2]; }), last = N[N.length - 1], mx = Math.max.apply(null, N), mn = Math.min.apply(null, N), avg = N.reduce(function (s, v) { return s + v; }, 0) / N.length;
    var iMx = N.indexOf(mx), iMn = N.indexOf(mn), pct = H.map(function (h) { return h[1] / Math.max(1, h[1] + h[2]) * 100; }), P = cqPx(m[1]);
    var p0 = cqPxAt(P, H[0][0]) || (P.length ? P[0][1] : null), p1 = P.length ? P[P.length - 1][1] : null, dn = [], dp = [];
    for (var i = 1; i < H.length; i++) { var a = cqPxAt(P, H[i - 1][0]), b = cqPxAt(P, H[i][0]); if (a && b) { dn.push(N[i] - N[i - 1]); dp.push(b / a - 1); } }
    var cr = kCorr(dn, dp), d1 = N.length > 1 ? last - N[N.length - 2] : null, d4 = N.length > 4 ? last - N[N.length - 5] : null;
    var tiles = kTile("Position nette", cqN(last), last >= 0 ? "parient sur la hausse" : "parient sur la baisse", last >= 0 ? "up" : "down") +
      kTile("Sur 1 semaine", cqN(d1), d1 === null ? "" : d1 >= 0 ? "achats nets" : "ventes nettes", d1 >= 0 ? "up" : "down") + kTile("Sur 4 semaines", cqN(d4), "", d4 >= 0 ? "up" : "down") +
      kTile("Paris à la hausse", fmt(pct[pct.length - 1], 0) + " %", "contre " + fmt(pct[0], 0) + " % il y a " + H.length + " sem.") +
      kTile("Plus haut (" + H.length + " sem.)", cqN(mx), shortD(H[iMx][0])) + kTile("Plus bas (" + H.length + " sem.)", cqN(mn), shortD(H[iMn][0])) +
      kTile("Moyenne", cqN(avg), "aujourd'hui " + (last >= avg ? "au-dessus" : "en dessous")) + kTile("Niveau sur 3 ans", x.idx3y === undefined ? "–" : x.idx3y + " / 100", cqLvl(x.idx3y)[0]) +
      kTile(esc(m[3]) + " sur la période", p0 && p1 ? (p1 >= p0 ? "+" : "−") + fmt(Math.abs(p1 / p0 - 1) * 100, 1) + " %" : "–", "", p0 && p1 ? (p1 >= p0 ? "up" : "down") : "") +
      kTile("Fonds et prix", cr === null ? "–" : (cr > 0 ? "+" : "") + fmt(cr, 2), cr === null ? "" : (cr * m[2] >= 0.3 ? "le prix suit les achats des fonds" : cr * m[2] <= -0.3 ? "le prix va contre les fonds" : "lien faible cette période"));
    return '<div class="gxfil">' + kSeg("data-cqw", w, [[13, "3 mois"], [26, "6 mois"], [52, "1 an"]]) + '</div><div class="ksts">' + tiles + "</div>" +
      kInterHtml("cqLS", "Contrats d’achat (vert) et de vente (rouge) des fonds", 4) + kInterHtml("cqNet", "Position nette des fonds (achats − ventes) : au-dessus de 0, ils parient sur la hausse", 4) + kInterHtml("cqPct", "Part des paris à la hausse (%)", 4) + '' +
      '<h4><span class="pqkey" style="background:#5aa9e6"></span>Le prix : ' + esc(m[3]) + "</h4><div class=\"uchart\" id=\"cqPx\"></div>";
  }
  function cqCharts() {
    var C = (AUTO && AUTO.cot) || {}, k = C[CQ.a] ? CQ.a : "XAU", x = C[k], m = CQ_M[k]; if (!x) return;
    var H = (x.h52 || []).slice(-(CQ.w || 52)), P = cqPx(m[1]), d0 = H.length ? H[0][0] : "";
    var D = function (f) { return H.map(function (h) { return [h[0], f(h)]; }); };
    if ($("cqNet2") && (x.h52 || []).length) kInterDraw("cqNet2", [{ main: true, label: "Position", color: "#f2b01e", width: 2, pts: x.h52.map(function (h) { return [h[0], h[1] - h[2]]; }) }], { maN: 4, dec: 0, h: 190 });
    if ($("cqPx2") && P.length) anaChart($("cqPx2"), [{ main: true, label: m[3], color: "#5aa9e6", width: 1.8, pts: P.filter(function (p) { return !x.h52.length || p[0] >= x.h52[0][0]; }) }], { h: 150, dec: P[P.length - 1][1] > 100 ? 1 : 4, tags: true, zoom: true, price: true });
    if ($("cqvLS") && (x.h52 || []).length) kInterDraw("cqvLS", [{ main: true, label: "Achats", color: "#3ddc97", width: 2, pts: x.h52.map(function (h) { return [h[0], h[1]]; }) }, { main: true, label: "Ventes", color: "#ff5c4f", width: 2, pts: x.h52.map(function (h) { return [h[0], h[2]]; }) }], { maN: 4, dec: 0, h: 200 });
    if ($("cqLS") && H.length) kInterDraw("cqLS", [{ main: true, label: "Achats", color: "#3ddc97", width: 2, pts: D(function (h) { return h[1]; }) }, { main: true, label: "Ventes", color: "#ff5c4f", width: 2, pts: D(function (h) { return h[2]; }) }], { maN: 4, dec: 0 });
    if ($("cqNet") && H.length) kInterDraw("cqNet", [{ main: true, label: "Net", color: "#f2b01e", width: 2, pts: D(function (h) { return h[1] - h[2]; }) }], { maN: 4, dec: 0, h: 190 });
    if ($("cqPct") && H.length) kInterDraw("cqPct", [{ main: true, label: "% hausse", color: "#c9a0ff", width: 2, pts: D(function (h) { return h[1] / Math.max(1, h[1] + h[2]) * 100; }) }], { maN: 4, dec: 1, h: 170, unit: " %" });
    if ($("cqPx") && P.length) anaChart($("cqPx"), [{ main: true, label: m[3], color: "#5aa9e6", width: 1.8, pts: P.filter(function (p) { return p[0] >= d0; }) }], { h: 140, dec: P[P.length - 1][1] > 100 ? 1 : 4, tags: true, price: true });
  }
  /* courbe heure par heure (SVG simple : uPlot ne garde qu'un point par jour) */
  function kSvg(T, S, opt) {
    opt = opt || {}; var W = 720, Hh = opt.h || 150, pl = 8, pr = 74, pt = 10, pb = 22, n = T.length; if (n < 2) return "";
    var all = []; S.forEach(function (s) { s.v.forEach(function (v) { if (v !== null && v !== undefined) all.push(v); }); });
    var lo = Math.min.apply(null, all), hi = Math.max.apply(null, all); if (hi === lo) { hi += 1; lo -= 1; } var pad = (hi - lo) * 0.08; lo -= pad; hi += pad;
    var X = function (i) { return pl + i / (n - 1) * (W - pl - pr); }, Y = function (v) { return pt + (1 - (v - lo) / (hi - lo)) * (Hh - pt - pb); };
    var g = [0, 0.5, 1].map(function (f) { var v = lo + (hi - lo) * f; return '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + Y(v).toFixed(1) + '" y2="' + Y(v).toFixed(1) + '" stroke="#1f1d19"/><text x="' + (W - pr + 4) + '" y="' + (Y(v) + 3).toFixed(1) + '" class="ksvt">' + fmt(v, opt.dec || 0) + "</text>"; }).join("");
    var lines = S.map(function (s) { var d = "", lastI = -1; s.v.forEach(function (v, i) { if (v === null || v === undefined) return; d += (d ? "L" : "M") + X(i).toFixed(1) + " " + Y(v).toFixed(1); lastI = i; });
      return '<path d="' + d + '" fill="none" stroke="' + s.c + '" stroke-width="2"/>' + (lastI >= 0 ? '<circle cx="' + X(lastI).toFixed(1) + '" cy="' + Y(s.v[lastI]).toFixed(1) + '" r="3" fill="' + s.c + '"/>' : ""); }).join("");
    var lab = [0, Math.floor((n - 1) / 2), n - 1].map(function (i) { return '<text x="' + X(i).toFixed(1) + '" y="' + (Hh - 6) + '" text-anchor="' + (i === 0 ? "start" : i === n - 1 ? "end" : "middle") + '" class="ksvt">' + T[i] + "</text>"; }).join("");
    return '<svg class="ksvg" viewBox="0 0 ' + W + " " + Hh + '" preserveAspectRatio="none" role="img">' + g + lines + lab + "</svg>";
  }
  /* ---------- Graphique d'analyse interactif (2 déc. 2026) ----------
     Survol : valeurs exactes ; glisser sur le graphique : zoomer sur une période ; double-clic : tout revoir ;
     bouton « moyenne mobile » ; sous le graphique, la variation de chaque courbe sur la zone affichée. */
  var KMA = {};
  function kInterHtml(id, title, maN) {
    return '<div class="kint"><div class="kinth"><b>' + title + '</b><span><button type="button" class="kbtn" data-kma="' + id + '" aria-pressed="' + !!KMA[id] + '">Moyenne mobile (' + maN + ')</button><button type="button" class="kbtn" data-kreset="' + id + '">Tout revoir</button></span></div>' +
      '<div class="uchart" id="' + id + '"></div><p class="kread" id="' + id + 'R"></p><p class="hint">Survolez la courbe pour lire chaque point ; glissez de gauche à droite pour zoomer sur une période ; double-cliquez (ou « Tout revoir ») pour revenir à l\'ensemble.</p></div>';
  }
  function kMA(pts, n) { var o = []; for (var i = 0; i < pts.length; i++) { if (i < n - 1) continue; var s = 0; for (var j = i - n + 1; j <= i; j++) s += pts[j][1]; o.push([pts[i][0], s / n]); } return o; }
  var KINT = {};
  function kInterDraw(id, series, opt) {
    var box = $(id); if (!box) return; var kf = function (v) { return (opt.dec || 0) === 0 ? Math.round(v).toLocaleString("fr-FR") : fmt(v, opt.dec); }; KINT[id] = { s: series, o: opt };
    var S = series.slice(); if (KMA[id]) series.forEach(function (x) { if (x.pts.length > opt.maN) S.push({ label: "moy. " + x.label, color: x.color, width: 1.2, dash: [5, 4], pts: kMA(x.pts, opt.maN), noTag: true }); });
    var fmtX = function (t) { return opt.hourly ? new Date(t * 1e3).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Kinshasa" }) : new Date(t * 1e3).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }); };
    anaChart(box, S, Object.assign({ h: opt.h || 220, dec: opt.dec || 0, tags: true, zoom: true, hourly: opt.hourly, onRange: function (u) {
      var rd = $(id + "R"); if (!rd) return; var X = u.data[0], lo = u.scales.x.min, hi = u.scales.x.max, i0 = 0, i1 = X.length - 1;
      while (i0 < X.length - 1 && X[i0] < lo) i0++; while (i1 > 0 && X[i1] > hi) i1--; if (i1 <= i0) { rd.innerHTML = ""; return; }
      var parts = series.map(function (x, k) { if (x.noTag) return ""; var col = u.data[k + 1], a = null, b = null, mn = Infinity, mx = -Infinity;
        for (var i = i0; i <= i1; i++) { var v = col[i]; if (v === null || v === undefined) continue; if (a === null) a = v; b = v; mn = Math.min(mn, v); mx = Math.max(mx, v); }
        if (a === null) return ""; var d = b - a, u2 = opt.unit || "";
        return '<span><i style="background:' + x.color + '"></i>' + esc(x.label) + ' : <b class="num ' + (d > 0 ? "up" : d < 0 ? "down" : "") + '">' + (d > 0 ? "+" : d < 0 ? "−" : "") + kf(Math.abs(d)) + u2 + "</b> <small>(de " + kf(a) + " à " + kf(b) + u2 + " ; plus bas " + kf(mn) + ", plus haut " + kf(mx) + ")</small></span>"; });
      rd.innerHTML = "<b>Sur la zone affichée</b> (" + fmtX(X[i0]) + " → " + fmtX(X[i1]) + ") : " + parts.filter(Boolean).join("");
    } }, opt.extra || {}));
  }
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-kma],[data-kreset]"); if (!t) return; e.preventDefault();
    var id = t.dataset.kma || t.dataset.kreset, k = KINT[id]; if (!k) return;
    if (t.dataset.kma) { KMA[id] = !KMA[id]; t.setAttribute("aria-pressed", String(!!KMA[id])); }
    kInterDraw(id, k.s, k.o);
  });
  /* Jauge générique (même dessin que celle des particuliers) : o = { lo, hi (étiquettes des extrémités), sub (sous le chiffre), unit, zone, col, bar, note } */
  function kGauge(val, o) {
    var cx = 160, cy = 150, R = 118, r = 92, pt = function (v, rad) { var a = Math.PI * (1 - v / 100); return [cx + rad * Math.cos(a), cy - rad * Math.sin(a)]; };
    var arc = function (a, b, col, op) { var p1 = pt(a, R), p2 = pt(b, R), p3 = pt(b, r), p4 = pt(a, r);
      return '<path d="M' + p1[0].toFixed(1) + " " + p1[1].toFixed(1) + " A" + R + " " + R + " 0 0 1 " + p2[0].toFixed(1) + " " + p2[1].toFixed(1) + " L" + p3[0].toFixed(1) + " " + p3[1].toFixed(1) + " A" + r + " " + r + " 0 0 0 " + p4[0].toFixed(1) + " " + p4[1].toFixed(1) + ' Z" fill="' + col + '" opacity="' + op + '"/>'; };
    var v = Math.max(0, Math.min(100, val)), z = arc(0, o.z1 - 0.4, o.c1, 0.9) + arc(o.z1 + 0.4, o.z2 - 0.4, "#3a352b", 0.9) + arc(o.z2 + 0.4, 100, o.c2, 0.9) + arc(0, Math.max(0.5, v), "#f2b01e", 0.18);
    var ticks = [0, o.z1, 50, o.z2, 100].map(function (t) { var a = pt(t, R + 8), b = pt(t, R + 20); return '<line x1="' + a[0].toFixed(1) + '" y1="' + a[1].toFixed(1) + '" x2="' + pt(t, R + 2)[0].toFixed(1) + '" y2="' + pt(t, R + 2)[1].toFixed(1) + '" stroke="#5a5448"/><text x="' + b[0].toFixed(1) + '" y="' + (b[1] + 4).toFixed(1) + '" text-anchor="middle" class="ksvt">' + t + "</text>"; }).join("");
    var n = pt(v, R - 6), col = o.col;
    return '<div class="kgauge"><svg viewBox="-34 0 388 178" role="img">' + z + ticks +
      '<text x="' + (cx - R) + '" y="172" text-anchor="middle" class="kgl" fill="' + o.c1 + '">' + o.lo + '</text><text x="' + (cx + R) + '" y="172" text-anchor="middle" class="kgl" fill="' + o.c2 + '">' + o.hi + "</text>" +
      '<line x1="' + cx + '" y1="' + cy + '" x2="' + n[0].toFixed(1) + '" y2="' + n[1].toFixed(1) + '" stroke="' + col + '" stroke-width="4" stroke-linecap="round"/><circle cx="' + cx + '" cy="' + cy + '" r="9" fill="' + col + '"/><circle cx="' + cx + '" cy="' + cy + '" r="4" fill="#0d0c0b"/>' +
      '<text x="' + cx + '" y="' + (cy - 34) + '" text-anchor="middle" class="kgv" fill="' + col + '">' + Math.round(val) + (o.unit || "") + '</text><text x="' + cx + '" y="' + (cy - 16) + '" text-anchor="middle" class="kgs">' + o.sub + "</text></svg>" +
      '<div class="kgside"><div class="kgz" style="color:' + col + '">' + o.zone + "</div>" + (o.pill || "") + o.bar + '<small class="muted">' + o.note + "</small></div></div>";
  }
  /* Bloc illustré du COT pour un marché : jauge (position comparée à 3 ans), paris hausse / baisse, ce qui a changé, courbes */
  function cqBlock(k, pre) {
    var C = (AUTO && AUTO.cot) || {}, x = C[k], m = CQ_M[k]; if (!x) return "";
    var H = x.h52 || [], ix = x.idx3y === undefined || x.idx3y === null ? 50 : x.idx3y, pl = x.long / Math.max(1, x.long + x.short) * 100, v = cqVerdict({ k: k, x: x, m: m });
    var col = ix >= 90 ? "#ff5c4f" : ix <= 10 ? "#3ddc97" : "#f2b01e";
    var zone = x.net >= 0 ? (ix >= 90 ? "jamais aussi acheteurs depuis 3 ans : risque de retournement à la baisse" : ix >= 75 ? "plus acheteurs que d'habitude" : ix <= 10 ? "toujours acheteurs, mais jamais aussi peu depuis 3 ans" : ix <= 25 ? "acheteurs, mais beaucoup moins que d'habitude" : "acheteurs, dans leur moyenne des 3 ans")
      : (ix <= 10 ? "jamais aussi vendeurs depuis 3 ans : risque de rachats (hausse)" : ix <= 25 ? "plus vendeurs que d'habitude" : ix >= 90 ? "toujours vendeurs, mais jamais aussi peu depuis 3 ans" : ix >= 75 ? "vendeurs, mais beaucoup moins que d'habitude" : "vendeurs, dans leur moyenne des 3 ans");
    var bar = '<div class="kgbar"><i style="width:' + pl + '%"></i><span class="up">' + Math.round(pl) + ' % des paris à la hausse</span><span class="down">' + Math.round(100 - pl) + " % à la baisse</span></div>";
    var g = kGauge(ix, { z1: 10, z2: 90, c1: "#3ddc97", c2: "#ff5c4f", lo: "le moins acheteurs", hi: "le plus acheteurs", sub: "sur 100 (3 ans)", zone: zone, col: col, pill: cqPill(v), bar: bar,
      note: "L'aiguille montre à quel point les fonds sont acheteurs comparé aux 3 dernières années : 0 = le moins acheteurs (ou le plus vendeurs) de la période, 100 = le plus acheteurs. Aux extrémités, presque tout le monde est déjà placé : le mouvement peut se retourner." + (m[2] < 0 ? " Ici, sens inverse pour " + esc(m[3]) + "." : "") });
    var N = H.map(function (h) { return h[1] - h[2]; }), P = H.map(function (h) { return h[1] / Math.max(1, h[1] + h[2]) * 100; }), L = N.length;
    var ch = function (w) { if (L <= w) return ""; var dn = N[L - 1] - N[L - 1 - w], dp = P[L - 1] - P[L - 1 - w]; return (w === 1 ? "en une semaine" : "en " + w + " semaines") + ", les fonds ont " + (dn >= 0 ? "<b class=\"up\">acheté " + Math.round(dn).toLocaleString("fr-FR") + "</b>" : "<b class=\"down\">vendu " + Math.round(-dn).toLocaleString("fr-FR") + "</b>") + " contrats nets (paris à la hausse : " + fmt(P[L - 1 - w], 0) + " % → " + fmt(P[L - 1], 0) + " %)"; };
    var dv = cqDiv({ x: x, m: m });
    var txt = L > 1 ? "<p><b>Ce qui a changé :</b> " + ch(1) + (L > 4 ? " ; " + ch(4) : "") + "." + (dv ? " Pendant ce temps (4 semaines), " + esc(m[0].toLowerCase()) + " est en " + (dv.am >= 0 ? "hausse" : "baisse") + " de " + fmt(Math.abs(dv.am), 1) + " % : " + (dv.same ? "les fonds accompagnent le mouvement." : "<b>les fonds vont contre le prix</b>, le mouvement est fragile.") : "") + "</p>" : "";
    var T = H.map(function (h) { return shortD(h[0]); }), w = Math.min(26, L);
    return '<section class="gxsec"><h3>' + esc(m[0]) + " · " + (pre || "la position des fonds") + "</h3>" + '<div class="kwho">' + g + "</div>" + txt +
      (w >= 2 ? "<h4>Part des paris des fonds à la hausse (vert) et à la baisse (rouge), semaine par semaine</h4>" + kStack(T.slice(-w), P.slice(-w), { h: 210, zoomY: true, lu: "paris à la hausse", ld: "paris à la baisse" }) : "") +
      kInterHtml("cqvLS", "Contrats d’achat (vert) et de vente (rouge) des fonds, 1 an", 4) + "</section>";
  }
  /* Jauge du sentiment (2 déc. 2026) : aiguille sur un demi-cercle. À gauche la foule vend, à droite elle achète ;
     les extrémités (moins de 25 % ou plus de 75 % d'acheteurs) sont les zones de signal, lues à l'envers. */
  function kPeople(lp) {
    var cx = 160, cy = 150, R = 118, r = 92, pt = function (v, rad) { var a = Math.PI * (1 - v / 100); return [cx + rad * Math.cos(a), cy - rad * Math.sin(a)]; };
    var arc = function (a, b, col, op) { var p1 = pt(a, R), p2 = pt(b, R), p3 = pt(b, r), p4 = pt(a, r);
      return '<path d="M' + p1[0].toFixed(1) + " " + p1[1].toFixed(1) + " A" + R + " " + R + " 0 0 1 " + p2[0].toFixed(1) + " " + p2[1].toFixed(1) + " L" + p3[0].toFixed(1) + " " + p3[1].toFixed(1) + " A" + r + " " + r + " 0 0 0 " + p4[0].toFixed(1) + " " + p4[1].toFixed(1) + ' Z" fill="' + col + '" opacity="' + op + '"/>'; };
    var z = arc(0, 24.6, "#3ddc97", 0.9) + arc(25.4, 74.6, "#3a352b", 0.9) + arc(75.4, 100, "#ff5c4f", 0.9) + arc(0, Math.max(0.5, Math.min(100, lp)), "#f2b01e", 0.18);
    var ticks = [0, 25, 50, 75, 100].map(function (v) { var a = pt(v, R + 8), b = pt(v, R + 20); return '<line x1="' + a[0].toFixed(1) + '" y1="' + a[1].toFixed(1) + '" x2="' + pt(v, R + 2)[0].toFixed(1) + '" y2="' + pt(v, R + 2)[1].toFixed(1) + '" stroke="#5a5448"/><text x="' + b[0].toFixed(1) + '" y="' + (b[1] + 4).toFixed(1) + '" text-anchor="middle" class="ksvt">' + v + "</text>"; }).join("");
    var n = pt(lp, R - 6), col = lp >= 75 ? "#ff5c4f" : lp <= 25 ? "#3ddc97" : "#f2b01e";
    var zone = lp >= 75 ? "foule très acheteuse : signal plutôt baissier" : lp <= 25 ? "foule très vendeuse : signal plutôt haussier" : lp >= 65 ? "foule plutôt acheteuse" : lp <= 35 ? "foule plutôt vendeuse" : "foule partagée : pas de signal";
    return '<div class="kgauge"><svg viewBox="0 0 320 178" role="img" aria-label="' + Math.round(lp) + ' % des petits traders achètent">' + z + ticks +
      '<text x="' + (cx - R) + '" y="172" text-anchor="middle" class="kgl" fill="#3ddc97">signal hausse</text><text x="' + (cx + R) + '" y="172" text-anchor="middle" class="kgl" fill="#ff5c4f">signal baisse</text>' +
      '<line x1="' + cx + '" y1="' + cy + '" x2="' + n[0].toFixed(1) + '" y2="' + n[1].toFixed(1) + '" stroke="' + col + '" stroke-width="4" stroke-linecap="round"/><circle cx="' + cx + '" cy="' + cy + '" r="9" fill="' + col + '"/><circle cx="' + cx + '" cy="' + cy + '" r="4" fill="#0d0c0b"/>' +
      '<text x="' + cx + '" y="' + (cy - 34) + '" text-anchor="middle" class="kgv" fill="' + col + '">' + Math.round(lp) + ' %</text><text x="' + cx + '" y="' + (cy - 16) + '" text-anchor="middle" class="kgs">achètent</text></svg>' +
      '<div class="kgside"><div class="kgz" style="color:' + col + '">' + zone + '</div><div class="kgbar"><i style="width:' + lp + '%"></i><span class="up">' + Math.round(lp) + ' % achètent</span><span class="down">' + Math.round(100 - lp) + " % vendent</span></div>" +
      '<small class="muted">L\'aiguille montre la part des petits traders qui achètent. Au milieu (25 à 75 %), rien à en tirer ; dans le vert ou le rouge, la foule est presque toute du même côté : on parie plutôt contre elle.</small></div></div>';
  }
  /* Courbe en aires : vert en bas = part qui achète, rouge au-dessus = part qui vend ; lignes des 25, 50 et 75 % */
  function kStack(T, V, opt) {
    opt = opt || {}; var W = 720, H = opt.h || 190, pl = 34, pr = 58, pt = V.length <= 14 ? 30 : 10, pb = 24, n = V.length; if (!n) return "";
    var lo = 0, hi = 100;
    if (opt.zoomY) { var mn = Math.min.apply(null, V), mx = Math.max.apply(null, V); lo = Math.max(0, Math.floor((Math.min(mn, 50) - 6) / 5) * 5); hi = Math.min(100, Math.ceil((Math.max(mx, 50) + 6) / 5) * 5); if (hi - lo < 20) { hi = Math.min(100, lo + 20); } }
    var X = function (i) { return pl + (n === 1 ? 0.5 : i / (n - 1)) * (W - pl - pr); }, Y = function (v) { return pt + (1 - (v - lo) / (hi - lo)) * (H - pt - pb); };
    var top = V.map(function (v, i) { return X(i).toFixed(1) + " " + Y(v).toFixed(1); });
    var line = "M" + top.join(" L"), green = line + " L" + X(n - 1).toFixed(1) + " " + Y(lo) + " L" + X(0).toFixed(1) + " " + Y(lo) + " Z", red = line + " L" + X(n - 1).toFixed(1) + " " + Y(hi) + " L" + X(0).toFixed(1) + " " + Y(hi) + " Z";
    var id = "kg" + Math.random().toString(36).slice(2, 7), g = "";
    var gv = []; for (var q = lo; q <= hi; q += (hi - lo > 60 ? 25 : hi - lo > 30 ? 10 : 5)) gv.push(q); if (gv.indexOf(50) < 0 && lo < 50 && hi > 50) gv.push(50);
    gv.forEach(function (v) { g += '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + Y(v) + '" y2="' + Y(v) + '" stroke="' + (v === 50 ? "#f2b01e" : "rgba(255,255,255,.12)") + '"' + (v % 50 ? ' stroke-dasharray="2 5"' : v === 50 ? ' stroke-dasharray="6 5"' : "") + '/><text x="' + (pl - 5) + '" y="' + (Y(v) + 3) + '" text-anchor="end" class="ksvt">' + v + "%</text>"; });
    var last = V[n - 1], lab = (n === 1 ? [0] : [0, Math.floor((n - 1) / 2), n - 1]).map(function (i) { return '<text x="' + X(i).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="' + (n > 1 && i === 0 ? "start" : n > 1 && i === n - 1 ? "end" : "middle") + '" class="ksvt">' + T[i] + "</text>"; }).join("");
    var vl = n <= 14 ? V.map(function (v, i) { return i === n - 1 ? "" : '<rect x="' + (X(i) - 22).toFixed(1) + '" y="' + (Y(v) - 27).toFixed(1) + '" width="44" height="18" rx="5" fill="#0d0c0b" stroke="#3a352b"/><text x="' + X(i).toFixed(1) + '" y="' + (Y(v) - 14).toFixed(1) + '" text-anchor="middle" class="kgt2">' + Math.round(v) + " %</text>"; }).join("") : "";
    var dots = n <= 40 ? vl + V.map(function (v, i) { return '<circle cx="' + X(i).toFixed(1) + '" cy="' + Y(v).toFixed(1) + '" r="' + (n <= 14 ? 5 : 2.5) + '" fill="#f6f1e6" stroke="#0d0c0b" stroke-width="2"/>'; }).join("") : "";
    var hit = V.map(function (v, i) { var x0 = n === 1 ? pl : i === 0 ? X(0) : (X(i - 1) + X(i)) / 2, x1 = n === 1 ? W - pr : i === n - 1 ? X(n - 1) : (X(i) + X(i + 1)) / 2;
      return '<rect x="' + x0.toFixed(1) + '" y="' + pt + '" width="' + Math.max(1, x1 - x0).toFixed(1) + '" height="' + (H - pt - pb) + '" fill="transparent" class="khit"><title>' + T[i] + "\n" + Math.round(v) + " % " + (opt.lu || "achètent") + "\n" + Math.round(100 - v) + " % " + (opt.ld || "vendent") + "</title></rect>"; }).join("");
    return '<svg class="ksvg kstack" viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="none" role="img"><defs><linearGradient id="' + id + 'g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3ddc97" stop-opacity=".75"/><stop offset="1" stop-color="#3ddc97" stop-opacity=".25"/></linearGradient><linearGradient id="' + id + 'r" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff5c4f" stop-opacity=".25"/><stop offset="1" stop-color="#ff5c4f" stop-opacity=".7"/></linearGradient></defs>' +
      '<path d="' + red + '" fill="url(#' + id + 'r)"/><path d="' + green + '" fill="url(#' + id + 'g)"/>' + g + '<path d="' + line + '" fill="none" stroke="#f6f1e6" stroke-width="' + (n <= 14 ? 3 : 2) + '" stroke-linejoin="round"/>' + dots + hit +
      '<circle cx="' + X(n - 1).toFixed(1) + '" cy="' + Y(last).toFixed(1) + '" r="4.5" fill="#f2b01e"/><rect x="' + (W - pr + 4) + '" y="' + (Y(last) - 10).toFixed(1) + '" width="50" height="20" rx="6" fill="#f2b01e"/><text x="' + (W - pr + 29) + '" y="' + (Y(last) + 4).toFixed(1) + '" text-anchor="middle" class="kgt">' + Math.round(last) + " %</text>" + lab + "</svg>" +
      '<p class="klegend"><span><i style="background:#3ddc97"></i>' + (opt.lu || "part qui achète") + ' (sous la ligne)</span><span><i style="background:#ff5c4f"></i>' + (opt.ld || "part qui vend") + ' (au-dessus)</span><span><i style="background:#f2b01e"></i>50 % : autant d\'acheteurs que de vendeurs</span>' + (opt.zoomY && (lo > 0 || hi < 100) ? '<span class="muted">échelle resserrée de ' + lo + ' à ' + hi + ' % pour mieux voir les variations</span>' : '') + '</p>';
  }
  function pqSC(k, x) {
    var w = PQ.w || 48, H = ((pqR().h || {})[k] || []), last = H[H.length - 1];
    if (!last) return "";
    var lim = new Date(Date.parse(last[0] + ":00Z") - w * 36e5).toISOString().slice(0, 13), W = H.filter(function (p) { return p[0] >= lim; });
    var lbl = w >= 168 ? "7 jours" : w + " h", lblL = w >= 168 ? "7 jours" : w + " heures";
    var T = W.map(function (p) { var dt = new Date(Date.parse(p[0] + ":00Z") + 36e5); return dt.getUTCDate() + "/" + (dt.getUTCMonth() + 1) + " " + String(dt.getUTCHours()).padStart(2, "0") + "h"; });
    var V = W.map(function (p) { return p[1]; }), v0 = V[0], v1 = x.long, dv = v1 - v0;
    var hasP = W.filter(function (p) { return p.length >= 4 && p[2] !== null; }), tl = hasP.length > 1 ? hasP[hasP.length - 1][2] - hasP[0][2] : null, ts = hasP.length > 1 ? hasP[hasP.length - 1][3] - hasP[0][3] : null;
    var pl = pqPL(k, x), tot = (x.lpos || 0) + (x.spos || 0), rd = pqRead(x);
    /* 1) l'illustration : sur 100 petits traders */
    var who = '<div class="kwho">' + kPeople(x.long) +
      "</div>";
    /* 2) ce qui a changé sur la période, en une phrase */
    var chg = W.length < 2 ? "" : "<p><b>Ce qui a changé en " + lblL + " :</b> " + Math.round(v0) + " % achetaient au début, " + Math.round(v1) + " % maintenant. " +
      (Math.abs(dv) < 2 ? "Presque rien n'a bougé." : dv < 0 ? "Les petits traders sont devenus <b>plus vendeurs</b> (" + fmt(Math.abs(dv), 0) + " points de moins chez les acheteurs)." : "Les petits traders sont devenus <b>plus acheteurs</b> (" + fmt(dv, 0) + " points de plus chez les acheteurs).") +
      (tl !== null ? " En nombre : " + (tl >= 0 ? "<b class=\"up\">" + tl.toLocaleString("fr-FR") + "</b> positions d'achat ouvertes" : "<b class=\"down\">" + Math.abs(tl).toLocaleString("fr-FR") + "</b> positions d'achat fermées") + " et " + (ts >= 0 ? "<b class=\"down\">" + ts.toLocaleString("fr-FR") + "</b> positions de vente ouvertes" : "<b class=\"up\">" + Math.abs(ts).toLocaleString("fr-FR") + "</b> positions de vente fermées") + "." : "") +
      (Math.abs(dv) >= 3 ? " Lu à l'envers (la foule se trompe souvent) : " + (dv < 0 ? "plutôt un signe de <b class=\"up\">hausse</b>." : "plutôt un signe de <b class=\"down\">baisse</b>.") : "") + "</p>";
    var tiles = kTile("Positions ouvertes", tot.toLocaleString("fr-FR"), (x.lpos || 0).toLocaleString("fr-FR") + " achat · " + (x.spos || 0).toLocaleString("fr-FR") + " vente") +
      kTile("Achats (" + lbl + ")", tl === null ? "–" : (tl >= 0 ? "+" : "−") + Math.abs(tl).toLocaleString("fr-FR"), tl === null ? "" : tl >= 0 ? "positions ouvertes" : "positions fermées", tl >= 0 ? "up" : "down") +
      kTile("Ventes (" + lbl + ")", ts === null ? "–" : (ts >= 0 ? "+" : "−") + Math.abs(ts).toLocaleString("fr-FR"), ts === null ? "" : ts >= 0 ? "positions ouvertes" : "positions fermées", ts >= 0 ? "down" : "up") +
      (pl ? kTile("Ceux qui achètent", (pl.l >= 0 ? "+" : "−") + fmt(Math.abs(pl.l), 1) + " %", pl.l >= 0 ? "gagnent en moyenne" : "perdent en moyenne", pl.l >= 0 ? "up" : "down") + kTile("Ceux qui vendent", (pl.s >= 0 ? "+" : "−") + fmt(Math.abs(pl.s), 1) + " %", pl.s >= 0 ? "gagnent en moyenne" : "perdent en moyenne", pl.s >= 0 ? "up" : "down") : "");
    var ch2 = hasP.length >= 2 ? kInterHtml("pqPos", "Achats (vert) et ventes (rouge) : positions ouvertes (+) ou fermées (−) depuis le début de la période", 6) +
      "<p class=\"hint\">Les deux courbes partent de 0 au début de la période. Courbe <b class=\"up\">verte</b> qui monte : des petits traders ouvrent des achats ; qui descend : ils ferment leurs achats. Courbe <b class=\"down\">rouge</b> qui monte : ils ouvrent des ventes. Quand la rouge passe au-dessus de la verte, ils vendent plus qu'ils n'achètent.</p>" : '<p class="hint">Le nombre de positions est relevé depuis le 30 nov. 2026 au soir : la courbe apparaît dès le deuxième relevé.</p>';
    return '<section class="gxsec"><h3>Qui achète, qui vend : maintenant et ' + (w >= 168 ? "sur 7 jours" : "sur " + w + " heures") + '</h3><div class="gxfil">' + kSeg("data-pqw", w, [[24, "24 h"], [48, "48 h"], [168, "7 jours"]]) + "</div>" + who + chg +
      "<h4>La part des acheteurs et des vendeurs, heure par heure</h4>" + (W.length >= 2 ? kStack(T, V) + '<p class="hint">La hauteur de la partie <b class="up">verte</b> = part des petits traders qui achètent à chaque heure (heure de Kinshasa) ; la partie <b class="down">rouge</b> = part qui vend. Si la ligne blanche monte au-dessus de 75 % (ou descend sous 25 %), la foule est presque toute du même côté : c\'est là qu\'il y a un signal, à lire à l\'envers. Survolez la courbe pour les chiffres.</p>' : '<p class="hint">Un seul relevé pour l\'instant : les barres apparaissent au relevé suivant.</p>') +
      '<div class="ksts">' + tiles + "</div>" +
      ch2 + "</section>";
  }
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-cqw],[data-pqw]"); if (!t) return; e.preventDefault();
    if (t.dataset.cqw) { CQ.w = +t.dataset.cqw; cqRender(); } else { PQ.w = +t.dataset.pqw; pqRender(); }
  });
  function cqGoldFlows() {
    var ef = function (t) { var f = typeof etfFlows === "function" ? etfFlows(t) : null; if (!f) return null; var lim = new Date(Date.now() - 28 * 864e5).toISOString().slice(0, 10), sum = 0; f.flows.forEach(function (p) { if (p[0] >= lim) sum += p[1]; }); return { sum: sum, since: f.flows.length ? f.flows[0][0] : null }; };
    var g1 = ef("GLD"), g2 = ef("IAU"), tot = (g1 ? g1.sum : 0) + (g2 ? g2.sum : 0), W = typeof WGC !== "undefined" ? WGC : [], w0 = W[0];
    return '<section class="gxsec"><h3>Les autres acheteurs d\'or</h3><ul class="gxlist"><li><b>Fonds cotés (ETF GLD et IAU), 4 dernières semaines :</b> ' + (g1 || g2 ? '<b class="num ' + (tot >= 0 ? "up" : "down") + '">' + (tot >= 0 ? "+" : "−") + fmt(Math.abs(tot), 2) + " Md $</b> " + (tot >= 0 ? "d'entrées (les investisseurs achètent)" : "de sorties (les investisseurs vendent)") + (g1 && g1.since && ageDays(g1.since) < 28 ? ' <small class="muted">(relevé depuis le ' + shortD(g1.since) + " seulement)</small>" : "") : "en attente du robot") + "</li>" +
      "<li><b>Banques centrales :</b> " + (w0 ? '<b class="num">' + fmt(w0.cb, 0) + " tonnes</b> achetées au " + esc(w0.q) + ' <small class="muted">(World Gold Council, publié le ' + shortD(w0.pub) + ')</small> <a href="' + esc(w0.src) + '" target="_blank" rel="noopener">source</a>' : "non relevé") + ". Aucun rapport public ne donne leurs positions sur les contrats à terme.</li></ul></section>";
  }
  function cqTabBank() {
    var B = AUTO && AUTO.bank_cot && AUTO.bank_cot.m; if (!B || !Object.keys(B).length) return '<section class="gxsec"><p class="hint">Rapport des banques pas encore relevé par le robot.</p></section>';
    var ds = Object.keys(B).sort(), dl = ds[ds.length - 1], last = ds.slice(-6);
    var NM = { or: "Or", argent: "Argent", EUR: "Euro", JPY: "Yen", GBP: "Livre sterling", CHF: "Franc suisse", AUD: "Dollar australien", CAD: "Dollar canadien", NZD: "Dollar néo-zélandais", UST10: "Obligation US 10 ans", UST2: "Obligation US 2 ans" };
    var K = Object.keys(NM).filter(function (k) { return B[dl][k]; });
    var big = K.map(function (k) { return { k: k, p: B[dl][k].net_pct }; }).filter(function (z) { return z.p !== null && Math.abs(z.p) >= 25; });
    return '<h3 class="cqtsec">résumé</h3><div class="cqtg2"><section class="gxsec"><h3>position nette des banques · ' + shortD(dl) + '</h3><p class="hint">En % des contrats ouverts. Vert : les banques sont acheteuses ; rouge : vendeuses. À droite, les 12 derniers mois. Touchez une ligne pour le détail.</p>' + cqBankViz(B, K, NM, ds) + '</section>' +
      '<section class="gxsec"><h3>en clair</h3><p>Rapport mensuel de la CFTC (« Bank Participation »), positions au <b>' + shortD(dl) + "</b> " + badge(ageDays(dl) <= 45 ? "ok" : "old") + ". Les banques servent surtout de contrepartie à leurs clients : quand elles sont très vendeuses, c'est souvent que leurs clients sont très acheteurs. " + (big.length ? "Positions les plus marquées : " + big.map(function (z) { return NM[z.k] + " (" + (z.p > 0 ? "acheteuses" : "vendeuses") + ", " + fmt(Math.abs(z.p), 0) + " % des contrats ouverts)"; }).join(", ") + "." : "") + '</p><p class="hint">Les banques ne parient pas sur la direction comme les fonds : elles prennent l\'autre côté des ordres de leurs clients. Une position bancaire très vendeuse montre donc surtout une forte demande des clients à l\'achat.</p></section></div>' +
      '<h3 class="cqtsec">détail</h3><section class="gxsec"><h3>banques américaines et étrangères</h3><div class="tbl"><table class="gxt"><thead><tr><th>Marché</th><th class="r">Banques américaines</th><th class="r">Banques étrangères</th><th class="r">Toutes (net)</th>' + last.map(function (d) { return '<th class="r">' + shortD(d) + "</th>"; }).join("") + '</tr></thead><tbody>' +
      K.map(function (k) { var x = B[dl][k];
        return "<tr><td><b>" + NM[k] + '</b></td><td class="r num">' + cqN(x.us_l - x.us_s) + '</td><td class="r num">' + cqN(x.nus_l - x.nus_s) + '</td><td class="r num ' + (x.net >= 0 ? "up" : "down") + '"><b>' + cqN(x.net) + "</b></td>" + last.map(function (d) { var y = B[d] && B[d][k]; return '<td class="r num ' + (y && y.net_pct >= 0 ? "up" : "down") + '">' + (y && y.net_pct !== null ? (y.net_pct > 0 ? "+" : "") + fmt(y.net_pct, 0) + " %" : "–") + "</td>"; }).join("") + "</tr>"; }).join("") +
      '</tbody></table></div><p class="hint">Colonnes de dates : position nette des banques en % des contrats ouverts, mois par mois (premier mardi du mois).</p></section>';
  }
  function cqTabLearn() {
    var c = function (col, t, x) { return '<section class="gxsec cqlrn"><h3><i style="background:' + col + '"></i>' + t + "</h3><p>" + x + "</p></section>"; };
    return '<h3 class="cqtsec">le rapport COT</h3><div class="cqtg3 cqlg3">' +
      c("#f2b01e", "ce que c'est", "La liste officielle des positions sur les contrats à terme américains (or, devises, indices…), par type d'acteur, chaque <b>mardi</b>, publiée le <b>vendredi à 21 h 30</b> (heure de Kinshasa).") +
      c("#8d877a", "niveau sur 3 ans", "On compare la position d'aujourd'hui à celles des 3 dernières années, de 0 (jamais aussi vendeurs) à 100 (jamais aussi acheteurs). <b>Au-dessus de 90 ou en dessous de 10</b> : c'est un extrême.") +
      c("#8d877a", "achats / ventes", "L'anneau donne la part des contrats à l'achat (vert) et à la vente (rouge). La <b>position nette</b> = achats moins ventes : au-dessus de 0, la catégorie parie sur la hausse.") + "</div>" +
      '<h3 class="cqtsec">les acteurs</h3><div class="cqtg3 cqlg3">' +
      c("#5aa9e6", "spéculateurs (fonds)", "Ils parient sur la direction et suivent la tendance : leurs achats poussent le prix, mais quand ils sont tous du même côté, il n'y a plus personne pour continuer.") +
      c("#fb923c", "commerciaux", "Producteurs, entreprises et banques qui se couvrent. Ils vendent quand le prix monte (pour protéger leurs ventes futures) : souvent à l'opposé des spéculateurs.") +
      c("#c084fc", "petits porteurs", "Les petites positions, sous le seuil de déclaration. Souvent du mauvais côté aux extrêmes : un signal à lire à contre-courant.") + "</div>" +
      '<h3 class="cqtsec">s\'en servir</h3><div class="cqtg2"><section class="gxsec"><h3>comment s\'en servir</h3><ol class="gxlist"><li><b>Suivre la tendance tant qu\'elle n\'est pas extrême :</b> spéculateurs qui achètent de plus en plus et prix qui monte = mouvement soutenu.</li><li><b>Se méfier des records :</b> à un extrême, une mauvaise nouvelle peut déclencher des ventes en chaîne (et l\'inverse pour un record vendeur).</li><li><b>Repérer les désaccords :</b> prix qui monte alors que les fonds vendent = hausse fragile.</li><li><b>Ce n\'est pas un signal d\'entrée :</b> le rapport a 3 jours de retard et les extrêmes peuvent durer des semaines ; il complète les drivers et l\'analyse technique.</li></ol></section>' +
      '<section class="gxsec"><h3>les limites</h3><ul class="gxlist"><li>Seulement les contrats à terme américains : le marché des changes au comptant (le plus gros) n\'y est pas.</li><li>Positions du mardi, publiées le vendredi : elles peuvent avoir changé depuis.</li><li>Le rapport des banques est mensuel.</li></ul></section></div>';
  }
  document.addEventListener("click", function (e) {
    var cv = e.target.closest && e.target.closest("[data-cqv]"); if (cv) { e.preventDefault(); CQ.a = cv.dataset.cqv; try { localStorage.setItem("mf-cq-a", CQ.a); } catch (x) { /* facultatif */ } cqRender(); return; }
    var t = e.target.closest && e.target.closest("[data-cqtab],[data-cqa]"); if (!t) return; e.preventDefault();
    var was = CQ.tab; if (t.dataset.cqtab) CQ.tab = t.dataset.cqtab; else { CQ.a = t.dataset.cqa; CQ.tab = "marche"; try { localStorage.setItem("mf-cq-a", CQ.a); } catch (x) { /* facultatif */ } }
    try { localStorage.setItem("mf-cq-tab", CQ.tab); } catch (x) { /* facultatif */ }
    cqRender(); if (was === "marche" && CQ.tab !== "marche") ficheBack($("cqx")); if (t.dataset.cqa) { var b = $("cqx"); ficheFx(b); if (b && b.scrollIntoView) b.scrollIntoView({ block: "start" }); }
  });
  document.addEventListener("change", function (e) { var t = e.target; if (t.dataset && t.dataset.cqsel) { CQ.a = t.value; try { localStorage.setItem("mf-cq-a", CQ.a); } catch (x) { /* facultatif */ } cqRender(); } });
  /* ---------- COT « Tableau » (13 déc. 2026) : vue simple en un écran, par famille de marchés ----------
     Résumé : prix + intérêt ouvert, achats/ventes chaque semaine (100 %), anneau achats/ventes.
     Détail : position nette de chaque catégorie (rapport historique et rapport détaillé), tableau, anneaux, niveau sur la période, lecture en clair.
     Historique 3 ans : data/cot-history.json (robot), chargé seulement sur cette vue. */
  var CQT = { h: null, ld: 0, px: {} };
  try { CQ.fam = localStorage.getItem("mf-cqt-fam") || "dev"; CQ.per = +(localStorage.getItem("mf-cqt-per") || 52); CQ.cat = localStorage.getItem("mf-cqt-cat") || ""; } catch (x) { CQ.fam = "dev"; CQ.per = 52; CQ.cat = ""; }
  var CQT_FAM = [["dev", "Devises", ["DXY", "EUR", "GBP", "JPY", "CHF", "CAD", "AUD", "NZD"]], ["mp", "Matières premières", ["XAU", "XAG", "WTI"]], ["ind", "Indices et autres", ["SPX", "NAS", "DOW", "US10", "BTC"]]];
  var CQT_SHORT = { DXY: "USD", EUR: "EUR", GBP: "GBP", JPY: "JPY", CHF: "CHF", CAD: "CAD", AUD: "AUD", NZD: "NZD", XAU: "Or", XAG: "Argent", WTI: "Pétrole WTI", SPX: "S&P 500", NAS: "Nasdaq", DOW: "Dow Jones", US10: "US 10 ans", BTC: "Bitcoin" };
  var CQT_SD = { XAU: "GOLD", XAG: "SILVER", WTI: "OIL", EUR: "EURUSD", GBP: "GBPUSD", JPY: "USDJPY", CHF: "USDCHF", AUD: "AUDUSD", CAD: "USDCAD", NZD: "NZDUSD", DXY: "DXY", SPX: "SPX", NAS: "NDX", DOW: "DJI", BTC: "BTC" };
  var CQT_LEG = [["spec", "Spéculateurs", "#5aa9e6", 1], ["comm", "Commerciaux", "#fb923c", 3], ["small", "Petits porteurs", "#c084fc", 5]];
  var CQT_DET = { tff: { n: "Rapport détaillé (TFF)", g: { am: ["Gérants d'actifs", "#5aa9e6"], lev: ["Fonds à levier", "#fb923c"], dealer: ["Banques dealers", "#c084fc"], other: ["Autres déclarants", "#94a3b8"], nonrept: ["Petits porteurs", "#e0607e"] } },
    disagg: { n: "Rapport détaillé (disaggregated)", g: { mm: ["Fonds gérés", "#5aa9e6"], prod: ["Producteurs et négociants", "#fb923c"], swap: ["Banques swap", "#c084fc"], other: ["Autres déclarants", "#94a3b8"], nonrept: ["Petits porteurs", "#e0607e"] } } };
  function cqtLoad() {
    if (CQT.h || CQT.ld === 1 || (CQT.ld && Date.now() - CQT.ld < 6e4)) return; CQT.ld = 1;
    var p = Promise.reject(new Error("start"));
    AUTO_URLS.forEach(function (u) { p = p.catch(function () { return fetch(u.replace("macro.json", "cot-history.json") + "?t=" + Math.floor(Date.now() / 6e5), { cache: "no-store" }).then(function (r) { if (!r.ok) throw new Error("http " + r.status); return r.json(); }).then(function (j) { if (!j || !j.legacy) throw new Error("format"); return j; }); }); });
    p.then(function (j) { CQT.h = j; CQT.ld = Date.now(); if (CQ.tab === "tableau") cqRender(); }).catch(function () { CQT.ld = Date.now(); if (CQ.tab === "tableau") cqRender(); });
  }
  function cqtPrice(k) {
    var s = CQT_SD[k]; if (CQT.px[k]) return; if (!s) { CQT.px[k] = cqPx((CQ_M[k] || [])[1]); return; } CQT.px[k] = "…";   // US 10 ans : taux quotidien du robot (1 an)
    sdGet("sd-" + s + ".json").then(function (j) { var t = Date.parse(j.t0 + "T00:00:00Z"), P = []; for (var i = 0; i < j.o.length; i++) { t += j.o[i] * 864e5; P.push([new Date(t).toISOString().slice(0, 10), j.c[i]]); } CQT.px[k] = P; if (CQ.tab === "tableau") cqtDraw(); })
      .catch(function () { CQT.px[k] = cqPx((CQ_M[k] || [])[1]); if (CQ.tab === "tableau") cqtDraw(); });
  }
  /* lignes de l'historique sur la période choisie : { d, oi, c: { clé: [achats, ventes] } } */
  function cqtRows(k) {
    var H = CQT.h, out = { leg: [], det: [], dk: null, dg: [] }; if (!H) return out;
    var L = (H.legacy || {})[k] || [];
    out.leg = L.map(function (r) { return { d: r[0], oi: r[7], c: { spec: [r[1], r[2]], comm: [r[3], r[4]], small: [r[5], r[6]] } }; });
    var dk = k === "XAU" || k === "XAG" ? "disagg" : "tff", D = (H.detail || {})[dk], m = D && D.m && D.m[k === "DXY" ? "USD" : k];
    if (m) { out.dk = dk; out.dg = D.g; out.det = m.map(function (r) { var c = {}; D.g.forEach(function (g, i) { c[g] = [r[2 + 2 * i], r[3 + 2 * i]]; }); return { d: r[0], oi: r[1], c: c }; }); }
    var n = CQ.per || 52; out.leg = out.leg.slice(-n); out.det = out.det.slice(-n);
    return out;
  }
  function cqtDonut(l, s, sz, big) {
    var t = Math.max(1, l + s), pl = l / t, R = sz / 2 - 4, r = R * 0.62, c = sz / 2, a = pl * 2 * Math.PI;
    var arc = function (a0, a1, col) { if (a1 - a0 >= 2 * Math.PI - 1e-6) return '<circle cx="' + c + '" cy="' + c + '" r="' + ((R + r) / 2) + '" fill="none" stroke="' + col + '" stroke-width="' + (R - r) + '"/>';
      var p = function (ang, rad) { return [c + rad * Math.sin(ang), c - rad * Math.cos(ang)]; }, lg = a1 - a0 > Math.PI ? 1 : 0, A = p(a0, R), B = p(a1, R), C = p(a1, r), Dd = p(a0, r);
      return '<path d="M' + A[0].toFixed(1) + " " + A[1].toFixed(1) + " A" + R + " " + R + " 0 " + lg + " 1 " + B[0].toFixed(1) + " " + B[1].toFixed(1) + " L" + C[0].toFixed(1) + " " + C[1].toFixed(1) + " A" + r + " " + r + " 0 " + lg + " 0 " + Dd[0].toFixed(1) + " " + Dd[1].toFixed(1) + 'Z" fill="' + col + '"/>'; };
    var main = pl >= 0.5 ? [Math.round(pl * 100), "achats", "#3fbf86"] : [Math.round((1 - pl) * 100), "ventes", "#e5586c"];
    return '<svg class="cqtdn" viewBox="0 0 ' + sz + " " + sz + '" width="' + sz + '" height="' + sz + '" role="img"><title>Achats ' + Math.round(l).toLocaleString("fr-FR") + " (" + Math.round(pl * 100) + " %)\nVentes " + Math.round(s).toLocaleString("fr-FR") + " (" + (100 - Math.round(pl * 100)) + " %)\nNet " + cqN(l - s) + "</title>" + (pl > 0 ? arc(0, a, "#3fbf86") : "") + (pl < 1 ? arc(a, 2 * Math.PI, "#e5586c") : "") +
      (big ? '<text x="' + c + '" y="' + (c + 2) + '" text-anchor="middle" class="cqtdv" fill="' + main[2] + '">' + main[0] + ' %</text><text x="' + c + '" y="' + (c + 20) + '" text-anchor="middle" class="cqtds">' + main[1] + "</text>" : "") + "</svg>";
  }
  function cqtSplit(R, g) {
    if (R.length < 2) return '<p class="hint">Pas assez de semaines.</p>';
    var W = 600, Hh = 210, n = R.length, bw = W / n, bars = R.map(function (r, i) { var v = r.c[g] || [0, 0], t = Math.max(1, v[0] + v[1]), hl = v[0] / t * Hh, x = (i * bw).toFixed(1), w = Math.max(1, bw - (n > 80 ? 0.6 : 1.5)).toFixed(1);
      return '<g><title>Semaine du ' + cqtDY(r.d) + "\nAchats " + v[0].toLocaleString("fr-FR") + " contrats (" + Math.round(v[0] / t * 100) + " %)\nVentes " + v[1].toLocaleString("fr-FR") + " contrats (" + Math.round(v[1] / t * 100) + " %)\nNet " + cqN(v[0] - v[1]) + '</title><rect x="' + x + '" y="' + (Hh - hl).toFixed(1) + '" width="' + w + '" height="' + hl.toFixed(1) + '" fill="#3fbf86"/><rect x="' + x + '" y="0" width="' + w + '" height="' + (Hh - hl).toFixed(1) + '" fill="#e5586c" opacity=".85"/></g>'; }).join("");
    return '<svg class="cqtsp" viewBox="0 0 ' + W + " " + Hh + '" preserveAspectRatio="none" role="img">' + bars + '<line x1="0" x2="' + W + '" y1="' + Hh / 2 + '" y2="' + Hh / 2 + '" stroke="#f6f1e6" stroke-dasharray="4 4" opacity=".5"/></svg><div class="cqtax"><span>' + shortD(R[0].d) + "</span><span>50 %</span><span>" + shortD(R[n - 1].d) + "</span></div>";
  }
  /* intérêt ouvert : barres simples (SVG), plus bas et plus haut de la période indiqués */
  function cqtOI(R) {
    if (R.length < 2) return "";
    var V = R.map(function (r) { return r.oi; }), mx = Math.max.apply(null, V), mn = Math.min.apply(null, V), lo = mn - (mx - mn) * 0.15, W = 600, Hh = 70, bw = W / R.length;
    var bars = R.map(function (r, i) { var h = Math.max(2, (r.oi - lo) / Math.max(1, mx - lo) * Hh); return '<rect x="' + (i * bw).toFixed(1) + '" y="' + (Hh - h).toFixed(1) + '" width="' + Math.max(1, bw - 1.2).toFixed(1) + '" height="' + h.toFixed(1) + '" fill="' + (i === R.length - 1 ? "#f2b01e" : "#5f594d") + '"><title>Semaine du ' + cqtDY(r.d) + "\nIntérêt ouvert " + r.oi.toLocaleString("fr-FR") + " contrats" + (i ? "\nSur 1 semaine " + cqN(r.oi - R[i - 1].oi) : "") + "</title></rect>"; }).join("");
    return '<svg class="cqtoi" viewBox="0 0 ' + W + " " + Hh + '" preserveAspectRatio="none" role="img">' + bars + '</svg><div class="cqtax"><span>' + shortD(R[0].d) + "</span><span>plus bas " + mn.toLocaleString("fr-FR") + " · plus haut " + mx.toLocaleString("fr-FR") + "</span><span>" + shortD(R[R.length - 1].d) + "</span></div>";
  }
  function cqtDY(d) { return parseD(d).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" }); }
  function cqtLvl(R, g) { var N = R.map(function (r) { var v = r.c[g] || [0, 0]; return v[0] - v[1]; }), lo = Math.min.apply(null, N), hi = Math.max.apply(null, N); return hi > lo ? Math.round((N[N.length - 1] - lo) / (hi - lo) * 100) : null; }
  function cqtTable(R, cats, oiNow) {
    if (!R.length) return "";
    var a = R[R.length - 1], b = R.length > 1 ? R[R.length - 2] : null, f = function (v) { return v === null ? "–" : Math.round(v).toLocaleString("fr-FR"); };
    var row = function (c) { var v = a.c[c[0]], w = b && b.c[c[0]]; if (!v) return ""; var n = v[0] - v[1], dn = w ? n - (w[0] - w[1]) : null;
      return '<tr><td><i class="cqtk" style="background:' + c[2] + '"></i>' + esc(c[1]) + '</td><td class="r num">' + f(v[0]) + '</td><td class="r num">' + f(v[1]) + '</td><td class="r num ' + (n >= 0 ? "up" : "down") + '">' + cqN(n) + '</td><td class="r num ' + (dn > 0 ? "up" : dn < 0 ? "down" : "") + '">' + cqN(dn) + '</td><td class="r num">' + (oiNow ? fmt((v[0] + v[1]) / 2 / oiNow * 100, 1) + " %" : "–") + "</td></tr>"; };
    return '<div class="tbl"><table class="gxt cqtt"><thead><tr><th>Catégorie</th><th class="r">Achats</th><th class="r">Ventes</th><th class="r">Net</th><th class="r">Net sur 1 sem.</th><th class="r">Part</th></tr></thead><tbody>' + cats.map(row).join("") + "</tbody></table></div>";
  }
  function cqtSide(R, cats) {
    if (!R.length) return "";
    var a = R[R.length - 1];
    var dn = cats.map(function (c) { var v = a.c[c[0]]; if (!v) return ""; var p = v[0] / Math.max(1, v[0] + v[1]) * 100; return '<div class="cqtdi">' + cqtDonut(v[0], v[1], 74) + '<b><span class="up">' + Math.round(p) + ' %</span> · <span class="down">' + Math.round(100 - p) + " %</span></b><small>" + esc(c[1]) + "</small></div>"; }).join("");
    var lv = cats.map(function (c) { var x = cqtLvl(R, c[0]); if (x === null) return ""; var col = x >= 80 ? "#3fbf86" : x <= 20 ? "#e5586c" : "#8d877a";
      return '<div class="cqtlv" data-tip="' + esc(c[1]) + "\nNiveau " + x + "/100 sur la période\n" + (x >= 80 ? "proche de sa position la plus acheteuse" : x <= 20 ? "proche de sa position la plus vendeuse" : "dans la moyenne") + '"><span>' + esc(c[1]) + '</span><span class="cqtlb"><i style="left:' + x + "%;background:" + col + '"></i></span><b class="num" style="color:' + col + '">' + x + "</b></div>"; }).join("");
    return '<div class="cqtdns">' + dn + '</div><h4>Niveau sur la période <small class="muted">(0 = le plus vendeur, 100 = le plus acheteur)</small></h4>' + lv;
  }
  function cqtRead(k, P) {
    var m = CQ_M[k], nm = CQT_SHORT[k], L = P.leg; if (L.length < 5) return "";
    var a = L[L.length - 1], net = function (r, g) { var v = r.c[g]; return v[0] - v[1]; }, per = CQ.per >= 104 ? (CQ.per / 52) + " ans" : CQ.per === 52 ? "1 an" : "6 mois";
    var sp = net(a, "spec"), sp4 = sp - net(L[L.length - 5], "spec"), lvS = cqtLvl(L, "spec"), lvC = cqtLvl(L, "comm"), pS = a.c.spec[0] / Math.max(1, a.c.spec[0] + a.c.spec[1]) * 100;
    var t = [], ttl;
    t.push("Les <b>spéculateurs</b> (fonds) sont " + (sp >= 0 ? '<b class="up">acheteurs</b>' : '<b class="down">vendeurs</b>') + " sur " + esc(nm) + " (" + Math.round(pS) + " % de leurs paris sont à la hausse). Sur 4 semaines, ils ont " + (sp4 >= 0 ? '<span class="up">acheté</span>' : '<span class="down">vendu</span>') + " " + Math.abs(sp4).toLocaleString("fr-FR") + " contrats.");
    if (lvS !== null) t.push(lvS >= 90 ? (sp >= 0 ? "Leurs achats sont <b>au plus haut depuis " + per + "</b> : beaucoup ont déjà acheté, il reste peu d'acheteurs ; le risque de repli augmente." : "Leurs ventes sont <b>au plus faible depuis " + per + "</b> : la pression vendeuse a presque disparu.")
      : lvS <= 10 ? (sp >= 0 ? "Leurs achats sont <b>au plus bas depuis " + per + "</b> : ils ont beaucoup allégé ; s'ils recommencent à acheter, le prix peut remonter." : "Leurs ventes sont <b>au plus haut depuis " + per + "</b> : beaucoup ont déjà vendu ; un rachat peut faire remonter le prix.")
      : "Leur position est dans la moyenne de la période (" + lvS + "/100) : pas d'excès.");
    if (lvC !== null && (lvC >= 85 || lvC <= 15)) t.push("Les <b>commerciaux</b> (entreprises qui se couvrent) sont " + (lvC >= 85 ? "au plus acheteur" : "au plus vendeur") + " de la période : ils sont souvent à contre-courant des fonds et achètent quand le prix est bas, vendent quand il est haut.");
    if (P.det.length > 4) { var dg = P.dk === "disagg" ? "mm" : "lev", nmG = CQT_DET[P.dk].g[dg][0], lvD = cqtLvl(P.det, dg), d1 = P.det[P.det.length - 1], nd = d1.c[dg][0] - d1.c[dg][1];
      t.push("Dans le rapport détaillé, les <b>" + esc(nmG.toLowerCase()) + "</b> sont " + (nd >= 0 ? "acheteurs" : "vendeurs") + (lvD === null ? "" : " (niveau " + lvD + "/100 sur la période)") + "."); }
    if (m && m[2] < 0) t.push('<small class="muted">Sens inverse : les contrats portent sur ' + esc(m[0].toLowerCase()) + " ; quand " + esc(m[0].toLowerCase()) + " monte, " + esc(m[3]) + " baisse.</small>");
    ttl = lvS >= 90 ? (sp >= 0 ? "Fonds au plus acheteur : prudence" : "Fonds presque plus vendeurs") : lvS <= 10 ? (sp >= 0 ? "Fonds au plus faible de leurs achats" : "Fonds au plus vendeur : rebond possible") : sp >= 0 ? (sp4 >= 0 ? "Fonds acheteurs et qui renforcent" : "Fonds acheteurs mais qui allègent") : (sp4 <= 0 ? "Fonds vendeurs et qui renforcent" : "Fonds vendeurs mais qui rachètent");
    return '<section class="gxsec cqtread"><h3>Lecture en clair · ' + esc(ttl.toLowerCase()) + "</h3><p>" + t.join(" ") + '</p><p class="hint">Lecture calculée à partir des positions CFTC du ' + shortD(a.d).replace(/\.$/, "") + ". Ce n'est pas un conseil d'investissement.</p></section>";
  }
  /* ---------- Analyse IA des positions (13 déc. 2026) : en haut des vues « Tableau » du COT et des particuliers ----------
     Données : data/ai-analyst.json (clés « cot » et « particuliers »), écrit par scripts/ai_analyst.py (workflow « Analyste IA »).
     L'IA explique seulement les chiffres calculés par le robot ; les chiffres qu'elle cite sans les trouver sont signalés « à vérifier ». */
  var AIP = { j: null, t: 0, ld: 0 };
  var AIP_B = { haussier: ["plutôt haussier", "#3fbf86"], baissier: ["plutôt baissier", "#e5586c"], neutre: ["neutre", "#8d877a"], incertain: ["incertain", "#8d877a"] };
  function aipLoad() {
    if (AIP.ld === 1 || (AIP.t && Date.now() - AIP.t < 300000)) return;
    AIP.ld = 1; AIP.t = Date.now();
    var urls = AUTO_URLS.map(function (u) { return u.replace("macro.json", "ai-analyst.json"); }), p = Promise.reject(new Error("start"));
    urls.forEach(function (u) { p = p.catch(function () { return getJson(u).then(function (j) { if (!j || typeof j !== "object") throw new Error("format"); return j; }); }); });
    p.then(function (j) { AIP.j = j; }).catch(function () { /* fichier absent : message « en préparation » */ }).then(function () { AIP.ld = 2; aipFill(); });
  }
  function aipPill(b) { var x = AIP_B[String(b || "").toLowerCase()] || AIP_B.incertain; return '<span class="vpill" style="color:' + x[1] + ";border-color:" + x[1] + '">' + x[0] + "</span>"; }
  function aipName(kind, c, fb) { return kind === "cot" ? ((CQ_M[c] && CQ_M[c][3]) || CQT_SHORT[c] || fb || c) : (/^[A-Z]{6}$/.test(c) ? pqName(c) : fb || c); }
  function aipHtml(kind, code) {
    var j = AIP.j, a = j && j[kind], all = kind === "cot" ? "tous les marchés" : "toutes les paires";
    var hd = '<div class="aiphd"><h3>analyse IA · ' + all + "</h3>";
    if (!a) return hd + "</div>" + '<p class="hint">' + (AIP.ld !== 2 ? "Chargement de l'analyse IA…" : j && j.status && j.status !== "ok" ? "Analyse IA momentanément indisponible (" + esc(j.status_msg || j.status) + "). Elle reviendra au prochain passage de l'analyste IA." : "Analyse IA en préparation : elle apparaîtra après le prochain passage de l'analyste IA (environ toutes les heures).") + "</p>";
    var L = a.marches || a.paires || [], me = L.filter(function (m) { return m.code === code; })[0], att = kind === "cot" ? "data-cqv" : "data-pqv";
    var src = kind === "cot" ? (a.rapport ? "rapport CFTC du " + shortD(a.rapport).replace(/\.$/, "") : "") : (a.releve ? "relevé Myfxbook du " + gxWhen(Date.parse(String(a.releve).replace(/Z$/, ":00Z"))) : "");
    var list = function (t, arr) { return arr && arr.length ? '<div><h4>' + t + '</h4><ul class="aipl">' + arr.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul></div>" : ""; };
    var x2 = kind === "cot" ? [["Les extrêmes", a.extremes], ["Les divergences", a.divergences]] : [["Signaux forts (plus de 75 %)", a.signaux_forts], ["Fonds contre foule", a.fonds_contre_foule]];
    var bad = (a.a_verifier || []).filter(Boolean);
    return hd + '<span class="aipm">' + esc(src) + " · rédigé " + (a.gen ? gxWhen(Date.parse(a.gen)) : "–") + "</span></div>" +
      (a.titre ? '<p class="aipt">' + esc(a.titre) + "</p>" : "") + (a.synthese ? "<p>" + esc(a.synthese) + "</p>" : "") +
      (me ? '<div class="aipme"><div class="aipmh"><b>' + esc(aipName(kind, me.code, me.nom)) + "</b>" + aipPill(me.biais) + "</div><p>" + esc(me.lecture || "") + "</p>" + (me.risque ? '<p class="hint"><b>À surveiller :</b> ' + esc(me.risque) + "</p>" : "") + "</div>" : "") +
      '<div class="aipg">' + list("Points clés", a.points_cles) + list(x2[0][0], x2[0][1]) + list(x2[1][0], x2[1][1]) + list("À surveiller", a.a_surveiller) + "</div>" +
      (L.length ? '<details class="aipd"><summary>' + (kind === "cot" ? "Lecture marché par marché" : "Lecture paire par paire") + " (" + L.length + ')</summary><div class="aipall">' + L.map(function (m) {
        return '<button type="button" class="aipi" ' + att + '="' + esc(m.code) + '" aria-pressed="' + (m.code === code) + '"><span class="aipmh"><b>' + esc(aipName(kind, m.code, m.nom)) + "</b>" + aipPill(m.biais) + "</span><span>" + esc(m.lecture || "") + "</span>" + (m.risque ? "<small>" + esc(m.risque) + "</small>" : "") + "</button>"; }).join("") + "</div></details>" : "") +
      '<p class="hint">' + (a.limites ? esc(a.limites) + " " : "") + "Analyse rédigée par IA à partir des chiffres calculés par le robot ; elle peut se tromper." + (bad.length ? " <b>Chiffres à vérifier</b> (absents des données du robot) : " + bad.map(esc).join(", ") + "." : "") + " Ce n'est pas un conseil d'investissement.</p>";
  }
  function aipSec(kind, code) { aipLoad(); return '<section class="gxsec aip" id="aip-' + kind + '" data-aipk="' + esc(code || "") + '">' + aipHtml(kind, code) + "</section>"; }
  function aipFill() { ["cot", "particuliers"].forEach(function (k) { var e = $("aip-" + k); if (e) e.innerHTML = aipHtml(k, e.getAttribute("data-aipk")); }); }
  function cqtTab() {
    var C = (AUTO && AUTO.cot) || {}, inF = CQT_FAM.filter(function (f) { return f[2].indexOf(CQ.a) >= 0; })[0]; if (inF) CQ.fam = inF[0];
    var fam = CQT_FAM.filter(function (f) { return f[0] === CQ.fam; })[0] || CQT_FAM[0];
    var list = fam[2].filter(function (k) { return C[k]; }), k = list.indexOf(CQ.a) >= 0 ? CQ.a : list[0];
    cqtLoad(); cqtPrice(k);
    var head = '<div class="cqthd"><div class="seg" role="group" aria-label="Famille">' + CQT_FAM.map(function (f) { return '<button type="button" data-cqtf="' + f[0] + '" aria-pressed="' + (f[0] === fam[0]) + '">' + f[1] + "</button>"; }).join("") + "</div>" +
      '<div class="seg" role="group" aria-label="Période">' + [[26, "6 mois"], [52, "1 an"], [104, "2 ans"], [156, "3 ans"]].map(function (p) { return '<button type="button" data-cqtp="' + p[0] + '" aria-pressed="' + (CQ.per === p[0]) + '">' + p[1] + "</button>"; }).join("") + "</div></div>" +
      '<div class="seg cqtmk" role="group" aria-label="Marché">' + list.map(function (x) { return '<button type="button" data-cqv="' + x + '" aria-pressed="' + (x === k) + '">' + esc(CQT_SHORT[x]) + "</button>"; }).join("") + "</div>";
    if (!CQT.h) return head + '<section class="gxsec"><p class="hint">' + (CQT.ld === 1 ? "Chargement de l'historique COT…" : "Historique COT pas encore publié par le robot : il apparaîtra après son prochain passage.") + "</p></section>";
    var P = cqtRows(k), L = P.leg; if (!L.length) return head + '<section class="gxsec"><p class="hint">Pas d\'historique pour ce marché.</p></section>';
    var a = L[L.length - 1], cats = CQT_LEG.map(function (c) { return [c[0], c[1], c[2]]; });
    var splitCats = cats.concat(P.det.length ? P.dg.filter(function (g) { return g !== "nonrept"; }).map(function (g) { return ["d:" + g, CQT_DET[P.dk].g[g][0], CQT_DET[P.dk].g[g][1]]; }) : []);
    var cat = splitCats.some(function (c) { return c[0] === CQ.cat; }) ? CQ.cat : "spec", isD = cat.indexOf("d:") === 0, RS = isD ? P.det : L, g = isD ? cat.slice(2) : cat, last = RS[RS.length - 1].c[g] || [0, 0], catN = splitCats.filter(function (c) { return c[0] === cat; })[0][1];
    var m = CQ_M[k] || [k, "", 1, k], oiD = L.length > 1 ? a.oi - L[L.length - 2].oi : null;
    var sum = '<h3 class="cqtsec">résumé</h3><div class="cqtg3">' +
      '<section class="gxsec"><h3>prix · ' + esc(m[3]) + '</h3><p class="hint">Cours de clôture quotidien sur la période ; dessous, l\'intérêt ouvert (nombre total de contrats en cours, chaque mardi).</p><div class="uchart" id="cqtPx"></div>' +
      '<h4>intérêt ouvert <span class="num">' + a.oi.toLocaleString("fr-FR") + '</span> <small class="num ' + (oiD >= 0 ? "up" : "down") + '">' + cqN(oiD) + "</small></h4>" + cqtOI(L) + "</section>" +
      '<section class="gxsec"><h3>achats et ventes, chaque semaine</h3><p class="hint">Part des contrats à l\'achat (vert) et à la vente (rouge) de la catégorie choisie.</p><div class="seg cqtcat" role="group" aria-label="Catégorie">' + splitCats.map(function (c) { return '<button type="button" data-cqtc="' + c[0] + '" aria-pressed="' + (c[0] === cat) + '">' + esc(c[1]) + "</button>"; }).join("") + "</div>" + cqtSplit(RS, g) + "</section>" +
      '<section class="gxsec cqtbig"><h3>achats / ventes</h3><p class="hint">' + esc(catN) + " · positions du " + shortD(RS[RS.length - 1].d) + "</p>" + cqtDonut(last[0], last[1], 190, 1) +
      '<div class="cqtlg"><span><i style="background:#3fbf86"></i>Achats <b class="num">' + last[0].toLocaleString("fr-FR") + '</b></span><span><i style="background:#e5586c"></i>Ventes <b class="num">' + last[1].toLocaleString("fr-FR") + "</b></span></div></section></div>";
    var det = '<h3 class="cqtsec">détail par catégorie</h3><div class="cqtg2"><section class="gxsec"><h3>position nette · rapport historique</h3><p class="hint">Achats moins ventes de chaque catégorie, chaque mardi. Au-dessus de 0 : elle parie sur la hausse.</p><div class="uchart" id="cqtLeg"></div><div class="cqtlg cqtll" id="cqtLegL"></div></section>' +
      '<section class="gxsec"><h3>rapport historique · ' + shortD(a.d) + "</h3>" + cqtTable(L, cats, a.oi) + cqtSide(L, cats) + "</section></div>";
    if (P.det.length) { var dc = P.dg.map(function (g2) { return [g2, CQT_DET[P.dk].g[g2][0], CQT_DET[P.dk].g[g2][1]]; }), dl = P.det[P.det.length - 1];
      det += '<div class="cqtg2"><section class="gxsec"><h3>position nette · ' + esc(CQT_DET[P.dk].n.toLowerCase()) + '</h3><p class="hint">Les mêmes contrats, découpés plus finement par type d\'investisseur.</p><div class="uchart" id="cqtDet"></div><div class="cqtlg cqtll" id="cqtDetL"></div></section>' +
        '<section class="gxsec"><h3>' + esc(CQT_DET[P.dk].n.toLowerCase()) + " · " + shortD(dl.d) + "</h3>" + cqtTable(P.det, dc, dl.oi) + cqtSide(P.det, dc) + "</section></div>"; }
    return head + aipSec("cot", k) + sum + cqtRead(k, P) + det;
  }
  function cqtDraw() {
    if (CQ.tab !== "tableau" || !CQT.h) return;
    var C = (AUTO && AUTO.cot) || {}, fam = CQT_FAM.filter(function (f) { return f[0] === CQ.fam; })[0] || CQT_FAM[0], list = fam[2].filter(function (k) { return C[k]; }), k = list.indexOf(CQ.a) >= 0 ? CQ.a : list[0];
    var P = cqtRows(k), L = P.leg; if (!L.length) return; var d0 = L[0].d, m = CQ_M[k] || [k, "", 1, k], PX = CQT.px[k];
    if ($("cqtPx")) { if (PX && PX !== "…" && PX.length) { var pp = PX.filter(function (p) { return p[0] >= d0; }); anaChart($("cqtPx"), [{ main: true, label: m[3], color: "#f6f1e6", width: 1.8, pts: pp }], { h: 200, dec: pp.length && pp[pp.length - 1][1] > 100 ? 1 : 4, tags: true, price: true, zoom: true, tagW: [120, 150] }); }
      else $("cqtPx").innerHTML = '<p class="anaempty">' + (PX === "…" ? "Chargement du prix…" : "Prix non disponible pour ce marché.") + "</p>"; }
    /* petit écran : étiquettes de fin de courbe remplacées par une légende sous le graphique (sinon coupées) */
    var lines = function (id, S) { var b = $(id); if (!b) return; var nar = b.clientWidth < 520, lg = $(id + "L");
      anaChart(b, S, { h: 240, dec: 0, tags: !nar, tagW: [160, 200] });
      if (lg) lg.innerHTML = nar ? S.map(function (x) { var v = x.pts.length ? x.pts[x.pts.length - 1][1] : null; return '<span><i style="background:' + x.color + '"></i>' + esc(x.label) + ' <b class="num ' + (v >= 0 ? "up" : "down") + '">' + cqN(v) + "</b></span>"; }).join("") : ""; };
    lines("cqtLeg", CQT_LEG.map(function (c, i) { return { main: i === 0, label: c[1], color: c[2], width: i === 0 ? 2.2 : 1.6, pts: L.map(function (r) { return [r.d, r.c[c[0]][0] - r.c[c[0]][1]]; }) }; }));
    if (P.det.length) lines("cqtDet", P.dg.map(function (g, i) { var G = CQT_DET[P.dk].g[g]; return { main: i === 0, label: G[0], color: G[1], width: i < 2 ? 2 : 1.4, pts: P.det.map(function (r) { return [r.d, r.c[g][0] - r.c[g][1]]; }) }; }));
  }
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-cqtf],[data-cqtp],[data-cqtc]"); if (!t) return; e.preventDefault();
    if (t.dataset.cqtf) { CQ.fam = t.dataset.cqtf; var f = CQT_FAM.filter(function (x) { return x[0] === CQ.fam; })[0]; if (f && f[2].indexOf(CQ.a) < 0) CQ.a = f[2][0]; CQ.cat = ""; }
    if (t.dataset.cqtp) CQ.per = +t.dataset.cqtp;
    if (t.dataset.cqtc) CQ.cat = t.dataset.cqtc;
    try { localStorage.setItem("mf-cqt-fam", CQ.fam); localStorage.setItem("mf-cqt-per", String(CQ.per)); localStorage.setItem("mf-cqt-cat", CQ.cat); localStorage.setItem("mf-cq-a", CQ.a); } catch (x) { /* facultatif */ }
    cqRender();
  });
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
      // 13 déc. 2026 : seuils resserrés (rythme : scripts/planning.py)
      var wk = [0, 6].indexOf(new Date().getUTCDay()) >= 0, lim = wk ? 4 : 2;
      var st = age <= lim ? "ok" : age <= 6 ? "old" : "ko";
      var ageTxt = age < 1 / 60 ? "à l'instant" : age < 1 ? "il y a " + Math.round(age * 60) + " min" : age < 48 ? "il y a " + Math.floor(age) + " h " + String(Math.floor((age % 1) * 60)).padStart(2, "0") : "il y a " + Math.round(age / 24) + " j";
      meta = "robot : " + ageTxt;
      var cnt = srcTally(), dg = AUTO.diag || {}, sa = Object.keys(AUTO.src_alert || {});
      var gd = new Date(gen), hm = gd.toLocaleTimeString("fr-FR", { timeZone: "Africa/Kinshasa", hour: "2-digit", minute: "2-digit" }), dd = gd.toLocaleDateString("fr-FR", { timeZone: "Africa/Kinshasa", weekday: "short", day: "numeric", month: "short" });
      var lab = function (id) { var s0 = (AUTO.sources || []).filter(function (x) { return x.id === id; })[0]; return s0 ? s0.label : id; };
      h += '<div class="rbhero rb-' + st + '"><div class="rbmain"><span class="rbl">Dernier passage du robot</span><b class="rbt">' + esc(hm) + '</b><span class="rbd">' + esc(dd) + " · heure de Kinshasa · " + esc(ageTxt) + "</span></div>" +
        '<div class="rbside">' + badge(st, st === "ok" ? "robot actif" : st === "old" ? "robot en retard" : "robot arrêté ?") +
        "<span>Rythme normal : juste après chaque publication, toutes les 15 min en journée, 30 min la nuit, 1 h le week-end et les jours fériés. Alerte si plus de " + lim + " h sans passage.</span>" +
        (dg.seconde_chance ? "<span>Dernière seconde chance : " + esc(dg.seconde_chance) + "</span>" : "") +
        "<span>" + (sa.length ? "Pannes durables (alerte envoyée) : " + sa.map(function (k) { return esc(lab(k)); }).join(" ; ") : "Aucune panne durable en ce moment.") + "</span></div></div>";
      h += '<div id="r2box" class="r2box">' + r2Html() + "</div>"; /* 13 déc. 2026 : robot 2 (réparateur) */
      setTimeout(loadR2, 0);
      h += '<div class="pad">' + badge(st, st === "ok" ? "robot actif" : st === "old" ? "robot en retard" : "robot arrêté?") + " &nbsp;" + cnt.tot + " sources : " + tallyTxt(cnt) + (cnt.nf ? " · " + cnt.nf + " non disponibles gratuitement" : "") + "</div>" +
        '<p class="note" style="margin:0 12px 8px">« À jour » = la dernière valeur correspond au rythme de publication de la source. « En retard » = une publication attendue n\'a pas encore été relevée. « Périmé » = source arrêtée ou figée depuis longtemps : le chiffre est affiché avec sa date, à ne pas utiliser comme une donnée récente.</p>';
      if (st === "ko") h += '<p class="warn" style="margin:0 12px 8px">Le robot n\'a pas écrit de données depuis plus de 6 h : les chiffres automatiques ci-dessus peuvent être périmés. Vérifiez l\'onglet Actions du dépôt.</p>';
      h += '<details class="srcs"><summary>Détail des ' + AUTO.sources.length + ' sources</summary><ul class="src-list">' + AUTO.sources.map(function (s) {
        var q = srcState(s); return "<li><span>" + (/^https?:/.test(s.url || "") ? '<a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.label) + "</a>" : esc(s.label)) + (s.ok ? "" : ' <small title="' + esc(s.err) + '">· ' + esc((s.err || "").slice(0, 40)) + "</small>") + (s.r2 ? ' <small class="r2tag" title="relance ciblée du robot 2 le ' + esc(String(s.r2).replace("T", " ")) + ' UTC">réparé par le robot 2</small>' : "") + "</span><span>" + (s.asof ? srcDateTxt(s.asof) + " " : "") + badge(q) + "</span></li>";
      }).join("") + "</ul></details>";
    }
    syncMeetings();
    IND_STAT = { auto: 0, tot: 0 }; IND.forEach(function (row) { if (!row.k) return; IND_C.forEach(function (c) { var au = indAuto(row.k, c); if (au || row.v[c]) { IND_STAT.tot++; if (au) IND_STAT.auto++; } }); });
    var nAuto = MACRO.filter(function (m) { var r = policyRate(m); return r && r.auto; }).length, CA = (AUTO && AUTO.consensus_auto) || [], caD = CA.map(function (c) { return c.d; }).sort().pop() || null;
    var mAuto = MEETINGS.filter(function (x) { return x.auto && Date.parse(x.d) >= Date.now() - 864e5; }), cbF = AUTO && AUTO.cbprob && AUTO.cbprob.fetched;
    var AU = [["Banques centrales (taux, inflation)", nAuto + " banques sur 8 en automatique", "BRI, banques centrales, OCDE, Eurostat, BLS", AUTO && AUTO.generated ? AUTO.generated.slice(0, 10) : null, nAuto === 8],
      ["Tableau des indicateurs macro", IND_STAT.tot ? IND_STAT.auto + " cases sur " + IND_STAT.tot + " automatiques" + (IND_STAT.auto < IND_STAT.tot ? " (les autres restent vides : pas de source gratuite récente)" : "") : "–", "calendrier économique, sources officielles, OCDE", AUTO && AUTO.calendar ? String(AUTO.calendar.fetched).slice(0, 10) : null, true],
      ["Calendrier des réunions", mAuto.length + " réunions à venir relevées", "Central Bank Watch, calendrier officiel de la Fed", cbF ? String(cbF).slice(0, 10) : null, mAuto.length > 0],
      ["Consensus des banques", CA.length + " prévisions relevées dans la presse", "titres de presse lus par le robot", caD, CA.length > 0]];
    h += '<div class="tbl"><table><thead><tr><th>Anciennes saisies, désormais automatiques</th><th>Source</th><th class="r">Dernier relevé</th><th>État</th></tr></thead><tbody>' + AU.map(function (m) {
      var q = !m[3] ? "ko" : ageDays(m[3]) <= 3 && m[4] ? "ok" : ageDays(m[3]) <= 14 ? "old" : "ko";
      return "<tr><td>" + m[0] + "<br><small>" + esc(m[1]) + "</small></td><td><small>" + m[2] + '</small></td><td class="r num">' + (m[3] ? shortD(m[3]) : "–") + "</td><td>" + badge(q, q === "ok" ? "automatique" : q === "old" ? "à surveiller" : "en panne") + "</td></tr>";
    }).join("") + '</tbody></table></div><p class="note" style="display:none">Ces blocs ne viennent pas du robot (probabilités CME FedWatch, prévisions des économistes, agenda détaillé : pas de source gratuite automatisable). Au-delà de 14 jours ils sont marqués périmés : ne tradez pas dessus sans vérifier. Les petits ✓ / ⚠ du tableau des banques centrales comparent la saisie manuelle au chiffre automatique.</p>';
    $("robotBody").innerHTML = h; $("robotMeta").textContent = meta;
  }
  /* 13 déc. 2026 : robot 2 (réparateur), journal publié dans data/robot2.json par .github/workflows/robot-2.yml */
  var R2J = null, R2_AT = 0;
  var R2_CAUSE = { passagere: "panne passagère du site", refus: "le site refuse les serveurs de GitHub", adresse: "adresse changée ou flux vide",
    programme: "présentation du site changée ou erreur du programme", cle: "clé ou secret à fournir par vous", licence: "source payante ou protégée",
    chiffre: "chiffre douteux", publication: "publication du robot 1" };
  function loadR2() {
    if (R2_AT === 1 || (R2_AT && Date.now() - R2_AT < 5 * 6e4)) return; R2_AT = 1;
    var p = Promise.reject(new Error("start")), t = Math.floor(Date.now() / 3e5);
    (typeof AUTO_URLS !== "undefined" ? AUTO_URLS : ["data/macro.json"]).forEach(function (u) { p = p.catch(function () { return fetch(u.replace("macro.json", "robot2.json") + "?t=" + t, { cache: "no-store" }).then(function (r) { if (!r.ok) throw new Error("http " + r.status); return r.json(); }); }); });
    p.then(function (j) { R2J = j; }).catch(function () { /* pas encore de contrôle publié */ }).then(function () { R2_AT = Date.now(); var b = $("r2box"); if (b) b.innerHTML = r2Html(); });
  }
  function r2Ago(s) { var t = Date.parse(s); if (isNaN(t)) return "–"; var m = Math.max(0, (Date.now() - t) / 6e4); return m < 1 ? "à l'instant" : m < 60 ? "il y a " + Math.round(m) + " min" : m < 2880 ? "il y a " + Math.floor(m / 60) + " h " + String(Math.round(m % 60)).padStart(2, "0") : "il y a " + Math.round(m / 1440) + " j"; }
  function r2Html() {
    var J = R2J;
    var head = '<div class="r2head"><h3>Robot 2 · le réparateur</h3><span class="r2when">' + (J ? "dernier contrôle " + r2Ago(J.generated) : R2_AT === 1 ? "lecture…" : "pas encore de contrôle publié") + "</span></div>";
    var intro = '<p class="r2intro">Il passe dès qu\'une source tombe en panne, qu\'un chiffre paraît douteux ou qu\'une publication vient de sortir, et au moins toutes les 2 h : il classe chaque panne, relance seulement le bloc concerné et cherche une nouvelle adresse quand un flux a changé. Quand un chiffre paraît faux (saut anormal, date impossible), il le vérifie auprès d’une 2e source (BCE, Binance, Coinbase, FRED) : faux → il le retire du site ; vrai → il le garde ; pas de 2e source → « à vérifier ». Il n’invente jamais un chiffre. Si une panne dure, il vous alerte sur le téléphone.</p>';
    if (!J) return head + intro;
    var L = J.last || {}, P = J.problems || [], day = Date.now() - 864e5, JR = (J.journal || []).slice().reverse();
    var fixedDay = JR.filter(function (e) { return (e.res === "réparé" || e.res === "corrigé") && Date.parse(e.at) >= day; }).length;
    var nUser = P.filter(function (p) { return p.cause === "cle" || p.cause === "licence"; }).length, nWait = P.length - nUser;
    var k = function (v, l, cls) { return '<div class="r2k"><b class="num ' + (cls || "") + '">' + v + "</b><span>" + l + "</span></div>"; };
    var kp = '<div class="r2kpis">' + k(L.checked || 0, "sources contrôlées") + k(fixedDay, "réparations en 24 h", fixedDay ? "up" : "") + k(nWait, "pannes en cours", nWait ? "down" : "") +
      k(nUser, "à configurer ou fermées") + k((J.ecarts || []).length, "chiffres faux retirés (10 j)", (J.ecarts || []).length ? "up" : "") + "</div>";
    var rb = J.robot1_age != null ? '<p class="r2line">Robot 1 : dernier passage publié ' + (J.robot1_age < 1 ? "à l’instant" : "il y a " + J.robot1_age + " min") + " (au moment du contrôle)" + (L.rerun && L.rerun.length ? " · blocs relancés : " + L.rerun.map(esc).join(", ") : "") + "</p>" : "";
    var ord = function (p) { return p.cause === "cle" || p.cause === "licence" ? 1 : 0; };
    var pr = P.length ? '<h4 class="r2h4">pannes suivies</h4><div class="tbl"><table class="gxt r2t"><thead><tr><th>Source</th><th>Cause</th><th>Problème</th><th class="r">Vue depuis</th></tr></thead><tbody>' +
      P.slice().sort(function (a, b) { return ord(a) - ord(b) || (b.n || 0) - (a.n || 0); }).map(function (p) {
        return "<tr><td>" + esc(p.l || p.id) +
          '</td><td><span class="r2c r2c-' + esc(p.cause) + '">' + esc(R2_CAUSE[p.cause] || p.cause) + "</span></td><td><small>" + esc(p.pb || "") + '</small></td><td class="r num">' + (p.n || 1) + " contrôle" + ((p.n || 1) > 1 ? "s" : "") + "</td></tr>"; }).join("") + "</tbody></table></div>" : '<p class="r2line">Aucune panne en cours.</p>';
    var dn = function (e) { var x = AUTO && AUTO.daily && AUTO.daily[e.k]; return (x && x.n) || e.k; };
    var ec = (J.ecarts || []).length ? '<h4 class="r2h4">chiffres faux retirés du site</h4><ul class="r2list">' + J.ecarts.slice().reverse().map(function (e) {
      return "<li><b>" + esc(dn(e)) + "</b> " + esc(String(e.d).replace("T", " ")) + ' : <span class="num">' + esc(String(e.v)) + "</span> <small>· " + esc(e.why || "") + " · " + r2Ago(e.at) + "</small></li>"; }).join("") + "</ul>" : "";
    var cn = Object.keys(J.carnet || {}), ca = cn.length ? '<h4 class="r2h4">carnet des nouvelles adresses</h4><ul class="r2list">' + cn.map(function (id) { var c = J.carnet[id] || {}; return "<li><b>" + esc(id) + "</b> → <small>" + esc(String(c.url || "").slice(0, 90)) + " · " + esc(c.test || "") + " · trouvée " + r2Ago(c.at) + "</small></li>"; }).join("") + "</ul>" : "";
    var jr = JR.length ? '<h4 class="r2h4">journal</h4><div class="tbl"><table class="gxt r2t"><thead><tr><th>Quand</th><th>Source</th><th>Problème</th><th>Action du robot 2</th><th>Résultat</th></tr></thead><tbody>' + JR.slice(0, 15).map(function (e) {
        var cl = /^(réparé|adresse|corrigé|confirmé)$/.test(e.res) ? "ok" : e.res === "suivi" ? "nf" : "old";
        return '<tr><td class="num">' + esc(new Date(Date.parse(e.at)).toLocaleString("fr-FR", { timeZone: "Africa/Kinshasa", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })) + "</td><td>" + esc(e.l || e.id) + "</td><td><small>" + esc(e.pb || "") + "</small></td><td><small>" + esc(e.act || "") + "</small></td><td>" + badge(cl, esc(e.res)) + "</td></tr>"; }).join("") + "</tbody></table></div>" : "";
    return head + kp + rb + intro + pr + ec + ca + jr;
  }


  /* ---------- Mini-graphiques maison (CNBC : historique quotidien + cotation en direct) ----------
     Remplacent les mini-widgets TradingView : VIX, S&P 500, MOVE, US 10 ans… y sont refusés (« symbole uniquement disponible sur TradingView »). */
  var MINIS = [
    { t: "VIX", s: ".VIX", d: 2, u: "" }, { t: "S&P 500", s: ".SPX", d: 0, u: "" }, { t: "MOVE (volatilité obligataire)", s: ".MOVE", d: 1, u: "" },
    { t: "Or spot", s: "XAU=", d: 2, u: " $" }, { t: "AUD/JPY (appétit pour le risque)", s: "AUDJPY=", d: 3, u: "" }, { t: "US 10 ans", s: "US10Y", d: 3, u: " %" }
  ];
  var RATE_MINIS = [{ t: "US 2 ans", s: "US2Y", d: 3, u: " %" }, { t: "Allemagne 2 ans", s: "DE2Y-DE", d: 3, u: " %" }, { t: "US 10 ans", s: "US10Y", d: 3, u: " %" }, { t: "Allemagne 10 ans", s: "DE10Y-DE", d: 3, u: " %" }];
  var CHARTS = {}, MINI_BOXES = [];
  /* clôtures quotidiennes du robot pour les mini-graphiques, quand le relais ne donne pas l'historique */
  function miniDaily(sym) {
    var k = { ".VIX": "vix", ".SPX": "es", "XAU=": "gold", "US10Y": "us10", ".DXY": "dxy", "EUR=": "eur", ".NDX": "nq" }[sym], D = AUTO && AUTO.daily;
    if (k && D && D[k] && D[k].c) return D[k].c.map(function (p) { return [p[0], p[1]]; });
    if (sym === "AUDJPY=" && typeof corrSeries === "function") { var m = corrSeries().audjpy; if (m) return Object.keys(m).sort().map(function (d) { return [d, m[d]]; }); }
    var mv = AUTO && AUTO.move; if (sym === ".MOVE" && mv && (mv.hist || mv.h)) return (mv.hist || mv.h).map(function (p) { return [p[0], p[1]]; });
    return [];
  }
  function cnbcHist(sym) {
    var c = CHARTS[sym]; if (c && (c.p || Date.now() - c.at < 15 * 6e4)) return c.p || Promise.resolve(c.rows);
    var ctl = typeof AbortController === "function" ? new AbortController() : null, tm = setTimeout(function () { if (ctl) ctl.abort(); }, 12000);
    /* 2 déc. 2026 : CNBC refuse les navigateurs (CORS) ; l'historique vient du relais du terminal (Yahoo, clôtures quotidiennes sur 1 an) */
    var p = fetch("https://macro-agent.philippembulu1.workers.dev/i?r=1y&s=" + encodeURIComponent(sym), ctl ? { signal: ctl.signal, cache: "no-store" } : { cache: "no-store" })
      .then(function (r) { clearTimeout(tm); if (!r.ok) throw new Error("http " + r.status); return r.json(); })
      .then(function (j) {
        var I = j && j.r === "1y" && j.q && j.q[sym], rows = I && I.t ? I.t.map(function (t, i) { return [new Date(t * 1e3).toISOString().slice(0, 10), I.c[i]]; }).filter(function (x) { return typeof x[1] === "number"; }) : [];
        if (rows.length < 10) rows = miniDaily(sym); /* secours : clôtures quotidiennes déjà relevées par le robot */
        if (rows.length < 10) throw new Error("historique vide");
        CHARTS[sym] = { rows: rows, at: Date.now() }; return rows;
      });
    CHARTS[sym] = { p: p, at: Date.now() };
    p.catch(function () { var r = miniDaily(sym); CHARTS[sym] = { rows: r.length >= 10 ? r : null, at: Date.now() }; });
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
      box.innerHTML = '<div class="mh"></div><svg class="mchart" role="img" aria-label="' + esc(m.t) + ' sur 3 mois"></svg><div class="mfb"></div><div class="msrc">3 mois · Yahoo via le relais (différé)</div>';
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
    ["AM", "Ce matin (résumé)", "matin"], ["DRV", "Moteurs du marché", "moteurs"], ["REG", "Régime macro", "regime"], ["SCN", "Scénarios or et dollar", "scenarios"], ["FSTR", "Force des devises multi-horizons", "fstr"], ["FLUX", "Flux de l'or", "flux"], ["MULTI", "Moniteur multi-actifs", "multi"], ["CRV", "Courbe des taux : pentes", "courbe"], ["DOTS", "Projections de la Fed (dot plot)", "dotplot"], ["BCEP", "Projections BCE zone euro", "bceproj"], ["CYC", "Cycle économique", "cycle"],
    ["OR", "Or XAU/USD", "or"], ["GOLD", "Tableau de bord or (6 piliers)", "scorecard"], ["FX", "Paires", "paires"], ["FORCE", "Force des devises", "force"],
    ["CB", "Banques centrales", "banques"], ["ECO", "Indicateurs macro", "indicateurs"], ["CAL", "Calendrier économique", "calendrier"],
    ["AG", "Prochaines réunions", "agenda"], ["DESK", "Indicateurs des desks", "desk"], ["TX", "Taux, VIX, dollar", "taux"], ["DIFF", "Écarts de taux", "ecarts"],
    ["COT", "Positions COT", "cot"], ["SEAS", "Saisonnalité 20 ans", "saison"], ["HEAT", "Carte thermique", "heat"], ["CORR", "Corrélations", "correl"],
    ["VOL", "Volatilité", "vola"], ["CONS", "Consensus des banques", "consensus"], ["COM", "Comités", "comite"],
    ["FED", "Probabilités de taux", "probas"], ["SENT", "Sentiment des particuliers", "sentiment"],
    ["LIVE", "Marchés en direct", "marches"], ["NEWS", "Communiqués", "actus"], ["VID", "Vidéos d'analyse", "videos"],
    ["TAYL", "Règle de Taylor", "taylor"], ["VOLC", "Volatilité de l'or", "orvol"], ["WIRA", "Réserves des banques centrales", "reserves"], ["DATA", "Fraîcheur des données", "robot"], ["NOTE", "Notes rapides", "notes"]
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
    svgUp(svg, [{ main: true, label: id, color: "#f2b01e", width: 2, fill: "rgba(242,176,30,.08)", pts: h }], { h: 160, dec: dec, tags: true });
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
  /* ---------- Tableaux du guide (zone euro, étapes 3.4 / 3.5 / 3.7) : une ligne = un indicateur, fiche au clic, copie ---------- */
  var GT = {};
  function tvEU(cc, rx) {
    /* séries du calendrier (pays|titre) : dernier chiffre réel, sinon le « précédent » de la prochaine publication */
    var T = (AUTO && AUTO.eu_guide && AUTO.eu_guide.tv) || {}, all = [];
    Object.keys(T).forEach(function (k) { var p = k.split("|"); if (p[0] === cc && rx.test(p.slice(1).join("|"))) T[k].forEach(function (e) { all.push({ d: e.d, a: e.a !== null && e.a !== undefined && Date.parse(e.d) > Date.now() + 36e5 ? null : e.a, f: e.f, p: e.p, sc: e.sc, t: p.slice(1).join("|") }); }); /* chiffre daté dans le futur = pas encore publié */ });
    if (!all.length) return null;
    all.sort(function (a, b) { return a.d < b.d ? -1 : 1; });
    var done = all.filter(function (e) { return e.a !== null && e.a !== undefined; }), hist = [];
    done.forEach(function (e) { var m = String(e.d).slice(0, 10); if (!hist.length || hist[hist.length - 1][0] !== m) hist.push([m, e.a]); else hist[hist.length - 1][1] = e.a; });
    var nx = all.filter(function (e) { return (e.a === null || e.a === undefined) && Date.parse(e.d) > Date.now() - 864e5; })[0];
    if (done.length) { var l = done[done.length - 1]; return { v: l.a, prev: l.p, f: l.f, sc: l.sc, d: String(l.d).slice(0, 10), t: l.t, hist: hist, next: nx }; }
    if (nx && nx.p !== null && nx.p !== undefined) return { v: nx.p, prev: null, f: null, sc: nx.sc, d: null, t: nx.t, hist: hist, next: nx, fromPrev: true };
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
            "<td>" + (o && o.d ? shortD(o.d) + " " + (a <= (/trimestriel/.test(o.src || "") ? 140 : 45) ? badge("ok") : badge("old", "ancien")) /* trimestriel : le dernier trimestre publié reste à jour environ 4 mois */ : o && o.fromPrev ? "<small>dernier publié</small>" : "–") + "</td><td><small>" + (o ? (o.read || "") + (o.next ? (o.read ? " · " : "") + "prochain : " + new Date(o.next.d).toLocaleString("fr-FR", { timeZone: KIN, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) + (o.next.f !== null && o.next.f !== undefined ? ", prévu " + fmt(o.next.f, o.dec) : "") : "") : r.id === "sentix" ? 'Pas de source gratuite automatisable. <a href="https://www.sentix.de/index.php/en/" target="_blank" rel="noopener">sentix.de</a>' : "Source pas encore relevée par le robot.") + "</small></td></tr>";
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
  /* 21 déc. 2026 : taux décidé, lu dans le calendrier dès l'annonce (zone euro : taux de dépôt) */
  function calRate(c) {
    var b = null, now = Date.now(), put = function (d, v) { var t = Date.parse(d); if (v === null || v === undefined || isNaN(v) || !(t <= now) || t < now - 20 * 864e5) return; if (!b || t > b.t) b = { t: t, d: new Date(t).toISOString().slice(0, 10), v: v }; };
    if (c === "EUR") { (((AUTO && AUTO.eu_guide && AUTO.eu_guide.tv) || {})["EU|Deposit Facility Rate"] || []).forEach(function (e) { put(e.d, e.a); }); return b; }
    var C = typeof CAL === "function" ? CAL() : null; if (!C || !C.events || typeof tvCb !== "function") return null;
    C.events.forEach(function (e) { if (e.c === c && e.a && (tvCb(e) || /^(Fed )?Interest Rate( Decision)?$/.test(e.t))) put(e.d, numOf(e.a)); });
    return b;
  }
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
    /* le calendrier d'abord (vraie date de la décision : la presse datait celle de la BCE du 21 déc. au lieu du 17), la presse ensuite ;
       garde-fous : palier de 0,25 point, un point au plus, décision plus récente que le dernier changement connu */
    var cr = null; try { cr = calRate(m.c); } catch (x) { /* calendrier pas encore lu */ }
    if (a && cr && cr.d > String(a.since || a.d).slice(0, 10)) { var crD = cr.v - a.v; if (Math.abs(crD) > 0.001 && Math.abs(crD) <= 1.0001 && Math.abs(crD / 0.25 - Math.round(crD / 0.25)) < 0.01) a = { v: cr.v, d: cr.d, s: "décision du " + shortD(cr.d) + " (calendrier économique)", since: cr.d, prev: a.v, recent: true }; }
    /* Décision annoncée dans la presse après la dernière donnée officielle (la BRI a environ une semaine de retard) */
    var nw = AUTO && AUTO.cb_news && AUTO.cb_news[m.c];
    /* 19 déc. 2026 : comparée à la date du DERNIER CHANGEMENT (la série de la BCE reste à l'ancien taux jusqu'à l'entrée en vigueur,
       quelques jours après la décision : le 2,75 % du 17 déc. n'apparaissait pas) */
    var nwD = nw ? nw.v - (m.c === "USD" ? a.v - 0.125 : a.v) : 0, nwStep = Math.abs(nwD / 0.25 - Math.round(nwD / 0.25)) < 0.01 && Math.abs(nwD) <= 1.0001, nwDir = !nw || nw.act === "maintien" || (nw.act === "hausse" ? nwD > 0 : nwD < 0);
    /* garde-fous : un changement de taux se fait par paliers de 0,25 point, d'un point au plus, et dans le sens annoncé */
    if (a && nw && nwStep && nwDir && nw.d > String(a.since || a.d).slice(0, 10) && Math.abs(nwD) > 0.001) a = { v: nw.v, d: nw.d, s: "décision du " + shortD(nw.d) + " annoncée dans la presse (" + nw.cb + ")", since: nw.d, prev: a.v, recent: true };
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
