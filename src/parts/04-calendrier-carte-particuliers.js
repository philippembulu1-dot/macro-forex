  /* ---------- Calendrier économique ---------- */
  var CAL_TYPES = [["", "Tous"], ["CPI|PCE|PPI|Inflation|HICP", "Inflation"], ["Non-Farm|Employment|Unemployment|Claims|Payroll|Jobless|Earnings", "Emploi"], ["GDP", "PIB"],
    ["Rate|FOMC|Monetary|Cash Rate|Press Conference|Minutes|Statement|Speaks", "Banques centrales"], ["PMI|ISM", "PMI"], ["Retail Sales", "Ventes au détail"], ["Confidence|Sentiment", "Confiance"]];
  /* 29 nov. 2026 (demande de l'utilisateur) : calendrier limité aux États-Unis et à la zone euro pour l'instant */
  var CAL_CUR = ["USD", "EUR"], calCur = {};
  CAL_CUR.forEach(function (c) { calCur[c] = true; });
  function calOk(e) { return e.c === "USD" || e.c === "EUR"; }
  function numOf(s) { var m = /-?\d+(\.\d+)?/.exec(String(s || "").replace(",", ".")); return m ? parseFloat(m[0]) : null; }
  function initCal() {
    $("calType").innerHTML = CAL_TYPES.map(function (t, i) { return '<option value="' + i + '">' + t[1] + "</option>"; }).join("");
    $("calCur").innerHTML = CAL_CUR.map(function (c) { return '<label class="chk"><input type="checkbox" data-c="' + c + '"' + (calCur[c] ? " checked" : "") + ">" + c + "</label>"; }).join(" ");
    ["calImp", "calType", "calPast"].forEach(function (id) { $(id).addEventListener("change", renderCal); });
    $("calWk").addEventListener("click", function (e) { var b = e.target.closest("[data-calwk]"); if (!b) return; CAL_WK = +b.getAttribute("data-calwk"); [].forEach.call(this.querySelectorAll("[data-calwk]"), function (x) { x.setAttribute("aria-pressed", String(x === b)); }); renderCal(); });
    $("calQ").addEventListener("input", renderCal);
    $("calCur").addEventListener("change", function (e) { var c = e.target.getAttribute("data-c"); if (c) { calCur[c] = e.target.checked; renderCal(); } });
    /* dessin pro (7 déc. 2026) : barre en deux lignes, tableau et panneau « La semaine » côte à côte (éléments existants déplacés, rien de retiré) */
    var tools = $("calTools"), lab = function (id) { return $(id).closest("label"); };
    if (tools && !$("calSide")) {
      tools.classList.add("calbar");
      var r1 = document.createElement("div"), r2 = document.createElement("div"); r1.className = r2.className = "calbar-r";
      r1.appendChild($("calWk")); r1.insertAdjacentHTML("beforeend", '<span class="calwk-lab num" id="calWkLab"></span><button type="button" class="calbtn2" id="calToday">Aujourd\'hui</button>');
      var lc = document.createElement("span"); lc.className = "chk calcurs"; lc.appendChild(document.createTextNode("Devises ")); lc.appendChild($("calCur"));
      lab("calImp").firstChild.nodeValue = "Impact "; lab("calType").firstChild.nodeValue = "Catégories "; lab("calQ").firstChild.nodeValue = "⌕ "; lab("calQ").classList.add("calq"); $("calQ").placeholder = "Rechercher : CPI, emploi, PMI…";
      [lc, lab("calImp"), lab("calType"), lab("calQ")].forEach(function (x) { r2.appendChild(x); });
      tools.insertBefore(r2, tools.firstChild); tools.insertBefore(r1, r2);
      var tw = $("calTbl").parentNode, g = document.createElement("div"), m = document.createElement("div"); g.className = "calgrid"; m.className = "calmain";
      tools.parentNode.insertBefore(g, tools); m.appendChild(tools); m.appendChild(tw); g.appendChild(m); g.insertAdjacentHTML("beforeend", '<aside class="calside" id="calSide" aria-label="Résumé de la semaine"></aside>');
      $("calToday").addEventListener("click", function () { CAL_WK = 0; [].forEach.call(document.querySelectorAll("#calWk [data-calwk]"), function (x) { x.setAttribute("aria-pressed", String(x.getAttribute("data-calwk") === "0")); }); renderCal(); var r = $("calD-" + calDk(new Date())); if (r) r.scrollIntoView({ block: "start", behavior: CALM ? "auto" : "smooth" }); });
    }
    if ($("calTV")) $("calTV").addEventListener("click", function () {
      tvEmbed($("calTVBox"), "embed-widget-events.js", { colorTheme: "dark", isTransparent: true, width: "100%", height: 520, locale: "fr", importanceFilter: "0,1", countryFilter: "us,eu" }, "Calendrier TradingView");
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
  /* ---------- Calendrier, dessin pro (7 déc. 2026) : jour en bandeau, drapeau, point d'impact, panneau « La semaine » ---------- */
  function calDk(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  /*clair:non*/
  function calFlag(c) {
    if (c === "USD") { var st = ""; for (var i = 0; i < 7; i++) st += '<rect y="' + (i * 12 / 6.5).toFixed(2) + '" width="18" height="' + (12 / 13).toFixed(2) + '" fill="#b22234"/>'; return '<svg class="calflag" viewBox="0 0 18 12" aria-hidden="true"><rect width="18" height="12" fill="#fff"/>' + st + '<rect width="7.6" height="6.5" fill="#3c3b6e"/></svg>'; }
    if (c === "EUR") { var d = ""; for (var k = 0; k < 12; k++) { var an = k * Math.PI / 6; d += '<circle cx="' + (9 + 3.6 * Math.cos(an)).toFixed(2) + '" cy="' + (6 + 3.6 * Math.sin(an)).toFixed(2) + '" r=".55" fill="#ffcc00"/>'; } return '<svg class="calflag" viewBox="0 0 18 12" aria-hidden="true"><rect width="18" height="12" fill="#003399"/>' + d + "</svg>"; }
    /* 19 déc. 2026 : drapeaux simplifiés des 6 autres devises (avant : carré gris) */
    var sv = function (x) { return '<svg class="calflag" viewBox="0 0 18 12" aria-hidden="true">' + x + "</svg>"; };
    var uj = function (w, h) { return '<rect width="' + w + '" height="' + h + '" fill="#012169"/><path d="M0 0L' + w + " " + h + "M" + w + ' 0L0 ' + h + '" stroke="#fff" stroke-width="' + (h / 5).toFixed(2) + '"/><path d="M0 0L' + w + " " + h + "M" + w + ' 0L0 ' + h + '" stroke="#c8102e" stroke-width="' + (h / 12).toFixed(2) + '"/><path d="M' + w / 2 + " 0V" + h + "M0 " + h / 2 + "H" + w + '" stroke="#fff" stroke-width="' + (h / 3).toFixed(2) + '"/><path d="M' + w / 2 + " 0V" + h + "M0 " + h / 2 + "H" + w + '" stroke="#c8102e" stroke-width="' + (h / 5).toFixed(2) + '"/>'; };
    if (c === "GBP") return sv(uj(18, 12));
    if (c === "JPY") return sv('<rect width="18" height="12" fill="#fff"/><circle cx="9" cy="6" r="3.6" fill="#bc002d"/>');
    if (c === "CHF") return sv('<rect width="18" height="12" fill="#d52b1e"/><path d="M9 2.6V9.4M5.6 6H12.4" stroke="#fff" stroke-width="2.2"/>');
    if (c === "CAD") return sv('<rect width="18" height="12" fill="#fff"/><rect width="4.5" height="12" fill="#d52b1e"/><rect x="13.5" width="4.5" height="12" fill="#d52b1e"/><path d="M9 2.4l1 2 1.6-.6-.6 2.2 1.4.4-2 1.2.3 1.4H9.4V10h-.8V9.0H7.3l.3-1.4-2-1.2 1.4-.4-.6-2.2 1.6.6z" fill="#d52b1e"/>');
    if (c === "AUD" || c === "NZD") { var st2 = c === "AUD" ? [[13.5, 3, .9], [15.6, 5.6, .7], [13.5, 9.2, .9], [11.6, 6, .7], [4.5, 9.3, 1.1]] : [[13.5, 2.8, .8], [15.4, 5.4, .8], [11.7, 5.8, .7], [13.5, 9.3, .9]];
      return sv('<rect width="18" height="12" fill="#012169"/><g>' + uj(9, 6).replace('<rect width="9" height="6" fill="#012169"/>', "") + "</g>" + st2.map(function (q) { return '<circle cx="' + q[0] + '" cy="' + q[1] + '" r="' + q[2] + '" fill="' + (c === "AUD" ? "#fff" : "#c8102e") + '"' + (c === "NZD" ? ' stroke="#fff" stroke-width=".35"' : "") + "/>"; }).join("")); }
    if (c === "CNY") return sv('<rect width="18" height="12" fill="#de2910"/><circle cx="3.6" cy="3.2" r="1.6" fill="#ffde00"/>');
    return '<span class="calflag calflag-x"></span>';
  }
  /*clair:oui*/
  /* jours fériés et séances courtes aux États-Unis : les 6 prochains (calcul des règles officielles de la Bourse de New York) */
  function calHolList(now) {
    var y = new Date(now).getFullYear(), t0 = calDk(new Date(now));
    var L = holidays(y).concat(holidays(y + 1)).filter(function (h) { return h.c === "USD" && h.d >= t0; }).slice(0, 6);
    if (!L.length) return "";
    return '<div class="calwk-h">Jours fériés aux États-Unis</div><div class="calhols">' + L.map(function (h) {
      var d = new Date(h.d + "T12:00:00"), n = Math.round((Date.parse(h.d + "T00:00:00") - Date.parse(t0 + "T00:00:00")) / 864e5);
      return '<div class="calhol2' + (h.half ? " half" : "") + '" title="' + esc(h.w) + '">' + calFlag("USD") + '<span><b>' + esc(h.t) + "</b><small>" + (h.half ? "Séance courte · fermeture à 13 h (New York)" : "Bourse fermée" + (function (r) { return r ? " · " + esc(r) : ""; })(h.w.replace(/^Bourse de New York( et marché obligataire)? fermée?s?[ ,;]*/, ""))) + '</small></span><time class="num">' + d.toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" }) + "<small>" + (n === 0 ? "aujourd'hui" : n === 1 ? "demain" : "dans " + n + " j") + "</small></time></div>";
    }).join("") + "</div>";
  }
  function calSide(c, wStart, now) {
    var box = $("calSide"); if (!box) return;
    var off = false; try { off = localStorage.getItem("mf-calside") === "0"; } catch (x) { /* facultatif */ }
    box.classList.toggle("off", off); if (box.parentNode) box.parentNode.classList.toggle("calside-off", off);
    if (off) { box.innerHTML = '<button type="button" class="calwk-open" data-calside="1" aria-expanded="false" title="Ouvrir le panneau « La semaine »"><span>‹</span><b>La semaine</b></button>'; return; }
    var IW = { High: 3, Medium: 2, Low: 1 }, days = [];
    for (var i = 0; i < 5; i++) { var d = new Date(wStart); d.setDate(d.getDate() + i); days.push({ t: d, k: calDk(d), L: [] }); }
    var ev = c.events.filter(function (e) { var t = Date.parse(e.d); return t >= wStart && t < wStart + 7 * 864e5 && calCur[e.c] && !/holiday/i.test(e.t); });
    ev.forEach(function (e) { var k = calDk(new Date(e.d)); days.forEach(function (D) { if (D.k === k) D.L.push(e); }); });
    var nh = ev.filter(function (e) { return calImpOf(e) === "High"; }).length, tk = calDk(new Date());
    var nx = ev.filter(function (e) { return calImpOf(e) === "High" && Date.parse(e.d) > now; }).sort(function (x, y) { return Date.parse(x.d) - Date.parse(y.d); })[0];
    var top = function (D) { return D.L.slice().sort(function (x, y) { return (IW[calImpOf(y)] || 0) * 10 + (y.c === "USD") - (IW[calImpOf(x)] || 0) * 10 - (x.c === "USD") || Date.parse(x.d) - Date.parse(y.d); })[0]; };
    var dw = function (D) { return D.t.toLocaleDateString("fr-FR", { weekday: "short" }).replace(".", ""); }, HD = {};
    holidays(days[0].t.getFullYear()).concat(days[0].t.getFullYear() !== days[4].t.getFullYear() ? holidays(days[4].t.getFullYear()) : []).forEach(function (h) { if (calCur[h.c] && (!HD[h.d] || h.c === "USD")) HD[h.d] = h; });
    box.innerHTML = '<div class="calwk-hd"><h3>La semaine</h3><span class="sub num">' + days[0].t.getDate() + "–" + days[4].t.toLocaleDateString("fr-FR", { day: "numeric", month: "short" }) + '</span><button type="button" class="calwk-tg" data-calside="0" aria-expanded="true" title="Fermer le panneau" aria-label="Fermer le panneau « La semaine »">›</button></div>' +
      '<div class="calwk-days">' + days.map(function (D) {
        var n = D.L.filter(function (e) { return calImpOf(e) === "High"; }).length, L = D.L.slice().sort(function (x, y) { return (IW[calImpOf(y)] || 0) - (IW[calImpOf(x)] || 0); }).slice(0, 30);
        return '<button type="button" class="calwk-d' + (D.k === tk ? " today" : D.k < tk ? " past" : "") + '" data-calgo="' + D.k + '" title="' + D.L.length + " annonce(s), dont " + n + ' à fort impact"><small>' + dw(D) + '</small><b class="num">' + D.t.getDate() + '</b><strong class="num">' + n + "</strong>" + (HD[D.k] ? '<em class="calwk-fe" title="' + esc(HD[D.k].t) + '">' + (HD[D.k].half ? "courte" : "férié") + "</em>" : "") + '<span class="calwk-dots">' + L.map(function (e) { return '<i class="' + calImpOf(e) + '"></i>'; }).join("") + "</span></button>";
      }).join("") + "</div>" +
      (nx ? '<div class="calwk-nx"><small>Prochaine annonce forte</small><div>' + calFlag(nx.c) + " <b>" + esc(frEvent(nx.t).t) + '</b></div><b class="num" data-cd="' + Date.parse(nx.d) + '">' + cd(Date.parse(nx.d) - now) + '</b> <small class="num">' + new Date(nx.d).toLocaleString("fr-FR", { weekday: "short", hour: "2-digit", minute: "2-digit" }) + "</small></div>" : "") +
      '<div class="calwk-h">Annonce principale du jour</div>' + days.map(function (D) {
        var e = top(D); if (!e) return '<div class="calwk-top off"><span>' + dw(D) + "</span><span></span><em>rien de prévu</em><time></time></div>";
        return '<div class="calwk-top' + (D.k < tk ? " past" : "") + '" data-calgo="' + D.k + '"><span>' + dw(D) + "</span><span>" + calFlag(e.c) + ' <b>' + esc(e.c) + '</b></span><em title="' + esc(frEvent(e.t).t) + '">' + esc(frEvent(e.t).t) + '</em><time class="num">' + new Date(e.d).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) + "</time></div>";
      }).join("") +
      calHolList(now) +
      '<p class="calwk-f"><b class="num">' + nh + "</b> annonce" + (nh > 1 ? "s" : "") + " à fort impact sur la semaine (" + CAL_CUR.filter(function (x) { return calCur[x]; }).join(", ") + ").</p>";
  }
  document.addEventListener("click", function (ev) {
    var t = ev.target.closest && ev.target.closest("[data-calside]"); if (!t) return;
    try { localStorage.setItem("mf-calside", t.getAttribute("data-calside")); } catch (x) { /* facultatif */ }
    renderCal();
  });
  document.addEventListener("click", function (ev) {
    var b = ev.target.closest && ev.target.closest("[data-calgo]"); if (!b) return;
    var r = $("calD-" + b.getAttribute("data-calgo")); if (r && r.scrollIntoView) r.scrollIntoView({ block: "start", behavior: CALM ? "auto" : "smooth" });
  });
  function renderCal() {
    var c = CAL(), tb = $("calTbl"); if (!tb) return;
    if (!c || !c.events || !c.events.length) { tb.innerHTML = '<tbody><tr><td>Pas de calendrier du robot pour l\'instant.</td></tr></tbody>'; $("calMeta").textContent = "robot : en attente"; $("calSurp").innerHTML = ""; return; }
    var imp = $("calImp").value, ty = CAL_TYPES[+$("calType").value][0], rx = ty ? new RegExp(ty, "i") : null, q = $("calQ").value.trim().toLowerCase(), now = Date.now();
    var d0 = new Date(); d0.setHours(0, 0, 0, 0); d0.setDate(d0.getDate() - ((d0.getDay() + 6) % 7) + 7 * CAL_WK); var wStart = d0.getTime(), wEnd = wStart + 7 * 864e5;
    c.events.forEach(function (e) { if (!e.a) { var o = officialActual(e); if (o) { e.a = o; e.ao = true; } } });
    /* chiffre publié lu sur Econoday (relevé du robot ou lecture en direct juste après l'annonce) quand Forex Factory ne l'a pas encore */
    ecoApply();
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
    }).filter(function (e) { return !/holiday/i.test(e.t); });
    [new Date(wStart).getUTCFullYear(), new Date(wEnd).getUTCFullYear()].filter(function (y, i, a) { return a.indexOf(y) === i; }).forEach(function (y) {
      holidays(y).forEach(function (h) { var t = Date.parse(h.d + "T06:00:00Z"); if (t >= wStart - 864e5 && t < wEnd && calCur[h.c] && new Date(t).getDay() !== 0 && new Date(t).getDay() !== 6 && Date.parse(h.d + "T12:00:00Z") >= wStart) rows.push({ c: h.c, t: h.t, d: h.d + "T06:00:00Z", i: "Holiday", hol: h }); });
    });
    rows.sort(function (x, y) { return Date.parse(x.d) - Date.parse(y.d); });
    var dec = function (s) { return esc(String(s === null || s === undefined ? "" : s).replace(/(\d)\.(\d)/g, "$1,$2")); };
    var IMPL = { High: "Impact fort", Medium: "Impact moyen", Low: "Impact faible", Holiday: "Jour férié" };
    var byDay = [], cur = null;
    rows.forEach(function (e) { var t = new Date(e.d), dk = t.toDateString(); if (!cur || cur.k !== dk) { cur = { k: dk, t: t, L: [] }; byDay.push(cur); } cur.L.push(e); });
    var nextIdx = rows.findIndex ? rows.findIndex(function (e) { return !e.hol && Date.parse(e.d) >= now; }) : -1, nextEv = nextIdx >= 0 ? rows[nextIdx] : null;
    var band = function (e) { var m = ecoFor(e), r = m && m.row; if (!r || !r.lo) return '<td class="r num c-hi"></td><td class="r num c-lo"></td>'; var av = ecoVal(r.a) !== null ? ecoVal(r.a) : ecoVal(e.a), lo = ecoVal(r.lo), hi = ecoVal(r.hi); return '<td class="r num c-hi' + (av !== null && av > hi ? " hit up" : "") + '" title="Prévision la plus haute des économistes (Econoday) : au-dessus = surprise à la hausse">' + dec(r.hi) + '</td><td class="r num c-lo' + (av !== null && av < lo ? " hit down" : "") + '" title="Prévision la plus basse des économistes (Econoday) : en dessous = surprise à la baisse">' + dec(r.lo) + "</td>"; };
    var body = byDay.map(function (D) {
      var today = D.t.toDateString() === new Date().toDateString(), real = D.L.filter(function (e) { return !e.hol; }), nh = real.filter(function (e) { return calImpOf(e) === "High"; }).length;
      var dl = D.t.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }), lastTime = "";
      return '<tr class="calhd' + (today ? " today" : "") + '" id="calD-' + calDk(D.t) + '"><td colspan="9"><b>' + dl.charAt(0).toUpperCase() + dl.slice(1) + "</b>" + (today ? "<em>aujourd'hui</em>" : "") + '<small class="num">' + real.length + " annonce" + (real.length > 1 ? "s" : "") + " · " + nh + " forte" + (nh > 1 ? "s" : "") + "</small></td></tr>" + D.L.map(function (e) {
        if (e.hol) { lastTime = ""; return '<tr class="calrow calhol"><td class="num caltime">Journée</td><td class="calcur">' + calFlag(e.c) + "<b>" + esc(e.c) + '</b></td><td class="c"><span class="calimp Holiday" title="Jour férié"></span></td><td class="calev" colspan="5"><b>' + (e.hol.half ? "Séance courte : " : "Jour férié : ") + esc(e.hol.t) + "</b> <small>" + esc(e.hol.w) + " · liquidité faible, mouvements parfois brusques</small></td></tr>"; }
        var t = new Date(e.d), hh = t.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }), allDay = /holiday|bank holiday|election/i.test(e.t) || (e.i === "Holiday");
        var tm = allDay ? "Journée" : hh; var showT = tm !== lastTime; lastTime = tm;
        var a = numOf(e.a), f = numOf(e.f), pv = numOf(e.p), g = a !== null && f !== null ? calGood(e, a, f) : 0;
        var rev = "", pa = numOf(e._prevA);
        if (pa !== null && pv !== null && Math.abs(pa - pv) > 1e-9) { var gr = calGood(e, pv, pa); rev = ' <span class="calrev ' + (gr > 0 ? "up" : gr < 0 ? "down" : "") + '" title="Révisé : publié à ' + dec(e._prevA) + ", corrigé à " + dec(e.p) + '">◂</span>'; }
        var isNext = nextEv === e, past = t.getTime() < now, ie = calImpOf(e), ix = c.events.indexOf(e), il = IMPL[ie] || "Impact faible";
        return '<tr data-det="ev:' + ix + '" class="calrow i-' + esc(ie) + (past ? " past" : "") + (isNext ? " calnext" : "") + '">' +
          '<td class="num caltime">' + (showT ? (isNext ? '<span class="calnx">Prochain</span>' : "") + tm : "") + "</td>" +
          '<td class="calcur">' + calFlag(e.c) + "<b>" + esc(e.c) + "</b></td>" +
          '<td class="c"><span class="calimp ' + esc(ie) + '" title="' + il + '" aria-label="' + il + '"></span></td>' +
          '<td class="calev" title="' + esc(e.t) + '">' + esc(frEvent(e.t).t) + (kxFor(e) ? ' <span class="pill kxpill" title="Attentes du marché disponibles (Kalshi) : ouvrez la fiche">marché</span>' : "") + (bcFor(e).length ? ' <span class="pill bcpill" title="Prévisions de banques citées dans la presse : ouvrez la fiche">banques</span>' : "") + '<span class="calmob">' + (e.a ? 'Publié <b class="' + (g > 0 ? "up" : g < 0 ? "down" : "") + '">' + dec(e.a) + "</b> · " : "") + (e.f ? "Prévu " + dec(e.f) + " · " : "") + (function () { var m = ecoFor(e), r = m && m.row; return r && r.lo ? "Bande " + dec(r.lo) + " à " + dec(r.hi) + " · " : ""; })() + (e.p ? "Préc. " + dec(e.p) + rev : "") + "</span></td>" +
          '<td class="r num calA c-a ' + (g > 0 ? "up" : g < 0 ? "down" : "") + '">' + (e.a ? dec(e.a) + (e.ao ? ' <small title="Chiffre officiel relevé par le robot">off.</small>' : e.ae === "direct" ? ' <small class="caldir" title="Lu en direct sur Econoday quelques secondes après l\'annonce">● direct</small>' : "") : "") + "</td>" +
          '<td class="r num c-f">' + dec(e.f) + "</td>" +
          '<td class="r num c-p">' + dec(e.p) + rev + "</td>" + band(e) +
          '</tr>';
      }).join("");
    }).join("");
    tb.className = "calv2";
    tb.innerHTML = '<thead><tr><th>Heure</th><th>Devise</th><th class="c" title="Impact"></th><th>Événement</th><th class="r c-a">Publié</th><th class="r c-f">Prévu</th><th class="r c-p">Précédent</th><th class="r c-hi" title="Prévision la plus haute des économistes">Haut</th><th class="r c-lo" title="Prévision la plus basse des économistes">Bas</th></tr></thead><tbody>' +
      (body || '<tr><td colspan="9" class="calnone">Aucun événement cette semaine avec ces filtres.</td></tr>') + "</tbody>";
    var we = new Date(wStart); we.setDate(we.getDate() + 4);
    if ($("calWkLab")) $("calWkLab").textContent = "Semaine du " + new Date(wStart).getDate() + (new Date(wStart).getMonth() !== we.getMonth() ? " " + new Date(wStart).toLocaleDateString("fr-FR", { month: "short" }) : "") + " au " + we.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
    calSide(c, wStart, now);
    try { bcPanel(); } catch (x) { /* bloc facultatif */ }
    var fa = ageDays(c.fetched.slice(0, 10)), st = fa <= 1 ? "ok" : fa <= 8 ? "old" : "ko";
    $("calMeta").innerHTML = "relevé " + shortD(c.fetched.slice(0, 10)) + " " + badge(st);
    renderSurprise(c.events);
  }
  /* 19 déc. 2026 : bloc « Ce que prévoient les banques » sous le calendrier (avant-premières des 10 derniers jours) */
  function bcPanel() {
    var host = $("calendrier"); if (!host) return;
    var box = $("bcPanel"); if (!box) { box = document.createElement("div"); box.id = "bcPanel"; box.className = "bcpanel"; host.appendChild(box); }
    var lim = Date.now() - 10 * 864e5, L = ((AUTO && AUTO.bankcalls) || []).filter(function (x) { return x.rows && x.rows.length && Date.parse(x.ts || ((x.d || "") + "T12:00Z")) >= lim; });
    box.innerHTML = '<h3 class="bgrp">Ce que prévoient les banques</h3><p class="hint" style="max-width:none">Avant chaque grand chiffre, investingLive publie une avant-première qui cite les banques. Le robot relève ces phrases <b>mot pour mot</b> (banque, chiffre, lien) ; touchez un événement marqué <span class="pill bcpill">banques</span> pour les voir dans sa fiche.</p>' +
      (L.length ? L.slice(0, 6).map(bcBox).join("") : '<p class="hint">Aucune avant-première avec des banques citées ces 10 derniers jours.</p>');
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
  /* renderCorr et renderVol (tableaux BCE de corrélation et de volatilité) retirés le 30 nov. 2026 : remplacés par la branche Corrélations (#cxr) */


  /* ---------- Carte du monde ---------- */
  var WMAP = null, mapSel = "", EZ = ["AUT", "BEL", "BGR", "HRV", "CYP", "EST", "FIN", "FRA", "DEU", "GRC", "IRL", "ITA", "LVA", "LTU", "LUX", "MLT", "NLD", "PRT", "SVK", "SVN", "ESP"];
  var MAJ = { USA: "USD", GBR: "GBP", JPN: "JPY", CHE: "CHF", AUS: "AUD", CAN: "CAD", NZL: "NZD" };
  var MAPIND = [["ship", "Trafic maritime (détroits, pétroliers)", ""], ["inf", "Inflation (dernière année)", " %"], ["gdp", "Croissance du PIB", " %"], ["unemp", "Chômage", " %"], ["ca", "Compte courant (% PIB)", " %"], ["lend", "Taux prêteur bancaire", " %"], ["res", "Réserves des banques centrales", " Md $"], ["resg", "Part de l'or dans les réserves", " %"], ["geo", "Géopolitique : tension par pays (24 h)", ""], ["gpr", "Risque géopolitique GPR (44 pays, mensuel)", ""]];
  function loadMap() {
    var urls = ["data/world-map.json"].concat(AUTO_URLS.slice(1, -1).map(function (u) { return u.replace("macro.json", "world-map.json"); })), /* 21 déc. 2026 : fichier du site d'abord (il n'est pas sur la branche data) */ p = Promise.reject(new Error("start"));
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
  var geoPt = -1, geoLay = { hot: false, quake: false, ship: true };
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
      '<div class="geolay"><label><input type="checkbox" data-lay="ship"' + (geoLay.ship ? " checked" : "") + '> <b style="color:#5fb4ff">◇</b> détroits en baisse</label></div>';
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
  function renderGeo() { /* ancienne page Géopolitique retirée le 30 nov. 2026 (remplacée par #geox) */ }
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
  function renderGeo2() { /* réduit au 30 nov. 2026 : seule la carte « Géopolitique » de la page Marchés reste */
    var G = geoData(); if (!$("mtGeo")) return;
    var al = geoAlerts(G).filter(function (a) { return a[0] !== "adv"; });
    var alHtml = al.length ? al.map(function (a) { var txt = a[2]; if (a[0] === "esc" || a[0] === "adv") txt = txt.replace(a[1], ctyName(a[1])); return '<div class="galert ' + a[0] + '">⚠ ' + esc(txt) + "</div>"; }).join("") : '<div class="galert ok">Aucune alerte géopolitique ce matin.</div>';
    if ($("mtGeo")) $("mtGeo").innerHTML = '<h3>Géopolitique</h3>' + (G.note ? '<div class="m">Note proposée du pilier Risque : <b class="' + (G.note.v > 0 ? "up" : G.note.v < 0 ? "down" : "") + '">' + (G.note.v > 0 ? "+" : G.note.v < 0 ? "−" : "") + Math.abs(G.note.v) + "</b>" + (G.react && G.react.d1 ? " · réaction d'hier : <b>" + esc(G.react.d1.code || "mixte") + "</b> (" + esc(G.react.d1.lecture) + ")" : "") + ' · <a href="#/geo">ouvrir la page Géopolitique</a></div>' : "") + alHtml;
  }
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
    var pm = (G.pm || []).filter(function (p) { return (p.p >= 0.03 || p.q === p.ev) && pmUseful(p) && kwHit(p.ev + " " + p.q, kw); }).slice(0, 4);
    h += popSec("Marchés de prédiction", pm.length ? '<ul class="geo-news">' + pm.map(function (p) { return '<li><a href="https://polymarket.com/event/' + esc(p.slug) + '" target="_blank" rel="noopener">' + esc(pmLabel(p)) + "</a> <b>" + Math.round(p.p * 100) + " %</b>" + (p.dp ? " <small>(" + sgnP(p.dp * 100, 0) + " pts)</small>" : "") + "</li>"; }).join("") + "</ul>" : "");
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
      var cc2 = { USD: "US", EUR: "EZ", GBP: "GB", JPY: "JP", CHF: "CH", AUD: "AU", CAD: "CA", NZD: "NZ" }[m.c], co = AUTO && AUTO.core && AUTO.core[cc2], ia2 = indAuto("core", m.c); /* même chiffre que le tableau des taux */
      if (ia2) co = { v: ia2.v }; else if (co && !(ageDays(co.asof) < 150)) co = null;
      if (co) { if (co.v > 2.6) { sc++; why.push("inflation sous-jacente " + fmt(co.v, 1) + " % (au-dessus de la cible)"); } else if (co.v < 1.6) { sc--; why.push("inflation sous-jacente " + fmt(co.v, 1) + " % (sous la cible)"); } else why.push("inflation sous-jacente " + fmt(co.v, 1) + " % (proche de la cible)"); }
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
  function renderRetail() { if (curBr === "dmx") pqRender(); }
  function renderSent() { renderRetail(); }
  /* ---------- Particuliers (réécrit le 30 nov. 2026) : ce que font les traders particuliers, lu à contre-courant ---------- */
  var PQ = { tab: "vue", a: "XAUUSD", all: 0 };
  try { PQ.tab = localStorage.getItem("mf-pq-tab") || "vue"; PQ.a = localStorage.getItem("mf-pq-a") || "XAUUSD";
    if (!localStorage.getItem("mf-pqt-vu")) { PQ.tab = "tableau"; localStorage.setItem("mf-pqt-vu", "1"); localStorage.setItem("mf-pq-tab", "tableau"); }
    if (!localStorage.getItem("mf-pqb-vu")) { PQ.tab = "board"; localStorage.setItem("mf-pqb-vu", "1"); localStorage.setItem("mf-pq-tab", "board"); } } catch (x) { /* facultatif */ }   // 19 déc. 2026 : cartes façon Trade Sider montrées une première fois   // 13 déc. 2026 : nouvelle vue « Tableau » montrée une première fois
  var PQ_ORDER = ["XAUUSD", "EURUSD", "GBPUSD", "USDJPY", "USDCHF", "AUDUSD", "USDCAD", "NZDUSD", "XAGUSD", "EURJPY", "GBPJPY", "AUDJPY", "EURGBP"];
  /* paire Myfxbook → clé des clôtures quotidiennes du robot (corrSeries calcule les paires croisées) */
  var PQ_PX = { XAUUSD: "gold", XAGUSD: "silver", EURUSD: "eur", GBPUSD: "gbp", USDJPY: "jpy", USDCHF: "chf", AUDUSD: "aud", USDCAD: "cad", NZDUSD: "nzd", EURJPY: "eurjpy", GBPJPY: "gbpjpy", AUDJPY: "audjpy", EURGBP: "eurgbp", EURCHF: "eurchf", GBPCHF: "gbpchf", AUDNZD: "audnzd", EURAUD: "euraud", NZDJPY: "nzdjpy", CADJPY: "cadjpy", CHFJPY: "chfjpy", EURCAD: "eurcad" };
  function pqName(k) { return k.slice(0, 3) + "/" + k.slice(3); }
  /* paires de devises majeures et métaux, avec assez de positions pour que le pourcentage ait un sens */
  var PQ_CCY = /^(EUR|USD|GBP|JPY|CHF|AUD|CAD|NZD|XAU|XAG)(EUR|USD|GBP|JPY|CHF|AUD|CAD|NZD)$/;
  function pqMain(k, x) { return PQ_CCY.test(k) && ((x.lpos || 0) + (x.spos || 0)) >= 300; }
  function pqR() { return (AUTO && AUTO.retail) || null; }
  function pqRead(x) {
    if (!x) return { t: "–", c: "#8d877a", s: 0 };
    if (x.long >= 75) return { t: "foule très acheteuse : biais contraire baissier", c: "#ff5c4f", s: -2 };
    if (x.short >= 75) return { t: "foule très vendeuse : biais contraire haussier", c: "#3ddc97", s: 2 };
    if (x.long >= 65) return { t: "foule plutôt acheteuse", c: "#f29a90", s: -1 };
    if (x.short >= 65) return { t: "foule plutôt vendeuse", c: "#8fd9b6", s: 1 };
    return { t: "équilibré : pas de signal", c: "#8d877a", s: 0 };
  }
  var PQ_PS = null;
  function pqPx(k) { if (!PQ_PS || PQ_PS.k !== (AUTO && AUTO.generated)) PQ_PS = { k: AUTO && AUTO.generated, S: typeof corrSeries === "function" ? corrSeries() : {} }; var m = PQ_PS.S[PQ_PX[k]]; if (!m) return null; var ds = Object.keys(m).sort(); return ds.length ? { d: ds[ds.length - 1], v: m[ds[ds.length - 1]], pts: ds.map(function (d) { return [d, m[d]]; }) } : null; }
  function pqDec(k, v) { return /XAU|XAG/.test(k) ? 2 : /JPY/.test(k) ? 3 : 5; }
  /* gain ou perte moyen (en %) des acheteurs et des vendeurs au dernier cours connu */
  function pqPL(k, x) { var p = pqPx(k); if (!p || !x.alp || !x.asp) return null; return { px: p, l: (p.v / x.alp - 1) * 100, s: (x.asp / p.v - 1) * 100 }; }
  /* évolution de la part d'acheteurs (historique horaire relevé par le robot) */
  function pqChg(k, hours) { var r = pqR(), H = r && r.h && r.h[k]; if (!H || H.length < 2) return null; var last = H[H.length - 1], lim = new Date(Date.parse(last[0] + ":00Z") - hours * 36e5).toISOString().slice(0, 13), ref = null;
    for (var i = H.length - 1; i >= 0; i--) if (H[i][0] <= lim) { ref = H[i]; break; } return ref ? last[1] - ref[1] : null; }
  function pqCh(v) { return v === null || v === undefined ? '<span class="muted">–</span>' : '<span class="num ' + (v > 0 ? "up" : v < 0 ? "down" : "") + '">' + (v > 0 ? "+" : v < 0 ? "−" : "") + fmt(Math.abs(v), 0) + " pt</span>"; }
  function pqBar(x) { return '<div class="rbar" title="' + x.long + " % acheteurs, " + x.short + ' % vendeurs"><i class="l" style="width:' + x.long + '%">' + Math.round(x.long) + ' %</i><i class="s" style="width:' + x.short + '%">' + Math.round(x.short) + " %</i></div>"; }
  function pqRender() {
    var box = $("pqx"); if (!box) return;
    if (PQ_LIVE.j && AUTO && AUTO.retail && !AUTO.retail.live) pqApply(PQ_LIVE.j); /* le rechargement du fichier du robot ne doit pas effacer le direct */
    var r = pqR(), s = typeof srcOf === "function" ? srcOf("myfxbook") : null;
    if (!r || !r.s) { box.innerHTML = '<section class="gxsec"><p class="hint">Sentiment des particuliers en attente du robot (Myfxbook).</p></section>'; return; }
    var a = r.asof ? r.asof.slice(0, 10) : null, tabs = [["board", "Sentiment"], ["tableau", "Tableau"], ["vue", "Vue d'ensemble"], ["paire", "Par paire"], ["comprendre", "Comprendre"]];
    var head = '<div class="gxhead"><div class="seg gxtabs" role="group" aria-label="Vue">' + tabs.map(function (t) { return '<button type="button" data-pqtab="' + t[0] + '" aria-pressed="' + (PQ.tab === t[0]) + '">' + t[1] + "</button>"; }).join("") + '</div><div class="gxfresh"><span>Relevé : <b>' + (r.asof ? gxWhen(Date.parse(r.asof.replace("Z", ":00Z"))) : "–") + "</b> " + badge(s && !s.ok ? "old" : a ? fresh(a, "daily") : "old") + ' <small>' + (r.live ? "en direct : Myfxbook via le relais, mis à jour chaque minute" : "Myfxbook, relevé du robot (toutes les 15 min)" + (PQ_LIVE.err ? " ; direct indisponible : " + esc(PQ_LIVE.err) : "")) + '</small></span>' + (s && !s.ok ? '<span class="down">Dernier relevé en échec : derniers chiffres valides affichés.</span>' : "") + "</div></div>" +
      '<p class="cxclair"><b>En clair :</b> on regarde ce que font les traders particuliers (des comptes réels reliés à Myfxbook). Ils perdent de l\'argent en majorité et ont tendance à acheter quand le prix baisse et à vendre quand il monte. On les lit donc <b>à l\'envers</b> : quand plus de 75 % sont acheteurs, c\'est plutôt un signe de baisse à venir, et inversement.</p>';
    var T = PQ.tab, body = T === "board" ? pbBoard() : T === "tableau" ? pqtTab() : T === "paire" ? pqTabPair() : T === "comprendre" ? pqTabLearn() : pqTabAll();
    if (T !== "tableau" && T !== "comprendre" && T !== "board") body = aipSec("particuliers", pqtKey(pqR().s).k) + body;   /* 13 déc. 2026 : analyse IA en haut de chaque onglet */
    box.innerHTML = head + body + '<p class="gxfoot">Source : Myfxbook Community Outlook (comptes de particuliers reliés au site), relevé par le robot. Prix de référence : dernière clôture quotidienne relevée par le robot (Yahoo ; l\'or et l\'argent via le contrat à terme, proche du comptant). Ce n\'est pas un conseil d\'investissement.</p>';
    if (T !== "board") setTimeout(T === "tableau" ? pqtDraw : pqCharts, 60);
  }
  /* verdict en une phrase pour un débutant */
  function pqVerdict(k, x) {
    var rd = pqRead(x), pl = pqPL(k, x), side = x.long >= 50 ? "achètent" : "vendent", pc = Math.round(Math.max(x.long, x.short)), v;
    if (rd.s <= -2) v = { p: "signal : plutôt baisse", c: "#ff5c4f", s: pc + " % des petits traders achètent. La foule se trompe souvent quand elle est presque toute du même côté : la baisse est plus probable que la hausse." };
    else if (rd.s >= 2) v = { p: "signal : plutôt hausse", c: "#3ddc97", s: pc + " % des petits traders vendent. La foule se trompe souvent quand elle est presque toute du même côté : la hausse est plus probable que la baisse." };
    else if (rd.s === -1) v = { p: "léger penchant baisse", c: "#f29a90", s: pc + " % des petits traders achètent : un indice, pas encore un signal (il faut 75 %)." };
    else if (rd.s === 1) v = { p: "léger penchant hausse", c: "#8fd9b6", s: pc + " % des petits traders vendent : un indice, pas encore un signal (il faut 75 %)." };
    else v = { p: "pas de signal", c: "#8d877a", s: "Les petits traders sont partagés (" + Math.round(x.long) + " % achètent, " + Math.round(x.short) + " % vendent) : rien à en tirer." };
    if (pl) { var big = x.long >= 50 ? pl.l : pl.s; v.s += " Ceux qui " + side + " sont en moyenne " + (big >= 0 ? "en gain" : "en perte") + " de " + fmt(Math.abs(big), 1) + " %" + (big < -1 && Math.abs(rd.s) >= 1 ? " : s'ils abandonnent, ils renforceront le mouvement contre eux." : "."); }
    return v;
  }
  /* fonds (COT, hebdomadaire) et petits traders (Myfxbook) sur la même paire */
  var PQ_COT = { XAUUSD: ["XAU", 1], XAGUSD: ["XAG", 1], EURUSD: ["EUR", 1], GBPUSD: ["GBP", 1], USDJPY: ["JPY", -1], USDCHF: ["CHF", -1], AUDUSD: ["AUD", 1], USDCAD: ["CAD", -1], NZDUSD: ["NZD", 1] };
  function pqVsCot(k, x) {
    var m = PQ_COT[k], c = m && AUTO && AUTO.cot && AUTO.cot[m[0]]; if (!c) return null;
    var fUp = c.net * m[1] > 0, cUp = x.long >= 50, strong = Math.abs(x.long - 50) >= 15;
    return { fUp: fUp, cUp: cUp, opp: fUp !== cUp, t: fUp !== cUp ? (strong ? "Fonds et petits traders sont opposés : on suit plutôt les fonds, <b>" + (fUp ? "hausse" : "baisse") + "</b> mieux soutenue." : "Opposés, mais la foule est partagée : signal faible.") : "Fonds et petits traders sont du même côté : pas de signal clair, prudence.", d: c.date };
  }
  /* ---------- Particuliers · vue « Tableau » (13 déc. 2026) : même présentation simple que le COT, en un écran ---------- */
  var PQT_FAM = [["dev", "Devises", ["EURUSD", "GBPUSD", "USDJPY", "USDCHF", "AUDUSD", "USDCAD", "NZDUSD"]], ["crx", "Croisées", ["EURJPY", "GBPJPY", "AUDJPY", "EURGBP"]], ["met", "Or et argent", ["XAUUSD", "XAGUSD"]]];
  var PQT_PER = [[24, "24 h"], [168, "7 jours"], [720, "30 jours"], [1080, "45 jours"]];
  PQ.fam = "met"; PQ.per = 168;
  try { PQ.fam = localStorage.getItem("mf-pqt-fam") || "met"; PQ.per = +localStorage.getItem("mf-pqt-per") || 168; } catch (x) { /* facultatif */ }
  function pqtPerN() { var p = PQT_PER.filter(function (q) { return q[0] === PQ.per; })[0]; return p ? p[1] : "7 jours"; }
  /* heure du relevé (UTC) → date et heure de Kinshasa */
  function pqtLab(t, withH) { var s = new Date(Date.parse(t + ":00Z") + 36e5).toISOString(); return shortD(s.slice(0, 10)).replace(/\.$/, "") + (withH ? " " + s.slice(11, 13) + " h" : ""); }
  function pqtKey(S) {
    var inF = PQT_FAM.filter(function (f) { return f[2].indexOf(PQ.a) >= 0; })[0]; if (inF) PQ.fam = inF[0];
    var fam = PQT_FAM.filter(function (f) { return f[0] === PQ.fam; })[0] || PQT_FAM[2], list = fam[2].filter(function (k) { return S[k]; });
    return { fam: fam, list: list, k: list.indexOf(PQ.a) >= 0 ? PQ.a : list[0] };
  }
  /* relevés horaires du robot sur la période : [heure UTC, % acheteurs, positions acheteuses, positions vendeuses] */
  function pqtRows(k) {
    var H = (pqR().h || {})[k] || []; if (!H.length) return [];
    var lim = new Date(Date.parse(H[H.length - 1][0] + ":00Z") - PQ.per * 36e5).toISOString().slice(0, 13);
    return H.filter(function (p) { return p[0] >= lim; });
  }
  /* barres : heure par heure jusqu'à 7 jours, puis le dernier relevé de chaque jour */
  function pqtBuckets(R) {
    if (PQ.per <= 168) return R.map(function (p) { return { lab: pqtLab(p[0], 1), p: p }; });
    var m = {}, o = []; R.forEach(function (p) { var d = pqtLab(p[0]); if (!(d in m)) o.push(d); m[d] = p; });
    return o.map(function (d) { return { lab: d, p: m[d] }; });
  }
  function pqtSplit(B) {
    if (B.length < 2) return '<p class="hint">Pas encore assez de relevés pour cette période.</p>';
    var W = 600, Hh = 210, n = B.length, bw = W / n, w = Math.max(0.8, bw - (n > 80 ? 0.4 : 1.5)).toFixed(2), y = function (pc) { return (Hh - pc / 100 * Hh).toFixed(1); };
    var bars = B.map(function (b, i) { var hl = b.p[1] / 100 * Hh, x = (i * bw).toFixed(2);
      var ps = b.p.length >= 4 && b.p[2] !== null ? "\n" + b.p[2].toLocaleString("fr-FR") + " positions à l'achat · " + b.p[3].toLocaleString("fr-FR") + " à la vente" : "";
      return '<g><title>' + b.lab + "\n" + Math.round(b.p[1]) + " % acheteurs\n" + Math.round(100 - b.p[1]) + " % vendeurs" + ps + (b.p[1] >= 75 ? "\nfoule très acheteuse : signal plutôt baissier" : b.p[1] <= 25 ? "\nfoule très vendeuse : signal plutôt haussier" : "") + '</title><rect x="' + x + '" y="' + (Hh - hl).toFixed(1) + '" width="' + w + '" height="' + hl.toFixed(1) + '" fill="#3fbf86"/><rect x="' + x + '" y="0" width="' + w + '" height="' + (Hh - hl).toFixed(1) + '" fill="#e5586c" opacity=".85"/></g>'; }).join("");
    var ln = function (pc, o) { return '<line x1="0" x2="' + W + '" y1="' + y(pc) + '" y2="' + y(pc) + '" stroke="#f6f1e6" stroke-dasharray="4 4" opacity="' + o + '"/>'; };
    return '<svg class="cqtsp" viewBox="0 0 ' + W + " " + Hh + '" preserveAspectRatio="none" role="img">' + bars + ln(50, 0.55) + ln(75, 0.3) + ln(25, 0.3) + '</svg><div class="cqtax"><span>' + B[0].lab + "</span><span>traits : 25 · 50 · 75 %</span><span>" + B[n - 1].lab + "</span></div>";
  }
  /* nombre total de positions ouvertes (achats + ventes) */
  function pqtPos(B) {
    var Q = B.filter(function (b) { return b.p.length >= 4 && b.p[2] !== null && b.p[3] !== null; }); if (Q.length < 2) return "";
    var V = Q.map(function (b) { return b.p[2] + b.p[3]; }), mx = Math.max.apply(null, V), mn = Math.min.apply(null, V), lo = mn - (mx - mn) * 0.15, W = 600, Hh = 70, bw = W / Q.length;
    var bars = Q.map(function (b, i) { var h = Math.max(2, (V[i] - lo) / Math.max(1, mx - lo) * Hh); return '<rect x="' + (i * bw).toFixed(2) + '" y="' + (Hh - h).toFixed(1) + '" width="' + Math.max(0.8, bw - (Q.length > 80 ? 0.3 : 1.2)).toFixed(2) + '" height="' + h.toFixed(1) + '" fill="' + (i === Q.length - 1 ? "#f2b01e" : "#5f594d") + '"><title>' + b.lab + "\n" + V[i].toLocaleString("fr-FR") + " positions ouvertes\nachats " + b.p[2].toLocaleString("fr-FR") + " · ventes " + b.p[3].toLocaleString("fr-FR") + (i ? "\ndepuis le relevé précédent " + cqN(V[i] - V[i - 1]) : "") + "</title></rect>"; }).join("");
    return '<svg class="cqtoi" viewBox="0 0 ' + W + " " + Hh + '" preserveAspectRatio="none" role="img">' + bars + '</svg><div class="cqtax"><span>' + Q[0].lab + "</span><span>plus bas " + mn.toLocaleString("fr-FR") + " · plus haut " + mx.toLocaleString("fr-FR") + "</span><span>" + Q[Q.length - 1].lab + "</span></div>";
  }
  /* 0 = la foule la plus vendeuse de la période, 100 = la plus acheteuse */
  function pqtLvl(R) { if (R.length < 2) return null; var V = R.map(function (p) { return p[1]; }), lo = Math.min.apply(null, V), hi = Math.max.apply(null, V); return hi > lo ? Math.round((V[V.length - 1] - lo) / (hi - lo) * 100) : null; }
  function pqtRead(k, x, R) {
    var v = pqVerdict(k, x), z = pqVsCot(k, x), t = [v.s], per = pqtPerN(), lv = pqtLvl(R);
    if (R.length >= 2) { var d = R[R.length - 1][1] - R[0][1];
      t.push("Sur " + per + ", la part d'acheteurs a " + (Math.abs(d) < 1 ? "peu bougé" : (d > 0 ? "augmenté" : "baissé") + " de " + fmt(Math.abs(d), 0) + " point" + (Math.abs(d) >= 2 ? "s" : "")) + (Math.abs(d) >= 5 ? (d > 0 ? " : la foule achète de plus en plus (lu à l'envers : plutôt baissier)." : " : la foule vend de plus en plus (lu à l'envers : plutôt haussier).") : ".")); }
    if (lv !== null && (lv >= 90 || lv <= 10)) t.push("Elle est <b>au plus " + (lv >= 90 ? "haut" : "bas") + " de la période</b>" + (lv >= 90 ? " : rarement autant d'acheteurs depuis " + per + "." : " : rarement aussi peu d'acheteurs depuis " + per + "."));
    if (z) t.push("<b>Et les fonds (COT) ?</b> Ils " + (z.fUp ? "parient sur la hausse" : "parient sur la baisse") + ". " + z.t);
    return '<section class="gxsec cqtread"><h3>Lecture en clair · ' + esc(v.p) + "</h3><p>" + t.join(" ") + '</p><p class="hint">Lecture calculée à partir des comptes de particuliers reliés à Myfxbook, lue à l\'envers (la foule se trompe souvent). Ce n\'est pas un conseil d\'investissement.</p></section>';
  }
  function pqtTab() {
    var r = pqR(), S = r.s, K = pqtKey(S), k = K.k, x = S[k];
    var head = '<div class="cqthd"><div class="seg" role="group" aria-label="Famille">' + PQT_FAM.map(function (f) { return '<button type="button" data-pqtf="' + f[0] + '" aria-pressed="' + (f[0] === K.fam[0]) + '">' + f[1] + "</button>"; }).join("") + "</div>" +
      '<div class="seg" role="group" aria-label="Période">' + PQT_PER.map(function (p) { return '<button type="button" data-pqtp="' + p[0] + '" aria-pressed="' + (PQ.per === p[0]) + '">' + p[1] + "</button>"; }).join("") + "</div></div>" +
      '<div class="seg cqtmk" role="group" aria-label="Paire">' + K.list.map(function (q) { return '<button type="button" data-pqv="' + q + '" aria-pressed="' + (q === k) + '">' + pqName(q) + "</button>"; }).join("") + "</div>";
    if (!x) return head + '<section class="gxsec"><p class="hint">Paire indisponible dans le relevé Myfxbook.</p></section>';
    var R = pqtRows(k), B = pqtBuckets(R), lp = x.lpos || 0, sp = x.spos || 0, pl = pqPL(k, x), dc = pqDec(k), tot = R.length && R[R.length - 1].length >= 4 && R[R.length - 1][2] !== null ? R[R.length - 1][2] + R[R.length - 1][3] : lp + sp;
    var Q = R.filter(function (p) { return p.length >= 4 && p[2] !== null; }), totD = Q.length > 1 ? (Q[Q.length - 1][2] + Q[Q.length - 1][3]) - (Q[0][2] + Q[0][3]) : null;
    var sum = '<h3 class="cqtsec">résumé</h3><div class="cqtg3">' +
      '<section class="gxsec"><h3>prix · ' + pqName(k) + '</h3><p class="hint">Cours de clôture quotidien (' + Math.max(30, Math.round(PQ.per / 24)) + " derniers jours) ; dessous, le nombre de positions ouvertes par les particuliers sur la période.</p><div class=\"uchart\" id=\"pqtPx\"></div>" +
      '<h4>positions ouvertes <span class="num">' + tot.toLocaleString("fr-FR") + '</span> <small class="num ' + (totD >= 0 ? "up" : "down") + '">' + cqN(totD) + "</small></h4>" + pqtPos(B) + "</section>" +
      '<section class="gxsec"><h3>achats et ventes, ' + (PQ.per <= 168 ? "heure par heure" : "jour par jour") + '</h3><p class="hint">Part des particuliers à l\'achat (vert) et à la vente (rouge). Au-delà de 75 % d\'un côté : signal à contre-courant.</p>' + pqtSplit(B) + "</section>" +
      '<section class="gxsec cqtbig"><h3>achats / ventes</h3><p class="hint">Positions ouvertes · relevé ' + (r.asof ? gxWhen(Date.parse(r.asof.replace("Z", ":00Z"))) : "–") + "</p>" + cqtDonut(lp, sp, 190, 1) +
      '<div class="cqtlg"><span><i style="background:#3fbf86"></i>Achats <b class="num">' + lp.toLocaleString("fr-FR") + '</b></span><span><i style="background:#e5586c"></i>Ventes <b class="num">' + sp.toLocaleString("fr-FR") + "</b></span></div>" +
      (pl ? '<p class="hint num">Prix moyen d\'entrée : achats ' + fmt(x.alp, dc) + ' (<span class="' + (pl.l >= 0 ? "up" : "down") + '">' + (pl.l >= 0 ? "+" : "−") + fmt(Math.abs(pl.l), 1) + " %</span>) · ventes " + fmt(x.asp, dc) + ' (<span class="' + (pl.s >= 0 ? "up" : "down") + '">' + (pl.s >= 0 ? "+" : "−") + fmt(Math.abs(pl.s), 1) + " %</span>) · dernier cours " + fmt(pl.px.v, dc) + "</p>" : "") + "</section></div>";
    var all = PQ_ORDER.filter(function (q) { return S[q]; });
    var tbl = '<div class="tbl"><table class="gxt cqtt"><thead><tr><th>Paire</th><th class="r">Achats</th><th class="r">Ventes</th><th class="r">Var. ' + pqtPerN() + "</th><th>Lecture</th></tr></thead><tbody>" + all.map(function (q) { var y = S[q], Rq = pqtRows(q), dq = Rq.length >= 2 ? Rq[Rq.length - 1][1] - Rq[0][1] : null, rd = pqRead(y);
      return '<tr' + (q === k ? ' class="sel"' : "") + '><td><button type="button" class="gxlink" data-pqv="' + q + '">' + pqName(q) + '</button></td><td class="r num up">' + Math.round(y.long) + ' %</td><td class="r num down">' + Math.round(y.short) + " %</td><td class=\"r\">" + pqCh(dq) + '</td><td><small style="color:' + rd.c + '">' + rd.t + "</small></td></tr>"; }).join("") + "</tbody></table></div>";
    var dns = '<div class="cqtdns">' + all.map(function (q) { var y = S[q]; return '<div class="cqtdi">' + cqtDonut(y.lpos || y.long, y.spos || y.short, 64) + '<b><span class="up">' + Math.round(y.long) + ' %</span> · <span class="down">' + Math.round(y.short) + " %</span></b><small>" + pqName(q) + "</small></div>"; }).join("") + "</div>";
    var lvs = all.map(function (q) { var v = pqtLvl(pqtRows(q)); if (v === null) return ""; var col = v >= 80 ? "#3fbf86" : v <= 20 ? "#e5586c" : "#8d877a";
      return '<div class="cqtlv" data-tip="' + pqName(q) + "\nNiveau " + v + "/100 sur " + pqtPerN() + "\n" + (v >= 80 ? "foule proche de son plus acheteur de la période" : v <= 20 ? "foule proche de son plus vendeur de la période" : "dans la moyenne") + '"><span>' + pqName(q) + '</span><span class="cqtlb"><i style="left:' + v + "%;background:" + col + '"></i></span><b class="num" style="color:' + col + '">' + v + "</b></div>"; }).join("");
    var det = '<h3 class="cqtsec">détail</h3><div class="cqtg2"><section class="gxsec"><h3>part d\'acheteurs · ' + pqName(k) + '</h3><p class="hint">Pourcentage des particuliers à l\'achat, à chaque relevé (environ toutes les heures). Au-dessus de 75 % : signal de baisse ; sous 25 % : signal de hausse.</p><div class="uchart" id="pqtL"></div></section>' +
      '<section class="gxsec"><h3>positions acheteuses et vendeuses</h3><p class="hint">Nombre de positions ouvertes de chaque côté : quand les achats montent pendant que le prix baisse, la foule se renforce contre la tendance.</p><div class="uchart" id="pqtP"></div><div class="cqtlg cqtll" id="pqtPL"></div></section></div>' +
      '<div class="cqtg2"><section class="gxsec"><h3>toutes les paires · maintenant</h3>' + tbl + "</section>" +
      '<section class="gxsec"><h3>achats / ventes par paire</h3>' + dns + '<h4>Niveau sur ' + pqtPerN() + ' <small class="muted">(0 = la foule la plus vendeuse de la période, 100 = la plus acheteuse)</small></h4>' + (lvs || '<p class="hint">Pas encore assez de relevés.</p>') + "</section></div>";
    return head + aipSec("particuliers", k) + sum + pqtRead(k, x, R) + det;
  }
  function pqtDraw() {
    var r = pqR(); if (PQ.tab !== "tableau" || !r || !r.s) return;
    var K = pqtKey(r.s), k = K.k; if (!k) return; var R = pqtRows(k), p = pqPx(k);
    if ($("pqtPx")) { if (p && p.pts.length) anaChart($("pqtPx"), [{ main: true, label: pqName(k), color: "#f6f1e6", width: 1.8, pts: p.pts.slice(-Math.max(30, Math.round(PQ.per / 24))) }], { h: 200, dec: pqDec(k), tags: true, price: true, tagW: [120, 150] });
      else $("pqtPx").innerHTML = '<p class="anaempty">Prix non disponible pour cette paire.</p>'; }
    var T = function (q) { return q[0] + ":00:00Z"; };
    if ($("pqtL")) anaChart($("pqtL"), [{ main: true, label: "% acheteurs", color: "#5aa9e6", width: 2, pts: R.map(function (q) { return [T(q), q[1]]; }) }], { h: 220, dec: 0, unit: " %", hourly: true, tags: $("pqtL").clientWidth >= 520, tagW: [130, 160] });
    var Q = R.filter(function (q) { return q.length >= 4 && q[2] !== null && q[3] !== null; }), b = $("pqtP");
    if (b) { var nar = b.clientWidth < 520, S2 = [{ main: true, label: "Achats", color: "#3fbf86", width: 2, pts: Q.map(function (q) { return [T(q), q[2]]; }) }, { main: true, label: "Ventes", color: "#e5586c", width: 2, pts: Q.map(function (q) { return [T(q), q[3]]; }) }];
      anaChart(b, S2, { h: 220, dec: 0, hourly: true, tags: !nar, tagW: [120, 150] });
      if ($("pqtPL")) $("pqtPL").innerHTML = nar ? S2.map(function (s) { var v = s.pts.length ? s.pts[s.pts.length - 1][1] : null; return '<span><i style="background:' + s.color + '"></i>' + s.label + ' <b class="num">' + (v === null ? "–" : v.toLocaleString("fr-FR")) + "</b></span>"; }).join("") : ""; }
  }
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-pqtf],[data-pqtp]"); if (!t) return; e.preventDefault();
    if (t.dataset.pqtf) { PQ.fam = t.dataset.pqtf; var f = PQT_FAM.filter(function (q) { return q[0] === PQ.fam; })[0]; if (f && f[2].indexOf(PQ.a) < 0) PQ.a = f[2][0]; }
    if (t.dataset.pqtp) PQ.per = +t.dataset.pqtp;
    try { localStorage.setItem("mf-pqt-fam", PQ.fam); localStorage.setItem("mf-pqt-per", String(PQ.per)); localStorage.setItem("mf-pq-a", PQ.a); } catch (x) { /* facultatif */ }
    pqRender();
  });
  /* ---------- 13 déc. 2026 : onglets Vue d'ensemble, Par paire et Comprendre dans le style du Tableau ---------- */
  function pqtHead(k) {
    var S = pqR().s, fam = PQT_FAM.filter(function (f) { return f[2].indexOf(k) >= 0; })[0], list = fam ? fam[2].filter(function (q) { return S[q]; }) : [k];
    return '<div class="cqthd"><div class="seg" role="group" aria-label="Famille">' + PQT_FAM.map(function (f) { return '<button type="button" data-pqtf="' + f[0] + '" aria-pressed="' + (!!fam && f[0] === fam[0]) + '">' + f[1] + "</button>"; }).join("") + "</div></div>" +
      '<div class="seg cqtmk" role="group" aria-label="Paire">' + list.map(function (q) { return '<button type="button" data-pqv="' + q + '" aria-pressed="' + (q === k) + '">' + pqName(q) + "</button>"; }).join("") + "</div>";
  }
  function pqTile(k, x) {
    var v = pqVerdict(k, x), c24 = pqChg(k, 24), pl = pqPL(k, x), H = ((pqR().h || {})[k] || []).slice(-168).map(function (p) { return p[1]; }).filter(function (n) { return typeof n === "number"; });
    var cl = function (n) { return n === null ? "" : '<small class="num ' + (n >= 0 ? "up" : "down") + '">' + (n >= 0 ? "▲ +" : "▼ −") + fmt(Math.abs(n), 0) + " pt sur 24 h</small>"; };
    return '<button type="button" class="cqtile" data-pqgo="' + k + '" aria-label="' + pqName(k) + ' : ouvrir le tableau"><span class="cqtn"><b>' + pqName(k) + "</b><small>" + ((x.lpos || 0) + (x.spos || 0)).toLocaleString("fr-FR") + " positions</small></span>" + cqPill(v) +
      '<span class="cqtrow">' + cqtDonut(x.long, x.short, 62) + '<span class="cqtnum"><small>' + (x.long >= 50 ? "acheteurs" : "vendeurs") + '</small><b class="num ' + (x.long >= 50 ? "up" : "down") + '">' + Math.round(Math.max(x.long, x.short)) + " %</b>" + cl(c24) + "</span></span>" +
      (pl ? '<span class="cqtlv2"><small>acheteurs <b class="' + (pl.l >= 0 ? "up" : "down") + '">' + (pl.l >= 0 ? "en gain " : "en perte ") + fmt(Math.abs(pl.l), 1) + " %</b> · vendeurs <b class=\"" + (pl.s >= 0 ? "up" : "down") + '">' + (pl.s >= 0 ? "en gain " : "en perte ") + fmt(Math.abs(pl.s), 1) + " %</b></small></span>" : "") +
      (H.length > 3 ? '<span class="cqtsp2">' + geoSpark(H, 200, 26) + "<small>% d'acheteurs, 7 derniers jours</small></span>" : "") +
      '<small class="cqtsay">' + v.s + "</small></button>";
  }
  function pqKpis(S, all) {
    var mainK = all.filter(function (k) { return pqMain(k, S[k]); }), str = mainK.filter(function (k) { return Math.max(S[k].long, S[k].short) >= 75; }), mid = mainK.filter(function (k) { var m = Math.max(S[k].long, S[k].short); return m >= 65 && m < 75; });
    var opp = Object.keys(PQ_COT).filter(function (k) { var z = S[k] && pqVsCot(k, S[k]); return z && z.opp; }), los = mainK.filter(function (k) { var p = pqPL(k, S[k]); return p && ((S[k].long >= 50 && p.l < 0) || (S[k].long < 50 && p.s < 0)); });
    var nm = function (a) { return a.length ? a.map(pqName).join(", ") : "aucune"; };
    var k = function (t, n, s, c) { return '<div class="cqkpi"><small>' + t + '</small><b class="num"' + (c ? ' style="color:' + c + '"' : "") + ">" + n + "</b><span>" + s + "</span></div>"; };
    return '<div class="cqkpis">' + k("signaux forts (plus de 75 %)", str.length, nm(str), "#f2b01e") + k("simples indices (65 à 75 %)", mid.length, nm(mid), "") + k("fonds contre foule", opp.length, nm(opp), "#5aa9e6") + k("foule majoritaire en perte", los.length + "/" + mainK.length, nm(los), "#e5586c") + "</div>";
  }
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-pqgo]"); if (!t) return; e.preventDefault();
    PQ.a = t.dataset.pqgo; PQ.tab = "tableau"; try { localStorage.setItem("mf-pq-a", PQ.a); localStorage.setItem("mf-pq-tab", "tableau"); } catch (x) { /* facultatif */ }
    pqRender(); var b = $("pqx"); if (b && b.scrollIntoView) b.scrollIntoView({ block: "start" });
  });
  function pqTabAll() {
    var S = pqR().s, ks = PQ_ORDER.filter(function (k) { return S[k]; }), rest = Object.keys(S).filter(function (k) { return PQ_ORDER.indexOf(k) < 0; }).sort(function (a, b) { return (pqMain(b, S[b]) - pqMain(a, S[a])) || (a < b ? -1 : 1); });
    var all = ks.concat(rest), list = PQ.all ? all : ks;
    var cards = ["XAUUSD", "EURUSD", "GBPUSD", "USDJPY", "AUDUSD", "USDCAD"].filter(function (k) { return S[k]; }).map(function (k) { var v = pqVerdict(k, S[k]);
      return '<button type="button" class="vcard" data-pqa="' + k + '"><span class="vn">' + pqName(k) + "</span>" + cqPill(v) + "<small>" + v.s + "</small></button>"; }).join("");
    var ext = all.filter(function (k) { return pqMain(k, S[k]) && Math.abs(pqRead(S[k]).s) === 2 && ks.indexOf(k) < 0; });
    var vs = Object.keys(PQ_COT).filter(function (k) { return S[k] && pqVsCot(k, S[k]); }), cd = vs.length ? pqVsCot(vs[0], S[vs[0]]).d : null;
    var fk = S[PQ.a] ? PQ.a : "XAUUSD", chips = '<div class="gxfil"><div class="seg" role="group" aria-label="Paire">' + ks.slice(0, 9).map(function (q) { return '<button type="button" data-pqv="' + q + '" aria-pressed="' + (q === fk) + '">' + pqName(q) + "</button>"; }).join("") + "</div></div>";
    var tiles = PQT_FAM.map(function (f) { var q = f[2].filter(function (k) { return S[k]; }); return q.length ? '<h3 class="cqtsec">' + f[1].toLowerCase() + '</h3><div class="cqtiles">' + q.map(function (k) { return pqTile(k, S[k]); }).join("") + "</div>" : ""; }).join("");
    return '<h3 class="cqtsec">en chiffres</h3>' + pqKpis(S, [].concat.apply([], PQT_FAM.map(function (f) { return f[2]; })).filter(function (k) { return S[k]; })) + tiles + '<h3 class="cqtsec">tableaux</h3>' +
      (ext.length ? '<section class="gxsec"><h3>autres paires où la foule est presque toute du même côté</h3><p>' + "<b>Autres paires où la foule est presque toute du même côté :</b> " + ext.slice(0, 10).map(function (k) { var x = S[k]; return '<button type="button" class="gxlink" data-pqa="' + k + '">' + pqName(k) + "</button> (" + (x.long >= 75 ? Math.round(x.long) + " % achètent → plutôt baisse" : Math.round(x.short) + " % vendent → plutôt hausse") + ")"; }).join(", ") + ".</p></section>" : "") +
      (vs.length ? '<section class="gxsec"><h3>Gros investisseurs contre petits traders</h3><p class="hint">Le meilleur signal : quand les fonds (rapport COT du ' + shortD(cd) + ") parient d'un côté et les petits traders de l'autre, on donne raison aux fonds.</p><div class=\"tbl\"><table class=\"gxt\"><thead><tr><th>Paire</th><th>Les fonds (COT)</th><th>Les petits traders</th><th>Ce que ça veut dire</th></tr></thead><tbody>" +
        vs.map(function (k) { var x = S[k], z = pqVsCot(k, x); return '<tr><td><button type="button" class="gxlink" data-pqa="' + k + '">' + pqName(k) + '</button></td><td><b class="' + (z.fUp ? "up" : "down") + '">' + (z.fUp ? "parient sur la hausse" : "parient sur la baisse") + '</b></td><td><b class="' + (z.cUp ? "up" : "down") + '">' + Math.round(z.cUp ? x.long : x.short) + " % " + (z.cUp ? "achètent" : "vendent") + "</b></td><td><small>" + z.t + "</small></td></tr>"; }).join("") + "</tbody></table></div></section>" : "") +
      '<section class="gxsec"><h3>Paire par paire</h3><div class="tbl"><table class="gxt"><thead><tr><th>Paire</th><th>Petits traders : achètent / vendent</th><th>Ce que ça veut dire</th><th class="r">Changement 24 h</th><th class="r">Changement 7 jours</th><th>Gagnent ou perdent ?</th></tr></thead><tbody>' +
      list.map(function (k) { var x = S[k], v = pqVerdict(k, x), pl = pqPL(k, x);
        return '<tr><td><button type="button" class="gxlink" data-pqa="' + k + '">' + pqName(k) + '</button><br><small class="muted num">' + ((x.lpos || 0) + (x.spos || 0)).toLocaleString("fr-FR") + " positions" + (pqMain(k, x) ? "" : " · échantillon peu fiable") + "</small></td><td>" + pqBar(x) + "</td><td>" + cqPill(v) + '</td><td class="r">' + pqCh(pqChg(k, 24)) + '</td><td class="r">' + pqCh(pqChg(k, 168)) + "</td><td>" +
          (pl ? "<small>acheteurs " + (pl.l >= 0 ? '<span class="up">en gain' : '<span class="down">en perte') + " de " + fmt(Math.abs(pl.l), 1) + " %</span><br>vendeurs " + (pl.s >= 0 ? '<span class="up">en gain' : '<span class="down">en perte') + " de " + fmt(Math.abs(pl.s), 1) + " %</span></small>" : '<small class="muted">cours non relevé</small>') + "</td></tr>"; }).join("") +
      '</tbody></table></div><p class="hint">Barre verte : part des petits traders qui achètent ; rouge : part qui vend. Changement : en points de pourcentage (l\'historique se remplit depuis le 30 nov. 2026). « Gagnent ou perdent » : leur prix d\'entrée moyen comparé au dernier cours. ' +
      '<button type="button" class="gxlink" data-pqall="1">' + (PQ.all ? "Voir seulement les principales paires" : "Voir les " + all.length + " paires") + "</button></p></section>";
  }
  function pqTabPair() {
    var S = pqR().s, k = S[PQ.a] ? PQ.a : "XAUUSD", x = S[k]; if (!x) return '<section class="gxsec"><p class="hint">Paire indisponible.</p></section>';
    var ks = PQ_ORDER.filter(function (q) { return S[q]; }).concat(Object.keys(S).filter(function (q) { return PQ_ORDER.indexOf(q) < 0; }).sort());
    var opts = ks.map(function (q) { return '<option value="' + q + '"' + (q === k ? " selected" : "") + ">" + pqName(q) + "</option>"; }).join("");
    var rd = pqRead(x), pl = pqPL(k, x), d = pqDec(k), c24 = pqChg(k, 24), c7 = pqChg(k, 168);
    var txt = "<b>" + Math.round(x.long) + " %</b> des particuliers sont acheteurs et <b>" + Math.round(x.short) + " %</b> vendeurs : <b style=\"color:" + rd.c + "\">" + rd.t + "</b>." +
      (c24 !== null ? " Sur 24 h, la part d'acheteurs a " + (c24 > 0 ? "augmenté" : c24 < 0 ? "baissé" : "peu bougé") + (c24 ? " de " + fmt(Math.abs(c24), 0) + " point" + (Math.abs(c24) >= 2 ? "s" : "") : "") + "." : "") +
      (pl ? " Au dernier cours (" + fmt(pl.px.v, d) + ", clôture du " + shortD(pl.px.d) + "), les acheteurs sont en moyenne " + (pl.l >= 0 ? "en gain" : "en perte") + " de " + fmt(Math.abs(pl.l), 1) + " % et les vendeurs " + (pl.s >= 0 ? "en gain" : "en perte") + " de " + fmt(Math.abs(pl.s), 1) + " %." : "") +
      (pl && pl.l < 0 && x.long >= 65 ? " Beaucoup d'acheteurs perdants : s'ils abandonnent, leurs ventes peuvent accélérer la baisse." : pl && pl.s < 0 && x.short >= 65 ? " Beaucoup de vendeurs perdants : s'ils rachètent, cela peut accélérer la hausse." : "");
    var H = (pqR().h || {})[k] || [], days = {}, D;
    H.forEach(function (p) { days[p[0].slice(0, 10)] = p[1]; }); D = Object.keys(days).sort().reverse().slice(0, 14);
    var hist = D.length ? '<div class="tbl"><table class="gxt"><thead><tr><th>Jour</th><th class="r">% acheteurs (dernier relevé du jour)</th><th class="r">Variation</th><th>Lecture</th></tr></thead><tbody>' + D.map(function (dd, i) { var v = days[dd], pv = D[i + 1] ? days[D[i + 1]] : null, r2 = pqRead({ long: v, short: 100 - v });
      return "<tr><td>" + shortD(dd) + '</td><td class="r num">' + fmt(v, 0) + ' %</td><td class="r">' + pqCh(pv === null ? null : v - pv) + '</td><td><small style="color:' + r2.c + '">' + r2.t + "</small></td></tr>"; }).join("") + "</tbody></table></div>" : "";
    var lvl = "";
    if (pl && x.alp && x.asp) {
      var L3 = [[x.alp, "Prix moyen des acheteurs", "#3ddc97", "ceux qui ont acheté sont entrés ici en moyenne"], [x.asp, "Prix moyen des vendeurs", "#ff5c4f", "ceux qui ont vendu sont entrés ici en moyenne"], [pl.px.v, "Dernier cours", "#f2b01e", "clôture du " + shortD(pl.px.d)]].sort(function (a, b) { return b[0] - a[0]; });
      lvl = '<div class="pqlad">' + L3.map(function (r) { var dd = (r[0] / pl.px.v - 1) * 100;
        return '<div><i style="background:' + r[2] + '"></i><b class="num" style="color:' + r[2] + '">' + fmt(r[0], d) + "</b><span>" + r[1] + ' <small class="muted">' + r[3] + "</small></span><small class=\"num muted\">" + (r[1] === "Dernier cours" ? "" : (dd > 0 ? "+" : "−") + fmt(Math.abs(dd), 1) + " % du cours") + "</small></div>"; }).join("") + "</div>" +
        '<p class="hint">Les prix sont rangés du plus haut au plus bas. ' + (pl.l < 0 ? "Le cours est sous le prix moyen des acheteurs : la plupart des acheteurs perdent." : "Le cours est au-dessus du prix moyen des acheteurs : la plupart des acheteurs gagnent.") + " " + (pl.s < 0 ? "Il est au-dessus du prix moyen des vendeurs : la plupart des vendeurs perdent." : "Il est sous le prix moyen des vendeurs : la plupart des vendeurs gagnent.") + "</p>";
    }
    var mv = null, Pp = pl ? pl.px.pts : (pqPx(k) || {}).pts; if (Pp && Pp.length > 21) mv = (Pp[Pp.length - 1][1] / Pp[Pp.length - 22][1] - 1) * 100;
    var both = mv === null ? "" : "<p><b>Comment lire les deux courbes ensemble :</b> sur un mois, " + pqName(k) + " a " + (mv >= 0 ? "monté" : "baissé") + " de " + fmt(Math.abs(mv), 1) + " % (courbe bleue) et aujourd'hui " + Math.round(x.long) + " % des petits traders achètent. " +
      (mv < -0.5 && x.long >= 60 ? "Ils <b>achètent un prix qui baisse</b> : ce n'est pas une contradiction, c'est le schéma classique. La foule parie sur un rebond, et tant qu'elle reste acheteuse la baisse a souvent encore de la marge (c'est pourquoi on lit la foule à l'envers)." :
        mv > 0.5 && x.short >= 60 ? "Ils <b>vendent un prix qui monte</b> : c'est le schéma classique. La foule parie sur une rechute, et tant qu'elle reste vendeuse la hausse a souvent encore de la marge." :
        mv < -0.5 && x.short >= 60 ? "Ils vendent un prix qui baisse : la foule suit la tendance, ce qui arrive souvent près de la fin d'un mouvement." : mv > 0.5 && x.long >= 60 ? "Ils achètent un prix qui monte : la foule suit la tendance, ce qui arrive souvent près de la fin d'un mouvement." : "Pas de décalage net entre le prix et la foule.") + "</p>";
    return pqtHead(k) + '<section class="gxsec"><h3>' + pqName(k) + " : ce que font les petits traders</h3>" + (function () { var v = pqVerdict(k, x), z = pqVsCot(k, x); return '<div class="vbig">' + cqPill(v) + "<p>" + v.s + (z ? " <b>Et les fonds ?</b> Ils " + (z.fUp ? "parient sur la hausse" : "parient sur la baisse") + " (COT du " + shortD(z.d) + ") : " + z.t : "") + "</p></div>"; })() + "<p><b>Les chiffres :</b> " + txt + "</p>" + pqBar(x) +
      '<p class="hint num">' + (x.lpos || 0).toLocaleString("fr-FR") + " positions acheteuses (" + fmt(x.lvol || 0, 0) + " lots) · " + (x.spos || 0).toLocaleString("fr-FR") + " positions vendeuses (" + fmt(x.svol || 0, 0) + " lots)</p>" + (lvl ? "<h4>Où sont entrés les petits traders</h4>" + lvl : "") + "</section>" +
      pqSC(k, x) + pqDay(k) +
      '<section class="gxsec"><h3>Le prix et la foule</h3>' + both + '<h4><span class="pqkey" style="background:#5aa9e6"></span>Courbe bleue : le prix de ' + pqName(k) + ' (clôtures quotidiennes)</h4><div class="uchart" id="pqP"></div>' +
      '<h4>Acheteurs et vendeurs, jour par jour</h4>' + (D.length ? kStack(D.slice().reverse().map(function (dd) { return shortD(dd); }), D.slice().reverse().map(function (dd) { return days[dd]; }), { h: 210, zoomY: true }) : "") + hist + "</section>";
  }
  /* achats et ventes des petits traders pendant la journée (relevé horaire du robot : part d'acheteurs et nombre de positions) */
  function pqDay(k) {
    var H = ((pqR().h || {})[k] || []).filter(function (p) { return p.length >= 4 && p[2] !== null && p[3] !== null; });
    var head = '<section class="gxsec"><h3>Pendant la journée : qui achète, qui vend</h3>';
    if (H.length < 2) return head + '<p class="hint">Le robot relève maintenant, chaque heure, le nombre de positions acheteuses et vendeuses (depuis le 30 nov. 2026). Dès le deuxième relevé, ce tableau montre heure par heure combien de positions d\'achat et de vente les petits traders ont ouvertes ou fermées.</p></section>';
    var last = H[H.length - 1], lim = new Date(Date.parse(last[0] + ":00Z") - 24 * 36e5).toISOString().slice(0, 13), W = H.filter(function (p) { return p[0] >= lim; }); if (W.length < 2) W = H.slice(-2);
    var rows = [], mx = 1;
    for (var i = 1; i < W.length; i++) { var a = W[i - 1], b = W[i], dl = b[2] - a[2], ds = b[3] - a[3]; mx = Math.max(mx, Math.abs(dl), Math.abs(ds)); rows.push({ t: b[0], v: b[1], dl: dl, ds: ds }); }
    var tl = W[W.length - 1][2] - W[0][2], ts = W[W.length - 1][3] - W[0][3], dv = W[W.length - 1][1] - W[0][1];
    var hr = function (t) { var dt = new Date(Date.parse(t + ":00Z") + 36e5); return dt.toISOString().slice(11, 13) + " h"; };
    var bar = function (v, c) { return '<span class="pqdb"><i style="width:' + (Math.abs(v) / mx * 100).toFixed(0) + "%;background:" + c + '"></i></span>'; };
    var sum = "Sur " + (W.length > 2 ? "les " + rows.length + " dernières heures" : "la dernière heure") + " : <b class=\"" + (tl >= 0 ? "up" : "down") + "\">" + (tl >= 0 ? "+" : "−") + Math.abs(tl).toLocaleString("fr-FR") + "</b> positions acheteuses et <b class=\"" + (ts >= 0 ? "down" : "up") + "\">" + (ts >= 0 ? "+" : "−") + Math.abs(ts).toLocaleString("fr-FR") + "</b> positions vendeuses ; la part d'acheteurs est passée de " + fmt(W[0][1], 0) + " % à " + fmt(W[W.length - 1][1], 0) + " %. " +
      (tl - ts > 0 ? "Les petits traders <b>achètent</b> en ce moment" : tl - ts < 0 ? "Les petits traders <b>vendent</b> en ce moment" : "Achats et ventes s'équilibrent") + (Math.abs(dv) >= 3 ? " (lu à l'envers : " + (dv > 0 ? "signe plutôt baissier" : "signe plutôt haussier") + ")." : ".");
    return head + "<p>" + sum + '</p><div class="tbl"><table class="gxt"><thead><tr><th>Heure (Kinshasa)</th><th class="r">% acheteurs</th><th>Positions d\'achat</th><th>Positions de vente</th><th>Ce qui domine</th></tr></thead><tbody>' +
      rows.slice().reverse().map(function (r) { var n = r.dl - r.ds;
        return "<tr><td>" + shortD(r.t.slice(0, 10)) + " " + hr(r.t) + '</td><td class="r num">' + fmt(r.v, 0) + ' %</td><td><span class="num ' + (r.dl >= 0 ? "up" : "down") + '">' + (r.dl >= 0 ? "+" : "−") + Math.abs(r.dl).toLocaleString("fr-FR") + "</span> " + bar(r.dl, "#3ddc97") + '</td><td><span class="num ' + (r.ds >= 0 ? "down" : "up") + '">' + (r.ds >= 0 ? "+" : "−") + Math.abs(r.ds).toLocaleString("fr-FR") + "</span> " + bar(r.ds, "#ff5c4f") + "</td><td><small>" + (n > 0 ? '<span class="up">plus d\'achats</span>' : n < 0 ? '<span class="down">plus de ventes</span>' : "équilibre") + "</small></td></tr>"; }).join("") +
      '</tbody></table></div><p class="hint">+ = positions ouvertes en plus depuis l\'heure précédente, − = positions fermées. Comptes de petits traders reliés à Myfxbook, relevés environ toutes les heures. Les gros investisseurs ne publient pas leurs ordres heure par heure : pour eux, voir le COT (hebdomadaire).</p></section>';
  }
  function pqCharts() {
    var S = pqR().s, k = S[PQ.a] ? PQ.a : "XAUUSD", H = (pqR().h || {})[k] || [], p = pqPx(k);
    var dd = {}; H.forEach(function (q) { dd[q[0].slice(0, 10)] = q[1]; }); var P = Object.keys(dd).sort().map(function (d) { return [d, dd[d]]; });
    if ($("pqPos")) { var w = PQ.w || 48, last = H[H.length - 1], lim = last ? new Date(Date.parse(last[0] + ":00Z") - w * 36e5).toISOString().slice(0, 13) : "", Q = H.filter(function (q) { return q[0] >= lim && q.length >= 4 && q[2] !== null; });
      if (Q.length >= 2) kInterDraw("pqPos", [{ main: true, label: "Achats", color: "#3ddc97", width: 2, pts: Q.map(function (q) { return [q[0] + ":00:00Z", q[2] - Q[0][2]]; }) }, { main: true, label: "Ventes", color: "#ff5c4f", width: 2, pts: Q.map(function (q) { return [q[0] + ":00:00Z", q[3] - Q[0][3]]; }) }], { hourly: true, maN: 6, dec: 0 }); }
    if ($("pqP") && p && p.pts.length) anaChart($("pqP"), [{ main: true, label: pqName(k), color: "#5aa9e6", width: 1.8, pts: p.pts.slice(-130) }], { h: 140, dec: pqDec(k), tags: true, price: true });
  }
  function pqTabLearn() {
    var c = function (col, t, x) { return '<section class="gxsec cqlrn"><h3><i style="background:' + col + '"></i>' + t + "</h3><p>" + x + "</p></section>"; };
    return '<h3 class="cqtsec">pourquoi lire les particuliers à l\'envers</h3><div class="cqtg3 cqlg3">' +
      c("#e5586c", "ils perdent en majorité", "Les courtiers européens doivent publier la part de leurs clients particuliers qui perdent de l'argent : souvent <b>entre 70 et 80 %</b>.") +
      c("#f2b01e", "ils vont contre la tendance", "Ils achètent une paire qui baisse (« elle est moins chère ») et vendent une paire qui monte. Quand la foule est très acheteuse, le prix baisse souvent encore.") +
      c("#5aa9e6", "ils gardent leurs pertes", "Le prix moyen des acheteurs perdants indique où beaucoup pourraient abandonner (et vendre), ce qui accélère le mouvement.") + "</div>" +
      '<h3 class="cqtsec">les seuils</h3><div class="cqtg3 cqlg3">' +
      c("#f2b01e", "plus de 75 % d'un côté", "Signal à contre-courant <b>fort</b>, à confirmer par les drivers et l'analyse technique.") +
      c("#8d877a", "entre 65 et 75 %", "Simple indice, pas un signal.") +
      c("#5b564c", "moins de 65 %", "La foule est partagée : pas de signal.") + "</div>" +
      '<h3 class="cqtsec">s\'en servir</h3><div class="cqtg2"><section class="gxsec"><h3>comment s\'en servir</h3><ol class="gxlist"><li><b>Regardez l\'évolution :</b> une foule qui devient de plus en plus acheteuse pendant que le prix baisse confirme la baisse.</li><li><b>Comparez avec le COT :</b> les fonds (COT) et les particuliers sont souvent opposés ; quand les fonds achètent et la foule vend, la hausse est mieux soutenue.</li><li><b>Regardez qui perd :</b> une foule en perte qui abandonne peut accélérer le mouvement.</li></ol></section>' +
      '<section class="gxsec"><h3>les limites</h3><ul class="gxlist"><li>Seulement les comptes reliés à Myfxbook : un échantillon, pas tout le marché.</li><li>Un extrême peut durer longtemps pendant une forte tendance.</li><li>Les prix moyens sont des moyennes : chaque trader a son propre prix d\'entrée.</li></ul></section></div>';
  }
  document.addEventListener("click", function (e) {
    var v = e.target.closest && e.target.closest("[data-pqv]"); if (v) { e.preventDefault(); PQ.a = v.dataset.pqv; try { localStorage.setItem("mf-pq-a", PQ.a); } catch (x) { /* facultatif */ } pqRender(); return; }
    var t = e.target.closest && e.target.closest("[data-pqtab],[data-pqa],[data-pqall]"); if (!t) return; e.preventDefault();
    if (t.dataset.pqall) { PQ.all = PQ.all ? 0 : 1; pqRender(); return; }
    var was = PQ.tab; if (t.dataset.pqtab) PQ.tab = t.dataset.pqtab; else { PQ.a = t.dataset.pqa; PQ.tab = "paire"; try { localStorage.setItem("mf-pq-a", PQ.a); } catch (x) { /* facultatif */ } }
    try { localStorage.setItem("mf-pq-tab", PQ.tab); } catch (x) { /* facultatif */ }
    pqRender(); if (was === "paire" && PQ.tab !== "paire") ficheBack($("pqx")); if (t.dataset.pqa) { var b = $("pqx"); ficheFx(b); if (b && b.scrollIntoView) b.scrollIntoView({ block: "start" }); }
  });
  document.addEventListener("change", function (e) { var t = e.target; if (t.dataset && t.dataset.pqsel) { PQ.a = t.value; try { localStorage.setItem("mf-pq-a", PQ.a); } catch (x) { /* facultatif */ } pqRender(); } });

  /* Sentiment en direct (30 nov. 2026) : le relais Cloudflare lit l'API Myfxbook (cache 2 min) ; la page le relit chaque minute
     quand « Particuliers » est ouvert, et ajoute le point de l'heure à l'historique horaire du robot. */
  var PQ_RELAY = "https://macro-agent.philippembulu1.workers.dev/r", PQ_LIVE = { j: null, err: "" };
  function pqApply(j) {
    var R = AUTO.retail, st = new Date(j.at).toISOString().slice(0, 13), ch = 0; R.h = R.h || {};
    Object.keys(j.s).forEach(function (k) { var x = j.s[k], o = R.s[k]; if (!o || o.long !== x.long || o.lpos !== x.lpos || o.spos !== x.spos) ch = 1; R.s[k] = x;
      if (PQ_ORDER.indexOf(k) < 0) return; var L = R.h[k] = R.h[k] || [], pt = [st, x.long, x.lpos, x.spos];
      if (L.length && L[L.length - 1][0] === st) L[L.length - 1] = pt; else if (!L.length || L[L.length - 1][0] < st) L.push(pt); });
    R.asof = new Date(j.at).toISOString().slice(0, 16) + "Z"; R.live = j.at; R.src = j.src; return ch;
  }
  function pqPoll() {
    if (curBr !== "dmx" || document.hidden || !AUTO || !AUTO.retail || !AUTO.retail.s) return;
    fetch(PQ_RELAY, { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) {
      if (!j || j.error || !j.s) { PQ_LIVE.err = (j && j.error) || "réponse vide"; return; }
      var old = AUTO.retail.live; PQ_LIVE.j = j; PQ_LIVE.err = ""; var ch = pqApply(j);
      if (ch || !old) pqRender();
    }).catch(function (e) { PQ_LIVE.err = "relais injoignable"; });
  }
  setInterval(pqPoll, 60000);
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
    ["Chicago Fed National Activity Index", "Activité nationale (Fed de Chicago)"], ["Dallas Fed Manufacturing Index", "Indice manufacturier de la Fed de Dallas"], ["Kansas Fed Manufacturing Index", "Indice manufacturier de la Fed de Kansas City"], ["Kansas Fed Composite Index", "Indice composite de la Fed de Kansas City"], ["Empire State Manufacturing Index", "Indice manufacturier Empire State"], ["Philly Fed Manufacturing Index", "Indice manufacturier de la Fed de Philadelphie"],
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
  var MOIS_EN3 = { JAN: "janv.", FEB: "févr.", MAR: "mars", APR: "avr.", MAY: "mai", JUN: "juin", JUL: "juil.", AUG: "août", SEP: "sept.", OCT: "oct.", NOV: "nov.", DEC: "déc." };
  var MONTHS_EN = { January: "janvier", February: "février", March: "mars", April: "avril", May: "mai", June: "juin", July: "juillet", August: "août", September: "septembre", October: "octobre", November: "novembre", December: "décembre" };
  function bpsFr(n) { return (n / 100).toFixed(2).replace(".", ",") + " pt"; }
  function kalshiTitle(x) {
    var m = /-(\d{2})([A-Z]{3})/.exec(x.ev || ""), when = m ? (MOIS_EN3[m[2]] || m[2]) + " 20" + m[1] : "";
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
    ["Balabac", "Détroit de Balabac"], ["Mindoro", "Détroit de Mindoro"], ["Tsugaru", "Détroit de Tsugaru"], ["Bass", "Détroit de Bass"], ["Luzon", "Détroit de Luçon"], ["Bohai", "Détroit de Bohai"]];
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
    { id: "alfred", grp: "MON BIAIS", t: "Alfred (analyste IA)", ic: "◉", d: "Posez vos questions à l'analyste IA : il répond à partir des données du terminal (robot, calendrier, banques centrales, actualités), sans inventer de chiffre", blocks: [], p: ["alx"] },
    { id: "guide", grp: "MON BIAIS", t: "Mon biais XAUUSD", ic: "◎", d: "Le guide en 8 parties : macro, Fed, marchés, positionnement, géopolitique, annonces et sentiment, États-Unis contre Europe, conclusion avec score S", blocks: ["guide"], p: [] },
    { id: "matin", grp: "MARCHÉ", t: "Briefing du matin", ic: "☀", d: "1. Résumé du jour et publications à l'heure de Kinshasa ; 2. veille fondamentale de l'IA (narratif, rapport de la semaine, fiches instruments) ; 3. ce qui s'est passé (faits vérifiés, séances, publications sorties) ; 4. biais du terminal comparé au biais de l'IA", p: ["mbx", "bsum", "veille", "p6mat", "ia", "matin", "bcmp"], g: { bsum: "1. Résumé du jour", veille: "2. Analyse de fond", p6mat: "3. Ce qui s'est passé", bcmp: "4. Biais" } },
    { id: "direct", grp: "MARCHÉ", t: "En direct", ic: "◉", d: "Tous les marchés en direct, par catégorie : variation, graphique du jour, plage du jour, mouvement inhabituel, fiche détaillée ; Bloomberg TV, peur et avidité, multi-actifs, sessions", blocks: ["tv"], p: ["lvx", "marches", "multi", "sessions"], g: { marches: "Humeur des marchés", multi: "Multi-actifs et sessions" } },
    { id: "charts", grp: "MARCHÉ", t: "Charts", ic: "∿", d: "Les marchés comparés sur un même graphique, comme un terminal : devises (indice de chaque devise), paires, indices des 8 économies, taux US, matières premières, volatilité ; de 1 jour à 1 an", blocks: [], p: ["chx"] },
    { id: "bourse", grp: "MARCHÉ", t: "Bourse et taux", ic: "▥", d: "Les probabilités de taux des 8 banques centrales, face à la bourse de chaque pays : hausse, statu quo ou baisse à la prochaine réunion, ce que cela peut changer pour les actions, et ce que les indices ont vraiment fait", blocks: [], p: ["bsx"] },
    { id: "heures", grp: "MARCHÉ", t: "Heures des marchés", ic: "◷", d: "Quand chaque marché est ouvert, en heure de Kinshasa : séances du forex, grandes bourses, chevauchements, compte à rebours, jours fériés et heures où l'or et l'euro bougent le plus", blocks: [], p: ["hrx"] },
    { id: "or", grp: "MARCHÉ", t: "Or", ic: "◆", d: "L'or maintenant : variations, graphique de 1 jour à tout l'historique, niveaux clés ; ce qui le fait bouger (6 piliers), flux (ETF, banques centrales, fonds), volatilité", p: ["ogx", "obx", "scorecard", "scenarios", "flux", "orvol"], g: { scorecard: "Ce qui fait bouger l'or", orvol: "Volatilité" } },
    { id: "drivers", grp: "MARCHÉ", t: "Drivers et devises", ic: "⇄", d: "Ce qui fait bouger le marché maintenant, régime de risque, drivers avec historique et composantes, force des devises, catalyseurs à venir", blocks: [], p: ["p6drv", "mkx", "moteurs", "fstr", "force", "heat", "paires", "selPanel", "~duo"], g: {} },
    { id: "analyse", grp: "MARCHÉ", t: "Analyse technique", ic: "∿", d: "Graphique TradingView de chaque paire, de l'or et des indices : indicateurs, outils de dessin, toutes les unités de temps", blocks: ["ta"], p: [] },
    { id: "heatmap", grp: "MARCHÉ", t: "Heatmaps", ic: "▦", d: "Les 8 devises et les grands marchés en couleurs : heatmap fondamentale (chiffres macro de chaque économie) et heatmap technique (tendance sur 1 h, 4 h et 1 jour)", blocks: [], p: ["hmx"] },
    { id: "calendrier", grp: "MARCHÉ", t: "Calendrier économique", ic: "▦", d: "Prochaines annonces avec compte à rebours, chiffres réels contre prévus, semaine passée", blocks: ["next", "rel"], p: ["calendrier", "semaine"], g: { calendrier: "Calendrier complet" } }, /* 19 déc. 2026 : « Surprises économiques » et « Mémoire des réactions » retirés de la page à la demande de l'utilisateur */
    { id: "actus", grp: "MARCHÉ", t: "Actualités et analyses", ic: "✎", d: "L'essentiel du jour, le fil en direct, les notes des banques, les articles à lire, les vidéos et d'où viennent les articles", p: ["nwx"] },
    { id: "recherche", grp: "MARCHÉ", t: "Recherche des banques", ic: "◍", d: "Notes, prévisions et citations des grandes banques, sur un globe et banque par banque : ce que disent Goldman, UBS, ING, JPMorgan, Westpac et les autres", blocks: [], p: ["rbx"] },
    { id: "geo", grp: "MARCHÉ", t: "Géopolitique", ic: "⚑", d: "Veille mondiale : dossiers d'événements, confirmation des faits, flux physiques, mesures et sanctions", blocks: [], p: ["geox", "p6geo", "geopol", "maritime"], g: { geopol: "Détails techniques (pour aller plus loin)" } },
    { id: "macro", grp: "MACRO", t: "Données macro", ic: "▤", d: "Indicateurs des 8 économies, cycle américain, déficits et dettes, projections Fed et BCE, indicateurs des desks, guide de lecture ; onglets Comparateur, Réserves et or, QE / QT, Budgets et dettes", blocks: [], /* 14 déc. 2026 : bloc carte « Comparateur macro des 8 économies » retiré de cette page à la demande de l'utilisateur (remplacé par l'onglet Comparateur) */ p: ["indicateurs", "desk", "bce34", "cycle", "regime", "deficits", "lecture"], g: { indicateurs: "Indicateurs", bce34: "Zone euro", cycle: "Cycle et finances publiques", lecture: "Guide" } },
    { id: "banques", grp: "MACRO", t: "Banques centrales", ic: "⌂", d: "Les 8 banques centrales en clair : taux, prochaine réunion, ce que le marché attend, effet sur la devise ; fiche par banque, membres de la Fed, prévisions, taux neutre, liquidité, votes, zone euro, Japon", blocks: [], p: ["bcx"] },
    { id: "taux", grp: "MACRO", t: "Taux et courbes", ic: "%", d: "Les taux maintenant, qui est le plus hawkish (classement et cycles des 8 banques centrales), courbes US et zone euro, règle de Taylor, écarts de la zone euro et avec le dollar", p: ["tcx", "cbhawk"] },
    { id: "courbes", grp: "MACRO", t: "Courbes", ic: "∿", d: "Toutes les courbes : or, dollar, taux, volatilité, inflation, emploi, devises, positionnement COT (3 mois à maximum)", p: ["courbes"] },
    { id: "saison", grp: "MACRO", t: "Saisonnalité", ic: "◔", d: "Ce que font l'or, les devises, le dollar et les indices chaque mois depuis 20 ans, en clair : ce mois-ci, année par année, semaine par semaine", p: ["snx", "saison"] },
    { id: "cot", grp: "POSITIONNEMENT", t: "COT", ic: "⚖", d: "Qui achète et qui vend sur les contrats à terme, en clair : 16 marchés, records sur 3 ans, fiche par marché avec l'historique, banques", blocks: [], p: ["cqx", "e19", "cot"] },
    { id: "dmx", grp: "POSITIONNEMENT", t: "Particuliers", ic: "☺", d: "Ce que font les traders particuliers, lu à contre-courant : extrêmes, évolution, prix moyens, qui gagne et qui perd", blocks: [], p: ["pqx", "sentiment"] },
    { id: "correl", grp: "POSITIONNEMENT", t: "Corrélations", ic: "≈", d: "Quels marchés bougent ensemble ou en sens inverse, en clair : par actif, matrice des grands marchés, relations qui changent, fiche de chaque couple", blocks: [], p: ["cxr", "correl", "vola"] },
    { id: "conf", grp: "POSITIONNEMENT", t: "Confluences", ic: "✓", d: "Faits haussiers et baissiers tirés de tous les outils, pour chaque paire et pour l'or", blocks: ["conf"], p: [] },
    { id: "alertes", grp: "OUTILS", t: "Alertes", ic: "⏰", d: "Alertes de prix, d'annonce et de changement de biais, notifications", blocks: ["alertes"], p: [] },
    { id: "outils", grp: "OUTILS", t: "Outils", ic: "⚙", d: "Notes rapides enregistrées sur cet appareil", p: ["notes"] },
    { id: "donnees", grp: "OUTILS", t: "Données", ic: "✓", d: "Fraîcheur de chaque source (robot) et liens", p: ["robot"] }
  ];
