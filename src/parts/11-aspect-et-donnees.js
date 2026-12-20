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
    var clk_ = new Date().toLocaleTimeString("fr-FR", { timeZone: KIN, hour: "2-digit", minute: "2-digit", second: "2-digit" }), bar_ = (100 - x.next / 3000).toFixed(1) + "%";
    /* 20 déc. 2026 (lenteur) : le pied du menu et la pastille étaient reconstruits chaque seconde (tout le bloc effacé puis recréé) ;
       on ne change plus que l'heure, le compte à rebours et la barre, et on reconstruit seulement quand un état change */
    var foot_ = '<div class="mff-clk"><b class="num">@@C@@</b><small>Kinshasa · ' + new Date().toLocaleDateString("fr-FR", { timeZone: KIN, weekday: "short", day: "numeric", month: "short" }) + "</small></div>" +
      '<div class="mff-row"><i class="mfd ' + (x.s && x.s.length ? "ok" : "off") + '"></i><span>' + (x.s === null ? "Forex fermé (week-end)" : x.s.length ? "Ouvert : " + x.s.join(", ") : "Entre deux séances") + "</span></div>" +
      '<div class="mff-row"><i class="mfd ' + x.st + '"></i><span>' + lab + " · robot " + mfAgo(x.age) + "</span></div>" +
      '<div class="mff-row"><i class="mfd ' + (x.lv < 180e3 ? "ok" : "off") + '"></i><span>Cours relus ' + (isNaN(x.lv) ? "–" : mfAgo(x.lv).replace("à l'instant", "à l'instant")) + "</span></div>" +
      (typeof MFO !== "undefined" && MFO && MFO.msg ? '<div class="mff-row mff-ord"><i class="mfd ' + MFO.cls + '"></i><span>' + MFO.msg + "</span></div>" : "") +
      '<div class="mff-next"><span>Relecture automatique dans <b class="num">@@M@@</b></span><button type="button" data-mfnow="1" title="Relire toutes les données maintenant">↻</button></div><div class="mff-bar"><i style="width:@@B@@"></i></div>';
    if (el) { if (el.__k !== foot_) { el.__k = foot_; el.innerHTML = foot_.replace("@@C@@", clk_).replace("@@M@@", mm).replace("@@B@@", bar_); }
      else { var q1 = el.querySelector(".mff-clk b"), q2 = el.querySelector(".mff-next b"), q3 = el.querySelector(".mff-bar i"); if (q1 && q1.textContent !== clk_) q1.textContent = clk_; if (q2 && q2.textContent !== mm) q2.textContent = mm; if (q3) q3.style.width = bar_; } }
    if (ch) { var ck_ = x.st + "|" + lab; if (ch.__k !== ck_) { ch.__k = ck_; ch.className = "mfchip " + x.st; ch.innerHTML = '<i class="mfd ' + x.st + '"></i><span>' + lab + '</span><b class="num">' + mm + "</b>"; } else { var cb_ = ch.querySelector("b.num"); if (cb_ && cb_.textContent !== mm) cb_.textContent = mm; } ch.title = lab + " (robot " + mfAgo(x.age) + "). Relecture automatique dans " + mm + " ; toucher pour relire maintenant."; }
  }
  function mfRefreshNow() {
    MFR.t = Date.now(); var f = $("mfFoot"); if (f) { f.classList.remove("mf-pulse"); void f.offsetWidth; f.classList.add("mf-pulse"); }
    mfOrdered("bouton"); /* 13 déc. 2026 : relecture dans l'ordre, avec reprise automatique (plus bas) */
    mfFoot();
  }
  /* 20 déc. 2026 : application Windows 2.2 sans barre de titre grise : laisser la place aux boutons de la fenêtre (en haut à droite) */
  function wcoApply() {
    var o = navigator.windowControlsOverlay, on = !!(o && o.visible), H = document.documentElement; H.classList.toggle("mf-wco", on); if (!on) return;
    var r = o.getTitlebarAreaRect(), z = parseFloat(H.style.zoom) || 1, right = Math.max(0, window.innerWidth - (r.x + r.width));
    H.style.setProperty("--wco-r", Math.ceil((right + 12) / z) + "px"); H.style.setProperty("--wco-h", Math.ceil((r.height || 36) / z) + "px");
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
      ["dnBtn", "trBtn", "thBtn"].forEach(function (id) { var b = $(id); if (b && b.parentNode !== tools) tools.appendChild(b); });
      wcoApply(); window.addEventListener("resize", wcoApply);
      if (navigator.windowControlsOverlay) navigator.windowControlsOverlay.addEventListener("geometrychange", wcoApply);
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
      en.classList.remove("mf-enter"); void en.offsetWidth; en.classList.add("mf-enter"); try { mfDrawIn(en, want); } catch (e) { /* décor seulement */ }
      clearTimeout(en.__mfT); en.__mfT = setTimeout(function () { en.classList.remove("mf-enter"); }, 1400);
    };
    setTimeout(go, 20);
  });
  /* 20 déc. 2026 : effets au toucher sur tout le terminal. Une onde dorée part du doigt ou de la souris, le bord de l'objet s'allume,
     et les onglets, choix et liens du menu lancent quelques étincelles. Tout est dessiné sur un calque à part (#mfFx) : l'objet touché n'est jamais modifié
     (pas de changement de taille ni de mise en page). Rien si l'appareil demande de réduire les animations. */
  (function () {
    if (CALM) return;
    var SEL = "button, a[href], [role=button], summary, label.chk, .tile, .tilecard, .stat, [data-det], [data-go], .mbev, .hubt, .nwit, .chk";
    var SPK = ".seg button, .gxtabs button, [aria-pressed], .side a, .bnav a, .mfchip, .chlist button";
    var layer = null;
    function lay() { if (!layer || !layer.parentNode) { layer = document.createElement("div"); layer.id = "mfFx"; layer.setAttribute("aria-hidden", "true"); document.body.appendChild(layer); } return layer; }
    document.addEventListener("pointerdown", function (e) {
      if (e.button > 0) return;
      var el = e.target.closest && e.target.closest(SEL); if (!el || el.closest("input, textarea, select, canvas, .uplot, [contenteditable], #mfFx")) return;
      var r = el.getBoundingClientRect(); if (!r.width || !r.height || r.width * r.height > innerWidth * innerHeight * 0.35) return;
      var z = parseFloat(document.documentElement.style.zoom) || 1, L = lay();
      var box = document.createElement("div"), d = Math.max(r.width, r.height) * 2.6 / z, x = (e.clientX - r.left) / z, y = (e.clientY - r.top) / z;
      box.className = "mffx-box"; box.style.cssText = "left:" + (r.left / z) + "px;top:" + (r.top / z) + "px;width:" + (r.width / z) + "px;height:" + (r.height / z) + "px;border-radius:" + getComputedStyle(el).borderRadius;
      box.innerHTML = '<i class="mffx-w" style="left:' + (x - d / 2) + "px;top:" + (y - d / 2) + "px;width:" + d + "px;height:" + d + 'px"></i>';
      L.appendChild(box); setTimeout(function () { box.remove(); }, 700);
      if (el.matches(SPK)) {
        var cx = e.clientX / z, cy = e.clientY / z, n = 9;
        for (var k = 0; k < n; k++) {
          var a = (k / n) * Math.PI * 2 + Math.random() * 0.5, dist = 18 + Math.random() * 16, sp = document.createElement("i");
          sp.className = "mffx-s"; sp.style.cssText = "left:" + cx + "px;top:" + cy + "px;--dx:" + (Math.cos(a) * dist).toFixed(1) + "px;--dy:" + (Math.sin(a) * dist).toFixed(1) + "px;animation-delay:" + (Math.random() * 40).toFixed(0) + "ms";
          L.appendChild(sp); (function (s) { setTimeout(function () { s.remove(); }, 700); })(sp);
        }
      }
    }, { passive: true });
  })();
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

  /* ---------- Aspect du terminal, version 4 « Trade Sider » (19 déc. 2026, étape 1 de la refonte) ----------
     Demande de l'utilisateur : même aspect que le terminal Trade Sider (vidéo et captures étudiées le 19 déc.). Menu fixe à
     gauche avec TOUTES les pages rangées par groupes (page ouverte surlignée en doré), bouton menu sur téléphone, bandeau
     LIVE + places de marché, éclair doré à chaque clic. Rien n'est retiré : seul l'aspect change (docs/DESIGN.md). */
  function tsSide() {
    var side = document.querySelector(".side-in"); if (!side) return;
    var foot = $("mfFoot"), brand = side.querySelector(".mfbrand");
    var html = SECT.map(function (s) {
      return '<div class="tsgrp">' + s.t + "</div>" + s.p.map(function (id) {
        return '<a href="#/' + id + '" class="tsnav" data-pg="' + id + '" data-sec="' + s.id + '"><i class="tsb" aria-hidden="true"></i><span>' + esc(pageName(id)) + "</span></a>";
      }).join("");
    }).join("");
    var box = document.createElement("div"); box.className = "tsnavs"; box.innerHTML = html;
    Array.prototype.forEach.call(side.querySelectorAll(".mfgrp, a.mfnav"), function (x) { x.remove(); });
    side.insertBefore(box, foot || null);
    if (brand && brand.nextSibling !== box) side.insertBefore(brand, box);
  }
  function tsMark(id) {
    Array.prototype.forEach.call(document.querySelectorAll(".side-in a.tsnav"), function (a) { a.setAttribute("aria-current", a.getAttribute("data-pg") === id ? "page" : "false"); });
  }
  var tsRSN = renderSecNav;
  renderSecNav = function (id) { tsRSN(id); tsMark(id); };
  /* menu sur téléphone : bouton dans l'en-tête, le menu glisse depuis la gauche, voile sombre derrière */
  function tsMenuBtn() {
    var top = document.querySelector("header.top"); if (!top || $("tsMenu")) return;
    var b = document.createElement("button"); b.type = "button"; b.id = "tsMenu"; b.className = "tsmenu"; b.setAttribute("aria-label", "Ouvrir le menu"); b.setAttribute("aria-expanded", "false");
    b.innerHTML = "<i></i><i></i><i></i>"; top.insertBefore(b, top.firstChild);
    var veil = document.createElement("div"); veil.id = "tsVeil"; veil.className = "tsveil"; veil.setAttribute("aria-hidden", "true"); (document.querySelector(".shell") || document.body).appendChild(veil); /* même empilement que le menu (sinon le voile passe devant) */
  }
  function tsNav(open) {
    document.documentElement.classList.toggle("ts-navopen", open);
    var b = $("tsMenu"); if (b) { b.setAttribute("aria-expanded", open ? "true" : "false"); b.setAttribute("aria-label", open ? "Fermer le menu" : "Ouvrir le menu"); }
  }
  document.addEventListener("click", function (e) {
    var t = e.target;
    if (t.closest && t.closest("#tsMenu")) { tsNav(!document.documentElement.classList.contains("ts-navopen")); return; }
    if (t.closest && (t.closest("#tsVeil") || t.closest(".side-in a"))) tsNav(false);
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && document.documentElement.classList.contains("ts-navopen")) tsNav(false); });
  /* bandeau : état du direct + places de marché (heures usuelles en UTC ; forex fermé du vendredi 21 h au dimanche 21 h UTC) */
  var TS_PL = [["Sydney", 21, 6], ["Tokyo", 0, 9], ["Londres", 7, 16], ["New York", 12, 21]];
  function tsStrip() {
    var el = $("tsStrip");
    if (!el) { var top = document.querySelector("header.top"); if (!top) return; el = document.createElement("div"); el.id = "tsStrip"; el.className = "tsstrip"; el.setAttribute("aria-label", "Places de marché"); top.parentNode.insertBefore(el, top.nextSibling); }
    var d = new Date(), h = d.getUTCHours() + d.getUTCMinutes() / 60, w = d.getUTCDay(), wk = w === 6 || (w === 5 && h >= 21) || (w === 0 && h < 21);
    var lv = typeof LIVE !== "undefined" && LIVE && LIVE.at ? Date.now() - LIVE.at : Infinity, on = lv < 180e3 && !wk;
    var pl = TS_PL.map(function (s) { var o = !wk && (s[1] < s[2] ? h >= s[1] && h < s[2] : h >= s[1] || h < s[2]); return '<span class="tspl' + (o ? " on" : "") + '"><b>' + s[0] + "</b><small>" + (o ? "ouvert" : "fermé") + "</small></span>"; }).join("");
    el.innerHTML = '<span class="tslive' + (on ? " on" : "") + '" title="' + (on ? "Cours relus il y a moins de 3 minutes" : wk ? "Forex fermé (week-end)" : "Cours directs non relus depuis plus de 3 minutes : dernières valeurs connues") + '"><i></i>' + (on ? "LIVE" : wk ? "FERMÉ" : "DIFFÉRÉ") + '</span><span class="tsplw">' + pl + "</span>";
  }
  /* éclair doré au clic : un contour qui s'allume puis s'éteint sur l'élément touché */
  document.addEventListener("pointerdown", function (e) {
    var el = e.target.closest && e.target.closest("button, a, .tile, .tilecard, .stat, .chip, .nwc, tbody tr, .dk-p, [data-det], [role=button], select");
    if (!el || el.closest(".side-in") || el.closest("#tsStrip")) return;
    el.classList.remove("tshit"); void el.offsetWidth; el.classList.add("tshit");
    clearTimeout(el.__tsT); el.__tsT = setTimeout(function () { el.classList.remove("tshit"); }, 520);
  }, { passive: true });
  /* ---------- Refonte « Trade Sider », étape 2 (19 déc. 2026) : « Vue d'ensemble » en haut de Mon tableau de bord ----------
     Comme l'écran Overview de Trade Sider : fil des nouvelles à gauche (onglets Tout / Urgent / Chiffres / Banques centrales),
     sentiment du risque (cadran + peur et avidité), force des 8 devises en courbes, banques centrales (taux, prochaine réunion,
     probabilités du marché), registre des 8 économies. Uniquement des données déjà relevées (aucun chiffre ajouté). */
  var OV = { sq: "all", fx: 30 };
  try { var ovs = JSON.parse(localStorage.getItem("mf-ov") || "{}"); if (ovs.sq) OV.sq = ovs.sq; if (ovs.fx) OV.fx = ovs.fx; } catch (e) { /* facultatif */ }
  function ovSave() { try { localStorage.setItem("mf-ov", JSON.stringify(OV)); } catch (e) { /* facultatif */ } }
  var OV_PAYS = { USD: "États-Unis", EUR: "Zone euro", GBP: "Royaume-Uni", JPY: "Japon", CHF: "Suisse", AUD: "Australie", CAD: "Canada", NZD: "Nouvelle-Zélande" };
  function ovTime(t) { return isNaN(t) ? "–" : new Date(t).toLocaleTimeString("fr-FR", { timeZone: KIN, hour: "2-digit", minute: "2-digit" }); }
  function ovSquawk() {
    var tabs = [["all", "Tout"], ["urg", "Urgent"], ["data", "Chiffres"], ["cb", "Banques centrales"]], L = [];
    if (OV.sq === "data") {
      var E = (AUTO && AUTO.calendar && AUTO.calendar.events) || [], lim = Date.now() - 36 * 36e5;
      L = E.filter(function (e) { var t = Date.parse(e.d); return e.a && t >= lim && t <= Date.now() + 6e4; }).sort(function (a, b) { return Date.parse(b.d) - Date.parse(a.d); }).slice(0, 40).map(function (e) {
        var a = numOf(e.a), f = numOf(e.f), g = a !== null && f !== null && typeof calGood === "function" ? calGood(e, a, f) : 0;
        return '<li class="ovsq-i"><time class="num">' + ovTime(Date.parse(e.d)) + '</time><div><span class="ovsq-t">' + calFlag(e.c) + " " + esc(frEvent(e.t).t) + '</span><small><b class="num ' + (g > 0 ? "up" : g < 0 ? "down" : "") + '">' + esc(String(e.a)) + "</b> publié · prévu " + esc(String(e.f || "–")) + " · précédent " + esc(String(e.p || "–")) + "</small></div></li>";
      });
    } else {
      var N = OV.sq === "cb" ? ((AUTO && AUTO.news) || []).map(function (x) { return Object.assign({}, x, { u: false }); }) : allNews();
      if (OV.sq === "urg") N = N.filter(function (x) { return x.u; });
      L = N.filter(function (x) { return x.t && x.l; }).sort(function (a, b) { return (flashTime(b) || 0) - (flashTime(a) || 0); }).slice(0, 60).map(function (x) {
        return '<li class="ovsq-i' + (x.u ? " u" : "") + '"><time class="num">' + ovTime(flashTime(x)) + '</time><div><a class="ovsq-t" href="' + esc(x.l) + '" data-nwl="' + esc(x.l) + '">' + esc(x.t) + "</a><small>" + esc(x.src || x.bank || "") + (x.u ? ' · <b class="down">urgent</b>' : "") + "</small></div></li>";
      });
    }
    return '<div class="seg ovsq-tabs" role="group" aria-label="Fil">' + tabs.map(function (t) { return '<button type="button" data-ovsq="' + t[0] + '" aria-pressed="' + (OV.sq === t[0]) + '">' + t[1] + "</button>"; }).join("") + "</div>" +
      '<ul class="ovsq-l" id="ovSqL">' + (L.join("") || '<li class="ovsq-e">Rien pour le moment.</li>') + "</ul>";
  }
  function ovGauge(v) {
    if (v === null || v === undefined || isNaN(v)) return '<p class="hint">Calcul en attente des cours.</p>';
    var a = Math.PI * (1 - v / 100), cx = 110, cy = 104, r = 84, x = cx + r * Math.cos(a), y = cy - r * Math.sin(a), arc = function (f0, f1, col) { var a0 = Math.PI * (1 - f0), a1 = Math.PI * (1 - f1); return '<path d="M' + (cx + r * Math.cos(a0)).toFixed(1) + " " + (cy - r * Math.sin(a0)).toFixed(1) + " A" + r + " " + r + " 0 0 1 " + (cx + r * Math.cos(a1)).toFixed(1) + " " + (cy - r * Math.sin(a1)).toFixed(1) + '" stroke="' + col + '" stroke-width="12" fill="none"/>'; };
    var col = v < 40 ? "#e5586c" : v > 60 ? "#2ec4d6" : "#f2b01e";
    return '<svg class="ovgauge" viewBox="0 0 220 124" role="img" aria-label="Appétit pour le risque ' + v + ' sur 100">' + arc(0, .4, "#3b1c22") + arc(.4, .6, "#3a3122") + arc(.6, 1, "#123a40") + arc(0, v / 100, col) +
      '<line x1="' + cx + '" y1="' + cy + '" x2="' + x.toFixed(1) + '" y2="' + y.toFixed(1) + '" stroke="#f6f1e6" stroke-width="2.5" stroke-linecap="round"/><circle cx="' + cx + '" cy="' + cy + '" r="5" fill="#f6f1e6"/>' +
      '<text x="' + cx + '" y="' + (cy - 26) + '" text-anchor="middle" class="ovg-v" fill="' + col + '">' + v + '</text><text x="14" y="122" class="ovg-l">aversion</text><text x="206" y="122" text-anchor="end" class="ovg-l">appétit</text>' + [0, 40, 60, 100].map(function (t) { var b = Math.PI * (1 - t / 100); return '<text x="' + (cx + (r + 11) * Math.cos(b)).toFixed(1) + '" y="' + (cy - (r + 11) * Math.sin(b) + 3).toFixed(1) + '" text-anchor="middle" class="ovg-t">' + t + "</text>"; }).join("") + '</svg>';
  }
  function ovRisk() {
    var rs = null; try { rs = riskScore(windowDates(30)); } catch (e) { rs = null; }
    var fg = AUTO && AUTO.fng, rt = AUTO && AUTO.risk_thermo;
    var lab = rs === null ? "" : rs < 40 ? "aversion au risque (risk off)" : rs > 60 ? "appétit pour le risque (risk on)" : "neutre";
    return '<div class="ovrisk"><div class="ovrisk-g">' + ovGauge(rs) + '<p class="ovrisk-lab">' + lab + '</p><small class="hint">Devises « risque » (AUD, NZD, CAD) contre refuges (JPY, CHF), 30 jours, fixings BCE</small></div>' +
      '<div class="ovrisk-s">' + ovFgK(fg) + ovGeoK(rt) + ovVixK() + '</div>' + (fg ? fgChart(fg.hist, fg.score, fg.asof, 300, 90, "Peur et avidité, 3 derniers mois") : "") + '<p class="hint ovrisk-n">Seuils : jauge sous 40 aversion, au-dessus de 60 appétit ; peur et avidité selon les bandes de CNN (25, 45, 55, 75) ; VIX selon les repères usuels (15, 20, 30).</p></div>';
  }
  function ovFgK(fg) {
    if (!fg || typeof fg.score !== "number") return '<div class="ovk"><small>Peur et avidité (CNN)</small><b class="num">–</b></div>';
    var z = fgZone(fg.score), d = function (v) { return typeof v === "number" ? Math.round(v) : "–"; };
    return '<div class="ovk"><small>Peur et avidité (CNN)</small><b class="num" style="color:' + z[3] + '">' + Math.round(fg.score) + '</b><span style="color:' + z[3] + '">' + z[2] + "</span>" + zBar(FG_Z, fg.score, 0, 100, [25, 45, 55, 75]) +
      '<span class="num ovk-h">veille ' + d(fg.prev_close) + " · sem. " + d(fg.week) + " · mois " + d(fg.month) + '</span><span class="num ovk-h">' + shortD(fg.asof) + "</span></div>";
  }
  function ovGeoK(rt) {
    if (!rt || typeof rt.score !== "number") return '<div class="ovk"><small>Risque géopolitique</small><b class="num">–</b></div>';
    return '<div class="ovk"><small>Risque géopolitique</small><b class="num">' + rt.score + '<i>/100</i></b><span>' + esc(rt.lv || "") + "</span>" + zBar([[0, 100, "", "#4a4436"]], rt.score, 0, 100, [0, 50, 100]) + (rt.asof ? '<span class="num ovk-h">' + shortD(String(rt.asof).slice(0, 10)) + "</span>" : "") + "</div>";
  }
  function ovVixK() {
    var v = fred("VIXCLS"); if (!v || typeof v.v !== "number") return '<div class="ovk"><small>VIX</small><b class="num">–</b></div>';
    var z = vixZone(v.v), m = chgN("VIXCLS", 20);
    return '<div class="ovk"><small>VIX</small><b class="num" style="color:' + z[3] + '">' + fmt(v.v, 1) + '</b><span style="color:' + z[3] + '">' + z[2] + "</span>" + zBar(VIX_Z, v.v, 10, 45, [15, 20, 30]) +
      (m && typeof m.d === "number" ? '<span class="num ovk-h">' + (m.d >= 0 ? "+" : "−") + fmt(Math.abs(m.d), 1) + " pt sur 20 séances</span>" : "") + '<span class="num ovk-h">' + shortD(v.asof) + "</span></div>";
  }
  function ovFx() {
    var W = [[30, "1 mois"], [90, "3 mois"], [182, "6 mois"], [365, "1 an"]];
    return '<div class="seg ovfx-w" role="group" aria-label="Période">' + W.map(function (w) { return '<button type="button" data-ovfx="' + w[0] + '" aria-pressed="' + (OV.fx === w[0]) + '">' + w[1] + "</button>"; }).join("") + '</div><div id="ovFxC" class="ovfx-c"></div><p class="hint">Variation de chaque devise contre la moyenne des 7 autres depuis le début de la période (fixings BCE, quotidiens). Touchez une courbe pour lire un jour.</p>';
  }
  function ovCb() {
    var rows = CUR.slice().sort(function (a, b) { return ["USD", "EUR", "GBP", "JPY", "CHF", "AUD", "CAD", "NZD"].indexOf(a) - ["USD", "EUR", "GBP", "JPY", "CHF", "AUD", "CAD", "NZD"].indexOf(b); }).map(function (c) {
      var L = BC_L[c] || [c], r = bcRate(c), nx = bcNext(c), m = bcMkt(c).b, p0 = m && m.path && m.path[0];
      var cell = function (v, k) { return '<td class="r num ovp ' + k + (v !== null && v !== undefined && v >= 50 ? " hi" : "") + '">' + (v === null || v === undefined ? "–" : Math.round(v) + " %") + "</td>"; };
      return '<tr data-tsbc="' + c + '" tabindex="0"><td>' + calFlag(c) + " <b>" + esc(L[0]) + '</b> <small class="muted">' + c + '</small></td><td class="r num">' + (r ? fmt(r.v, 2) + " %" : "–") + "</td><td class=\"num\">" + (nx ? shortD(nx.d) : "–") + "</td>" +
        cell(p0 ? p0.down : null, "dn") + cell(p0 ? p0.same : null, "eq") + cell(p0 ? p0.up : null, "up") + "</tr>";
    }).join("");
    return '<div class="tbl"><table class="ovcb"><thead><tr><th>Banque</th><th class="r">Taux</th><th>Prochaine réunion</th><th class="r">Baisse</th><th class="r">Statu quo</th><th class="r">Hausse</th></tr></thead><tbody>' + rows + '</tbody></table></div><p class="hint">Probabilités pour la prochaine réunion, calculées sur les contrats à terme de taux courts (Central Bank Watch). Touchez une banque pour sa fiche.</p>';
  }
  function ovReg() {
    return '<ul class="ovreg">' + ["USD", "EUR", "GBP", "JPY", "CHF", "AUD", "CAD", "NZD"].map(function (c, i) {
      var ci = bcCpi(c), r = bcRate(c);
      return '<li><a href="#/macro" data-tsreg="' + c + '">' + calFlag(c) + '<span class="ovreg-c">' + OV_PAYS[c] + '</span><span class="ovreg-v num">' + (r ? fmt(r.v, 2) + " %" : "–") + "</span><span class=\"ovreg-v num\">" + (ci ? fmt(ci.v, 1) + " %" : "–") + '</span><i class="ovreg-tag">' + c + "</i></a></li>";
    }).join("") + '</ul><p class="hint">Taux directeur · inflation sur un an (dernier chiffre officiel). Touchez un pays pour ses indicateurs.</p>';
  }
  function tsOvHtml() {
    if (!AUTO) return "";
    var P = function (id, t, body, cls) { return '<section class="ovp-p ' + (cls || "") + '" id="' + id + '"><h2 class="ovp-h">' + t + "</h2>" + body + "</section>"; };
    var sq = ""; try { sq = ovSquawk(); } catch (e) { sq = '<p class="hint">Fil indisponible.</p>'; }
    var rk = ""; try { rk = ovRisk(); } catch (e) { rk = ""; }
    var cb = ""; try { cb = ovCb(); } catch (e) { cb = '<p class="hint">Données des banques centrales en attente.</p>'; }
    var rg = ""; try { rg = ovReg(); } catch (e) { rg = ""; }
    return '<div class="tsov">' + P("ovSq", "Squawk · fil en direct", sq, "ov-sq") + P("ovRk", "Sentiment du risque", rk, "ov-rk") + P("ovFx", "Force des devises · non pondérée", ovFx(), "ov-fx") + P("ovCb", "Banques centrales", cb, "ov-cb") + P("ovRg", "Registre des économies", rg, "ov-rg") + "</div>";
  }
  function tsOvDraw() {
    var box = $("ovFxC");
    if (box) { try { var ds = windowDates(OV.fx), S = strengthOver(ds), ord = CUR.slice().sort(function (a, b) { return S[b][S[b].length - 1] - S[a][S[a].length - 1]; });
      anaChart(box, ord.map(function (c) { return { label: c, color: ANA_COL[c], width: 1.6, pts: ds.map(function (d, i) { return [d, S[c][i]]; }) }; }), { h: 290, dec: 2, unit: " %", tags: true, price: true }); } catch (e) { box.innerHTML = '<p class="hint">Cours en attente.</p>'; } }
    var fb = $("ovFng"), fg = AUTO && AUTO.fng;
    if (fb && fg && fg.hist && fg.hist.length > 5) anaChart(fb, [{ label: "Peur et avidité", color: "#f2b01e", width: 1.6, main: true, pts: fg.hist.slice(-120) }], { h: 120, dec: 0, unit: "", tags: true, price: true });
  }
  function ovSqRefresh() { var el = $("ovSq"); if (!el || !el.offsetParent) return; var y = $("ovSqL") ? $("ovSqL").scrollTop : 0; el.innerHTML = '<h2 class="ovp-h">Squawk · fil en direct</h2>' + ovSquawk(); if ($("ovSqL")) $("ovSqL").scrollTop = y; }
  setInterval(function () { if (!document.hidden && !curBr) ovSqRefresh(); }, 30000);
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-ovsq],[data-ovfx],[data-tsbc],[data-tsreg]"); if (!t) return;
    if (t.dataset.ovsq) { e.preventDefault(); OV.sq = t.dataset.ovsq; ovSave(); ovSqRefresh(); return; }
    if (t.dataset.ovfx) { e.preventDefault(); OV.fx = +t.dataset.ovfx; ovSave(); Array.prototype.forEach.call(document.querySelectorAll("[data-ovfx]"), function (b) { b.setAttribute("aria-pressed", String(+b.dataset.ovfx === OV.fx)); }); tsOvDraw(); return; }
    if (t.dataset.tsbc) { e.preventDefault(); BC.c = t.dataset.tsbc; BC.tab = "banque"; bcSave(); location.hash = "#/banques"; return; }
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Enter" && e.target && e.target.dataset && e.target.dataset.tsbc) e.target.click(); });
  try {
    document.documentElement.classList.add("ts");
    tsSide(); tsMenuBtn(); tsStrip();
    tsMark((/^#\/([\w-]*)/.exec(location.hash || "") || [])[1] || "");
    setInterval(function () { if (!document.hidden) tsStrip(); }, 20000);
  } catch (e) { console.error("aspect v4", e); }

  /* Avis de mise à jour (2 déc. 2026) : chaque version du site porte un numéro (APP_BUILD, changé à chaque envoi).
     Toutes les 2 minutes et au retour sur l'application, on relit le programme en ligne ; si son numéro est plus récent,
     un bandeau « Mettre à jour » apparaît. Le bouton vide les mémoires de l'appareil (caches, service) puis recharge. */
  var APP_BUILD = "2026-12-20T21:36:42"; window.MF_BUILD = APP_BUILD; /* lu par l'application Windows pour savoir si la page affichée est à jour */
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
  /* ---------- Actualisation en ordre et reprise automatique (13 déc. 2026) ----------
     1. Toujours le même ordre : cours en direct → données du robot → calendrier → or → fil de news. Chaque étape attend
        la précédente (au plus 12 à 25 s) : l'écran se met à jour dans cet ordre.
     2. Une étape en échec ou bloquée est relancée seule après 20 s, puis 1 min, puis 3 min (affiché dans le menu).
     3. Surveillant toutes les 60 s (page visible) : données du robot relues il y a plus de 7 min, ou cours figés depuis
        plus de 3 min pendant les heures de marché → relecture en ordre. Retour du réseau : relecture en ordre. */
  var MFO = { busy: false, msg: "", cls: "ok", tries: {}, okAt: {}, pend: {} };
  var MFO_STEPS = [
    { id: "cours", t: "cours en direct", max: 12000, run: function () { return pollLive(); }, ok: function (t0) { return LIVE.at >= t0; } },
    { id: "robot", t: "données du robot", max: 25000, run: function () { return loadAuto(); }, done: function () { return !autoErr && !!AUTO; } },
    { id: "calendrier", t: "calendrier", max: 15000, run: function () { return loadCalF(); } },
    { id: "or", t: "cours de l'or", max: 15000, run: function () { return refreshGold(); } },
    { id: "news", t: "fil de news", max: 8000, run: function () { return pollNews(); } }
  ];
  function mfStep(st) {
    var t0 = Date.now();
    return new Promise(function (res) {
      var end = false, iv = 0, to = 0, fin = function (ok) { if (end) return; end = true; clearInterval(iv); clearTimeout(to); res(ok); };
      var v; try { v = st.run(); } catch (e) { fin(false); return; }
      to = setTimeout(function () { fin(st.ok ? st.ok(t0) : false); }, st.max);
      if (v && typeof v.then === "function") v.then(function () { fin(st.done ? st.done() : true); }, function () { fin(false); });
      else if (st.ok) iv = setInterval(function () { if (st.ok(t0)) fin(true); }, 400);
      else fin(true);
    }).then(function (ok) { mfAfter(st, ok); return ok; });
  }
  function mfHm() { return new Date().toLocaleTimeString("fr-FR", { timeZone: KIN, hour: "2-digit", minute: "2-digit" }); }
  function mfAfter(st, ok) {
    if (ok) {
      MFO.okAt[st.id] = Date.now();
      if (MFO.tries[st.id]) { MFO.msg = "Reprise réussie : " + st.t + " (" + mfHm() + ")"; MFO.cls = "ok"; }
      MFO.tries[st.id] = 0; return;
    }
    var n = (MFO.tries[st.id] || 0) + 1, wait = [20e3, 60e3, 180e3][n - 1];
    MFO.tries[st.id] = n;
    if (!wait || MFO.pend[st.id]) { if (!wait) { MFO.msg = st.t + " : nouvel essai au prochain cycle"; MFO.cls = "old"; } return; }
    MFO.msg = "Reprise automatique : " + st.t + " relu" + (st.id === "robot" ? "es" : "") + " dans " + (wait < 6e4 ? wait / 1e3 + " s" : wait / 6e4 + " min"); MFO.cls = "old";
    MFO.pend[st.id] = setTimeout(function () { MFO.pend[st.id] = 0; if (document.hidden) { MFO.tries[st.id] = 0; return; } if (navigator.onLine === false) return mfAfter(st, false); mfStep(st); }, wait);
  }
  function mfOrdered(why) {
    if (MFO.busy) return Promise.resolve(false); MFO.busy = true; MFR.t = Date.now();
    var i = 0, next = function () {
      if (i >= MFO_STEPS.length) { MFO.busy = false; return Promise.resolve(true); }
      var st = MFO_STEPS[i++]; return mfStep(st).then(next, next);
    };
    return next().catch(function () { MFO.busy = false; return false; });
  }
  setInterval(function () {
    if (document.hidden || MFO.busy || navigator.onLine === false) return;
    var now = Date.now(), rb = MFO.okAt.robot || 0, lv = typeof LIVE !== "undefined" && LIVE.at ? LIVE.at : 0;
    if (!rb || now - rb > 7 * 6e4) { if (!rb) MFO.okAt.robot = now - 6 * 6e4; else return void mfOrdered("surveillant"); }
    if (mfSessions() && lv && now - lv > 3 * 6e4 && !MFO.pend.cours) mfStep(MFO_STEPS[0]);
  }, 6e4);
  window.addEventListener("online", function () { MFO.msg = "Réseau revenu : relecture en cours (" + mfHm() + ")"; MFO.cls = "ok"; setTimeout(function () { mfOrdered("réseau"); }, 1500); });
  window.addEventListener("offline", function () { MFO.msg = "Pas de réseau : les derniers chiffres restent affichés"; MFO.cls = "ko"; });
  /* toute relecture réussie des données du robot (cycle de 5 min compris) remet le surveillant à zéro */
  var mfLoadAuto1 = loadAuto;
  loadAuto = function () { var r = mfLoadAuto1.apply(this, arguments); if (r && typeof r.then === "function") r.then(function () { if (!autoErr && AUTO) MFO.okAt.robot = Date.now(); }); return r; };

  /* ---------- Entrée d'une page en dessin animé (13 déc. 2026) ----------
     L'icône de la rubrique se dessine trait par trait à côté du titre, une onde dorée parcourt l'en-tête,
     les courbes de la page se tracent de gauche à droite. Décor seulement : aucun chiffre. Coupé si l'appareil demande moins d'animations. */
  function mfDrawIn(en, id) {
    if (CALM) return;
    var hd = en.querySelector(".bhead"), h1 = hd && hd.querySelector("h1");
    if (h1) {
      var sk = hd.querySelector(".mfsk");
      if (!sk) { sk = document.createElement("span"); sk.className = "mfsk"; sk.setAttribute("aria-hidden", "true"); h1.parentNode.insertBefore(sk, h1); }
      var sec = secOf(id || "");
      sk.innerHTML = mfIcon(sec.id);
      Array.prototype.forEach.call(sk.querySelectorAll("path,rect,circle,line,polyline"), function (g, k) { g.setAttribute("pathLength", "1"); g.style.animationDelay = (0.08 + k * 0.11).toFixed(2) + "s"; });
      var wv = hd.querySelector(".mfwave");
      if (!wv) { wv = document.createElement("div"); wv.className = "mfwave"; wv.setAttribute("aria-hidden", "true"); hd.appendChild(wv); }
      wv.innerHTML = '<svg viewBox="0 0 600 28" preserveAspectRatio="none"><path pathLength="1" d="M0 20 C40 20 60 6 100 8 S160 24 200 18 S270 4 310 9 S380 26 420 17 S500 5 540 10 S590 16 600 14"/><circle r="3.2"><animateMotion dur="1.5s" begin="0.15s" fill="freeze" keyPoints="0;1" keyTimes="0;1" calcMode="spline" keySplines=".3 .7 .2 1" path="M0 20 C40 20 60 6 100 8 S160 24 200 18 S270 4 310 9 S380 26 420 17 S500 5 540 10 S590 16 600 14"/></circle></svg>';
      wv.classList.remove("go"); void wv.offsetWidth; wv.classList.add("go");
    }
    /* courbes en SVG de la page : tracé progressif (les lignes en pointillés ne sont pas touchées) */
    /* 20 déc. 2026 (lenteur) : seules les courbes visibles à l'écran sont animées, toutes les mesures avant les modifications (plus de calcul de mise en page à chaque courbe) */
    var mfdC = [], vh_ = (window.innerHeight || 800) * 1.5;
    Array.prototype.forEach.call(en.querySelectorAll("svg path, svg polyline"), function (g) {
      if (mfdC.length >= 60 || g.closest(".mfsk,.mfwave") || g.getAttribute("stroke-dasharray") || g.hasAttribute("pathLength")) return;
      var f = g.getAttribute("fill"); if (f && f !== "none") return;
      var r = g.getBoundingClientRect(); if (!r.width || r.bottom < 0 || r.top > vh_) return;
      mfdC.push(g);
    });
    mfdC = mfdC.filter(function (g) { var cs = getComputedStyle(g); return cs.stroke !== "none" && cs.strokeDasharray === "none"; });
    mfdC.forEach(function (g) { g.setAttribute("pathLength", "1"); g.classList.add("mfdraw"); });
    if (mfdC.length) setTimeout(function () { mfdC.forEach(function (g) { g.classList.remove("mfdraw"); g.removeAttribute("pathLength"); }); }, 1700);
  }
})();
