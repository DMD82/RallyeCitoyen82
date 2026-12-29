// Page des partenaires : choisir son atelier, noter, corriger, écrire à l'organisation.
// Une note saisie est d'abord gardée dans le téléphone, puis envoyée. Sans réseau, elle part dès le retour.
const $ = s => document.querySelector(s);
const E = v => String(v ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const heure = iso => { const d = new Date(iso); return isNaN(d) ? '' : d.getHours() + 'h' + String(d.getMinutes()).padStart(2, '0'); };
const minSec = s => Math.floor(s / 60) + ' min ' + String(s % 60).padStart(2, '0');
const RAISONS = ["Besoin qu'un membre passe à l'atelier", 'Il manque du matériel', 'Question sur les notes', "Une équipe n'a pas son livret", 'Problème technique'];
const PAGES = { noter: 'Noter', notes: 'Mes notes', messages: 'Messages' };

const ICONES = {"noter": "<svg class=\"i\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M13 21h8\" /> <path d=\"m15 5 4 4\" /> <path d=\"M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z\" /></svg>", "notes": "<svg class=\"i\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M13 5h8\" /> <path d=\"M13 12h8\" /> <path d=\"M13 19h8\" /> <path d=\"m3 17 2 2 4-4\" /> <path d=\"m3 7 2 2 4-4\" /></svg>", "messages": "<svg class=\"i\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z\" /></svg>"};

const garde = {
  lire(k, d) { try { return JSON.parse(localStorage.getItem('rc_nd_' + k)) ?? d; } catch (e) { return d; } },
  ecrire(k, v) { try { localStorage.setItem('rc_nd_' + k, JSON.stringify(v)); return true; } catch (e) { return false; } }
};
const S = { ateliers: [], reglages: { envoi: true, corrections: true }, page: 'noter', q: '', qe: '', f: vide(), equipes: [], notes: [], messages: [], demandes: [], err: '', info: '', reseau: true };
let moi = garde.lire('moi', null), file = garde.lire('file', []), chrono = null, envoiEnCours = false;
function vide() { return { equipe: '', v: [], c: null, r: '', id: '' }; }

async function api(action, o) {
  const r = await fetch(API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ action: 'part.' + action }, moi ? { atelier: moi.atelier, code: moi.code } : {}, o)) });
  return r.json();
}
function recevoir(r) { ['atelier', 'equipes', 'notes', 'messages', 'demandes', 'reglages'].forEach(k => { if (r[k]) S[k] = r[k]; }); garde.ecrire('cache', { atelier: S.atelier, equipes: S.equipes, notes: S.notes }); }
function dire(t) { const x = $('#toast'); x.textContent = t; x.hidden = false; clearTimeout(dire.t); dire.t = setTimeout(() => { x.hidden = true; }, 3500); }
const attente = () => file.filter(x => moi && x.atelier === moi.atelier);
const equipe = n => S.equipes.find(e => e.n === String(n)) || { n: String(n), nom: 'Équipe ' + n, etab: '' };
const lireNote = v => S.atelier.bareme.map((c, i) => (S.atelier.bareme.length > 1 ? c.nom + ' ' : '') + (c.max ? String(v[i]).replace('.', ',') + '/' + c.max : minSec(v[i]))).join(', ');
const nouvelId = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 12)).slice(0, 36);

// ---------- Envoi ----------
async function vider() {
  if (envoiEnCours || !moi || !file.length) return;
  envoiEnCours = true;
  try {
    for (const x of file.slice()) {
      if (x.atelier !== moi.atelier || x.refus) continue;
      const r = await api('noter', x);
      S.reseau = true;
      if (r.success) { recevoir(r); file = file.filter(y => y.id !== x.id); }
      else { x.refus = r.message || 'Refusée par le serveur.'; if (r.codeRequis) x.refus = r.message; }
      garde.ecrire('file', file);
    }
  } catch (e) { S.reseau = false; }
  envoiEnCours = false;
  peindre(true);
}
async function actualiser() {
  if (!moi || document.hidden) return;
  try {
    const r = await api('etat', {});
    S.reseau = true;
    if (r.success) recevoir(r); else if (r.codeRequis) { S.err = r.message; moi = null; garde.ecrire('moi', null); }
    if (file.some(x => !x.refus)) return vider();
  } catch (e) { S.reseau = false; }
  peindre(true);
}

