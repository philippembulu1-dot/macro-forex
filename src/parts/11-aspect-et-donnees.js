  /* ---------- Aspect du terminal, version 3 (7 déc. 2026) ----------
     Barre latérale refaite (logo, icônes, section active), bloc « état du terminal » (heure de Kinshasa, places ouvertes,
     âge des données, compte à rebours de la prochaine relecture automatique), barre de progression et effets d'entrée
     à chaque changement de page, éclair vert / rouge sur les cours qui changent. Rien n'est retiré : seul l'aspect change. */
  var MFR = { t: Date.now(), ok: 0 };
  var MF_IC = {
    tableau: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    macro: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    bc: '<path d="M3 10l9-6 9 6M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 21h18"/>',
    marches: '<path d="M7 3v4M7 17v4M17 6v3M17 15v4"/><rect x="5" y="7" width="4" height="10" rx="1"/><rect x="15" y="9" width="4" height="6" rx="1"/>',
    geo: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.7 3.9 5.7 3.9 9s-1.3 6.3-3.9 9c-2.6-2.7-3.9-5.7-3.9-9S9.4 5.7 12 3z"/>',
    news: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M7 14h4M7 17h7"/>',
    analyses: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/>',
    sources: '<path d="M12 3l8 3v6c0 4.5-3.3 8.3-8 9-4.7-.7-8-4.5-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>'
  };
  function mfIcon(id) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + (MF_IC[id] || MF_IC.tableau) + "</svg>"; }
  /* places ouvertes : heures usuelles en UTC (Sydney 21-6, Tokyo 0-9, Londres 7-16, New York 12-21), forex fermé du vendredi 21 h au dimanche 21 h UTC */
  function mfSessions() {
    var d = new Date(), h = d.getUTCHours() + d.getUTCMinutes() / 60, w = d.getUTCDay();
    if (w === 6 || (w === 5 && h >= 21) || (w === 0 && h < 21)) return null;
    var S = [["Sydney", 21, 6], ["Tokyo", 0, 9], ["Londres", 7, 16], ["New York", 12, 21]];
    return S.filter(function (s) { return s[1] < s[2] ? h >= s[1] && h < s[2] : h >= s[1] || h < s[2]; }).map(function (s) { return s[0]; });
  }
  function mfAgo(ms) { if (!(ms >= 0)) return "–"; var m = Math.round(ms / 60000); return m < 1 ? "à l'instant" : m < 60 ? "il y a " + m + " min" : "il y a " + Math.floor(m / 60) + " h " + String(m % 60).padStart(2, "0"); }
  function mfState() {
    var now = Date.now(), gen = AUTO && AUTO.generated ? Date.parse(AUTO.generated) : NaN, age = now - gen, next = Math.max(0, MFR.t + 300000 - now);
    var s = mfSessions(), lv = typeof LIVE !== "undefined" && LIVE.at ? now - LIVE.at : NaN;
    var st = isNaN(age) ? "wait" : age < 45 * 60e3 ? "ok" : age < 3 * 3600e3 ? "old" : "ko";
    return { st: st, age: age, next: next, s: s, lv: lv };
  }
  function mfFoot() {
    var x = mfState(), el = $("mfFoot"), ch = $("mfChip"), mm = Math.floor(x.next / 60000) + ":" + String(Math.floor(x.next / 1000) % 60).padStart(2, "0");
    var lab = { ok: "Données à jour", old: "Données en retard", ko: "Données anciennes", wait: "Chargement des données" }[x.st];
    if (el) el.innerHTML = '<div class="mff-clk"><b class="num">' + new Date().toLocaleTimeString("fr-FR", { timeZone: KIN, hour: "2-digit", minute: "2-digit", second: "2-digit" }) + "</b><small>Kinshasa · " + new Date().toLocaleDateString("fr-FR", { timeZone: KIN, weekday: "short", day: "numeric", month: "short" }) + "</small></div>" +
      '<div class="mff-row"><i class="mfd ' + (x.s && x.s.length ? "ok" : "off") + '"></i><span>' + (x.s === null ? "Forex fermé (week-end)" : x.s.length ? "Ouvert : " + x.s.join(", ") : "Entre deux séances") + "</span></div>" +
      '<div class="mff-row"><i class="mfd ' + x.st + '"></i><span>' + lab + " · robot " + mfAgo(x.age) + "</span></div>" +
      '<div class="mff-row"><i class="mfd ' + (x.lv < 180e3 ? "ok" : "off") + '"></i><span>Cours relus ' + (isNaN(x.lv) ? "–" : mfAgo(x.lv).replace("à l'instant", "à l'instant")) + "</span></div>" +
      '<div class="mff-next"><span>Relecture automatique dans <b class="num">' + mm + '</b></span><button type="button" data-mfnow="1" title="Relire toutes les données maintenant">↻</button></div><div class="mff-bar"><i style="width:' + (100 - x.next / 3000).toFixed(1) + '%"></i></div>';
    if (ch) { ch.className = "mfchip " + x.st; ch.innerHTML = '<i class="mfd ' + x.st + '"></i><span>' + lab + '</span><b class="num">' + mm + "</b>"; ch.title = lab + " (robot " + mfAgo(x.age) + "). Relecture automatique dans " + mm + " ; toucher pour relire maintenant."; }
  }
  function mfRefreshNow() {
    MFR.t = Date.now(); var f = $("mfFoot"); if (f) { f.classList.remove("mf-pulse"); void f.offsetWidth; f.classList.add("mf-pulse"); }
    try { loadAuto(); } catch (e) { /* relecture impossible */ } try { loadCalF(); } catch (e) { /* idem */ } try { pollLive(); } catch (e) { /* idem */ } try { refreshGold(); } catch (e) { /* idem */ }
    mfFoot();
  }
  function mfShell() {
    var side = document.querySelector(".side-in");
    if (side) {
      side.innerHTML = '<a class="mfbrand" href="#/" aria-label="Macro Forex, tableau de bord"><span class="mflogo" aria-hidden="true"><svg viewBox="0 0 32 32"><rect x="5" y="14" width="5" height="11" rx="1.5"/><rect x="13.5" y="7" width="5" height="18" rx="1.5"/><rect x="22" y="11" width="5" height="10" rx="1.5"/><path d="M7.5 9v5M16 3v4M24.5 6v5M7.5 25v3M16 25v3M24.5 21v4"/></svg></span><span><b>Macro Forex</b><small>Terminal or et devises</small></span></a>' +
        '<div class="mfgrp">Navigation</div>' +
        SECT.map(function (s) { return '<a href="#/' + s.p[0] + '" data-sec="' + s.id + '" class="mfnav"><span class="mfic">' + mfIcon(s.id) + "</span><span class=\"mft\">" + s.t + '</span><small class="secn">' + s.p.length + "</small></a>"; }).join("") +
        '<div class="mffoot" id="mfFoot" aria-live="off"></div>';
    }
    var top = document.querySelector("header.top");
    var tb = top && top.querySelector(".brand"); if (tb) tb.innerHTML = '<span class="mflogo" aria-hidden="true"><svg viewBox="0 0 32 32"><rect x="5" y="14" width="5" height="11" rx="1.5"/><rect x="13.5" y="7" width="5" height="18" rx="1.5"/><rect x="22" y="11" width="5" height="10" rx="1.5"/><path d="M7.5 9v5M16 3v4M24.5 6v5M7.5 25v3M16 25v3M24.5 21v4"/></svg></span>Macro Forex';
    if (top && !$("mfChip")) { var c = document.createElement("button"); c.type = "button"; c.id = "mfChip"; c.className = "mfchip"; c.setAttribute("data-mfnow", "1"); top.insertBefore(c, $("status")); }
    /* 13 déc. 2026 : en-tête sur une ligne, façon terminal : heure · recherche · état des données · FR · thème
       (les boutons FR et thème flottaient en bas à gauche et cachaient l'horloge du menu) */
    if (top) {
      top.classList.add("mftop");
      var cb = document.querySelector(".main > .cmdbar"); if (cb) top.insertBefore(cb, $("clocks") ? $("clocks").nextSibling : null);
      var tools = $("mfTools"); if (!tools) { tools = document.createElement("div"); tools.id = "mfTools"; tools.className = "mftools"; top.appendChild(tools); }
      ["trBtn", "thBtn"].forEach(function (id) { var b = $(id); if (b && b.parentNode !== tools) tools.appendChild(b); });
    }
    if (!$("mfProg")) { var p = document.createElement("div"); p.id = "mfProg"; p.setAttribute("aria-hidden", "true"); document.body.appendChild(p); }
    var tn = document.querySelector(".tapenote"); if (tn) { tn.title = "Toucher pour lire l'explication en entier"; tn.addEventListener("click", function () { tn.classList.toggle("open"); }); }
    try { var cur = (/^#\/([\w-]*)/.exec(location.hash || "") || [])[1] || ""; renderSecNav(cur); } catch (e) { /* navigation pas encore prête */ }
    mfFoot(); setInterval(function () { if (!document.hidden) mfFoot(); }, 1000);
  }
  document.addEventListener("click", function (e) { var b = e.target.closest && e.target.closest("[data-mfnow]"); if (b) mfRefreshNow(); });
  /* chaque relecture automatique des données repart le compte à rebours */
  var mfLoadAuto0 = loadAuto;
  loadAuto = function () { MFR.t = Date.now(); var f = $("mfFoot"); if (f) { f.classList.remove("mf-pulse"); void f.offsetWidth; f.classList.add("mf-pulse"); } return mfLoadAuto0.apply(this, arguments); };
  /* ---------- Économie de données mobiles (8 déc. 2026) ----------
     Le robot publie data/version.json (empreinte de chaque fichier, quelques centaines d'octets). Avant de relire un gros fichier
     (macro.json 690 Ko, journal géopolitique, AIS, calendrier), le site compare son empreinte : identique = rien n'est téléchargé.
     Sans version.json (site local, panne), tout marche comme avant. */
  var DV = { at: 0, p: null, ld: {} };
  function dvGet() {
    if (DV.p && Date.now() - DV.at < 45e3) return DV.p; DV.at = Date.now();
    var u = AUTO_URLS[0]; if (!/raw\.githubusercontent\.com/.test(u)) return (DV.p = Promise.resolve(null));
    DV.p = fetch(u.replace("macro.json", "version.json") + "?t=" + Math.floor(Date.now() / 3e4), { cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { return j && j.f || null; }).catch(function () { return null; });
    return DV.p;
  }
  function dvWrap(name, fn, has) {
    return function () {
      var self = this, a = arguments;
      return dvGet().then(function (v) {
        var k = v && v[name]; if (k && DV.ld[name] === k && has()) return;
        var r = fn.apply(self, a); if (!r || typeof r.then !== "function") return r;
        return r.then(function (x) { if (k && has()) DV.ld[name] = k; return x; });
      });
    };
  }
  loadAuto = dvWrap("macro.json", loadAuto, function () { return !!AUTO && !autoErr; });
  loadGJ = dvWrap("geo-journal.json", loadGJ, function () { return !!GJ; });
  loadAIS = dvWrap("ais.json", loadAIS, function () { return !!AIS; });
  loadCalF = dvWrap("calendar.json", loadCalF, function () { return !!CALF; });
  /* entrée dans une page : barre de progression en haut, titre qui se dévoile, trait doré, blocs qui montent (déjà en place) */
  window.addEventListener("hashchange", function () {
    var p = $("mfProg"); if (p) { p.classList.remove("go"); void p.offsetWidth; p.classList.add("go"); }
    if (CALM) return;
    var want = ((/^#\/([\w-]*)/.exec(location.hash || "") || [])[1] || ""), tries = 0;
    var go = function () {
      var en = want ? $("br-" + want) : $("hub");
      if (!en || (want ? !en.classList.contains("on") : en.style.display === "none")) { if (tries++ < 40) setTimeout(go, 25); return; } /* la page est affichée après la transition */
      en.classList.remove("mf-enter"); void en.offsetWidth; en.classList.add("mf-enter");
      clearTimeout(en.__mfT); en.__mfT = setTimeout(function () { en.classList.remove("mf-enter"); }, 1400);
    };
    setTimeout(go, 20);
  });
  /* éclair sur un cours qui change (bande des cours, direct, chiffres clés du tableau de bord, tuiles de cours) */
  var TKV = {}, TK_SEL = "#tape .t, #liveBar .li, .dk-p, .qt", tkRaf = 0;
  function tkNum(s) { var t = String(s || "").replace(/−/g, "-").replace(/[\s\u202f\u00a0]/g, ""), m = /-?\d[\d.,]*/.exec(t); if (!m) return null; var x = m[0]; x = x.indexOf(",") >= 0 ? x.replace(/\./g, "").replace(",", ".") : x; var v = parseFloat(x); return isNaN(v) ? null : v; }
  function tkScan() {
    tkRaf = 0;
    Array.prototype.forEach.call(document.querySelectorAll(TK_SEL), function (el) {
      var lab = el.querySelector("b, small"), val = el.matches("#tape .t, #liveBar .li") ? el.querySelector("span") : el.querySelector("b.num, b");
      if (!lab || !val || lab === val) return;
      var key = (el.closest("[id]") || {}).id + "|" + lab.textContent.trim(), v = (val.__cu ? val.__cuT : val.textContent).trim(), old = TKV[key]; TKV[key] = v;
      if (old === undefined || old === v || CALM) return;
      var a = tkNum(old), b = tkNum(v); if (a === null || b === null || a === b) return;
      val.classList.remove("tk-up", "tk-dn"); void val.offsetWidth; val.classList.add(b > a ? "tk-up" : "tk-dn");
    });
  }
  if ("MutationObserver" in window) new MutationObserver(function () { if (!tkRaf) tkRaf = requestAnimationFrame(tkScan); }).observe(document.body, { childList: true, subtree: true });
  mfShell();

  /* Avis de mise à jour (2 déc. 2026) : chaque version du site porte un numéro (APP_BUILD, changé à chaque envoi).
     Toutes les 2 minutes et au retour sur l'application, on relit le programme en ligne ; si son numéro est plus récent,
     un bandeau « Mettre à jour » apparaît. Le bouton vide les mémoires de l'appareil (caches, service) puis recharge. */
  var APP_BUILD = "2026-12-13T11:14:42"; window.MF_BUILD = APP_BUILD; /* lu par l'application Windows pour savoir si la page affichée est à jour */
  function mfUpdNow() {
    var b = document.getElementById("mfUpd"); if (b) b.querySelector("button").textContent = "Mise à jour…";
    var jobs = [];
    try { if (window.caches) jobs.push(caches.keys().then(function (ks) { return Promise.all(ks.map(function (k) { return caches.delete(k); })); })); } catch (x) { /* facultatif */ }
    try { if (navigator.serviceWorker) jobs.push(navigator.serviceWorker.getRegistrations().then(function (rs) { return Promise.all(rs.map(function (r) { return r.unregister(); })); })); } catch (x) { /* facultatif */ }
    ["./", "index.html", "src/app.js", "styles/app.css"].forEach(function (u) { jobs.push(fetch(u, { cache: "reload" }).catch(function () { })); });
    try { sessionStorage.setItem("mf-swr", "1"); } catch (x) { /* facultatif */ }
    /* 13 déc. 2026 : adresse nouvelle (?v=…) au lieu d'un simple rechargement : le serveur de GitHub doit alors servir la page à jour,
       qui appelle le programme et le style avec le nouveau numéro de version (sinon l'ancienne copie pouvait revenir pendant 10 min) */
    Promise.all(jobs).catch(function () { }).then(function () { location.replace(location.pathname + "?v=" + Date.now() + location.hash); });
  }
  try { if (/[?&]v=\d+/.test(location.search)) history.replaceState(null, "", location.pathname + location.hash); } catch (x) { /* facultatif */ }
  function mfUpdShow(v) {
    if (document.getElementById("mfUpd")) return;
    var b = document.createElement("div"); b.id = "mfUpd"; b.setAttribute("role", "status");
    b.style.cssText = "position:fixed;left:12px;right:12px;bottom:12px;z-index:99999;background:#131316;color:#ece8dc;border:1px solid #f2b01e;border-radius:12px;padding:12px 16px;display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap;font:14px var(--font-body,system-ui);box-shadow:0 10px 30px rgba(0,0,0,.5)";
    b.innerHTML = '<span><b style="color:#f2b01e">Nouvelle version du terminal disponible</b> (' + v + "). Touchez « Mettre à jour » pour l'afficher.</span><span style=\"display:flex;gap:8px\"><button type=\"button\" style=\"background:#f2b01e;color:#060607;border:0;border-radius:8px;padding:8px 16px;font:inherit;font-weight:600;cursor:pointer\">Mettre à jour</button><a href=\"#\" style=\"color:#8d877a;align-self:center\">plus tard</a></span>";
    b.querySelector("button").addEventListener("click", mfUpdNow);
    b.querySelector("a").addEventListener("click", function (e) { e.preventDefault(); b.remove(); mfUpdLater = Date.now(); });
    document.body.appendChild(b);
  }
  var mfUpdLater = 0;
  function mfUpdCheck() {
    if (document.hidden || Date.now() - mfUpdLater < 15 * 6e4 || !/^https?:$/.test(location.protocol)) return;
    fetch("build.json?b=" + Date.now(), { cache: "no-store" }).then(function (r) { return r.ok ? r.text() : ""; }).then(function (t) {
      /* 8 déc. 2026 : build.json (quelques octets) au lieu de tout app.js (550 Ko toutes les 2 min) */
      var m = /"b": *"([^"]+)"/.exec(t || ""); if (m && m[1] > APP_BUILD) mfUpdShow(m[1]);
    }).catch(function () { });
  }
  setTimeout(mfUpdCheck, 8000); setInterval(mfUpdCheck, 2 * 6e4);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) mfUpdCheck(); });
  /* Application installable : mémoire de l'appareil (sw.js) + prévenir quand du neuf est arrivé */
  (function () {
    if (!("serviceWorker" in navigator) || !/^(https:|http:)$/.test(location.protocol) || (location.protocol === "http:" && location.hostname !== "localhost")) return;
    window.addEventListener("load", function () { setTimeout(function () { navigator.serviceWorker.register("sw.js").catch(function () { }); }, 1500); });
    /* 30 nov. 2026 : quand une nouvelle version du service prend la main, la page se recharge une fois d'elle-même (plus besoin de F5 deux fois) */
    var hadCtl = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener("controllerchange", function () { if (!hadCtl) { hadCtl = true; return; } try { if (sessionStorage.getItem("mf-swr") === "1") return; sessionStorage.setItem("mf-swr", "1"); } catch (x) { /* facultatif */ } location.reload(); });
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
  /* 8 déc. 2026 (étape 5) : anciennes courbes SVG à axe de dates redessinées avec uPlot (anaChart, charte docs/DESIGN.md).
     Le SVG d'origine reste dans la page, caché (le programme le retrouve par son id à chaque mise à jour) ; la courbe uPlot est posée juste après. */
  function svgUp(svg, series, opt) {
    if (!svg || !svg.parentNode || typeof anaChart !== "function") return false;
    var d = svg.nextElementSibling; if (!d || !d.classList.contains("svgup")) { d = document.createElement("div"); d.className = "svgup"; svg.parentNode.insertBefore(d, svg.nextSibling); }
    svg.style.display = "none";
    var fixD = function (x) { x = String(x); return /^\d{4}-\d{2}$/.test(x) ? x + "-15" : x; };
    anaChart(d, series.map(function (z) { var o = {}; for (var k in z) o[k] = z[k]; o.pts = z.pts.filter(function (p) { return p[1] !== null && p[1] !== undefined && !isNaN(p[1]); }).map(function (p) { return [fixD(p[0]), p[1]]; }); return o; }), opt || {});
    return true;
  }
})();
