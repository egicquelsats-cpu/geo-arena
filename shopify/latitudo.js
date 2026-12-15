
"use strict";
/* ---------- Langues (i18n) ----------
   Le jeu est écrit en français. Pour les autres langues, un dictionnaire (i18n/xx.js, chargé dans <head>)
   traduit l'interface au moment de l'affichage (textes et attributs du DOM), et les données (pays, capitales,
   lieux) sont traduites à la source pour que les réponses tapées soient acceptées dans la langue du joueur. */
const LANGS = window.LAT_LANGS || {fr:'Français'};
const LANG = window.LAT_LANG || 'fr';
const L10N = (window.LAT_I18N && window.LAT_I18N.lang === LANG) ? window.LAT_I18N : null;
const TR = (() => {
  if (!L10N) return s => s;
  const ui = L10N.ui || {}, exact = new Map(), pats = [];
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  for (const k in ui){
    if (!ui[k]) continue;
    if (/\{\d+\}/.test(k)){
      const names = [];
      const src = k.split(/(\{\d+\})/).map(p => { const m = p.match(/^\{(\d+)\}$/); if (m){ names.push(m[1]); return '([\\s\\S]+?)'; } return esc(p); }).join('');
      pats.push({re:new RegExp('^' + src + '$'), names, out:ui[k], len:k.length});
    } else exact.set(k, ui[k]);
  }
  pats.sort((a, b) => b.len - a.len);
  const cache = new Map();
  function tr(s){
    if (s == null) return s;
    const str = String(s), t = str.trim();
    if (!t || !/\p{L}/u.test(t)) return str;
    let r = cache.get(t);
    if (r === undefined){
      r = exact.get(t);
      if (r === undefined){
        r = null;
        for (const p of pats){
          const m = t.match(p.re); if (!m) continue;
          const vals = {}; p.names.forEach((n, i) => { const v = m[i + 1]; vals[n] = v.length < t.length ? tr(v) : v; });
          r = p.out.replace(/\{(\d+)\}/g, (_, n) => vals[n] != null ? vals[n] : '');
          break;
        }
      }
      if (r == null && t.includes(' · ')){ const parts = t.split(' · '), tp = parts.map(x => tr(x)); if (tp.some((x, i) => x !== parts[i])) r = tp.join(' · '); }
      if (r == null){ const m = t.match(/^([\d\s.,\u00a0\u202f+×%-]+)\s(\D.*)$/); if (m && exact.has(m[2])) r = m[1] + ' ' + exact.get(m[2]); }
      if (r == null){ const m = t.match(/^(.+?) (×[\d.,]+)$/); if (m && exact.has(m[1])) r = exact.get(m[1]) + ' ' + m[2]; }
      if (r == null){ const m = t.match(/^([^:]{2,40}?)\s?: (.+)$/); if (m && exact.has(m[1] + ' :')){ const v = tr(m[2]); r = exact.get(m[1] + ' :').replace(/\s*$/, ' ') + v; } }
      if (cache.size > 5000) cache.clear();
      cache.set(t, r);
    }
    if (r == null) return str;
    const lead = str.match(/^\s*/)[0], trail = str.match(/\s*$/)[0];
    return lead + r + trail;
  }
  return tr;
})();
const TR_ATTRS = ['placeholder', 'title', 'aria-label', 'alt'];
function trNode(n){
  if (n.nodeType === 3){
    const p = n.parentNode; if (!p || p.nodeName === 'SCRIPT' || p.nodeName === 'STYLE' || p.nodeName === 'TEXTAREA') return;
    const v = n.nodeValue, t = TR(v); if (t !== v) n.nodeValue = t;
  } else if (n.nodeType === 1){
    if (n.nodeName === 'SCRIPT' || n.nodeName === 'STYLE' || n.nodeName === 'svg') { if (n.nodeName !== 'svg') return; }
    for (const a of TR_ATTRS){ const v = n.getAttribute && n.getAttribute(a); if (v){ const t = TR(v); if (t !== v) n.setAttribute(a, t); } }
    if (n.nodeName === 'INPUT' && (n.type === 'button' || n.type === 'submit') && n.value){ const t = TR(n.value); if (t !== n.value) n.value = t; }
    for (let c = n.firstChild; c; c = c.nextSibling) trNode(c);
  }
}
if (L10N){
  document.documentElement.lang = LANG;
  if (L10N.rtl) document.documentElement.dir = 'rtl';
  const tt = () => { const t = TR(document.title); if (t !== document.title) document.title = t; };
  const start = () => {
    trNode(document.body); tt();
    new MutationObserver(list => {
      for (const m of list){
        if (m.type === 'characterData') trNode(m.target);
        else if (m.type === 'attributes') { const v = m.target.getAttribute(m.attributeName); if (v){ const t = TR(v); if (t !== v) m.target.setAttribute(m.attributeName, t); } }
        else m.addedNodes.forEach(trNode);
      }
    }).observe(document.body, {childList:true, subtree:true, characterData:true, attributes:true, attributeFilter:TR_ATTRS});
    const te = document.querySelector('title'); if (te) new MutationObserver(tt).observe(te, {childList:true, characterData:true, subtree:true});
  };
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
  // Textes partagés hors de la page (presse-papiers, partage natif)
  try { const cw = navigator.clipboard && navigator.clipboard.writeText && navigator.clipboard.writeText.bind(navigator.clipboard);
    if (cw) navigator.clipboard.writeText = t => cw(String(t).split('\n').map(TR).join('\n')); } catch(e){}
  try { const sh = navigator.share && navigator.share.bind(navigator);
    if (sh) navigator.share = d => sh(Object.assign({}, d, d && d.text ? {text:String(d.text).split('\n').map(TR).join('\n')} : {}, d && d.title ? {title:TR(d.title)} : {})); } catch(e){}
}
function setLang(l){
  try { localStorage.setItem('lat-lang', l); } catch(e){}
  const u = new URL(location.href); u.searchParams.delete('lang');
  const path = u.pathname.replace(/^\/(en|es|de|it|pt|nl|pl|tr|ru|ar|ja|zh)(\/|$)/, '/');
  u.pathname = (l === 'fr' ? '' : '/' + l) + (path === '/' ? '/' : path);
  if (!SITE_MODE_I18N()) { u.searchParams.set('lang', l); u.pathname = location.pathname; }
  location.href = u.toString();
}
function SITE_MODE_I18N(){ return !!window.LAT_PATHS; }
function langPickerHTML(cls){
  return `<label class="lang-pick ${cls || ''}"><span class="lp-ico" aria-hidden="true">🌐</span><select aria-label="Langue · Language" data-act-lang>${Object.keys(LANGS).map(k => `<option value="${k}"${k === LANG ? ' selected' : ''}>${LANGS[k]}</option>`).join('')}</select></label>`;
}
document.addEventListener('change', e => { const s = e.target.closest && e.target.closest('select[data-act-lang]'); if (s && s.value !== LANG) setLang(s.value); });

/* =====================================================================
   Utilitaires
   ===================================================================== */
const $ = (s, r = document) => r.querySelector(s);
const app = $('#app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt = n => Math.round(n).toLocaleString('fr-FR');
const fmt1 = n => n.toFixed(1).replace('.', ',');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const store = {
  get(k, d){ try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch(e){ return d; } },
  set(k, v){ try { localStorage.setItem(k, JSON.stringify(v)); } catch(e){} }
};
const LS = {profile:'ga2-profile', players:'ga2-players', sound:'ga2-sound', diff:'ga2-diff', daily:'ga2-daily'};
/* ---------- Progression (à vie, ne repart pas à zéro avec les saisons) ---------- */
const LS_PROG = 'ga2-prog';
const xpForLevel = L => 400 + 140 * (L - 1);
const MAX_LEVEL = 100;
const XP_MAX = (() => { let t = 0; for (let L = 1; L < MAX_LEVEL; L++) t += xpForLevel(L); return t; })();
function levelOf(xp){ let L = 1, need = xpForLevel(1), x = xp; while (x >= need && L < MAX_LEVEL){ x -= need; L++; need = xpForLevel(L); } if (L >= MAX_LEVEL) return {L:MAX_LEVEL, into:need, need, max:true}; return {L, into:x, need}; }
const LEVEL_NAMES = [[1,'Touriste'],[5,'Randonneur'],[10,'Voyageur'],[15,'Explorateur'],[20,'Navigateur'],[30,'Cartographe'],[40,'Géographe'],[60,'Atlas vivant'],[100,'Niveau maximum']];
const levelName = L => LEVEL_NAMES.filter(x => L >= x[0]).pop()[1];
function stampFound(key){
  const p = getProg(); let kind = null;
  if (countryByKey.has(key) && countryByKey.get(key).f) kind = 'c';
  else if (GEO.deps && GEO.deps.some(x => x.key === key)) kind = 'd';
  if (!kind || p.found[kind][key]) return;
  p.found[kind][key] = Date.now(); setProg(p);
  if (G) G.stamps = (G.stamps || 0) + 1;
}
function getProg(){ const p = store.get(LS_PROG, null) || {}; return {xp:+p.xp || 0, games:+p.games || 0, hits:+p.hits || 0, answers:+p.answers || 0, bestStreak:+p.bestStreak || 0, modes:p.modes || {}, ach:p.ach || {}, hist:Array.isArray(p.hist) ? p.hist : [], days:Array.isArray(p.days) ? p.days : [], survie:+p.survie || 0, chrono:+p.chrono || 0, near:p.near == null ? null : +p.near, found:{c:(p.found && p.found.c) || {}, d:(p.found && p.found.d) || {}}}; }
const setProg = p => store.set(LS_PROG, p);
const ACH = [
  {id:'premiers-pas', n:'Premiers pas', d:'Termine ta première partie.', t:c => c.p.games >= 1},
  {id:'habitue', n:'Habitué', d:'Termine 10 parties.', t:c => c.p.games >= 10},
  {id:'accro', n:'Accro', d:'Termine 50 parties.', t:c => c.p.games >= 50},
  {id:'veteran', n:'Vétéran', d:'Termine 200 parties.', t:c => c.p.games >= 200},
  {id:'sans-faute', n:'Sans-faute', d:'10 bonnes réponses sur 10.', t:c => !c.special && c.g.log.length >= 10 && c.g.hits === c.g.log.length},
  {id:'serie-5', n:'En rythme', d:'Enchaîne 5 bonnes réponses.', t:c => c.g.maxStreak >= 5},
  {id:'serie-10', n:'Inarrêtable', d:'Enchaîne 10 bonnes réponses.', t:c => c.g.maxStreak >= 10},
  {id:'eclair', n:'Éclair', d:'Une bonne réponse en moins d’une seconde et demie.', t:c => c.g.fastest != null && c.g.fastest < 1.5},
  {id:'or', n:'Médaille d’or', d:'Atteins le rang Or.', t:c => c.ri >= 2},
  {id:'diamant', n:'Diamant brut', d:'Atteins le rang Diamant.', t:c => c.ri >= 4},
  {id:'master', n:'Maître des cartes', d:'Atteins le rang Master.', t:c => c.ri >= 5},
  {id:'legende', n:'Légende', d:'Atteins le rang Légende.', t:c => c.ri >= 7},
  {id:'tricolore', n:'Trois territoires', d:'Joue en France, en Europe et dans le monde.', t:c => ['fr', 'eu', 'monde'].every(z => Object.keys(c.p.modes).some(id => PLACE[id] && PLACE[id][0] === z))},
  {id:'touche-a-tout', n:'Touche-à-tout', d:'Joue 12 épreuves différentes.', t:c => Object.keys(c.p.modes).length >= 12},
  {id:'encyclopedie', n:'Encyclopédie', d:'Joue toutes les épreuves de l’atlas.', t:c => MODES.every(m => c.p.modes[m.id])},
  {id:'globe-trotter', n:'Dans le mille', d:'En Explorer, pose ton épingle à moins de 5 km.', t:c => c.g.mode.explore && c.g.minDist != null && c.g.minDist < 5},
  {id:'porte-drapeau', n:'Porte-drapeau', d:'10 sur 10 en Drapeaux du monde.', t:c => c.g.mode.id === 'drapeaux-nom' && c.g.hits >= 10},
  {id:'prefet', n:'Préfet', d:'10 sur 10 en Préfectures.', t:c => c.g.mode.id === 'prefectures' && c.g.hits >= 10},
  {id:'defi', n:'Défi relevé', d:'Joue le défi du jour.', t:c => !!c.g.daily},
  {id:'assidu', n:'Assidu', d:'Joue le défi du jour trois jours de suite.', t:c => { const s = new Set(c.p.days), k = dayKey(); return [0, 1, 2].every(i => s.has(dayKey(Date.parse(k + 'T12:00:00Z') - i * 864e5))); }},
  {id:'expert', n:'Expert', d:'8 bonnes réponses ou plus en Difficile.', t:c => c.g.dk === 'difficile' && !c.special && c.g.hits >= 8},
  {id:'survivant', n:'Survivant', d:'Tiens 25 questions en Survie.', t:c => c.g.mode.survival && c.g.hits >= 25},
  {id:'sprinteur', n:'Sprinteur', d:'20 drapeaux en Contre-la-montre.', t:c => c.g.mode.chrono && c.g.hits >= 20},
  {id:'niveau-10', n:'Voyageur confirmé', d:'Atteins le niveau 10.', t:c => levelOf(c.p.xp).L >= 10},
  {id:'maitre-atlas', n:'Maître de l’Atlas', d:'Débloque tous les autres succès et joue toutes les épreuves. Donne le titre unique « Maître de l’Atlas ».', t:c => ACH.every(a => a.id === 'maitre-atlas' || c.p.ach[a.id]) && MODES.every(m => c.p.modes[m.id])}
];
const MASTER_ACH = 'maitre-atlas';
function hasMaster(id){
  if (id && myIds().includes(id)) return !!getProg().ach[MASTER_ACH];
  const p = DB.players.get(id); return !!(p && Array.isArray(p.ach) && p.ach.includes(MASTER_ACH));
}
const masterTitleHTML = id => hasMaster(id) ? '<span class="ptitle tmaster" title="A terminé absolument tout le jeu">Maître de l’Atlas</span>' : '';
const ACH_ICON = id => { const h = [...id].reduce((a, ch) => a * 31 + ch.charCodeAt(0) & 0xffff, 7); const shapes = ['M12 2l3 6.5 7 .8-5.2 4.8 1.4 7L12 17.6 5.8 21l1.4-7L2 9.3l7-.8z', 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 4l2 4.5 5 .5-3.8 3.3 1.1 4.9L12 16.8 7.7 19.2l1.1-4.9L5 11l5-.5z', 'M4 4h16v10l-8 6-8-6z', 'M12 2l9 5v10l-9 5-9-5V7z', 'M3 12l5-8h8l5 8-5 8H8z']; return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${shapes[h % shapes.length]}"/></svg>`; };
/* Enregistre une partie terminée : XP, historique, succès. Renvoie ce qui a changé pour l'écran de fin. */
function recordProgress(g, total, ri){
  const p = getProg(), before = levelOf(p.xp);
  const special = !!(g.mode.survival || g.mode.chrono);
  p.games++; p.hits += g.hits; p.answers += g.log.length; p.bestStreak = Math.max(p.bestStreak, g.maxStreak);
  p.modes[g.mode.id] = (p.modes[g.mode.id] || 0) + 1;
  if (g.daily && !p.days.includes(g.daily)){ p.days.push(g.daily); p.days = p.days.slice(-40); }
  if (g.mode.survival) p.survie = Math.max(p.survie, g.hits);
  if (g.mode.chrono) p.chrono = Math.max(p.chrono, g.hits);
  if (g.minDist != null && g.mode.explore) p.near = p.near == null ? g.minDist : Math.min(p.near, g.minDist);
  let gain = 30 + Math.round(total / 45) + g.hits * 4 + (g.daily ? 60 : 0);
  p.xp += gain;
  p.hist.unshift({m:g.mode.id, s:total, ri, dk:g.dk, t:Date.now(), h:g.hits, n:g.log.length});
  p.hist = p.hist.slice(0, 60);
  const ctx = {g, total, ri, p, special};
  const fresh = ACH.filter(a => !p.ach[a.id] && (() => { try { return a.t(ctx); } catch(e){ return false; } })());
  fresh.forEach(a => { p.ach[a.id] = Date.now(); p.xp += 120; gain += 120; });
  if (fresh.length){ const again = ACH.filter(a => !p.ach[a.id] && (() => { try { return a.t(ctx); } catch(e){ return false; } })()); again.forEach(a => { p.ach[a.id] = Date.now(); fresh.push(a); }); }
  setProg(p);
  const after = levelOf(p.xp);
  return {gain, before, after, fresh, xp:p.xp};
}
function levelBadge(xp, small){ const L = levelOf(xp).L; return `<span class="lvl-badge${small ? ' s' : ''}" title="Niveau ${L} · ${levelName(L)}">${L}</span>`; }

/* Remise à zéro générale : les scores gardés dans le navigateur avant cette date sont effacés. */
const RESET_AT = Date.UTC(2026, 11, 1, 7, 0);
if ((+store.get('ga2-reset', 0) || 0) < RESET_AT){ try { localStorage.removeItem(LS.players); localStorage.removeItem(LS.daily); } catch(e){} store.set('ga2-reset', RESET_AT); }
const R_EARTH = 6371;
const REDUCED = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

let RNG = Math.random;
function seeded(seed){ let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function shuffle(a){ const b = a.slice(); for (let i = b.length - 1; i > 0; i--){ const j = Math.floor(RNG() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; }
function deacc(s){ return String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }
function norm(s){ return deacc(s).replace(/[^\p{L}\p{N}]/gu, ''); }
function clean(s){
  let t = deacc(s).replace(/[’'`]/g, ' ').replace(/[-_.]/g, ' ').replace(/\s+/g, ' ').trim();
  t = t.replace(/^(le|la|les|l)\s+/, '').replace(/\bsaint\b/g, 'st').replace(/\bsainte\b/g, 'ste');
  return t.replace(/[^\p{L}\p{N}]/gu, '');
}
function lev(a, b){
  const m = a.length, n = b.length; if (!m) return n; if (!n) return m;
  let prev = Array.from({length:n + 1}, (_, j) => j);
  for (let i = 1; i <= m; i++){
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}
const exactMatch = (v, list) => { const c = clean(v); return !!c && list.some(a => clean(a) === c); };
let UNIVERSE = null;
const fuzzyMatch = (v, list) => {
  const c = clean(v); if (!c) return false;
  const own = new Set(list.map(clean));
  if (own.has(c)) return true;
  if (!UNIVERSE) UNIVERSE = [...new Set(COUNTRIES.flatMap(k => [k.name, k.cap, ...k.nameAl, ...k.capAl]).map(clean))];
  let bestOwn = Infinity;
  own.forEach(x => { const tol = x.length >= 9 ? 2 : x.length >= 5 ? 1 : 0; const dd = lev(x, c); if (dd <= tol) bestOwn = Math.min(bestOwn, dd); });
  if (!isFinite(bestOwn)) return false;
  // refusé si un autre pays ou une autre capitale est aussi proche de ce qui a été tapé
  return !UNIVERSE.some(x => !own.has(x) && lev(x, c) <= bestOwn);
};
function pattern(word, reveal){
  // reveal = 'first' : première lettre + tirets
  let first = true;
  return [...word].map(ch => {
    if (/[\p{L}]/u.test(ch)){ if (first && reveal){ first = false; return ch.toUpperCase(); } first = false; return '_'; }
    first = ch === ' ' || ch === '-' ? false : first;
    return ch === ' ' ? ' ' : ch;
  }).join(' ');
}

/* =====================================================================
   Données de jeu
   ===================================================================== */
const DIFF = {
  facile:    {label:'Facile',    mult:1,   tPhoto:150, photoK:130, photoHit:25, move:true, tMap:20, tType:20, areaD:{fr:300, dep:150, w:1500}, cityK:70, cityHit:50, tiers:[1],   frBorders:true,  hover:true,  max:'Diamant',
              lines:['20 s par question', 'Indices visibles', 'Lieux les plus connus']},
  moyen:     {label:'Moyen',     mult:1.5, tPhoto:110, photoK:100, photoHit:15, move:true, tMap:15, tType:15, areaD:{fr:180, dep:90, w:900},  cityK:45, cityHit:35, tiers:[1,2], frBorders:true,  hover:true,  max:'Grand Master',
              lines:['15 s par question', 'Première lettre en indice', 'Plus de lieux']},
  difficile: {label:'Difficile', mult:2,   tPhoto:75,  photoK:80,  photoHit:8,  move:false, tMap:10, tType:12, areaD:{fr:100, dep:50, w:500},  cityK:28, cityHit:20, tiers:[2,3], frBorders:false, hover:false, max:'Légende',
              lines:['10 s par question', 'Aucun indice, frontières intérieures masquées', 'Lieux pointus']}
};
const RANKS = [
  {n:'Bronze',       min:0,     g:['#f3b886','#8c4a1f'], c:'#d9894f'},
  {n:'Argent',       min:2500,  g:['#ffffff','#8792a6'], c:'#c9d2e0'},
  {n:'Or',           min:5000,  g:['#ffe58f','#c4860c'], c:'#f2c14e'},
  {n:'Platine',      min:8000,  g:['#d4fff7','#2f9e92'], c:'#6fd6c9'},
  {n:'Diamant',      min:11000, g:['#cfe6ff','#2a64d8'], c:'#6aa5ff'},
  {n:'Master',       min:14500, g:['#ecd8ff','#7b3fe4'], c:'#b084ff'},
  {n:'Grand Master', min:18500, g:['#ffd0da','#cf1f4c'], c:'#ff5f86'},
  {n:'Légende',      min:22500, g:['#fff6c2','#ff8a00'], c:'#ffc94a'}
];
const rankIdx = t => { let i = 0; RANKS.forEach((r, k) => { if (t >= r.min) i = k; }); return i; };
const rankByName = n => Math.max(0, RANKS.findIndex(r => r.n === n));

const MODES = [
  {id:'explorer',       group:'Explorer', name:'Explorer · France', short:'Explorer FR',     type:'map', view:'france', explore:true, scope:'fr', desc:'Lâché dans une rue de France : regarde autour de toi, avance, repère les indices, puis place ton épingle sur la vue satellite.'},
  {id:'explorer-eu',    group:'Explorer', name:'Explorer · Europe', short:'Explorer Europe', type:'map', view:'france', explore:true, scope:'eu', desc:'De Lisbonne à Varsovie : panneaux, plaques, langue, végétation… Devine le pays, puis la ville.'},
  {id:'explorer-monde', group:'Explorer', name:'Explorer · Monde',  short:'Explorer Monde',  type:'map', view:'france', explore:true, scope:'monde', desc:'N’importe où sur la planète. Sens de circulation, écritures, paysages : à toi de jouer les détectives.'},
  {id:'regions',      group:'France',   name:'Régions de France',     short:'Régions',        type:'map',    view:'france', desc:'Clique dans la bonne région. Dedans : précision totale. À côté : des points selon la distance.'},
  {id:'departements', group:'France',   name:'Départements',          short:'Départements',   type:'map',    view:'france', layer:'deps', desc:'Du 01 Ain au 95 Val-d’Oise : clique sur le bon département, par son nom ou par son numéro.'},
  {id:'dep-num',      group:'France',   name:'Numéros des départements', short:'N° départements', type:'type', view:'france', layer:'deps', desc:'Le Cantal ? 15. Tape le numéro du département. En Difficile, c’est aussi l’inverse : le numéro, puis le nom.'},
  {id:'prefectures',  group:'France',   name:'Préfectures',           short:'Préfectures',    type:'type',   view:'france', layer:'deps', desc:'Le département s’allume : tape sa préfecture. De Bourg-en-Bresse à Cergy.'},
  {id:'chefs-lieux',  group:'France',   name:'Chefs-lieux de région', short:'Chefs-lieux',    type:'type',   view:'france', desc:'La région s’allume : tape son chef-lieu. 13 régions, 13 capitales régionales.'},
  {id:'silhouettes-dep', group:'France', name:'Silhouettes des départements', short:'Silhouettes FR', type:'type', view:'france', layer:'deps', desc:'Juste la forme du département. La Manche, le Gers, le Finistère : reconnais-le et écris son nom.'},
  {id:'villes',       group:'France',   name:'Villes de France',      short:'Villes',         type:'map',    view:'france', desc:'Pose ton épingle au plus près de la ville. Chaque kilomètre compte.'},
  {id:'monuments-fr', group:'France',   name:'Monuments de France',   short:'Monuments FR',   type:'map',    view:'france', desc:'Mont-Saint-Michel, pont du Gard, dune du Pilat… Place le site sur la carte.'},
  {id:'pays-eu',      group:'Europe',   name:'Pays d’Europe',         short:'Europe · carte', type:'map',    view:'europe', desc:'Clique sur le bon pays d’Europe, de l’Islande à Chypre. Zoome pour Malte ou le Liechtenstein.'},
  {id:'pays-eu-nom',  group:'Europe',   name:'Pays d’Europe · saisie', short:'Europe · saisie', type:'type', view:'europe', desc:'Un pays d’Europe s’allume : écris son nom le plus vite possible.'},
  {id:'cap-eu',       group:'Europe',   name:'Capitales européennes', short:'Capitales UE',   type:'type',   view:'europe', desc:'Le pays s’allume sur la carte d’Europe. Tape sa capitale.'},
  {id:'pays-carte',   group:'Monde',    name:'Pays du monde',         short:'Pays · carte',   type:'map',    view:'world',  desc:'Trouve le pays sur la carte du monde. Zoome pour viser les plus petits.'},
  {id:'pays-nom',     group:'Monde',    name:'Pays du monde · saisie', short:'Pays · saisie', type:'type',   view:'world',  desc:'Un pays s’allume sur la carte. Écris son nom avant tout le monde.'},
  {id:'cap-monde',    group:'Monde',    name:'Capitales du monde',    short:'Capitales',      type:'type',   view:'world',  desc:'De Lima à Oulan-Bator : écris la capitale du pays affiché.'},
  {id:'cap-carte',    group:'Monde',    name:'Capitales sur la carte', short:'Capitales · carte', type:'map', view:'world', desc:'Ouagadougou, Canberra, Astana… Clique sur le pays dont c’est la capitale.'},
  {id:'silhouettes',  group:'Monde',    name:'Silhouettes',           short:'Silhouettes',    type:'type',   view:'world',  desc:'Juste la forme du pays, sans carte autour. Reconnais-le et écris son nom.'},
  {id:'monuments-monde', group:'Monde', name:'Merveilles du monde',   short:'Merveilles',     type:'map',    view:'world',  desc:'Machu Picchu, Taj Mahal, Petra… Pose ton épingle au bon endroit de la planète.'},
  {id:'sommets',      group:'Monde',    name:'Sommets et volcans',    short:'Sommets',        type:'map',    view:'world',  desc:'Everest, Etna, Kilimandjaro, piton de la Fournaise… Pose ton épingle sur le sommet.'},
  {id:'iles',         group:'Monde',    name:'Îles du monde',         short:'Îles',           type:'map',    view:'world',  desc:'Madagascar, Tasmanie, Socotra… Retrouve l’île sur la carte. Les grandes îles pardonnent plus.'},
  {id:'survie',       group:'Hors-série', name:'Survie',              short:'Survie',         type:'mix',    view:'world',  survival:true, desc:'Drapeaux, capitales, pays sur la carte : une seule erreur et c’est fini. Le chrono raccourcit à chaque question.'},
  {id:'chrono',       group:'Hors-série', name:'Contre-la-montre',    short:'Chrono 60 s',    type:'choice', view:'world',  chrono:true, desc:'60 secondes, autant de drapeaux que possible. Quatre choix, pas de pause entre les questions.'},
  {id:'drapeaux-nom', group:'Drapeaux', name:'Drapeaux du monde',     short:'Drapeaux',       type:'type',   view:'world',  desc:'Un drapeau, un pays. Tape son nom avant la fin du chrono.'},
  {id:'drapeaux-eu',  group:'Drapeaux', name:'Drapeaux d’Europe',     short:'Drapeaux UE',    type:'type',   view:'europe', desc:'Bleu-blanc-rouge, mais dans quel ordre ? Les drapeaux de tous les pays d’Europe.'},
  {id:'drapeaux-qcm', group:'Drapeaux', name:'Quel drapeau ?',        short:'Drapeaux · QCM', type:'choice', view:'world',  desc:'Un pays, quatre drapeaux : choisis le bon. Les pièges se ressemblent de plus en plus.'},
  {id:'drapeaux-carte', group:'Drapeaux', name:'Drapeaux sur la carte', short:'Drapeaux · carte', type:'map', view:'world', desc:'Un drapeau s’affiche : clique sur son pays sur la carte du monde.'}
];
const modeById = id => MODES.find(m => m.id === id);

const REGIONS = [
  ['Île-de-France','Paris'],['Normandie','Rouen'],['Hauts-de-France','Lille'],['Grand Est','Strasbourg'],
  ['Bretagne','Rennes'],['Pays de la Loire','Nantes'],['Centre-Val de Loire','Orléans'],['Bourgogne-Franche-Comté','Dijon'],
  ['Nouvelle-Aquitaine','Bordeaux'],['Occitanie','Toulouse'],['Auvergne-Rhône-Alpes','Lyon'],
  ["Provence-Alpes-Côte d'Azur",'Marseille'],['Corse','Ajaccio']
].map(([name, cap], i) => ({key:'R' + i, name, cap}));

// [numéro, nom, niveau]
const DEPTS = [
  ['01','Ain',2],['02','Aisne',3],['03','Allier',3],['04','Alpes-de-Haute-Provence',3],['05','Hautes-Alpes',3],['06','Alpes-Maritimes',1],
  ['07','Ardèche',2],['08','Ardennes',2],['09','Ariège',3],['10','Aube',3],['11','Aude',3],['12','Aveyron',2],['13','Bouches-du-Rhône',1],
  ['14','Calvados',1],['15','Cantal',3],['16','Charente',3],['17','Charente-Maritime',2],['18','Cher',3],['19','Corrèze',3],
  ['2A','Corse-du-Sud',1],['2B','Haute-Corse',1],['21',"Côte-d'Or",2],['22',"Côtes-d'Armor",2],['23','Creuse',3],['24','Dordogne',2],
  ['25','Doubs',3],['26','Drôme',2],['27','Eure',3],['28','Eure-et-Loir',3],['29','Finistère',1],['30','Gard',2],['31','Haute-Garonne',1],
  ['32','Gers',3],['33','Gironde',1],['34','Hérault',1],['35','Ille-et-Vilaine',2],['36','Indre',3],['37','Indre-et-Loire',3],['38','Isère',1],
  ['39','Jura',2],['40','Landes',2],['41','Loir-et-Cher',3],['42','Loire',3],['43','Haute-Loire',3],['44','Loire-Atlantique',1],['45','Loiret',3],
  ['46','Lot',3],['47','Lot-et-Garonne',3],['48','Lozère',3],['49','Maine-et-Loire',3],['50','Manche',2],['51','Marne',2],['52','Haute-Marne',3],
  ['53','Mayenne',3],['54','Meurthe-et-Moselle',3],['55','Meuse',3],['56','Morbihan',2],['57','Moselle',2],['58','Nièvre',3],['59','Nord',1],
  ['60','Oise',3],['61','Orne',3],['62','Pas-de-Calais',1],['63','Puy-de-Dôme',2],['64','Pyrénées-Atlantiques',2],['65','Hautes-Pyrénées',3],
  ['66','Pyrénées-Orientales',2],['67','Bas-Rhin',1],['68','Haut-Rhin',2],['69','Rhône',1],['70','Haute-Saône',3],['71','Saône-et-Loire',3],
  ['72','Sarthe',3],['73','Savoie',2],['74','Haute-Savoie',1],['75','Paris',1],['76','Seine-Maritime',2],['77','Seine-et-Marne',2],
  ['78','Yvelines',2],['79','Deux-Sèvres',3],['80','Somme',2],['81','Tarn',3],['82','Tarn-et-Garonne',3],['83','Var',1],['84','Vaucluse',2],
  ['85','Vendée',2],['86','Vienne',3],['87','Haute-Vienne',3],['88','Vosges',2],['89','Yonne',3],['90','Territoire de Belfort',3],
  ['91','Essonne',2],['92','Hauts-de-Seine',2],['93','Seine-Saint-Denis',2],['94','Val-de-Marne',2],['95',"Val-d'Oise",2]
].map(([code, name, tier]) => ({code, name, tier}));
const DEPT_BY_NORM = new Map(DEPTS.map(d => [norm(d.name), d]));

// [nom, longitude, latitude, niveau]
const CITIES = [
  ['Paris',2.352,48.857,1],['Marseille',5.370,43.296,1],['Lyon',4.836,45.764,1],['Toulouse',1.444,43.605,1],['Nice',7.262,43.710,1],
  ['Nantes',-1.554,47.218,1],['Strasbourg',7.752,48.573,1],['Montpellier',3.877,43.611,1],['Bordeaux',-0.579,44.838,1],['Lille',3.057,50.629,1],
  ['Rennes',-1.678,48.117,1],['Reims',4.032,49.258,1],['Le Havre',0.108,49.494,1],['Brest',-4.486,48.390,1],['Grenoble',5.724,45.188,1],
  ['Dijon',5.041,47.322,1],['Rouen',1.099,49.443,1],['Ajaccio',8.738,41.919,1],['Clermont-Ferrand',3.087,45.778,1],['Tours',0.689,47.394,1],
  ['Orléans',1.909,47.902,1],['Metz',6.176,49.119,1],['Perpignan',2.895,42.699,1],['Toulon',5.928,43.124,1],['Caen',-0.370,49.183,1],
  ['Saint-Étienne',4.387,45.439,2],['Angers',-0.554,47.478,2],['Nîmes',4.360,43.837,2],['Le Mans',0.199,48.006,2],['Limoges',1.261,45.834,2],
  ['Besançon',6.024,47.238,2],['Amiens',2.296,49.894,2],['Pau',-0.370,43.295,2],['Avignon',4.806,43.949,2],['Mulhouse',7.336,47.750,2],
  ['Poitiers',0.340,46.580,2],['La Rochelle',-1.151,46.160,2],['Bayonne',-1.475,43.493,2],['Nancy',6.184,48.692,2],['Annecy',6.129,45.899,2],
  ['Calais',1.858,50.951,2],['Bastia',9.450,42.697,2],['Saint-Malo',-2.026,48.649,2],['Biarritz',-1.559,43.483,2],['Cannes',7.017,43.552,2],
  ['Lourdes',-0.046,43.095,2],['Chamonix',6.869,45.924,2],['Troyes',4.074,48.297,2],['Carcassonne',2.353,43.213,2],['Valence',4.892,44.933,2],
  ['Dunkerque',2.377,51.034,2],
  ['Cherbourg',-1.622,49.639,3],['Lorient',-3.370,47.748,3],['Vannes',-2.760,47.658,3],['Quimper',-4.102,47.996,3],['Saint-Brieuc',-2.765,48.514,3],
  ['Laval',-0.770,48.073,3],['Chartres',1.489,48.446,3],['Bourges',2.398,47.081,3],['Châteauroux',1.691,46.811,3],['Vichy',3.426,46.128,3],
  ['Aurillac',2.445,44.926,3],['Rodez',2.575,44.350,3],['Albi',2.148,43.929,3],['Montauban',1.355,44.018,3],['Agen',0.617,44.203,3],
  ['Périgueux',0.721,45.184,3],['Angoulême',0.156,45.649,3],['Niort',-0.459,46.323,3],['Brive-la-Gaillarde',1.533,45.159,3],['Tarbes',0.078,43.233,3],
  ['Béziers',3.215,43.344,3],['Arles',4.631,43.677,3],['Gap',6.079,44.559,3],['Digne-les-Bains',6.236,44.093,3],['Chambéry',5.917,45.566,3],
  ['Bourg-en-Bresse',5.226,46.205,3],['Mâcon',4.835,46.307,3],['Nevers',3.159,46.990,3],['Auxerre',3.570,47.798,3],['Épinal',6.450,48.172,3],
  ['Colmar',7.358,48.079,3],['Charleville-Mézières',4.720,49.773,3],['Beauvais',2.080,49.430,3],['Arras',2.781,50.291,3],['Évreux',1.151,49.024,3],
  ['Alençon',0.091,48.432,3],['Belfort',6.863,47.640,3],['Mende',3.500,44.518,3],['Foix',1.606,42.965,3],['Le Puy-en-Velay',3.885,45.043,3],
  ['Saint-Nazaire',-2.214,47.273,3],['Boulogne-sur-Mer',1.614,50.726,3]
].map(([name, lon, lat, tier]) => ({name, lon, lat, tier, region:null}));

const CONT = {EU:'Europe', AS:'Asie', AF:'Afrique', AM:'Amériques', OC:'Océanie'};
// [code ISO numérique, pays, capitale, continent, niveau, autres noms du pays, autres noms de la capitale]
const C_RAW = [
  ['250','France','Paris','EU',1],['276','Allemagne','Berlin','EU',1],['724','Espagne','Madrid','EU',1],['380','Italie','Rome','EU',1,0,['Roma']],
  ['826','Royaume-Uni','Londres','EU',1,['Angleterre','Grande-Bretagne','UK'],['London']],['620','Portugal','Lisbonne','EU',1,0,['Lisboa']],
  ['056','Belgique','Bruxelles','EU',1],['528','Pays-Bas','Amsterdam','EU',1,['Hollande']],['756','Suisse','Berne','EU',1,0,['Bern']],
  ['300','Grèce','Athènes','EU',1],['616','Pologne','Varsovie','EU',1],['643','Russie','Moscou','EU',1],['040','Autriche','Vienne','EU',1],
  ['372','Irlande','Dublin','EU',1],['752','Suède','Stockholm','EU',1],['578','Norvège','Oslo','EU',1],
  ['208','Danemark','Copenhague','EU',2],['246','Finlande','Helsinki','EU',2],['804','Ukraine','Kiev','EU',2,0,['Kyiv']],
  ['203','Tchéquie','Prague','EU',2,['République tchèque']],['348','Hongrie','Budapest','EU',2],['642','Roumanie','Bucarest','EU',2],
  ['352','Islande','Reykjavik','EU',2],['191','Croatie','Zagreb','EU',2],['100','Bulgarie','Sofia','EU',2],['688','Serbie','Belgrade','EU',2],
  ['442','Luxembourg','Luxembourg','EU',2],
  ['703','Slovaquie','Bratislava','EU',3],['705','Slovénie','Ljubljana','EU',3],['070','Bosnie-Herzégovine','Sarajevo','EU',3,['Bosnie']],
  ['008','Albanie','Tirana','EU',3],['499','Monténégro','Podgorica','EU',3],['807','Macédoine du Nord','Skopje','EU',3,['Macédoine']],
  ['n:Kosovo','Kosovo','Pristina','EU',3,0,['Prishtina']],['440','Lituanie','Vilnius','EU',3],['428','Lettonie','Riga','EU',3],
  ['233','Estonie','Tallinn','EU',3],['112','Biélorussie','Minsk','EU',3,['Bélarus']],['498','Moldavie','Chisinau','EU',3,0,['Kichinev']],
  ['470','Malte','La Valette','EU',3,0,['Valletta']],['196','Chypre','Nicosie','EU',3],['020','Andorre','Andorre-la-Vieille','EU',3,0,['Andorra la Vella']],
  ['438','Liechtenstein','Vaduz','EU',3],

  ['156','Chine','Pékin','AS',1,0,['Beijing']],['356','Inde','New Delhi','AS',1,0,['Delhi']],['392','Japon','Tokyo','AS',1],
  ['410','Corée du Sud','Séoul','AS',1,['Corée']],['764','Thaïlande','Bangkok','AS',1],['704','Vietnam','Hanoï','AS',1,['Viêt Nam']],
  ['360','Indonésie','Jakarta','AS',1],['792','Turquie','Ankara','AS',1],['682','Arabie saoudite','Riyad','AS',1,0,['Riyadh']],
  ['364','Iran','Téhéran','AS',2],['586','Pakistan','Islamabad','AS',2],['368','Irak','Bagdad','AS',2],['376','Israël','Jérusalem','AS',2],
  ['398','Kazakhstan','Astana','AS',2,0,['Nour-Soultan']],['496','Mongolie','Oulan-Bator','AS',2,0,['Ulaanbaatar']],
  ['608','Philippines','Manille','AS',2,0,['Manila']],['458','Malaisie','Kuala Lumpur','AS',2],['524','Népal','Katmandou','AS',2,0,['Kathmandu']],
  ['004','Afghanistan','Kaboul','AS',2,0,['Kabul']],['408','Corée du Nord','Pyongyang','AS',2],
  ['784','Émirats arabes unis','Abou Dabi','AS',2,['Émirats','EAU'],['Abu Dhabi','Abou Dhabi']],['050','Bangladesh','Dacca','AS',2,0,['Dhaka']],
  ['144','Sri Lanka','Colombo','AS',2,0,['Sri Jayawardenepura Kotte','Kotte']],['760','Syrie','Damas','AS',2],['422','Liban','Beyrouth','AS',2],
  ['702','Singapour','Singapour','AS',2],
  ['104','Birmanie','Naypyidaw','AS',3,['Myanmar'],['Naypyitaw','Nay Pyi Taw']],['116','Cambodge','Phnom Penh','AS',3],['418','Laos','Vientiane','AS',3],
  ['400','Jordanie','Amman','AS',3],['414','Koweït','Koweït','AS',3,0,['Kuwait']],['634','Qatar','Doha','AS',3],['512','Oman','Mascate','AS',3,0,['Muscat']],
  ['887','Yémen','Sanaa','AS',3],['048','Bahreïn','Manama','AS',3],['268','Géorgie','Tbilissi','AS',3,0,['Tbilisi']],
  ['051','Arménie','Erevan','AS',3,0,['Yerevan']],['031','Azerbaïdjan','Bakou','AS',3,0,['Baku']],['860','Ouzbékistan','Tachkent','AS',3,0,['Tashkent']],
  ['795','Turkménistan','Achgabat','AS',3,0,['Ashgabat']],['762','Tadjikistan','Douchanbé','AS',3,0,['Dushanbe']],
  ['417','Kirghizistan','Bichkek','AS',3,0,['Bishkek']],['064','Bhoutan','Thimphou','AS',3,0,['Thimphu']],
  ['096','Brunei','Bandar Seri Begawan','AS',3],['626','Timor oriental','Dili','AS',3,['Timor-Leste']],

  ['818','Égypte','Le Caire','AF',1,0,['Cairo']],['504','Maroc','Rabat','AF',1],['012','Algérie','Alger','AF',1],['788','Tunisie','Tunis','AF',1],
  ['710','Afrique du Sud','Pretoria','AF',1,0,['Tshwane']],['566','Nigeria','Abuja','AF',1,['Nigéria']],['404','Kenya','Nairobi','AF',1],
  ['450','Madagascar','Antananarivo','AF',1,0,['Tananarive']],['686','Sénégal','Dakar','AF',1],
  ['180','RD Congo','Kinshasa','AF',2,['RDC','République démocratique du Congo','Congo-Kinshasa']],['231','Éthiopie','Addis-Abeba','AF',2,0,['Addis Abeba']],
  ['384',"Côte d'Ivoire",'Yamoussoukro','AF',2],['120','Cameroun','Yaoundé','AF',2],['434','Libye','Tripoli','AF',2],['729','Soudan','Khartoum','AF',2],
  ['466','Mali','Bamako','AF',2],['288','Ghana','Accra','AF',2],['024','Angola','Luanda','AF',2],['834','Tanzanie','Dodoma','AF',2],
  ['508','Mozambique','Maputo','AF',2],
  ['706','Somalie','Mogadiscio','AF',3,0,['Mogadishu']],['562','Niger','Niamey','AF',3],['148','Tchad',"N'Djaména",'AF',3,0,['Ndjamena']],
  ['478','Mauritanie','Nouakchott','AF',3],['854','Burkina Faso','Ouagadougou','AF',3],['204','Bénin','Porto-Novo','AF',3],['768','Togo','Lomé','AF',3],
  ['324','Guinée','Conakry','AF',3],['624','Guinée-Bissau','Bissau','AF',3],['694','Sierra Leone','Freetown','AF',3],['430','Liberia','Monrovia','AF',3,['Libéria']],
  ['270','Gambie','Banjul','AF',3],['178','Congo','Brazzaville','AF',3,['République du Congo','Congo-Brazzaville']],['266','Gabon','Libreville','AF',3],
  ['226','Guinée équatoriale','Malabo','AF',3],['140','Centrafrique','Bangui','AF',3,['République centrafricaine']],
  ['728','Soudan du Sud','Djouba','AF',3,0,['Juba']],['232','Érythrée','Asmara','AF',3],['262','Djibouti','Djibouti','AF',3],
  ['800','Ouganda','Kampala','AF',3],['646','Rwanda','Kigali','AF',3],['108','Burundi','Gitega','AF',3],['454','Malawi','Lilongwe','AF',3],
  ['894','Zambie','Lusaka','AF',3],['716','Zimbabwe','Harare','AF',3],['516','Namibie','Windhoek','AF',3],['072','Botswana','Gaborone','AF',3],
  ['426','Lesotho','Maseru','AF',3],['748','Eswatini','Mbabane','AF',3,['Swaziland']],['480','Maurice','Port-Louis','AF',3,['Île Maurice']],
  ['132','Cap-Vert','Praia','AF',3],

  ['840','États-Unis','Washington','AM',1,['USA','Amérique'],['Washington DC']],['124','Canada','Ottawa','AM',1],['484','Mexique','Mexico','AM',1],
  ['076','Brésil','Brasília','AM',1],['032','Argentine','Buenos Aires','AM',1],['152','Chili','Santiago','AM',1,0,['Santiago du Chili']],
  ['604','Pérou','Lima','AM',1],['170','Colombie','Bogota','AM',1],['192','Cuba','La Havane','AM',1,0,['Havana']],
  ['862','Venezuela','Caracas','AM',2,['Vénézuela']],['068','Bolivie','Sucre','AM',2,0,['La Paz']],['218','Équateur','Quito','AM',2],
  ['858','Uruguay','Montevideo','AM',2],['600','Paraguay','Asuncion','AM',2],['332','Haïti','Port-au-Prince','AM',2],['388','Jamaïque','Kingston','AM',2],
  ['591','Panama','Panama','AM',2],['188','Costa Rica','San José','AM',2],
  ['320','Guatemala','Guatemala','AM',3,0,['Guatemala City']],['340','Honduras','Tegucigalpa','AM',3],['222','Salvador','San Salvador','AM',3,['El Salvador']],
  ['558','Nicaragua','Managua','AM',3],['084','Belize','Belmopan','AM',3],['214','République dominicaine','Saint-Domingue','AM',3,0,['Santo Domingo']],
  ['044','Bahamas','Nassau','AM',3],['780','Trinité-et-Tobago',"Port-d'Espagne",'AM',3,0,['Port of Spain']],['328','Guyana','Georgetown','AM',3],
  ['740','Suriname','Paramaribo','AM',3],

  ['036','Australie','Canberra','OC',1],['554','Nouvelle-Zélande','Wellington','OC',1],['598','Papouasie-Nouvelle-Guinée','Port Moresby','OC',2,['Papouasie']],
  ['242','Fidji','Suva','OC',3],['090','Îles Salomon','Honiara','OC',3,['Salomon']],['548','Vanuatu','Port-Vila','OC',3]
];
const COUNTRIES = C_RAW.map(([key, name, cap, cont, tier, nAl, cAl]) => ({key, name, cap, cont, tier, nameAl:nAl || [], capAl:cAl || [], f:null}));
const countryByKey = new Map(COUNTRIES.map(c => [c.key, c]));
/* Codes ISO alpha-2 (drapeaux) */
const ISO2 = {'250':'fr','276':'de','724':'es','380':'it','826':'gb','620':'pt','056':'be','528':'nl','756':'ch','300':'gr','616':'pl','643':'ru','040':'at','372':'ie','752':'se','578':'no','208':'dk','246':'fi','804':'ua','203':'cz','348':'hu','642':'ro','352':'is','191':'hr','100':'bg','688':'rs','442':'lu','703':'sk','705':'si','070':'ba','008':'al','499':'me','807':'mk','440':'lt','428':'lv','233':'ee','112':'by','498':'md','470':'mt','196':'cy','020':'ad','438':'li',
  '156':'cn','356':'in','392':'jp','410':'kr','764':'th','704':'vn','360':'id','792':'tr','682':'sa','364':'ir','586':'pk','368':'iq','376':'il','398':'kz','496':'mn','608':'ph','458':'my','524':'np','004':'af','408':'kp','784':'ae','050':'bd','144':'lk','760':'sy','422':'lb','702':'sg','104':'mm','116':'kh','418':'la','400':'jo','414':'kw','634':'qa','512':'om','887':'ye','048':'bh','268':'ge','051':'am','031':'az','860':'uz','795':'tm','762':'tj','417':'kg','064':'bt','096':'bn','626':'tl',
  '818':'eg','504':'ma','012':'dz','788':'tn','710':'za','566':'ng','404':'ke','450':'mg','686':'sn','180':'cd','231':'et','120':'cm','434':'ly','729':'sd','466':'ml','288':'gh','024':'ao','834':'tz','508':'mz','706':'so','562':'ne','148':'td','478':'mr','854':'bf','204':'bj','768':'tg','324':'gn','624':'gw','694':'sl','430':'lr','270':'gm','178':'cg','266':'ga','226':'gq','140':'cf','728':'ss','232':'er','262':'dj','800':'ug','646':'rw','108':'bi','454':'mw','894':'zm','716':'zw','516':'na','072':'bw','426':'ls','748':'sz','480':'mu','132':'cv',
  '840':'us','124':'ca','484':'mx','076':'br','032':'ar','152':'cl','604':'pe','170':'co','192':'cu','862':'ve','068':'bo','218':'ec','858':'uy','600':'py','332':'ht','388':'jm','591':'pa','188':'cr','320':'gt','340':'hn','222':'sv','558':'ni','084':'bz','214':'do','044':'bs','780':'tt','328':'gy','740':'sr','036':'au','554':'nz','598':'pg','242':'fj','090':'sb','548':'vu','384':'ci','n:Kosovo':'xk'};
const FLAG = key => ISO2[key] ? `https://cdn.jsdelivr.net/gh/lipis/flag-icons@7.2.3/flags/4x3/${ISO2[key]}.svg` : '';
/* Préfectures de métropole */
const PREF = {'01':'Bourg-en-Bresse','02':'Laon','03':'Moulins','04':'Digne-les-Bains','05':'Gap','06':'Nice','07':'Privas','08':'Charleville-Mézières','09':'Foix','10':'Troyes','11':'Carcassonne','12':'Rodez','13':'Marseille','14':'Caen','15':'Aurillac','16':'Angoulême','17':'La Rochelle','18':'Bourges','19':'Tulle','2A':'Ajaccio','2B':'Bastia',
  '21':'Dijon','22':'Saint-Brieuc','23':'Guéret','24':'Périgueux','25':'Besançon','26':'Valence','27':'Évreux','28':'Chartres','29':'Quimper','30':'Nîmes','31':'Toulouse','32':'Auch','33':'Bordeaux','34':'Montpellier','35':'Rennes','36':'Châteauroux','37':'Tours','38':'Grenoble','39':'Lons-le-Saunier','40':'Mont-de-Marsan',
  '41':'Blois','42':'Saint-Étienne','43':'Le Puy-en-Velay','44':'Nantes','45':'Orléans','46':'Cahors','47':'Agen','48':'Mende','49':'Angers','50':'Saint-Lô','51':'Châlons-en-Champagne','52':'Chaumont','53':'Laval','54':'Nancy','55':'Bar-le-Duc','56':'Vannes','57':'Metz','58':'Nevers','59':'Lille','60':'Beauvais',
  '61':'Alençon','62':'Arras','63':'Clermont-Ferrand','64':'Pau','65':'Tarbes','66':'Perpignan','67':'Strasbourg','68':'Colmar','69':'Lyon','70':'Vesoul','71':'Mâcon','72':'Le Mans','73':'Chambéry','74':'Annecy','75':'Paris','76':'Rouen','77':'Melun','78':'Versailles','79':'Niort','80':'Amiens',
  '81':'Albi','82':'Montauban','83':'Toulon','84':'Avignon','85':'La Roche-sur-Yon','86':'Poitiers','87':'Limoges','88':'Épinal','89':'Auxerre','90':'Belfort','91':'Évry-Courcouronnes','92':'Nanterre','93':'Bobigny','94':'Créteil','95':'Cergy'};
const PREF_AL = {'91':['Évry','Evry'], '95':['Pontoise','Cergy-Pontoise'], '08':['Charleville'], '51':['Châlons'], '43':['Le Puy']};
/* Monuments et sites (nom, lon, lat, niveau, lieu) */
const MONU_FR = [
  ['la tour Eiffel',2.2945,48.8584,1,'Paris'],['le Mont-Saint-Michel',-1.5115,48.6361,1,'Manche'],['le château de Versailles',2.1204,48.8049,1,'Yvelines'],['le pont du Gard',4.5354,43.9475,1,'Gard'],
  ['la cité de Carcassonne',2.3634,43.2063,1,'Aude'],['le château de Chambord',1.5171,47.6163,1,'Loir-et-Cher'],['la dune du Pilat',-1.2130,44.5893,1,'Gironde'],['le viaduc de Millau',3.0225,44.0775,1,'Aveyron'],
  ['le mont Blanc',6.8652,45.8326,1,'Haute-Savoie'],['les plages du Débarquement',-0.8600,49.3700,1,'Calvados'],['Disneyland Paris',2.7836,48.8722,1,'Seine-et-Marne'],
  ['le palais des Papes',4.8075,43.9508,2,'Avignon'],['la cathédrale de Strasbourg',7.7509,48.5818,2,'Bas-Rhin'],['les gorges du Verdon',6.3300,43.7600,2,'Alpes-de-Haute-Provence'],['la grotte de Lascaux',1.1755,45.0539,2,'Dordogne'],
  ['la cathédrale de Reims',4.0341,49.2537,2,'Marne'],['les falaises d’Étretat',0.2063,49.7076,2,'Seine-Maritime'],['le château de Chenonceau',1.0703,47.3249,2,'Indre-et-Loire'],['les arènes de Nîmes',4.3597,43.8349,2,'Gard'],
  ['le puy de Dôme',2.9644,45.7725,2,'Puy-de-Dôme'],['Notre-Dame-de-la-Garde',5.3713,43.2840,2,'Marseille'],['le lac d’Annecy',6.1700,45.8500,2,'Haute-Savoie'],
  ['la pointe du Raz',-4.7395,48.0390,3,'Finistère'],['le sanctuaire de Lourdes',-0.0573,43.0977,3,'Hautes-Pyrénées'],['les calanques de Marseille',5.4500,43.2100,3,'Bouches-du-Rhône'],['le cirque de Gavarnie',-0.0094,42.7334,3,'Hautes-Pyrénées'],
  ['Fort Boyard',-1.2139,45.9997,3,'Charente-Maritime'],['le Futuroscope',0.3683,46.6697,3,'Vienne'],['le château du Haut-Kœnigsbourg',7.3446,48.2495,3,'Bas-Rhin'],['le pont de Normandie',0.2741,49.4344,3,'Seine-Maritime'],
  ['Rocamadour',1.6176,44.7993,3,'Lot'],['Saint-Émilion',-0.1557,44.8940,3,'Gironde'],['l’aiguille du Midi',6.8874,45.8786,3,'Haute-Savoie'],['la cathédrale de Chartres',1.4876,48.4478,3,'Eure-et-Loir'],['la baie de Somme',1.6000,50.2200,3,'Somme']
].map(([name, lon, lat, tier, where]) => ({name, lon, lat, tier, where}));
const MONU_W = [
  ['la statue de la Liberté',-74.0445,40.6892,1,'États-Unis'],['le Colisée',12.4922,41.8902,1,'Italie'],['le Taj Mahal',78.0421,27.1751,1,'Inde'],['la Grande Muraille',116.0167,40.3594,1,'Chine'],
  ['les pyramides de Gizeh',31.1342,29.9792,1,'Égypte'],['le Machu Picchu',-72.5450,-13.1631,1,'Pérou'],['le Christ Rédempteur',-43.2105,-22.9519,1,'Brésil'],['l’opéra de Sydney',151.2153,-33.8568,1,'Australie'],
  ['Big Ben',-0.1246,51.5007,1,'Royaume-Uni'],['la Sagrada Família',2.1744,41.4036,1,'Espagne'],['le Burj Khalifa',55.2744,25.1972,1,'Émirats arabes unis'],['le mont Fuji',138.7274,35.3606,1,'Japon'],
  ['l’Acropole',23.7257,37.9715,1,'Grèce'],['le Golden Gate',-122.4783,37.8199,1,'États-Unis'],['l’Everest',86.9250,27.9881,1,'Népal · Chine'],
  ['Petra',35.4444,30.3285,2,'Jordanie'],['Angkor Vat',103.8670,13.4125,2,'Cambodge'],['Chichén Itzá',-88.5686,20.6843,2,'Mexique'],['la place Rouge',37.6208,55.7539,2,'Russie'],
  ['la tour de Pise',10.3966,43.7230,2,'Italie'],['le mont Rushmore',-103.4591,43.8791,2,'États-Unis'],['les chutes du Niagara',-79.0742,43.0799,2,'Canada · États-Unis'],['le Grand Canyon',-112.1129,36.1069,2,'États-Unis'],
  ['le Kilimandjaro',37.3556,-3.0674,2,'Tanzanie'],['Uluru',131.0369,-25.3444,2,'Australie'],['Stonehenge',-1.8262,51.1789,2,'Royaume-Uni'],['Sainte-Sophie',28.9800,41.0086,2,'Turquie'],['la Cité interdite',116.3972,39.9169,2,'Chine'],
  ['les moaï de l’île de Pâques',-109.3497,-27.1127,3,'Chili'],['les chutes Victoria',25.8572,-17.9243,3,'Zambie · Zimbabwe'],['les chutes d’Iguazú',-54.4367,-25.6953,3,'Argentine · Brésil'],['l’Alhambra',-3.5881,37.1761,3,'Espagne'],
  ['le château de Neuschwanstein',10.7498,47.5576,3,'Allemagne'],['Borobudur',110.2038,-7.6079,3,'Indonésie'],['la baie d’Ha Long',107.1839,20.9101,3,'Vietnam'],['la montagne de la Table',18.4039,-33.9628,3,'Afrique du Sud'],
  ['le salar d’Uyuni',-67.4891,-20.1338,3,'Bolivie'],['l’Atomium',4.3417,50.8949,3,'Belgique'],['la Cappadoce',34.8300,38.6400,3,'Turquie'],['les pyramides de Teotihuacan',-98.8433,19.6925,3,'Mexique']
].map(([name, lon, lat, tier, where]) => ({name, lon, lat, tier, where}));
/* Sommets et volcans (nom, lon, lat, niveau, lieu) */
const PEAKS = [
  ['le mont Blanc',6.8652,45.8326,1,'France · Italie'],['l’Everest',86.9250,27.9881,1,'Népal · Chine'],['le Kilimandjaro',37.3556,-3.0674,1,'Tanzanie'],['le mont Fuji',138.7274,35.3606,1,'Japon'],
  ['l’Etna',14.9934,37.7510,1,'Sicile, Italie'],['le Vésuve',14.4260,40.8210,1,'Italie'],['l’Aconcagua',-70.0109,-32.6532,1,'Argentine'],['le Teide',-16.6425,28.2723,1,'Canaries, Espagne'],
  ['le mont Olympe',22.3583,40.0859,1,'Grèce'],['le Cervin',7.6586,45.9763,1,'Suisse · Italie'],['le piton de la Fournaise',55.7089,-21.2444,1,'La Réunion'],
  ['le Denali',-151.0074,63.0692,2,'Alaska, États-Unis'],['l’Elbrouz',42.4392,43.3499,2,'Russie'],['le K2',76.5133,35.8825,2,'Pakistan · Chine'],['le mont Ventoux',5.2786,44.1741,2,'France'],
  ['le Popocatépetl',-98.6223,19.0225,2,'Mexique'],['le Mauna Kea',-155.4681,19.8207,2,'Hawaï, États-Unis'],['le Stromboli',15.2130,38.7890,2,'Italie'],['le mont Sinaï',33.9754,28.5394,2,'Égypte'],['la montagne Pelée',-61.1650,14.8094,2,'Martinique'],
  ['le mont Ararat',44.2983,39.7016,3,'Turquie'],['le Chimborazo',-78.8175,-1.4693,3,'Équateur'],['le mont Kenya',37.3082,-0.1521,3,'Kenya'],['l’Aoraki / mont Cook',170.1418,-43.5950,3,'Nouvelle-Zélande'],
  ['le Krakatoa',105.4230,-6.1020,3,'Indonésie'],['le pic du Midi de Bigorre',0.1427,42.9369,3,'France'],['le mont Saint Helens',-122.1944,46.1912,3,'États-Unis'],['l’Annapurna',83.8203,28.5961,3,'Népal'],
  ['l’Eyjafjallajökull',-19.6133,63.6314,3,'Islande'],['le Cotopaxi',-78.4370,-0.6838,3,'Équateur'],['le puy de Sancy',2.8143,45.5283,3,'France']
].map(([name, lon, lat, tier, where]) => ({name, lon, lat, tier, where}));
/* Îles (nom, lon, lat, niveau, lieu, rayon approximatif en km) */
const ISLANDS = [
  ['Madagascar',46.87,-19.0,1,'océan Indien',400],['l’Islande',-18.7,64.96,1,'Atlantique Nord',200],['le Groenland',-41.0,72.0,1,'Danemark',900],['la Sicile',14.15,37.6,1,'Italie',100],
  ['la Corse',9.10,42.15,1,'France',70],['la Crète',24.9,35.2,1,'Grèce',90],['la Sardaigne',9.0,40.1,1,'Italie',100],['Cuba',-79.5,21.6,1,'Caraïbes',300],
  ['le Sri Lanka',80.7,7.87,1,'océan Indien',120],['la Tasmanie',146.6,-42.0,1,'Australie',150],['Hawaï (Grande Île)',-155.5,19.6,1,'États-Unis',60],
  ['Bornéo',114.0,1.0,2,'Asie du Sud-Est',500],['la Nouvelle-Calédonie',165.6,-21.3,2,'France',150],['La Réunion',55.53,-21.12,2,'France',30],['Bali',115.19,-8.41,2,'Indonésie',50],
  ['Malte',14.44,35.9,2,'Méditerranée',15],['Chypre',33.2,35.0,2,'Méditerranée',100],['Majorque',2.98,39.6,2,'Baléares, Espagne',50],['Tahiti',-149.43,-17.65,2,'Polynésie française',25],['la Martinique',-61.02,14.64,2,'France',30],
  ['Zanzibar',39.3,-6.13,3,'Tanzanie',40],['les Galápagos',-90.35,-0.65,3,'Équateur',80],['la Guadeloupe',-61.55,16.25,3,'France',35],['le Spitzberg',17.0,78.6,3,'Norvège',200],
  ['Sakhaline',142.9,50.7,3,'Russie',300],['Hokkaido',142.8,43.3,3,'Japon',180],['la Terre de Feu',-68.5,-54.0,3,'Argentine · Chili',200],['Socotra',53.85,12.5,3,'Yémen',70],
  ['l’île de Pâques',-109.35,-27.11,3,'Chili',15],['Mayotte',45.15,-12.8,3,'France',15],['Belle-Île-en-Mer',-3.18,47.33,3,'France',12],['Jersey',-2.13,49.21,3,'îles Anglo-Normandes',10]
].map(([name, lon, lat, tier, where, r]) => ({name, lon, lat, tier, where, r}));
/* Données dans la langue du joueur (les anciens noms restent acceptés en réponse) */
if (L10N){
  const P = L10N.places || {}, N = L10N.names || {}, K = L10N.caps || {}, NA = L10N.namesAl || {}, KA = L10N.capsAl || {};
  COUNTRIES.forEach(c => {
    const n = N[c.key], k = K[c.key];
    if (n && n !== c.name){ c.nameAl = [c.name, ...c.nameAl, ...(NA[c.key] || [])]; c.name = n; }
    if (k && k !== c.cap){ c.capAl = [c.cap, ...c.capAl, ...(KA[c.key] || [])]; c.cap = k; }
  });
  [MONU_FR, MONU_W, PEAKS, ISLANDS].forEach(list => list.forEach(m => { if (P[m.name]) m.name = P[m.name]; if (P[m.where]) m.where = P[m.where]; }));
}
/* Silhouette d'un pays (on garde les grandes îles, on enlève les territoires lointains minuscules) */
function shapeSVG(f, w = 150, h = 110){
  let g = f.geometry;
  if (g && g.type === 'MultiPolygon'){
    const polys = g.coordinates.map(c => ({c, a:d3.geoArea({type:'Polygon', coordinates:c})}));
    const mx = Math.max(...polys.map(p => p.a));
    const main = polys.reduce((a, b) => b.a > a.a ? b : a);
    const c0 = d3.geoCentroid({type:'Polygon', coordinates:main.c});
    g = {type:'MultiPolygon', coordinates:polys.filter(p => p.a >= mx * .06 && d3.geoDistance(c0, d3.geoCentroid({type:'Polygon', coordinates:p.c})) < .5).map(p => p.c)};
  }
  const ff = {type:'Feature', geometry:g};
  const c = d3.geoCentroid(ff);
  const pr = d3.geoAzimuthalEqualArea().rotate([-c[0], -c[1]]).fitExtent([[6, 6], [w - 6, h - 6]], ff);
  return `<svg class="q-shape" viewBox="0 0 ${w} ${h}" aria-label="Silhouette du pays"><path d="${d3.geoPath(pr)(ff)}"/></svg>`;
}
const CAPITAL_DOTS = [[2.35,48.86],[139.69,35.69],[-47.88,-15.79],[31.24,30.04],[149.13,-35.28],[-75.70,45.42],[77.21,28.61],[-58.38,-34.60],[-77.04,-12.05],[37.62,55.75],[28.05,-26.2],[100.5,13.75]];

/* =====================================================================
   Chargement des cartes
   ===================================================================== */
const URLS = {
  land:  'https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/land-110m.json/+esm',
  world: 'https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/countries-50m.json/+esm',
  fr:    'https://cdn.jsdelivr.net/npm/@highcharts/map-collection@2.3.0/countries/fr/fr-all.topo.json/+esm',
  dep:   'https://cdn.jsdelivr.net/npm/@highcharts/map-collection@2.3.0/countries/fr/fr-all-all.topo.json/+esm'
};
const GEO = {land:null, world:[], byKey:new Map(), regions:[], frFC:null, frOutline:null, ready:false, error:null};

function rewind(f){
  const g = f && f.geometry; if (!g) return f;
  const fix = poly => d3.geoArea({type:'Polygon', coordinates:poly}) > 2 * Math.PI ? poly.map(r => r.slice().reverse()) : poly;
  if (g.type === 'Polygon') g.coordinates = fix(g.coordinates);
  else if (g.type === 'MultiPolygon') g.coordinates = g.coordinates.map(fix);
  return f;
}
const featKey = f => (f.id != null && f.id !== '' && !isNaN(+f.id)) ? String(+f.id).padStart(3, '0') : 'n:' + (f.properties && f.properties.name);

const landP = import(URLS.land).then(m => { const t = m.default; GEO.land = topojson.feature(t, t.objects.land); return GEO.land; });
const geoP = Promise.all([import(URLS.world), import(URLS.fr)]).then(([wm, fm]) => {
  const wt = wm.default, ft = fm.default;
  GEO.world = topojson.feature(wt, wt.objects.countries).features.filter(f => featKey(f) !== '010');
  GEO.world.forEach(f => { f.k = featKey(f); GEO.byKey.set(f.k, f); });
  COUNTRIES.forEach(c => { c.f = GEO.byKey.get(c.key) || null; });

  const obj = ft.objects[Object.keys(ft.objects)[0]];
  const feats = topojson.feature(ft, obj).features;
  const wanted = new Set(REGIONS.map(r => norm(r.name)));
  REGIONS.forEach(r => {
    const f = feats.find(x => x.properties && norm(x.properties.name) === norm(r.name));
    if (f){ r.f = rewind(f); f.k = r.key; }
  });
  GEO.regions = REGIONS.filter(r => r.f);
  const geoms = obj.geometries.filter(g => g.properties && wanted.has(norm(g.properties.name)));
  GEO.frOutline = rewind({type:'Feature', geometry:topojson.merge(ft, geoms)});
  GEO.frFC = {type:'FeatureCollection', features:GEO.regions.map(r => r.f)};
  CITIES.forEach(c => { const r = GEO.regions.find(r => d3.geoContains(r.f, [c.lon, c.lat])); c.region = r ? r.name : null; });
  GEO.ready = true;
  return GEO;
}).catch(e => { GEO.error = e; throw e; });
geoP.catch(() => {});
landP.catch(() => {});

let depP = null;
function loadDeps(){
  if (depP) return depP;
  depP = geoP.then(() => import(URLS.dep)).then(m => {
    const t = m.default, obj = t.objects[Object.keys(t.objects)[0]];
    const geoms = obj.geometries.filter(g => (g.type === 'Polygon' || g.type === 'MultiPolygon') && g.properties);
    const feats = topojson.feature(t, {type:'GeometryCollection', geometries:geoms}).features.map(rewind);
    const metro = [], metroGeoms = [];
    feats.forEach((f, i) => {
      const c = d3.geoCentroid(f);
      if (c[0] < -6 || c[0] > 10 || c[1] < 41 || c[1] > 52) return;
      const rawName = String(f.properties.name || '').replace(/č/g, 'è').replace(/Č/g, 'È');
      const info = DEPT_BY_NORM.get(norm(rawName));
      const reg = REGIONS.find(r => norm(r.name) === norm(f.properties.region || ''));
      f.k = 'D' + i;
      metro.push({key:f.k, f, name:info ? info.name : rawName, code:info ? info.code : '', tier:info ? info.tier : 3, region:reg ? reg.name : (f.properties.region || '')});
      metroGeoms.push(geoms[i]);
    });
    GEO.deps = metro;
    return metro;
  });
  depP.catch(() => { depP = null; });
  return depP;
}

function nearestOnFeature(f, p){
  let best = Infinity, bp = null;
  const g = f.geometry;
  const polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
  for (const poly of polys) for (const ring of poly) for (const c of ring){
    const d = d3.geoDistance(p, c);
    if (d < best){ best = d; bp = c; }
  }
  return {d:best * R_EARTH, pt:bp};
}

/* =====================================================================
   Emblèmes de rang (SVG)
   ===================================================================== */
let EID = 0;
function starPts(n, R, r, cx = 50, cy = 50, rot = -90){
  const pts = [];
  for (let i = 0; i < n * 2; i++){
    const a = (rot * Math.PI / 180) + i * Math.PI / n, rr = i % 2 ? r : R;
    pts.push((cx + rr * Math.cos(a)).toFixed(1) + ',' + (cy + rr * Math.sin(a)).toFixed(1));
  }
  return pts.join(' ');
}
/* Emblèmes de compétition : métal biseauté, ailes, gemme, couronne selon le rang.
   m = 4 teintes de métal (clair, moyen, sombre, reflet), g = gemme. */
/* Emblèmes : la progression d'un explorateur, un instrument par rang */
const MEDALS = [
  {sym:'La Boussole',       mean:'Tu trouves ton nord.',                  m:['#FFE0BE','#D08A4E','#6A3413','#F3B37B'], frame:'coin'},
  {sym:'La Longue-vue',     mean:'Tu vois plus loin que l’horizon.',       m:['#FFFFFF','#C9D2DF','#5F6B80','#EEF2F8'], frame:'milled'},
  {sym:'Le Sextant',        mean:'Tu fais le point grâce aux étoiles.',    m:['#FFF6C0','#F2BA2A','#8A5806','#FFE07A'], frame:'rose'},
  {sym:'La Rose des vents', mean:'Toutes les directions t’obéissent.',     m:['#E6FFFA','#5FD6C6','#125E58','#B0F5EC'], frame:'octo'},
  {sym:'La Sphère armillaire', mean:'Tu comprends la mécanique du monde.', m:['#EAF3FF','#6AA8FF','#163A99','#B6D6FF'], frame:'gem'},
  {sym:'La Caravelle',      mean:'Tu pars là où la carte s’arrête.',       m:['#F3E7FF','#A877FF','#42179A','#D8BEFF'], frame:'laurel'},
  {sym:'L’Étoile polaire',  mean:'Les autres se guident sur toi.',         m:['#FFE4EB','#FF5283','#7C0C2E','#FFA3BA'], frame:'star'},
  {sym:'Atlas',             mean:'Tu portes le monde sur tes épaules.',    m:['#FFF8C8','#FFB21F','#A43400','#FFE485'], frame:'sun'}
];
const TIERS = MEDALS;
const PT = (n, ro, ri, cx = 50, cy = 50, rot = -90) => Array.from({length:n * 2}, (_, k) => { const a = (rot + k * 180 / n) * Math.PI / 180, r = k % 2 ? ri : ro; return (cx + r * Math.cos(a)).toFixed(1) + ',' + (cy + r * Math.sin(a)).toFixed(1); }).join(' ');
const POLY = (n, r, rot = -90) => Array.from({length:n}, (_, k) => { const a = (rot + k * 360 / n) * Math.PI / 180; return (50 + r * Math.cos(a)).toFixed(1) + ',' + (50 + r * Math.sin(a)).toFixed(1); }).join(' ');
function glyph(i, ink, acc){
  const W = '#fff', st = `stroke="${W}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" fill="none"`;
  switch (i){
    case 0: return `<circle cx="50" cy="50" r="19" ${st}/><path d="M50 26v5M50 69v5M26 50h5M69 50h5" ${st}/><path d="M50 33 L56 50 L50 67 L44 50Z" fill="${W}"/><path d="M50 33 L56 50 L44 50Z" fill="#FF5A4E"/><circle cx="50" cy="50" r="2.6" fill="${ink}"/>`;
    case 1: return `<g transform="rotate(-26 50 48)"><rect x="25" y="42" width="17" height="12" rx="2" fill="${W}"/><rect x="41" y="40.5" width="19" height="15" rx="2" fill="${W}"/><rect x="59" y="38.5" width="13" height="19" rx="2.5" fill="${acc}" stroke="${W}" stroke-width="2"/><path d="M27 48h13M43 48h15" stroke="${ink}" stroke-width="1.4" opacity=".5"/></g><path d="M51 58 L40 76 M51 58 L51 78 M51 58 L62 76" ${st}/>`;
    case 2: return `<path d="M50 25 L31 66 M50 25 L69 66" ${st}/><path d="M31 66 A40 40 0 0 0 69 66" ${st}/><path d="M31 66 A40 40 0 0 0 69 66" stroke="${W}" stroke-width="7" stroke-dasharray="1 3.2" fill="none" opacity=".7"/><path d="M50 25 L60 69" stroke="${acc}" stroke-width="3" stroke-linecap="round"/><rect x="45" y="20" width="10" height="7" rx="1.5" fill="${W}"/><rect x="33" y="40" width="11" height="5" rx="1.5" fill="${W}" transform="rotate(-20 38 42)"/>`;
    case 3: return `<polygon points="${PT(4, 15, 4, 50, 50, -45)}" fill="${W}" opacity=".45"/><polygon points="${PT(4, 26, 6.5)}" fill="${W}"/><path d="M50 24 L56.5 50 L50 76Z M24 50 L50 43.5 L76 50Z" fill="${acc}" opacity=".9"/><circle cx="50" cy="50" r="3" fill="${ink}"/>`;
    case 4: return `<circle cx="50" cy="48" r="19" ${st}/><ellipse cx="50" cy="48" rx="19" ry="6.5" ${st} transform="rotate(-22 50 48)"/><ellipse cx="50" cy="48" rx="6.5" ry="19" ${st}/><path d="M40 25 L60 71" stroke="${acc}" stroke-width="2.6" stroke-linecap="round"/><circle cx="50" cy="48" r="4.5" fill="${acc}"/><path d="M42 76 H58 M50 67 V76" ${st}/>`;
    case 5: return `<path d="M50 28 V62" ${st}/><path d="M50 27 L60 29.5 L50 32Z" fill="#FF5A4E"/><path d="M52 33 Q68 39 52 46Z M52 48 Q71 54 52 61Z" fill="${W}"/><path d="M48 36 Q35 44 48 54Z" fill="${acc}"/><path d="M27 62 H73 L65 72 H35Z" fill="${W}"/><path d="M26 78 q6 -4 12 0 t12 0 t12 0 t12 0" ${st} stroke-width="2"/>`;
    case 6: return `<path d="M34 70 L40 62 L48 64 L56 58 L62 61" stroke="${W}" stroke-width="1.2" stroke-dasharray="2 2.5" fill="none" opacity=".75"/>${[[34,70],[40,62],[48,64],[56,58],[62,61]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.8" fill="${W}"/>`).join('')}<polygon points="${PT(4, 25, 4.5, 50, 40)}" fill="${W}"/><polygon points="${PT(4, 11, 3, 50, 40, -45)}" fill="${acc}"/>`;
    default: return `<circle cx="50" cy="38" r="15" fill="${acc}" stroke="${W}" stroke-width="2.4"/><ellipse cx="50" cy="38" rx="6" ry="15" fill="none" stroke="${W}" stroke-width="1.6"/><path d="M35 38 H65" stroke="${W}" stroke-width="1.6"/><circle cx="50" cy="61" r="4.6" fill="${W}"/><path d="M33 52 Q37 67 44 67 H56 Q63 67 67 52" ${st}/><path d="M44 67 L41 80 M56 67 L59 80" ${st}/>`;
  }
}
function emblem(i, div = 0){
  const T = MEDALS[i] || MEDALS[0], id = 'em' + (EID++);
  const [m0, m1, m2, m3] = T.m, ink = '#0B2620';
  const defs = `<defs>
    <linearGradient id="${id}m" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${m0}"/><stop offset=".45" stop-color="${m1}"/><stop offset="1" stop-color="${m2}"/></linearGradient>
    <radialGradient id="${id}f" cx=".4" cy=".32" r=".8"><stop offset="0" stop-color="${m1}"/><stop offset=".55" stop-color="${m2}"/><stop offset="1" stop-color="${ink}"/></radialGradient>
    <linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/></linearGradient>
    <linearGradient id="${id}p" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFF6B0"/><stop offset=".33" stop-color="#FFB21F"/><stop offset=".66" stop-color="#FF5283"/><stop offset="1" stop-color="#8FE3C0"/></linearGradient>
  </defs>`;
  const M = `url(#${id}m)`, F = `url(#${id}f)`, S = `url(#${id}s)`;
  let back = '', frame = '', face = '', top = '';
  const coin = (r = 40, rf = 32) => { frame = `<circle cx="50" cy="50" r="${r}" fill="${M}" stroke="${m3}" stroke-width="1.5"/>`; face = `<circle cx="50" cy="50" r="${rf}" fill="${F}" stroke="${m3}" stroke-opacity=".7" stroke-width="1.5"/>`; };
  switch (T.frame){
    case 'coin': coin(); break;
    case 'milled': coin(39, 31); back = `<polygon points="${PT(36, 44, 40)}" fill="${M}" stroke="${m2}" stroke-width=".8"/>`; break;
    case 'rose': coin(37, 30); back = `<polygon points="${PT(8, 50, 30)}" fill="${M}" stroke="${m2}" stroke-width="1" opacity=".95"/>`; break;
    case 'octo': frame = `<polygon points="${POLY(8, 43, -67.5)}" fill="${M}" stroke="${m3}" stroke-width="1.5"/>`; face = `<polygon points="${POLY(8, 34, -67.5)}" fill="${F}" stroke="${m3}" stroke-opacity=".7" stroke-width="1.5"/>`; back = `<polygon points="${PT(4, 52, 30, 50, 50, -90)}" fill="${M}" opacity=".7"/>`; break;
    case 'gem': frame = `<polygon points="50,4 90,30 78,90 22,90 10,30" fill="${M}" stroke="${m3}" stroke-width="1.5" stroke-linejoin="round"/><path d="M50 4 L50 18 M90 30 L77 36 M78 90 L68 79 M22 90 L32 79 M10 30 L23 36" stroke="${m0}" stroke-width="1.2" opacity=".8"/>`; face = `<circle cx="50" cy="52" r="29" fill="${F}" stroke="${m3}" stroke-opacity=".7" stroke-width="1.5"/>`; break;
    case 'laurel': {
      coin(37, 30);
      let lv = '';
      for (let k = 0; k < 7; k++){ const a = (120 + k * 17) * Math.PI / 180, x = 50 + 45 * Math.cos(a), y = 50 + 45 * Math.sin(a), rot = (120 + k * 17) + 90;
        lv += `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="3.4" ry="8" transform="rotate(${rot - 25} ${x.toFixed(1)} ${y.toFixed(1)})"/>`; }
      back = `<g fill="${M}" stroke="${m2}" stroke-width=".8">${lv}<g transform="translate(100 0) scale(-1 1)">${lv}</g></g><path d="M34 84 L26 102 L34 97 L38 104 L44 88Z M66 84 L74 102 L66 97 L62 104 L56 88Z" fill="${m1}" stroke="${m2}" stroke-width="1"/>`;
      break; }
    case 'star': frame = `<polygon points="${PT(8, 47, 36, 50, 50, -90)}" fill="${M}" stroke="${m3}" stroke-width="1.5" stroke-linejoin="round"/>`; face = `<circle cx="50" cy="50" r="30" fill="${F}" stroke="${m3}" stroke-opacity=".7" stroke-width="1.5"/>`;
      back = `<g class="e-rays" opacity=".55"><polygon points="${PT(8, 58, 20, 50, 50, -67.5)}" fill="${M}"/></g>`; break;
    default: {
      frame = `<polygon points="${PT(8, 46, 36, 50, 50, -90)}" fill="${M}" stroke="url(#${id}p)" stroke-width="2.5" stroke-linejoin="round"/>`; face = `<circle cx="50" cy="50" r="30" fill="${F}" stroke="url(#${id}p)" stroke-width="2"/>`;
      let r = ''; for (let k = 0; k < 24; k++){ const a = k * Math.PI / 12, a1 = a - .06, a2 = a + .06;
        r += `<path d="M${(50 + 30 * Math.cos(a1)).toFixed(1)} ${(50 + 30 * Math.sin(a1)).toFixed(1)} L${(50 + (k % 2 ? 56 : 64) * Math.cos(a)).toFixed(1)} ${(50 + (k % 2 ? 56 : 64) * Math.sin(a)).toFixed(1)} L${(50 + 30 * Math.cos(a2)).toFixed(1)} ${(50 + 30 * Math.sin(a2)).toFixed(1)}Z"/>`; }
      back = `<g class="e-rays" fill="url(#${id}p)" opacity=".8">${r}</g>`;
      top = [36, 50, 64].map((x, k) => `<polygon points="${PT(5, k === 1 ? 7 : 5, k === 1 ? 3 : 2.2, x, k === 1 ? -6 : -1)}" fill="${m0}" stroke="${m2}" stroke-width=".8"/>`).join('');
    }
  }
  let pips = '';
  if (div){ const filled = 4 - div; for (let k = 0; k < 3; k++){ const x = 38 + k * 12; pips += `<path d="M${x} 99 L${x + 4.5} 103.5 L${x} 108 L${x - 4.5} 103.5 Z" fill="${k < filled ? m1 : ink}" stroke="${m0}" stroke-width="1.2"/>`; } }
  const shine = T.frame === 'gem' ? `<polygon points="50,4 90,30 78,90 22,90 10,30" fill="${S}"/>` : T.frame === 'octo' ? `<polygon points="${POLY(8, 43, -67.5)}" fill="${S}"/>` : T.frame === 'star' || T.frame === 'sun' ? `<polygon points="${PT(8, 46, 36)}" fill="${S}"/>` : `<circle cx="50" cy="50" r="38" fill="${S}"/>`;
  return `<svg class="emblem t${i}" viewBox="-14 -16 128 130" role="img" aria-label="${RANKS[i] ? RANKS[i].n : ''} · ${T.sym}">${defs}${back}${frame}${face}${glyph(i, ink, m3)}<g pointer-events="none">${shine}</g>${top}${pips}</svg>`;
}

function rankFull(score){
  const i = rankIdx(score), r = RANKS[i], nx = RANKS[i + 1];
  let div = 0;
  if (i <= 4 && nx){ const f = (score - r.min) / (nx.min - r.min); div = f < 1 / 3 ? 3 : f < 2 / 3 ? 2 : 1; }
  return {i, div, name:r.n + (div ? ' ' + ['', 'I', 'II', 'III'][div] : '')};
}
/* Saisons : remise à zéro automatique tous les 3 mois.
   Saison 1 : lancement → 1er mars 2027. Ensuite une saison commence le 1er mars, juin, septembre et décembre (heure de Paris).
   Aucun serveur : chaque navigateur calcule la saison à partir de la date. */
function seasonStart(n){ return n <= 1 ? Date.UTC(2026, 10, 1) : Date.UTC(2027, 2 + 3 * (n - 2), 1) - 3600e3; }
function seasonAt(t){ let n = 1; while (t >= seasonStart(n + 1)) n++; return n; }
const SEASON_NUM = seasonAt(Date.now());
const SEASON_END = seasonStart(SEASON_NUM + 1);
const SEASON = 'Saison ' + SEASON_NUM;
function seasonLeft(){
  const ms = SEASON_END - Date.now(), d = Math.floor(ms / 864e5);
  if (d >= 2) return `encore ${d} jours`;
  const h = Math.max(1, Math.ceil(ms / 36e5));
  return d >= 1 ? 'encore 1 jour' : `encore ${h} h`;
}
const seasonEndLabel = () => new Date(SEASON_END + 3600e3).toLocaleDateString('fr-FR', {day:'numeric', month:'long', year:'numeric'});
function titleHTML(ri, season = SEASON_NUM){ return ri >= 5 ? `<span class="ptitle t${ri}">${RANKS[ri].n} · Saison ${season}</span>` : ''; }
/* Trophées des saisons passées : le meilleur titre (Master et plus) de chaque saison terminée */
function pastTitlesHTML(titles, max = 3){
  return Object.entries(titles || {}).map(([k, v]) => [+k, v]).filter(([k, v]) => k < SEASON_NUM && v >= 5)
    .sort((a, b) => b[0] - a[0]).slice(0, max).map(([k, v]) => titleHTML(v, k).replace('class="ptitle', 'class="ptitle past')).join('');
}
const REWARDS_OLD = ['Emblème Bronze', 'Cadre d’avatar argenté', 'Cadre doré et lauriers', 'Cadre platine', 'Cadre diamant scintillant',
  `Titre « Master · ${SEASON} » bleu`, `Titre « Grand Master · ${SEASON} » rose`, `Titre « Légende · ${SEASON} » rouge et cadre légendaire`];
const REWARDS = ['Ta première médaille', 'Cadre d’avatar argenté', 'Cadre doré', 'Cadre turquoise', 'Cadre bleu scintillant', `Titre « Master · ${SEASON} »`, `Titre « Grand Master · ${SEASON} »`, `Titre « Légende · ${SEASON} » et médaille animée`];

/* =====================================================================
   Son
   ===================================================================== */
let AC = null, SOUND = store.get(LS.sound, true);
function sfx(kind){
  if (!SOUND) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    if (AC.state === 'suspended') AC.resume();
    const now = AC.currentTime;
    const tone = (f, t, d, type = 'sine', g = .07, f2) => {
      const o = AC.createOscillator(), v = AC.createGain();
      o.type = type; o.frequency.setValueAtTime(f, now + t);
      if (f2) o.frequency.exponentialRampToValueAtTime(f2, now + t + d);
      v.gain.setValueAtTime(.0001, now + t); v.gain.exponentialRampToValueAtTime(g, now + t + .01); v.gain.exponentialRampToValueAtTime(.0001, now + t + d);
      o.connect(v).connect(AC.destination); o.start(now + t); o.stop(now + t + d + .03);
    };
    if (kind === 'good'){ tone(660, 0, .12, 'triangle'); tone(990, .08, .25, 'triangle'); }
    else if (kind === 'part'){ tone(520, 0, .18, 'triangle'); }
    else if (kind === 'bad'){ tone(220, 0, .28, 'sawtooth', .04, 140); }
    else if (kind === 'tick'){ tone(1200, 0, .05, 'square', .025); }
    else if (kind === 'start'){ tone(440, 0, .1, 'triangle'); tone(660, .1, .1, 'triangle'); tone(880, .2, .18, 'triangle'); }
    else if (kind === 'combo'){ tone(523, 0, .09, 'square', .035); tone(784, .07, .09, 'square', .035); tone(1046, .14, .16, 'square', .04); }
    else if (kind === 'rank'){ [523, 659, 784, 1047].forEach((f, k) => tone(f, k * .11, .35, 'triangle', .06)); }
  } catch(e){}
}
function renderSoundBtn(){
  const b = $('#soundBtn');
  b.setAttribute('aria-label', SOUND ? 'Couper le son' : 'Activer le son');
  b.innerHTML = SOUND
    ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>'
    : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path d="M17 9l5 6M22 9l-5 6"/></svg>';
}

/* =====================================================================
   Profil, scores locaux et classement partagé
   ===================================================================== */
const COLORS = ['#ff5b3a','#f6c453','#2fd08a','#38bdf8','#a78bfa','#f472b6','#fb923c','#e9ddc3'];
const getProfile = () => store.get(LS.profile, null);
const DB = {db:null, uid:null, canWrite:null, status:'off', players:new Map()};

/* ---------- Défi du jour ----------
   Chaque jour (heure de Paris) : un mode, niveau Moyen, les mêmes 10 questions pour tout le monde.
   Seul le premier essai du jour compte au classement du jour. */
const ZONES = [
  {id:'fr', n:1, name:'France', sub:'13 régions, 96 départements, des milliers de rues'},
  {id:'eu', n:2, name:'Europe', sub:'44 pays, de l’Islande à Chypre'},
  {id:'monde', n:3, name:'Monde', sub:'Plus de 170 pays sur six continents'}];
const SKILLS = [
  {id:'terrain', ref:'A', name:'Sur le terrain', sub:'Une photo de rue à 360°. Regarde, avance, devine où tu es.'},
  {id:'carte',   ref:'B', name:'À la carte',     sub:'Clique ou pose ton épingle. La distance fait le score.'},
  {id:'memoire', ref:'C', name:'De mémoire',     sub:'Le lieu s’allume, tu tapes la réponse avant le chrono.'},
  {id:'oeil',    ref:'D', name:'Au premier coup d’œil', sub:'Un drapeau, une forme : reconnais-le en un instant.'}];
const PLACE = {
  'explorer':['fr','terrain'], 'explorer-eu':['eu','terrain'], 'explorer-monde':['monde','terrain'],
  'regions':['fr','carte'], 'departements':['fr','carte'], 'villes':['fr','carte'], 'monuments-fr':['fr','carte'],
  'dep-num':['fr','memoire'], 'prefectures':['fr','memoire'], 'chefs-lieux':['fr','memoire'], 'silhouettes-dep':['fr','oeil'],
  'pays-eu':['eu','carte'], 'pays-eu-nom':['eu','memoire'], 'cap-eu':['eu','memoire'], 'drapeaux-eu':['eu','oeil'],
  'pays-carte':['monde','carte'], 'cap-carte':['monde','carte'], 'monuments-monde':['monde','carte'], 'drapeaux-carte':['monde','carte'],
  'sommets':['monde','carte'], 'iles':['monde','carte'], 'survie':['monde','special'], 'chrono':['monde','special'],
  'pays-nom':['monde','memoire'], 'cap-monde':['monde','memoire'], 'drapeaux-nom':['monde','oeil'], 'drapeaux-qcm':['monde','oeil'], 'silhouettes':['monde','oeil']};
const SHORT = {
  'explorer':'Photo de rue 360° quelque part en France', 'explorer-eu':'Photo de rue 360° quelque part en Europe', 'explorer-monde':'Photo de rue 360° n’importe où sur Terre',
  'regions':'Clique sur la bonne région', 'departements':'Clique sur le bon département', 'villes':'Pose ton épingle sur la ville', 'monuments-fr':'Place le monument sur la carte',
  'dep-num':'Tape le numéro du département', 'prefectures':'Tape la préfecture', 'chefs-lieux':'Tape le chef-lieu de la région', 'silhouettes-dep':'Reconnais le département à sa forme',
  'pays-eu':'Clique sur le bon pays', 'pays-eu-nom':'Tape le nom du pays affiché', 'cap-eu':'Tape la capitale', 'drapeaux-eu':'Reconnais le drapeau',
  'pays-carte':'Clique sur le bon pays', 'cap-carte':'Trouve le pays de cette capitale', 'monuments-monde':'Place la merveille sur la carte', 'drapeaux-carte':'Clique sur le pays de ce drapeau',
  'sommets':'Place le sommet ou le volcan', 'iles':'Retrouve l’île sur la carte', 'pays-nom':'Tape le nom du pays affiché', 'cap-monde':'Tape la capitale',
  'drapeaux-nom':'Reconnais le drapeau', 'drapeaux-qcm':'Choisis le bon drapeau parmi 4', 'silhouettes':'Reconnais le pays à sa forme',
  'survie':'Une seule erreur et c’est fini', 'chrono':'Un max de drapeaux en 60 secondes'};
const SHORT_NAME = {'explorer':'Explorer', 'explorer-eu':'Explorer', 'explorer-monde':'Explorer', 'regions':'Régions', 'departements':'Départements', 'villes':'Villes', 'monuments-fr':'Monuments',
  'dep-num':'Numéros des départements', 'prefectures':'Préfectures', 'chefs-lieux':'Chefs-lieux', 'silhouettes-dep':'Silhouettes des départements',
  'pays-eu':'Pays d’Europe', 'pays-eu-nom':'Pays d’Europe · saisie', 'cap-eu':'Capitales européennes', 'drapeaux-eu':'Drapeaux d’Europe',
  'pays-carte':'Pays du monde', 'cap-carte':'Capitales sur la carte', 'monuments-monde':'Merveilles du monde', 'drapeaux-carte':'Drapeaux sur la carte', 'sommets':'Sommets et volcans', 'iles':'Îles du monde',
  'pays-nom':'Pays du monde · saisie', 'cap-monde':'Capitales du monde', 'drapeaux-nom':'Drapeaux du monde', 'drapeaux-qcm':'Quel drapeau ?', 'silhouettes':'Silhouettes des pays',
  'survie':'Survie', 'chrono':'Contre-la-montre'};
let ATLAS_ZONE = store.get('ga2-zone', 'fr');
const refOf = id => { const p = PLACE[id]; if (!p) return ''; const k = SKILLS.find(x => x.id === p[1]); return k ? k.ref + ZONES.find(z => z.id === p[0]).n : 'HS'; };
const DAILY_DIFF = 'moyen';
const DAILY_ORDER_EXTRA = ['silhouettes-dep'];
const DAILY_ORDER = ['departements', 'cap-monde', 'explorer', 'regions', 'pays-carte', 'villes', 'cap-eu', 'pays-nom', 'drapeaux-nom', 'prefectures', 'monuments-monde', 'silhouettes', 'explorer-eu', 'dep-num', 'drapeaux-qcm', 'pays-eu', 'monuments-fr', 'cap-carte', 'explorer-monde', 'chefs-lieux', 'drapeaux-carte', 'drapeaux-eu', 'pays-eu-nom', 'silhouettes-dep'];
function dayKey(t = Date.now()){ return new Date(t).toLocaleDateString('sv-SE', {timeZone:'Europe/Paris'}); }
function dailyInfo(){
  const key = dayKey();
  const n = Math.round((Date.parse(key) - Date.parse('2026-11-30')) / 864e5) + 1;
  let h = 2166136261; for (const ch of 'geo-arena|' + key){ h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  return {key, n, seed:h >>> 0, mode:modeById(DAILY_ORDER[((n - 1) % DAILY_ORDER.length + DAILY_ORDER.length) % DAILY_ORDER.length])};
}
function dailyMine(){ const v = store.get(LS.daily, null); return v && v.d === dayKey() ? v : null; }
function untilMidnight(){
  const now = new Date(), paris = new Date(now.toLocaleString('en-US', {timeZone:'Europe/Paris'}));
  const ms = (24 * 3600 - (paris.getHours() * 3600 + paris.getMinutes() * 60 + paris.getSeconds())) * 1000;
  const h = Math.floor(ms / 3600e3), m = Math.floor(ms % 3600e3 / 60e3);
  return h ? `${h} h ${String(m).padStart(2, '0')}` : `${m} min`;
}
const SITE_URL = ((window.GEO_ARENA_CONFIG && window.GEO_ARENA_CONFIG.siteUrl) || 'https://latitudo.pages.dev/') + (LANG !== 'fr' ? LANG + '/' : '');

function sanitizePlayer(v){
  if (!v || typeof v !== 'object') return null;
  const pseudo = String(v.pseudo || '').slice(0, 16).trim();
  if (!pseudo) return null;
  const color = COLORS.includes(v.color) ? v.color : COLORS[0];
  const best = {};
  if (v.best && typeof v.best === 'object') for (const m of MODES){
    const b = v.best[m.id];
    if (b && typeof b.score === 'number' && isFinite(b.score)) best[m.id] = {score:clamp(Math.round(b.score), 0, 30000), diff:DIFF[b.diff] ? b.diff : 'moyen', at:+b.at || 0};
  }
  const titles = {};
  if (v.titles && typeof v.titles === 'object') for (const [k, r] of Object.entries(v.titles)){
    const n = parseInt(k, 10); if (n >= 1 && n < 1000 && typeof r === 'number') titles[n] = clamp(Math.round(r), 0, 7);
  }
  let season = parseInt(v.season, 10) || 1;
  if (season < SEASON_NUM){
    // nouvelle saison : les records de l'ancienne deviennent un trophée, le classement repart de zéro
    const bs = Object.values(best);
    if (bs.length){ const r = Math.max(...bs.map(b => rankIdx(b.score))); titles[season] = Math.max(titles[season] ?? -1, r); }
    for (const k of Object.keys(best)) delete best[k];
    season = SEASON_NUM;
  }
  let daily = null;
  if (v.daily && typeof v.daily === 'object' && typeof v.daily.d === 'string' && typeof v.daily.score === 'number' && isFinite(v.daily.score))
    daily = {d:v.daily.d.slice(0, 10), score:clamp(Math.round(v.daily.score), 0, 30000), at:+v.daily.at || 0};
  const xp = Math.max(0, Math.min(1e8, +v.xp || 0));
  const ach = Array.isArray(v.ach) ? v.ach.filter(x => typeof x === 'string').slice(0, 64) : [];
  const photo = typeof v.photo === 'string' && v.photo.length < 16000 && PHOTO_RE.test(v.photo) ? v.photo : '';
  const pc = Array.isArray(v.pc) ? v.pc.filter(x => typeof x === 'string').slice(0, 260) : [];
  const pd = Array.isArray(v.pd) ? v.pd.filter(x => typeof x === 'string').slice(0, 120) : [];
  return {pseudo, color, best, titles, season, games:+v.games || 0, daily, xp, ach, photo, pc, pd};
}
function localPlayers(){
  const raw = store.get(LS.players, {}), out = new Map();
  for (const [id, v] of Object.entries(raw)){ const p = sanitizePlayer(v); if (p) out.set(id, p); }
  return out;
}
function myBest(){
  const p = getProfile(); if (!p) return {};
  const fromLocal = (localPlayers().get(p.id) || {}).best || {};
  const fromDB = DB.uid ? ((DB.players.get(DB.uid) || {}).best || {}) : {};
  const out = {...fromLocal};
  for (const [k, v] of Object.entries(fromDB)) if (!out[k] || v.score > out[k].score) out[k] = v;
  return out;
}
function myTopRank(){
  const b = Object.values(myBest());
  return b.length ? Math.max(...b.map(x => rankIdx(x.score))) : -1;
}

/* ---------- Publicité (Google AdSense) ----------
   Inactive tant que GEO_ARENA_CONFIG.adsense.client est vide. Jamais pendant une question :
   uniquement sur l'accueil, l'écran de fin et le classement. */
const ADS = (window.GEO_ARENA_CONFIG && window.GEO_ARENA_CONFIG.adsense) || {};
const SITE_MODE = !!window.GEO_ARENA_CONFIG;
function adSlotHTML(name){
  if (!ADS.client || !ADS.slots || !ADS.slots[name]) return '';
  return `<div class="adbox"><span class="ad-label">Publicité</span><ins class="adsbygoogle" style="display:block" data-ad-client="${esc(ADS.client)}" data-ad-slot="${esc(ADS.slots[name])}" data-ad-format="auto" data-full-width-responsive="true"></ins></div>`;
}
function fillAds(){
  if (!ADS.client) return;
  document.querySelectorAll('.adbox ins.adsbygoogle:not([data-pushed])').forEach(el => {
    el.setAttribute('data-pushed', '1');
    try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch(e){}
  });
}

/* ---------- Partage et installation ---------- */
let SHARE = null, INSTALL_EVT = null;
const IS_IOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const STANDALONE = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const IS_MAC_SAFARI = !IS_IOS && /Macintosh/.test(navigator.userAgent) && /Safari\//.test(navigator.userAgent) && !/Chrome|Chromium|CriOS|Edg|Firefox|OPR/.test(navigator.userAgent);
function canInstall(){ return SITE_MODE && !STANDALONE() && (!!INSTALL_EVT || IS_IOS || IS_MAC_SAFARI); }
addEventListener('beforeinstallprompt', e => { e.preventDefault(); INSTALL_EVT = e; document.querySelectorAll('.install-btn').forEach(b => b.hidden = !canInstall()); });
addEventListener('appinstalled', () => { INSTALL_EVT = null; document.querySelectorAll('.install-btn').forEach(b => b.hidden = true); toast('<b>Latitudo est installé</b> · retrouve-le sur ton écran d’accueil'); });
async function doInstall(){
  if (INSTALL_EVT){ INSTALL_EVT.prompt(); try { await INSTALL_EVT.userChoice; } catch(e){} INSTALL_EVT = null; document.querySelectorAll('.install-btn').forEach(b => b.hidden = !canInstall()); return; }
  openInstallGuide();
}
/* Guide d'installation pour chaque appareil Apple (et les autres) */
function openInstallGuide(){
  const ipad = IS_IOS && (/ipad/i.test(navigator.userAgent) || navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));
  const cur = IS_IOS ? (ipad ? 'ipad' : 'iphone') : IS_MAC_SAFARI ? 'mac' : 'autre';
  const share = '<svg class="ig-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M7.5 7.5 12 3l4.5 4.5M5 11v9h14v-9" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const plus = '<svg class="ig-ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 8v8M8 12h8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  const tabs = {
    iphone:{n:'iPhone', steps:[`Ouvre <b>latitudo.pages.dev</b> dans <b>Safari</b>.`, `Touche ${share} <b>Partager</b> (en bas de l’écran, ou dans le menu <b>···</b>).`, `Fais défiler et touche ${plus} <b>Sur l’écran d’accueil</b>, puis <b>Ajouter</b>.`]},
    ipad:{n:'iPad', steps:[`Ouvre <b>latitudo.pages.dev</b> dans <b>Safari</b>.`, `Touche ${share} <b>Partager</b> en haut à droite.`, `Touche ${plus} <b>Sur l’écran d’accueil</b>, puis <b>Ajouter</b>.`]},
    mac:{n:'Mac', steps:[`Ouvre <b>latitudo.pages.dev</b> dans <b>Safari</b> (macOS Sonoma ou plus récent).`, `Menu <b>Fichier</b> → <b>Ajouter au Dock</b> (ou ${share} Partager → Ajouter au Dock).`, `Clique sur <b>Ajouter</b> : Latitudo s’ouvre depuis le Dock, le Launchpad ou Spotlight, dans sa propre fenêtre.`]},
    autre:{n:'Android et PC', steps:[`Ouvre <b>latitudo.pages.dev</b> dans <b>Chrome</b> ou <b>Edge</b>.`, `Touche <b>Installer l’appli</b> sur l’accueil, ou l’icône d’installation dans la barre d’adresse.`, `Sur Android, tu peux aussi passer par le menu <b>⋮</b> → <b>Ajouter à l’écran d’accueil</b>.`]}
  };
  const body = k => `<ol class="ig-steps">${tabs[k].steps.map((t, i) => `<li><span class="ig-n">${i + 1}</span><span>${t}</span></li>`).join('')}</ol>`;
  const w = duelModal(`<p class="duel-code-k">Installer l’appli</p><h2>Latitudo sur tous tes appareils</h2>
    <p class="muted">Gratuit, sans passer par une boutique : l’appli s’ouvre en plein écran, avec son icône, et se met à jour toute seule.</p>
    <div class="ig-tabs" role="tablist">${Object.entries(tabs).map(([k, t]) => `<button role="tab" class="ig-tab" data-k="${k}" aria-selected="${k === cur}">${t.n}${k === cur ? ' <small>ton appareil</small>' : ''}</button>`).join('')}</div>
    <div id="igBody">${body(cur)}</div>
    <p class="ig-note" id="igNote">L’appli installée a sa propre mémoire, séparée du navigateur. <button class="linkbtn" data-act="profile">Crée ton compte avec ton e-mail</button> avant, puis connecte-toi dans l’appli pour garder ton pseudo et ta progression.</p>
    <div class="actions">${INSTALL_EVT ? '<button class="btn primary" id="igGo">Installer maintenant</button>' : ''}<button class="btn" data-close>Fermer</button></div>`);
  w.querySelectorAll('.ig-tab').forEach(b => b.addEventListener('click', () => { w.querySelectorAll('.ig-tab').forEach(x => x.setAttribute('aria-selected', x === b)); $('#igBody', w).innerHTML = body(b.dataset.k); }));
  if (window.GEO_ACCOUNT) window.GEO_ACCOUNT.info().then(i => { const n = $('#igNote', w); if (n && i && i.email) n.textContent = 'Tu as un compte (' + i.email.replace(/(.).*(@.*)/, '$1…$2') + ') : connecte-toi avec dans l’appli et toute ta progression te suit.'; }).catch(() => {});
  const go = $('#igGo', w); if (go) go.addEventListener('click', async () => { w.remove(); INSTALL_EVT.prompt(); try { await INSTALL_EVT.userChoice; } catch(e){} INSTALL_EVT = null; });
}
async function doShare(){
  if (!SHARE) return;
  const full = SHARE.text + '\n' + SHARE.url;
  if (navigator.share){ try { await navigator.share({title:'Latitudo', text:SHARE.text, url:SHARE.url}); return; } catch(e){ if (e && e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(full); toast('<b>Score copié</b> · colle-le dans WhatsApp, Snap ou Discord'); }
  catch(e){ const pre = $('#sharePrev'); if (pre){ const r = document.createRange(); r.selectNodeContents(pre); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); } toast('Sélectionne le texte et copie-le pour le partager.'); }
}

/* ---------- Direct : qui est en ligne ---------- */
const LIVE = {room:null, peers:[], ok:false};
async function initRoom(){
  try {
    const c = window.claude;
    if (!c || typeof c.use !== 'function') return;
    const room = await c.use('room');
    if (!room) return;
    LIVE.room = room;
    room.onPeers(ch => { LIVE.peers = ch.peers; LIVE.ok = true; renderLive(); },
      () => { LIVE.ok = false; LIVE.room = null; LIVE.peers = []; renderLive(); });
    pushPresence();
  } catch(e){}
}
function pushPresence(extra){
  if (!LIVE.room) return;
  const p = getProfile();
  const base = {p:p ? p.pseudo : '', c:p ? p.color : null, s:VIEW, m:null, d:null, q:null, n:null, sc:null, r:null};
  if (G && VIEW === 'game'){ base.m = G.mode.id; base.d = G.dk; base.q = Math.min(G.i + 1, G.qs.length); base.n = G.qs.length; base.sc = G.raw; }
  LIVE.room.presence(Object.assign(base, extra || {})).catch(() => {});
}
function peerInfo(pe){
  const pr = pe.presence || {};
  const num = (v, a, b) => typeof v === 'number' && isFinite(v) ? clamp(Math.round(v), a, b) : null;
  const pseudo = typeof pr.p === 'string' ? pr.p.slice(0, 16).trim() : '';
  return {key:pe.by || pe.peer, by:pe.by, me:pe.isMe, pseudo:pseudo || 'Invité', anon:!pseudo,
    color:COLORS.includes(pr.c) ? pr.c : '#5c6b85', s:['home', 'game', 'end', 'board'].includes(pr.s) ? pr.s : 'home',
    mode:modeById(pr.m), diff:DIFF[pr.d] ? DIFF[pr.d] : null, q:num(pr.q, 1, 20), n:num(pr.n, 1, 20), sc:num(pr.sc, 0, 40000), r:num(pr.r, 0, 7), t:pe.updatedAt || 0};
}
function onlineList(){
  const by = new Map();
  for (const pe of LIVE.peers){
    if (pe.kind !== 'viewer') continue;
    const x = peerInfo(pe);
    const prev = by.get(x.key);
    if (!prev || (x.s === 'game' && prev.s !== 'game') || (x.t > prev.t && !(prev.s === 'game' && x.s !== 'game'))) by.set(x.key, x);
  }
  return [...by.values()].sort((a, b) => (b.s === 'game') - (a.s === 'game') || b.me - a.me || a.pseudo.localeCompare(b.pseudo));
}
function peerStatus(x){
  if (x.s === 'game' && x.mode) return `Joue · ${x.mode.short}${x.diff ? ' · ' + x.diff.label : ''}${x.q ? ' · Q' + x.q + '/' + (x.n || NQ) : ''} · ${fmt(x.sc || 0)} pts`;
  if (x.s === 'end' && x.mode) return `Vient de finir ${x.mode.short}${x.r != null ? ' · ' + RANKS[x.r].n : ''} · ${fmt(x.sc || 0)} pts`;
  if (x.s === 'board') return 'Regarde le classement';
  return 'Choisit un mode';
}
function renderLive(){
  const slot = $('#liveSlot');
  const list = LIVE.ok ? onlineList() : [];
  slot.innerHTML = list.length ? `<button class="btn live-chip" data-act="board" aria-label="${list.length} joueur${list.length > 1 ? 's' : ''} en ligne"><i class="dot-live"></i>${list.length}<span class="hide-s">&nbsp;en ligne</span></button>` : '';
  const panel = $('#onlinePanel');
  if (panel) panel.innerHTML = onlineHTML(list);
  const co = $('#chatOn'); if (co) co.textContent = list.length ? list.length + ' en ligne' : '';
  if (VIEW === 'board') document.querySelectorAll('[data-online]').forEach(el => { el.hidden = !list.some(x => x.by && x.by === el.dataset.online); });
}
function onlineHTML(list){
  if (!LIVE.room) return '<div class="online-h"><h3>En ligne maintenant</h3></div><p class="muted small" style="margin:0">Le suivi des joueurs en ligne n’est pas encore activé sur ce site.</p>';
  return `<div class="online-h"><i class="dot-live"></i><h3>En ligne maintenant · ${list.length}</h3></div>
    <div class="online-list">${list.map(x => `<div class="peer ${x.s === 'game' ? 'playing' : ''}">
      ${avatarHTML(x.pseudo, x.color, x.by ? bestRankFor(x.by) : (x.me ? myTopRank() : -1))}
      <div class="peer-txt"><b>${x.anon ? 'Invité' : nameHTML(x.pseudo, x.by)}${x.me ? ' <span class="chip">toi</span>' : ''}</b>${x.by ? allTitlesHTML(x.by, bestRankFor(x.by)) : ''}<span>${esc(peerStatus(x))}</span></div>
      ${x.s === 'end' && x.r != null ? emblem(x.r) : ''}</div>`).join('') || '<p class="muted small" style="margin:0">Personne pour l’instant.</p>'}</div>`;
}
function toast(html){
  let box = $('.toasts');
  if (!box){ box = document.createElement('div'); box.className = 'toasts'; box.setAttribute('aria-live', 'polite'); document.body.appendChild(box); }
  const t = document.createElement('div'); t.className = 'toast glass'; t.innerHTML = html;
  box.appendChild(t); setTimeout(() => t.remove(), 5000);
}

/* ---------- Chat en direct ----------
   Un document par joueur (chat/<id>) qui garde ses 30 derniers messages :
   tout le monde lit tout, chacun n'écrit que le sien. */
const CHAT = {on:false, open:false, list:[], docs:new Map(), sending:false, last:0, seen:store.get('ga2-chat-seen', 0), status:'off'};
const CHAT_MAX = 240;
function cleanText(t){ return String(t || '').replace(/[\u0000-\u0008\u000B-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim().slice(0, CHAT_MAX); }
function sanitizeChatDoc(v){
  if (!v || typeof v !== 'object') return null;
  const pseudo = String(v.pseudo || '').slice(0, 16).trim(); if (!pseudo) return null;
  const color = COLORS.includes(v.color) ? v.color : COLORS[0];
  const msgs = Array.isArray(v.msgs) ? v.msgs.slice(-30).map(m => ({t:+m.t || 0, x:cleanText(m.x)})).filter(m => m.x && m.t) : [];
  return {pseudo, color, msgs};
}
function startChat(){
  if (!DB.db) return;
  CHAT.on = true; CHAT.status = 'loading'; renderChat();
  const timer = setTimeout(() => { if (CHAT.status === 'loading'){ CHAT.status = 'slow'; renderChat(); } }, 10000);
  DB.db.collection('chat').onSnapshot(snap => {
    clearTimeout(timer);
    const docs = new Map();
    snap.docs.forEach(d => { const c = sanitizeChatDoc(d.data()); if (c) docs.set(d.id, c); });
    CHAT.docs = docs;
    const all = [];
    docs.forEach((c, id) => c.msgs.forEach(m => all.push({id, me:id === DB.uid, pseudo:c.pseudo, color:c.color, t:m.t, x:m.x})));
    all.sort((a, b) => a.t - b.t);
    const before = CHAT.list.length;
    CHAT.list = all.slice(-120);
    CHAT.status = 'live';
    renderChat(CHAT.list.length > before);
  }, () => { clearTimeout(timer); CHAT.status = 'error'; renderChat(); });
}
function chatUnread(){ return CHAT.list.filter(m => !m.me && m.t > CHAT.seen).length; }
function renderChat(grew){
  const badge = $('#chatBadge');
  if (CHAT.open && CHAT.list.length){ CHAT.seen = Math.max(CHAT.seen, CHAT.list[CHAT.list.length - 1].t); store.set('ga2-chat-seen', CHAT.seen); }
  const n = chatUnread();
  badge.hidden = !n || CHAT.open; badge.textContent = n > 9 ? '9+' : n;
  const live = LIVE.ok ? onlineList().length : 0;
  $('#chatOn').textContent = live ? live + ' en ligne' : '';
  if (!CHAT.open) return;
  const list = $('#chatList');
  const nearBottom = list.scrollHeight - list.scrollTop - list.clientHeight < 80;
  const day = t => new Date(t).toLocaleDateString('fr-FR', {weekday:'long', day:'numeric', month:'long'});
  const hm = t => new Date(t).toLocaleTimeString('fr-FR', {hour:'2-digit', minute:'2-digit'});
  if (!DB.db || CHAT.status === 'error') list.innerHTML = '<p class="chat-empty">Le chat en direct n’est pas encore activé sur ce site.</p>';
  else if (CHAT.status === 'loading') list.innerHTML = '<p class="chat-empty"><span class="spinner" style="display:block"></span>Connexion au chat…</p>';
  else if (!CHAT.list.length) list.innerHTML = `<p class="chat-empty">${CHAT.status === 'slow' ? 'Le chat met du temps à répondre.' : 'Aucun message pour l’instant.<br>Lance la discussion !'}</p>`;
  else {
    let lastDay = '';
    list.innerHTML = CHAT.list.map(m => {
      const d = day(m.t); const sep = d !== lastDay ? `<span class="chat-day">${esc(d)}</span>` : ''; lastDay = d;
      const rk = bestRankFor(m.id);
      return `${sep}<div class="msg ${m.me ? 'me' : ''}">${avatarHTML(m.pseudo, m.color, rk)}
        <div class="msg-b"><div class="msg-n"><b>${m.me ? 'Toi' : nameHTML(m.pseudo, m.id)}</b>${allTitlesHTML(m.id, rk)} ${hm(m.t)}</div><p class="msg-t">${esc(m.x)}</p></div></div>`;
    }).join('');
  }
  if (grew === undefined || grew === true || nearBottom) list.scrollTop = list.scrollHeight;
  renderChatFoot();
}
function renderChatFoot(){
  const foot = $('#chatFoot'), prof = getProfile();
  const keep = foot.querySelector('#chatIn');
  if (!DB.db){ foot.innerHTML = ''; return; }
  if (!prof){ foot.innerHTML = '<p class="chat-note">Crée ton profil pour écrire.</p><button class="btn primary" style="width:100%" data-act="profile">S’inscrire</button>'; return; }
  if (!DB.uid || DB.canWrite === false){ foot.innerHTML = '<p class="chat-note">Le chat est en lecture seule pour le moment.</p>'; return; }
  if (keep) return;
  foot.innerHTML = `<form class="chat-form" id="chatForm" autocomplete="off">
    <input id="chatIn" maxlength="${CHAT_MAX}" placeholder="Écris un message…" aria-label="Message">
    <button class="btn primary" type="submit" id="chatSend">Envoyer</button></form><div class="chat-count" id="chatCount"></div>`;
  const inp = $('#chatIn');
  inp.addEventListener('input', () => { const l = inp.value.length; $('#chatCount').textContent = l > CHAT_MAX - 40 ? (CHAT_MAX - l) + ' caractères restants' : ''; });
  $('#chatForm').addEventListener('submit', e => { e.preventDefault(); sendChat(); });
}
async function sendChat(){
  const inp = $('#chatIn'); if (!inp) return;
  const x = cleanText(inp.value);
  if (!x || CHAT.sending) return;
  const wait = 1500 - (Date.now() - CHAT.last);
  if (wait > 0){ $('#chatCount').textContent = 'Doucement… attends une seconde.'; return; }
  const prof = getProfile(); if (!prof || !DB.uid) return;
  CHAT.sending = true; $('#chatSend').disabled = true;
  try {
    const ref = DB.db.doc('chat/' + DB.uid);
    let mine = CHAT.docs.get(DB.uid);
    if (!mine){ try { const sn = await ref.get(); if (sn.exists) mine = sanitizeChatDoc(sn.data()); } catch(e){} }
    const msgs = ((mine && mine.msgs) || []).concat({t:Date.now(), x}).slice(-30);
    await ref.set({pseudo:prof.pseudo, color:prof.color, msgs});
    inp.value = ''; $('#chatCount').textContent = ''; CHAT.last = Date.now();
  } catch(e){
    if (e && e.code === 'invalid_argument'){ DB.canWrite = false; renderChatFoot(); }
    else if (e && e.code === 'quota_exceeded') $('#chatCount').textContent = 'Le chat est plein pour le moment.';
    else $('#chatCount').textContent = 'Message non envoyé. Réessaie.';
  }
  CHAT.sending = false; const b = $('#chatSend'); if (b) b.disabled = false;
  const i2 = $('#chatIn'); if (i2) i2.focus();
}
function toggleChat(force){
  CHAT.open = force === undefined ? !CHAT.open : force;
  $('#chat').hidden = !CHAT.open;
  $('#chatBtn').setAttribute('aria-expanded', String(CHAT.open));
  if (CHAT.open){ renderChat(true); setTimeout(() => { const i = $('#chatIn'); if (i && !(G && !G.answered && G.mode.type === 'type')) i.focus(); }, 50); }
  else renderChat();
}

async function initDB(){
  try {
    const c = window.claude;
    if (!c || typeof c.use !== 'function') return;
    const [db, user] = await Promise.all([c.use('db'), c.use('user')]);
    if (user){ try { ADMIN_ME = !!(await user.isOwner()); } catch(e){} if (ADMIN_ME) refreshIdentity(); }
    if (!db) return;
    DB.db = db;
    if (user){
      try { DB.uid = await user.id(); } catch(e){}
      try { const w = await user.can('data.write'); if (w === false) DB.canWrite = false; } catch(e){}
    }
    if (DB.uid && !/^[A-Za-z0-9_\-.~:@+]{1,200}$/.test(DB.uid)) DB.uid = null;
    DB.status = 'loading';
    loadMyName();
    startChat();
    db.doc('meta/config').onSnapshot(sn => { CONFIG = sn.exists ? (sn.data() || {}) : {}; renderAnnounce(); }, () => {});
    let adminWritten = false;
    db.doc('meta/admins').onSnapshot(sn => {
      const v = sn.exists ? sn.data() : null;
      const ids = v && Array.isArray(v.ids) ? v.ids.filter(x => typeof x === 'string').slice(0, 20) : [];
      ADMINS = new Set(ids);
      if (ADMIN_ME && DB.uid && !ADMINS.has(DB.uid) && !adminWritten && !sn.metadata.fromCache){
        adminWritten = true;
        db.doc('meta/admins').set({ids:[...ids, DB.uid]}).catch(() => {});
      }
      refreshIdentity();
    }, () => {});
    const timer = setTimeout(() => { if (DB.status === 'loading'){ DB.status = 'slow'; onDBChange(); } }, 10000);
    db.collection('players').onSnapshot(snap => {
      clearTimeout(timer);
      const m = new Map();
      snap.docs.forEach(d => { const p = sanitizePlayer(d.data()); if (p) m.set(d.id, p); });
      PHOTOS.clear(); m.forEach(p => { if (p.photo) PHOTOS.set(nameKey(p.pseudo), p.photo); });
      if (DB.status === 'live' && !snap.metadata.fromCache){
        m.forEach((p, id) => {
          if (id === DB.uid) return;
          const old = DB.players.get(id);
          for (const mo of MODES){
            const nb = p.best[mo.id], ob = old && old.best[mo.id];
            if (nb && (!ob || nb.score > ob.score)){
              toast(`${emblem(rankIdx(nb.score))}<span><b>${nameHTML(p.pseudo, id)}</b> vient de faire ${fmt(nb.score)} pts en ${esc(mo.short)} · ${RANKS[rankIdx(nb.score)].n}</span>`);
              break;
            }
          }
        });
      }
      DB.players = m;
      DB.status = 'live';
      onDBChange();
    }, () => { clearTimeout(timer); DB.status = 'error'; onDBChange(); });
  } catch(e){}
}
function adoptDBProgress(){
  if (!DB.uid) return;
  const mine = DB.players.get(DB.uid); if (!mine) return;
  const p = getProg(); let ch = false;
  if ((mine.xp || 0) > p.xp){ p.xp = mine.xp; ch = true; }
  (mine.ach || []).forEach(a => { if (!p.ach[a]){ p.ach[a] = 1; ch = true; } });
  (mine.pc || []).forEach(k => { if (!p.found.c[k]){ p.found.c[k] = 1; ch = true; } });
  (mine.pd || []).forEach(k => { if (!p.found.d[k]){ p.found.d[k] = 1; ch = true; } });
  if (ch) setProg(p);
}
function onDBChange(){
  adoptDBProgress();
  renderProfChip();
  if (VIEW === 'board') renderBoard(BOARD_TAB, false, true);
  if (VIEW === 'home') updateHomeBest();
}

async function saveResult(res){
  const prof = getProfile(); if (!prof) return {saved:false};
  const all = store.get(LS.players, {});
  const p = sanitizePlayer(all[prof.id]) || {pseudo:prof.pseudo, color:prof.color, best:{}, titles:{}, season:SEASON_NUM, games:0};
  p.pseudo = prof.pseudo; p.color = prof.color; p.games = (p.games || 0) + 1;
  const dailyRes = res.daily ? {d:res.daily, score:res.score, at:res.at} : null;
  if (dailyRes){ if (!p.daily || p.daily.d !== res.daily) p.daily = dailyRes; }
  else if (!p.best[res.mode] || res.score > p.best[res.mode].score) p.best[res.mode] = {score:res.score, diff:res.diff, at:res.at};
  all[prof.id] = p; store.set(LS.players, all);
  let shared = false;
  if (DB.db && DB.uid && DB.canWrite !== false){
    let mine = DB.players.get(DB.uid) || null;
    try { const snap = await DB.db.doc('players/' + DB.uid).get(); if (snap.exists) mine = sanitizePlayer(snap.data()) || mine; } catch(e){}
    mine = mine || {best:{}, titles:{}, games:0};
    const best = {...mine.best};
    let daily = mine.daily && mine.daily.d === dayKey() ? mine.daily : null;
    if (dailyRes){ if (!daily) daily = dailyRes; }
    else if (!best[res.mode] || res.score > best[res.mode].score) best[res.mode] = {score:res.score, diff:res.diff, at:res.at};
    try {
      const pg = getProg();
      if (FS() && (await claimName(prof.pseudo)) !== 'ok') throw new Error('name');
      await DB.db.doc('players/' + DB.uid).set({...(prof.photo ? {photo:prof.photo} : {}), pseudo:prof.pseudo, color:prof.color, season:SEASON_NUM, best, titles:mine.titles || {}, games:(mine.games || 0) + 1, ...(daily ? {daily} : {}), xp:Math.max(pg.xp, mine.xp || 0), ach:[...new Set([...(mine.ach || []), ...Object.keys(pg.ach)])], pc:[...new Set([...(mine.pc || []), ...Object.keys(pg.found.c)])].slice(0, 260), pd:[...new Set([...(mine.pd || []), ...Object.keys(pg.found.d)])].slice(0, 120), updated:Date.now()});
      shared = true;
    } catch(e){
      if (e && e.code === 'invalid_argument') DB.canWrite = false;
    }
  }
  return {saved:true, shared};
}
async function syncProfileToDB(){
  const prof = getProfile();
  if (!prof || !DB.db || !DB.uid || DB.canWrite === false) return;
  const mine = DB.players.get(DB.uid) || {best:{}, titles:{}, games:0, xp:0, ach:[]};
  if (mine.pseudo === prof.pseudo && mine.color === prof.color && (mine.photo || '') === (prof.photo || '')) return;
  if (FS() && (await claimName(prof.pseudo)) !== 'ok') return;
  try { await DB.db.doc('players/' + DB.uid).set({...(prof.photo ? {photo:prof.photo} : {}), pseudo:prof.pseudo, color:prof.color, season:SEASON_NUM, best:mine.best, titles:mine.titles || {}, games:mine.games, ...(mine.daily ? {daily:mine.daily} : {}), xp:Math.max(getProg().xp, mine.xp || 0), ach:[...new Set([...(mine.ach || []), ...Object.keys(getProg().ach)])], updated:Date.now()}); } catch(e){}
  try { const c = await DB.db.doc('chat/' + DB.uid).get(); if (c.exists){ const v = c.data() || {}; await DB.db.doc('chat/' + DB.uid).set({...v, pseudo:prof.pseudo, color:prof.color}); } } catch(e){}
}

/* Identité : avatar encadré selon le meilleur rang, titre de saison, certification admin */
let ADMINS = new Set(), ADMIN_ME = false;
const VERIF = '<svg class="verif" viewBox="0 0 24 24" role="img" aria-label="Compte certifié"><path d="M12 1.5l2.6 1.9 3.2-.1 1 3.1 2.6 1.9-1 3.1 1 3.1-2.6 1.9-1 3.1-3.2-.1L12 22.5l-2.6-1.9-3.2.1-1-3.1-2.6-1.9 1-3.1-1-3.1 2.6-1.9 1-3.1 3.2.1z" fill="#1d9bf0"/><path d="M7.6 12.3l3 3 5.9-6.2" fill="none" stroke="#fff" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
function myIds(){ const p = getProfile(); return [DB.uid, p && p.id].filter(Boolean); }
const CFG_ADMINS = (() => { const c = window.GEO_ARENA_CONFIG || {}; return [].concat(c.adminUids || [], c.adminUid || []).filter(x => typeof x === 'string' && x); })();
function isAdmin(id){ return !!id && (ADMINS.has(id) || CFG_ADMINS.includes(id) || (ADMIN_ME && myIds().includes(id))); }
/* Le badge Admin dépend uniquement du compte (identifiant), jamais du pseudo.
   Le pseudo « Nitrox » est réservé à l'admin : un autre joueur qui le porte est signalé « non vérifié ». */
const RESERVED_NAMES = ['nitrox'];
const isReservedName = pseudo => RESERVED_NAMES.includes(norm(pseudo || ''));
function nameHTML(pseudo, id){
  if (isAdmin(id)) return `<span class="pn">${esc(pseudo)}</span>${VERIF}<span class="adm">Admin</span>`;
  return `<span class="pn">${esc(pseudo)}</span>${isReservedName(pseudo) ? '<span class="fake">non vérifié</span>' : ''}`;
}
function pseudoError(v){
  if (v.length < 3) return 'Choisis un pseudo d’au moins 3 caractères.';
  if (isReservedName(v) && !ADMIN_ME) return 'Ce pseudo est réservé à l’administrateur. Choisis-en un autre.';
  return '';
}
const PHOTO_RE = /^data:image\/(jpeg|webp);base64,[A-Za-z0-9+/=]+$/;
const nameKey = p => String(p || '').trim().toLowerCase();
const PHOTOS = new Map();
function photoFor(pseudo){
  const k = nameKey(pseudo), me = getProfile();
  if (me && nameKey(me.pseudo) === k && me.photo) return me.photo;
  return PHOTOS.get(k) || '';
}
function avatarHTML(pseudo, color, ri){
  color = /^#[0-9a-fA-F]{3,8}$/.test(String(color || '')) ? color : '#2E7A5F'; // couleur venue d'autres joueurs : jamais de texte libre dans le style
  const ph = photoFor(pseudo);
  if (ph && PHOTO_RE.test(ph)) return `<span class="avatar ph fr${Math.max(0, ri | 0)}" style="--av:${color};background-image:url('${ph}')" aria-hidden="true"></span>`;
  return `<span class="avatar fr${Math.max(0, ri | 0)}" style="--av:${color}">${esc(String(pseudo || '?')[0].toUpperCase())}</span>`;
}
/* ---------- Pseudos : un pseudo ne peut appartenir qu'à un seul joueur, et il est définitif ---------- */
const NAMES = {mine:null, checked:false, banned:false};
const FS = () => (SITE_MODE && window.firebase && firebase.firestore) ? firebase.firestore() : null;
function pseudoFormatError(v){
  if (v.length < 3 || v.length > 16) return 'Choisis un pseudo de 3 à 16 caractères.';
  if (!/^[\p{L}\p{N}_.\- ]+$/u.test(v)) return 'Lettres, chiffres, espaces, points, tirets et _ seulement.';
  if (/^[_.]|^\s|\s$/.test(v) || v.startsWith('__')) return 'Le pseudo ne peut pas commencer par un symbole.';
  return '';
}
async function loadMyName(){
  const fs = FS(); if (!fs || !DB.uid) return;
  try {
    const [o, b] = await Promise.all([fs.doc('owners/' + DB.uid).get(), fs.doc('bans/' + DB.uid).get()]);
    NAMES.banned = b.exists;
    if (o.exists){
      const v = o.data() || {};
      NAMES.mine = {key:v.key, pseudo:v.pseudo};
      const p = getProfile();
      if (p && p.pseudo !== v.pseudo){ store.set(LS.profile, {...p, pseudo:v.pseudo}); renderProfChip(); }
    } else {
      const p = getProfile();
      if (p){ const r = await claimName(p.pseudo); if (r === 'taken') NAMES.mustRename = true; }
    }
  } catch(e){}
  NAMES.checked = true;
  if (NAMES.mustRename) setTimeout(() => openProfile(null, 'Ton pseudo « ' + (getProfile() || {}).pseudo + ' » appartient déjà à un autre joueur. Choisis-en un nouveau : il sera définitif.'), 600);
  if (NAMES.banned) toast('Ton compte est suspendu : tes scores et tes messages ne sont plus enregistrés.');
}
/* Réserve le pseudo (renvoie 'ok', 'taken', 'locked' ou 'offline') */
async function claimName(pseudo){
  const fs = FS(); if (!fs || !DB.uid) return 'offline';
  const key = nameKey(pseudo);
  try {
    if (NAMES.mine) return NAMES.mine.key === key ? 'ok' : 'locked';
    const o = await fs.doc('owners/' + DB.uid).get();
    if (o.exists){ const v = o.data(); NAMES.mine = {key:v.key, pseudo:v.pseudo}; return v.key === key ? 'ok' : 'locked'; }
    const n = await fs.doc('names/' + key).get();
    if (n.exists && n.data().uid !== DB.uid) return 'taken';
    const b = fs.batch(), at = Date.now();
    b.set(fs.doc('owners/' + DB.uid), {key, pseudo, at});
    b.set(fs.doc('names/' + key), {uid:DB.uid, pseudo, at});
    await b.commit();
    NAMES.mine = {key, pseudo}; NAMES.mustRename = false;
    return 'ok';
  } catch(e){ return e && e.code === 'permission-denied' ? 'taken' : 'offline'; }
}
async function pseudoAvailable(pseudo){
  const fs = FS(); if (!fs) return true;
  try { const n = await fs.doc('names/' + nameKey(pseudo)).get(); return !n.exists || n.data().uid === DB.uid; } catch(e){ return true; }
}
/* Photo de profil : recadrée en carré, réduite à 96 px, enregistrée dans la fiche */
function makePhoto(file){
  return new Promise((ok, ko) => {
    if (!file || !/^image\//.test(file.type)) return ko(new Error('type'));
    if (file.size > 12e6) return ko(new Error('size'));
    const url = URL.createObjectURL(file), im = new Image();
    im.onload = () => {
      const S = 96, c = document.createElement('canvas'); c.width = c.height = S;
      const g = c.getContext('2d'), side = Math.min(im.naturalWidth, im.naturalHeight);
      g.drawImage(im, (im.naturalWidth - side) / 2, (im.naturalHeight - side) / 2, side, side, 0, 0, S, S);
      URL.revokeObjectURL(url);
      let q = .8, out = c.toDataURL('image/jpeg', q);
      while (out.length > 14000 && q > .3){ q -= .1; out = c.toDataURL('image/jpeg', q); }
      out.length <= 15000 ? ok(out) : ko(new Error('size'));
    };
    im.onerror = () => { URL.revokeObjectURL(url); ko(new Error('read')); };
    im.src = url;
  });
}
function bestRankFor(id){
  if (id && myIds().includes(id)) return myTopRank();
  const p = DB.players.get(id) || localPlayers().get(id);
  if (!p) return -1;
  const bs = Object.values(p.best);
  return bs.length ? Math.max(...bs.map(b => rankIdx(b.score))) : -1;
}
function titlesFor(id){
  const ids = myIds();
  if (id && ids.includes(id)){
    const out = {};
    [localPlayers().get((getProfile() || {}).id), DB.uid ? DB.players.get(DB.uid) : null].forEach(p => { if (p) for (const [k, v] of Object.entries(p.titles || {})) out[k] = Math.max(out[k] ?? -1, v); });
    return out;
  }
  const p = DB.players.get(id) || localPlayers().get(id);
  return p ? p.titles || {} : {};
}
/* titre de la saison en cours (s'il existe) + trophées des saisons passées */
const allTitlesHTML = (id, ri) => masterTitleHTML(id) + titleHTML(ri) + pastTitlesHTML(titlesFor(id));
function refreshIdentity(){
  const ab = $('#admBtn'); if (ab) ab.hidden = !ADMIN_ME;
  renderProfChip(); renderLive();
  if (VIEW === 'board') renderBoard(BOARD_TAB, false, false);
  if (CHAT.open) renderChat(false);
}

function renderProfChip(){
  const slot = $('#profSlot'), p = getProfile();
  if (!p){ slot.innerHTML = '<button class="btn primary" data-act="profile">S’inscrire</button>'; return; }
  const ri = myTopRank();
  const myId = DB.uid || p.id;
  slot.innerHTML = `<button class="btn chip-prof" data-act="profile" aria-label="Mon profil">
    ${avatarHTML(p.pseudo, p.color, ri)}
    <span class="pname">${nameHTML(p.pseudo, myId)}</span>${levelBadge(getProg().xp, true)}${ri >= 0 ? emblem(ri) : ''}</button>`;
}

function openProfile(after, notice){
  const p = getProfile() || {pseudo:'', color:COLORS[0]};
  let color = p.color, photo = p.photo || '';
  const locked = !!(NAMES.mine && !NAMES.mustRename);
  const wrap = document.createElement('div');
  wrap.className = 'modal';
  wrap.innerHTML = `<form class="box glass" id="profForm" autocomplete="off">
    <h2>${getProfile() ? 'Mon profil' : 'Inscription'}</h2>
    ${notice ? `<p class="notice">${esc(notice)}</p>` : `<p class="muted">Ton pseudo apparaît au classement avec le rang de chaque partie.</p>`}
    <div class="prof-photo">
      <span class="pp-prev" id="ppPrev">${photo ? `<img src="${photo}" alt="">` : esc((p.pseudo || '?')[0].toUpperCase())}</span>
      <div><label class="btn" for="ppFile">${photo ? 'Changer la photo' : 'Ajouter une photo'}</label><input id="ppFile" type="file" accept="image/*" hidden>
        <button class="linkbtn" type="button" id="ppDel" ${photo ? '' : 'hidden'}>Retirer</button>
        <p class="muted small" style="margin:6px 0 0">Visible par tous les joueurs. Pas de photo choquante : l’admin peut la retirer.</p></div>
    </div>
    <div class="field"><label for="pp">Pseudo</label><input id="pp" maxlength="16" value="${esc(p.pseudo)}" placeholder="3 à 16 caractères" ${locked ? 'readonly aria-readonly="true"' : ''}>
      <small class="muted" id="ppHelp">${locked ? 'Ton pseudo est à toi pour toujours : il ne peut plus être changé.' : 'Attention : une fois choisi, ton pseudo est définitif et personne d’autre ne pourra le prendre.'}</small></div>
    <div class="field"><label>Couleur</label><div class="swatches">${COLORS.map(c => `<button type="button" class="sw" style="--av:${c}" data-c="${c}" aria-label="Couleur ${c}" aria-pressed="${c === color}"></button>`).join('')}</div></div>
    ${window.GEO_ARENA_CONFIG && DB.uid ? `<p class="muted small">Ton identifiant joueur : <code style="user-select:all;font-family:var(--mono)">${esc(DB.uid)}</code></p>` : ''}
    <p class="err" id="perr"></p>
    <div id="acctBox"></div>
    <div class="actions"><button class="btn primary" type="submit">${getProfile() ? 'Enregistrer' : 'Créer mon profil'}</button><button class="btn" type="button" data-close>Annuler</button></div>
  </form>`;
  document.body.appendChild(wrap);
  const onEsc = e => { if (e.key === 'Escape') close(); };
  const close = () => { wrap.remove(); document.removeEventListener('keydown', onEsc); };
  document.addEventListener('keydown', onEsc);
  wrap.addEventListener('click', e => {
    if (e.target === wrap || e.target.closest('[data-close]')) close();
    const sw = e.target.closest('.sw');
    if (sw){ color = sw.dataset.c; wrap.querySelectorAll('.sw').forEach(x => x.setAttribute('aria-pressed', String(x === sw))); }
  });
  $('#ppFile', wrap).addEventListener('change', async ev => {
    const f = ev.target.files && ev.target.files[0]; if (!f) return;
    try { photo = await makePhoto(f); $('#ppPrev', wrap).innerHTML = `<img src="${photo}" alt="">`; $('#ppDel', wrap).hidden = false; $('#perr', wrap).textContent = ''; }
    catch(err){ $('#perr', wrap).textContent = 'Image illisible ou trop lourde. Essaie une photo JPEG ou PNG.'; }
  });
  $('#ppDel', wrap).addEventListener('click', () => { photo = ''; $('#ppPrev', wrap).textContent = (($('#pp', wrap).value || '?')[0] || '?').toUpperCase(); $('#ppDel', wrap).hidden = true; });
  $('#profForm', wrap).addEventListener('submit', async e => {
    e.preventDefault();
    const v = (locked ? NAMES.mine.pseudo : $('#pp', wrap).value.trim());
    const perr = locked ? '' : (pseudoFormatError(v) || pseudoError(v)); if (perr){ $('#perr', wrap).textContent = perr; return; }
    const btn = $('#profForm button[type=submit]', wrap); btn.disabled = true;
    if (!locked && FS() && DB.uid){
      const r = await claimName(v);
      if (r !== 'ok'){ btn.disabled = false; $('#perr', wrap).textContent = r === 'taken' ? `« ${v} » est déjà pris. Choisis un autre pseudo.` : r === 'locked' ? 'Ton pseudo est définitif.' : 'Connexion impossible : réessaie dans un instant.'; return; }
    }
    const prev = getProfile();
    store.set(LS.profile, {id:prev ? prev.id : 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), pseudo:v.slice(0, 16), color, ...(photo ? {photo} : {})});
    close(); renderProfChip(); syncProfileToDB(); pushPresence();
    if (VIEW === 'home') renderHome();
    if (after) after();
  });
  setTimeout(() => $('#pp', wrap).focus(), 30);
  renderAccount($('#acctBox', wrap));
}

/* ---------- Espace compte (site) : connexion Google pour garder son profil et sécuriser l'admin ---------- */
const GICON = '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.9 6.1C12.5 13.6 17.8 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.4-4.6 7.1l7.4 5.7c4.3-4 6.9-9.9 6.9-17.3z"/><path fill="#FBBC05" d="M10.6 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.8 2.3-8.5 2.3-6.2 0-11.5-4.1-13.4-9.8l-7.9 6.1C6.6 42.6 14.6 48 24 48z"/></svg>';
async function renderAccount(box, tab = 'create'){
  if (!box || !window.GEO_ACCOUNT) return;
  let info = null;
  try { info = await window.GEO_ACCOUNT.info(); } catch(e){}
  if (!info){ box.innerHTML = ''; return; }
  const errText = err => {
    const c = err && err.code || '';
    return c === 'auth/email-already-in-use' || c === 'auth/credential-already-in-use' ? 'Un compte existe déjà avec cet e-mail : utilise « Se connecter ».'
      : c === 'auth/invalid-email' ? 'Adresse e-mail invalide.'
      : c === 'auth/weak-password' ? 'Mot de passe trop court : 8 caractères minimum.'
      : c === 'auth/wrong-password' || c === 'auth/invalid-credential' || c === 'auth/invalid-login-credentials' || c === 'auth/user-not-found' ? 'E-mail ou mot de passe incorrect.'
      : c === 'auth/too-many-requests' ? 'Trop d’essais. Patiente quelques minutes.'
      : c === 'auth/popup-closed-by-user' ? 'Connexion annulée.'
      : c === 'auth/operation-not-allowed' || c === 'auth/unauthorized-domain' ? 'Ce type de connexion n’est pas encore activé sur le site.'
      : c === 'auth/network-request-failed' ? 'Pas de connexion internet.'
      : 'Impossible pour le moment. Réessaie.';
  };
  if (info.email || info.google){
    box.innerHTML = `<div class="acct"><h3>Mon compte</h3>
      <p class="muted small">Connecté : <b>${esc(info.email || info.name || '')}</b>${isAdmin(info.uid) ? ' <span class="adm">Admin</span>' : ''}<br>Ton profil, tes scores et tes titres te suivent sur tous tes appareils.</p>
      <div class="acct-row">${info.email && !info.google ? '<button class="btn" type="button" data-acct="reset">Changer de mot de passe</button>' : ''}<button class="btn" type="button" data-acct="logout">Se déconnecter</button></div>
      <p class="err" id="aerr"></p><p class="ok small" id="aok"></p></div>`;
  } else {
    box.innerHTML = `<div class="acct"><h3>Compte</h3>
      <div class="acct-tabs" role="group"><button type="button" class="tab" data-tabacct="create" aria-pressed="${tab === 'create'}">Créer un compte</button><button type="button" class="tab" data-tabacct="login" aria-pressed="${tab === 'login'}">Se connecter</button></div>
      <p class="muted small">${tab === 'create' ? 'Garde ton profil et tes scores pour toujours, et retrouve-les sur ton téléphone.' : 'Connecte-toi pour retrouver ton profil. Les scores faits sur ce navigateur sans compte ne seront pas repris.'}</p>
      <div class="field"><label for="aem">E-mail</label><input id="aem" type="email" autocomplete="email" placeholder="toi@exemple.fr"></div>
      <div class="field"><label for="apw">Mot de passe</label><input id="apw" type="password" autocomplete="${tab === 'create' ? 'new-password' : 'current-password'}" placeholder="${tab === 'create' ? '8 caractères minimum' : ''}"></div>
      <div class="acct-row"><button class="btn primary" type="button" data-acct="${tab}">${tab === 'create' ? 'Créer mon compte' : 'Se connecter'}</button>${tab === 'login' ? '<button class="linkbtn" type="button" data-acct="forgot">Mot de passe oublié ?</button>' : ''}</div>
      <p class="err" id="aerr"></p><p class="ok small" id="aok"></p></div>`;
  }
  box.onkeydown = e => { if (e.key === 'Enter' && e.target.matches('#aem,#apw')){ e.preventDefault(); e.stopPropagation(); const b = box.querySelector('[data-acct="create"],[data-acct="login"]'); if (b) b.click(); } };
  box.onclick = async e => {
    const t = e.target.closest('[data-tabacct]'); if (t){ renderAccount(box, t.dataset.tabacct); return; }
    const b = e.target.closest('[data-acct]'); if (!b) return;
    const act = b.dataset.acct, A = window.GEO_ACCOUNT;
    const em = ($('#aem', box) || {}).value, pw = ($('#apw', box) || {}).value;
    $('#aerr', box).textContent = ''; $('#aok', box).textContent = '';
    if ((act === 'create' || act === 'login') && (!em || !pw)){ $('#aerr', box).textContent = 'Indique ton e-mail et ton mot de passe.'; return; }
    if (act === 'create' && pw.length < 8){ $('#aerr', box).textContent = 'Mot de passe trop court : 8 caractères minimum.'; return; }
    if (act === 'forgot' && !em){ $('#aerr', box).textContent = 'Indique ton e-mail d’abord.'; return; }
    b.disabled = true;
    try {
      if (act === 'create'){
        const prof = getProfile();
        if (prof && isReservedName(prof.pseudo) && !ADMIN_ME){ throw {code:'reserved'}; }
        await A.create(em.trim(), pw);
      }
      else if (act === 'login') await A.login(em.trim(), pw);
      else if (act === 'google') await A.google();
      else if (act === 'logout') await A.logout();
      else if (act === 'forgot' || act === 'reset'){ await A.reset(act === 'reset' ? info.email : em.trim()); $('#aok', box).textContent = 'E-mail envoyé : suis le lien reçu pour choisir un nouveau mot de passe (pense aux spams).'; }
    } catch(err){ $('#aerr', box).textContent = err && err.code === 'reserved' ? 'Change d’abord ton pseudo : il est réservé.' : errText(err); }
    b.disabled = false;
  };
}

/* =====================================================================
   Composant carte (d3)
   ===================================================================== */
function createMap(host, opt){
  const france = opt.view === 'france';
  host.innerHTML = '';
  const box = host.getBoundingClientRect();
  const bw = box.width || 1000, bh = box.height || 560;
  const W = 1000, H = Math.max(320, Math.round(W * bh / bw)), u = W / bw;
  const ins = opt.insets || {l:0, r:0, t:0, b:0};
  let ext = france
    ? [[ins.l * u + 30, ins.t * u + 30], [W - ins.r * u - 30, H - ins.b * u - 30]]
    : [[10, ins.t * u + 10], [W - 10, H - ins.b * u - 10]];
  if (ext[1][0] - ext[0][0] < 250 || ext[1][1] - ext[0][1] < 200) ext = [[20, 20], [W - 20, H - 20]];
  const svg = d3.select(host).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('preserveAspectRatio', 'xMidYMid meet')
    .attr('class', 'map ' + (france ? 'france ' : 'world ') + (opt.layer === 'deps' ? 'deps ' : '') + (opt.borders === false ? 'noborders ' : '') + (opt.hover ? 'hoverable' : ''))
    .attr('role', 'img').attr('aria-label', france ? 'Carte de France' : 'Carte du monde');
  const proj = france
    ? d3.geoConicConformal().parallels([44, 49]).rotate([-3, 0]).fitExtent(ext, GEO.frFC)
    : d3.geoNaturalEarth1().fitExtent(ext, {type:'FeatureCollection', features:GEO.world});
  const path = d3.geoPath(proj);
  const defs = svg.append('defs');
  defs.append('filter').attr('id', 'blur8').attr('x', '-10%').attr('y', '-10%').attr('width', '120%').attr('height', '120%')
    .append('feGaussianBlur').attr('stdDeviation', 9);
  const root = svg.append('g');
  if (!france) root.append('path').attr('class', 'sphere').attr('d', path({type:'Sphere'}));
  root.append('path').attr('class', 'grat').attr('d', path(d3.geoGraticule10()));
  const areaEl = new Map();
  const addEl = (k, el) => { if (!areaEl.has(k)) areaEl.set(k, []); areaEl.get(k).push(el); };
  if (france){
    root.append('g').selectAll('path').data(GEO.world.filter(f => f.k !== '250')).join('path').attr('class', 'nb').attr('d', path);
    root.append('path').attr('class', 'shadow').attr('d', path(GEO.frOutline)).attr('transform', 'translate(0,8)').attr('filter', 'url(#blur8)');
    const items = opt.layer === 'deps' ? GEO.deps : GEO.regions;
    root.append('g').selectAll('path').data(items).join('path').attr('class', 'area').attr('d', r => path(r.f)).each(function(r){ addEl(r.key, this); });
    if (opt.layer === 'deps') root.append('g').selectAll('path').data(GEO.regions).join('path').attr('class', 'regline').attr('d', r => path(r.f));
    root.append('path').attr('class', 'outline').attr('d', path(GEO.frOutline));
  } else {
    root.append('g').selectAll('path').data(GEO.world).join('path').attr('class', 'area').attr('d', path).each(function(f){ addEl(f.k, this); });
  }
  const over = root.append('g');
  const marks = svg.append('g').attr('class', 'marks').style('pointer-events', 'none');
  let T = d3.zoomIdentity, M = [], clickable = false;
  // Encart agrandi de l'Île-de-France (mode départements)
  let inset = null;
  if (opt.idfHost && GEO.deps){
    const pc = GEO.deps.filter(x => ['75', '92', '93', '94'].includes(x.code));
    const idf = pc.length === 4 ? pc : GEO.deps.filter(x => x.region === 'Île-de-France');
    if (idf.length){
      const S = 300;
      const ip = d3.geoConicConformal().parallels([44, 49]).rotate([-3, 0]).fitExtent([[44, 44], [S - 44, S - 44]], {type:'FeatureCollection', features:idf.map(x => x.f)});
      const ipath = d3.geoPath(ip);
      const factor = Math.round(ip.scale() / proj.scale());
      opt.idfHost.innerHTML = `<div class="idf-h"><span>${pc.length === 4 ? 'Paris et petite couronne' : 'Île-de-France'}</span><span>×${factor}</span></div>`;
      const isvg = d3.select(opt.idfHost).append('svg').attr('viewBox', `0 0 ${S} ${S}`).attr('class', svg.attr('class')).attr('role', 'img').attr('aria-label', 'Île-de-France agrandie');
      const cid = 'clip' + Math.random().toString(36).slice(2, 8);
      isvg.append('defs').append('clipPath').attr('id', cid).append('rect').attr('width', S).attr('height', S);
      const ig = isvg.append('g').attr('clip-path', `url(#${cid})`);
      const near = GEO.deps.filter(x => { const b = ipath.bounds(x.f); return b[1][0] > 0 && b[0][0] < S && b[1][1] > 0 && b[0][1] < S; });
      ig.append('g').selectAll('path').data(near).join('path').attr('class', 'area').attr('d', x => ipath(x.f)).each(function(x){ addEl(x.key, this); });
      ig.append('g').selectAll('path').data(GEO.regions).join('path').attr('class', 'regline').attr('d', r => ipath(r.f));
      const iover = ig.append('g');
      const imarks = isvg.append('g').style('pointer-events', 'none');
      isvg.on('click', ev => {
        if (!clickable || !opt.onPick) return;
        const [x, y] = d3.pointer(ev, isvg.node());
        const ll = ip.invert([x, y]); if (!ll || !isFinite(ll[0])) return;
        const m = isvg.node().getScreenCTM(); let sp = null;
        if (m){ const p = isvg.node().createSVGPoint(); p.x = x; p.y = y; const q = p.matrixTransform(m); sp = {x:q.x, y:q.y}; }
        opt.onPick(ll, null, sp);
      });
      inset = {isvg, ip, ipath, iover, imarks, S};
    }
  }
  const maxK = france ? 10 : 90;
  const zoom = d3.zoom().scaleExtent([1, maxK]).translateExtent([[0, 0], [W, H]]).clickDistance(9)
    .on('zoom', e => { T = e.transform; root.attr('transform', T); drawMarks(); });
  svg.call(zoom).on('dblclick.zoom', null);

  const toLL = ev => {
    const [x, y] = d3.pointer(ev, svg.node());
    const g = T.invert([x, y]);
    const ll = proj.invert(g);
    if (!ll || !isFinite(ll[0]) || !isFinite(ll[1])) return null;
    const back = proj(ll);
    if (!back || Math.hypot(back[0] - g[0], back[1] - g[1]) > 2) return null;
    return {ll, pt:[x, y]};
  };
  svg.on('click', ev => {
    if (!clickable || !opt.onPick) return;
    const r = toLL(ev); if (!r) return;
    const s = screenPt(r.pt);
    opt.onPick(r.ll, r.pt, s ? {x:s.x, y:s.y} : null);
  });
  function screenPt(pt){ const n = svg.node(), m = n.getScreenCTM(); if (!m) return null; const p = n.createSVGPoint(); p.x = pt[0]; p.y = pt[1]; return p.matrixTransform(m); }
  svg.on('mousemove', ev => {
    if (!opt.coordEl) return;
    const r = toLL(ev);
    opt.coordEl.textContent = r ? `${fmt1(Math.abs(r.ll[1]))}° ${r.ll[1] >= 0 ? 'N' : 'S'} · ${fmt1(Math.abs(r.ll[0]))}° ${r.ll[0] >= 0 ? 'E' : 'O'}` : 'Hors carte';
  });

  const pinShape = (layer, x, y, cls, sc = 1) => {
    const g = layer.append('g').attr('transform', `translate(${x},${y}) scale(${sc})`).append('g').attr('class', 'pin ' + (cls || 'pin-you'));
    g.append('path').attr('d', 'M0 0 C-5 -8 -10 -13 -10 -19 A10 10 0 1 1 10 -19 C10 -13 5 -8 0 0 Z');
    g.append('circle').attr('cx', 0).attr('cy', -19).attr('r', 3.6);
  };
  function drawMarks(){
    if (inset){
      inset.imarks.selectAll('*').remove();
      for (const m of M){
        if (m.type !== 'pin') continue;
        const p = inset.ip(m.ll);
        if (p && p[0] > -5 && p[0] < inset.S + 5 && p[1] > -5 && p[1] < inset.S + 5) pinShape(inset.imarks, p[0], p[1], m.cls, 1.15);
      }
    }
    marks.selectAll('*').remove();
    for (const m of M){
      const p = proj(m.ll); if (!p) continue;
      const [x, y] = T.apply(p);
      if (m.type === 'ring'){
        marks.append('circle').attr('class', 'ring').attr('cx', x).attr('cy', y).attr('r', m.r || 22);
      } else if (m.type === 'pin'){
        pinShape(marks, x, y, m.cls);
        if (m.label) marks.append('text').attr('class', 'lbl').attr('x', x + 14).attr('y', y - 22).text(m.label);
      } else if (m.type === 'label'){
        marks.append('text').attr('class', 'lbl km').attr('x', x).attr('y', y + 22).attr('text-anchor', 'middle').text(m.label);
      }
    }
  }
  function constrainT(t){
    const k = t.k;
    const x = clamp(t.x, W - W * k, 0), y = clamp(t.y, H - H * k, 0);
    return d3.zoomIdentity.translate(x, y).scale(k);
  }
  function zoomToBounds(b, mk = 12, dur = 700, pad = 1){
    const [[x0, y0], [x1, y1]] = b;
    const dx = Math.max(1, x1 - x0) * pad, dy = Math.max(1, y1 - y0) * pad, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const k = clamp(0.86 / Math.max(dx / W, dy / H), 1, Math.min(mk, maxK));
    const t = constrainT(d3.zoomIdentity.translate(W / 2 - cx * k, H / 2 - cy * k).scale(k));
    if (REDUCED || !dur) svg.call(zoom.transform, t);
    else svg.transition().duration(dur).ease(d3.easeCubicInOut).call(zoom.transform, t);
  }
  const boundsLL = lls => { const ps = lls.map(ll => proj(ll)).filter(Boolean); return [[d3.min(ps, p => p[0]), d3.min(ps, p => p[1])], [d3.max(ps, p => p[0]), d3.max(ps, p => p[1])]]; };
  return {
    svg, proj, path, W, H,
    setClickable(v){
      clickable = v;
      [svg, inset && inset.isvg].forEach(x => { if (x){ x.classed('clickable', v); x.classed('hoverable', v && !!opt.hover); } });
    },
    clear(){ M = []; drawMarks(); over.selectAll('*').remove(); if (inset) inset.iover.selectAll('*').remove(); areaEl.forEach(list => list.forEach(el => el.classList.remove('target', 'hit', 'reveal', 'wrong'))); },
    mark(m){ M.push(m); drawMarks(); },
    mark2(list){ M.push(...list); drawMarks(); },
    line(a, b){
      const ls = {type:'LineString', coordinates:[a, b]};
      over.append('path').attr('class', 'gline').attr('d', path(ls));
      if (inset) inset.iover.append('path').attr('class', 'gline').attr('d', inset.ipath(ls));
    },
    area(key, cls){ (areaEl.get(key) || []).forEach(el => { el.classList.add(cls); el.parentNode.appendChild(el); }); },
    featureBounds(f){ return path.bounds(f); },
    boundsLL,
    zoomToBounds,
    zoomFeature(f, ctx = 3, mk = 14){
      const b = path.bounds(f);
      const wide = (b[1][0] - b[0][0]) > W * 0.6;
      if (wide){ this.reset(); return; }
      zoomToBounds(b, mk, 750, ctx);
    },
    isTiny(f){ const b = path.bounds(f); return (b[1][0] - b[0][0]) * T.k < 14 && (b[1][1] - b[0][1]) * T.k < 14; },
    tinyAfter(f, k){ const b = path.bounds(f); return Math.max(b[1][0] - b[0][0], b[1][1] - b[0][1]) * k < 16; },
    reset(dur = 500){ if (REDUCED || !dur) svg.call(zoom.transform, d3.zoomIdentity); else svg.transition().duration(dur).call(zoom.transform, d3.zoomIdentity); },
    zoomBy(f){ svg.transition().duration(250).call(zoom.scaleBy, f); },
    k(){ return T.k; },
    screenPt,
    projectScreen(ll){ const p = proj(ll); return p ? this.screenPt(T.apply(p)) : null; }
  };
}

/* =====================================================================
   Accueil
   ===================================================================== */
let VIEW = 'home', DIFFK = store.get(LS.diff, 'moyen'), GLOBE = null;
if (!DIFF[DIFFK]) DIFFK = 'moyen';

let CONFIG = {};
function renderAnnounce(){
  const el = $('#announce'); if (!el) return;
  const t = typeof CONFIG.announce === 'string' ? CONFIG.announce.slice(0, 280) : '';
  const seen = store.get('ga2-ann-seen', '');
  el.hidden = !t || seen === t;
  el.innerHTML = t ? `<span>${esc(t)}</span><button class="linkbtn" data-act="ann-close" aria-label="Masquer l’annonce">Masquer</button>` : '';
}
const ADM = {tab:'joueurs', q:'', confirm:null, busy:false, names:null};
async function admAction(kind, uid, extra){
  const fs = FS(); if (!fs || !ADMIN_ME) return;
  const FV = firebase.firestore.FieldValue;
  ADM.busy = true;
  try {
    if (kind === 'photo') await fs.doc('players/' + uid).update({photo:FV.delete()});
    else if (kind === 'scores') await fs.doc('players/' + uid).update({best:{}, titles:{}, daily:FV.delete()});
    else if (kind === 'rename'){
      const o = await fs.doc('owners/' + uid).get(); const v = o.exists ? o.data() : null;
      const b = fs.batch(); b.delete(fs.doc('owners/' + uid));
      if (v && v.key) b.set(fs.doc('names/' + v.key), {uid:'__reserve__', pseudo:v.pseudo, at:Date.now()});
      await b.commit();
    }
    else if (kind === 'free'){ const b = fs.batch(); b.delete(fs.doc('names/' + uid)); await b.commit(); }
    else if (kind === 'ban') await fs.doc('bans/' + uid).set({at:Date.now(), pseudo:extra || ''});
    else if (kind === 'unban') await fs.doc('bans/' + uid).delete();
    else if (kind === 'delete'){ const b = fs.batch(); b.delete(fs.doc('players/' + uid)); b.delete(fs.doc('chat/' + uid)); await b.commit(); }
    else if (kind === 'msg'){
      const c = await fs.doc('chat/' + uid).get(); if (c.exists){ const v = c.data(); await fs.doc('chat/' + uid).set({...v, msgs:(v.msgs || []).filter(m => m.t !== extra)}); }
    }
    else if (kind === 'announce') await fs.doc('meta/config').set({...CONFIG, announce:extra || '', at:Date.now()});
    else if (kind === 'unlock-me'){
      const p = getProg(); p.xp = Math.max(p.xp, XP_MAX); ACH.forEach(a => { if (!p.ach[a.id]) p.ach[a.id] = Date.now(); }); MODES.forEach(m => { if (!p.modes[m.id]) p.modes[m.id] = 0; }); setProg(p);
      await fs.doc('players/' + DB.uid).set({xp:p.xp, ach:Object.keys(p.ach)}, {merge:true});
      renderProfChip();
    }
    else if (kind === 'reset-all'){
      const snap = await fs.collection('players').get();
      for (const d of snap.docs) await d.ref.update({best:{}, titles:{}, daily:FV.delete()});
    }
    toast('<b>Fait.</b>');
  } catch(e){ toast('Action refusée : ' + esc(e.code || e.message || 'erreur')); }
  ADM.busy = false; ADM.confirm = null;
  if (VIEW === 'admin') renderAdmin();
}
async function renderAdmin(){
  if (!ADMIN_ME){ renderHome(); return; }
  VIEW = 'admin'; stopGame(); if (GLOBE) GLOBE.stop();
  const fs = FS();
  if (fs && DB.uid) fs.doc('meta/admins').set({ids:[DB.uid]}).catch(() => {});
  let bans = new Set(), owners = new Map(), names = [];
  if (fs){
    try { const [b, o, n] = await Promise.all([fs.collection('bans').get(), fs.collection('owners').get(), fs.collection('names').get()]);
      b.docs.forEach(d => bans.add(d.id)); o.docs.forEach(d => owners.set(d.id, d.data())); names = n.docs.map(d => ({key:d.id, ...d.data()})); } catch(e){}
  }
  if (VIEW !== 'admin') return;
  const players = [...DB.players.entries()];
  const online = onlineList();
  const games = players.reduce((a, [, p]) => a + (p.games || 0), 0);
  const today = players.filter(([, p]) => p.daily && p.daily.d === dayKey()).length;
  const q = nameKey(ADM.q);
  const rows = players.filter(([id, p]) => !q || nameKey(p.pseudo).includes(q) || id.toLowerCase().includes(q))
    .sort((a, b) => (b[1].updated || 0) - (a[1].updated || 0) || (b[1].xp || 0) - (a[1].xp || 0));
  const btn = (kind, uid, label, danger, extra) => { const k = kind + ':' + uid + ':' + (extra || ''); const armed = ADM.confirm === k;
    return `<button class="btn small${danger ? ' danger' : ''}${armed ? ' armed' : ''}" data-act="adm" data-k="${esc(k)}">${armed ? 'Confirmer ?' : label}</button>`; };
  const msgs = [];
  CHAT.docs && CHAT.docs.forEach((c, uid) => (c.msgs || []).forEach(m => msgs.push({uid, pseudo:c.pseudo, color:c.color, t:m.t, x:m.x})));
  msgs.sort((a, b) => b.t - a.t);
  app.innerHTML = `<section class="admin">
    <div class="adm-head"><div><h1>Panneau de configuration</h1><p class="muted">Visible uniquement par toi. Les actions sont protégées côté serveur : personne d’autre ne peut les faire.</p></div>${VERIF}<span class="adm">Admin</span></div>
    <div class="carnet-stats">
      <div><b>${players.length}</b><span>joueurs inscrits</span></div>
      <div><b>${online.length}</b><span>en ligne maintenant</span></div>
      <div><b>${fmt(games)}</b><span>parties classées</span></div>
      <div><b>${today}</b><span>au défi du jour</span></div>
      <div><b>${names.filter(n => n.uid !== '__reserve__').length}</b><span>pseudos réservés</span></div>
      <div><b>${bans.size}</b><span>comptes suspendus</span></div>
    </div>
    <div class="tabs adm-tabs" role="group">${[['joueurs', 'Joueurs'], ['chat', 'Chat'], ['pseudos', 'Pseudos'], ['site', 'Site et saison']].map(([k, l]) => `<button class="tab" data-act="adm-tab" data-v="${k}" aria-pressed="${ADM.tab === k}">${l}</button>`).join('')}</div>
    ${ADM.tab === 'joueurs' ? `
      <div class="adm-search"><input id="admQ" type="search" placeholder="Chercher un pseudo ou un identifiant…" value="${esc(ADM.q)}"></div>
      <div class="glass tablewrap"><table class="lb adm-table"><thead><tr><th>Joueur</th><th>Niveau</th><th>Parties</th><th>Meilleur rang</th><th>Vu le</th><th>Actions</th></tr></thead><tbody>
      ${rows.map(([id, p]) => { const br = bestRankFor(id); const own = owners.get(id); const banned = bans.has(id);
        return `<tr class="${banned ? 'banned' : ''}"><td><span class="who">${avatarHTML(p.pseudo, p.color, br)}<span class="namecol"><span>${nameHTML(p.pseudo, id)}${banned ? ' <span class="fake">suspendu</span>' : ''}</span><small class="muted mono">${esc(id.slice(0, 10))}…${own ? '' : ' · pseudo non réservé'}</small></span></span></td>
          <td>${levelOf(p.xp || 0).L}</td><td>${p.games || 0}</td><td><span class="rk">${br >= 0 ? emblem(br) + ' ' + RANKS[br].n : '–'}</span></td><td class="muted small">${p.updated ? new Date(p.updated).toLocaleDateString('fr-FR', {day:'numeric', month:'short'}) : ''}</td>
          <td><div class="adm-acts">${id === DB.uid ? '<span class="muted small">toi</span>' : `${p.photo ? btn('photo', id, 'Retirer la photo') : ''}${btn('scores', id, 'Scores à zéro')}${own ? btn('rename', id, 'Forcer un nouveau pseudo') : ''}${banned ? btn('unban', id, 'Lever la suspension') : btn('ban', id, 'Suspendre', true, p.pseudo)}${btn('delete', id, 'Supprimer', true)}`}</div></td></tr>`; }).join('') || '<tr><td colspan="6" class="muted">Aucun joueur.</td></tr>'}
      </tbody></table></div>` : ''}
    ${ADM.tab === 'chat' ? `
      <div class="glass tablewrap"><table class="lb adm-table"><tbody>${msgs.slice(0, 80).map(m => `<tr><td class="muted small">${new Date(m.t).toLocaleString('fr-FR', {day:'numeric', month:'short', hour:'2-digit', minute:'2-digit'})}</td><td>${nameHTML(m.pseudo, m.uid)}</td><td class="adm-msg">${esc(m.x)}</td><td><div class="adm-acts">${btn('msg', m.uid, 'Supprimer', true, m.t)}</div></td></tr>`).join('') || '<tr><td class="muted">Aucun message.</td></tr>'}</tbody></table></div>` : ''}
    ${ADM.tab === 'pseudos' ? `
      <p class="muted">Chaque pseudo appartient à un seul compte. « Réservé » : bloqué après un changement forcé, personne ne peut le reprendre tant que tu ne le libères pas.</p>
      <div class="glass tablewrap"><table class="lb adm-table"><thead><tr><th>Pseudo</th><th>Propriétaire</th><th>Depuis</th><th></th></tr></thead><tbody>${names.sort((a, b) => (b.at || 0) - (a.at || 0)).map(n => `<tr><td><b>${esc(n.pseudo || n.key)}</b></td><td class="muted small mono">${n.uid === '__reserve__' ? 'réservé' : esc(String(n.uid).slice(0, 10)) + '…'}</td><td class="muted small">${n.at ? new Date(n.at).toLocaleDateString('fr-FR') : ''}</td><td><div class="adm-acts">${n.uid === '__reserve__' ? btn('free', n.key, 'Libérer') : ''}</div></td></tr>`).join('') || '<tr><td class="muted">Aucun pseudo.</td></tr>'}</tbody></table></div>` : ''}
    ${ADM.tab === 'site' ? `
      <div class="glass panel">
        <h3>Annonce sur le site</h3>
        <p class="muted small">Un bandeau affiché en haut de toutes les pages pour tous les joueurs (280 caractères).</p>
        <textarea id="admAnn" maxlength="280" rows="3" placeholder="Ex. : Nouveau mode Survie ! Qui tiendra le plus longtemps ?">${esc(CONFIG.announce || '')}</textarea>
        <div class="actions"><button class="btn primary" data-act="adm-ann">Publier l’annonce</button><button class="btn" data-act="adm-ann-off">Retirer l’annonce</button></div>
      </div>
      <div class="glass panel">
        <h3>${SEASON}</h3>
        <p class="muted small">Fin le ${seasonEndLabel()} (${seasonLeft()}). La saison suivante démarre toute seule.</p>
        <p class="muted small">Remise à zéro manuelle : efface les records, titres et défis de tous les joueurs. Les pseudos, niveaux, succès et photos restent.</p>
        <div class="actions">${btn('reset-all', 'all', 'Remettre tous les scores à zéro', true)}</div>
      </div>
      <div class="glass panel">
        <h3>Mon compte admin</h3>
        <p class="muted small">Niveau ${MAX_LEVEL} et tous les succès, titre « Maître de l’Atlas » compris. Tes scores au classement ne changent pas.</p>
        <div class="actions">${btn('unlock-me', 'me', 'Tout débloquer sur mon compte')}</div>
      </div>` : ''}
  </section>`;
  const qi = $('#admQ'); if (qi){ qi.addEventListener('input', () => { ADM.q = qi.value; clearTimeout(ADM.qt); ADM.qt = setTimeout(() => { renderAdmin().then(() => { const n = $('#admQ'); if (n){ n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }); }, 250); }); }
  pushPresence();
}

async function renderPassport(){
  VIEW = 'passport'; stopGame(); if (GLOBE) GLOBE.stop();
  app.innerHTML = `<section class="passport"><div class="loading" style="position:static"><div><div class="spinner"></div>Ouverture du passeport…</div></div></section>`;
  try { await geoP; await loadDeps(); } catch(e){}
  if (VIEW !== 'passport') return;
  const p = getProg(), prof = getProfile();
  const cs = COUNTRIES.filter(c => c.f), nc = cs.filter(c => p.found.c[c.key]).length;
  const nd = (GEO.deps || []).filter(x => p.found.d[x.key]).length, td = (GEO.deps || []).length;
  const conts = Object.entries(CONT).map(([k, n]) => { const all = cs.filter(c => c.cont === k); const got = all.filter(c => p.found.c[c.key]).length; return {n, got, all:all.length}; }).filter(x => x.all);
  const W = 960, H = 480;
  const wp2 = d3.geoNaturalEarth1().fitExtent([[6, 6], [W - 6, H - 6]], {type:'Sphere'});
  const wpath = d3.geoPath(wp2);
  const fp = d3.geoConicConformal().parallels([44, 49]).rotate([-3, 0]).fitExtent([[10, 10], [470, 470]], {type:'FeatureCollection', features:(GEO.deps || []).map(x => x.f)});
  const fpath = d3.geoPath(fp);
  const stamps = [...Object.entries(p.found.c).map(([k, t]) => ({k, t, c:countryByKey.get(k)})), ...Object.entries(p.found.d).map(([k, t]) => ({k, t, d:(GEO.deps || []).find(x => x.key === k)}))]
    .filter(x => x.c || x.d).sort((a, b) => b.t - a.t).slice(0, 36);
  const date = t => t > 10 ? new Date(t).toLocaleDateString('fr-FR', {day:'2-digit', month:'2-digit', year:'2-digit'}) : '';
  app.innerHTML = `<section class="passport">
    <div class="pp-cover">
      <div><p class="pp-kicker">République des géographes</p><h1>Passeport</h1><p class="muted">${prof ? esc(prof.pseudo) : 'Voyageur anonyme'} · chaque pays ou département trouvé en jouant ajoute un tampon.</p></div>
      <div class="pp-counts"><div><b>${nc}</b><span>/ ${cs.length} pays</span></div><div><b>${nd}</b><span>/ ${td} départements</span></div></div>
    </div>
    <div class="pp-map glass"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Carte du monde des pays tamponnés">
      <path class="pp-sphere" d="${wpath({type:'Sphere'})}"/><path class="pp-grat" d="${wpath(d3.geoGraticule10())}"/>
      ${cs.map(c => `<path class="pp-c${p.found.c[c.key] ? ' on' : ''}" d="${wpath(c.f)}"><title>${esc(c.name)}</title></path>`).join('')}
    </svg></div>
    <div class="pp-conts">${conts.map(x => `<div><span>${x.n}</span><b>${x.got}/${x.all}</b><i style="--w:${(x.got / x.all * 100).toFixed(1)}%"></i></div>`).join('')}</div>
    <div class="pp-row">
      <div class="pp-fr glass"><svg viewBox="0 0 480 480" role="img" aria-label="Carte des départements tamponnés">${(GEO.deps || []).map(x => `<path class="pp-d${p.found.d[x.key] ? ' on' : ''}" d="${fpath(x.f)}"><title>${esc(x.name)} (${x.code})</title></path>`).join('')}</svg></div>
      <div class="pp-stamps">
        <h2>Derniers tampons</h2>
        ${stamps.length ? `<div class="stamps">${stamps.map((x, i) => { const rot = ((x.k.charCodeAt(x.k.length - 1) * 37) % 24) - 12;
          return x.c ? `<div class="pstamp" style="--r:${rot}deg;--i:${i}"><img src="${FLAG(x.k)}" alt=""><b>${esc(x.c.name)}</b><small>${date(x.t)}</small></div>`
                     : `<div class="pstamp dep" style="--r:${rot}deg;--i:${i}"><span class="st-n">${esc(x.d.code)}</span><b>${esc(x.d.name)}</b><small>${date(x.t)}</small></div>`; }).join('')}</div>`
          : `<p class="muted">Aucun tampon pour l’instant. Trouve un pays ou un département dans n’importe quelle épreuve et il s’ajoute ici.</p><button class="btn primary" data-act="play">Voir les départs</button>`}
      </div>
    </div>
  </section>`;
  window.scrollTo({top:0});
  pushPresence();
}

function renderCarnet(){
  VIEW = 'carnet'; stopGame(); if (GLOBE) GLOBE.stop();
  const p = getProg(), lv = levelOf(p.xp), prof = getProfile(), best = myBest(), ri = myTopRank();
  const acc = p.answers ? Math.round(p.hits / p.answers * 100) : 0;
  const unlocked = ACH.filter(a => p.ach[a.id]).length;
  const date = t => new Date(t).toLocaleDateString('fr-FR', {day:'numeric', month:'short'}) + ' · ' + new Date(t).toLocaleTimeString('fr-FR', {hour:'2-digit', minute:'2-digit'});
  app.innerHTML = `<section class="carnet">
    <div class="carnet-head">
      <div class="ch-id">${prof ? avatarHTML(prof.pseudo, prof.color, ri) : ''}<div><h1>${prof ? nameHTML(prof.pseudo, DB.uid || prof.id) : 'Mon carnet'}</h1><p class="muted">Niveau ${lv.L} · ${levelName(lv.L)} · ${fmt(p.xp)} XP au total</p><button class="btn small" data-act="passport" style="margin-top:8px">Mon passeport</button>${ADMIN_ME ? '<button class="btn adm-btn small" data-act="admin" style="margin-top:8px">Panneau admin</button>' : ''}<button class="btn small" data-act="profile" style="margin-top:8px">Modifier ma photo</button></div></div>
      <div class="ch-lvl"><span class="lvl-big">${lv.L}</span><div class="xp-bar"><i style="width:${(lv.into / lv.need * 100).toFixed(1)}%"></i></div><small class="muted">${lv.max ? 'Niveau maximum atteint' : fmt(lv.need - lv.into) + ' XP avant le niveau ' + (lv.L + 1)}</small></div>
    </div>
    <div class="carnet-stats">
      <div><b>${fmt(p.games)}</b><span>parties</span></div>
      <div><b>${acc} %</b><span>de bonnes réponses</span></div>
      <div><b>×${p.bestStreak}</b><span>meilleure série</span></div>
      <div><b>${unlocked}/${ACH.length}</b><span>succès</span></div>
      <div><b>${p.survie || '–'}</b><span>record en Survie</span></div>
      <div><b>${p.chrono || '–'}</b><span>record en Chrono 60 s</span></div>
    </div>
    <div class="sec-head"><h2>Succès</h2><p>Chaque succès rapporte 120 XP.</p></div>
    <div class="ach-grid">${ACH.map(a => `<div class="ach${p.ach[a.id] ? ' on' : ''}"><span class="ach-ic">${ACH_ICON(a.id)}</span><b>${esc(a.n)}</b><small>${esc(a.d)}</small></div>`).join('')}</div>
    <div class="sec-head"><h2>Records de la saison</h2><p>Ton meilleur score dans chaque case de l’atlas.</p></div>
    <div class="rec-grid">${MODES.slice().sort((a, b) => refOf(a.id).localeCompare(refOf(b.id))).map(m => { const b = best[m.id]; const rf = b ? rankFull(b.score) : null;
      return `<button class="rec${b ? '' : ' off'}" data-act="mode" data-id="${m.id}"><span class="tref">${refOf(m.id)}</span><span class="rec-n">${esc(m.short)}</span>${b ? `<span class="rec-s">${emblem(rf.i, rf.div)}<b>${fmt(b.score)}</b></span>` : '<span class="muted small">à jouer</span>'}</button>`; }).join('')}</div>
    <div class="sec-head"><h2>Dernières parties</h2></div>
    ${p.hist.length ? `<div class="glass tablewrap"><table class="lb hist"><tbody>${p.hist.slice(0, 25).map(h => { const m = modeById(h.m); const rf = rankFull(h.s); return `<tr><td class="muted small">${date(h.t)}</td><td><span class="tref">${refOf(h.m)}</span> ${esc(m ? m.name : h.m)}</td><td class="muted small">${DIFF[h.dk] ? DIFF[h.dk].label : ''}</td><td>${h.h}/${h.n}</td><td><span class="rk">${emblem(rf.i, rf.div)} ${rf.name}</span></td><td class="num"><b>${fmt(h.s)}</b></td></tr>`; }).join('')}</tbody></table></div>` : `<div class="glass empty">Aucune partie pour l’instant.<br><br><button class="btn primary" data-act="play">Ouvrir l’atlas</button></div>`}
  </section>`;
  window.scrollTo({top:0});
  pushPresence();
}

function renderHome(){
  VIEW = 'home'; stopGame();
  const di = dailyInfo(), mine = dailyMine(), ri = myTopRank();
  const nb = n => MODES.filter(m => PLACE[m.id] && PLACE[m.id][0] === n && !m.explore && PLACE[m.id][1] !== 'special').length;
  app.innerHTML = `
  <section class="hm-hero">
    <div class="hm-text">
      <h1>Latitudo</h1>
      <p class="hm-lede">La géographie en jeu : cartes, capitales, drapeaux et vraies photos de rue. Gratuit, dans ton navigateur.</p>
      <div class="hm-cta">
        <button class="btn primary big" data-act="play">Jouer</button>
        <button class="btn big" data-act="daily">Défi du jour</button>
        <button class="btn big install-btn" data-act="install" ${canInstall() ? '' : 'hidden'}>Installer l’appli</button>
      </div>
      <p class="hm-me" id="heroMe">${heroMeHTML()}</p>
    </div>
    <div class="hm-globe"><canvas id="globe" aria-label="Globe terrestre en rotation, fais-le tourner" role="img"></canvas><p class="hm-coords" id="coords">Fais tourner le globe</p></div>
  </section>

  <section class="hm-daily">
    <div class="hm-d-txt">
      <span class="hm-tag">Défi du jour n°${di.n}</span>
      <h2>${esc(SHORT_NAME[di.mode.id] || di.mode.name)}</h2>
      <p>${di.mode.explore ? 5 : 10} questions, niveau Moyen. La même partie pour tout le monde, seul ton premier essai compte. Nouveau défi dans ${untilMidnight()}.</p>
    </div>
    <div class="hm-d-act">${mine
      ? `<div class="hm-d-score"><b>${fmt(mine.score)}</b><span>points aujourd’hui</span></div><button class="btn primary" data-act="board" data-tab="defi">Voir le classement</button>`
      : `<button class="btn primary big" data-act="daily">Relever le défi</button>`}</div>
  </section>

  <section class="hm-explore">
    <div class="hm-x-txt">
      <h2>Explorer</h2>
      <p>Tu es lâché dans une rue, en photo à 360°. Regarde autour de toi, avance avec les flèches, puis place ton épingle sur la carte.</p>
    </div>
    <div class="hm-x-btns">
      <button class="hm-x" data-act="mode" data-id="explorer"><b>France</b><small>5 photos à 360°</small><span class="mode-best" data-best="explorer"></span></button>
      <button class="hm-x" data-act="mode" data-id="explorer-eu"><b>Europe</b><small>5 photos à 360°</small><span class="mode-best" data-best="explorer-eu"></span></button>
      <button class="hm-x" data-act="mode" data-id="explorer-monde"><b>Monde</b><small>5 photos à 360°</small><span class="mode-best" data-best="explorer-monde"></span></button>
    </div>
  </section>

  ${LANG === 'fr' ? `<section class="hm-explore hm-cg">
    <div class="hm-x-txt">
      <h2>Culture générale</h2>
      <p>Grands événements du monde, histoire de l’Europe et de la France, sciences : près de 300 questions en QCM, du niveau Facile à Expert, tirées au hasard.</p>
    </div>
    <div class="hm-x-btns">
      <a class="hm-x" href="${(window.LAT_BASE || '/')}culture-generale/"><b>Jouer au quiz</b><small>10 questions · 4 niveaux</small></a>
    </div>
  </section>` : ''}

  <section class="hm-lib" id="modes">
    <div class="hm-lib-head">
      <h2>Tous les jeux</h2>
      <div class="hm-levels" role="group" aria-label="Niveau de difficulté">
        ${Object.entries(DIFF).map(([k, d]) => `<button class="diff hm-lv" data-act="diff" data-v="${k}" aria-pressed="${k === DIFFK}" title="${esc(d.lines.join(' · '))}">${d.label}</button>`).join('')}
      </div>
    </div>
    <div class="hm-tabs" role="tablist" aria-label="Territoire">
      ${[['fr', 'France', nb('fr')], ['eu', 'Europe', nb('eu')], ['monde', 'Monde', nb('monde')], ['hs', 'Spécial', 3]].map(([v, n, c]) => `<button class="zone-tab hm-tab" role="tab" data-act="zone" data-v="${v}" aria-selected="${ATLAS_ZONE === v}">${n} <small>${c}</small></button>`).join('')}
    </div>
    <div class="hm-grid" id="zonePanel">${zonePanelHTML(ATLAS_ZONE)}</div>
  </section>

  ${adSlotHTML('home')}
  <section class="hm-ranks">
    <div class="hm-r-txt"><h2>Grimpe les rangs</h2>
      <p>Ton meilleur score de la saison fixe ton rang, de la Boussole jusqu’à Atlas. Plus tu es précis et rapide, plus tu marques. ${SEASON} : encore ${seasonLeft().replace(/^encore /, '')}.</p>
      <button class="btn" data-act="board">Voir le classement</button></div>
    <div class="hm-r-list">${RANKS.map((r, i) => `<div class="hm-r ${i === ri ? 'cur' : ''}" title="${esc(MEDALS[i].mean)}">${emblem(i, 0)}<b>${r.n}</b><small>${fmt(r.min)} pts</small></div>`).join('')}</div>
  </section>

  <footer class="hm-foot">
    <div class="hm-lang">${langPickerHTML()}</div>
    <p>Cartes : Natural Earth via world-atlas, Highcharts Map Collection. Photos de rue : Panoramax. Les tracés sont simplifiés pour le jeu.</p>
    ${SITE_MODE ? (window.LAT_SEO_LINKS ? '<div class="legal-links">' + window.LAT_SEO_LINKS.map(x => `<a href="${esc(x[0])}">${esc(x[1])}</a>`).join('') + '</div>' : '<div class="legal-links"><a href="/quiz-departements-francais.html">Quiz départements</a><a href="/quiz-regions-de-france.html">Quiz régions</a><a href="/quiz-pays-du-monde.html">Quiz pays</a><a href="/quiz-capitales-du-monde.html">Quiz capitales</a><a href="/quiz-drapeaux-du-monde.html">Quiz drapeaux</a><a href="/quiz-prefectures.html">Quiz préfectures</a><a href="/culture-generale/">Quiz culture générale</a></div>') + '<div class="legal-links"><a href="/mentions-legales.html">Mentions légales</a><a href="/confidentialite.html">Confidentialité et cookies</a><a href="#" data-act="consent">Choix publicitaires</a><a href="#" data-act="install-guide">Installer l’appli</a></div>' : ''}
  </footer>`;
  updateHomeBest();
  fillAds();
  pushPresence();
  startGlobe($('#globe'));
  Promise.all([landP, geoP]).then(() => { if (VIEW === 'home') renderMinis(); loadDeps().then(() => { if (VIEW === 'home') renderMinis(); }).catch(() => {}); }).catch(() => {
    document.querySelectorAll('.mini').forEach(el => { el.classList.remove('loading'); el.innerHTML = '<span class="muted small">Cartes indisponibles</span>'; });
  });
}
function heroMeHTML(){
  const p = getProfile(), ri = myTopRank();
  return p
    ? `${avatarHTML(p.pseudo, p.color, ri)} ${DB.uid || !SITE_MODE ? nameHTML(p.pseudo, DB.uid || p.id) : '<span class="pn">' + esc(p.pseudo) + '</span>'} <span class="muted">${ri >= 0 ? 'meilleur rang ' + RANKS[ri].n : 'pas encore classé cette saison'}</span> ${allTitlesHTML(DB.uid || p.id, ri)}`
    : `<button class="linkbtn" data-act="profile">Crée ton profil</button> <span class="muted">pour entrer au classement</span>`;
}
const GEO_FACTS = ['Le Brésil touche 10 des 12 autres pays d’Amérique du Sud', 'La France a 12 fuseaux horaires, record du monde', 'Le plus petit département : Paris, 105 km²', 'La Guyane est le plus grand département : 83 846 km²', 'Le Kazakhstan est le plus grand pays sans accès à l’océan', 'Le Lesotho est entièrement entouré par l’Afrique du Sud', 'Le mont Blanc culmine à 4 806 m', 'Le Canada a le plus long littoral du monde', 'La Loire est le plus long fleuve de France : 1 006 km', 'Le Vatican fait 0,44 km²', 'Le Népal a le seul drapeau non rectangulaire', 'La Russie s’étend sur 11 fuseaux horaires'];
function tickerHTML(){
  const recent = [];
  DB.players.forEach((p, id) => { for (const mid in p.best){ const b = p.best[mid]; if (modeById(mid)) recent.push({p, id, mid, s:b.score, at:b.at || 0}); } });
  recent.sort((a, b) => b.at - a.at || b.s - a.s);
  const plane = '<svg class="tk-sep" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12 l-8 -5 h2 l5 3.5 h1.5 a1.5 1.5 0 0 1 0 3 h-1.5 l-5 3.5 h-2z M3 12 h9" fill="currentColor" stroke="currentColor" stroke-width="1.2"/></svg>';
  const items = recent.slice(0, 10).map(x => `<span class="tk-i">${emblem(rankIdx(x.s))}<b>${esc(x.p.pseudo)}</b> ${fmt(x.s)} pts <em>${esc(SHORT_NAME[x.mid] || x.mid)}</em></span>`);
  const facts = GEO_FACTS.slice().sort(() => Math.random() - .5).slice(0, items.length ? 4 : 8).map(f => `<span class="tk-i tk-f">${esc(f)}</span>`);
  const all = [];
  if (DB.players.size) all.push(`<span class="tk-i tk-live"><i></i>${DB.players.size} joueurs au classement</span>`);
  for (let k = 0; k < Math.max(items.length, facts.length); k++){ if (items[k]) all.push(items[k]); if (facts[k] && k % 2 === 1 || facts[k] && !items.length) all.push(facts[k]); }
  const row = all.join(plane) + plane;
  return row + row;
}
function updateTicker(){ const t = $('#ticker'); if (t && DB.players.size && !t.dataset.live){ t.dataset.live = '1'; t.innerHTML = tickerHTML(); } }
/* Titre cinétique : les lettres s'élargissent ou se resserrent selon le curseur */
function kinetic(){
  if (REDUCED || matchMedia('(hover:none)').matches) return;
  document.querySelectorAll('.kin').forEach(h => {
    const zone = h.closest('section') || h;
    const spans = [...h.querySelectorAll('span')];
    setTimeout(() => spans.forEach(sp => { sp.style.animation = 'none'; sp.style.opacity = 1; }), 1900);
    zone.addEventListener('pointermove', e => {
      spans.forEach(sp => { const r = sp.getBoundingClientRect(), d = Math.hypot(e.clientX - (r.left + r.width / 2), (e.clientY - (r.top + r.height / 2)) * 1.4);
        const k = clamp(1 - d / 380, 0, 1); sp.style.fontStretch = (125 - k * 63).toFixed(1) + '%'; sp.style.fontWeight = Math.round(900 - k * 300); });
    });
    zone.addEventListener('pointerleave', () => spans.forEach(sp => { sp.style.fontStretch = ''; sp.style.fontWeight = ''; }));
  });
}
/* Cartes de rang holographiques */
function holoCards(){
  const box = document.querySelector('.rewards'); if (!box || REDUCED) return;
  box.addEventListener('pointermove', e => { const c = e.target.closest('.rw'); if (!c) return;
    const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    c.style.setProperty('--mx', (x * 100).toFixed(1) + '%'); c.style.setProperty('--my', (y * 100).toFixed(1) + '%');
    c.style.transform = `perspective(700px) rotateY(${((x - .5) * 16).toFixed(2)}deg) rotateX(${((.5 - y) * 16).toFixed(2)}deg) translateY(-4px)`; });
  box.addEventListener('pointerout', e => { const c = e.target.closest('.rw'); if (c && !c.contains(e.relatedTarget)) c.style.transform = ''; });
}
/* Boutons aimantés */
function magnets(){
  if (REDUCED || matchMedia('(hover:none)').matches) return;
  document.querySelectorAll('.cy-hero .btn.primary, .magnet').forEach(b => {
    b.addEventListener('pointermove', e => { const r = b.getBoundingClientRect(); b.style.transform = `translate(${((e.clientX - r.left - r.width / 2) * .22).toFixed(1)}px,${((e.clientY - r.top - r.height / 2) * .3).toFixed(1)}px)`; });
    b.addEventListener('pointerleave', () => { b.style.transform = ''; });
  });
}
function updateHomeBest(){
  const hm = $('#heroMe'); if (hm) hm.innerHTML = heroMeHTML();
  const best = myBest();
  document.querySelectorAll('[data-best]').forEach(el => {
    const b = best[el.dataset.best];
    el.innerHTML = b ? `${emblem(rankIdx(b.score))}<span>Record <b>${fmt(b.score)}</b> · ${RANKS[rankIdx(b.score)].n}</span>` : '';
  });
}
const miniPin = p => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="18" style="fill:none;stroke:#ffb547;stroke-width:2;stroke-dasharray:4 4"/><g transform="translate(${p[0].toFixed(1)},${p[1].toFixed(1)})"><path d="M0 0 C-3 -5 -6 -8 -6 -11 A6 6 0 1 1 6 -11 C6 -8 3 -5 0 0Z" fill="#ff5b3a" stroke="#fff" stroke-width="1.2"/></g>`;
function gameCard(m){
  return `<button class="gcard" data-act="mode" data-id="${m.id}">
    <span class="gc-mini mini loading" data-mini="${m.id}"></span>
    <span class="gc-body"><span class="gc-top"><span class="tref">${refOf(m.id)}</span><span class="gc-kind">${m.explore ? '360°' : m.type === 'map' ? 'Carte' : m.type === 'choice' ? 'QCM' : m.type === 'mix' ? 'Mélange' : 'Saisie'}</span></span>
      <b class="gc-name">${esc(SHORT_NAME[m.id] || m.name)}</b><span class="gc-desc">${esc(SHORT[m.id] || '')}</span><span class="gc-best mode-best" data-best="${m.id}"></span></span></button>`;
}
const durOf = m => m.explore ? '5 manches' : m.chrono ? '60 s' : m.survival ? 'sans fin' : '10 questions';
function depRow(m){
  return `<button class="dep-row" data-act="mode" data-id="${m.id}">
    <span class="d-ref"><span class="flap" data-t="${refOf(m.id)}">${refOf(m.id)}</span></span>
    <span class="d-dest"><b class="flap" data-t="${esc(SHORT_NAME[m.id] || m.name)}">${esc(SHORT_NAME[m.id] || m.name)}</b><small>${esc(SHORT[m.id] || '')}</small></span>
    <span class="d-type">${m.explore ? 'Photo 360°' : m.type === 'map' ? 'Carte' : m.type === 'choice' ? 'QCM' : m.type === 'mix' ? 'Mélange' : 'Saisie'}</span>
    <span class="d-dur">${durOf(m)}</span>
    <span class="d-rec mode-best" data-best="${m.id}"></span>
    <span class="d-go">Embarquer<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12 l-8 -5 h2 l5 3.5 h1.5 a1.5 1.5 0 0 1 0 3 h-1.5 l-5 3.5 h-2z M3 12 h9" fill="currentColor" stroke="currentColor" stroke-width="1.2"/></svg></span></button>`;
}
const KIND = m => m.explore ? 'Photo 360°' : m.type === 'map' ? 'Sur la carte' : m.type === 'choice' ? 'QCM' : m.type === 'mix' ? 'Mélange' : 'À taper';
const geoReady = () => !!(GEO && GEO.land && GEO.regions && GEO.regions.length);
function libCard(m){
  return `<button class="hm-card" data-act="mode" data-id="${m.id}">
    <span class="hm-mini mini loading" data-mini="${m.id}"></span>
    <span class="hm-c-body"><b>${esc(SHORT_NAME[m.id] || m.name)}</b><span>${esc(SHORT[m.id] || '')}</span>
    <span class="hm-c-foot"><em>${KIND(m)}</em><span class="mode-best" data-best="${m.id}"></span></span></span></button>`;
}
function zonePanelHTML(zone){
  if (zone === 'hs') return MODES.filter(m => PLACE[m.id] && PLACE[m.id][1] === 'special').map(libCard).join('')
    + `<button class="hm-card hm-duel" data-act="duel-new"><span class="hm-mini hm-vs" aria-hidden="true">VS</span><span class="hm-c-body"><b>Duel entre amis</b><span>Envoie un lien : mêmes questions pour tous, scores en direct</span><span class="hm-c-foot"><em>Multijoueur</em></span></span></button>`;
  const order = ['carte', 'memoire', 'oeil'];
  return MODES.filter(m => PLACE[m.id] && PLACE[m.id][0] === zone && !m.explore && PLACE[m.id][1] !== 'special')
    .sort((a, b) => order.indexOf(PLACE[a.id][1]) - order.indexOf(PLACE[b.id][1])).map(libCard).join('');
}
/* ---------- Embarquement : écran de transition avant une épreuve ---------- */
function boarding(mode, duel){
  if (REDUCED) return;
  document.querySelectorAll('.boarding').forEach(x => x.remove());
  const el = document.createElement('div'); el.className = 'boarding'; el.setAttribute('aria-hidden', 'true');
  el.innerHTML = `<div class="b-panel"><span class="flap b-k" data-t="${duel ? 'DUEL ' + duel.code : 'EMBARQUEMENT IMMÉDIAT'}"></span><span class="flap b-gate" data-t="PORTE ${refOf(mode.id) || '–'}"></span><span class="flap b-dest" data-t="${esc((SHORT_NAME[mode.id] || mode.name).toUpperCase())}"></span><svg class="b-plane" viewBox="0 0 24 24"><path d="M21 12 l-8 -5 h2 l5 3.5 h1.5 a1.5 1.5 0 0 1 0 3 h-1.5 l-5 3.5 h-2z M3 12 h9" fill="currentColor" stroke="currentColor" stroke-width="1.2"/></svg></div>`;
  document.body.appendChild(el);
  flapIn(el);
  setTimeout(() => el.classList.add('out'), 1050);
  setTimeout(() => el.remove(), 1500);
}
/* ---------- Duels entre amis : mêmes questions, progression en direct ---------- */
const DUEL = {code:null, room:null, unsub:null};
function duelCodeNew(){ const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; return Array.from({length:5}, () => A[Math.floor(Math.random() * A.length)]).join(''); }
function closeModals(){ document.querySelectorAll('.modal').forEach(m => m.remove()); }
function duelListen(code, cb){
  const fs = FS(); if (!fs) return;
  if (DUEL.unsub) DUEL.unsub();
  DUEL.code = code;
  DUEL.unsub = fs.doc('rooms/' + code).onSnapshot(sn => { DUEL.room = sn.exists ? sn.data() : null; cb && cb(); renderDuelLive(); }, () => {});
}
function duelPlayers(){
  const r = DUEL.room; if (!r || !r.players) return [];
  return Object.entries(r.players).map(([id, v]) => ({id, p:String(v.p || '?').slice(0, 16), c:/^#[0-9a-fA-F]{3,8}$/.test(String(v.c || '')) ? v.c : '#F7F2E8', s:+v.s || 0, i:+v.i || 0, done:!!v.done})).sort((a, b) => b.s - a.s || b.i - a.i);
}
function renderDuelLive(){
  const el = $('#duelLive');
  if (el){ const n = G ? G.qs.length : 10; el.innerHTML = duelPlayers().filter(x => x.id !== DB.uid).slice(0, 4).map(x => `<div class="dl-row"><span class="dl-n">${esc(x.p)}</span><span class="dl-bar"><i style="width:${Math.min(100, x.i / n * 100).toFixed(0)}%"></i></span><b>${fmt(x.s)}</b>${x.done ? '<em>fini</em>' : ''}</div>`).join('') || '<div class="dl-wait">En attente de ton adversaire…</div>'; }
  const lob = $('#duelLobby'); if (lob) lob.innerHTML = duelLobbyHTML();
  const end = $('#duelEnd'); if (end) end.innerHTML = duelEndHTML();
}
function duelLobbyHTML(){
  const r = DUEL.room; if (!r) return '<p class="muted">Duel introuvable : vérifie le lien.</p>';
  const m = modeById(r.mode);
  return `<p class="duel-route"><span class="tref">${refOf(r.mode)}</span> ${esc(m ? m.name : r.mode)} · ${DIFF[r.dk] ? DIFF[r.dk].label : ''}</p>
    <ul class="duel-list">${duelPlayers().map(x => `<li><span class="avatar" style="--av:${x.c}">${esc(x.p[0].toUpperCase())}</span>${esc(x.p)}${x.id === r.host ? ' <small>a lancé le duel</small>' : ''}${x.done ? ` <b>${fmt(x.s)} pts</b>` : x.i ? ` <small>question ${x.i}</small>` : ''}</li>`).join('')}</ul>`;
}
function duelEndHTML(){
  const ps = duelPlayers(); if (!ps.length) return '';
  const allDone = ps.every(x => x.done), me = ps.findIndex(x => x.id === DB.uid);
  return `<h3>Duel ${esc(DUEL.code)}</h3>
    <p class="muted small">${allDone ? (me === 0 ? 'Tu remportes le duel !' : 'Duel terminé.') : 'Les autres joueurs sont encore en vol : les scores se mettent à jour en direct.'}</p>
    <ol class="duel-podium">${ps.map((x, k) => `<li class="${x.id === DB.uid ? 'me' : ''}"><span class="dp-k">${k + 1}</span><span class="avatar" style="--av:${x.c}">${esc(x.p[0].toUpperCase())}</span><span class="dp-n">${esc(x.p)}</span><b>${fmt(x.s)}</b><small>${x.done ? 'arrivé' : 'question ' + x.i}</small></li>`).join('')}</ol>
    <div class="actions"><button class="btn" data-act="duel-copy">Inviter d’autres joueurs</button><button class="btn" data-act="duel-new" data-id="${esc(DUEL.room ? DUEL.room.mode : '')}">Nouveau duel</button></div>`;
}
async function duelPush(done){
  if (!G || !G.duel || !FS() || !DB.uid) return;
  const prof = getProfile() || {pseudo:'?', color:'#fff'};
  try { await FS().doc('rooms/' + G.duel).update({['players.' + DB.uid]:{p:prof.pseudo, c:prof.color, s:Math.round(G.raw * DIFF[G.dk].mult), i:G.log.length, done:!!done, t:Date.now()}}); } catch(e){}
}
function duelModal(inner){
  closeModals();
  const wrap = document.createElement('div'); wrap.className = 'modal';
  wrap.innerHTML = `<div class="box glass duel-box" role="dialog" aria-modal="true" aria-label="Duel">${inner}</div>`;
  wrap.addEventListener('click', e => { if (e.target === wrap || e.target.closest('[data-close]')) wrap.remove(); });
  document.body.appendChild(wrap);
  return wrap;
}
function openDuelCreate(pre){
  if (!FS() || !DB.uid){ toast('Les duels demandent une connexion internet.'); return; }
  if (!getProfile()){ openProfile(() => openDuelCreate(pre)); return; }
  const list = MODES.filter(m => !m.survival && !m.chrono);
  const w = duelModal(`<h2>Défier des amis</h2>
    <p class="muted">Tout le monde joue les mêmes questions, au même niveau. Vous voyez vos progressions en direct.</p>
    <div class="field"><label for="duelMode">Épreuve</label><select id="duelMode">${ZONES.map(z => `<optgroup label="${z.name}">${list.filter(m => PLACE[m.id] && PLACE[m.id][0] === z.id).map(m => `<option value="${m.id}" ${m.id === pre ? 'selected' : ''}>${refOf(m.id)} · ${esc(SHORT_NAME[m.id] || m.name)}</option>`).join('')}</optgroup>`).join('')}</select></div>
    <p class="muted small">Niveau : <b>${DIFF[DIFFK].label}</b> (change-le dans le tableau des départs).</p>
    <p class="err" id="duelErr"></p>
    <div class="actions"><button class="btn primary" id="duelGo">Créer le duel</button><button class="btn" data-close>Annuler</button></div>`);
  $('#duelGo', w).addEventListener('click', async () => {
    const mode = $('#duelMode', w).value, prof = getProfile(), code = duelCodeNew(), seed = (Math.random() * 4294967296) >>> 0;
    try { await FS().doc('rooms/' + code).set({mode, dk:DIFFK, seed, host:DB.uid, at:Date.now(), players:{[DB.uid]:{p:prof.pseudo, c:prof.color, s:0, i:0, done:false, t:Date.now()}}}); }
    catch(e){ $('#duelErr', w).textContent = 'Impossible de créer le duel. Réessaie.'; return; }
    openDuelLobby(code);
  });
}
function openDuelLobby(code){
  const url = SITE_URL + '?duel=' + code;
  duelModal(`<p class="duel-code-k">Duel</p><h2 class="duel-code">${esc(code)}</h2>
    <div id="duelLobby"><div class="spinner"></div></div>
    <div class="duel-link"><input readonly value="${esc(url)}" onclick="this.select()"><button class="btn" data-act="duel-copy">Partager le lien</button></div>
    <p class="muted small">Envoie ce lien : chacun joue quand il veut, les scores s’affichent en direct.</p>
    <div class="actions"><button class="btn primary big" data-act="duel-play">Jouer maintenant</button><button class="btn" data-close>Plus tard</button></div>`);
  duelListen(code);
}
async function joinDuel(code){
  code = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  if (!code) return;
  if (!FS() || !DB.uid){ setTimeout(() => joinDuel(code), 800); return; }
  if (!getProfile()){ openProfile(() => joinDuel(code), 'Choisis ton pseudo pour rejoindre le duel ' + code + '.'); return; }
  try {
    const sn = await FS().doc('rooms/' + code).get();
    if (!sn.exists){ toast('Ce duel n’existe pas ou a expiré.'); return; }
    const prof = getProfile(), r = sn.data();
    if (!r.players || !r.players[DB.uid]) await FS().doc('rooms/' + code).update({['players.' + DB.uid]:{p:prof.pseudo, c:prof.color, s:0, i:0, done:false, t:Date.now()}});
  } catch(e){ toast('Impossible de rejoindre ce duel.'); return; }
  openDuelLobby(code);
}

/* Lettres qui défilent façon panneau à palettes */
const FLAP_CH = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
function flapIn(root){
  if (REDUCED || !root) return;
  root.querySelectorAll('.flap').forEach((el, n) => {
    const t = el.dataset.t || el.textContent; if (!t) return;
    el.textContent = '';
    const spans = [...t].map(ch => { const sp = document.createElement('span'); sp.className = 'fl'; sp.textContent = ch === ' ' ? ' ' : ch; el.appendChild(sp); return {sp, ch}; });
    spans.forEach(({sp, ch}, k) => {
      if (ch === ' ') return;
      const stop = 6 + Math.floor(Math.random() * 6), delay = n * 35 + k * 22; let c = 0;
      setTimeout(function tick(){
        if (!sp.isConnected) return;
        if (c >= stop){ sp.textContent = ch; sp.classList.remove('spin'); return; }
        sp.textContent = FLAP_CH[Math.floor(Math.random() * FLAP_CH.length)]; sp.classList.add('spin'); c++;
        setTimeout(tick, 38);
      }, delay);
    });
  });
}
function passTilt(){
  const p = $('#pass'); if (!p || REDUCED || matchMedia('(hover:none)').matches) return;
  p.addEventListener('pointermove', e => { const r = p.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
    p.style.transform = `perspective(900px) rotateY(${(x * 8).toFixed(2)}deg) rotateX(${(-y * 8).toFixed(2)}deg)`; p.style.setProperty('--gx', ((x + .5) * 100).toFixed(1) + '%'); p.style.setProperty('--gy', ((y + .5) * 100).toFixed(1) + '%'); });
  p.addEventListener('pointerleave', () => { p.style.transform = ''; });
}

function renderMinis(){
  const w = 300, h = 150;
  const svgWrap = inner => `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${inner}</svg>`;
  const fr = d3.geoConicConformal().parallels([44, 49]).rotate([-3, 0]).fitExtent([[10, 8], [w - 10, h - 8]], GEO.frFC);
  const frp = d3.geoPath(fr);
  const wp = d3.geoNaturalEarth1().fitExtent([[6, 6], [w - 6, h - 6]], {type:'Sphere'});
  const wpath = d3.geoPath(wp);
  const eu = d3.geoConicConformal().parallels([40, 60]).rotate([-14, 0]).fitExtent([[6, 6], [w - 6, h - 6]], {type:'MultiPoint', coordinates:[[-11, 36], [32, 36], [-11, 66], [32, 66]]});
  const eup = d3.geoPath(eu);
  const occ = GEO.regions.find(r => r.name === 'Occitanie');
  const flagsRow = keys => keys.map((k, i) => `<image href="${FLAG(k)}" x="${18 + (i % 3) * 92}" y="${i < 3 ? 14 : 80}" width="80" height="58" preserveAspectRatio="none" style="filter:drop-shadow(0 3px 6px rgba(0,0,0,.45))"/>`).join('');
  const star = p => `<path transform="translate(${p[0].toFixed(1)},${p[1].toFixed(1)})" d="M0 -7 L2 -2 L7 -2 L3 1 L4.5 6.5 L0 3.3 L-4.5 6.5 L-3 1 L-7 -2 L-2 -2Z" fill="#ffd166" stroke="#1a0d05" stroke-width=".6"/>`;
  const hiWorld = key => { const c = countryByKey.get(key); return `<path class="m-land" d="${wpath(GEO.land)}"/>` + (c && c.f ? `<path class="m-hi" d="${wpath(c.f)}"/>` : ''); };
  const hiEu = key => { const c = countryByKey.get(key); return `<path class="m-land" d="${eup(GEO.land)}"/>` + (c && c.f ? `<path class="m-hi" d="${eup(c.f)}"/>` : ''); };
  const draw = {
    'dep-num': () => GEO.regions.map(r => `<path class="m-land" d="${frp(r.f)}"/>`).join('') + `<text x="${w / 2}" y="${h / 2 + 16}" text-anchor="middle" style="font:800 46px var(--mono,monospace);fill:#ffb547;paint-order:stroke;stroke:#0A221C;stroke-width:6px">15</text>`,
    'prefectures': () => GEO.regions.map(r => `<path class="m-land" d="${frp(r.f)}"/>`).join('') + Object.entries({Quimper:[-4.1, 48.0], Mende:[3.5, 44.52], Laon:[3.62, 49.56], Gap:[6.08, 44.56], Auch:[0.59, 43.65], Vesoul:[6.15, 47.62]}).map(([n, ll]) => { const p = fr(ll); return `<circle class="m-dot" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3.4"/>`; }).join(''),
    'chefs-lieux': () => GEO.regions.map(r => `<path class="${r.name === 'Bretagne' ? 'm-hi' : 'm-land'}" d="${frp(r.f)}"/>`).join('') + (() => { const p = fr([-1.68, 48.11]); return `<circle class="m-dot" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="4"/>`; })(),
    'monuments-fr': () => `<path class="m-land" d="${frp(GEO.frOutline)}"/>` + MONU_FR.filter(m => m.tier === 1).map(m => star(fr([m.lon, m.lat]))).join(''),
    'monuments-monde': () => `<path class="m-land" d="${wpath(GEO.land)}"/>` + MONU_W.filter(m => m.tier === 1).map(m => star(wp([m.lon, m.lat]))).join(''),
    'pays-eu': () => hiEu('276'),
    'pays-eu-nom': () => hiEu('616'),
    'cap-carte': () => hiWorld('854') + (() => { const p = wp([-1.52, 12.37]); return `<circle class="m-dot" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3.4"/>`; })(),
    'sommets': () => `<path class="m-land" d="${wpath(GEO.land)}"/>` + PEAKS.filter(m => m.tier === 1).map(m => { const p = wp([m.lon, m.lat]); return `<path d="M${(p[0] - 6).toFixed(1)} ${(p[1] + 4).toFixed(1)} L${p[0].toFixed(1)} ${(p[1] - 7).toFixed(1)} L${(p[0] + 6).toFixed(1)} ${(p[1] + 4).toFixed(1)}Z" fill="#FFC145" stroke="#2A1C00" stroke-width=".8"/>`; }).join(''),
    'iles': () => `<path class="m-land" d="${wpath(GEO.land)}"/>` + ISLANDS.filter(m => m.tier === 1).map(m => { const p = wp([m.lon, m.lat]); return `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="6" fill="none" stroke="#FFC145" stroke-width="1.6"/>`; }).join(''),
    'survie': () => `<path class="m-land" d="${wpath(GEO.land)}" opacity=".35"/><g transform="translate(${w / 2},${h / 2 + 4})"><path d="M0 -38 C18 -38 30 -24 30 -6 C30 10 20 16 20 26 L-20 26 C-20 16 -30 10 -30 -6 C-30 -24 -18 -38 0 -38Z" fill="#E8F1EC"/><circle cx="-11" cy="-4" r="7" fill="#061A23"/><circle cx="11" cy="-4" r="7" fill="#061A23"/><path d="M-12 26 v8 M-4 26 v8 M4 26 v8 M12 26 v8" stroke="#061A23" stroke-width="3"/></g>`,
    'chrono': () => `<g transform="translate(${w / 2},${h / 2 + 6})"><circle r="46" fill="none" stroke="#2E6E73" stroke-width="6"/><path d="M0 -46 A46 46 0 1 1 -40 23" fill="none" stroke="#FFC145" stroke-width="6" stroke-linecap="round"/><text y="12" text-anchor="middle" style="font:900 34px var(--display);fill:#E8F1EC">60</text><rect x="-8" y="-62" width="16" height="9" rx="2" fill="#E8F1EC"/></g>`,
    'silhouettes-dep': () => { const x = GEO.deps && GEO.deps.find(d => d.code === '50'); if (x) return shapeSVG(x.f, w, h).replace(/^<svg[^>]*>|<\/svg>$/g, '').replace('<path ', '<path class="m-hi" ');
      return GEO.regions.map(r => `<path class="${r.name === 'Normandie' ? 'm-hi' : 'm-land'}" d="${frp(r.f)}"/>`).join(''); },
    'silhouettes': () => { const c = countryByKey.get('380'); return c && c.f ? shapeSVG(c.f, w, h).replace(/^<svg[^>]*>|<\/svg>$/g, '').replace('<path ', '<path class="m-hi" ') : ''; },
    'drapeaux-nom': () => flagsRow(['076', '392', '124', '404', '356', '484']),
    'drapeaux-eu': () => flagsRow(['250', '380', '276', '372', '056', '642']),
    'drapeaux-qcm': () => flagsRow(['642', '148', '360', '616']) + `<circle cx="${18 + 40}" cy="${14 + 29}" r="16" fill="#3ee0a8" stroke="#fff" stroke-width="2"/><path d="M${49} ${43} l6 6 l11 -12" fill="none" stroke="#04261a" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>`,
    'drapeaux-carte': () => hiWorld('076') + `<image href="${FLAG('076')}" x="196" y="12" width="88" height="64" style="filter:drop-shadow(0 3px 6px rgba(0,0,0,.5))"/>`,
    'explorer-eu': () => `<path class="m-land" d="${eup(GEO.land)}"/>` + miniPin(eu([10.5, 50.5])),
    'explorer-monde': () => `<path class="m-land" d="${wpath(GEO.land)}"/>` + miniPin(wp([100.5, 13.75])),
    'explorer': () => `<path class="m-land" d="${frp(GEO.frOutline)}"/>` + (() => { const p = fr([4.83, 45.76]); return `<circle class="m-dot" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="18" style="fill:none;stroke:#ffb547;stroke-width:2;stroke-dasharray:4 4"/><g transform="translate(${p[0].toFixed(1)},${p[1].toFixed(1)})"><path d="M0 0 C-3 -5 -6 -8 -6 -11 A6 6 0 1 1 6 -11 C6 -8 3 -5 0 0Z" fill="#ff5b3a" stroke="#fff" stroke-width="1.2"/></g>`; })(),
    'regions': () => GEO.regions.map(r => `<path class="${r === occ ? 'm-hi' : 'm-land'}" d="${frp(r.f)}"/>`).join(''),
    'departements': () => GEO.deps ? GEO.deps.map(x => `<path class="${x.code === '33' ? 'm-hi' : 'm-land'}" d="${frp(x.f)}"/>`).join('') : `<path class="m-land" d="${frp(GEO.frOutline)}"/>`,
    'villes': () => `<path class="m-land" d="${frp(GEO.frOutline)}"/>` + CITIES.filter(c => c.tier === 1).slice(0, 14).map(c => { const p = fr([c.lon, c.lat]); return `<circle class="m-dot" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3.2"/>`; }).join(''),
    'pays-carte': () => `<path class="m-land" d="${wpath(GEO.land)}"/>` + (() => { const p = wp([-74, -9]); return `<g transform="translate(${p[0].toFixed(1)},${p[1].toFixed(1)})"><path d="M0 0 C-3 -5 -6 -8 -6 -11 A6 6 0 1 1 6 -11 C6 -8 3 -5 0 0Z" fill="#ff5b3a" stroke="#fff" stroke-width="1.2"/></g>`; })(),
    'pays-nom': () => { const br = countryByKey.get('076'); return `<path class="m-land" d="${wpath(GEO.land)}"/>` + (br && br.f ? `<path class="m-hi" d="${wpath(br.f)}"/>` : ''); },
    'cap-eu': () => { const it = countryByKey.get('380'); return `<path class="m-land" d="${eup(GEO.land)}"/>` + (it && it.f ? `<path class="m-hi" d="${eup(it.f)}"/>` : ''); },
    'cap-monde': () => `<path class="m-land" d="${wpath(GEO.land)}"/>` + CAPITAL_DOTS.map(ll => { const p = wp(ll); return `<circle class="m-dot" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3.2"/>`; }).join('')
  };
  document.querySelectorAll('[data-mini]').forEach(el => {
    try { el.innerHTML = svgWrap(draw[el.dataset.mini]()); } catch(e){ el.innerHTML = ''; }
    el.classList.remove('loading');
  });
}

/* Globe en rotation (canvas) : continents en trame de points, vols en direct */
let LAND_DOTS = null;
function landDots(){
  if (LAND_DOTS || !GEO.land) return LAND_DOTS;
  const W = 1080, H = 540, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d', {willReadFrequently:true});
  const pr = d3.geoEquirectangular().scale(W / (2 * Math.PI)).translate([W / 2, H / 2]);
  c.fillStyle = '#000'; c.beginPath(); d3.geoPath(pr, c)(GEO.land); c.fill();
  const px = c.getImageData(0, 0, W, H).data, out = [], step = 1.25;
  for (let lat = -82; lat <= 84; lat += step){
    const cl = Math.cos(lat * Math.PI / 180), ls = step / Math.max(.18, cl);
    for (let lon = -180; lon < 180; lon += ls){
      const x = Math.floor((lon + 180) / 360 * W), y = Math.floor((90 - lat) / 180 * H);
      if (px[(y * W + x) * 4 + 3] > 100){
        const la = lat * Math.PI / 180, lo = lon * Math.PI / 180;
        out.push([lon, lat, Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)]);
      }
    }
  }
  LAND_DOTS = out;
  return out;
}
function startGlobe(canvas){
  if (GLOBE) GLOBE.stop();
  if (!canvas) return;
  let raf = 0, alive = true, rot = [-8, -28], drag = null, vel = [0, 0], last = performance.now(), born = performance.now(), nextArc = born + 600;
  const ctx = canvas.getContext('2d');
  const proj = d3.geoOrthographic().clipAngle(90).precision(.6);
  const path = d3.geoPath(proj, ctx);
  const grat = d3.geoGraticule10();
  const HUBS = CAPITAL_DOTS.concat([[-74.0, 40.7], [-0.13, 51.5], [18.07, 59.33], [-3.7, 40.4], [12.5, 41.9], [103.8, 1.35], [151.2, -33.87], [-99.13, 19.43], [55.27, 25.2], [-17.45, 14.7], [-149.57, -17.53], [-61.0, 14.6], [45.3, -12.8], [-52.33, 4.93]]);
  const arcs = [];
  const visible = (v, cz) => v[2] * cz[0] + v[3] * cz[1] + v[4] * cz[2];
  const unit = ll => { const la = ll[1] * Math.PI / 180, lo = ll[0] * Math.PI / 180; return [Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)]; };
  function spawn(now){
    const center = [-rot[0], -rot[1]];
    const near = HUBS.filter(h => d3.geoDistance(h, center) < 1.1);
    if (near.length < 1) return;
    const a = near[Math.floor(Math.random() * near.length)];
    const cands = HUBS.filter(h => h !== a && d3.geoDistance(h, a) > .25 && d3.geoDistance(h, center) < 1.3);
    if (!cands.length) return;
    const b = cands[Math.floor(Math.random() * cands.length)], d = d3.geoDistance(a, b);
    arcs.push({a, b, ip:d3.geoInterpolate(a, b), t0:now, dur:1700 + d * 1300, h:.08 + d * .12});
  }
  function frame(now){
    if (!alive) return;
    const dt = Math.min(50, now - last); last = now;
    const r = canvas.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(10, Math.round(r.width * dpr)), h = Math.max(10, Math.round(r.height * dpr));
    if (canvas.width !== w || canvas.height !== h){ canvas.width = w; canvas.height = h; }
    const intro = REDUCED ? 1 : Math.min(1, (now - born) / 1600), ease = 1 - Math.pow(1 - intro, 3);
    const R = Math.min(w, h) * 0.40 * (.82 + .18 * ease), cx = w / 2, cy = h / 2;
    if (!drag){
      if (Math.abs(vel[0]) + Math.abs(vel[1]) > .002){ rot[0] += vel[0] * dt; rot[1] = clamp(rot[1] + vel[1] * dt, -70, 70); vel = vel.map(v => v * Math.pow(.94, dt / 16)); }
      else if (!REDUCED) rot[0] += dt * 0.010;
    }
    proj.scale(R).translate([cx, cy]).rotate(rot);
    ctx.globalAlpha = ease;
    ctx.clearRect(0, 0, w, h);
    // halo
    let g = ctx.createRadialGradient(cx, cy, R * 0.95, cx, cy, R * 1.2);
    g.addColorStop(0, 'rgba(170,225,195,.18)'); g.addColorStop(1, 'rgba(170,225,195,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R * 1.2, 0, 2 * Math.PI); ctx.fill();
    // océan
    g = ctx.createRadialGradient(cx - R * .38, cy - R * .42, R * .05, cx, cy, R);
    g.addColorStop(0, '#2E7A5F'); g.addColorStop(.7, '#18503F'); g.addColorStop(1, '#0B2620');
    ctx.fillStyle = g; ctx.beginPath(); path({type:'Sphere'}); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.09)'; ctx.lineWidth = dpr; ctx.beginPath(); path(grat); ctx.stroke();
    // continents : trame de points, plus sombres vers le bord
    const dots = landDots();
    const center = [-rot[0], -rot[1]], cz = unit(center);
    if (dots){
      const sz = Math.max(1.2 * dpr, R * .0085);
      const buckets = [[], [], [], []];
      for (let k = 0; k < dots.length; k++){
        const d = dots[k], z = visible(d, cz);
        if (z <= .02) continue;
        const p = proj(d); buckets[z > .75 ? 3 : z > .5 ? 2 : z > .25 ? 1 : 0].push(p);
      }
      const al = [.32, .55, .8, 1];
      buckets.forEach((b, bi) => { ctx.fillStyle = `rgba(247,242,232,${al[bi]})`; for (const p of b) ctx.fillRect(p[0] - sz / 2, p[1] - sz / 2, sz, sz); });
    } else if (GEO.land){
      ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.beginPath(); path(GEO.land); ctx.fill();
    }
    // vols
    if (!REDUCED && now > nextArc && arcs.length < 6){ spawn(now); nextArc = now + 520 + Math.random() * 700; }
    for (let k = arcs.length - 1; k >= 0; k--){
      const A = arcs[k], t = (now - A.t0) / A.dur;
      if (t > 1.45){ arcs.splice(k, 1); continue; }
      const head = Math.min(1, t), tail = clamp((t - .35) / 1.1 * 1.0, 0, 1);
      const N = 34, pts = [];
      for (let n = 0; n <= N; n++){
        const u = tail + (head - tail) * n / N, ll = A.ip(u);
        const p = proj(ll), lift = 1 + A.h * Math.sin(Math.PI * u);
        const vis = visible([0, 0, ...unit(ll)], cz) > -0.05 || lift > 1.04;
        pts.push(vis ? [cx + (p[0] - cx) * lift, cy + (p[1] - cy) * lift, n / N] : null);
      }
      ctx.lineCap = 'round';
      for (let n = 1; n < pts.length; n++){
        const p0 = pts[n - 1], p1 = pts[n]; if (!p0 || !p1) continue;
        ctx.strokeStyle = `rgba(255,138,76,${(p1[2] * .95).toFixed(3)})`; ctx.lineWidth = (1 + p1[2] * 1.6) * dpr;
        ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.stroke();
      }
      const hp = pts[pts.length - 1];
      if (hp && t < 1){ ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(hp[0], hp[1], 2.6 * dpr, 0, 2 * Math.PI); ctx.fill(); ctx.fillStyle = 'rgba(255,138,76,.35)'; ctx.beginPath(); ctx.arc(hp[0], hp[1], 7 * dpr, 0, 2 * Math.PI); ctx.fill(); }
      // départ et arrivée
      [[A.a, 0], [A.b, 1]].forEach(([ll, end]) => {
        if (visible([0, 0, ...unit(ll)], cz) < .05) return;
        const p = proj(ll);
        ctx.fillStyle = '#FF8A4C'; ctx.beginPath(); ctx.arc(p[0], p[1], 2.8 * dpr, 0, 2 * Math.PI); ctx.fill();
        if (end && t >= 1){ const ph = Math.min(1, (t - 1) / .45); ctx.strokeStyle = `rgba(255,138,76,${(1 - ph).toFixed(3)})`; ctx.lineWidth = 1.5 * dpr; ctx.beginPath(); ctx.arc(p[0], p[1], (3 + ph * 18) * dpr, 0, 2 * Math.PI); ctx.stroke(); }
      });
    }
    // lumière rasante
    g = ctx.createRadialGradient(cx - R * .35, cy - R * .4, R * .1, cx, cy, R * 1.02);
    g.addColorStop(0, 'rgba(255,255,255,.10)'); g.addColorStop(.55, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(4,20,16,.45)');
    ctx.fillStyle = g; ctx.beginPath(); path({type:'Sphere'}); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 1.3 * dpr; ctx.beginPath(); path({type:'Sphere'}); ctx.stroke();
    raf = requestAnimationFrame(frame);
  }
  canvas.onpointerdown = e => { drag = {x:e.clientX, y:e.clientY, r:rot.slice(), lx:e.clientX, ly:e.clientY, lt:performance.now()}; vel = [0, 0]; canvas.setPointerCapture(e.pointerId); };
  canvas.onpointermove = e => { if (!drag) return; const t = performance.now(), dt = Math.max(8, t - drag.lt);
    vel = [(e.clientX - drag.lx) * .35 / dt, -(e.clientY - drag.ly) * .35 / dt]; drag.lx = e.clientX; drag.ly = e.clientY; drag.lt = t;
    rot = [drag.r[0] + (e.clientX - drag.x) * .35, clamp(drag.r[1] - (e.clientY - drag.y) * .35, -70, 70)]; };
  canvas.onpointerup = canvas.onpointercancel = () => { if (drag && performance.now() - drag.lt > 80) vel = [0, 0]; drag = null; };
  const fmtC = (v, p, n) => { const a = Math.abs(v), d = Math.floor(a), m = Math.floor((a - d) * 60); return `${d}°${String(m).padStart(2, '0')}′ ${v >= 0 ? p : n}`; };
  const hero = canvas.closest('.cy-hero'), ret = hero && hero.querySelector('.reticle');
  canvas.addEventListener('pointermove', e => {
    const el = $('#coords');
    const r = canvas.getBoundingClientRect(), dpr = canvas.width / r.width;
    const ll = proj.invert([(e.clientX - r.left) * dpr, (e.clientY - r.top) * dpr]);
    const ok = ll && d3.geoDistance(ll, [-rot[0], -rot[1]]) < Math.PI / 2;
    const txt = ok ? fmtC(ll[1], 'N', 'S') + '  ' + fmtC(ll[0], 'E', 'O') : 'hors du globe';
    if (el){ el.textContent = txt; el.classList.toggle('live', !!ok); }
    if (ret && hero){ const hr = hero.getBoundingClientRect(); ret.style.setProperty('--rx', (e.clientX - hr.left) + 'px'); ret.style.setProperty('--ry', (e.clientY - hr.top) + 'px'); ret.classList.toggle('on', !!ok); const lb = ret.querySelector('b'); if (lb) lb.textContent = txt; }
  });
  canvas.addEventListener('pointerleave', () => { if (ret) ret.classList.remove('on'); });
  raf = requestAnimationFrame(frame);
  GLOBE = {stop(){ alive = false; cancelAnimationFrame(raf); GLOBE = null; }};
}

/* =====================================================================
   Géo Explorer : photos de rue libres Panoramax (IGN · OpenStreetMap France)
   ===================================================================== */
const EXPLORE_N = 5;
const PANO_API = 'https://api.panoramax.xyz/api';
const FR_BOX = [-4.8, 42.3, 8.3, 51.1];
let EXP = null;
async function fetchJSON(u, ms = 9000){
  const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
  try { const r = await fetch(u, {signal:c.signal}); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); }
  finally { clearTimeout(t); }
}
function regionAt(ll){ const r = GEO.regions.find(x => d3.geoContains(x.f, ll)); return r ? r.name : ''; }
function randomFrancePoint(rnd){
  for (let k = 0; k < 300; k++){
    const ll = [FR_BOX[0] + rnd() * (FR_BOX[2] - FR_BOX[0]), FR_BOX[1] + rnd() * (FR_BOX[3] - FR_BOX[1])];
    if (regionAt(ll)) return ll;
  }
  return [2.35, 48.86];
}
function picIs360(f){
  const p = f.properties || {}, io = p['pers:interior_orientation'] || {}, ex = p.exif || {};
  return +io.field_of_view === 360 || String(ex['Xmp.GPano.ProjectionType'] || '').toLowerCase() === 'equirectangular';
}
function picUrl(f, big){ const a = f.assets || {}; return ((big ? a.hd : a.sd) || a.sd || a.hd || {}).href || ''; }
const SCOPE_K = {fr:1, eu:5, monde:15};
const EU_BOX = [-25, 34, 45, 72];
// grandes villes de départ (lon, lat) pour l'Europe et le monde ; la photo est cherchée autour, avec un décalage aléatoire
const EU_CITIES = [[-9.14,38.72],[-8.61,41.15],[-3.7,40.42],[2.17,41.39],[-0.38,39.47],[-5.98,37.39],[-2.93,43.26],[-0.12,51.5],[-2.24,53.48],[-1.9,52.48],[-3.19,55.95],[-4.25,55.86],[-6.26,53.35],[-5.93,54.6],[4.35,50.85],[4.4,51.22],[3.72,51.05],[4.9,52.37],[4.48,51.92],[5.12,52.09],[6.13,49.61],[13.4,52.5],[9.99,53.55],[11.58,48.14],[6.96,50.94],[8.68,50.11],[9.18,48.78],[12.37,51.34],[13.74,51.05],[8.54,47.37],[7.45,46.95],[6.14,46.2],[7.59,47.56],[16.37,48.21],[13.04,47.8],[11.4,47.27],[12.5,41.9],[9.19,45.46],[7.69,45.07],[11.25,43.77],[14.27,40.85],[13.36,38.12],[11.34,44.49],[12.33,45.44],[14.42,50.08],[16.61,49.2],[21,52.23],[19.94,50.06],[17.04,51.11],[18.65,54.35],[17.11,48.15],[19.04,47.5],[26.1,44.43],[23.6,46.77],[23.32,42.7],[23.73,37.98],[22.94,40.64],[20.46,44.79],[15.98,45.81],[14.51,46.06],[18.41,43.86],[19.26,42.44],[21.43,42],[19.82,41.33],[12.57,55.68],[10.2,56.16],[18.07,59.33],[11.97,57.71],[13,55.6],[10.75,59.91],[5.32,60.39],[24.94,60.17],[23.76,61.5],[24.75,59.44],[24.1,56.95],[25.28,54.69],[30.52,50.45],[24.03,49.84],[28.86,47.01],[-21.94,64.15],[14.51,35.9],[33.36,35.18],[28.98,41.01],[-16.25,28.46],[-15.42,28.13],[2.65,39.57]];
const WORLD_CITIES = EU_CITIES.concat([[-74,40.72],[-87.63,41.88],[-118.24,34.05],[-122.42,37.77],[-122.33,47.61],[-104.99,39.74],[-95.37,29.76],[-84.39,33.75],[-80.19,25.76],[-71.06,42.36],[-77.04,38.9],[-90.07,29.95],[-112.07,33.45],[-79.38,43.65],[-73.57,45.5],[-71.21,46.81],[-123.12,49.28],[-114.07,51.05],[-99.13,19.43],[-103.35,20.67],[-100.31,25.67],[-90.51,14.63],[-84.09,9.93],[-79.52,8.98],[-74.07,4.71],[-75.56,6.25],[-66.9,10.49],[-78.47,-0.18],[-77.04,-12.05],[-68.15,-16.5],[-70.67,-33.45],[-58.38,-34.6],[-56.16,-34.9],[-57.58,-25.26],[-46.63,-23.55],[-43.2,-22.9],[-47.88,-15.79],[-38.5,-12.97],[-49.27,-25.43],[-34.88,-8.05],[-60.02,-3.12],[-82.37,23.13],[-69.93,18.47],[-72.34,18.54],[-66.1,18.47],[-61.53,16.24],[-61.07,14.6],[-52.33,4.93],[-7.6,33.57],[-6.83,34.02],[-8,31.63],[3.06,36.75],[10.18,36.8],[31.24,30.04],[29.92,31.2],[-17.45,14.7],[-4.03,5.35],[-1.52,12.37],[-8,12.64],[2.11,13.51],[2.42,6.37],[1.22,6.13],[-0.19,5.6],[3.38,6.52],[7.49,9.06],[11.52,3.87],[9.7,4.05],[15.27,-4.27],[36.82,-1.29],[39.27,-6.8],[32.58,0.35],[30.06,-1.95],[38.75,9.03],[45.32,2.04],[47.52,-18.91],[57.5,-20.16],[55.45,-21.1],[45.23,-12.78],[28.05,-26.2],[18.42,-33.92],[31.03,-29.86],[28.19,-25.75],[17.08,-22.56],[25.91,-24.65],[31.05,-17.83],[28.28,-15.42],[32.59,-25.97],[35.21,31.77],[34.78,32.08],[35.5,33.89],[36.29,33.51],[35.93,31.95],[44.37,33.31],[51.39,35.69],[46.68,24.71],[39.17,21.49],[55.27,25.2],[54.37,24.45],[51.53,25.29],[50.59,26.23],[58.41,23.59],[44.79,41.72],[44.51,40.18],[49.87,40.41],[69.24,41.3],[71.45,51.17],[76.95,43.24],[74.6,42.87],[69.17,34.53],[73.05,33.68],[67.01,24.86],[74.36,31.52],[77.21,28.61],[72.88,19.08],[77.59,12.97],[80.27,13.08],[88.36,22.57],[78.49,17.39],[73.86,18.52],[85.32,27.72],[90.41,23.81],[79.86,6.93],[73.51,4.18],[96.16,16.8],[100.5,13.75],[98.98,18.79],[102.6,17.97],[104.92,11.56],[105.85,21.03],[106.7,10.78],[101.69,3.14],[103.82,1.35],[106.85,-6.21],[115.22,-8.65],[112.75,-7.25],[110.37,-7.8],[120.98,14.6],[123.89,10.32],[114.17,22.32],[113.26,23.13],[121.47,31.23],[116.4,39.9],[104.07,30.67],[108.94,34.34],[120.15,30.27],[121.56,25.03],[120.3,22.62],[126.98,37.57],[129.08,35.18],[139.69,35.69],[135.5,34.69],[135.77,35.01],[130.4,33.59],[141.35,43.06],[136.91,35.18],[106.92,47.92],[37.62,55.75],[30.32,59.94],[49.11,55.79],[60.6,56.84],[82.92,55.03],[104.28,52.29],[131.89,43.12],[151.21,-33.87],[144.96,-37.81],[153.03,-27.47],[115.86,-31.95],[138.6,-34.93],[149.13,-35.28],[147.33,-42.88],[174.76,-36.85],[174.78,-41.29],[172.64,-43.53],[166.46,-22.27],[-149.57,-17.53],[178.44,-18.14],[-157.86,21.31]]);
function countryAt(ll){ const f = GEO.world.find(x => d3.geoContains(x, ll)); const c = f && countryByKey.get(f.k); return c || null; }
function scopeOk(scope, ll){
  if (scope === 'fr') return !!regionAt(ll);
  if (scope === 'eu') return ll[0] >= EU_BOX[0] && ll[0] <= EU_BOX[2] && ll[1] >= EU_BOX[1] && ll[1] <= EU_BOX[3] && (() => { const c = countryAt(ll); return !c || c.cont === 'EU'; })();
  return true;
}
function scopeCenter(scope, rnd){
  if (scope === 'fr') return randomFrancePoint(rnd);
  const L = scope === 'eu' ? EU_CITIES : WORLD_CITIES, c = L[Math.floor(rnd() * L.length)];
  return [c[0] + (rnd() - .5) * .9, c[1] + (rnd() - .5) * .6];
}
function picOk(f, scope){ return f && f.geometry && Array.isArray(f.geometry.coordinates) && picUrl(f) && scopeOk(scope, f.geometry.coordinates); }
async function findPhoto(rnd, used, scope){
  for (let attempt = 0; attempt < 9; attempt++){
    const c = scopeCenter(scope, rnd);
    for (const r of scope === 'fr' ? [0.05, 0.18, 0.5] : [0.08, 0.3, 0.8]){
      let js;
      try { js = await fetchJSON(`${PANO_API}/search?bbox=${(c[0] - r * 1.4).toFixed(4)},${(c[1] - r).toFixed(4)},${(c[0] + r * 1.4).toFixed(4)},${(c[1] + r).toFixed(4)}&limit=80`); }
      catch(e){ if (attempt > 5) return null; continue; }
      const feats = (js.features || []).filter(f => picOk(f, scope) && !used.has(f.collection));
      if (!feats.length) continue;
      const pano = feats.filter(picIs360);
      if (!pano.length && attempt < (scope === 'fr' ? 6 : 3)) break;
      const pool = (pano.length ? pano : feats).sort((a, b) => a.id < b.id ? -1 : 1);
      return pool[Math.floor(rnd() * pool.length)];
    }
  }
  return null;
}
async function placeName(ll, scope){
  if (scope !== 'fr' && !regionAt(ll)){
    try {
      const js = await fetchJSON(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${ll[1].toFixed(5)}&longitude=${ll[0].toFixed(5)}&localityLanguage=fr`, 6000);
      const city = js.city || js.locality || '';
      return city ? city : '';
    } catch(e){ return ''; }
  }
  try {
    const js = await fetchJSON(`https://api-adresse.data.gouv.fr/reverse/?lon=${ll[0].toFixed(5)}&lat=${ll[1].toFixed(5)}&limit=1`, 6000);
    const p = js.features && js.features[0] && js.features[0].properties;
    if (p && p.city) return p.city + (p.postcode ? ' (' + p.postcode.slice(0, p.postcode.startsWith('97') ? 3 : 2) + ')' : '');
  } catch(e){}
  return '';
}
async function loadExplore(qs, seed, onProg, scope){
  const used = new Set();
  let done = 0;
  const out = await Promise.all(qs.map(async (q, i) => {
    const f = await findPhoto(seeded(seed + i * 7919), used, scope);
    if (f){ used.add(f.collection); q.pic = f; q.pano = picIs360(f); q.ll = f.geometry.coordinates.slice(0, 2);
      const ctry = scope === 'fr' ? null : countryAt(q.ll);
      q.region = scope === 'fr' ? regionAt(q.ll) : ctry ? ctry.name : '';
      q.cont = ctry ? CONT[ctry.cont] : '';
      const pr = f.properties || {}; const who = pr['geovisio:producer'] || ''; q.credit = '© ' + (who ? who + ' · ' : '') + 'Panoramax' + (pr.license ? ' · ' + pr.license : '');
      placeName(q.ll, scope).then(n => { q.place = n; }); }
    onProg(++done);
    return !!f;
  }));
  return out.every(Boolean);
}
function exploreGuess(ll, sp){
  if (!G || G.answered) return;
  G.guess = {ll, sp};
  G.map.clear();
  G.map.pin(ll);
  const b = $('#guessBtn'); if (b){ b.disabled = false; b.textContent = 'Valider · Entrée'; }
}

/* Carte satellite à tuiles (France : photos aériennes IGN + noms de lieux ; Europe et monde : Sentinel-2 + frontières) */
const SAT = {
  eox:(z, x, y) => `https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/${z}/${y}/${x}.jpg`,
  ign:(z, x, y) => `https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=ORTHOIMAGERY.ORTHOPHOTOS&STYLE=normal&TILEMATRIXSET=PM&FORMAT=image/jpeg&TILEMATRIX=${z}&TILEROW=${y}&TILECOL=${x}`,
  names:(z, x, y) => `https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=GEOGRAPHICALNAMES.NAMES&STYLE=normal&TILEMATRIXSET=PM&FORMAT=image/png&TILEMATRIX=${z}&TILEROW=${y}&TILECOL=${x}`
};
const SCOPE_VIEW = {fr:[-5.3, 41.3, 9.7, 51.2], eu:[-11, 35, 33, 62], monde:[-165, -50, 175, 72]};
function createSatMap(host, opt){
  const scope = opt.scope;
  host.innerHTML = '<div class="sm-tiles"></div><svg class="sm-svg"></svg><div class="sm-attr"></div>';
  const tilesEl = $('.sm-tiles', host), svg = d3.select($('.sm-svg', host)), attr = $('.sm-attr', host);
  attr.textContent = scope === 'fr' ? 'Photos aériennes © IGN · Sentinel-2 cloudless 2016 © EOX (CC BY 4.0)' : 'Sentinel-2 cloudless 2016 © EOX · données Copernicus (CC BY 4.0)';
  const layers = scope === 'fr'
    ? [{id:'eox', url:SAT.eox, min:0, max:13, upto:9}, {id:'ign', url:SAT.ign, min:7, max:18, box:[-5.6, 41.2, 9.8, 51.3]}, {id:'names', url:SAT.names, min:5, max:17, box:[-5.6, 41.2, 9.8, 51.3], png:true}]
    : [{id:'eox', url:SAT.eox, min:0, max:14}];
  const yOf = lat => { const s = Math.sin(clamp(lat, -85, 85) * Math.PI / 180); return .5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI); };
  const toW = ll => [ll[0] / 360 + .5, yOf(ll[1])];
  const fromW = w => [(w[0] - .5) * 360, Math.atan(Math.sinh(Math.PI * (1 - 2 * w[1]))) * 180 / Math.PI];
  let W = 1, H = 1, cx = .5, cy = .5, z = 2, clickable = true, alive = true, dirty = true, raf = 0, anim = null;
  let marks = {you:null, tru:null, label:'', dist:''}, touched = false, lastFit = null;
  const imgs = new Map();
  const minZ = scope === 'monde' ? 1 : 3;
  const size = () => { const r = host.getBoundingClientRect(); if (r.width && r.height && (r.width !== W || r.height !== H)){ W = r.width; H = r.height; dirty = true; } };
  const S = () => 256 * Math.pow(2, z);
  const toScreen = ll => { const w = toW(ll), s = S(); let dx = w[0] - cx; if (scope === 'monde'){ if (dx > .5) dx -= 1; if (dx < -.5) dx += 1; } return [dx * s + W / 2, (w[1] - cy) * s + H / 2]; };
  const toLL = (x, y) => { const s = S(); let wx = cx + (x - W / 2) / s; wx = ((wx % 1) + 1) % 1; return fromW([wx, clamp(cy + (y - H / 2) / s, 0, 1)]); };
  function fitBox(b, pad = 30, maxZ = 17){
    const a = toW([b[0], b[3]]), c = toW([b[2], b[1]]);
    const dw = Math.max(1e-9, c[0] - a[0]), dh = Math.max(1e-9, c[1] - a[1]);
    const zz = Math.log2(Math.min((W - pad * 2) / (256 * dw), (H - pad * 2) / (256 * dh)));
    return {cx:(a[0] + c[0]) / 2, cy:(a[1] + c[1]) / 2, z:clamp(zz, minZ - 1, maxZ)};
  }
  function go(t, ms = 0, fit = null){
    lastFit = fit;
    if (!ms || REDUCED){ cx = t.cx; cy = t.cy; z = t.z; anim = null; dirty = true; return; }
    anim = {from:{cx, cy, z}, to:t, t0:performance.now(), ms};
  }
  function clampView(){ z = clamp(z, minZ - 1, 18); cy = clamp(cy, 0, 1); if (scope !== 'monde') cx = clamp(cx, 0, 1); else cx = ((cx % 1) + 1) % 1; }
  function drawTiles(){
    const s = S(), seen = new Set();
    layers.forEach((L, li) => {
      if (L.upto && z > L.upto + 1.5) return;
      const zi = clamp(Math.round(z), L.min, L.max); if (z < L.min - .5) return;
      const n = Math.pow(2, zi), ts = s / n;
      const x0 = Math.floor((cx - W / 2 / s) * n), x1 = Math.floor((cx + W / 2 / s) * n), y0 = Math.max(0, Math.floor((cy - H / 2 / s) * n)), y1 = Math.min(n - 1, Math.floor((cy + H / 2 / s) * n));
      if ((x1 - x0 + 1) * (y1 - y0 + 1) > 140) return;
      let bx = null; if (L.box){ const a = toW([L.box[0], L.box[3]]), c = toW([L.box[2], L.box[1]]); bx = [Math.floor(a[0] * n), Math.floor(a[1] * n), Math.floor(c[0] * n), Math.floor(c[1] * n)]; }
      for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++){
        const xw = ((x % n) + n) % n;
        if (bx && (xw < bx[0] || xw > bx[2] || y < bx[1] || y > bx[3])) continue;
        const key = L.id + '/' + zi + '/' + x + '/' + y; seen.add(key);
        let im = imgs.get(key);
        if (!im){ im = document.createElement('img'); im.className = 'sm-t'; im.alt = ''; im.draggable = false; im.style.zIndex = li; im.onload = () => im.classList.add('on'); im.onerror = () => { im.style.visibility = 'hidden'; }; im.src = L.url(zi, xw, y); tilesEl.appendChild(im); imgs.set(key, im); }
        im.style.transform = `translate(${((x / n - cx) * s + W / 2).toFixed(1)}px,${((y / n - cy) * s + H / 2).toFixed(1)}px)`;
        im.style.width = im.style.height = (ts + .6).toFixed(1) + 'px';
      }
    });
    imgs.forEach((im, k) => { if (!seen.has(k)){ im.remove(); imgs.delete(k); } });
  }
  function drawSvg(){
    const s = S();
    svg.attr('width', W).attr('height', H);
    let g = '';
    if (scope !== 'fr' && GEO.world){
      const pr = d3.geoMercator().scale(s / (2 * Math.PI)).translate([(.5 - cx) * s + W / 2, (.5 - cy) * s + H / 2]).clipExtent([[-5, -5], [W + 5, H + 5]]);
      const path = d3.geoPath(pr);
      g += `<path class="sm-border" d="${path({type:'FeatureCollection', features:GEO.world}) || ''}"/>`;
      if (z >= 2.5) GEO.world.forEach(f => {
        const c = countryByKey.get(f.k); if (!c) return;
        const a = path.area(f); if (a < (z < 4 ? 2600 : 900)) return;
        const p = pr(d3.geoCentroid(f)); if (!p || p[0] < 0 || p[1] < 0 || p[0] > W || p[1] > H) return;
        g += `<text class="sm-lbl" x="${p[0].toFixed(0)}" y="${p[1].toFixed(0)}">${esc(c.name)}</text>`;
      });
    }
    const pinSvg = (p, cls) => `<g class="${cls}" transform="translate(${p[0].toFixed(1)},${p[1].toFixed(1)})"><path d="M0 0 C-5 -8 -10 -13 -10 -19 A10 10 0 1 1 10 -19 C10 -13 5 -8 0 0Z"/><circle cy="-19" r="3.6" fill="#fff"/></g>`;
    if (marks.you && marks.tru){
      const a = toScreen(marks.you), b = toScreen(marks.tru);
      g += `<line class="sm-line" x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}"/>`;
      g += `<text class="sm-dist" x="${((a[0] + b[0]) / 2).toFixed(0)}" y="${((a[1] + b[1]) / 2 - 8).toFixed(0)}">${esc(marks.dist)}</text>`;
    }
    if (marks.tru){ const b = toScreen(marks.tru); g += pinSvg(b, 'sm-pin true') + `<text class="sm-name" x="${b[0].toFixed(0)}" y="${(b[1] - 36).toFixed(0)}">${esc(marks.label)}</text>`; }
    if (marks.you) g += pinSvg(toScreen(marks.you), 'sm-pin you');
    svg.html(g);
  }
  const frame = () => {
    if (!alive) return;
    size();
    if (anim){
      const k = clamp((performance.now() - anim.t0) / anim.ms, 0, 1), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      cx = anim.from.cx + (anim.to.cx - anim.from.cx) * e; cy = anim.from.cy + (anim.to.cy - anim.from.cy) * e; z = anim.from.z + (anim.to.z - anim.from.z) * e;
      if (k >= 1) anim = null; dirty = true;
    }
    if (dirty){ clampView(); drawTiles(); drawSvg(); dirty = false; }
    raf = requestAnimationFrame(frame);
  };
  // interactions : glisser, molette, pincement, clic
  const pts = new Map(); let moved = 0, pinch = null;
  host.addEventListener('pointerdown', e => { touched = true; host.setPointerCapture(e.pointerId); pts.set(e.pointerId, {x:e.clientX, y:e.clientY}); moved = pts.size > 1 ? 99 : 0; anim = null;
    if (pts.size === 2){ const [a, b] = [...pts.values()]; pinch = {d:Math.hypot(a.x - b.x, a.y - b.y), z}; } });
  host.addEventListener('pointermove', e => {
    const p = pts.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y; pts.set(e.pointerId, {x:e.clientX, y:e.clientY});
    if (pts.size === 2 && pinch){ const [a, b] = [...pts.values()]; z = pinch.z + Math.log2(Math.hypot(a.x - b.x, a.y - b.y) / (pinch.d || 1)); dirty = true; return; }
    moved += Math.abs(dx) + Math.abs(dy); const s = S(); cx -= dx / s; cy -= dy / s; dirty = true;
  });
  const up = e => {
    const had = pts.has(e.pointerId); pts.delete(e.pointerId); if (pts.size < 2) pinch = null;
    if (had && e.type === 'pointerup' && moved < 6 && clickable && opt.onPick){
      const r = host.getBoundingClientRect(); opt.onPick(toLL(e.clientX - r.left, e.clientY - r.top), {x:e.clientX, y:e.clientY});
    }
  };
  host.addEventListener('pointerup', up); host.addEventListener('pointercancel', up);
  host.addEventListener('wheel', e => {
    e.preventDefault(); anim = null; touched = true;
    const r = host.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
    const before = toLL(mx, my); z = clamp(z + (e.deltaY < 0 ? .35 : -.35), minZ - 1, 18);
    const w = toW(before), s = S(); cx = w[0] - (mx - W / 2) / s; cy = w[1] - (my - H / 2) / s; dirty = true;
  }, {passive:false});
  let ro = null; if (window.ResizeObserver){ ro = new ResizeObserver(() => { dirty = true; size(); if (lastFit && !touched) go(fitBox(lastFit.b, lastFit.pad, lastFit.max), 0, lastFit); }); ro.observe(host); }
  const fitTo = (b, pad, max, ms) => { size(); const f = {b, pad, max}; go(fitBox(b, pad, max), ms, f); };
  fitTo(SCOPE_VIEW[scope], 12, 17, 0); raf = requestAnimationFrame(frame);
  return {
    pin(ll){ marks.you = ll; dirty = true; },
    clear(){ marks = {you:null, tru:null, label:'', dist:''}; dirty = true; },
    result(you, tru, label, dist){
      marks = {you, tru, label, dist};
      touched = false;
      const b = [Math.min(you[0], tru[0]), Math.min(you[1], tru[1]), Math.max(you[0], tru[0]), Math.max(you[1], tru[1])];
      if (scope === 'monde' && Math.abs(you[0] - tru[0]) > 180){ fitTo(SCOPE_VIEW.monde, 20, 17, 700); return; }
      fitTo(b, 60, 15, 800);
    },
    reveal(tru, label){ marks = {you:null, tru, label, dist:''}; touched = false; fitTo([tru[0] - .5, tru[1] - .35, tru[0] + .5, tru[1] + .35], 40, 12, 800); },
    reset(){ touched = false; fitTo(SCOPE_VIEW[scope], 12, 17, 300); },
    zoomBy(k){ touched = true; anim = null; z = clamp(z + Math.log2(k), minZ - 1, 18); dirty = true; },
    setClickable(v){ clickable = v; host.classList.toggle('clickable', v); },
    destroy(){ alive = false; cancelAnimationFrame(raf); if (ro) ro.disconnect(); }
  };
}

/* Visionneuse 360° maison (WebGL), sans dépendance */
const toRad = d => d * Math.PI / 180;
function distM(a, b){ const R = 6371e3, p1 = toRad(a[1]), p2 = toRad(b[1]), dp = p2 - p1, dl = toRad(b[0] - a[0]);
  const h = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); }
function bearing(a, b){ const p1 = toRad(a[1]), p2 = toRad(b[1]), dl = toRad(b[0] - a[0]);
  return (Math.atan2(Math.sin(dl) * Math.cos(p2), Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl)) * 180 / Math.PI + 360) % 360; }
const angDiff = (a, b) => ((a - b + 540) % 360) - 180;
const ARROW_SVG = '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 8 L90 62 L68 62 L68 92 L32 92 L32 62 L10 62 Z"/></svg>';
function createPano(host, opt = {}){
  host.innerHTML = `<canvas class="pano-cv"></canvas><div class="pano-flat" hidden><img alt="Photo du lieu à deviner"></div>
    <div class="pano-nav" aria-label="Directions possibles"></div>
    <div class="pano-flash"></div>
    <div class="pano-load" hidden><div class="spinner"></div></div>
    <div class="hdg" aria-hidden="true"><div class="hdg-in"></div><b class="hdg-mark"></b></div>
    <div class="compass" title="Nord"><i>N</i></div>
    <div class="pano-tools">
      <button type="button" class="pt" data-pt="home" title="Revenir au point de départ (R)"><svg viewBox="0 0 24 24"><path d="M5 21V4m0 0h11l-2 4 2 4H5"/></svg></button>
      <button type="button" class="pt" data-pt="undo" title="Annuler le dernier pas (Retour arrière)"><svg viewBox="0 0 24 24"><path d="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3"/></svg></button>
      <span class="pt-sep"></span>
      <button type="button" class="pt" data-pt="in" title="Zoomer (+)"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></button>
      <button type="button" class="pt" data-pt="out" title="Dézoomer (−)"><svg viewBox="0 0 24 24"><path d="M5 12h14"/></svg></button>
    </div>
    <div class="pano-help">${opt.move === false ? 'Sans déplacement : glisse pour regarder autour' : 'Clique sur les flèches au sol pour avancer · glisse pour regarder autour · flèches ou ZQSD au clavier'}</div>
    ${opt.move === false ? '<div class="nomove">Sans déplacement</div>' : ''}`;
  const cv = $('.pano-cv', host), flat = $('.pano-flat', host), img = $('img', flat), ld = $('.pano-load', host), comp = $('.compass', host);
  const nav = $('.pano-nav', host), flash = $('.pano-flash', host), hdgIn = $('.hdg-in', host), undoB = $('[data-pt="undo"]', host), homeB = $('[data-pt="home"]', host);
  const CAN_MOVE = opt.move !== false;
  // bande de cap : 3 tours, 2 px par degré
  const DIRS = {0:'N', 45:'NE', 90:'E', 135:'SE', 180:'S', 225:'SO', 270:'O', 315:'NO'};
  let strip = ''; for (let d = -360; d < 720; d += 15){ const n = ((d % 360) + 360) % 360; strip += `<span style="left:${(d + 360) * 2}px" class="${DIRS[n] ? 'big' + (n === 0 ? ' n' : '') : ''}">${DIRS[n] || ''}</span>`; }
  hdgIn.innerHTML = strip;
  const gl = cv.getContext('webgl', {antialias:false, alpha:false}) || cv.getContext('experimental-webgl');
  let yaw = 0, pitch = 0, fov = 100, az = 0, alive = true, dirty = true, raf = 0, cur = null, token = 0, is360 = false;
  let fz = 1, fx = 0, fy = 0, nbs = [], hist = [], start = null, busy = false, anim = null, hover = -1;
  const cache = new Map();
  const maxTex = gl ? gl.getParameter(gl.MAX_TEXTURE_SIZE) : 0;
  let prog = null, tex = null, uYaw, uPitch, uTf, uAsp;
  if (gl){
    const sh = (type, src) => { const o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o); return o; };
    prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, 'attribute vec2 p;varying vec2 v;void main(){v=p;gl_Position=vec4(p,0.,1.);}'));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, `precision highp float;varying vec2 v;uniform sampler2D t;uniform float yaw,pitch,tf,asp;
      void main(){vec3 d=normalize(vec3(v.x*tf*asp,v.y*tf,1.0));float cp=cos(pitch),sp=sin(pitch);d=vec3(d.x,d.y*cp+d.z*sp,-d.y*sp+d.z*cp);
      float cy=cos(yaw),sy=sin(yaw);d=vec3(d.x*cy+d.z*sy,d.y,-d.x*sy+d.z*cy);float lon=atan(d.x,d.z);float lat=asin(clamp(d.y,-1.,1.));
      gl_FragColor=texture2D(t,vec2(lon/6.2831853+0.5,0.5-lat/3.1415927));}`));
    gl.linkProgram(prog); gl.useProgram(prog);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    uYaw = gl.getUniformLocation(prog, 'yaw'); uPitch = gl.getUniformLocation(prog, 'pitch'); uTf = gl.getUniformLocation(prog, 'tf'); uAsp = gl.getUniformLocation(prog, 'asp');
    tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  }
  const heading = () => ((az + (is360 ? yaw : 0)) % 360 + 360) % 360;
  const size = () => { const dpr = Math.min(1.5, devicePixelRatio || 1); const w = Math.round(host.clientWidth * dpr), h = Math.round(host.clientHeight * dpr); if (cv.width !== w || cv.height !== h){ cv.width = w; cv.height = h; dirty = true; } };
  // place chaque flèche au sol, vue en perspective depuis la caméra
  function placeArrows(){
    const W = host.clientWidth, H = host.clientHeight, h = heading();
    const tf = Math.tan((is360 ? fov : 70) * Math.PI / 360), asp = W / Math.max(1, H), p = toRad(is360 ? pitch : 0), cp = Math.cos(p), sp = Math.sin(p);
    const dep = toRad(24);
    nbs.forEach((n, k) => {
      const r = toRad(angDiff(n.b, h));
      // direction au sol (repère caméra avant tangage), puis tangage inverse
      let x = Math.sin(r) * Math.cos(dep), y = -Math.sin(dep), z = Math.cos(r) * Math.cos(dep);
      const y2 = y * cp - z * sp, z2 = y * sp + z * cp;
      const el = n.el;
      if (z2 < .15){ el.style.opacity = 0; el.style.pointerEvents = 'none'; return; }
      const sx = W / 2 + (x / (z2 * tf * asp)) * W / 2, sy = H / 2 - (y2 / (z2 * tf)) * H / 2;
      const tilt = clamp(58 + (is360 ? pitch : 0) * .6, 20, 80), sc = clamp(1.15 / (z2 * tf), .55, 1.6);
      const edge = Math.min(1, z2 * 2.2);
      el.style.opacity = edge; el.style.pointerEvents = edge > .4 ? 'auto' : 'none';
      el.style.transform = `translate(${sx}px,${sy}px) translate(-50%,-50%) perspective(420px) rotateX(${tilt}deg) rotateZ(${angDiff(n.b, h)}deg) scale(${sc * (hover === k ? 1.12 : 1)})`;
    });
  }
  const draw = () => {
    if (!alive) return;
    size();
    if (anim){ const u = Math.min(1, (performance.now() - anim.t0) / anim.d); anim.f(u); if (u >= 1) anim = null; dirty = true; }
    if (dirty){
      if (is360 && gl){
        gl.viewport(0, 0, cv.width, cv.height);
        gl.uniform1f(uYaw, yaw * Math.PI / 180); gl.uniform1f(uPitch, pitch * Math.PI / 180);
        gl.uniform1f(uTf, Math.tan(fov * Math.PI / 360)); gl.uniform1f(uAsp, cv.width / Math.max(1, cv.height));
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      if (!is360){ img.style.transform = `translate(${fx}px,${fy}px) scale(${fz})`; }
      const h = heading();
      comp.style.transform = `rotate(${-h}deg)`;
      hdgIn.style.transform = `translateX(${-(h + 360) * 2}px)`;
      placeArrows();
      dirty = false;
    }
    raf = requestAnimationFrame(draw);
  };
  const loadImg = url => new Promise((ok, ko) => { const im = new Image(); im.crossOrigin = 'anonymous'; im.decoding = 'async'; im.onload = () => ok(im); im.onerror = ko; im.src = url; });
  const upload = im => { gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im); dirty = true; };
  // voisins : photo précédente et suivante de la même séquence, plus les rues qui croisent
  async function findNeighbours(f, my){
    nbs.forEach(n => n.el.remove()); nbs = [];
    if (!CAN_MOVE) return;
    const here = f.geometry.coordinates.slice(0, 2), list = [];
    (f.links || []).forEach(l => { if ((l.rel === 'next' || l.rel === 'prev') && l.geometry && l.href){ const ll = l.geometry.coordinates; const d = distM(here, ll); if (d > .8 && d < 80) list.push({ll, d, href:l.href, id:l.id, b:bearing(here, ll), main:true}); } });
    render(list);
    try {
      const dx = .0004, dy = .0003;
      const js = await fetchJSON(`${PANO_API}/search?bbox=${(here[0] - dx).toFixed(6)},${(here[1] - dy).toFixed(6)},${(here[0] + dx).toFixed(6)},${(here[1] + dy).toFixed(6)}&limit=60`, 7000);
      if (my !== token) return;
      const extra = (js.features || []).filter(x => x.id !== f.id && x.collection !== f.collection && x.geometry && picUrl(x))
        .map(x => { const ll = x.geometry.coordinates.slice(0, 2), d = distM(here, ll); return {ll, d, feat:x, id:x.id, b:bearing(here, ll)}; })
        .filter(n => n.d > 4 && n.d < 32).sort((a, b) => a.d - b.d);
      for (const n of extra){ if (list.length >= 6) break; if (list.every(m => Math.abs(angDiff(m.b, n.b)) > 32)) list.push(n); }
      render(list);
    } catch(e){}
    function render(L){
      nbs.forEach(n => n.el.remove());
      nbs = L.map((n, k) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'pano-arrow' + (n.main ? '' : ' side'); b.innerHTML = ARROW_SVG;
        b.setAttribute('aria-label', 'Aller vers ' + ['le nord', 'le nord-est', 'l’est', 'le sud-est', 'le sud', 'le sud-ouest', 'l’ouest', 'le nord-ouest'][Math.round(n.b / 45) % 8]);
        b.addEventListener('pointerdown', e => e.stopPropagation());
        b.addEventListener('click', e => { e.stopPropagation(); go(n); });
        b.addEventListener('pointerenter', () => { hover = k; dirty = true; }); b.addEventListener('pointerleave', () => { hover = -1; dirty = true; });
        nav.appendChild(b); return {...n, el:b}; });
      dirty = true;
      // précharge la photo devant soi pour un déplacement instantané
      const fw = best(0); if (fw) getFeat(fw).then(x => { if (x) loadImg(picUrl(x, false)).catch(() => {}); }).catch(() => {});
    }
  }
  async function getFeat(n){
    if (n.feat) return n.feat;
    if (cache.has(n.id)) return cache.get(n.id);
    const f = await fetchJSON(n.href); if (f && n.id) cache.set(n.id, f); return f;
  }
  function best(rel){ // flèche la plus proche de la direction regardée (rel = 0 devant, 180 derrière)
    const h = (heading() + rel) % 360; let bi = null, bd = 70;
    for (const n of nbs){ const d = Math.abs(angDiff(n.b, h)); if (d < bd){ bd = d; bi = n; } }
    return bi;
  }
  async function show(f, pano, o = {}){
    const my = ++token; cur = f;
    if (o.reset){ hist = []; start = f; }
    const keepH = o.heading;
    az = +((f.properties || {})['view:azimuth']) || 0;
    if (keepH == null && !o.keepView){ yaw = 0; pitch = 0; fov = pano ? 100 : 0; fz = 1; fx = 0; fy = 0; }
    if (keepH != null) yaw = ((keepH - az) % 360 + 360) % 360;
    undoB.disabled = !hist.length; homeB.disabled = !hist.length;
    ld.hidden = !!o.quiet;
    findNeighbours(f, my);
    if (pano && gl){
      try {
        const im = await loadImg(picUrl(f, false)); if (my !== token) return;
        upload(im); is360 = true; cv.hidden = false; flat.hidden = true; ld.hidden = true; if (!fov) fov = 100; dirty = true;
        const hd = (f.assets || {}).hd, w = ((f.properties || {})['pers:interior_orientation'] || {}).sensor_array_dimensions;
        if (hd && w && w[0] <= maxTex && w[0] > im.naturalWidth && innerWidth > 700){ loadImg(hd.href).then(b => { if (my === token) upload(b); }).catch(() => {}); }
        return;
      } catch(e){ /* image non affichable en 360 : affichage à plat */ }
    }
    is360 = false; cv.hidden = true; flat.hidden = false; dirty = true;
    img.onload = () => { if (my === token) ld.hidden = true; };
    img.onerror = () => { if (my === token) ld.hidden = true; };
    img.src = picUrl(f, true);
  }
  async function go(n, isUndo){
    if (!n || busy || !cur || (G && G.answered)) return;
    busy = true;
    const h = heading(), f0 = fov, from = cur;
    // petit élan vers l'avant pendant le chargement
    flash.classList.remove('on'); void flash.offsetWidth; flash.classList.add('on');
    if (is360){ const fv = fov; anim = {t0:performance.now(), d:260, f:u => { fov = fv - 14 * Math.sin(u * Math.PI / 2); }}; }
    try {
      const f = n.pic || await getFeat(n);
      if (!f || !picUrl(f)) throw 0;
      if (!isUndo) hist.push(from);
      await show(f, picIs360(f), {heading:h, quiet:true});
      if (is360){ const fe = fov; anim = {t0:performance.now(), d:320, f:u => { fov = f0 + (fe - f0) * (1 - u); }}; fov = f0 - 10; }
    } catch(e){ toast('Ce passage n’est pas disponible.'); fov = f0; }
    busy = false;
  }
  function turn(dy){ if (!is360) return; const y0 = yaw; anim = {t0:performance.now(), d:220, f:u => { yaw = (y0 + dy * (1 - Math.pow(1 - u, 3)) + 360) % 360; }}; }
  function zoom(k){ if (is360) fov = clamp(fov * k, 30, 110); else { fz = clamp(fz / k, 1, 5); if (fz === 1){ fx = 0; fy = 0; } } dirty = true; }
  host.addEventListener('click', e => { const t = e.target.closest('[data-pt]'); if (!t) return;
    const a = t.dataset.pt;
    if (a === 'in') zoom(1 / 1.2); else if (a === 'out') zoom(1.2);
    else if (a === 'undo' && hist.length) go({pic:hist.pop()}, true);
    else if (a === 'home' && start && cur !== start){ hist = []; show(start, picIs360(start), {}); } });
  // regarder autour : glisser, molette, pincement
  const pts = new Map(); let pinch0 = 0, fov0 = fov, fz0 = 1;
  host.addEventListener('pointerdown', e => { if (e.target.closest('.compass,.pano-tools,.pano-arrow')) return; host.setPointerCapture(e.pointerId); pts.set(e.pointerId, {x:e.clientX, y:e.clientY}); if (pts.size === 2){ const [a, b] = [...pts.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); fov0 = fov; fz0 = fz; } host.classList.add('drag'); });
  host.addEventListener('pointermove', e => {
    const p = pts.get(e.pointerId); if (!p) return;
    if (pts.size === 2){ pts.set(e.pointerId, {x:e.clientX, y:e.clientY}); const [a, b] = [...pts.values()]; const r = Math.hypot(a.x - b.x, a.y - b.y) / (pinch0 || 1); if (is360) fov = clamp(fov0 / r, 30, 110); else fz = clamp(fz0 * r, 1, 5); dirty = true; return; }
    const dx = e.clientX - p.x, dy = e.clientY - p.y; pts.set(e.pointerId, {x:e.clientX, y:e.clientY});
    if (is360){ const k = fov / host.clientHeight; yaw = (yaw - dx * k + 360) % 360; pitch = clamp(pitch + dy * k, -85, 85); }
    else if (fz > 1){ fx += dx; fy += dy; }
    dirty = true;
  });
  const up = e => { pts.delete(e.pointerId); if (!pts.size) host.classList.remove('drag'); };
  host.addEventListener('pointerup', up); host.addEventListener('pointercancel', up);
  host.addEventListener('wheel', e => { e.preventDefault(); zoom(e.deltaY > 0 ? 1.08 : 1 / 1.08); }, {passive:false});
  addEventListener('resize', () => { dirty = true; });
  raf = requestAnimationFrame(draw);
  return {
    show:(f, pano) => show(f, pano, {reset:true}),
    home(){ if (start){ hist = []; show(start, picIs360(start), {}); } },
    key(k){ // renvoie true si la touche a servi
      if (k === 'ArrowUp' || k === 'w' || k === 'z'){ const n = best(0); if (n){ go(n); } else if (CAN_MOVE && nbs.length) toast('Tourne-toi vers une flèche pour avancer.'); return true; }
      if (k === 'ArrowDown' || k === 's'){ const n = best(180); if (n) go(n); return true; }
      if (k === 'ArrowLeft' || k === 'q' || k === 'a'){ turn(-25); return true; }
      if (k === 'ArrowRight' || k === 'd'){ turn(25); return true; }
      if (k === 'Backspace' && hist.length){ go({pic:hist.pop()}, true); return true; }
      if (k === 'r'){ this.home(); return true; }
      if (k === '+' || k === '='){ zoom(1 / 1.2); return true; }
      if (k === '-'){ zoom(1.2); return true; }
      return false;
    },
    destroy(){ alive = false; cancelAnimationFrame(raf); try { gl && gl.getExtension('WEBGL_lose_context') && gl.getExtension('WEBGL_lose_context').loseContext(); } catch(e){} }
  };
}

/* =====================================================================
   Partie
   ===================================================================== */
let G = null;
const NQ = 10;
const RING_C = 2 * Math.PI * 22;

function buildQuestions(mode, dk){
  const d = DIFF[dk];
  if (mode.explore) return Array.from({length:EXPLORE_N}, () => ({kind:'photo', name:'Lieu mystère'}));
  let pool = [];
  if (mode.id === 'regions'){
    pool = GEO.regions.map(r => ({kind:'area', key:r.key, f:r.f, name:r.name, hint:dk === 'facile' ? 'Chef-lieu : ' + r.cap : '', fact:'Chef-lieu : ' + r.cap}));
  } else if (mode.id === 'departements'){
    pool = GEO.deps.filter(x => d.tiers.includes(x.tier)).map(x => {
      const full = x.code ? `${x.name} (${x.code})` : x.name;
      const byNum = dk === 'difficile' && x.code && RNG() < .5;
      return {kind:'area', dep:true, key:x.key, f:x.f, name:full,
        label:byNum ? 'le n° ' + x.code : dk === 'difficile' ? x.name : full,
        hint:dk === 'facile' ? 'Région : ' + x.region : '', fact:x.region};
    });
  } else if (mode.id === 'dep-num' || mode.id === 'prefectures'){
    pool = GEO.deps.filter(x => x.code && d.tiers.includes(x.tier)).map(x => {
      const reg = dk === 'facile' ? 'Région : ' + x.region : '';
      if (mode.id === 'prefectures'){
        const a = PREF[x.code] || '';
        return {kind:'typed', key:x.key, f:x.f, name:`${x.name} (${x.code})`, answer:a, answers:[a, ...(PREF_AL[x.code] || [])], prompt:`Préfecture de <span class="hl">${esc(x.name)}</span> ?`, ph:'Nom de la préfecture…',
          hint:dk === 'facile' ? pattern(a, true) : dk === 'moyen' ? 'Commence par « ' + a[0] + ' »' : '', fact:x.region};
      }
      if (dk === 'difficile' && RNG() < .5)
        return {kind:'typed', key:x.key, f:x.f, name:x.code, answer:x.name, answers:[x.name], prompt:`Quel département porte le n° <span class="hl">${esc(x.code)}</span> ?`, ph:'Nom du département…', hint:'', fact:x.region};
      return {kind:'typed', key:x.key, f:x.f, name:x.name, answer:x.code, answers:[x.code, x.code.replace(/^0/, '')], prompt:`Numéro de <span class="hl">${esc(x.name)}</span> ?`, ph:'Numéro…', hint:reg, fact:x.region, num:true};
    });
  } else if (mode.id === 'silhouettes-dep'){
    pool = GEO.deps.filter(x => x.code && d.tiers.includes(x.tier)).map(x => ({kind:'typed', key:x.key, f:x.f, name:x.name, answer:x.name, answers:[x.name], noHi:true,
      prompt:`<span class="q-shapewrap">${shapeSVG(x.f)}</span>Quel est ce département ?`, ph:'Nom du département…',
      hint:dk === 'facile' ? 'Région : ' + x.region + '  ·  n° ' + x.code : dk === 'moyen' ? 'Région : ' + x.region : '', fact:'n° ' + x.code + ' · ' + x.region}));
  } else if (mode.id === 'chefs-lieux'){
    pool = GEO.regions.map(r => ({kind:'typed', key:r.key, f:r.f, name:r.name, answer:r.cap, answers:[r.cap], prompt:`Chef-lieu de <span class="hl">${esc(r.name)}</span> ?`, ph:'Nom de la ville…',
      hint:dk === 'facile' ? pattern(r.cap, true) : dk === 'moyen' ? 'Commence par « ' + r.cap[0] + ' »' : '', fact:''}));
  } else if (mode.id === 'sommets' || mode.id === 'iles'){
    const isl = mode.id === 'iles';
    pool = (isl ? ISLANDS : PEAKS).filter(c => d.tiers.includes(c.tier)).map(c => ({kind:'city', name:c.name, ll:[c.lon, c.lat], label:c.name,
      hint:dk === 'facile' ? 'Où : ' + c.where : '', fact:c.where, K:d.cityK * 15 + (c.r || 0), hitKm:d.cityHit * 6 + (c.r || 0)}));
  } else if (mode.survival){
    const list = shuffle(COUNTRIES.filter(c => c.f && ISO2[c.key]));
    list.sort((a, b) => a.tier - b.tier);
    pool = list.slice(0, 90).map((c, i) => {
      const kind = ['flag', 'cap', 'map', 'flag', 'shape', 'map'][i % 6];
      const flagImg = `<img class="q-flag" src="${FLAG(c.key)}" alt="Drapeau à deviner" draggable="false">`;
      if (kind === 'map') return {kind:'area', key:c.key, f:c.f, name:c.name, fact:'Capitale : ' + c.cap};
      if (kind === 'cap') return {kind:'typed', key:c.key, f:c.f, name:c.name, answer:c.cap, answers:[c.cap, ...c.capAl], prompt:`Capitale de <span class="hl">${esc(c.name)}</span> ?`, ph:'Nom de la capitale…', hint:'', fact:''};
      if (kind === 'shape') return {kind:'typed', key:c.key, f:c.f, name:c.name, answer:c.name, answers:[c.name, ...c.nameAl], noHi:true, prompt:`<span class="q-shapewrap">${shapeSVG(c.f)}</span>Quel est ce pays ?`, ph:'Nom du pays…', hint:'', fact:'Capitale : ' + c.cap};
      return {kind:'typed', key:c.key, f:c.f, name:c.name, answer:c.name, answers:[c.name, ...c.nameAl], noHi:true, prompt:`<span class="q-flagwrap">${flagImg}</span>À quel pays est ce drapeau ?`, ph:'Nom du pays…', hint:'', fact:'Capitale : ' + c.cap};
    });
    return pool;
  } else if (mode.chrono){
    const list = shuffle(COUNTRIES.filter(c => ISO2[c.key] && c.f && d.tiers.concat(dk === 'difficile' ? [1] : []).includes(c.tier)));
    return list.map(c => {
      const same = COUNTRIES.filter(o => o !== c && ISO2[o.key] && (dk === 'facile' || o.cont === c.cont));
      const others = shuffle(same.length >= 3 ? same : COUNTRIES.filter(o => o !== c && ISO2[o.key])).slice(0, 3);
      return {kind:'choice', key:c.key, f:c.f, name:c.name, answer:c.name, opts:shuffle([c, ...others]).map(o => o.key), prompt:`Drapeau de <span class="hl">${esc(c.name)}</span> ?`, hint:'', fact:''};
    });
  } else if (mode.id === 'monuments-fr' || mode.id === 'monuments-monde'){
    const W = mode.id === 'monuments-monde';
    pool = (W ? MONU_W : MONU_FR).filter(c => d.tiers.includes(c.tier) || (dk === 'difficile' && c.tier === 1 && RNG() < .3)).map(c => ({kind:'city', name:c.name, ll:[c.lon, c.lat],
      label:c.name, hint:dk === 'facile' ? (W ? 'Pays : ' : 'Où : ') + c.where : '', fact:c.where, K:W ? d.cityK * 15 : d.cityK * 1.2, hitKm:W ? d.cityHit * 8 : d.cityHit}));
  } else if (mode.id === 'villes'){
    pool = CITIES.filter(c => d.tiers.includes(c.tier)).map(c => ({kind:'city', name:c.name, ll:[c.lon, c.lat], hint:dk === 'facile' && c.region ? 'Région : ' + c.region : '', fact:c.region ? c.region : ''}));
  } else {
    const euOnly = ['cap-eu', 'pays-eu', 'pays-eu-nom', 'drapeaux-eu'].includes(mode.id);
    const flagMode = mode.id.startsWith('drapeaux');
    const tiersOk = c => euOnly ? (dk === 'facile' ? c.tier === 1 : dk === 'moyen' ? c.tier <= 2 : true) : d.tiers.includes(c.tier);
    const sameName = c => { const a = clean(c.cap), b = clean(c.name); return a.includes(b) || b.includes(a); };
    const list = COUNTRIES.filter(c => tiersOk(c) && (!euOnly || c.cont === 'EU') && (mode.id !== 'cap-carte' || !sameName(c)) && (mode.id === 'cap-eu' || mode.id === 'cap-monde' ? true : !!c.f) && (!flagMode || ISO2[c.key]));
    pool = list.map(c => {
      const flagImg = `<img class="q-flag" src="${FLAG(c.key)}" alt="Drapeau à deviner" draggable="false">`;
      if (mode.id === 'cap-carte') return {kind:'area', key:c.key, f:c.f, name:c.name, prompt:`Dans quel pays se trouve <span class="hl">${esc(c.cap)}</span> ?`, hint:dk === 'facile' ? 'Continent : ' + CONT[c.cont] : '', fact:'Capitale : ' + c.cap};
      if (mode.id === 'drapeaux-carte') return {kind:'area', key:c.key, f:c.f, name:c.name, prompt:`<span class="q-flagwrap">${flagImg}</span>Où est ce pays ?`, hint:dk === 'facile' ? 'Continent : ' + CONT[c.cont] : '', fact:'Capitale : ' + c.cap};
      if (mode.id === 'pays-eu') return {kind:'area', key:c.key, f:c.f, name:c.name, hint:dk === 'facile' ? 'Capitale : ' + c.cap : '', fact:'Capitale : ' + c.cap};
      if (mode.id === 'drapeaux-qcm'){
        const same = COUNTRIES.filter(o => o !== c && ISO2[o.key] && (dk === 'facile' ? true : o.cont === c.cont));
        const others = shuffle(same.length >= 3 ? same : COUNTRIES.filter(o => o !== c && ISO2[o.key])).slice(0, 3);
        const opts = shuffle([c, ...others]).map(o => o.key);
        return {kind:'choice', key:c.key, f:c.f, name:c.name, answer:c.name, opts, prompt:`Drapeau de <span class="hl">${esc(c.name)}</span> ?`, hint:dk === 'facile' ? 'Continent : ' + CONT[c.cont] : '', fact:'Capitale : ' + c.cap};
      }
      if (mode.id === 'drapeaux-nom' || mode.id === 'drapeaux-eu' || mode.id === 'silhouettes'){
        const answers = [c.name, ...c.nameAl];
        const sil = mode.id === 'silhouettes';
        return {kind:'typed', key:c.key, f:c.f, name:c.name, answer:c.name, answers, noHi:true,
          prompt:sil ? `<span class="q-shapewrap">${shapeSVG(c.f)}</span>Quel est ce pays ?` : `<span class="q-flagwrap">${flagImg}</span>À quel pays est ce drapeau ?`, ph:'Nom du pays…',
          hint:dk === 'facile' ? pattern(c.name, true) + '  ·  ' + CONT[c.cont] : dk === 'moyen' ? 'Commence par « ' + c.name[0] + ' »' : '', fact:'Capitale : ' + c.cap, cont:c.cont};
      }
      if (mode.id === 'pays-carte') return {kind:'area', key:c.key, f:c.f, name:c.name, hint:dk === 'facile' ? 'Continent : ' + CONT[c.cont] : '', fact:'Capitale : ' + c.cap};
      const isCap = mode.id !== 'pays-nom' && mode.id !== 'pays-eu-nom';
      const answer = isCap ? c.cap : c.name;
      const answers = [answer, ...(isCap ? c.capAl : c.nameAl)];
      let hint = '';
      if (dk === 'facile') hint = pattern(answer, true) + (isCap ? '' : '  ·  ' + CONT[c.cont]);
      else if (dk === 'moyen') hint = 'Commence par « ' + answer[0].toUpperCase() + ' »';
      return {kind:'typed', key:c.key, f:c.f, name:c.name, answer, answers, hint, fact:isCap ? '' : 'Capitale : ' + c.cap, cont:c.cont};
    });
  }
  return shuffle(pool).slice(0, Math.min(NQ, pool.length));
}

async function startGame(id, daily = false, opt = {}){
  const mode = modeById(id); if (!mode) return;
  const dk = daily ? DAILY_DIFF : opt.duel ? (DIFF[opt.duel.dk] ? opt.duel.dk : DIFFK) : DIFFK;
  if (DUEL.unsub && !opt.duel){ DUEL.unsub(); DUEL.unsub = null; DUEL.code = null; }

  sfx('tick');
  stopGame();
  if (GLOBE) GLOBE.stop();
  VIEW = 'game'; document.body.classList.add('ingame');
  const d = DIFF[dk];
  app.innerHTML = `<section class="arena">
    <div class="hud">
      <div class="qcard glass">
        <div class="q-top">${daily ? '<span class="chip daily-chip">Défi du jour</span>' : ''}<span class="chip">${esc(mode.short)}</span><span class="chip ghost">${d.label} ×${String(d.mult).replace('.', ',')}</span>
          <span class="q-count">Question <b id="qn">1</b>/<span id="qt">${NQ}</span></span><button class="linkbtn" data-act="home">Quitter</button></div>
        <div class="q-main"><div class="q-text"><p class="q-prompt" id="prompt">Chargement…</p><p class="q-hint" id="hint"></p></div>
          <div class="tring" id="tring"><svg viewBox="0 0 52 52"><circle class="tr-bg" cx="26" cy="26" r="22"/><circle class="tr-fg" id="trfg" cx="26" cy="26" r="22"/></svg><span id="tsec">–</span></div></div>
        <div class="dots" id="dots">${Array.from({length:NQ}, () => '<i></i>').join('')}</div>
      </div>
      <div class="spacer"></div>
      <div class="scard glass"><small>Score</small><b id="score">0</b><div class="streak" id="streak">Pas de série</div>${opt.duel ? '<div class="duel-live" id="duelLive"></div>' : ''}</div>
    </div>
    <div class="stage" id="stage">
      <div class="maphost" id="maphost"></div>
      <div class="loading" id="loading"><div><div class="spinner"></div>Chargement des cartes…</div></div>
      <div class="zoomctl"><button data-z="in" aria-label="Zoomer">+</button><button data-z="out" aria-label="Dézoomer">−</button><button data-z="reset" aria-label="Recentrer"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button></div>
      <div class="coord" id="coord">Survole la carte</div>
      <div class="popups" id="popups"></div>
    </div>
    <div class="dock" id="dock"></div>
  </section>`;
  window.scrollTo({top:0});
  try { await geoP; if (mode.layer === 'deps') await loadDeps(); } catch(e){
    $('#loading').innerHTML = '<div>Impossible de charger les cartes.<br>Vérifie ta connexion puis relance la partie.<br><br><button class="btn" data-act="home">Retour</button></div>';
    return;
  }
  if (VIEW !== 'game') return;
  $('#loading').remove();
  if (mode.survival || mode.chrono){ const dt = $('#dots'); if (dt) dt.hidden = true; }
  if (daily) RNG = seeded(dailyInfo().seed);
  else if (opt.duel) RNG = seeded(opt.duel.seed >>> 0);
  const qs = buildQuestions(mode, dk);
  RNG = Math.random;
  if (mode.explore){
    const ld = document.createElement('div'); ld.className = 'loading'; ld.id = 'loading';
    ld.innerHTML = '<div><div class="spinner"></div>' + (mode.scope === 'fr' ? 'On te cherche des coins de France…' : mode.scope === 'eu' ? 'On te cherche des coins d’Europe…' : 'On te cherche des coins du monde…') + '<br><span class="muted small" id="expProg">0 / ' + qs.length + '</span></div>';
    $('#stage').appendChild(ld);
    const ok = await loadExplore(qs, daily ? dailyInfo().seed : opt.duel ? opt.duel.seed >>> 0 : (Math.random() * 4294967296) >>> 0, n => { const e = $('#expProg'); if (e) e.textContent = n + ' / ' + qs.length; }, mode.scope);
    if (VIEW !== 'game') return;
    if (!ok){ ld.innerHTML = '<div>Impossible de trouver des photos pour le moment.<br>Vérifie ta connexion puis relance la partie.<br><br><button class="btn" data-act="home">Retour</button></div>'; return; }
    ld.remove();
    $('#stage').classList.add('explore');
    const ph = document.createElement('div'); ph.className = 'pano'; ph.id = 'pano'; $('#stage').prepend(ph);
    $('#maphost').classList.add('minimap');
    EXP = createPano(ph, {move:DIFF[dk].move});
    document.querySelector('.arena').classList.add('exp-mode');
  }
  G = {mode, dk, duel:opt.duel ? opt.duel.code : null, daily:daily ? dailyInfo().key : null, qs, i:0, raw:0, streak:0, maxStreak:0, hits:0, log:[], answered:true, t0:0, limit:0, raf:0, attempts:0, lastTick:0, map:null};
  $('#qt').textContent = qs.length;
  $('#dots').innerHTML = qs.map(() => '<i></i>').join('');
  const view = mode.view === 'france' ? 'france' : 'world';
  let insets = {l:0, r:0, t:0, b:0};
  let idfHost = null;
  if (mode.layer === 'deps'){ idfHost = document.createElement('div'); idfHost.className = 'idf'; $('#stage').appendChild(idfHost); }
  const desk = window.matchMedia('(min-width: 900px)').matches;
  if (!desk && idfHost) insets = {l:0, r:0, t:idfHost.getBoundingClientRect().width + 34, b:60};
  if (desk){
    $('#prompt').textContent = 'Prépare-toi…';
    const st = $('#stage').getBoundingClientRect(), qc = $('.qcard').getBoundingClientRect(), sc = $('.scard').getBoundingClientRect();
    insets = view === 'france'
      ? {l:qc.right - st.left, r:st.right - sc.left, t:0, b:56}
      : {l:0, r:0, t:(qc.bottom - st.top) * 0.6, b:50};
    if (idfHost){ idfHost.style.top = (qc.bottom - st.top + 14) + 'px'; idfHost.style.width = Math.max(200, Math.min(290, qc.width * .55, st.height - (qc.bottom - st.top) - 90)) + 'px'; }
  }
  if (mode.explore) insets = {l:0, r:0, t:0, b:0};
  const mapP = () => mode.explore ? createSatMap($('#maphost'), {scope:mode.scope, onPick:(ll, sp) => exploreGuess(ll, sp)}) : createMap($('#maphost'), {
    view, insets, layer:mode.layer, idfHost, borders:view === 'france' ? d.frBorders : true,
    hover:mode.type === 'map' && d.hover && !mode.explore,
    coordEl:$('#coord'),
    onPick:(ll, pt, sp) => mode.explore ? exploreGuess(ll, sp) : onPick(ll, pt, sp)
  });
  G.map = mapP();
  const gRef = G;
  await countdown();
  if (G !== gRef || VIEW !== 'game') return;
  showQuestion();
}
function countdown(){
  return new Promise(res => {
    if (REDUCED) return res();
    const st = $('#stage'); if (!st) return res();
    const el = document.createElement('div'); el.className = 'count'; st.appendChild(el);
    $('#prompt').textContent = 'Prêt ?';
    const seq = ['3', '2', '1', 'Go !'];
    const g0 = G;
    let k = 0;
    const tick = () => {
      if (G !== g0 || VIEW !== 'game' || k >= seq.length){ el.remove(); return res(); }
      el.innerHTML = `<span>${seq[k]}</span>`; sfx(k < 3 ? 'tick' : 'start'); k++;
      setTimeout(tick, k === seq.length ? 420 : 560);
    };
    tick();
  });
}
function stopGame(){ document.body.classList.remove('ingame'); if (G){ cancelAnimationFrame(G.raf); G.answered = true; if (G.map && G.map.destroy) G.map.destroy(); } G = null; if (EXP){ EXP.destroy(); EXP = null; } }

function armChrono(){ if (G && G.mode.chrono && !G.gEnd) G.gEnd = performance.now() + CHRONO_S * 1000; }
function showQuestion(){
  const q = G.qs[G.i], m = G.map, d = DIFF[G.dk];
  const mode = G.mode.type === 'mix' ? {...G.mode, type:q.kind === 'typed' ? 'type' : q.kind === 'choice' ? 'choice' : 'map'} : G.mode;
  if (G.mode.survival || G.mode.chrono){ $('#qt').textContent = G.mode.chrono ? '60 s' : '∞'; armChrono(); }
  G.answered = false; G.attempts = 0; G.lastTick = 0;
  m.clear();
  $('#qn').textContent = G.i + 1;
  document.querySelectorAll('#dots i').forEach((el, k) => el.classList.toggle('cur', k === G.i));
  const prompt = $('#prompt'), hint = $('#hint'), dock = $('#dock');
  hint.textContent = q.hint || '';
  const qc = $('.qcard'); if (qc){ qc.classList.remove('qin'); void qc.offsetWidth; qc.classList.add('qin'); }
  if (mode.explore){
    prompt.innerHTML = 'Où es-tu&nbsp;?';
    const sc = mode.scope;
    hint.textContent = G.dk === 'facile' ? (sc === 'fr' && q.region ? 'Région : ' + q.region : sc === 'eu' && q.region ? 'Pays : commence par « ' + q.region[0] + ' »' : q.cont ? 'Continent : ' + q.cont : '') : G.dk === 'difficile' ? 'Sans bouger : regarde seulement autour de toi' : '';
    G.guess = null;
    $('#maphost').classList.remove('big');
    m.setClickable(true);
    setTimeout(() => m.reset(), 30);
    EXP.show(q.pic, q.pano);
    dock.innerHTML = `<div class="exp-dock">
      <button class="btn skip glass" type="button" data-act="skip" title="Échap">Passer</button>
      <button class="btn primary" type="button" data-act="guess" id="guessBtn" disabled>Place ton épingle sur la carte</button></div>`;
    G.limit = d.tPhoto;
  } else if (mode.type === 'choice'){
    prompt.innerHTML = q.prompt;
    m.setClickable(false);
    if (q.f){ m.area(q.key, 'target'); m.zoomFeature(q.f, 3.2, 10); }
    dock.innerHTML = `<div class="choices">${q.opts.map((k, i) => `<button class="choice glass" type="button" data-act="choice" data-k="${k}"><img src="${FLAG(k)}" alt="Drapeau ${i + 1}" draggable="false"><kbd>${i + 1}</kbd></button>`).join('')}
      <button class="btn skip glass" type="button" data-act="skip" title="Échap">Passer</button></div>`;
    G.limit = G.mode.chrono ? 4 : d.tType;
  } else if (mode.type === 'map'){
    prompt.innerHTML = q.prompt || (q.kind === 'city' ? 'Place ' : 'Trouve ') + `<span class="hl">${esc(q.label || q.name)}</span>`;
    m.setClickable(true);
    m.reset(450);
    dock.innerHTML = `<div class="tipbar"><div class="tip glass">Clique sur la carte · molette ou pincement pour zoomer</div><button class="btn skip glass" type="button" data-act="skip" title="Échap">Suivant ›</button></div>`;
    G.limit = d.tMap;
  } else {
    prompt.innerHTML = q.prompt || (mode.id === 'pays-nom' || mode.id === 'pays-eu-nom' ? 'Quel est ce pays ?' : `Capitale de <span class="hl">${esc(q.name)}</span> ?`);
    m.setClickable(false);
    if (q.noHi) m.reset(400);
    else if (q.f && mode.view === 'france'){
      m.area(q.key, 'target'); m.reset(400);
      setTimeout(() => { if (G && !G.answered && q === G.qs[G.i] && m.isTiny(q.f)) m.mark({type:'ring', ll:d3.geoCentroid(q.f), r:18}); }, 500);
    } else if (q.f){
      m.area(q.key, 'target');
      if (mode.view === 'europe'){
        const eb = m.boundsLL([[-24, 35], [44, 35], [-24, 70], [44, 70], [10, 71], [10, 34]]);
        const fb = m.featureBounds(q.f);
        const inside = fb[0][0] >= eb[0][0] - 5 && fb[1][0] <= eb[1][0] + 5 && fb[0][1] >= eb[0][1] - 5 && fb[1][1] <= eb[1][1] + 5;
        m.zoomToBounds(inside ? eb : [[Math.min(eb[0][0], fb[0][0]), Math.min(eb[0][1], fb[0][1])], [Math.max(eb[1][0], fb[1][0]), Math.max(eb[1][1], fb[1][1])]], 8, 650);
        setTimeout(() => { if (G && !G.answered && q === G.qs[G.i] && m.isTiny(q.f)) m.mark({type:'ring', ll:d3.geoCentroid(q.f), r:20}); }, 700);
      } else {
        m.zoomFeature(q.f, 3.2, 14);
        setTimeout(() => { if (G && !G.answered && q === G.qs[G.i] && m.isTiny(q.f)) m.mark({type:'ring', ll:d3.geoCentroid(q.f), r:20}); }, 800);
      }
    } else m.reset(400);
    const maxTries = 3;
    dock.innerHTML = `<form class="ansform glass" id="ansform" autocomplete="off">
      <input id="ans" type="text" placeholder="${q.ph || (mode.id === 'pays-nom' || mode.id === 'pays-eu-nom' ? 'Nom du pays…' : 'Nom de la capitale…')}" aria-label="Ta réponse" autocapitalize="words" autocorrect="off" spellcheck="false" enterkeyhint="done"${q.num ? ' inputmode="text"' : ''}>
      <span class="tries" id="tries">${maxTries} essais</span>
      <button class="btn primary" type="submit">Valider</button>
      <button class="btn skip" type="button" data-act="skip" id="skipBtn" title="Échap">Suivant ›</button></form>`;
    const inp = $('#ans');
    inp.addEventListener('input', () => { if (!G.answered && exactMatch(inp.value, q.answers)) typedCorrect(); });
    $('#ansform').addEventListener('submit', e => {
      e.preventDefault();
      if (G.answered) return;
      const v = inp.value.trim(); if (!v) return;
      if (fuzzyMatch(v, q.answers)) typedCorrect(); else typedWrong(v);
    });
    setTimeout(() => { const a = document.activeElement; if (!(a && a.closest && a.closest('#chat'))) inp.focus({preventScroll:true}); }, 30);
    G.limit = d.tType;
  }
  if (G.mode.survival) G.limit = Math.max(6, Math.round(G.limit * (1 - Math.min(G.i, 40) * .012)));
  startTimer(G.mode.chrono ? 0 : mode.type === 'map' ? 350 : 650);
  pushPresence();
}

function startTimer(delay = 0){
  cancelAnimationFrame(G.raf);
  G.t0 = performance.now() + (REDUCED ? 0 : delay);
  const fg = $('#trfg'), sec = $('#tsec'), ring = $('#tring');
  const loop = () => {
    if (!G || G.answered) return;
    if (G.mode.chrono){
      const leftG = Math.max(0, (G.gEnd - performance.now()) / 1000);
      fg.style.strokeDashoffset = (RING_C * (1 - leftG / CHRONO_S)).toFixed(2);
      const sg = Math.ceil(leftG); sec.textContent = sg; ring.classList.toggle('low', leftG <= 10);
      if (leftG <= 10 && sg !== G.lastTick && sg > 0){ G.lastTick = sg; sfx('tick'); }
      if (leftG <= 0){ G.answered = true; renderEnd(); return; }
      G.raf = requestAnimationFrame(loop); return;
    }
    const left = Math.min(G.limit, Math.max(0, G.limit - (performance.now() - G.t0) / 1000));
    fg.style.strokeDashoffset = (RING_C * (1 - left / G.limit)).toFixed(2);
    const s = Math.ceil(left);
    sec.textContent = s;
    ring.classList.toggle('low', left <= 3);
    const stg = $('#stage'); if (stg) stg.classList.toggle('danger', left <= 3 && left > 0);
    if (left <= 3 && s !== G.lastTick && s > 0){ G.lastTick = s; sfx('tick'); }
    if (left <= 0){ onTimeout(); return; }
    G.raf = requestAnimationFrame(loop);
  };
  loop();
}
const CHRONO_S = 60;
const speedNow = () => G ? clamp(1 - ((performance.now() - G.t0) / 1000) / G.limit, 0, 1) : 0;
const elapsed = () => G ? Math.max(0, (performance.now() - G.t0) / 1000) : 0;

function onPick(ll, pt, sp){
  if (!G || G.answered) return;
  const q = G.qs[G.i], d = DIFF[G.dk], m = G.map, S = speedNow(), sec = elapsed();
  let P, hit, dist = 0, detail, title;
  m.setClickable(false);
  if (q.kind === 'photo'){
    dist = d3.geoDistance(ll, q.ll) * R_EARTH;
    const sk = SCOPE_K[G.mode.scope] || 1;
    P = Math.exp(-dist / (d.photoK * sk));
    hit = dist <= d.photoHit * sk;
    $('#maphost').classList.add('big');
    setTimeout(() => m.result(ll, q.ll, q.place || 'Ici', fmt(dist) + ' km'), 380);
    G.minDist = Math.min(G.minDist == null ? Infinity : G.minDist, dist);
    title = hit ? (dist < 2 ? 'Dans le mille !' : 'Bien vu !') : P > .3 ? 'Pas loin…' : P > .05 ? 'Bonne région ?' : 'Raté';
    detail = `Tu étais ${q.place ? 'à <b>' + esc(q.place) + '</b>' : '<b>ici</b>'}${q.region ? ' <span class="muted">(' + esc(q.region) + ')</span>' : ''}. Ton épingle : <b>${fmt(dist)} km</b>.${q.credit ? ` <span class="muted small">Photo ${esc(q.credit)}</span>` : ''}`;
  } else if (q.kind === 'city'){
    dist = d3.geoDistance(ll, q.ll) * R_EARTH;
    P = Math.exp(-dist / (q.K || d.cityK));
    hit = dist <= (q.hitKm || d.cityHit);
    m.line(ll, q.ll);
    m.mark2([{type:'pin', ll:q.ll, cls:'pin-true', label:q.name}, {type:'pin', ll, cls:'pin-you'}, {type:'label', ll:d3.geoInterpolate(ll, q.ll)(.5), label:fmt(dist) + ' km'}]);
    if (G.mode.view !== 'france'){ const a = m.proj(ll), b = m.proj(q.ll); if (a && b) m.zoomToBounds([[Math.min(a[0], b[0]), Math.min(a[1], b[1])], [Math.max(a[0], b[0]), Math.max(a[1], b[1])]], 6, 800, 1.6); }
    title = hit ? (dist < (q.hitKm ? q.hitKm / 5 : 10) ? 'Dans le mille !' : 'Bien placé !') : P > .05 ? 'Pas loin…' : 'Raté';
    detail = `Ton épingle est à <b>${fmt(dist)} km</b> de ${esc(q.name)}${q.fact ? ' <span class="muted">(' + esc(q.fact) + ')</span>' : ''}.`;
  } else {
    const inside = d3.geoContains(q.f, ll);
    const isWorld = G.mode.view !== 'france';
    if (G.mode.id === 'drapeaux-carte' || G.mode.id === 'cap-carte'){ const im = $('.q-flag'); if (im) im.classList.add('small'); }
    let near = null;
    if (inside){ P = 1; hit = true; }
    else {
      const n = nearestOnFeature(q.f, ll); dist = n.d; near = n.pt;
      const tol = isWorld ? 25 : q.dep ? 4 : 0;
      if (dist <= tol){ P = 1; hit = true; }
      else { P = Math.max(0, 1 - dist / (isWorld ? d.areaD.w : q.dep ? d.areaD.dep : d.areaD.fr)); hit = false; }
    }
    m.area(q.key, hit ? 'hit' : 'reveal');
    let clicked = null;
    if (!hit){
      const frItems = q.dep ? GEO.deps : GEO.regions;
      const src = isWorld ? GEO.world : frItems.map(r => r.f);
      clicked = src.find(f => d3.geoContains(f, ll)) || null;
      if (clicked) m.area(clicked.k, 'wrong');
      if (near){ m.line(ll, near); m.mark({type:'label', ll:d3.geoInterpolate(ll, near)(.5), label:fmt(dist) + ' km'}); }
    }
    m.mark({type:'pin', ll, cls:hit ? 'pin-true' : 'pin-you'});
    const clickedName = clicked ? (isWorld ? ((countryByKey.get(clicked.k) || {}).name || clicked.properties.name) : (frItems.find(r => r.key === clicked.k) || {}).name) : null;
    title = hit ? 'Dans le mille !' : P > 0 ? 'Presque…' : 'Raté';
    detail = hit
      ? `C’est bien <b>${esc(q.name)}</b>. <span class="muted">${esc(q.fact || '')}</span>`
      : `${clickedName ? 'Tu as cliqué sur ' + esc(clickedName) + '. ' : ''}<b>${esc(q.name)}</b> était à ${fmt(dist)} km.`;
    if (isWorld){
      const fb = m.featureBounds(q.f), p = m.proj(ll);
      if (p && (fb[1][0] - fb[0][0]) < m.W * .6){
        m.zoomToBounds([[Math.min(fb[0][0], p[0]), Math.min(fb[0][1], p[1])], [Math.max(fb[1][0], p[0]), Math.max(fb[1][1], p[1])]], 10, 800, 1.5);
      }
    }
  }
  finish({P, hit, S, sec, title, detail, sp, short:q.kind === 'city' || q.kind === 'photo' ? fmt(dist) + ' km' : hit ? 'Trouvé' : fmt(dist) + ' km'});
}

function revealCountry(q){ if (q.noHi && q.f && G.mode.view !== 'france') G.map.zoomFeature(q.f, 3, 8); }
function chooseFlag(k){
  if (!G || G.answered) return;
  const q = G.qs[G.i], S = speedNow(), sec = elapsed(), ok = k === q.key;
  document.querySelectorAll('.choice').forEach(b => { b.disabled = true; if (b.dataset.k === q.key) b.classList.add('good'); else if (b.dataset.k === k) b.classList.add('bad'); });
  G.map.area(q.key, ok ? 'hit' : 'reveal');
  const picked = countryByKey.get(k);
  setTimeout(() => finish(ok ? {P:1, hit:true, S, sec, title:sec < 2.5 ? 'Éclair !' : 'Exact !', detail:`C’est bien le drapeau de <b>${esc(q.name)}</b>. <span class="muted">${esc(q.fact || '')}</span>`, short:'Trouvé'}
    : {P:0, hit:false, S:0, sec, title:'Raté', detail:`Tu as choisi le drapeau de <b>${esc(picked ? picked.name : '?')}</b>. Celui de ${esc(q.name)} est encadré en vert.`, short:'Raté'}), ok ? 450 : 1100);
}
function typedCorrect(){
  const q = G.qs[G.i], S = speedNow(), sec = elapsed();
  G.map.area(q.key, 'hit'); revealCountry(q);
  const P = 1 - 0.25 * G.attempts;
  finish({P, hit:true, S, sec, title:sec < 3 ? 'Éclair !' : 'Exact !', detail:`<b>${esc(q.answer)}</b>${q.fact ? ' · <span class="muted">' + esc(q.fact) + '</span>' : ''}${G.attempts ? ' · ' + G.attempts + ' erreur' + (G.attempts > 1 ? 's' : '') : ''}`, short:'Trouvé'});
}
function typedWrong(v){
  G.attempts++;
  const q = G.qs[G.i];
  if (G.attempts >= 3){
    G.map.area(q.key, 'reveal'); revealCountry(q);
    finish({P:0, hit:false, S:0, sec:elapsed(), title:'Raté', detail:`La réponse était <b>${esc(q.answer)}</b>. Tu as écrit « ${esc(v)} ».`, short:'Raté'});
    return;
  }
  sfx('bad');
  const f = $('#ansform'); f.classList.remove('shake'); void f.offsetWidth; f.classList.add('shake');
  const t = $('#tries'); t.textContent = (3 - G.attempts) + (3 - G.attempts > 1 ? ' essais' : ' essai'); t.classList.add('warn');
  const inp = $('#ans'); inp.select();
  const sk = $('#skipBtn'); if (sk) sk.classList.add('hot');
  fxMini('miss');
}
function skipTyped(){
  if (!G || G.answered) return;
  const q = G.qs[G.i], m = G.map;
  m.setClickable(false);
  if (q.kind === 'city') m.mark({type:'pin', ll:q.ll, cls:'pin-true', label:q.name});
  else if (q.kind === 'photo'){ $('#maphost').classList.add('big'); setTimeout(() => m.reveal(q.ll, q.place || 'Ici'), 380); }
  else if (q.f){ m.area(q.key, 'reveal'); if ((G.mode.type !== 'type' || q.noHi) && G.mode.view !== 'france') m.zoomFeature(q.f, 3, 8); }
  if (q.kind === 'choice') document.querySelectorAll('.choice').forEach(b => { b.disabled = true; if (b.dataset.k === q.key) b.classList.add('good'); });
  const ans = q.kind === 'typed' ? q.answer : q.kind === 'photo' ? (q.place || 'ici') : q.name;
  finish({P:0, hit:false, S:0, sec:elapsed(), skip:true, title:'Passé', detail:`La réponse était <b>${esc(ans)}</b>.`, short:'Passé'});
}
function onTimeout(){
  if (!G || G.answered) return;
  const q = G.qs[G.i], m = G.map;
  m.setClickable(false);
  if (q.kind === 'city'){ m.mark({type:'pin', ll:q.ll, cls:'pin-true', label:q.name}); }
  else if (q.kind === 'photo'){ $('#maphost').classList.add('big'); setTimeout(() => m.reveal(q.ll, q.place || 'Ici'), 380); }
  else if (q.f){ m.area(q.key, 'reveal'); if ((G.mode.type !== 'type' || q.noHi) && G.mode.view !== 'france') m.zoomFeature(q.f, 3, 8); }
  if (q.kind === 'choice') document.querySelectorAll('.choice').forEach(b => { b.disabled = true; if (b.dataset.k === q.key) b.classList.add('good'); });
  const ans = q.kind === 'typed' ? q.answer : q.kind === 'photo' ? (q.place || 'ici') : q.name;
  finish({P:0, hit:false, S:0, sec:G.limit, timeout:true, title:'Temps écoulé', detail:`La réponse était <b>${esc(ans)}</b>.`, short:'Temps'});
}

function fxMini(kind){
  const st = $('#stage'); if (!st || REDUCED) return;
  const f = document.createElement('div'); f.className = 'flash ' + kind; st.appendChild(f); setTimeout(() => f.remove(), 650);
  if (kind === 'miss'){ st.classList.remove('shake'); void st.offsetWidth; st.classList.add('shake'); }
}
function fx(kind, sp, label, streak){
  const st = $('#stage'); if (!st) return;
  const sr = st.getBoundingClientRect();
  const j = document.createElement('div'); j.className = 'judge ' + kind; j.textContent = label; st.appendChild(j); setTimeout(() => j.remove(), 1200);
  if (REDUCED) return;
  fxMini(kind);
  if (kind !== 'miss'){
    const x = sp ? sp.x - sr.left : sr.width / 2, y = sp ? sp.y - sr.top : sr.height / 2;
    const cols = kind === 'hit' ? ['#3ee0a8', '#9effd9', '#4fd8ff', '#ffd166'] : ['#ffd166', '#ffb547', '#fff1b8'];
    const ring = document.createElement('div'); ring.className = 'ring-fx'; ring.style.cssText = `left:${x}px;top:${y}px;--c:${cols[0]}`; st.appendChild(ring); setTimeout(() => ring.remove(), 650);
    const n = kind === 'hit' ? 22 : 12;
    for (let k = 0; k < n; k++){
      const a = Math.random() * Math.PI * 2, d = 40 + Math.random() * 90;
      const sp2 = document.createElement('i'); sp2.className = 'spark';
      sp2.style.cssText = `left:${x}px;top:${y}px;--c:${cols[k % cols.length]};--dx:${(Math.cos(a) * d).toFixed(0)}px;--dy:${(Math.sin(a) * d).toFixed(0)}px`;
      st.appendChild(sp2); setTimeout(() => sp2.remove(), 800);
    }
  }
  if (streak >= 3){
    const c = document.createElement('div'); c.className = 'combo'; c.textContent = `COMBO ×${streak} · +${Math.min(streak, 5) * 10} %`;
    st.appendChild(c); setTimeout(() => c.remove(), 1450); sfx('combo');
  }
}
function finish(r){
  if (!G || G.answered) return;
  if (G.mode.chrono && !G.gEnd) return;
  G.answered = true;
  cancelAnimationFrame(G.raf);
  $('#tring').classList.remove('low');
  const ex = !!G.mode.explore;
  const F = ex ? 0.8 + 0.2 * r.S : 0.3 + 0.7 * r.S;
  const B = r.hit ? 1 + 0.1 * Math.min(G.streak, 5) : 1;
  const pts = r.timeout ? 0 : Math.round((ex ? 2000 : G.mode.chrono ? 400 : G.mode.survival ? 500 : 1000) * r.P * F * B);
  G.streak = r.hit ? G.streak + 1 : 0;
  G.maxStreak = Math.max(G.maxStreak, G.streak);
  if (r.hit) G.hits++;
  G.raw += pts;
  pushPresence();
  const cls = r.hit ? 'hit' : pts > 0 ? 'part' : 'miss';
  const q = G.qs[G.i];
  if (r.hit && q.key && !G.mode.explore) stampFound(q.key);
  G.log.push({name:q.kind === 'photo' ? (q.place || 'Lieu mystère') + (q.region ? ' · ' + q.region : '') : q.kind === 'typed' && q.name !== q.answer && G.mode.id !== 'pays-nom' && G.mode.id !== 'pays-eu-nom' ? q.name + ' → ' + q.answer : q.name, cls, pts, sec:r.sec, short:r.short, timeout:!!r.timeout});
  sfx(cls === 'hit' ? 'good' : cls === 'part' ? 'part' : 'bad');
  const label = r.skip ? 'PASSÉ' : r.timeout ? 'TROP TARD !' : cls === 'miss' ? 'RATÉ !' : cls === 'part' ? (r.P > .6 ? 'PRESQUE !' : 'PAS LOIN') : r.S >= .8 ? 'PARFAIT !' : r.S >= .55 ? 'EXCELLENT !' : 'BIEN JOUÉ';
  fx(cls, r.sp || null, label, cls === 'hit' ? G.streak : 0);
  const stg = $('#stage'); if (stg) stg.classList.remove('danger');
  const scEl = $('#score'); if (scEl){ scEl.classList.remove('bump'); void scEl.offsetWidth; scEl.classList.add('bump'); }
  // tableau de bord
  countTo($('#score'), G.raw - pts, G.raw, 600);
  const dots = document.querySelectorAll('#dots i'); if (dots[G.i]){ dots[G.i].classList.remove('cur'); dots[G.i].classList.add(cls); }
  const st = $('#streak');
  st.classList.toggle('on', G.streak >= 2);
  st.innerHTML = G.streak >= 2
    ? `<svg viewBox="0 0 24 24" fill="#ff7a4d"><path d="M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3 0-3-1-6 1-9.5z"/></svg> Série ×${G.streak} · +${Math.min(G.streak, 5) * 10} %`
    : 'Pas de série';
  // points flottants
  const sp = r.sp || null;
  const stage = $('#stage');
  if (stage){
    const sr = stage.getBoundingClientRect();
    const x = sp ? sp.x - sr.left : sr.width / 2, y = sp ? sp.y - sr.top - 30 : sr.height * .45;
    const el = document.createElement('div');
    el.className = 'pop' + (pts ? '' : ' zero');
    el.style.left = clamp(x, 40, sr.width - 40) + 'px'; el.style.top = clamp(y, 60, sr.height - 10) + 'px';
    el.textContent = pts ? '+' + fmt(pts) : '0';
    $('#popups').appendChild(el); setTimeout(() => el.remove(), 1400);
  }
  if (r.dist != null) G.minDist = Math.min(G.minDist == null ? Infinity : G.minDist, r.dist);
  if (r.sec != null && r.hit) G.fastest = Math.min(G.fastest == null ? Infinity : G.fastest, r.sec);
  if (G.mode.chrono){
    const g0 = G;
    setTimeout(() => { if (G !== g0) return; if (G.i + 1 >= G.qs.length || performance.now() >= G.gEnd){ renderEnd(); return; } G.i++; showQuestion(); }, r.hit ? 260 : 700);
    return;
  }
  const last = G.i + 1 >= G.qs.length || (G.mode.survival && !r.hit);
  const brk = pts ? `précision ${Math.round(r.P * 100)} % · vitesse ${Math.round(F * 100)} %${B > 1 ? ' · série +' + Math.round((B - 1) * 100) + ' %' : ''} · ${fmt1(r.sec)} s` : r.timeout ? 'aucun point' : 'aucun point · la série repart de zéro';
  $('#dock').innerHTML = `<div class="res glass ${cls}">
    <div class="res-main"><p class="res-title">${esc(r.title)}</p><p class="res-detail">${r.detail}</p><p class="res-break">${brk}</p></div>
    <div class="res-pts">+${fmt(pts)}</div>
    <button class="btn primary${r.hit ? ' auto' : ''}" data-act="next" id="nextBtn" style="--auto:${G.mode.explore ? 1800 : 900}ms">${last ? 'Voir mon rang' : 'Suivante'} <kbd>↵</kbd></button></div>`;
  setTimeout(() => { const a = document.activeElement; const b = $('#nextBtn'); if (b && !(a && a.closest && a.closest('#chat'))) b.focus({preventScroll:true}); }, 50);
  duelPush(false);
  if (r.hit){ const g0 = G, i0 = G.i; setTimeout(() => { if (G === g0 && G.answered && G.i === i0) nextQuestion(); }, G.mode.explore ? 1800 : 900); }
}
function nextQuestion(){
  if (!G || !G.answered) return;
  if (G.mode.survival && G.log.length && G.log[G.log.length - 1].cls !== 'hit'){ renderEnd(); return; }
  G.i++;
  if (G.i >= G.qs.length) renderEnd();
  else showQuestion();
}
function countTo(el, from, to, dur){
  if (!el) return;
  if (REDUCED){ el.textContent = fmt(to); return; }
  const t0 = performance.now();
  const step = now => { const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = fmt(from + (to - from) * e); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}

/* =====================================================================
   Fin de partie
   ===================================================================== */
async function renderEnd(){
  const g = G; G = null; cancelAnimationFrame(g.raf); document.body.classList.remove('ingame');
  if (EXP){ EXP.destroy(); EXP = null; }
  if (g.map && g.map.destroy) g.map.destroy();
  VIEW = 'end';
  const d = DIFF[g.dk];
  const total = Math.round(g.raw * d.mult);
  const ri = rankIdx(total), r = RANKS[ri], nx = RANKS[ri + 1];
  const rf = rankFull(total);
  const topBefore = myTopRank();
  const dailyRanked = !!g.daily && g.daily === dayKey() && !dailyMine();
  if (g.daily && dailyRanked) store.set(LS.daily, {d:g.daily, score:total});
  const prevBest = g.daily ? null : myBest()[g.mode.id];
  const prevRank = prevBest ? rankIdx(prevBest.score) : -1;
  const record = !g.daily && (!prevBest || total > prevBest.score);
  const promo = prevBest && ri > prevRank;
  const capped = nx && ri >= rankByName(d.max);
  const pct = nx && !capped ? clamp((total - r.min) / (nx.min - r.min), 0, 1) * 100 : 100;
  const timed = g.log.filter(l => !l.timeout && l.cls !== 'miss');
  const avg = timed.length ? timed.reduce((a, b) => a + b.sec, 0) / timed.length : 0;
  const prof = getProfile();
  const PR = recordProgress(g, total, ri);
  if (g.duel && FS() && DB.uid){ const prof0 = getProfile() || {pseudo:'?', color:'#fff'}; FS().doc('rooms/' + g.duel).update({['players.' + DB.uid]:{p:prof0.pseudo, c:prof0.color, s:total, i:g.log.length, done:true, t:Date.now()}}).catch(() => {}); }
  const lvUp = PR.after.L > PR.before.L;
  app.innerHTML = `<section class="end" style="--rc:${r.c}">
    <div class="end-hero glass" style="--rc:${r.c}">
      <div class="end-emblem"><div class="rays"></div><div class="shock"></div>${emblem(ri, rf.div)}</div>
      <div class="end-info">
        <p class="end-mode">${g.daily ? `Défi du jour n°${dailyInfo().n} · ` : ''}<span class="tref">${refOf(g.mode.id)}</span> ${esc(g.mode.name)} · ${d.label}${g.mode.survival ? ` · ${g.hits} question${g.hits > 1 ? 's' : ''} tenue${g.hits > 1 ? 's' : ''}` : g.mode.chrono ? ` · ${g.hits} drapeau${g.hits > 1 ? 'x' : ''} en 60 s` : ''}</p>
        <span class="stamp">Rang obtenu</span>
        <h1 class="end-rank">${rf.name}</h1>
        ${ri >= 5 && ri > topBefore ? `<div class="unlock">Titre débloqué ${titleHTML(ri)}</div>` : ri >= 5 ? `<div class="unlock">${titleHTML(ri)}</div>` : ''}
        <div class="end-score"><b id="final">0</b><span>points</span></div>
        <div class="pills">${g.daily ? (dailyRanked ? '<span class="pill">Score du jour enregistré</span>' : '<span class="pill ghost">Essai d’entraînement · seul ton premier essai du jour compte</span>') : ''}${record && prof ? '<span class="pill">Nouveau record</span>' : ''}${promo ? '<span class="pill promo">Promotion</span>' : ''}</div>
        <div class="next">
          <div class="next-l"><span>${!nx ? '<b>Rang suprême atteint</b>' : capped ? `<b>Rang maximum du niveau ${d.label}</b>` : `Prochain rang : <b>${nx.n}</b>`}</span><span>${nx && !capped ? fmt(nx.min - total) + ' pts à gagner' : ''}</span></div>
          <div class="bar"><i id="bar"></i></div>
          ${capped ? `<p class="muted small" style="margin:8px 0 0">Passe au niveau supérieur pour viser ${esc(nx.n)} et au-delà.</p>` : ''}
        </div>
      </div>
    </div>
    <div class="xp-strip${lvUp ? ' up' : ''}">
      <div class="xp-lvl"><span class="lvl-big" id="lvlNum">${PR.before.L}</span><span class="lvl-name">${levelName(PR.after.L)}</span></div>
      <div class="xp-main">
        <div class="xp-row"><b>+${fmt(PR.gain)} XP</b><span class="muted">${lvUp ? `Niveau ${PR.after.L} atteint !` : PR.after.max ? 'Niveau maximum' : `${fmt(PR.after.need - PR.after.into)} XP avant le niveau ${PR.after.L + 1}`}</span></div>
        <div class="xp-bar"><i id="xpBar" style="width:${(PR.before.into / PR.before.need * 100).toFixed(1)}%"></i></div>
      </div>
      <button class="btn" data-act="carnet">Mon carnet</button>
    </div>
    ${g.duel ? `<div class="glass panel duel-end" id="duelEnd">${duelEndHTML()}</div>` : ''}
    ${g.stamps ? `<button class="stamp-chip" data-act="passport"><span>+${g.stamps}</span> tampon${g.stamps > 1 ? 's' : ''} dans ton passeport</button>` : ''}
    ${PR.fresh.length ? `<div class="ach-unlock">${PR.fresh.map((a, i) => `<div class="ach-card" style="--i:${i}"><span class="ach-ic">${ACH_ICON(a.id)}</span><span><small>Succès débloqué · +120 XP</small><b>${esc(a.n)}</b><em>${esc(a.d)}</em></span></div>`).join('')}</div>` : ''}
    <div class="end-grid">
      <div class="glass panel">
        <h3>Ta partie</h3>
        <div class="stats">
          <div class="stat"><small>Bonnes réponses</small><b>${g.hits} / ${g.log.length}</b></div>
          <div class="stat"><small>Meilleure série</small><b>×${g.maxStreak}</b></div>
          <div class="stat"><small>Temps moyen</small><b>${avg ? fmt1(avg) + ' s' : '–'}</b></div>
          <div class="stat"><small>Score brut × niveau</small><b>${fmt(g.raw)} × ${String(d.mult).replace('.', ',')}</b></div>
        </div>
      </div>
      <div class="glass panel" id="savebox"></div>
    </div>
    <div class="glass panel">
      <h3>Question par question</h3>
      <table class="recap"><tbody>${g.log.map((l, i) => `<tr>
        <td class="num muted">${i + 1}</td><td><span class="mark ${l.cls}">${l.cls === 'hit' ? '✓' : l.cls === 'part' ? '~' : '✕'}</span></td>
        <td>${esc(l.name)}</td><td class="det">${esc(l.short)} · ${fmt1(l.sec)} s</td><td class="num">+${fmt(l.pts)}</td></tr>`).join('')}</tbody></table>
    </div>
    <div class="glass panel share-box">
      <div><h3>Défie tes amis</h3><p class="muted small" style="margin:0">${g.daily ? 'Mêmes questions pour tout le monde aujourd’hui : envoie ton score et vois qui fait mieux.' : 'Envoie ton score : ils tombent directement sur ce mode.'}</p></div>
      <pre class="share-prev" id="sharePrev"></pre>
      <button class="btn primary big" data-act="share">Partager mon score</button>
    </div>
    ${adSlotHTML('end')}
    <div class="actions">
      <button class="btn primary big" ${g.daily ? 'data-act="daily"' : `data-act="mode" data-id="${g.mode.id}"`}>Rejouer</button>
      <button class="btn big" data-act="play">Autre mode</button>
      <button class="btn big" data-act="board" data-tab="${g.mode.id}">Classement</button>
      ${!g.mode.survival && !g.mode.chrono ? `<button class="btn big" data-act="duel-new" data-id="${g.mode.id}">Défier des amis</button>` : ''}
    </div>
  </section>`;
  window.scrollTo({top:0});
  countTo($('#final'), 0, total, 1500);
  fillAds();
  setTimeout(() => {
    const xb = $('#xpBar'); if (!xb) return;
    if (lvUp){ xb.style.width = '100%'; setTimeout(() => { xb.style.transition = 'none'; xb.style.width = '0%'; void xb.offsetWidth; xb.style.transition = ''; xb.style.width = (PR.after.into / PR.after.need * 100).toFixed(1) + '%'; const n = $('#lvlNum'); if (n){ n.textContent = PR.after.L; n.classList.add('pop'); } sfx('rank'); }, 900); }
    else xb.style.width = (PR.after.into / PR.after.need * 100).toFixed(1) + '%';
    if (PR.fresh.length) setTimeout(() => sfx('combo'), lvUp ? 1500 : 500);
  }, 900);
  SHARE = {
    text: `Latitudo${g.daily ? ` · Défi du jour n°${dailyInfo().n}` : ''} · ${g.mode.name}\n${g.log.map(l => l.cls === 'hit' ? '🟩' : l.cls === 'part' ? '🟨' : '🟥').join('')}\n${fmt(total)} pts · ${rf.name}${g.daily ? '' : ' · ' + d.label}\nTu fais mieux ?`,
    url: g.daily ? SITE_URL + '?defi' : SITE_URL + '?mode=' + g.mode.id
  };
  $('#sharePrev').textContent = SHARE.text + '\n' + SHARE.url;
  pushPresence({m:g.mode.id, d:g.dk, sc:total, r:ri});
  requestAnimationFrame(() => requestAnimationFrame(() => { const b = $('#bar'); if (b) b.style.width = pct + '%'; }));
  if (promo || (record && ri >= 4) || ri === 7){ setTimeout(() => { sfx('rank'); confetti(r.c); }, 700); }
  else if (ri >= 2) setTimeout(() => sfx('good'), 700);

  const res = {mode:g.mode.id, diff:g.dk, score:total, at:Date.now(), daily:g.daily || null};
  if (g.daily && !dailyRanked){ const box = $('#savebox'); box.innerHTML = `<h3>Défi du jour</h3><p class="muted">Ton score classé aujourd’hui : <b>${fmt((dailyMine() || {}).score || 0)} pts</b>. Les essais suivants servent d’entraînement.</p><button class="btn" data-act="board" data-tab="defi">Classement du jour</button>`; return; }
  const box = $('#savebox');
  const showSaved = async () => {
    box.innerHTML = '<h3>Classement</h3><p class="muted">Inscription du score…</p>';
    const out = await saveResult(res);
    const rows = boardRows(g.daily ? 'defi' : g.mode.id);
    let pos = rows.findIndex(x => x.me) + 1;
    if (!pos) pos = rows.filter(x => x.score > total).length + 1;
    box.innerHTML = `<h3>Classement · ${g.daily ? 'Défi du jour' : esc(g.mode.short)}</h3>
      <div class="saved">${pos ? `<span class="big">n°${pos}</span>` : ''}<div><b>${nameHTML(getProfile().pseudo, DB.uid || getProfile().id)}</b> est inscrit${record ? ' avec un nouveau record' : ''}.<br>
      <span class="muted small">${out.shared ? 'Classement partagé avec les autres joueurs.' : 'Classement enregistré sur cet appareil.'}${!record && prevBest ? ' Record actuel : ' + fmt(prevBest.score) + ' pts.' : ''}</span></div></div>`;
    renderProfChip();
  };
  if (prof) showSaved();
  else {
    box.innerHTML = `<h3>Inscris ton score</h3>
      <form id="inlineReg"><div class="field"><label for="ip">Pseudo</label><input id="ip" maxlength="16" placeholder="3 à 16 caractères"></div>
      <div class="field"><label>Couleur</label><div class="swatches">${COLORS.map((c, i) => `<button type="button" class="sw" style="--av:${c}" data-c="${c}" aria-label="Couleur ${c}" aria-pressed="${i === 0}"></button>`).join('')}</div></div>
      <p class="err" id="ierr"></p><button class="btn primary" type="submit">M’inscrire au classement</button></form>`;
    let color = COLORS[0];
    box.addEventListener('click', e => { const sw = e.target.closest('.sw'); if (sw){ color = sw.dataset.c; box.querySelectorAll('.sw').forEach(x => x.setAttribute('aria-pressed', String(x === sw))); } });
    $('#inlineReg').addEventListener('submit', async e => {
      e.preventDefault();
      const v = $('#ip').value.trim();
      const ierr = pseudoFormatError(v) || pseudoError(v); if (ierr){ $('#ierr').textContent = ierr; return; }
      if (FS() && DB.uid){ const r = await claimName(v); if (r !== 'ok'){ $('#ierr').textContent = r === 'taken' ? `« ${v} » est déjà pris. Choisis un autre pseudo.` : 'Connexion impossible : réessaie dans un instant.'; return; } }
      store.set(LS.profile, {id:'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), pseudo:v.slice(0, 16), color});
      showSaved();
      pushPresence({m:g.mode.id, d:g.dk, sc:total, r:ri});
    });
  }
}

function confetti(main){
  if (REDUCED) return;
  const c = document.createElement('canvas'); c.className = 'confetti'; document.body.appendChild(c);
  const ctx = c.getContext('2d'), dpr = Math.min(2, devicePixelRatio || 1);
  c.width = innerWidth * dpr; c.height = innerHeight * dpr;
  const cols = [main, '#ff5b3a', '#f6c453', '#e9ddc3', '#2fd08a', '#7fd8ff'];
  const P = Array.from({length:160}, () => ({x:c.width * (.2 + Math.random() * .6), y:c.height * .35, vx:(Math.random() - .5) * 22 * dpr, vy:(-Math.random() * 18 - 6) * dpr, s:(4 + Math.random() * 6) * dpr, r:Math.random() * 6, vr:(Math.random() - .5) * .3, c:cols[Math.floor(Math.random() * cols.length)]}));
  const t0 = performance.now();
  const step = now => {
    const t = now - t0; ctx.clearRect(0, 0, c.width, c.height);
    P.forEach(p => { p.vy += .5 * dpr; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.r += p.vr; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; ctx.globalAlpha = Math.max(0, 1 - t / 3200); ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); ctx.restore(); });
    if (t < 3200) requestAnimationFrame(step); else c.remove();
  };
  requestAnimationFrame(step);
}

/* =====================================================================
   Classement
   ===================================================================== */
let BOARD_TAB = 'general';
function boardSource(){
  if (DB.status === 'live') return {players:DB.players, me:DB.uid, shared:true};
  const p = getProfile();
  return {players:localPlayers(), me:p ? p.id : null, shared:false};
}
function boardRows(tab){
  const {players, me} = boardSource();
  const rows = [];
  players.forEach((p, id) => {
    if (tab === 'defi'){
      const dd = p.daily; if (!dd || dd.d !== dayKey()) return;
      rows.push({id, me:id === me, pseudo:p.pseudo, color:p.color, score:dd.score, ri:rankIdx(dd.score), sub:dailyInfo().mode.short, at:dd.at});
    } else if (tab === 'general'){
      const bs = Object.values(p.best); if (!bs.length) return;
      rows.push({id, me:id === me, pseudo:p.pseudo, color:p.color, score:bs.reduce((a, b) => a + b.score, 0), ri:Math.max(...bs.map(b => rankIdx(b.score))), sub:bs.length + ' mode' + (bs.length > 1 ? 's' : ''), at:Math.max(...bs.map(b => b.at))});
    } else {
      const b = p.best[tab]; if (!b) return;
      rows.push({id, me:id === me, pseudo:p.pseudo, color:p.color, score:b.score, ri:rankIdx(b.score), sub:DIFF[b.diff].label, at:b.at});
    }
  });
  rows.sort((a, b) => b.score - a.score || a.at - b.at);
  return rows;
}
/* Palmarès : rang final de chaque joueur dans les saisons terminées */
function hallOfFame(players){
  const bySeason = {};
  players.forEach((p, id) => { for (const [k, v] of Object.entries(p.titles || {})) if (+k < SEASON_NUM) (bySeason[k] = bySeason[k] || []).push({id, p, v}); });
  const seasons = Object.keys(bySeason).map(Number).sort((a, b) => b - a);
  if (!seasons.length) return '';
  return `<div class="section"><div class="sec-head"><h2>Palmarès</h2><p>Le meilleur rang atteint par chaque joueur, saison par saison.</p></div>
    ${seasons.map(n => `<div class="glass panel hof"><h3>Saison ${n}</h3><div class="hof-list">${bySeason[n].sort((a, b) => b.v - a.v).slice(0, 12).map(({id, p, v}) =>
      `<div class="hof-item" style="--rc:${RANKS[v].c}">${emblem(v)}<div class="namecol"><b>${nameHTML(p.pseudo, id)}</b>${v >= 5 ? `<span class="titles">${titleHTML(v, n)}</span>` : `<span class="muted small">${RANKS[v].n}</span>`}</div></div>`).join('')}</div></div>`).join('')}</div>`;
}
const LAST_SCORES = new Map();
function renderBoard(tab, scroll = true, live = false){
  VIEW = 'board'; stopGame(); if (GLOBE) GLOBE.stop();
  BOARD_TAB = tab || 'general';
  const src = boardSource();
  const rows = boardRows(BOARD_TAB);
  const status = src.shared ? '<span class="src live"><i></i>Classement partagé en direct</span>'
    : DB.status === 'loading' ? '<span class="src"><i></i>Connexion au classement partagé…</span>'
    : DB.status === 'slow' ? '<span class="src"><i></i>Classement partagé injoignable pour l’instant · scores de cet appareil</span>'
    : '<span class="src"><i></i>Scores enregistrés sur cet appareil</span>';
  const tabs = [{id:'defi', short:'Défi du jour'}, {id:'general', short:'Général'}, ...MODES];
  const date = t => t ? new Date(t).toLocaleDateString('fr-FR', {day:'numeric', month:'short'}) : '';
  const who = r => { const br = bestRankFor(r.id); const pl = src.players && src.players.get ? src.players.get(r.id) : null; return `<span class="who">${avatarHTML(r.pseudo, r.color, br)}<span class="namecol"><span>${nameHTML(r.pseudo, r.id)}${pl && pl.xp ? levelBadge(pl.xp, true) : ''}${src.shared ? `<i class="on-dot" data-online="${esc(r.id)}" title="En ligne" hidden></i>` : ''}${r.me ? ' <span class="chip" style="margin-left:4px">toi</span>' : ''}</span><span class="titles">${allTitlesHTML(r.id, br)}</span></span></span>`; };
  const flashOf = r => { const k = BOARD_TAB + '|' + r.id, old = LAST_SCORES.get(k); return live && (old === undefined || r.score > old); };
  const flashed = new Set(rows.filter(flashOf).map(r => r.id));
  rows.forEach(r => LAST_SCORES.set(BOARD_TAB + '|' + r.id, r.score));
  const pod = (r, i) => { if (!r) return '<div></div>'; const rf = BOARD_TAB === 'general' ? {i:r.ri, div:0, name:RANKS[r.ri].n} : rankFull(r.score); const br = bestRankFor(r.id);
    return `<div class="pod p${i + 1}" style="--rc:${RANKS[r.ri].c}"><span class="place">${i + 1}${i ? 'e' : 'er'}</span>${emblem(rf.i, rf.div)}<b>${nameHTML(r.pseudo, r.id)}</b><span class="titles">${allTitlesHTML(r.id, br)}</span><span class="sc">${fmt(r.score)} pts</span><span class="muted small">${rf.name} · ${esc(r.sub)}</span></div>`; };
  app.innerHTML = `<section class="board">
    <div class="sec-head"><h2>Classement · ${SEASON}</h2>${status}</div>
    <p class="season-line"><span class="season-pill">${SEASON}</span> Fin le ${seasonEndLabel()} (${seasonLeft()}). À la fin de la saison, le classement repart de zéro et les titres Master, Grand Master et Légende restent comme trophées.</p>
    <div class="glass online" id="onlinePanel"></div>
    <div class="tabs" role="group" aria-label="Mode">${tabs.filter(t => !t.group).map(t => `<button class="tab" data-act="tab" data-tab="${t.id}" aria-pressed="${t.id === BOARD_TAB}">${esc(t.short)}</button>`).join('')}</div>
    <div class="tabgroups">${ZONES.map(z => `<div class="tabgroup"><span class="tg-label"><span class="ref">${z.n}</span>${z.name}</span><div class="tabs">${MODES.filter(m => PLACE[m.id] && PLACE[m.id][0] === z.id).sort((a, b) => refOf(a.id).localeCompare(refOf(b.id))).map(t => `<button class="tab" data-act="tab" data-tab="${t.id}" aria-pressed="${t.id === BOARD_TAB}"><span class="tref">${refOf(t.id)}</span>${esc(t.short)}</button>`).join('')}</div></div>`).join('')}</div>
    ${rows.length ? `
      <div class="podium">${pod(rows[1], 1)}${pod(rows[0], 0)}${pod(rows[2], 2)}</div>
      <div class="glass tablewrap"><table class="lb"><thead><tr><th>#</th><th>Joueur</th><th>Rang</th><th class="num">Score</th><th>${BOARD_TAB === 'general' ? 'Modes joués' : 'Niveau'}</th><th>Date</th></tr></thead>
      <tbody>${rows.map((r, i) => `<tr class="${r.me ? 'me' : ''} ${flashed.has(r.id) ? 'flash' : ''}"><td class="num">${i + 1}</td><td>${who(r)}</td><td>${(() => { const rf = BOARD_TAB === 'general' ? {i:r.ri, div:0, name:RANKS[r.ri].n} : rankFull(r.score); return `<span class="rk">${emblem(rf.i, rf.div)}${rf.name}</span>`; })()}</td><td class="num">${fmt(r.score)}</td><td>${esc(r.sub)}</td><td class="muted">${date(r.at)}</td></tr>`).join('')}</tbody></table></div>
      ${BOARD_TAB === 'general' ? '<p class="muted small">Le score général additionne ton meilleur score de chaque mode.</p>' : BOARD_TAB === 'defi' ? `<p class="muted small">Défi n°${dailyInfo().n} · ${esc(dailyInfo().mode.name)} · niveau Moyen. Nouveau défi dans ${untilMidnight()}.</p>` : ''}`
    : BOARD_TAB === 'defi' ? `<div class="glass empty">Personne n’a encore relevé le défi n°${dailyInfo().n} (${esc(dailyInfo().mode.name)}).<br><br><button class="btn primary" data-act="daily">Être le premier</button></div>`
    : `<div class="glass empty">${SEASON_NUM > 1 ? `La ${SEASON} vient de commencer : personne n’est encore classé.` : 'Personne n’est encore classé ici.'}<br><br><button class="btn primary" data-act="${BOARD_TAB === 'general' ? 'play' : 'mode'}" data-id="${BOARD_TAB}">Jouer pour ouvrir le classement</button></div>`}
    ${adSlotHTML('board')}
    ${hallOfFame(src.players)}
  </section>`;
  fillAds();
  if (scroll) window.scrollTo({top:0});
  renderLive();
  if (!live) pushPresence();
}

/* =====================================================================
   Navigation et clavier
   ===================================================================== */
document.addEventListener('click', e => {
  const z = e.target.closest('[data-z]');
  if (z && G && G.map){ const v = z.dataset.z; if (v === 'in') G.map.zoomBy(1.7); else if (v === 'out') G.map.zoomBy(1 / 1.7); else G.map.reset(400); return; }
  const b = e.target.closest('[data-act]');
  if (!b) return;
  const a = b.dataset.act;
  if (a === 'home') renderHome();
  else if (a === 'play'){ if (VIEW !== 'home') renderHome(); setTimeout(() => { const el = $('#modes'); if (el) el.scrollIntoView({behavior:REDUCED ? 'auto' : 'smooth', block:'start'}); }, 30); }
  else if (a === 'board') renderBoard(b.dataset.tab || BOARD_TAB);
  else if (a === 'tab') renderBoard(b.dataset.tab, false);
  else if (a === 'diff'){ DIFFK = b.dataset.v; store.set(LS.diff, DIFFK); document.querySelectorAll('.diff').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.v === DIFFK))); }
  else if (a === 'mode') startGame(b.dataset.id);
  else if (a === 'daily') startGame(dailyInfo().mode.id, true);
  else if (a === 'carnet') renderCarnet();
  else if (a === 'passport') renderPassport();
  else if (a === 'duel-new') openDuelCreate(b.dataset.id || '');
  else if (a === 'duel-play'){ const r = DUEL.room; if (r) { closeModals(); startGame(r.mode, false, {duel:{code:DUEL.code, seed:r.seed, dk:r.dk}}); } }
  else if (a === 'duel-copy'){ const u = SITE_URL + '?duel=' + DUEL.code; if (navigator.share) navigator.share({title:'Duel Latitudo', text:'Je te défie sur Latitudo !', url:u}).catch(() => {}); else navigator.clipboard.writeText(u).then(() => toast('<b>Lien copié</b>')).catch(() => {}); }
  else if (a === 'zone'){
    ATLAS_ZONE = b.dataset.v; store.set('ga2-zone', ATLAS_ZONE);
    document.querySelectorAll('.zone-tab').forEach(t => t.setAttribute('aria-selected', String(t.dataset.v === ATLAS_ZONE)));
    const zp = $('#zonePanel'); if (zp){ zp.innerHTML = zonePanelHTML(ATLAS_ZONE); updateHomeBest(); if (geoReady()) renderMinis(); }
  }
  else if (a === 'admin') renderAdmin();
  else if (a === 'adm-tab'){ ADM.tab = b.dataset.v; ADM.confirm = null; renderAdmin(); }
  else if (a === 'adm'){
    if (ADM.busy) return;
    const k = b.dataset.k;
    if (ADM.confirm !== k){ ADM.confirm = k; renderAdmin(); return; }
    const [kind, uid, ...rest] = k.split(':'); const extra = rest.join(':');
    admAction(kind, uid, kind === 'msg' ? +extra : extra);
  }
  else if (a === 'adm-ann') admAction('announce', '', ($('#admAnn') || {}).value || '');
  else if (a === 'adm-ann-off') admAction('announce', '', '');
  else if (a === 'ann-close'){ store.set('ga2-ann-seen', CONFIG.announce || ''); renderAnnounce(); }
  else if (a === 'choice') chooseFlag(b.dataset.k);
  else if (a === 'guess'){ if (G && G.guess && !G.answered) onPick(G.guess.ll, null, G.guess.sp); }
  else if (a === 'step'){ if (G && !G.answered && EXP) EXP.step(b.dataset.dir); }
  else if (a === 'look'){ if (G && !G.answered && EXP) EXP.home(); }
  else if (a === 'share') doShare();
  else if (a === 'install') doInstall();
  else if (a === 'install-guide'){ e && e.preventDefault && e.preventDefault(); openInstallGuide(); }
  else if (a === 'next') nextQuestion();
  else if (a === 'skip') skipTyped();
  else if (a === 'profile') openProfile(() => renderChatFoot());
  else if (a === 'chat') toggleChat();
  else if (a === 'consent'){ e.preventDefault(); try { (window.googlefc = window.googlefc || {}).callbackQueue = window.googlefc.callbackQueue || []; window.googlefc.callbackQueue.push(() => window.googlefc.showRevocationMessage()); } catch(err){} }
  else if (a === 'sound'){ SOUND = !SOUND; store.set(LS.sound, SOUND); renderSoundBtn(); if (SOUND) sfx('good'); }
});
document.addEventListener('keydown', e => {
  if (e.target && e.target.closest && e.target.closest('#chat')){ if (e.key === 'Escape') toggleChat(false); return; }
  if (!G || $('.modal')) return;
  if (e.key === 'Enter' && G.answered){ e.preventDefault(); nextQuestion(); }
  else if (!G.answered && G.mode.type === 'choice' && /^[1-4]$/.test(e.key) && !(e.target && e.target.closest && e.target.closest('input,textarea'))){ const b = document.querySelectorAll('.choice')[+e.key - 1]; if (b) chooseFlag(b.dataset.k); }
  else if (e.key === 'Enter' && G.mode.explore && G.guess && !(e.target && e.target.closest && e.target.closest('#chat'))){ e.preventDefault(); onPick(G.guess.ll, null, G.guess.sp); }
  else if (e.key === 'Escape' && !G.answered) skipTyped();
  else if (G.mode.explore && !G.answered && EXP && !(e.target && e.target.closest && e.target.closest('input,textarea,select'))){ if (EXP.key(e.key.length === 1 ? e.key.toLowerCase() : e.key)) e.preventDefault(); }
});

(function sky(){
  const c = $('#sky'); if (!c) return;
  const ctx = c.getContext('2d');
  let stars = [], w = 0, h = 0;
  const build = () => {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    w = c.width = innerWidth * dpr; h = c.height = innerHeight * dpr;
    stars = Array.from({length:Math.round(innerWidth * innerHeight / 5200)}, () => ({x:Math.random() * w, y:Math.random() * h, r:(Math.random() * 1.1 + .25) * dpr, a:Math.random() * .7 + .15, p:Math.random() * 6.28, s:Math.random() * .0015 + .0004}));
  };
  const draw = now => {
    ctx.clearRect(0, 0, w, h);
    for (const st of stars){
      const tw = REDUCED ? 1 : .65 + .35 * Math.sin(st.p + now * st.s);
      ctx.globalAlpha = st.a * tw; ctx.fillStyle = '#dceaff';
      ctx.beginPath(); ctx.arc(st.x, st.y, st.r, 0, 6.283); ctx.fill();
    }
    if (!REDUCED) setTimeout(() => requestAnimationFrame(draw), 60);
  };
  build(); addEventListener('resize', () => { build(); if (REDUCED) draw(0); });
  requestAnimationFrame(draw);
})();
renderSoundBtn();
{ const ls = document.getElementById('langSlot'); if (ls) ls.innerHTML = langPickerHTML('lp-top'); }
/* Visiteur dont le navigateur est dans une autre langue : on propose sa version, sans forcer */
(function(){
  let stored = null; try { stored = localStorage.getItem('lat-lang'); } catch(e){}
  if (LANG !== 'fr' || stored || window.LAT_PAGE_LANG) return;
  const nl = (navigator.languages || [navigator.language || '']).map(x => String(x).slice(0, 2).toLowerCase()).find(x => x !== 'fr' && LANGS[x]);
  if (!nl || (navigator.languages || []).map(x => String(x).slice(0, 2).toLowerCase())[0] === 'fr') return;
  const Q = {en:'Play in English?', es:'¿Jugar en español?', de:'Auf Deutsch spielen?', it:'Giocare in italiano?', pt:'Jogar em português?', nl:'In het Nederlands spelen?', pl:'Grać po polsku?', tr:'Türkçe oynamak ister misin?', ru:'Играть на русском?', ar:'هل تريد اللعب بالعربية؟', ja:'日本語でプレイしますか？', zh:'用中文玩？'};
  setTimeout(() => { const t = document.createElement('div'); t.className = 'toast glass lang-toast'; t.setAttribute('role', 'status');
    t.innerHTML = `<span>🌐 ${esc(Q[nl])}</span> <button class="btn" data-go-lang="${nl}">${esc(LANGS[nl])}</button> <button class="btn icon" data-x aria-label="×">✕</button>`;
    document.body.appendChild(t);
    t.addEventListener('click', e => { if (e.target.closest('[data-go-lang]')) setLang(nl); else if (e.target.closest('[data-x]')) { try { localStorage.setItem('lat-lang', 'fr'); } catch(_){} t.remove(); } });
  }, 1500);
})();
renderProfChip();
renderHome();
initDB();
initRoom();
/* ---------- Pages (adresses) ----------
   Chaque écran a sa propre adresse : actualiser la page ou utiliser « Précédent » ramène au bon endroit.
   ?categorie=france|europe|monde|special · ?jeu=<mode> · ?defi · ?classement=<onglet> · ?progression · ?passeport */
const ZONE_SLUG = {fr:'france', eu:'europe', monde:'monde', hs:'special'}, SLUG_ZONE = {france:'fr', europe:'eu', monde:'monde', special:'hs'};
let ROUTING = false;
function routeURL(params){
  const u = new URLSearchParams();
  for (const k in params) if (params[k] !== undefined && params[k] !== null) u.set(k, params[k]);
  const qs = u.toString().replace(/=(?=&|$)/g, '');
  return location.pathname + (qs ? '?' + qs : '');
}
function pushRoute(params, replace){
  if (ROUTING || !history.pushState) return;
  const url = routeURL(params);
  if (url === location.pathname + location.search) return;
  try { history[replace ? 'replaceState' : 'pushState']({lat:1}, '', url); } catch(e){}
}
function applyRoute(q){
  const z = q.get('categorie');
  if (q.has('defi')) return startGame(dailyInfo().mode.id, true);
  const m = q.get('jeu') || q.get('mode');
  if (m && modeById(m)) return startGame(m);
  if (q.has('classement') || q.get('vue') === 'classement') return renderBoard(q.get('classement') || q.get('onglet') || 'general');
  if (q.has('progression')) return renderCarnet();
  if (q.has('passeport')) return renderPassport();
  if (z && SLUG_ZONE[z]){ ATLAS_ZONE = SLUG_ZONE[z]; store.set('ga2-zone', ATLAS_ZONE); renderHome(); setTimeout(() => { const el = $('#modes'); if (el) el.scrollIntoView({block:'start'}); }, 60); return; }
  renderHome();
}
{ // chaque vue annonce son adresse
  const _home = renderHome, _game = startGame, _board = renderBoard, _carnet = renderCarnet, _pass = renderPassport;
  renderHome = function(){ const was = VIEW; const r = _home.apply(this, arguments); if (was !== 'home') pushRoute({}); return r; };
  startGame = function(id, daily, opt){ if (!(opt && opt.duel)) pushRoute(daily ? {defi:''} : {jeu:id}); return _game.apply(this, arguments); };
  renderBoard = function(tab, scroll, live){ if (!live) pushRoute({classement: tab || 'general'}, VIEW === 'board'); return _board.apply(this, arguments); };
  renderCarnet = function(){ pushRoute({progression:''}); return _carnet.apply(this, arguments); };
  renderPassport = function(){ pushRoute({passeport:''}); return _pass.apply(this, arguments); };
}
document.addEventListener('click', e => { const b = e.target.closest('[data-act="zone"]'); if (b && ZONE_SLUG[b.dataset.v]) pushRoute({categorie: ZONE_SLUG[b.dataset.v]}, true); }, true);
window.addEventListener('popstate', () => { ROUTING = true; try { closeModals(); } catch(e){} try { applyRoute(new URLSearchParams(location.search)); } finally { ROUTING = false; } });
(() => {
  let q; try { q = new URLSearchParams(location.search); } catch(e){ return; }
  if (q.has('installer')) setTimeout(openInstallGuide, 900);
  if (q.get('duel')){ const dc = q.get('duel'); setTimeout(() => joinDuel(dc), 1200); return; }
  const legacy = q.has('mode') || q.has('vue') || q.has('lang');
  ROUTING = true; try { if ([...q.keys()].some(k => k !== 'installer' && k !== 'lang')) applyRoute(q); } finally { ROUTING = false; }
  // anciennes adresses (?mode=, ?vue=) remplacées par les nouvelles
  if (legacy && history.replaceState){
    const m = q.get('mode');
    const p = q.has('defi') ? {defi:''} : m && modeById(m) ? {jeu:m} : q.get('vue') === 'classement' ? {classement:q.get('onglet') || 'general'} : {};
    history.replaceState({lat:1}, '', routeURL(p));
  } else if (q.has('installer') && history.replaceState) history.replaceState({lat:1}, '', location.pathname);
})();
