/* Sauvegarde et restauration des données personnelles du terminal (Partie 10-C, audit §4.3).
 *
 * Tout ce que l'utilisateur saisit (notes, guide « Mon biais », alertes, tableau de bord, favoris, réglages,
 * panneaux repliés…) vit dans le localStorage du navigateur : un nettoyage du navigateur l'efface.
 * Ce module exporte ces clés dans un fichier JSON et sait les réimporter.
 *
 * Exclus volontairement :
 *  - les clés de sécurité (code d'accès, empreinte, code de l'agent IA) : un fichier de sauvegarde ne doit
 *    jamais contenir de secret ;
 *  - les caches recalculables (cours de l'or, traductions) : inutiles et volumineux.
 *
 * Module autonome : il n'utilise aucune variable du reste du site. Il ajoute ses boutons dans le panneau
 * « Notes rapides » (#notes) et dans le panneau « Fraîcheur des données » (#robot) quand ils existent. */
(function () {
  "use strict";

  var FORMAT = "macro-forex-sauvegarde", VERSION = 1;
  var KEEP = /^(mf-|mf_|fold:)/;
  var SKIP = { "mf-acces": 1, "mf-acces-a": 1, "mf-lockon": 1, "mf_agent_code": 1, "mf-gold": 1, "mf-trc": 1 };

  function store() { try { return window.localStorage; } catch (e) { return null; } }

  function personalKeys(ls) {
    var out = [];
    for (var i = 0; i < ls.length; i++) {
      var k = ls.key(i);
      if (k && KEEP.test(k) && !SKIP[k]) out.push(k);
    }
    return out.sort();
  }

  function collect() {
    var ls = store();
    if (!ls) throw new Error("Le stockage du navigateur est indisponible (navigation privée ?).");
    var data = {};
    personalKeys(ls).forEach(function (k) { data[k] = ls.getItem(k); });
    return { format: FORMAT, version: VERSION, exported: new Date().toISOString(), site: location.origin + location.pathname, count: Object.keys(data).length, data: data };
  }

  function download(obj) {
    var d = new Date(), pad = function (n) { return (n < 10 ? "0" : "") + n; };
    var name = "macro-forex-sauvegarde-" + d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + ".json";
    var blob = new Blob([JSON.stringify(obj, null, 1)], { type: "application/json" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    return name;
  }

  /* Vérifie le fichier avant d'écrire quoi que ce soit : aucune restauration partielle d'un fichier invalide. */
  function validate(obj) {
    if (!obj || obj.format !== FORMAT || typeof obj.data !== "object" || obj.data === null) throw new Error("Ce fichier n'est pas une sauvegarde Macro Forex.");
    if (obj.version > VERSION) throw new Error("Sauvegarde créée par une version plus récente du site.");
    var keys = Object.keys(obj.data).filter(function (k) { return KEEP.test(k) && !SKIP[k] && typeof obj.data[k] === "string"; });
    if (!keys.length) throw new Error("La sauvegarde est vide.");
    return keys;
  }

  function restore(obj) {
    var ls = store();
    if (!ls) throw new Error("Le stockage du navigateur est indisponible.");
    var keys = validate(obj);
    keys.forEach(function (k) { ls.setItem(k, obj.data[k]); });
    return keys.length;
  }

  function setMsg(box, txt, bad) {
    var m = box.querySelector(".bk-msg"); if (!m) return;
    m.textContent = txt; m.style.color = bad ? "var(--down)" : "var(--muted)";
  }

  function onExport(box) {
    try {
      var obj = collect();
      if (!obj.count) { setMsg(box, "Rien à sauvegarder pour l'instant sur cet appareil.", false); return; }
      var name = download(obj);
      try { localStorage.setItem("mf-lastbackup", obj.exported); } catch (e) { /* facultatif */ }
      setMsg(box, obj.count + " éléments enregistrés dans « " + name + " ». Gardez ce fichier en lieu sûr.", false);
    } catch (e) { setMsg(box, e.message, true); }
  }

  function onImport(box, file) {
    if (!file) return;
    var r = new FileReader();
    r.onload = function () {
      var obj;
      try { obj = JSON.parse(r.result); validate(obj); }
      catch (e) { setMsg(box, e instanceof SyntaxError ? "Fichier illisible (JSON invalide)." : e.message, true); return; }
      var when = obj.exported ? new Date(obj.exported).toLocaleString("fr-FR") : "date inconnue";
      if (!window.confirm("Restaurer la sauvegarde du " + when + " (" + Object.keys(obj.data).length + " éléments) ?\nLes éléments du même nom sur cet appareil seront remplacés.")) return;
      try { var n = restore(obj); setMsg(box, n + " éléments restaurés. Rechargement…", false); setTimeout(function () { location.reload(); }, 900); }
      catch (e) { setMsg(box, e.message, true); }
    };
    r.onerror = function () { setMsg(box, "Lecture du fichier impossible.", true); };
    r.readAsText(file);
  }

  function lastTxt() {
    var t = null; try { t = localStorage.getItem("mf-lastbackup"); } catch (e) { /* rien */ }
    if (!t) return "Aucune sauvegarde faite depuis cet appareil.";
    var days = Math.floor((Date.now() - Date.parse(t)) / 864e5);
    return "Dernière sauvegarde : " + new Date(t).toLocaleDateString("fr-FR") + (days > 30 ? " (il y a " + days + " jours : pensez à en refaire une)" : "") + ".";
  }

  function mount(panel) {
    if (!panel || panel.querySelector(".bk-box")) return;
    var box = document.createElement("div");
    box.className = "bk-box pad";
    box.style.cssText = "border-top:1px solid var(--line,#2a2a2a);display:flex;flex-wrap:wrap;gap:8px;align-items:center";
    var btn = "font:11px var(--font-mono,monospace);padding:5px 12px;cursor:pointer;border:1px solid var(--line,#333);background:transparent;color:var(--text,#ddd);border-radius:4px";
    box.innerHTML =
      '<b style="font:600 11px var(--font-mono,monospace);letter-spacing:.06em;color:var(--amber,#f2b01e)">MES DONNÉES</b>' +
      '<button type="button" class="bk-exp" style="' + btn + '">Sauvegarder (fichier)</button>' +
      '<label style="' + btn + '">Restaurer…<input type="file" accept="application/json,.json" class="bk-imp" hidden></label>' +
      '<small class="bk-msg" style="flex-basis:100%;color:var(--muted)"></small>';
    panel.appendChild(box);
    setMsg(box, "Notes, guide « Mon biais », alertes, tableau de bord et réglages sont enregistrés seulement dans ce navigateur. " + lastTxt(), false);
    box.querySelector(".bk-exp").addEventListener("click", function () { onExport(box); });
    box.querySelector(".bk-imp").addEventListener("change", function (e) { onImport(box, e.target.files[0]); e.target.value = ""; });
  }

  function init() {
    mount(document.getElementById("notes"));
    /* Le panneau « Fraîcheur » est réécrit par le site : on y remet le bloc après chaque rendu. */
    var robot = document.getElementById("robot");
    if (robot) {
      mount(robot);
      new MutationObserver(function () { if (!robot.querySelector(".bk-box")) mount(robot); }).observe(robot, { childList: true });
    }
  }

  /* Exposé pour les tests et pour la future page « Sources et qualité ». */
  window.MFBackup = { collect: collect, validate: validate, restore: restore, keys: function () { var ls = store(); return ls ? personalKeys(ls) : []; } };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
