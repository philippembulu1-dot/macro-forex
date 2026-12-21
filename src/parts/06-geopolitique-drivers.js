  /* ---------- Rendu ---------- */
  function renderGeoX() {
    var box = $("geox"); if (!box) return;
    if (!AUTO) { box.innerHTML = '<p class="hint">Chargement des données du robot…</p>'; return; }
    var D = gxBuild(), G = geoData();
    try { if (!GX.seenSet) { GX.seenSet = 1; localStorage.setItem("mf-geo-seen", new Date().toISOString()); } } catch (e) { /* facultatif */ }
    if (GX.tab === "vue") GX.tab = "jour"; if (GX.tab === "routes") GX.tab = "carte";
    var tabs = [["jour", "Jour"], ["drivers", "Actualité et drivers"], ["carte", "Carte"], ["pays", "Pays"], ["dossiers", "Dossiers"], ["flux", "Flux maritimes"], ["energie", "Énergie"], ["mesures", "Mesures et sanctions"], ["timeline", "Timeline"], ["donnees", "Sources"]];
    var head = '<div class="gxhead"><div class="seg gxtabs" role="group" aria-label="Vue">' + tabs.map(function (t) { return '<button type="button" data-gxtab="' + t[0] + '" aria-pressed="' + (GX.tab === t[0]) + '">' + t[1] + "</button>"; }).join("") + "</div>" + gxFresh(G) + "</div>";
    var T = GX.tab, body = T === "dossiers" ? gxTabDossiers(D) : T === "mesures" ? gxTabMesures() : T === "carte" ? gxGlobeHtml() : T === "flux" ? gxTabRoutes() : T === "pays" ? gxTabPays() : T === "energie" ? gxTabEnergie() : T === "timeline" ? gxTabTimeline(D) : T === "donnees" ? gxTabDonnees(G) : T === "drivers" ? gxTabDrivers(D) : gxTabJour(D, G) + gxSummary(D) + gxAlertsHtml();
    if (!REF.c && !GX.refAsk) { GX.refAsk = 1; gxRef().then(renderGeoX).catch(function () { /* indisponible */ }); }
    if (T === "carte") setTimeout(gxGlobeStart, 30);
    if ((T === "pays" || T === "energie") && !REF.c) gxRef().then(renderGeoX).catch(function () { /* indisponible */ });
    box.innerHTML = head + body + '<p class="gxfoot">Titres pris seulement chez les agences et médias professionnels (Reuters, Bloomberg, AP, BBC, The Guardian, Al Jazeera, DW, France 24, NPR, CNBC) et chez des sources officielles (ONU, Département d\'État, Maison-Blanche, Conseil de l\'UE, Commission européenne, Affaires étrangères britanniques, Trésor américain). Un statut de confirmation décrit les sources, pas la vérité du fait. Ordre des dossiers : nombre de faits récents, confirmation et flux physiques concernés. Le terminal organise l\'information ; l\'analyse et les décisions restent les vôtres.</p>';
  }
  function gxFresh(G) {
    var j = GJ && GJ.generated, sh = AUTO.shipping && AUTO.shipping.asof, mk = G.mkt && G.mkt["BZ=F"] && G.mkt["BZ=F"].d, sc = G.sanc && G.sanc.it && G.sanc.it[0] && G.sanc.it[0].d;
    var x = function (l, d, lim) { return "<span>" + l + " : <b>" + (d ? esc(d) : "–") + "</b>" + (lim ? " <small>" + lim + "</small>" : "") + "</span>"; };
    return '<div class="gxfresh">' + x("Titres pro et officiels", j ? gxWhen(Date.parse(j)) : (AUTO.generated ? gxWhen(Date.parse(AUTO.generated)) + " (fil du jour)" : null)) + x("Conflits (presse codée GDELT)", G.asof ? gxWhen(Date.parse(G.asof.replace("Z", ":00Z"))) : null) + x("Trafic maritime", sh ? "semaine au " + shortD(sh) : null, "hebdomadaire") + x("Marchés", mk ? "clôture du " + shortD(mk) : null) + x("Sanctions OFAC", sc ? shortD(sc) : null) + "</div>";
  }
  function gxCard(o) {
    var d = o.d, c = o.C[0], nw = o.nw.length, f = o.flows.filter(function (x) { return x.x.dev !== null; });
    return '<button type="button" class="gxcard" data-gxdos="' + d.id + '"><span class="gxct"><b>' + esc(d.t) + '</b><small>' + esc(d.reg) + " · " + esc(d.cat) + "</small></span>" +
      (c ? '<span class="gxlast">' + gxPill(c) + ' <small>' + gxWhen(c.t1) + " · " + esc(c.src.slice(0, 3).join(", ")) + "</small></span><span class=\"gxtt\">" + esc(c.title) + "</span>" : '<span class="gxtt muted">Aucun fait relevé récemment.</span>') +
      (nw ? '<span class="gxnew">' + nw + " nouvelle" + (nw > 1 ? "s" : "") + " information" + (nw > 1 ? "s" : "") + " depuis ta dernière visite</span>" : "") +
      '<span class="gxkv"><small>Concerne</small>' + esc(d.res) + (f.length ? " · " + f.map(function (x) { return esc(x.x.fr) + (x.x.base !== null && x.x.base < 5 ? " : trafic quasi nul" : " " + gxSign(x.x.dev, 0) + " % vs normale"); }).join(" · ") : "") + "</span>" +
      '<span class="gxkv"><small>Mécanisme principal</small>' + esc(d.tr[0][1]) + "</span></button>";
  }
  function gxTabVue(D, G) {
    var act = D.filter(function (o) { return o.w > 0; }), top = act.slice(0, 5), since = gxNewSince(), all = [];
    D.forEach(function (o) { o.nw.forEach(function (c) { all.push({ c: c, d: o.d }); }); });
    var seenK = {}; all = all.filter(function (x) { if (seenK[x.c.key]) return false; seenK[x.c.key] = 1; return true; }).sort(function (a, b) { return b.c.t1 - a.c.t1; });
    var ch = gxChanges(D);
    var nwH = '<section class="gxsec"><h3>Ce qui a changé ' + (GX.prevSeen ? "depuis ta dernière visite (" + gxWhen(since) + ")" : "ces dernières 24 heures") + "</h3>" +
      (ch.length ? '<ul class="gxalerts">' + ch.map(function (a) { return "<li>" + a + "</li>"; }).join("") + "</ul>" : "") +
      (all.length ? '<ul class="gxlist">' + all.slice(0, 6).map(function (x) { return '<li><button type="button" class="gxlink" data-gxdos="' + x.d.id + '">' + esc(x.d.t) + "</button> " + gxPill(x.c) + '<br>' + gxFA(x.c) + " <small>" + gxWhen(x.c.t1) + "</small></li>"; }).join("") + "</ul>" + (all.length > 6 ? '<p class="hint">+ ' + (all.length - 6) + " autres dans l'onglet Timeline.</p>" : "") : '<p class="hint">Aucune information nouvelle chez les sources pro et officielles.</p>') + "</section>";
    var dos = '<section class="gxsec"><h3>Dossiers prioritaires</h3>' + (top.length ? '<div class="gxcards">' + top.map(gxCard).join("") + "</div>" : '<p class="hint">Aucun dossier actif ces 72 dernières heures.</p>') + (act.length > 5 ? '<p class="hint">' + (act.length - 5) + ' autres dossiers actifs dans l\'onglet Dossiers.</p>' : "") + "</section>";
    var STRAT = /Hormuz|Bab el-Mandeb|Suez|Malacca|Taiwan|Panama|Gibraltar|Bosporus|Dover|Good Hope|Oresund|Luzon|Korea Strait|Sunda|Lombok/;
    var fl = Object.keys((AUTO.shipping && AUTO.shipping.c) || {}).filter(function (n) { return STRAT.test(n); }).map(function (n) { var x = gxStrait(n); return x && x.dev !== null && (x.base < 5 || Math.abs(x.dev) >= 20) ? { n: n, x: x } : null; }).filter(Boolean).sort(function (a, b) { return Math.abs(b.x.dev) - Math.abs(a.x.dev); }).slice(0, 5);
    var flH = '<section class="gxsec"><h3>Flux physiques qui s\'écartent de la normale</h3>' + (fl.length ? '<div class="tbl"><table class="gxt"><thead><tr><th>Passage</th><th class="r">Navires par jour (7 j)</th><th class="r">vs normale (60 j)</th><th class="r">vs semaine d\'avant</th><th>Lecture</th></tr></thead><tbody>' + fl.map(function (f) { return "<tr><td><b>" + esc(f.x.fr) + '</b></td><td class="r num">' + fmt(f.x.a, 0) + '</td><td class="r num">' + gxSign(f.x.dev, 0) + ' %</td><td class="r num">' + gxSign(f.x.w, 0) + " %</td><td>" + gxStraitTxt(f.x) + "</td></tr>"; }).join("") + "</tbody></table></div>" : '<p class="hint">Aucun passage suivi ne s\'écarte nettement de sa normale.</p>') +
      '<p class="hint">FMI PortWatch, semaine au ' + shortD(AUTO.shipping ? AUTO.shipping.asof : "") + ". Une baisse de trafic ne prouve pas à elle seule une perturbation : vérifiez les dossiers et les annonces officielles.</p></section>";
    var cal = geoCalUniq((G.cal || []).concat(G.cal_auto_items || [])).filter(function (c) { return c[1] >= iso(new Date()) && c[0] <= iso(new Date(Date.now() + 45 * 864e5)); }).sort(function (a, b) { return a[0] < b[0] ? -1 : 1; });
    var wt = top.slice(0, 3).map(function (o) { return "<li><b>" + esc(o.d.t) + "</b> : " + esc(o.d.watch.slice(0, 2).join(" ; ")) + ".</li>"; }).join("");
    var wH = '<section class="gxsec"><h3>À surveiller ensuite</h3><ul class="gxlist">' + cal.map(function (c) { return "<li><b>" + shortD(c[0]) + (c[1] !== c[0] ? " – " + shortD(c[1]) : "") + "</b> · " + esc(c[2]) + ' <small>(' + esc(c[3]) + (/automatique/i.test(c[5] || "") ? ", date à vérifier" : "") + ")</small></li>"; }).join("") + wt + "</ul></section>";
    return nwH + dos + flH + wH;
  }
  /* Alertes sur changement réel : statut d'un fait qui progresse, passage qui franchit un seuil (mémoire de cet appareil) */
  function gxChanges(D) {
    var mem = {}; try { mem = JSON.parse(localStorage.getItem("mf-geo-st") || "{}") || {}; } catch (e) { mem = {}; }
    var out = [], next = {}, rank = { one: 0, multi: 1, off: 2 };
    D.forEach(function (o) { o.C.slice(0, 30).forEach(function (c) { next[c.key] = c.st; if (mem[c.key] !== undefined && rank[c.st] > rank[mem[c.key]]) out.push("<b>" + esc(o.d.t) + "</b> : « " + esc(c.title.slice(0, 90)) + " » passe à <b>" + GX_ST[c.st][0] + "</b>."); }); });
    Object.keys((AUTO.shipping && AUTO.shipping.c) || {}).forEach(function (n) { var x = gxStrait(n); if (!x || x.dev === null || !(x.base >= 5)) return; var lv = x.dev <= -20 ? "bas" : "ok"; next["st|" + n] = lv; if (mem["st|" + n] === "ok" && lv === "bas") out.push("<b>" + esc(x.fr) + "</b> : trafic passé nettement sous sa normale (" + gxSign(x.dev, 0) + " %)."); });
    var sc = (geoData().sanc && geoData().sanc.it) || []; if (sc[0]) { next.ofac = sc[0].d; if (mem.ofac && sc[0].d > mem.ofac) out.push("<b>Sanctions</b> : nouvelle action du Trésor américain le " + shortD(sc[0].d) + " (« " + esc(sc[0].t) + " »)."); }
    try { localStorage.setItem("mf-geo-st", JSON.stringify(next)); } catch (e) { /* facultatif */ }
    return out.slice(0, 6);
  }
  function gxFilters(withSt) {
    var f = GX.f, opt = function (v, l, cur) { return '<option value="' + esc(v) + '"' + (v === cur ? " selected" : "") + ">" + esc(l) + "</option>"; };
    return '<div class="gxfil"><label>Région <select data-gxf="reg">' + opt("", "Toutes", f.reg) + GX_REG.map(function (r) { return opt(r, r, f.reg); }).join("") + "</select></label>" +
      '<label>Catégorie <select data-gxf="cat">' + opt("", "Toutes", f.cat) + GX_CAT.map(function (r) { return opt(r, r, f.cat); }).join("") + "</select></label>" +
      '<label>Période <select data-gxf="per">' + [["1", "24 h"], ["3", "3 jours"], ["7", "7 jours"], ["30", "30 jours"], ["90", "90 jours"]].map(function (x) { return opt(x[0], x[1], f.per); }).join("") + "</select></label>" +
      (withSt ? '<label>Statut <select data-gxf="st">' + opt("", "Tous", f.st) + opt("off", "Source officielle", f.st) + opt("multi", "Plusieurs sources", f.st) + opt("one", "Une source", f.st) + opt("deny", "Contesté", f.st) + "</select></label>" : "") +
      '<label class="gxq">Recherche <input type="search" data-gxf="q" value="' + esc(f.q) + '" placeholder="ex. Ormuz, tarifs, Taïwan"></label></div>';
  }
  function gxPass(o, c) {
    var f = GX.f, lim = Date.now() - (+f.per || 7) * 864e5;
    if (f.reg && o.d.reg !== f.reg) return false; if (f.cat && o.d.cat !== f.cat) return false;
    if (c) { if (c.t1 < lim) return false; if (f.st === "deny" ? !c.deny : f.st && c.st !== f.st) return false; if (f.q && (c.title + " " + c.src.join(" ")).toLowerCase().indexOf(f.q.toLowerCase()) < 0) return false; }
    return true;
  }
  function gxTabDossiers(D) {
    var L = D.filter(function (o) { return gxPass(o) && (!GX.f.q || o.C.some(function (c) { return gxPass(o, c); }) || o.d.t.toLowerCase().indexOf(GX.f.q.toLowerCase()) >= 0); });
    return gxFilters(false) + '<div class="gxcards">' + L.map(gxCard).join("") + "</div>" + (L.length ? "" : '<p class="hint">Aucun dossier avec ces filtres.</p>');
  }
  function gxTimelineHtml(rows, showDos) {
    var days = {}, order = [];
    rows.forEach(function (r) { var k = new Date(r.c.t1).toLocaleDateString("fr-FR", { timeZone: KIN, weekday: "long", day: "numeric", month: "long" }); if (!days[k]) { days[k] = []; order.push(k); } days[k].push(r); });
    return order.map(function (k) { return '<h4 class="gxday">' + k.replace(/^./, function (x) { return x.toUpperCase(); }) + '</h4><ul class="gxtl">' + days[k].map(function (r) { var c = r.c; return "<li><time>" + new Date(c.t1).toLocaleTimeString("fr-FR", { timeZone: KIN, hour: "2-digit", minute: "2-digit" }) + "</time><div>" + (showDos ? '<button type="button" class="gxlink" data-gxdos="' + r.d.id + '">' + esc(r.d.t) + "</button> " : "") + gxPill(c) + '<br>' + gxFA(c) + "" + (c.it.length > 1 ? '<small class="gxsrcs">Repris par : ' + c.it.slice(0, 6).map(function (x) { return '<a href="' + esc(x.l) + '" target="_blank" rel="noopener">' + esc(gxSrc(x.src)) + "</a>"; }).join(", ") + "</small>" : '<small class="gxsrcs">' + esc(gxSrc(c.it[0].src)) + "</small>") + "</div></li>"; }).join("") + "</ul>"; }).join("");
  }
  function gxTabTimeline(D) {
    var rows = [], seen = {};
    D.forEach(function (o) { if (!gxPass(o)) return; o.C.forEach(function (c) { if (!gxPass(o, c) || seen[c.key]) return; seen[c.key] = 1; rows.push({ c: c, d: o.d }); }); });
    rows.sort(function (a, b) { return b.c.t1 - a.c.t1; });
    var G = geoData(), cal = geoCalUniq((G.cal || []).concat(G.cal_auto_items || [])).filter(function (c) { return c[1] >= iso(new Date()); }).sort(function (a, b) { return a[0] < b[0] ? -1 : 1; });
    return gxFilters(true) + (cal.length ? '<h4 class="gxday">À venir</h4><ul class="gxtl">' + cal.map(function (c) { return "<li><time>" + shortD(c[0]) + "</time><div>" + esc(c[2]) + ' <small>(' + esc(c[3]) + (/automatique/i.test(c[5] || "") ? ", date à vérifier" : "") + ')</small> <a href="' + esc(c[4]) + '" target="_blank" rel="noopener">source</a></div></li>'; }).join("") + "</ul>" : "") +
      (rows.length ? gxTimelineHtml(rows.slice(0, 150), true) : '<p class="hint">Aucun fait avec ces filtres.</p>') + (GJ && GJ.since ? '<p class="hint">Journal disponible depuis le ' + shortD(GJ.since.slice(0, 10)) + " (il s'allonge chaque jour, jusqu'à 90 jours).</p>" : "");
  }
  /* Registre des mesures : sanctions du Trésor américain (officielles) + mesures relevées dans les titres (statut d'après le titre) */
  var GX_MT = [["Accord ou suspension", /\b(suspend\w*|pauses?|truce|tr[eê]ve|deal|accord|agreement|lifts?|eases?|lev[eé]e|waiver|exemption)\b/i], ["Contrôle à l'export", /\b(export controls?|export (ban|curbs?|restrictions?)|entity list|licen[cs]es?)\b/i],
    ["Restriction à l'importation", /\b(import (ban|curbs?|restrictions?)|embargo|bans? imports?)\b/i], ["Rétorsion", /\b(retaliat\w*|r[eé]torsion|counter-?measures?|contre-mesures?|counter-?sanctions?|contre-sanctions?)\b/i],
    ["Sanctions", /\b(sanctions?|designat\w*|asset freeze|gel des avoirs|blacklist\w*)\b/i], ["Droits de douane", /\b(tariffs?|(import|customs|export) duties|duties on|droits de douane|anti-dumping|countervailing)\b/i]];
  var GX_MS = [["appliquée", /\b(takes? effect|took effect|comes? into force|entr\w* en vigueur|effective (from|on|today)|now in effect|begins? (collecting|applying)|in force)\b/i], ["suspendue ou levée", /\b(suspend\w*|pauses?|lifts?|lev[eé]e|scrap\w*|drops?|withdraws?)\b/i],
    ["adoptée", /\b(imposes?|imposed|approves?|approved|adopts?|adopted|passes|passed|signs?|signed|announces?|announced|unveils?|slaps?|hits .{0,20}with|orders?|designates?|designated)\b/i], ["proposée", /\b(propos\w*|draft\w*|plans? to|consider\w*|weighs?|seeks?|mulls?)\b/i], ["menace", /\b(threat\w*|menace\w*|warns?|could|may|vows?|would)\b/i]];
  var GX_SEC = [["acier et aluminium", /steel|alumin|acier/i], ["automobile", /\bautos?\b|cars?\b|vehicles?|automobile/i], ["semi-conducteurs", /chips?|semiconductor|semi-conducteur/i], ["terres rares et minerais", /rare earth|critical mineral|terres rares|lithium|cobalt|gallium|germanium/i],
    ["énergie", /\boil\b|gas\b|lng|pétrole|gaz|energy|énergie/i], ["agriculture", /soy|wheat|grain|corn|beef|agricult|blé|soja/i], ["pharmacie", /pharma|drugs?\b|médicament/i], ["finance", /banks?\b|financial|swift|banque/i], ["technologie", /tech|ai\b|software|cloud|telecom/i], ["navires et ports", /ships?|vessels?|tankers?|ports?\b|navires?/i]];
  function gxMeasures() {
    var R = [], G = geoData();
    ((G.sanc && G.sanc.it) || []).forEach(function (s) { R.push({ d: s.d, t: s.t, l: s.l, ty: "Sanctions", st: "appliquée", off: 1, cty: gxCtys(s.t), sec: gxSecs(s.t), src: "Trésor américain (OFAC)" }); });
    var TR = (AUTO && AUTO.trade_reg) || {};
    (TR.eu || []).forEach(function (r) { R.push({ d: r.d, t: "UE : " + r.t + (r.act ? " (" + r.act + ")" : ""), l: r.l, ty: "Sanctions", st: "modifiée", off: 1, cty: r.cn ? [r.cn] : gxCtys(r.t), sec: gxSecs(r.t), src: "Union européenne, carte officielle des sanctions" }); });
    (TR.uk || []).forEach(function (r) { R.push({ d: r.d, t: r.t, l: r.l, ty: "Sanctions", st: "avis officiel", off: 1, cty: gxCtys(r.t), sec: gxSecs(r.t), src: "Royaume-Uni, OFSI (Trésor britannique)" }); });
    (TR.us || []).forEach(function (r) { R.push({ d: r.d, t: r.t, l: r.l, ty: /export control|entity list/i.test(r.t) ? "Contrôle à l'export" : "Droits de douane", st: r.ty === "Presidential Document" ? "décret présidentiel" : r.ty === "Rule" ? "règle adoptée" : r.ty === "Proposed Rule" ? "proposée" : "avis officiel", off: 1, cty: gxCtys(r.t + " " + (r.x || "")), sec: gxSecs(r.t), src: "États-Unis, Journal officiel fédéral" + (r.ag ? " (" + r.ag + ")" : "") }); });
    (TR.ustr || []).forEach(function (r) { R.push({ d: r.d, t: r.t, l: r.l, ty: /section 301|tariff|duties/i.test(r.t) ? "Droits de douane" : /agreement|deal|framework/i.test(r.t) ? "Accord ou suspension" : "Autre mesure", st: "communiqué officiel", off: 1, cty: gxCtys(r.t), sec: gxSecs(r.t), src: "Représentant américain au commerce (USTR)" }); });
    var M = /\b(tariffs?|(import|customs|export) duties|duties on|droits de douane|anti-dumping|countervailing|sanctions? (on|against|over|package)|new sanctions|sanctioned|sanctions? relief|export controls?|export (ban|curbs?)|import ban|embargo|entity list|retaliat\w*|r[eé]torsion|counter-?sanctions?|trade (deal|truce|war|talks))\b/i, seen = {};
    gxClusters(gxItems().filter(function (x) { return M.test(x.t); })).forEach(function (c) {
      if (seen[c.key]) return; seen[c.key] = 1;
      var ty = (GX_MT.filter(function (m) { return m[1].test(c.title); })[0] || ["Autre mesure"])[0], st = (GX_MS.filter(function (m) { return m[1].test(c.title); })[0] || ["annoncée"])[0];
      R.push({ d: new Date(c.t1).toISOString().slice(0, 10), t: c.title, l: c.l, ty: ty, st: st, off: c.off, cty: gxCtys(c.title), sec: gxSecs(c.title), src: c.src.join(", "), c: c });
    });
    return R.sort(function (a, b) { return a.d < b.d ? 1 : -1; });
  }
  function gxCtys(t) { return Object.keys(CTY_RX).filter(function (a) { return CTY_RX[a].test(t); }).map(function (a) { return ctyName(a); }).slice(0, 4); }
  function gxSecs(t) { return GX_SEC.filter(function (s) { return s[1].test(t); }).map(function (s) { return s[0]; }); }
  function gxTabMesures() {
    var R = gxMeasures(), f = GX.f, lim = iso(new Date(Date.now() - (+f.per || 7) * 864e5)), q = (f.q || "").toLowerCase();
    var L = R.filter(function (r) { return r.d >= lim && (!f.mty || r.ty === f.mty) && (!q || (r.t + " " + r.cty.join(" ") + " " + r.sec.join(" ")).toLowerCase().indexOf(q) >= 0); });
    var types = ["Droits de douane", "Sanctions", "Contrôle à l'export", "Restriction à l'importation", "Rétorsion", "Accord ou suspension", "Autre mesure"];
    return '<div class="gxfil"><label>Type <select data-gxf="mty"><option value="">Tous</option>' + types.map(function (t) { return '<option value="' + t + '"' + (f.mty === t ? " selected" : "") + ">" + t + "</option>"; }).join("") + '</select></label><label>Période <select data-gxf="per">' + [["7", "7 jours"], ["30", "30 jours"], ["90", "90 jours"]].map(function (x) { return '<option value="' + x[0] + '"' + (f.per === x[0] ? " selected" : "") + ">" + x[1] + "</option>"; }).join("") + '</select></label><label class="gxq">Recherche <input type="search" data-gxf="q" value="' + esc(f.q) + '" placeholder="ex. Chine, acier"></label></div>' +
      (L.length ? '<div class="tbl"><table class="gxt"><thead><tr><th>Date</th><th>Mesure</th><th>Type</th><th>Pays</th><th>Secteurs</th><th>Statut</th></tr></thead><tbody>' + L.slice(0, 120).map(function (r) {
        return '<tr><td class="num">' + shortD(r.d) + '</td><td>' + (r.c ? gxFA(r.c) : gxFI({ t: r.t, l: r.l, src: r.src, ts: r.d, o: r.off })) + "<br><small>" + esc(r.src) + "</small></td><td>" + esc(r.ty) + "</td><td>" + (r.cty.length ? r.cty.map(gxCtyLinkName).join(", ") : "–") + "</td><td>" + esc(r.sec.join(", ") || "–") + "</td><td>" + (r.off ? '<span class="gxpill off">' + esc(r.st) + " (officiel)</span>" : '<span class="gxpill one">' + esc(r.st) + "</span><br><small>d'après le titre, à confirmer</small>") + "</td></tr>";
      }).join("") + "</tbody></table></div>" : '<p class="hint">Aucune mesure relevée avec ces filtres.</p>') +
      '<p class="hint">Registres officiels lus par le robot : Trésor américain (OFAC), carte des sanctions de l\'UE (date de la dernière modification de chaque régime), avis de l\'OFSI (Royaume-Uni), Journal officiel fédéral américain (décrets, USTR, Commerce : droits de douane, antidumping, section 232/301) et communiqués de l\'USTR' + (AUTO.trade_reg ? " (relevé du " + gxWhen(Date.parse(AUTO.trade_reg.asof)) + ")" : " (pas encore reçus)") + '. Titres en anglais. Les autres mesures viennent des titres des agences et médias pro : type et statut (menace, proposée, adoptée, appliquée, suspendue) sont lus dans le titre et restent à confirmer ; la date d\'entrée en vigueur n\'est indiquée que si elle figure dans le titre.</p>';
  }
  function gxTabRoutes() {
    var S = (AUTO.shipping && AUTO.shipping.c) || {}, L = Object.keys(S).map(function (n) { return { n: n, x: gxStrait(n), o: shipName(n).o }; }).filter(function (r) { return r.x; }).sort(function (a, b) { return a.o - b.o; });
    var sh = AUTO.shipping || {};
    return '<section class="gxsec"><h3>Passages stratégiques : état contre la normale d\'avant la crise</h3>' + gxBoard() + '<p class="hint">FMI PortWatch, semaine au ' + shortD(sh.asof || "") + " (environ une semaine de retard : pas du temps réel). Normale = moyenne 2025. Moins de 15 % de la normale = quasi bloqué, moins de 50 % = fortement réduit, moins de 80 % = réduit. Touchez une carte pour la voir sur la Carte.</p></section>" +
      gxMTSec() + gxSancHtml() + gxCvnHtml() + '<section class="gxsec"><h3>Incidents et avertissements</h3>' + gxNavHtml(6) + "</section>" +
      '<section class="gxsec"><h3>Grandes routes maritimes</h3><div class="gxcl">' + GX_LANES.map(function (l, i) { return '<button type="button" class="chip" data-gxlane="' + i + '"><i style="display:inline-block;width:10px;height:3px;background:' + l.c + ';vertical-align:middle;margin-right:6px"></i>' + esc(l.n) + "</button>"; }).join("") + "</div>" +
      '<h3>Zones de surveillance</h3><div class="gxcl">' + GX_ZONES.map(function (z, i) { return '<button type="button" class="chip" data-gxzone="' + i + '">' + esc(z[1]) + "</button>"; }).join("") + "</div></section>" +
      '<section class="gxsec"><h3>Tous les passages suivis (' + L.length + ')</h3><div class="tbl"><table class="gxt"><thead><tr><th>Passage</th><th>60 jours</th><th class="r">Navires par jour (7 j)</th><th class="r">vs normale (60 j)</th><th class="r">Pétroliers vs normale</th><th class="r">Conteneurs vs normale</th><th>Lecture</th><th>Données</th></tr></thead><tbody>' + L.map(function (r) {
      var x = r.x, old = ageDays(x.last) > 14, nil = x.base !== null && x.base < 5, tk = gxShipCol(r.n, 2), ct = gxShipCol(r.n, 3);
      return '<tr><td><button type="button" class="gxlink" data-gxst="' + esc(r.n) + '">' + esc(x.fr) + "</button></td><td>" + geoSpark(gxShipRows(r.n).slice(-60).map(function (q) { return q[1]; }), 110, 22) + '</td><td class="r num">' + fmt(x.a, 0) + '</td><td class="r num">' + (nil ? "–" : gxSign(x.dev, 0) + " %") + '</td><td class="r num">' + (nil || tk.dev === null ? "–" : gxSign(tk.dev, 0) + " %") + '</td><td class="r num">' + (nil || ct.dev === null ? "–" : gxSign(ct.dev, 0) + " %") + "</td><td>" + gxStraitTxt(x) + "</td><td>" + (old ? '<span class="gxpill cont">trop anciennes</span>' : "jusqu'au " + shortD(x.last)) + "</td></tr>";
    }).join("") + "</tbody></table></div></section>" +
      '<p class="hint">FMI PortWatch (passages de navires comptés par satellite), données quotidiennes publiées chaque semaine. « Normale » = moyenne des 60 jours précédant la dernière semaine. Une baisse de trafic ne prouve pas une perturbation : une menace, une perturbation confirmée ou une fermeture officielle se lisent dans les dossiers et les sources officielles. Non couverts par cette source : Dardanelles, mer Noire, routes arctiques (seul le détroit de Béring l\'est) ; la Baltique n\'est vue que par l\'Øresund.</p>';
  }
  /* Rubrique Pays : tous les pays, triés par activité, avec filtres */
  function gxTabPays() {
    if (!REF.c) return '<p class="hint">Chargement de la liste des pays…</p>';
    var S = gxCtyStats(), q = (GXF.q || "").toLowerCase(), TR = (AUTO && AUTO.trade_reg) || {};
    var L = Object.keys(REF.c.c).filter(function (a) { var c = REF.c.c[a]; return c.num && !c.ter && gxCtyPass(a) && (!q || (c.n + " " + c.en + " " + c.cap + " " + gxTerTxt(a)).toLowerCase().indexOf(q) >= 0); })
      .sort(function (a, b) { return ((S[b] || {}).sc || 0) - ((S[a] || {}).sc || 0) || gxC(a).n.localeCompare(gxC(b).n); });
    return gxCtyFiltersHtml().replace(/<p class="gxcl">[\s\S]*<\/p>$/, "") + '<div class="gxfil"><label class="gxq">Recherche <input type="search" data-gxcq="1" value="' + esc(GXF.q || "") + '" placeholder="nom du pays ou de la capitale"></label></div>' +
      '<div class="tbl"><table class="gxt"><thead><tr><th>Pays</th><th>Région</th><th>Activité</th><th class="r">Titres 72 h</th><th>Dossiers</th><th class="r">Régimes UE</th><th class="r">Infra.</th><th>Détroits</th></tr></thead><tbody>' +
      L.slice(0, 120).map(function (a) { var c = gxC(a), st = S[a], eu = (TR.eu || []).filter(function (r) { return r.c === c.a2; }).length, inf = gxInfIn(a).length, sp = gxStratOf(a);
        return '<tr><td><button type="button" class="gxlink" data-gxcty="' + a + '">' + c.f + " " + esc(c.n) + "</button></td><td>" + esc(c.sr || c.r) + '</td><td><span style="color:' + GX_RL[st ? st.lv : "calme"][1] + '">● ' + GX_RL[st ? st.lv : "calme"][0] + '</span></td><td class="r num">' + (st ? st.n72 : 0) + "</td><td>" + (st && st.dos.length ? st.dos.map(function (d) { return esc(d.t.split(",")[0]); }).join(", ") : "–") + '</td><td class="r num">' + (eu || "–") + '</td><td class="r num">' + (inf || "–") + "</td><td>" + (sp.length ? sp.map(function (n) { return esc(shipName(n).fr.replace(/^Détroit (de |d')/, "")); }).join(", ") : "–") + "</td></tr>"; }).join("") +
      "</tbody></table></div>" + (L.length > 120 ? '<p class="hint">' + (L.length - 120) + " autres pays : utilisez la recherche.</p>" : "") +
      '<p class="hint">Activité = titres pro et officiels qui citent le pays (72 h) et dossiers majeurs : un calcul du terminal, pas une note de risque officielle. Touchez un pays pour sa fiche complète.</p>';
  }
  document.addEventListener("input", function (e) { var t = e.target; if (!t.dataset || !t.dataset.gxcq) return; GXF.q = t.value; clearTimeout(GX.qt); GX.qt = setTimeout(function () { renderGeoX(); var i = document.querySelector("[data-gxcq]"); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 300); });
  /* Rubrique Énergie : pipelines, terminaux, raffineries, ports, stockage */
  function gxTabEnergie() {
    if (!REF.inf) return '<p class="hint">Chargement du registre des infrastructures…</p>';
    var live = gxInfLive(), G = {}, ORD = ["oléoduc", "gazoduc", "terminal pétrolier", "terminal GNL", "traitement", "raffinerie", "stockage", "port"];
    REF.inf.it.forEach(function (i) { (G[i.ty] = G[i.ty] || []).push(i); });
    var alert = REF.inf.it.filter(function (i) { return live[i.id]; });
    return '<section class="gxsec"><h3>Infrastructures touchées (72 h)</h3>' + (alert.length ? '<ul class="gxlist">' + alert.map(function (i) { var c = live[i.id][0]; return '<li><button type="button" class="gxlink" data-gxinf="' + i.id + '">' + esc(i.n) + "</button> <b>" + esc(c.ity) + "</b> " + gxPill(c) + " <small>" + gxWhen(c.t1) + " · " + (GX_IMP[i.imp] || "") + '</small><br>' + gxFA(c) + "</li>"; }).join("") + "</ul>" : '<p class="hint">Aucune infrastructure du registre citée avec un incident dans les titres des 72 dernières heures.</p>') + "</section>" +
      ORD.filter(function (t) { return G[t]; }).map(function (t) { return '<section class="gxsec"><h3>' + ({ "oléoduc": "Oléoducs", "gazoduc": "Gazoducs", "terminal pétrolier": "Terminaux pétroliers", "terminal GNL": "Terminaux GNL", "traitement": "Usines de traitement", "raffinerie": "Raffineries", "stockage": "Stockage", "port": "Ports" })[t] + " (" + G[t].length + ')</h3><div class="tbl"><table class="gxt"><thead><tr><th>Nom</th><th>Pays</th><th>Trajet ou rôle</th><th>Portée</th><th>État (flux mesuré, titres 72 h)</th></tr></thead><tbody>' +
        G[t].sort(function (a, b) { return (a.imp === "mondial" ? 0 : a.imp === "régional" ? 1 : 2) - (b.imp === "mondial" ? 0 : b.imp === "régional" ? 1 : 2); }).map(function (i) { var ev = live[i.id];
          return '<tr><td><button type="button" class="gxlink" data-gxinf="' + i.id + '">' + esc(i.n) + "</button></td><td>" + i.cty.map(function (a) { var c = gxC(a); return c ? '<button type="button" class="gxlink" data-gxcty="' + a + '" title="' + esc(c.n) + '">' + c.f + "</button>" : a; }).join(" ") + "</td><td>" + esc(i.from ? i.from + " → " + i.to : i.why) + "</td><td>" + esc((GX_IMP[i.imp] || "").replace("impact potentiel ", "")) + "</td><td>" + (function () { var gs = gxGasStat(i.id); return gs && !gs.none ? '<span class="num">' + fmt(gs.v, 0) + " GWh/j</span> " + (gs.dev !== null ? "<small>(" + gxSign(gs.dev, 0) + " % vs 30 j)</small> " : gs.zero ? "<small>(nul)</small> " : "") : gs && gs.none ? "<small>aucun flux publié</small> " : ""; })() + (ev ? '<span class="gxbdi">⚠ ' + esc(ev[0].ity) + "</span>" : '<span class="muted">rien à signaler (72 h)</span>') + "" + "</td></tr>"; }).join("") + "</tbody></table></div></section>"; }).join("") +
      '<p class="hint">Registre de ' + REF.inf.it.length + " sites d'importance régionale ou mondiale, saisi à la main (" + esc(REF.inf.asof) + ", tracés simplifiés, aucune capacité chiffrée). « État » = titres pro et officiels qui citent le site : aucune source gratuite ne publie l'état des flux en direct. Touchez un nom pour sa fiche (pays, origine, destination, incidents, marchés concernés).</p>";
  }
  function gxTabDonnees(G) {
    var gp = G.gpr, L = gp && gp.d && gp.d[gp.d.length - 1], mk = G.mkt || {}, C = G.c || {};
    var gpr = L ? '<section class="gxsec"><h3>Indice de risque géopolitique (GPR)</h3><p>Dernier jour publié : <b>' + shortD(gp.asof) + "</b> · valeur " + fmt(L[1], 0) + " · moyenne 7 jours " + fmt(L[2], 0) + " · moyenne 30 jours " + fmt(L[3], 0) + (gp.pct3y !== undefined ? " · moyenne 7 jours au " + gp.pct3y + "<sup>e</sup> percentile sur 3 ans" : "") + '.</p><div class="uchart" id="gxGpr"></div><p class="hint">Caldara et Iacoviello : comptage d\'articles de presse sur les guerres, menaces et attentats. 100 = moyenne 1985-2019. Publié avec environ 6 jours de retard.</p></section>' : "";
    var top = Object.keys(C).filter(function (a) { return GEO_REL[a]; }).sort(function (a, b) { return C[b][3] - C[a][3]; }).slice(0, 12);
    var gd = '<section class="gxsec"><h3>Conflits relevés dans la presse (24 h)</h3><div class="tbl"><table class="gxt"><thead><tr><th>Pays</th><th class="r">Événements de conflit</th><th class="r">Écart à la normale (30 j)</th></tr></thead><tbody>' + top.map(function (a) { return "<tr><td>" + esc(ctyName(a)) + '</td><td class="r num">' + C[a][3] + '</td><td class="r num">' + zTxt(C[a][1]) + "</td></tr>"; }).join("") + '</tbody></table></div><p class="hint">GDELT (presse mondiale codée automatiquement), relevé du ' + (G.asof ? gxWhen(Date.parse(G.asof.replace("Z", ":00Z"))) : "–") + ". C'est un volume de presse, pas un bilan vérifié.</p></section>";
    var ord = ["BZ=F", "CL=F", "TTF=F", "GC=F", "DX-Y.NYB", "^TNX", "ITA", "LMT", "RHM.DE", "BA.L", "^GSPC"].filter(function (k) { return mk[k]; });
    var en = '<section class="gxsec"><h3>Énergie, défense et marchés</h3><div class="tbl"><table class="gxt"><thead><tr><th>Actif</th><th class="r">Dernier</th><th class="r">1 j</th><th class="r">5 j</th><th class="r">20 j</th><th>Clôture</th></tr></thead><tbody>' + ord.map(function (k) { var m = mk[k], bp = k === "^TNX"; return "<tr><td>" + esc(m.n) + '</td><td class="r num">' + fmt(m.c, m.c > 100 ? 1 : 2) + '</td><td class="r num">' + gxSign(m.c1) + (bp ? " pb" : " %") + '</td><td class="r num">' + gxSign(m.c5) + (bp ? " pb" : " %") + '</td><td class="r num">' + gxSign(m.c20) + (bp ? " pb" : " %") + "</td><td>" + shortD(m.d) + "</td></tr>"; }).join("") + '</tbody></table></div><p class="hint">Clôtures quotidiennes (Yahoo Finance, non officiel). Pas de lecture minute par minute.</p></section>';
    var pm = (G.pm || []).filter(function (p) { return (p.p >= 0.03 || p.q === p.ev) && pmUseful(p); }).slice(0, 15);
    var pmH = '<section class="gxsec"><h3>Marchés de prédiction (Polymarket)</h3>' + (pm.length ? '<div class="tbl"><table class="gxt"><thead><tr><th>Question</th><th class="r">Oui</th><th class="r">Volume</th></tr></thead><tbody>' + pm.map(function (p) { return '<tr><td><a href="https://polymarket.com/event/' + esc(p.slug) + '" target="_blank" rel="noopener">' + esc(pmLabel(p)) + '</a></td><td class="r num">' + Math.round(p.p * 100) + ' %</td><td class="r num">' + (p.vol ? fmtN(p.vol / 1e6, 1) + " M$" : "–") + "</td></tr>"; }).join("") + "</tbody></table></div>" : '<p class="hint">Aucune question pertinente ouverte.</p>') + '<p class="hint">Ce que paient des parieurs : un complément, jamais une confirmation d\'un fait.</p></section>';
    var adv = false ? Object.keys(G.adv).filter(function (k) { return ageDays(G.adv[k][1]) <= 21 && G.adv[k][0] >= 3; }).sort(function (a, b) { return G.adv[b][1] < G.adv[a][1] ? -1 : 1; }).slice(0, 10) : [];
    var ot = '<section class="gxsec"><h3>Autres signaux</h3><p><b>Avis de voyage américains relevés à 3 ou 4 sur 4 (21 derniers jours)</b> : ' + (adv.length ? adv.map(function (k) { return esc(ctyName(k)) + " (" + G.adv[k][0] + ", " + shortD(G.adv[k][1]) + ")"; }).join(", ") : "aucun") + '.</p><p><b>Séismes de magnitude 5,5 et plus (7 jours)</b> : ' + ((G.quakes || []).length ? G.quakes.slice(0, 5).map(function (q) { return "M" + fmt(q[2], 1) + " " + esc(q[3]) + " (" + shortD(q[4].slice(0, 10)) + ")"; }).join(" · ") : "aucun") + '.</p><p class="hint">Département d\'État américain ; USGS.</p></section>';
    if (L) setTimeout(function () { anaChart($("gxGpr"), [{ main: true, label: "GPR 7 j", color: "#f2b01e", width: 2, pts: gp.d.slice(-365).map(function (x) { return [x[0], x[2]]; }) }], { h: 200, dec: 0, tags: true }); }, 60);
    return gpr + gd + en + pmH + ot;
  }
  /* ---------- Géopolitique : routes maritimes détaillées et globe maison (29 nov. 2026) ----------
     Données : FMI PortWatch (passages de navires comptés par satellite : total, pétroliers, porte-conteneurs, tonnage ; publié
     chaque semaine), GDELT (points chauds, toutes les 15 min), USGS (séismes). Fond de carte : Natural Earth 1:110m
     (world-atlas, domaine public). Le globe est dessiné ici (d3-geo) : aucun site extérieur n'est intégré. Les positions
     des navires en temps réel (AIS) ne sont pas disponibles gratuitement sans compte : elles ne sont pas affichées. */
  function gxShipRows(n) { var s = AUTO && AUTO.shipping && AUTO.shipping.c && AUTO.shipping.c[n]; return s || []; }
  function gxShipCol(n, k) { var s = gxShipRows(n), av = function (a) { a = a.filter(function (x) { return typeof x === "number"; }); return a.length ? a.reduce(function (p, q) { return p + q; }, 0) / a.length : null; };
    var l7 = av(s.slice(-7).map(function (x) { return x[k]; })), base = av(s.slice(-67, -7).map(function (x) { return x[k]; })); return { a: l7, base: base, dev: base && l7 !== null && base >= 1 ? (l7 / base - 1) * 100 : null }; }
  function gxStraitOpen(n) {
    var x = gxStrait(n), s = gxShipRows(n); if (!x) return;
    var tk = gxShipCol(n, 2), ct = gxShipCol(n, 3), cap = gxShipCol(n, 4), G = geoData();
    var dos = GX_D.filter(function (d) { return d.st.indexOf(n) >= 0; });
    var h = '<div class="stats" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px">' +
      [["Navires par jour (7 j)", fmt(x.a, 0), x.base !== null ? "normale " + fmt(x.base, 0) : ""], ["Pétroliers par jour", tk.a === null ? "–" : fmt(tk.a, 1), tk.base !== null ? "normale " + fmt(tk.base, 1) : ""], ["Porte-conteneurs par jour", ct.a === null ? "–" : fmt(ct.a, 1), ct.base !== null ? "normale " + fmt(ct.base, 1) : ""], ["Tonnage par jour", cap.a === null ? "–" : fmtN(cap.a / 1000, 0) + " kt", cap.dev === null || (x.base !== null && x.base < 5) ? "" : gxSign(cap.dev, 0) + " % vs normale"]]
        .map(function (t) { return '<div class="stat"><small>' + t[0] + "</small><b>" + t[1] + "</b><small>" + t[2] + "</small></div>"; }).join("") + "</div>" +
      "<p>" + gxStraitTxt(x) + (x.dev !== null && !(x.base < 5) ? " : " + gxSign(x.dev, 0) + " % contre la moyenne des 60 jours précédents, " + gxSign(x.w, 0) + " % contre la semaine d'avant." : ".") + "</p>" +
      gxNormHtml(n) + gxAisHtml(n) + '<p><button type="button" class="chip" data-gxmtst="' + esc(n) + '">Voir les navires en direct (MarineTraffic)</button></p><div id="gxStMt"></div>' + '<div class="uchart" id="gxStCh"></div>' + gxIncHtml(n, 7, 8) +
      (dos.length ? "<h3>Dossiers concernés</h3><p>" + dos.map(function (d) { return '<button type="button" class="gxlink" data-gxdos="' + d.id + '">' + esc(d.t) + "</button>"; }).join(" · ") + "</p>" : "") +
      '<p class="hint">FMI PortWatch : passages comptés par satellite (signaux AIS), données quotidiennes publiées chaque semaine, du ' + shortD(s[0][0]) + " au " + shortD(x.last) + ". Une baisse ne prouve pas une perturbation : elle peut venir d'un détournement, d'une saison ou d'un retard de données.</p>";
    openDetail({ t: x.fr, val: fmt(x.a, 0) + " navires par jour", sub: "Passage maritime · semaine au " + shortD(x.last), extra: h, src: "FMI PortWatch" });
    setTimeout(function () { anaChart($("gxStCh"), [{ main: true, label: "Total", color: "#f2b01e", width: 2, pts: s.map(function (r) { return [r[0], r[1]]; }) }, { label: "Pétroliers", color: "#e5586c", width: 1.4, pts: s.map(function (r) { return [r[0], r[2]]; }) }, { label: "Conteneurs", color: "#5aa9e6", width: 1.4, pts: s.map(function (r) { return [r[0], r[3]]; }) }], { h: 220, dec: 0, tags: true }); }, 80);
  }
  /* ---------- État des passages contre la normale d'avant la crise (moyenne 2025, FMI PortWatch) et faits signalés ---------- */
  var GX_STK = { "Strait of Hormuz": /hormuz|ormuz|persian gulf|golfe persique|gulf of oman|golfe d'oman/i, "Bab el-Mandeb Strait": /bab.el.mandeb|red sea|mer rouge|houthis?|gulf of aden|golfe d'aden/i, "Suez Canal": /suez/i,
    "Malacca Strait": /malacca|singapore strait|détroit de singapour/i, "Taiwan Strait": /taiwan strait|détroit de ta[iï]wan/i, "Bosporus Strait": /bosp[ho]+r|black sea|mer noire|dardanel/i, "Kerch Strait": /kerch|kertch|sea of azov|mer d'azov/i,
    "Panama Canal": /panama canal|canal de panama/i, "Gibraltar Strait": /gibraltar/i, "Dover Strait": /english channel|strait of dover|pas de calais|la manche/i, "Korea Strait": /korea strait|tsushima/i, "Luzon Strait": /luzon strait|bashi channel/i,
    "Cape of Good Hope": /good hope|bonne-esp[ée]rance/i, "Oresund Strait": /[oø]resund|baltic sea|mer baltique/i, "Bering Strait": /bering/i };
  var GX_INC = /\b(ships?|tankers?|vessels?|cargo|freighters?|navires?|p[ée]troliers?|attacks?|attaqu\w*|strikes?|frappes?|seiz\w*|saisi\w*|drones?|missiles?|mines?|blockade|blocus|closed|closure|ferm\w*|burning|fire|flames|explosions?|navy|naval|warships?|convoys?|escort\w*|pira\w*|hijack\w*|shipping|transits?|ports?|boarded|harass\w*)\b/i;
  var GX_LV = { bloq: ["quasi bloqué", "#ff3b3b"], forte: ["fortement réduit", "#ef7d45"], red: ["réduit", "#f2b01e"], norm: ["normal", "#3ddc97"], haut: ["au-dessus de la normale", "#5aa9e6"], nil: ["trafic faible ou données insuffisantes", "#8d877a"] };
  function gxBase(n) { var b = AUTO && AUTO.shipping && AUTO.shipping.base; if (!b || !b.y || !b.y[n]) return null; return { y: b.y[n], m: (b.m || {})[n] || null, mois: b.mois }; }
  function gxLvl(n) {
    var x = gxStrait(n); if (!x || x.a === null) return null;
    var b = gxBase(n), tk = gxShipCol(n, 2), ct = gxShipCol(n, 3), ref = b ? b.y[0] : null, r = ref !== null && ref >= 5 ? x.a / ref : null, src = "2025";
    var rt = b && b.y[1] >= 3 && tk.a !== null ? tk.a / b.y[1] : null;
    if (r === null) { src = "60 j"; r = x.base !== null && x.base >= 5 && x.dev !== null ? 1 + x.dev / 100 : null; }
    var k = r === null ? "nil" : r < 0.15 ? "bloq" : r < 0.5 ? "forte" : r < 0.8 ? "red" : r <= 1.2 ? "norm" : "haut";
    return { n: n, x: x, b: b, tk: tk.a, ct: ct.a, k: k, t: GX_LV[k][0], c: GX_LV[k][1], r: r, rt: rt, src: src };
  }
  function gxInc(n, days) {
    var rx = GX_STK[n], L = (GJ && GJ.it) || []; if (!rx) return [];
    var lim = Date.now() - (days || 7) * 864e5, seen = {};
    return L.filter(function (x) { var s = x.t + " " + String(x.x || "").slice(0, 300); return Date.parse(x.ts) >= lim && rx.test(s) && GX_INC.test(s); })
      .filter(function (x) { var k = x.t.toLowerCase().slice(0, 50); if (seen[k]) return false; seen[k] = 1; return true; })
      .sort(function (a, b) { return Date.parse(b.ts) - Date.parse(a.ts); });
  }
  function gxPct(r) { return r === null || r === undefined ? "–" : gxSign((r - 1) * 100, 0) + " %"; }
  function gxNormHtml(n) {
    var l = gxLvl(n); if (!l) return "";
    var b = l.b, MO = ["", "janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
    return '<p><b>État :</b> <span style="color:' + l.c + '">● ' + l.t + "</span>" + (l.r !== null ? " · " + gxPct(l.r) + " contre " + (l.src === "2025" ? "la moyenne 2025 (avant la crise)" : "les 60 jours précédents (normale 2025 pas encore reçue)") : "") + "</p>" +
      (b ? '<div class="tbl"><table class="gxt"><thead><tr><th></th><th class="r">Semaine au ' + shortD(l.x.last) + '</th><th class="r">Moyenne 2025</th>' + (b.m ? '<th class="r">' + MO[b.mois] + " 2025</th>" : "") + '<th class="r">Écart vs 2025</th></tr></thead><tbody>' +
        [["Navires par jour", l.x.a, 0], ["Pétroliers par jour", l.tk, 1], ["Porte-conteneurs par jour", l.ct, 2]].map(function (t) { var v = b.y[t[2]]; return "<tr><td>" + t[0] + '</td><td class="r num">' + (t[1] === null ? "–" : fmt(t[1], 1)) + '</td><td class="r num">' + fmt(v, 1) + "</td>" + (b.m ? '<td class="r num">' + fmt(b.m[t[2]], 1) + "</td>" : "") + '<td class="r num">' + (t[1] === null || !(v >= 1) ? "–" : gxPct(t[1] / v)) + "</td></tr>"; }).join("") + "</tbody></table></div>" : "");
  }
  function gxIncHtml(n, days, max) {
    var L = gxInc(n, days); if (!GX_STK[n]) return "";
    return "<h3>Faits signalés (" + days + " jours, sources pro et officielles)</h3>" + (L.length ? '<ul class="gxlist">' + L.slice(0, max || 6).map(function (x) { return "<li><small>" + gxWhen(Date.parse(x.ts)) + " · " + esc(String(x.src || "").replace(/ (Monde|Politique|Économie)$/, "")) + '</small><br>' + gxFI(x) + "</li>"; }).join("") + "</ul>" : '<p class="hint">Aucun titre sur ce passage dans le journal (sources pro et officielles). Cela ne prouve pas qu\'il ne s\'est rien passé.</p>');
  }
  var GX_BOARD = ["Strait of Hormuz", "Bab el-Mandeb Strait", "Suez Canal", "Cape of Good Hope", "Malacca Strait", "Taiwan Strait", "Panama Canal", "Bosporus Strait", "Gibraltar Strait", "Dover Strait", "Korea Strait", "Luzon Strait"];
  function gxBoard() {
    return '<div class="gxboard">' + GX_BOARD.map(function (n) {
      var l = gxLvl(n); if (!l) return ""; var inc = gxInc(n, 3).length;
      return '<button type="button" class="gxbd" data-gxgo="' + esc(n) + '"><span class="gxbdn">' + esc(l.x.fr) + '</span><span class="gxbds" style="color:' + l.c + '">● ' + l.t + '</span><span class="num">' + fmt(l.x.a, 0) + " navires/j" + (l.r !== null ? " · " + gxPct(l.r) + (l.src === "2025" ? " vs 2025" : " vs 60 j") : "") + "</span>" +
        (l.rt !== null ? '<span class="num">pétroliers ' + fmt(l.tk, 0) + "/j · " + gxPct(l.rt) + " vs 2025</span>" : "") +
        (GX_AZ[n] && AIS ? gxAisZoneHtml(GX_AZ[n], 1) : "") + (GX_STK[n] ? (inc ? '<span class="gxbdi">⚠ ' + inc + " titre" + (inc > 1 ? "s" : "") + " en 72 h</span>" : '<span class="gxbdq">aucun titre en 72 h</span>') : "") + "</button>";
    }).join("") + gxBoardAis() + "</div>";
  }
  function gxCache() {
    var k = (AUTO.shipping ? AUTO.shipping.asof + (AUTO.shipping.base ? "b" : "") : "") + "|" + (GJ ? GJ.generated : "") + "|" + (AIS ? AIS.generated : "");
    if (GLB.ck === k) return GLB.cc; var lv = {}, inc = {};
    Object.keys((AUTO.shipping && AUTO.shipping.c) || {}).forEach(function (n) { var l = gxLvl(n); if (l) lv[n] = l; inc[n] = gxInc(n, 3).length; });
    GLB.ck = k; GLB.cc = { lv: lv, inc: inc }; return GLB.cc;
  }
  function gxGo(n) {
    var q = ((WMAP && WMAP.pts) || {})[n]; if (!q) return;
    GLB.auto = false; GLB.rot = [-q[3], Math.max(-60, Math.min(60, -q[2]))]; GLB.zoom = Math.max(GLB.zoom, 1.8);
    var b = document.querySelector('[data-gxglb="spin"]'); if (b) b.textContent = "Faire tourner";
    gxGlobeSel({ k: "st", n: n }); var cv = $("gxGlobe"); if (cv && cv.scrollIntoView) cv.scrollIntoView({ behavior: "smooth", block: "center" });
  }
  /* Grandes routes maritimes (tracés simplifiés passant en mer, pour situer les passages ; pas des trajectoires de navires) */
  var GX_LANES = [
    { n: "Asie – Europe par Suez", c: "#5aa9e6", p: [[122.5, 30.8], [120.6, 26.5], [119.8, 24.4], [117.5, 22.3], [114.5, 21.6], [110, 15], [106, 6.5], [104.3, 1.25], [102.5, 2.3], [100.3, 4], [97.5, 5.9], [92, 6], [85, 5.6], [80.5, 5.5], [75, 8], [66, 11.5], [58, 13], [51, 12.4], [45.5, 12], [43.4, 12.6], [42.2, 14.5], [40, 18], [37.6, 22], [35.3, 25.5], [33.8, 27.5], [32.55, 29.9], [32.35, 31.3], [30, 32.3], [25, 33.8], [18, 35.5], [12, 37.2], [8.5, 37.7], [3, 37.5], [-2, 36.4], [-5.6, 35.95], [-8, 36.4], [-9.8, 37.5], [-9.9, 43], [-7.5, 44.4], [-5.5, 48.2], [-2.5, 49.8], [1.4, 50.9], [3.6, 51.9]] },
    { n: "Golfe Persique – mer d'Arabie", c: "#e5586c", p: [[50.2, 26.8], [51.5, 26.9], [53.5, 26.4], [55.3, 26.4], [56.4, 26.5], [56.9, 25.9], [57.8, 24.8], [59.2, 23.4], [60.5, 21], [61, 17], [59, 14], [58, 13]] },
    { n: "Route du cap de Bonne-Espérance", c: "#f2b01e", p: [[80.5, 5.5], [72, -5], [60, -16], [52, -25], [42, -33], [30, -36], [20, -36.2], [15, -32], [10, -22], [4, -10], [-6, -1], [-14, 6], [-19, 14], [-19.5, 24], [-15.5, 31], [-11.5, 36], [-9.8, 37.5]] },
    { n: "Golfe – Cap (pétroliers)", c: "#e5586c", p: [[60.5, 21], [60, 10], [56, 0], [50, -12], [45.5, -24], [42, -33]] },
    { n: "Transpacifique", c: "#5aa9e6", p: [[122.5, 30.8], [128, 31.5], [134, 33], [140, 34.6], [150, 37], [165, 41], [180, 44], [-165, 45], [-145, 42], [-130, 37], [-122, 34.5], [-118.3, 33.7]] },
    { n: "Asie – Amériques par Panama", c: "#5aa9e6", p: [[-118.3, 33.7], [-112, 25], [-104, 16], [-92, 11], [-84, 7], [-79.6, 8.6], [-79.6, 9.2], [-79.9, 9.6], [-78.5, 12], [-76, 15], [-74.5, 17.8], [-73.6, 20], [-73.2, 22.5], [-74, 26], [-75.5, 32], [-74, 38], [-73.9, 40.4]] },
    { n: "Golfe du Mexique – Panama", c: "#f2b01e", p: [[-94.7, 29.3], [-91, 26], [-86.5, 23], [-85.2, 21.6], [-83, 17.5], [-80.5, 12], [-79.9, 9.6]] },
    { n: "Atlantique Nord", c: "#5aa9e6", p: [[-73.9, 40.4], [-65, 41], [-50, 43], [-35, 46], [-20, 48], [-10, 48.5], [-5.5, 48.2]] },
    { n: "Mer Noire – Méditerranée", c: "#e5586c", p: [[37.75, 44.6], [36, 44], [33, 43.3], [30.5, 42.2], [29.2, 41.35], [29.0, 41.0], [28.2, 40.7], [26.9, 40.4], [26.4, 40.1], [26.1, 39.6], [25.6, 38.5], [24.5, 37.2], [23.2, 35.9], [20, 35.5], [15, 36.2], [12, 37.2]] },
    { n: "Baltique – mer du Nord", c: "#e5586c", p: [[28.6, 60.25], [27, 60], [24.5, 59.75], [22, 59.4], [20.5, 58.2], [19.5, 56.5], [17, 55.5], [14.5, 55.2], [12.9, 55.4], [12.7, 55.9], [12.0, 56.5], [11.3, 57.4], [10.3, 57.9], [8.5, 57.8], [6, 56.5], [4.5, 54], [3.6, 51.9]] },
    { n: "Corée et Japon – Chine", c: "#5aa9e6", p: [[129.1, 35.0], [129.0, 34.2], [127, 33], [124.5, 31.8], [122.5, 30.8]] },
    { n: "Australie – Asie par Lombok", c: "#f2b01e", p: [[118.6, -20.2], [117.5, -15], [116, -10.5], [115.75, -8.9], [116.6, -6], [118.2, -2.5], [119.2, 1.5], [121.5, 6], [121.5, 12.5], [120.6, 17], [120.8, 21.2], [121.8, 25], [122.5, 30.8]] }];
  var GLB = { rot: [-45, -22], zoom: 1, auto: true, lay: { st: 1, ais: 1, off: 1, inc: 1, inf: 1, cvn: 1, risk: 0, names: 1, lanes: 1, hot: 0, eq: 0 }, hit: [], sel: null, raf: 0, p: null, land: null, per: 2 };
  function gxScript(src) { return new Promise(function (res, rej) { var s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); }); }
  function gxGlobeLib() {
    if (GLB.p) return GLB.p;
    GLB.p = (window.d3 && window.d3.geoOrthographic ? Promise.resolve() : gxScript("https://cdn.jsdelivr.net/npm/d3@7.9.0/dist/d3.min.js"))
      .then(function () { return window.topojson ? 0 : gxScript("https://cdn.jsdelivr.net/npm/topojson-client@3.1.0/dist/topojson-client.min.js"); })
      .then(function () { return Promise.all([fetch("https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/countries-110m.json").then(function (r) { return r.json(); }), gxRef().catch(function () { return null; })]); })
      .then(function (a) { var w = a[0]; GLB.land = window.topojson.feature(w, w.objects.land); GLB.cty = window.topojson.feature(w, w.objects.countries); GLB.bor = window.topojson.mesh(w, w.objects.countries, function (x, y) { return x !== y; }); })
      .catch(function (e) { GLB.p = null; throw e; });
    return GLB.p;
  }
  function gxGlobeHtml() {
    var lay = [["st", "Détroits"], ["lanes", "Routes maritimes"], ["inf", "Pipelines et terminaux"], ["ais", "Navires (AIS)"], ["cvn", "Porte-avions US"], ["names", "Noms et capitales"], ["risk", "Activité par pays"], ["inc", "Faits signalés"], ["off", "Incidents officiels"]], sh = AUTO.shipping || {};
    return '<section class="gxsec gxmap">' +
      '<p class="hint" hidden>Données FMI PortWatch au ' + shortD(sh.asof || "") + ' (comptage par satellite publié chaque semaine, avec environ une semaine de retard : ce n\'est pas du temps réel). Normale = moyenne 2025' + (sh.base ? "" : " (pas encore reçue : comparaison provisoire aux 60 jours précédents)") + '. Seuils : moins de 15 % de la normale = quasi bloqué, moins de 50 % = fortement réduit, moins de 80 % = réduit. Titres = journal des sources pro et officielles. Touchez un passage pour le voir sur le globe.</p>' +
      '<div class="gxcfw">' + gxCtyFiltersHtml() + '</div><div class="gxglay">' + lay.map(function (l) { return '<label><input type="checkbox" data-gxlay="' + l[0] + '"' + (GLB.lay[l[0]] ? " checked" : "") + "> " + l[1] + "</label>"; }).join("") +
      '<span class="gxgbtn"><button type="button" class="btn" data-gxglb="in" aria-label="Zoomer">+</button><button type="button" class="btn" data-gxglb="out" aria-label="Dézoomer">−</button><button type="button" class="btn" data-gxglb="spin">' + (GLB.auto ? "Arrêter la rotation" : "Faire tourner") + '</button><button type="button" class="btn" data-gxglb="mode">' + (GLB.mode === "plan" ? "Voir le globe" : "Carte plane (surfaces réelles)") + '</button></span></div>' +
      '<p class="hint" id="gxMode">' + gxModeTxt() + "</p>" + '<div class="gxgwrap"><canvas id="gxGlobe" aria-label="Globe des passages maritimes et des points chauds"></canvas><div class="gxgtip" id="gxGtip" hidden></div></div>' +
      '<div class="gxgleg" id="gxLeg">' + gxLegend() + '</div>' +
      '<div id="gxGsel" class="gxgsel"><p class="hint">Touchez un passage ou un point chaud pour son détail. Faites glisser pour tourner le globe.</p></div>' +
      '<p class="hint">Taille d\'un passage = navires par jour (moyenne 7 j, FMI PortWatch, semaine au ' + shortD(AUTO.shipping ? AUTO.shipping.asof : "") + "). Navires : positions réelles émises par les navires (AIS, aisstream.io), relevées par le robot " + (AIS ? (gxAisAge() < 2 ? "à l'instant" : "il y a " + gxAisAge() + " min") + " dans les zones encadrées" : "— pas encore branché (clé à créer)") + " ; une flèche indique le cap, un rond creux un navire à l'arrêt. Fond de carte Natural Earth.</p></section>";
  }
  function gxLegend() {
    var L = [], a = function (k, h) { if (GLB.lay[k]) L.push(h); };
    a("st", '<span><i class="bq"></i>quasi bloqué</span><span><i class="fr"></i>fortement réduit</span><span><i class="mid"></i>réduit</span><span><i class="nm"></i>normal</span><span><i class="ring"></i>taille normale 2025</span>');
    a("lanes", '<span><i class="ol" style="border-top-color:#5aa9e6"></i>route conteneurs</span><span><i class="ol" style="border-top-color:#e5586c"></i>route pétrole et gaz</span><span><i class="ol" style="border-top-color:#f2b01e"></i>route vrac et détour</span>');
    a("inf", '<span><i class="ol"></i>oléoduc</span><span><i class="gz"></i>gazoduc</span><span><i class="sq"></i>terminal, raffinerie, port</span><span><i class="ev"></i>touché (72 h)</span>');
    a("ais", '<span><i class="tk"></i>pétrolier</span><span><i class="ct"></i>cargo</span><span><i class="ot"></i>autre navire</span><span><i class="ot" style="background:none;border:1.5px solid #ff3b3b"></i>navire sous sanctions</span>');
    a("cvn", '<span><b class="gxtri" style="color:#f6f1e6">▲</b>porte-avions US (zone)</span>');
    a("risk", '<span><i class="rk"></i>pays très cité (72 h)</span>'); a("inc", '<span><b class="gxtri">▲</b>titre en 72 h</span>'); a("off", '<span><b class="gxtri" style="color:#c77dff">◆</b>incident officiel</span>');
    return L.join("");
  }
  function gxModeTxt() { return GLB.mode === "plan" ? "Carte plane à surfaces réelles (projection Equal Earth) : chaque pays garde sa vraie superficie, les formes près des pôles sont un peu étirées. Faites glisser pour déplacer, + et − pour zoomer." : "Globe : les pays proches du bord paraissent écrasés (effet de perspective). Pour comparer les vraies surfaces, passez en « Carte plane (surfaces réelles) »."; }
  function gxGlobeStart() {
    var cv = $("gxGlobe"); if (!cv) return;
    cv.parentNode.classList.add("load");
    gxGlobeLib().then(function () { cv.parentNode.classList.remove("load"); gxGlobeBind(cv); gxGlobeLoop(); })
      .catch(function () { cv.parentNode.innerHTML = '<p class="hint">Le globe n\'a pas pu être chargé (bibliothèque ou fond de carte injoignable). Les données restent dans le tableau ci-dessous.</p>'; });
  }
  function gxReq(fast) { if (fast) GLB.busy = Date.now(); if (GLB.rq) return; GLB.rq = requestAnimationFrame(function () { GLB.rq = 0; gxGlobeDraw(); }); clearTimeout(GLB.idle); GLB.idle = setTimeout(function () { GLB.busy = 0; gxGlobeDraw(); }, 260); }
  function gxGlobeLoop() {
    cancelAnimationFrame(GLB.raf);
    var last = 0, step = function (ts) { var cv = $("gxGlobe"); if (!cv || !cv.isConnected) return; var busy = Date.now() - (GLB.busy || 0) < 250;
      if (!busy && (!ts || ts - last >= 40)) { last = ts || 0; if (GLB.auto && GLB.mode !== "plan" && !document.hidden) GLB.rot[0] += 0.3; gxGlobeDraw(); }
      if (GLB.auto || (GLB.lay.st && GLB.pulse)) GLB.raf = requestAnimationFrame(step); };
    step();
  }
  function gxGlobeDraw() {
    var cv = $("gxGlobe"); if (!cv || !GLB.land || !window.d3) return;
    var d3 = window.d3, dpr = Math.min(2, window.devicePixelRatio || 1), W = cv.clientWidth || 600, flat = GLB.mode === "plan", H = flat ? Math.min(Math.round(W * 0.56), 620) : Math.min(W, 560);
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.height = H + "px"; }
    var ctx = cv.getContext("2d"); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    var R = Math.min(W, H) / 2 - 6, pr, ctr = [-GLB.rot[0], -GLB.rot[1]];
    if (flat) { pr = d3.geoEqualEarth().rotate([GLB.rot[0], 0]); pr.fitSize([W - 8, H - 8], { type: "Sphere" }); pr.scale(pr.scale() * GLB.zoom).translate([W / 2, H / 2]); var p0 = pr([ctr[0], GLB.zoom > 1 ? ctr[1] : 0]); pr.translate([W - p0[0], H - p0[1]]); }
    else pr = d3.geoOrthographic().scale(R * GLB.zoom).translate([W / 2, H / 2]).rotate(GLB.rot).clipAngle(90);
    var path = d3.geoPath(pr, ctx);
    var vis = flat ? function () { return true; } : function (lon, lat) { return d3.geoDistance([lon, lat], ctr) < Math.PI / 2 - 0.02; };
    ctx.beginPath(); path({ type: "Sphere" }); ctx.fillStyle = "#0b1420"; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = "#26231e"; ctx.stroke();
    ctx.beginPath(); path(d3.geoGraticule10()); ctx.strokeStyle = "rgba(255,255,255,.05)"; ctx.lineWidth = 0.6; ctx.stroke();
    ctx.beginPath(); path(GLB.land); ctx.fillStyle = "#2c2924"; ctx.fill(); ctx.strokeStyle = "#57534a"; ctx.lineWidth = 0.7; ctx.stroke();
    GLB.pr = pr; GLB.fast = Date.now() - (GLB.busy || 0) < 250; GLB.pulse = 0; if (GLB.zoom >= 2.6) gxLoad50(); gxDrawCountries(ctx, path);
    if (GLB.lay.lanes) { ctx.lineWidth = 1.2; ctx.globalAlpha = 0.55; GX_LANES.forEach(function (l) { ctx.beginPath(); path({ type: "LineString", coordinates: l.p }); ctx.strokeStyle = l.c; ctx.stroke(); }); ctx.globalAlpha = 1; }
    GLB.lbl = [];
    var G = geoData(), hit = [];
    var P = (WMAP && WMAP.pts) || {}, CC = gxCache(), T = performance.now() / 1000, rad = function (v) { return 3 + Math.min(11, Math.sqrt(Math.max(0, v || 0)) * 0.75); };
    if (GLB.lay.ais || GLB.lay.st) { ctx.setLineDash([2, 3]); ctx.strokeStyle = "rgba(242,176,30,.35)"; ctx.lineWidth = 1;
      GX_ZONES.forEach(function (z) { var b = z[2]; if (!vis((b[0][1] + b[1][1]) / 2, (b[0][0] + b[1][0]) / 2)) return; ctx.beginPath(); path({ type: "LineString", coordinates: [[b[0][1], b[0][0]], [b[1][1], b[0][0]], [b[1][1], b[1][0]], [b[0][1], b[1][0]], [b[0][1], b[0][0]]] }); ctx.stroke(); }); ctx.setLineDash([]); }
    if (GLB.lay.ais && AIS && AIS.zones && !GLB.fast) {
      Object.keys({}).forEach(function (k) { var b = AIS.zones[k].b; if (!vis((b[0][1] + b[1][1]) / 2, (b[0][0] + b[1][0]) / 2)) return; ctx.beginPath(); path({ type: "LineString", coordinates: [[b[0][1], b[0][0]], [b[1][1], b[0][0]], [b[1][1], b[1][0]], [b[0][1], b[1][0]], [b[0][1], b[0][0]]] }); ctx.stroke(); });
      var zz = 1.2 + 0.45 * Math.min(4, GLB.zoom);
      (AIS.v || []).forEach(function (v, i) {
        if (!vis(v[2], v[1])) return; var p = pr([v[2], v[1]]), col = GX_AKC[gxAk(v[5])][1], st = typeof v[3] === "number" && v[3] < 0.5;
        ctx.save(); ctx.translate(p[0], p[1]);
        if (st || typeof v[4] !== "number" || v[4] >= 360) { ctx.beginPath(); ctx.arc(0, 0, zz, 0, 7); if (st) { ctx.strokeStyle = col; ctx.lineWidth = 1; ctx.stroke(); } else { ctx.fillStyle = col; ctx.fill(); } }
        else { ctx.rotate(v[4] * Math.PI / 180); ctx.beginPath(); ctx.moveTo(0, -zz * 2.2); ctx.lineTo(zz, zz * 1.2); ctx.lineTo(-zz, zz * 1.2); ctx.closePath(); ctx.fillStyle = col; ctx.fill(); }
        ctx.restore(); if (v[11]) { ctx.beginPath(); ctx.arc(p[0], p[1], zz + 4, 0, 7); ctx.strokeStyle = "#ff3b3b"; ctx.lineWidth = 1.6; ctx.stroke(); hit.push({ x: p[0], y: p[1], r: 8, k: "v", i: i }); }
        if (GLB.zoom >= 1.5) hit.push({ x: p[0], y: p[1], r: 5, k: "v", i: i });
      });
    }
    var UV = AUTO && AUTO.usni; if (GLB.lay.cvn && UV) UV.c.forEach(function (c, i) { if (c.lat === null || !vis(c.lon, c.lat)) return; var p = pr([c.lon, c.lat]); ctx.beginPath(); ctx.moveTo(p[0], p[1] - 8); ctx.lineTo(p[0] + 6, p[1] + 5); ctx.lineTo(p[0] - 6, p[1] + 5); ctx.closePath(); ctx.fillStyle = "#f6f1e6"; ctx.fill(); ctx.strokeStyle = "#0b1420"; ctx.lineWidth = 1; ctx.stroke(); gxLabel(ctx, c.hull, p[0] + 8, p[1] + 4, "600 10px IBM Plex Sans, sans-serif", "#f6f1e6"); hit.push({ x: p[0], y: p[1], r: 10, k: "cvn", i: i }); });
    var NV = gxNav();
    if (GLB.lay.off && NV && NV.asam) NV.asam.forEach(function (a, i) { if (a.lat === null || a.lon === null || !vis(a.lon, a.lat) || Date.now() - Date.parse(a.d) > 90 * 864e5) return; var p = pr([a.lon, a.lat]); ctx.beginPath(); ctx.moveTo(p[0], p[1] - 6); ctx.lineTo(p[0] + 5, p[1]); ctx.lineTo(p[0], p[1] + 6); ctx.lineTo(p[0] - 5, p[1]); ctx.closePath(); ctx.fillStyle = "#c77dff"; ctx.fill(); hit.push({ x: p[0], y: p[1], r: 8, k: "asam", i: i }); });
    gxDrawInfra(ctx, path, pr, vis, hit);
    if (GLB.lay.st) {
      Object.keys((AUTO.shipping && AUTO.shipping.c) || {}).forEach(function (n) {
        var q = P[n], l = CC.lv[n], x = l && l.x; if (!q || !x || !vis(q[3], q[2])) return;
        var p = pr([q[3], q[2]]), r = rad(x.a), col = l.c;
        if (l.b && l.b.y[0] >= 5) { ctx.setLineDash([2, 3]); ctx.beginPath(); ctx.arc(p[0], p[1], rad(l.b.y[0]), 0, 7); ctx.strokeStyle = "rgba(217,209,191,.55)"; ctx.lineWidth = 1; ctx.stroke(); ctx.setLineDash([]); }
        if (l.k === "bloq" || l.k === "forte") { GLB.pulse = 1; var ph = (T * 0.6) % 1; ctx.beginPath(); ctx.arc(p[0], p[1], r + 3 + ph * 12, 0, 7); ctx.strokeStyle = col; ctx.globalAlpha = 0.8 * (1 - ph); ctx.lineWidth = 1.6; ctx.stroke(); ctx.globalAlpha = 1; }
        ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 7); ctx.fillStyle = col + "40"; ctx.fill(); ctx.lineWidth = GLB.sel && GLB.sel.n === n ? 2.6 : 1.5; ctx.strokeStyle = col; ctx.stroke();
        if (GLB.lay.inc && CC.inc[n]) { var tx = p[0] + r * 0.7, ty = p[1] - r - 4; ctx.beginPath(); ctx.moveTo(tx, ty - 7); ctx.lineTo(tx + 6, ty + 3); ctx.lineTo(tx - 6, ty + 3); ctx.closePath(); ctx.fillStyle = "#ff3b3b"; ctx.fill(); ctx.fillStyle = "#fff"; ctx.font = "bold 8px IBM Plex Sans, sans-serif"; ctx.fillText("!", tx - 1.5, ty + 2); }
        if (GX_BOARD.indexOf(n) >= 0 || GLB.zoom >= 1.8) gxLabel(ctx, x.fr.replace(/^Détroit (de la |de |d')/, "").replace(/^Canal (de |du )/, "").replace(/ \(mer Rouge\)/, ""), p[0] + r + 3, p[1] + 4, "600 11px IBM Plex Sans, sans-serif", "rgba(246,241,230,.92)");
        hit.push({ x: p[0], y: p[1], r: r + 5, k: "st", n: n });
      });
    }
    gxDrawLabels(ctx, pr, vis);
    GLB.hit = hit;
  }
  function gxGlobePick(cv, ev, extra) {
    var b = cv.getBoundingClientRect(), x = ev.clientX - b.left, y = ev.clientY - b.top, best = null, bd = 1e9;
    GLB.hit.forEach(function (h) { var d = Math.hypot(h.x - x, h.y - y); if (d < h.r + (extra || 0) && d < bd) { bd = d; best = h; } }); return best;
  }
  function gxGlobeSel(h) {
    var box = $("gxGsel"), G = geoData(); if (!box) return; GLB.sel = h;
    if (!h) { GLB.selC = null; box.innerHTML = '<p class="hint">Touchez un pays, un détroit, une route, un pipeline, un terminal ou une zone encadrée pour sa fiche. Pincez à deux doigts (ou molette, double-clic, + et −) pour zoomer.</p>'; return; }
    if (h.k === "lane") { box.innerHTML = "<b>" + esc(h.l.n) + "</b> · " + esc(GX_LANE_D[h.l.n] || ""); gxLaneOpen(h.l); return; }
    if (h.k === "zone") { box.innerHTML = "<b>" + esc(h.z[1]) + "</b> · zone de surveillance"; gxZoneOpen(h.z); return; }
    if (h.k === "cty") { gxCtyOpen(h.a3); GLB.selC = h.a3; var cc = gxC(h.a3), ss = gxCtyStats()[h.a3]; box.innerHTML = "<b>" + cc.f + " " + esc(cc.n) + "</b> · " + esc(cc.sr || cc.r) + (cc.cap ? " · capitale " + esc(cc.cap) : "") + (cc.km2 ? " · " + fmtN(cc.km2, 0) + " km²" : "") + (ss ? ' · <span style="color:' + GX_RL[ss.lv][1] + '">' + GX_RL[ss.lv][0] + "</span> (" + ss.n72 + " titres en 72 h)" : "") + ' · <button type="button" class="gxlink" data-gxcty="' + h.a3 + '">fiche du pays ›</button>'; gxGlobeDraw(); return; }
    if (h.k === "inf") { var ii = REF.inf.it.filter(function (x) { return x.id === h.id; })[0], ev = gxInfLive()[h.id]; box.innerHTML = "<b>" + esc(ii.n) + "</b> · " + esc(ii.ty) + " · " + (GX_IMP[ii.imp] || "") + (ev ? ' · <span class="gxbdi">⚠ ' + esc(ev[0].ity) + " (72 h) : " + esc(ev[0].title) + "</span>" : "") + ' · <button type="button" class="gxlink" data-gxinf="' + h.id + '">fiche ›</button>'; return; }
    if (h.k === "st") { var x = gxStrait(h.n); box.innerHTML = "<b>" + esc(x.fr) + "</b> <small>· données au " + shortD(x.last) + " (FMI PortWatch, publiées chaque semaine)</small>" + gxNormHtml(h.n) + gxAisHtml(h.n) + gxIncHtml(h.n, 7, 4) + '<p><button type="button" class="gxlink" data-gxst="' + esc(h.n) + '">fiche complète et courbe 60 jours ›</button></p>'; }
    else if (h.k === "cvn") { var cv_ = AUTO.usni.c[h.i]; box.innerHTML = "<b>" + esc(cv_.n) + "</b> (" + esc(cv_.hull) + ") · " + esc(cv_.zone || "") + " · USNI, " + shortD(AUTO.usni.asof) + (cv_.ev ? '<br><small>« ' + esc(cv_.ev.slice(0, 200)) + " »</small>" : "") + ' · <a href="' + esc(AUTO.usni.l) + '" target="_blank" rel="noopener">article ↗</a>'; }
    else if (h.k === "v" && AIS.v[h.i] && AIS.v[h.i][11]) { var vs_ = AIS.v[h.i]; box.innerHTML = '<b style="color:#ff5c4f">Navire sous sanctions américaines</b> · ' + esc(vs_[11][0]) + " · programme " + esc(vs_[11][1]) + " · vu le " + gxWhen(Date.parse(vs_[7])) + " · MMSI " + esc(String(vs_[0])) + " <small>(liste OFAC SDN + position AIS réelle)</small>"; }
    else if (h.k === "v") { var v = AIS.v[h.i], kk = GX_AKC[gxAk(v[5])], zn = AIS.zones[v[8]]; box.innerHTML = v ? "<b>" + esc(v[6] || "Navire sans nom") + '</b> <span style="color:' + kk[1] + '">● ' + kk[0] + "</span> · " + (typeof v[3] === "number" ? fmt(v[3], 1) + " nœuds" + (v[3] < 0.5 ? " (à l'arrêt)" : "") : "vitesse inconnue") + (typeof v[4] === "number" && v[4] < 360 ? " · cap " + Math.round(v[4]) + "°" : "") + (v[10] ? " · destination annoncée : " + esc(v[10]) : "") + " · vu le " + gxWhen(Date.parse(v[7])) + (zn ? " · zone : " + esc(zn.fr) : "") + " · MMSI " + esc(String(v[0])) + ' <small>(position réelle émise par le navire, AIS via aisstream.io)</small>' : ""; }
    else if (h.k === "asam") { var a = gxNav().asam[h.i]; box.innerHTML = a ? "<b>" + esc(a.h || "Acte hostile") + "</b> · " + shortD(a.d) + (a.v ? " · " + esc(a.v) : "") + "<br>" + esc(a.t) + ' <small>(source officielle : NGA, ASAM ' + esc(a.ref) + ")</small>" : ""; }
    gxGlobeDraw();
  }
  /* Zones de surveillance (mêmes cadres que le robot AIS) : toujours dessinées et touchables, même sans navires reçus */
  var GX_ZONES = [["hormuz", "Détroit d'Ormuz", [[25.2, 55.4], [27.2, 57.6]], "Strait of Hormuz"], ["fujairah", "Golfe d'Oman (Fujaïrah, attente)", [[24.0, 56.2], [25.4, 58.0]], "Strait of Hormuz"],
    ["bab", "Bab el-Mandeb", [[11.8, 42.6], [13.4, 44.0]], "Bab el-Mandeb Strait"], ["suez", "Canal de Suez", [[29.8, 32.2], [31.4, 32.7]], "Suez Canal"], ["malacca", "Détroit de Singapour (Malacca)", [[1.0, 103.4], [1.6, 104.5]], "Malacca Strait"],
    ["taiwan", "Détroit de Taïwan", [[23.0, 118.8], [25.3, 120.6]], "Taiwan Strait"], ["bosph", "Bosphore", [[40.95, 28.9], [41.25, 29.15]], "Bosporus Strait"], ["darda", "Dardanelles", [[40.0, 26.15], [40.45, 26.75]], "Bosporus Strait"],
    ["novo", "Mer Noire : Novorossiisk", [[44.5, 37.6], [44.8, 38.0]], "Kerch Strait"], ["odesa", "Mer Noire : Odessa", [[46.2, 30.6], [46.65, 31.1]], "Bosporus Strait"], ["kerch", "Détroit de Kertch", [[44.95, 36.35], [45.45, 36.8]], "Kerch Strait"],
    ["gib", "Détroit de Gibraltar", [[35.8, -5.9], [36.2, -5.2]], "Gibraltar Strait"], ["panama", "Canal de Panama", [[8.85, -79.95], [9.45, -79.5]], "Panama Canal"], ["dover", "Pas de Calais", [[50.85, 1.2], [51.2, 1.75]], "Dover Strait"],
    ["primorsk", "Baltique : golfe de Finlande (Primorsk, Oust-Louga)", [[59.5, 27.8], [60.5, 29.2]], "Oresund Strait"], ["danish", "Baltique : Grand Belt et Øresund", [[54.9, 10.7], [56.2, 12.8]], "Oresund Strait"],
    ["murmansk", "Arctique : Mourmansk", [[68.8, 32.8], [69.4, 33.8]], "Bering Strait"], ["bering", "Arctique : détroit de Béring", [[64.8, -170.5], [66.6, -167.5]], "Bering Strait"], ["cape", "Cap de Bonne-Espérance", [[-35.2, 17.6], [-33.6, 20.2]], "Cape of Good Hope"]];
  var GX_LANE_D = { "Asie – Europe par Suez": "Conteneurs et produits manufacturés entre la Chine et l'Europe ; passe par Malacca, Bab el-Mandeb, Suez et Gibraltar.",
    "Golfe Persique – mer d'Arabie": "Pétrole brut et GNL du Golfe (Arabie saoudite, Irak, Koweït, Émirats, Qatar, Iran) ; tout passe par le détroit d'Ormuz.",
    "Route du cap de Bonne-Espérance": "Détour par l'Afrique quand la mer Rouge est dangereuse : 10 à 14 jours de plus, fret et assurances plus chers.",
    "Golfe – Cap (pétroliers)": "Pétroliers du Golfe vers l'Europe et les Amériques sans passer par Suez.", "Transpacifique": "Conteneurs entre l'Asie et la côte ouest des États-Unis.",
    "Asie – Amériques par Panama": "Conteneurs et GNL entre l'Asie et la côte est américaine ; dépend du niveau d'eau du canal de Panama.", "Golfe du Mexique – Panama": "Pétrole, GNL et céréales américains vers l'Asie.",
    "Atlantique Nord": "Échanges entre l'Europe et l'Amérique du Nord.", "Mer Noire – Méditerranée": "Céréales ukrainiennes et russes, pétrole russe et kazakh ; passe par le Bosphore et les Dardanelles.",
    "Baltique – mer du Nord": "Pétrole russe des ports de Primorsk et d'Oust-Louga ; zone de la « flotte fantôme » sous sanctions.", "Corée et Japon – Chine": "Commerce régional en Asie du Nord-Est.",
    "Australie – Asie par Lombok": "Minerai de fer, charbon et GNL australiens vers l'Asie ; passe par les détroits indonésiens et de Luçon." };
  function gxLaneOpen(l) {
    var P = (WMAP && WMAP.pts) || {}, near = Object.keys(P).filter(function (n) { var q = P[n]; return l.p.some(function (a) { return Math.abs(a[0] - q[3]) < 2.2 && Math.abs(a[1] - q[2]) < 2.2; }); });
    var inf = ((REF.inf && REF.inf.it) || []).filter(function (i) { return i.pt && l.p.some(function (a) { return Math.abs(a[0] - i.pt[0]) < 2.5 && Math.abs(a[1] - i.pt[1]) < 2.5; }); }), live = gxInfLive();
    var h = "<p>" + esc(GX_LANE_D[l.n] || "") + "</p><h3>Passages sur cette route</h3>" + (near.length ? '<ul class="gxlist">' + near.map(function (n) { var lv = gxLvl(n); return '<li><button type="button" class="gxlink" data-gxst="' + esc(n) + '">' + esc(shipName(n).fr) + "</button>" + (lv ? ' <span style="color:' + lv.c + '">● ' + lv.t + "</span> · " + fmt(lv.x.a, 0) + " navires/j" + (lv.r !== null ? " (" + gxPct(lv.r) + " vs " + (lv.src === "2025" ? "2025" : "60 j") + ")" : "") : "") + (gxInc(n, 3).length ? ' <span class="gxbdi">⚠ ' + gxInc(n, 3).length + " titre(s) en 72 h</span>" : "") + "</li>"; }).join("") + "</ul>" : '<p class="hint">Aucun passage suivi sur ce tracé.</p>') +
      (inf.length ? "<h3>Ports et terminaux sur la route</h3><p>" + inf.map(function (i) { return '<button type="button" class="gxlink" data-gxinf="' + i.id + '">' + esc(i.n) + "</button>" + (live[i.id] ? " ⚠" : ""); }).join(" · ") + "</p>" : "") +
      '<p class="hint">Tracé simplifié pour situer la route (pas une trajectoire réelle). État des passages : FMI PortWatch (semaine au ' + shortD(AUTO.shipping ? AUTO.shipping.asof : "") + ") et titres pro et officiels.</p>";
    openDetail({ t: l.n, val: "Route maritime", sub: near.map(function (n) { return shipName(n).fr; }).slice(0, 4).join(" · "), extra: h, src: "Géopolitique" });
  }
  function gxZoneOpen(z) {
    var n = z[3], lv = gxLvl(n), inc = gxInc(n, 7);
    var h = (AIS && AIS.zones && AIS.zones[z[0]] ? gxAisZoneHtml(z[0]) : '<p class="hint">Navires en direct (AIS) : pas encore reçus (clé aisstream à ranger dans le dépôt macro-forex).</p>') +
      (lv ? '<h3>Passage le plus proche : ' + esc(lv.x.fr) + "</h3>" + gxNormHtml(n) : "") + gxIncHtml(n, 7, 6) + (lv ? '<p><button type="button" class="chip" data-gxst="' + esc(n) + '">Fiche du passage et courbe 60 jours</button></p>' : "");
    openDetail({ t: z[1], val: "Zone de surveillance", sub: lv ? lv.t : "", extra: h, src: "Géopolitique" });
  }
  function gxXY(cv, e) { var b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; }
  function gxPickLane(x, y, tol) {
    if (!GLB.lay.lanes || !GLB.pr) return null; var best = null, bd = tol || 6;
    GX_LANES.forEach(function (l) { var P2 = l.p.map(function (q) { return GLB.pr(q); }); for (var k = 1; k < P2.length; k++) { var A = P2[k - 1], B = P2[k]; if (!A || !B || Math.abs(A[0] - B[0]) > 300) continue; if (GLB.mode !== "plan" && !(window.d3.geoDistance(l.p[k], [-GLB.rot[0], -GLB.rot[1]]) < Math.PI / 2)) continue; var dx = B[0] - A[0], dy = B[1] - A[1], l2 = dx * dx + dy * dy, tt = l2 ? Math.max(0, Math.min(1, ((x - A[0]) * dx + (y - A[1]) * dy) / l2)) : 0, d = Math.hypot(x - A[0] - tt * dx, y - A[1] - tt * dy); if (d < bd) { bd = d; best = l; } } });
    return best ? { k: "lane", l: best } : null;
  }
  function gxPickZone(cv, e) {
    if (!GLB.pr) return null; var ll = GLB.pr.invert(gxXY(cv, e)); if (!ll || isNaN(ll[0])) return null;
    var z = GX_ZONES.filter(function (z) { var b = z[2]; return ll[1] >= b[0][0] && ll[1] <= b[1][0] && ll[0] >= b[0][1] && ll[0] <= b[1][1]; })[0];
    return z ? { k: "zone", z: z } : null;
  }
  /* Ce qu'il y a sous le doigt : point (détroit, terminal, navire…), puis pipeline, route, zone, pays */
  function gxPickAll(cv, e, touch) {
    var xy = gxXY(cv, e), h = gxGlobePick(cv, e, touch ? 10 : 0);
    return h || gxPickLine(xy[0], xy[1], touch ? 14 : 7) || gxPickLane(xy[0], xy[1], touch ? 12 : 6) || gxPickZone(cv, e) || gxPickCty(cv, e);
  }
  function gxGlobeBind(cv) {
    if (cv._b) return; cv._b = 1; var drag = null, pts = {}, pinch = null, hovT = 0;
    var npts = function () { return Object.keys(pts).length; };
    cv.addEventListener("pointerdown", function (e) {
      pts[e.pointerId] = [e.clientX, e.clientY]; GLB.auto = false; cancelAnimationFrame(GLB.raf); try { cv.setPointerCapture(e.pointerId); } catch (x) { /* facultatif */ }
      if (npts() === 2) { var a = Object.keys(pts).map(function (k) { return pts[k]; }); pinch = { d: Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]) || 1, z: GLB.zoom }; drag = null; return; }
      drag = { x: e.clientX, y: e.clientY, r: GLB.rot.slice(), m: 0, touch: e.pointerType === "touch" };
    });
    cv.addEventListener("pointermove", function (e) {
      if (pts[e.pointerId]) pts[e.pointerId] = [e.clientX, e.clientY];
      if (pinch && npts() === 2) { var a = Object.keys(pts).map(function (k) { return pts[k]; }), d = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); GLB.zoom = Math.max(0.8, Math.min(24, pinch.z * d / pinch.d)); gxReq(1); return; }
      if (drag) { var dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.m = Math.max(drag.m, Math.abs(dx) + Math.abs(dy)); if (drag.touch && drag.m < 10) return; var k = 0.35 / GLB.zoom; GLB.rot = [drag.r[0] + dx * k, Math.max(-85, Math.min(85, drag.r[1] - dy * k))]; gxReq(1); return; }
      if (e.pointerType === "touch") return; var nt = Date.now(); if (nt - hovT < 60) return; hovT = nt;
      var h = gxPickAll(cv, e), tip = $("gxGtip"); cv.style.cursor = h ? "pointer" : "grab"; if (!tip) return;
      var txt = !h ? "" : h.k === "st" ? (function () { var x = gxStrait(h.n), lv = gxLvl(h.n); return x.fr + " : " + fmt(x.a, 0) + " navires/j · " + (lv ? lv.t : ""); })() : h.k === "cty" ? (function () { var c = gxC(h.a3); return c.f + " " + c.n + (c.km2 ? " · " + fmtN(c.km2, 0) + " km²" : "") + " · toucher pour la fiche"; })()
        : h.k === "lane" ? h.l.n + " · toucher pour le détail" : h.k === "zone" ? h.z[1] + " · zone de surveillance" : h.k === "inf" ? ((REF.inf.it.filter(function (x) { return x.id === h.id; })[0] || {}).n || "") : "";
      if (txt) { var xy = gxXY(cv, e); tip.hidden = false; tip.textContent = txt; tip.style.left = (xy[0] + 12) + "px"; tip.style.top = (xy[1] + 8) + "px"; } else tip.hidden = true;
    });
    var end = function (e) {
      var wasPinch = !!pinch; delete pts[e.pointerId]; if (npts() < 2) pinch = null;
      if (wasPinch) { drag = null; gxReq(1); return; }
      var tap = drag && drag.m <= (drag.touch ? 10 : 4); drag = null;
      if (tap && e.type === "pointerup") gxGlobeSel(gxPickAll(cv, e, e.pointerType === "touch"));
      gxGlobeLoop();
    };
    cv.addEventListener("pointerup", end); cv.addEventListener("pointercancel", end);
    cv.addEventListener("dblclick", function (e) { var ll = GLB.pr && GLB.pr.invert(gxXY(cv, e)); if (ll && !isNaN(ll[0])) { GLB.rot = [-ll[0], Math.max(-85, Math.min(85, -ll[1]))]; GLB.zoom = Math.min(24, GLB.zoom * 2); gxReq(1); } });
    cv.addEventListener("wheel", function (e) { e.preventDefault(); GLB.zoom = Math.max(0.8, Math.min(24, GLB.zoom * (e.deltaY < 0 ? 1.15 : 0.87))); gxReq(1); }, { passive: false });
    if (window.ResizeObserver) new ResizeObserver(function () { gxGlobeDraw(); }).observe(cv);
  }
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-gxglb],[data-gxst],[data-gxgo],[data-gxgoz],[data-gxlane],[data-gxzone]"); if (!t) return;
    if (t.dataset.gxlane) { e.preventDefault(); gxLaneOpen(GX_LANES[+t.dataset.gxlane]); return; }
    if (t.dataset.gxzone) { e.preventDefault(); gxZoneOpen(GX_ZONES[+t.dataset.gxzone]); return; }
    if (t.dataset.gxgoz) { e.preventDefault(); if (GX.tab !== "carte") { GX.tab = "carte"; renderGeoX(); setTimeout(function () { gxGoZ(t.dataset.gxgoz); }, 1200); } else gxGoZ(t.dataset.gxgoz); return; }
    if (t.dataset.gxgo) { e.preventDefault(); var gn = t.dataset.gxgo; if (GX.tab !== "carte") { GX.tab = "carte"; renderGeoX(); setTimeout(function () { gxGo(gn); gxGlobeLoop(); }, 1200); } else { gxGo(gn); gxGlobeLoop(); } return; }
    if (t.dataset.gxst) { e.preventDefault(); gxStraitOpen(t.dataset.gxst); return; }
    var a = t.dataset.gxglb; if (a === "in") GLB.zoom = Math.min(24, GLB.zoom * 1.5); else if (a === "out") GLB.zoom = Math.max(0.8, GLB.zoom / 1.5);
    else if (a === "mode") { GLB.mode = GLB.mode === "plan" ? "globe" : "plan"; GLB.zoom = 1; if (GLB.mode === "plan") { GLB.auto = false; GLB.rot = [-15, 0]; } t.textContent = GLB.mode === "plan" ? "Voir le globe" : "Carte plane (surfaces réelles)"; var sp = document.querySelector('[data-gxglb="spin"]'); if (sp) sp.textContent = GLB.auto ? "Arrêter la rotation" : "Faire tourner"; var hn = $("gxMode"); if (hn) hn.innerHTML = gxModeTxt(); gxGlobeLoop(); }
    else { GLB.auto = !GLB.auto; t.textContent = GLB.auto ? "Arrêter la rotation" : "Faire tourner"; gxGlobeLoop(); }
    gxGlobeDraw();
  });
  document.addEventListener("change", function (e) { var t = e.target; if (!t.dataset || !t.dataset.gxlay) return; GLB.lay[t.dataset.gxlay] = t.checked ? 1 : 0; var lg = $("gxLeg"); if (lg) lg.innerHTML = gxLegend(); gxGlobeLoop(); });
  /* ---------- Navires en direct (AIS) : fichier ais.json écrit par le robot (aisstream.io), relu toutes les 3 minutes ---------- */
  var AIS = null, AIS_LOAD = 0;
  function loadAIS() {
    if (AIS_LOAD === 1 || (AIS_LOAD && Date.now() - AIS_LOAD < 3 * 6e4)) return; AIS_LOAD = 1;
    var p = Promise.reject(new Error("start")), t = Math.floor(Date.now() / 6e4);
    AUTO_URLS.forEach(function (u) { p = p.catch(function () { return fetch(u.replace("macro.json", "ais.json") + "?t=" + t, { cache: "no-store" }).then(function (r) { if (!r.ok) throw new Error("http " + r.status); return r.json(); }).then(function (j) { if (!j || !j.zones) throw new Error("format"); return j; }); }); });
    return p.then(function (j) { var ch = !AIS || AIS.generated !== j.generated; AIS = j; AIS_LOAD = Date.now(); if (ch) gxRefresh(); }).catch(function () { AIS_LOAD = Date.now(); });
  }
  function gxRefresh() { var b = $("geox"); if (!b || !b.offsetParent) return; if (GX.tab === "carte" && $("gxGlobe")) { GLB.ck = null; gxGlobeDraw(); } else renderGeoX(); }
  setInterval(function () { var b = $("geox"); if (!b || !b.offsetParent || document.hidden) return; loadGJ(); loadAIS(); if (GX.tab === "jour") renderGeoX(); }, 6e4);
  var GX_AZ = { "Strait of Hormuz": "hormuz", "Bab el-Mandeb Strait": "bab", "Suez Canal": "suez", "Malacca Strait": "malacca", "Taiwan Strait": "taiwan", "Bosporus Strait": "bosph", "Kerch Strait": "kerch", "Gibraltar Strait": "gib", "Panama Canal": "panama", "Dover Strait": "dover", "Oresund Strait": "danish", "Bering Strait": "bering", "Cape of Good Hope": "cape" };
  var GX_AKC = { tk: ["pétrolier", "#e5586c"], cg: ["cargo (conteneurs, vrac)", "#5aa9e6"], pa: ["passagers", "#3ddc97"], mil: ["militaire", "#f6f1e6"], fi: ["pêche", "#b48cf2"], ot: ["autre", "#d9d1bf"], "?": ["type inconnu", "#8d877a"] };
  function gxAk(t) { t = +t; return !t && t !== 0 ? "?" : t >= 80 && t <= 89 ? "tk" : t >= 70 && t <= 79 ? "cg" : t >= 60 && t <= 69 ? "pa" : t === 35 ? "mil" : t === 30 ? "fi" : t ? "ot" : "?"; }
  function gxAisAge() { return AIS && AIS.generated ? Math.round((Date.now() - Date.parse(AIS.generated)) / 6e4) : null; }
  function gxAisFresh() { var a = gxAisAge(); return a === null ? null : a <= 75; }
  function gxAisZoneHtml(zid, short) {
    var z = AIS && AIS.zones && AIS.zones[zid]; if (!z) return "";
    if (!z.n && !z.day_n) return short ? '<span class="gxais old">AIS : zone non couverte par les stations gratuites</span>' : '<p class="gxaisp old"><b>En direct (AIS)</b> · ' + esc(z.fr) + " : aucune station AIS gratuite ne capte cette zone pour l'instant. Ce n'est pas un comptage : le passage n'est pas forcément vide. Voir l'état FMI PortWatch et les titres ci-dessous.</p>";
    var a = gxAisAge(), old = a > 75, t = "<b>" + z.n + "</b> navire" + (z.n > 1 ? "s" : "") + " vu" + (z.n > 1 ? "s" : "") + (z.tk ? ", dont " + z.tk + " pétrolier" + (z.tk > 1 ? "s" : "") + (z.tkstop ? " (" + z.tkstop + " à l'arrêt)" : "") : "") + (z.cg ? ", " + z.cg + " cargo" + (z.cg > 1 ? "s" : "") : "") + (z.mil ? ", " + z.mil + " militaire" + (z.mil > 1 ? "s" : "") : "") + (z.stop ? " · " + z.stop + " à l'arrêt au total" : "");
    var dy = typeof z.day_n === "number" ? " · aujourd'hui : " + z.day_n + " navires distincts" + (z.day_tk ? " (dont " + z.day_tk + " pétroliers)" : "") + (z.yday ? " ; hier : " + z.yday[0] + (z.yday[1] ? " (" + z.yday[1] + " pétroliers)" : "") : "") : "";
    t += dy;
    if (short) return '<span class="gxais' + (old ? " old" : "") + '">AIS ' + (old ? "ancien" : "en direct") + " : " + t.replace(/<\/?b>/g, "") + "</span>";
    return '<p class="gxaisp' + (old ? " old" : "") + '"><b>En direct (AIS)</b> · relevé ' + (a === null ? "–" : a < 2 ? "à l'instant" : "il y a " + a + " min") + (old ? " (ancien : le robot n'a pas relu récemment)" : "") + " · " + esc(z.fr) + " : " + t + '. <small>Navires captés par des stations à terre pendant l\'écoute du robot (' + (AIS.win || "–") + " s toutes les 15 min) et dans l'heure précédente. « Navires distincts aujourd'hui » = navires différents captés depuis minuit (UTC) : c'est un minimum, pas un comptage exhaustif comme PortWatch ; une zone mal couverte par les stations peut sembler plus vide qu'elle ne l'est.</small></p>";
  }
  function gxAisHtml(n) { return GX_AZ[n] ? gxAisZoneHtml(GX_AZ[n]) : ""; }
  /* Zones suivies seulement par AIS (non couvertes par PortWatch) */
  var GX_AISONLY = ["fujairah", "darda", "novo", "odesa", "primorsk", "murmansk"];
  function gxBoardAis() {
    if (!AIS || !AIS.zones) return "";
    return GX_AISONLY.map(function (zid) { var z = AIS.zones[zid]; if (!z) return ""; return '<button type="button" class="gxbd" data-gxgoz="' + zid + '"><span class="gxbdn">' + esc(z.fr) + '</span><span class="gxbds muted">suivi par AIS seulement</span>' + gxAisZoneHtml(zid, 1) + "</button>"; }).join("");
  }
  function gxGoZ(zid) {
    var z = AIS && AIS.zones && AIS.zones[zid]; if (!z) return; var b = z.b, lat = (b[0][0] + b[1][0]) / 2, lon = (b[0][1] + b[1][1]) / 2;
    GLB.auto = false; GLB.rot = [-lon, Math.max(-60, Math.min(60, -lat))]; GLB.zoom = Math.max(GLB.zoom, 2.6);
    var sel = $("gxGsel"); if (sel) sel.innerHTML = "<b>" + esc(z.fr) + "</b>" + gxAisZoneHtml(zid);
    var cv = $("gxGlobe"); if (cv && cv.scrollIntoView) cv.scrollIntoView({ behavior: "smooth", block: "center" }); gxGlobeLoop();
  }
  /* Incidents et avertissements officiels (NGA, États-Unis) */
  function gxNav() { return (AUTO && AUTO.navwarn) || null; }
  function gxNavHtml(max) {
    var MO = ((AUTO && AUTO.mar_off && AUTO.mar_off.it) || []).concat(((GJ && GJ.it) || []).filter(function (x) { return x.gn && Date.now() - Date.parse(x.ts) < 14 * 864e5; }).map(function (x) { return { src: x.src + (x.o ? "" : ", via la presse"), d: x.ts, l: x.l, t: x.t }; })), moH = MO.length ? "<h4>Incidents et avis (CENTCOM, MARAD officiels ; UKMTO cité par la presse) — 14 jours</h4><ul class=\"gxlist\">" + MO.slice(0, max || 5).map(function (x) { return "<li><small>" + esc(x.src) + (x.d ? " · " + esc(String(x.d).slice(0, 10)) : "") + '</small><br>' + gxFI(x) + "</li>"; }).join("") + "</ul>" : "";
    var N = gxNav(); if (!N) return moH + (MO.length ? "" : '<p class="hint">Aucun avis maritime officiel (UKMTO, MARAD, CENTCOM) relevé ces 14 derniers jours.</p>') + '<p class="hint">Sources : UKMTO (Royaume-Uni), MARAD et CENTCOM (États-Unis), titres retrouvés via Google Actualités. Les avertissements de la NGA ne sont plus collectés : son site est fermé depuis fin novembre 2026.</p>';
    var A = (N.asam || []).slice(0, max || 5), W = (N.warn || []).slice(0, max || 5);
    return moH + (A.length ? "<h4>Actes hostiles contre des navires (NGA, ASAM)</h4><ul class=\"gxlist\">" + A.map(function (a) { return "<li><small>" + shortD(a.d) + " · " + esc(a.h || "incident") + (a.v ? " · " + esc(a.v) : "") + "</small><br>" + esc(a.t.slice(0, 260)) + "</li>"; }).join("") + "</ul>" : "") +
      (W.length ? "<h4>Avertissements de navigation en vigueur (NGA, NAVAREA)</h4><ul class=\"gxlist\">" + W.map(function (w) { return "<li><small>" + esc(w.id) + (w.area ? " · " + esc(w.area) : "") + (w.d ? " · " + esc(w.d) : "") + "</small><br>" + esc(w.t.slice(0, 260)) + "</li>"; }).join("") + "</ul>" : "") +
      '<p class="hint">Source officielle : NGA (agence américaine de renseignement géospatial), relevé du ' + gxWhen(Date.parse(N.asof)) + ". Textes d'origine en anglais.</p>";
  }
  /* ---------- Onglet « Jour » : ce qui se passe maintenant ---------- */
  function gxDay() {
    var lim = Date.now() - 24 * 36e5, C = gxClusters(gxItems().filter(function (x) { return Date.parse(x.ts) >= lim - 36 * 36e5; })).filter(function (c) { return c.t1 >= lim; });
    C.forEach(function (c) { var tx = c.it.map(function (x) { return x.t; }).join(" "); c.dos = GX_D.filter(function (d) { return d.kw.test(tx) && (!d.need || d.need.test(tx)); })[0] || null; c.sc = c.src.length + (c.off ? 2 : 0); });
    return C;
  }
  var GX_MK = [["BZ=F"], ["TTF=F"], ["GC=F"], ["DX-Y.NYB"], ["^TNX"], ["eur", 1]];
  function gxMkRows() { return GX_MK.map(gxAsset).filter(Boolean); }
  function gxAlertSt() {
    var L = []; Object.keys((AUTO.shipping && AUTO.shipping.c) || {}).forEach(function (n) { var l = gxLvl(n); if (l && (l.k === "bloq" || l.k === "forte")) L.push(l); });
    return L.sort(function (a, b) { return a.r - b.r; });
  }
  /* 16 déc. 2026 (« le terminal ne doit jamais bégayer ») : le regroupement des titres (gxClusters, comparaison titre contre
     titre sur 90 jours) coûtait 0,6 à 3,5 s à chaque changement d'onglet de la page Géopolitique et à chaque relecture
     automatique (toutes les minutes). Résultats gardés tant que les données ne changent pas (5 min au plus). */
  var GXM = {};
  function gxMemoKey() { return (GJ ? GJ.generated : "") + "|" + (AUTO ? AUTO.generated : "") + "|" + ((AUTO && AUTO.flash) || []).length + "|" + Math.floor(Date.now() / 3e5) + "|" + (GX.prevSeen || ""); }
  function gxMemo(name, fn) { return function () { if (arguments.length) return fn.apply(null, arguments); var k = gxMemoKey(), m = GXM[name]; if (m && m.k === k) return m.v; var v = fn(); GXM[name] = { k: k, v: v }; return v; }; }
  gxItems = gxMemo("items", gxItems); gxBuild = gxMemo("build", gxBuild); gxDay = gxMemo("day", gxDay);
  function gxTabJour(D, G) {
    var C = gxDay(), top = C.slice().sort(function (a, b) { return b.sc - a.sc || b.t1 - a.t1; }).slice(0, 5), mar = C.filter(function (c) { return c.it.some(function (x) { return x.m; }) || GX_INC.test(c.title) && /\b(ship|tanker|vessel|navire|strait|détroit|port|maritime|naval|houthi)/i.test(c.title); });
    var li = function (c) { return '<li><time>' + new Date(c.t1).toLocaleTimeString("fr-FR", { timeZone: KIN, hour: "2-digit", minute: "2-digit" }) + "</time><div>" + (c.dos ? '<button type="button" class="gxlink" data-gxdos="' + c.dos.id + '">' + esc(c.dos.t) + "</button> " : "") + gxPill(c) + '<br>' + gxFA(c) + '<small class="gxsrcs">' + esc(c.src.slice(0, 5).join(", ")) + "</small></div></li>"; };
    var al = gxAlertSt(), mk = gxMkRows();
    var h = '<section class="gxsec gxlive"><h3><span class="gxdot"></span>En direct</h3><p class="hint">Titres relus toutes les 15 min par le robot (dernier relevé ' + (GJ && GJ.generated ? gxWhen(Date.parse(GJ.generated)) : "–") + ")" + (AIS ? " · navires (AIS) relevés " + (gxAisAge() < 2 ? "à l'instant" : "il y a " + gxAisAge() + " min") : " · navires en direct (AIS) : pas encore branché") + ". Cette page se met à jour toute seule chaque minute.</p></section>";
    h += gxThermoHtml();
    h += '<section class="gxsec"><h3>Les faits les plus repris (24 h)</h3>' + (top.length ? '<ul class="gxtl">' + top.map(li).join("") + "</ul>" : '<p class="hint">Aucun fait chez les sources pro et officielles depuis 24 h.</p>') + "</section>";
    h += '<section class="gxsec"><h3>Passages maritimes en ce moment</h3>' + (al.length ? '<ul class="gxlist">' + al.map(function (l) { var n = l.n; return '<li><button type="button" class="gxlink" data-gxst="' + esc(n) + '">' + esc(l.x.fr) + '</button> <span style="color:' + l.c + '">● ' + l.t + "</span> · " + fmt(l.x.a, 0) + " navires/j (semaine au " + shortD(l.x.last) + ") · " + gxPct(l.r) + " vs " + (l.src === "2025" ? "2025" : "60 j") + (GX_AZ[n] ? "<br>" + gxAisZoneHtml(GX_AZ[n], 1) : "") + "</li>"; }).join("") + "</ul>" : '<p class="hint">Aucun passage suivi n\'est quasi bloqué ou fortement réduit.</p>') + (gxBoardAis() ? '<div class="gxboard">' + gxBoardAis() + "</div>" : "") + "</section>";
    h += '<section class="gxsec"><h3>Incidents maritimes (24 h)</h3>' + (mar.length ? '<ul class="gxtl">' + mar.slice(0, 8).map(li).join("") + "</ul>" : '<p class="hint">Aucun incident maritime dans les titres depuis 24 h.</p>') + gxNavHtml(3) + "</section>";
    h += '<section class="gxsec"><h3>Réaction des marchés</h3>' + (mk.length ? '<div class="tbl"><table class="gxt"><thead><tr><th>Actif</th><th class="r">Dernier</th><th class="r">1 j</th><th class="r">5 j</th><th>Clôture</th></tr></thead><tbody>' + mk.map(function (a) { var u = a.bp ? " pb" : " %"; return "<tr><td>" + gxAL(a) + '</td><td class="r num">' + fmt(a.c, 2) + '</td><td class="r num">' + gxSign(a.c1, 2) + u + '</td><td class="r num">' + gxSign(a.c5, 2) + u + "</td><td>" + shortD(a.d) + "</td></tr>"; }).join("") + "</tbody></table></div><p class=\"hint\">Clôtures de la veille ou du jour (Yahoo) : un mouvement n'est pas forcément dû à la géopolitique. Cours en direct : bandeau du haut.</p>" : '<p class="hint">Cours pas encore reçus.</p>') + "</section>";
    var ch = gxChanges(D); if (ch.length) h = h.replace('</section>', '</section><section class="gxsec"><h3>Ce qui a changé depuis ta dernière visite</h3><ul class="gxalerts">' + ch.map(function (a) { return "<li>" + a + "</li>"; }).join("") + "</ul></section>");
    var cal = geoCalUniq(((G || geoData()).cal || []).concat((G || geoData()).cal_auto_items || [])).filter(function (c) { return c[1] >= iso(new Date()) && c[0] <= iso(new Date(Date.now() + 21 * 864e5)); }).sort(function (a, b) { return a[0] < b[0] ? -1 : 1; }).slice(0, 6);
    if (cal.length) h += '<section class="gxsec"><h3>À surveiller (3 semaines)</h3><ul class="gxlist">' + cal.map(function (c) { return "<li><b>" + shortD(c[0]) + (c[1] !== c[0] ? " – " + shortD(c[1]) : "") + "</b> · " + (c[4] ? '<a href="' + esc(c[4]) + '" target="_blank" rel="noopener">' + esc(c[2]) + " ↗</a>" : esc(c[2])) + ' <small>(' + esc(c[3]) + ")</small></li>"; }).join("") + "</ul></section>";
    return h;
  }
  /* ---------- Résumé du jour (bas de page) : phrases construites uniquement à partir des données affichées ---------- */
  function gxSummary(D) {
    var C = gxDay(), conf = C.filter(function (c) { return c.st !== "one"; }).length, cnt = {}, P = [];
    C.forEach(function (c) { if (c.dos) cnt[c.dos.id] = (cnt[c.dos.id] || 0) + 1; });
    var act = GX_D.filter(function (d) { return cnt[d.id]; }).sort(function (a, b) { return cnt[b.id] - cnt[a.id]; }).slice(0, 3);
    P.push("<b>" + C.length + "</b> information" + (C.length > 1 ? "s" : "") + " en 24 h chez les sources pro et officielles, dont <b>" + conf + "</b> confirmée" + (conf > 1 ? "s" : "") + " (source officielle ou plusieurs médias).");
    if (act.length) P.push("Dossiers les plus actifs : " + act.map(function (d) { return '<button type="button" class="gxlink" data-gxdos="' + d.id + '">' + esc(d.t) + "</button> (" + cnt[d.id] + ")"; }).join(", ") + ".");
    var best = C.slice().sort(function (a, b) { return b.sc - a.sc; })[0]; if (best && best.src.length > 1) P.push("Le fait le plus repris : « " + esc(best.title) + " » (" + best.src.length + " sources).");
    var al = gxAlertSt(); if (al.length) P.push("Passages en alerte (semaine au " + shortD(al[0].x.last) + ") : " + al.map(function (l) { return esc(l.x.fr) + " " + l.t + " (" + gxPct(l.r) + " vs " + (l.src === "2025" ? "2025" : "60 j") + ")"; }).join(" ; ") + ".");
    if (AIS && AIS.zones) { var zh = AIS.zones.hormuz, tot = 0; Object.keys(AIS.zones).forEach(function (k) { tot += AIS.zones[k].n; }); P.push("Navires en direct (AIS, il y a " + gxAisAge() + " min) : " + tot + " vus dans les zones suivies" + (zh ? ", dont " + zh.n + " à Ormuz (" + zh.tk + " pétroliers)" : "") + "."); }
    var ms = gxMeasures().filter(function (m) { return m.d >= new Date(Date.now() - 864e5).toISOString().slice(0, 10); }).length; if (ms) P.push(ms + " mesure" + (ms > 1 ? "s" : "") + " commerciale" + (ms > 1 ? "s" : "") + " ou sanction" + (ms > 1 ? "s" : "") + " relevée" + (ms > 1 ? "s" : "") + " depuis hier (onglet Mesures et sanctions).");
    var mk = gxMkRows(); if (mk.length) P.push("Marchés (dernière clôture) : " + mk.map(function (a) { return esc(a.n) + " " + gxSign(a.c1, 2) + (a.bp ? " pb" : " %"); }).join(", ") + ".");
    var TRd = (AUTO.trade_reg || {}), y1 = new Date(Date.now() - 864e5).toISOString().slice(0, 10), nTR = ["eu", "uk", "us", "ustr"].reduce(function (a, k) { return a + (TRd[k] || []).filter(function (r) { return r.d >= y1; }).length; }, 0);
    if (nTR) P.push(nTR + " acte" + (nTR > 1 ? "s" : "") + " officiel" + (nTR > 1 ? "s" : "") + " sur les sanctions ou les droits de douane depuis hier (UE, Royaume-Uni, États-Unis).");
    var N = gxNav(); if (N && N.asam && N.asam[0]) P.push("Dernier acte hostile contre un navire recensé par la NGA : " + shortD(N.asam[0].d) + ".");
    return '<section class="gxsec gxsum"><h3>Résumé du jour</h3><ul class="gxlist">' + P.map(function (x) { return "<li>" + x + "</li>"; }).join("") + '</ul><p class="hint">Résumé construit automatiquement le ' + gxWhen(Date.now()) + " à partir des seules données de cette page (aucune phrase inventée). Ce n'est pas un conseil d'investissement.</p></section>";
  }
  /* ---------- Carte politique, pays et infrastructures (29 nov. 2026) ----------
     Pays : world-countries (ODbL) et Natural Earth (frontières 1:110m puis 1:50m au zoom, capitales) ; fichier ref/countries.json.
     Infrastructures : registre ref/infra.json (saisi à la main, tracés simplifiés) ; leur état vient des titres pro et officiels. */
  var REF = { c: null, inf: null, p: null };
  function gxRef() {
    if (REF.p) return REF.p;
    REF.p = Promise.all([fetch("ref/countries.json").then(function (r) { return r.json(); }), fetch("ref/infra.json").then(function (r) { return r.json(); })])
      .then(function (a) { REF.c = a[0]; REF.inf = a[1]; REF.byNum = {}; Object.keys(REF.c.c).forEach(function (k) { var x = REF.c.c[k]; x.a3 = k; if (x.num) REF.byNum[String(+x.num)] = k; if (GX_NOMS[k]) x.n = GX_NOMS[k]; if (GX_TER[k]) x.ter = GX_TER[k]; }); })
      .catch(function (e) { REF.p = null; throw e; });
    return REF.p;
  }
  /* 8 déc. 2026 (étape 5) : les territoires (Åland, Groenland, Guadeloupe…) sont rangés dans leur pays et ne forment plus de ligne à part ;
     une recherche sur leur nom trouve le pays. Noms français corrigés là où la liste d'origine donnait le nom local. */
  var GX_NOMS = { ALA: "Åland (Finlande)", SWZ: "Eswatini", CPV: "Cap-Vert", CIV: "Côte d'Ivoire", PLW: "Palaos", MUS: "Maurice", ESH: "Sahara occidental", SAU: "Arabie saoudite", SUR: "Suriname", TLS: "Timor-Leste" };
  var GX_TER = { ABW: "NLD", AIA: "GBR", ALA: "FIN", ASM: "USA", ATF: "FRA", BLM: "FRA", SHN: "GBR", BES: "NLD", BMU: "GBR", BVT: "NOR", CCK: "AUS", COK: "NZL", CUW: "NLD", CXR: "AUS", CYM: "GBR", FLK: "GBR", FRO: "DNK", GGY: "GBR", GIB: "GBR", GLP: "FRA", GRL: "DNK", GUF: "FRA", GUM: "USA", HMD: "AUS", IMN: "GBR", IOT: "GBR", JEY: "GBR", MAC: "CHN", MAF: "FRA", MNP: "USA", MSR: "GBR", MTQ: "FRA", MYT: "FRA", NCL: "FRA", NFK: "AUS", NIU: "NZL", PCN: "GBR", PRI: "USA", PYF: "FRA", REU: "FRA", SGS: "GBR", SJM: "NOR", SPM: "FRA", SXM: "NLD", TCA: "GBR", TKL: "NZL", UMI: "USA", VGB: "GBR", VIR: "USA", WLF: "FRA", ATA: "-" };
  function gxTerTxt(a3) { return Object.keys(GX_TER).filter(function (t) { return GX_TER[t] === a3; }).map(function (t) { var c = REF.c.c[t]; return c ? c.n + " " + c.en : ""; }).join(" "); }
  function gxC(a3) { return REF.c && REF.c.c[a3] || null; }
  /* Passages maritimes rattachés aux pays riverains */
  var GX_STC = { "Strait of Hormuz": ["IRN", "OMN", "ARE"], "Bab el-Mandeb Strait": ["YEM", "DJI", "ERI"], "Suez Canal": ["EGY"], "Malacca Strait": ["MYS", "IDN", "SGP"], "Taiwan Strait": ["TWN", "CHN"],
    "Bosporus Strait": ["TUR"], "Kerch Strait": ["RUS", "UKR"], "Gibraltar Strait": ["ESP", "MAR", "GBR"], "Panama Canal": ["PAN"], "Dover Strait": ["GBR", "FRA"], "Oresund Strait": ["DNK", "SWE"],
    "Korea Strait": ["KOR", "JPN"], "Luzon Strait": ["PHL", "TWN"], "Cape of Good Hope": ["ZAF"], "Bering Strait": ["RUS", "USA"], "Sunda Strait": ["IDN"], "Lombok Strait": ["IDN"], "Tsugaru Strait": ["JPN"], "Bohai Strait": ["CHN"] };
  /* Mots d'un pays dans les titres : règle existante si elle existe, sinon nom anglais et français */
  function gxCtyRx(a3) {
    if (typeof CTY_RX !== "undefined" && CTY_RX[a3]) return CTY_RX[a3];
    var c = gxC(a3); if (!c) return null; var q = function (s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); };
    var w = [c.en, c.n].filter(function (x, i, a) { return x && a.indexOf(x) === i && x.length > 3; }).map(q);
    return w.length ? new RegExp("\\b(" + w.join("|") + ")", "i") : null;
  }
  /* Activité par pays (titres pro et officiels, 7 jours) : calculée une fois par mise à jour du journal */
  function gxCtyStats() {
    var k = (GJ ? GJ.generated : "") + "|" + (REF.c ? 1 : 0); if (GX.cst && GX.cst.k === k) return GX.cst.v;
    var v = {}, now = Date.now(), L = gxItems().filter(function (x) { return now - Date.parse(x.ts) < 7 * 864e5; }), hot = {};
    if (REF.c) Object.keys(REF.c.c).forEach(function (a3) {
      var rx = gxCtyRx(a3); if (!rx) return; var n72 = 0, n7 = 0, off = 0;
      L.forEach(function (x) { if (!rx.test(x.t)) return; n7++; if (now - Date.parse(x.ts) < 72 * 36e5) n72++; if (x.o) off++; });
      var dos = GX_D.filter(function (d) { return d.cty.indexOf(a3) >= 0; }), sc = n72 + Math.min(6, hot[a3] || 0) + (dos.some(function (d) { return d.major; }) && n72 ? 3 : 0);
      if (n7 || dos.length || hot[a3]) v[a3] = { n72: n72, n7: n7, off: off, hot: hot[a3] || 0, dos: dos, sc: sc, lv: sc >= 10 ? "eleve" : sc >= 4 ? "modere" : sc >= 1 ? "faible" : "calme" };
    });
    GX.cst = { k: k, v: v }; return v;
  }
  var GX_RL = { eleve: ["activité élevée", "#ff5c4f"], modere: ["activité modérée", "#f2b01e"], faible: ["activité faible", "#8fb3d9"], calme: ["pas de signal récent", "#57534a"] };
  function gxInfIn(a3) { return ((REF.inf && REF.inf.it) || []).filter(function (i) { return i.cty.indexOf(a3) >= 0; }); }
  function gxStratOf(a3) { return Object.keys(GX_STC).filter(function (n) { return GX_STC[n].indexOf(a3) >= 0; }); }
  /* Filtres des pays */
  var GXF = { reg: "", lv: "", cat: "", imp: "" };
  function gxCtyPass(a3) {
    var c = gxC(a3), s = gxCtyStats()[a3]; if (!c || c.ter) return false;
    if (GXF.reg && c.r !== GXF.reg) return false;
    if (GXF.lv && (s ? s.lv : "calme") !== GXF.lv) return false;
    if (GXF.cat && !(s && s.dos.some(function (d) { return d.cat === GXF.cat; }))) return false;
    if (GXF.imp && !(gxInfIn(a3).length || gxStratOf(a3).length)) return false;
    return true;
  }
  function gxCtyFiltersHtml() {
    var o = function (k, v, l) { return '<option value="' + esc(v) + '"' + (GXF[k] === v ? " selected" : "") + ">" + esc(l) + "</option>"; };
    var on = GXF.reg || GXF.lv || GXF.cat || GXF.imp, L = on && REF.c ? Object.keys(REF.c.c).filter(gxCtyPass).sort(function (a, b) { var A = gxCtyStats()[a], B = gxCtyStats()[b]; return (B ? B.sc : 0) - (A ? A.sc : 0); }) : [];
    return '<div class="gxfil gxcf"><label>Région <select data-gxcf="reg">' + o("reg", "", "Toutes") + ["Afrique", "Amériques", "Asie", "Europe", "Océanie"].map(function (r) { return o("reg", r, r); }).join("") + "</select></label>" +
      '<label>Activité <select data-gxcf="lv">' + o("lv", "", "Toutes") + o("lv", "eleve", "Élevée") + o("lv", "modere", "Modérée") + o("lv", "faible", "Faible") + "</select></label>" +
      '<label>Type de crise <select data-gxcf="cat">' + o("cat", "", "Tous") + GX_CAT.map(function (c) { return o("cat", c, c); }).join("") + "</select></label>" +
      '<label>Importance <select data-gxcf="imp">' + o("imp", "", "Tous les pays") + o("imp", "1", "Détroit ou infrastructure stratégique") + "</select></label></div>" +
      (on ? '<p class="gxcl">' + (L.length ? L.slice(0, 40).map(function (a) { var c = gxC(a); return '<button type="button" class="chip" data-gxcty="' + a + '">' + c.f + " " + esc(c.n) + "</button>"; }).join(" ") + (L.length > 40 ? " <small>+" + (L.length - 40) + "</small>" : "") : '<span class="hint">Aucun pays avec ces filtres.</span>') + "</p>" : "");
  }
  document.addEventListener("change", function (e) { var t = e.target; if (!t.dataset || !t.dataset.gxcf) return; GXF[t.dataset.gxcf] = t.value; if (GX.tab === "pays") { renderGeoX(); return; } var b = document.querySelector(".gxcfw"); if (b) b.innerHTML = gxCtyFiltersHtml(); gxGlobeDraw(); });
  /* État en direct d'une infrastructure : titres qui la citent, type d'incident */
  var GX_IT = [["attaque", /\b(attack\w*|strikes?|struck|drones?|missiles?|shell\w*|hit by|frappe\w*|attaqu\w*)\b/i], ["incendie ou explosion", /\b(fire|blaze|explosions?|blast|incendie|explos\w*)\b/i],
    ["arrêt ou fermeture", /\b(shut\w*|halt\w*|stop\w*|suspend\w*|closed|closure|outage|offline|force majeure|arr[eê]t\w*|ferm\w*)\b/i], ["reprise", /\b(resum\w*|restart\w*|reopen\w*|restor\w*|repri\w*)\b/i],
    ["sanction", /\bsanction\w*/i], ["blocage ou saisie", /\b(blockade|blocked|seiz\w*|blocus|bloqu\w*)\b/i], ["fuite ou dommage", /\b(leak\w*|damage\w*|ruptur\w*|fuite|endommag\w*)\b/i]];
  function gxInfEv(i, days) {
    var rx = new RegExp(i.kw, "i"), lim = Date.now() - (days || 30) * 864e5;
    var C = gxClusters(gxItems().filter(function (x) { return Date.parse(x.ts) >= lim && rx.test(x.t + " " + String(x.x || "").slice(0, 300)); }));
    C.forEach(function (c) { var t = c.it.map(function (x) { return x.t; }).join(" "); c.ity = (GX_IT.filter(function (m) { return m[1].test(t); })[0] || ["mention"])[0]; });
    return C;
  }
  function gxInfLive() {
    var k = (GJ ? GJ.generated : "") + "|" + (REF.inf ? 1 : 0); if (GX.ilv && GX.ilv.k === k) return GX.ilv.v; var v = {};
    ((REF.inf && REF.inf.it) || []).forEach(function (i) { var C = gxInfEv(i, 3).filter(function (c) { return c.ity !== "mention"; }); var gs = gxGasStat(i.id);
      if (gs && gs.stop) C.unshift({ ity: "flux tombé à zéro (mesure ENTSOG)", st: "off", src: ["ENTSOG"], title: "Flux mesuré nul le " + shortD(gs.d) + " (moyenne 30 j : " + fmt(gs.av, 0) + " GWh/j)", l: "https://transparency.entsog.eu/", t1: Date.parse(gs.d), it: [], key: "entsog|" + i.id });
      if (C.length) v[i.id] = C; });
    GX.ilv = { k: k, v: v }; return v;
  }
  var GX_IMP = { mondial: "impact potentiel mondial", "régional": "impact potentiel régional", local: "impact potentiel local" };
  function gxInfOpen(id) {
    var i = ((REF.inf && REF.inf.it) || []).filter(function (x) { return x.id === id; })[0]; if (!i) return;
    var C = gxInfEv(i, 30), ctys = i.cty.map(function (a) { var c = gxC(a); return '<button type="button" class="gxlink" data-gxcty="' + a + '">' + (c ? c.f + " " + esc(c.n) : a) + "</button>"; }).join(", ");
    var h = '<div class="stats" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px">' +
      [["Type", esc(i.ty)], ["Flux", esc(i.fl)], ["Portée", GX_IMP[i.imp] || "–"], ["Derniers titres (30 j)", String(C.length)]].map(function (t) { return '<div class="stat"><small>' + t[0] + "</small><b>" + t[1] + "</b></div>"; }).join("") + "</div>" +
      "<p><b>Pays concernés :</b> " + ctys + "</p>" + (i.from ? "<p><b>Origine :</b> " + esc(i.from) + " · <b>Destination :</b> " + esc(i.to) + (i.via ? " · <b>Traverse :</b> " + esc(i.via) : "") + "</p>" : "") +
      "<p><b>Pourquoi c'est important :</b> " + esc(i.why) + "</p>" +
      (i.ref ? (function () { var gs = gxGasStat(i.id); return "<p><b>Situation :</b> " + esc(i.ref.replace(/ État actuel : voir les titres\./, "")) + " " + (gs && gs.none ? '<span class="gxpill off">confirmé par la mesure : aucun flux publié (ENTSOG)</span>' : gs && gs.zero ? '<span class="gxpill off">confirmé par la mesure : flux nul le ' + shortD(gs.d) + " (ENTSOG)</span>" : gs ? '<span class="gxpill multi">la situation a changé : ' + fmt(gs.v, 0) + " GWh/j mesurés le " + shortD(gs.d) + "</span>" : "") + "</p>"; })() : "") +
      "<h3>Événements récents (sources pro et officielles, 30 jours)</h3>" + (C.length ? '<ul class="gxlist">' + C.slice(0, 8).map(function (c) { return "<li><b>" + esc(c.ity) + "</b> " + gxPill(c) + " <small>" + gxWhen(c.t1) + " · " + esc(c.src.slice(0, 3).join(", ")) + '</small><br>' + gxFA(c) + "</li>"; }).join("") + "</ul>" : '<p class="hint">Rien à signaler sur cette infrastructure dans les titres pro et officiels des 30 derniers jours.</p>') +
      gxGasHtml(i.id) +
      "<h3>Conséquences possibles</h3><p>Une interruption confirmée réduit l'offre de " + esc(i.fl) + " (" + (GX_IMP[i.imp] || "") + "). Marchés à surveiller : " + esc(i.mk.join(", ")) + ".</p>" +
      '<p class="hint">À confirmer par : un communiqué de l\'opérateur ou d\'un gouvernement, plusieurs médias professionnels, une réaction des prix (' + esc(i.mk[0]) + ') le même jour. À l\'inverse, une reprise annoncée ou l\'absence de réaction des prix affaiblit la lecture.</p>' +
      '<p class="hint">Fiche de référence saisie à la main (' + esc(REF.inf.asof) + ", tracé simplifié). État en direct : titres du journal du robot. Ce n'est pas un conseil d'investissement.</p>" +
      (i.pt || i.routes ? '<p><button type="button" class="chip" data-gxinfgo="' + esc(i.id) + '">Voir sur le globe</button></p>' : "");
    openDetail({ t: i.n, val: i.ty, sub: (gxInfLive()[i.id] ? "⚠ événement en 72 h · " : "") + (GX_IMP[i.imp] || ""), extra: h, src: "Registre du terminal ; journal géopolitique" });
    var gs = gxGasStat(i.id); if (gs && !gs.none) setTimeout(function () { var el = $("gxGasCh"); if (el) anaChart(el, [{ main: true, label: "Flux (GWh/j)", color: "#4fb3bf", width: 2, pts: gs.g.s.map(function (r) { return [r[0], r[1]]; }) }], { h: 200, dec: 0, tags: true }); }, 80);
  }
  /* Fiche pays */
  function gxCtyOpen(a3, tries) {
    if (!CT && !(tries || 0)) { gxCT().then(function () { gxCtyOpen(a3, 1); }); return; }
    if (!GJ && (tries || 0) < 6) { loadGJ(); setTimeout(function () { gxCtyOpen(a3, (tries || 0) + 1); }, 700); return; }
    gxRef().then(function () {
      var c = gxC(a3); if (!c) return; var s = gxCtyStats()[a3], rx = gxCtyRx(a3), now = Date.now();
      var C = rx ? gxClusters(gxItems().filter(function (x) { return now - Date.parse(x.ts) < 14 * 864e5 && rx.test(x.t); })) : [], conf = C.filter(function (x) { return x.st !== "one"; });
      var TR = (AUTO && AUTO.trade_reg) || {}, nm = new RegExp("\\b(" + [c.en, c.n].map(function (z) { return String(z).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }).join("|") + ")", "i");
      var sEU = (TR.eu || []).filter(function (r) { return r.c === c.a2 || nm.test(r.t); }), sUS = ((geoData().sanc && geoData().sanc.it) || []).filter(function (r) { return nm.test(r.t); }).slice(0, 5), sUK = (TR.uk || []).filter(function (r) { return nm.test(r.t); }).slice(0, 3), sFR = (TR.us || []).filter(function (r) { return nm.test(r.t + " " + (r.x || "")); }).slice(0, 4);
      var inf = gxInfIn(a3), live = gxInfLive(), st = gxStratOf(a3), dos = s ? s.dos : GX_D.filter(function (d) { return d.cty.indexOf(a3) >= 0; });
      var li = function (x) { return "<li>" + gxPill(x) + " <small>" + gxWhen(x.t1) + " · " + esc(x.src.slice(0, 3).join(", ")) + '</small><br>' + gxFA(x) + "</li>"; };
      var h = '<div class="stats" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px">' +
        [["Capitale", esc(c.cap || "–")], ["Région", esc(c.sr || c.r || "–")], ["Superficie", c.km2 ? fmtN(c.km2, 0) + " km²" : "indisponible"], ["Activité dans l'actualité", s ? '<span style="color:' + GX_RL[s.lv][1] + '">' + GX_RL[s.lv][0] + "</span>" : GX_RL.calme[0]], ["Titres (72 h / 7 j)", s ? s.n72 + " / " + s.n7 : "0 / 0"]]
          .map(function (t) { return '<div class="stat"><small>' + t[0] + "</small><b>" + t[1] + "</b></div>"; }).join("") + "</div>" +
        '<p class="hint">« Activité » = nombre de titres pro et officiels qui citent le pays et dossiers majeurs (calcul du terminal, pas une note de risque officielle).</p>';
      h += "<h3>Crises et dossiers suivis</h3>" + (dos.length ? "<p>" + dos.map(function (d) { return '<button type="button" class="gxlink" data-gxdos="' + d.id + '">' + esc(d.t) + "</button> <small>(" + esc(d.cat) + ")</small>"; }).join(" · ") + "</p>" : '<p class="hint">Aucun dossier du terminal ne vise ce pays.</p>');
      h += "<h3>Derniers faits confirmés (14 jours)</h3>" + (conf.length ? '<ul class="gxlist">' + conf.slice(0, 5).map(li).join("") + "</ul>" : '<p class="hint">Aucun fait confirmé (source officielle ou plusieurs médias).</p>') +
        (C.length > conf.length ? "<details><summary>" + (C.length - conf.length) + " titre(s) d'une seule source, à confirmer</summary><ul class=\"gxlist\">" + C.filter(function (x) { return x.st === "one"; }).slice(0, 8).map(li).join("") + "</ul></details>" : "");
      h += "<h3>Sanctions internationales</h3>" + (sEU.length || sUS.length || sUK.length || sFR.length ?
        '<ul class="gxlist">' + sEU.map(function (r) { return "<li><b>UE</b> · " + esc(r.t) + " <small>(dernière modification " + shortD(r.d) + ')</small> <a href="' + esc(r.l) + '" target="_blank" rel="noopener">acte</a></li>'; }).join("") +
        sUS.map(function (r) { return "<li><b>États-Unis (OFAC)</b> · " + shortD(r.d) + ' · <a href="' + esc(r.l) + '" target="_blank" rel="noopener">' + esc(r.t) + "</a></li>"; }).join("") +
        sUK.map(function (r) { return "<li><b>Royaume-Uni (OFSI)</b> · " + shortD(r.d) + ' · <a href="' + esc(r.l) + '" target="_blank" rel="noopener">' + esc(r.t) + "</a></li>"; }).join("") +
        sFR.map(function (r) { return "<li><b>États-Unis (commerce)</b> · " + shortD(r.d) + ' · <a href="' + esc(r.l) + '" target="_blank" rel="noopener">' + esc(r.t) + "</a></li>"; }).join("") + "</ul>"
        : '<p class="hint">Aucune mesure trouvée dans les registres lus par le robot (UE, OFAC, OFSI, Journal officiel fédéral)' + (AUTO && AUTO.trade_reg ? "" : " : registres pas encore reçus") + ".</p>");
      h += "<h3>Infrastructures stratégiques</h3>" + (inf.length ? '<ul class="gxlist">' + inf.map(function (i) { return '<li><button type="button" class="gxlink" data-gxinf="' + i.id + '">' + esc(i.n) + "</button> <small>" + esc(i.ty) + " · " + (GX_IMP[i.imp] || "") + "</small>" + (live[i.id] ? ' <span class="gxpill cont">⚠ ' + esc(live[i.id][0].ity) + " (72 h)</span>" : "") + "</li>"; }).join("") + "</ul>" : '<p class="hint">Aucune infrastructure de ce pays dans le registre du terminal (registre limité aux sites d\'importance régionale ou mondiale).</p>');
      h += "<h3>Routes maritimes</h3>" + (st.length ? "<p>" + st.map(function (n) { var l = gxLvl(n); return '<button type="button" class="gxlink" data-gxst="' + esc(n) + '">' + esc(shipName(n).fr) + "</button>" + (l ? ' <span style="color:' + l.c + '">● ' + l.t + "</span>" : ""); }).join(" · ") + "</p>" : '<p class="hint">Aucun passage suivi n\'est riverain de ce pays.</p>') +
        (c.b.length ? "<p><b>Pays voisins :</b> " + c.b.map(function (b) { var v = gxC(b); return v ? '<button type="button" class="gxlink" data-gxcty="' + b + '">' + v.f + " " + esc(v.n) + "</button>" : ""; }).join(", ") + "</p>" : "<p><b>Pays voisins :</b> aucun (pays insulaire)</p>");
      h += "<h3>Principaux partenaires commerciaux et énergétiques</h3>" + gxCTHtml(a3);
      var mk = {}; dos.forEach(function (d) { d.as.forEach(function (a) { var x = gxAsset(a); if (x) mk[x.n] = x; }); }); inf.forEach(function (i) { i.mk.forEach(function (m) { mk[m] = mk[m] || null; }); });
      h += "<h3>Conséquences économiques et financières possibles</h3>" + (dos.length ? '<ul class="gxlist">' + dos.slice(0, 2).map(function (d) { return d.tr.slice(0, 3).map(function (t) { return "<li><b>" + esc(t[0]) + "</b> : " + esc(t[1]) + " <small>À vérifier : " + esc(t[2]) + "</small></li>"; }).join(""); }).join("") + "</ul>" : "") +
        (Object.keys(mk).length ? "<p><b>Marchés à surveiller :</b> " + Object.keys(mk).map(function (k) { var x = mk[k]; return esc(k) + (x && x.c1 !== null && x.c1 !== undefined ? " (" + gxSign(x.c1, 2) + (x.bp ? " pb" : " %") + " sur 1 j)" : ""); }).join(", ") + "</p>" : '<p class="hint">Pas de mécanisme de marché identifié par le terminal pour ce pays.</p>');
      h += '<p class="hint">Sources : titres pro et officiels (journal du robot), registres de sanctions officiels, FMI PortWatch, registre d\'infrastructures du terminal. Une donnée absente est indiquée comme telle : rien n\'est estimé. Ce n\'est pas un conseil d\'investissement.</p>';
      openDetail({ t: c.f + " " + c.n, val: c.cap ? "Capitale : " + c.cap : "", sub: (c.sr || c.r || "") + (s ? " · " + GX_RL[s.lv][0] : ""), extra: h, src: "Géopolitique" });
    });
  }
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-gxcty],[data-gxinf],[data-gxinfgo]"); if (!t) return; e.preventDefault();
    if (t.dataset.gxcty) gxCtyOpen(t.dataset.gxcty); else if (t.dataset.gxinf) gxInfOpen(t.dataset.gxinf);
    else { var i = REF.inf.it.filter(function (x) { return x.id === t.dataset.gxinfgo; })[0], ll = i.pt || i.routes[0][Math.floor(i.routes[0].length / 2)]; if (typeof closeDetail === "function") closeDetail();
      if (GX.tab !== "carte") { GX.tab = "carte"; renderGeoX(); } setTimeout(function () { GLB.auto = false; GLB.rot = [-ll[0], Math.max(-60, Math.min(60, -ll[1]))]; GLB.zoom = Math.max(GLB.zoom, 2.6); var cv = $("gxGlobe"); if (cv) cv.scrollIntoView({ behavior: "smooth", block: "center" }); gxGlobeLoop(); }, 700); }
  });
  /* Dessin : pays (remplissage selon l'activité ou le filtre), frontières, infrastructures, noms et capitales */
  function gxDrawCountries(ctx, path) {
    var F = !GLB.fast && GLB.zoom >= 2.6 && GLB.cty50 ? GLB.cty50 : GLB.cty; if (!F || !REF.c) return;
    var S = gxCtyStats(), filt = GXF.reg || GXF.lv || GXF.cat || GXF.imp;
    F.features.forEach(function (f) {
      var a3 = REF.byNum[String(+f.id)], s = a3 && S[a3], on = filt ? a3 && gxCtyPass(a3) : true, col = null;
      if (filt) col = on ? "rgba(242,176,30,.30)" : null; else if (GLB.lay.risk && s && s.lv !== "calme") col = s.lv === "eleve" ? "rgba(255,92,79,.32)" : s.lv === "modere" ? "rgba(242,176,30,.22)" : "rgba(143,179,217,.12)";
      if (GLB.selC === a3) col = "rgba(242,176,30,.45)";
      if (col) { ctx.beginPath(); path(f); ctx.fillStyle = col; ctx.fill(); }
    });
    ctx.beginPath(); path(!GLB.fast && GLB.zoom >= 2.6 && GLB.bor50 ? GLB.bor50 : GLB.bor); ctx.strokeStyle = "rgba(246,241,230,.32)"; ctx.lineWidth = GLB.zoom >= 2.2 ? 0.8 : 0.55; ctx.stroke();
  }
  function gxDrawInfra(ctx, path, pr, vis, hit) {
    if (!GLB.lay.inf || !REF.inf) return; var live = gxInfLive(); GLB.lines = [];
    REF.inf.it.forEach(function (i) {
      var ev = live[i.id], gas = i.ty === "gazoduc", off = i.ref && /arr[eê]t|endommag/i.test(i.ref);
      if (i.routes) i.routes.forEach(function (r) {
        ctx.beginPath(); path({ type: "LineString", coordinates: r }); if (off) ctx.setLineDash([3, 3]);
        ctx.strokeStyle = ev ? "#ff3b3b" : off ? "rgba(141,135,122,.6)" : gas ? "rgba(79,179,191,.75)" : "rgba(212,160,23,.75)"; ctx.lineWidth = ev ? 2.4 : 1.2; ctx.stroke(); ctx.setLineDash([]);
        var pts = r.filter(function (q) { return vis(q[0], q[1]); }).map(function (q) { return pr(q); }); if (pts.length > 1) GLB.lines.push({ id: i.id, pts: pts });
      });
      else if (i.pt && vis(i.pt[0], i.pt[1]) && (i.imp === "mondial" || GLB.zoom >= 1.6)) {
        var p = pr(i.pt), z = 3.2 + (i.imp === "mondial" ? 1.2 : 0); ctx.beginPath(); ctx.rect(p[0] - z, p[1] - z, z * 2, z * 2);
        ctx.fillStyle = ev ? "#ff3b3b" : /GNL/.test(i.ty) ? "#4fb3bf" : /port/.test(i.ty) ? "#cfc8b8" : "#d4a017"; ctx.fill(); ctx.strokeStyle = "#0b1420"; ctx.lineWidth = 0.8; ctx.stroke();
        if (GLB.zoom >= 2.4) { gxLabel(ctx, i.n.replace(/^(Usine de traitement|Raffinerie et port|Port et stockage|Port et raffinage|Port et raffinerie|Ports du canal|Ports|Terminal pétrolier|Terminal|Raffinerie|Stockage|Port) (de l'île |de l'|de |du |d'|des )?/, "").replace(/ \(Port-Saïd, Aïn Soukhna\)/, ""), p[0] + z + 3, p[1] + 3, "10px IBM Plex Sans, sans-serif", "rgba(246,241,230,.75)"); }
        hit.push({ x: p[0], y: p[1], r: z + 5, k: "inf", id: i.id });
      }
    });
  }
  /* place une étiquette seulement si elle ne recouvre pas une autre (évite le désordre) */
  function gxLabel(ctx, txt, x, y, font, col, center) {
    ctx.font = font; var w = ctx.measureText(txt).width, x0 = center ? x - w / 2 : x, b = [x0 - 2, y - 11, x0 + w + 2, y + 3];
    if ((GLB.lbl || []).some(function (q) { return b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1]; })) return false;
    (GLB.lbl = GLB.lbl || []).push(b); ctx.fillStyle = col; ctx.textAlign = "left"; ctx.fillText(txt, x0, y); return true;
  }
  function gxDrawLabels(ctx, pr, vis) {
    if (!GLB.cty || !REF.c || !GLB.lay.names || GLB.fast) return; var F = GLB.cty;
    if (!GLB.cen) { GLB.cen = {}; F.features.forEach(function (f) { GLB.cen[f.id] = [window.d3.geoCentroid(f), Math.sqrt(window.d3.geoArea(f))]; }); }
    ctx.textAlign = "center"; ctx.font = (GLB.zoom >= 3 ? "11px" : "10px") + " IBM Plex Sans, sans-serif";
    if (!GLB.lord) GLB.lord = F.features.slice().sort(function (a, b) { return ((GLB.cen[b.id] || [0, 0])[1]) - ((GLB.cen[a.id] || [0, 0])[1]); });
    GLB.lord.forEach(function (f) { var a3 = REF.byNum[String(+f.id)], c = a3 && gxC(a3), ce = GLB.cen[f.id]; if (!c || !ce || ce[1] * GLB.zoom < 0.2 || !vis(ce[0][0], ce[0][1])) return; var p = pr(ce[0]); gxLabel(ctx, c.n.toUpperCase(), p[0], p[1], (GLB.zoom >= 3 ? "11px" : "10px") + " IBM Plex Sans, sans-serif", "rgba(246,241,230,.5)", 1); });
    ctx.textAlign = "left";
    if (GLB.zoom >= 2.6) (REF.c.cities || []).forEach(function (v) { if (!vis(v[2], v[1])) return; var p = pr([v[2], v[1]]); ctx.beginPath(); ctx.arc(p[0], p[1], 1.6, 0, 7); ctx.fillStyle = "rgba(246,241,230,.6)"; ctx.fill(); gxLabel(ctx, v[0], p[0] + 3, p[1] - 2, "9px IBM Plex Sans, sans-serif", "rgba(246,241,230,.6)"); });
    if (GLB.zoom >= 2.2) Object.keys(REF.c.c).forEach(function (a3) { var c = REF.c.c[a3]; if (!c.cll || !vis(c.cll[1], c.cll[0])) return; var p = pr([c.cll[1], c.cll[0]]); ctx.beginPath(); ctx.arc(p[0], p[1], 2.2, 0, 7); ctx.fillStyle = "#f6f1e6"; ctx.fill(); ctx.strokeStyle = "#0b1420"; ctx.stroke(); gxLabel(ctx, c.cap, p[0] + 4, p[1] - 3, "10px IBM Plex Sans, sans-serif", "rgba(246,241,230,.8)"); });
  }
  function gxPickLine(x, y, tol) {
    var best = null, bd = tol || 7;
    (GLB.lines || []).forEach(function (L) { for (var i = 1; i < L.pts.length; i++) { var a = L.pts[i - 1], b = L.pts[i], dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy, t = l2 ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l2)) : 0, d = Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy); if (d < bd) { bd = d; best = L.id; } } });
    return best ? { k: "inf", id: best } : null;
  }
  function gxPickCty(cv, ev) {
    if (!GLB.pr || !GLB.cty || !REF.c) return null; var b = cv.getBoundingClientRect(), ll = GLB.pr.invert([ev.clientX - b.left, ev.clientY - b.top]); if (!ll || isNaN(ll[0])) return null;
    if (GLB.mode !== "plan" && window.d3.geoDistance(ll, [-GLB.rot[0], -GLB.rot[1]]) > Math.PI / 2) return null;
    var f = (GLB.zoom >= 2.6 && GLB.cty50 ? GLB.cty50 : GLB.cty).features.filter(function (f) { return window.d3.geoContains(f, ll); })[0], a3 = f && REF.byNum[String(+f.id)];
    return a3 ? { k: "cty", a3: a3 } : null;
  }
  function gxLoad50() {
    if (GLB.l50) return; GLB.l50 = 1;
    fetch("https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/countries-50m.json").then(function (r) { return r.json(); }).then(function (w) { GLB.cty50 = window.topojson.feature(w, w.objects.countries); GLB.bor50 = window.topojson.mesh(w, w.objects.countries, function (a, b) { return a !== b; }); gxGlobeDraw(); }).catch(function () { GLB.l50 = 0; });
  }
  /* Partenaires commerciaux (ONU Comtrade, fichier comtrade.json du robot) et flux réels des gazoducs (ENTSOG, dans macro.json) */
  var CT = null, CT_P = null;
  function gxCT() {
    if (CT_P) return CT_P; var p = Promise.reject(new Error("start"));
    AUTO_URLS.forEach(function (u) { p = p.catch(function () { return fetch(u.replace("macro.json", "comtrade.json") + "?t=" + Math.floor(Date.now() / 36e5), { cache: "no-store" }).then(function (r) { if (!r.ok) throw new Error("http " + r.status); return r.json(); }); }); });
    CT_P = p.then(function (j) { CT = j; return j; }).catch(function () { CT_P = null; return null; }); return CT_P;
  }
  var CT_NES = { "490": "Autres pays d'Asie (non précisés)", "899": "Zones non précisées", "839": "Zones franches", "837": "Soutage (navires)", "838": "Zones franches", "0": "Monde" };
  function gxCTName(k) { var c = gxC(k); return c ? c.f + " " + c.n : (CT_NES[k] || "code ONU " + k); }
  function gxBn(v) { return v >= 1e9 ? fmt(v / 1e9, 1) + " Md$" : fmt(v / 1e6, 0) + " M$"; }
  function gxCTHtml(a3) {
    var r = CT && CT.c && CT.c[a3]; if (!r) return '<p class="hint">' + (CT ? "Pas encore relevé pour ce pays : le robot lit 20 pays par passage (tous les pays en quelques jours)." : "Données ONU Comtrade pas encore reçues.") + "</p>";
    var blk = function (o, t) { if (!o || !o.tot) return ""; return "<div><b>" + t + "</b> <small>(" + gxBn(o.tot) + ")</small><ol class=\"gxct\">" + o.top.slice(0, 6).map(function (x) { return "<li>" + (gxC(x[0]) ? '<button type="button" class="gxlink" data-gxcty="' + x[0] + '">' + esc(gxCTName(x[0])) + "</button>" : esc(gxCTName(x[0]))) + ' <span class="num">' + fmt(x[1] / o.tot * 100, 0) + " %</span></li>"; }).join("") + "</ol></div>"; };
    return '<div class="gxctg">' + blk(r.tx, "Exporte vers") + blk(r.tm, "Importe de") + blk(r.ex, "Énergie : exporte vers") + blk(r.em, "Énergie : importe de") + "</div>" +
      '<p class="hint">ONU Comtrade (déclarations douanières du pays), année ' + (r.y || "–") + ", relevé du " + shortD(r.at) + ". « Énergie » = combustibles minéraux, pétrole, gaz (chapitre 27). Les données ont 1 à 2 ans de retard ; « non précisés » = partenaire caché par le pays déclarant.</p>";
  }
  function gxGas(id) { var g = AUTO && AUTO.gasflow && AUTO.gasflow.p && AUTO.gasflow.p[id]; return g || null; }
  function gxGasStat(id) {
    var g = gxGas(id); if (!g) return null; if (!g.s || !g.s.length) return { g: g, none: 1 };
    var L = g.s, last = L[L.length - 1], av = L.slice(-31, -1).reduce(function (a, x) { return a + x[1]; }, 0) / Math.max(1, L.slice(-31, -1).length);
    return { g: g, d: last[0], v: last[1], av: av, dev: av > 1 ? (last[1] / av - 1) * 100 : null, zero: last[1] < 1, stop: last[1] < 1 && av > 20 };
  }
  function gxGasHtml(id) {
    var st = gxGasStat(id); if (!st) return "";
    if (st.none) return "<h3>Flux réel mesuré</h3><p>Aucune donnée de flux publiée au point « " + esc(st.g.pt) + " » (ENTSOG) : gazoduc à l'arrêt ou point non publié.</p>";
    return "<h3>Flux réel mesuré (ENTSOG)</h3><p><b>" + fmt(st.v, 0) + " GWh/jour</b> le " + shortD(st.d) + " à " + esc(st.g.pt) + (st.av > 1 ? " · moyenne 30 jours " + fmt(st.av, 0) + " GWh/j (" + gxSign(st.dev, 0) + " %)" : "") + (st.stop ? ' · <span class="gxbdi">flux tombé à zéro</span>' : st.zero ? " · flux nul (déjà nul sur 30 jours)" : "") + '</p><div class="uchart" id="gxGasCh"></div><p class="hint">Flux physique quotidien mesuré par les gestionnaires de réseau, publié sur la plateforme officielle ENTSOG (données de la veille).</p>';
  }
  /* Carte officielle MarineTraffic intégrée (version « embed » prévue pour les sites ; leurs données, leur affichage, satellite compris).
     Le terminal n'extrait aucune donnée de MarineTraffic : la carte s'affiche telle quelle dans un cadre. */
  var GX_MTZ = [["Ormuz et golfe d'Oman", 26.0, 56.5, 7], ["Bab el-Mandeb et mer Rouge", 14.5, 42.5, 6], ["Canal de Suez", 30.3, 32.4, 8], ["Mer Noire et Bosphore", 43.2, 33.5, 6],
    ["Détroit de Taïwan", 24.2, 119.8, 7], ["Malacca et Singapour", 2.8, 101.5, 7], ["Canal de Panama", 9.1, -79.7, 9], ["Baltique", 58.5, 22, 6], ["Monde", 20, 30, 2]];
  function gxMTUrl(lat, lon, z) { return "https://www.marinetraffic.com/en/ais/embed/zoom:" + z + "/centery:" + lat + "/centerx:" + lon + "/maptype:4/shownames:false/mmsi:0/shipid:0/fleet:/fleet_id:/vtypes:/showmenu:/remember:false"; }
  function gxMTFrame(lat, lon, z, h) { return '<div class="gxmt"><iframe title="Carte MarineTraffic en direct" src="' + gxMTUrl(lat, lon, z) + '" loading="lazy" referrerpolicy="no-referrer-when-downgrade" style="height:' + (h || 460) + 'px"></iframe></div><p class="hint">Carte en direct de MarineTraffic (service extérieur intégré : positions AIS terrestres et satellite, couleurs MarineTraffic : vert = cargo, rouge = pétrolier, bleu = passagers). Touchez un navire dans la carte pour son nom. Le terminal n\'enregistre ni ne recalcule ces données.</p>'; }
  function gxMTSec() {
    var i = Math.max(0, Math.min(GX_MTZ.length - 1, GX.mt || 0)), m = GX_MTZ[i];
    return '<section class="gxsec"><h3>Navires en direct (carte MarineTraffic)</h3><div class="gxcl">' + GX_MTZ.map(function (x, k) { return '<button type="button" class="chip" data-gxmt="' + k + '" aria-pressed="' + (k === i) + '">' + esc(x[0]) + "</button>"; }).join("") + "</div>" + gxMTFrame(m[1], m[2], m[3]) + "</section>";
  }
  document.addEventListener("click", function (e) { var t = e.target.closest && e.target.closest("[data-gxmt],[data-gxmtst]"); if (!t) return; e.preventDefault();
    if (t.dataset.gxmt) { GX.mt = +t.dataset.gxmt; renderGeoX(); var f = document.querySelector(".gxmt"); if (f) f.scrollIntoView({ block: "center" }); return; }
    var q = ((WMAP && WMAP.pts) || {})[t.dataset.gxmtst]; if (!q) return; var box = $("gxStMt"); if (box) box.innerHTML = gxMTFrame(q[2], q[3], 8, 380); });
  /* ---------- Rubrique « Actualité et drivers » : les thèmes géopolitiques qui font bouger les marchés en ce moment ----------
     Calculé uniquement à partir des titres pro et officiels (rythme, ton escalade / apaisement) et des cours ; aucune prévision. */
  var GX_ESC = /\b(attack\w*|strikes?|struck|missiles?|drones?|bomb\w*|shell\w*|invad\w*|invasion|troops|offensive|escalat\w*|threat\w*|blockade|seiz\w*|sanction\w*|tariffs?|retaliat\w*|killed|clash\w*|mobiliz\w*|attaqu\w*|frappes?|menace\w*|blocus|escalade|représailles)\b/i;
  var GX_DESC = /\b(ceasefire|cease-fire|truce|talks|negotiat\w*|deal|agreement|accord|withdraw\w*|de-?escalat\w*|eas(e|es|ed|ing)|lift\w*|reopen\w*|resum\w*|release\w*|peace|diplomac\w*|cessez-le-feu|trêve|négociation\w*|apaisement|levée)\b/i;
  function gxDrivers(D) {
    var now = Date.now();
    return D.map(function (o) {
      var its = []; o.C.forEach(function (c) { c.it.forEach(function (x) { its.push(x); }); });
      var n24 = its.filter(function (x) { return now - Date.parse(x.ts) < 864e5; }).length, n7 = its.filter(function (x) { return now - Date.parse(x.ts) < 7 * 864e5; }).length, avg = n7 / 7;
      var r48 = its.filter(function (x) { return now - Date.parse(x.ts) < 48 * 36e5; }), esc_ = r48.filter(function (x) { return GX_ESC.test(x.t); }).length, des = r48.filter(function (x) { return GX_DESC.test(x.t); }).length;
      var mom = n24 >= Math.max(3, avg * 1.5) ? ["en accélération", "#ff5c4f"] : n24 === 0 && n7 > 0 ? ["en recul", "#8fb3d9"] : n7 === 0 ? ["calme", "#8d877a"] : ["actif, rythme habituel", "#f2b01e"];
      var ton = esc_ + des < 2 ? ["ton indéterminé", "#8d877a"] : esc_ >= des * 1.5 ? ["ton d'escalade", "#ff5c4f"] : des >= esc_ * 1.5 ? ["ton d'apaisement", "#3ddc97"] : ["ton partagé", "#f2b01e"];
      var conf = o.C.filter(function (c) { return c.st !== "one"; })[0], A = o.d.as.map(gxAsset).filter(Boolean);
      return { o: o, n24: n24, n7: n7, avg: avg, esc: esc_, des: des, mom: mom, ton: ton, conf: conf, A: A, sc: n24 * 2 + n7 / 7 + (o.d.major ? 2 : 0) + (conf && now - conf.t1 < 864e5 ? 3 : 0) };
    }).filter(function (x) { return x.n7 > 0; }).sort(function (a, b) { return b.sc - a.sc; });
  }
  function gxTabDrivers(D) {
    var L = gxDrivers(D), top = L.slice(0, 6), MK = gxMkRows();
    var head = '<section class="gxsec"><h3>Les drivers géopolitiques du moment</h3><p class="hint">Classés par importance actuelle : nombre de titres des dernières 24 h contre la moyenne de la semaine, faits confirmés, dossiers majeurs. « Ton » = mots d\'escalade ou d\'apaisement dans les titres des 48 dernières heures (lecture automatique, à vérifier). Ce n\'est pas une prévision.</p></section>';
    var cards = top.map(function (x, k) { var d = x.o.d, c = x.conf || x.o.C[0];
      return '<section class="gxsec gxdrv"><div class="gxdrvh"><span class="gxdrvn">' + (k + 1) + '</span><button type="button" class="gxlink gxdrvt" data-gxdos="' + d.id + '">' + esc(d.t) + "</button></div>" +
        '<p class="gxdrvs"><span style="color:' + x.mom[1] + '">● ' + x.mom[0] + '</span> <small class="num">(' + x.n24 + " titres en 24 h, moyenne " + fmt(x.avg, 1) + '/jour)</small> · <span style="color:' + x.ton[1] + '">' + x.ton[0] + '</span> <small class="num">(' + x.esc + " escalade / " + x.des + " apaisement, 48 h)</small></p>" +
        (c ? "<p>" + gxPill(c) + " <small>" + gxWhen(c.t1) + " · " + esc(c.src.slice(0, 3).join(", ")) + '</small><br>' + gxFA(c) + "</p>" : "") +
        '<div class="gxdrvg"><div><small>Pourquoi ça compte pour les marchés</small><ul class="gxlist">' + d.tr.slice(0, 2).map(function (t) { return "<li><b>" + esc(t[0]) + "</b> : " + esc(t[1]) + "</li>"; }).join("") + "</ul></div>" +
        "<div><small>Ce qui confirmerait la lecture</small><ul class=\"gxlist\">" + d.tr.slice(0, 2).map(function (t) { return "<li>" + esc(t[2]) + "</li>"; }).join("") + "</ul></div>" +
        "<div><small>Actifs concernés (dernière clôture, 1 jour)</small><p>" + (x.A.length ? x.A.map(function (a) { return gxAL(a) + ' <span class="num ' + (a.c1 > 0 ? "up" : a.c1 < 0 ? "down" : "") + '">' + gxSign(a.c1, 2) + (a.bp ? " pb" : " %") + "</span>"; }).join(" · ") : "cours indisponibles") + "</p></div></div>" +
        (d.st && d.st.length ? '<p class="gxdrvf"><small>Flux physiques :</small> ' + d.st.map(function (n) { var l = gxLvl(n); return l ? '<button type="button" class="gxlink" data-gxst="' + esc(n) + '">' + esc(l.x.fr) + '</button> <span style="color:' + l.c + '">' + l.t + "</span>" : ""; }).filter(Boolean).join(" · ") + "</p>" : "") + "</section>";
    }).join("");
    var rest = L.slice(6);
    var tbl = rest.length ? '<section class="gxsec"><h3>Autres thèmes suivis</h3><div class="tbl"><table class="gxt"><thead><tr><th>Thème</th><th>Rythme</th><th class="r">Titres 24 h</th><th>Ton (48 h)</th></tr></thead><tbody>' + rest.map(function (x) { return '<tr><td><button type="button" class="gxlink" data-gxdos="' + x.o.d.id + '">' + esc(x.o.d.t) + '</button></td><td><span style="color:' + x.mom[1] + '">' + x.mom[0] + '</span></td><td class="r num">' + x.n24 + '</td><td><span style="color:' + x.ton[1] + '">' + x.ton[0] + "</span></td></tr>"; }).join("") + "</tbody></table></div></section>" : "";
    var mk = MK.length ? '<section class="gxsec"><h3>Thermomètre des marchés exposés</h3><p>' + MK.map(function (a) { return gxAL(a) + ' <span class="num ' + (a.c1 > 0 ? "up" : a.c1 < 0 ? "down" : "") + '">' + gxSign(a.c1, 2) + (a.bp ? " pb" : " %") + "</span>"; }).join(" · ") + '</p><p class="hint">Clôtures (Yahoo), variation sur 1 jour. Un mouvement peut venir d\'autre chose que la géopolitique (chiffres économiques, banques centrales).</p></section>' : "";
    return head + gxThermoHtml() + (cards || '<p class="hint">Aucun thème actif dans les titres de la semaine.</p>') + mk + tbl;
  }
  /* ---------- Fiche d'un fait (clic sur n'importe quel titre) : sources, pays, dossiers, infrastructures, mécanisme, réaction des marchés ---------- */
  GX.FX = GX.FX || {};
  function gxCtyLinkName(nm) {
    if (REF.c && !REF.byName) { REF.byName = {}; Object.keys(REF.c.c).forEach(function (k) { REF.byName[REF.c.c[k].n] = k; }); ((WMAP && WMAP.c) || []).forEach(function (x) { if (!REF.byName[x[1]]) REF.byName[x[1]] = x[0]; }); }
    var a3 = REF.byName && REF.byName[nm]; return a3 ? '<button type="button" class="gxlink" data-gxcty="' + a3 + '">' + esc(nm) + "</button>" : esc(nm); }
  function gxFA(c) { if (!c || !c.key) return ""; GX.FX[c.key] = c; return '<button type="button" class="gxlink gxfact" data-gxfx="' + esc(c.key) + '">' + esc(c.title) + '</button> <a class="gxsrcl" href="' + esc(c.l) + '" target="_blank" rel="noopener" title="Ouvrir l\'article d\'origine">↗</a>'; }
  var GX_HQN = { "GC=F": "Or (COMEX)", "BZ=F": "Pétrole Brent", "CL=F": "Pétrole WTI", "TTF=F": "Gaz européen (TTF)", "DX-Y.NYB": "Dollar (DXY)", "^TNX": "Taux US 10 ans", "2YY=F": "Taux US 2 ans", "EURUSD=X": "EUR/USD", "JPY=X": "USD/JPY", "^GSPC": "S&P 500", "^VIX": "VIX", "BTC-USD": "Bitcoin", "CHF=X": "USD/CHF" };
  var GX_ASY = { "BZ=F": "BZ=F", "CL=F": "CL=F", "TTF=F": "TTF=F", "GC=F": "GC=F", "DX-Y.NYB": "DX-Y.NYB", "^TNX": "^TNX", eur: "EURUSD=X", jpy: "JPY=X", gold: "GC=F" };
  function gxFactOpen(k) {
    var c = GX.FX[k]; if (!c) return;
    var titles = c.it.map(function (x) { return x.t; }).join(" "), tx = titles + " " + c.it.map(function (x) { return x.x || ""; }).join(" ").slice(0, 800);
    var dos = GX_D.filter(function (d) { return d.kw.test(tx) && (!d.need || d.need.test(tx)); });
    var ctys = REF.c ? Object.keys(REF.c.c).filter(function (a) { var rx = REF.c.c[a].num && gxCtyRx(a); return rx && rx.test(titles); }).slice(0, 8) : [];
    var inf = REF.inf ? REF.inf.it.filter(function (i) { return new RegExp(i.kw, "i").test(tx); }) : [], sts = Object.keys(GX_STK).filter(function (n) { return GX_STK[n].test(tx); });
    var cal = (((CAL() || {}).events) || []).filter(function (e) { var t = Date.parse(e.d); return (e.i === "High" || e.i === "Medium") && Math.abs(t - c.t0) <= 3 * 36e5 && /USD|EUR/.test(e.c); }).slice(0, 6);
    var near = []; dos.slice(0, 1).forEach(function (d) { gxBuild().filter(function (o) { return o.d.id === d.id; }).forEach(function (o) { near = o.C.filter(function (x) { return x.key !== c.key && Math.abs(x.t1 - c.t1) < 72 * 36e5; }).slice(0, 5); }); });
    var why = { off: "Publié par une source officielle (gouvernement, ONU, UE…).", multi: c.src.length + " médias professionnels différents rapportent ce fait.", one: "Un seul média professionnel le rapporte pour l'instant ; le statut change tout seul si d'autres le reprennent." }[c.st];
    var h = "<p>" + gxPill(c) + " " + esc(why) + "</p><p><small>Première mention : " + gxWhen(c.t0) + " · dernière : " + gxWhen(c.t1) + "</small></p>" +
      "<h3>Sources (" + c.it.length + ')</h3><ul class="gxlist">' + c.it.slice(0, 10).map(function (x) { return "<li><small>" + esc(gxSrc(x.src)) + " · " + gxWhen(Date.parse(x.ts)) + '</small><br><a href="' + esc(x.l) + '" target="_blank" rel="noopener">' + esc(x.t) + " ↗</a></li>"; }).join("") + "</ul>" +
      "<h3>Qui et quoi est concerné</h3>" +
      "<p><b>Dossiers :</b> " + (dos.length ? dos.map(function (d) { return '<button type="button" class="gxlink" data-gxdos="' + d.id + '">' + esc(d.t) + "</button>"; }).join(" · ") : "aucun dossier suivi") + "</p>" +
      "<p><b>Pays cités :</b> " + (ctys.length ? ctys.map(function (a) { var x = gxC(a); return '<button type="button" class="gxlink" data-gxcty="' + a + '">' + x.f + " " + esc(x.n) + "</button>"; }).join(", ") : "aucun pays nommé dans les titres") + "</p>" +
      (inf.length || sts.length ? "<p><b>Infrastructures et passages :</b> " + inf.map(function (i) { return '<button type="button" class="gxlink" data-gxinf="' + i.id + '">' + esc(i.n) + "</button>"; }).concat(sts.map(function (n) { return '<button type="button" class="gxlink" data-gxst="' + esc(n) + '">' + esc(shipName(n).fr) + "</button>"; })).join(" · ") + "</p>" : "") +
      (dos.length ? "<h3>Mécanisme économique possible</h3><ul class=\"gxlist\">" + dos[0].tr.slice(0, 4).map(function (t) { return "<li><b>" + esc(t[0]) + "</b> : " + esc(t[1]) + " <small>Ce qui le confirmerait : " + esc(t[2]) + "</small></li>"; }).join("") + "</ul>" : "") +
      '<h3>Réaction des marchés autour du fait</h3><div id="gxFxMk"><p class="hint">Chargement des cours…</p></div>' +
      "<h3>Autres explications possibles dans la même fenêtre</h3>" + (cal.length ? '<ul class="gxlist">' + cal.map(function (e) { return "<li>" + gxWhen(Date.parse(e.d)) + " · <b>" + esc(e.c) + "</b> " + esc(e.t) + (e.a ? " : publié " + esc(e.a) + (e.f ? " (prévu " + esc(e.f) + ")" : "") : "") + "</li>"; }).join("") + "</ul><p class=\"hint\">Une publication économique dans les 3 heures peut expliquer une partie du mouvement : ne pas tout attribuer à la géopolitique.</p>" : '<p class="hint">Aucune publication économique importante (dollar, euro) dans les 3 heures autour du fait : le mouvement a plus de chances d\'être lié à l\'actualité.</p>') +
      (near.length ? "<h3>Faits proches (même dossier, 72 h)</h3><ul class=\"gxlist\">" + near.map(function (x) { return "<li>" + gxPill(x) + " <small>" + gxWhen(x.t1) + "</small><br>" + gxFA(x) + "</li>"; }).join("") + "</ul>" : "") +
      '<p class="hint">Fiche construite automatiquement à partir des titres pro et officiels et des cours de marché. Ce n\'est pas un conseil d\'investissement.</p>';
    openDetail({ t: c.title, val: GX_ST[c.st][0], sub: gxWhen(c.t1) + " · " + c.src.slice(0, 3).join(", "), extra: h, src: "Géopolitique" });
    var sy = ["GC=F", "DX-Y.NYB", "BZ=F", "^TNX"]; dos.forEach(function (d) { d.as.forEach(function (a) { var y = GX_ASY[a[0]]; if (y && sy.indexOf(y) < 0) sy.push(y); }); }); sy = sy.slice(0, 7);
    fetch(LIVE_RELAY.replace(/\/q$/, "/h") + "?s=" + sy.map(encodeURIComponent).join(",") + "&t=" + c.t0, { cache: "no-store" }).then(function (r) { if (!r.ok) throw new Error("http " + r.status); return r.json(); }).then(function (j) {
      var el = $("gxFxMk"); if (!el) return; var Q = j.q || {}, rows = sy.filter(function (x) { return Q[x]; });
      if (!rows.length) { el.innerHTML = '<p class="hint">Cours indisponibles pour cette période.</p>'; return; }
      var cell = function (v) { return v === null || v === undefined ? "–" : '<span class="' + (v > 0 ? "up" : v < 0 ? "down" : "") + '">' + gxSign(v, 2) + " %</span>"; };
      var best = rows.map(function (x) { return [x, Q[x].h4 !== null ? Q[x].h4 : Q[x].h1]; }).filter(function (r) { return r[1] !== null; }).sort(function (a, b) { return Math.abs(b[1]) - Math.abs(a[1]); })[0];
      el.innerHTML = '<div class="tbl"><table class="gxt gxdrv"><thead><tr><th>Actif</th><th class="r">Avant le fait</th><th class="r">+1 h</th><th class="r">+4 h</th><th class="r">+24 h</th><th class="r">Depuis</th></tr></thead><tbody>' +
        rows.map(function (x) { var q = Q[x]; return "<tr><td>" + esc(GX_HQN[x] || x) + '</td><td class="r num">' + fmt(q.b, q.b > 100 ? 1 : 3) + " <small>(" + new Date(q.bt).toLocaleString("fr-FR", { timeZone: KIN, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) + ')</small></td><td class="r num">' + cell(q.h1) + '</td><td class="r num">' + cell(q.h4) + '</td><td class="r num">' + cell(q.h24) + '</td><td class="r num">' + cell(q.now) + "</td></tr>"; }).join("") + "</tbody></table></div>" +
        (best ? "<p>Mouvement le plus net dans les 4 heures : <b>" + esc(GX_HQN[best[0]] || best[0]) + " " + gxSign(best[1], 2) + " %</b>." + (Math.abs(best[1]) < 0.3 ? " C'est faible : le marché ne réagit pas vraiment à ce fait." : "") + "</p>" : "") +
        '<p class="hint">Cours Yahoo Finance (pas de ' + esc(Q[rows[0]].iv) + "), heure du fait = première mention dans le journal. Marché fermé (week-end, nuit) : la réaction apparaît à la réouverture. Taux US : variation en % du rendement, pas en points.</p>";
    }).catch(function () { var el = $("gxFxMk"); if (el) el.innerHTML = '<p class="hint">Cours momentanément indisponibles (relais du terminal).</p>'; });
  }
  document.addEventListener("click", function (e) { var t = e.target.closest && e.target.closest("[data-gxfx]"); if (!t) return; e.preventDefault(); gxFactOpen(t.dataset.gxfx); });
  /* ---------- Thermomètre du risque (calcul du robot) ---------- */
  function gxThermoHtml() {
    var R = AUTO && AUTO.risk_thermo; if (!R) return "";
    var col = R.score >= 75 ? "#ff5c4f" : R.score >= 60 ? "#ef7d45" : R.score >= 35 ? "#f2b01e" : "#3ddc97";
    return '<section class="gxsec gxthermo"><h3>Thermomètre du risque géopolitique</h3><div class="gxthh"><b class="num" style="color:' + col + '">' + R.score + '</b><span>/100 · <b style="color:' + col + '">' + esc(R.lv) + '</b></span></div><div class="gxthbar"><i style="width:' + R.score + "%;background:" + col + '"></i></div>' +
      '<div class="tbl"><table class="gxt"><thead><tr><th>Composante</th><th class="r">Dernière valeur</th><th class="r">Rang sur 1 an</th><th>Date</th></tr></thead><tbody>' + R.parts.map(function (p) { return "<tr><td>" + esc(p[0]) + '</td><td class="r num">' + (p[1] === null ? "–" : fmt(p[1], p[1] > 100 ? 0 : 2)) + '</td><td class="r num">' + (p[2] === null ? "indisponible" : p[2] + " / 100") + "</td><td>" + (p[3] ? shortD(p[3]) : "–") + "</td></tr>"; }).join("") + "</tbody></table></div>" +
      '<p class="hint">Chaque composante est comparée à sa propre année passée (0 = le plus bas de l\'année, 100 = le plus haut) ; le thermomètre est leur moyenne, recalculée toutes les heures. Au-dessus de 75, une alerte part sur ton téléphone.</p></section>';
  }
  /* ---------- Alertes sur téléphone (ntfy) ---------- */
  function gxAlertsHtml() {
    var tp = AUTO && AUTO.alerts_topic, F = (AUTO && AUTO.alerts_feed) || [];
    return '<section class="gxsec"><h3>Alertes sur ton téléphone</h3>' + (tp ? '<p>Installe l\'application gratuite <b>ntfy</b> (Android ou iPhone), touche <b>+</b>, puis abonne-toi au sujet <b class="num">' + esc(tp) + '</b> (serveur ntfy.sh). Le robot t\'envoie une notification dès qu\'une source officielle publie un fait majeur, qu\'un gazoduc tombe à zéro, qu\'un navire sous sanctions entre dans une zone sensible, ou que le thermomètre dépasse 75.</p>' : '<p class="hint">Alertes : en attente du premier passage du robot.</p>') +
      (F.length ? '<ul class="gxlist">' + F.slice(0, 8).map(function (a) { return "<li><small>" + gxWhen(Date.parse(a.ts)) + "</small> <b>" + esc(a.t) + "</b><br>" + (a.l ? '<a href="' + esc(a.l) + '" target="_blank" rel="noopener">' + esc(a.x) + " ↗</a>" : esc(a.x)) + "</li>"; }).join("") + "</ul>" : '<p class="hint">Aucune alerte envoyée pour l\'instant.</p>') + "</section>";
  }
  /* ---------- Navires sous sanctions vus en direct et porte-avions américains ---------- */
  function gxSancHtml() {
    var L = (AIS && AIS.sanc) || [];
    return '<section class="gxsec"><h3>Navires sous sanctions américaines vus en direct</h3>' + (L.length ? '<ul class="gxlist">' + L.slice(0, 15).map(function (v) { return '<li><button type="button" class="gxlink" data-gxll="' + v.lat + "," + v.lon + ',6"><b>' + esc(v.n) + "</b></button> · programme " + esc(v.prog) + " · zone " + esc(v.zf) + " · vu le " + gxWhen(Date.parse(v.ts)) + " · MMSI " + esc(v.mmsi) + "</li>"; }).join("") + "</ul>" : '<p class="hint">Aucun des ' + (AIS && AIS.sdn_n ? AIS.sdn_n + " " : "") + "navires de la liste officielle OFAC n'a été capté dans les zones suivies au dernier relevé AIS" + (AIS ? " (" + gxWhen(Date.parse(AIS.generated)) + ")" : "") + ". La flotte fantôme coupe souvent son AIS : l'absence ne prouve rien.</p>") + "</section>";
  }
  function gxCvnHtml() {
    var U = AUTO && AUTO.usni; if (!U) return "";
    return '<section class="gxsec"><h3>Porte-avions américains</h3><ul class="gxlist">' + U.c.map(function (c) { return "<li>" + (c.lat !== null ? '<button type="button" class="gxlink" data-gxll="' + c.lat + "," + c.lon + ',3"><b>' + esc(c.n) + "</b></button>" : "<b>" + esc(c.n) + "</b>") + " <small>" + esc(c.hull) + "</small> · " + (c.zone ? esc(c.zone) : "zone non précisée dans l'article") + (c.ev ? '<br><small>« ' + esc(c.ev.slice(0, 180)) + " »</small>" : "") + "</li>"; }).join("") + '</ul><p class="hint">USNI News Fleet and Marine Tracker du ' + shortD(U.asof) + ' (hebdomadaire) : <a href="' + esc(U.l) + '" target="_blank" rel="noopener">article ↗</a>. Positions par zone (mer, port), pas des coordonnées exactes. Un porte-avions qui arrive dans le Golfe ou en Méditerranée orientale est un signal de tension.</p></section>';
  }
  /* ---------- Fiche d'un actif (clic sur or, pétrole, dollar, taux…) ---------- */
  function gxAL(a) { return a && a.k ? '<button type="button" class="gxlink" data-gxas="' + esc(a.k) + "|" + (a.dl ? 1 : 0) + '">' + esc(a.n) + "</button>" : esc(a && a.n || ""); }
  function gxAssetOpen(k, dl) {
    var a = gxAsset(dl ? [k, 1] : [k]); if (!a) return; var G = geoData(), pts = [];
    if (dl) { var S = AUTO.daily[k].c; pts = S.slice(-90).map(function (r) { return [r[0], r[1]]; }); }
    else { var sp = ((G.mkt || {})[k] || {}).sp || [], d = new Date(a.d + "T12:00:00Z"), ds = []; for (var q = sp.length - 1; q >= 0; q--) { ds.unshift(d.toISOString().slice(0, 10)); do { d = new Date(d.getTime() - 864e5); } while (d.getUTCDay() === 0 || d.getUTCDay() === 6); } pts = sp.map(function (v, q) { return [ds[q], v]; }); }
    var dos = GX_D.filter(function (d) { return d.as.some(function (x) { return x[0] === k; }); }), B = gxBuild(), u = a.bp ? " pb" : " %";
    var h = '<div class="stats" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:8px">' + [["Dernier", fmt(a.c, a.c > 100 ? 1 : 3)], ["1 jour", gxSign(a.c1, 2) + u], ["5 jours", gxSign(a.c5, 2) + u], ["20 jours", gxSign(a.c20, 2) + u]].map(function (t) { return '<div class="stat"><small>' + t[0] + "</small><b>" + t[1] + "</b></div>"; }).join("") + "</div>" +
      '<div class="uchart" id="gxAsCh"></div><p class="hint">Clôtures quotidiennes (Yahoo), dernière le ' + shortD(a.d) + " ; cours en direct : bandeau du haut.</p>" +
      "<h3>Thèmes géopolitiques qui pèsent sur cet actif</h3>" + (dos.length ? dos.map(function (d) { var o = B.filter(function (x) { return x.d.id === d.id; })[0], c = o && (o.C.filter(function (x) { return x.st !== "one"; })[0] || o.C[0]);
        return '<p><button type="button" class="gxlink" data-gxdos="' + d.id + '"><b>' + esc(d.t) + "</b></button><br><small>" + esc(d.tr.map(function (t) { return t[0]; }).join(" · ")) + "</small>" + (c ? "<br>" + gxPill(c) + " <small>" + gxWhen(c.t1) + "</small> " + gxFA(c) : "") + "</p>"; }).join("") : '<p class="hint">Aucun dossier géopolitique suivi ne vise directement cet actif.</p>') +
      '<p class="hint">Un mouvement de cet actif peut aussi venir des chiffres économiques ou des banques centrales. Ce n\'est pas un conseil d\'investissement.</p>';
    openDetail({ t: a.n, val: fmt(a.c, a.c > 100 ? 1 : 3), sub: gxSign(a.c1, 2) + u + " sur 1 jour · clôture du " + shortD(a.d), extra: h, src: "Géopolitique" });
    if (pts.length > 5) setTimeout(function () { var el = $("gxAsCh"); if (el) anaChart(el, [{ main: true, label: a.n, color: "#f2b01e", width: 2, pts: pts }], { h: 200, dec: a.c > 100 ? 1 : 3, tags: true, price: true }); }, 80);
  }
  /* Un titre seul (incident, alerte, avis officiel) ouvre aussi la fiche d'un fait */
  function gxFI(x) {
    var t = Date.parse(x.ts || x.d || "") || Date.now(), c = { it: [{ t: x.t, l: x.l, src: x.src || "", ts: new Date(t).toISOString(), o: x.o, x: x.x }], src: [gxSrc(x.src || "")], off: !!x.o, st: x.o ? "off" : "one", title: x.t, l: x.l, t0: t, t1: t, key: "i|" + String(x.l || x.t).slice(0, 140) };
    var hit = ((GJ && GJ.it) || []).length ? null : null; return gxFA(c);
  }
  /* Aller à un point sur la carte (porte-avions, navire, zone) */
  function gxGoLL(lat, lon, z) { var go = function () { GLB.auto = false; GLB.rot = [-lon, Math.max(-60, Math.min(60, -lat))]; GLB.zoom = Math.max(GLB.zoom, z || 3); var cv = $("gxGlobe"); if (cv && cv.scrollIntoView) cv.scrollIntoView({ behavior: "smooth", block: "center" }); gxGlobeLoop(); };
    if (typeof closeDetail === "function" && $("drawer") && $("drawer").classList.contains("on")) closeDetail();
    if (GX.tab !== "carte") { GX.tab = "carte"; renderGeoX(); setTimeout(go, 1200); } else go(); }
  document.addEventListener("click", function (e) { var t = e.target.closest && e.target.closest("[data-gxas],[data-gxll]"); if (!t) return; e.preventDefault();
    if (t.dataset.gxas) { var q = t.dataset.gxas.split("|"); gxAssetOpen(q[0], q[1] === "1"); return; }
    var ll = t.dataset.gxll.split(","); gxGoLL(+ll[0], +ll[1], +ll[2] || 3); });
  /* ====================== Drivers et devises (réécrit le 30 nov. 2026) ======================
     Ce qui fait bouger le marché maintenant, régime de risque, drivers avec leur historique et leurs composantes, force des devises,
     catalyseurs à venir. Données : séries quotidiennes du robot (Yahoo, FRED), cotations en direct (relais), calendrier, banques centrales.
     Aucune prévision : des mesures datées et leur lecture habituelle. */
  var DX = { tab: "now", ha: "risk", hb: "gold", hp: 252 };
  try { DX.tab = localStorage.getItem("mf-dx-tab") || "now"; } catch (e) { /* facultatif */ }
  function dxNum(v) { return typeof v === "number" && isFinite(v); }
  function dxD(k) { var x = AUTO && AUTO.daily && AUTO.daily[k]; return x && x.c ? x.c.filter(function (p) { return dxNum(p[1]); }) : []; }
  function dxF(k) { var x = AUTO && AUTO.fred && AUTO.fred[k]; return x && x.hist ? x.hist.filter(function (p) { return dxNum(p[1]); }) : []; }
  function dxMove() { var m = AUTO && AUTO.move; return m && m.hist ? m.hist.filter(function (p) { return dxNum(p[1]); }) : []; }
  function dxRatio(a, b) { var B = {}; b.forEach(function (p) { B[p[0]] = p[1]; }); return a.filter(function (p) { return B[p[0]]; }).map(function (p) { return [p[0], p[1] / B[p[0]]]; }); }
  function dxInv(S) { return S.map(function (p) { return [p[0], 1 / p[1]]; }); }
  function dxChg(S, n, lvl) { if (S.length <= n) return null; var a = S[S.length - 1][1], b = S[S.length - 1 - n][1]; return lvl ? a - b : (a / b - 1) * 100; }
  function dxRank(S, v) { var h = S.slice(-252).map(function (p) { return p[1]; }); if (!h.length || !dxNum(v)) return null; return Math.round(100 * h.filter(function (x) { return x <= v; }).length / h.length); }
  function dxDiffs(S, n, lvl) { var r = []; for (var i = n; i < S.length; i++) r.push(lvl ? S[i][1] - S[i - n][1] : (S[i][1] / S[i - n][1] - 1) * 100); return r; }
  function dxSd(a) { if (a.length < 10) return null; var m = a.reduce(function (s, x) { return s + x; }, 0) / a.length; return Math.sqrt(a.reduce(function (s, x) { return s + (x - m) * (x - m); }, 0) / (a.length - 1)); }
  function dxZ(S, n, lvl, ch) { var sd = dxSd(dxDiffs(S.slice(-260), n, lvl)); return sd && dxNum(ch) ? ch / sd : null; }
  function dxCorr(A, B, n) {
    var bm = {}; B.forEach(function (p, i) { if (i) bm[p[0]] = p[1] / B[i - 1][1] - 1; });
    var x = [], y = []; A.forEach(function (p, i) { if (i && bm[p[0]] !== undefined) { x.push(A[i][1] / A[i - 1][1] - 1); y.push(bm[p[0]]); } });
    x = x.slice(-n); y = y.slice(-n); if (x.length < 20) return null;
    var mx = x.reduce(function (s, v) { return s + v; }, 0) / x.length, my = y.reduce(function (s, v) { return s + v; }, 0) / y.length, sxy = 0, sxx = 0, syy = 0;
    for (var i = 0; i < x.length; i++) { sxy += (x[i] - mx) * (y[i] - my); sxx += (x[i] - mx) * (x[i] - mx); syy += (y[i] - my) * (y[i] - my); }
    return sxx && syy ? sxy / Math.sqrt(sxx * syy) : null;
  }
  /* cotation en direct si elle est fraîche (moins de 20 min, marché ouvert) */
  function dxLive(code) { var q = LIVE && LIVE.q && LIVE.q[code]; return q && dxNum(q.v) && typeof liveFresh === "function" && liveFresh(q) ? q : null; }
  /* ---------- Les drivers suivis ---------- */
  var DX_IMP = [["Or", "gold"], ["Dollar", "usd"], ["EUR/USD", "eur"], ["Actions US", "spx"], ["Yen", "jpy"]];
  var DX_DRV = [
    { id: "fed", n: "Politique de la Fed (taux US à 2 ans)", s: function () { return dxF("DGS2"); }, lvl: 2, u: " %", dec: 2, live: "US2Y",
      comps: [["Taux à 2 ans (FRED)", function () { return dxF("DGS2"); }, 1], ["Taux à 10 ans (FRED)", function () { return dxF("DGS10"); }, 1]],
      imp: { gold: -1, usd: 1, eur: -1, spx: -1, jpy: -1 }, why: "Le taux à 2 ans suit ce que le marché attend de la Fed : s'il monte, le dollar est soutenu et l'or, qui ne rapporte pas d'intérêts, souffre." },
    { id: "real", n: "Taux réels US à 10 ans", s: function () { return dxF("DFII10"); }, lvl: 2, u: " %", dec: 2,
      comps: [["Taux réel 10 ans (TIPS)", function () { return dxF("DFII10"); }, 1], ["Taux nominal 10 ans", function () { return dxF("DGS10"); }, 1]],
      imp: { gold: -1, usd: 1, eur: -1, spx: -1, jpy: -1 }, why: "Le rendement après inflation : c'est le coût d'opportunité de détenir de l'or. Historiquement le premier moteur de l'or (relation affaiblie depuis 2022 par les achats des banques centrales)." },
    { id: "infl", n: "Anticipations d'inflation (10 ans)", s: function () { return dxF("T10YIE"); }, lvl: 2, u: " %", dec: 2,
      comps: [["Inflation attendue à 10 ans", function () { return dxF("T10YIE"); }, 1], ["Inflation attendue dans 5 ans pour 5 ans", function () { return dxF("T5YIFR"); }, 1]],
      imp: { gold: 1, usd: 0, eur: 0, spx: 0, jpy: 0 }, why: "Si le marché attend plus d'inflation, l'or sert de protection ; la Fed peut aussi devenir plus stricte." },
    { id: "curve", n: "Pente de la courbe US (10 ans − 2 ans)", s: function () { return dxF("T10Y2Y"); }, lvl: 2, u: " pt", dec: 2,
      comps: [["Écart 10 ans − 2 ans", function () { return dxF("T10Y2Y"); }, 1]],
      imp: { gold: 1, usd: -1, eur: 1, spx: 0, jpy: 1 }, why: "Une pente qui remonte depuis un niveau inversé accompagne souvent les baisses de taux attendues ; une pente très inversée signale un risque de récession." },
    { id: "usd", n: "Dollar (indice DXY)", s: function () { return dxD("dxy"); }, lvl: 0, u: "", dec: 2, live: ".DXY",
      comps: [["DXY", function () { return dxD("dxy"); }, 0], ["EUR/USD", function () { return dxD("eur"); }, 0]],
      imp: { gold: -1, usd: 1, eur: -1, spx: -1, jpy: -1 }, why: "L'or et la plupart des matières premières sont cotés en dollars : un dollar fort les rend plus chers pour le reste du monde." },
    { id: "risk", n: "Peur des marchés (VIX)", s: function () { return dxD("vix"); }, lvl: 1, u: "", dec: 2, live: ".VIX",
      comps: [["VIX (actions)", function () { return dxD("vix"); }, 1], ["MOVE (taux)", dxMove, 1], ["Écart de crédit haut rendement", function () { return dxF("BAMLH0A0HYM2"); }, 1], ["Stress financier (Fed de Saint-Louis)", function () { return dxF("STLFSI4"); }, 1]],
      imp: { gold: 1, usd: 1, eur: -1, spx: -1, jpy: 1 }, why: "Quand la peur monte, les investisseurs vendent les actifs risqués et achètent les refuges : dollar, yen, franc suisse, or." },
    { id: "credit", n: "Stress du crédit (écart haut rendement)", s: function () { return dxF("BAMLH0A0HYM2"); }, lvl: 2, u: " pt", dec: 2,
      comps: [["Haut rendement US", function () { return dxF("BAMLH0A0HYM2"); }, 1], ["Entreprises bien notées", function () { return dxF("BAMLC0A0CM"); }, 1]],
      imp: { gold: 1, usd: 1, eur: -1, spx: -1, jpy: 1 }, why: "Un écart qui s'élargit montre que les prêteurs exigent plus pour prêter aux entreprises fragiles : signe de tension." },
    { id: "oil", n: "Pétrole (Brent)", s: function () { return dxD("brent"); }, lvl: 0, u: " $", dec: 2, live: "@LCO.1",
      comps: [["Brent", function () { return dxD("brent"); }, 0], ["WTI", function () { return dxD("oil"); }, 0]],
      imp: { gold: 1, usd: 0, eur: -1, spx: -1, jpy: -1 }, why: "Un pétrole plus cher pousse l'inflation, aide le dollar canadien, pèse sur les importateurs (zone euro, Japon)." },
    { id: "growth", n: "Croissance mondiale (rapport cuivre / or)", s: function () { return dxRatio(dxD("copper"), dxD("gold")).map(function (p) { return [p[0], p[1] * 1000]; }); }, lvl: 0, u: "", dec: 3,
      comps: [["Cuivre", function () { return dxD("copper"); }, 0], ["Or", function () { return dxD("gold"); }, 0]],
      imp: { gold: -1, usd: -1, eur: 1, spx: 1, jpy: -1 }, why: "Le cuivre suit l'industrie, l'or la prudence : le rapport monte quand le marché parie sur la croissance (bon pour l'AUD, les actions)." },
    { id: "liq", n: "Liquidité de la Fed (liquidité nette)", s: function () { return dxF("NETLIQ"); }, lvl: 0, u: " Md$", dec: 0,
      comps: [["Liquidité nette", function () { return dxF("NETLIQ"); }, 0], ["Bilan de la Fed", function () { return dxF("WALCL"); }, 0]],
      imp: { gold: 1, usd: -1, eur: 1, spx: 1, jpy: 0 }, why: "Bilan de la Fed moins le compte du Trésor et les prises en pension : plus il y a de liquidité, plus les actifs risqués sont portés." }];
  function dxStat(d) {
    var S = d.s(); if (!S.length) return null; var L = S[S.length - 1], lq = d.live && dxLive(d.live), v = lq ? lq.v : L[1], ch1;
    if (lq && dxNum(lq.p)) ch1 = d.lvl ? lq.v - lq.p : (lq.v / lq.p - 1) * 100; else ch1 = dxChg(S, 1, d.lvl);
    var c5 = dxChg(S, 5, d.lvl), c20 = dxChg(S, 20, d.lvl), z1 = dxZ(S, 1, d.lvl, ch1), z5 = dxZ(S, 5, d.lvl, c5), h = S.slice(-252).map(function (p) { return p[1]; });
    return { S: S, v: v, d: lq ? null : L[0], live: !!lq, lt: lq ? lq.t : null, ch1: ch1, c5: c5, c20: c20, z1: z1, z5: z5, rk: dxRank(S, v), hi: Math.max.apply(null, h), lo: Math.min.apply(null, h) };
  }
  function dxFmtCh(v, lvl) { return !dxNum(v) ? "–" : lvl === 2 ? gxSign(v * 100, 0) + " pb" : lvl ? gxSign(v, 2) + " pt" : gxSign(v, 2) + " %"; }
  function dxCol(v) { return !dxNum(v) ? "" : v > 0 ? "up" : v < 0 ? "down" : ""; }
  function dxInt(z) { if (!dxNum(z)) return ["–", "#8d877a"]; var a = Math.abs(z); return a >= 2 ? ["mouvement exceptionnel", "#ff5c4f"] : a >= 1.2 ? ["mouvement net", "#f2b01e"] : a >= 0.6 ? ["mouvement normal", "#bdb6a6"] : ["calme", "#8d877a"]; }
  function dxImpHtml(d, dir) { return DX_IMP.map(function (a) { var s = d.imp[a[1]] * (dir || 1); return '<span class="dximp">' + a[0] + " " + (s > 0 ? '<b class="up">↑</b>' : s < 0 ? '<b class="down">↓</b>' : '<b class="muted">→</b>') + "</span>"; }).join(" "); }
  /* ---------- Régime de risque (appétit / aversion), quotidien sur un an + estimation en direct ---------- */
  function dxRiskHist() {
    var es = dxD("es"), vix = dxD("vix"), aj = dxRatio(dxD("aud"), dxInv(dxD("jpy"))).map(function (p) { return [p[0], p[1]]; }), hy = dxF("BAMLH0A0HYM2");
    var mk = function (S, lvl, sign) { var m = {}, d = dxDiffs(S, 1, lvl), sd = dxSd(d); if (!sd) return m; for (var i = 1; i < S.length; i++) m[S[i][0]] = sign * (lvl ? S[i][1] - S[i - 1][1] : (S[i][1] / S[i - 1][1] - 1) * 100) / sd; return m; };
    var C = [mk(es, 0, 1), mk(vix, 1, -1), mk(aj, 0, 1), mk(hy, 1, -1)], out = [], buf = [];
    es.forEach(function (p) { var z = C.map(function (m) { return m[p[0]]; }).filter(dxNum); if (z.length < 2) return; buf.push(z.reduce(function (s, x) { return s + x; }, 0) / z.length); var w = buf.slice(-5); out.push([p[0], Math.max(-100, Math.min(100, Math.round(w.reduce(function (s, x) { return s + x; }, 0) / w.length * 60)))]); });
    return out;
  }
  function dxRiskNow() {
    var parts = [["Actions (S&P, contrat)", "@SP.1", dxD("es"), 0, 1], ["Peur (VIX)", ".VIX", dxD("vix"), 1, -1], ["AUD/JPY (devise du risque)", "AUDJPY=", dxRatio(dxD("aud"), dxInv(dxD("jpy"))), 0, 1], ["Nasdaq (contrat)", "@ND.1", dxD("nq"), 0, 1]];
    var rows = parts.map(function (p) { var q = dxLive(p[1]), sd = dxSd(dxDiffs(p[2].slice(-260), 1, p[3])); if (!q || !dxNum(q.p) || !sd) return null; var ch = p[3] ? q.v - q.p : (q.v / q.p - 1) * 100; return { n: p[0], ch: ch, z: p[4] * ch / sd, lvl: p[3] }; }).filter(Boolean);
    if (rows.length < 2) return null; var sc = Math.max(-100, Math.min(100, Math.round(rows.reduce(function (s, r) { return s + r.z; }, 0) / rows.length * 60)));
    return { sc: sc, rows: rows };
  }
  function dxRegLbl(sc) { return sc >= 25 ? ["appétit pour le risque (« risk-on »)", "#3ddc97"] : sc <= -25 ? ["aversion au risque (« risk-off »)", "#ff5c4f"] : ["neutre", "#f2b01e"]; }
  /* ---------- Force des devises ---------- */
  var DX_CCY = [["USD", null, 0], ["EUR", "eur", 0], ["GBP", "gbp", 0], ["JPY", "jpy", 1], ["CHF", "chf", 1], ["AUD", "aud", 0], ["NZD", "nzd", 0], ["CAD", "cad", 1]];
  var DX_CLIVE = { EUR: "EUR=", GBP: "GBP=", JPY: "JPY=", CHF: "CHF=", AUD: "AUD=", NZD: "NZD=", CAD: "CAD=" };
  function dxCcyS(c) { var x = DX_CCY.filter(function (k) { return k[0] === c; })[0]; if (!x || !x[1]) return []; var S = dxD(x[1]); return x[2] ? dxInv(S) : S; } /* valeur de la devise en dollars */
  function dxStrength(n) {
    var r = {}; DX_CCY.forEach(function (c) { if (!c[1]) { r.USD = 0; return; } var S = dxCcyS(c[0]); if (n === 0) { var q = dxLive(DX_CLIVE[c[0]]); if (q && dxNum(q.p)) { var v = c[2] ? 1 / q.v : q.v, p = c[2] ? 1 / q.p : q.p; r[c[0]] = (v / p - 1) * 100; return; } r[c[0]] = dxChg(S, 1, 0); return; } r[c[0]] = dxChg(S, n, 0); });
    var vals = Object.keys(r).map(function (k) { return r[k]; }).filter(dxNum); if (vals.length < 6) return null; var m = vals.reduce(function (s, x) { return s + x; }, 0) / vals.length, o = {};
    Object.keys(r).forEach(function (k) { o[k] = dxNum(r[k]) ? r[k] - m : null; }); return o;
  }
  var DX_CCYN = { USD: "Dollar américain", EUR: "Euro", GBP: "Livre sterling", JPY: "Yen", CHF: "Franc suisse", AUD: "Dollar australien", NZD: "Dollar néo-zélandais", CAD: "Dollar canadien" };
  var DX_CCYDRV = { USD: ["fed", "real", "risk"], EUR: ["usd", "oil", "risk"], GBP: ["usd", "risk"], JPY: ["real", "risk", "oil"], CHF: ["risk"], AUD: ["growth", "risk"], NZD: ["growth", "risk"], CAD: ["oil", "growth"] };
  /* ---------- Catalyseurs à venir ---------- */
  function dxCats(days, ccy) {
    var now = Date.now(), lim = now + (days || 7) * 864e5, E = (((CAL() || {}).events) || []).filter(function (e) { var t = Date.parse(e.d); return t >= now - 36e5 && t <= lim && (e.i === "High" || e.i === "Medium") && (!ccy || e.c === ccy) && /USD|EUR|GBP|JPY|CHF|AUD|NZD|CAD/.test(e.c); });
    return E.sort(function (a, b) { return Date.parse(a.d) - Date.parse(b.d); });
  }
  function dxCatList(E, max) {
    var days = {}, order = []; E.slice(0, max || 60).forEach(function (e) { var k = new Date(e.d).toLocaleDateString("fr-FR", { timeZone: KIN, weekday: "long", day: "numeric", month: "long" }); if (!days[k]) { days[k] = []; order.push(k); } days[k].push(e); });
    return order.map(function (k) { return '<h4 class="gxday">' + k.replace(/^./, function (x) { return x.toUpperCase(); }) + '</h4><ul class="gxtl">' + days[k].map(function (e) { var t = Date.parse(e.d), past = t < Date.now();
      return "<li><time>" + new Date(t).toLocaleTimeString("fr-FR", { timeZone: KIN, hour: "2-digit", minute: "2-digit" }) + "</time><div><b>" + esc(e.c) + "</b> " + (e.i === "High" ? '<span class="gxpill cont">fort impact</span> ' : "") + esc(e.t) + "<br><small>" + (past && e.a ? "publié <b>" + esc(e.a) + "</b>" + (e.f ? " · prévu " + esc(e.f) : "") : (e.f ? "prévu " + esc(e.f) + " · " : "") + (e.p ? "précédent " + esc(e.p) : "")) + (past ? "" : " · dans " + dxIn(t)) + "</small></div></li>"; }).join("") + "</ul>"; }).join("");
  }
  function dxWhat(w) { w = String(w || ""); var m = w.match(/(\d+)\s*bp\s*(hike|cut)/i); if (m) return (m[2].toLowerCase() === "hike" ? "hausse" : "baisse") + " de " + fmt(+m[1] / 100, 2) + " pt"; if (/hold|no change|unchanged/i.test(w)) return "taux inchangé"; return w || "–"; }
  function dxIn(t) { var m = Math.round((t - Date.now()) / 6e4); return m < 60 ? m + " min" : m < 1440 ? Math.floor(m / 60) + " h " + (m % 60 ? m % 60 + " min" : "") : Math.round(m / 1440) + " j"; }
  function dxCB() { var B = (AUTO && AUTO.cbprob && AUTO.cbprob.b) || {}; return Object.keys(B).filter(function (k) { return B[k].meet; }).map(function (k) { return [k, B[k]]; }).sort(function (a, b) { return a[1].meet < b[1].meet ? -1 : 1; }); }
  /* ---------- Rendu ---------- */
  function dxRender() {
    var box = $("mkx"); if (!box) return;
    if (!AUTO) { box.innerHTML = '<p class="hint">Chargement des données du robot…</p>'; return; }
    if (DX.tab === "now") DX.tab = "actifs"; if (DX.tab === "cata") DX.tab = "syn";
    var tabs = [["syn", "Synthèse des drivers"], ["actifs", "Par actif et sentiment du risque"], ["drivers", "Indicateurs"], ["devises", "Devises"], ["hist", "Historique et analyse"]];
    var head = '<div class="gxhead"><div class="seg gxtabs" role="group" aria-label="Vue">' + tabs.map(function (t) { return '<button type="button" data-dxtab="' + t[0] + '" aria-pressed="' + (DX.tab === t[0]) + '">' + t[1] + "</button>"; }).join("") + "</div>" +
      '<div class="gxfresh"><span>Cours en direct : <b>' + (LIVE && LIVE.at ? gxWhen(LIVE.at) : "–") + "</b> <small>relais, 60 s</small></span><span>Clôtures et séries : <b>" + (AUTO.generated ? gxWhen(Date.parse(AUTO.generated)) : "–") + "</b> <small>robot</small></span></div></div>";
    var T = DX.tab, body = T === "drivers" ? dxTabDrivers() : T === "devises" ? dxTabFx() : T === "cata" ? dxTabCata() : T === "hist" ? dxTabHist() : T === "now" ? dxTabNow() : T === "actifs" ? dxTabAssets() : dxTabSyn();
    box.innerHTML = head + body + '<p class="gxfoot">Mesures datées et lecture habituelle des marchés, pas des prévisions ni des conseils. « En direct » = cotation de moins de 20 minutes ; sinon dernière clôture. Rang sur 1 an : 0 = plus bas de l\'année, 100 = plus haut. Intensité : variation comparée à sa variation habituelle (écart-type sur un an).</p>';
    if (T === "hist") setTimeout(dxHistCharts, 30);
    if (T === "actifs") setTimeout(function () { var el = $("dxRiskCh"), H = dxRiskHist(); if (el && H.length) anaChart(el, [{ main: true, label: "Régime", color: "#f2b01e", width: 2, pts: H.slice(-130) }], { h: 170, dec: 0, tags: true }); }, 30);
  }
  /* Sentiment du risque : régime en direct + tableau historique (variations de chaque composante, séance par séance) */
  function dxRiskTable(n) {
    var es = dxD("es"), vix = dxD("vix"), aj = dxRatio(dxD("aud"), dxInv(dxD("jpy"))), hy = dxF("BAMLH0A0HYM2"), H = dxRiskHist(), sc = {};
    H.forEach(function (p) { sc[p[0]] = p[1]; });
    var m = function (S, lvl) { var o = {}; for (var i = 1; i < S.length; i++) o[S[i][0]] = lvl ? S[i][1] - S[i - 1][1] : (S[i][1] / S[i - 1][1] - 1) * 100; return o; };
    var E = m(es, 0), V = m(vix, 1), A = m(aj, 0), Y = m(hy, 1), lv = {}; vix.forEach(function (p) { lv[p[0]] = p[1]; });
    var days = H.map(function (p) { return p[0]; }).slice(-(n || 15)).reverse();
    var cell = function (v, f, inv) { if (!dxNum(v)) return '<td class="r">–</td>'; var good = inv ? v < 0 : v > 0; return '<td class="r num ' + (v === 0 ? "" : good ? "up" : "down") + '">' + f(v) + "</td>"; };
    return '<div class="tbl"><table class="gxt"><thead><tr><th>Séance</th><th class="r">Régime</th><th>Lecture</th><th class="r">Variation du régime</th><th class="r">Actions (S&amp;P)</th><th class="r">VIX</th><th class="r">AUD/JPY</th><th class="r">Crédit haut rendement</th></tr></thead><tbody>' +
      days.map(function (d, i) { var v = sc[d], pv = sc[days[i + 1]], lb = dxRegLbl(v || 0);
        return "<tr><td>" + shortD(d) + '</td><td class="r num" style="color:' + lb[1] + '">' + (v > 0 ? "+" : "") + v + '</td><td><small style="color:' + lb[1] + '">' + lb[0].replace(/ \(.*\)/, "") + "</small></td>" + cell(dxNum(pv) ? v - pv : null, function (x) { return (x > 0 ? "+" : "") + x; }) +
          cell(E[d], function (x) { return gxSign(x, 2) + " %"; }) + cell(V[d], function (x) { return gxSign(x, 2) + (dxNum(lv[d]) ? " <small class=\"muted\">(" + fmt(lv[d], 1) + ")</small>" : ""); }, 1) + cell(A[d], function (x) { return gxSign(x, 2) + " %"; }) + cell(Y[d], function (x) { return gxSign(x * 100, 0) + " pb"; }, 1) + "</tr>"; }).join("") + "</tbody></table></div>";
  }
  function dxRegHtml() {
    var rn = dxRiskNow(), H = dxRiskHist(), last = H[H.length - 1], sc = rn ? rn.sc : last ? last[1] : null, lb = dxRegLbl(sc || 0);
    return '<section class="gxsec"><h3>Sentiment du risque ' + (rn ? "(en direct)" : "(dernière clôture)") + '</h3><div class="gxthh"><b class="num" style="color:' + lb[1] + '">' + (sc === null ? "–" : (sc > 0 ? "+" : "") + sc) + '</b><span>sur ±100 · <b style="color:' + lb[1] + '">' + lb[0] + "</b></span></div>" +
      (rn ? '<p class="dxrow">Aujourd\'hui : ' + rn.rows.map(function (r) { return esc(r.n) + ' <span class="num ' + dxCol(r.ch) + '">' + dxFmtCh(r.ch, r.lvl, 2) + "</span>"; }).join(" · ") + "</p>" : '<p class="hint">Marchés fermés ou cotations en direct indisponibles : valeur de la dernière clôture.</p>') +
      '<div class="uchart" id="dxRiskCh"></div><h4>Séance par séance (15 dernières)</h4>' + dxRiskTable(15) +
      '<p class="hint">Régime = moyenne des mouvements des actions, de l\'AUD/JPY (montent quand on prend des risques), du VIX et de l\'écart de crédit (montent quand on a peur), chacun rapporté à sa variation habituelle, lissée sur 5 séances ; au-dessus de +25 appétit pour le risque, en dessous de −25 aversion. En vert : mouvement favorable au risque ; en rouge : défavorable.</p></section>';
  }
  function dxRelHtml() {
    var rel = (((CAL() || {}).events) || []).filter(function (e) { var t = Date.parse(e.d); return t <= Date.now() && t >= Date.now() - 864e5 && e.a && (e.i === "High" || e.i === "Medium"); }).slice(-8).reverse();
    return '<section class="gxsec"><h3>Publiées ces dernières 24 h</h3>' + (rel.length ? '<ul class="gxlist">' + rel.map(function (e) { var a = parseFloat(String(e.a).replace(",", ".")), f = parseFloat(String(e.f).replace(",", ".")), sp = dxNum(a) && dxNum(f) ? (a > f ? "au-dessus du prévu" : a < f ? "en dessous du prévu" : "conforme") : "";
      return "<li><small>" + gxWhen(Date.parse(e.d)) + "</small> <b>" + esc(e.c) + "</b> " + esc(e.t) + " : <b>" + esc(e.a) + "</b>" + (e.f ? " (prévu " + esc(e.f) + ")" : "") + (sp ? ' <span class="' + (sp.indexOf("au-dessus") === 0 ? "up" : sp.indexOf("en dessous") === 0 ? "down" : "muted") + '">' + sp + "</span>" : "") + "</li>"; }).join("") + "</ul>" : '<p class="hint">Aucune publication importante dans les dernières 24 heures.</p>') + "</section>";
  }
  function dxTabNow() {
    var rn = dxRiskNow(), H = dxRiskHist(), last = H[H.length - 1], sc = rn ? rn.sc : last ? last[1] : null, lb = dxRegLbl(sc || 0);
    var S = DX_DRV.map(function (d) { var s = dxStat(d); return s ? { d: d, s: s } : null; }).filter(Boolean).sort(function (a, b) { return Math.abs(b.s.z1 || 0) - Math.abs(a.s.z1 || 0); });
    var reg = '<section class="gxsec"><h3>Régime de risque ' + (rn ? "(en direct)" : "(dernière clôture)") + '</h3><div class="gxthh"><b class="num" style="color:' + lb[1] + '">' + (sc === null ? "–" : (sc > 0 ? "+" : "") + sc) + '</b><span>sur ±100 · <b style="color:' + lb[1] + '">' + lb[0] + "</b></span></div>" +
      (rn ? '<p class="dxrow">' + rn.rows.map(function (r) { return esc(r.n) + ' <span class="num ' + dxCol(r.ch) + '">' + dxFmtCh(r.ch, r.lvl, 2) + "</span>"; }).join(" · ") + "</p>" : '<p class="hint">Marchés fermés ou cotations en direct indisponibles : valeur de la dernière clôture.</p>') +
      '<div class="uchart" id="dxRiskCh"></div><p class="hint">Actions, AUD/JPY (montent quand on prend des risques), VIX et écart de crédit (montent quand on a peur), chacun comparé à sa variation habituelle, moyenne sur 5 jours. Historique : 6 derniers mois.</p></section>';
    var mv = '<section class="gxsec"><h3>Ce qui fait bouger le marché aujourd\'hui</h3><div class="tbl"><table class="gxt"><thead><tr><th>Driver</th><th class="r">Niveau</th><th class="r">Aujourd\'hui</th><th>Intensité</th><th>Effet habituel</th></tr></thead><tbody>' +
      S.map(function (x) { var s = x.s, d = x.d, it = dxInt(s.z1), dir = dxNum(s.ch1) ? (s.ch1 > 0 ? 1 : -1) : 0;
        return '<tr><td><button type="button" class="gxlink" data-dxdrv="' + d.id + '">' + esc(d.n) + "</button>" + (s.live ? ' <span class="gxpill off">direct</span>' : ' <small class="muted">clôture du ' + shortD(s.d) + "</small>") + '</td><td class="r num">' + fmt(s.v, d.dec) + esc(d.u) + '</td><td class="r num ' + dxCol(s.ch1) + '">' + dxFmtCh(s.ch1, d.lvl, d.dec) + '</td><td><span style="color:' + it[1] + '">' + it[0] + "</span></td><td>" + (dir && Math.abs(s.z1 || 0) >= 0.6 ? dxImpHtml(d, dir) : '<span class="muted">pas d\'effet notable</span>') + "</td></tr>"; }).join("") + "</tbody></table></div>" +
      '<p class="hint">Classés par intensité du mouvement du jour. « Effet habituel » = sens dans lequel ce mouvement pousse d\'habitude l\'or, le dollar, l\'euro, les actions et le yen (relations historiques, pas une règle).</p></section>';
    var RT = AUTO.risk_thermo, geo = RT ? '<section class="gxsec"><h3>Géopolitique</h3><p>Thermomètre du risque : <b>' + RT.score + "/100</b> (" + esc(RT.lv) + ') · <a href="#/geo">ouvrir la page Géopolitique</a></p></section>' : "";
    var E = dxCats(2), cb = dxCB().slice(0, 4);
    var cat = '<section class="gxsec"><h3>Prochains catalyseurs (48 h)</h3>' + (E.length ? dxCatList(E, 14) : '<p class="hint">Aucune publication importante dans les 48 heures.</p>') +
      (cb.length ? "<h4>Prochaines réunions de banques centrales</h4><ul class=\"gxlist\">" + cb.map(function (x) { return "<li><b>" + esc(x[0]) + "</b> · " + shortD(x[1].meet) + " · le marché attend : " + esc(dxWhat(x[1].what)) + (dxNum(x[1].p) ? " (" + fmt(x[1].p, 0) + " %)" : "") + "</li>"; }).join("") + "</ul>" : "") + "</section>";
    var rel = (((CAL() || {}).events) || []).filter(function (e) { var t = Date.parse(e.d); return t <= Date.now() && t >= Date.now() - 864e5 && e.a && (e.i === "High" || e.i === "Medium"); }).slice(-8).reverse();
    var relH = '<section class="gxsec"><h3>Publiées ces dernières 24 h</h3>' + (rel.length ? '<ul class="gxlist">' + rel.map(function (e) { var a = parseFloat(String(e.a).replace(",", ".")), f = parseFloat(String(e.f).replace(",", ".")), sp = dxNum(a) && dxNum(f) ? (a > f ? "au-dessus du prévu" : a < f ? "en dessous du prévu" : "conforme") : "";
      return "<li><small>" + gxWhen(Date.parse(e.d)) + "</small> <b>" + esc(e.c) + "</b> " + esc(e.t) + " : <b>" + esc(e.a) + "</b>" + (e.f ? " (prévu " + esc(e.f) + ")" : "") + (sp ? ' <span class="' + (sp.indexOf("au-dessus") === 0 ? "up" : sp.indexOf("en dessous") === 0 ? "down" : "muted") + '">' + sp + "</span>" : "") + "</li>"; }).join("") + "</ul>" : '<p class="hint">Aucune publication importante dans les dernières 24 heures.</p>') + "</section>";
    return reg + mv + relH + cat + geo;
  }
  var DX_THMAP = { fed: "fed", real: "real", infl: "infl", curve: "growth", usd: "usdfund", risk: "risk", credit: "risk", oil: "oil", growth: "growth", liq: null };
  function dxTabDrivers() {
    var S = DX_DRV.map(function (d) { var s = dxStat(d); return { d: d, s: s }; }).sort(function (a, b) { return Math.abs((b.s || {}).z1 || 0) - Math.abs((a.s || {}).z1 || 0); });
    return '<section class="gxsec"><h3>Indicateurs de marché</h3><p class="hint">Les mesures brutes que le moteur utilise, classées par intensité du mouvement du jour. Un indicateur qui bouge n\'est pas forcément un driver : c\'est le moteur (onglet Synthèse) qui le confirme ou non.</p><div class="tbl"><table class="gxt"><thead><tr><th>Indicateur</th><th class="r">Niveau</th><th class="r">Aujourd\'hui</th><th>Intensité</th><th class="r">5 j</th><th class="r">20 j</th><th class="r">Rang 1 an</th><th>Thème du moteur</th><th>1 an</th></tr></thead><tbody>' +
      S.map(function (x) { var d = x.d, s = x.s; if (!s) return '<tr><td>' + esc(d.n) + '</td><td colspan="8" class="muted">série indisponible</td></tr>'; var it = dxInt(s.z1), th = DX_THMAP[d.id] && dxTh(DX_THMAP[d.id]), st = th && DX_ST[th.status];
        return '<tr><td><button type="button" class="gxlink" data-dxdrv="' + d.id + '">' + esc(d.n) + '</button><br><small class="muted">' + (s.live ? "en direct" : "clôture du " + shortD(s.d)) + '</small></td><td class="r num">' + fmt(s.v, d.dec) + esc(d.u) + '</td><td class="r num ' + dxCol(s.ch1) + '">' + dxFmtCh(s.ch1, d.lvl, d.dec) + '</td><td><span style="color:' + it[1] + '">' + it[0] + '</span></td><td class="r num ' + dxCol(s.c5) + '">' + dxFmtCh(s.c5, d.lvl, d.dec) + '</td><td class="r num ' + dxCol(s.c20) + '">' + dxFmtCh(s.c20, d.lvl, d.dec) + '</td><td class="r num">' + (s.rk === null ? "–" : s.rk) + "</td><td>" + (th ? '<button type="button" class="gxlink" data-dxth="' + th.id + '">' + esc(th.n.split(" (")[0]) + '</button><br><small style="color:' + st[1] + '">' + st[0] + "</small>" : '<small class="muted">contexte</small>') + "</td><td>" + geoSpark(s.S.slice(-252).map(function (p) { return p[1]; }), 110, 22) + "</td></tr>"; }).join("") +
      '</tbody></table></div><p class="hint">Touchez un indicateur pour son historique, ses composantes et sa corrélation réelle avec l\'or, le dollar, l\'euro, les actions et le yen ; touchez un thème pour la fiche du moteur.</p></section>';
  }
  function dxTabDriversOld() {
    return '<section class="gxsec"><h3>Les drivers suivis</h3><div class="tbl"><table class="gxt"><thead><tr><th>Driver</th><th class="r">Niveau</th><th class="r">1 j</th><th class="r">5 j</th><th class="r">20 j</th><th class="r">Rang 1 an</th><th>Tendance 5 j</th><th>1 an</th></tr></thead><tbody>' +
      DX_DRV.map(function (d) { var s = dxStat(d); if (!s) return '<tr><td>' + esc(d.n) + '</td><td colspan="7" class="muted">série indisponible</td></tr>'; var it = dxInt(s.z5);
        return '<tr><td><button type="button" class="gxlink" data-dxdrv="' + d.id + '">' + esc(d.n) + '</button><br><small class="muted">' + (s.live ? "en direct" : "clôture du " + shortD(s.d)) + '</small></td><td class="r num">' + fmt(s.v, d.dec) + esc(d.u) + '</td><td class="r num ' + dxCol(s.ch1) + '">' + dxFmtCh(s.ch1, d.lvl, d.dec) + '</td><td class="r num ' + dxCol(s.c5) + '">' + dxFmtCh(s.c5, d.lvl, d.dec) + '</td><td class="r num ' + dxCol(s.c20) + '">' + dxFmtCh(s.c20, d.lvl, d.dec) + '</td><td class="r num">' + (s.rk === null ? "–" : s.rk) + '</td><td><span style="color:' + it[1] + '">' + it[0] + "</span></td><td>" + geoSpark(s.S.slice(-252).map(function (p) { return p[1]; }), 120, 24) + "</td></tr>"; }).join("") +
      '</tbody></table></div><p class="hint">Touchez un driver pour son historique, ses composantes, son effet sur l\'or, le dollar, l\'euro, les actions et le yen, et sa corrélation réelle avec ces actifs.</p></section>' +
      (AUTO.risk_thermo ? '<section class="gxsec"><h3>Géopolitique</h3><p>Thermomètre du risque géopolitique : <b>' + AUTO.risk_thermo.score + "/100</b> (" + esc(AUTO.risk_thermo.lv) + ') · <a href="#/geo">détail dans la page Géopolitique</a></p></section>' : "");
  }
  function dxDrvOpen(id) {
    var d = DX_DRV.filter(function (x) { return x.id === id; })[0]; if (!d) return; var s = dxStat(d); if (!s) return;
    var A = [["Or", dxD("gold")], ["Dollar (DXY)", dxD("dxy")], ["EUR/USD", dxD("eur")], ["Actions (S&P)", dxD("es")], ["USD/JPY", dxD("jpy")]];
    var dS = d.lvl ? s.S.map(function (p) { return [p[0], p[1] + 100]; }) : s.S; /* corrélation sur les variations (niveaux décalés pour les taux) */
    var h = '<div class="stats" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:8px">' + [["Niveau", fmt(s.v, d.dec) + d.u], ["1 jour", dxFmtCh(s.ch1, d.lvl, d.dec)], ["5 jours", dxFmtCh(s.c5, d.lvl, d.dec)], ["20 jours", dxFmtCh(s.c20, d.lvl, d.dec)], ["Rang 1 an", s.rk === null ? "–" : s.rk + " / 100"], ["Plus haut / bas 1 an", fmt(s.hi, d.dec) + " / " + fmt(s.lo, d.dec)]].map(function (t) { return '<div class="stat"><small>' + t[0] + "</small><b>" + t[1] + "</b></div>"; }).join("") + "</div>" +
      "<p>" + esc(d.why) + "</p><p><b>Effet habituel quand il monte :</b> " + dxImpHtml(d, 1) + "</p>" +
      '<div class="uchart" id="dxDrvCh"></div>' + (d.comps.length > 1 ? "<h3>Composantes</h3>" + d.comps.map(function (c, i) { return '<p class="dxcomp">' + esc(c[0]) + '</p><div class="uchart" id="dxComp' + i + '"></div>'; }).join("") : "") +
      "<h3>Corrélation réelle avec les marchés</h3><div class=\"tbl\"><table class=\"gxt\"><thead><tr><th>Actif</th><th class=\"r\">60 jours</th><th class=\"r\">1 an</th><th>Lecture</th></tr></thead><tbody>" + A.map(function (a) { var c60 = dxCorr(dS, a[1], 60), c1 = dxCorr(dS, a[1], 250);
        return "<tr><td>" + esc(a[0]) + '</td><td class="r num">' + (c60 === null ? "–" : fmt(c60, 2)) + '</td><td class="r num">' + (c1 === null ? "–" : fmt(c1, 2)) + "</td><td>" + (c60 === null ? "" : Math.abs(c60) < 0.2 ? "lien faible en ce moment" : c60 > 0 ? "bougent ensemble" : "bougent en sens inverse") + "</td></tr>"; }).join("") + "</tbody></table></div>" +
      '<p class="hint">Corrélation des variations quotidiennes (−1 = toujours en sens inverse, +1 = toujours ensemble). Une corrélation qui change montre qu\'un autre moteur a pris le dessus. Données : ' + (s.live ? "cotation en direct + " : "") + "séries quotidiennes du robot (Yahoo, FRED).</p>";
    openDetail({ t: d.n, val: fmt(s.v, d.dec) + d.u, sub: (s.live ? "en direct · " : "clôture du " + shortD(s.d) + " · ") + dxFmtCh(s.ch1, d.lvl, d.dec) + " sur 1 jour", extra: h, src: "Drivers et devises" });
    setTimeout(function () { var el = $("dxDrvCh"); if (el) anaChart(el, [{ main: true, label: d.n.split(" (")[0], color: "#f2b01e", width: 2, pts: s.S.slice(-252) }], { h: 210, dec: d.dec, tags: true });
      if (d.comps.length > 1) d.comps.forEach(function (c, i) { var e2 = $("dxComp" + i), S2 = c[1](); if (e2 && S2.length) anaChart(e2, [{ main: true, label: c[0].split(" (")[0], color: ["#5aa9e6", "#3ddc97", "#e5586c", "#b48cf2"][i % 4], width: 1.6, pts: S2.slice(-252) }], { h: 140, dec: 2, tags: true }); }); }, 80);
  }
  function dxTabFx() {
    var H = [[0, "Aujourd'hui"], [5, "1 semaine"], [21, "1 mois"], [63, "3 mois"]], R = H.map(function (h) { return dxStrength(h[0]); });
    var rows = DX_CCY.map(function (c) { return c[0]; }).sort(function (a, b) { return ((R[2] || {})[b] || 0) - ((R[2] || {})[a] || 0); });
    var cell = function (v) { if (!dxNum(v)) return '<td class="r">–</td>'; var w = Math.min(100, Math.abs(v) * 40); return '<td class="r num"><span class="dxbar ' + (v >= 0 ? "pos" : "neg") + '" style="--w:' + w + '%"></span><span class="' + dxCol(v) + '">' + gxSign(v, 2) + " %</span></td>"; };
    var tb = '<section class="gxsec"><h3>Force des devises</h3><div class="tbl"><table class="gxt"><thead><tr><th>Devise</th>' + H.map(function (h) { return '<th class="r">' + h[1] + "</th>"; }).join("") + "</tr></thead><tbody>" +
      rows.map(function (c) { return '<tr><td><button type="button" class="gxlink" data-dxccy="' + c + '"><b>' + c + "</b> " + esc(DX_CCYN[c]) + "</button></td>" + R.map(function (r) { return cell(r && r[c]); }).join("") + "</tr>"; }).join("") + "</tbody></table></div>" +
      '<p class="hint">Force = variation de la devise moins la moyenne des 8 grandes devises sur la période (positif = plus forte que la moyenne). « Aujourd\'hui » en direct quand les cotations sont fraîches. Classées sur 1 mois.</p></section>';
    var m = R[2], pair = "";
    if (m) { var srt = rows.filter(function (c) { return dxNum(m[c]); }); var a = srt[0], b = srt[srt.length - 1]; pair = '<section class="gxsec"><h3>Plus grand écart de force (1 mois)</h3><p><b>' + a + "</b> (" + gxSign(m[a], 2) + " %) contre <b>" + b + "</b> (" + gxSign(m[b], 2) + ' %). <small>Mesure de tendance relative, pas un signal d\'achat ou de vente.</small></p></section>'; }
    var cb = dxCB();
    var cbh = cb.length ? '<section class="gxsec"><h3>Ce que le marché attend des banques centrales</h3><div class="tbl"><table class="gxt"><thead><tr><th>Devise</th><th>Prochaine réunion</th><th>Attendu</th><th class="r">Probabilité</th></tr></thead><tbody>' + cb.map(function (x) { return '<tr><td><button type="button" class="gxlink" data-dxccy="' + esc(x[0]) + '">' + esc(x[0]) + "</button></td><td>" + shortD(x[1].meet) + "</td><td>" + esc(dxWhat(x[1].what)) + '</td><td class="r num">' + (dxNum(x[1].p) ? fmt(x[1].p, 0) + " %" : "–") + "</td></tr>"; }).join("") + '</tbody></table></div><p class="hint">Probabilités tirées des prix des contrats sur taux (Central Bank Watch), relevé du ' + shortD((cb[0][1] || {}).asof || "") + ".</p></section>" : "";
    return tb + pair + cbh;
  }
  function dxCcyOpen(c) {
    var S = c === "USD" ? dxD("dxy") : dxCcyS(c), cb = ((AUTO && AUTO.cbprob && AUTO.cbprob.b) || {})[c], dr = (DX_CCYDRV[c] || []).map(function (id) { return DX_DRV.filter(function (d) { return d.id === id; })[0]; }).filter(Boolean);
    var st = [0, 5, 21, 63].map(function (n) { var r = dxStrength(n); return r ? r[c] : null; }), E = dxCats(7, c);
    var cor = [["Peur (VIX)", dxD("vix").map(function (p) { return [p[0], p[1]]; })], ["Actions (S&P)", dxD("es")], ["Pétrole (Brent)", dxD("brent")], ["Cuivre", dxD("copper")], ["Or", dxD("gold")]];
    var h = '<div class="stats" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:8px">' + [["Force aujourd'hui", st[0]], ["1 semaine", st[1]], ["1 mois", st[2]], ["3 mois", st[3]]].map(function (t) { return '<div class="stat"><small>' + t[0] + '</small><b class="' + dxCol(t[1]) + '">' + (dxNum(t[1]) ? gxSign(t[1], 2) + " %" : "–") + "</b></div>"; }).join("") + "</div>" +
      '<div class="uchart" id="dxCcyCh"></div><p class="hint">' + (c === "USD" ? "Indice dollar (DXY)" : "Valeur de 1 " + c + " en dollars") + ", clôtures quotidiennes sur un an.</p>" +
      (cb ? "<h3>Banque centrale</h3><p>Prochaine réunion le <b>" + shortD(cb.meet) + "</b> · le marché attend : <b>" + esc(dxWhat(cb.what)) + "</b>" + (dxNum(cb.p) ? " (" + fmt(cb.p, 0) + " %)" : "") + (cb.url ? ' · <a href="' + esc(cb.url) + '" target="_blank" rel="noopener">source ↗</a>' : "") + "</p>" + (cb.path && cb.path.length ? '<p class="dxrow">' + cb.path.slice(0, 5).map(function (p) { return shortD(p.d) + " : " + fmt(p.rate, 2) + " %"; }).join(" · ") + "</p>" : "") : "") +
      (dr.length ? "<h3>Drivers qui comptent pour cette devise</h3><p>" + dr.map(function (d) { var s = dxStat(d); return '<button type="button" class="gxlink" data-dxdrv="' + d.id + '">' + esc(d.n) + "</button>" + (s ? ' <span class="num ' + dxCol(s.c5) + '">' + dxFmtCh(s.c5, d.lvl, d.dec) + " sur 5 j</span>" : ""); }).join(" · ") + "</p>" : "") +
      (c !== "USD" ? "<h3>Avec quoi elle bouge en ce moment (60 jours)</h3><p>" + cor.map(function (x) { var r = dxCorr(S, x[1], 60); return esc(x[0]) + " : <b class=\"num\">" + (r === null ? "–" : fmt(r, 2)) + "</b>"; }).join(" · ") + '</p><p class="hint">Corrélation des variations quotidiennes de la devise (en dollars) avec chaque actif.</p>' : "") +
      "<h3>Catalyseurs à venir (7 jours)</h3>" + (E.length ? dxCatList(E, 20) : '<p class="hint">Aucune publication importante prévue pour cette devise dans les 7 jours.</p>');
    openDetail({ t: c + " · " + DX_CCYN[c], val: dxNum(st[0]) ? gxSign(st[0], 2) + " % aujourd'hui" : "", sub: "Force relative contre les 8 grandes devises", extra: h, src: "Drivers et devises" });
    setTimeout(function () { var el = $("dxCcyCh"); if (el && S.length) anaChart(el, [{ main: true, label: c, color: "#f2b01e", width: 2, pts: S.slice(-252) }], { h: 200, dec: c === "JPY" ? 5 : 4, tags: true, price: true }); }, 80);
  }
  function dxTabCata() {
    var E = dxCats(7), cb = dxCB(), G = geoData(), gc = ((G.cal || [])).filter(function (c) { return c[1] >= iso(new Date()); }).slice(0, 5);
    return '<section class="gxsec"><h3>Publications économiques importantes (7 jours)</h3>' + (E.length ? dxCatList(E, 80) : '<p class="hint">Aucune publication importante dans les 7 jours.</p>') + '<p class="hint">Calendrier du terminal (heures de Kinshasa). Détail, attentes des banques et fourchettes : branche <a href="#/calendrier">Calendrier économique</a>.</p></section>' +
      (cb.length ? '<section class="gxsec"><h3>Réunions des banques centrales</h3><ul class="gxlist">' + cb.map(function (x) { return '<li><button type="button" class="gxlink" data-dxccy="' + esc(x[0]) + '">' + esc(x[0]) + "</button> · " + shortD(x[1].meet) + " · attendu : " + esc(dxWhat(x[1].what)) + (dxNum(x[1].p) ? " (" + fmt(x[1].p, 0) + " %)" : "") + "</li>"; }).join("") + "</ul></section>" : "") +
      (gc.length ? '<section class="gxsec"><h3>Rendez-vous géopolitiques</h3><ul class="gxlist">' + gc.map(function (c) { return "<li><b>" + shortD(c[0]) + "</b> · " + (c[4] ? '<a href="' + esc(c[4]) + '" target="_blank" rel="noopener">' + esc(c[2]) + " ↗</a>" : esc(c[2])) + " <small>(" + esc(c[3]) + ")</small></li>"; }).join("") + "</ul></section>" : "");
  }
  /* Historique : comparer un driver (ou le régime de risque) avec un actif, pour voir comment la relation se développe */
  var DX_HA = [["risk", "Régime de risque"]].concat(DX_DRV.map(function (d) { return [d.id, d.n]; }));
  var DX_HB = [["gold", "Or"], ["dxy", "Dollar (DXY)"], ["eur", "EUR/USD"], ["gbp", "GBP/USD"], ["jpy", "USD/JPY"], ["aud", "AUD/USD"], ["es", "S&P 500 (contrat)"], ["nq", "Nasdaq (contrat)"], ["brent", "Brent"], ["btc", "Bitcoin"]];
  function dxHistA() { return DX.ha === "risk" ? dxRiskHist() : ((DX_DRV.filter(function (d) { return d.id === DX.ha; })[0] || DX_DRV[0]).s()); }
  function dxTabHist() {
    var o = function (L, cur) { return L.map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === cur ? " selected" : "") + ">" + esc(x[1]) + "</option>"; }).join(""); };
    var A = dxHistA(), B = dxD(DX.hb), lvlA = DX.ha === "risk" || (DX_DRV.filter(function (d) { return d.id === DX.ha; })[0] || {}).lvl, Ac = lvlA ? A.map(function (p) { return [p[0], p[1] + 200]; }) : A;
    var c60 = dxCorr(Ac, B, 60), c120 = dxCorr(Ac, B, 120), c250 = dxCorr(Ac, B, 250);
    return '<section class="gxsec"><h3>Comparer un driver et un actif</h3><div class="gxfil"><label>Driver <select data-dxh="ha">' + o(DX_HA, DX.ha) + '</select></label><label>Actif <select data-dxh="hb">' + o(DX_HB, DX.hb) + '</select></label><label>Période <select data-dxh="hp">' + o([["63", "3 mois"], ["126", "6 mois"], ["252", "1 an"]], String(DX.hp)) + "</select></label></div>" +
      '<div class="uchart" id="dxHA"></div><div class="uchart" id="dxHB"></div>' +
      "<h3>Comment la relation évolue</h3><div class=\"tbl\"><table class=\"gxt\"><thead><tr><th>Période</th><th class=\"r\">Corrélation</th><th>Lecture</th></tr></thead><tbody>" + [["60 jours", c60], ["120 jours", c120], ["1 an", c250]].map(function (r) { return "<tr><td>" + r[0] + '</td><td class="r num">' + (r[1] === null ? "–" : fmt(r[1], 2)) + "</td><td>" + (r[1] === null ? "" : Math.abs(r[1]) < 0.2 ? "lien faible" : r[1] > 0 ? "bougent ensemble" : "bougent en sens inverse") + "</td></tr>"; }).join("") + "</tbody></table></div>" +
      '<p class="hint">Si la corrélation sur 60 jours s\'écarte de celle sur 1 an, la relation habituelle change : un autre moteur domine. Données : séries quotidiennes du robot.</p></section>' +
      '<section class="gxsec"><h3>Régime de risque sur un an</h3><div class="uchart" id="dxRegY"></div><p class="hint">Au-dessus de +25 : appétit pour le risque ; en dessous de −25 : aversion au risque.</p></section>';
  }
  function dxHistCharts() {
    var n = +DX.hp || 252, A = dxHistA(), B = dxD(DX.hb), an = (DX_HA.filter(function (x) { return x[0] === DX.ha; })[0] || ["", ""])[1], bn = (DX_HB.filter(function (x) { return x[0] === DX.hb; })[0] || ["", ""])[1];
    var e1 = $("dxHA"), e2 = $("dxHB"), e3 = $("dxRegY");
    if (e1 && A.length) anaChart(e1, [{ main: true, label: an.split(" (")[0], color: "#f2b01e", width: 2, pts: A.slice(-n) }], { h: 180, dec: 2, tags: true, price: true });
    if (e2 && B.length) anaChart(e2, [{ main: true, label: bn, color: "#5aa9e6", width: 2, pts: B.slice(-n) }], { h: 180, dec: 2, tags: true, price: true });
    var R = dxRiskHist(); if (e3 && R.length) anaChart(e3, [{ main: true, label: "Régime", color: "#3ddc97", width: 1.8, pts: R }], { h: 170, dec: 0, tags: true });
  }
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-dxtab],[data-dxdrv],[data-dxccy],[data-dxth]"); if (!t) return; e.preventDefault();
    if (t.dataset.dxth) { dxThOpen(t.dataset.dxth); return; }
    if (t.dataset.dxtab) { DX.tab = t.dataset.dxtab; try { localStorage.setItem("mf-dx-tab", DX.tab); } catch (x) { /* facultatif */ } dxRender(); return; }
    if (t.dataset.dxdrv) { dxDrvOpen(t.dataset.dxdrv); return; }
    dxCcyOpen(t.dataset.dxccy);
  });
  document.addEventListener("change", function (e) { var t = e.target; if (!t.dataset || !t.dataset.dxh) return; DX[t.dataset.dxh] = t.dataset.dxh === "hp" ? +t.value : t.value; dxRender(); });
  /* ---------- Moteur d'identification des drivers (calculé par le robot : AUTO.drv_engine) ---------- */
  var DX_ST = { dominant: ["driver dominant", "#f2b01e"], secondaire: ["secondaire", "#5aa9e6"], "observé": ["observé, faible", "#8d877a"], "en perte d'influence": ["en perte d'influence", "#b48cf2"], contredit: ["contredit par les marchés", "#ff5c4f"] };
  var DX_PN = [["impulsion", "Information nouvelle mesurée", 25], ["narratif", "Place dans l'actualité des marchés", 15], ["ampleur", "Ampleur du mouvement", 20], ["coherence", "Cohérence entre actifs", 25], ["nouveaute", "Nouveauté", 8], ["persistance", "Persistance", 7]];
  function dxNarr(t) { var n = t.narr || {}; return n.N24 ? '<p class="dxnarr">Dans l\'actualité des marchés : <b>' + (n.n24 || 0) + " titre" + ((n.n24 || 0) > 1 ? "s" : "") + "</b> sur " + n.N24 + " en 24 h (" + fmt((n.sh24 || 0) * 100, 0) + " %)" + (n.mom ? (n.mom >= 1.3 ? ' · <span class="up">en hausse</span>' : n.mom <= 0.7 ? ' · <span class="muted">en baisse</span>' : "") : "") + "</p>" : ""; }
  function dxArts(L, max) { return (L || []).length ? '<ul class="gxlist">' + L.slice(0, max || 6).map(function (a) { return "<li><small>" + esc(gxSrc(a.src)) + " · " + gxWhen(Date.parse(a.ts)) + "</small><br>" + gxFI({ t: a.t, l: a.l, src: a.src, ts: a.ts }) + "</li>"; }).join("") + "</ul>" : ""; }
  function dxE() { return AUTO && AUTO.drv_engine || null; }
  function dxTh(id) { var E = dxE(); return E && E.themes.filter(function (t) { return t.id === id; })[0]; }
  function dxBar(v, col) { return '<span class="dxsb"><i style="width:' + Math.max(0, Math.min(100, v)) + "%;background:" + (col || "#f2b01e") + '"></i></span>'; }
  function dxMk(m) { var u = m.lvl ? (Math.abs(m.c1) < 5 ? " pb" : "") : " %"; var v = m.c1 === null || m.c1 === undefined ? "–" : m.lvl ? gxSign(m.c1 * (Math.abs(m.c1) < 5 ? 100 : 1), 0) + u : gxSign(m.c1, 2) + " %";
    return '<span class="dxmk ' + (m.ok === true ? "ok" : m.ok === false ? "ko" : "na") + '" title="' + esc(m.src || "") + '">' + esc(m.n) + " " + (m.exp > 0 ? "↑" : "↓") + " attendu · " + v + (m.ok === true ? " ✓" : m.ok === false ? " ✗" : " ·") + "</span>"; }
  function dxThCard(t, big) {
    var st = DX_ST[t.status] || ["", "#8d877a"], ev = (t.ev || []).filter(function (e) { return e.w; }), ev0 = ev[0] || (t.ev || [])[0];
    return '<section class="gxsec dxth' + (big ? " dxdom" : "") + '"><div class="dxthh"><button type="button" class="gxlink dxtht" data-dxth="' + t.id + '">' + esc(t.n) + '</button><span class="gxpill" style="border-color:' + st[1] + ";color:" + st[1] + '">' + st[0] + "</span></div>" +
      '<p class="dxdir">' + esc(t.dirt) + "</p>" +
      '<div class="dxsc"><span>Pertinence <b class="num">' + t.score + "</b>" + dxBar(t.score) + '</span><span>Confiance <b class="num">' + t.conf + "</b>" + dxBar(t.conf, "#5aa9e6") + "</span></div>" + dxNarr(t) +
      (big ? (ev0 ? "<p><b>Nouvelle information :</b> " + esc(ev0.t) + (ev0.d ? " <small>(" + gxWhen(Date.parse(String(ev0.d).replace(/(\d)Z?$/, "$1Z"))) + ")</small>" : "") + "</p>" : "<p><b>Nouvelle information :</b> aucune publication ni actualité mesurée ; le thème ressort par le mouvement des marchés.</p>") +
        "<p><b>Pourquoi c'est important :</b> " + esc(t.why) + "</p><p><b>Mécanisme :</b> " + esc(t.mech) + "</p>" +
        "<p><b>Réaction des marchés :</b> " + t.agree + " actif(s) dans le sens attendu, " + t.against + ' contre</p><p class="dxmks">' + (t.mk || []).map(dxMk).join(" ") + "</p>" +
        "<p><b>Ce qui invaliderait la lecture :</b> " + esc(t.inval) + "</p>" + ((t.narr || {}).arts && t.narr.arts.length ? "<p><b>Ce qu'en disent les articles :</b></p>" + dxArts(t.narr.arts, 4) : "") + ((t.reasons || []).length ? '<p class="hint">' + esc(t.reasons.join(" ; ")) + "</p>" : "")
        : '<p class="hint">' + esc((t.reasons || [])[0] || (ev0 ? ev0.t : t.why)) + "</p>") + "</section>";
  }
  function dxTabSyn() {
    var E = dxE(); if (!E) return '<p class="hint">Le moteur des drivers attend le prochain passage du robot (environ 15 minutes).</p>';
    var T = E.themes, dom = T.filter(function (t) { return t.status === "dominant"; })[0], sec = T.filter(function (t) { return t.status === "secondaire"; }), fade = T.filter(function (t) { return t.status === "en perte d'influence" || t.status === "contredit"; });
    var h = '<div class="gxfresh"><span>Analyse recalculée : <b>' + gxWhen(Date.parse(E.asof)) + '</b> <small>à chaque passage du robot (environ 15 min) et juste après les publications importantes</small></span><span>Dernière information qui a changé l\'analyse : <b>' + (E.last_info ? gxWhen(Date.parse(E.last_info)) : "–") + "</b></span></div>";
    h += dom ? '<h3 class="dxh">Driver dominant</h3>' + dxThCard(dom, 1) : '<section class="gxsec dxnone"><h3>Aucun driver dominant clairement confirmé</h3><p>Aucun thème ne réunit à la fois une information nouvelle, un mouvement net et des réactions cohérentes entre actifs (score de pertinence au moins 50, confiance au moins 50, 8 points d\'avance). Le marché n\'a pas de moteur unique en ce moment : les thèmes ci-dessous se partagent l\'influence.</p></section>';
    h += '<h3 class="dxh">Drivers secondaires</h3>' + (sec.length ? '<div class="dxgrid">' + sec.map(function (t) { return dxThCard(t); }).join("") + "</div>" : '<p class="hint">Aucun thème au-dessus du seuil secondaire (pertinence 30).</p>');
    h += dxRelHtml();
    var C = (E.cats || []).slice(0, 16);
    h += '<section class="gxsec"><h3>Catalyseurs à venir</h3>' + (C.length ? '<ul class="gxtl">' + C.map(function (c) { var t = Date.parse(c.d), th = c.th && dxTh(c.th);
      return "<li><time>" + new Date(t).toLocaleDateString("fr-FR", { timeZone: KIN, day: "numeric", month: "short" }) + "</time><div><b>" + esc(c.c) + "</b> " + esc(c.t) + (c.f ? " <small>(prévu " + esc(c.f) + (c.p ? ", précédent " + esc(c.p) : "") + ")</small>" : "") + (th ? '<br><small>Peut modifier : <button type="button" class="gxlink" data-dxth="' + th.id + '">' + esc(th.n) + "</button></small>" : "") + (c.cb ? "" : " <small>· dans " + dxIn(t) + "</small>") + "</div></li>"; }).join("") + "</ul>" : '<p class="hint">Aucun événement à fort impact dans les 7 jours.</p>') + "</section>";
    var EM = E.emerging || [];
    h += '<section class="gxsec"><h3>Sujets émergents à surveiller</h3>' + (EM.length ? '<p class="hint">Noms et sigles qui apparaissent nettement plus souvent dans les titres de marché des 24 dernières heures (au moins 3 titres, 2 sources différentes) et ne sont pas encore un thème suivi : un futur driver possible (nouvelle guerre commerciale, banque centrale qui surprend…).</p><ul class="gxlist">' + EM.map(function (x) { return "<li><b>" + esc(x.k) + "</b> <small>" + x.n + " titres en 24 h, " + fmt(x.ratio, 1) + " fois plus que d'habitude</small>" + dxArts(x.arts, 2) + "</li>"; }).join("") + "</ul>" : '<p class="hint">Aucun sujet nouveau ne ressort nettement des titres de marché des 24 dernières heures.</p>') + "</section>";
    h += '<section class="gxsec"><h3>Drivers en perte d\'influence ou contredits</h3>' + (fade.length ? '<ul class="gxlist">' + fade.map(function (t) { var st = DX_ST[t.status]; return '<li><button type="button" class="gxlink" data-dxth="' + t.id + '">' + esc(t.n) + '</button> <span style="color:' + st[1] + '">' + st[0] + "</span><br><small>" + esc((t.reasons || [])[0] || "") + "</small></li>"; }).join("") + "</ul>" : '<p class="hint">Aucun.</p>') + "</section>";
    var ch = (E.changes || []).slice(0, 12);
    h += '<section class="gxsec"><h3>Historique des changements</h3>' + (ch.length ? '<ul class="gxtl">' + ch.map(function (c) { return "<li><time>" + new Date(Date.parse(c.t)).toLocaleString("fr-FR", { timeZone: KIN, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) + "</time><div>" + esc(c.x) + "</div></li>"; }).join("") + "</ul>" : '<p class="hint">Pas encore de changement enregistré : la trace commence avec ce moteur (30 nov. 2026).</p>') + "</section>";
    h += '<details class="gxsec"><summary>Méthode</summary><p class="hint">Titres de marché lus : ' + (E.nh24 || 0) + " en 24 h sur " + (E.nh || 0) + " relevés (agences, presse financière, notes de banques). " + 'Pour chaque thème : information nouvelle mesurée (surprises des publications : chiffre publié contre prévision ; révision des taux attendus de la Fed par les contrats à terme ; faits géopolitiques confirmés ; titres sur l\'offre de pétrole), ampleur du mouvement de l\'indicateur central rapportée à sa variation habituelle sur un an, cohérence des réactions des autres actifs avec le sens attendu, nouveauté (l\'effet d\'une information diminue de moitié en 36 h), persistance (5 jours et 20 jours dans le même sens). Place dans l\'actualité = part des titres de marché des 24 dernières heures qui parlent du thème. Pertinence = 25 % information nouvelle + 15 % actualité + 20 % ampleur + 25 % cohérence + 8 % nouveauté + 7 % persistance. La confiance est calculée à part : cohérence, fraîcheur des cours, nombre de preuves indépendantes, absence de contradiction. Un thème dont les marchés font l\'inverse est marqué « contredit ». Les relations entre actifs sont des tendances historiques, pas des règles.</p></details>';
    return h;
  }
  function dxThOpen(id) {
    var t = dxTh(id), E = dxE(); if (!t) return; var st = DX_ST[t.status] || ["", ""];
    var h = '<div class="dxsc"><span>Pertinence <b class="num">' + t.score + "</b>" + dxBar(t.score) + '</span><span>Confiance <b class="num">' + t.conf + "</b>" + dxBar(t.conf, "#5aa9e6") + "</span></div>" +
      "<p><b>Statut :</b> " + st[0] + " · <b>Sens :</b> " + esc(t.dirt) + "</p>" + ((t.reasons || []).length ? "<p><b>Raison :</b> " + esc(t.reasons.join(" ; ")) + "</p>" : "") +
      "<h3>Composantes du score</h3>" + DX_PN.map(function (p) { var v = t.parts[p[0]]; return '<p class="dxpart">' + p[1] + " <small>(" + p[2] + ' %)</small> <span class="num">' + (p[0] === "coherence" ? fmt(v, 2) : Math.round(v * 100) + " / 100") + "</span>" + dxBar(p[0] === "coherence" ? (v + 1) * 50 : v * 100, v < 0 ? "#ff5c4f" : "#f2b01e") + "</p>"; }).join("") +
      "<h3>Informations prises en compte</h3>" + ((t.ev || []).length ? '<ul class="gxlist">' + t.ev.map(function (e) { return "<li>" + esc(e.t) + (e.d ? " <small>" + gxWhen(Date.parse(String(e.d).replace(/(\d)$/, "$1Z"))) + "</small>" : "") + (e.w ? ' <small class="muted">poids ' + fmt(e.w, 2) + "</small>" : "") + "</li>"; }).join("") + "</ul>" : '<p class="hint">Aucune publication ni actualité mesurée pour ce thème : seul le mouvement des marchés le fait ressortir.</p>') +
      "<h3>Ce qu'en disent les articles (24 h)</h3>" + dxNarr(t) + (dxArts((t.narr || {}).arts, 6) || '<p class="hint">Aucun titre de marché sur ce thème dans les 24 dernières heures.</p>') +
      "<h3>Réactions des marchés (attendu / observé)</h3><div class=\"tbl\"><table class=\"gxt\"><thead><tr><th>Actif</th><th>Attendu</th><th class=\"r\">24 h</th><th class=\"r\">Intensité</th><th class=\"r\">5 jours</th><th>Cohérent</th></tr></thead><tbody>" + (t.mk || []).map(function (m) { var big = m.lvl && Math.abs(m.c1 || 0) >= 5, f = function (v) { return v === null || v === undefined ? "–" : m.lvl ? (big ? gxSign(v, 2) : gxSign(v * 100, 0) + " pb") : gxSign(v, 2) + " %"; };
        return "<tr><td>" + esc(m.n) + "</td><td>" + (m.exp > 0 ? "↑" : "↓") + '</td><td class="r num">' + f(m.c1) + '</td><td class="r num">' + (m.z1 === null || m.z1 === undefined ? "–" : fmt(m.z1, 1)) + '</td><td class="r num">' + f(m.c5) + "</td><td>" + (m.ok === true ? '<span class="up">oui</span>' : m.ok === false ? '<span class="down">non</span>' : '<span class="muted">pas de mouvement net</span>') + "</td></tr>"; }).join("") + "</tbody></table></div>" +
      '<p class="hint">24 h = cours horaires quand ils existent, sinon dernière clôture (date au survol). Intensité = variation rapportée à la variation habituelle sur un an.</p>' +
      "<h3>Mécanisme de transmission</h3><p>" + esc(t.why) + " " + esc(t.mech) + "</p><h3>Ce qui invaliderait la lecture</h3><p>" + esc(t.inval) + "</p>" +
      ((E.cats || []).filter(function (c) { return c.th === id; }).length ? "<h3>Catalyseurs à venir pour ce thème</h3><ul class=\"gxlist\">" + E.cats.filter(function (c) { return c.th === id; }).slice(0, 6).map(function (c) { return "<li>" + shortD(c.d.slice(0, 10)) + " · <b>" + esc(c.c) + "</b> " + esc(c.t) + (c.f ? " (prévu " + esc(c.f) + ")" : "") + "</li>"; }).join("") + "</ul>" : "") +
      ((E.changes || []).filter(function (c) { return c.id === id || c.from === id || c.to === id; }).length ? "<h3>Historique de ce thème</h3><ul class=\"gxlist\">" + E.changes.filter(function (c) { return c.id === id || c.from === id || c.to === id; }).slice(0, 8).map(function (c) { return "<li><small>" + gxWhen(Date.parse(c.t)) + "</small> " + esc(c.x) + "</li>"; }).join("") + "</ul>" : "") +
      '<p class="hint">Sources : ' + esc(E.src) + " Analyse du " + gxWhen(Date.parse(E.asof)) + ". Ce n'est pas un conseil d'investissement.</p>";
    openDetail({ t: t.n, val: st[0], sub: "pertinence " + t.score + " · confiance " + t.conf, extra: h, src: "Drivers et devises" });
  }
  var DX_AN = { gold: "Or (XAU/USD)", eurusd: "EUR/USD", usdjpy: "USD/JPY", dxy: "Dollar (DXY)", nq: "Nasdaq (tech américaine)" };
  function dxTabAssets() {
    var E = dxE(); if (!E) return '<p class="hint">Le moteur des drivers attend le prochain passage du robot.</p>';
    return dxRegHtml() + '<h3 class="dxh">Drivers propres à chaque actif</h3>' + Object.keys(DX_AN).map(function (a) { var A = E.assets[a] || {}, m = A.move;
      return '<section class="gxsec"><h3>' + esc(DX_AN[a]) + "</h3>" + (m ? '<p class="dxrow">' + (m.lvl ? "" : "24 h : <b class=\"num " + dxCol(m.c1) + '">' + gxSign(m.c1, 2) + " %</b> (" + (m.z1 === null ? "–" : "intensité " + fmt(m.z1, 1)) + ") · 5 jours : <b class=\"num " + dxCol(m.c5) + '">' + gxSign(m.c5, 2) + " %</b>") + ' <small class="muted">' + esc(m.src) + "</small></p>" : "") +
        "<ol class=\"dxal\">" + (A.top || []).map(function (x) { var st = DX_ST[x.status] || ["", "#8d877a"]; return '<li><button type="button" class="gxlink" data-dxth="' + x.id + '">' + esc(x.n) + '</button> <span style="color:' + st[1] + '">' + st[0] + "</span> · " + esc(x.dirt) + (x.eff ? " · effet habituel sur cet actif : " + (x.eff > 0 ? '<b class="up">↑</b>' : '<b class="down">↓</b>') : "") + ' <small class="muted">poids ' + x.w + "</small></li>"; }).join("") + "</ol>" +
        (A.spec ? '<p class="dxspec">' + esc(A.spec) + "</p>" : "") + (A.interv ? '<p class="dxspec">Risque d\'intervention du Japon : ' + esc(A.interv.txt) + (A.interv.hl && A.interv.hl.length ? "<br>" + A.interv.hl.map(function (x) { return gxFI({ t: x.t, l: x.l, src: x.src, ts: x.ts }); }).join("<br>") : "") + "</p>" : "") + "</section>"; }).join("") +
      '<p class="hint">Poids = pertinence du thème × importance habituelle du thème pour l\'actif (un thème contredit compte pour 30 %). Les facteurs propres (différentiel de taux attendus, risque d\'intervention) sont mesurés à partir des probabilités des banques centrales et des titres récents.</p>';
  }
  /* ====================== Corrélations (réécrit le 30 nov. 2026) ======================
     Clôtures quotidiennes du robot (Yahoo, un an) ; paires croisées calculées à partir des paires contre le dollar (corrSeries).
     Corrélation des variations quotidiennes (rendements ; variations en points pour le taux à 10 ans et le VIX). */
  var CX = { tab: "actif", a: "gold", w: 60, mw: 60 };
  try { CX.a = localStorage.getItem("mf-cx-a") || "gold"; CX.tab = localStorage.getItem("mf-cx-tab") || "actif"; } catch (e) { /* facultatif */ }
  var CX_LVL = { us10: 1, vix: 1 };
  var CX_CORE = ["gold", "silver", "dxy", "eur", "gbp", "jpy", "aud", "chf", "es", "nq", "us10", "oil", "copper", "vix", "btc"];
  var CX_GRP = [["Métaux", ["gold", "silver", "plat", "copper"]], ["Dollar et devises", ["dxy", "eur", "gbp", "jpy", "chf", "aud", "nzd", "cad"]], ["Paires croisées", ["eurjpy", "gbpjpy", "audjpy", "eurgbp", "eurchf", "gbpchf", "audnzd", "euraud", "nzdjpy", "cadjpy", "chfjpy", "eurcad"]],
    ["Actions", ["es", "nq", "dow", "dax", "nikkei"]], ["Taux, énergie, risque", ["us10", "oil", "brent", "vix", "btc"]]];
  var CX_DATA = null;
  function cxData() {
    var k = AUTO && AUTO.generated; if (CX_DATA && CX_DATA.k === k) return CX_DATA;
    var S = corrSeries(), R = {}, P = {};
    Object.keys(S).forEach(function (a) { var ds = Object.keys(S[a]).sort(), m = {}; for (var i = 1; i < ds.length; i++) { var v0 = S[a][ds[i - 1]], v1 = S[a][ds[i]]; if (!(v0 > 0 || CX_LVL[a]) || v1 === undefined || v0 === undefined) continue; m[ds[i]] = CX_LVL[a] ? v1 - v0 : Math.log(v1 / v0); } R[a] = m; P[a] = ds.map(function (d) { return [d, S[a][d]]; }); });
    CX_DATA = { k: k, R: R, P: P, S: S }; return CX_DATA;
  }
  function cxName(a) { return (typeof CORR_N !== "undefined" && CORR_N[a]) || a; }
  /* Les marchés ne clôturent pas à la même heure (contrat à terme du dollar à New York, devises à Londres…) :
     on aligne les deux séries sur leurs dates communes puis on mesure les mouvements sur 2 séances, ce qui gomme ce décalage. */
  function cxAligned(a, b) {
    var D = cxData(), A = D.S[a], B = D.S[b]; if (!A || !B) return null; D.al = D.al || {}; var key = a + "|" + b; if (D.al[key]) return D.al[key];
    var ds = Object.keys(A).filter(function (d) { return B[d] !== undefined && A[d] !== undefined; }).sort(), o = { ds: [], x: [], y: [] };
    var mv = function (k, v0, v1) { return CX_LVL[k] ? v1 - v0 : v0 > 0 && v1 > 0 ? Math.log(v1 / v0) : null; };
    for (var i = 2; i < ds.length; i++) { var x = mv(a, A[ds[i - 2]], A[ds[i]]), y = mv(b, B[ds[i - 2]], B[ds[i]]); if (x === null || y === null || !isFinite(x) || !isFinite(y)) continue; o.ds.push(ds[i]); o.x.push(x); o.y.push(y); }
    return (D.al[key] = o);
  }
  function cxR(x, y) { var n = x.length; if (n < 15) return null; var mx = 0, my = 0, i; for (i = 0; i < n; i++) { mx += x[i]; my += y[i]; } mx /= n; my /= n; var sxy = 0, sxx = 0, syy = 0; for (i = 0; i < n; i++) { sxy += (x[i] - mx) * (y[i] - my); sxx += (x[i] - mx) * (x[i] - mx); syy += (y[i] - my) * (y[i] - my); } return sxx && syy ? sxy / Math.sqrt(sxx * syy) : null; }
  function cxBeta(x, y) { var n = x.length; if (n < 15) return null; var mx = 0, my = 0, i; for (i = 0; i < n; i++) { mx += x[i]; my += y[i]; } mx /= n; my /= n; var sxy = 0, sxx = 0; for (i = 0; i < n; i++) { sxy += (x[i] - mx) * (y[i] - my); sxx += (x[i] - mx) * (x[i] - mx); } return sxx ? sxy / sxx : null; }
  function cxStat(a, b) {
    var A = cxAligned(a, b); if (!A || A.x.length < 25) return null; var L = function (n) { return cxR(A.x.slice(-n), A.y.slice(-n)); };
    return { c20: L(20), c60: L(60), c120: L(120), c250: L(250), beta: cxBeta(A.x.slice(-60), A.y.slice(-60)), n: A.x.length, last: A.ds[A.ds.length - 1], A: A };
  }
  function cxForce(r) { if (r === null || r === undefined) return ["–", "#8d877a"]; var a = Math.abs(r); return a >= 0.7 ? ["très fort", r > 0 ? "#3ddc97" : "#ff5c4f"] : a >= 0.5 ? ["fort", r > 0 ? "#3ddc97" : "#ff5c4f"] : a >= 0.3 ? ["modéré", r > 0 ? "#8fd9b6" : "#f29a90"] : ["faible ou nul", "#8d877a"]; }
  function cxTrend(s) { if (!s || s.c20 === null || s.c120 === null) return ""; var d = s.c20 - s.c120; if (Math.abs(s.c120) >= 0.3 && Math.abs(s.c20) >= 0.3 && (s.c20 > 0) !== (s.c120 > 0)) return '<span class="down">s\'est inversé</span>'; return d >= 0.3 ? (s.c120 >= 0 ? '<span class="up">se renforce</span>' : '<span class="muted">s\'affaiblit</span>') : d <= -0.3 ? (s.c120 > 0 ? '<span class="muted">s\'affaiblit</span>' : '<span class="up">se renforce</span>') : '<span class="muted">stable</span>'; }
  function cxSentence(a, b, s) {
    if (!s || s.beta === null || Math.abs(s.c60 || 0) < 0.3) return "Les deux évoluent surtout indépendamment ces 60 dernières séances.";
    var ua = CX_LVL[a] ? (a === "us10" ? 0.1 : 1) : 0.01, eff = s.beta * ua, ub = CX_LVL[b] ? (b === "us10" ? " pb" : " point") : " %";
    var v = CX_LVL[b] ? (b === "us10" ? eff * 100 : eff) : (Math.exp(eff) - 1) * 100;
    return "Quand " + cxName(a) + " " + (CX_LVL[a] ? (a === "us10" ? "monte de 10 pb" : "monte d'un point") : "monte de 1 %") + ", " + cxName(b) + " " + (v >= 0 ? "monte" : "baisse") + " en moyenne de " + fmt(Math.abs(v), Math.abs(v) < 1 ? 2 : 1) + ub + " (60 dernières séances).";
  }
  function cxVol(a) { var D = cxData(), r = D.R[a]; if (!r) return null; var v = Object.keys(r).sort().map(function (d) { return r[d]; }); if (v.length < 60) return null;
    var sd = function (x) { var m = x.reduce(function (s, y) { return s + y; }, 0) / x.length; return Math.sqrt(x.reduce(function (s, y) { return s + (y - m) * (y - m); }, 0) / (x.length - 1)); };
    var roll = []; for (var i = 20; i <= v.length; i++) roll.push(sd(v.slice(i - 20, i))); var now = roll[roll.length - 1], rk = Math.round(100 * roll.filter(function (x) { return x <= now; }).length / roll.length);
    return { ann: CX_LVL[a] ? now * Math.sqrt(252) * (a === "us10" ? 100 : 1) : now * Math.sqrt(252) * 100, day: CX_LVL[a] ? now * (a === "us10" ? 100 : 1) : now * 100, rk: rk, u: CX_LVL[a] ? (a === "us10" ? " pb" : " pt") : " %" }; }
  /* ---------- Rendu ---------- */
  function cxRender() {
    var box = $("cxr"); if (!box) return;
    if (!AUTO || !AUTO.daily) { box.innerHTML = '<p class="hint">Clôtures quotidiennes en attente du robot.</p>'; return; }
    var tabs = [["actif", "Par actif"], ["matrice", "Matrice des grands marchés"], ["rupt", "Ce qui change"], ["comprendre", "Comprendre"]];
    var head = '<div class="gxhead"><div class="seg gxtabs" role="group" aria-label="Vue">' + tabs.map(function (t) { return '<button type="button" data-cxtab="' + t[0] + '" aria-pressed="' + (CX.tab === t[0]) + '">' + t[1] + "</button>"; }).join("") + '</div><div class="gxfresh"><span>Clôtures quotidiennes : <b>' + (AUTO.generated ? gxWhen(Date.parse(AUTO.generated)) : "–") + '</b> <small>robot, Yahoo, un an</small></span></div></div>' +
      '<p class="cxclair"><b>En clair :</b> la corrélation dit si deux marchés bougent ensemble (proche de +1), en sens inverse (proche de −1) ou sans lien (proche de 0). Utile pour ne pas prendre deux fois le même risque, pour confirmer un mouvement, et pour voir quand une relation habituelle se casse.</p>';
    var T = CX.tab, body = T === "matrice" ? cxTabMatrix() : T === "rupt" ? cxTabBreaks() : T === "comprendre" ? cxTabLearn() : cxTabAsset();
    box.innerHTML = head + body + '<p class="gxfoot">Corrélation des variations quotidiennes (pas des prix) ; le taux à 10 ans et le VIX en variations de points. Une corrélation décrit le passé récent : elle peut changer. Ce n\'est pas un conseil d\'investissement.</p>';
  }
  function cxRow(a, b, s) { var f = cxForce(s.c60 !== null ? s.c60 : s.c20), w = Math.round(Math.abs(s[CX.w === 20 ? "c20" : CX.w === 120 ? "c120" : "c60"] || 0) * 100);
    var cur = s[CX.w === 20 ? "c20" : CX.w === 120 ? "c120" : "c60"];
    return '<div class="cxrow"><button type="button" class="gxlink cxn" data-cxp="' + a + "|" + b + '">' + esc(cxName(b)) + '</button><span class="cxbar"><i style="width:' + w + "%;background:" + f[1] + '"></i></span><b class="num" style="color:' + f[1] + '">' + (cur === null ? "–" : (cur > 0 ? "+" : "") + fmt(cur, 2)) + '</b><span class="cxsub">' + f[0] + " · " + cxTrend(s) + '<small class="num"> 20 j ' + (s.c20 === null ? "–" : fmt(s.c20, 2)) + " · 60 j " + (s.c60 === null ? "–" : fmt(s.c60, 2)) + " · 120 j " + (s.c120 === null ? "–" : fmt(s.c120, 2)) + "</small></span><small class=\"cxs\">" + esc(cxSentence(a, b, s)) + "</small></div>"; }
  function cxTabAsset() {
    var D = cxData(), a = D.R[CX.a] ? CX.a : "gold", key = CX.w === 20 ? "c20" : CX.w === 120 ? "c120" : "c60";
    var opts = CX_GRP.map(function (g) { return '<optgroup label="' + esc(g[0]) + '">' + g[1].filter(function (k) { return D.R[k]; }).map(function (k) { return '<option value="' + k + '"' + (k === a ? " selected" : "") + ">" + esc(cxName(k)) + "</option>"; }).join("") + "</optgroup>"; }).join("");
    var L = Object.keys(D.R).filter(function (b) { return b !== a; }).map(function (b) { var s = cxStat(a, b); return s ? { b: b, s: s } : null; }).filter(function (x) { return x && x.s[key] !== null; }).sort(function (x, y) { return y.s[key] - x.s[key]; });
    var pos = L.filter(function (x) { return x.s[key] >= 0.3; }), neg = L.filter(function (x) { return x.s[key] <= -0.3; }).reverse(), none = L.filter(function (x) { return Math.abs(x.s[key]) < 0.3; });
    var v = cxVol(a), P = D.P[a], last = P && P[P.length - 1];
    return '<section class="gxsec"><div class="gxfil"><label>Actif <select data-cxa="1">' + opts + '</select></label><label>Période <select data-cxw="1">' + [[20, "20 séances (1 mois)"], [60, "60 séances (3 mois)"], [120, "120 séances (6 mois)"]].map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === CX.w ? " selected" : "") + ">" + x[1] + "</option>"; }).join("") + "</select></label></div>" +
      "<h3>" + esc(cxName(a)) + (last ? ' <small class="num muted">' + fmt(last[1], last[1] > 100 ? 1 : 4) + " · clôture du " + shortD(last[0]) + "</small>" : "") + "</h3>" +
      (v ? '<p class="cxvol">Agitation (volatilité sur 20 séances) : <b class="num">' + fmt(v.ann, 1) + (CX_LVL[a] ? v.u : " %") + "</b> par an, soit environ <b class=\"num\">" + fmt(v.day, 2) + v.u + "</b> par jour · " + (v.rk >= 75 ? '<span class="down">plus agité que d\'habitude</span>' : v.rk <= 25 ? '<span class="up">plus calme que d\'habitude</span>' : "dans la normale") + " <small>(rang " + v.rk + " / 100 sur un an)</small></p>" : "") +
      "</section>" +
      '<section class="gxsec"><h3>Bouge avec ' + esc(cxName(a)) + " (" + pos.length + ")</h3>" + (pos.length ? pos.map(function (x) { return cxRow(a, x.b, x.s); }).join("") : '<p class="hint">Aucun marché nettement lié dans le même sens sur cette période.</p>') + "</section>" +
      '<section class="gxsec"><h3>Bouge à l\'inverse de ' + esc(cxName(a)) + " (" + neg.length + ")</h3>" + (neg.length ? neg.map(function (x) { return cxRow(a, x.b, x.s); }).join("") : '<p class="hint">Aucun marché nettement lié en sens inverse sur cette période.</p>') + "</section>" +
      '<section class="gxsec"><h3>Sans lien net (' + none.length + ')</h3><p class="cxnone">' + none.map(function (x) { return '<button type="button" class="gxlink" data-cxp="' + a + "|" + x.b + '">' + esc(cxName(x.b)) + '</button> <small class="num muted">' + fmt(x.s[key], 2) + "</small>"; }).join(" · ") + "</p></section>" +
      '<p class="hint">Touchez un marché pour la fiche du couple : l\'historique de la corrélation sur un an, les deux courbes et ce que ça veut dire pour une position.</p>';
  }
  function cxTabMatrix() {
    var D = cxData(), K = CX_CORE.filter(function (k) { return D.R[k]; }), key = CX.mw === 20 ? "c20" : CX.mw === 120 ? "c120" : "c60";
    var col = function (r) { if (r === null || r === undefined) return "transparent"; var a = Math.min(1, Math.abs(r)); return r >= 0 ? "rgba(61,220,151," + (a * 0.85).toFixed(2) + ")" : "rgba(255,92,79," + (a * 0.85).toFixed(2) + ")"; };
    var short = function (k) { return cxName(k).replace("Dollar (DXY)", "DXY").replace("Taux US 10 ans", "US 10 ans").replace(" (contrat à terme)", ""); };
    return '<section class="gxsec"><div class="gxfil"><label>Période <select data-cxmw="1">' + [[20, "20 séances"], [60, "60 séances"], [120, "120 séances"]].map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === CX.mw ? " selected" : "") + ">" + x[1] + "</option>"; }).join("") + '</select></label><span class="cxleg"><i style="background:rgba(255,92,79,.85)"></i>−1 sens inverse <i style="background:transparent;border:1px solid #2a2618"></i>0 sans lien <i style="background:rgba(61,220,151,.85)"></i>+1 ensemble</span></div>' +
      '<div class="tbl"><table class="cxm"><thead><tr><th></th>' + K.map(function (k) { return '<th><span>' + esc(short(k)) + "</span></th>"; }).join("") + "</tr></thead><tbody>" +
      K.map(function (a) { return "<tr><th>" + esc(short(a)) + "</th>" + K.map(function (b) { if (a === b) return '<td class="cxd">1</td>'; var s = cxStat(a, b), r = s && s[key]; return '<td style="background:' + col(r) + '"><button type="button" data-cxp="' + a + "|" + b + '" title="' + esc(cxName(a) + " / " + cxName(b)) + '">' + (r === null || r === undefined ? "–" : fmt(r, 1)) + "</button></td>"; }).join("") + "</tr>"; }).join("") +
      '</tbody></table></div><p class="hint">Vert : bougent ensemble ; rouge : en sens inverse ; plus la couleur est franche, plus le lien est fort. Touchez une case pour la fiche du couple.</p></section>';
  }
  function cxTabBreaks() {
    var D = cxData(), K = CX_CORE.filter(function (k) { return D.R[k]; }), L = [];
    for (var i = 0; i < K.length; i++) for (var j = i + 1; j < K.length; j++) { var s = cxStat(K[i], K[j]); if (s && s.c20 !== null && s.c120 !== null && Math.max(Math.abs(s.c20), Math.abs(s.c120)) >= 0.3) L.push({ a: K[i], b: K[j], s: s, d: s.c20 - s.c120 }); }
    L.sort(function (x, y) { return Math.abs(y.d) - Math.abs(x.d); });
    var lk = function (r) { var f = cxForce(r); return f[0] === "faible ou nul" ? "sans lien net" : "lien " + f[0] + (r > 0 ? " dans le même sens" : " en sens inverse"); };
    return '<section class="gxsec"><h3>Relations habituelles qui changent en ce moment</h3><p class="hint">Couples dont la corrélation des 20 dernières séances s\'écarte le plus de celle des 120 dernières. Quand une relation habituelle se casse, c\'est souvent qu\'un nouveau moteur a pris le dessus (voir Drivers et devises).</p>' +
      (L.length ? L.slice(0, 12).map(function (x) { return '<div class="cxbrk"><button type="button" class="gxlink" data-cxp="' + x.a + "|" + x.b + '"><b>' + esc(cxName(x.a)) + " et " + esc(cxName(x.b)) + "</b></button><p>D'habitude (120 séances) : <b>" + lk(x.s.c120) + '</b> <small class="num">(' + fmt(x.s.c120, 2) + ")</small> · ces 20 dernières séances : <b>" + lk(x.s.c20) + '</b> <small class="num">(' + fmt(x.s.c20, 2) + ")</small> " + (Math.abs(x.s.c120) >= 0.3 && Math.abs(x.s.c20) >= 0.3 && (x.s.c20 > 0) !== (x.s.c120 > 0) ? '<span class="gxpill cont">inversion</span>' : Math.abs(x.d) >= 0.5 ? '<span class="gxpill one">changement net</span>' : "") + "</p></div>"; }).join("") : '<p class="hint">Aucune relation importante ne change nettement en ce moment.</p>') + "</section>";
  }
  function cxTabLearn() {
    var D = cxData(), K = CX_CORE.filter(function (k) { return D.R[k]; }), L = [];
    for (var i = 0; i < K.length; i++) for (var j = i + 1; j < K.length; j++) { var s = cxStat(K[i], K[j]); if (s && s.c60 !== null) L.push({ a: K[i], b: K[j], s: s }); }
    L.sort(function (x, y) { return y.s.c60 - x.s.c60; });
    var ex = function (x, t) { return x ? '<div class="cxex"><b>' + t + "</b><p>" + esc(cxName(x.a)) + " et " + esc(cxName(x.b)) + ' : <b class="num">' + (x.s.c60 > 0 ? "+" : "") + fmt(x.s.c60, 2) + "</b> sur 60 séances.<br>" + esc(cxSentence(x.a, x.b, x.s)) + ' <button type="button" class="gxlink" data-cxp="' + x.a + "|" + x.b + '">voir la fiche ›</button></p></div>' : ""; };
    var zero = L.slice().sort(function (x, y) { return Math.abs(x.s.c60) - Math.abs(y.s.c60); })[0];
    return '<section class="gxsec"><h3>La corrélation en trois exemples réels (aujourd\'hui)</h3>' + ex(L[0], "Proche de +1 : ils bougent ensemble") + ex(L[L.length - 1], "Proche de −1 : ils bougent en sens inverse") + ex(zero, "Proche de 0 : pas de lien") + "</section>" +
      '<section class="gxsec"><h3>À quoi ça sert pour trader</h3><ul class="gxlist"><li><b>Éviter le double risque :</b> acheter deux marchés corrélés à +0,8, c\'est presque prendre deux fois la même position.</li><li><b>Se couvrir :</b> deux marchés corrélés négativement se compensent en partie.</li><li><b>Confirmer un mouvement :</b> si l\'or monte quand le dollar baisse, la relation habituelle joue ; si les deux montent ensemble, un autre moteur est à l\'œuvre (peur, banques centrales…).</li><li><b>Repérer un changement de régime :</b> quand une corrélation habituelle s\'inverse (onglet « Ce qui change »), le marché change de moteur.</li></ul>' +
      '<p class="hint">Calcul : clôtures quotidiennes alignées sur les jours où les deux marchés ont coté, mouvements mesurés sur 2 séances (le dollar se clôture à New York, les devises à Londres : un mouvement sur 1 séance mélangerait deux journées différentes). Lecture : au-dessus de 0,7 lien très fort, de 0,5 à 0,7 fort, de 0,3 à 0,5 modéré, en dessous de 0,3 faible. Une corrélation ne dit pas qui entraîne qui, et elle change avec le temps : regardez toujours la période (20, 60, 120 séances).</p></section>';
  }
  function cxPairOpen(a, b) {
    var s = cxStat(a, b), D = cxData(); if (!s) return; var A = s.A, roll = [];
    for (var i = 60; i <= A.x.length; i++) roll.push([A.ds[i - 1], cxR(A.x.slice(i - 60, i), A.y.slice(i - 60, i))]);
    var r = s.c60, use = r >= 0.5 ? "Ils bougent souvent ensemble : acheter les deux revient presque à doubler la même position ; acheter l'un et vendre l'autre se couvre en partie." : r <= -0.5 ? "Ils bougent souvent en sens inverse : acheter les deux se compense en partie (couverture) ; acheter l'un et vendre l'autre revient presque à doubler la même idée." : "Le lien est faible : les deux évoluent assez indépendamment, une position sur l'un dit peu de chose de l'autre.";
    var h = '<div class="stats" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(100px,1fr));gap:8px">' + [["20 séances", s.c20], ["60 séances", s.c60], ["120 séances", s.c120], ["1 an", s.c250]].map(function (t) { var f = cxForce(t[1]); return '<div class="stat"><small>' + t[0] + '</small><b style="color:' + f[1] + '">' + (t[1] === null ? "–" : (t[1] > 0 ? "+" : "") + fmt(t[1], 2)) + "</b><small>" + f[0] + "</small></div>"; }).join("") + "</div>" +
      "<p><b>" + esc(cxSentence(a, b, s)) + "</b></p><p>Tendance du lien : " + cxTrend(s) + "</p><p><b>Ce que ça veut dire pour une position :</b> " + use + "</p>" +
      "<h3>Corrélation sur 60 séances, au fil de l'année</h3><div class=\"uchart\" id=\"cxRoll\"></div><p class=\"hint\">Au-dessus de 0 : ils bougent ensemble ; en dessous : en sens inverse. Une courbe qui change de côté = la relation s'est inversée.</p>" +
      "<h3>Les deux marchés sur 6 mois</h3><div class=\"uchart\" id=\"cxPa\"></div><div class=\"uchart\" id=\"cxPb\"></div>" +
      '<p class="hint">Clôtures quotidiennes (Yahoo, via le robot), mouvements mesurés sur 2 séances pour gommer les heures de clôture différentes entre marchés ; dernière séance commune le ' + shortD(s.last) + ". Ce n'est pas un conseil d'investissement.</p>";
    openDetail({ t: cxName(a) + " et " + cxName(b), val: (r > 0 ? "+" : "") + (r === null ? "–" : fmt(r, 2)), sub: "corrélation sur 60 séances · " + cxForce(r)[0], extra: h, src: "Corrélations" });
    setTimeout(function () {
      var e1 = $("cxRoll"); if (e1 && roll.length) anaChart(e1, [{ main: true, label: "Corrélation 60 j", color: "#f2b01e", width: 2, pts: roll }], { h: 180, dec: 2, tags: true });
      var pa = (D.P[a] || []).slice(-126), pb = (D.P[b] || []).slice(-126);
      if ($("cxPa") && pa.length) anaChart($("cxPa"), [{ main: true, label: cxName(a), color: "#5aa9e6", width: 1.8, pts: pa }], { h: 140, dec: 2, tags: true, price: true });
      if ($("cxPb") && pb.length) anaChart($("cxPb"), [{ main: true, label: cxName(b), color: "#e5586c", width: 1.8, pts: pb }], { h: 140, dec: 2, tags: true, price: true });
    }, 80);
  }
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-cxtab],[data-cxp]"); if (!t) return; e.preventDefault();
    if (t.dataset.cxtab) { CX.tab = t.dataset.cxtab; try { localStorage.setItem("mf-cx-tab", CX.tab); } catch (x) { /* facultatif */ } cxRender(); return; }
    var q = t.dataset.cxp.split("|"); cxPairOpen(q[0], q[1]);
  });
  document.addEventListener("change", function (e) { var t = e.target; if (!t.dataset) return;
    if (t.dataset.cxa) { CX.a = t.value; try { localStorage.setItem("mf-cx-a", CX.a); } catch (x) { /* facultatif */ } cxRender(); }
    else if (t.dataset.cxw) { CX.w = +t.value; cxRender(); } else if (t.dataset.cxmw) { CX.mw = +t.value; cxRender(); } });
  /* ---------- Fiche d'un dossier ---------- */
  function gxOpen(id) {
    var o = gxBuild().filter(function (x) { return x.d.id === id; })[0]; if (!o) return; var d = o.d, G = geoData(), C = o.C, c = C[0];
    var h = "";
    h += "<h3>Que s'est-il passé</h3>" + (C.length ? '<ul class="gxlist">' + C.slice(0, 3).map(function (x) { return "<li>" + gxPill(x) + ' <small>' + gxWhen(x.t1) + " · " + esc(x.src.join(", ")) + '</small><br>' + gxFA(x) + "</li>"; }).join("") + "</ul>" : '<p class="hint">Aucun fait relevé chez les sources pro et officielles sur la période du journal.</p>');
    h += "<h3>Qu'est-ce qui est nouveau</h3>" + (o.nw.length ? '<p>' + o.nw.length + " information" + (o.nw.length > 1 ? "s" : "") + " depuis ta dernière visite, dont " + o.nw.filter(function (x) { return x.st !== "one"; }).length + " confirmée" + (o.nw.length > 1 ? "s" : "") + " par une source officielle ou plusieurs médias.</p>" : '<p class="hint">Rien de nouveau depuis ta dernière visite' + (c ? " ; dernière information le " + gxWhen(c.t1) + "." : ".") + "</p>");
    var ctys = d.cty.filter(function (a) { return G.c && G.c[a]; }), TS = G.ts || {}, ser = null;
    if (!ctys.length) { var cnt = {}; C.slice(0, 40).forEach(function (x) { Object.keys(CTY_RX).forEach(function (a) { if (CTY_RX[a].test(x.title)) cnt[a] = (cnt[a] || 0) + 1; }); }); ctys = Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a]; }).slice(0, 6); }
    d.cty.forEach(function (a) { if (TS[a]) { if (!ser) ser = TS[a].slice(); else TS[a].forEach(function (v, i) { ser[i] += v; }); } });
    h += "<h3>Qui ou quoi est concerné</h3><p><b>Pays :</b> " + (ctys.length ? ctys.map(function (a) { return esc(ctyName(a)); }).join(", ") + (d.cty.length ? "" : " <small>(cités dans les titres du dossier)</small>") : "aucun pays cité dans les titres relevés") + "<br><b>Ressources et secteurs :</b> " + esc(d.res) + "</p>" +
      (o.flows.length ? '<div class="tbl"><table class="gxt"><thead><tr><th>Passage</th><th class="r">vs normale</th><th>Lecture</th></tr></thead><tbody>' + o.flows.map(function (f) { return "<tr><td>" + esc(f.x.fr) + '</td><td class="r num">' + (f.x.base !== null && f.x.base < 5 ? "–" : gxSign(f.x.dev, 0) + " %") + "</td><td>" + gxStraitTxt(f.x) + " <small>(semaine au " + shortD(f.x.last) + ")</small></td></tr>"; }).join("") + "</tbody></table></div>" : "") +
      (ser && G.tsd ? '<div class="uchart" id="gxSer"></div><p class="hint">Événements de conflit relevés par jour dans la presse (GDELT, 30 jours), pays du dossier additionnés : un volume de presse, pas un bilan.</p>' : "");
    h += '<h3>Mécanismes de transmission possibles</h3><div class="tbl"><table class="gxt"><thead><tr><th>Canal</th><th>Mécanisme</th><th>Ce qui doit être observé</th></tr></thead><tbody>' + d.tr.map(function (t) { return "<tr><td><b>" + esc(t[0]) + "</b></td><td>" + esc(t[1]) + "</td><td>" + esc(t[2]) + "</td></tr>"; }).join("") + '</tbody></table></div><p class="hint">Un mécanisme n\'est pas une prévision : il ne joue que si les conditions de la dernière colonne sont observées.</p>';
    if (d.sc) h += '<h3>Scénarios</h3><div class="tbl"><table class="gxt"><thead><tr><th>Scénario</th><th>Ce qui le confirmerait</th><th>Ce qui l\'invaliderait</th></tr></thead><tbody>' + d.sc.map(function (s) { return "<tr><td><b>" + esc(s[0]) + "</b></td><td>" + esc(s[1]) + "</td><td>" + esc(s[2]) + "</td></tr>"; }).join("") + '</tbody></table></div><p class="hint">Sans probabilité : aucune méthode fiable ne permet de la chiffrer ici. Incertitudes principales : intentions des acteurs, informations non confirmées, délai avant un effet sur les flux.</p>';
    var A = d.as.map(gxAsset).filter(Boolean);
    if (A.length) h += '<h3>Réaction des actifs concernés</h3><div class="tbl"><table class="gxt"><thead><tr><th>Actif</th><th class="r">1 j</th><th class="r">5 j</th><th class="r">20 j</th><th>Clôture</th></tr></thead><tbody>' + A.map(function (a) { var u = a.bp ? " pb" : " %"; return "<tr><td>" + gxAL(a) + '</td><td class="r num">' + gxSign(a.c1) + u + '</td><td class="r num">' + gxSign(a.c5) + u + '</td><td class="r num">' + gxSign(a.c20) + u + "</td><td>" + shortD(a.d) + "</td></tr>"; }).join("") + '</tbody></table></div><p class="hint">Clôtures quotidiennes : un mouvement n\'est pas forcément dû à ce dossier. Autres causes possibles : publications économiques, banques centrales, taux, liquidité, positionnement, autres actualités (voir le calendrier économique).</p>';
    var M = gxMeasures().filter(function (r) { return d.kw.test(r.t); }).slice(0, 8);
    if (M.length) h += '<h3>Mesures et sanctions liées</h3><ul class="gxlist">' + M.map(function (r) { return "<li><small>" + shortD(r.d) + " · " + esc(r.ty) + " · " + esc(r.st) + (r.off ? " (officiel)" : " (d'après le titre)") + '</small><br>' + (r.c ? gxFA(r.c) : gxFI({ t: r.t, l: r.l, src: r.src, ts: r.d, o: r.off })) + "</li>"; }).join("") + "</ul>";
    var pm = (G.pm || []).filter(function (p) { return pmUseful(p) && d.kw.test(p.ev + " " + (p.q || "")); }).slice(0, 4);
    if (pm.length) h += '<h3>Ce que parient les marchés de prédiction</h3><ul class="gxlist">' + pm.map(function (p) { return '<li><a href="https://polymarket.com/event/' + esc(p.slug) + '" target="_blank" rel="noopener">' + esc(pmLabel(p)) + "</a> <b>" + Math.round(p.p * 100) + " %</b></li>"; }).join("") + '</ul><p class="hint">Polymarket : un complément sur les anticipations de parieurs, jamais une confirmation.</p>';
    h += "<h3>À surveiller</h3><ul class=\"gxlist\">" + d.watch.map(function (w) { return "<li>" + esc(w) + "</li>"; }).join("") + "</ul>";
    h += "<h3>Timeline (" + C.length + " fait" + (C.length > 1 ? "s" : "") + ")</h3>" + (C.length ? gxTimelineHtml(C.slice(0, 60).map(function (x) { return { c: x, d: d }; }), false) : '<p class="hint">Vide.</p>');
    openDetail({ t: d.t, val: c ? gxPill(c) + " <small>" + gxWhen(c.t1) + "</small>" : "Aucun fait récent", sub: esc(d.reg) + " · " + esc(d.cat) + (GJ && GJ.since ? " · journal depuis le " + shortD(GJ.since.slice(0, 10)) : ""), extra: h,
      how: "Lisez d'abord le statut de confirmation, puis ce qui est nouveau, puis les conditions qui feraient jouer chaque mécanisme. Un fait rapporté par une seule source reste à confirmer ; une déclaration d'une partie impliquée n'est pas une confirmation indépendante.",
      src: "Agences et médias pro, sources officielles, GDELT, FMI PortWatch, Yahoo Finance, Polymarket" });
    if (ser && G.tsd) setTimeout(function () { anaChart($("gxSer"), [{ main: true, label: "Conflits", color: "#f2b01e", width: 1.8, pts: G.tsd.map(function (dd, i) { return [dd, ser[i]]; }) }], { h: 170, dec: 0, tags: true }); }, 80);
  }
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-gxtab],[data-gxdos]"); if (!t || !(t.closest("#geox") || t.closest("#drawer"))) return;
    if (t.dataset.gxtab) { GX.tab = t.dataset.gxtab; try { localStorage.setItem("mf-geo-tab", GX.tab); } catch (x) { /* facultatif */ } renderGeoX(); return; }
    if (t.dataset.gxdos) { e.preventDefault(); gxOpen(t.dataset.gxdos); }
  });
  document.addEventListener("change", function (e) { var t = e.target; if (!t.closest || !t.closest("#geox") || !t.dataset.gxf) return; GX.f[t.dataset.gxf] = t.value; renderGeoX(); });
  document.addEventListener("input", function (e) { var t = e.target; if (!t.closest || !t.closest("#geox") || t.dataset.gxf !== "q") return; GX.f.q = t.value; clearTimeout(GX.qt); GX.qt = setTimeout(function () { var pos = t.selectionStart; renderGeoX(); var n = document.querySelector('#geox [data-gxf="q"]'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (x) { /* facultatif */ } } }, 350); });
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
  /* ---------- Géopolitique : corrections du 29 nov. 2026 ----------
     Alertes d'escalade limitées aux pays qui comptent pour l'or, le pétrole et les devises (avec assez de presse) ;
     écart à la normale lisible ; calendrier sans doublons ; Polymarket en français et limité aux questions utiles. */
  var GEO_REL = {}; ["USA", "CHN", "TWN", "RUS", "UKR", "BLR", "IRN", "ISR", "PSE", "LBN", "SYR", "IRQ", "YEM", "SAU", "ARE", "QAT", "KWT", "OMN", "BHR", "EGY", "TUR", "LBY", "DZA", "NGA",
    "VEN", "MEX", "CUB", "PRK", "KOR", "JPN", "IND", "PAK", "PHL", "POL", "DEU", "FRA", "GBR", "ITA", "MDA", "GEO", "AZE", "ARM", "SDN", "ERI", "DJI", "SOM", "AFG", "KAZ", "BRA", "ZAF"].forEach(function (a) { GEO_REL[a] = 1; });
  function geoAlerts(g) { var C = (g && g.c) || {}; return ((g && g.alerts) || []).filter(function (a) { if (a[0] !== "esc") return true; var t = C[a[1]]; return GEO_REL[a[1]] && t && t[3] >= 15; }); }
  function zTxt(z) { return z === null || z === undefined ? "–" : (z >= 2 ? "inhabituel" : z >= 1 ? "au-dessus" : z <= -1 ? "en dessous" : "normal") + " (" + (z >= 0 ? "+" : "−") + fmt(Math.abs(z), 1) + " σ)"; }
  function geoCalUniq(L) { var seen = {}; return L.filter(function (c) { var k = c[0] + "|" + String(c[2]).toLowerCase().replace(/[^a-zà-ÿ0-9]/g, ""); if (seen[k]) return false; seen[k] = 1; return true; }); }
  var PM_OK = /invade|invasion|war\b|strike|military|attack|blockade|hormuz|nuclear|ceasefire|truce|regime fall|clash|missile|sanction|tariff|oil|opec|greenland|cuba|taiwan|nato/i,
    PM_NO = /prime minister|election|leader end of|lead iran|out as president|out before|nominee|win the|mayor/i;
  var MOIS_EN = { January: "janv.", February: "févr.", March: "mars", April: "avr.", May: "mai", June: "juin", July: "juil.", August: "août", September: "sept.", October: "oct.", November: "nov.", December: "déc." };
  function pmFr(t) { var D = (typeof TRX !== "undefined" && TRX.srv) || {}; t = String(t || ""); if (D[t]) return D[t]; return t.replace(/^(January|February|March|April|May|June|July|August|September|October|November|December) (\d{1,2})(, (\d{4}))?$/, function (m, mo, d, x, y) { return d + " " + MOIS_EN[mo] + (y ? " " + y : ""); }); }
  function pmLabel(p) { return p.q && p.q !== p.ev ? pmFr(p.ev) + " : " + pmFr(p.q) : pmFr(p.ev); }
  function pmUseful(p) { var t = p.ev + " " + (p.q || ""); return PM_OK.test(t) && !PM_NO.test(t); }
  var CTY_RX = { CHN: /chin|pékin|beijing|xi jinping/i, TWN: /taïwan|taiwan/i, IRN: /iran|téhéran|tehran/i, ISR: /isra/i, PSE: /gaza|palestin|cisjordanie|west bank/i, LBN: /liban|lebanon|hezbollah|beyrouth|beirut/i, USA: /états-unis|etats-unis|\bu\.?s\.?\b|united states|washington|trump|américain|american|pentagon/i,
    RUS: /russ|moscou|moscow|kremlin|poutine|putin/i, UKR: /ukrain|kiev|kyiv|zelensky/i, YEM: /yémen|yemen|houthi/i, SAU: /saoudi|saudi|riyad|riyadh/i, SYR: /syri/i, IRQ: /irak|iraq|bagdad|baghdad/i, VEN: /venezuela|maduro|caracas/i,
    IND: /\binde\b|india|new delhi|modi/i, PAK: /pakistan|islamabad/i, PHL: /philippin|scarborough|manille|manila/i, JPN: /japon|japan|tokyo/i, KOR: /corée du sud|south korea|séoul|seoul/i, PRK: /corée du nord|north korea|pyongyang|kim jong/i,
    NER: /\bniger\b|niamey/i, NGA: /nigeria|nigéria/i, SDN: /soudan|sudan|khartoum/i, COD: /congo|\brdc\b|kinshasa/i, LBY: /libye|libya|tripoli/i, ETH: /éthiopie|ethiopia/i, SOM: /somali/i, MLI: /\bmali\b|bamako/i,
    ESP: /espagne|spain|spanish|madrid|s[aá]nchez/i, FRA: /\bfrance\b|french|paris|macron/i, DEU: /allemagne|germany|german|berlin|merz/i, GBR: /royaume-uni|\bu\.?k\.?\b|britain|british|london|starmer/i,
    ITA: /italie|italy|italian|rome|meloni/i, NLD: /pays-bas|netherlands|dutch/i, CAN: /canada|canadian|ottawa/i, AUS: /australi/i, NZL: /new zealand|nouvelle-z[eé]lande/i, ARG: /argentin/i, HUN: /hungar|hongrie|orb[aá]n/i, SRB: /serbi/i, ROU: /romani|roumanie/i,
    MEX: /mexique|mexico/i, CUB: /cuba|havane|havana/i, COL: /colombi/i, BRA: /brésil|brazil/i, BLR: /biélorussie|belarus|minsk/i, POL: /pologne|poland/i, TUR: /turquie|turkey|türkiye|ankara/i, EGY: /égypte|egypt|caire|cairo/i };
  function gcRegion(R, G) {
    var C = G.c || {}, TS = G.ts || {}, ser = null;
    R.c.forEach(function (a) { if (TS[a]) { if (!ser) ser = TS[a].slice(); else TS[a].forEach(function (v, i) { ser[i] = (ser[i] || 0) + v; }); } });
    var tr = null; if (ser && ser.length >= 14) { var l7 = ser.slice(-7), p = ser.slice(-30, -7), a = l7.reduce(function (s, x) { return s + x; }, 0) / 7, b = p.reduce(function (s, x) { return s + x; }, 0) / (p.length || 1); tr = b ? (a / b - 1) * 100 : null; }
    var lv = R.c.filter(function (a) { return C[a]; }).map(function (a) { return C[a][0]; }), z = R.c.filter(function (a) { return C[a] && C[a][1] !== null; }).map(function (a) { return C[a][1]; });
    var top = R.c.filter(function (a) { return C[a]; }).sort(function (a, b) { return C[b][3] - C[a][3]; }).slice(0, 2);
    var drop = R.st.map(function (n) { var x = AUTO && AUTO.shipping ? straitStats(n) : null; return x && x.ch !== null ? [shipName(n).fr, x.ch] : null; }).filter(Boolean);
    var flows = drop.filter(function (d) { return d[1] <= -15; });
    var HOT = /attaque|frappe|missile|guerre|war|strike|attack|military|armée|drone|tué|killed|bombard|invasion|offensive|ceasefire|cessez-le-feu|sanction|blocus|blockade|détroit|strait/i;
    var GEO_NEWS = /attaque|frappe|missile|guerre|war|strike|attack|military|militaire|armée|army|drone|tué|killed|bombard|invasion|invade|offensive|ceasefire|cessez|sanction|blocus|blockade|détroit|strait|tarif|douane|tariff|coup d|protest|manifest|émeute|riot|élection|election|nuclear|nucléaire|troops|troupes|border|frontière|tension|crise|crisis|conflict|conflit|navy|marine|naval|militia|milice|rebel|rebelle|terror|hostage|otage|mines?|warship|patrol|patrouille|annex|embargo|seiz|saisi/i;
    var news = allNews().concat(G.news || []).filter(function (n) { return kwHit(n.t, R.kw) && GEO_NEWS.test(n.t) && !(R.n === "Amériques" && GC_REG.some(function (o) { return o !== R && kwHit(n.t, o.kw); })) && Date.now() - (flashTime(n) || Date.parse((n.d || "") + "T12:00:00Z")) < 3 * 864e5; })
      .sort(function (a, b) { return ((HOT.test(b.t) ? 2 : 0) + (b.u ? 1 : 0)) - ((HOT.test(a.t) ? 2 : 0) + (a.u ? 1 : 0)) || (flashTime(b) || 0) - (flashTime(a) || 0); });
    var mx = lv.length ? Math.max.apply(null, lv) : 0, zmx = z.length ? Math.max.apply(null, z) : null;
    /* intensité : escalade statistique, flux physiques coupés, hausse des incidents, news chaudes (le rang des pays seul ne suffit pas : il y a toujours un premier) */
    var hotN = news.filter(function (n) { return HOT.test(n.t); }).length;
    var inten = flows.length || (zmx !== null && zmx >= 2 && (tr === null || tr > 0)) ? 3 : (tr !== null && tr > 25) || (zmx !== null && zmx >= 1.5) || hotN >= 3 ? 2 : 1;
    var type = /attaque|frappe|missile|guerre|war|strike|attack|military|armée|drone|tué|killed/i.test(news.slice(0, 6).map(function (n) { return n.t; }).join(" ")) ? "conflit armé" : /sanction|tarif|douane|tariff/i.test(news.slice(0, 6).map(function (n) { return n.t; }).join(" ")) ? "sanctions, commerce" : /élection|election|vote|gouvernement|government/i.test(news.slice(0, 6).map(function (n) { return n.t; }).join(" ")) ? "politique, élections" : "tensions";
    var cited = R.c.filter(function (a) { return CTY_RX[a] && news.slice(0, 3).some(function (n) { return CTY_RX[a].test(n.t); }); });
    if (cited.length) top = cited.concat(top.filter(function (a) { return cited.indexOf(a) < 0; })).slice(0, 2);
    return { R: R, tr: tr, inten: inten, type: type, top: top, flows: flows, drop: drop, news: news.slice(0, 3), ser: ser, hotN: hotN };
  }
  function gcHtml() {
    var G = geoData(); if (!G || !G.c) return '<p class="hint">Données géopolitiques en attente du robot.</p>';
    var mk = G.mkt || {}, Rs = GC_REG.map(function (R) { return gcRegion(R, G); });
    /* niveau global */
    var gp = G.gpr && G.gpr.d || [], g7 = gp.slice(-7).map(function (r) { return r[1]; }), all = gp.map(function (r) { return r[1]; }).sort(function (a, b) { return a - b; });
    var gAvg = g7.length ? g7.reduce(function (s, x) { return s + x; }, 0) / g7.length : null, gPct = G.gpr && typeof G.gpr.pct3y === "number" ? G.gpr.pct3y : gAvg !== null && all.length ? Math.round(all.filter(function (x) { return x <= gAvg; }).length / all.length * 100) : null;
    var hi = Rs.filter(function (r) { return r.inten === 3; }), mid = Rs.filter(function (r) { return r.inten === 2; });
    var lvl = hi.length >= 2 || (gPct !== null && gPct >= 85) ? ["ÉLEVÉ", "hi"] : hi.length || mid.length >= 2 || (gPct !== null && gPct >= 60) ? ["MODÉRÉ", "md"] : ["FAIBLE", "lo"];
    var dom = Rs.slice().sort(function (a, b) { return (b.inten + b.hotN * 0.6) - (a.inten + a.hotN * 0.6); })[0];
    var rc = G.react && G.react.d5, rcTxt = rc && rc.code ? { R1: "refuge classique : l'or et le dollar montent ensemble", R2: "défiance envers le dollar : l'or monte, le dollar baisse", R3: "choc d'inflation : pétrole et taux montent", R4: "fuite vers la sécurité : or et obligations montent" }[rc.code] || rc.lecture : rc ? rc.lecture : null;
    var mv = function (k, n) { var m = mk[k]; return m ? '<div class="gcm"><small>' + n + '</small><b class="num ' + cls(m.c5) + '">' + (k === "^TNX" ? (m.c5 >= 0 ? "+" : "−") + Math.abs(m.c5) + " pb" : pct(m.c5)) + "</b><span>1 j : " + (k === "^TNX" ? (m.c1 >= 0 ? "+" : "−") + Math.abs(m.c1) + " pb" : pct(m.c1)) + "</span></div>" : ""; };
    var head = '<div class="gchead"><div class="gclvl ' + lvl[1] + '"><small>Risque géopolitique aujourd\'hui</small><b>' + lvl[0] + "</b>" + (gPct !== null ? "<span>Indice mondial GPR (moyenne 7 jours) au " + gPct + "<sup>e</sup> percentile sur 3 ans</span>" : "") + "</div>" +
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
    var pm = (G.pm || []).filter(function (p) { return p.p >= 0.01 && pmUseful(p) && (p.q === p.ev || p.p >= 0.03); }).slice(0, 5);
    var pmh = pm.length ? '<h4 class="gch4">Ce que parient les marchés de prédiction (Polymarket)</h4><ul class="gcpm">' + pm.map(function (p) { return "<li><span>" + esc(pmLabel(p)) + '</span><b class="num">' + Math.round(p.p * 100) + ' %</b><i style="width:' + Math.max(2, Math.round(p.p * 100)) + '%"></i></li>'; }).join("") + "</ul>" : "";
    /* agenda */
    var cal = geoCalUniq((G.cal || []).concat(G.cal_auto_items || [])).filter(function (c) { return c[1] >= iso(new Date()); }).sort(function (a, b) { return a[0] < b[0] ? -1 : 1; }).slice(0, 5);
    var calh = cal.length ? '<h4 class="gch4">À venir</h4><ul class="gccal">' + cal.map(function (c) { return "<li><time>" + shortD(c[0]) + (c[1] !== c[0] ? " – " + shortD(c[1]) : "") + "</time><span>" + esc(c[2]) + " <small>(" + esc(c[3]) + (/automatique/i.test(c[5] || "") ? ", date à vérifier" : "") + ")</small></span></li>"; }).join("") + "</ul>" : "";
    /* les 10 questions */
    var sug = [dom.R.n + " : " + dom.type, dom.R.canal, Rs.some(function (r) { return r.flows.length; }) ? "oui : " + Rs.filter(function (r) { return r.flows.length; }).map(function (r) { return r.flows.map(function (f) { return f[0] + " " + pct(f[1]).replace(/<[^>]+>/g, ""); }).join(", "); }).join(" ; ") : "non, pas de baisse forte du trafic dans les détroits",
      mk["BZ=F"] ? "Brent " + (mk["BZ=F"].c5 >= 0 ? "+" : "") + mk["BZ=F"].c5 + " % sur 5 séances" + (mk["TTF=F"] ? ", gaz TTF " + (mk["TTF=F"].c5 >= 0 ? "+" : "") + mk["TTF=F"].c5 + " %" : "") : "", "", "", dom.tr > 20 ? "escalade (incidents en hausse)" : dom.tr < -20 ? "désescalade (incidents en baisse)" : "stable", dom.top.map(ctyName).join(", "), rcTxt || "", ""];
    var qs = '<details class="gcq"><summary>Les 10 questions du guide : réponses proposées et vos notes</summary><ol>' + GC_Q.map(function (q, i) { return "<li><b>" + q + "</b>" + (sug[i] ? '<small class="gcsug">Proposition du terminal : ' + esc(sug[i]) + "</small>" : "") + '<textarea data-gcq="' + i + '" rows="2" placeholder="Votre réponse (enregistrée sur cet appareil)">' + esc(gcAns[i] || "") + "</textarea></li>"; }).join("") + "</ol></details>";
    return head + conf + regs + evt + pmh + calh + qs +
      '<p class="hint">Sources : presse mondiale codée par GDELT (incidents et conflits, mis à jour toutes les 25 min), indice GPR Caldara-Iacoviello, trafic des détroits (FMI PortWatch), cours Yahoo Finance, Polymarket, actualités. « Effet habituel » = ce qui se passe le plus souvent, pas une prévision. Les détails techniques (pays, escalades statistiques, carte) sont plus bas.</p>';
  }
  document.addEventListener("input", function (e) { var t = e.target; if (t.dataset && t.dataset.gcq !== undefined) { gcAns[t.dataset.gcq] = t.value; try { localStorage.setItem("mf-geoq", JSON.stringify(gcAns)); } catch (x) { /* stockage indisponible */ } } });
