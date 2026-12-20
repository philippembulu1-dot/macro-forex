// Application Windows « Macro Forex » 2.0 : une fenêtre dédiée qui affiche le terminal en ligne.
// Le site reste la source unique : toute mise à jour du terminal arrive sans réinstaller l'application.
// Nouveautés 2.0 (30 nov. 2026) : icône dans la barre des tâches (zone de notification), lancement avec Windows,
// toujours au premier plan, zoom mémorisé, dernière page rouverte, menu clic droit, alertes du terminal en notifications,
// vidage automatique de l'ancien cache à chaque nouvelle version, avis de mise à jour de l'application, reconnexion automatique.
const { app, BrowserWindow, shell, Menu, Tray, ipcMain, net, session, Notification, nativeImage, clipboard, dialog } = require("electron");
const path = require("path");
const fs = require("fs");

const SITE = "https://philippembulu1-dot.github.io/macro-forex/";
const RELEASE_API = "https://api.github.com/repos/philippembulu1-dot/macro-forex/releases/tags/app-windows";
const RELEASE_PAGE = "https://github.com/philippembulu1-dot/macro-forex/releases/tag/app-windows";
const INSTALLER = "https://github.com/philippembulu1-dot/macro-forex/releases/download/app-windows/Macro-Forex-Installation.exe";
const ICON = path.join(__dirname, "icon.png");
app.setAppUserModelId("com.macroforex.bureau"); // nom correct dans les notifications Windows

/* ---- Réglages mémorisés (fenêtre, zoom, options) ---- */
const PREFS = path.join(app.getPath("userData"), "reglages.json");
const OLD_STATE = path.join(app.getPath("userData"), "fenetre.json");
let P = {};
try { P = JSON.parse(fs.readFileSync(PREFS, "utf8")); } catch (e) { try { P = JSON.parse(fs.readFileSync(OLD_STATE, "utf8")); } catch (e2) { P = {}; } }
P = Object.assign({ zoom: 1, top: false, tray: true, trayTip: false, lastUrl: SITE, version: "" }, P);
function save() { try { fs.writeFileSync(PREFS, JSON.stringify(P)); } catch (e) { /* sans importance */ } }

/* ---- Traduction (anglais -> français) des pages externes : service gratuit de Google, secours MyMemory ---- */
const CACHE_TR = new Map();
async function traduire(t) {
  if (CACHE_TR.has(t)) return CACHE_TR.get(t);
  let fr = null;
  try {
    const r = await net.fetch("https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=fr&dt=t&q=" + encodeURIComponent(t));
    if (r.ok) { const j = await r.json(); fr = (j[0] || []).map((x) => x[0]).join(""); }
  } catch (e) { /* secours ci-dessous */ }
  if (!fr) {
    try {
      const r = await net.fetch("https://api.mymemory.translated.net/get?langpair=en%7Cfr&q=" + encodeURIComponent(t.slice(0, 480)));
      if (r.ok) { const j = await r.json(); const o = j && j.responseData && j.responseData.translatedText; if (o && !/MYMEMORY WARNING|QUERY LENGTH/i.test(o)) fr = o; }
    } catch (e) { /* hors ligne */ }
  }
  if (fr) { if (CACHE_TR.size > 6000) CACHE_TR.clear(); CACHE_TR.set(t, fr); }
  return fr;
}
ipcMain.handle("mf-traduire", async (e, arr) => {
  if (!Array.isArray(arr) || arr.length > 60) return [];
  const list = arr.map((x) => (typeof x === "string" ? x.slice(0, 1800) : ""));
  const out = new Array(list.length).fill(null); let i = 0;
  const worker = async () => { while (i < list.length) { const k = i++; if (list[k]) out[k] = await traduire(list[k]); } };
  await Promise.all([worker(), worker(), worker(), worker()]);
  return out;
});

const WEBPREF = { contextIsolation: true, nodeIntegration: false, nodeIntegrationInSubFrames: true, sandbox: true, spellcheck: false, preload: path.join(__dirname, "preload.js") };
const interne = (u) => { try { return new URL(u).origin === new URL(SITE).origin; } catch (e) { return false; } };

if (!app.requestSingleInstanceLock()) { app.quit(); }

let win = null, tray = null, quitting = false, update = null;