;
  /* Une phrase simple par branche : la question à laquelle elle répond et par où commencer */
  var EN_CLAIR = {
    matin: "le résumé à lire en premier chaque matin : ce qui a bougé, les publications du jour à l'heure de Kinshasa et le sens probable de l'or et des devises.",
    bourse: "ce que chaque banque centrale va probablement faire, et si c'est plutôt un soutien ou un frein pour la bourse de son pays.",
    heures: "à quelle heure de Kinshasa chaque marché ouvre et ferme, et quand ça bouge le plus.",
    alfred: "un assistant à qui poser vos questions sur les marchés ; il ne répond qu'avec les chiffres du terminal.",
    heatmap: "un tableau de couleurs pour voir d'un coup d'œil quelles devises ont les meilleurs chiffres et quels marchés sont en tendance.",
    recherche: "ce que les grandes banques écrivent et prévoient, rassemblé au même endroit, avec le siège de chacune sur le globe.",
    charts: "plusieurs marchés sur un même graphique pour voir qui monte et qui baisse le plus sur la période choisie.",
    direct: "les prix qui bougent maintenant, Bloomberg TV et l'humeur des marchés (peur ou confiance).",
    or: "l'or est-il soutenu ou sous pression ? Commencez par le cours, puis le tableau à 6 piliers (vert = soutien, rouge = pression).",
    drivers: "ce qui fait bouger chaque marché et quelles devises sont fortes ou faibles. Les meilleurs écarts sont entre la plus forte et la plus faible.",
    analyse: "le graphique d'une paire avec ses indicateurs (moyennes, RSI, Bollinger, MACD) et lequel des deux devises fait bouger la paire.",
    calendrier: "quand tombent les chiffres et s'ils sont meilleurs ou moins bons que prévu (vert / rouge).",
    actus: "les nouvelles qui comptent, filtrées. Touchez « Urgent » pour l'essentiel.",
    geo: "ce qui se passe dans le monde, ce qui a changé, ce qui est confirmé, et par quels mécanismes cela peut toucher l'économie. Le terminal organise ; vous analysez.",
    macro: "l'économie en chiffres. Une case verte aide la devise, une case rouge la pénalise.",
    carte: "comparer les 8 grandes économies : qui a le plus d'inflation, les taux les plus hauts, la croissance la plus forte.",
    banques: "les banques centrales : leurs taux, leurs prochaines réunions et ce que le marché attend.",
    taux: "que va faire la Fed et que disent les taux ? Des taux réels en hausse pèsent souvent sur l'or ; en baisse, ils le soutiennent.",
    courbes: "l'évolution dans le temps des chiffres qui comptent : choisissez la période, puis passez le doigt sur une courbe pour lire la valeur et la date.",
    saison: "ce que font l'or, les devises, le dollar et les indices chaque mois depuis 20 ans. Une tendance, pas une garantie.",
    cot: "comment les gros acteurs sont placés. Une position extrême peut annoncer un retournement.",
    dmx: "ce que font les petits traders. Quand ils sont presque tous du même côté, le marché part souvent dans l'autre sens.",
    correl: "quels actifs bougent ensemble ou à l'opposé, pour éviter de prendre deux fois le même risque.",
    conf: "tous les arguments pour et contre une paire, réunis en une liste. Ce n'est pas un signal d'achat ou de vente.",
    alertes: "être prévenu au bon moment, même si vous regardez ailleurs (site ouvert).",
    outils: "garder vos notes rapides sur cet appareil.",
    donnees: "l'état du robot : la date de chaque source et ce qui est en panne."
  };

  /* Panneaux ouverts d'office dans chaque branche (les autres sont repliés) */
  var ESS = { matin: ["mbx", "bsum", "veille", "p6mat", "ia", "matin", "bcmp"], direct: ["marches"], or: ["or", "obx", "scorecard"], drivers: ["moteurs", "fstr"], analyse: [], guide: [], calendrier: ["calendrier"], actus: ["analyses"], geo: [], macro: ["indicateurs", "bce34"], carte: ["monde"], banques: ["bcx"], taux: ["pricing", "courbe", "tcx", "cbhawk"], saison: ["saison"], courbes: ["courbes"], cot: ["cqx"], dmx: ["pqx"], correl: ["correl"], conf: [], alertes: [], outils: ["notes"], donnees: ["robot"] };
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
  var WIDE = { mbx: 1, obx: 1, chx: 1, rbx: 1, hmx: 1, alx: 1, hrx: 1, bsx: 1, bsum: 1, veille: 1, bcmp: 1, ia: 1, bce: 1, e19: 1, consensus: 1, ezone: 1, deficits: 1, scenarios: 1, fstr: 1, flux: 1, multi: 1, regime: 1, moteurs: 1, matin: 1, reactions: 1, dotplot: 1, bceproj: 1, cycle: 1, orvol: 1, reserves: 1, force: 1, courbes: 1, indicateurs: 1, calendrier: 1, monde: 1, geopol: 1, maritime: 1, marches: 1, pricing: 1, analyses: 1, videos: 1, robot: 1, saison: 1, heat: 1, or: 1, banques: 1 };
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
    desk: ["QUOTIDIEN", "Trésor US, CBOE, OFR, FRED (robot)"], fedliq: ["HEBDO", "Fed (H.4.1) et FRED, calcul de la liquidité nette (robot)"], cbhist: ["OFFICIEL", "BRI, série quotidienne des taux directeurs (robot)"], probasx: ["QUOTIDIEN", "Central Bank Watch, contrats à terme de taux courts (site tiers)"], cbpath: ["QUOTIDIEN", "Central Bank Watch, chemin des taux réunion par réunion (site tiers)"], rdiff: ["CALCUL", "BRI, Central Bank Watch, clôtures quotidiennes"], cbsurp: ["CALCUL", "BRI, probabilités relevées chaque jour, clôtures quotidiennes"], cbvotes: ["OFFICIEL", "communiqués de la Fed et de la BoE"], rstar: ["TRIMESTRIEL", "Fed de New York (modèle HLW)"], mof: ["OFFICIEL", "ministère des Finances du Japon"], fedspeak: ["CALCUL", "liste officielle de la Fed, discours et presse (robot)"], probasx: ["QUOTIDIEN", "Central Bank Watch, contrats à terme de taux courts (site tiers)"], cbsurp: ["CALCUL", "BRI, probabilités relevées chaque jour, clôtures quotidiennes"], cbvotes: ["OFFICIEL", "communiqués de la Fed et de la BoE"], rstar: ["TRIMESTRIEL", "Fed de New York (modèle HLW)"], mof: ["OFFICIEL", "ministère des Finances du Japon"], fedspeak: ["CALCUL", "liste officielle de la Fed, discours et presse (robot)"], ecarts: ["QUOTIDIEN", "taux directeurs officiels"], saison: ["MENSUEL", "historique 20 ans, recalculé chaque semaine"], calendrier: ["DIFFÉRÉ", "Forex Factory (semaine en cours) et TradingView (semaine suivante) relus à chaque passage du robot ; chiffres réels officiels quand disponibles"],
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
    /* 13 déc. 2026 : rubriques rangées dans l'ordre d'usage d'un trader (prix → agenda → banques centrales → macro → géopolitique),
       pages de Marchés rangées par famille : prix (direct, or, devises, technique) → positions (COT, particuliers) → statistiques */
    { id: "tableau", t: "Tableau de bord", ic: "▣", p: ["", "matin", "conf", "alertes"] },
    { id: "marches", t: "Marchés", ic: "◆", p: ["direct", "charts", "bourse", "heures", "or", "drivers", "analyse", "heatmap", "cot", "dmx", "correl", "saison"] },
    { id: "news", t: "Actualités et calendrier", ic: "▦", p: ["calendrier", "actus", "recherche"] },
    { id: "bc", t: "Banques centrales et taux", ic: "⌂", p: ["banques", "taux"] },
    { id: "macro", t: "Macro", ic: "▤", p: ["macro", "courbes"] },
    { id: "geo", t: "Géopolitique", ic: "⚑", p: ["geo"] },
    { id: "analyses", t: "Analyses et outils", ic: "◎", p: ["alfred", "guide", "outils"] },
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
    Array.prototype.forEach.call(document.querySelectorAll(".main > .grid, .main > .tools, .main > .duo2, .main > .panel, .main > .geox, .main > .duo"), function (x) { x.classList.add("oldwrap"); });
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
      if (id === "actus") pollArtsAll(); /* 18 déc. 2026 : articles en direct dès l'ouverture */
      $("hub").classList.toggle("on", !id); $("hub").style.display = id ? "none" : "";
      BR.forEach(function (b) { $("br-" + b.id).classList.toggle("on", b.id === id); });
      renderSecNav(id); /* étape 3c : sous-pages de la section ouverte, section active dans la barre latérale */
      requestAnimationFrame(function () { var cur = document.querySelector('#bnav a[aria-current="page"]'); if (cur && cur.scrollIntoView) { cur.scrollIntoView({ block: "nearest", inline: "center" }); var ss_ = document.querySelector("#bnav .secsel"), nv_ = $("bnav"); if (ss_ && nv_ && ss_.offsetWidth) { var gap_ = ss_.getBoundingClientRect().right + 6 - cur.getBoundingClientRect().left; if (gap_ > 0) nv_.scrollLeft -= gap_; } } }); /* 20 déc. 2026 (lenteur) : mesuré après l'affichage, plus pendant le changement de page */ /* 16 déc. 2026 : la page en cours ne passe plus sous le choix de section (téléphone) */
      /* 20 déc. 2026 (lenteur au clic) : la page s'affiche tout de suite ; son contenu est mis à jour juste après le premier affichage */
      var heavy = function () { if (curBr !== id) return;
      if (id === "taux" && !rateMinisDone) { rateMinisDone = true; initRateMinis(); }
      if (id === "or") { initGoldSilver(); renderOrVol(); ogRender(); obRender(); }
      if (id === "banques") bcRender();
      if (id === "actus") nwRender();
      if (id === "recherche") rbRender(); /* 19 déc. 2026 : recherche des banques (refonte Trade Sider) */
      if (id === "drivers" || id === "matin" || id === "geo") p6Render(id);
      if (id === "taux") tcRender();
      if (id === "analyse") loadTa();
      if (id === "heatmap") { loadTa(); hmRender(); }
      if (id === "alfred") alRender();
      if (id === "bourse") bsRender(); /* 28 déc. 2026 : probabilités de taux et indices boursiers */
      if (id === "heures") hrRender(); /* 19 déc. 2026 : heures des marchés (refonte Trade Sider) */ /* 19 déc. 2026 : Alfred (refonte Trade Sider) */ /* 19 déc. 2026 : heatmaps (refonte Trade Sider) */
      if (id === "courbes") renderCourbes();
      if (id === "macro") mcxRender(true); /* 14 déc. 2026 : onglets Vue d'ensemble / Comparateur */
      if (id === "geo") { loadGJ(); loadAIS(); renderGeoX(); }
      if (id === "drivers") dxRender();
      if (id === "correl") cxRender();
      if (id === "saison") snRender();
      if (id === "cot") cqRender();
      if (id === "dmx") { pqRender(); pqPoll(); }
      if (id === "direct") { lvRender(); lvPollI(true); }
      if (id === "charts") chRender(); /* 19 déc. 2026 : page Charts (refonte Trade Sider) */
      if (id === "matin") { loadIA(); mbRender(); } /* l'analyse IA n'est téléchargée qu'à l'ouverture de cette branche : zéro coût au démarrage */
      var bb = BR.filter(function (x) { return x.id === id; })[0]; if (bb && bb.blocks) setTimeout(function () { bb.blocks.forEach(renderDashBlock); }, 0);
      if (id === "taux") renderPricing();
      if (id === "taux" || id === "direct") setTimeout(refreshMinis, 80);
      if (!id) renderHub();
      setTimeout(function () { window.dispatchEvent(new Event("resize")); }, 60); /* redessine les graphiques qui étaient cachés */
      countUp(id ? $("br-" + id) : $("hub"));
      };
      requestAnimationFrame(function () { setTimeout(heavy, 0); });
      /* 20 déc. 2026 : apparition des blocs un par un retirée (effet ressenti comme une lenteur) */
    };
    if (false && document.startViewTransition) { /* 20 déc. 2026 : glissement de page retiré à la demande de l'utilisateur (terminal ressenti lent au clic) */ /* 20 déc. 2026 : pas de glissement de page en thème clair (la capture de la page ignore l'inversion des couleurs : l'écran foncait un instant au clic) */ var vt = document.startViewTransition(apply), q_ = function () {}; if (vt) { if (vt.ready) vt.ready.catch(q_); if (vt.finished) vt.finished.catch(q_); if (vt.updateCallbackDone) vt.updateCallbackDone.catch(q_); } } else apply();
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
    var E = (CAL() && CAL().events) || [], now = Date.now();
    return E.filter(function (e) { var x = Date.parse(e.d); return calOk(e) && (e.i === "High" || e.i === "Medium") && x > now - 5 * 6e4; }).sort(function (a, b) { return Date.parse(a.d) - Date.parse(b.d); }).slice(0, n);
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
  /* alertes envoyées aussi par e-mail (7 déc. 2026) : le relais écrit à l'adresse Gmail du propriétaire (secrets GitHub), jamais ailleurs */
  /* 14 déc. 2026 (demande de l'utilisateur) : e-mails supprimés pour l'instant ; alertes sur le téléphone (ntfy) seulement. Pour les remettre : ALMAIL_OFF = false */
  var ALMAIL_OFF = true, ALMAIL = { on: false, st: "" };
  try { ALMAIL.on = !ALMAIL_OFF && localStorage.getItem("mf-almail") !== "0"; } catch (e) { /* facultatif */ }
  function alertMail(title, body, test) {
    if (!ALMAIL.on && !test) return;
    try {
      fetch("https://macro-agent.philippembulu1.workers.dev/mail", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ t: title, b: body + "\n\nHeure : " + new Date().toLocaleString("fr-FR", { timeZone: KIN }) + " (Kinshasa)" }) })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { ALMAIL.st = r.ok ? "E-mail envoyé " + new Date().toLocaleTimeString("fr-FR", { timeZone: KIN, hour: "2-digit", minute: "2-digit" }) + "." : "E-mail non envoyé : " + (j.error || "erreur " + r.status); var el = $("almailSt"); if (el) el.textContent = ALMAIL.st; }); })
        .catch(function () { ALMAIL.st = "E-mail non envoyé : relais injoignable."; var el = $("almailSt"); if (el) el.textContent = ALMAIL.st; });
    } catch (e) { /* hors ligne */ }
  }
  function alertFire(title, body) { notify(title, body); alertMail(title, body); }
  document.addEventListener("change", function (e) { if (e.target && e.target.dataset && e.target.dataset.almail) { ALMAIL.on = e.target.checked; try { localStorage.setItem("mf-almail", ALMAIL.on ? "1" : "0"); } catch (x) { /* facultatif */ } } });
  document.addEventListener("click", function (e) { var b = e.target.closest && e.target.closest("[data-almailt]"); if (!b) return; var el = $("almailSt"); if (el) el.textContent = "Envoi…"; alertMail("E-mail de test", "Si vous lisez ceci, les alertes du terminal arrivent bien dans votre boîte Gmail.", true); });
  function checkAlerts() {
    var now = Date.now(), changed = false;
    ALERTS.forEach(function (a) {
      if (a.k === "px") {
        var q = LIVE.q[a.s], via = "";
        /* 8 déc. 2026 : or sans cours direct → repli sur le jeton PAXG (Binance), s'il a moins de 5 min */
        if ((!q || !liveFresh(q)) && a.s === "XAU=" && state.goldLive && state.gold && state.gold.length && now - (state.goldTs || 0) < 3e5) { q = { v: state.gold[state.gold.length - 1].c }; via = ", via PAXG"; }
        if (!q || (!via && !liveFresh(q)) || a.done) return;
        if ((a.dir === "up" && q.v >= a.v) || (a.dir === "down" && q.v <= a.v)) { a.done = now; changed = true; alertFire("Alerte prix", alertDesc(a) + " (" + fmtN(q.v, (liveDef(a.s) || [0, 0, 2])[2]) + via + ")"); }
      } else if (a.k === "cal") {
        nextEvents(10).filter(function (e) { return e.i === "High"; }).forEach(function (e) {
          var x = Date.parse(e.d), key = e.c + e.t + e.d; a.seen = a.seen || [];
          if (x - now > 0 && x - now <= a.v * 6e4 && a.seen.indexOf(key) < 0) { a.seen.push(key); a.seen = a.seen.slice(-40); changed = true; alertFire("Annonce dans " + Math.round((x - now) / 6e4) + " min", e.c + " · " + e.t); }
        });
      } else if (a.k === "bias") {
        var r = mkDrv(DRV_MK.filter(function (m) { return m.id === a.s; })[0]); if (!r) return;
        if (a.last && a.last !== r.bias) { alertFire("Changement de biais", r.mk.t + " : " + a.last + " → " + r.bias + " (confiance " + r.conf + " %)"); changed = true; }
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
      '<div class="almail"' + (ALMAIL_OFF ? " hidden" : "") + '><label class="chk"><input type="checkbox" data-almail="1"' + (ALMAIL.on ? " checked" : "") + '> Recevoir aussi chaque alerte par e-mail (Gmail)</label> <button type="button" class="btn" data-almailt="1">Envoyer un e-mail de test</button> <small id="almailSt" class="hint">' + esc(ALMAIL.st) + "</small></div>" +
      '<p class="hint">Vérifiées toutes les 30 s tant que le site ou l\'application Windows est ouvert. Enregistrées sur cet appareil. Les alertes du robot (géopolitique, flashs, gazoducs, driver dominant) arrivent sur le téléphone (appli ntfy) même site fermé.</p>';
  }

