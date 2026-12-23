// ── Personne ne doit pouvoir bloquer la table ──────────────────────────
// Trois choses dépendent d'un seul téléphone : le tour en phase 1, les cartes
// de la pyramide (hôte) et la fin de la phase mémoire.
//  · Joueur PARTI (supprimé de la partie) : le relais est automatique.
//  · Joueur MUET (téléphone coupé depuis 20 s) : un bouton apparaît chez les
//    autres. Rien n'est forcé sans qu'un humain appuie : il est peut-être juste
//    en train de chercher à boire.
import { db } from '/js/firebase-config.js';
import { ref, update, runTransaction } from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js';

const t = (k, v) => (window.t ? window.t(k, v) : k);
const MUTE_AFTER = 20000;

export function createStallGuard({ gameId, playerId }) {
  let game = null;
  const offlineSince = {};
  const gameRef = ref(db, `games/${gameId}`);

  const bar = document.createElement('div');
  bar.id = 'stall-bar';
  bar.hidden = true;
  bar.innerHTML = '<span></span><button type="button" class="btn btn-primary btn-sm"></button>';
  document.body.appendChild(bar);
  const label = bar.querySelector('span'), button = bar.querySelector('button');

  const players = () => game?.players || {};
  const muted = (id) => offlineSince[id] && Date.now() - offlineSince[id] >= MUTE_AFTER;
  // Celui qui agit quand le relais est automatique : un seul, toujours le même.
  const firstPresent = () => {
    const ids = Object.keys(players()).sort();
    return ids.find((id) => players()[id].online !== false) || ids[0];
  };

  // Transaction : si deux téléphones agissent en même temps, un seul gagne.
  const swap = (field, from, to) => runTransaction(ref(db, `games/${gameId}/${field}`),
    (cur) => (cur === null || cur === from ? to : undefined), { applyLocally: false });

  function takeHost() { return swap('hostId', game.hostId, playerId); }

  async function skipTurn() {
    const from = game.currentTurn;
    const ids = [...new Set([...Object.keys(players()), from])].sort();
    const start = ids.indexOf(from);
    const left = (id) => id !== from && players()[id] && (players()[id].cards || []).some((c) => !c.revealed);
    const order = ids.map((_, i) => ids[(start + 1 + i) % ids.length]).filter(left);
    const next = order.find((id) => players()[id].online !== false) || order[0];
    if (next) await swap('currentTurn', from, next);
    else await update(gameRef, { phase: 'memorize', memorizeStartedAt: Date.now() });
  }

  async function finishMemory(ids) {
    const up = {};
    ids.forEach((id) => { up[`players/${id}/memoryDone`] = true; });
    await update(gameRef, up);
  }

  function show(text, action, run) {
    label.textContent = text;
    button.textContent = action;
    button.onclick = async () => { bar.hidden = true; try { await run(); } catch (e) { console.error(e); } };
    bar.hidden = false;
  }

  function check() {
    bar.hidden = true;
    const phase = game?.phase;
    if (!phase || phase === 'waiting' || phase === 'end' || !players()[playerId]) return;
    for (const [id, p] of Object.entries(players())) {
      if (p.online === false) offlineSince[id] = offlineSince[id] || Date.now();
      else delete offlineSince[id];
    }
    const iAmFirst = firstPresent() === playerId;
    const host = players()[game.hostId];

    if (!host) { if (iAmFirst) takeHost(); return; }
    if (game.hostId !== playerId && muted(game.hostId)) {
      return show(t('stall.host', { name: host.name }), t('stall.takeHost'), takeHost);
    }
    if (phase === 'distribution') {
      const cur = players()[game.currentTurn];
      if (!cur) { if (iAmFirst) skipTurn(); return; }
      if (game.currentTurn !== playerId && muted(game.currentTurn)) {
        return show(t('stall.turn', { name: cur.name }), t('stall.skip'), skipTurn);
      }
    }
    if (phase === 'memoryReveal') {
      const gone = Object.keys(players()).filter((id) => !players()[id].memoryDone && muted(id));
      if (gone.length) {
        show(t('stall.memory', { name: gone.map((id) => players()[id].name).join(', ') }),
          t('stall.finish'), () => finishMemory(gone));
      }
    }
  }

  setInterval(check, 2000);
  return (g) => { game = g; check(); };
}
