/* Contrôle du site dans un vrai navigateur (8 déc. 2026), lancé par .github/workflows/verif.yml.
   Le site est servi en local (fichiers du dépôt + données de la branche data). Pour chaque page, sur ordinateur et sur téléphone :
   - erreur de programme (JavaScript) ;
   - page plus large que l'écran (la page glisse sur le côté) ;
   - texte cassé visible (« undefined », « NaN », « [object ») ;
   - page vide.
   Code de sortie 1 s'il y a un problème. Les appels au relais (cours en direct) échouent en local : ils ne sont pas comptés. */
const { chromium } = require('playwright');
const fs = require('fs');
const BASE = process.env.SITE || 'http://localhost:8765/';
(async () => {
  const b = await chromium.launch(); const pb = [];
  let acc = null; try { const A = JSON.parse(fs.readFileSync('data/acces.json', 'utf8')); if (A.on && A.h) acc = A.h; } catch (e) { /* pas de verrou */ }
  const src = fs.readFileSync('src/app.js', 'utf8');
  const blk = src.slice(src.indexOf('  var BR = ['), src.indexOf('\n  ];', src.indexOf('  var BR = [')));
  const ids = [...blk.matchAll(/\{ id: "([\w-]+)"/g)].map(m => m[1]);
  for (const [name, vp] of [['ordinateur', { width: 1366, height: 900 }], ['téléphone', { width: 375, height: 812 }]]) {
    const ctx = await b.newContext({ viewport: vp, serviceWorkers: 'block' }); const p = await ctx.newPage(); let errs = [];
    if (acc) await p.addInitScript(h => { try { localStorage.setItem('mf-acces', h); } catch (e) { } }, acc);
    p.on('pageerror', e => errs.push(e.message.slice(0, 160)));
    await p.goto(BASE + '#/'); await p.waitForTimeout(7000);
    for (const id of ['', ...ids]) {
      errs = [];
      await p.evaluate(h => { location.hash = h; }, '#/' + id); await p.waitForTimeout(1800);
      const r = await p.evaluate(() => {
        const br = document.querySelector('.branch.on') || document.getElementById('hub');
        const t = br ? br.innerText : '';
        const bad = t.match(/\bundefined\b|\bNaN\b|\[object /);
        return { ow: document.documentElement.scrollWidth - window.innerWidth, len: t.trim().length, bad: bad ? t.slice(Math.max(0, bad.index - 50), bad.index + 30).replace(/\s+/g, ' ') : '' };
      });
      const lab = name + ' · ' + (id || 'tableau de bord');
      if (errs.length) pb.push(lab + ' : erreur de programme : ' + errs.join(' | '));
      if (r.ow > 2) pb.push(lab + ' : page plus large que l\'écran de ' + r.ow + ' px');
      if (r.bad) pb.push(lab + ' : texte cassé « ' + r.bad + ' »');
      if (r.len < 200) pb.push(lab + ' : page presque vide (' + r.len + ' caractères)');
      console.log(lab.padEnd(36), r.len + ' car.', r.ow > 2 ? 'débordement ' + r.ow : 'ok');
    }
    await ctx.close();
  }
  await b.close();
  if (pb.length) { console.log('\nPROBLÈMES :'); pb.forEach(x => console.log(' - ' + x)); fs.writeFileSync('verif-problemes.txt', pb.join('\n')); process.exit(1); }
  console.log('\nAucun problème sur ' + (ids.length + 1) + ' pages × 2 écrans.');
})().catch(e => { console.log('Contrôle impossible : ' + e.message); fs.writeFileSync('verif-problemes.txt', 'Contrôle impossible : ' + e.message); process.exit(1); });