// ---------- Pages ----------
const tete = () => `<div class="ate"><span class="num">${E(S.atelier.n)}</span><div><b>${E(S.atelier.nom)}</b><span>${S.atelier.bareme.map(c => c.max ? E(c.nom) + ' sur ' + c.max : 'Temps au chronomètre').join(', ')}, comportement sur 5</span></div><button class="lk" data-sortir>Changer</button></div>`;
function bandeaux() {
  const a = attente(), ko = a.filter(x => x.refus), ok = a.filter(x => !x.refus);
  return S.messages.filter(m => !m.lu && m.niveau !== 'urgent').map(m => `<div class="mb${m.niveau === 'important' ? ' imp' : ''}" role="status"><strong>Message de l'organisation, ${heure(m.heure)}</strong><p>${E(m.texte)}</p><button class="btn" data-lu="${E(m.id)}">J'ai lu</button></div>`).join('')
    + (!S.reglages.envoi ? `<div class="mb bl" role="status"><strong>L'envoi des notes est fermé</strong><p>${E(S.reglages.motif || "L'organisation l'a fermé.")}</p></div>` : '')
    + (S.atelier.ferme ? `<div class="mb bl" role="status"><strong>Votre atelier est fermé par l'organisation</strong><p>Aucune équipe ne doit plus venir. Une question ? Appelez le PC.</p></div>` : '')
    + (ok.length ? `<div class="mb att" role="status"><strong>${ok.length} note${ok.length > 1 ? 's' : ''} en attente du réseau</strong><p>Elles sont gardées dans ce téléphone et partiront toutes seules. Ne videz pas le navigateur.</p><button class="btn" data-renvoyer>Réessayer maintenant</button></div>` : '')
    + ko.map(x => `<div class="mb bl" role="alert"><strong>Équipe ${E(x.equipe)} : note non enregistrée</strong><p>${E(x.refus)} Vous aviez mis ${E(lireNote(x.valeurs))}, comportement ${x.comportement}/5.</p><div class="bts"><button class="btn" data-reessai="${E(x.id)}">Renvoyer</button><button class="btn red" data-oublier="${E(x.id)}">Retirer</button></div></div>`).join('')
    + (S.reseau ? '' : '<p class="tag wa">Pas de réseau. Vous pouvez continuer à noter.</p>');
}
function pageChoix() {
  const q = S.q.toLowerCase().trim(), L = S.ateliers.filter(a => !q || a.n === q || a.nom.toLowerCase().includes(q));
  if (S.choisi) {
    const a = S.choisi;
    return `<div class="card code"><h2>Code de l'atelier</h2><p><strong>${E(a.nom)}</strong>, atelier ${E(a.n)}</p><p>L'accueil vous a remis un code à 4 chiffres. Il est demandé une seule fois sur ce téléphone et protège vos notes.</p>
      <label class="lab" for="code">Code</label><input type="text" id="code" inputmode="numeric" maxlength="4" autocomplete="off">${S.err ? `<p class="err" role="alert">${E(S.err)}</p>` : ''}
      <div class="bts"><button class="btn main" data-entrer>Entrer</button><button class="btn" data-retour>Ce n'est pas mon atelier</button></div></div>`;
  }
  return `<div class="tit"><div><h1>Quel est votre atelier ?</h1><p>Le numéro est sur votre stand et dans votre dossier.</p></div></div>${S.err ? `<p class="err" role="alert">${E(S.err)}</p>` : ''}
    ${S.ateliers.length ? `<input type="search" id="q" placeholder="Numéro ou nom du partenaire" aria-label="Chercher un atelier" value="${E(S.q)}"><div class="lat" id="lat" style="margin-top:16px">${listeAteliers(L)}</div>` : '<div class="card"><h2>Pas encore d\'atelier</h2><p>La liste des ateliers de cette année apparaîtra ici quand l\'organisation l\'aura publiée.</p></div>'}`;
}
const listeAteliers = L => L.map(a => `<button data-at="${E(a.n)}"><span class="num">${E(a.n)}</span><span><b>${E(a.nom)}</b>${a.ferme ? '<small>Fermé</small>' : ''}</span><span aria-hidden="true">›</span></button>`).join('') || '<p>Aucun atelier ne correspond.</p>';
function listeEquipes() {
  const q = S.qe.toLowerCase().trim(), num = /^\d+$/.test(q), faites = {};
  S.notes.forEach(n => { if (!n.supprimee) faites[n.equipe] = 1; }); attente().forEach(x => { faites[x.equipe] = 1; });
  const L = S.equipes.filter(e => !q || (num ? e.n.startsWith(q) : (e.nom + ' ' + e.etab).toLowerCase().includes(q)));
  if (num) L.sort((a, b) => (b.n === q) - (a.n === q));
  return L.map(e => `<button class="eq" data-eq="${E(e.n)}"${faites[e.n] ? ' disabled' : ''}><b>${E(e.n)}</b><span>${E(e.nom)}<small>${E(e.etab)}</small></span>${faites[e.n] ? '<span class="tag ok">Notée</span>' : ''}</button>`).join('') || `<p>${S.equipes.length ? 'Aucune équipe avec ce numéro ou ce nom.' : 'Les équipes ne sont pas encore publiées.'}</p>`;
}
function champs() {
  const f = S.f;
  return S.atelier.bareme.map((c, i) => !c.max
    ? `<fieldset><legend>${E(c.nom)} <span>au chronomètre</span></legend><div class="chr"><output id="chrono">${minSec(f.v[i] || 0)}</output><button class="btn${chrono ? ' stop' : ''}" data-chrono="${i}">${chrono ? 'Arrêter' : 'Démarrer'}</button><label class="sm">Minutes<input type="number" data-min="${i}" min="0" max="119" inputmode="numeric" value="${f.v[i] != null ? Math.floor(f.v[i] / 60) : ''}"></label><label class="sm">Secondes<input type="number" data-sec="${i}" min="0" max="59" inputmode="numeric" value="${f.v[i] != null ? f.v[i] % 60 : ''}"></label></div></fieldset>`
    : `<fieldset><legend>${E(c.nom === 'Note' ? "Note de l'atelier" : c.nom)} <span>sur ${c.max}</span></legend>${c.max <= 11 ? `<div class="pts n11">${Array.from({ length: c.max + 1 }, (_, k) => `<button data-v="${k}" data-i="${i}" class="${f.v[i] === k ? 'on' : ''}" aria-pressed="${f.v[i] === k}">${k}</button>`).join('')}</div>` : `<input type="number" data-nb="${i}" min="0" max="${c.max}" step="0.5" inputmode="decimal" value="${f.v[i] ?? ''}" aria-label="${E(c.nom)} sur ${c.max}">`}</fieldset>`).join('')
    + `<fieldset><legend>Comportement <span>sur 5</span></legend><div class="pts n11">${[0, 1, 2, 3, 4, 5].map(k => `<button data-c="${k}" class="${f.c === k ? 'on' : ''}" aria-pressed="${f.c === k}">${k}</button>`).join('')}</div></fieldset>
    <label class="lab" for="rem">Remarque, si besoin</label><input type="text" id="rem" maxlength="200" value="${E(f.r)}">`;
}
function pageNoter() {
  const f = S.f, e = f.equipe && equipe(f.equipe);
  return tete() + bandeaux() + (S.info ? `<div class="mb fait" role="status"><strong>${E(S.info)}</strong><button class="btn" data-p="notes">Voir mes notes</button></div>` : '')
    + `<div class="duo not${e ? ' pris' : ''}"><section class="card pick"><h2>1. L'équipe</h2><input type="search" id="qe" placeholder="Numéro, nom ou établissement" aria-label="Chercher une équipe" autocomplete="off" value="${E(S.qe)}"><div class="eqs" id="eqs">${listeEquipes()}</div></section>
    <section class="card" id="saisie"><h2>2. Les notes</h2>${e ? `<div class="choisie"><b>${E(e.n)}</b><span><strong>${E(e.nom)}</strong><small>${E(e.etab)}</small></span>${f.id ? '<span class="tag wa">Correction</span>' : '<button class="lk" data-raz>Changer</button>'}</div>${champs()}${S.err ? `<p class="err" role="alert">${E(S.err)}</p>` : ''}<div class="fin">${f.id ? '<button class="btn" data-annuler>Annuler</button>' : ''}<button class="btn main" data-ok>${f.id ? 'Enregistrer la correction' : 'Enregistrer'}</button></div>` : "<p class=\"mut\">Choisissez d'abord une équipe.</p>"}</section></div>`;
}
function pageNotes() {
  const L = S.notes.slice().sort((a, b) => b.heure.localeCompare(a.heure)), v = L.filter(n => !n.supprimee), nn = v.filter(n => n.note !== null), moy = l => l.length ? (l.reduce((s, x) => s + x, 0) / l.length).toFixed(1).replace('.', ',') : '-';
  return tete() + bandeaux() + `<div class="kp"><div><b>${v.length}</b><span>équipes notées</span></div><div><b>${moy(nn.map(n => n.note))}</b><span>moyenne sur 10</span></div><div><b>${moy(v.map(n => n.comportement))}</b><span>comportement sur 5</span></div></div>`
    + (S.reglages.corrections ? '' : "<p>L'organisation a fermé les corrections. Vous pouvez encore lire vos notes.</p>")
    + `<div class="card lig0">${L.map(n => { const e = equipe(n.equipe); return `<div class="nt${n.supprimee ? ' sup' : ''}"><b>${E(n.equipe)}</b><div><strong>${E(e.nom)}</strong><small>${E(e.etab)}, ${heure(n.heure)}${n.modifie && !n.supprimee ? ', corrigée à ' + heure(n.modifie) : ''}</small></div><div>${E(lireNote(n.valeurs))}<small>Comportement ${n.comportement}/5${n.remarque ? ', ' + E(n.remarque) : ''}</small></div><span class="bts">${!S.reglages.corrections ? '' : n.supprimee ? `<button class="btn" data-retablir="${E(n.id)}">Rétablir</button>` : S.sup === n.id ? `<button class="btn stop" data-supok="${E(n.id)}">Oui, supprimer</button><button class="btn" data-supnon>Garder</button>` : `<button class="btn" data-mod="${E(n.id)}">Corriger</button><button class="btn red" data-sup="${E(n.id)}">Supprimer</button>`}</span></div>`; }).join('') || '<p>Aucune note pour le moment.</p>'}</div>`;
}
const ETATS = { nouvelle: ['wa', 'Envoyée'], prise: ['', 'Prise en charge'], reglee: ['ok', 'Réglée'] };
function pageMessages() {
  return tete() + bandeaux() + `<div class="duo d2"><div class="card"><h2>Écrire à l'organisation</h2><p class="mut">Pour une urgence, appelez.</p><div class="chips">${RAISONS.map((r, i) => `<button data-raison="${i}" class="${S.raison === i ? 'on' : ''}" aria-pressed="${S.raison === i}">${r}</button>`).join('')}</div>
    <label class="lab" for="dt">Précisez, si besoin</label><input type="text" id="dt" maxlength="200" value="${E(S.dt)}"><label class="lab" for="tel">Numéro pour vous rappeler, facultatif</label><input type="text" id="tel" inputmode="tel" autocomplete="tel" maxlength="20" value="${E(S.tel)}">${S.err ? `<p class="err" role="alert">${E(S.err)}</p>` : ''}<div class="fin"><button class="btn main" data-demander>Envoyer</button></div></div>
    <div>${S.demandes.length ? `<div class="card"><h2>Vos demandes</h2>${S.demandes.slice().reverse().map(d => `<div class="fil"><strong>${heure(d.heure)}</strong><span>${E(d.objet)}${d.texte ? '<small>' + E(d.texte) + '</small>' : ''}<small><span class="tag ${ETATS[d.etat]?.[0] || ''}">${ETATS[d.etat]?.[1] || ''}${d.par ? ', ' + E(d.par) : ''}</span></small>${d.reponse ? `<div class="rep"><b>Réponse</b>${E(d.reponse)}</div>` : ''}</span></div>`).join('')}</div>` : ''}
    <div class="card"><h2>Messages reçus</h2>${S.messages.slice().reverse().map(m => `<div class="fil"><strong>${heure(m.heure)}</strong><span>${E(m.texte)}${m.niveau !== 'info' ? `<small><span class="tag ${m.niveau === 'urgent' ? 'ro' : 'wa'}">${m.niveau === 'urgent' ? 'Urgent' : 'Important'}</span></small>` : ''}</span></div>`).join('') || '<p>Aucun message.</p>'}</div></div></div>`;
}
function peindre(discret) {
  const a = document.activeElement, saisie = a && /^(INPUT|TEXTAREA)$/.test(a.tagName) && $('#vue').contains(a);
  // Une actualisation ne doit jamais effacer ce que la personne est en train d'écrire.
  if (discret && (saisie || chrono || S.f.equipe)) { boutons(); urgence(); return; }
  $('#vue').innerHTML = !moi || !S.atelier ? pageChoix() : S.page === 'notes' ? pageNotes() : S.page === 'messages' ? pageMessages() : pageNoter();
  boutons(); urgence();
}
function boutons() {
  const b = $('#bas'), nl = S.messages.filter(m => !m.lu).length;
  b.hidden = !moi || !S.atelier;
  $('#appli').classList.toggle('seul', b.hidden);
  $('#rail').innerHTML = b.innerHTML = Object.keys(PAGES).map(k => `<button data-p="${k}" class="${S.page === k ? 'on' : ''}"${S.page === k ? ' aria-current="page"' : ''}>${ICONES[k]}${PAGES[k]}${k === 'messages' && nl ? `<i>${nl}</i>` : k === 'noter' && attente().length ? `<i>${attente().length}</i>` : ''}</button>`).join('');
}
function urgence() {
  const m = moi && S.messages.find(x => !x.lu && x.niveau === 'urgent'), d = $('#urg');
  if (!m) { if (d.open) d.close(); return; }
  d.innerHTML = `<small>Message urgent, ${heure(m.heure)}</small><p>${E(m.texte)}</p><button class="btn" data-lu="${E(m.id)}">Compris</button>`;
  if (!d.open) d.showModal();
}
function appeler() {
  const t = (S.reglages.telephone || '').trim(), d = $('#appel');
  d.innerHTML = `<h2>Appeler</h2><div class="num2"><strong>Urgence vitale</strong><a class="btn stop" href="tel:112">112</a></div>${t ? `<div class="num2"><strong>PC du Rallye</strong><a class="btn" href="tel:${E(t.replace(/ /g, ''))}">${E(t)}</a></div>` : "<p>Le numéro du PC n'est pas encore réglé. Il est dans votre dossier.</p>"}<p><button class="btn main" data-fermer>Fermer</button></p>`;
  d.showModal();
}

