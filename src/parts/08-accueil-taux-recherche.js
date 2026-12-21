  /* ---------- Tableau de bord (refait le 7 déc. 2026, charte docs/DESIGN.md) ---------- */
  var DASH = [
    { id: "top3", t: "Les 3 drivers du moment", f: top3Html, w: 1 },
    { id: "brief", t: "Briefing du jour", f: briefHtml, w: 1 },
    { id: "recap", t: "Récap des sessions", f: rcHtml, w: 1 },
    { id: "next", t: "Prochaines annonces", f: nextHtml },
    { id: "cours", t: "Cours en direct", f: coursHtml, w: 1 },
    { id: "drivers", t: "Drivers et biais par marché", f: function () { return drvHtml(true); }, w: 1 },
    { id: "conf", t: "Confluences", f: confHtml, w: 1 },
    { id: "ta", t: "Analyse technique", f: taHtml, w: 1 },
    { id: "force", t: "Force des devises", f: forceHtml },
    { id: "cot", t: "COT : positions des fonds", f: cotHtml, w: 1 },
    { id: "rel", t: "Dernières publications", f: relHtml },
    { id: "dmx", t: "Particuliers : positions et prix moyens", f: dmxHtml },
    { id: "corr", t: "Corrélations", f: corrHtml, w: 1 },
    { id: "risque", t: "Sentiment de risque", f: riskHtml },
    { id: "banques", t: "Banques centrales : prochaines réunions", f: banksHtml },
    { id: "geo", t: "Géopolitique", f: geoHtml },
    { id: "g8", t: "Comparateur macro des 8 économies", f: g8Html, w: 1 },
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
  /* rubrique à ouvrir et phrase de lecture de chaque bloc */
  var DK_META = {
    top3: ["drivers", "Le marché suit 2 ou 3 choses à la fois : les voici, avec leur poids."],
    brief: ["matin", "L'essentiel du jour avant d'ouvrir un graphique."], recap: ["direct", "Ce qui s'est passé à Tokyo, Londres et New York."],
    next: ["calendrier", "Annonces à venir, à l'heure de Kinshasa."], cours: ["direct", "Cours relevés en continu ; chaque cours garde son heure."],
    drivers: ["drivers", "Ce qui pousse chaque marché et le biais qui en sort."], conf: ["conf", "Les signaux qui vont dans le même sens."],
    ta: ["analyse", "Graphique et indicateurs techniques."], force: ["drivers", "Les devises qui montent ou baissent le plus."],
    cot: ["cot", "Positions des grands fonds (CFTC, chaque vendredi)."], rel: ["calendrier", "Derniers chiffres publiés et surprise par rapport au consensus."],
    dmx: ["dmx", "Ce que font les particuliers : à lire à contre-courant aux extrêmes."], corr: ["correl", "Les marchés qui bougent ensemble."],
    risque: ["direct", "Appétit ou peur du risque sur les marchés."], banques: ["banques", "Prochaines décisions de taux."],
    geo: ["geo", "Tensions qui peuvent faire bouger l'or et les devises."], g8: ["macro", "Inflation, sous-jacente, taux, croissance, chômage, dette et PMI des 8 économies, comparés sur 1, 5 ou 10 ans."], flash: ["actus", "Dernières nouvelles des marchés."],
    tv: ["direct", "Chaîne d'information en direct."], alertes: ["alertes", "Vos alertes de prix, d'annonces et de biais."]
  };
  var DK_DEF = ["top3", "brief", "next", "cours", "drivers", "flash", "banques", "risque", "alertes"];
  var dashCfg = null;
  try { dashCfg = JSON.parse(localStorage.getItem("mf-dash2") || "null"); } catch (e) { dashCfg = null; }
  function dashOrder() {
    var ids = DASH.filter(function (b) { return !b.nodash; }).map(function (b) { return b.id; });
    ids = DK_DEF.filter(function (i) { return ids.indexOf(i) >= 0; }).concat(ids.filter(function (i) { return DK_DEF.indexOf(i) < 0; }));
    var cfg = dashCfg && Array.isArray(dashCfg.order) ? dashCfg.order.filter(function (i) { return ids.indexOf(i) >= 0; }) : [];
    ids.forEach(function (i) { if (cfg.indexOf(i) < 0) { if (i === "top3") cfg.unshift(i); else cfg.push(i); } }); /* 11 déc. 2026 : le nouveau bloc des 3 drivers arrive en tête */
    return cfg;
  }
  function dashHidden(id) { return dashCfg && dashCfg.hide ? dashCfg.hide.indexOf(id) >= 0 : DK_DEF.indexOf(id) < 0; }
  function dkCfg() {
    if (!dashCfg) { var o = dashOrder(); dashCfg = { order: o, hide: o.filter(function (i) { return DK_DEF.indexOf(i) < 0; }), fold: [] }; }
    dashCfg.hide = dashCfg.hide || []; dashCfg.fold = dashCfg.fold || []; return dashCfg;
  }
  function dkFolded(id) { return !!(dashCfg && dashCfg.fold && dashCfg.fold.indexOf(id) >= 0); }
  function saveDash() { try { localStorage.setItem("mf-dash2", JSON.stringify(dashCfg)); } catch (e) { /* stockage indisponible */ } }
  var dashEdit = false;
  /* 11 déc. 2026 : les 3 drivers du moment (moteur de drivers du robot, calcul maison) ; poids = part du score de chacun dans les trois */
  function top3Html() {
    var E = AUTO && AUTO.drv_engine, T = (E && E.themes || []).slice().sort(function (a, b) { return (b.score || 0) - (a.score || 0); }).slice(0, 3);
    if (!T.length) return '<p class="hint">Drivers : Donnée non disponible (le moteur du robot n’a rien publié).</p>';
    var tot = T.reduce(function (a, t) { return a + (t.score || 0); }, 0) || 1, at = E.last_change || E.asof;
    return '<div class="t3">' + T.map(function (t, i) {
      var w = Math.round((t.score || 0) / tot * 100), cl = t.dir > 0 ? "up" : t.dir < 0 ? "down" : "";
      return '<div class="t3r"><div class="t3h"><span class="t3n num">' + (i + 1) + '</span><b>' + esc(t.n) + '</b><span class="t3w num">' + w + ' %</span></div><div class="t3bar"><i style="width:' + w + '%"></i></div>' +
        '<p><span class="' + cl + '">' + esc(t.dirt || "") + "</span> · " + esc(t.status || "") + " · confiance " + (t.conf != null ? t.conf + " %" : "Donnée non disponible") + "</p>" +
        '<p class="hint">' + esc(t.why || "") + "</p></div>";
    }).join("") + '</div><p class="hint">Calcul maison à partir des cours, des taux, du calendrier et des nouvelles relevés par le robot ; dernière mise à jour ' + (at ? esc(new Date(at).toLocaleString("fr-FR", { timeZone: "Africa/Kinshasa", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })) + " (Kinshasa)" : "inconnue") + ". Poids = part de chaque driver dans le score des trois.</p>";
  }
  function renderDashBlock(id) {
    var b = DASH.filter(function (x) { return x.id === id; })[0]; if (!b) return;
    var anim = typeof UACT !== "undefined" && Date.now() - UACT < 900;
    Array.prototype.forEach.call(document.querySelectorAll('.dblk[data-blk="' + id + '"] .dbody'), function (el) { if (el.closest(".branch") && !el.closest(".branch.on")) return; if (el.closest(".dk-b.fold")) return; if (id === "ta" && taView === "tv" && !taForce && el.querySelector(".tatvbox[data-m]")) return; if (document.activeElement && /TEXTAREA|INPUT/.test(document.activeElement.tagName) && el.contains(document.activeElement)) return; /* ne pas effacer une saisie en cours */ var y = window.scrollY; try { el.innerHTML = b.f(); } catch (e) { el.innerHTML = '<p class="hint">Bloc indisponible pour le moment.</p>'; } if (anim) { el.classList.remove("swap"); void el.offsetWidth; el.classList.add("swap"); } if (Math.abs(window.scrollY - y) > 2) window.scrollTo(0, y); });
  }
  /* chiffres clés : cours en direct (CNBC) si récent, sinon dernière clôture relevée par le robot, toujours avec sa date */
  var DK_PULSE = [["XAU=", "Or", "gold", 2, " $", "or"], [".DXY", "Dollar (DXY)", "dxy", 2, "", "drivers"], ["EUR=", "EUR/USD", "eur", 4, "", "drivers"], ["US10Y", "US 10 ans", "us10", 3, " %", "taux"], [".VIX", "VIX", "vix", 2, "", "direct"]];
  function dkQ(p) {
    var q = typeof LIVE !== "undefined" && LIVE && LIVE.q[p[0]], D = AUTO && AUTO.daily && AUTO.daily[p[2]] && AUTO.daily[p[2]].c;
    var sp = D ? D.slice(-40).map(function (r) { return r[1]; }) : [];
    if (q && q.v !== null && q.p !== null && q.p !== undefined && (liveFresh(q) || Math.abs(q.v - q.p) > 1e-12)) {
      if (sp.length) sp.push(q.v);
      return { v: q.v, ch: q.v - q.p, pc: (q.v / q.p - 1) * 100, live: liveFresh(q), t: q.t, sp: sp };
    }
    if (D && D.length > 1) { var a = D[D.length - 2][1], b = D[D.length - 1][1]; return { v: b, ch: b - a, pc: (b / a - 1) * 100, live: false, d: D[D.length - 1][0], sp: sp }; }
    if (q && q.v !== null) return { v: q.v, ch: null, pc: null, live: liveFresh(q), t: q.t, sp: [] };
    return null;
  }
  function dkSpark(sp, up) {
    if (sp.length < 3) return "";
    var lo = Math.min.apply(null, sp), hi = Math.max.apply(null, sp), r = hi - lo || 1, n = sp.length;
    var pts = sp.map(function (v, i) { return (i / (n - 1) * 100).toFixed(1) + "," + (26 - (v - lo) / r * 22).toFixed(1); }).join(" ");
    return '<svg class="dk-sp" viewBox="0 0 100 28" preserveAspectRatio="none" aria-hidden="true"><polyline points="' + pts + '" fill="none" stroke="' + (up ? "#3fbf86" : "#e5586c") + '" stroke-width="1.6" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>';
  }
  function dkPulse() {
    var h = DK_PULSE.map(function (p) {
      var x = dkQ(p);
      if (!x) return '<a class="dk-p" href="#/' + p[5] + '"><small>' + p[1] + '</small><b class="num">–</b><em>pas encore de donnée</em></a>';
      var rate = p[4] === " %", up = (x.ch || 0) >= 0;
      var chg = x.ch === null ? "" : rate ? (up ? "+" : "−") + fmt(Math.abs(x.ch * 100), 1) + " pb" : (up ? "+" : "−") + fmt(Math.abs(x.pc), 2) + " %";
      var when = x.live ? "direct · " + new Date(x.t).toLocaleTimeString("fr-FR", { timeZone: KIN, hour: "2-digit", minute: "2-digit" }) : x.d ? "clôture du " + shortD(x.d) : x.t ? "relevé du " + new Date(x.t).toLocaleDateString("fr-FR", { timeZone: KIN, day: "numeric", month: "short" }) : "";
      return '<a class="dk-p" href="#/' + p[5] + '"><small>' + (x.live ? '<i class="dk-live"></i>' : "") + p[1] + '</small><b class="num">' + fmtN(x.v, p[3]) + p[4] + '</b><span class="num ' + (x.ch === null ? "" : up ? "up" : "down") + '">' + chg + "</span>" + dkSpark(x.sp, up) + "<em>" + when + "</em></a>";
    }).join("");
    var L = typeof nextEvents === "function" ? nextEvents(6) : [], hi = L.filter(function (e) { return e.i === "High"; })[0] || L[0];
    if (hi) { var t = Date.parse(hi.d); h += '<a class="dk-p dk-pn" href="#/calendrier"><small>Prochaine annonce</small><b class="num" data-cd="' + t + '">' + cd(t - Date.now()) + "</b><span>" + esc(hi.c) + " · " + esc(hi.t) + "</span><em>" + new Date(t).toLocaleString("fr-FR", { timeZone: KIN, weekday: "short", hour: "2-digit", minute: "2-digit" }) + " à Kinshasa</em></a>"; }
    else h += '<a class="dk-p dk-pn" href="#/calendrier"><small>Prochaine annonce</small><b class="num">–</b><em>calendrier vide pour le moment</em></a>';
    return h;
  }
  function dkClock() {
    var now = new Date(), src = "";
    if (AUTO && AUTO.sources && typeof srcTally === "function") { var tl = srcTally(), bad = tl.old + tl.st + tl.ko; src = ' · <a href="#/donnees">' + tl.ok + " / " + tl.tot + " sources à jour" + (bad ? ", " + bad + " à surveiller" : "") + "</a>"; }
    return now.toLocaleDateString("fr-FR", { timeZone: KIN, weekday: "long", day: "numeric", month: "long" }) + ' · <span class="num">' + now.toLocaleTimeString("fr-FR", { timeZone: KIN, hour: "2-digit", minute: "2-digit" }) + "</span> à Kinshasa" + src;
  }
  function dkBlock(id) {
    var b = DASH.filter(function (x) { return x.id === id; })[0], m = DK_META[id] || ["", ""], fo = dkFolded(id), body = "";
    if (!fo) { try { body = b.f(); } catch (e) { body = '<p class="hint">Bloc indisponible pour le moment.</p>'; } }
    return '<section class="dblk dk-b' + (b.w ? " dw2" : "") + (fo ? " fold" : "") + '" data-blk="' + id + '"><header class="dk-bh"><button type="button" class="dk-fold" data-dkf="' + id + '" aria-expanded="' + !fo + '" aria-label="' + (fo ? "Déplier" : "Replier") + '">' + (fo ? "▸" : "▾") + '</button><div><h2>' + b.t + "</h2>" + (m[1] ? "<p>" + m[1] + "</p>" : "") + "</div>" + (m[0] ? '<a class="dk-go" href="#/' + m[0] + '">Ouvrir →</a>' : "") + '</header><div class="dbody">' + body + "</div></section>";
  }
  function dashHtml() {
    var ord = dashOrder();
    var edit = dashEdit ? '<div class="dk-edit"><div class="dk-edit-h"><div><h3>Composer mon tableau de bord</h3><p>Activez les blocs à afficher ; les flèches changent l\'ordre.</p></div><div class="dk-edit-a"><button type="button" class="btn" data-dreset="1">Revenir au choix par défaut</button><button type="button" class="btn dk-pri" data-dedit="0">Terminé</button></div></div><ul>' + ord.map(function (id, i) { var b = DASH.filter(function (x) { return x.id === id; })[0]; return '<li><label class="dk-sw"><input type="checkbox" data-dshow="' + id + '"' + (dashHidden(id) ? "" : " checked") + '><i></i><span>' + b.t + '</span></label><span class="dk-mv"><button type="button" data-dmv="' + id + ':-1"' + (i ? "" : " disabled") + ' aria-label="Monter">▲</button><button type="button" data-dmv="' + id + ':1"' + (i < ord.length - 1 ? "" : " disabled") + ' aria-label="Descendre">▼</button></span></li>'; }).join("") + "</ul></div>" : "";
    return '<div class="dk-head"><div><h1>Mon tableau de bord</h1><p id="dkclk">' + dkClock() + '</p></div><button type="button" class="btn' + (dashEdit ? " dk-pri" : "") + '" data-dedit="' + (dashEdit ? 0 : 1) + '">' + (dashEdit ? "Terminé" : "✎ Composer") + "</button></div>" + edit +
      '<div class="dk-pulse">' + dkPulse() + '</div><div id="dsess">' + sessHtml() + '</div><div class="dgrid dk-grid">' + ord.filter(function (id) { return !dashHidden(id); }).map(dkBlock).join("") + "</div>";
  }
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-dkf]"); if (!t) return;
    var c = dkCfg(), id = t.dataset.dkf, i = c.fold.indexOf(id); if (i >= 0) c.fold.splice(i, 1); else c.fold.push(id); saveDash();
    var s = t.closest(".dk-b"); if (s) s.outerHTML = dkBlock(id);
  });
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
    else if (t.dataset.dshow) { dkCfg(); var i = dashCfg.hide.indexOf(t.dataset.dshow); if (t.checked && i >= 0) dashCfg.hide.splice(i, 1); if (!t.checked && i < 0) dashCfg.hide.push(t.dataset.dshow); saveDash(); renderHub(); }
    else if (t.dataset.dmv) { var p = t.dataset.dmv.split(":"), o = dashOrder(), k = o.indexOf(p[0]), j = k + (+p[1]); if (j >= 0 && j < o.length) { o.splice(k, 1); o.splice(j, 0, p[0]); dkCfg().order = o; saveDash(); renderHub(); } }
    else if (t.dataset.dreset) { dashCfg = null; try { localStorage.removeItem("mf-dash2"); } catch (x) { } renderHub(); }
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
  setInterval(function () { if (document.hidden) return; renderDashBlock("cours"); var ds = $("dsess"); if (ds && !curBr) ds.innerHTML = sessHtml(); var dp = document.querySelector(".dk-pulse"); if (dp && !curBr) dp.innerHTML = dkPulse(); var dc = $("dkclk"); if (dc && !curBr) dc.innerHTML = dkClock(); }, 15000);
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
    var hz = typeof straitStats === "function" && straitStats("Strait of Hormuz"); if (hz) T.geo = ["Ormuz " + fmt(hz.a, 0) + " navires/j", hz.ch === null ? "" : '<span class="' + cls(hz.ch) + '">' + pct(hz.ch) + "</span> sur 7 j · FMI"];
    var v = fred("VIXCLS"), fg = AUTO && AUTO.fng; if (v) T.direct = ["VIX " + fmt(v.v, 1), fg ? "Peur et avidité : " + Math.round(fg.score) : ""];
    var cg = AUTO && AUTO.cot && AUTO.cot.XAU; if (cg) T.cot = ["Or : " + (cg.net >= 0 ? "+" : "−") + Math.abs(cg.net).toLocaleString("fr-FR"), "positions nettes des fonds · " + shortD(cg.date)];
    T.outils = ["Lots, pivots", "calculs instantanés"];
    try { var tR = taCalc("EURUSD", "D"); if (tR) { var tn = tR.v.length, trs = tR.rsi[tn - 1]; T.analyse = ["EUR/USD RSI " + (trs === null ? "–" : Math.round(trs)), (tR.ma50[tn - 1] !== null ? (tR.v[tn - 1] >= tR.ma50[tn - 1] ? "au-dessus" : "sous") + " de la MM50" : "moyennes mobiles") + " · 1 h à 1 sem."]; } } catch (e) { /* données absentes */ }
    var calE = (AUTO && AUTO.calendar && AUTO.calendar.events) || [], nT = calE.filter(function (e) { var d = new Date(e.d); return !isNaN(d) && kinDay(d) === kinDay() && e.i === "High"; }).length;
    var gS = dSeries("gold"); T.matin = [nT ? nT + " publication" + (nT > 1 ? "s" : "") + " forte" + (nT > 1 ? "s" : "") : "Pas de publication forte",  gS ? 'or hier <span class="' + cls(gS.last[1] - gS.prev[1]) + '">' + pct((gS.last[1] / gS.prev[1] - 1) * 100) + "</span> · résumé en un écran" : "résumé en un écran"];
    if (AUTO && AUTO.sources) { var tl = srcTally(); T.donnees = [tl.ok + " / " + tl.tot, "sources à jour" + (tl.old + tl.st + tl.ko ? " · " + (tl.old + tl.st + tl.ko) + " à surveiller" : "")]; }
    var ovH = ""; try { ovH = typeof tsOvHtml === "function" ? tsOvHtml() : ""; } catch (e) { ovH = ""; } /* 19 déc. 2026 : vue d'ensemble façon Trade Sider */
    hub.innerHTML = (ovH ? '<div class="ovwrap" style="grid-column:1/-1">' + ovH + "</div>" : "") + '<div class="dash dk" style="grid-column:1/-1">' + dashHtml() + '</div><div class="dk-rub" style="grid-column:1/-1"><div class="dk-rh"><h2>Toutes les rubriques</h2><p>Touchez une rubrique pour le détail, ou cherchez en haut (ex. zone euro, Ormuz, inflation).</p></div>' + SECT.map(function (s) {
      var L = s.p.filter(function (id) { return id; }).map(function (id) { return BR.filter(function (x) { return x.id === id; })[0]; }).filter(Boolean); if (!L.length) return "";
      return '<section class="dk-sec"><h3><i>' + s.ic + "</i>" + s.t + '</h3><div class="dk-tiles">' + L.map(function (b) { var x = T[b.id]; return '<a class="dk-t" href="#/' + b.id + '"><span class="dk-tn">' + b.t + "</span>" + (x ? '<b class="num">' + x[0] + "</b><small>" + x[1] + "</small>" : "<small>" + b.d + "</small>") + "</a>"; }).join("") + "</div></section>";
    }).join("") + "</div>";
    if (ovH && typeof tsOvDraw === "function") setTimeout(tsOvDraw, 30);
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
      return { k: k, close: e.close, label: mo ? (MOIS_EN3[mo[2]] || mo[2]) + " " + mo[1] : e.close, exp: med, up: up, dn: dn };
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
      var d = "", seg = [], last = null;
      s.pts.concat([[0, null]]).forEach(function (p) { if (p[1] === null || p[1] === undefined) { if (seg.length) d += kSmooth(seg); seg = []; return; } seg.push([sx(p[0]), sy(p[1])]); last = seg[seg.length - 1]; });
      if (d) h += '<path d="' + d + '" fill="none" stroke="' + s.c + '" stroke-width="' + (s.w || 1.8) + '"' + (s.dash ? ' stroke-dasharray="5 4" class="fd"' : ' pathLength="1" class="dr"') + ' stroke-linejoin="round" stroke-linecap="round"/>';
      if (d && last && !s.dash && !s.dots) h += '<circle class="cvpulse" cx="' + last[0].toFixed(1) + '" cy="' + last[1].toFixed(1) + '" r="2.6" fill="' + s.c + '"/><circle cx="' + last[0].toFixed(1) + '" cy="' + last[1].toFixed(1) + '" r="2.6" fill="' + s.c + '" stroke="#060607" stroke-width="1"/>';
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
      svgUp($(q[1] + "Svg"), [{ main: true, label: "Écart", color: "#c77dff", width: 2, pts: pts }], { h: 190, dec: 2, unit: " pt", tags: true });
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
    if (anTheme) { var seen_ = {}; a = [].concat(AUTO && AUTO.analyses || [], AUTO && AUTO.flash || [], AUTO && AUTO.news || []).filter(function (x) { var tx = (x.t || "") + " " + (x.x || ""); if (!x.t || seen_[x.l] || !anTheme.kw.test(tx) || (anTheme.cty && !anTheme.cty.test(tx))) return false; seen_[x.l] = 1; return true; }).sort(function (x, y) { return String(y.ts || y.d).localeCompare(String(x.ts || x.d)); }); }
    var L = a.filter(function (x) { return (anF === "all" || (anF === "usd" && x.usd) || (anF === "eur" && x.eur) || (anF === "bank" && x.bank)) && (!q || (x.t + " " + (x.bank || "") + " " + x.src).toLowerCase().indexOf(q) >= 0); });
    $("anList").innerHTML = L.length ? L.slice(0, 40).map(function (x) {
      var ok = /^https?:\/\//.test(x.l || "");
      return '<li><span class="d mono" style="font-size:11px;color:var(--muted)">' + (x.d ? shortD(x.d) : "–") + "</span><span>" + (ok ? '<a href="' + esc(x.l) + '" target="_blank" rel="noopener">' + esc(x.t) + "</a>" : esc(x.t)) + (x.x ? '<p class="fx">' + esc(x.x.length > 240 ? x.x.slice(0, 237).replace(/\s+\S*$/, "") + "…" : x.x) + "</p>" : "") +
        '<span class="tags"><span class="pill">' + esc(x.src) + "</span>" + (x.bank ? '<span class="pill t-bank">' + esc(x.bank) + "</span>" : "") + (x.usd ? '<span class="pill t-usd">USD</span>' : "") + (x.eur ? '<span class="pill t-eur">EUR</span>' : "") + (x.rate ? '<span class="pill">taux</span>' : "") + "</span></span></li>";
    }).join("") : '<li><span></span><span>' + (a.length || anTheme ? "Aucun article avec ce filtre." : "Pas encore d'articles du robot. Voir la branche « Données ».") + "</span></li>";
    if (anTheme) $("anList").innerHTML = '<li class="anTheme"><span></span><span>Analyses sur : <b>' + esc(anTheme.l) + "</b> (" + L.length + ' article' + (L.length > 1 ? "s" : "") + ') <button type="button" class="btn" data-anclear>Tout afficher</button></span></li>' + $("anList").innerHTML;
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
    robot: "fraîcheur données sources", heat: "carte thermique heatmap", correl: "corrélation", vola: "volatilité pips" };
  function norm(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""); }
  function searchAll(q) {
    var nq = norm(q).trim(), out = []; if (nq.length < 2) return out;
    var hit = function (txt) { return norm(txt).indexOf(nq) >= 0; };
    if (/zone ?euro|eurozone|^euro|bce|^eur/.test(nq)) {
      out.push({ k: "Banque", t: "BCE : taux, réunions, communiqués", e: "Branche Banques centrales", a: function () { openPanel("banques"); } });
      out.push({ k: "Taux", t: "Courbe des taux zone euro vs États-Unis", e: "Branche Taux & pricing", a: function () { openPanel("pricing"); } });
      out.push({ k: "Calendrier", t: "Publications de la zone euro (EUR)", e: "Calendrier filtré sur l'euro", a: function () { CAL_CUR.forEach(function (c) { calCur[c] = c === "EUR"; }); Array.prototype.forEach.call(document.querySelectorAll("#calCur input"), function (i) { i.checked = i.getAttribute("data-c") === "EUR"; }); renderCal(); openPanel("calendrier"); } });
      out.push({ k: "Analyses", t: "Analyses sur l'euro", e: "Notes de banques filtrées", a: function () { anF = "eur"; Array.prototype.forEach.call(document.querySelectorAll(".seg button[data-af]"), function (x) { x.setAttribute("aria-pressed", String(x.getAttribute("data-af") === "eur")); }); renderAnalyses(); openPanel("analyses"); } });
      out.push({ k: "Paire", t: "EUR/USD", e: "Graphique et variation", a: function () { state.sel = "EURUSD"; renderPairs(); drawPair(); openPanel("selPanel"); } });
    }
    BR.forEach(function (b) { if (hit(b.t + " " + b.d)) out.push({ k: "Branche", t: b.t, e: b.d, a: function () { goBranch(b.id); } }); });
    Object.keys(CUR_AL).forEach(function (c) { if (hit(c + " " + CUR_AL[c])) out.push({ k: "Devise", t: c + " : calendrier, banque, analyses", e: CUR_AL[c].split(" ").slice(0, 3).join(" "), a: function () { CAL_CUR.forEach(function (x) { calCur[x] = x === c; }); Array.prototype.forEach.call(document.querySelectorAll("#calCur input"), function (i) { i.checked = i.getAttribute("data-c") === c; }); renderCal(); openPanel("calendrier"); } }); });
    PAIRS.forEach(function (p) { if (hit(p.n) || hit(p.id)) out.push({ k: "Paire", t: p.n, e: "Graphique, force, volatilité", a: function () { state.sel = p.id; renderPairs(); drawPair(); openPanel("selPanel"); } }); });
    SHIPFR.forEach(function (s) { if (hit(s[1]) || hit(s[0])) { var full = WMAP && WMAP.pts ? Object.keys(WMAP.pts).filter(function (k) { return k.indexOf(s[0]) >= 0; })[0] : null; if (full) out.push({ k: "Détroit", t: s[1], e: "Sur le globe de Géopolitique", a: function () { GX.tab = "carte"; goBranch("geo"); setTimeout(function () { gxGo(full); }, 1500); } }); } });
    Object.keys(KW).forEach(function (id) { var el = $(id), h2 = el && el.querySelector("h2"); if (h2 && PANEL_BR[id] && hit(h2.textContent + " " + KW[id])) out.push({ k: "Outil", t: h2.textContent, e: "Branche " + (BR.filter(function (b) { return b.id === PANEL_BR[id]; })[0] || {}).t, a: function () { openPanel(id); } }); });
    /* 8 déc. 2026 : sigles et codes des indicateurs (NFCI, CPI, PCE, ISM, T10Y2Y…) → fiche détaillée et lignes de Mon biais */
    Object.keys(DET).forEach(function (id) { if (hit(id + " " + DET[id][0])) out.push({ k: "Indicateur", t: DET[id][0] + " (" + id + ")", e: "Fiche détaillée : valeur, historique, lecture", a: function () { detFor("fred:" + id); } }); });
    GUIDE.forEach(function (p) { p.steps.forEach(function (st) { (st.rows || []).forEach(function (r) { if (r.l && hit(r.l)) out.push({ k: "Mon biais", t: r.l, e: "Guide, partie " + p.t + " · " + st.id + " " + st.t, a: function () { GD.tab = p.id; gdSave(); goBranch("guide"); } }); }); }); });
    if (WMAP) WMAP.c.forEach(function (c) { if (c[0] && hit(c[1])) out.push({ k: "Pays", t: c[1], e: "Fiche pays dans Géopolitique : tension, avis officiels, commerce", a: function () { GX.tab = "pays"; GXF.q = c[1]; goBranch("geo"); } }); });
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
  /* Courbe des fiches de détail (toutes les branches) : même rendu que la vue d'analyse (charte docs/DESIGN.md) :
     étiquette de valeur en bout de courbe, info-bulle, choix de période. Repli : la courbe SVG reste si uPlot est injoignable. */
  function dateChart(svg, pts) {
    if (!svg || !pts || pts.length < 3 || !pts.every(function (p) { return /^\d{4}-\d{2}/.test(String(p[0])); })) return;
    var arr = pts.map(function (p) { var d = String(p[0]); return [d.length === 7 ? d + "-01" : d.slice(0, 10), p[1]]; }).filter(function (p) { return p[1] !== null && p[1] !== undefined && !isNaN(Date.parse(p[0])); });
    if (arr.length < 3) return;
    var span = (Date.parse(arr[arr.length - 1][0]) - Date.parse(arr[0][0])) / 864e5;
    var PER = [["3m", "3 mois", 92], ["6m", "6 mois", 183], ["1a", "1 an", 366], ["2a", "2 ans", 731], ["5a", "5 ans", 1827], ["max", "Tout", 0]].filter(function (x) { return !x[2] || x[2] < span * 0.95; });
    var cur = span > 420 ? "1a" : "max";
    loadUplot().then(function () {
      if (!document.body.contains(svg)) return; /* fiche refermée entre-temps */
      var wrap = document.createElement("div"); wrap.className = "dchartw";
      wrap.innerHTML = (PER.length > 1 ? '<div class="anachips anaseg dper">' + PER.map(function (x) { return '<button type="button" class="anachip' + (x[0] === cur ? " on" : "") + '" data-dper="' + x[0] + '">' + x[1] + "</button>"; }).join("") + "</div>" : "") + '<div class="anachart dbox"></div>';
      svg.parentNode.replaceChild(wrap, svg);
      var draw = function () {
        var x = PER.filter(function (q) { return q[0] === cur; })[0], lim = x && x[2] ? new Date(Date.parse(arr[arr.length - 1][0]) - x[2] * 864e5).toISOString().slice(0, 10) : "";
        var v = arr.filter(function (p) { return p[0] >= lim; }), last = arr[arr.length - 1][1];
        anaChart(wrap.querySelector(".dbox"), [{ main: true, label: "Dernier", color: "#f2b01e", width: 2, fill: "rgba(242,176,30,.08)", pts: v }], { h: 240, tags: true, price: true, dec: Math.abs(last) >= 1000 ? 0 : Math.abs(last) >= 100 ? 1 : 2 });
      };
      wrap.addEventListener("click", function (e) { var b = e.target.closest && e.target.closest("[data-dper]"); if (!b) return; cur = b.getAttribute("data-dper"); [].forEach.call(wrap.querySelectorAll("[data-dper]"), function (y) { y.classList.toggle("on", y === b); }); draw(); });
      draw();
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
      anaTouch(new uPlot({ width: Math.max(260, box.clientWidth || 600), height: opt.h || 260, fmtDate: function (tpl) { return uPlot.fmtDate(tpl, UFR); }, tzDate: function (ts) { return uPlot.tzDate(new Date(ts * 1e3), "UTC"); },
        cursor: { drag: { x: true, y: false } }, scales: { x: { time: true } },
        series: [{ label: "Date", value: function (u, v) { return v == null ? "–" : new Date(v * 1e3).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }); } }].concat(series.map(function (s) {
          var o = { label: s.label, stroke: s.color, width: s.width || 1.8, spanGaps: true, points: { show: !!s.dots, size: 5, fill: s.color }, value: function (u, v) { return v == null ? "–" : fmtN(v, dec) + unit; } };
          if (s.dash) o.dash = s.dash;
          if (s.fill) o.fill = s.fill;
          if (s.bars) { o.paths = uPlot.paths.bars({ size: [0.6, 18] }); o.fill = s.color; o.fillTo = 0; o.points = { show: false }; }
          return o;
        })), axes: [Object.assign({}, ax), Object.assign({ size: 56, values: function (u, v) { return v.map(function (x) { return x == null ? "" : fmtN(x, dec) + unit; }); } }, ax)] }, cols.length ? [X].concat(cols) : [X], box));
    }).catch(function () { box.innerHTML = '<p class="note">Graphique indisponible (bibliothèque uPlot injoignable).</p>'; });
  }
  /* 21 déc. 2026 : effet d'ouverture des fiches, le même dans toutes les rubriques : fond flouté, titre qui s'écrit, puis contenu.
     Fait en CSS (le texte n'est pas modifié : la traduction et la lecture d'écran ne sont pas gênées) ; moins d'une demi-seconde. */
  function ficheFx(box) {
    if (!box) return; clearTimeout(box._fx); clearTimeout(box._fo); box._fo = 0; box.classList.remove("ffx", "ffo", "ffback"); void box.offsetWidth; box.classList.add("ffx");
    box._fx = setTimeout(function () { box.classList.remove("ffx"); }, 900);
  }
  /* effet de sortie (21 déc. 2026, demande de l'utilisateur) : l'inverse de l'entrée. Le contenu redescend, le titre s'efface de droite
     à gauche avec son curseur, puis la fiche disparaît (un tiers de seconde). La page derrière est utilisable tout de suite. */
  function ficheOut(box, fin) {
    var done = function () { box._fo = 0; box.classList.remove("ffo"); if (fin) fin(); };
    if (!box) return; clearTimeout(box._fx); clearTimeout(box._fo); box.classList.remove("ffx");
    if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) { done(); return; }
    box.classList.add("ffo"); box._fo = setTimeout(done, 360);
  }
  /* retour d'une fiche intégrée à la page (COT, particuliers, banques centrales) vers la liste : le même fondu, en recul */
  function ficheBack(box) {
    if (!box) return; clearTimeout(box._fx); box.classList.remove("ffx", "ffback"); void box.offsetWidth; box.classList.add("ffback");
    box._fx = setTimeout(function () { box.classList.remove("ffback"); }, 500);
  }
  function openDetail(o) {
    var back = $("dback"), dr = $("drawer"), neuf = !dr.classList.contains("on") || dr._t !== o.t; dr._t = o.t;
    dr.innerHTML = '<div class="dtop"><h2>' + esc(o.t) + '</h2><button type="button" class="copybtn" id="dcopy" aria-label="Copier les données de la fiche">Copier</button><button type="button" class="x" id="dclose" aria-label="Fermer">✕</button></div>' +
      '<div class="dval">' + o.val + '</div><div class="dsub">' + (o.sub || "") + "</div>" +
      (o.chart ? '<h3>Historique</h3><svg id="dchart" class="chart" viewBox="0 0 520 210" role="img" aria-label="Historique"></svg>' : "") +
      (o.extra || "") +
      (o.now ? '<h3>Ce que ça dit maintenant</h3><div class="now">' + o.now + "</div>" : "") +
      (o.what ? "<h3>De quoi s'agit-il ?</h3><p>" + o.what + "</p>" : "") + (o.how ? "<h3>Comment le lire</h3><p>" + o.how + "</p>" : "") + (o.tail || "") +
      (o.src ? '<h3>Source</h3><p><a href="' + esc(o.src) + '" target="_blank" rel="noopener">' + esc(o.src.replace(/^https?:\/\//, "").split("/")[0]) + "</a>" + (o.srcTxt ? " · " + o.srcTxt : "") + "</p>" : "") +
      '<p class="fine" style="padding:12px 0 0">Lecture automatique et éducative, pas un conseil d\'investissement.</p>';
    if (o.chart) lineChart($("dchart"), 520, 210, [{ pts: o.chart.map(function (p, i) { return [i, p[1]]; }), c: "#f2b01e" }], { n: o.chart.length, zero: o.zero, xl: o.chart.map(function (p, i) { return i === 0 || i === o.chart.length - 1 || i === Math.floor(o.chart.length / 2) ? (/^\d{4}-\d{2}/.test(p[0]) ? shortD(String(p[0]).slice(0, 10)) : String(p[0])) : ""; }), lab: o.chart.map(function (p) { return /^\d{4}-\d{2}-\d{2}/.test(p[0]) ? longD(String(p[0]).slice(0, 10)) : String(p[0]); }) });
    if (o.chart) dateChart($("dchart"), o.chart); /* remplace la courbe par uPlot (axe de dates) quand c'est possible */
    var ctext = o.copy || [o.t, String(o.val || "").replace(/<[^>]+>/g, ""), String(o.sub || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(), String(o.now || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(), o.src ? "Source : " + o.src : ""].filter(Boolean).join("\n");
    $("dcopy").onclick = function () { copyText(ctext, $("dcopy")); };
    countUp(dr); if (neuf) { dr.scrollTop = 0; ficheFx(dr); }
    back.classList.add("on"); dr.classList.add("on"); dr.setAttribute("aria-hidden", "false");
    lastFocus = document.activeElement; $("dclose").focus();
  }
  var lastFocus = null;
  function closeDetail() { if ($("drawer").classList.contains("on")) ficheOut($("drawer")); $("dback").classList.remove("on"); $("drawer").classList.remove("on"); $("drawer").setAttribute("aria-hidden", "true"); if (lastFocus && lastFocus.focus) lastFocus.focus(); }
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
    if (type === "ev") { var ev_ = CAL() && CAL().events[+id]; if (ev_) { evAnalysis(ev_); evDeco(+id); } return; } /* 20 déc. 2026 : en-tête et navigation façon Trade Sider */
    if (type === "evspec" || type === "evhist") { var e2 = CAL() && CAL().events[+id]; if (!e2) return; var tt = new Date(e2.d);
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
      svgUp($("vvSvg"), [{ main: true, label: "GVZ", color: "#f2b01e", width: 2, pts: dts.map(function (d) { return [d, gmap[d] !== undefined ? gmap[d] : null]; }) }, { label: "Réalisée 20 j", color: "#4da3ff", width: 1.5, pts: rv }], { h: 210, dec: 1, tags: true });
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
    if (b.dataset.calrg || b.dataset.calmode) { var e0 = CAL().events[+ex.dataset.ev]; if (b.dataset.calrg) ex.dataset.rg = b.dataset.calrg; if (b.dataset.calmode) ex.dataset.mode = b.dataset.calmode; ex.firstChild.innerHTML = evInlineGraph(e0, ex.dataset.rg === "max" ? "max" : +ex.dataset.rg, ex.dataset.mode); return; }
    var kind = b.dataset.calx.split(":")[0], id = +b.dataset.calx.split(":")[1], tr = b.closest("tr"), e = CAL().events[id]; if (!e) return;
    var nx = tr.nextElementSibling, open = nx && nx.classList.contains("calxrow") ? nx : null;
    [].forEach.call(tr.querySelectorAll("[data-calx]"), function (x) { x.setAttribute("aria-expanded", "false"); });
    if (open) { var same = open.dataset.kind === kind; calXRemove(open); if (same) return; }
    var row = document.createElement("tr"); row.className = "calxrow"; row.dataset.kind = kind; row.dataset.ev = id; row.dataset.rg = "max"; row.dataset.mode = "bar";
    var dc = calDayCell(tr); if (dc) dc.rowSpan++;
    var td = document.createElement("td"); td.colSpan = 10; td.innerHTML = kind === "spec" ? evInlineSpec(e) : evInlineGraph(e, "max", "bar"); row.appendChild(td);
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
