  /* ---------- Calendrier rapide et analyse détaillée des publications (29 nov. 2026) ----------
     calendar.json (quelques dizaines de Ko, publié par le robot à chaque passage) est chargé avant macro.json et relu
     chaque minute quand une publication d'impact moyen ou fort vient de tomber sans chiffre réel. Il porte aussi les
     attentes du marché Kalshi (kx : marchés ouverts, kx_last : dernière photo avant la clôture). */
  var CALF = null;
  function CAL() { return AUTO && AUTO.calendar && (!CALF || String(AUTO.generated) >= String(CALF.generated)) ? AUTO.calendar : CALF ? CALF.calendar : (AUTO && AUTO.calendar) || null; }
  function loadCalF() {
    var p = Promise.reject(new Error("start")), mn = Math.floor(Date.now() / 30000);
    AUTO_URLS.forEach(function (u) { p = p.catch(function () { return fetch(u.replace("macro.json", "calendar.json") + "?t=" + mn, { cache: "no-store" }).then(function (r) { if (!r.ok) throw new Error("http " + r.status); return r.json(); }).then(function (j) { if (!j || !j.calendar || !j.calendar.events) throw new Error("format"); return j; }); }); });
    return p.then(function (j) {
      if (CALF && CALF.generated === j.generated) return;
      if (AUTO && String(AUTO.generated) > String(j.generated)) return;
      CALF = j;
      if (AUTO) { AUTO.calendar = j.calendar; AUTO.markets = AUTO.markets || {}; AUTO.markets.eco = j.kx; AUTO.markets.eco_last = j.kx_last; }
      try { tvApply(); } catch (x) { /* lecture en direct pas encore prête */ }
      try { renderCal(); } catch (x) { /* calendrier pas encore construit */ }
      try { renderDashBlock("next"); renderDashBlock("rel"); } catch (x) { /* tableau de bord pas encore construit */ }
    }).catch(function () { /* le calendrier complet arrive avec macro.json */ });
  }
  setInterval(function () {
    if (document.hidden) return; var c = CAL(); if (!c || !c.events) return; var now = Date.now();
    if (c.events.some(function (e) { var t = Date.parse(e.d); return !e.a && (e.f || e.p) && t < now - 45e3 && t > now - 25 * 60e3; })) loadCalF();
  }, 60000);
  /* Résultats en direct (7 déc. 2026) : de l'annonce à +30 min, la fiche Econoday de chaque publication sans chiffre est relue
     par le relais toutes les 10 s pendant 5 min, puis toutes les 40 s ; le chiffre s'affiche dès qu'Econoday le publie. */
  var ECOL = { last: {}, busy: {} };
  function ecoLivePoll() {
    var c = CAL(); if (!c || !c.events || document.hidden) return; var now = Date.now(), E = ECO(), todo = [];
    c.events.forEach(function (e) {
      var t = Date.parse(e.d); if (e.a || e.i === "Holiday" || !(e.f || e.p) || t > now - 2e3 || t < now - 30 * 60e3) return;
      var m = ecoFor(e); if (!m || !m.ev || !m.ev.fid) return; var f = m.ev.fid;
      if (ECOL.busy[f] || now - (ECOL.last[f] || 0) < (now - t < 5 * 60e3 ? 9e3 : 39e3) || todo.indexOf(f) >= 0) return; todo.push(f);
    });
    todo.slice(0, 6).forEach(function (f) {
      ECOL.busy[f] = 1; ECOL.last[f] = Date.now();
      fetch("https://macro-agent.philippembulu1.workers.dev/eco?fid=" + f, { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) {
        if (!j || !j.rows || !j.rows.length || !E[f]) return; var had = (E[f].rows || []).some(function (r) { return r.a; });
        E[f].rows = j.rows; E[f].live = j.at;
        if (!had && j.rows.some(function (r) { return r.a; })) { try { renderCal(); } catch (x) { /* calendrier pas construit */ } try { renderDashBlock("next"); renderDashBlock("rel"); } catch (x) { /* tableau de bord */ }
          try { ecoApply(); ecoMergeAuto(); } catch (x) { /* facultatif */ } mcxAv = null; mcxKey = ""; try { renderAuto(); } catch (x) { /* page non construite */ } } /* tableau macro aussi (21 déc. 2026) */
      }).catch(function () { /* relais injoignable : le robot prendra le relais */ }).then(function () { delete ECOL.busy[f]; });
    });
  }
  setInterval(ecoLivePoll, 5000);
  /* chiffre publié lu sur Econoday (relevé du robot ou lecture en direct), quand le calendrier ne l'a pas encore */
  function ecoApply() {
    var c = CAL(), now = Date.now(); if (!c || !c.events) return;
    c.events.forEach(function (e) { if (e.a || Date.parse(e.d) > now + 30e3) return; var m = ecoFor(e); if (m && m.row && m.row.a) { e.a = m.row.a; e.ae = m.ev.live ? "direct" : "robot"; if (m.row.rv) e.rv = m.row.rv; } });
  }
  /* 21 déc. 2026 : PMI de S&P Global (absents de TradingView) : le chiffre d'Econoday va aussi dans les séries du tableau macro,
     sans attendre le robot (même règle que fill_pmi : même pays, même indice, même heure, seulement si la case était vide) */
  function ecoMergeAuto() {
    var E = ECO(), T = (AUTO && AUTO.eu_guide && AUTO.eu_guide.tv) || {}, G = { EZ: "EU", UK: "GB" }, now = Date.now();
    Object.keys(E).forEach(function (k) {
      var x = E[k], t = x && Date.parse(x.d); if (!x || !/PMI/.test(x.n || "") || /ISM|Chicago|CFLP|Ivey|NBS|procure/i.test(x.n) || !(t <= now) || t < now - 5 * 864e5) return;
      (x.rows || []).forEach(function (r) {
        var kd = (/manufacturing|services|composite/i.exec(r.n || "") || [])[0], v = ecoVal(r.a); if (!kd || v === null || v < 20 || v > 80) return;
        var rx = new RegExp("^" + (G[x.cc] || x.cc) + "\\|S&P Global " + kd + " PMI( Flash| Final)?$", "i");
        Object.keys(T).forEach(function (q) { if (rx.test(q)) T[q].forEach(function (e) { if ((e.a === null || e.a === undefined) && Math.abs(Date.parse(e.d) - t) <= 20 * 6e4) { e.a = v; var pv = ecoVal(r.rv || r.pr); if (pv !== null) e.p = pv; e.live = 1; } }); });
      });
    });
  }
  /* Chiffres réels en direct par TradingView (16 déc. 2026, « qu'il apparaisse directement après la news ») : pour les
     publications sans fiche Econoday (décisions de banques centrales, emploi australien…), le relais lit le calendrier
     TradingView toutes les 10 s pendant 5 min, puis toutes les 30 s jusqu'à +30 min. Mêmes règles strictes que le robot
     (do_calendar) : même devise et pays, même heure, même période, même nature, précédent et prévision cohérents. Le robot
     repasse ensuite avec Econoday en priorité. */
  var TVL = { got: {}, rows: {}, last: 0, busy: 0 }, TV_CUR = { US: "USD", EU: "EUR", DE: "EUR", FR: "EUR", IT: "EUR", ES: "EUR", GB: "GBP", JP: "JPY", CH: "CHF", AU: "AUD", CA: "CAD", NZ: "NZD", CN: "CNY" };
  function tvKey(e) { return e.d + "|" + e.c + "|" + e.t; }
  function tvW(s) {
    var x = String(s || "").toLowerCase().replace(/federal funds rate|official cash rate|cash rate|overnight rate|main refinancing rate|official bank rate|(?:boj |snb )?policy rate|interest rate decision|rate decision|^\s*interest rate\s*$/g, " polrate ");
    x = x.replace(/m\/m/g, " mom ").replace(/y\/y/g, " yoy ").replace(/q\/q/g, " qoq ").replace(/inflation/g, "cpi").replace(/consumer price/g, "cpi");
    x = x.replace(/ex\.?[\s-]*food,?\s*(?:and\s+|&\s*)?energy,?\s*(?:and|&)\s*trade(?:\s+services)?/g, " corextrade ").replace(/(?:ex\.?|excluding|less)[\s-]*food,?\s*(?:and\s+|&\s*)?energy/g, " core ");
    x = x.replace(/\bnon[\s-]+/g, " nonx ").replace(/manufacturers/g, "manufacturing").replace(/\bex[\s-]*autos?\b/g, " core ").replace(/\bex[\s-]*transp\w*/g, " core ").replace(/\bippi\b/g, "ppi");
    x = x.replace(/producer\s*(?:&|and)?\s*(?:import\s+)?prices?(?:\s+index)?/g, " ppi ").replace(/\bwpi\b/g, " wholesale prices ").replace(/home price/g, "house price");
    var o = {}; (x.match(/[a-z]{3,}/g) || []).forEach(function (w) { if (["the", "and", "final", "prel", "flash", "rate", "index", "change"].indexOf(w) < 0) o[w] = 1; }); return o;
  }
  function tvNum(v, sc) { var k = { K: 1e3, M: 1e6, B: 1e9, T: 1e12 }; if (typeof v === "number") return v * (k[sc] || 1); var m = /^\s*[$€£¥]?\s*(-?\d+(?:\.\d+)?)\s*([KMBT])?/.exec(String(v === null || v === undefined ? "" : v)); return m ? parseFloat(m[1]) * (k[m[2]] || 1) : null; }
  function tvCb(e) { return /\b(policy|bank|cash|funds|refinancing|overnight|deposit(?: facility)?)\s+rate\b/i.test(e.t) && !/votes|statement|projection|minutes|conference|summary/i.test(e.t); }
  function tvPlaus(e, r) {
    if (/\b(revised|final|prel\w*|flash)\b/i.test(e.t)) return true;
    var pct = r.u === "%", L = [[e.p0 || e.p, r.p, 0.12], [e.f, r.f, 0.25]];
    for (var i = 0; i < L.length; i++) {
      var x = tvNum(L[i][0]), y = tvNum(L[i][1], r.s); if (x === null || y === null) continue;
      if (pct) { if (Math.abs(x - y) > Math.max(0.6, 0.5 * Math.max(Math.abs(x), Math.abs(y)))) return false; continue; }
      if (x && Math.abs(x) >= 1000 && Math.abs(y) < 1000 && !r.s && Math.abs(y * 1000 - x) <= 0.35 * Math.abs(x)) continue;
      if (Math.abs(x - y) > L[i][2] * Math.max(Math.abs(x), Math.abs(y)) && Math.abs(x - y) > 1.5) return false;
    }
    return true;
  }
  function tvFmt(e, r) {
    var v = r.a; if (v === null || v === undefined) return null;
    var m = /\d([KMBT])\s*$/.exec(String(e.f || "") || String(e.p || "")), K = { K: 1e3, M: 1e6, B: 1e9, T: 1e12 }, u = r.u || "";
    var pre = u.length <= 2 && !/[a-z]/i.test(u) && u !== "%" ? u : "";
    if (typeof v === "number" && u !== "%" && m && r.s !== m[1]) { var x = v * (K[r.s] || 1) / K[m[1]]; if (Math.abs(v * (K[r.s] || 1)) < K[m[1]] / 100 && v) return null; return pre + (Math.abs(x) < 1e4 ? String(+x.toPrecision(4)) : x.toFixed(0)) + m[1]; }
    return pre + String(typeof v === "number" ? +v.toPrecision(6) : v) + (r.s || "") + (u === "%" ? "%" : "");
  }
  /* même indicateur, noms différents (Forex Factory → TradingView) ; copie de SAME dans scripts/update_data.py */
  var TV_SAME = { "USD|Non-Farm Employment Change": "US|Non Farm Payrolls", "USD|ADP Non-Farm Employment Change": "US|ADP Employment Change", "USD|ADP Weekly Employment Change": "US|ADP Employment Change Weekly",
    "USD|Unemployment Claims": "US|Initial Jobless Claims", "USD|Crude Oil Inventories": "US|EIA Crude Oil Stocks Change", "USD|Natural Gas Storage": "US|EIA Natural Gas Stocks Change",
    "USD|Consumer Credit m/m": "US|Consumer Credit Change", "USD|HPI m/m": "US|House Price Index MoM", "EUR|M3 Money Supply y/y": "EU|M3 Money Supply Annual Growth",
    "CAD|RMPI m/m": "CA|Raw Materials Prices MoM", "CAD|Current Account": "CA|Current Account", "NZD|FPI m/m": "NZ|Food Price Index MoM",
    "NZD|BusinessNZ Manufacturing Index": "NZ|Business NZ PMI", "JPY|Core Machinery Orders m/m": "JP|Machinery Orders MoM", "CAD|NHPI m/m": "CA|New Housing Price Index MoM", "JPY|SPPI y/y": "JP|Services PPI YoY" };
  function tvMatch(e, rows) {
    var ft = Date.parse(e.d), cb = tvCb(e), fw = tvW(e.t), pre = /^(german|french|italian|spanish)\b/i.exec(e.t), best = null, now = Date.now();
    if (/^\s*\d+-\d+-\d+\s*$/.test(String(e.f || "") || String(e.p || ""))) return null; /* votes « 5-0-4 » */
    var same = TV_SAME[e.c + "|" + e.t];
    if (same) { var hit = rows.filter(function (r) { var et = Date.parse(r.d); return r.c + "|" + r.t === same && r.a !== null && r.a !== undefined && et <= now + 2 * 60e3 && Math.abs(et - ft) <= 6 * 60e3; })[0]; return hit ? tvFmt(e, hit) : null; }
    rows.forEach(function (r) {
      if (TV_CUR[r.c] !== e.c || ((r.a === null || r.a === undefined) && now - ft > 3600e3)) return; var et = Date.parse(r.d); /* 21 déc. 2026 : lignes prévues comprises, le chiffre d'une ligne voisine n'est plus pris */ if (!et || et > now + 2 * 60e3 || Math.abs(et - ft) > (cb ? 3 * 3600e3 : 6 * 60e3)) return;
      if (cb && (!/interest rate|policy rate|bank rate|cash rate|deposit|refinanc/i.test(r.t) || /projection|reserve balances|lending|swap|mortgage/i.test(r.t))) return;
      if (pre && r.c !== { german: "DE", french: "FR", italian: "IT", spanish: "ES" }[pre[1].toLowerCase()]) return;
      var tw = tvW(r.t), sc = 0, sj = 0, extra = 0; Object.keys(fw).forEach(function (w) { if (tw[w] && ["mom", "yoy", "qoq"].indexOf(w) < 0) { sc++; if (["core", "corextrade", "nonx"].indexOf(w) < 0) sj++; } }); if (!sj) return; /* « core » seul ne suffit pas */
      if (fw.gdp && tw.gdp && !!(fw.price || fw.prices) !== !!(tw.price || tw.prices)) return; /* indice des prix du PIB : pas le PIB */
      Object.keys(tw).forEach(function (w) { if (!fw[w]) extra++; });
      if ((/%/.test(String(e.f || "") + String(e.p || ""))) !== (r.u === "%")) return;
      var G = [["mom", "yoy", "qoq"], ["core", "corextrade"], ["nonx"]], bad = G.some(function (g, gi) { var a = g.filter(function (w) { return fw[w]; }).join(), b = g.filter(function (w) { return tw[w]; }).join(); return a !== b && (a || (gi > 0 && b)); }); if (bad) return;
      if (!tvPlaus(e, r)) return;
      var xp = tvNum(e.p0 || e.p), yp = tvNum(r.p, r.s), pm = xp !== null && yp !== null && Math.abs(xp - yp) < 1e-9 ? 1 : 0, cok = pre || e.c !== "EUR" || r.c === "EU" ? 1 : 0, k = [sc, pm, cok, -extra];
      if (!best || k.join() !== best.k.join() && (k[0] - best.k[0] || k[1] - best.k[1] || k[2] - best.k[2] || k[3] - best.k[3]) > 0) best = { k: k, r: r };
    });
    return best ? tvFmt(e, best.r) : null;
  }
  function tvApply() { var c = CAL(); if (!c || !c.events) return 0; var n = 0; c.events.forEach(function (e) { var g = !e.a && TVL.got[tvKey(e)]; if (g) { e.a = g; e.ae = "direct"; n++; } }); return n; }
  /* 21 déc. 2026 : toutes les publications chiffrées sont suivies en direct (avant : impact moyen et fort seulement), y compris celles
     que seul TradingView liste ; et une lecture à l'ouverture puis toutes les 5 min rattrape les 4 dernières heures. */
  function tvExact(e, rows) {
    var m = /^\[([A-Z]{2})\]\s*(.*)$/.exec(e.t), t = m ? m[2] : e.t, ft = Date.parse(e.d);
    var r = rows.filter(function (x) { return TV_CUR[x.c] === e.c && (!m || x.c === m[1]) && x.t.slice(0, 80) === t && Math.abs(Date.parse(x.d) - ft) < 6 * 60e3; })[0]; return r ? tvFmt(e, r) : null;
  }
  function tvLivePoll() {
    var c = CAL(); if (!c || !c.events || !AUTO || document.hidden || TVL.busy) return; var now = Date.now();
    var miss = c.events.filter(function (e) { if (e.a || e.i === "Holiday" || !(e.f || e.p || tvCb(e)) || TVL.got[tvKey(e)]) return false; var t = Date.parse(e.d); return t > now - 4 * 3600e3 && t < now + (tvCb(e) ? 3 * 3600e3 : -2e3); });
    var pend = miss.filter(function (e) { var t = Date.parse(e.d); return tvCb(e) ? t > now - 3 * 3600e3 : t > now - 30 * 60e3; });
    var hot = pend.some(function (e) { var t = Date.parse(e.d); return tvCb(e) || now - t < 5 * 60e3; });
    if (TVL.last && now - TVL.last < (hot ? 10e3 : pend.length ? 30e3 : 300e3)) return; TVL.last = now; TVL.busy = 1;
    var iso = function (t) { return new Date(t).toISOString().slice(0, 19) + ".000Z"; };
    fetch("https://macro-agent.philippembulu1.workers.dev/tvc?from=" + iso(now - 4 * 3600e3) + "&to=" + iso(now + 3 * 3600e3), { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) {
      var rows = (j && j.rows) || [], n = 0, m = 0;
      miss.forEach(function (e) { var a = e.src === "TV" ? tvExact(e, rows) : tvMatch(e, rows); if (a) { TVL.got[tvKey(e)] = a; n++; } });
      if (n) n = tvApply();
      /* semaine de fête : inscriptions au chômage US publiées la veille de la date de Forex Factory (même règle que le robot) */
      c.events.forEach(function (e) {
        if (e.c !== "USD" || e.t !== "Unemployment Claims" || e.a) return; var t = Date.parse(e.d); if (t <= now || t > now + 48 * 3600e3) return;
        var r = rows.filter(function (x) { return x.c === "US" && x.t === "Initial Jobless Claims" && x.a !== null && x.a !== undefined && Date.parse(x.d) <= now; })[0], v = r && tvFmt(e, r); if (v) { e.d0 = e.d; e.d = r.d.replace(".000Z", "Z"); e.a = v; e.ae = "direct"; n++; }
      });
      rows.forEach(function (r) { if (r.a !== null && r.a !== undefined) TVL.rows[r.c + "|" + r.t + "|" + r.d] = r; });
      try { m = tvMergeAuto(rows); } catch (x) { /* facultatif */ }
      if (n) { try { renderCal(); } catch (x) { /* calendrier pas construit */ } try { renderDashBlock("next"); renderDashBlock("rel"); } catch (x) { /* tableau de bord */ } }
      if (n || m) { mcxAv = null; mcxKey = ""; try { renderAuto(); } catch (x) { /* page non construite */ } } /* tableau macro, banques centrales, fiches */
    }).catch(function () { /* relais injoignable : le robot prendra le relais */ }).then(function () { TVL.busy = 0; });
  }
  /* après chaque relecture du fichier du robot : les chiffres lus en direct qu'il n'a pas encore sont remis */
  function tvKeep() { try { ecoApply(); ecoMergeAuto(); } catch (x) { /* facultatif */ } try { tvApply(); return tvMergeAuto(Object.keys(TVL.rows).map(function (k) { return TVL.rows[k]; })); } catch (x) { return 0; } }
  /* 19 déc. 2026 (demande : « quand les nouvelles données sortent, qu'elles soient établies ») : le chiffre lu en direct sur
     TradingView est aussi ajouté aux séries des indicateurs (fiche pays, comparateur, tableau des indicateurs) sans attendre le
     robot. Seulement pour une série que le robot suit déjà (même source, même titre, même pays), seulement si le chiffre est
     publié (heure passée) et seulement s'il manquait : le robot le confirme ou le remplace à son passage suivant. */
  function tvMergeAuto(rows) {
    if (!AUTO) return 0; var n = 0, now = Date.now();
    rows.forEach(function (r) {
      if (r.a === null || r.a === undefined || !r.t || !r.c || Date.parse(r.d) > now + 6e4) return;
      var k16 = String(r.d).slice(0, 16), us = r.c === "US";
      var arr = us ? AUTO.ism && AUTO.ism.series && AUTO.ism.series["tv." + r.t] : AUTO.eu_guide && AUTO.eu_guide.tv && AUTO.eu_guide.tv[r.c + "|" + r.t]; if (!arr || !arr.length) return;
      var ex = arr.filter(function (e) { return String(e.d).slice(0, 16) === k16; })[0];
      if (ex) { if (ex.a === null || ex.a === undefined) { ex.a = r.a; if (r.f !== null && r.f !== undefined) ex.f = r.f; if (r.p !== null && r.p !== undefined) ex.p = r.p; ex.live = 1; n++; } return; }
      var last = arr[arr.length - 1];
      if (String(last.d).slice(0, 16) < k16) { arr.push(us ? { d: k16 + ":00Z", a: r.a, f: r.f, p: r.p, t: r.t, live: 1 } : { d: k16 + ":00Z", a: r.a, f: r.f, p: r.p, u: r.u || "", sc: r.s || "", live: 1 }); n++; }
    });
    return n;
  }
  setInterval(tvLivePoll, 5000);
  function KX() { var m = (AUTO && AUTO.markets) || {}; return { open: (CALF && CALF.kx) || m.eco || [], last: (CALF && CALF.kx_last) || m.eco_last || {} }; }
  var KX_MAP = [["KXCPI", /^CPI m\/m$|^Inflation Rate MoM$/i, "%"], ["KXCPICORE", /^Core CPI m\/m$|^Core Inflation Rate MoM$/i, "%"], ["KXCPIYOY", /^CPI y\/y$|^Inflation Rate YoY$/i, "%"], ["KXPAYROLLS", /Non[- ]?Farm (Employment Change|Payrolls)$/i, "K"],
    ["KXU3", /^Unemployment Rate$/i, "%"], ["KXGDP", /^(Advance |Prelim |Final )?GDP q\/q$|^GDP Growth Rate QoQ( Adv| 2nd Est| 3rd Est)?$/i, "%"], ["KXJOBLESSCLAIMS", /^Unemployment Claims$|^Initial Jobless Claims$/i, "K"],
    ["KXPCECORE", /^Core PCE Price Index (m\/m|MoM)$/i, "%"], ["KXISMPMI", /^ISM Manufacturing PMI$/i, ""],
    ["KXEAHICPYOY", /^CPI Flash Estimate y\/y$|^Inflation Rate YoY Flash$|^HICP Flash/i, "%", "EUR"], ["KXEZCPIYOYF", /^CPI Flash Estimate y\/y$|^Inflation Rate YoY Flash$/i, "%", "EUR"],
    ["KXEZGDPQOQF", /^Flash GDP q\/q$|^GDP Growth Rate QoQ Flash$/i, "%", "EUR"], ["KXEZGDPYOYF", /^Flash GDP y\/y$|^GDP Growth Rate YoY Flash$/i, "%", "EUR"],
    ["KXDECPIPREL", /^German Prelim CPI y\/y$|^\[DE\] Inflation Rate YoY Prel$/i, "%", "EUR"], ["KXDEGDPQOQF", /^German (Prelim|Flash) GDP q\/q$|^\[DE\] GDP Growth Rate QoQ Flash$/i, "%", "EUR"],
    ["KXDEIFO", /Ifo Business Climate$/i, "", "EUR"], ["KXDEZEW", /^(German )?ZEW Economic Sentiment|^\[DE\] ZEW Economic Sentiment/i, "", "EUR"], ["KXDEGFK", /GfK Consumer Climate|GfK Consumer Confidence/i, "", "EUR"]];
  function kxFor(e) {
    var mp = KX_MAP.filter(function (x) { return (x[3] || "USD") === e.c && x[1].test(e.t); })[0]; if (!mp) return null;
    var t = Date.parse(e.d), K = KX(), hit = null, near = function (r) { return r && r.s === mp[0] && Math.abs(Date.parse(r.close + (r.close.length <= 16 ? ":00Z" : "")) - t) < 36 * 36e5; };
    K.open.forEach(function (r) { if (!hit && near(r)) hit = r; });
    if (!hit) Object.keys(K.last).forEach(function (k) { if (!hit && near(K.last[k])) hit = K.last[k]; });
    return hit ? { r: hit, u: mp[2] } : null;
  }
  function kxAt(st, x) { /* probabilité que le chiffre dépasse x (interpolation entre seuils) */
    if (x <= st[0][0]) return st[0][1]; if (x >= st[st.length - 1][0]) return st[st.length - 1][1];
    for (var i = 1; i < st.length; i++) if (x <= st[i][0]) { var a = st[i - 1], b = st[i]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); }
    return null;
  }
  function kxMed(st) { for (var i = 1; i < st.length; i++) if (st[i - 1][1] >= 0.5 && st[i][1] <= 0.5) { var a = st[i - 1], b = st[i]; return a[1] === b[1] ? a[0] : a[0] + (b[0] - a[0]) * (a[1] - 0.5) / (a[1] - b[1]); } return null; }
  function evKalshi(e) {
    var k = kxFor(e); if (!k) return "";
    var st = k.r.st, u = k.u, med = kxMed(st), f = numOf(e.f), a = numOf(e.a), nd = u === "K" ? 0 : u === "" ? 1 : 2;
    var fv = function (v) { return v === null ? "–" : fmtN(v, nd) + (u === "K" ? " k" : u === "%" ? " %" : ""); };
    var pf = f !== null ? kxAt(st, f) : null, closed = Date.parse(k.r.close + ":00Z") < Date.now();
    var L = [];
    if (med !== null) L.push((closed ? "Juste avant la publication, le marché attendait" : "Le marché attend") + " un chiffre autour de <b>" + fv(med) + "</b> (médiane)" + (f !== null ? ", pour un consensus des économistes à " + fv(f) : "") + ".");
    if (pf !== null) L.push("Probabilité d'un chiffre <b>au-dessus du consensus</b> : <b>" + fmtN(pf * 100, 0) + " %</b>" + (pf > 0.6 ? " : le marché parie sur une surprise à la hausse." : pf < 0.4 ? " : le marché parie sur une surprise à la baisse." : " : pas de pari net."));
    if (a !== null && med !== null) { var pa = kxAt(st, a); L.push("Publié : <b>" + fv(a) + "</b>, soit " + (Math.abs(a - med) < 1e-9 ? "exactement l'attente du marché." : (a > med ? "au-dessus" : "en dessous") + " de l'attente du marché" + (pa !== null ? " (le marché ne donnait que " + fmtN((a > med ? pa : 1 - pa) * 100, 0) + " % de chances à un chiffre " + (a > med ? "aussi haut" : "aussi bas") + ")." : "."))); }
    var bars = [], i;
    for (i = 0; i < st.length; i++) { var pIn = st[i][1] - (i + 1 < st.length ? st[i + 1][1] : 0); if (pIn < 0.005) continue; bars.push({ l: i + 1 < st.length ? fv(st[i][0]) + " à " + fv(st[i + 1][0]) : "plus de " + fv(st[i][0]), p: pIn, on: a !== null && a >= st[i][0] && (i + 1 >= st.length || a < st[i + 1][0]), cs: f !== null && f >= st[i][0] && (i + 1 >= st.length || f < st[i + 1][0]) }); }
    var mx = Math.max.apply(null, bars.map(function (b) { return b.p; }).concat([0.01]));
    var h = '<div class="kxbars">' + bars.map(function (b) { return '<div class="kxb' + (b.on ? " on" : "") + '"><span>' + b.l + (b.cs ? ' <small>consensus</small>' : "") + '</span><i style="width:' + Math.max(2, b.p / mx * 100).toFixed(0) + '%"></i><b>' + fmtN(b.p * 100, 0) + " %</b></div>"; }).join("") + "</div>";
    return '<h3>Attentes du marché (Kalshi)</h3><ul class="advice" style="padding-top:0">' + L.map(function (x) { return "<li>" + x + "</li>"; }).join("") + "</ul>" + h +
      '<p class="hint" style="max-width:none">Marché de prédiction réglementé (contrats « au-dessus de X »), relevé le ' + esc(String(k.r.asof || "").replace("T", " à ").replace("Z", " UTC")) + ". Ce n'est pas une prévision de banque : c'est ce que les participants paient pour chaque issue.</p>";
  }
  /* ---------- Fiche d'une publication : banques citées, emploi et PIB américains en détail, traduction, jours fériés (29 nov. 2026) ---------- */
  /* 1. Banques et gérants cités dans les articles relevés autour de la publication (phrase d'origine, jamais de chiffre ajouté) */
  var BANKS_RX = /\b(Goldman Sachs|Goldman|JPMorgan|JP Morgan|J\.P\. Morgan|Morgan Stanley|BlackRock|Citi(?:group|bank)?|Bank of America|BofA|Wells Fargo|Barclays|Deutsche Bank|UBS|HSBC|ING|Nomura|BNP Paribas|Societe Generale|Société Générale|SocGen|Commerzbank|ABN Amro|Rabobank|Natixis|Credit Agricole|Crédit Agricole|Danske|Nordea|Pimco|PIMCO|Vanguard|State Street|Fidelity|Amundi|Allianz|TD Securities|RBC|Scotiabank|BMO|Capital Economics|Oxford Economics|Pantheon|Evercore|Jefferies|Mizuho|MUFG|Standard Chartered|Macquarie|Westpac|ANZ|Berenberg|Saxo|Schroders|Invesco|Lazard|Bloomberg Economics|Bloomberg Intelligence)\b/;
  function evBanks(e) {
    var kw = EV_KW.filter(function (x) { return x[0].test(e.t); })[0]; if (!kw || !AUTO) return "";
    var t = Date.parse(e.d), lo = Math.min(t, Date.now()) - 10 * 864e5, hi = t + 2 * 864e5, cty = EV_CTY[e.c], seen = {}, out = [];
    [].concat(AUTO.analyses || [], AUTO.flash || [], AUTO.news || [], AUTO.consensus_auto || []).forEach(function (x) {
      var d = Date.parse(x.ts || x.d || ""), txt = ((x.t || "") + ". " + (x.x || "")).replace(/\s+/g, " "); if (!x.t || !x.l || isNaN(d) || d < lo || d > hi || seen[x.l]) return;
      if (!kw[1].test(txt) || (cty && !cty.test(txt))) return;
      var sents = txt.split(/(?<=[.!?])\s+/).filter(function (s) { return BANKS_RX.test(s) && kw[1].test(s + " " + x.t); }); if (!sents.length && !(x.bank && BANKS_RX.test(x.bank))) return;
      seen[x.l] = 1; var bank = ((sents[0] || x.bank || "").match(BANKS_RX) || [x.bank || ""])[0];
      out.push({ b: bank, s: sents[0] || x.t, l: x.l, d: d, src: x.src || x.s || "" });
    });
    if (!out.length) return '<h3>Ce que disent les banques</h3><p class="hint" style="max-width:none">Aucune banque citée sur ce sujet dans les articles relevés ces 10 derniers jours. Les notes de recherche des banques (prévisions nominatives) sont réservées à leurs clients ; le terminal montre ce qui en est repris publiquement.</p>';
    out.sort(function (a, b) { return b.d - a.d; });
    return '<h3>Ce que disent les banques (' + out.length + ')</h3><ul class="evnews">' + out.slice(0, 8).map(function (x) {
      return '<li><small><span class="pill t-bank">' + esc(x.b) + "</span> " + esc(new Date(x.d).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })) + " · " + esc(x.src) + '</small><p>« ' + esc(x.s.slice(0, 320)) + ' »</p><a href="' + esc(x.l) + '" target="_blank" rel="noopener">Lire l\'article ›</a></li>';
    }).join("") + '</ul><p class="hint" style="max-width:none">Phrases reprises telles quelles des articles relevés (en anglais), où une banque ou un gérant est cité. Les notes complètes des banques sont réservées à leurs clients.</p>';
  }
  /* 2. Emploi américain en détail : créations par secteur (FRED/BLS), heures, participation, chômage large */
  var JOBS_US = [["PAYEMS", "Total (NFP)"], ["USPRIV", "Secteur privé"], ["USGOVT", "Administrations publiques"], ["USEHS", "Éducation et santé"], ["USLAH", "Loisirs et hôtellerie"], ["USPBS", "Services aux entreprises"],
    ["USTRADE", "Commerce de détail"], ["USFIRE", "Activités financières"], ["MANEMP", "Industrie manufacturière"], ["USCONS", "Construction"]];
  function diffs(h) { var o = []; for (var i = 1; i < h.length; i++) o.push([h[i][0], Math.round((h[i][1] - h[i - 1][1]) * 10) / 10]); return o; }
  function evJobsUS() {
    if (typeof fred !== "function" || !fred("PAYEMS") || !fred("PAYEMS").hist) return "";
    var mo = function (d) { return MOIS[parseInt(String(d).slice(5, 7), 10) - 1] + " " + String(d).slice(2, 4); };
    var rows = JOBS_US.filter(function (x) { var f = fred(x[0]); return f && f.hist && f.hist.length > 4; }).map(function (x) { var D = diffs(fred(x[0]).hist), L = D[D.length - 1], P = D[D.length - 2], a3 = (D[D.length - 1][1] + D[D.length - 2][1] + D[D.length - 3][1]) / 3, a12 = D.slice(-12).reduce(function (s, v) { return s + v[1]; }, 0) / Math.min(12, D.length); return { k: x[0], n: x[1], L: L, P: P, a3: a3, a12: a12 }; });
    if (!rows.length) return "";
    var tot = rows[0], sec = rows.filter(function (r) { return r.k !== "PAYEMS" && r.k !== "USPRIV"; }), mx = Math.max.apply(null, sec.map(function (r) { return Math.abs(r.L[1]); }).concat([1]));
    var up = sec.slice().sort(function (a, b) { return b.L[1] - a.L[1]; }), sg = function (v) { return (v >= 0 ? "+" : "−") + fmtN(Math.abs(v), 0); };
    var hr = fred("AWHAETP"), cp = fred("CIVPART"), u6 = fred("U6RATE");
    var txt = "En " + mo(tot.L[0]) + " : <b>" + sg(tot.L[1]) + " k</b> emplois (mois d'avant " + sg(tot.P[1]) + " k ; moyenne 3 mois " + sg(tot.a3) + " k ; moyenne 12 mois " + sg(tot.a12) + " k)." +
      " Les créations viennent surtout de <b>" + up[0].n.toLowerCase() + "</b> (" + sg(up[0].L[1]) + " k) et de " + up[1].n.toLowerCase() + " (" + sg(up[1].L[1]) + " k) ; le plus faible : " + up[up.length - 1].n.toLowerCase() + " (" + sg(up[up.length - 1].L[1]) + " k)." +
      (rows[1] && rows[1].k === "USPRIV" ? " Secteur privé : " + sg(rows[1].L[1]) + " k" + (Math.abs(tot.L[1]) > 0 ? " (" + fmtN(rows[1].L[1] / tot.L[1] * 100, 0) + " % du total)" : "") + ". Des créations portées par le public et la santé sont jugées moins solides par les marchés." : "");
    var id = "job" + Math.floor(Math.random() * 1e6);
    setTimeout(function () { var D = diffs(fred("PAYEMS").hist).slice(-24); anaChart($(id), [{ label: "NFP", color: "#f2b01e", bars: true, pts: D }], { h: 200, dec: 0, unit: " k" }); }, 60);
    return '<h3>Emploi américain en détail</h3><p class="hint" style="max-width:none">' + txt + '</p><div class="tbl"><table class="evbund"><thead><tr><th>Secteur</th><th class="r">' + mo(tot.L[0]) + '</th><th></th><th class="r">Mois d\'avant</th><th class="r">Moy. 3 mois</th><th class="r">Moy. 12 mois</th></tr></thead><tbody>' +
      rows.map(function (r) { var main = r.k === "PAYEMS" || r.k === "USPRIV"; return "<tr" + (r.k === "PAYEMS" ? ' class="on"' : "") + "><td>" + (main ? "<b>" + r.n + "</b>" : r.n) + '</td><td class="r num ' + (r.L[1] >= 0 ? "up" : "down") + '"><b>' + sg(r.L[1]) + ' k</b></td><td class="hzbar">' + (main ? "" : '<i style="width:' + (Math.abs(r.L[1]) / mx * 100).toFixed(0) + "%;background:" + (r.L[1] >= 0 ? "#3fbf86" : "#e5586c") + '"></i>') + '</td><td class="r num">' + sg(r.P[1]) + ' k</td><td class="r num">' + sg(r.a3) + ' k</td><td class="r num">' + sg(r.a12) + " k</td></tr>"; }).join("") + "</tbody></table></div>" +
      '<div class="stats" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;margin:8px 0">' + [[hr, "Heures par semaine", 1, " h"], [cp, "Participation", 1, " %"], [u6, "Chômage large (U6)", 1, " %"]].filter(function (x) { return x[0]; }).map(function (x) { var f = x[0], d = f.v - f.prev; return '<div class="stat"><small>' + x[1] + "</small><b>" + fmt(f.v, x[2]) + x[3] + '</b><small class="' + (Math.abs(d) < 1e-9 ? "" : d > 0 ? "up" : "down") + '">' + (Math.abs(d) < 1e-9 ? "inchangé" : (d > 0 ? "+" : "−") + fmt(Math.abs(d), x[2])) + " · " + mo(f.asof) + "</small></div>"; }).join("") + "</div>" +
      '<div class="uchart" id="' + id + '"></div><p class="hint" style="max-width:none">BLS via FRED : niveaux d\'emploi corrigés des variations saisonnières, créations = différence d\'un mois sur l\'autre (en milliers).</p>';
  }
  /* 3. PIB américain : contribution de chaque moteur à la croissance (BEA via FRED, en points, rythme annualisé) */
  var GDP_US = [["DPCERY2Q224SBEA", "Consommation des ménages", "#3fbf86"], ["A006RY2Q224SBEA", "Investissement privé", "#5aa9e6"], ["A014RY2Q224SBEA", "dont stocks", "#94a3b8"], ["A822RY2Q224SBEA", "Dépenses publiques", "#c084fc"], ["A019RY2Q224SBEA", "Commerce extérieur", "#e5586c"]];
  function evGdpUS() {
    if (typeof fred !== "function" || !fred("A191RL1Q225SBEA")) return "";
    var g = fred("A191RL1Q225SBEA"), q = function (d) { return "T" + Math.ceil(parseInt(String(d).slice(5, 7), 10) / 3) + " " + String(d).slice(0, 4); };
    var rows = GDP_US.filter(function (x) { return fred(x[0]); }).map(function (x) { var f = fred(x[0]); return { n: x[1], c: x[2], v: f.v, p: f.prev, k: x[0] }; });
    var mx = Math.max.apply(null, rows.map(function (r) { return Math.abs(r.v); }).concat([0.1])), main = rows.filter(function (r) { return r.k !== "A014RY2Q224SBEA"; }).sort(function (a, b) { return b.v - a.v; });
    var txt = "PIB réel du " + q(g.asof) + " : <b>" + (g.v >= 0 ? "+" : "−") + fmt(Math.abs(g.v), 1) + " %</b> en rythme annualisé (trimestre d'avant " + fmt(g.prev, 1) + " %)." +
      (main.length ? " Le premier moteur : <b>" + main[0].n.toLowerCase() + "</b> (" + (main[0].v >= 0 ? "+" : "−") + fmt(Math.abs(main[0].v), 2) + " pt) ; le plus gros frein : <b>" + main[main.length - 1].n.toLowerCase() + "</b> (" + (main[main.length - 1].v >= 0 ? "+" : "−") + fmt(Math.abs(main[main.length - 1].v), 2) + " pt)." : "") +
      " La consommation et l'investissement disent si la demande intérieure tient ; les stocks et le commerce extérieur sont volatils et souvent corrigés le trimestre suivant.";
    var id = "gdp" + Math.floor(Math.random() * 1e6);
    setTimeout(function () { anaChart($(id), GDP_US.filter(function (x) { return fred(x[0]) && fred(x[0]).hist; }).map(function (x) { return { label: x[1].split(" ")[0], color: x[2], width: 1.6, pts: fred(x[0]).hist.slice(-12) }; }).concat([{ main: true, label: "PIB", color: "#f6f1e6", width: 2.2, dots: true, pts: g.hist ? g.hist.slice(-12) : [] }]), { h: 230, dec: 1, unit: "", tags: true }); }, 60);
    return '<h3>PIB américain : d\'où vient la croissance</h3><p class="hint" style="max-width:none">' + txt + '</p><div class="tbl"><table class="evbund"><thead><tr><th>Moteur</th><th class="r">Contribution ' + q(g.asof) + '</th><th></th><th class="r">Trimestre d\'avant</th></tr></thead><tbody>' +
      rows.map(function (r) { return "<tr><td><i class=\"hzdot\" style=\"background:" + r.c + "\"></i>" + r.n + '</td><td class="r num ' + (r.v >= 0 ? "up" : "down") + '"><b>' + (r.v >= 0 ? "+" : "−") + fmt(Math.abs(r.v), 2) + ' pt</b></td><td class="hzbar"><i style="width:' + (Math.abs(r.v) / mx * 100).toFixed(0) + "%;background:" + r.c + '"></i></td><td class="r num">' + (r.p === null || r.p === undefined ? "–" : (r.p >= 0 ? "+" : "−") + fmt(Math.abs(r.p), 2) + " pt") + "</td></tr>"; }).join("") +
      '<tr class="on"><td><b>PIB réel (annualisé)</b></td><td class="r num"><b>' + (g.v >= 0 ? "+" : "−") + fmt(Math.abs(g.v), 1) + ' %</b></td><td></td><td class="r num">' + fmt(g.prev, 1) + " %</td></tr></tbody></table></div><div class=\"uchart\" id=\"" + id + '"></div><p class="hint" style="max-width:none">BEA via FRED : contributions en points de pourcentage à la croissance annualisée du PIB réel (la somme des moteurs, hors « dont stocks », redonne la croissance).</p>';
  }
  function evDeep(e) {
    if (e.c !== "USD") return "";
    if (/Non[- ]?Farm|Payrolls|Employment Change|Unemployment Rate|Average Hourly|Participation/i.test(e.t) && !/ADP|Claims/i.test(e.t)) return evJobsUS();
    if (/GDP/i.test(e.t) && !/Price|Deflator|GDPNow/i.test(e.t)) return evGdpUS();
    return "";
  }
  /* 4. Analyse Econoday en français : phrase par phrase avec le dictionnaire du terminal (tr.json, traduit par l'analyste IA) */
  function ecoFR(txt) {
    var S = String(txt || "").replace(/\s+/g, " ").trim().split(/(?<=[.!?])\s+(?=[A-Z0-9“"])/), D = (typeof TRX !== "undefined" && TRX.srv) || {}, n = 0;
    var fr = S.map(function (s) { var t = D[s]; if (t) n++; return t || s; }).join(" ");
    return n ? { t: fr, all: n === S.length, n: n, of: S.length } : null;
  }
  function ecoText(txt) {
    var f = ecoFR(txt); if (!f) return "<p>" + esc(txt) + '</p><small class="trwait">Traduction française en cours (mise à jour chaque heure par l\'analyste IA).</small>';
    return "<p>" + esc(f.t) + "</p>" + (f.all ? "" : '<small class="trwait">' + f.n + " phrase" + (f.n > 1 ? "s" : "") + " sur " + f.of + " traduite" + (f.n > 1 ? "s" : "") + " ; le reste arrive avec la prochaine traduction.</small>") + '<details class="trorig"><summary>Texte original (anglais)</summary><p>' + esc(txt) + "</p></details>";
  }
  /* 5. Jours fériés des marchés : règles officielles (Bourse de New York et système TARGET2 de la zone euro) */
  function easter(y) { var a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1; return new Date(Date.UTC(y, mo - 1, da)); }
  function nthDow(y, m, dow, n) { var d = new Date(Date.UTC(y, m, 1)), off = (dow - d.getUTCDay() + 7) % 7; if (n > 0) return new Date(Date.UTC(y, m, 1 + off + (n - 1) * 7)); var last = new Date(Date.UTC(y, m + 1, 0)), o2 = (last.getUTCDay() - dow + 7) % 7; return new Date(Date.UTC(y, m, last.getUTCDate() - o2)); }
  function observed(d) { var w = d.getUTCDay(); return w === 6 ? new Date(d.getTime() - 864e5) : w === 0 ? new Date(d.getTime() + 864e5) : d; }
  function holidays(y) {
    var E = easter(y), L = [], add = function (c, d, t, w) { L.push({ c: c, d: d.toISOString().slice(0, 10), t: t, w: w }); }, U = function (m, d) { return new Date(Date.UTC(y, m, d)); };
    add("USD", observed(U(0, 1)), "Jour de l'an", "Bourse de New York et marché obligataire fermés");
    add("USD", nthDow(y, 0, 1, 3), "Martin Luther King Day", "Bourse de New York fermée");
    add("USD", nthDow(y, 1, 1, 3), "Presidents' Day", "Bourse de New York fermée");
    add("USD", new Date(E.getTime() - 2 * 864e5), "Vendredi saint", "Bourse de New York fermée");
    add("USD", nthDow(y, 4, 1, -1), "Memorial Day", "Bourse de New York fermée");
    add("USD", observed(U(5, 19)), "Juneteenth", "Bourse de New York fermée");
    add("USD", observed(U(6, 4)), "Fête de l'indépendance", "Bourse de New York fermée");
    add("USD", nthDow(y, 8, 1, 1), "Labor Day", "Bourse de New York fermée");
    add("USD", nthDow(y, 9, 1, 2), "Columbus Day", "marché obligataire fermé, actions ouvertes");
    add("USD", U(10, 11), "Veterans Day", "marché obligataire fermé, actions ouvertes");
    add("USD", nthDow(y, 10, 4, 4), "Thanksgiving", "Bourse de New York fermée ; le lendemain, séance courte");
    add("USD", observed(U(11, 25)), "Noël", "Bourse de New York fermée");
    /* séances courtes de la Bourse de New York (fermeture à 13 h, heure de New York ; marché obligataire à 14 h) */
    var half = function (d, t) { if (d.getUTCDay() === 0 || d.getUTCDay() === 6) return; if (L.some(function (h) { return h.c === "USD" && h.d === d.toISOString().slice(0, 10); })) return; L.push({ c: "USD", d: d.toISOString().slice(0, 10), t: t, w: "Bourse de New York fermée à 13 h (heure de New York), liquidité faible", half: true }); };
    half(U(6, 3), "Veille de la fête de l'indépendance"); half(new Date(nthDow(y, 10, 4, 4).getTime() + 864e5), "Lendemain de Thanksgiving"); half(U(11, 24), "Veille de Noël");
    add("EUR", U(0, 1), "Jour de l'an", "système de paiement TARGET2 fermé");
    add("EUR", new Date(E.getTime() - 2 * 864e5), "Vendredi saint", "TARGET2 fermé, la plupart des bourses européennes fermées");
    add("EUR", new Date(E.getTime() + 864e5), "Lundi de Pâques", "TARGET2 fermé, la plupart des bourses européennes fermées");
    add("EUR", U(4, 1), "Fête du travail", "TARGET2 fermé");
    add("EUR", U(11, 25), "Noël", "TARGET2 fermé");
    add("EUR", U(11, 26), "Saint-Étienne (26 déc.)", "TARGET2 fermé");
    return L.filter(function (h) { var w = new Date(h.d + "T12:00:00Z").getUTCDay(); return w !== 0 && w !== 6; }).sort(function (x, z) { return x.d < z.d ? -1 : x.d > z.d ? 1 : 0; });
  }
  /* ---------- D'où vient l'inflation (29 nov. 2026) ----------
     Zone euro : contributions officielles d'Eurostat (en points) de chaque poste à l'inflation annuelle (AUTO.hicp_ez).
     États-Unis : taux sur 1 an et sur 1 mois de chaque composante de l'IPC (BLS, AUTO.infl_us.s.cpi_*) ; l'API gratuite
     du BLS ne donne pas les poids, donc pas de contribution calculée : on compare chaque poste à l'inflation globale. */
  var HZ_LAB = { TOTAL: "Inflation globale", NRG: "Énergie", ELC_GAS: "Électricité et gaz", FUEL: "Carburants", FOOD: "Alimentation, alcool, tabac", FOOD_P: "Alimentation transformée", FOOD_NP: "Alimentation non transformée",
    IGD_NNRG: "Biens industriels hors énergie", SERV: "Services", SERV_HOUS: "Services du logement", SERV_TRA: "Services de transport", SERV_REC: "Loisirs et services personnels", SERV_COM: "Communication", SERV_MSC: "Autres services",
    TOT_X_NRG_FOOD: "Sous-jacente (hors énergie et alimentation)", CP01: "Alimentation et boissons", CP02: "Alcool et tabac", CP03: "Habillement et chaussures", CP04: "Logement, eau, électricité, gaz", CP05: "Ameublement et entretien",
    CP06: "Santé", CP07: "Transport", CP08: "Information et communication", CP09: "Loisirs, sport et culture", CP10: "Éducation", CP11: "Restaurants et hébergement", CP12: "Assurances et services financiers", CP13: "Soins personnels et divers" };
  var HZ_COL = { NRG: "#e5586c", SERV: "#5aa9e6", IGD_NNRG: "#c084fc", FOOD: "#3fbf86", TOTAL: "#f2b01e" };
  function inflEvent(e) { return /CPI|Inflation|HICP|PCE|Consumer Price/i.test(e.t) && !/PPI|Producer|Import|Export|Expectation|Wholesale|Bavaria|Brandenburg|Hesse|Saxony|Westphalia|Wuerttemberg|Tobacco|Index$/i.test(e.t); }
  function lastOf(a) { return a && a.length ? a[a.length - 1] : null; }
  function evInflEZ() {
    var H = AUTO && AUTO.hicp_ez; if (!H || !H.ctr) return "";
    var C = H.ctr, R = H.rate || {}, tot = lastOf(R.TOTAL), core = lastOf(R.TOT_X_NRG_FOOD), per = H.asof;
    var mo = function (ym) { return MOIS[parseInt(String(ym).slice(5, 7), 10) - 1] + " " + String(ym).slice(0, 4); };
    var main = ["NRG", "SERV", "IGD_NNRG", "FOOD"].filter(function (k) { return C[k]; }), sum = main.reduce(function (s, k) { return s + lastOf(C[k])[1]; }, 0);
    var mx = Math.max.apply(null, main.map(function (k) { return Math.abs(lastOf(C[k])[1]); }).concat([0.01]));
    var rows = main.map(function (k) {
      var c = C[k], v = lastOf(c)[1], pv = c.length > 1 ? c[c.length - 2][1] : null, r = lastOf(R[k]), d = pv === null ? null : v - pv;
      return '<tr><td><i class="hzdot" style="background:' + HZ_COL[k] + '"></i>' + HZ_LAB[k] + '</td><td class="r num"><b>' + (v >= 0 ? "+" : "−") + fmt(Math.abs(v), 2) + ' pt</b></td><td class="hzbar"><i style="width:' + (Math.abs(v) / mx * 100).toFixed(0) + "%;background:" + HZ_COL[k] + '"></i></td><td class="r num">' + (sum ? fmt(v / sum * 100, 0) + " %" : "–") + '</td><td class="r num">' + (r ? fmt(r[1], 1) + " %" : "–") + '</td><td class="r num ' + (d === null || Math.abs(d) < 0.005 ? "" : d > 0 ? "up" : "down") + '">' + (d === null ? "–" : (d >= 0 ? "+" : "−") + fmt(Math.abs(d), 2)) + "</td></tr>";
    }).join("");
    var moves = main.map(function (k) { var c = C[k]; return { k: k, d: c.length > 1 ? lastOf(c)[1] - c[c.length - 2][1] : 0 }; }).sort(function (a, b) { return Math.abs(b.d) - Math.abs(a.d); });
    var top = main.slice().sort(function (a, b) { return lastOf(C[b])[1] - lastOf(C[a])[1]; });
    var txt = "En " + mo(per) + ", l'inflation de la zone euro est de <b>" + (tot ? fmt(tot[1], 1) + " %" : "–") + "</b>" + (core ? " (sous-jacente " + fmt(core[1], 1) + " %)" : "") + ". Elle vient d'abord de <b>" + HZ_LAB[top[0]].toLowerCase() + "</b> (" + fmt(lastOf(C[top[0]])[1], 2) + " pt, " + (sum ? fmt(lastOf(C[top[0]])[1] / sum * 100, 0) + " %" : "") + "), puis de " + HZ_LAB[top[1]].toLowerCase() + " (" + fmt(lastOf(C[top[1]])[1], 2) + " pt)." +
      (moves[0] && Math.abs(moves[0].d) >= 0.02 ? " Sur un mois, c'est <b>" + HZ_LAB[moves[0].k].toLowerCase() + "</b> qui a le plus bougé (" + (moves[0].d > 0 ? "+" : "−") + fmt(Math.abs(moves[0].d), 2) + " pt)." : "");
    var div = Object.keys(C).filter(function (k) { return /^CP\d\d$/.test(k); }).map(function (k) { return { k: k, v: lastOf(C[k])[1], r: lastOf(R[k]) }; }).sort(function (a, b) { return b.v - a.v; });
    var dmx = Math.max.apply(null, div.map(function (x) { return Math.abs(x.v); }).concat([0.01]));
    var sub = ["ELC_GAS", "FUEL", "FOOD_P", "FOOD_NP", "SERV_HOUS", "SERV_TRA", "SERV_REC", "SERV_COM", "SERV_MSC"].filter(function (k) { return R[k]; });
    var id = "hzc" + Math.floor(Math.random() * 1e6), fm = R.NRG && lastOf(R.NRG)[0] > per ? lastOf(R.NRG)[0] : null;
    if (fm) txt = "<b>Estimation flash de " + mo(fm) + "</b> : " + ["TOTAL", "TOT_X_NRG_FOOD", "NRG", "FOOD", "IGD_NNRG", "SERV"].filter(function (k) { return R[k] && lastOf(R[k])[0] === fm; }).map(function (k) { return HZ_LAB[k].toLowerCase() + " " + fmt(lastOf(R[k])[1], 1) + " %"; }).join(", ") + " (sur 1 an). Les contributions détaillées ci-dessous portent sur " + mo(per) + ", dernier mois définitif.<br>" + txt;
    var h = '<h3>D\'où vient l\'inflation (zone euro)</h3><p class="hint" style="max-width:none">' + txt + '</p>' +
      '<div class="tbl"><table class="evbund"><thead><tr><th>Grand poste</th><th class="r">Contribution</th><th></th><th class="r">Part</th><th class="r">Sur 1 an</th><th class="r">Contrib. sur 1 mois</th></tr></thead><tbody>' + rows + "</tbody></table></div>" +
      '<div class="uchart" id="' + id + '" style="margin-top:6px"></div>' +
      '<h3>Détail par poste de dépense</h3><div class="hzdiv">' + div.map(function (x) { return '<div><span>' + HZ_LAB[x.k] + '</span><i style="width:' + (Math.abs(x.v) / dmx * 100).toFixed(0) + "%;background:" + (x.v >= 0 ? "#f2b01e" : "#3fbf86") + '"></i><b>' + (x.v >= 0 ? "+" : "−") + fmt(Math.abs(x.v), 2) + " pt</b><small>" + (x.r ? fmt(x.r[1], 1) + " % sur 1 an" : "") + "</small></div>"; }).join("") + "</div>" +
      (sub.length ? '<h3>Sous-postes à surveiller (sur 1 an)</h3><div class="tbl"><table class="evbund"><tbody>' + sub.map(function (k) { var r = R[k], v = lastOf(r), p = r.length > 1 ? r[r.length - 2][1] : null; return "<tr><td>" + HZ_LAB[k] + '</td><td class="r num"><b>' + fmt(v[1], 1) + ' %</b></td><td class="r num ' + (p === null ? "" : v[1] > p ? "up" : v[1] < p ? "down" : "") + '">' + (p === null ? "" : (v[1] - p >= 0 ? "+" : "−") + fmt(Math.abs(v[1] - p), 1) + " pt sur 1 mois") + "</td></tr>"; }).join("") + "</tbody></table></div>" : "") +
      '<p class="hint" style="max-width:none">Eurostat, contributions officielles à l\'inflation annuelle de la zone euro (nomenclature ECOICOP 2018), dernier mois définitif : ' + mo(per) + ". L'estimation flash du début de mois ne donne que les grands postes : elle est dans « Composantes détaillées » quand Econoday la publie.</p>";
    setTimeout(function () { anaChart($(id), ["NRG", "SERV", "IGD_NNRG", "FOOD"].filter(function (k) { return C[k]; }).map(function (k) { return { label: HZ_LAB[k].split(",")[0], color: HZ_COL[k], width: 1.8, pts: C[k].map(function (p) { return [p[0] + "-01", p[1]]; }) }; }).concat(R.TOTAL ? [{ main: true, label: "Inflation", color: "#f6f1e6", width: 2.2, dots: true, pts: R.TOTAL.map(function (p) { return [p[0] + "-01", p[1]]; }) }] : []), { h: 230, dec: 2, unit: " pt", tags: true }); }, 60);
    return h;
  }
  var US_CPI = [["cpi_all", "IPC global"], ["cpi_core", "Sous-jacent (hors énergie et alimentation)"], ["cpi_energy", "Énergie"], ["cpi_food", "Alimentation"], ["cpi_goods", "Biens hors alimentation et énergie"],
    ["cpi_serv", "Services hors énergie"], ["shelter", "Logement (shelter)"], ["cpi_oer", "Loyer imputé des propriétaires"], ["cpi_rent", "Loyers"], ["supercore", "Services hors logement (supercore)"],
    ["cpi_usedcars", "Voitures d'occasion"], ["cpi_transp", "Services de transport"], ["cpi_medsrv", "Services médicaux"]];
  function evInflUS() {
    var S = AUTO && AUTO.infl_us && AUTO.infl_us.s; if (!S || !S.cpi_all) return "";
    var all = S.cpi_all, rows = US_CPI.filter(function (x) { return S[x[0]]; }).map(function (x) {
      var s = S[x[0]], d = s.v - all.v, mm = s.mm;
      return "<tr" + (x[0] === "cpi_all" ? ' class="on"' : "") + "><td>" + x[1] + '</td><td class="r num"><b>' + fmt(s.v, 1) + ' %</b></td><td class="r num">' + (mm === undefined || mm === null ? "–" : (mm >= 0 ? "+" : "−") + fmt(Math.abs(mm), 1) + " %") + '</td><td class="r num">' + (s.mm_prev === undefined || s.mm_prev === null ? "–" : (s.mm_prev >= 0 ? "+" : "−") + fmt(Math.abs(s.mm_prev), 1) + " %") + "</td><td>" + (x[0] === "cpi_all" ? "référence" : Math.abs(d) < 0.25 ? "comme la moyenne" : d > 0 ? '<span class="up">pousse vers le haut</span>' : '<span class="down">freine</span>') + "</td></tr>";
    }).join("");
    var mmL = US_CPI.slice(2).filter(function (x) { return S[x[0]] && typeof S[x[0]].mm === "number"; }).map(function (x) { return { n: x[1], v: S[x[0]].mm }; }).sort(function (a, b) { return b.v - a.v; });
    var moF = function (d) { return MOIS[parseInt(String(d).slice(5, 7), 10) - 1] + " " + String(d).slice(0, 4); }, mo = moF(all.mm_asof || all.asof), moY = moF(all.asof);
    var txt = "IPC : <b>" + fmt(all.v, 1) + " %</b> sur 1 an (" + moY + ")" + (typeof all.mm === "number" ? ", " + (all.mm >= 0 ? "+" : "−") + fmt(Math.abs(all.mm), 1) + " % sur 1 mois (" + mo + ")" : "") + (S.cpi_core ? " ; sous-jacent " + fmt(S.cpi_core.v, 1) + " %" : "") + "." +
      (mmL.length >= 2 ? " Ce mois-ci, la plus forte hausse vient de <b>" + mmL[0].n.toLowerCase() + "</b> (" + (mmL[0].v >= 0 ? "+" : "−") + fmt(Math.abs(mmL[0].v), 1) + " %), le plus gros frein de <b>" + mmL[mmL.length - 1].n.toLowerCase() + "</b> (" + (mmL[mmL.length - 1].v >= 0 ? "+" : "−") + fmt(Math.abs(mmL[mmL.length - 1].v), 1) + " %)." : "") +
      (S.shelter && S.supercore ? " Le logement (" + fmt(S.shelter.v, 1) + " %) et les services hors logement (" + fmt(S.supercore.v, 1) + " %) disent si l'inflation est installée : ce sont les deux chiffres que la Fed regarde." : "");
    var id = "usc" + Math.floor(Math.random() * 1e6);
    setTimeout(function () { anaChart($(id), [["cpi_energy", "Énergie", "#e5586c"], ["cpi_food", "Alimentation", "#3fbf86"], ["cpi_goods", "Biens", "#c084fc"], ["cpi_serv", "Services", "#5aa9e6"], ["cpi_all", "IPC", "#f6f1e6"]].filter(function (x) { return S[x[0]] && S[x[0]].hist; }).map(function (x) { return { label: x[1], color: x[2], width: x[0] === "cpi_all" ? 2.2 : 1.6, main: x[0] === "cpi_all", pts: S[x[0]].hist }; }), { h: 230, dec: 1, unit: " %", tags: true }); }, 60);
    return '<h3>D\'où vient l\'inflation (États-Unis)</h3><p class="hint" style="max-width:none">' + txt + '</p><div class="tbl"><table class="evbund"><thead><tr><th>Composante</th><th class="r">Sur 1 an (' + moY + ')</th><th class="r">Sur 1 mois (' + mo + ')</th><th class="r">Mois d\'avant</th><th>Par rapport à l\'IPC global</th></tr></thead><tbody>' + rows + '</tbody></table></div><div class="uchart" id="' + id + '" style="margin-top:6px"></div>' +
      '<p class="hint" style="max-width:none">BLS, indices corrigés des variations saisonnières (dernier mois : ' + mo + (moY !== mo ? " ; sur 1 an, " + moY + " : le mois de référence de l'année précédente n'a pas été publié" : "") + "). Le BLS ne publie pas le poids de chaque poste dans son API gratuite : on compare chaque composante à l'inflation globale au lieu de calculer sa contribution.</p>";
  }
  function evInfl(e) { if (!inflEvent(e)) return ""; return e.c === "EUR" ? evInflEZ() : e.c === "USD" && !/PCE/i.test(e.t) ? evInflUS() : ""; }
  /* Toutes les analyses d'une donnée, dans le panneau « Analyses » du terminal (pas de site extérieur) */
  var anTheme = null;
  document.addEventListener("click", function (ev) {
    var b = ev.target.closest && ev.target.closest("[data-evnews],[data-anclear]"); if (!b) return;
    if (b.hasAttribute("data-anclear")) { anTheme = null; renderAnalyses(); return; }
    var e = CAL() && CAL().events[+b.getAttribute("data-evnews")]; if (!e) return;
    var kw = EV_KW.filter(function (x) { return x[0].test(e.t); })[0];
    anTheme = { l: frEvent(e.t).t + " (" + e.c + ")", kw: kw ? kw[1] : new RegExp(e.t.split(/\s+/)[0], "i"), cty: EV_CTY[e.c] };
    closeDetail(); setTimeout(function () { openPanel("analyses"); renderAnalyses(); }, 60);
  });
  /* ---------- Bande des prévisions et composantes détaillées (29 nov. 2026) ----------
     Econoday (robot do_econoday → calendar.json « eco » et macro.json « econoday ») : pour chaque publication américaine,
     consensus (médiane des prévisionnistes), fourchette (prévision la plus basse → bande basse, la plus haute → bande haute),
     réel et révision de chaque composante, analyse après publication (« Highlights ») et perspectives. */
  function ECO() { return (CALF && CALF.eco) || (AUTO && AUTO.econoday && AUTO.econoday.ev) || {}; }
  function ecoVal(x) { /* "62,000" "200K" "7.425M" "$-133.0B" "0.3%" → nombre dans une unité commune */
    var s = String(x === null || x === undefined ? "" : x).replace(/−/g, "-"), m = /-?\d[\d,]*(?:\.\d+)?/.exec(s.replace(/\$/g, "")); if (!m) return null;
    var v = parseFloat(m[0].replace(/,/g, "")); if (/\d\s*K\b/i.test(s)) v *= 1e3; else if (/\d\s*M\b/.test(s)) v *= 1e6; else if (/\d\s*B\b/i.test(s)) v *= 1e9; else if (/\d\s*T\b/.test(s)) v *= 1e12; return v;
  }
  function ecoSame(a, b) { return a !== null && b !== null && (Math.abs(a - b) <= Math.max(Math.abs(a), Math.abs(b)) * 0.015 + 1e-9); }
  /* 16 déc. 2026 : les 8 devises (Econoday les couvre maintenant) ; même pays, même période (m/m, y/y, q/q) et même nature
     (sous-jacent ou non) exigés, comme le robot (cal_econoday), pour ne jamais afficher le chiffre d'une autre ligne */
  var ECO_PRE = { german: "DE", french: "FR", italian: "IT" }, ECO_CCC = { USD: "US", EUR: "EZ", GBP: "UK", JPY: "JP", CAD: "CA", AUD: "AU", NZD: "NZ", CHF: "CH", CNY: "CN" };
  function ecoPer(s) { s = String(s || "").toLowerCase(); return /m\/m|\bmom\b|month over month|monthly/.test(s) ? "m" : /y\/y|\byoy\b|year over year|annual|12-month/.test(s) ? "y" : /q\/q|\bqoq\b|quarter over quarter|quarterly/.test(s) ? "q" : ""; }
  function ecoCore(s) { return /\bcore\b|\bex[\s-]|excluding|less food|trimmed|median/i.test(String(s || "")); }
  function ecoFor(e) {
    if (!ECO_CCC[e.c]) return null; var t = Date.parse(e.d), E = ECO(), best = null, pre = /^(german|french|italian)\b/i.exec(e.t) || /^\[([A-Z]{2})\]/.exec(e.t), cc = pre ? ECO_PRE[pre[1].toLowerCase()] || pre[1] : ECO_CCC[e.c]; /* « [DE] … » : pays de la ligne, jamais la fiche de la zone euro */
    Object.keys(E).forEach(function (k) { var x = E[k]; if (x && x.d && (x.c || "USD") === e.c && (!x.cc || x.cc === cc || (!pre && e.c === "EUR" && x.cc === "EZ")) && Math.abs(Date.parse(x.d) - t) <= 3 * 60e3 && (x.rows || []).length) {
      var f = ecoVal(e.f), p = ecoVal(e.p0 || e.p), a = ecoVal(e.a), mm = /m\/m|MoM/i.test(e.t), yy = /y\/y|YoY/i.test(e.t), core = /Core|ex[ -]/i.test(e.t), pe = ecoPer(e.t), co = ecoCore(e.t);
      x.rows.forEach(function (r) {
        var rp = ecoPer(r.n) || ecoPer(x.n), cnt = pe === "" && rp === "m" && /\d[KMB]\b/.test(String(e.f || "") + String(e.p || "")) && !/%/.test(String(r.pr || "") + String(r.cs || "") + String(r.a || ""));
        if ((rp !== pe && !cnt) || ecoCore(r.n) !== co) return; /* « Employment - M/M » (Australie) = « Employment Change » : un nombre */
        var kw = String(r.n || "").toLowerCase().match(/manufacturing|services|composite|input|output|imports?|exports?|claimant|earnings|rpi|hicp/g) || [];
        if (kw.some(function (z) { return e.t.toLowerCase().indexOf(z.replace(/s$/, "")) < 0; })) return; /* autre ligne de la fiche (ex. Services pour un PMI industrie) */
        var tm = (e.t.toLowerCase().match(/trimmed|median/) || [])[0]; if (tm && String(r.n || "").toLowerCase().indexOf(tm) < 0) return; /* inflation tronquée ou médiane (Canada) ≠ sous-jacente */
        if (e.es && e.es !== String(x.n || "").slice(0, 40) + " · " + String(r.n || "").slice(0, 40)) return; /* ligne déjà choisie par le robot */
        var sc = 0; if (ecoSame(ecoVal(r.cs), f)) sc += 3; if (ecoSame(ecoVal(r.pr), p) || ecoSame(ecoVal(r.rv), p)) sc += 2; if (a !== null && ecoSame(ecoVal(r.a), a)) sc += 2;
        if (mm && /M\/M/i.test(r.n)) sc++; if (yy && /Y\/Y/i.test(r.n)) sc++; if (core === /Core|Ex |Less /i.test(r.n)) sc += 0.5;
        var w = e.t.toLowerCase().split(/[^a-z]+/).filter(function (z) { return z.length > 3; }); w.forEach(function (z) { if ((x.n + " " + r.n).toLowerCase().indexOf(z) >= 0) sc += 0.5; });
        if (!best || sc > best.sc) best = { sc: sc, ev: x, row: r };
      }); } });
    return best && best.sc >= 2 ? best : null;
  }
  function ecoPos(v, lo, hi) { return v === null || lo === null || hi === null ? null : v > hi + 1e-12 ? "au-dessus de la bande haute" : v < lo - 1e-12 ? "sous la bande basse" : "dans la fourchette"; }
  function bandBar(lo, hi, cs, a, pr, km) { /* barre : fourchette des économistes, consensus, précédent, réel, marché */
    var pts = [lo, hi, cs, a, pr, km].filter(function (v) { return v !== null && v !== undefined && isFinite(v); }); if (pts.length < 2) return "";
    var mn = Math.min.apply(null, pts), mx = Math.max.apply(null, pts), pad = (mx - mn || Math.abs(mx) || 1) * 0.18; mn -= pad; mx += pad;
    var x = function (v) { return ((v - mn) / (mx - mn) * 100).toFixed(1); };
    var h = '<div class="bandbar">' + (lo !== null && hi !== null ? '<span class="bb-zone" style="left:' + x(lo) + "%;width:" + Math.max(0.8, x(hi) - x(lo)) + '%"></span>' : "");
    if (pr !== null) h += '<span class="bb-mk pr" style="left:' + x(pr) + '%" title="Précédent"></span>';
    if (cs !== null) h += '<span class="bb-mk cs" style="left:' + x(cs) + '%" title="Consensus (médiane)"></span>';
    if (km !== null && km !== undefined) h += '<span class="bb-mk km" style="left:' + x(km) + '%" title="Médiane du marché (Kalshi)"></span>';
    if (a !== null) h += '<span class="bb-mk a ' + (hi !== null && a > hi ? "up" : lo !== null && a < lo ? "down" : "in") + '" style="left:' + x(a) + '%" title="Réel"></span>';
    return h + "</div>";
  }
  function evBand(e) {
    var m = ecoFor(e), dec = function (s) { return esc(String(s === null || s === undefined ? "–" : s).replace(/(\d)\.(\d)/g, "$1,$2")); };
    if (m) {
      var r = m.row, lo = ecoVal(r.lo), hi = ecoVal(r.hi), cs = ecoVal(r.cs), a = ecoVal(r.a) !== null ? ecoVal(r.a) : ecoVal(e.a), pr = ecoVal(r.rv || r.pr), k = kxFor(e), km = null;
      if (k) { var md = kxMed(k.r.st); km = md === null ? null : k.u === "K" ? md * 1e3 : md; }
      var L = [];
      if (lo !== null && hi !== null) {
        L.push("Bande basse <b>" + dec(r.lo) + "</b> · médiane (consensus) <b>" + dec(r.cs) + "</b> · bande haute <b>" + dec(r.hi) + "</b>" + (pr !== null ? " · précédent " + dec(r.rv || r.pr) : "") + ".");
        L.push("Un chiffre <b class=\"up\">au-dessus de " + dec(r.hi) + "</b> dépasse la prévision la plus haute : vraie <b>surprise à la hausse</b>. Un chiffre <b class=\"down\">sous " + dec(r.lo) + "</b> est sous la plus basse : vraie <b>surprise à la baisse</b>. Entre les deux, le marché réagit surtout à l'écart avec la médiane.");
        if (hi - lo <= Math.abs(cs || 1) * 0.02 + 1e-9) L.push("Fourchette très étroite : les prévisionnistes sont d'accord, le moindre écart surprendra.");
        else if (cs !== null && hi - cs > (cs - lo) * 1.8) L.push("Fourchette tirée vers le haut : une partie des prévisionnistes voit plus haut que la médiane.");
        else if (cs !== null && cs - lo > (hi - cs) * 1.8) L.push("Fourchette tirée vers le bas : une partie des prévisionnistes voit plus bas que la médiane.");
      } else if (cs !== null) L.push("Consensus " + dec(r.cs) + " (fourchette non publiée pour cette composante).");
      if (km !== null && lo !== null && hi !== null) L.push("Médiane du marché (Kalshi) : " + (km > hi ? "<b>au-dessus de la bande haute</b> : le marché parie plus haut que tous les économistes." : km < lo ? "<b>sous la bande basse</b> : le marché parie plus bas que tous les économistes." : "dans la fourchette des économistes."));
      if (a !== null && lo !== null && hi !== null) { var ps = ecoPos(a, lo, hi); L.push("Publié : <b class=\"" + (a > hi ? "up" : a < lo ? "down" : "") + "\">" + dec(r.a || e.a) + "</b>, " + ps + (ps === "dans la fourchette" ? " (" + (cs !== null ? (a > cs ? "au-dessus" : a < cs ? "en dessous" : "au niveau") + " de la médiane" : "") + ")." : " : " + (a > hi ? "plus haut" : "plus bas") + " que la prévision la plus " + (a > hi ? "haute" : "basse") + " des économistes.")); }
      if (r.rv && r.pr && r.rv !== r.pr) L.push("Le précédent a été révisé de " + dec(r.pr) + " à <b>" + dec(r.rv) + "</b>.");
      return '<h3>Bande des prévisions (économistes)</h3>' + bandBar(lo, hi, cs, a, pr, km) + '<div class="bandleg"><span><i class="z"></i>fourchette des économistes</span><span><i class="cs"></i>médiane</span><span><i class="pr"></i>précédent</span>' + (km !== null ? '<span><i class="km"></i>marché (Kalshi)</span>' : "") + '<span><i class="a"></i>réel</span></div><ul class="advice" style="padding-top:0">' + L.map(function (x) { return "<li>" + x + "</li>"; }).join("") + '</ul><p class="hint" style="max-width:none">Sondage Econoday auprès des économistes des banques et instituts (« ' + esc(m.ev.n) + " »" + (m.ev.per ? ", " + esc(m.ev.per) : "") + "). Les noms des banques et leurs prévisions individuelles ne sont pas publiés gratuitement.</p>";
    }
    /* Hors États-Unis : bande habituelle calculée sur les surprises passées (pas un sondage) */
    var H = evHist(e).filter(function (x) { return x.a !== null && x.f !== null && x.d < String(e.d).slice(0, 10); }), f = numOf(e.f);
    if (f === null || H.length < 5) return "";
    var sur = H.map(function (x) { return x.a - x.f; }), sd = Math.sqrt(sur.reduce(function (s, x) { return s + x * x; }, 0) / sur.length); if (!sd) return "";
    var a2 = numOf(e.a), u = (String(e.f).match(/[%KMBT]$/i) || [""])[0], nd = (String(e.f).split(/[.,]/)[1] || "").replace(/\D/g, "").length;
    var fv = function (v) { return fmt(v, Math.min(3, nd)) + u; }, lo2 = f - sd, hi2 = f + sd;
    return '<h3>Bande habituelle des surprises</h3>' + bandBar(lo2, hi2, f, a2, numOf(e.p), null) +
      '<ul class="advice" style="padding-top:0"><li>Bande basse <b>' + fv(lo2) + "</b> · prévision <b>" + esc(String(e.f).replace(/(\d)\.(\d)/g, "$1,$2")) + "</b> · bande haute <b>" + fv(hi2) + "</b> (± l'écart habituel des " + H.length + " dernières publications).</li><li>Au-dessus de la bande haute : <b>surprise à la hausse</b> ; en dessous de la bande basse : <b>surprise à la baisse</b>.</li>" +
      (a2 !== null ? "<li>Publié : <b class=\"" + (a2 > hi2 ? "up" : a2 < lo2 ? "down" : "") + "\">" + esc(String(e.a).replace(/(\d)\.(\d)/g, "$1,$2")) + "</b>, " + ecoPos(a2, lo2, hi2).replace("au-dessus de la bande haute", "au-dessus de la bande haute (vraie surprise)").replace("sous la bande basse", "sous la bande basse (vraie surprise)") + ".</li>" : "") +
      '</ul><p class="hint" style="max-width:none">Calcul maison à partir des écarts passés entre chiffre et prévision : Econoday ne publie pas de fourchette des économistes pour cette publication.</p>';
  }
  /* Composantes détaillées : toutes les lignes du communiqué (Econoday), avec la bande de chaque composante */
  function evComps(e) {
    var m = ecoFor(e); if (!m || m.ev.rows.length < 2) return "";
    var dec = function (s) { return esc(String(s === null || s === undefined || s === "" ? "–" : s).replace(/(\d)\.(\d)/g, "$1,$2")); };
    var nUp = 0, nDn = 0, nIn = 0;
    var rows = m.ev.rows.map(function (r) {
      var lo = ecoVal(r.lo), hi = ecoVal(r.hi), a = ecoVal(r.a), cs = ecoVal(r.cs), ps = ecoPos(a, lo, hi);
      if (ps === "au-dessus de la bande haute") nUp++; else if (ps === "sous la bande basse") nDn++; else if (ps) nIn++;
      var tag = ps ? '<span class="' + (ps.indexOf("dessus") >= 0 ? "up" : ps.indexOf("sous") >= 0 ? "down" : "") + '">' + (ps === "dans la fourchette" ? (cs !== null && a !== null ? (a > cs ? "dans la bande, au-dessus de la médiane" : a < cs ? "dans la bande, sous la médiane" : "sur la médiane") : ps) : ps) + "</span>" : a !== null && cs !== null ? (a > cs ? "au-dessus du consensus" : a < cs ? "sous le consensus" : "conforme") : "–";
      return "<tr" + (r === m.row ? ' class="on"' : "") + "><td>" + esc(r.n) + '</td><td class="r num">' + dec(r.pr) + (r.rv && r.rv !== r.pr ? '<br><small>révisé ' + dec(r.rv) + "</small>" : "") + '</td><td class="r num">' + dec(r.cs) + '</td><td class="r num">' + (r.lo ? dec(r.lo) + " à " + dec(r.hi) : "–") + '</td><td class="r num"><b>' + dec(r.a) + "</b></td><td>" + tag + "</td></tr>";
    }).join("");
    var tot = nUp + nDn + nIn, read = tot ? "Sur " + tot + " composantes : <b class=\"up\">" + nUp + " au-dessus de la bande haute</b>, <b class=\"down\">" + nDn + " sous la bande basse</b>, " + nIn + " dans la fourchette." : "Chiffres réels pas encore publiés : comparez chaque composante à sa fourchette au moment de la publication.";
    return '<h3>Composantes détaillées (' + m.ev.rows.length + ")</h3><p class=\"hint\" style=\"max-width:none\">" + read + '</p><div class="tbl"><table class="evbund"><thead><tr><th>Composante</th><th class="r">Précédent</th><th class="r">Consensus</th><th class="r">Bande basse à haute</th><th class="r">Réel</th><th>Lecture</th></tr></thead><tbody>' + rows + "</tbody></table></div>";
  }
  /* Analyse des institutions : Econoday (après publication et perspectives) puis articles des analystes */
  function evInst(e) {
    var m = ecoFor(e), h = "";
    if (m && (m.ev.hl || m.ev.out)) {
      var url = "https://fidelityfiplus.econoday.com/byevent?fid=" + m.ev.fid + "&year=" + String(m.ev.d).slice(0, 4) + "&lid=0";
      h += '<h3>Analyse Econoday</h3>' + (m.ev.hl ? '<div class="instbox"><small>Après la publication</small>' + ecoText(m.ev.hl) + "</div>" : "") + (m.ev.out ? '<div class="instbox"><small>Ce qu\'attendent les prévisionnistes</small>' + ecoText(m.ev.out) + "</div>" : "") +
        '<p class="hint" style="max-width:none">Analyse rédigée par Econoday. <a href="https://translate.google.com/translate?sl=en&tl=fr&u=' + encodeURIComponent(url) + '" target="_blank" rel="noopener">Lire en français ›</a> · <a href="' + esc(url) + '" target="_blank" rel="noopener">fiche Econoday ›</a></p>';
    }
    var ix = CAL() ? CAL().events.indexOf(e) : -1;
    return h + evBanks(e) + evNews(e) + (ix >= 0 ? '<div class="evana"><button type="button" class="btn" data-evnews="' + ix + '">Toutes les analyses de cette donnée dans le terminal ›</button><small>notes des banques, analyses et fil d\'actualités du terminal, filtrés sur cette publication</small></div>' : "");
  }
  /* Publications du même pays à la même minute : l'analyse se fait sur le paquet (ex. IPC global, sous-jacent, sur 1 mois et sur 1 an) */
  function evBundle(e) {
    var c = CAL(); if (!c) return ""; var t = Date.parse(e.d);
    var B = c.events.filter(function (x) { return x.c === e.c && Math.abs(Date.parse(x.d) - t) <= 60e3 && !/holiday/i.test(x.t) && (x.f || x.p || x.a); });
    if (B.length < 2) return "";
    var FAM = [/PPI|Producer|Output|Input|Factory Gate/i, /CPI|Inflation|HICP|RPI|Consumer Price/i, /Employment|Payroll|Unemployment|Earnings|Wage|Jobless|Claims|Participation|Labou?r/i, /GDP|Growth Rate/i, /PMI|ISM/i,
      /Retail|Spending|Sales/i, /Housing|Home|Building|Permit|Mortgage/i, /Trade|Export|Import|Balance|Current Account/i, /Confidence|Sentiment/i, /Production|Manufacturing|Orders/i];
    var famOf = function (x) { for (var i = 0; i < FAM.length; i++) if (FAM[i].test(x.t)) return i; return -1; }, fe = famOf(e), others = 0;
    if (fe >= 0) { var Bf = B.filter(function (x) { return famOf(x) === fe; }); if (Bf.length >= 2) { others = B.length - Bf.length; B = Bf; } }
    if (B.length < 2) return "";
    var rk = function (x) { return x === e ? 0 : x.f ? (calImpOf(x) === "High" ? 1 : 2) : 3; };
    B.sort(function (x, y) { return rk(x) - rk(y); });
    var dec = function (s) { return esc(String(s === null || s === undefined ? "" : s).replace(/(\d)\.(\d)/g, "$1,$2")); };
    var good = 0, bad = 0, same = 0;
    var rows = B.map(function (x) {
      var a = numOf(x.a), f = numOf(x.f), p = numOf(x.p), g = a !== null && f !== null ? calGood(x, a, f) : 0, s = a !== null && f !== null ? a - f : null;
      if (s !== null) { if (Math.abs(s) < 1e-9) same++; else if (g > 0) good++; else if (g < 0) bad++; }
      var trend = a === null && f !== null && p !== null ? (f > p ? "hausse attendue" : f < p ? "baisse attendue" : "stable attendu") : s === null ? "–" : Math.abs(s) < 1e-9 ? "conforme" : (s > 0 ? "au-dessus" : "en dessous");
      return "<tr" + (x === e ? ' class="on"' : "") + "><td>" + esc(frEvent(x.t).t) + ' <span class="ffimp ' + esc(calImpOf(x)) + '"></span></td><td class="r num ' + (g > 0 ? "up" : g < 0 ? "down" : "") + '">' + (dec(x.a) || "–") + '</td><td class="r num">' + (dec(x.f) || "–") + '</td><td class="r num">' + (dec(x.p) || "–") + "</td><td>" + trend + "</td></tr>";
    }).join("");
    var n = good + bad + same, read = n ? "Lecture d'ensemble : " + good + " composante" + (good > 1 ? "s" : "") + " meilleure" + (good > 1 ? "s" : "") + " que prévu, " + bad + " moins bonne" + (bad > 1 ? "s" : "") + (same ? ", " + same + " conforme" + (same > 1 ? "s" : "") : "") + " → " + (good > bad ? "plutôt <b class=\"up\">favorable</b> au " + esc(e.c) : bad > good ? "plutôt <b class=\"down\">défavorable</b> au " + esc(e.c) : "<b>sans signal net</b>") + ". Les marchés regardent surtout la composante sous-jacente (hors énergie et alimentation) et les révisions." :
      "Ces " + B.length + " chiffres sortent à la même minute : la réaction dépend de l'ensemble, pas d'un seul chiffre.";
    if (others) read += " (" + others + " autre" + (others > 1 ? "s" : "") + " publication" + (others > 1 ? "s" : "") + " d'un autre sujet à la même minute, non comptée" + (others > 1 ? "s" : "") + ".)";
    return '<h3>Publié en même temps (' + B.length + ")</h3><p class=\"hint\" style=\"max-width:none\">" + read + '</p><div class="tbl"><table class="evbund"><thead><tr><th>Composante</th><th class="r">Réel</th><th class="r">Prévu</th><th class="r">Précédent</th><th>Lecture</th></tr></thead><tbody>' + rows + "</tbody></table></div>";
  }
  /* Lien vers la vue d'analyse de l'indicateur (historique, consensus, composantes officielles) */
  var EV_ANA = [[/Non[- ]?Farm (Employment Change|Payrolls)$/i, "nfp"], [/^Unemployment Rate$/i, "unemp"], [/^Core CPI|Core Inflation Rate|^Trimmed Mean CPI|^Median CPI|^CPI Core/i, "core"], [/^CPI |^Inflation Rate|^HICP|^National CPI|^Tokyo CPI|^Consumer Price Index/i, "cpi"],
    [/^Core PCE Price Index/i, "pcec"], [/^PCE Price Index/i, "pce"], [/^(Core )?PPI/i, "ppi"], [/^Average (Hourly|Weekly) Earnings|^Average Earnings|^Wage (Price Index|Growth)|^Average Cash Earnings/i, "wage"], [/^Employment Cost Index/i, "eci"],
    [/^JOLTS/i, "jolts"], [/Unemployment Claims|Jobless Claims/i, "claims"], [/GDP q\/q|GDP Growth Rate QoQ/i, "gdpq"], [/GDP y\/y|GDP Growth Rate YoY/i, "gdpy"], [/^ISM Manufacturing PMI/i, "ismm"], [/^ISM Services PMI/i, "isms"],
    [/Manufacturing PMI/i, "pmim"], [/Services PMI/i, "pmis"], [/Retail Sales/i, "retail"], [/Trade Balance/i, "trade"], [/Consumer (Confidence|Sentiment)|UoM Consumer Sentiment/i, "conf"],
    [/Inflation Expectations/i, "mich1"], [/Import Prices/i, "impp"]];
  function evAnaKey(e) { var m = EV_ANA.filter(function (x) { return x[0].test(e.t); })[0]; return m && typeof ANA !== "undefined" && ANA[m[1]] ? m[1] : null; }
  function evAnaLink(e) {
    var k = evAnaKey(e); if (!k) return "";
    var cp = (ANA[k].comps || []).map(function (x) { return x[0]; });
    return '<div class="evana"><button type="button" class="btn" data-evana="' + k + "|" + esc(e.c) + '">Analyse complète de l\'indicateur ›</button><small>historique, consensus, surprises' + (cp.length ? " et composantes : " + esc(cp.slice(0, 4).join(", ")) + (cp.length > 4 ? "…" : "") : "") + "</small></div>";
  }
  document.addEventListener("click", function (ev) {
    var b = ev.target.closest && ev.target.closest("[data-evana]"); if (!b) return;
    var p = b.getAttribute("data-evana").split("|"); closeDetail(); setTimeout(function () { openAna(p[0], p[1]); }, 60);
  });
  /* Ce qu'en disent les analystes et la presse : titres relevés par le robot autour de la publication (pas de chiffre inventé) */
  var EV_CTY = { USD: /\bU\.?S\.?\b|United States|America|\bFed\b|Treasur|Wall Street|dollar/i, EUR: /euro|ECB|German|France|French|Ital|Spain|Spanish|Eurozone/i, GBP: /\bUK\b|Brit|England|BoE|sterling|pound/i, JPY: /Japan|BoJ|Tokyo|\byen\b/i,
    CHF: /Swiss|Switzerland|SNB|franc/i, AUD: /Australia|RBA|\bAussie\b/i, CAD: /Canad|BoC|loonie/i, NZD: /New Zealand|RBNZ|\bkiwi\b/i };
  var EV_KW = [[/Non[- ]?Farm|Payrolls|Employment Change/i, /payroll|\bNFP\b|jobs report|employment|nonfarm|job growth|hiring/i], [/CPI|Inflation|HICP|PCE|Price Index/i, /\bCPI\b|inflation|\bPCE\b|prices/i],
    [/Unemployment|Claims/i, /unemployment|jobless|claims|labou?r market/i], [/GDP/i, /\bGDP\b|growth|economy (grew|shrank|contract|expand)/i], [/PMI|ISM/i, /\bPMI\b|\bISM\b|manufactur|services sector|business activity/i],
    [/Retail Sales|Spending/i, /retail sales|consumer spending|household spending/i], [/Rate Decision|Statement|Press Conference|Minutes|Monetary Policy/i, /rate (decision|hike|cut)|hold rates|monetary policy|minutes|press conference/i],
    [/Trade Balance/i, /trade (balance|deficit|surplus)|exports|imports/i], [/Confidence|Sentiment/i, /confidence|sentiment/i], [/Wage|Earnings/i, /wage|earnings|pay growth/i]];
  function evNews(e) {
    var kw = EV_KW.filter(function (x) { return x[0].test(e.t); })[0]; if (!kw || !AUTO) return "";
    var t = Date.parse(e.d), lo = Math.min(t, Date.now()) - 7 * 864e5, hi = t + 2 * 864e5, seen = {}, cty = EV_CTY[e.c];
    var all = [].concat(AUTO.analyses || [], AUTO.flash || [], AUTO.news || []).filter(function (x) {
      var d = Date.parse(x.ts || x.d || ""), txt = (x.t || "") + " " + (x.x || ""); if (!x.t || !x.l || isNaN(d) || d < lo || d > hi || seen[x.l]) return false;
      if (!kw[1].test(txt) || (cty && !cty.test(txt))) return false; seen[x.l] = 1; return true;
    }).sort(function (a, b) { return Date.parse(b.ts || b.d) - Date.parse(a.ts || a.d); }).slice(0, 6);
    if (!all.length) return '<h3>Analystes et presse</h3><p class="hint" style="max-width:none">Aucun article relevé sur ce sujet dans les 7 jours avant la publication. Les prévisions chiffrées banque par banque ne sont pas diffusées gratuitement : le consensus (colonne « Prévu ») et Kalshi en tiennent lieu.</p>';
    return '<h3>Analystes et presse</h3><ul class="evnews">' + all.map(function (x) {
      var d = new Date(Date.parse(x.ts || x.d)), when = d.toLocaleDateString("fr-FR", { day: "numeric", month: "short" }) + (x.ts ? " " + d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) : "");
      return '<li><small>' + esc(when) + " · " + esc(x.src || x.s || "") + '</small><a href="' + esc(x.l) + '" target="_blank" rel="noopener">' + esc(x.t) + "</a>" + (x.x ? "<p>" + esc(String(x.x).slice(0, 240)) + (String(x.x).length > 240 ? "…" : "") + "</p>" : "") + "</li>";
    }).join("") + '</ul><p class="hint" style="max-width:none">Titres relevés automatiquement (investingLive, ING, MarketPulse, FXStreet…), en anglais, avec lien vers l\'article. Les prévisions chiffrées banque par banque ne sont pas diffusées gratuitement.</p>';
  }
  function evDataAnalysis(e) {
    var H = evHist(e), av = numOf(e.a), fv = numOf(e.f), pv = numOf(e.p), unit = (String(e.a || e.f || e.p || "").match(/[%KMBT]$/i) || [""])[0];
    var u = unit === "%" ? " pt" : unit ? " " + unit : "", nd = Math.max.apply(null, [e.a, e.f, e.p].map(function (x) { var m = String(x || "").match(/[.,](\d+)/); return m ? Math.min(3, m[1].length) : 0; }).concat([0]));
    var dec = function (x, d) { return x === null || x === undefined ? "–" : fmt(x, d === undefined ? nd : d); };
    var pb = PB.filter(function (p) { return p[0].test(e.t); })[0], dir = pb ? pb[3] : (/Unemployment|Claims|Jobless/i.test(e.t) ? -1 : 1), isUSD = e.c === "USD";
    var done = H.filter(function (x) { return x.a !== null && x.d < String(e.d).slice(0, 10); });
    var sur = H.filter(function (x) { return x.a !== null && x.f !== null && x.d < String(e.d).slice(0, 10); }).map(function (x) { return x.a - x.f; });
    var sd = sur.length >= 5 ? Math.sqrt(sur.reduce(function (a, x) { return a + x * x; }, 0) / sur.length) : null;
    var L = [];
    if (av === null) {
      if (sd) L.push("Sur les " + sur.length + " dernières publications, l'écart habituel entre le chiffre et la prévision est d'environ <b>± " + dec(sd) + u + "</b> : au-delà, c'est une vraie surprise.");
      if (done.length >= 3) { var l3 = done.slice(-3).map(function (x) { return x.a; }); L.push("Les 3 derniers chiffres : " + l3.map(function (x) { return dec(x) + unit; }).join(" → ") + (l3[2] > l3[0] ? " (tendance en hausse)." : l3[2] < l3[0] ? " (tendance en baisse)." : " (stable).")); }
      return L.length ? '<h3>Avant la publication</h3><ul class="advice" style="padding-top:0">' + L.map(function (x) { return "<li>" + x + "</li>"; }).join("") + "</ul>" : "";
    }
    var g = fv !== null ? calGood(e, av, fv) : 0, s = fv !== null ? av - fv : null, z = s !== null && sd ? Math.abs(s) / sd : null;
    var force = z === null ? (s === null ? "" : Math.abs(s) <= Math.abs(fv) * 0.01 ? "conforme" : "") : z < 0.5 ? "conforme" : z < 1 ? "légère" : z < 2 ? "nette" : "forte";
    var verdict = s === null ? "Pas de prévision publiée : on compare au chiffre précédent." : force === "conforme" ? "Chiffre <b>conforme à la prévision</b> (écart " + (s >= 0 ? "+" : "−") + dec(Math.abs(s)) + u + ")." : "Surprise <b>" + (force || "") + " " + (g > 0 ? "favorable" : "défavorable") + " pour " + esc(e.c) + "</b> : " + dec(av) + unit + " contre " + dec(fv) + unit + " prévu (écart " + (s >= 0 ? "+" : "−") + dec(Math.abs(s)) + u + (z !== null ? ", soit " + fmt(z, 1) + " fois l'écart habituel" : "") + ").";
    L.push(verdict);
    if (pv !== null) L.push("Par rapport à la fois précédente (" + dec(pv) + unit + ") : " + (av > pv ? "en <b>hausse</b>" : av < pv ? "en <b>baisse</b>" : "<b>stable</b>") + (av !== pv ? " de " + dec(Math.abs(av - pv)) + u : "") + ".");
    var pa = numOf(e._prevA); if (pa !== null && pv !== null && Math.abs(pa - pv) > 1e-9) { var gr = calGood(e, pv, pa); L.push("Le chiffre précédent a été <b>révisé</b> de " + dec(pa) + unit + " à " + dec(pv) + unit + " (" + (gr > 0 ? "révision favorable" : "révision défavorable") + ") : à ajouter à la lecture."); }
    if (done.length >= 6) { var vals = done.slice(-12).map(function (x) { return x.a; }), mx = Math.max.apply(null, vals), mn = Math.min.apply(null, vals); L.push("Sur les " + vals.length + " publications d'avant : plus haut " + dec(mx) + unit + ", plus bas " + dec(mn) + unit + (av > mx ? " : ce chiffre est un <b>nouveau plus haut</b>." : av < mn ? " : ce chiffre est un <b>nouveau plus bas</b>." : ".")); }
    if (g !== 0 && force !== "conforme") L.push("Effet attendu : " + esc(e.c) + " plutôt " + (g > 0 ? "<b>en hausse</b>" : "<b>en baisse</b>") + (isUSD ? " ; or plutôt " + (g > 0 ? "<b>sous pression</b> (dollar et taux plus hauts)" : "<b>soutenu</b> (dollar et taux plus bas)") : "") + ".");
    if (isUSD && state.gold && g !== 0 && force !== "conforme") { var dk = new Date(e.d).toISOString().slice(0, 10), gk = state.gold.filter(function (k) { return new Date(k.t).toISOString().slice(0, 10) === dk; })[0]; if (gk) { var r = (gk.c / gk.o - 1) * 100, exp = g > 0 ? -1 : 1; L.push("Le marché a-t-il suivi ? Or " + pct(r) + " ce jour-là : " + ((r > 0 ? 1 : -1) === exp ? "<b>oui</b>, dans le sens attendu." : "<b>non</b> : un autre facteur a dominé (autres nouvelles, positionnement, géopolitique).")); } }
    return '<h3>Analyse du chiffre publié</h3><ul class="advice" style="padding-top:0">' + L.map(function (x) { return "<li>" + x + "</li>"; }).join("") + "</ul>";
  }
  /* 19 déc. 2026 (demande : « prévisions banque par banque ») : phrases des avant-premières d'investingLive qui citent une banque
     et un chiffre, relevées MOT POUR MOT par le robot (data.bankcalls). Rattachées à l'événement : même devise, même sujet,
     article publié dans les 10 jours avant l'annonce. Aucune valeur recalculée ni inventée. */
  var BC_TAGRX = { jobs: /employment|payrolls|jobs|labou?r force|unemployment|jobless/i, cpi: /\bCPI\b|inflation|prices? index/i, gdp: /\bGDP\b/i,
    rate: /rate decision|interest rate|cash rate|policy rate|rate statement|monetary policy/i, pmi: /\bPMI\b/i, retail: /retail sales/i, wages: /wage|earnings/i };
  function bcFor(e) {
    var L = (AUTO && AUTO.bankcalls) || [], t = Date.parse(e && e.d); if (!L.length || isNaN(t)) return [];
    var tg = Object.keys(BC_TAGRX).filter(function (k) { return BC_TAGRX[k].test(e.t || ""); }); if (!tg.length) return [];
    return L.filter(function (x) {
      var ts = Date.parse(x.ts || ((x.d || "") + "T12:00Z"));
      return x.c === e.c && x.rows && x.rows.length && ts <= t + 36e5 && ts >= t - 10 * 864e5 && (x.tags || []).some(function (k) { return tg.indexOf(k) >= 0; });
    });
  }
  function bcBox(x) {
    var d = Date.parse(x.ts || ((x.d || "") + "T12:00Z")), dt = isNaN(d) ? "" : new Date(d).toLocaleString("fr-FR", { timeZone: KIN, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
    return '<div class="bcbox"><div class="bchead"><a href="' + esc(x.l) + '" target="_blank" rel="noopener">' + esc(x.t) + '</a><small>' + esc(x.src || "investingLive") + " · " + dt + "</small></div>" +
      '<ul class="bclist">' + x.rows.map(function (r) { return '<li><b>' + r.b.map(esc).join(" · ") + "</b><span>« " + esc(r.s) + " »</span></li>"; }).join("") + "</ul></div>";
  }
  function evBankCalls(e) {
    var L = bcFor(e); if (!L.length) return "";
    return '<h3>Ce que prévoient les banques</h3><p class="hint" style="max-width:none">Phrases relevées mot pour mot dans l\'avant-première d\'investingLive, avec la ou les banques citées (traduction automatique ; survolez pour l\'original). Le terminal ne recalcule rien.</p>' + L.slice(0, 2).map(bcBox).join("");
  }
  function evAnalysis(e) {
    var pb = PB.filter(function (p) { return p[0].test(e.t); })[0] || [null, "Publication", "Comparez le chiffre publié à la prévision : c'est l'écart (la surprise) qui fait bouger le marché, pas le niveau.", 1];
    var t = new Date(e.d), past = t.getTime() < Date.now(), fv = numOf(e.f), pv = numOf(e.p), av = numOf(e.a), dir = pb[3];
    var cur = e.c, isUSD = cur === "USD";
    var up = cur + (dir > 0 ? " plutôt en hausse" : " plutôt en baisse"), dn = cur + (dir > 0 ? " plutôt en baisse" : " plutôt en hausse");
    var gold = isUSD ? [dir > 0 ? "or plutôt en baisse (taux et dollar plus hauts)" : "or plutôt en hausse", dir > 0 ? "or plutôt en hausse" : "or plutôt en baisse"] : ["", ""];
    var dec = function (x) { return esc(String(x || "").replace(/(\d)\.(\d)/g, "$1,$2")); };
    var extra = '<h3>Chiffres</h3><div class="stats"><div class="stat"><small>Prévu</small><b>' + (dec(e.f) || "–") + '</b></div><div class="stat"><small>Précédent</small><b>' + (dec(e.p) || "–") + '</b></div><div class="stat"><small>Réel</small><b>' + (dec(e.a) || (past ? "voir la source" : "à venir")) + '</b></div><div class="stat"><small>Impact attendu</small><b>' + ({ High: "fort", Medium: "moyen", Low: "faible", Holiday: "férié" }[e.i] || esc(e.i)) + "</b></div></div>";
    extra += evBand(e) + evBankCalls(e) + evDataAnalysis(e) + (evComps(e) || evBundle(e)) + evInfl(e) + evDeep(e) + evKalshi(e) + evAnaLink(e);
    if (fv !== null && pv !== null) extra += '<p class="hint" style="max-width:none;margin-top:8px">Le consensus attend ' + (fv > pv ? "une <b>hausse</b>" : fv < pv ? "une <b>baisse</b>" : "un chiffre <b>stable</b>") + " par rapport au précédent (" + dec(e.p) + " → " + dec(e.f) + ").</p>";
    /* Historique officiel et taille d'une vraie surprise */
    var C = AUTO && AUTO.cycle_src, hist = null, unit = "", note_ = "";
    if (isUSD && C) {
      if (/Non-Farm|Employment Change/i.test(e.t) && C.nfp) { hist = mDiff(C.nfp); unit = " k"; }
      else if (/Unemployment Rate/i.test(e.t) && C.unemp) { hist = C.unemp; unit = " %"; }
      else if (/CPI/i.test(e.t) && C.cpi) { var src = /Core/i.test(e.t) ? C.core : C.cpi; hist = mPct(src, /y\/y/i.test(e.t) ? 12 : 1); unit = " %"; }
      if (hist && hist.length > 6) {
        var ch = []; for (var q = 1; q < hist.length; q++) ch.push(hist[q][1] - hist[q - 1][1]);
        var m = mean(ch), sd = Math.sqrt(ch.reduce(function (a, x) { return a + Math.pow(x - m, 2); }, 0) / (ch.length - 1));
        note_ = "Sur " + ch.length + " mois, ce chiffre varie d'un mois sur l'autre d'environ <b>± " + fmt(sd, unit === " k" ? 0 : 2) + unit + "</b> (écart-type) : un écart à la prévision plus grand que cela est une <b>vraie surprise</b>, qui fait bouger le marché.";
      }
    }
    /* Réaction du marché le jour J (fixings BCE et bougie de l'or) */
    var react = "";
    if (past) {
      var day = iso(t), ds = dates(), idxD = ds.indexOf(day);
      var pair = isUSD ? pairOf("EURUSD") : (pairOf(cur + "USD") || pairOf("USD" + cur));
      if (pair && idxD > 0) {
        var s = series(pair), r1 = (s[idxD].v / s[idxD - 1].v - 1) * 100, rs = []; for (var z = Math.max(1, idxD - 21); z < idxD; z++) rs.push(Math.abs(s[z].v / s[z - 1].v - 1) * 100);
        react += "<li>" + pair.n + " : <b class=\"" + cls(r1) + "\">" + pct(r1) + "</b> ce jour-là (mouvement moyen : " + fmt(mean(rs), 2) + " %, soit " + fmt(Math.abs(r1) / (mean(rs) || 1), 1) + " fois la normale).</li>";
      }
      if (isUSD && state.gold) {
        var gk = state.gold.filter(function (k) { return new Date(k.t).toISOString().slice(0, 10) === t.toISOString().slice(0, 10); })[0];
        if (gk) react += "<li>" + (state.goldRobot ? "Or (contrat à terme)" : "Or (PAXG)") + " : <b class=\"" + cls(gk.c - gk.o) + "\">" + pct((gk.c / gk.o - 1) * 100) + "</b> sur la journée.</li>";
      }
      react = react ? '<h3>Réaction du marché ce jour-là</h3><ul class="advice" style="padding-top:0">' + react + '</ul><p class="hint" style="max-width:none">Cours de clôture quotidiens : d\'autres nouvelles du même jour peuvent aussi jouer.</p>' : "";
    }
    var rst = reactStats(cur, react_type(e.t));
    if (rst) extra += '<h3>Les fois précédentes (' + rst.n + ')</h3><p>Une heure après, en moyenne : ' + RA.map(function (a) { return rst[a[0]] && rst[a[0]].n ? a[1] + " " + mv(rst[a[0]].avg1, a[0]) + " (± " + (a[0] === "us10" ? fmt(rst[a[0]].abs1, 1) + " pb" : fmt(rst[a[0]].abs1, 2) + " %") + ")" : ""; }).filter(Boolean).join(" · ") + '. <span class="more" style="cursor:pointer" data-det="rx:' + cur + "|" + react_type(e.t) + '">Voir chaque fois ›</span></p>';
    var kOf = function (k) { k = String(k).split("|")[1] || ""; return k === "nfp" ? /Non ?Farm|Employment Change/i : k === "unemp" ? /Unemployment Rate/i : k === "core" ? /Core/i : k === "cpi" ? /^(?!.*Core).*(CPI|Inflation Rate)/i : /^$/; };
    var rr = SURP && SURP.results ? SURP.results.filter(function (x) { return x.c === cur && x.d === iso(t) && kOf(x.k).test(e.t); })[0] : null;
    if (rr) extra += '<p class="hint" style="max-width:none">Registre des surprises : réel ' + fmt(rr.a, 2) + rr.u + " contre " + fmt(rr.f, 2) + rr.u + ' prévu, <b class="' + (rr.good ? "up" : "down") + '">surprise ' + (rr.s >= 0 ? "+" : "−") + fmt(Math.abs(rr.s), 2) + rr.u + "</b>.</p>";
    var evTail = evInst(e);
    return openDetail({ t: frEvent(e.t).t + " · " + cur, val: t.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }) + " " + t.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }), sub: pb[1] + " · titre original : " + esc(e.t),
      chart: hist && hist.length > 3 ? hist.slice(-24).map(function (p) { return [MOIS[parseInt(String(p[0]).slice(5, 7), 10) - 1] + " " + String(p[0]).slice(2, 4), p[1]]; }) : (function () { var H = evHist(e).filter(function (x) { return x.a !== null; }); return H.length > 3 ? H.slice(-24).map(function (x) { return [x.d, x.a]; }) : null; })(), zero: hist && /Non-Farm|Employment Change/i.test(e.t), extra: extra + (note_ ? '<h3>Taille d\'une vraie surprise</h3><p>' + note_ + "</p>" : "") + react +
        '<h3>Scénarios</h3><div class="tbl"><table><thead><tr><th>Si le chiffre est…</th><th>Réaction habituelle</th></tr></thead><tbody><tr><td><b>au-dessus</b> de la prévision</td><td>' + up + (gold[0] ? " ; " + gold[0] : "") + (isUSD && dir > 0 ? " ; taux à 2 ans en hausse" : "") + "</td></tr><tr><td><b>en dessous</b> de la prévision</td><td>" + dn + (gold[1] ? " ; " + gold[1] : "") + (isUSD && dir > 0 ? " ; taux à 2 ans en baisse" : "") + "</td></tr><tr><td><b>proche</b> de la prévision</td><td>réaction limitée ; le marché regarde les détails et les révisions</td></tr></tbody></table></div>",
      tail: evTail, now: pb[2], how: "Méthode des desks : 1) connaître la prévision et la fourchette des économistes avant ; 2) mesurer l'écart au moment de la publication ; 3) lire les détails (sous-jacent, révisions) ; 4) vérifier si le marché confirme (taux à 2 ans, dollar) avant d'agir. Réduisez la taille des positions juste avant les publications à fort impact.", src: "https://www.forexfactory.com/calendar", srcTxt: "calendrier Forex Factory, chiffres officiels BLS" });
  }


  /* ---------- Mouvement : chiffres qui défilent, onde au toucher, reflet, inclinaison ---------- */
  var CALM = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  function countUp(root) {
    if (CALM || !root) return;
    Array.prototype.forEach.call(root.querySelectorAll(".tile b, .stat b, .tilecard .big, .dval, .dk-p b, .kst b, .rccell b, .dk-t b, .pzk b"), function (el) {
      if (el.children.length || el.__cu || el.hasAttribute("data-cd") || /\d\s*[–-]\s*\d/.test(el.textContent)) return; /* pas d'animation sur les fourchettes (ex. 3,75–4,00 %) */
      var txt = el.textContent, m = /-?\d{1,3}(?:[\s  ]\d{3})+(?:,\d+)?|-?\d+(?:,\d+)?/.exec(txt); if (!m) return;
      var raw = m[0], sep = /[\s  ]/.test(raw), dec = (raw.split(",")[1] || "").length;
      var target = parseFloat(raw.replace(/[\s  ]/g, "").replace(",", ".")); if (!isFinite(target) || target === 0) return;
      var pre = txt.slice(0, m.index), post = txt.slice(m.index + raw.length), t0 = null, dur = 750, mine = null;
      var f = function (v) { var p_ = Math.abs(v).toFixed(dec).split("."), ip = p_[0]; if (sep) ip = ip.replace(/\B(?=(\d{3})+(?!\d))/g, " "); return (v < 0 ? "-" : "") + ip + (dec ? "," + p_[1] : ""); };
      el.__cu = 1; el.__cuT = txt;
      var step = function (ts) {
        if (mine !== null && el.textContent !== mine) { el.__cu = 0; return; } /* contenu remplacé entre-temps : on s'arrête */
        if (t0 === null) t0 = ts; var k = Math.min(1, (ts - t0) / dur), e = 1 - Math.pow(1 - k, 3);
        el.textContent = mine = k < 1 ? pre + f(target * e) + post : txt;
        if (k < 1) requestAnimationFrame(step); else el.__cu = 0;
      };
      requestAnimationFrame(step);
    });
  }
  function initMotion() {
    if (CALM) return;
    /* Onde dorée à l'appui : remplacée le 20 déc. 2026 par les effets au toucher de la partie 11 (mfFx), sans modifier les éléments touchés */
    /* Reflet qui suit la souris ou le doigt, et inclinaison des tuiles de l'accueil */
    var raf = 0, last = null;
    document.addEventListener("pointermove", function (e) {
      last = e; if (raf) return;
      raf = requestAnimationFrame(function () {
        raf = 0; var ev = last, t = ev.target.closest && ev.target.closest(".pcard, .tile, .stat, .tilecard"); if (!t) return;
        var r = t.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top;
        t.style.setProperty("--mx", x + "px"); t.style.setProperty("--my", y + "px");
        if (t.classList.contains("tilecard") && ev.pointerType === "mouse") { t.classList.add("tilt"); t.style.transform = "perspective(700px) translateY(-3px) rotateX(" + ((0.5 - y / r.height) * 7).toFixed(2) + "deg) rotateY(" + ((x / r.width - 0.5) * 9).toFixed(2) + "deg)"; }
      });
    }, { passive: true });
    document.addEventListener("pointerout", function (e) {
      var t = e.target.closest && e.target.closest(".tilecard, .pcard, .tile, .stat"); if (!t || (e.relatedTarget && t.contains(e.relatedTarget))) return;
      t.style.removeProperty("--mx"); t.style.removeProperty("--my"); if (t.classList.contains("tilecard")) { t.classList.remove("tilt"); t.style.transform = ""; }
    });
    /* Les résultats des calculateurs « rebondissent » quand on modifie une case */
    document.addEventListener("input", function (e) {
      var box = e.target.closest && e.target.closest(".calc"); if (!box) return;
      var out = box.querySelector(".out"); if (!out) return;
      out.classList.remove("bump"); void out.offsetWidth; out.classList.add("bump");
    });
    /* Apparition douce des panneaux plus bas dans la page, au défilement */
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (es) { es.forEach(function (x) { if (x.isIntersecting) { x.target.classList.add("inview"); countUp(x.target); io.unobserve(x.target); } }); }, { rootMargin: "0px 0px -8% 0px" });
      var watch = function () { Array.prototype.forEach.call(document.querySelectorAll(".branch.on > .panel"), function (p) { if (p.getBoundingClientRect().top > innerHeight) { p.classList.remove("inview"); io.observe(p); } }); };
      window.addEventListener("hashchange", function () { setTimeout(watch, 150); }); setTimeout(watch, 600);
    }
  }

  /* =====================================================================
     CE MATIN (résumé de la veille) ET MÉMOIRE DES RÉACTIONS DU MARCHÉ (31 oct. 2026)
     ===================================================================== */
  var KIN = "Africa/Kinshasa", SCORE_OR = null, REACT = null;
  var KIN_FMT = null; /* formateur réutilisé : toLocaleDateString recréait un formateur à chaque appel (lent sur téléphone) */
  function kinDay(d) { if (!KIN_FMT) { try { KIN_FMT = new Intl.DateTimeFormat("en-CA", { timeZone: KIN, year: "numeric", month: "2-digit", day: "2-digit" }); } catch (e) { return (d || new Date()).toLocaleDateString("en-CA", { timeZone: KIN }); } } return KIN_FMT.format(d || new Date()); }
  function kinTime(d) { return d.toLocaleTimeString("fr-FR", { timeZone: KIN, hour: "2-digit", minute: "2-digit" }); }
  var DL = { gold: ["Or", 2, ""], silver: ["Argent", 2, ""], nq: ["Nasdaq 100", 0, ""], es: ["S&P 500", 0, ""], dxy: ["Dollar (DXY)", 2, ""], us10: ["Taux US 10 ans", 2, " %"],
    eur: ["EUR/USD", 4, ""], gbp: ["GBP/USD", 4, ""], jpy: ["USD/JPY", 2, ""], oil: ["Pétrole WTI", 2, " $"], vix: ["VIX", 1, ""], btc: ["Bitcoin", 0, " $"] };
  /* Dernière séance terminée : on écarte une bougie datée d'aujourd'hui (séance en cours) */
  function dSeries(k) {
    var x = AUTO && AUTO.daily && AUTO.daily[k]; if (!x || !x.c || x.c.length < 22) return null;
    var c = x.c.slice(), today = kinDay();
    var live = x.live; if (c[c.length - 1][0] >= today) { live = live || c[c.length - 1][1]; c.pop(); }
    var last = c[c.length - 1], prev = c[c.length - 2], m20 = mean(c.slice(-20).map(function (p) { return p[1]; })), m20b = mean(c.slice(-25, -5).map(function (p) { return p[1]; }));
    return { c: c, last: last, prev: prev, live: live, m20: m20, m20b: m20b, isRate: k === "us10" || k === "vix" };
  }
  /* VIX le plus récent : clôture Yahoo si plus récente que la série CBOE du robot */
  function vixNow() { var a = fred("VIXCLS"), d = dSeries("vix"); if (d && (!a || d.last[0] > String(a.asof).slice(0, 10))) return { v: d.last[1], asof: d.last[0] }; return a; }
  function trendSig(k, name) {
    var s = dSeries(k); if (!s) return null;
    var up = s.last[1] > s.m20 * 1.002 && s.m20 >= s.m20b, dn = s.last[1] < s.m20 * 0.998 && s.m20 <= s.m20b;
    return { n: "Tendance", s: up ? 1 : dn ? -1 : 0, v: (name || DL[k][0]) + (up ? " au-dessus de sa moyenne 20 j, qui monte" : dn ? " sous sa moyenne 20 j, qui baisse" : " sans tendance nette (autour de sa moyenne 20 j)") };
  }
  function cotSig(k, invert) {
    var g = AUTO && AUTO.cot && AUTO.cot[k]; if (!g || !g.hist || g.hist.length < 5) return null;
    var h = g.hist, c4 = h[h.length - 1] - h[h.length - 5], th = Math.max(Math.abs(h[h.length - 1]) * 0.05, 2000), s = c4 > th ? 1 : c4 < -th ? -1 : 0;
    return { n: "Fonds (COT)", s: invert ? -s : s, v: "fonds " + (c4 > 0 ? "acheteurs" : "vendeurs") + " de " + COTN[k] + " sur 4 semaines (" + (c4 >= 0 ? "+" : "−") + Math.abs(c4).toLocaleString("fr-FR") + " contrats)" };
  }
  function retailSig(p) {
    var r = AUTO && AUTO.retail && AUTO.retail.s && AUTO.retail.s[p]; if (!r) return null;
    return { n: "Particuliers", s: r.long >= 65 ? -1 : r.short >= 65 ? 1 : 0, v: Math.round(r.long) + " % des particuliers acheteurs" + (r.long >= 65 || r.short >= 65 ? " : extrême, lecture à contre-courant" : " : pas d'extrême") };
  }
  function spreadSig() {
    var C = AUTO && AUTO.curves; if (!C || !C.us || !C.eu || !C.us.hist2 || !C.eu.hist2) return null;
    var eu = {}; C.eu.hist2.forEach(function (p) { eu[p[0]] = p[1]; });
    var sp = C.us.hist2.filter(function (p) { return eu[p[0]] !== undefined; }).map(function (p) { return p[1] - eu[p[0]]; });
    if (sp.length < 22) return null;
    var d = sp[sp.length - 1] - sp[sp.length - 21];
    return { n: "Écart de taux 2 ans", s: d < -0.05 ? 1 : d > 0.05 ? -1 : 0, v: "écart US − zone euro " + fmt(sp[sp.length - 1], 2) + " pt, " + (d >= 0 ? "+" : "−") + fmt(Math.abs(d), 2) + " pt en 1 mois" + (d < -0.05 ? " : l'avantage du dollar se réduit" : d > 0.05 ? " : l'avantage du dollar grandit" : "") };
  }
  function biasFor() {
    var B = [], vix = vixNow(), ry = chgN("DFII10", 20), u10 = chgN("DGS10", 20);
    var push = function (id, name, sigs, extra) { sigs = sigs.filter(Boolean); B.push({ id: id, n: name, sig: sigs, extra: extra }); };
    push("gold", "Or", [SCORE_OR && SCORE_OR.n ? { n: "Tableau à 6 piliers", s: SCORE_OR.tot >= 2 ? 1 : SCORE_OR.tot <= -2 ? -1 : 0, v: "bilan " + (SCORE_OR.tot > 0 ? "+" : SCORE_OR.tot < 0 ? "−" : "") + Math.abs(SCORE_OR.tot) + " sur " + SCORE_OR.n + " piliers (taux réels, Fed, dollar, flux, risque, positionnement)" } : null, trendSig("gold"), retailSig("XAUUSD")]);
    push("eur", "EUR/USD", [spreadSig(), trendSig("eur"), cotSig("EUR"), retailSig("EURUSD")]);
    push("gbp", "GBP/USD", [trendSig("gbp"), cotSig("GBP"), retailSig("GBPUSD")]);
    push("jpy", "USD/JPY", [trendSig("jpy"), u10 ? { n: "Taux US 10 ans", s: u10.d > 0.1 ? 1 : u10.d < -0.1 ? -1 : 0, v: (u10.d >= 0 ? "+" : "−") + fmt(Math.abs(u10.d), 2) + " pt en 20 séances (des taux US plus hauts soutiennent l'USD/JPY)" } : null, cotSig("JPY", true),
      vix ? { n: "Refuge", s: vix.v > 22 ? -1 : 0, v: "VIX " + fmt(vix.v, 1) + (vix.v > 22 ? " : stress, le yen est recherché" : " : pas de stress marqué") } : null, retailSig("USDJPY")]);
    push("nq", "Nasdaq 100", [trendSig("nq"), vix ? { n: "Volatilité", s: vix.v < 18 ? 1 : vix.v > 25 ? -1 : 0, v: "VIX " + fmt(vix.v, 1) + (vix.v < 18 ? " : marché calme" : vix.v > 25 ? " : marché nerveux" : " : intermédiaire") } : null,
      ry ? { n: "Taux réels", s: ry.d < -0.1 ? 1 : ry.d > 0.1 ? -1 : 0, v: "taux réel 10 ans " + (ry.d >= 0 ? "+" : "−") + fmt(Math.abs(ry.d), 2) + " pt en 20 séances (en baisse = favorable à la tech)" } : null]);
    B.forEach(function (b) { b.tot = b.sig.reduce(function (a, x) { return a + x.s; }, 0); b.verd = b.sig.length < 2 ? "–" : b.tot >= 2 ? "HAUSSIER" : b.tot <= -2 ? "BAISSIER" : b.tot === 1 ? "LÉGÈREMENT HAUSSIER" : b.tot === -1 ? "LÉGÈREMENT BAISSIER" : "NEUTRE"; });
    return B;
  }
  function renderMatin() {
    if (!$("mtYday")) return;
    var now = new Date();
    $("mtTitle").textContent = "Ce matin · " + now.toLocaleDateString("fr-FR", { timeZone: KIN, weekday: "long", day: "numeric", month: "long" });
    var gen = AUTO && AUTO.generated;
    $("mtMeta").innerHTML = gen ? "robot " + kinTime(new Date(gen)) + " " + badge((Date.now() - Date.parse(gen)) / 36e5 < 2 ? "ok" : "old") : "robot : en attente";
    /* Hier */
    var keys = ["gold", "silver", "nq", "es", "dxy", "us10", "eur", "gbp", "jpy", "oil", "vix", "btc"], rows = [], movers = [], lastD = "";
    var LMAP = { gold: "@GC.1", silver: "@SI.1", nq: "@ND.1", es: "@SP.1", dxy: ".DXY", us10: "US10Y", eur: "EUR=", gbp: "GBP=", jpy: "JPY=", oil: "@CL.1", vix: ".VIX", btc: "BTC.CM=" }, nLive = 0;
    keys.forEach(function (k) {
      var s = dSeries(k); if (!s) return; var L = DL[k];
      var lq = typeof LIVE !== "undefined" && LIVE.q[LMAP[k]]; /* cotation CNBC relue toutes les 60 s : plus récente que le robot */
      if (lq && (k === "btc" ? lq.t && Date.now() - lq.t < 20 * 60 * 1000 : liveFresh(lq))) { s.live = lq.v; nLive++; }
      var ch = s.isRate ? s.last[1] - s.prev[1] : (s.last[1] / s.prev[1] - 1) * 100, nt = s.live ? (s.isRate ? s.live - s.last[1] : (s.live / s.last[1] - 1) * 100) : null;
      var f = function (v) { return v === null ? "–" : s.isRate ? '<span class="' + cls(k === "vix" ? -v : v) + '">' + (v >= 0 ? "+" : "−") + (k === "us10" ? Math.round(Math.abs(v) * 100) + " pb" : fmt(Math.abs(v), 1) + " pt") + "</span>" : '<span class="' + cls(v) + '">' + pct(v) + "</span>"; };
      if (k !== "btc") lastD = s.last[0] > lastD ? s.last[0] : lastD; /* le bitcoin cote le week-end : il ne fixe pas la date de la séance */
      if (!s.isRate) movers.push([L[0], ch]);
      rows.push("<tr><td><b>" + L[0] + '</b></td><td class="r num">' + fmtN(s.last[1], L[1]) + L[2] + '</td><td class="r num">' + f(ch) + '</td><td class="r num col-core">' + f(nt) + "</td></tr>");
    });
    $("mtYday").innerHTML = rows.length ? '<thead><tr><th>Actif</th><th class="r">Clôture</th><th class="r">Séance</th><th class="r col-core">' + (nLive ? "Maintenant" : "Depuis") + '</th></tr></thead><tbody>' + rows.join("") + "</tbody>" : '<tbody><tr><td>Clôtures pas encore publiées par le robot (prochain passage dans moins de 30 min).</td></tr></tbody>';
    $("mtYmeta").innerHTML = lastD ? "séance du " + longD(lastD) + " " + badge(ageDays(lastD) <= 4 ? "ok" : "old") + " · dernière colonne : variation depuis cette clôture" + (nLive ? ", cotations en direct (Yahoo via le relais, 60 s)" : ", dernier passage du robot") : "";
    /* Aujourd'hui */
    var today = kinDay(), cal = (AUTO && AUTO.calendar && AUTO.calendar.events) || [];
    var td = cal.map(function (e, i) { return [e, i]; }).filter(function (x) { var d = new Date(x[0].d); return !isNaN(d) && kinDay(d) === today && (x[0].i === "High" || x[0].i === "Medium"); });
    $("mtToday").innerHTML = td.length ? '<thead><tr><th>Heure</th><th>Dev.</th><th>Publication</th><th class="r col-core">D\'habitude (or, 1 h)</th></tr></thead><tbody>' + td.map(function (x) {
      var e = x[0], st = reactStats(e.c, react_type(e.t)), past = Date.parse(e.d) < Date.now();
      return '<tr data-det="ev:' + x[1] + '"' + (past ? ' class="past"' : "") + '><td class="num">' + kinTime(new Date(e.d)) + '</td><td><span class="imp ' + esc(e.i) + '"></span>' + esc(e.c) + '</td><td style="white-space:normal">' + esc(frEvent(e.t).t) + ' <span class="more">›</span></td><td class="r num col-core">' + (st && st.gold.abs1 !== null ? "± " + fmt(st.gold.abs1, 2) + " % <small>(" + st.n + ")</small>" : '<span class="vl-nd">Donnée non disponible</span>') + "</td></tr>";
    }).join("") + "</tbody>" : '<tbody><tr><td>' + (cal.length ? "Aucune publication à impact moyen ou fort aujourd'hui." : "Calendrier pas encore publié par le robot.") + "</td></tr></tbody>";
    var nxt = cal.filter(function (e) { return e.i === "High" && Date.parse(e.d) > Date.now(); })[0];
    $("mtTmeta").innerHTML = td.length + " publication(s) · cliquez pour l'analyse détaillée";
    /* Biais */
    var B = biasFor();
    $("mtBias").innerHTML = B.map(function (b) {
      var c = b.tot >= 2 ? "p" : b.tot <= -2 ? "n" : b.tot > 0 ? "p1" : b.tot < 0 ? "n1" : "z";
      return '<details class="bia ' + c + '"><summary><b>' + b.n + '</b><span class="vd">' + b.verd + '</span><span class="bsc">' + (b.sig.length ? (b.tot > 0 ? "+" : b.tot < 0 ? "−" : "") + Math.abs(b.tot) + " / " + b.sig.length : "") + '</span></summary><ul>' +
        b.sig.map(function (x) { return '<li><span class="' + (x.s > 0 ? "up" : x.s < 0 ? "down" : "") + '">' + (x.s > 0 ? "▲" : x.s < 0 ? "▼" : "■") + "</span> <b>" + x.n + "</b> : " + x.v + "</li>"; }).join("") + (b.sig.length ? "" : "<li>Données insuffisantes pour l'instant.</li>") + "</ul></details>";
    }).join("");
    /* À retenir */
    var pts = [];
    movers.sort(function (a, b) { return Math.abs(b[1]) - Math.abs(a[1]); });
    /* 8 déc. 2026 (bloc 1) : chaque point reste affiché, daté, et « Donnée non disponible » s'il manque */
    var ptD = function (t) { return t ? ' <span class="bs-d">· ' + t + "</span>" : ""; }, ptND = function (l) { return l + " : " + ND1 + "."; }, ND1 = '<span class="vl-nd">Donnée non disponible</span>', genD = gen ? "robot " + kinTime(new Date(gen)) : "";
    if (!movers.length) pts.push(ptND("Plus forte variation de la dernière séance"));
    if (movers.length) pts.push((lastD && lastD < kinDay(new Date(Date.now() - 864e5)) ? "Plus forte variation de la dernière séance (" + parseD(lastD).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }) + ")" : "Plus forte variation hier") + " : <b>" + movers[0][0] + ' <span class="' + cls(movers[0][1]) + '">' + pct(movers[0][1]) + "</span></b>" + (movers[1] ? ", puis " + movers[1][0] + ' <span class="' + cls(movers[1][1]) + '">' + pct(movers[1][1]) + "</span>" : "") + "." + ptD(lastD ? "séance du " + shortD(lastD) : ""));
    var hi = td.filter(function (x) { return x[0].i === "High" && Date.parse(x[0].d) > Date.now(); });
    if (hi.length) pts.push("À surveiller aujourd'hui : <b>" + hi.map(function (x) { return kinTime(new Date(x[0].d)) + " " + esc(frEvent(x[0].t).t) + " (" + x[0].c + ")"; }).slice(0, 3).join(" · ") + "</b>. Réduisez la taille des positions juste avant." + ptD(genD));
    else if (nxt) pts.push("Pas de publication à fort impact aujourd'hui. Prochaine : <b>" + new Date(nxt.d).toLocaleDateString("fr-FR", { timeZone: KIN, weekday: "long" }) + " " + kinTime(new Date(nxt.d)) + " · " + esc(frEvent(nxt.t).t) + " (" + nxt.c + ")</b>." + ptD(genD));
    else pts.push(ptND("Publications à fort impact"));
    var fg = AUTO && AUTO.fng, v = vixNow();
    if (fg || v) pts.push("Ambiance : " + (fg ? "Peur et avidité <b>" + Math.round(fg.score) + "</b> (" + (fg.score < 25 ? "peur extrême" : fg.score < 45 ? "peur" : fg.score <= 55 ? "neutre" : fg.score <= 75 ? "avidité" : "avidité extrême") + ")" : "Peur et avidité " + ND1) + ", " + (v ? "VIX <b>" + fmt(v.v, 1) + "</b>" : "VIX " + ND1) + "." + ptD([fg && fg.asof ? "peur et avidité du " + shortD(fg.asof) : "", v && v.asof ? "VIX du " + shortD(String(v.asof).slice(0, 10)) : ""].filter(Boolean).join(", ")));
    else pts.push(ptND("Ambiance (peur et avidité, VIX)"));
    var cy = typeof cycleCalc === "function" ? cycleCalc() : null;
    var cyD = AUTO && AUTO.cycle_src && AUTO.cycle_src.nfp && AUTO.cycle_src.nfp.length ? AUTO.cycle_src.nfp[AUTO.cycle_src.nfp.length - 1][0] : "";
    if (!cy) pts.push(ptND("Cycle américain"));
    if (cy) { var q = cy.g >= 0 ? (cy.i < 0 ? "rep" : "sur") : (cy.i >= 0 ? "sta" : "rec"); var c4 = typeof cycle4 === "function" ? cycle4() : null; pts.push("Cycle américain : <b>" + (c4 ? c4.P[c4.best].n.toLowerCase() + "</b> (" + c4.P[c4.best].s + " critères sur 5) ; tendance : " + QUAD[q][0].toLowerCase() + " (" + QUAD[q][1] + ")." : QUAD[q][0].toLowerCase() + "</b> (" + QUAD[q][1] + ").") + ptD(cyD ? "emploi publié jusqu'à " + String(cyD).slice(0, 7) : "")); }
    var dr = typeof DRV !== "undefined" ? DRV.map(function (d) { var c = drvCalc(d); return c ? { n: d.n, z: Math.abs(c.z) } : null; }).filter(Boolean).sort(function (a, b) { return b.z - a.z; }).slice(0, 4) : [];
    if (dr.length) pts.push("Moteurs du moment : <b>" + dr.map(function (d) { return d.n.toLowerCase(); }).join("</b>, <b>") + "</b>." + ptD(genD));
    else pts.push(ptND("Moteurs du moment"));
    var strong = B.filter(function (b) { return Math.abs(b.tot) >= 2; }).sort(function (a, b) { return Math.abs(b.tot) - Math.abs(a.tot); }).slice(0, 3);
    pts.push(strong.length ? "Biais les plus nets : " + strong.map(function (b) { return "<b>" + b.n + " " + b.verd.toLowerCase() + "</b>"; }).join(", ") + "." + ptD(genD) : B.length ? "Biais les plus nets : aucun (tous les actifs entre −1 et +1)." + ptD(genD) : ptND("Biais les plus nets"));
    $("mtTop").innerHTML = '<h3 class="bs-h">Points à retenir ' + ogPill("calc") + '</h3><ul class="advice" style="padding:4px 12px 4px 30px;margin:0">' + pts.map(function (p) { return "<li>" + p + "</li>"; }).join("") + "</ul>";
    vlSide();
  }

  /* ---------- Mémoire des réactions ---------- */
  var RTYPE = { cpi: "Inflation (IPC)", pce: "Inflation PCE", ppi: "Prix à la production", nfp: "Emploi (NFP)", unemp: "Chômage", claims: "Inscriptions au chômage", gdp: "PIB", retail: "Ventes au détail",
    ism: "Activité (ISM / PMI)", rate: "Décision de taux", presser: "Conférence de presse", conf: "Confiance", jolts: "Offres d'emploi (JOLTS)", wages: "Salaires", autre: "Autre" };
  var RA = [["gold", "Or"], ["dxy", "Dollar"], ["eur", "EUR/USD"], ["nq", "Nasdaq"], ["us10", "Taux 10 ans"]];
  var RTYPES_JS = [["pce", /PCE/i], ["cpi", /CPI|HICP|Consumer Price/i], ["ppi", /PPI|Producer Price/i], ["nfp", /Non-Farm|Employment Situation|Employment Change/i], ["unemp", /Unemployment Rate/i],
    ["claims", /Unemployment Claims|Jobless/i], ["gdp", /GDP/i], ["retail", /Retail Sales/i], ["ism", /ISM|PMI/i], ["rate", /Rate Statement|Interest Rate|Cash Rate|Bank Rate|Policy Rate|Overnight Rate|Federal Funds|Main Refinancing|Monetary Policy/i],
    ["presser", /Press Conference/i], ["conf", /Confidence|Sentiment/i], ["jolts", /JOLTS/i], ["wages", /Earnings|Wage/i]];
  function react_type(t) { for (var i = 0; i < RTYPES_JS.length; i++) if (RTYPES_JS[i][1].test(t || "")) return RTYPES_JS[i][0]; return "autre"; }
  function loadReact() {
    var urls = AUTO_URLS.map(function (u) { return u.replace("macro.json", "reactions.json"); }), p = Promise.reject(new Error("start"));
    urls.forEach(function (u) { p = p.catch(function () { return getJson(u).then(function (j) { if (!j || !j.events) throw new Error("format"); return j; }); }); });
    return p.then(function (j) { REACT = j; }).catch(function () { REACT = null; }).then(function () { renderReact(); renderMatin(); });
  }
  /* ---------- Analyste IA : débriefing du matin (9 nov. 2026) ----------
     Données : data/ai-analyst.json, écrit par scripts/ai_analyst.py (workflow « Analyste IA »). Fichier séparé et petit,
     téléchargé seulement à l'ouverture de la branche « Briefing du matin » : aucun coût au démarrage du site.
     Sans fichier (clé non configurée) ou en cas d'erreur réseau : message clair, le reste du terminal n'est pas touché. */
  var IAD = null, IAT = 0, IAERR = "";
  function loadIA(quiet) {
    iaagLoadCfg();
    loadVL();
    if (IAT && Date.now() - IAT < 240000 && (IAD || IAERR)) { if (!quiet) renderIA(); return; } /* pas plus d'une relecture toutes les 4 minutes */
    IAT = Date.now();
    var urls = AUTO_URLS.map(function (u) { return u.replace("macro.json", "ai-analyst.json"); }), p = Promise.reject(new Error("start"));
    urls.forEach(function (u) { p = p.catch(function () { return getJson(u).then(function (j) { if (!j || typeof j !== "object" || !(j.debrief || j.sessions || j.releases || j.scenarios || j.status)) throw new Error("format"); return j; }); }); });
    var k0 = iaKey(IAD), e0 = IAERR;
    p.then(function (j) { IAD = j; IAERR = ""; }).catch(function (e) { IAERR = String((e && e.message) || e); }).then(function () {
      if (quiet && iaKey(IAD) === k0 && IAERR === e0 && $("iaBody") && $("iaBody").querySelector(".dbf")) return; /* rien de nouveau : on ne redessine pas pendant la lecture */
      renderIA();
    });
  }
  function iaKey(j) { if (!j) return ""; var S = j.sessions || {}; return [j.generated, j.status, j.debrief && j.debrief.gen, Object.keys(S).map(function (k) { return S[k] && S[k].gen; }).join(","), (j.releases || []).length, (j.scenarios || []).length].join("|"); }
  /* 7 déc. 2026 : relecture automatique toutes les 5 min tant que la page Briefing du matin est ouverte */
  setInterval(function () { if (!document.hidden && typeof curBr !== "undefined" && curBr === "matin") loadIA(true); }, 300000);
  /* ---------- Agent IA (chat) : relais Cloudflare lu dans ai/agent.json ; code d'accès gardé dans ce navigateur seulement ---------- */
  var IAG = { url: null, hist: [], busy: false, code: "", bad: false };
  function iaagLoadCfg() {
    if (IAG.url !== null) return;
    IAG.url = "";
    var urls = ["ai/agent.json"].concat(AUTO_URLS.slice(1, -1).map(function (u) { return u.replace("data/macro.json", "ai/agent.json"); })), p = Promise.reject(new Error("start"));
    urls.forEach(function (u) { p = p.catch(function () { return getJson(u).then(function (j) { if (!j || typeof j !== "object") throw new Error("format"); return j; }); }); });
    p.then(function (j) {
      var u = String((j && j.url) || "").trim();
      if (/^https:\/\/[^\s]+$/.test(u)) { IAG.url = u; iaagReady(); }
    }).catch(function () {});
  }
  function iaagReady() {
    var q = document.getElementById("iaagQ"), b = document.getElementById("iaagBtn"), g = document.getElementById("iaagBadge"), h = document.getElementById("iaagHint");
    if (!q || !IAG.url) return;
    q.disabled = false; b.disabled = false; g.textContent = "en ligne"; q.placeholder = "Pose ta question (ex. : pourquoi l'or baisse ce matin ?)";
    if (h) h.textContent = "Réponses fondées sur les données du terminal (mises à jour toutes les ~15 min). Analyse indicative, pas un conseil financier.";
  }
  function iaagAdd(cls, txt) {
    var l = document.getElementById("iaagLog"); if (!l) return;
    var d = document.createElement("div"); d.className = "iam " + cls; d.textContent = txt; l.appendChild(d); l.scrollTop = l.scrollHeight;
  }
  function iaagCode(force) {
    var c = "";
    try { c = localStorage.getItem("mf_agent_code") || ""; } catch (e) {}
    return c;   /* pas de fenêtre prompt() : elle n'existe pas dans l'application Windows. Le code se saisit dans le cadre ci-dessous. */
  }
  function iaagAskCode(msg) {
    var box = document.getElementById("iaagCode"), f = document.getElementById("iaagForm"); if (!f) return;
    if (!box) {
      box = document.createElement("form"); box.id = "iaagCode"; box.className = "iaag-code"; box.autocomplete = "off";
      box.innerHTML = '<label for="iaagCodeIn"></label><div><input type="password" id="iaagCodeIn" autocomplete="off" aria-label="Code d\'accès de l\'agent" placeholder="Code d\'accès"><button type="submit">Valider</button></div>';
      f.parentNode.insertBefore(box, f);
      box.addEventListener("submit", function (e) {
        e.preventDefault(); var v = document.getElementById("iaagCodeIn").value.trim(); if (!v) return;
        try { localStorage.setItem("mf_agent_code", v); } catch (x) { IAG.code = v; }
        box.remove(); iaagSend({ preventDefault: function () { } });
      });
    }
    box.querySelector("label").textContent = msg || "Entrez le code d'accès de l'agent (une seule fois sur cet appareil), puis validez : votre question partira ensuite.";
    box.hidden = false; document.getElementById("iaagCodeIn").value = ""; document.getElementById("iaagCodeIn").focus();
  }
  function iaagSend(ev) {
    ev.preventDefault();
    var q = document.getElementById("iaagQ"), btn = document.getElementById("iaagBtn"), text = q.value.trim();
    if (!text || IAG.busy || !IAG.url) return;
    var code = iaagCode(false) || IAG.code || ""; if (!code) { iaagAskCode(IAG.bad ? "Code refusé : entrez le bon code d'accès de l'agent, puis validez." : ""); return; }
    IAG.busy = true; btn.disabled = true; q.value = ""; IAG.bad = false; iaagAdd("u", text); iaagAdd("a", "…");
    var wait = document.getElementById("iaagLog").lastChild;
    fetch(IAG.url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: code, question: text, history: IAG.hist.slice(-6) }) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { s: r.status, j: j }; }); })
      .then(function (x) {
        if (x.s === 401) { IAG.bad = true; IAG.code = ""; try { localStorage.removeItem("mf_agent_code"); } catch (e) {} }
        if (x.j && x.j.answer) { wait.textContent = x.j.answer; IAG.hist.push({ r: "u", t: text }, { r: "a", t: x.j.answer }); IAG.hist = IAG.hist.slice(-12); }
        else { wait.className = "iam e"; wait.textContent = (x.j && x.j.error) || "Réponse inattendue du relais."; }
      })
      .catch(function () { wait.className = "iam e"; wait.textContent = "Relais injoignable. Vérifie ta connexion et réessaie."; })
      .then(function () { IAG.busy = false; btn.disabled = false; var l = document.getElementById("iaagLog"); if (l) l.scrollTop = l.scrollHeight; });
  }
  (function () { var f = document.getElementById("iaagForm"); if (f) f.addEventListener("submit", iaagSend); })();
  /* Heure lisible dans le fuseau de l'appareil ; une date sans fuseau est lue comme UTC (c'est le cas du robot) */
  function iaWhen(s) {
    var x = String(s == null ? "" : s).trim(), m = /^(\d{4}-\d\d-\d\d)[ T](\d\d:\d\d)(?::\d\d)?(?:\.\d+)?(Z|[+-]\d\d:?\d\d)?$/.exec(x);
    if (!m) return x;
    var z = m[3] || "Z"; if (z !== "Z" && z.indexOf(":") < 0) z = z.slice(0, 3) + ":" + z.slice(3);
    var t = Date.parse(m[1] + "T" + m[2] + ":00" + z);
    return isNaN(t) ? x : new Date(t).toLocaleString("fr-FR", { weekday: "short", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
  }
  function iaDir(v) {
    v = String(v || "").toLowerCase();
    return /hausse|haussier/.test(v) ? '<span class="up">▲ ' + esc(v) + "</span>" : /baisse|baissier/.test(v) ? '<span class="down">▼ ' + esc(v) + "</span>" : '<span class="iamut">' + esc(v || "–") + "</span>";
  }
  function iaUl(a) { a = (a || []).filter(Boolean); return a.length ? '<ul class="iap">' + a.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>" : ""; }
  function iaWarn(o) { return o && o.a_verifier && o.a_verifier.length ? '<div class="iawarn">Chiffres de l\'IA à vérifier (introuvables dans les données du terminal, ou rattachés à autre chose) : ' + o.a_verifier.map(esc).join(", ") + ".</div>" : ""; }
  /* ---------- Débriefing IA : affichage refait le 7 déc. 2026 (charte docs/DESIGN.md) ---------- */
  var IAV = "deb";
  try { IAV = localStorage.getItem("mf-iav") || "deb"; } catch (e) { /* stockage indisponible */ }
  function iaSign(v) { v = String(v || "").toLowerCase(); return /hausse|haussier/.test(v) ? 1 : /baisse|baissier/.test(v) ? -1 : 0; }
  function iaChip(v) { var s = iaSign(v); if (String(v || "").length > 26) return '<span class="dbf-dtx ' + (s > 0 ? "up" : s < 0 ? "down" : "flat") + '">' + esc(v) + "</span>"; return '<span class="dbf-dir ' + (s > 0 ? "up" : s < 0 ? "down" : "flat") + '">' + (s > 0 ? "▲ " : s < 0 ? "▼ " : "• ") + esc(v || "–") + "</span>"; }
  function iaCard(t, sub, inner, cl) { return '<div class="dbf-c' + (cl ? " " + cl : "") + '">' + (t ? '<div class="dbf-ch"><h3>' + t + "</h3>" + (sub ? "<p>" + sub + "</p>" : "") + "</div>" : "") + inner + "</div>"; }
  function iaSessC(s) { /* récap complet d'une séance : marchés, géopolitique, macro, banques centrales, catalyseurs, suite */
    var mv = s.mouvements || [], M = s.marches || {}, rows = [["or", "Or"], ["dollar", "Dollar"], ["devises", "Devises"], ["actions", "Actions"], ["taux", "Taux"], ["energie", "Énergie"]].filter(function (r) { return M[r[0]] && !/^pas de donn/i.test(M[r[0]]); });
    function sec(t, a) { a = (a || []).filter(Boolean); return a.length ? "<h4>" + t + "</h4>" + iaUl(a) : ""; }
    return iaCard(esc(s.label) + " · " + esc(s.jour), s.gen ? "généré " + esc(iaWhen(s.gen)) : "",
      (mv.length ? '<div class="dbf-mv">' + mv.map(function (m) { return '<span><small>' + esc(m.actif) + '</small><b class="num ' + cls(m.pct) + '">' + (m.pct >= 0 ? "+" : "−") + fmt(Math.abs(m.pct), 2) + " %</b></span>"; }).join("") + '</div><p class="dbf-src">Mouvements calculés par le terminal (bougies horaires du robot).</p>' : "") +
      '<p class="dbf-lead">' + esc(s.resume) + "</p>" +
      (rows.length ? '<h4>Marchés</h4><ul class="iap">' + rows.map(function (r) { return "<li><b>" + r[1] + " :</b> " + esc(M[r[0]]) + "</li>"; }).join("") + "</ul>" : "") +
      sec("Géopolitique", s.geopolitique) + sec("Macro et publications", s.macro) + sec("Banques centrales", s.banques_centrales) + sec("Ce qui a déclenché les mouvements", s.catalyseurs) +
      (s.points && !s.marches ? iaUl(s.points) : "") +
      (s.lecture ? '<p class="dbf-next"><b>Pour la suite :</b> ' + esc(s.lecture) + "</p>" : "") + sec("À surveiller", s.a_surveiller) +
      (s.limites ? '<p class="dbf-src"><b>Limites :</b> ' + esc(s.limites) + "</p>" : "") + iaWarn(s), "dbf-sess");
  }
  /* heure du robot (sans fuseau = UTC) en millisecondes, ou NaN */
  function iaTs(s) {
    var m = /^(\d{4}-\d\d-\d\d)[ T](\d\d:\d\d)(?::\d\d)?(?:\.\d+)?(Z|[+-]\d\d:?\d\d)?$/.exec(String(s == null ? "" : s).trim()); if (!m) return NaN;
    var z = m[3] || "Z"; if (z !== "Z" && z.indexOf(":") < 0) z = z.slice(0, 3) + ":" + z.slice(3);
    return Date.parse(m[1] + "T" + m[2] + ":00" + z);
  }
  /* jauge en demi-cercle : aiguille à gauche = baissier, au centre = neutre, à droite = haussier */
  function iaGauge(lab, b, why, i) {
    var s = iaSign(b), ang = s > 0 ? 40 : s < 0 ? -40 : 0, c = s > 0 ? "#3fbf86" : s < 0 ? "#e5586c" : "#8d877a";
    var arc = function (a0, a1, col) { var r = 44, p = function (a) { var t = (a - 90) * Math.PI / 180; return (60 + r * Math.cos(t)).toFixed(1) + "," + (56 + r * Math.sin(t)).toFixed(1); }; return '<path d="M' + p(a0) + " A" + r + "," + r + " 0 0 1 " + p(a1) + '" stroke="' + col + '" stroke-width="9" fill="none" stroke-linecap="round"/>'; };
    return '<div class="dbf-g ' + (s > 0 ? "up" : s < 0 ? "down" : "flat") + '"><svg viewBox="0 0 120 66" aria-hidden="true">' + arc(-84, -32, "rgba(229,88,108,.55)") + arc(-24, 24, "rgba(141,135,122,.45)") + arc(32, 84, "rgba(63,191,134,.55)") +
      '<g class="dbf-needle" style="--a:' + ang + "deg;animation-delay:" + (0.15 + i * 0.12).toFixed(2) + 's"><line x1="60" y1="56" x2="60" y2="18" stroke="' + c + '" stroke-width="3" stroke-linecap="round"/></g><circle cx="60" cy="56" r="5" fill="' + c + '"/></svg>' +
      "<small>" + lab + "</small><b>" + esc(b || "–") + "</b>" + (why ? "<p>" + esc(why) + "</p>" : "") + "</div>";
  }
  /* ---------- L'analyse de l'IA, présentée pour être lue facilement (7 déc. 2026) ---------- */
  var IA_GLOSS = [
    [/\bpb\b|points? de base/i, "pb (point de base)", "0,01 point de pourcentage : 25 pb = 0,25 %."],
    [/\bFed\b|Réserve fédérale/i, "Fed", "La banque centrale des États-Unis. Elle fixe le taux directeur du dollar."],
    [/\bFOMC\b/, "FOMC", "Le comité de la Fed qui vote les taux d'intérêt."],
    [/\bBCE\b/, "BCE", "La Banque centrale européenne, qui fixe les taux de l'euro."],
    [/taux directeur/i, "Taux directeur", "Le taux fixé par la banque centrale. Plus il est haut, plus le crédit est cher et plus la devise attire les capitaux."],
    [/10 ans|rendement|obligataire/i, "Taux à 10 ans (rendement)", "L'intérêt payé par l'État sur 10 ans. Quand il monte, l'or, qui ne rapporte aucun intérêt, attire moins."],
    [/taux réels?/i, "Taux réel", "Le taux d'intérêt moins l'inflation. Quand il monte, l'or a souvent du mal."],
    [/\bDXY\b/, "DXY", "L'indice du dollar face à six grandes devises (dont l'euro). S'il monte, le dollar se renforce."],
    [/\bBrent\b|\bWTI\b/, "Brent / WTI", "Les prix de référence du pétrole."],
    [/Ormuz/i, "Détroit d'Ormuz", "Passage maritime clé pour les exportations de pétrole du Golfe. Un incident là-bas fait monter le pétrole et la peur."],
    [/hawkish|durcissement|resserrement|restrictif|rigueur monétaire/i, "Ton ferme (« hawkish »)", "La banque centrale veut freiner l'inflation, quitte à monter ses taux : plutôt favorable à sa devise."],
    [/dovish|accommodant|assouplissement/i, "Ton souple (« dovish »)", "La banque centrale penche vers des baisses de taux : plutôt défavorable à sa devise."],
    [/divergence/i, "Divergence", "Deux banques centrales vont dans des directions opposées : la devise de celle qui garde des taux plus hauts tend à gagner."],
    [/refuge/i, "Valeur refuge", "Ce qu'on achète quand on a peur : or, franc suisse, yen, parfois le dollar."],
    [/aversion au risque|actifs risqués/i, "Aversion au risque", "Les investisseurs vendent ce qui est risqué (actions) et cherchent la sécurité."],
    [/prime[s]? de risque/i, "Prime de risque", "Le supplément de prix lié à la peur d'un événement (guerre, blocage du pétrole…)."],
    [/\bNasdaq\b|S&P ?500/i, "Nasdaq / S&P 500", "Les grands indices des actions américaines (technologie / 500 grandes entreprises)."],
    [/Kalshi/i, "Kalshi", "Un marché de prédiction autorisé aux États-Unis ; ses prix donnent la probabilité d'une décision de la Fed."],
    [/intégré|price/i, "« Intégré » dans les prix", "Le marché s'y attend déjà : si cela arrive, l'effet est faible ; la surprise vient de l'inverse."],
    [/régime/i, "Régime de marché", "Ce qui domine les prix en ce moment (taux, peur, croissance…)."]
  ];
  /* sens d'une phrase d'effet : seulement une aide de lecture, le texte de l'IA reste affiché en entier */
  function iaSense(t) {
    t = String(t || "").toLowerCase();
    var u = /(hausse|monter|progress|envol|rebond|grimp|renforc|soutenu|bénéfici|apprécier|consolider ses positions)/.test(t), d = /(baisse|recul|sous pression|pression|chute|repli|affaibl|pèse|déprécier)/.test(t);
    return u && !d ? 1 : d && !u ? -1 : 0;
  }
  function iaSentences(s) { return String(s || "").replace(/\.\s+(?=[A-ZÀ-Ý«])/g, ".\u0001").split("\u0001").map(function (x) { return x.trim(); }).filter(Boolean); }
  function iaAnaView(an, deb) {
    if (!an) return "";
    var all = [an.situation, an.conclusion].concat(an.chaine_causale || [], an.ce_qui_changerait_la_vue || []).concat([an.scenario_central, an.scenario_alternatif].map(function (o) { return o ? [o.description, o.conditions, o.effet && o.effet.or, o.effet && o.effet.dollar, o.effet && o.effet.euro].join(" ") : ""; })).join(" ");
    var gl = IA_GLOSS.filter(function (g) { return g[0].test(all); });
    var step = function (n, t, sub, inner) { return '<div class="dbfa-s"><div class="dbfa-n num">' + n + '</div><div class="dbfa-b"><h4>' + t + "</h4>" + (sub ? '<p class="dbfa-sub">' + sub + "</p>" : "") + inner + "</div></div>"; };
    var n = 0, h = [];
    if (an.conclusion) h.push(step(++n, "En bref", "Ce qu'il faut retenir.", '<p class="dbfa-big">' + esc(an.conclusion) + "</p>"));
    if (an.situation) h.push(step(++n, "La situation", "Ce qui se passe sur les marchés.", '<ul class="dbfa-sit">' + iaSentences(an.situation).map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>"));
    var ch = an.chaine_causale || [];
    if (ch.length) h.push(step(++n, "Pourquoi : l'enchaînement", "Chaque ligne se lit de gauche à droite : une cause, ce qu'elle provoque, l'effet final.", '<div class="dbfa-chains">' + ch.map(function (c) {
      var parts = String(c).split(/\s*(?:→|->|=>)\s*/).filter(Boolean);
      return '<div class="dbfa-ch">' + parts.map(function (p, i) { return '<span class="' + (i === 0 ? "c" : i === parts.length - 1 ? "e" : "m") + '"><small>' + (i === 0 ? "Cause" : i === parts.length - 1 ? "Effet" : "Donc") + "</small>" + esc(p.replace(/\.$/, "")) + "</span>"; }).join('<b class="dbfa-ar" aria-hidden="true">→</b>') + "</div>";
    }).join("") + "</div>"));
    var scn = function (o, t, cl) {
      if (!o) return "";
      var eff = o.effet ? [["Or", o.effet.or], ["Dollar", o.effet.dollar], ["Euro", o.effet.euro]].filter(function (e) { return e[1]; }) : [];
      return '<div class="dbfa-sc ' + cl + '"><h5>' + t + "</h5><p>" + esc(o.description) + "</p>" + (o.conditions ? '<p class="dbfa-if"><b>À surveiller :</b> ' + esc(o.conditions) + "</p>" : "") +
        (eff.length ? '<div class="dbfa-eff">' + eff.map(function (e) { var s = iaSense(e[1]); return '<div class="' + (s > 0 ? "up" : s < 0 ? "down" : "flat") + '"><i>' + (s > 0 ? "▲" : s < 0 ? "▼" : "◆") + "</i><b>" + e[0] + "</b><span>" + esc(e[1]) + "</span></div>"; }).join("") + "</div>" : "") + "</div>";
    };
    if (an.scenario_central || an.scenario_alternatif) h.push(step(++n, "Et ensuite ? Deux scénarios", "Le plus probable, et ce qui se passerait si les choses tournaient autrement. Flèche = sens général déduit du texte de l'IA.", '<div class="dbfa-scs">' + scn(an.scenario_central, "Le plus probable", "main") + scn(an.scenario_alternatif, "Si ça tourne autrement", "alt") + "</div>"));
    if ((an.ce_qui_changerait_la_vue || []).length) h.push(step(++n, "Ce qui ferait changer d'avis", "Si l'un de ces événements arrive, cette analyse ne tient plus.", '<ul class="dbfa-warn">' + an.ce_qui_changerait_la_vue.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>"));
    return '<section class="dbfa"><div class="dbfa-h"><div><small>Analyse de l\'IA</small><h3>Ce qui se passe, pourquoi, et ce qui peut arriver</h3><p>Lecture générée par l\'IA à partir des données du terminal' + (deb && deb.gen ? " (" + esc(iaWhen(deb.gen)) + ")" : "") + ". Indicatif, jamais un conseil.</p></div></div>" + h.join("") +
      (gl.length ? '<details class="dbfa-gl"><summary>Mots à connaître (' + gl.length + ")</summary><dl>" + gl.map(function (g) { return "<div><dt>" + g[1] + "</dt><dd>" + g[2] + "</dd></div>"; }).join("") + "</dl></details>" : "") + "</section>";
  }
  function iaDebView(deb) {
    if (!deb) return '<div class="dbf-empty">Pas encore de débriefing : il est généré chaque matin à partir des données du robot.</div>';
    var h = [], an = deb.analyse, L = deb.lignes || [];
    h.push(iaAnaView(an, deb));
    if (L.length) h.push('<div class="dbf-c dbf-key"><div class="dbf-ch"><h3>L\'essentiel en ' + L.length + " points</h3></div>" + '<p class="dbf-top">' + esc(L[0]) + "</p>" +
      (L.length > 1 ? '<ol class="dbf-lines" start="2">' + L.slice(1).map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ol>" : "") + "</div>");
    var DR = deb.drivers || [];
    if (DR.length) {
      var tot = { or: [0, 0], dollar: [0, 0], euro: [0, 0] };
      DR.forEach(function (r) { ["or", "dollar", "euro"].forEach(function (k) { var s = iaSign(r[k]); if (s > 0) tot[k][0]++; if (s < 0) tot[k][1]++; }); });
      var cell = function (v) { var s = iaSign(v); return '<td class="dbf-m ' + (s > 0 ? "up" : s < 0 ? "down" : "flat") + '" title="' + esc(v || "") + '">' + (s > 0 ? "▲" : s < 0 ? "▼" : "•") + "</td>"; };
      h.push(iaCard("Les moteurs du marché", "Chaque ligne : un moteur et son effet sur l'or, le dollar et l'euro (▲ hausse, ▼ baisse). Survolez une case pour le détail.",
        '<div class="tbl"><table class="dbf-mx"><thead><tr><th>Moteur</th><th>Or</th><th>Dollar</th><th>Euro</th></tr></thead><tbody>' + DR.map(function (r) {
          return "<tr><td><b>" + esc(r.nom) + "</b><p>" + esc(r.pourquoi) + "</p></td>" + cell(r.or) + cell(r.dollar) + cell(r.euro) + "</tr>";
        }).join("") + '</tbody><tfoot><tr><td>Bilan des moteurs</td>' + ["or", "dollar", "euro"].map(function (k) { var t = tot[k]; return '<td class="num"><span class="up">' + t[0] + '▲</span> <span class="down">' + t[1] + "▼</span></td>"; }).join("") + "</tr></tfoot></table></div>"));
    }
    var CA = deb.catalyseurs || [];
    if (CA.length) {
      var now = Date.now();
      h.push(iaCard("Catalyseurs à venir", "Compte à rebours jusqu'à chaque événement ; heure de votre appareil.", '<div class="dbf-tl2">' + CA.map(function (c) {
        var t = iaTs(c.quand), past = !isNaN(t) && t < now;
        return '<div class="' + (past ? "past" : "") + '"><span class="dbf-dot"></span><div class="dbf-when"><b class="num"' + (!isNaN(t) && !past ? ' data-cd="' + t + '"' : "") + ">" + (isNaN(t) ? "–" : past ? "passé" : cd(t - now)) + '</b><small class="num">' + esc(iaWhen(c.quand)) + "</small></div><div><b>" + esc(c.evenement) + ((c.devises || []).length ? ' <em class="dbf-cur num">' + esc(c.devises.join(", ")) + "</em>" : "") + "</b><p>" + esc(c.pourquoi) + "</p></div></div>";
      }).join("") + "</div>"));
    }
    if ((deb.sections || []).length) h.push('<div class="dbf-2">' + deb.sections.map(function (s) { return iaCard(esc(s.titre), "", '<p class="dbf-lead">' + esc(s.resume) + "</p>" + iaUl(s.points)); }).join("") + "</div>");
    if ((deb.a_surveiller || []).length) h.push(iaCard("À surveiller aujourd'hui", "", iaUl(deb.a_surveiller), "dbf-watch"));
    if (deb.limites) h.push('<p class="dbf-src"><b>Limites :</b> ' + esc(deb.limites) + "</p>");
    return h.join("");
  }
  /* ---------- Jour par jour (11 déc. 2026) : archive des 8 derniers jours écrite par scripts/ai_analyst.py (out.jours) ----------
     Pour chaque jour : récap global de la journée (drivers, macro, banques centrales, géopolitique, sentiment, devises), récaps des
     trois séances et débriefing du matin. On choisit le jour (ex. lundi) dans une piste ; bouton pour imprimer ou enregistrer en PDF. */
  var IAJ = "";
  function iaList(a) { a = (a || []).filter(function (x) { return x && String(x).trim(); }); return a.length ? "<ul>" + a.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>" : '<p class="vl-nd">Donnée non disponible</p>'; }
  function iaJourView(D) {
    var J = D.jours || {}, days = Object.keys(J).sort().reverse().slice(0, 8);
    if (!days.length) return '<div class="dbf-empty">L’archive jour par jour commence au prochain passage de l’analyste : chaque jour de semaine, un récap global est écrit après la clôture de New York.</div>';
    if (days.indexOf(IAJ) < 0) IAJ = days[0];
    var jd = function (k) { return parseD(k).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" }); };
    var X = J[IAJ] || {}, R = X.recap, S = X.sessions || {}, Db = X.debrief, h = [];
    var wk = days.slice().reverse().filter(function (k) { return J[k] && J[k].recap && J[k].recap.titre; });
    h.push('<div class="vl-card"><h4>La semaine en bref</h4>' + (wk.length ? "<ul>" + wk.map(function (k) { return '<li><span class="num">' + esc(jd(k)) + "</span> · " + esc(J[k].recap.titre) + "</li>"; }).join("") + "</ul>" : '<p class="vl-nd">Donnée non disponible (aucun récap global encore écrit)</p>') +
      "</div>");
    /* 11 déc. 2026 : la semaine qui vient = annonces à fort impact des 7 prochains jours (calendrier du robot, chiffres tels que publiés) */
    var now = Date.now(), EV = (((AUTO && AUTO.calendar) || {}).events || []).filter(function (e) { var t = Date.parse(e.d); return e.i === "High" && t > now && t < now + 7 * 864e5; })
      .sort(function (a, b) { return Date.parse(a.d) - Date.parse(b.d); }), byD = {};
    EV.forEach(function (e) { var k = new Date(Date.parse(e.d)).toLocaleDateString("fr-FR", { timeZone: KIN, weekday: "long", day: "numeric", month: "long" }); (byD[k] = byD[k] || []).push(e); });
    h.push('<div class="vl-card"><h4>La semaine qui vient <span class="og og-robot">robot</span></h4>' + (EV.length ? Object.keys(byD).map(function (k) {
      return '<p class="bs-d"><b>' + esc(k) + '</b></p><div class="tbl"><table class="vl-t">' + byD[k].map(function (e) {
        return '<tr><td class="num">' + new Date(Date.parse(e.d)).toLocaleTimeString("fr-FR", { timeZone: KIN, hour: "2-digit", minute: "2-digit" }) + "</td><td><b>" + esc(e.c) + "</b></td><td>" + esc(e.t) + '</td><td class="num">' + (e.f ? "prévu " + esc(e.f) : "") + (e.p ? ' <small class="muted">préc. ' + esc(e.p) + "</small>" : "") + "</td></tr>";
      }).join("") + "</table></div>"; }).join("") : '<p class="vl-nd">Donnée non disponible (calendrier des 7 prochains jours vide)</p>') +
      '<p class="vl-hint">Heures de Kinshasa. Annonces à fort impact seulement. Enjeux et scénarios : onglet « rapport de la semaine » de la veille fondamentale.</p></div>');
    h.push('<div class="gtabs" role="tablist">' + days.map(function (k) { return '<button type="button" role="tab" data-iaj="' + k + '" aria-selected="' + (k === IAJ) + '" class="' + (k === IAJ ? "on" : "") + '">' + jd(k) + "</button>"; }).join("") + "</div>");
    h.push('<div class="ij" id="iaJourBox"><h3 class="bs-h">' + esc(longD(IAJ)) + ' <span class="og og-ia">IA</span></h3>');
    if (R) {
      h.push(iaWarn(R) + '<div class="vl-card"><h4>' + esc(R.titre || "Récap global de la journée") + "</h4><p>" + esc(R.resume || "") + "</p>" +
        '<div class="vl-cols"><div><h4>drivers</h4>' + iaList(R.drivers) + "</div><div><h4>macro</h4>" + iaList(R.macro) + "</div><div><h4>banques centrales</h4>" + iaList(R.banques_centrales) + "</div><div><h4>géopolitique</h4>" + iaList(R.geopolitique) + "</div></div>" +
        vlRow("sentiment", vlTxt(R.sentiment)) +
        ((R.devises || []).length ? '<div class="tbl"><table class="vl-t"><tr><th>devise</th><th>mouvement</th><th>pourquoi</th></tr>' + R.devises.map(function (x) { return "<tr><td><b>" + esc(x.devise) + '</b></td><td class="num">' + esc(x.mouvement || "") + "</td><td>" + esc(x.pourquoi || "") + "</td></tr>"; }).join("") + "</table></div>" : "") +
        '<div class="vl-cols"><div><h4>à retenir</h4>' + iaList(R.a_retenir) + "</div><div><h4>le lendemain</h4>" + iaList(R.demain) + "</div></div>" +
        '<p class="vl-hint">Écrit ' + esc(iaWhen(R.gen)) + " · modèle " + esc(R.model || "?") + "</p></div>");
    } else h.push('<div class="vl-card"><h4>Récap global de la journée</h4><p class="vl-nd">Donnée non disponible' + (IAJ === days[0] ? " (il est écrit après la clôture de New York)" : "") + "</p></div>");
    var so = ["asia", "europe", "us"].filter(function (k) { return S[k]; });
    h.push(so.length ? '<h4 class="bs-h" style="margin-top:14px">Les séances</h4><div class="dbf-3">' + so.map(function (k) { return iaSessC(S[k]); }).join("") + "</div>" : '<p class="vl-nd">Récaps des séances : Donnée non disponible</p>');
    if (Db) h.push('<details class="vl-sec"><summary>Débriefing du matin de ce jour</summary><h4>' + esc(Db.titre || "") + "</h4>" + iaList(Db.lignes) + "</details>");
    h.push('</div><p><button type="button" class="seg" data-iajprint="1">Imprimer ou enregistrer ce jour en PDF</button></p>');
    return h.join("");
  }
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-iaj]");
    if (t) { IAJ = t.dataset.iaj; renderIA(); return; }
    var pr = e.target.closest && e.target.closest("[data-iajprint]"); if (!pr) return;
    var box = document.getElementById("iaJourBox"); if (!box) return;
    var w = window.open("", "_blank"); if (!w) return;
    w.document.write('<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>Récap ' + esc(IAJ) + '</title><style>body{font:14px/1.5 Arial,sans-serif;color:#111;margin:24px}h3,h4{margin:14px 0 4px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #ccc;padding:4px;text-align:left}.og{font-size:11px;color:#666}</style></head><body>' + box.innerHTML + '<p style="color:#666;font-size:12px">Analyse indicative générée par IA, pas un conseil financier.</p></body></html>');
    w.document.close(); w.focus(); setTimeout(function () { w.print(); }, 300);
  });
  function iaRelView(R) {
    if (!R.length) return '<div class="dbf-empty">Pas encore de publication commentée.</div>';
    return '<div class="dbf-2">' + R.map(function (r) {
      var ec = r.ecart_calcule || r.ecart || "", im = r.impact || {};
      return iaCard('<span class="dbf-cur num">' + esc(r.devise) + "</span>" + esc(r.titre), esc(iaWhen(r.date)),
        '<div class="dbf-mv"><span><small>Réel</small><b class="num">' + esc(r.reel || "n.d.") + '</b></span><span><small>Prévu</small><b class="num">' + esc(r.prevu || "n.d.") + '</b></span><span><small>Précédent</small><b class="num">' + esc(r.precedent || "n.d.") + "</b></span>" + (ec ? '<span><small>Écart</small><b class="num">' + esc(ec) + "</b></span>" : "") + "</div>" +
        '<p class="dbf-lead">' + esc(r.lecture) + "</p>" + iaUl([im.dollar && "Dollar : " + im.dollar, im.euro && "Euro : " + im.euro, im.or && "Or : " + im.or]) +
        (r.reaction_marche ? '<p class="dbf-src">Réaction du marché : ' + esc(r.reaction_marche) + "</p>" : "") + iaWarn(r));
    }).join("") + "</div>";
  }
  function iaScnView(C) {
    if (!C.length) return '<div class="dbf-empty">Pas de grosse annonce à venir commentée par l\'IA.</div>';
    return C.map(function (c) {
      var s = c.scenarios || {};
      function col(k, t, cl) { var x = s[k] || {}; return '<div class="dbf-sc ' + cl + '"><b>' + t + "</b>" + (x.condition ? "<p>" + esc(x.condition) + "</p>" : "") + '<div class="dbf-eff">' + [["Dollar", x.dollar], ["Euro", x.euro], ["Or", x.or]].map(function (e) { return "<span><small>" + e[0] + "</small>" + iaChip(e[1]) + "</span>"; }).join("") + "</div></div>"; }
      return iaCard('<span class="dbf-cur num">' + esc(c.devise) + "</span>" + esc(c.titre), esc(iaWhen(c.date)) + " · prévu " + esc(c.prevu || "n.d.") + " · précédent " + esc(c.precedent || "n.d."),
        '<p class="dbf-lead">' + esc(c.enjeu) + '</p><div class="dbf-3">' + col("au_dessus", "Au-dessus du prévu", "up") + col("dans_les_attentes", "Dans les attentes", "flat") + col("en_dessous", "En dessous du prévu", "down") + "</div>" + iaWarn(c));
    }).join("");
  }
  function renderIA() {
    var body = $("iaBody"), meta = $("iaMeta"); if (!body) return;
    var D = IAD, h = [];
    if (!D) {
      var nf = /404|format/.test(IAERR);
      body.innerHTML = '<div class="dbf"><div class="dbf-note' + (nf ? "" : " bad") + '">' + (nf
        ? "<b>Analyste IA pas encore activé.</b> Pour l'activer : sur GitHub, Settings → Secrets and variables → Actions → New repository secret, nom <b>GEMINI_API_KEY</b> (clé gratuite de Google AI Studio), puis onglet Actions → « Analyste IA » → Run workflow. Le reste du terminal fonctionne normalement."
        : "Impossible de charger l'analyse pour le moment (" + esc(IAERR) + "). Le reste du terminal n'est pas touché : rouvrez cette branche pour réessayer.") + "</div></div>";
      if (meta) meta.textContent = nf ? "non activé" : "indisponible";
      return;
    }
    var deb = D.debrief, gen = (deb && deb.gen) || D.generated, tg = gen ? Date.parse(String(gen).replace(/Z?$/, "Z")) : NaN, ageH = isNaN(tg) ? null : (Date.now() - tg) / 36e5;
    var S = D.sessions || {}, so = ["asia", "europe", "us"].filter(function (k) { return S[k]; }), R = D.releases || [], C = D.scenarios || [];
    var HS = (D.sessions_hist || []).filter(function (x) { return x && !so.some(function (k) { return S[k] && S[k].gen === x.gen; }); });
    /* en-tête : titre du jour, fraîcheur, avertissements */
    var fresh = ageH === null ? "" : ageH > 14 ? '<span class="dbf-tag old">ancien · ' + Math.round(ageH) + " h</span>" : '<span class="dbf-tag ok">à jour · il y a ' + (ageH < 1 ? Math.max(1, Math.round(ageH * 60)) + " min" : Math.round(ageH) + " h") + "</span>";
    /* 8 déc. 2026, réorganisation du Briefing du matin : plus de jauges de biais ni de « marché en ce moment » ici (le biais est dans la veille
       et dans le bloc « Biais : terminal contre IA »), plus d'onglets Débriefing et Scénarios (remplacés par la veille fondamentale). */
    h.push('<div class="dbf-meta" style="margin:0 0 10px">' + fresh + (D.generated ? "<span>dernier passage " + esc(iaWhen(D.generated)) + "</span>" : "") + "</div>");
    if (D.status && D.status !== "ok") h.push('<div class="dbf-note">' + ({ quota: "Quota de l'IA atteint pour le moment : la dernière analyse reste affichée, la suivante reprendra automatiquement.", plafond: "Plafond d'appels du jour atteint (économie de quota) : la dernière analyse reste affichée.", erreur: "L'IA est injoignable pour le moment : la dernière analyse reste affichée." }[D.status] || "L'IA est en pause : la dernière analyse reste affichée.") + "</div>");
    if (IAERR) h.push('<div class="dbf-note">Relecture impossible à l\'instant : l\'analyse déjà chargée reste affichée.</div>');
    if (ageH !== null && ageH > 14) h.push('<div class="dbf-note">Cette analyse date d\'environ ' + Math.round(ageH) + " h : elle peut ne plus refléter le marché.</div>");
    var V = [["sess", "Séances", so.length + HS.length], ["jour", "Jour par jour", Object.keys(D.jours || {}).length], ["rel", "Publications sorties", R.length]];
    if (!V.some(function (v) { return v[0] === IAV; })) IAV = "sess";
    h.push('<div class="dbf-tabs" role="tablist">' + V.map(function (v) { return '<button type="button" role="tab" data-iav="' + v[0] + '" aria-selected="' + (IAV === v[0]) + '">' + v[1] + '<em class="num">' + v[2] + "</em>" + "</button>"; }).join("") + "</div>");
    var view = "";
    if (IAV === "sess") view = (so.length ? '<div class="dbf-3">' + so.map(function (k) { return iaSessC(S[k]); }).join("") + "</div>" : '<div class="dbf-empty">Pas encore de récap de séance.</div>') +
      (HS.length ? '<details class="dbf-hist"><summary>Récaps des séances précédentes (' + HS.length + ')</summary><div class="dbf-3">' + HS.map(iaSessC).join("") + "</div></details>" : "");
    else if (IAV === "jour") view = iaJourView(D);
    else view = iaRelView(R);
    h.push('<div class="dbf-view">' + view + "</div>");
    if (!deb && !so.length && !R.length && !C.length) h.push('<div class="dbf-empty">L\'analyste est activé mais n\'a encore rien produit : la première analyse arrive au prochain passage (toutes les 30 minutes environ).</div>');
    if (typeof D.calls_today === "number") h.push('<p class="dbf-src">Appels à l\'IA aujourd\'hui : <span class="num">' + D.calls_today + " sur " + (D.cap || "?") + "</span> (plafond réglable dans ai/config.json).</p>");
    body.innerHTML = '<div class="dbf">' + h.join("") + "</div>";
    if (meta) meta.textContent = "IA · " + (gen ? iaWhen(gen) : "en attente") + (ageH !== null && ageH > 14 ? " · ancien" : "");
  }
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-iav]"); if (!t) return;
    IAV = t.dataset.iav; try { localStorage.setItem("mf-iav", IAV); } catch (x) { /* stockage indisponible */ }
    renderIA(); var b = $("iaBody"); if (b && b.getBoundingClientRect().top < 0) b.scrollIntoView();
  });
  /* ---------- Veille fondamentale de l'analyste IA (8 déc. 2026) ----------
     Données : data/ai-narrative.json (branche data), écrit par scripts/ai_analyst.py : rapport hebdomadaire en 15 parties,
     mises à jour après chaque publication majeure, narratif courant et historique en ajout seulement (jamais réécrit par l'IA).
     Chargé avec le débriefing (branche « Briefing du matin ») ; sans fichier : message clair, rien d'autre n'est touché. */
  var VLD = null, VLT = 0, VLERR = "", VLTAB = "narr";
  try { VLTAB = localStorage.getItem("mf-vltab") || "narr"; } catch (e) { /* stockage indisponible */ }
  function loadVL() {
    if (VLT && Date.now() - VLT < 240000 && (VLD || VLERR)) { renderVL(); return; }
    VLT = Date.now();
    var urls = AUTO_URLS.map(function (u) { return u.replace("macro.json", "ai-narrative.json"); }), p = Promise.reject(new Error("start"));
    urls.forEach(function (u) { p = p.catch(function () { return getJson(u).then(function (j) { if (!j || typeof j !== "object" || !(j.courant || j.hebdo || j.historique)) throw new Error("format"); return j; }); }); });
    p.then(function (j) { VLD = j; VLERR = ""; }).catch(function (e) { VLERR = String((e && e.message) || e); }).then(renderVL);
  }
  function vlTxt(s) { s = s == null ? "" : String(s).trim(); return s ? esc(s) : '<span class="vl-nd">Donnée non disponible</span>'; }
  function vlList(a) { a = (a || []).filter(function (x) { return x && String(x).trim(); }); return a.length ? "<ul>" + a.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>" : '<p class="vl-nd">Donnée non disponible</p>'; }
  function vlBias(b) { var k = /hauss/i.test(b || "") ? "up" : /baiss/i.test(b || "") ? "dn" : "nt"; return '<span class="vl-b vl-' + k + '">' + esc(b || "?") + "</span>"; }
  function vlStat(s) { return s ? '<span class="vl-st">' + esc(s) + "</span>" : ""; }
  function vlRow(lab, v) { return '<div class="vl-kv"><small>' + lab + "</small><div>" + v + "</div></div>"; }
  function vlNarr(n) {
    if (!n) return '<p class="vl-nd">Donnée non disponible</p>';
    return '<div class="vl-narr"><p class="vl-dom">' + vlTxt(n.dominant) + "</p>" +
      '<div class="vl-meta"><span>type de changement : <b>' + esc(n.type_changement || "?") + "</b></span>" + (n.regime ? "<span>régime : " + esc(n.regime) + "</span>" : "") + "</div>" +
      vlRow("narratif précédent", vlTxt(n.precedent)) + vlRow("ce qui l'a fait changer", vlTxt(n.declencheur)) + vlRow("pourquoi ce type de changement", vlTxt(n.justification_type)) +
      '<div class="vl-cols"><div><h4>le renforce</h4>' + vlList(n.renforce) + "</div><div><h4>le fragilise</h4>" + vlList(n.fragilise) + "</div><div><h4>le marché surveille</h4>" + vlList(n.surveille) + "</div><div><h4>pourrait le faire changer</h4>" + vlList(n.pourrait_changer) + "</div></div></div>";
  }
  function vlScn(k, s) { s = s || {}; return '<div class="vl-scn"><h4>' + k + "</h4>" + vlRow("conditions", vlTxt(s.conditions)) + vlRow("actifs touchés", vlTxt(s.actifs)) + vlRow("mécanisme", vlTxt(s.mecanisme)) + vlRow("confirmations", vlTxt(s.confirmations)) + vlRow("invalidation", vlTxt(s.invalidation)) + "</div>"; }
  function vlWeekly(H) {
    if (!H) return '<p class="vl-nd">Rapport de la semaine pas encore écrit : il est produit le dimanche soir (ou au premier passage de la semaine).</p>';
    var h = [], S = H.synthese || {}, sec = function (n, t, c) { h.push('<details class="vl-sec"' + (n === 1 ? " open" : "") + "><summary><span class=\"num\">" + n + "</span> " + t + "</summary>" + c + "</details>"); };
    sec(1, "synthèse", vlRow("situation mondiale", vlTxt(S.situation_mondiale)) + vlRow("narratif", vlTxt(S.narratif)) + vlRow("régime", vlTxt(S.regime)) + '<div class="vl-cols"><div><h4>risques</h4>' + vlList(S.risques) + "</div><div><h4>catalyseurs</h4>" + vlList(S.catalyseurs) + "</div><div><h4>divergences</h4>" + vlList(S.divergences) + "</div></div>");
    sec(2, "narratif dominant", vlNarr(H.narratif));
    var R = H.regime || {}; sec(3, "régime de marché", vlRow("actuel", vlTxt(R.actuel)) + vlRow("évolution", vlTxt(R.evolution)) + "<h4>preuves</h4>" + vlList(R.preuves));
    var M = H.marches || {}; sec(4, "marchés de la semaine", vlRow("résumé", vlTxt(M.resume)) + vlList(M.points));
    sec(5, "banques centrales", '<div class="vl-grid">' + (H.banques_centrales || []).map(function (b) { return '<div class="vl-card"><h4>' + esc(b.banque) + '</h4>' + vlRow("taux", '<span class="num">' + vlTxt(b.taux) + "</span>") + vlRow("dernière décision", vlTxt(b.derniere_decision)) + vlRow("orientation", vlTxt(b.orientation)) + vlRow("déclarations", vlTxt(b.declarations)) + vlRow("pricing", vlTxt(b.pricing)) + vlRow("évolution du pricing", vlTxt(b.evolution_pricing)) + vlRow("écart discours / marché", vlTxt(b.ecart_discours_marche)) + "</div>"; }).join("") + "</div>" + (H.divergences_monetaires ? vlRow("divergences monétaires", vlTxt(H.divergences_monetaires)) : ""));
    sec(6, "données économiques", (H.donnees || []).length ? '<div class="tbl"><table class="vl-t"><tr><th>publication</th><th>réel</th><th>prévu</th><th>précédent</th><th>révision</th><th>surprise</th></tr>' + H.donnees.map(function (x) { return "<tr><td>" + esc(x.publication) + '</td><td class="num">' + vlTxt(x.reel) + '</td><td class="num">' + vlTxt(x.prevu) + '</td><td class="num">' + vlTxt(x.precedent) + "</td><td>" + vlTxt(x.revision) + "</td><td>" + esc(x.surprise || "") + "</td></tr>" + '<tr class="vl-sub"><td colspan="6">' + vlTxt(x.interpretation) + " · <b>politique monétaire :</b> " + vlTxt(x.consequence_monetaire) + " · <b>transmission :</b> " + vlTxt(x.transmission) + "</td></tr>"; }).join("") + "</table></div>" : '<p class="vl-nd">Donnée non disponible</p>');
    var Y = H.rendements_dollar || {}; sec(7, "rendements, dollar et pricing", vlRow("lecture", vlTxt(Y.lecture)) + '<div class="vl-cols"><div><h4>déjà intégré</h4>' + vlList(Y.integre) + "</div><div><h4>serait une surprise</h4>" + vlList(Y.surprises_potentielles) + "</div><div><h4>repricing possible</h4>" + vlList(Y.repricing) + "</div></div>");
    var O = H.or || {}; sec(8, "or", vlRow("synthèse", vlTxt(O.synthese)) + vlRow("mécanisme dominant", "<b>" + vlTxt(O.mecanisme_dominant) + "</b>") +
      ((O.mecanismes || []).length ? '<div class="tbl"><table class="vl-t"><tr><th>facteur</th><th>état</th><th>effet</th><th>poids</th></tr>' + O.mecanismes.map(function (m) { return "<tr><td>" + esc(m.facteur) + "</td><td>" + vlTxt(m.etat) + "</td><td>" + esc(m.effet || "") + "</td><td>" + esc(m.poids || "") + "</td></tr>"; }).join("") + "</table></div>" : "") +
      "<h4>chaînes de transmission</h4>" + vlList(O.transmissions) + vlRow("biais fondamental", vlBias(O.biais)) + vlRow("direction du prix", vlTxt(O.direction_prix)) + vlRow("invalidation", vlTxt(O.invalidation)));
    sec(9, "devises", '<div class="vl-grid">' + (H.devises || []).map(function (d) { return '<div class="vl-card"><h4>' + esc(d.devise) + "</h4><p>" + vlTxt(d.lecture) + "</p>" + vlRow("facteur clé", vlTxt(d.facteur_cle)) + "</div>"; }).join("") + "</div>");
    sec(10, "géopolitique", (H.geopolitique || []).map(function (g) { var C = g.consequences || {}; return '<div class="vl-card"><h4>' + esc(g.sujet) + '</h4><div class="vl-cols"><div><h4>faits confirmés</h4>' + vlList(g.faits_confirmes) + "</div><div><h4>déclarations, hypothèses, rumeurs</h4>" + vlList(g.declarations_ou_rumeurs) + "</div></div>" + vlRow("acteurs", vlTxt(g.acteurs)) + vlRow("évolution", vlTxt(g.evolution)) + vlRow("économie", vlTxt(C.economie)) + vlRow("matières premières", vlTxt(C.matieres_premieres)) + vlRow("inflation", vlTxt(C.inflation)) + vlRow("banques centrales", vlTxt(C.banques_centrales)) + vlRow("devises, or, obligations", vlTxt(C.devises_or_obligations)) + "</div>"; }).join("") || '<p class="vl-nd">Donnée non disponible</p>');
    sec(11, "calendrier de la semaine", (H.calendrier || []).length ? '<div class="tbl"><table class="vl-t"><tr><th>quand (UTC)</th><th>événement</th><th>devise</th><th>enjeu</th><th>déjà intégré</th></tr>' + H.calendrier.map(function (c) { return '<tr><td class="num">' + esc(c.quand) + "</td><td>" + esc(c.evenement) + "</td><td>" + esc(c.devise) + "</td><td>" + vlTxt(c.enjeu) + "</td><td>" + vlTxt(c.deja_integre) + "</td></tr>"; }).join("") + "</table></div>" : '<p class="vl-nd">Donnée non disponible</p>');
    sec(12, "scénarios des événements majeurs", (H.scenarios || []).map(function (s) { return '<div class="vl-card"><h4>' + esc(s.evenement) + '</h4><div class="vl-grid">' + vlScn("haussier", s.haussier) + vlScn("neutre", s.neutre) + vlScn("baissier", s.baissier) + "</div></div>"; }).join("") || '<p class="vl-nd">Donnée non disponible</p>');
    sec(13, "biais par instrument", '<p class="vl-hint">Détail complet dans l\'onglet « fiches instruments ».</p><div class="vl-chips">' + (H.biais || []).map(function (b) { return '<span class="vl-chip">' + esc(b.instrument) + " " + vlBias(b.biais) + "</span>"; }).join("") + "</div>");
    sec(14, "ce qui invaliderait l'analyse", vlList(H.invalidation_generale));
    var K = H.conclusion || {}; sec(15, "conclusion", vlRow("lecture", vlTxt(K.lecture)) + "<h4>points de surveillance</h4>" + vlList(K.points_de_surveillance) + vlRow("prudence", vlTxt(K.prudence)));
    return h.join("");
  }
  function vlSheets(H, C) {
    var L = (H && H.biais) || [], cur = (C && C.biais) || {};
    if (!L.length) return '<p class="vl-nd">Fiches pas encore écrites : elles arrivent avec le premier rapport de la semaine.</p>';
    return '<div class="vl-grid">' + L.map(function (b) {
      var c = cur[b.instrument] || {}, Sn = b.sensibilites || {}, Hz = b.horizon || {};
      return '<details class="vl-card vl-sheet"><summary><b>' + esc(b.instrument) + "</b> " + vlBias(c.biais || b.biais) + vlStat(c.statut || b.statut) + '<span class="vl-why">' + esc(c.pourquoi || b.pourquoi_statut || "") + "</span></summary>" +
        vlRow("contexte", vlTxt(b.contexte)) + '<div class="vl-cols"><div><h4>facteurs haussiers</h4>' + vlList(b.haussiers) + "</div><div><h4>facteurs baissiers</h4>" + vlList(b.baissiers) + "</div></div>" +
        "<h4>catalyseurs</h4>" + vlList(b.catalyseurs) + vlRow("banques centrales", vlTxt(Sn.banques_centrales)) + vlRow("rendements", vlTxt(Sn.rendements)) + vlRow("dollar", vlTxt(Sn.dollar)) + vlRow("narratif", vlTxt(b.narratif)) +
        vlRow("biais fondamental", vlBias(b.biais)) + vlRow("direction du prix (distincte du biais)", vlTxt(b.direction_prix)) + vlRow("invalidation", vlTxt(b.invalidation)) +
        '<div class="vl-cols"><div><h4>contexte de la semaine</h4><p>' + vlTxt(Hz.semaine) + "</p></div><div><h4>biais du jour</h4><p>" + vlTxt(Hz.jour) + "</p></div><div><h4>intraday (M15 à H4)</h4><p>" + vlTxt(Hz.intraday) + "</p></div></div></details>";
    }).join("") + "</div>";
  }
  function vlUpdates(U) {
    if (!(U || []).length) return '<p class="vl-nd">Aucune mise à jour depuis le rapport de la semaine. Une mise à jour est écrite après chaque publication majeure (inflation, emploi, banque centrale…).</p>';
    return U.slice().reverse().map(function (m) {
      var K = m.conclusion;
      return '<div class="vl-card"><div class="vl-meta"><span class="num">' + esc(iaWhen(m.gen)) + "</span><span>modèle " + esc(m.model || "?") + "</span></div>" + iaWarn(m) +
        "<h4>nouvelles informations</h4>" + vlList(m.nouvelles_infos) + vlRow("par rapport au rapport", vlTxt(m.comparaison)) +
        ((m.changements || []).length ? "<h4>biais modifiés</h4>" + vlList(m.changements.map(function (c) { return c.instrument + " : " + (c.avant || "?") + " → " + (c.apres || "?") + " (" + (c.statut || "") + ") " + (c.pourquoi || ""); })) : vlRow("biais", "aucun biais modifié")) +
        vlRow("conclusion", vlTxt(typeof K === "string" ? K : K && K.lecture)) + "<h4>à surveiller</h4>" + vlList(m.a_surveiller) + "</div>";
    }).join("");
  }
  function vlHist(L) {
    if (!(L || []).length) return '<p class="vl-nd">Historique vide.</p>';
    return '<p class="vl-hint">Chaque entrée est datée et ajoutée par le programme : le passé n\'est jamais réécrit.</p>' + L.slice().reverse().map(function (x) {
      return '<div class="vl-hist"><div class="vl-meta"><span class="num">' + esc(iaWhen(x.t)) + "</span><span>" + esc(x.source || "") + "</span><span>type : <b>" + esc(x.type || "?") + "</b></span></div>" +
        (x.avant !== x.apres ? vlRow("avant", vlTxt(x.avant)) : "") + vlRow(x.avant !== x.apres ? "après" : "narratif", vlTxt(x.apres)) + vlRow("déclencheur", vlTxt(x.declencheur)) +
        ((x.biais || []).length ? vlRow("biais modifiés", esc(x.biais.map(function (c) { return c.instrument + " " + (c.avant || "?") + " → " + (c.apres || "?"); }).join(" · "))) : "") + "</div>";
    }).join("");
  }
  function renderVL() {
    vlSide();
    var el = $("vlBody"); if (!el) return;
    var D = VLD;
    if (!D) { el.innerHTML = '<div class="vl"><p class="vl-nd">' + (/404|format/.test(VLERR) ? "Pas encore publiée : le premier rapport sera écrit au prochain passage de l'analyste IA." : "Impossible de la charger pour le moment (" + esc(VLERR) + ").") + "</p></div>"; return; }
    var C = D.courant || {}, H = D.hebdo, TABS = [["narr", "narratif"], ["hebdo", "rapport de la semaine"], ["fiches", "fiches instruments"], ["majs", "mises à jour"], ["hist", "historique"]];
    if (!TABS.some(function (t) { return t[0] === VLTAB; })) VLTAB = "narr";
    var body = VLTAB === "hebdo" ? vlWeekly(H) : VLTAB === "fiches" ? vlSheets(H, C) : VLTAB === "majs" ? vlUpdates(D.majs) : VLTAB === "hist" ? vlHist(D.historique) :
      '<div class="vl-meta"><span>mis à jour ' + esc(iaWhen(C.gen)) + "</span><span>" + esc(C.source || "") + "</span></div>" + vlNarr(C.narratif);
    el.innerHTML = '<div class="vl"><div class="vl-head"><div><p class="vl-hint">Lecture de desk macro par l\'IA : narratif, banques centrales, pricing, or, devises, géopolitique. Biais fondamental indicatif, jamais un signal d\'achat ou de vente.</p></div>' +
      '<div class="vl-meta">' + (H ? "<span>semaine " + esc(H.semaine || "?") + "</span><span>rapport " + esc(iaWhen(H.gen)) + "</span>" + (H.donnees_du ? "<span>données du " + esc(iaWhen(H.donnees_du)) + "</span>" : "") : "") + "</div></div>" +
      (H ? iaWarn(H) : "") + '<div class="gtabs" role="tablist">' + TABS.map(function (t) { return '<button type="button" role="tab" data-vltab="' + t[0] + '" aria-selected="' + (t[0] === VLTAB) + '" class="' + (t[0] === VLTAB ? "on" : "") + '">' + t[1] + "</button>"; }).join("") + "</div>" +
      '<div class="vl-body">' + body + '</div><p class="vl-hint">' + esc(D.disclaimer || "Analyse indicative générée par IA, pas un conseil financier.") + "</p></div>";
  }
  /* Bloc 1 (résumé du jour) et bloc 4 (biais : terminal contre IA), alimentés par la veille ; 8 déc. 2026 */
  function ogPill(k) { var L = { ia: ["IA", "texte écrit par l'IA (Gemini) à partir des données du robot"], calc: ["calcul maison", "règles fixes du terminal, sans IA"], robot: ["robot", "données publiques relevées par le robot toutes les 15 min en semaine"] }[k]; return '<span class="og og-' + k + '" title="' + L[1] + '">' + L[0] + "</span>"; }
  var VL_MAP = { gold: "XAUUSD", eur: "EURUSD", gbp: "GBPUSD", jpy: "USDJPY", nq: "Indices actions US" };
  function vlSide() {
    var D = VLD, C = (D && D.courant) || {}, N = C.narratif || {}, Bc = C.biais || {}, H = (D && D.hebdo) || {}, e1 = $("bsumIA"), e4 = $("bcmpBody");
    if (e1) {
      if (!D) e1.innerHTML = '<p class="vl-nd">Veille de l’IA ' + (VLERR ? "indisponible pour le moment." : "en chargement…") + "</p>";
      else {
        var now = Date.now(), cal = (H.calendrier || []).filter(function (c) { var q = String(c.quand || "").trim().replace(/\s*UTC$/i, "").replace(" ", "T"), t = Date.parse(q + (/Z$|[+-]\d\d:?\d\d$/.test(q) || q.length <= 10 ? "" : "Z")); return !isNaN(t) && t > now - 36e5; }).slice(0, 4);
        var avT = function (x) { x = x == null ? "" : String(x).trim(); return x ? esc(x) : '<span class="vl-nd">À vérifier</span>'; };
        e1.innerHTML = '<h3 class="bs-h">Synthèse de l\u2019IA ' + ogPill("ia") + '</h3><div class="bs-l"><small>narratif du moment</small><p>' + avT(N.dominant) + "</p></div>" +
          '<div class="bs-l"><small>biais fondamental de l’IA</small><p>' + [["XAUUSD", "Or"], ["DXY", "Dollar"], ["EURUSD", "EUR/USD"]].map(function (k) { var b = Bc[k[0]]; return '<span class="vl-chip">' + k[1] + " " + (b && b.biais ? vlBias(b.biais) : '<span class="vl-nd">Donnée non disponible</span>') + "</span>"; }).join(" ") + "</p></div>" +
          (cal.length ? '<div class="bs-l"><small>enjeux à venir selon la veille (heure UTC)</small><ul>' + cal.map(function (c) { return '<li><span class="num">' + esc(c.quand) + "</span> " + esc(c.devise || "") + " · <b>" + esc(c.evenement) + "</b> : " + esc(c.enjeu || "") + (c.deja_integre ? ' <span class="vl-hint">(déjà intégré : ' + esc(c.deja_integre) + ")</span>" : "") + "</li>"; }).join("") + "</ul></div>" : '<div class="bs-l"><small>enjeux à venir selon la veille</small><p class="vl-nd">Donnée non disponible</p></div>') +
          '<p class="vl-hint">Veille mise à jour ' + (C.gen ? esc(iaWhen(C.gen)) : "à une date inconnue") + ". Détail dans le bloc 2.</p>";
      }
    }
    if (e4) {
      var B = typeof biasFor === "function" ? biasFor() : [];
      e4.innerHTML = '<div class="tbl"><table class="vl-t"><tr><th>actif</th><th>terminal (calcul maison)</th><th>IA (veille)</th><th>lecture</th></tr>' + B.map(function (b) {
        var ia = VL_MAP[b.id] && Bc[VL_MAP[b.id]], t = b.tot > 0 ? 1 : b.tot < 0 ? -1 : 0, a = ia ? (/hauss/i.test(ia.biais) ? 1 : /baiss/i.test(ia.biais) ? -1 : 0) : null;
        var rd = a === null ? '<span class="vl-nd">Donnée non disponible</span>' : b.sig.length < 2 ? "terminal : données insuffisantes" : t === a ? (t ? "<b>d'accord</b> : signal plus solide" : "les deux neutres") : t && a && t !== a ? "<b>en désaccord</b> : prudence" : "un seul des deux a un avis";
        return "<tr><td><b>" + esc(b.n) + "</b></td><td>" + esc(b.verd.toLowerCase()) + "</td><td>" + (ia ? vlBias(ia.biais) + vlStat(ia.statut) : "–") + "</td><td>" + rd + "</td></tr>";
      }).join("") + "</table></div>";
    }
  }
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-vltab]"); if (!t) return;
    VLTAB = t.dataset.vltab; try { localStorage.setItem("mf-vltab", VLTAB); } catch (x) { /* stockage indisponible */ }
    renderVL();
  });
  function aggr(evs, k, w) {
    var v = evs.map(function (e) { return e.r && e.r[k] ? e.r[k][w] : null; }).filter(function (x) { return x !== null && x !== undefined; });
    if (!v.length) return { n: 0, avg: null, abs: null, up: null };
    return { n: v.length, avg: mean(v), abs: mean(v.map(Math.abs)), up: v.filter(function (x) { return x > 0; }).length / v.length * 100 };
  }
  function reactStats(c, type) {
    if (!REACT) return null;
    var evs = REACT.events.filter(function (e) { return e.c === c && e.type === type; }); if (!evs.length) return null;
    var o = { n: evs.length, evs: evs }; RA.forEach(function (a) { var x = aggr(evs, a[0], 1); o[a[0]] = { avg1: x.avg, abs1: x.abs, up1: x.up, n: x.n }; });
    var above = evs.filter(function (e) { return typeof e.s === "number" && e.s > 0; }), below = evs.filter(function (e) { return typeof e.s === "number" && e.s < 0; });
    o.above = above; o.below = below; return o;
  }
  function mv(v, k) { return v === null || v === undefined ? "–" : k === "us10" ? '<span class="' + cls(v) + '">' + (v >= 0 ? "+" : "−") + fmt(Math.abs(v), 1) + " pb</span>" : '<span class="' + cls(v) + '">' + (v >= 0 ? "+" : "−") + fmt(Math.abs(v), 2) + " %</span>"; }
  function renderReact() {
    if (!$("rcTbl")) return;
    if (!REACT || !REACT.events.length) { $("rcTbl").innerHTML = '<tbody><tr><td>Registre pas encore publié par le robot.</td></tr></tbody>'; $("rcMeta").textContent = "robot : en attente"; $("rcTop").innerHTML = ""; return; }
    var G = {}; REACT.events.forEach(function (e) { var k = e.c + "|" + e.type; (G[k] = G[k] || []).push(e); });
    var keys = Object.keys(G).sort(function (a, b) { return G[b].length - G[a].length || (a < b ? -1 : 1); });
    $("rcTbl").innerHTML = '<thead><tr><th>Publication</th><th class="r">Fois</th><th class="r">Or 1 h<br><small>mouv. moyen</small></th><th class="r col-core">Or en hausse</th><th class="r">Dollar 1 h</th><th class="r col-core">Nasdaq 1 h</th><th class="r col-core">10 ans 1 h</th><th class="r col-core">Au-dessus du prévu<br><small>or 1 h</small></th><th class="r col-core">En dessous<br><small>or 1 h</small></th></tr></thead><tbody>' +
      keys.map(function (k) {
        var e = G[k], c = k.split("|")[0], t = k.split("|")[1], g = aggr(e, "gold", 1), dx = aggr(e, "dxy", 1), nq = aggr(e, "nq", 1), us = aggr(e, "us10", 1);
        var ab = aggr(e.filter(function (x) { return x.s > 0; }), "gold", 1), be = aggr(e.filter(function (x) { return x.s < 0; }), "gold", 1);
        return '<tr data-det="rx:' + k + '"><td><b>' + esc(c) + "</b> " + (RTYPE[t] || t) + ' <span class="more">›</span></td><td class="r num">' + e.length + '</td><td class="r num">' + (g.abs === null ? "–" : "± " + fmt(g.abs, 2) + " %") + '</td><td class="r num col-core">' + (g.up === null ? "–" : Math.round(g.up) + " %") +
          '</td><td class="r num">' + (dx.abs === null ? "–" : "± " + fmt(dx.abs, 2) + " %") + '</td><td class="r num col-core">' + (nq.abs === null ? "–" : "± " + fmt(nq.abs, 2) + " %") + '</td><td class="r num col-core">' + (us.abs === null ? "–" : "± " + fmt(us.abs, 1) + " pb") +
          '</td><td class="r num col-core">' + (ab.n ? mv(ab.avg, "gold") + " <small>(" + ab.n + ")</small>" : "–") + '</td><td class="r num col-core">' + (be.n ? mv(be.avg, "gold") + " <small>(" + be.n + ")</small>" : "–") + "</td></tr>";
      }).join("") + "</tbody>";
    var last = REACT.events[REACT.events.length - 1], src = REACT.src || {};
    $("rcMeta").innerHTML = REACT.events.length + " publications · " + Object.keys(src).map(function (k) { return src[k]; }).filter(function (v, i, a) { return a.indexOf(v) === i; }).join(", ") + " · " + shortD(REACT.generated.slice(0, 10)) + " " + badge(ageDays(REACT.generated.slice(0, 10)) <= 1 ? "ok" : "old");
    var nS = REACT.events.filter(function (e) { return typeof e.s === "number"; }).length;
    $("rcTop").innerHTML = "Dernière publication enregistrée : <b>" + esc(frEvent(last.t).t) + " (" + esc(last.c) + ")</b>, " + new Date(last.d).toLocaleDateString("fr-FR", { timeZone: KIN, day: "numeric", month: "long" }) + " " + kinTime(new Date(last.d)) + " : or " + mv(last.r.gold ? last.r.gold[1] : null, "gold") + ", dollar " + mv(last.r.dxy ? last.r.dxy[1] : null, "dxy") + " en 1 h." +
      (nS ? "" : ' <span class="pill warn">en construction</span> Les comparaisons « au-dessus / en dessous du prévu » apparaîtront après les prochaines publications américaines (emploi, inflation).');
  }
  function reactDetail(key) {
    var c = key.split("|")[0], t = key.split("|")[1], st = reactStats(c, t); if (!st) return;
    var row = function (lab, evs) { return "<tr><td>" + lab + ' <small>(' + evs.length + ")</small></td>" + RA.map(function (a) { var x = aggr(evs, a[0], 1); return '<td class="r num">' + (x.n ? mv(x.avg, a[0]) : "–") + "</td>"; }).join("") + "</tr>"; };
    var tbl = '<div class="tbl"><table><thead><tr><th>Cas (moyenne à 1 h)</th>' + RA.map(function (a) { return '<th class="r">' + a[1] + "</th>"; }).join("") + "</tr></thead><tbody>" + row("Toutes les fois", st.evs) + (st.above.length ? row("Au-dessus du prévu", st.above) : "") + (st.below.length ? row("En dessous du prévu", st.below) : "") + "</tbody></table></div>";
    var lst = '<div class="tbl"><table><thead><tr><th>Date</th><th class="r">Prévu → réel</th>' + RA.map(function (a) { return '<th class="r">' + a[1] + " 15 min / 1 h / 4 h</th>"; }).join("") + "</tr></thead><tbody>" + st.evs.slice().reverse().slice(0, 40).map(function (e) {
      return "<tr><td>" + new Date(e.d).toLocaleDateString("fr-FR", { timeZone: KIN, day: "numeric", month: "short", year: "2-digit" }) + " " + kinTime(new Date(e.d)) + '</td><td class="r num">' + (typeof e.fv === "number" ? fmt(e.fv, 2) + " → " + fmt(e.av, 2) : esc(e.f || "–")) + "</td>" + RA.map(function (a) { var r = e.r && e.r[a[0]]; return '<td class="r num">' + (r ? r.map(function (v) { return mv(v, a[0]); }).join(" ") : "–") + "</td>"; }).join("") + "</tr>";
    }).join("") + "</tbody></table></div>";
    /* Event study : profil moyen 1 → 240 min et continuation / retournement */
    var WIN = [["1 min", "rf", 0], ["5 min", "rf", 1], ["15 min", "r", 0], ["30 min", "rf", 2], ["1 h", "r", 1], ["4 h", "r", 2]];
    var val = function (e, a, w) { var src = e[w[1]] && e[w[1]][a]; var v = src ? src[w[2]] : null; return typeof v === "number" ? v : null; };
    var prof = '<div class="tbl"><table><thead><tr><th>Moyenne (cas)</th>' + WIN.map(function (w) { return '<th class="r">' + w[0] + "</th>"; }).join("") + "</tr></thead><tbody>" + RA.map(function (a) {
      return "<tr><td>" + a[1] + "</td>" + WIN.map(function (w) { var v = st.evs.map(function (e) { return val(e, a[0], w); }).filter(function (x) { return x !== null; }); return '<td class="r num">' + (v.length ? mv(mean(v), a[0]) + " <small>(" + v.length + ")</small>" : "–") + "</td>"; }).join("") + "</tr>";
    }).join("") + "</tbody></table></div>";
    var cont = RA.map(function (a) {
      var pairs = st.evs.map(function (e) { var x = val(e, a[0], WIN[2]), y = val(e, a[0], WIN[5]); return x !== null && y !== null && Math.abs(x) > 1e-9 ? [x, y] : null; }).filter(Boolean);
      if (!pairs.length) return null;
      var same = pairs.filter(function (p) { return (p[1] - p[0]) * p[0] > 0; }).length, rev = pairs.filter(function (p) { return p[1] * p[0] < 0; }).length;
      return "<li><b>" + a[1] + "</b> : le mouvement des 15 premières minutes s'est <b>prolongé</b> jusqu'à 4 h " + same + " fois, s'est <b>retourné</b> (signe inversé à 4 h) " + rev + " fois, sur " + pairs.length + ".</li>";
    }).filter(Boolean).join("");
    var g = st.gold;
    openDetail({ t: "Réactions · " + c + " " + (RTYPE[t] || t), val: st.n + " publication" + (st.n > 1 ? "s" : ""), sub: "mesures du robot · Yahoo Finance",
      extra: "<h3>En moyenne, 1 h après</h3>" + tbl + "<h3>Profil de la réaction (event study)</h3>" + prof + '<p class="hint" style="max-width:none">1, 5 et 30 min : mesurées depuis le 31 oct. 2026 avec des bougies de 1 min (7 derniers jours) ou 5 min (60 derniers jours). Entre parenthèses : nombre de publications mesurées.</p>' +
        (cont ? '<h3>Continuation ou retournement</h3><ul class="advice" style="padding-top:0">' + cont + "</ul>" : "") + "<h3>Chaque publication</h3>" + lst,
      now: g && g.abs1 !== null ? "Une heure après cette publication, l'or a bougé en moyenne de <b>± " + fmt(g.abs1, 2) + " %</b> et a monté " + Math.round(g.up1) + " % des fois (sur " + g.n + "). " + (st.n < 8 ? "Encore peu de cas : à prendre comme un ordre de grandeur, la statistique s'affinera avec le temps." : "") : "Pas encore assez de mesures.",
      how: "« Prévu → réel » apparaît quand le robot a pu comparer le chiffre officiel à la prévision des économistes. Si l'or monte en moyenne quand le chiffre sort en dessous du prévu, c'est le schéma attendu (taux et dollar en baisse). Un schéma qui s'inverse est une information en soi : le marché regarde autre chose.",
      src: "https://finance.yahoo.com/", srcTxt: "bougies de 15 min et 1 h (non officiel)" });
  }


  /* =====================================================================
     CYCLE EN 4 PHASES (début, milieu, fin, contraction) ET MOTEURS DU MARCHÉ (31 oct. 2026)
     ===================================================================== */
  function cycle4() {
    var c = AUTO && AUTO.cycle_src, x = cycleCalc(); if (!x || !c) return null;
    var um = {}; c.unemp.forEach(function (p) { um[mIdx(p[0])] = p[1]; });
    var uL = mIdx(c.unemp[c.unemp.length - 1][0]), uVals = c.unemp.map(function (p) { return p[1]; }), uMin = Math.min.apply(null, uVals);
    var u3 = function (m) { var v = [m - 2, m - 1, m].map(function (k) { return um[k]; }).filter(function (v) { return v !== undefined; }); return v.length ? mean(v) : null; };
    var sahmAt = function (m) { var now = u3(m), mins = []; for (var k = m - 12; k < m; k++) { var y = u3(k); if (y !== null) mins.push(y); } return now !== null && mins.length ? now - Math.min.apply(null, mins) : null; };
    var recentSahm = false; for (var k = uL - 18; k < uL - 2; k++) { var s = sahmAt(k); if (s !== null && s >= 0.5) recentSahm = true; }
    var curve = fred("T10Y2Y"), cv = curve ? curve.v : null, cur = fedUp(), mid = cur ? cur.v - 0.125 : null;
    var L = typeof sepLR === "function" ? sepLR() : null, f0 = L ? L.ffr0 : null;
    var pol = mid !== null && f0 !== null ? f0 - mid : null; /* > 0 : la Fed prévoit de monter ; < 0 : de baisser */
    var du = x.u3 - x.u3_6, dc = x.h6 !== null && x.hNow !== null ? ((x.hNow - x.h6) + (x.cNow - x.c6)) / 2 : x.cNow - x.c6, head = x.hNow; /* globale + sous-jacente, sur 6 mois */
    var Y = function (ok, txt) { return { ok: !!ok, t: txt }; };
    var P = {
      early: { n: "Début de cycle", en: "Early", c: [
        Y(recentSahm && x.sahm < 0.5, "sortie récente d'un signal de récession (règle de Sahm sur 18 mois)"),
        Y(x.u3 - uMin >= 0.5 && du < 0, "chômage encore élevé mais en baisse"),
        Y(x.a3 > x.a12, "créations d'emplois qui accélèrent"),
        Y(dc < -0.1, "inflation en baisse (moyenne globale et sous-jacente, 6 mois)"),
        Y(pol !== null && pol < -0.1, "Fed qui prévoit de baisser ses taux")] },
      mid: { n: "Milieu de cycle", en: "Mid", c: [
        Y(x.a3 > 0 && x.a3 >= x.a12 * 0.8, "créations d'emplois positives et stables"),
        Y(Math.abs(du) < 0.2, "chômage stable sur 6 mois"),
        Y(x.cNow >= 1.5 && x.cNow <= 3 && Math.abs(dc) < 0.2, "inflation modérée et stable (sous-jacente 1,5 à 3 %)"),
        Y(cv !== null && cv > 0.5, "courbe des taux nettement positive (> 0,5 pt)"),
        Y(pol !== null && Math.abs(pol) <= 0.1, "Fed qui ne prévoit ni hausse ni baisse")] },
      late: { n: "Fin de cycle", en: "Late", c: [
        Y(x.u3 - uMin <= 0.2, "chômage proche de son plus bas du cycle"),
        Y(dc > 0.1 || (head !== null && head > 3), "inflation qui accélère ou inflation globale au-dessus de 3 %"),
        Y(pol !== null && pol > 0.1, "Fed qui prévoit de monter ses taux"),
        Y(cv !== null && cv < 0.5, "courbe des taux plate ou inversée (< 0,5 pt)"),
        Y(x.a3 < x.a12, "créations d'emplois qui ralentissent")] },
      contraction: { n: "Contraction", en: "Contraction", c: [
        Y(x.sahm >= 0.5, "règle de Sahm déclenchée"),
        Y(x.a3 < 0, "destructions d'emplois (moyenne 3 mois négative)"),
        Y(du > 0.3, "chômage en hausse de plus de 0,3 pt sur 6 mois"),
        Y(cv !== null && cv < 0, "courbe des taux inversée"),
        Y(pol !== null && pol < -0.1, "Fed qui prévoit de baisser ses taux")] }
    };
    var order = ["early", "mid", "late", "contraction"], best = null;
    order.forEach(function (k) { P[k].s = P[k].c.filter(function (q) { return q.ok; }).length; if (!best || P[k].s > P[best].s || (P[k].s === P[best].s && order.indexOf(k) > order.indexOf(best))) best = k; });
    return { P: P, order: order, best: best, x: x };
  }
  var PH_IMPL = {
    early: "Historiquement : actions (surtout cycliques et petites capitalisations) en tête, obligations moins recherchées, dollar souvent en baisse, or neutre.",
    mid: "Historiquement : phase la plus longue ; actions encore porteuses (technologie), volatilité basse, dollar stable, or sans tendance nette.",
    late: "Historiquement : matières premières, énergie et or mieux orientés ; actions plus fragiles et défensives préférées ; banques centrales restrictives ; dollar soutenu tant que la Fed monte ses taux.",
    contraction: "Historiquement : obligations d'État et or recherchés, yen et franc suisse en hausse, actions en baisse, banques centrales qui baissent leurs taux."
  };
  function renderCycle4() {
    var box = $("cy4"); if (!box) return;
    var R = cycle4(); if (!R) { box.innerHTML = ""; return; }
    box.innerHTML = '<div class="ph4">' + R.order.map(function (k, i) {
      var p = R.P[k], on = k === R.best;
      return '<div class="ph4c' + (on ? " on" : "") + '" data-det="ph4:' + k + '"><small>' + (i + 1) + ". " + p.en + '</small><b>' + p.n + '</b><span class="ph4s">' + p.s + " / 5 critères</span><i style=\"width:" + (p.s * 20) + '%"></i></div>';
    }).join("") + "</div>" +
      '<p class="hint" style="max-width:none;padding:6px 0 0"><b style="color:var(--amber)">Phase la plus probable : ' + R.P[R.best].n + "</b> (" + R.P[R.best].s + " critères sur 5). " + PH_IMPL[R.best] + " Touchez une phase pour voir chaque critère. L'horloge ci-dessous ne regarde que la direction (accélération ou ralentissement) ; les 4 phases regardent aussi les niveaux (chômage, courbe des taux, politique de la Fed) : les deux lectures peuvent différer.</p>";
  }
  function detPhase(k) {
    var R = cycle4(); if (!R) return;
    var p = R.P[k];
    return openDetail({ t: "Cycle : " + p.n + " (" + p.en + ")", val: p.s + " critère(s) sur 5", sub: k === R.best ? "phase la plus probable aujourd'hui" : "phase la plus probable : " + R.P[R.best].n,
      extra: '<h3>Critères</h3><ul class="advice" style="padding-top:0">' + p.c.map(function (q) { return '<li><b class="' + (q.ok ? "up" : "down") + '">' + (q.ok ? "✓" : "✗") + "</b> " + q.t + "</li>"; }).join("") + "</ul>",
      now: PH_IMPL[k], how: "Les gérants (par exemple Fidelity) découpent le cycle en 4 phases : début (reprise après une récession), milieu (croissance régulière), fin (économie en surchauffe, banque centrale restrictive) et contraction (récession). Ici, chaque phase est testée sur 5 critères mesurés avec les chiffres officiels américains (BLS, Trésor, projections de la Fed) ; la phase qui en coche le plus l'emporte. C'est un repère, pas une prévision.",
      src: "https://www.bls.gov/", srcTxt: "BLS, Trésor américain, projections de la Fed" });
  }

  /* Moteurs du marché : ce qui bouge le plus, comparé à son comportement habituel */
  var DRV = [
    { k: "fed", n: "Fed et taux courts", d: "taux US à 2 ans", get: function () { var f = fred("DGS2"); return f && f.hist; }, pct: false, u: " pt",
      eff: [-1, 1, -1], why: "Le taux à 2 ans suit les anticipations sur la Fed : quand il monte, le marché attend des taux plus hauts." },
    { k: "real", n: "Taux réels", d: "taux réel à 10 ans (TIPS)", get: function () { var f = fred("DFII10"); return f && f.hist; }, pct: false, u: " pt",
      eff: [-1, 1, -1], why: "Le rendement après inflation : c'est le coût d'opportunité de détenir de l'or, qui ne rapporte rien." },
    { k: "usd", n: "Dollar", d: "indice dollar (DXY)", get: function () { var f = fred("DXY"); return f && f.hist; }, pct: true, u: " %",
      eff: [-1, 1, -1], why: "L'or et la plupart des actifs sont cotés en dollars : un dollar fort les renchérit pour le reste du monde." },
    { k: "oil", n: "Pétrole et géopolitique", d: "pétrole WTI", get: function () { var o = AUTO && AUTO.daily && AUTO.daily.oil; return o && o.c; }, pct: true, u: " %",
      eff: [1, 0, -1], why: "Le pétrole nourrit l'inflation et reflète les tensions (détroits, Moyen-Orient)." },
    { k: "fear", n: "Peur et volatilité", d: "VIX", get: function () { var f = fred("VIXCLS"); return f && f.hist; }, pct: false, u: " pt",
      eff: [1, 1, -1], why: "Quand la peur monte, les investisseurs vendent les actions et cherchent les refuges (or, dollar, yen)." },
    { k: "infexp", n: "Anticipations d'inflation", d: "inflation attendue à 10 ans (point mort)", get: function () { var f = fred("T10YIE"); return f && f.hist; }, pct: false, u: " pt",
      eff: [1, 0, -1], why: "Ce que le marché obligataire anticipe comme inflation : quand elle monte, l'or sert de protection." },
    { k: "jobs", n: "Croissance et emploi", d: "créations d'emplois (moyenne 3 mois)", monthly: true, u: " k",
      get: function () { var c = AUTO && AUTO.cycle_src; if (!c || !c.nfp) return null; var ch = mDiff(c.nfp), o = []; for (var i = 2; i < ch.length; i++) o.push([ch[i][0], (ch[i][1] + ch[i - 1][1] + ch[i - 2][1]) / 3]); return o; },
      eff: [-1, 1, 1], why: "Une économie qui crée plus d'emplois pousse la Fed à rester ferme, soutient le dollar et les bénéfices des entreprises." },
    { k: "cpi", n: "Inflation", d: "inflation sous-jacente américaine (sur 1 an)", monthly: true, u: " pt",
      get: function () { var c = AUTO && AUTO.cycle_src; return c && c.core ? mPct(c.core, 12) : null; },
      eff: [1, 1, -1], why: "Une inflation qui accélère oblige la Fed à durcir le ton (dollar soutenu, actions pénalisées) ; l'or sert de protection à long terme." }
  ];
  function drvCalc(dv) {
    var s = dv.get(); if (!s || s.length < (dv.monthly ? 12 : 30)) return null;
    s = s.filter(function (p) { return p[1] !== null && p[1] !== undefined && isFinite(p[1]); });
    var lag = dv.monthly ? 3 : 20, ch = [];
    for (var i = lag; i < s.length; i++) ch.push(dv.pct ? (s[i][1] / s[i - lag][1] - 1) * 100 : s[i][1] - s[i - lag][1]);
    if (dv.monthly) { ch = []; var by = {}; s.forEach(function (p) { by[mIdx(p[0])] = p[1]; }); s.forEach(function (p) { var b = by[mIdx(p[0]) - lag]; if (b !== undefined) ch.push(p[1] - b); }); }
    if (ch.length < 8) return null;
    var last = ch[ch.length - 1], m = mean(ch), sd = Math.sqrt(ch.reduce(function (a, x) { return a + Math.pow(x - m, 2); }, 0) / (ch.length - 1)) || 1;
    /* Lien mesuré avec l'or : corrélation des variations quotidiennes sur les dates communes */
    var corr = null, g = AUTO && AUTO.daily && AUTO.daily.gold;
    if (!dv.monthly && g && g.c) {
      var gm = {}; g.c.forEach(function (p) { gm[p[0]] = p[1]; });
      var xs = [], ys = [];
      for (var j = 1; j < s.length; j++) { var d0 = String(s[j - 1][0]).slice(0, 10), d1 = String(s[j][0]).slice(0, 10); if (gm[d0] && gm[d1]) { xs.push(dv.pct ? s[j][1] / s[j - 1][1] - 1 : s[j][1] - s[j - 1][1]); ys.push(gm[d1] / gm[d0] - 1); } }
      if (xs.length >= 40) { var mx = mean(xs), my = mean(ys), sxy = 0, sx = 0, sy = 0; xs.forEach(function (v, i) { sxy += (v - mx) * (ys[i] - my); sx += Math.pow(v - mx, 2); sy += Math.pow(ys[i] - my, 2); }); corr = { r: sxy / Math.sqrt(sx * sy), n: xs.length }; }
    }
    return { last: last, z: (last - m) / sd, asof: String(s[s.length - 1][0]).slice(0, 10), now: s[s.length - 1][1], corr: corr, lag: lag };
  }
  function renderDrivers() {
    var box = $("drvList"); if (!box) return;
    var rows = DRV.map(function (dv) { var c = drvCalc(dv); return c ? { dv: dv, c: c } : null; }).filter(Boolean).sort(function (a, b) { return Math.abs(b.c.z) - Math.abs(a.c.z); });
    if (!rows.length) { box.innerHTML = '<p class="hint">Données du robot pas encore disponibles.</p>'; return; }
    var arrow = function (e, up) { if (up === null) return '<b style="color:var(--muted)">≈</b>'; var v = e * (up ? 1 : -1); return v > 0 ? '<b class="up">↑</b>' : v < 0 ? '<b class="down">↓</b>' : '<b style="color:var(--muted)">≈</b>'; };
    box.innerHTML = rows.map(function (r, i) {
      var c = r.c, dv = r.dv, up = Math.abs(c.z) < 0.2 || Math.abs(c.last) < 1e-6 ? null : c.last >= 0, major = i < 4 || Math.abs(c.z) >= 1.5, w = Math.min(100, Math.abs(c.z) / 3 * 100);
      var chTxt = (c.last >= 0 ? "+" : "−") + fmt(Math.abs(c.last), dv.u === " k" ? 0 : 2) + dv.u;
      return '<div class="drv' + (major ? " major" : "") + '" data-det="drv:' + dv.k + '"><div class="drvh"><span class="drvr">' + (i + 1) + '</span><b>' + dv.n + "</b>" + (major ? '<span class="pill warn">majeur</span>' : "") + '<span class="drvz">' + (Math.abs(c.z) >= 2 ? "très fort" : Math.abs(c.z) >= 1 ? "fort" : Math.abs(c.z) >= 0.5 ? "modéré" : "calme") + "</span></div>" +
        '<div class="drvbar"><i style="width:' + w.toFixed(0) + '%"></i></div>' +
        '<div class="drvm"><span>' + esc(dv.d) + " : <b class=\"" + cls(c.last) + "\">" + chTxt + "</b> en " + (dv.monthly ? "3 mois" : "20 séances") + "</span><span>effet habituel → or " + arrow(dv.eff[0], up) + " · dollar " + arrow(dv.eff[1], up) + " · Nasdaq " + arrow(dv.eff[2], up) + "</span></div></div>";
    }).join("");
    var top = rows.slice(0, 4).map(function (r) { return r.dv.n.toLowerCase(); });
    $("drvTop").innerHTML = "Les 4 moteurs qui bougent le plus en ce moment : <b>" + top.join("</b>, <b>") + "</b>. Le classement compare le mouvement récent de chaque moteur à ses mouvements habituels de l'année écoulée (écart-type).";
    var g = AUTO && AUTO.daily && AUTO.daily.gold;
    $("drvMeta").innerHTML = "robot · " + (rows[0] ? "jusqu'au " + shortD(rows.map(function (r) { return r.c.asof; }).sort().pop()) + " " + badge(ageDays(rows.map(function (r) { return r.c.asof; }).sort().pop()) <= 4 ? "ok" : "old") : "");
  }
  function detDriver(k) {
    var dv = DRV.filter(function (d) { return d.k === k; })[0]; if (!dv) return; var c = drvCalc(dv); if (!c) return;
    var s = dv.get().filter(function (p) { return p[1] !== null; }).slice(-(dv.monthly ? 24 : 130));
    var eff = function (e) { return e > 0 ? "en hausse" : e < 0 ? "en baisse" : "sans effet net"; };
    return openDetail({ t: "Moteur : " + dv.n, val: fmt(c.now, dv.k === "jobs" ? 0 : 2) + ({ fed: " %", real: " %", infexp: " %", cpi: " %", jobs: " k", oil: " $" }[dv.k] || ""), sub: esc(dv.d) + " · au " + shortD(c.asof),
      chart: s.map(function (p) { return [String(p[0]).slice(0, 10), p[1]]; }),
      extra: '<h3>Intensité</h3><div class="stats"><div class="stat"><small>Mouvement récent</small><b class="' + cls(c.last) + '">' + (c.last >= 0 ? "+" : "−") + fmt(Math.abs(c.last), dv.u === " k" ? 0 : 2) + dv.u + '</b></div><div class="stat"><small>Par rapport à l\'habitude</small><b>' + fmt(Math.abs(c.z), 1) + ' écart-type</b></div>' +
        (c.corr ? '<div class="stat"><small>Lien mesuré avec l\'or</small><b>' + fmt(c.corr.r, 2) + '</b></div><div class="stat"><small>Jours comparés</small><b>' + c.corr.n + "</b></div>" : "") + "</div>" +
        (c.corr ? '<p class="hint" style="max-width:none">Corrélation des variations quotidiennes avec l\'or sur ' + c.corr.n + " jours : " + (Math.abs(c.corr.r) < 0.15 ? "presque aucun lien en ce moment." : (c.corr.r > 0 ? "ils bougent plutôt dans le même sens" : "ils bougent plutôt en sens inverse") + (Math.abs(c.corr.r) >= 0.4 ? ", lien fort." : ", lien modéré.")) + "</p>" : ""),
      now: "Quand ce moteur monte, l'effet habituel est : or " + eff(dv.eff[0]) + ", dollar " + eff(dv.eff[1]) + ", Nasdaq " + eff(dv.eff[2]) + ". " + dv.why,
      how: "Un moteur est « majeur » quand il bouge nettement plus que d'habitude : on compare son mouvement sur " + (dv.monthly ? "3 mois" : "20 séances") + " à tous ses mouvements de même durée sur l'historique disponible (en écarts-types). Les effets indiqués sont les relations habituelles ; elles peuvent s'inverser pendant un temps, d'où la corrélation mesurée.",
      src: dv.monthly ? "https://www.bls.gov/" : (dv.k === "oil" ? "https://finance.yahoo.com/" : "https://home.treasury.gov/"), srcTxt: "chiffres relevés par le robot" });
  }

  /* =====================================================================
     RÉGIME MACRO ET COURBE DES TAUX (pentes, décomposition) — 31 oct. 2026
     ===================================================================== */
  function histAt(h, daysBack) {
    if (!h || !h.length) return null;
    var lastD = Date.parse(String(h[h.length - 1][0]).slice(0, 10)), target = lastD - daysBack * 864e5, best = null;
    for (var i = h.length - 1; i >= 0; i--) { if (Date.parse(String(h[i][0]).slice(0, 10)) <= target) { best = h[i]; break; } }
    return best;
  }
  function renderRegime() {
    var box = $("rgList"); if (!box) return;
    var rows = [], x = typeof cycleCalc === "function" ? cycleCalc() : null, c4 = typeof cycle4 === "function" ? cycle4() : null;
    var add = function (dim, state, tone, why, asof) { rows.push({ dim: dim, state: state, tone: tone, why: why, asof: asof }); };
    if (x) {
      add("Croissance", x.a3 >= 150 ? "forte" : x.a3 >= 50 ? "modérée" : x.a3 >= 0 ? "faible" : "en recul", x.a3 >= 50 ? "up" : "down",
        "emplois créés : " + Math.round(x.a3) + " k par mois (moyenne 3 mois), " + (x.a3 > x.a12 ? "en accélération" : "en ralentissement") + " ; chômage " + fmt(x.u3, 1) + " %", x.asof);
      add("Inflation", x.cNow >= 3 ? "haute" : x.cNow >= 2.3 ? "au-dessus de la cible" : x.cNow >= 1.7 ? "proche de la cible" : "basse", x.cNow >= 2.3 ? "down" : "up",
        "sous-jacente " + fmt(x.cNow, 2) + " % sur 1 an (" + trendW(x.cNow - x.c6, 0.1) + " sur 6 mois) ; globale " + (x.hNow !== null ? fmt(x.hNow, 2) + " %" : "–"), x.asof);
    }
    var cur = fedUp(), L = typeof sepLR === "function" ? sepLR() : null;
    if (cur && x) {
      var real = cur.v - 0.125 - x.cNow, rs = L ? L.rstar : 1, gap = real - rs;
      add("Politique monétaire", gap > 0.5 ? "restrictive" : gap < -0.5 ? "accommodante" : "neutre", gap > 0.5 ? "down" : gap < -0.5 ? "up" : "",
        "taux réel de la Fed " + fmt(real, 2) + " % (taux − inflation sous-jacente) contre un taux neutre r* de " + fmt(rs, 2) + " %" + (L ? " (dot plot)" : "") + (L && L.ffr0 !== null ? " ; la Fed prévoit " + fmt(L.ffr0, 2) + " % fin " + L.y0 : ""), cur.asof);
    }
    var vx = fred("VIXCLS"), fg = AUTO && AUTO.fng;
    if (vx && vx.hist && vx.hist.length > 100) {
      var vs = vx.hist.map(function (p) { return p[1]; }).filter(function (v) { return v !== null; }).sort(function (a, b) { return a - b; }), med = vs[Math.floor(vs.length / 2)];
      var fgv = fg && typeof fg.score === "number" ? fg.score : (fg && typeof fg.v === "number" ? fg.v : null);
      var off = vx.v > med * 1.2 || (fgv !== null && fgv < 30), on = vx.v < med * 0.95 && (fgv === null || fgv > 55);
      add("Appétit pour le risque", off ? "risk-off (prudence)" : on ? "risk-on (appétit)" : "neutre", off ? "down" : on ? "up" : "",
        "VIX " + fmt(vx.v, 1) + " contre une médiane de " + fmt(med, 1) + " sur un an" + (fgv !== null ? " ; peur et avidité " + Math.round(fgv) : ""), vx.asof);
    }
    if (c4) add("Phase du cycle", c4.P[c4.best].n.toLowerCase(), "", c4.P[c4.best].s + " critères sur 5 (voir le panneau Cycle)", x ? x.asof : null);
    box.innerHTML = rows.map(function (r) {
      return '<div class="rg"><small>' + r.dim + '</small><b class="' + r.tone + '">' + r.state.toUpperCase() + "</b><span>" + r.why + "</span><em>" + (r.asof ? "au " + shortD(String(r.asof).slice(0, 10)) : "") + "</em></div>";
    }).join("") || '<p class="hint">Données du robot pas encore disponibles.</p>';
    $("rgMeta2").innerHTML = "calcul maison · robot " + (AUTO && AUTO.generated ? badge(ageDays(AUTO.generated.slice(0, 10)) <= 1 ? "ok" : "old") : "");
  }
  function renderCurveIntel() {
    var box = $("ciTbl"); if (!box) return;
    var C = AUTO && AUTO.curves && AUTO.curves.us; if (!C || !C.now) { box.innerHTML = '<tbody><tr><td>Courbe pas encore publiée par le robot.</td></tr></tbody>'; return; }
    var T = C.tenors, at = function (snap, ten) { var i = T.indexOf(ten); return snap && i >= 0 ? snap.v[i] : null; };
    var bp = function (a, b) { if (a === null || b === null || a === undefined || b === undefined) return "–"; var v = Math.round((a - b) * 100); return '<span class="' + cls(v) + '">' + (v >= 0 ? "+" : "−") + Math.abs(v) + " pb</span>"; };
    var ten = [["2A", "2 ans"], ["5A", "5 ans"], ["10A", "10 ans"], ["30A", "30 ans"]];
    box.innerHTML = '<thead><tr><th>Taux US</th><th class="r">Niveau</th><th class="r">1 semaine</th><th class="r">1 mois</th></tr></thead><tbody>' + ten.map(function (t) {
      return "<tr><td>" + t[1] + '</td><td class="r num">' + fmt(at(C.now, t[0]), 2) + ' %</td><td class="r num">' + bp(at(C.now, t[0]), at(C.w1, t[0])) + '</td><td class="r num">' + bp(at(C.now, t[0]), at(C.m1, t[0])) + "</td></tr>";
    }).join("") + [["2s10s (10 ans − 2 ans)", "10A", "2A"], ["5s30s (30 ans − 5 ans)", "30A", "5A"]].map(function (p) {
      var sp = function (s) { var a = at(s, p[1]), b = at(s, p[2]); return a === null || b === null ? null : a - b; };
      return '<tr><td><b>Pente ' + p[0] + '</b></td><td class="r num"><b>' + (sp(C.now) === null ? "–" : (sp(C.now) >= 0 ? "+" : "−") + Math.round(Math.abs(sp(C.now)) * 100) + " pb") + '</b></td><td class="r num">' + bp(sp(C.now), sp(C.w1)) + '</td><td class="r num">' + bp(sp(C.now), sp(C.m1)) + "</td></tr>";
    }).join("") + "</tbody>";
    /* Type de mouvement sur un mois (vocabulaire des desks) */
    var d2 = at(C.now, "2A") - at(C.m1, "2A"), d10 = at(C.now, "10A") - at(C.m1, "10A"), sh = "";
    if (isFinite(d2) && isFinite(d10)) {
      var steep = d10 - d2 > 0.03, flat = d10 - d2 < -0.03, bull = d2 + d10 < 0;
      sh = steep ? (bull ? "pentification par le bas (« bull steepener ») : les taux courts baissent plus vite, le marché anticipe des baisses de taux de la Fed" : "pentification par le haut (« bear steepener ») : les taux longs montent plus vite, prime de risque ou inflation à long terme") :
        flat ? (bull ? "aplatissement par le bas (« bull flattener ») : les taux longs baissent plus vite, crainte sur la croissance" : "aplatissement par le haut (« bear flattener ») : les taux courts montent, la Fed est perçue plus ferme") : "mouvement parallèle de la courbe";
    }
    /* Décomposition du 10 ans : nominal = taux réel + inflation attendue */
    var N = fred("DGS10"), R = fred("DFII10"), B = fred("T10YIE"), dec = "";
    if (N && R && B && N.hist && R.hist && B.hist) {
      dec = '<table><thead><tr><th>Variation du 10 ans</th><th class="r">Nominal</th><th class="r">dont taux réel</th><th class="r">dont inflation attendue</th></tr></thead><tbody>' + [["1 jour", 1], ["1 semaine", 7], ["1 mois", 30]].map(function (w) {
        var n0 = histAt(N.hist, w[1]), r0 = histAt(R.hist, w[1]), b0 = histAt(B.hist, w[1]);
        return "<tr><td>" + w[0] + '</td><td class="r num">' + (n0 ? bp(N.v, n0[1]) : "–") + '</td><td class="r num">' + (r0 ? bp(R.v, r0[1]) : "–") + '</td><td class="r num">' + (b0 ? bp(B.v, b0[1]) : "–") + "</td></tr>";
      }).join("") + "</tbody></table>";
      var r30 = histAt(R.hist, 30), b30 = histAt(B.hist, 30);
      if (r30 && b30) { var dr = R.v - r30[1], db = B.v - b30[1]; dec += '<p class="hint" style="max-width:none">Sur un mois, le mouvement du 10 ans vient surtout ' + (Math.abs(dr) >= Math.abs(db) ? "du <b>taux réel</b> (" + bp(R.v, r30[1]) + ") : c'est lui qui pèse le plus sur l'or (taux réel en baisse = favorable à l'or)." : "de l'<b>inflation attendue</b> (" + bp(B.v, b30[1]) + ") : le marché révise ses craintes d'inflation.") + "</p>"; }
    }
    /* Taux forward implicites (28 nov. 2026) : ce que la courbe « prévoit » pour plus tard. Calcul sur les rendements au pair
       du Trésor, composés annuellement (approximation usuelle, sans courbe zéro-coupon). */
    var yrs = { "1A": 1, "2A": 2, "3A": 3, "5A": 5, "7A": 7, "10A": 10, "20A": 20, "30A": 30 };
    var fwd = function (s, a, b) { var ya = at(s, a), yb = at(s, b); if (ya === null || yb === null || ya === undefined || yb === undefined) return null; var A = yrs[a], B = yrs[b]; return (Math.pow(Math.pow(1 + yb / 100, B) / Math.pow(1 + ya / 100, A), 1 / (B - A)) - 1) * 100; };
    var FW = [["Taux à 1 an dans 1 an", "1A", "2A"], ["Taux à 3 ans dans 2 ans", "2A", "5A"], ["Taux à 5 ans dans 5 ans", "5A", "10A"], ["Taux à 10 ans dans 10 ans", "10A", "20A"]];
    var f11 = fwd(C.now, "1A", "2A"), fr = fred("DFEDTARU");
    dec += '<table><thead><tr><th>Taux forward implicites</th><th class="r">Niveau</th><th class="r">1 semaine</th><th class="r">1 mois</th></tr></thead><tbody>' + FW.map(function (w) {
      var n = fwd(C.now, w[1], w[2]);
      return "<tr><td>" + w[0] + '</td><td class="r num">' + (n === null ? "–" : fmt(n, 2) + " %") + '</td><td class="r num">' + bp(n, fwd(C.w1, w[1], w[2])) + '</td><td class="r num">' + bp(n, fwd(C.m1, w[1], w[2])) + "</td></tr>";
    }).join("") + "</tbody></table>" +
      '<p class="hint" style="max-width:none">Taux forward = taux que la courbe actuelle implique pour une période future (ex. « 1 an dans 1 an » : le taux à 1 an attendu dans un an). Calcul maison sur les rendements du Trésor (approximation, prime de terme incluse).' +
      (f11 !== null && fr ? " Le taux à 1 an dans 1 an (" + fmt(f11, 2) + " %) est " + (f11 < fr.v - 0.25 ? "<b>sous</b> la borne haute de la Fed (" + fmt(fr.v, 2) + " %) : la courbe intègre des <b>baisses de taux</b> (favorable à l'or, défavorable au dollar)." : f11 > fr.v + 0.1 ? "<b>au-dessus</b> de la borne haute de la Fed (" + fmt(fr.v, 2) + " %) : la courbe intègre des <b>hausses de taux</b> (favorable au dollar)." : "proche de la borne haute de la Fed (" + fmt(fr.v, 2) + " %) : la courbe n'intègre pas de grand changement de taux.") : "") + "</p>";
    $("ciDec").innerHTML = dec;
    $("ciTxt").innerHTML = sh ? "Sur un mois : " + sh + "." : "";
    $("ciMeta").innerHTML = "Trésor US " + shortD(C.now.d) + " " + badge(fresh(C.now.d, "daily")) + (R ? " · réel et inflation attendue " + shortD(R.asof) : "");
  }

  /* =====================================================================
     FORCE DES DEVISES MULTI-HORIZONS, FLUX DE L'OR, MONITEUR MULTI-ACTIFS, LECTURE ET SCÉNARIOS (31 oct. 2026)
     ===================================================================== */
  var FX8 = [["EUR", "EURUSD", 1], ["GBP", "GBPUSD", 1], ["JPY", "USDJPY", -1], ["CHF", "USDCHF", -1], ["AUD", "AUDUSD", 1], ["CAD", "USDCAD", -1], ["NZD", "NZDUSD", 1]];
  function fxRet(key, hours) {
    var s = AUTO && AUTO.intraday && AUTO.intraday[key]; if (!s || !s.c || s.c.length < 2) return null;
    var c = s.c, last = c[c.length - 1], t = Date.parse(last[0]) - hours * 36e5, base = null;
    for (var i = c.length - 1; i >= 0; i--) if (Date.parse(c[i][0]) <= t) { base = c[i]; break; }
    return base ? (last[1] / base[1] - 1) * 100 : null;
  }
  function strengthAt(hours) {
    var r = { USD: 0 }, ok = true;
    FX8.forEach(function (x) { var v = fxRet(x[1], hours); if (v === null) ok = false; else r[x[0]] = x[2] * v; });
    if (!ok) return null;
    var m = mean(Object.keys(r).map(function (k) { return r[k]; })), o = {};
    Object.keys(r).forEach(function (k) { o[k] = r[k] - m; });
    return o;
  }
  function renderFStr() {
    var box = $("fsTbl"); if (!box || !AUTO) return;
    var H = [["1 h", 1], ["4 h", 4], ["1 jour", 24], ["1 semaine", 168]], S = H.map(function (h) { return strengthAt(h[1]); });
    if (!S[2]) { box.innerHTML = '<tbody><tr><td>Cotations heure par heure pas encore publiées par le robot.</td></tr></tbody>'; $("fsTxt").innerHTML = ""; return; }
    var cur = ["USD", "EUR", "GBP", "JPY", "CHF", "AUD", "CAD", "NZD"];
    var score = function (c) { return (S[2] ? S[2][c] : 0) + (S[3] ? S[3][c] : 0); };
    cur.sort(function (a, b) { return score(b) - score(a); });
    var cell = function (v) { if (v === null || v === undefined) return "–"; var a = Math.min(1, Math.abs(v) / 0.8); return '<span class="' + cls(v) + '" style="display:inline-block;min-width:58px;padding:1px 4px;background:' + (v >= 0 ? "rgba(61,220,151," : "rgba(255,90,90,") + (a * 0.28).toFixed(2) + ')">' + (v >= 0 ? "+" : "−") + fmt(Math.abs(v), 2) + " %</span>"; };
    var cot2 = AUTO.cot2 || {};
    box.innerHTML = '<thead><tr><th>Devise</th>' + H.map(function (h) { return '<th class="r">' + h[0] + "</th>"; }).join("") + '<th class="r col-core">Taux directeur</th><th class="r col-core">Inflation</th><th class="r col-core">Fonds à levier (COT)</th></tr></thead><tbody>' + cur.map(function (c, i) {
      var m = MACRO.filter(function (x) { return x.c === c; })[0], pr = m ? policyRate(m) : null;
      var ci = c === "USD" ? AUTO.derived && AUTO.derived.us_cpi : AUTO.national && AUTO.national["cpi_" + ({ EUR: "EZ", GBP: "GB", CAD: "CA", CHF: "CH", AUD: "AU", JPY: "JP", NZD: "NZ" })[c]];
      var lv = cot2[c] && cot2[c].g && cot2[c].g.lev;
      return "<tr><td><b>" + (i + 1) + ". " + c + "</b></td>" + S.map(function (s) { return '<td class="r num">' + cell(s ? s[c] : null) + "</td>"; }).join("") +
        '<td class="r num col-core">' + (pr ? fmt(pr.v, 2) + " %" : "–") + '</td><td class="r num col-core">' + (ci && ageDays(ci.asof) < 120 ? fmt(ci.v, 1) + " %" : (m ? m.cpi + " <small>man.</small>" : "–")) + '</td><td class="r num col-core">' + (lv ? (lv.net >= 0 ? "+" : "−") + Math.abs(lv.net).toLocaleString("fr-FR") + (lv.prev !== null ? ' <small class="' + cls(lv.net - lv.prev) + '">(' + (lv.net - lv.prev >= 0 ? "↑" : "↓") + ")</small>" : "") : c === "USD" ? "<small>réf.</small>" : "–") + "</td></tr>";
    }).join("") + "</tbody>";
    /* Divergences : forte sur une semaine mais faible sur la journée (ou l'inverse) */
    var div = [];
    cur.forEach(function (c) { if (S[3] && S[2] && Math.abs(S[3][c]) > 0.3 && S[2][c] * S[3][c] < 0 && Math.abs(S[2][c]) > 0.15) div.push("<b>" + c + "</b> " + (S[3][c] > 0 ? "forte sur la semaine mais en repli sur la journée" : "faible sur la semaine mais en rebond sur la journée")); });
    $("fsTxt").innerHTML = "Devise dominante : <b>" + cur[0] + "</b> · la plus faible : <b>" + cur[cur.length - 1] + "</b> (classement sur 1 jour + 1 semaine)." + (div.length ? "<br>Divergences : " + div.join(" ; ") + "." : " Pas de divergence nette entre la journée et la semaine.");
    var t = AUTO.intraday.EURUSD && AUTO.intraday.EURUSD.t;
    $("fsMeta").innerHTML = t ? "cotations jusqu'au " + kinTimeStr(t) + " " + badge(Date.now() - Date.parse(t) < 4 * 36e5 ? "ok" : "old", Date.now() - Date.parse(t) < 4 * 36e5 ? "différé" : "marché fermé ou ancien") : "";
  }

  /* Flux de l'or : ce qui est observé, séparé de ce qui n'est pas disponible gratuitement */
  /* Réserves d'or des banques centrales (FMI, robot do_cb_gold) : variation par pays sur 1, 3 et 12 mois, mesurée par date */
  function cbGold() {
    var G = AUTO && AUTO.cbgold; if (!G || !G.c) return null;
    var back = function (h, m) { var l = h[h.length - 1][0], d = new Date(Date.UTC(+l.slice(0, 4), +l.slice(5, 7) - 1 - m, 1)).toISOString().slice(0, 7); for (var i = h.length - 1; i >= 0; i--) if (h[i][0] === d) return h[h.length - 1][1] - h[i][1]; return null; };
    var rows = Object.keys(G.c).map(function (k) { var h = G.c[k].h; return { c: k, n: G.c[k].n, t: h[h.length - 1][1], m: h[h.length - 1][0], d1: back(h, 1), d3: back(h, 3), d12: back(h, 12) }; });
    rows.sort(function (a, b) { return (b.d12 || 0) - (a.d12 || 0); });
    var fresh_ = rows.filter(function (r) { return ageDays(r.m + "-01") <= 150; });
    var sum = function (k) { return fresh_.reduce(function (s, r) { return s + (r[k] || 0); }, 0); };
    return { rows: rows, n: fresh_.length, m3: sum("d3"), m12: sum("d12"), asof: G.asof, top: rows.filter(function (r) { return r.d12 > 0.5; }).slice(0, 3) };
  }
  function renderFlux() {
    var box = $("fxList"); if (!box) return;
    var x = AUTO && AUTO.cot2 && AUTO.cot2.XAU, c1 = AUTO && AUTO.cot && AUTO.cot.XAU, R = AUTO && AUTO.reserves, h = "";
    var row = function (lab, val, read, src, kind) { return "<tr><td><b>" + lab + '</b><br><small>' + src + '</small></td><td class="r num">' + val + "</td><td><small>" + read + '</small></td><td><span class="nat nat-' + (kind === "OBSERVÉ" ? "endirect" : kind === "CALCUL" ? "calcul" : "manuel") + '" style="margin:0">' + kind + "</span></td></tr>"; };
    var nn = function (v) { return (v >= 0 ? "+" : "−") + Math.abs(v).toLocaleString("fr-FR"); };
    if (x && x.g) {
      var mm = x.g.mm, pr = x.g.prod, sw = x.g.swap;
      if (mm) h += row("Gestionnaires de fonds (spéculatifs)", nn(mm.net) + " contrats", (mm.prev !== null ? "variation sur la semaine : " + nn(mm.net - mm.prev) + ". " : "") + (mm.idx1y !== null ? "Position à " + mm.idx1y + " % de sa fourchette d'un an" + (mm.idx1y >= 85 ? " : très chargés à l'achat, risque de prises de bénéfices." : mm.idx1y <= 15 ? " : très peu acheteurs, place pour des rachats." : ".") : ""), "CFTC, rapport détaillé, positions du " + shortD(x.date), "OBSERVÉ");
      if (pr) h += row("Producteurs et négociants", nn(pr.net) + " contrats", "Les mines couvrent leur production : ils sont structurellement vendeurs.", "CFTC", "OBSERVÉ");
      if (sw) h += row("Banques de swap", nn(sw.net) + " contrats", "Contrepartie des produits dérivés vendus aux clients.", "CFTC", "OBSERVÉ");
      if (x.oi) h += row("Positions ouvertes (contrats à terme)", x.oi.toLocaleString("fr-FR"), c1 && c1.oi ? "Mesure de l'engagement total sur le marché à terme (COMEX)." : "", "CFTC", "OBSERVÉ");
    } else if (c1) {
      h += row("Fonds (non commerciaux)", nn(c1.net) + " contrats", "Rapport COT simplifié (le rapport détaillé n'est pas encore disponible).", "CFTC, positions du " + shortD(c1.date), "OBSERVÉ");
    }
    if (R && R.WLD) {
      var o = resOf(R.WLD);
      if (o && o.gold !== null) h += row("Or des banques centrales (monde)", fmtN(o.gold, 0) + " Md $", "Part de l'or dans les réserves mondiales : " + fmt(o.gp, 1) + " % (" + o.y + "). Monte si les banques centrales achètent ou si le prix grimpe.", "Banque mondiale, annuel", "OBSERVÉ");
    }
    var cg = cbGold();
    if (cg) h += row("Achats d'or des banques centrales (" + cg.n + " pays déclarants)", (cg.m3 >= 0 ? "+" : "−") + fmtN(Math.abs(cg.m3), 0) + " t sur 3 mois", "Sur 12 mois : " + (cg.m12 >= 0 ? "+" : "−") + fmtN(Math.abs(cg.m12), 0) + " t. Plus gros acheteurs sur 12 mois : " + cg.top.map(function (x) { return x.n + " " + (x.d12 >= 0 ? "+" : "−") + fmtN(Math.abs(x.d12), 0) + " t"; }).join(", ") + ". Achats soutenus = soutien de fond pour l'or. Détail par pays ci-dessous.", "FMI (réserves internationales), mensuel, dernier mois " + esc(cg.asof), "OBSERVÉ");
    var g = AUTO && AUTO.daily && AUTO.daily.gold;
    if (g && g.c && g.c.length > 21) { var a = g.c[g.c.length - 1][1], b = g.c[g.c.length - 21][1]; h += row("Prix de l'or sur 20 séances", (a / b - 1 >= 0 ? "+" : "−") + fmt(Math.abs(a / b - 1) * 100, 2) + " %", "À comparer aux flux : des fonds acheteurs pendant que le prix baisse signalent une divergence.", "contrat à terme, clôtures (Yahoo)", "CALCUL"); }
    box.innerHTML = '<thead><tr><th>Flux</th><th class="r">Dernier</th><th>Lecture</th><th>Nature</th></tr></thead><tbody>' + h + "</tbody>";
    var cb = $("cbgBody");
    if (cb) cb.innerHTML = cg ? '<h3 class="pad" style="margin:12px 0 4px;font-size:12px">Réserves d\'or des banques centrales par pays (FMI, tonnes)</h3><div class="tbl"><table><thead><tr><th>Pays</th><th class="r">Détenu</th><th class="r">1 mois</th><th class="r">3 mois</th><th class="r">12 mois</th><th>Mois</th></tr></thead><tbody>' +
      cg.rows.map(function (x) { var s = function (v) { return v === null ? "–" : '<span class="' + (v > 0.05 ? "up" : v < -0.05 ? "down" : "") + '">' + (v >= 0 ? "+" : "−") + fmt(Math.abs(v), 1) + "</span>"; };
        return "<tr><td><b>" + esc(x.n) + '</b></td><td class="r num">' + fmtN(x.t, 0) + '</td><td class="r num">' + s(x.d1) + '</td><td class="r num">' + s(x.d3) + '</td><td class="r num">' + s(x.d12) + "</td><td>" + esc(x.m) + (ageDays(x.m + "-01") > 150 ? ' <span class="ck bad" title="Le pays n\'a pas déclaré de chiffre plus récent au FMI">ancien</span>' : "") + "</td></tr>"; }).join("") +
      '</tbody></table></div><p class="note">Chiffres déclarés par chaque banque centrale au FMI (or en onces fines, converti en tonnes), avec environ 2 mois de retard. Classés par achats sur 12 mois. Les mois manifestement erronés côté source sont écartés' + (AUTO.cbgold.bad && AUTO.cbgold.bad.length ? " (" + esc(AUTO.cbgold.bad.join(", ")) + ")" : "") + ". Certains pays acheteurs (Ouzbékistan, Qatar, Irak…) ne publient pas tous les mois. Total trimestriel mondial : World Gold Council (ligne du guide).</p>" : "";
    $("fxMeta2").innerHTML = x ? "COT détaillé du " + shortD(x.date) + " " + badge(fresh(x.date, "weekly")) : "robot";
  }

  /* Moniteur multi-actifs : corrélations glissantes et divergences */
  var MA = [["gold", "Or"], ["dxy", "Dollar"], ["us10", "10 ans"], ["us2", "2 ans"], ["nq", "Nasdaq"], ["es", "S&P 500"], ["vix", "VIX"], ["oil", "Pétrole"], ["btc", "Bitcoin"]];
  function maSeries(k) {
    if (k === "us2") { var f = fred("DGS2"); return f && f.hist ? f.hist.map(function (p) { return [String(p[0]).slice(0, 10), p[1]]; }) : null; }
    var d = AUTO && AUTO.daily && AUTO.daily[k]; return d && d.c;
  }
  function maRets(k) { var s = maSeries(k); if (!s) return null; var lvl = k === "us10" || k === "us2" || k === "vix", o = {}; for (var i = 1; i < s.length; i++) if (s[i][1] !== null && s[i - 1][1] !== null) o[s[i][0]] = lvl ? s[i][1] - s[i - 1][1] : s[i][1] / s[i - 1][1] - 1; return o; }
  function corrN(a, b, n) {
    var ds = Object.keys(a).filter(function (d) { return b[d] !== undefined; }).sort().slice(-n); if (ds.length < Math.min(n, 15)) return null;
    var xs = ds.map(function (d) { return a[d]; }), ys = ds.map(function (d) { return b[d]; }), mx = mean(xs), my = mean(ys), sxy = 0, sx = 0, sy = 0;
    xs.forEach(function (v, i) { sxy += (v - mx) * (ys[i] - my); sx += Math.pow(v - mx, 2); sy += Math.pow(ys[i] - my, 2); });
    return sx && sy ? sxy / Math.sqrt(sx * sy) : null;
  }
  function renderMulti() {
    var box = $("maTbl"); if (!box || !AUTO) return;
    var R = {}; MA.forEach(function (m) { R[m[0]] = maRets(m[0]); });
    var av = MA.filter(function (m) { return R[m[0]]; });
    if (av.length < 4) { box.innerHTML = '<tbody><tr><td>Clôtures pas encore publiées par le robot.</td></tr></tbody>'; return; }
    var col = function (v) { if (v === null) return "–"; var a = Math.min(1, Math.abs(v)); return '<span style="display:inline-block;min-width:38px;padding:1px 3px;background:' + (v >= 0 ? "rgba(61,220,151," : "rgba(255,90,90,") + (a * 0.45).toFixed(2) + ')">' + fmt(v, 2) + "</span>"; };
    box.innerHTML = "<thead><tr><th>20 séances</th>" + av.map(function (m) { return '<th class="r">' + m[1] + "</th>"; }).join("") + "</tr></thead><tbody>" + av.map(function (a) {
      return "<tr><td><b>" + a[1] + "</b></td>" + av.map(function (b) { return '<td class="r num">' + (a[0] === b[0] ? "–" : col(corrN(R[a[0]], R[b[0]], 20))) + "</td>"; }).join("") + "</tr>";
    }).join("") + "</tbody>";
    /* Changements de régime : corrélation sur 20 séances opposée à celle sur 120 séances */
    var chg = [], seen = {};
    av.forEach(function (a) { av.forEach(function (b) {
      if (a[0] === b[0] || seen[b[0] + a[0]]) return; seen[a[0] + b[0]] = 1;
      var s = corrN(R[a[0]], R[b[0]], 20), l = corrN(R[a[0]], R[b[0]], 120);
      if (s !== null && l !== null && s * l < 0 && Math.abs(s - l) > 0.6) chg.push({ t: a[1] + " / " + b[1] + " : " + fmt(l, 2) + " sur 6 mois → " + fmt(s, 2) + " sur 1 mois", d: Math.abs(s - l) });
    }); });
    chg.sort(function (x, y) { return y.d - x.d; });
    /* Divergences de prix sur 5 séances */
    var ch5 = function (k) { var s = maSeries(k); if (!s || s.length < 6) return null; var a = s[s.length - 1][1], b = s[s.length - 6][1]; return k === "us10" || k === "us2" || k === "vix" ? a - b : (a / b - 1) * 100; };
    var rr = fred("DFII10"), dr = rr && rr.hist && rr.hist.length > 6 ? rr.v - rr.hist[rr.hist.length - 6][1] : null, dv = [];
    var g5 = ch5("gold"), d5 = ch5("dxy"), n5 = ch5("nq"), v5 = ch5("vix"), y2 = ch5("us2");
    if (g5 !== null && dr !== null && g5 > 1 && dr > 0.05) dv.push("l'or monte (" + pct(g5) + ") alors que le taux réel monte aussi (+" + fmt(dr * 100, 0) + " pb) : achat de refuge ou d'achats de banques centrales plutôt que logique de taux");
    if (g5 !== null && dr !== null && g5 < -1 && dr < -0.05) dv.push("l'or baisse (" + pct(g5) + ") malgré un taux réel en baisse (" + fmt(dr * 100, 0) + " pb) : prises de bénéfices ou dollar fort");
    if (n5 !== null && v5 !== null && n5 > 1 && v5 > 1.5) dv.push("le Nasdaq monte (" + pct(n5) + ") en même temps que le VIX (+" + fmt(v5, 1) + " pt) : hausse fragile, protection achetée");
    if (d5 !== null && y2 !== null && d5 > 0.7 && y2 < -0.08) dv.push("le dollar monte (" + pct(d5) + ") alors que le taux à 2 ans baisse (" + fmt(y2 * 100, 0) + " pb) : demande de refuge plutôt que de rendement");
    if (d5 !== null && g5 !== null && d5 > 0.7 && g5 > 1) dv.push("le dollar et l'or montent ensemble (" + pct(d5) + " / " + pct(g5) + ") : recherche de refuges");
    $("maTxt").innerHTML = "<b>Divergences sur 5 séances :</b> " + (dv.length ? dv.join(" ; ") + "." : "aucune divergence notable entre l'or, le dollar, les taux, le Nasdaq et le VIX.") +
      "<br><b>Changements de régime de corrélation :</b> " + (chg.length ? chg.slice(0, 4).map(function (c) { return c.t; }).join(" ; ") + "." : "aucun : les relations du dernier mois ressemblent à celles des 6 derniers mois.");
    var last = AUTO.daily.gold && AUTO.daily.gold.c[AUTO.daily.gold.c.length - 1][0];
    $("maMeta").innerHTML = last ? "clôtures jusqu'au " + shortD(last) + " " + badge(fresh(last, "daily")) : "";
  }

  /* Lecture macro interconnectée et scénarios (or, dollar) */
  function readFactors(asset) {
    var F = [], miss = [];
    var add = function (n, sign, txt, w) { F.push({ n: n, s: sign, t: txt, w: w || 1 }); };
    var x = typeof cycleCalc === "function" ? cycleCalc() : null;
    var d20 = function (id) { var f = fred(id); if (!f || !f.hist || f.hist.length < 22) return null; return f.v - f.hist[f.hist.length - 21][1]; };
    var g = function (v, gold, usd) { return asset === "gold" ? gold * v : usd * v; };
    if (x) { var di = x.h6 !== null && x.hNow !== null ? ((x.hNow - x.h6) + (x.cNow - x.c6)) / 2 : x.cNow - x.c6; add("Inflation américaine", g(di > 0.1 ? 1 : di < -0.1 ? -1 : 0, asset === "gold" ? 1 : 1, 1), (x.hNow !== null ? "globale " + fmt(x.hNow, 2) + " % (" + trendW(x.hNow - (x.h6 === null ? x.hNow : x.h6), 0.1) + "), " : "") + "sous-jacente " + fmt(x.cNow, 2) + " % (" + trendW(x.cNow - x.c6, 0.1) + ") sur 6 mois" + (asset === "gold" ? " (protection contre l'inflation, mais pousse la Fed à durcir)" : " (oblige la Fed à rester ferme)")); } else miss.push("inflation");
    var y2 = d20("DGS2"); if (y2 !== null) add("Anticipations sur la Fed", y2 > 0.1 ? (asset === "gold" ? -1 : 1) : y2 < -0.1 ? (asset === "gold" ? 1 : -1) : 0, "taux à 2 ans " + (y2 >= 0 ? "+" : "−") + fmt(Math.abs(y2) * 100, 0) + " pb en 20 séances : le marché " + (y2 > 0.1 ? "repousse les baisses de taux" : y2 < -0.1 ? "anticipe davantage de baisses de taux" : "ne change guère ses anticipations"), 1.5); else miss.push("taux à 2 ans");
    var rr = d20("DFII10"); if (rr !== null) add("Taux réels", rr > 0.1 ? -1 : rr < -0.1 ? 1 : 0, "taux réel 10 ans " + (rr >= 0 ? "+" : "−") + fmt(Math.abs(rr) * 100, 0) + " pb en 20 séances" + (asset === "gold" ? " : coût d'opportunité de l'or " + (rr > 0 ? "en hausse" : "en baisse") : " : rendement réel offert par le dollar " + (rr > 0 ? "en hausse" : "en baisse")), asset === "gold" ? 2 : 1); else miss.push("taux réels");
    if (asset === "usd" && rr !== null) F[F.length - 1].s = -F[F.length - 1].s;
    var dx = fred("DXY"); if (dx && dx.hist && dx.hist.length > 21) { var dd = (dx.v / dx.hist[dx.hist.length - 21][1] - 1) * 100; add(asset === "gold" ? "Dollar" : "Tendance du dollar", asset === "gold" ? (dd > 1 ? -1 : dd < -1 ? 1 : 0) : (dd > 1 ? 1 : dd < -1 ? -1 : 0), "DXY " + pct(dd) + " en 20 séances", 1.5); } else miss.push("dollar");
    var vx = fred("VIXCLS"); if (vx) add("Risque / refuge", vx.v > 25 ? 1 : vx.v < 15 ? (asset === "gold" ? -1 : -1) : 0, "VIX " + fmt(vx.v, 1) + (vx.v > 25 ? " : stress, recherche de refuges" : vx.v < 15 ? " : marché calme, peu de demande de refuge" : " : niveau intermédiaire"), 1); else miss.push("VIX");
    var cot = asset === "gold" ? (AUTO.cot2 && AUTO.cot2.XAU && AUTO.cot2.XAU.g.mm) : null;
    if (asset === "gold") { if (cot && cot.idx1y !== null) add("Positionnement des fonds", cot.idx1y >= 85 ? -1 : cot.idx1y <= 15 ? 1 : 0, "gestionnaires de fonds à " + cot.idx1y + " % de leur fourchette d'un an" + (cot.idx1y >= 85 ? " : très chargés, risque de ventes" : cot.idx1y <= 15 ? " : peu chargés, place pour des achats" : ""), 1); else miss.push("COT détaillé"); }
    var sent = AUTO.retail && AUTO.retail.s ? AUTO.retail.s.XAUUSD : null;
    if (asset === "gold") { if (sent) add("Sentiment des particuliers", sent.long >= 70 ? -1 : sent.short >= 70 ? 1 : 0, Math.round(sent.long) + " % des particuliers acheteurs" + (sent.long >= 70 ? " : foule très acheteuse, lecture à contre-courant plutôt baissière" : sent.short >= 70 ? " : foule très vendeuse, lecture à contre-courant plutôt haussière" : " : pas d'excès"), 0.5); else miss.push("sentiment des particuliers"); }
    /* Confirmation par le prix */
    var pk = asset === "gold" ? "gold" : "dxy", ps = AUTO.daily && AUTO.daily[pk];
    var trend = ps && ps.c && ps.c.length > 21 ? (ps.c[ps.c.length - 1][1] / ps.c[ps.c.length - 21][1] - 1) * 100 : null;
    return { F: F, miss: miss, trend: trend };
  }
  function renderScenarios() {
    var box = $("scnBody"); if (!box || !AUTO) return;
    box.innerHTML = [["gold", "Or (XAU/USD)"], ["usd", "Dollar (DXY)"]].map(function (A) {
      var R = readFactors(A[0]), tot = 0, wt = 0;
      R.F.forEach(function (f) { tot += f.s * f.w; wt += f.w; });
      var sc = wt ? tot / wt : 0, view = sc > 0.25 ? "haussier" : sc < -0.25 ? "baissier" : "neutre";
      var contra = R.F.filter(function (f) { return f.s !== 0 && (sc > 0 ? f.s < 0 : sc < 0 ? f.s > 0 : false); });
      var conf = R.trend === null ? "prix indisponible" : (R.trend > 0.5 && view === "haussier") || (R.trend < -0.5 && view === "baissier") ? "le prix <b>confirme</b> (" + pct(R.trend) + " en 20 séances)" : (R.trend > 0.5 && view === "baissier") || (R.trend < -0.5 && view === "haussier") ? "le prix <b>contredit</b> les fondamentaux (" + pct(R.trend) + " en 20 séances) : soit les facteurs n'ont pas encore agi, soit le marché regarde autre chose" : "le prix n'a pas de tendance nette (" + pct(R.trend) + ")";
      var rr = fred("DFII10"), y2 = fred("DGS2"), dx = fred("DXY");
      var lvl = function (f, d) { return f ? fmt(f.v + d, 2) : "–"; };
      var up = A[0] === "gold" ? ["taux réel 10 ans sous " + lvl(rr, -0.15) + " %", "taux à 2 ans sous " + lvl(y2, -0.15) + " %", "DXY sous " + lvl(dx, -1.5)] : ["taux à 2 ans au-dessus de " + lvl(y2, 0.15) + " %", "taux réel 10 ans au-dessus de " + lvl(rr, 0.15) + " %", "inflation sous-jacente américaine en hausse au prochain IPC"];
      var dn = A[0] === "gold" ? ["taux réel 10 ans au-dessus de " + lvl(rr, 0.15) + " %", "DXY au-dessus de " + lvl(dx, 1.5), "fonds très chargés à l'achat (COT ≥ 85 %) qui commencent à vendre"] : ["taux à 2 ans sous " + lvl(y2, -0.15) + " %", "IPC ou emploi américains nettement sous les prévisions", "VIX en baisse sous 15 avec actions en hausse (moins de demande de refuge)"];
      return '<div class="pcard"><h3>' + A[1] + ' · lecture <span class="' + (view === "haussier" ? "up" : view === "baissier" ? "down" : "") + '">' + view.toUpperCase() + "</span></h3>" +
        '<ul class="advice" style="padding-top:0">' + R.F.map(function (f) { return '<li><b class="' + (f.s > 0 ? "up" : f.s < 0 ? "down" : "") + '">' + (f.s > 0 ? "↑" : f.s < 0 ? "↓" : "·") + "</b> <b>" + f.n + "</b> : " + f.t + "</li>"; }).join("") + "</ul>" +
        '<p class="hint" style="max-width:none"><b>Confirmation :</b> ' + conf + ".</p>" +
        (contra.length ? '<p class="hint" style="max-width:none"><b>Facteurs contradictoires :</b> ' + contra.map(function (f) { return f.n.toLowerCase(); }).join(", ") + ".</p>" : "") +
        (R.miss.length ? '<p class="hint" style="max-width:none"><b>Données manquantes :</b> ' + R.miss.join(", ") + ".</p>" : "") +
        '<div class="tbl"><table><thead><tr><th>Scénario</th><th>Ce qui le confirmerait</th></tr></thead><tbody><tr><td><b class="up">Haussier</b></td><td>' + up.join(" ; ") + '</td></tr><tr><td><b class="down">Baissier</b></td><td>' + dn.join(" ; ") + "</td></tr><tr><td><b>Neutre</b></td><td>les facteurs restent partagés et le prix reste dans sa fourchette des 20 dernières séances</td></tr></tbody></table></div>" +
        '<p class="hint" style="max-width:none">La lecture actuelle est <b>invalidée</b> si les conditions du scénario opposé se réalisent. Aucune probabilité chiffrée : le terminal n\'a pas encore assez d\'historique pour en calculer une honnêtement.</p></div>';
    }).join("");
    $("scnMeta").innerHTML = "calcul maison · " + (AUTO && AUTO.generated ? "robot " + badge(ageDays(AUTO.generated.slice(0, 10)) <= 1 ? "ok" : "old") : "");
  }

  /* =====================================================================
     PROBABILITÉS DE LA FED RECALCULÉES SELON LA MÉTHODE CME FEDWATCH (contrats à terme fed funds, CBOT)
     ===================================================================== */
  function fedWatchCalc(asOf) { /* asOf (AAAA-MM-JJ) : recalcul avec les clôtures de ce jour-là, pour le repricing */
    var Z = AUTO && AUTO.zq; if (!Z || Object.keys(Z).length < 4) return null;
    var cur = fedUp(); if (!cur) return null;
    var months = Object.keys(Z).sort().filter(function (ym) { return zqAt(Z[ym], asOf) !== null; }), today = asOf || iso(new Date());
    var meet = {}; MEETINGS.filter(function (m) { return m.c === "USD" && m.d > today; }).forEach(function (m) { meet[m.d.slice(0, 7)] = m; });
    var dim = function (ym) { var y = +ym.slice(0, 4), m = +ym.slice(5, 7); return new Date(Date.UTC(y, m, 0)).getUTCDate(); };
    var avg = {}; months.forEach(function (ym) { avg[ym] = 100 - zqAt(Z[ym], asOf); });
    var start = {}, end = {};
    /* Mois sans réunion : le taux moyen du mois est à la fois le début et la fin (« ancre ») */
    months.forEach(function (ym) { if (!meet[ym]) { start[ym] = end[ym] = avg[ym]; } });
    var nextYm = function (ym) { var y = +ym.slice(0, 4), m = +ym.slice(5, 7) + 1; if (m > 12) { m = 1; y++; } return y + "-" + String(m).padStart(2, "0"); };
    var prevYm = function (ym) { var y = +ym.slice(0, 4), m = +ym.slice(5, 7) - 1; if (m < 1) { m = 12; y--; } return y + "-" + String(m).padStart(2, "0"); };
    /* 27 déc. 2026 : mois dont la réunion est déjà passée : sa moyenne mélange l'ancien et le nouveau taux ; on en déduit le taux d'après la réunion */
    var past = {}; MEETINGS.filter(function (m) { return m.c === "USD" && m.d <= today; }).forEach(function (m) { past[m.d.slice(0, 7)] = m; });
    months.forEach(function (ym) {
      var pm = past[ym], pv = prevYm(ym); if (!pm || meet[ym] || end[pv] === undefined) return;
      var D = dim(ym), N = +pm.d.slice(8, 10), M = D - N; if (M / D < 0.2) return;
      start[ym] = end[pv]; end[ym] = (avg[ym] - (N / D) * start[ym]) / (M / D);
    });
    /* Mois avec réunion : à rebours depuis une ancre si le mois suivant n'a pas de réunion, sinon à partir de la fin du mois précédent */
    var out = [];
    months.forEach(function (ym) {
      var mt = meet[ym]; if (!mt || avg[ym] === undefined) return;
      var D = dim(ym), day = +mt.d.slice(8, 10), N = day, M = D - day;
      var nx = nextYm(ym), pv = prevYm(ym);
      if (avg[nx] !== undefined && !meet[nx]) { end[ym] = avg[nx]; start[ym] = (avg[ym] - (M / D) * end[ym]) / (N / D); }
      else if (end[pv] !== undefined) { start[ym] = end[pv]; end[ym] = (avg[ym] - (N / D) * start[ym]) / (M / D); }
      else if (avg[pv] !== undefined) { start[ym] = avg[pv]; end[ym] = (avg[ym] - (N / D) * start[ym]) / (M / D); }
      else return;
      out.push({ ym: ym, d: mt.d, t: mt.t, start: start[ym], end: end[ym], chg: end[ym] - start[ym] });
    });
    if (!out.length) return null;
    /* Arbre de probabilités : chaque réunion = deux issues voisines (méthode CME), combinées d'une réunion à l'autre */
    var dist = { 0: 1 }, res = [];
    out.forEach(function (o) {
      var steps = o.chg / 0.25, k = Math.floor(steps), r = steps - k, one = {}; one[k] = 1 - r; if (r > 1e-9) one[k + 1] = r;
      var nd = {}; Object.keys(dist).forEach(function (a) { Object.keys(one).forEach(function (b) { var s = +a + +b; nd[s] = (nd[s] || 0) + dist[a] * one[b]; }); });
      dist = nd;
      var cumul = Object.keys(dist).map(function (s) { return { s: +s, p: dist[s] }; }).filter(function (x) { return x.p > 0.005; }).sort(function (a, b) { return a.s - b.s; });
      res.push({ d: o.d, t: o.t, chg: o.chg, single: Object.keys(one).map(function (s) { return { s: +s, p: one[s] }; }), cumul: cumul, rate: o.end });
    });
    var lastT = months.map(function (ym) { return Z[ym].t; }).filter(Boolean).sort().pop();
    return { res: res, up: cur.v, asof: asOf || lastT, effr: out[0].start }; /* taux en vigueur juste avant la prochaine réunion (avant le 27 déc. : moyenne du plus vieux contrat, un mois déjà expiré) */
  }
  function renderFedWatch() {
    var box = $("fwBody"); if (!box) return;
    var F = fedWatchCalc();
    if (!F) { box.innerHTML = '<p class="hint" style="padding:8px 12px">Contrats à terme fed funds pas encore relevés par le robot.</p>'; return; }
    var rng = function (s) { var u = F.up + s * 0.25; return fmt(u - 0.25, 2) + "–" + fmt(u, 2) + " %"; };
    var mv = function (s) { return s === 0 ? "maintien" : (s > 0 ? "hausse de " : "baisse de ") + fmt(Math.abs(s) * 0.25, 2) + " pt"; };
    var kal = typeof fedPath === "function" ? fedPath() : [];
    box.innerHTML = '<div class="tbl"><table><thead><tr><th>Réunion de la Fed</th><th>Issue la plus probable (cumulée)</th><th class="r">Probabilité</th><th class="r col-core">Taux implicite</th><th class="r col-core">Kalshi (médian)</th></tr></thead><tbody>' + F.res.map(function (r) {
      var best = r.cumul.slice().sort(function (a, b) { return b.p - a.p; })[0];
      var dt = parseD(r.d).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "2-digit" });
      var k = kal.filter(function (x) { return x.close && x.close.slice(0, 7) === r.d.slice(0, 7); })[0];
      return '<tr data-det="fw:' + r.d + '"><td><b>' + dt + "</b>" + (r.t ? " <small>(date provisoire)</small>" : "") + ' <span class="more">›</span></td><td>' + rng(best.s) + " <small>(" + mv(best.s) + " depuis aujourd'hui)</small></td><td class=\"r num\"><b>" + Math.round(best.p * 100) + ' %</b></td><td class="r num col-core">' + fmt(r.rate, 3) + ' %</td><td class="r num col-core">' + (k ? fmt(k.exp - 0.125, 3) + " %" : "–") + "</td></tr>";
    }).join("") + "</tbody></table></div>";
    var n0 = F.res[0], s0 = n0.single.slice().sort(function (a, b) { return b.p - a.p; });
    $("fwTxt").innerHTML = "Prochaine réunion (" + parseD(n0.d).toLocaleDateString("fr-FR", { day: "numeric", month: "long" }) + ") : " + s0.map(function (x) { return "<b>" + mv(x.s) + " " + Math.round(x.p * 100) + " %</b>"; }).join(" · ") + ". Taux effectif implicite ce mois-ci : " + fmt(F.effr, 3) + " %.";
    $("fwMeta").innerHTML = "contrats à terme CBOT (Yahoo, différé) · " + (F.asof ? kinTimeStr(F.asof) + " " + badge(Date.now() - Date.parse(F.asof) < 4 * 864e5 ? "ok" : "old") : "");
  }
  function detFedWatch(d) {
    var F = fedWatchCalc(); if (!F) return; var r = F.res.filter(function (x) { return x.d === d; })[0]; if (!r) return;
    var rng = function (s) { var u = F.up + s * 0.25; return fmt(u - 0.25, 2) + "–" + fmt(u, 2) + " %"; };
    return openDetail({ t: "Fed · réunion du " + parseD(d).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }), val: fmt(r.rate, 3) + " %", sub: "taux effectif implicite après la réunion (contrats à terme fed funds)",
      extra: '<h3>Fourchette de taux après cette réunion</h3><div class="tbl"><table><thead><tr><th>Fourchette cible</th><th class="r">Probabilité</th></tr></thead><tbody>' + r.cumul.map(function (c) { return "<tr><td>" + rng(c.s) + (c.s === 0 ? " <small>(actuelle)</small>" : "") + '</td><td class="r num">' + fmt(c.p * 100, 1) + " %</td></tr>"; }).join("") + "</tbody></table></div>" +
        '<h3>À cette réunion seule</h3><p>' + r.single.map(function (x) { return (x.s === 0 ? "pas de changement" : (x.s > 0 ? "+" : "−") + fmt(Math.abs(x.s) * 0.25, 2) + " pt par rapport au taux attendu juste avant") + " : " + fmt(x.p * 100, 1) + " %"; }).join(" ; ") + ".</p>",
      now: "Variation attendue à cette réunion : " + (r.chg >= 0 ? "+" : "−") + fmt(Math.abs(r.chg) * 100, 1) + " pb.",
      how: "Même méthode que l'outil CME FedWatch : prix des contrats à terme sur le taux des fonds fédéraux (CBOT) → taux moyen de chaque mois (100 − prix) → taux avant et après chaque réunion selon le nombre de jours → probabilités des deux issues voisines, combinées d'une réunion à l'autre. Les chiffres peuvent différer de quelques points de l'outil officiel (heure des prix, dates provisoires de 2027, arrondis).",
      src: "https://www.cmegroup.com/articles/2023/understanding-the-cme-group-fedwatch-tool-methodology.html", srcTxt: "méthode publiée par le CME" });
  }

  /* Flux des ETF d'or et demande physique : relevés automatiques + derniers chiffres officiels du World Gold Council (saisie datée) */
  var WGC = [
    { q: "T2 2026", pub: "2026-07-30", tot: 1269, totYoY: 0, jew: 278.2, bar: null, etf: -44.8, cb: 288.9, tech: null, src: "https://www.gold.org/goldhub/research/gold-demand-trends/gold-demand-trends-q2-2026", src2: "https://upstox.com/news/personal-finance/commodities/3-gold-demand-trends-in-q2-2026-jewellery-and-et-fs-fall-central-bank-buying-soars-411/article-198103/" },
    { q: "T1 2026", pub: "2026-04-30", tot: 1231, totYoY: 2, jew: null, bar: 474, etf: 62.4, cb: 244, tech: 82, src: "https://www.coinworld.com/news/precious-metals/world-gold-council-publishes-global-gold-demand-trends" }
  ];
  function etfFlows(tick) {
    var s = AUTO && AUTO.goldetf && AUTO.goldetf.snap && AUTO.goldetf.snap[tick + "_nq"]; if (!s || !s.length) return null;
    var fl = [];
    for (var i = 1; i < s.length; i++) {
      var a = s[i - 1], b = s[i]; if (!b.mcap) continue;
      /* flux = variation des parts en circulation × valeur ; parts inchangées = aucun flux (évite les faux flux dus au décalage prix / capitalisation) */
      var f = a.aum && b.aum ? (b.aum / a.aum - 1) * b.mcap / 1e9 : (a.mcap && a.px && b.px ? (b.mcap - a.mcap * (b.px / a.px)) / 1e9 : 0); if (Math.abs(f) > 1e-6) fl.push([b.d, f]);
    }
    return { last: s[s.length - 1], flows: fl, days: s.length };
  }
  function renderGoldDemand() {
    var box = $("gdBody"); if (!box) return;
    var g = etfFlows("GLD"), ia = etfFlows("IAU"), wl = AUTO && AUTO.wgc;
    var cols = WGC.slice(), autoQ = null;
    if (wl && wl.fig && wl.latest) {
      autoQ = wl.latest.replace(/^Q(\d) (\d{4})$/, "T$1 $2");
      var F = wl.fig, v = function (k) { return F[k] ? F[k].v : null; };
      cols = [{ q: autoQ, tot: v("tot"), jew: v("jew"), bar: v("bar"), etf: v("etf"), cb: v("cb"), tech: v("tech"), src: wl.url, auto: true }].concat(WGC.filter(function (w) { return w.q !== autoQ; }));
    }
    var W = cols[0];
    var n = function (v, d) { return v === null || v === undefined ? "–" : (v >= 0 && d ? "+" : "") + fmt(v, 1); };
    var etfRow = function (lab, e) {
      if (!e) return "<tr><td>" + lab + '</td><td colspan="3"><small>pas encore relevé</small></td></tr>';
      var f5 = e.flows.slice(-5).reduce(function (a, x) { return a + x[1]; }, 0);
      return "<tr><td><b>" + lab + '</b></td><td class="r num">' + fmt(e.last.mcap / 1e9, 1) + ' Md $</td><td class="r num">' + (e.flows.length ? '<span class="' + cls(f5) + '">' + (f5 >= 0 ? "+" : "−") + fmt(Math.abs(f5), 2) + " Md $</span> <small>(" + e.flows.length + " j)</small>" : "<small>mémoire en construction (" + e.days + " relevé" + (e.days > 1 ? "s" : "") + ")</small>") + '</td><td><small>' + shortD(e.last.d) + "</small></td></tr>";
    };
    box.innerHTML = '<div class="pgrid"><div class="pcard"><h3>Flux des ETF d\'or <span class="nat nat-diffr">AUTO</span></h3><div class="tbl"><table><thead><tr><th>ETF</th><th class="r">Taille</th><th class="r">Flux récents</th><th>Relevé</th></tr></thead><tbody>' + etfRow("GLD (SPDR)", g) + etfRow("IAU (iShares)", ia) + "</tbody></table></div>" +
      '<p class="hint" style="max-width:none">Flux = variation du nombre de parts du fonds × valeur d\'une part : de l\'argent qui entre (+) ou sort (−). Chiffres officiels des émetteurs (State Street et iShares), relevés chaque jour ; pour IAU, les flux apparaissent à partir du deuxième jour de bourse relevé.</p>' +
      (W && W.etf !== null && W.etf !== undefined ? '<p class="hint" style="max-width:none">ETF d\'or dans le monde au ' + W.q + " : <b class=\"" + cls(W.etf) + "\">" + (W.etf >= 0 ? "+" : "−") + fmt(Math.abs(W.etf), 0) + " t</b> (World Gold Council" + (W.auto ? ", lu automatiquement" : "") + ").</p>" : "") + "</div>" +
      '<div class="pcard"><h3>Demande physique (World Gold Council) <span class="nat ' + (W && W.auto ? 'nat-diffr">AUTO' : 'nat-manuel">MANUEL') + '</span></h3>' +
      '<div class="tbl"><table><thead><tr><th>Tonnes</th>' + cols.map(function (w) { return '<th class="r">' + w.q + (w.auto ? " <small>auto</small>" : "") + "</th>"; }).join("") + "</tr></thead><tbody>" +
      [["Demande totale", "tot"], ["Bijouterie", "jew"], ["Lingots et pièces", "bar"], ["ETF", "etf"], ["Banques centrales", "cb"], ["Technologie", "tech"]].map(function (r) { return "<tr><td>" + r[0] + "</td>" + cols.map(function (w) { return '<td class="r num">' + n(w[r[1]], r[1] === "etf") + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table></div>" +
      '<p class="hint" style="max-width:none">Chiffres trimestriels du rapport « Gold Demand Trends » : la dernière édition est <b>lue automatiquement</b> par le robot dans le résumé public du World Gold Council (colonne « auto ») dès sa parution ; les colonnes plus anciennes restent pour comparer. <a href="' + (W && W.src ? esc(W.src) : "https://www.gold.org/goldhub/research/gold-demand-trends") + '" target="_blank" rel="noopener">Rapport</a></p></div></div>';
  }
  /* ---------- Rendu groupé ---------- */
  function renderTerminal() { renderScore(); renderDesk(); renderDiff(); renderCal(); renderCons(); renderCom(); renderPM(); renderSent(); drawMap(); }
  function renderFx2() { renderHeat(); renderPiv(); conv(); }
  Array.prototype.forEach.call(document.querySelectorAll(".seg button[data-hw]"), function (b, i, all) {
    b.addEventListener("click", function () {
      hmWin = parseInt(b.getAttribute("data-hw"), 10);
      Array.prototype.forEach.call(document.querySelectorAll(".seg button[data-hw]"), function (x) { x.setAttribute("aria-pressed", String(x === b)); });
      renderHeat();
    });
  });
  $("hmTVfx").addEventListener("click", function () { tvEmbed($("hmTVBox"), "embed-widget-forex-heat-map.js", { width: "100%", height: 420, currencies: ["EUR", "USD", "JPY", "GBP", "CHF", "AUD", "CAD", "NZD"], isTransparent: true, colorTheme: "dark", locale: "fr" }, "Carte TradingView"); });
  $("hmTVspx").addEventListener("click", function () { tvEmbed($("hmTVBox"), "embed-widget-stock-heatmap.js", { dataSource: "SPX500", grouping: "sector", blockSize: "market_cap_basic", blockColor: "change", locale: "fr", colorTheme: "dark", hasTopBar: false, isZoomEnabled: true, width: "100%", height: 460 }, "Carte TradingView"); });

  /* DXY : le vrai indice (ICE, clôture via Yahoo) quand le robot l'a ; sinon le recalcul à partir des taux BCE, étiqueté */
  function preferRealDxy() {
    var F = AUTO && AUTO.fred, d = AUTO && AUTO.daily && AUTO.daily.dxy; if (!F || !d || !d.c || d.c.length < 60) return;
    var last = d.c[d.c.length - 1]; if (ageDays(last[0]) > 6) return;
    if (F.DXY && !F.DXY.real) F.DXY_BCE = F.DXY;
    var bce = F.DXY_BCE;
    F.DXY = { v: last[1], asof: last[0], hist: d.c, real: true, via: "ICE, clôture (Yahoo Finance, non officiel)" + (bce ? " · recalcul BCE : " + fmt(bce.v, 2) + " au " + shortD(bce.asof) : "") };
    DET.DXY[3] = "Valeur du dollar face à 6 grandes devises (euro surtout). Ici : clôture du vrai indice ICE relevée par le robot (Yahoo Finance) ; à défaut, recalculé avec les taux de la BCE (même formule officielle).";
  }
  function applyFomc() {
    var F = AUTO && AUTO.fomc; if (!F || F.length < 4 || applyFomc.done) return;
    for (var i = MEETINGS.length - 1; i >= 0; i--) if (MEETINGS[i].c === "USD" && MEETINGS[i].d >= F[0]) MEETINGS.splice(i, 1);
    F.forEach(function (d) { MEETINGS.push({ d: d, b: "Fed", c: "USD" }); });
    MEETINGS.sort(function (a, b) { return a.d < b.d ? -1 : 1; });
    applyFomc.done = true; renderAgenda();
  }
  /* ===== Zone euro : écarts de taux contre le Bund, fragmentation ; déficits publics ; MOVE ===== */
  var EZC = { FR: "#4da3ff", IT: "#3ddc97", ES: "#f2b01e", PT: "#c084fc", GR: "#ff7a6e", BE: "#9aa4b2" }, ezView = "1y", ezHide = {};
  var EZFR = { FR: "France", IT: "Italie", ES: "Espagne", PT: "Portugal", GR: "Grèce", BE: "Belgique", NL: "Pays-Bas", AT: "Autriche", IE: "Irlande", FI: "Finlande", DE: "Allemagne", EL: "Grèce", SK: "Slovaquie", BG: "Bulgarie", HR: "Croatie", LV: "Lettonie", SI: "Slovénie", MT: "Malte", EE: "Estonie", LT: "Lituanie", LU: "Luxembourg", CY: "Chypre" };
  function bp(v, sign) { if (typeof v !== "number") return "–"; var a = Math.round(Math.abs(v)); return (sign ? (v > 0 ? "+" : v < 0 ? "−" : "") : (v < 0 ? "−" : "")) + a + " pb"; }
  function rk(p) { return typeof p === "number" ? p + "/100" : "–"; }
  function mLab(m) { var d = new Date(m.slice(0, 7) + "-01T00:00:00"); return d.toLocaleDateString("fr-FR", { month: "short", year: "numeric" }); }
  var MOFR = { October: "oct.", November: "nov.", December: "déc.", January: "janv.", February: "févr.", March: "mars", April: "avr.", May: "mai", June: "juin", July: "juil.", August: "août", September: "sept." };
  function ezData() { return AUTO && AUTO.ezspread && AUTO.ezspread.cc && AUTO.ezspread.cc.length ? AUTO.ezspread : null; }
  function ezBy(c) { var E = ezData(); return E ? E.cc.filter(function (r) { return r.cc === c; })[0] : null; }
  function fragState() { var R = AUTO && AUTO.frag && AUTO.frag.rule; return R || null; }
  function stCls(st) { return st === "Fragmentation" ? "down" : st === "Tension" ? "amb" : "up"; }
  function renderEzone() {
    if (!$("ezTbl")) return;
    var E = ezData(), F = (AUTO && AUTO.frag) || {}, R = F.rule;
    if (!E) { $("ezState").innerHTML = '<p class="note pad">Pas encore de données : le robot les ajoute à son prochain passage.</p>'; $("ezTbl").innerHTML = ""; $("ezChart").innerHTML = ""; $("ezMeta").textContent = "robot : en attente"; return; }
    var s1 = srcOf("ez.quotes"), de = E.de || {};
    $("ezMeta").innerHTML = "Bund " + (typeof de.y === "number" ? fmt(de.y, 2) + " %" : "–") + (de.t ? " · " + shortD(de.t.slice(0, 10)) + " " + badge(s1 && s1.ok ? fresh(de.t.slice(0, 10), "daily") : "old") : "");
    /* État de la zone euro */
    if (R) {
      var c = stCls(R.state);
      $("ezState").innerHTML = '<div class="ez-state ' + c + '" data-det="frag:1"><div><small>État de la zone euro (règle du terminal)</small><b>' + esc(R.state) + '</b><span>' + R.score + " point" + (R.score > 1 ? "s" : "") + " sur " + R.max + ' · détail ›</span></div><ul>' +
        R.crit.map(function (k) { return '<li><span class="pts p' + k.pts + '">' + (k.pts ? "+" + k.pts : "0") + "</span>" + esc(k.l) + " : <b>" + esc(k.v) + "</b></li>"; }).join("") + "</ul></div>" +
        '<p class="hint pad">Seuils : 0 à 2 points = calme ; 3 à 4 = tension ; 5 et plus = fragmentation. ' + (R.state === "Calme" ? "Les écarts et le stress souverain sont dans leur zone habituelle." : R.state === "Tension" ? "Plusieurs signaux de tension : surveillez l'écart France − Allemagne et Italie − Allemagne, et l'euro." : "<b>Plusieurs signaux de fragmentation en même temps</b> : historiquement, l'euro souffre et la BCE peut être poussée à agir (TPI).") + "</p>";
    } else $("ezState").innerHTML = "";
    /* Tableau des écarts */
    $("ezTbl").innerHTML = '<thead><tr><th>Pays</th><th class="r">10 ans</th><th class="r" title="Rendement du pays − rendement allemand">Écart vs Bund</th><th class="r">1 j</th><th class="r">5 j</th><th class="r">20 j</th><th class="r" title="Rang de l\'écart actuel sur un an (0 = plus bas, 100 = plus haut)">Rang 1 an</th><th class="r" title="Rang par rapport aux moyennes mensuelles officielles de la BCE depuis 2005">Rang depuis 2005</th><th class="r">Record (mois)</th></tr></thead><tbody>' +
      E.cc.map(function (r) {
        var ch = function (v) { return typeof v === "number" ? '<span class="' + (v > 0 ? "down" : v < 0 ? "up" : "") + '">' + bp(v, 1) + "</span>" : "–"; };
        return '<tr data-det="ez:' + r.cc + '"><td><b>' + esc(r.name) + '</b> <span class="more">›</span>' + (r.src && r.src !== "CNBC" ? ' <span class="pill">' + esc(r.src) + "</span>" : "") + '</td><td class="r num">' + (typeof r.y === "number" ? fmt(r.y, 2) + " %" : "–") + '</td><td class="r num"><b>' + bp(r.bp) + '</b></td><td class="r num">' + ch(r.d1) + '</td><td class="r num">' + ch(r.d5) + '</td><td class="r num">' + ch(r.d20) + '</td><td class="r num">' + rk(r.p1y) + '</td><td class="r num">' + rk(r.plong) + '</td><td class="r num">' + (r.maxlong ? bp(r.maxlong[1]) + " <small>" + esc(mLab(r.maxlong[0])) + "</small>" : "–") + "</td></tr>";
      }).join("") + "</tbody>";
    drawEz();
    /* SovCISS */
    var sv = F.sov, ci = F.ciss, cc = F.cc || {};
    if (sv) {
      var order = Object.keys(cc).sort(function (a, b) { return (cc[b].p || 0) - (cc[a].p || 0); });
      $("ezSov").innerHTML = '<div class="tiles"><div class="tile" data-det="sov:U2"><small>SovCISS zone euro <span class="more">›</span></small><b>' + fmt(sv.v, 3) + '</b><span class="dl">rang ' + rk(sv.p) + " depuis " + (sv.since || "2008").slice(0, 4) + '</span><span class="asof">au ' + shortD(sv.d) + " " + badge(fresh(sv.d, "daily")) + "</span></div>" +
        (ci ? '<div class="tile" data-det="sov:CISS"><small>Stress systémique CISS <span class="more">›</span></small><b>' + fmt(ci.v, 3) + '</b><span class="dl">rang ' + rk(ci.p) + '</span><span class="asof">au ' + shortD(ci.d) + "</span></div>" : "") +
        order.slice(0, 6).map(function (k) { var x = cc[k]; return '<div class="tile" data-det="sov:' + k + '"><small>' + esc(EZFR[k] || k) + ' <span class="more">›</span></small><b class="' + ((x.p || 0) >= 90 ? "down" : (x.p || 0) >= 75 ? "amb" : "") + '">' + fmt(x.v, 3) + '</b><span class="dl">rang ' + rk(x.p) + '</span><span class="asof">au ' + shortD(x.d) + "</span></div>"; }).join("") + "</div>" +
        '<p class="hint pad">Indice de stress souverain de la BCE (0 = aucun stress, 1 = stress maximal) : il combine rendements, écarts, volatilité et liquidité des obligations d\'État. Le rang compare la valeur actuelle à tout l\'historique depuis 2008 (crise de la dette 2011-2012 comprise). Rang ≥ 90 = stress rare.</p>';
    } else $("ezSov").innerHTML = '<p class="note pad">Indice SovCISS indisponible au dernier passage du robot.</p>';
    /* TARGET */
    var T = F.tgb;
    if (T) {
      var ks = ["DE", "IT", "ES", "FR", "GR", "PT", "NL", "BE"].filter(function (k) { return T[k]; });
      $("ezTgb").innerHTML = '<thead><tr><th>Banque centrale</th><th class="r">Solde (Md€)</th><th class="r">3 mois</th><th class="r">12 mois</th><th class="r">Au</th></tr></thead><tbody>' + ks.map(function (k) {
        var x = T[k], d = function (v) { return typeof v === "number" ? (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(Math.round(v)).toLocaleString("fr-FR") : "–"; };
        return '<tr data-det="tgb:' + k + '"><td><b>' + esc(EZFR[k] || k) + '</b> <span class="more">›</span></td><td class="r num ' + (x.v >= 0 ? "up" : "down") + '">' + d(x.v) + '</td><td class="r num">' + d(x.d3) + '</td><td class="r num">' + d(x.d12) + '</td><td class="r">' + esc(mLab(x.d)) + "</td></tr>";
      }).join("") + '</tbody><caption class="cap">Solde positif = la banque centrale du pays prête au reste de l\'Eurosystème (l\'argent afflue, ex. Allemagne) ; solde qui plonge = les capitaux quittent le pays. En 2011-2012, la chute des soldes italien et espagnol a signalé la fragmentation. Mensuel (BCE).</caption>';
    } else $("ezTgb").innerHTML = "";
  }
  function drawEz() {
    var E = ezData(); if (!E || !$("ezChart")) return;
    var rows = E.cc.filter(function (r) { return EZC[r.cc] && (ezView === "1y" ? r.hist : r.long); });
    var ax = []; rows.forEach(function (r) { (ezView === "1y" ? r.hist : r.long).forEach(function (p) { if (ax.indexOf(p[0]) < 0) ax.push(p[0]); }); }); ax.sort();
    var ser = rows.filter(function (r) { return !ezHide[r.cc]; }).map(function (r) { var m = {}; (ezView === "1y" ? r.hist : r.long).forEach(function (p) { m[p[0]] = p[1]; }); return { pts: ax.map(function (d, i) { return [i, m[d] === undefined ? null : m[d]]; }), c: EZC[r.cc], w: 1.6 }; });
    var n = ax.length, xl = ax.map(function (d, i) { return i === 0 || i === n - 1 || i === Math.floor(n / 2) ? (ezView === "1y" ? shortD(d) : d.slice(0, 4)) : ""; });
    lineChart($("ezChart"), 640, 220, ser, { n: n, xl: xl, lab: ax.map(function (d) { return ezView === "1y" ? longD(d) : mLab(d); }), zero: true });
    var EZCOL = ["#f2b01e", "#4da3ff", "#3fbf86", "#e5586c", "#c77dff", "#ff8a5c", "#9aa4b2", "#f6f1e6"];
    svgUp($("ezChart"), rows.filter(function (r) { return !ezHide[r.cc]; }).map(function (r, k) { return { main: k === 0, label: EZFR[r.cc] || r.cc, color: EZC[r.cc] || EZCOL[k % EZCOL.length], width: 1.8, pts: (ezView === "1y" ? r.hist : r.long) }; }), { h: 260, dec: 2, unit: " pt", tags: true });
    $("ezLeg").innerHTML = rows.map(function (r) { return '<button type="button" class="' + (ezHide[r.cc] ? "off" : "") + '" data-c="' + r.cc + '"><i style="background:' + EZC[r.cc] + '"></i>' + esc(r.name) + " − Allemagne</button>"; }).join("") + '<span class="hint">en points de base ; touchez un pays pour le masquer</span>';
  }
  function initEz() {
    if (!$("ezTabs")) return;
    $("ezTabs").addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return; ezView = b.getAttribute("data-v"); [].forEach.call($("ezTabs").querySelectorAll("button"), function (x) { x.className = x === b ? "on" : ""; }); drawEz(); });
    $("ezLeg").addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return; var c = b.getAttribute("data-c"); ezHide[c] = !ezHide[c]; drawEz(); });
    if ($("defEu")) $("defEu").addEventListener("click", function (e) { var th = e.target.closest("th[data-s]"); if (!th) return; defSort = th.getAttribute("data-s"); renderDeficits(); });
  }
  var defSort = "b9";
  function renderDeficits() {
    if (!$("defEu")) return;
    var D = AUTO && AUTO.deficits; if (!D) { $("defTiles").innerHTML = '<p class="note pad">Pas encore de données : le robot les ajoute à son prochain passage.</p>'; $("defMeta").textContent = "robot : en attente"; return; }
    var bn = function (v, cur) { return typeof v === "number" ? Math.abs(v).toLocaleString("fr-FR", { maximumFractionDigits: 0 }) + " " + cur : "–"; };
    var t = "", U = D.us, K = D.uk, EA = null, EAk = null;
    if (D.eu) Object.keys(D.eu).forEach(function (g) { if (/^EA/.test(g) && (!EAk || g > EAk)) { EAk = g; EA = D.eu[g]; } });
    if (U) t += '<div class="tile" data-det="def:US"><small>États-Unis · ' + esc(mLab(U.d)) + ' <span class="more">›</span></small><b class="' + (U.m > 0 ? "down" : "up") + '">' + (U.m > 0 ? "déficit " : "excédent ") + bn(U.m, "Md$") + '</b><span class="dl">sur 12 mois : ' + (typeof U.r12 === "number" ? "déficit " + bn(U.r12, "Md$") : "–") + '</span><span class="asof">exercice ' + esc(U.fy) + " à date : " + bn(U.ytd, "Md$") + (typeof U.pytd === "number" ? " (" + (U.ytd > U.pytd ? "plus" : "moins") + " que l'an dernier : " + bn(U.pytd, "Md$") + ")" : "") + "</span></div>";
    if (K) t += '<div class="tile" data-det="def:GB"><small>Royaume-Uni · ' + esc(mLab(K.d)) + ' <span class="more">›</span></small><b class="' + (K.m > 0 ? "down" : "up") + '">' + (K.m > 0 ? "emprunt " : "excédent ") + bn(K.m, "Md£") + '</b><span class="dl">sur 12 mois : ' + bn(K.r12, "Md£") + '</span><span class="asof">exercice (avril →) : ' + bn(K.ytd, "Md£") + (typeof K.pytd === "number" ? " (an dernier : " + bn(K.pytd, "Md£") + ")" : "") + "</span></div>";
    if (EA) { var yrs = Object.keys(EA.b9 || {}).sort(), y = yrs[yrs.length - 1], q = D.euq && D.euq[EAk], qk = q ? Object.keys(q).sort().pop() : null;
      t += '<div class="tile" data-det="def:' + EAk + '"><small>Zone euro · ' + esc(y) + ' <span class="more">›</span></small><b class="' + (EA.b9[y] <= -3 ? "down" : EA.b9[y] < 0 ? "amb" : "up") + '">' + fmt(EA.b9[y], 1) + ' % du PIB</b><span class="dl">dette ' + (EA.gd && EA.gd[y] ? fmt(EA.gd[y], 1) + " %" : "–") + '</span><span class="asof">' + (qk ? "dernier trimestre (" + esc(qk.replace("-", " ")) + ") : " + fmt(q[qk], 1) + " %" : "") + "</span></div>"; }
    $("defTiles").innerHTML = t ? '<div class="tiles">' + t + "</div>" : "";
    var se = srcOf("es.edp"); $("defMeta").innerHTML = se && se.asof ? "Eurostat " + se.asof.slice(0, 4) + " · " + badge(se.ok ? "ok" : "old") : "robot";
    /* OCDE */
    var O = D.oecd;
    if (O && O.cc) {
      var Y = O.yr || new Date().getFullYear(), cols = [Y - 2, Y - 1, Y, Y + 1], NM = { US: "États-Unis", EA: "Zone euro", JP: "Japon", GB: "Royaume-Uni", CA: "Canada", AU: "Australie", NZ: "Nouvelle-Zélande", CH: "Suisse" };
      $("defOecd").innerHTML = '<thead><tr><th>Économie</th>' + cols.map(function (c) { return '<th class="r">Solde ' + c + (c >= Y ? " <small>prév.</small>" : c === Y - 1 ? " <small>est.</small>" : "") + "</th>"; }).join("") + '<th class="r">Dette ' + (Y - 1) + "</th><th>Lecture (" + Y + ")</th></tr></thead><tbody>" +
        ["US", "EA", "JP", "GB", "CA", "AU", "NZ", "CH"].filter(function (k) { return O.cc[k]; }).map(function (k) {
          var x = O.cc[k], b = x.bal || {}, dv = (x.debt || {})[String(Y - 1)], cur = b[String(Y)], prv = b[String(Y - 1)];
          var lec = typeof cur !== "number" ? "" : cur >= 0 ? "excédent" : cur > -3 ? "déficit modéré" : "<b class=\"down\">déficit élevé (> 3 %)</b>";
          if (typeof cur === "number" && typeof prv === "number") lec += cur < prv - 0.3 ? " · se creuse" : cur > prv + 0.3 ? " · se réduit" : " · stable";
          return "<tr><td><b>" + NM[k] + "</b></td>" + cols.map(function (c) { var v = b[String(c)]; return '<td class="r num ' + (typeof v !== "number" ? "" : v <= -3 ? "down" : v < 0 ? "amb" : "up") + '">' + (typeof v === "number" ? fmt(v, 1) + " %" : "–") + "</td>"; }).join("") + '<td class="r num">' + (typeof dv === "number" ? fmt(dv, 0) + " %" : "–") + "</td><td>" + lec + "</td></tr>";
        }).join("") + '</tbody><caption class="cap">' + esc(O.ed || "OCDE, Perspectives économiques") + " · solde en % du PIB (négatif = déficit) ; dette brute des administrations en % du PIB (définition OCDE, différente de la dette « Maastricht »).</caption>";
    } else $("defOecd").innerHTML = '<tbody><tr><td>OCDE indisponible au dernier passage du robot.</td></tr></tbody>';
    /* Zone euro */
    var A = D.eu;
    if (A) {
      var keys = Object.keys(A).filter(function (g) { return g !== "EU27_2020" && !/^EA/.test(g); }), y0 = null;
      keys.forEach(function (g) { Object.keys(A[g].b9 || {}).forEach(function (yy) { if (!y0 || yy > y0) y0 = yy; }); });
      var yP = String(+y0 - 1), Qk = D.euq || {};
      keys.sort(function (a, b) { var va = defSort === "gd" ? -((A[a].gd || {})[y0] || 0) : ((A[a].b9 || {})[y0] || 0), vb = defSort === "gd" ? -((A[b].gd || {})[y0] || 0) : ((A[b].b9 || {})[y0] || 0); return va - vb; });
      if (EAk) keys.unshift(EAk);
      $("defSortLab").textContent = "· triés par " + (defSort === "gd" ? "dette" : "déficit") + " (touchez l'en-tête pour changer)";
      $("defEu").innerHTML = '<thead><tr><th>Pays</th><th class="r" data-s="b9" style="cursor:pointer">Solde ' + y0 + ' ▾</th><th class="r">Solde ' + yP + '</th><th class="r">Dernier trim.</th><th class="r" data-s="gd" style="cursor:pointer">Dette ' + y0 + " ▾</th><th>Règles UE</th></tr></thead><tbody>" + keys.map(function (g) {
        var x = A[g], b = (x.b9 || {})[y0], bp_ = (x.b9 || {})[yP], d = (x.gd || {})[y0], qq = Qk[g], qk = qq ? Object.keys(qq).sort().pop() : null;
        var fl = []; if (typeof b === "number" && b < -3) fl.push('<span class="pill bad">déficit > 3 %</span>'); if (typeof d === "number" && d > 60) fl.push('<span class="pill warn">dette > 60 %</span>'); if (!fl.length) fl.push('<span class="pill okp">dans les règles</span>');
        var nm = /^EA/.test(g) ? "Zone euro (" + g + ")" : (x.name || g).replace("Euro area", "Zone euro");
        return '<tr data-det="def:' + g + '"' + (/^EA/.test(g) ? ' class="hl"' : "") + "><td><b>" + esc(EZFR[g] || nm) + '</b> <span class="more">›</span></td><td class="r num ' + (typeof b !== "number" ? "" : b <= -3 ? "down" : b < 0 ? "amb" : "up") + '">' + (typeof b === "number" ? fmt(b, 1) + " %" : "–") + '</td><td class="r num">' + (typeof bp_ === "number" ? fmt(bp_, 1) + " %" : "–") + '</td><td class="r num">' + (qk && typeof qq[qk] === "number" ? fmt(qq[qk], 1) + " % <small>" + esc(qk.replace("-", " ")) + "</small>" : "–") + '</td><td class="r num">' + (typeof d === "number" ? fmt(d, 1) + " %" : "–") + "</td><td>" + fl.join(" ") + "</td></tr>";
      }).join("") + '</tbody><caption class="cap">Eurostat (notification de déficit excessif), données annuelles ; dernier trimestre corrigé des variations saisonnières quand disponible. ' + keys.filter(function (g) { var b = (A[g].b9 || {})[y0]; return !/^EA/.test(g) && typeof b === "number" && b < -3; }).length + " pays de la zone euro au-delà de 3 % de déficit en " + y0 + ".</caption>";
    }
  }
  function renderMove() {
    var M = AUTO && AUTO.move, el = $("moveTile"); if (!el) return;
    if (!M || typeof M.v !== "number") { el.innerHTML = '<small>MOVE (volatilité obligataire)</small><b>–</b><span class="asof">indisponible</span>'; return; }
    var h = M.hist ? M.hist.slice(-40).map(function (p) { return { v: p[1] }; }) : null;
    el.innerHTML = '<small>MOVE (vol. obligataire) <span class="more">›</span></small><b class="' + (M.v >= 130 ? "down" : M.v >= 100 ? "amb" : "") + '">' + fmt(M.v, 1) + "</b>" + (typeof M.d1 === "number" ? '<span class="dl ' + (M.d1 > 0 ? "down" : "up") + '">' + (M.d1 >= 0 ? "+" : "−") + fmt(Math.abs(M.d1), 1) + "</span>" : "") + (h && h.length > 3 ? spark(h) : "") + '<span class="asof">au ' + shortD(M.d) + (M.stale ? " " + badge("old") : "") + " · rang 1 an " + rk(M.p1y) + "</span>";
  }
  function moveLine() {
    var M = AUTO && AUTO.move; if (!M || typeof M.v !== "number") return "";
    return "MOVE à " + fmt(M.v, 0) + " : " + (M.v < 80 ? "obligations américaines calmes." : M.v < 100 ? "volatilité obligataire normale." : M.v < 130 ? "<b>obligations agitées</b> : taux plus imprévisibles, l'or et le dollar bougent davantage." : "<b>stress obligataire élevé</b> (niveau de crise) : prudence sur les tailles de position.");
  }
  function detEz(key) {
    var k = key.split(":"), type = k[0], id = k[1], F = (AUTO && AUTO.frag) || {};
    if (type === "ez") {
      var r = ezBy(id); if (!r) return;
      return openDetail({ t: "Écart " + r.name + " − Allemagne (10 ans)", val: bp(r.bp), sub: (typeof r.y === "number" ? r.name + " " + fmt(r.y, 2) + " % · Bund " + fmt(AUTO.ezspread.de.y, 2) + " % · " : "") + (r.t ? "au " + shortD(String(r.t).slice(0, 10)) + " · " : "") + esc(r.src || ""),
        chart: r.long && r.long.length ? r.long : r.hist, zero: true,
        now: [typeof r.d20 === "number" ? "Sur 20 séances, l'écart a " + (r.d20 > 0 ? "augmenté" : "baissé") + " de " + bp(Math.abs(r.d20)) + "." : "", typeof r.p1y === "number" ? "Rang sur un an : " + r.p1y + "/100 (plus bas " + bp(r.lo1y) + ", plus haut " + bp(r.hi1y) + ")." : "", typeof r.plong === "number" ? "Rang depuis " + (r.since || "2005").slice(0, 4) + " (moyennes mensuelles BCE) : " + r.plong + "/100 ; record " + bp(r.maxlong[1]) + " en " + mLab(r.maxlong[0]) + "." : "", r.irs ? "Dernière moyenne mensuelle officielle (BCE, " + mLab(r.irs[0]) + ") : " + bp(r.irs[1]) + "." : ""].filter(Boolean).join(" "),
        what: "La prime que les investisseurs exigent pour prêter 10 ans à " + r.name + " plutôt qu'à l'Allemagne, jugée la plus sûre de la zone euro. 100 points de base = 1 point de pourcentage.",
        how: "Un écart qui monte vite = inquiétude sur les finances publiques ou la politique du pays (élections, budget, note de crédit). Si plusieurs écarts montent ensemble, on parle de fragmentation : souvent négatif pour l'euro (EUR/USD) et favorable aux valeurs refuges comme l'or. Un écart qui se resserre = confiance qui revient.",
        src: "https://data.ecb.europa.eu/data/datasets/IRS", srcTxt: "BCE (officiel, mensuel) ; rendements du jour : CNBC (secondaire, différé)" });
    }
    if (type === "frag") {
      var R = F.rule; if (!R) return;
      return openDetail({ t: "Fragmentation de la zone euro", val: esc(R.state), sub: R.score + " point(s) sur " + R.max + " · règle fixe du terminal",
        extra: '<h3>Critères</h3><div class="tbl"><table><tbody>' + R.crit.map(function (c) { return "<tr><td>" + esc(c.l) + '</td><td class="r num"><b>' + esc(c.v) + '</b></td><td class="r">' + (c.pts ? "+" + c.pts : "0") + " pt</td><td><small>" + esc(c.r) + "</small></td></tr>"; }).join("") + "</tbody></table></div>",
        what: "La fragmentation, c'est quand les pays de la zone euro empruntent à des conditions de plus en plus différentes : les écarts de taux s'écartent, le stress souverain monte, les capitaux fuient le Sud vers le Nord (soldes TARGET). La politique de la BCE ne se transmet alors plus de la même manière partout.",
        how: "0 à 2 points = calme ; 3 à 4 = tension ; 5 et plus = fragmentation. Ce n'est qu'une règle de lecture transparente : regardez chaque critère. En cas de fragmentation « désordonnée », la BCE peut acheter les obligations du pays touché avec son instrument TPI (créé en juillet 2022).",
        src: R.tpi, srcTxt: "BCE, communiqué de création du TPI" });
    }
    if (type === "sov") {
      var x = id === "U2" ? F.sov : id === "CISS" ? F.ciss : (F.cc || {})[id]; if (!x) return;
      return openDetail({ t: id === "U2" ? "Stress souverain zone euro (SovCISS)" : id === "CISS" ? "Stress systémique zone euro (CISS)" : "Stress souverain : " + (EZFR[id] || id), val: fmt(x.v, 3), sub: "rang " + rk(x.p) + " depuis 2008 · au " + shortD(x.d),
        chart: x.hist, now: (typeof x.d20 === "number" ? "Variation sur 20 séances : " + (x.d20 >= 0 ? "+" : "−") + fmt(Math.abs(x.d20), 3) + ". " : "") + (x.max ? "Record : " + fmt(x.max[1], 3) + " le " + longD(x.max[0]) + "." : ""),
        what: id === "CISS" ? "Indice de stress de tout le système financier de la zone euro (actions, obligations, monnaie, change, banques), calculé chaque jour par la BCE." : "Indice de la BCE qui mesure le stress sur les obligations d'État : niveaux de rendement, écarts, volatilité, liquidité, à 2, 5 et 10 ans.",
        how: "Entre 0 et 1 : plus c'est haut, plus il y a de stress. Comparez au rang : au-dessus de 90/100, le stress n'a été dépassé que dans les grandes crises (2011-2012, 2020, 2022).", src: "https://data.ecb.europa.eu/data/datasets/CISS", srcTxt: "BCE, quotidien" });
    }
    if (type === "tgb") {
      var tg = (F.tgb || {})[id]; if (!tg) return;
      return openDetail({ t: "Solde TARGET : " + (EZFR[id] || id), val: Math.round(tg.v).toLocaleString("fr-FR") + " Md€", sub: "fin " + mLab(tg.d) + " · BCE, mensuel", chart: tg.hist, zero: true,
        what: "Créance (+) ou dette (−) de la banque centrale nationale envers le reste de l'Eurosystème, née des paiements entre pays.", how: "Quand les capitaux fuient un pays (Italie, Espagne) vers un pays sûr (Allemagne), le solde du premier baisse et celui du second monte : signe de fragmentation financière.", src: "https://data.ecb.europa.eu/data/datasets/TGB", srcTxt: "BCE" });
    }
    if (type === "def") {
      var D = AUTO.deficits || {};
      if (id === "US" && D.us) { var U = D.us; return openDetail({ t: "Déficit fédéral américain", val: (U.m > 0 ? "déficit " : "excédent ") + Math.abs(U.m).toLocaleString("fr-FR") + " Md$", sub: "mois de " + mLab(U.d) + " · Trésor américain (Monthly Treasury Statement)", chart: (U.months || []).map(function (m) { return [MOFR[m[0]] || m[0], m[1]]; }), zero: true,
        now: "Exercice " + U.fy + " à date (octobre → " + mLab(U.d) + ") : recettes " + Math.round(U.rcpt).toLocaleString("fr-FR") + " Md$, dépenses " + Math.round(U.outl).toLocaleString("fr-FR") + " Md$, déficit " + Math.round(U.ytd).toLocaleString("fr-FR") + " Md$" + (typeof U.pytd === "number" ? " contre " + Math.round(U.pytd).toLocaleString("fr-FR") + " Md$ un an plus tôt." : ".") + (typeof U.r12 === "number" ? " Sur 12 mois glissants : " + Math.round(U.r12).toLocaleString("fr-FR") + " Md$." : ""),
        what: "Écart entre les dépenses et les recettes de l'État fédéral, publié chaque mois vers le 8e jour ouvré. Le graphique montre le déficit de chaque mois de l'exercice (octobre → septembre ; négatif = excédent du mois).", how: "Un déficit qui grossit oblige le Trésor à émettre plus d'obligations : pression à la hausse sur les taux longs américains, parfois favorable à l'or (inquiétude sur la dette).", src: "https://fiscaldata.treasury.gov/datasets/monthly-treasury-statement/", srcTxt: "Trésor US (officiel)" }); }
      if (id === "GB" && D.uk) { var K = D.uk; return openDetail({ t: "Emprunt net du secteur public britannique", val: Math.abs(K.m).toLocaleString("fr-FR") + " Md£", sub: "mois de " + mLab(K.d) + " · ONS", now: "Exercice en cours (depuis avril) : " + K.ytd.toLocaleString("fr-FR") + " Md£" + (typeof K.pytd === "number" ? " contre " + K.pytd.toLocaleString("fr-FR") + " Md£ un an plus tôt." : ".") + " Sur 12 mois : " + K.r12.toLocaleString("fr-FR") + " Md£.", what: "Ce que l'État britannique a dû emprunter (hors banques publiques) : c'est le déficit au sens britannique.", how: "Un dérapage par rapport aux prévisions de l'OBR inquiète le marché des Gilts et peut peser sur la livre (souvenir de l'automne 2022).", src: "https://www.ons.gov.uk/economy/governmentpublicsectorandtaxes/publicsectorfinance", srcTxt: "ONS (officiel)" }); }
      var x2 = (D.eu || {})[id]; if (!x2) return;
      var yrs = Object.keys(x2.b9 || {}).sort();
      return openDetail({ t: "Finances publiques : " + (EZFR[id] || x2.name || id), val: fmt(x2.b9[yrs[yrs.length - 1]], 1) + " % du PIB", sub: "solde public " + yrs[yrs.length - 1] + " · Eurostat",
        now: yrs.map(function (y) { return y + " : solde " + fmt(x2.b9[y], 1) + " %" + (x2.gd && typeof x2.gd[y] === "number" ? ", dette " + fmt(x2.gd[y], 1) + " %" : ""); }).join(" · "),
        what: "Solde (négatif = déficit) et dette des administrations publiques, au sens des règles européennes.", how: "Au-delà de 3 % de déficit ou 60 % de dette, la Commission peut ouvrir une procédure pour déficit excessif. Un déficit qui dérape fait souvent monter l'écart de taux du pays avec l'Allemagne.", src: "https://ec.europa.eu/eurostat/databrowser/view/gov_10dd_edpt1/default/table", srcTxt: "Eurostat (officiel)" });
    }
    if (type === "move") {
      var M = AUTO.move; if (!M) return;
      return openDetail({ t: "Indice MOVE (volatilité des obligations US)", val: fmt(M.v, 1), sub: "au " + shortD(M.d) + " · " + esc(M.src) + (M.stale ? " · ancienne valeur" : ""), chart: M.hist,
        now: moveLine() + (typeof M.d5 === "number" ? " Sur 5 séances : " + (M.d5 >= 0 ? "+" : "−") + fmt(Math.abs(M.d5), 1) + "." : "") + (typeof M.p1y === "number" ? " Rang sur un an : " + M.p1y + "/100 (plus bas " + fmt(M.lo1y, 0) + ", plus haut " + fmt(M.hi1y, 0) + ")." : "") + (M.ratio_vix ? " Rapport MOVE/VIX : " + fmt(M.ratio_vix, 1) + "." : ""),
        what: "Le « VIX des obligations » : volatilité attendue des Treasuries américains sur un mois, tirée des options (indice ICE BofA). Moyenne historique autour de 100.", how: "Sous 80 : calme. 100 à 130 : agitation. Au-dessus de 130-150 : stress (2008, mars 2020, mars 2023 avec SVB). Un MOVE élevé rend les taux réels et le dollar plus nerveux, donc l'or aussi.", src: "https://finance.yahoo.com/quote/%5EMOVE/", srcTxt: "valeur relevée par le robot (source non officielle) ; l'indice appartient à ICE" });
    }
  }
  function renderMtEz() {
    var el = $("mtEz"); if (!el) return;
    var R = fragState(), fr = ezBy("FR"), it = ezBy("IT"), M = AUTO && AUTO.move, D = AUTO && AUTO.deficits, l = [];
    if (!R && !fr && !M) { el.innerHTML = ""; return; }
    if (R) l.push('Zone euro : <b class="' + stCls(R.state) + '">' + esc(R.state) + "</b> (" + R.score + "/" + R.max + ")");
    if (fr) l.push("France − Allemagne " + bp(fr.bp) + (typeof fr.d1 === "number" ? " (" + bp(fr.d1, 1) + " sur 1 j)" : ""));
    if (it) l.push("Italie − Allemagne " + bp(it.bp) + (typeof it.d1 === "number" ? " (" + bp(it.d1, 1) + ")" : ""));
    if (M && typeof M.v === "number") l.push("MOVE " + fmt(M.v, 0));
    if (D && D.us && typeof D.us.r12 === "number") l.push("déficit US 12 mois " + Math.round(D.us.r12).toLocaleString("fr-FR") + " Md$");
    el.innerHTML = '<h3>Obligations et finances publiques</h3><div class="m">' + l.join(" · ") + ' · <a href="#/taux">ouvrir</a></div>' + (R && R.state !== "Calme" ? '<div class="galert">⚠ Zone euro en ' + esc(R.state.toLowerCase()) + " : surveillez EUR/USD et l'or.</div>" : "");
  }
  /* ===== Couche « direct » : cotations CNBC lues par le navigateur toutes les 60 s (CORS ouvert, vérifié le 31 oct. 2026) ===== */
  var LIVE = { q: {}, at: 0, err: "" };
  var LIVE_SYM = [
    ["XAU=", "Or", 2, "$"], ["@GC.1", "Or COMEX", 1, "$"], ["@SI.1", "Argent", 2, "$"], [".DXY", "DXY", 2, ""], ["EUR=", "EUR/USD", 4, ""], ["JPY=", "USD/JPY", 2, ""], ["GBP=", "GBP/USD", 4, ""],
    ["CHF=", "USD/CHF", 4, ""], ["AUD=", "AUD/USD", 4, ""], ["CAD=", "USD/CAD", 4, ""], ["NZD=", "NZD/USD", 4, ""],
    ["US2Y", "US 2 ans", 3, "%"], ["US5Y", "US 5 ans", 3, "%"], ["US10Y", "US 10 ans", 3, "%"], ["US30Y", "US 30 ans", 3, "%"], ["DE10Y-DE", "Bund 10 ans", 3, "%"], ["DE2Y-DE", "Schatz 2 ans", 3, "%"],
    ["FR10Y-FR", "OAT 10 ans", 3, "%"], ["IT10Y-IT", "BTP 10 ans", 3, "%"], ["ES10Y-ES", "Bonos 10 ans", 3, "%"], ["GB10Y-GB", "Gilt 10 ans", 3, "%"],
    [".VIX", "VIX", 2, ""], [".MOVE", "MOVE", 1, ""], [".GVZ", "GVZ (vol. or)", 2, ""], ["@LCO.1", "Brent", 2, "$"], ["@CL.1", "WTI", 2, "$"], ["@NG.1", "Gaz US", 3, "$"],
    [".SPX", "S&P 500", 0, ""], ["@SP.1", "S&P fut.", 0, ""], [".NDX", "Nasdaq 100", 0, ""], ["@ND.1", "Nasdaq fut.", 0, ""], ["BTC.CM=", "Bitcoin", 0, "$"], ["AUDJPY=", "AUD/JPY", 3, ""],
    [".GDAXI", "DAX", 0, ""], [".FTSE", "FTSE 100", 0, ""], [".N225", "Nikkei 225", 0, ""], [".SSMI", "SMI", 0, ""], [".AXJO", "ASX 200", 0, ""], [".GSPTSE", "TSX", 0, ""], [".NZ50", "NZX 50", 0, ""],
    ["JP10Y-JP", "Japon 10 ans", 3, "%"], ["CH10Y-CH", "Suisse 10 ans", 3, "%"], ["AU10Y-AU", "Australie 10 ans", 3, "%"], ["CA10Y-CA", "Canada 10 ans", 3, "%"], ["NZ10Y-NZ", "N.-Zélande 10 ans", 3, "%"]
  ];
  var LIVE_BAR = ["|métaux", "XAU=", "@SI.1", "|dollar", ".DXY", "EUR=", "JPY=", "|taux", "US2Y", "US10Y", "~FRDE", "|risque", ".VIX", ".MOVE", "|énergie", "@LCO.1", "|indices", "@SP.1", "@ND.1"];
  function liveNum(s) { if (s === undefined || s === null || s === "UNCH") return s === "UNCH" ? 0 : null; var v = parseFloat(String(s).replace(/[%,\s]/g, "")); return isNaN(v) ? null : v; }
  function liveTime(s) { if (!s) return null; var t = String(s).replace(/([+-]\d{2})(\d{2})$/, "$1:$2"); var d = Date.parse(/^\d{4}-\d{2}-\d{2}$/.test(t) ? t + "T21:00:00Z" : t); return isNaN(d) ? null : d; }
  var LIVE_RELAY = "https://macro-agent.philippembulu1.workers.dev/q";
  function pollLive() {
    if (document.hidden) return;
    var syms = LIVE_SYM.map(function (x) { return x[0]; }), chunks = [];
    var ctl0 = typeof AbortController === "function" ? new AbortController() : null, tm0 = setTimeout(function () { if (ctl0) ctl0.abort(); }, 12000);
    fetch(LIVE_RELAY + "?s=" + syms.map(encodeURIComponent).join(","), ctl0 ? { signal: ctl0.signal, cache: "no-store" } : { cache: "no-store" }).then(function (r) { clearTimeout(tm0); if (!r.ok) throw new Error("relais http " + r.status); return r.json(); }).then(function (j) {
      var n = 0; Object.keys(j.q || {}).forEach(function (k) { var q = j.q[k]; if (typeof q.v !== "number") return; var prev = LIVE.q[k];
        LIVE.q[k] = { v: q.v, c: q.p !== null ? q.v - q.p : null, p: q.p, t: q.t, st: "", name: q.n, dl: q.dl, src: q.s || "Yahoo" }; if (k === "XAU=") { LIVE.q[k].spot = q.y === "XAU="; LIVE.q[k].name = q.y === "XAU=" ? "Or au comptant (XAU/USD)" : "Or (contrat COMEX)"; } n++; });
      /* 28 déc. 2026 : le contrat Yahoo du 2 ans reste parfois figé plusieurs jours ; la clôture officielle (FRED) est alors plus récente */
      var y2 = LIVE.q.US2Y, f2 = typeof fred === "function" && AUTO && fred("DGS2"), h2 = f2 && f2.hist, z2 = h2 && h2.length > 1 ? h2[h2.length - 1] : null;
      if (z2 && (!y2 || !y2.t || new Date(y2.t).toISOString().slice(0, 10) < z2[0])) { var w2 = h2[h2.length - 2][1]; LIVE.q.US2Y = { v: z2[1], c: z2[1] - w2, p: w2, t: Date.parse(z2[0] + "T21:00:00Z"), st: "", name: "US 2 ans (clôture officielle)", src: "FRED" }; }
      if (!n) throw new Error("aucune cotation");
      LIVE.at = Date.now(); LIVE.err = ""; LIVE.src = "Yahoo Finance" + (LIVE.q["XAU="] && LIVE.q["XAU="].spot ? " (or au comptant : CNBC)" : "") + " via le relais du terminal"; renderTape();
      renderLive(); renderDashBlock("wlive"); renderDashBlock("recap"); renderDashBlock("ta"); if (curBr === "drivers" && (DX.tab === "actifs" || DX.tab === "devises") && !($("drawer") && $("drawer").classList.contains("on"))) dxRender(); MINI_BOXES.forEach(function (b) { if (b.offsetParent) drawMini(b); });
    }).catch(function () { clearTimeout(tm0); pollLiveCnbc(syms, chunks); });
  }
  function pollLiveCnbc(syms, chunks) {
    for (var i = 0; i < syms.length; i += 12) chunks.push(syms.slice(i, i + 12));
    Promise.all(chunks.map(function (ch) {
      var u = "https://quote.cnbc.com/quote-html-webservice/restQuote/symbolType/symbol?symbols=" + ch.map(encodeURIComponent).join("%7C") + "&requestMethod=itv&noform=1&partnerId=2&fund=1&exthrs=1&output=json";
      var ctl = typeof AbortController === "function" ? new AbortController() : null, tm = setTimeout(function () { if (ctl) ctl.abort(); }, 9000);
      return fetch(u, ctl ? { signal: ctl.signal, cache: "no-store" } : { cache: "no-store" }).then(function (r) { clearTimeout(tm); if (!r.ok) throw new Error("http " + r.status); return r.json(); });
    })).then(function (all) {
      var n = 0;
      all.forEach(function (j) { ((j.FormattedQuoteResult || {}).FormattedQuote || []).forEach(function (q) {
        var v = liveNum(q.last); if (v === null || q.code) return;
        var p = liveNum(q.previous_day_closing), c = liveNum(q.change);
        LIVE.q[q.symbol] = { v: v, c: c, p: p !== null ? p : (c !== null ? v - c : null), t: liveTime(q.last_time), st: q.curmktstatus, name: q.name, spot: q.symbol === "XAU=" };
        n++;
      }); });
      if (!n) throw new Error("aucune cotation");
      LIVE.at = Date.now(); LIVE.err = "";
      renderLive(); renderDashBlock("wlive"); renderDashBlock("recap"); renderDashBlock("ta"); if (curBr === "drivers" && (DX.tab === "actifs" || DX.tab === "devises") && !($("drawer") && $("drawer").classList.contains("on"))) dxRender(); MINI_BOXES.forEach(function (b) { if (b.offsetParent) drawMini(b); });
    }).catch(function (e) { LIVE.err = String(e && e.message || e); renderLive(); });
  }
  function fxWeekend() { var d = new Date(), w = d.getUTCDay(), h = d.getUTCHours(); return w === 6 || (w === 0 && h < 21) || (w === 5 && h >= 21); }
  function liveOpen() { return !fxWeekend() && ["EUR=", "US10Y", "XAU=", "@GC.1", "@ND.1"].some(function (k) { return liveFresh(LIVE.q[k]); }); }
  function liveDef(s) { return LIVE_SYM.filter(function (x) { return x[0] === s; })[0]; }
  function liveFresh(q) { if (!q || !q.t || fxWeekend()) return false; var a = Date.now() - q.t; return a > -3 * 60 * 1000 && a < 20 * 60 * 1000; }
  function ago(ms) { var s = Math.round(ms / 1000); return s < 60 ? s + " s" : s < 3600 ? Math.round(s / 60) + " min" : s < 86400 ? Math.round(s / 3600) + " h" : Math.round(s / 86400) + " j"; }
  function liveSpread(c) { var a = LIVE.q[c + "10Y-" + c], b = LIVE.q["DE10Y-DE"]; if (!a || !b) return null; return { v: (a.v - b.v) * 100, c: a.p !== null && b.p !== null ? (a.v - b.v - (a.p - b.p)) * 100 : null, t: Math.min(a.t || 0, b.t || 0) }; }
