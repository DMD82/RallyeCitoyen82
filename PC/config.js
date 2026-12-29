// ============================================================
// CONFIGURATION CENTRALE — dmd82.fr
// Rallye Citoyen
//
// ⚠️ C'est le SEUL fichier à modifier quand l'URL change.
//    Après chaque nouveau déploiement Apps Script, mettez
//    à jour la valeur ci-dessous et commitez sur GitHub.
// ============================================================

const API_URL = 'https://script.google.com/macros/s/AKfycbyk1-u08btv-L4K8VgRb8xONPGwtFTJNDdeKsYwlgtKSUvidTCcbGhl2x5YhgcSvYYr/exec';

const API_NOTATION_URL = 'https://script.google.com/macros/s/AKfycbzqY4hHG2AGScTpInHjwmOk1XV2IbE1r4wcRuoHGE2Ub5usG5EddQwdVp6jcXReYVakQw/exec';

// Aucun mot de passe ici : ce fichier est public.
// Ils sont dans Apps Script (Paramètres du projet > Propriétés du script).

// ── Année affichée ──────────────────────────────────────────
// L'année, la date, le thème et le logo viennent d'Organisation, page « Changer d'année ».
// Tant que rien n'y est réglé, les pages gardent ce qui est écrit dedans.
(function () {
  const CLE = 'rc_edition';
  function afficher(e) {
    if (!e || !/^\d{4}$/.test(e.annee || '')) return;
    const remplacer = t => t.replace(/Rallye Citoyen 20\d\d/g, 'Rallye Citoyen ' + e.annee);
    document.title = remplacer(document.title);
    document.querySelectorAll('.gn-brand-title, .header-title, .site-title').forEach(x => { x.textContent = remplacer(x.textContent); });
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(e.date_evenement || '');
    document.querySelectorAll('.gn-date, .meta-pill.date').forEach(x => {
      x.textContent = m ? new Date(m[1], m[2] - 1, m[3]).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : e.annee;
    });
    const theme = String(e.theme || '').replace(/\s+,/g, ',').trim();
    if (theme) document.querySelectorAll('.theme-main').forEach(x => { x.textContent = theme; });
    if (/^https:\/\//.test(e.logo_url || '')) document.querySelectorAll('img[src*="LogoRC"]').forEach(i => { i.onerror = null; i.src = e.logo_url; });
  }
  window.addEventListener('DOMContentLoaded', async function () {
    let garde = null;
    try { garde = JSON.parse(localStorage.getItem(CLE)); } catch (e) { /* stockage indisponible */ }
    setTimeout(() => afficher(garde), 0);
    try {
      const e = (await (await fetch(API_URL + '?action=edition')).json()).edition;
      if (!e) return;
      try { localStorage.setItem(CLE, JSON.stringify(e)); } catch (x) { /* stockage indisponible */ }
      afficher(e);
    } catch (x) { /* hors ligne : on garde ce qui est affiché */ }
  });
})();