/* ---- Menu du clic droit (copier, coller, ouvrir un lien, recharger) ---- */
function contextMenu(w) {
  w.webContents.on("context-menu", (e, p) => {
    const items = [];
    if (p.linkURL) items.push({ label: "Ouvrir le lien dans le navigateur", click: () => shell.openExternal(p.linkURL) }, { label: "Copier le lien", click: () => clipboard.writeText(p.linkURL) }, { type: "separator" });
    if (p.selectionText) items.push({ label: "Copier", role: "copy" });
    if (p.isEditable) items.push({ label: "Couper", role: "cut" }, { label: "Coller", role: "paste" }, { label: "Tout sélectionner", role: "selectAll" });
    if (items.length && items[items.length - 1].type !== "separator") items.push({ type: "separator" });
    items.push({ label: "Retour", enabled: w.webContents.navigationHistory.canGoBack(), click: () => w.webContents.navigationHistory.goBack() },
      { label: "Recharger (F5)", click: () => w.webContents.reload() },
      { label: "Agrandir le texte (Ctrl +)", click: () => zoom(w, 0.1) }, { label: "Réduire le texte (Ctrl −)", click: () => zoom(w, -0.1) }, { label: "Taille normale (Ctrl 0)", click: () => zoom(w, 0) });
    Menu.buildFromTemplate(items).popup({ window: w });
  });
}
function zoom(w, d) {
  const z = d === 0 ? 1 : Math.min(2, Math.max(0.6, Math.round((w.webContents.getZoomFactor() + d) * 10) / 10));
  w.webContents.setZoomFactor(z);
  if (w === win) { P.zoom = z; save(); }
}

/* ---- Pages d'autres sites : fenêtre de l'application, traduites en français ---- */
function pageExterne(url) {
  const w = new BrowserWindow({ width: 1200, height: 860, minWidth: 380, minHeight: 500, backgroundColor: "#ffffff", title: "Macro Forex : page externe", icon: ICON, autoHideMenuBar: true, webPreferences: WEBPREF });
  w.setMenuBarVisibility(false);
  w.loadURL(url);
  contextMenu(w);
  w.webContents.setWindowOpenHandler(({ url: u }) => { if (/^https?:/i.test(u)) w.loadURL(u); return { action: "deny" }; });
  w.webContents.on("page-title-updated", (e, t) => { e.preventDefault(); w.setTitle("Macro Forex : " + t); });
  w.webContents.on("before-input-event", (e, i) => {
    if (i.type !== "keyDown") return;
    const k = i.key.toLowerCase();
    if (i.control && i.shift && k === "o") { shell.openExternal(w.webContents.getURL()); e.preventDefault(); }
    else if (i.control && k === "w") { w.close(); e.preventDefault(); }
    else if (i.alt && i.key === "ArrowLeft" && w.webContents.navigationHistory.canGoBack()) { w.webContents.navigationHistory.goBack(); e.preventDefault(); }
    else if (i.key === "F5") { w.webContents.reload(); e.preventDefault(); }
    else if (i.control && (k === "+" || k === "=")) { zoom(w, 0.1); e.preventDefault(); }
    else if (i.control && k === "-") { zoom(w, -0.1); e.preventDefault(); }
  });
}