// ---------- Actions ----------
async function agir(action, o, bouton) {
  if (bouton) bouton.disabled = true;
  S.err = '';
  try { const r = await api(action, o); S.reseau = true; if (r.success) { recevoir(r); return r; } S.err = r.message; }
  catch (e) { S.reseau = false; S.err = 'Pas de réseau. Réessayez dans un instant.'; }
  if (bouton) bouton.disabled = false;
  return null;
}
async function enregistrer(b) {
  const f = S.f, B = S.atelier.bareme;
  arreter();
  if (B.some((c, i) => f.v[i] == null || isNaN(f.v[i]) || (c.max ? f.v[i] < 0 || f.v[i] > c.max : f.v[i] < 1))) { S.err = 'Il manque une note, ou elle dépasse le maximum.'; return peindre(); }
  if (f.c === null) { S.err = 'Il manque le comportement.'; return peindre(); }
  if (f.id) {
    const r = await agir('modifier', { id: f.id, valeurs: f.v, comportement: f.c, remarque: f.r }, b);
    if (r) { S.f = vide(); S.page = 'notes'; dire('Note corrigée.'); }
    return peindre();
  }
  file.push({ atelier: moi.atelier, id: nouvelId(), equipe: f.equipe, valeurs: f.v.slice(), comportement: f.c, remarque: f.r });
  if (!garde.ecrire('file', file)) dire('Attention : ce téléphone ne garde rien en mémoire. Restez connecté.');
  S.info = 'Équipe ' + f.equipe + ' : ' + lireNote(f.v) + ', comportement ' + f.c + '/5.'; S.f = vide(); S.qe = ''; S.err = '';
  peindre(); scrollTo(0, 0); vider();
}
function arreter() { if (chrono) { clearInterval(chrono); chrono = null; } }
document.addEventListener('click', async ev => {
  const b = ev.target.closest('button'); if (!b) return;
  const d = b.dataset, f = S.f;
  if (b.id === 'acc') { S.page = 'noter'; S.info = ''; S.err = ''; return peindre(); }
  if (b.id === 'aide') return appeler();
  if ('fermer' in d) return $('#appel').close();
  if (d.p) { S.page = d.p; S.err = ''; S.info = ''; S.sup = null; if (d.p !== 'noter') { arreter(); S.f = vide(); } peindre(); return scrollTo(0, 0); }
  if (d.at) { S.choisi = S.ateliers.find(a => a.n === d.at); S.err = ''; peindre(); return $('#code').focus(); }
  if ('retour' in d) { S.choisi = null; S.err = ''; return peindre(); }
  if ('entrer' in d) return entrer(b);
  if ('sortir' in d) {
    if (attente().length && !confirm('Des notes de cet atelier attendent encore le réseau. Elles partiront quand vous reviendrez sur cet atelier. Changer quand même ?')) return;
    moi = null; garde.ecrire('moi', null); Object.assign(S, { atelier: null, choisi: null, f: vide(), notes: [], messages: [], demandes: [], info: '', err: '', page: 'noter' }); return peindre();
  }
  if (d.eq) { S.f = vide(); S.f.equipe = d.eq; S.info = ''; S.err = ''; peindre(); return $('#saisie').scrollIntoView({ block: 'start' }); }
  if ('raz' in d) { arreter(); S.f = vide(); return peindre(); }
  if ('annuler' in d) { arreter(); S.f = vide(); S.page = 'notes'; return peindre(); }
  if (d.v !== undefined || d.c !== undefined) { S.err = ''; const er = $('#saisie .err'); if (er) er.remove(); }
  if (d.v !== undefined) { f.v[+d.i] = +d.v; b.parentNode.querySelectorAll('button').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); return; }
  if (d.c !== undefined) { f.c = +d.c; b.parentNode.querySelectorAll('button').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); return; }
  if (d.chrono !== undefined) {
    const i = +d.chrono;
    if (chrono) { arreter(); return peindre(); }
    const t0 = Date.now(); f.v[i] = 0; chrono = setInterval(() => { f.v[i] = Math.round((Date.now() - t0) / 1000); const o = $('#chrono'); if (o) o.textContent = minSec(f.v[i]); }, 250);
    b.textContent = 'Arrêter'; b.classList.add('stop'); return;
  }
  if ('ok' in d) return enregistrer(b);
  if (d.mod) { const n = S.notes.find(x => x.id === d.mod); S.f = { equipe: n.equipe, v: n.valeurs.slice(), c: n.comportement, r: n.remarque, id: n.id }; S.page = 'noter'; S.info = ''; S.err = ''; peindre(); return scrollTo(0, 0); }
  if (d.sup) { S.sup = d.sup; return peindre(); }
  if ('supnon' in d) { S.sup = null; return peindre(); }
  if (d.supok) { if (await agir('supprimer', { id: d.supok }, b)) dire('Note supprimée. Vous pouvez la rétablir.'); else dire(S.err); S.sup = null; S.err = ''; return peindre(); }
  if (d.retablir) { if (await agir('retablir', { id: d.retablir }, b)) dire('Note rétablie.'); else dire(S.err); S.err = ''; return peindre(); }
  if (d.lu) { const m = S.messages.find(x => x.id === d.lu); m.lu = true; peindre(!!S.f.equipe); if (!await agir('lu', { id: d.lu })) S.err = ''; return; }
  if (d.raison !== undefined) { S.raison = +d.raison; b.parentNode.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); return; }
  if ('demander' in d) {
    if (S.raison === undefined) { S.err = 'Choisissez une raison.'; return peindre(); }
    S.did = S.did || nouvelId();
    if (await agir('demander', { id: S.did, objet: RAISONS[S.raison], texte: S.dt || '', telephone: S.tel || '' }, b)) { S.did = S.raison = undefined; S.dt = ''; dire("Demande envoyée à l'organisation."); }
    return peindre();
  }
  if ('renvoyer' in d) return vider();
  if (d.reessai) { delete file.find(x => x.id === d.reessai).refus; garde.ecrire('file', file); return vider(); }
  if (d.oublier && confirm('Cette note ne sera pas enregistrée. La retirer ?')) { file = file.filter(x => x.id !== d.oublier); garde.ecrire('file', file); peindre(); }
});
async function entrer(b) {
  const code = $('#code').value.trim();
  if (!/^\d{4}$/.test(code)) { S.err = 'Le code a 4 chiffres.'; peindre(); return $('#code').focus(); }
  moi = { atelier: S.choisi.n, code };
  if (await agir('entrer', {}, b)) { garde.ecrire('moi', moi); S.page = 'noter'; S.choisi = null; } else moi = null;
  peindre(); if (moi) vider();
}
document.addEventListener('input', ev => {
  const t = ev.target, d = t.dataset;
  if (t.id === 'q') { S.q = t.value; const q = S.q.toLowerCase().trim(); $('#lat').innerHTML = listeAteliers(S.ateliers.filter(a => !q || a.n === q || a.nom.toLowerCase().includes(q))); }
  else if (t.id === 'qe') { S.qe = t.value; $('#eqs').innerHTML = listeEquipes(); }
  else if (t.id === 'rem') S.f.r = t.value; else if (t.id === 'dt') S.dt = t.value; else if (t.id === 'tel') S.tel = t.value;
  else if (d.nb !== undefined) S.f.v[+d.nb] = t.value === '' ? null : Number(t.value.replace(',', '.'));
  else if (d.min !== undefined || d.sec !== undefined) { const i = +(d.min ?? d.sec), p = t.closest('.chr'); S.f.v[i] = (+p.querySelector('[data-min]').value || 0) * 60 + (+p.querySelector('[data-sec]').value || 0); $('#chrono').textContent = minSec(S.f.v[i]); }
});
document.addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target.id === 'code') $('[data-entrer]').click(); });
$('#urg').addEventListener('cancel', ev => ev.preventDefault());

// ---------- Départ ----------
(async function () {
  const cache = garde.lire('cache', null);
  if (moi && cache && cache.atelier) { Object.assign(S, cache); peindre(); }
  try {
    const r = await api('init', {}); S.ateliers = r.ateliers || []; S.reglages = r.reglages || S.reglages;
    if (moi) { const e = await api('entrer', {}); if (e.success) recevoir(e); else { S.err = e.message; moi = null; S.atelier = null; garde.ecrire('moi', null); } }
  } catch (e) { S.reseau = false; if (!S.atelier) S.err = 'Pas de réseau. Rechargez la page dans un instant.'; }
  peindre(); vider();
  // Chaque téléphone interroge le serveur à un moment différent, pour ne pas le saturer.
  setInterval(actualiser, 45000 + Math.random() * 20000);
  addEventListener('online', actualiser);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) actualiser(); });
})();