/* ---- Fenêtre principale ---- */
function montrer() { if (!win) return creer(); if (win.isMinimized()) win.restore(); win.show(); win.focus(); }
function creer() {
  win = new BrowserWindow({
    width: P.width || 1440, height: P.height || 900, x: P.x, y: P.y, minWidth: 380, minHeight: 600,
    backgroundColor: "#060607", title: "Macro Forex", icon: ICON, autoHideMenuBar: true, show: false, alwaysOnTop: !!P.top,
    /* 2.2 (20 déc. 2026) : plus de barre de titre grise ; les boutons réduire / agrandir / fermer sont dessinés en sombre par-dessus
       le haut de la page, et la barre du haut du terminal sert à déplacer la fenêtre (le site lui laisse la place). */
    titleBarStyle: "hidden", titleBarOverlay: { color: "#050505", symbolColor: "#d9b25a", height: 36 },
    webPreferences: WEBPREF
  });
  Menu.setApplicationMenu(null);
  if (P.max) win.maximize();
  win.once("ready-to-show", () => win.show());
  win.loadURL(interne(P.lastUrl) ? P.lastUrl : SITE);
  win.webContents.on("did-finish-load", () => { if (win) win.webContents.setZoomFactor(P.zoom || 1); });
  win.webContents.on("did-fail-load", (e, code, desc, url, principal) => {
    if (principal && code !== -3) win.loadFile(path.join(__dirname, "offline.html"));
  });
  const memo = (u) => { if (interne(u)) { P.lastUrl = u; save(); } };
  win.webContents.on("did-navigate", (e, u) => memo(u));
  win.webContents.on("did-navigate-in-page", (e, u) => memo(u));
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/i.test(url)) { if (interne(url)) win.loadURL(url); else pageExterne(url); } return { action: "deny" }; });
  win.webContents.on("will-navigate", (e, url) => { if (!interne(url) && !url.startsWith("file:")) { e.preventDefault(); if (/^https?:/i.test(url)) pageExterne(url); } });
  contextMenu(win);
  const etat = () => { try { if (!win.isMaximized() && !win.isMinimized() && !win.isFullScreen()) Object.assign(P, win.getBounds()); P.max = win.isMaximized(); save(); } catch (e) { /* sans importance */ } };
  win.on("resize", etat); win.on("move", etat);
  // Fermer la fenêtre : l'application reste dans la zone de notification (près de l'horloge) si l'option est active.
  win.on("close", (e) => {
    etat();
    if (!quitting && P.tray && tray) {
      e.preventDefault(); win.hide();
      if (!P.trayTip && Notification.isSupported()) { new Notification({ title: "Macro Forex reste ouvert", body: "L'application continue dans la zone de notification, près de l'horloge (alertes actives). Clic droit sur l'icône pour quitter.", icon: ICON }).show(); P.trayTip = true; save(); }
    }
  });
  win.on("closed", () => { win = null; });
  win.webContents.on("before-input-event", (e, i) => {
    if (i.type !== "keyDown") return;
    const k = i.key.toLowerCase();
    if (i.key === "F5" || (i.control && k === "r")) { win.webContents.reload(); e.preventDefault(); }
    else if (i.control && i.shift && k === "r") { viderEtRecharger(); e.preventDefault(); }
    else if (i.key === "F11") { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
    else if (i.control && (k === "+" || k === "=")) { zoom(win, 0.1); e.preventDefault(); }
    else if (i.control && k === "-") { zoom(win, -0.1); e.preventDefault(); }
    else if (i.control && k === "0") { zoom(win, 0); e.preventDefault(); }
    else if (i.alt && i.key === "ArrowLeft" && win.webContents.navigationHistory.canGoBack()) { win.webContents.navigationHistory.goBack(); e.preventDefault(); }
    else if (i.alt && i.key === "Home") { win.loadURL(SITE); e.preventDefault(); }
  });
}

/* ---- Icône de la zone de notification ---- */
function menuTray() {
  if (!tray) return;
  const login = app.getLoginItemSettings().openAtLogin;
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: "Ouvrir Macro Forex", click: montrer },
    { label: "Accueil du terminal", click: () => { montrer(); win && win.loadURL(SITE); } },
    { label: "Recharger", click: () => { montrer(); win && win.webContents.reload(); } },
    { label: "Vérifier les mises à jour du terminal", click: () => { montrer(); verifierSite(true); } },
    { type: "separator" },
    { label: "Toujours au premier plan", type: "checkbox", checked: !!P.top, click: (m) => { P.top = m.checked; save(); win && win.setAlwaysOnTop(P.top); } },
    { label: "Lancer avec Windows", type: "checkbox", checked: login, click: (m) => { app.setLoginItemSettings({ openAtLogin: m.checked }); menuTray(); } },
    { label: "Garder ouvert en fermant la fenêtre", type: "checkbox", checked: !!P.tray, click: (m) => { P.tray = m.checked; save(); } },
    { type: "separator" },
    update ? { label: "Nouvelle version " + update + " : télécharger", click: () => shell.openExternal(RELEASE_PAGE) } : { label: "Version " + app.getVersion() + " (à jour)", enabled: false },
    { label: "Quitter", click: () => { quitting = true; app.quit(); } }
  ]));
}
function creerTray() {
  try {
    tray = new Tray(nativeImage.createFromPath(ICON).resize({ width: 16, height: 16 }));
    tray.setToolTip("Macro Forex");
    tray.on("click", montrer);
    menuTray();
  } catch (e) { tray = null; }
}

/* ---- Mise à jour du terminal (2.1, 2 déc. 2026) : le site porte un numéro de version (APP_BUILD) ;
   l'application relit ce numéro en ligne toutes les 3 minutes et le compare à celui de la page affichée.
   S'il est plus récent, une fenêtre propose « Mettre à jour » : mémoires vidées puis rechargement (le code d'accès est gardé). ---- */
let siteLater = 0, siteAsking = false;
async function viderEtRecharger() {
  try { await session.defaultSession.clearStorageData({ storages: ["serviceworkers", "cachestorage"] }); await session.defaultSession.clearCache(); } catch (e) { /* sans importance */ }
  if (win) win.webContents.reloadIgnoringCache();
}
async function verifierSite(manuel) {
  if (!win || siteAsking || (!manuel && Date.now() - siteLater < 30 * 6e4)) return;
  try {
    const r = await net.fetch(SITE + "src/app.js?b=" + Date.now(), { cache: "no-store" });
    if (!r.ok) return;
    const m = /var APP_BUILD = "([^"]+)"/.exec(await r.text()); if (!m) return;
    if (!interne(win.webContents.getURL())) return;
    const ici = String(await win.webContents.executeJavaScript("window.MF_BUILD || ''", true).catch(() => ""));
    if (ici && ici >= m[1]) { if (manuel) dialog.showMessageBox(win, { type: "info", title: "Macro Forex", message: "Le terminal est à jour.", detail: "Version " + ici + "." }); return; }
    siteAsking = true;
    const rep = await dialog.showMessageBox(win, { type: "info", buttons: ["Mettre à jour maintenant", "Plus tard"], defaultId: 0, cancelId: 1, title: "Macro Forex",
      message: "Nouvelle version du terminal disponible", detail: "Version " + m[1] + (ici ? " (affichée : " + ici + ")" : "") + ". La mise à jour prend quelques secondes ; votre code d'accès et vos réglages sont gardés." });
    siteAsking = false;
    if (rep.response === 0) viderEtRecharger(); else siteLater = Date.now();
  } catch (e) { siteAsking = false; }
}

/* ---- Mise à jour de l'application : on compare la version installée à celle publiée sur GitHub ---- */
const plusRecente = (a, b) => { const x = a.split(".").map(Number), y = b.split(".").map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return false; };
async function verifierMaj() {
  try {
    const r = await net.fetch(RELEASE_API, { headers: { "User-Agent": "MacroForex-App", Accept: "application/vnd.github+json" } });
    if (!r.ok) return;
    const j = await r.json(), m = /v(\d+\.\d+\.\d+)/.exec((j.name || "") + " " + (j.body || ""));
    if (m && plusRecente(m[1], app.getVersion())) {
      update = m[1]; menuTray();
      if (win) { const rep = await dialog.showMessageBox(win, { type: "info", buttons: ["Télécharger la nouvelle application", "Plus tard"], defaultId: 0, cancelId: 1, title: "Macro Forex", message: "Application Macro Forex " + m[1] + " disponible", detail: "Vous avez la version " + app.getVersion() + ". Le fichier d'installation va se télécharger : ouvrez-le pour installer par-dessus." });
        if (rep.response === 0) shell.openExternal(INSTALLER); }
    }
  } catch (e) { /* hors ligne : on réessaiera */ }
}

app.on("second-instance", montrer);
app.whenReady().then(async () => {
  // Nouvelle version installée : on vide l'ancien cache du site (sinon une ancienne page peut s'afficher). Le code d'accès est gardé.
  // À chaque lancement : anciennes mémoires du site vidées, pour toujours ouvrir la dernière version (le code d'accès est gardé).
  try { await session.defaultSession.clearStorageData({ storages: ["serviceworkers", "cachestorage"] }); await session.defaultSession.clearCache(); } catch (e) { /* sans importance */ }
  if (P.version !== app.getVersion()) { P.version = app.getVersion(); save(); }
  // Notifications du terminal (alertes de prix, alertes géopolitiques) autorisées pour le site seulement ; le reste est refusé.
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb, d) => cb((perm === "notifications" || perm === "clipboard-sanitized-write") && interne(d.requestingUrl || wc.getURL())));
  creerTray();
  creer();
  setTimeout(verifierMaj, 15000);
  setTimeout(() => verifierSite(false), 20000);
  setInterval(() => verifierSite(false), 3 * 6e4);
  setInterval(verifierMaj, 6 * 36e5);
});
app.on("before-quit", () => { quitting = true; });
app.on("window-all-closed", () => { if (!P.tray || !tray) app.quit(); });
