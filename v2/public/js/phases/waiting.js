// ── Phase « waiting » / salle d'attente (portée depuis join.html) ─────
import { db, auth } from '/js/firebase-config.js';
import { ref, update, remove, get, set, onDisconnect } from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js';
import {
  showToast, createDeck, createPyramid, createPyramidOrder,
  defaultPyramidRows, maxPyramidRows, MAX_PLAYERS, clearGameSession
} from '/js/game/utils.js';
import { avatarHTML } from '/js/game/avatar.js';
import { leaveGame } from '/js/game/session.js';
import { howtoHTML } from '/js/game/howto.js';

// Raccourci de traduction : window.t est défini par /js/i18n.js, chargé dans
// le <head> de play.html avant ce module.
const t = (k, v) => (window.t ? window.t(k, v) : k);

const VIEW = `
  <div class="screen">
    <header class="app-header">
      <button class="header-btn" id="btn-leave" data-i18n-aria="game.leave" aria-label="Quitter la partie"><i class="fas fa-door-open"></i></button>
      <div class="header-brand"><i class="fas fa-guitar" style="color:var(--red);margin-right:6px;font-size:.9rem"></i>La <span class="brand-accent">Gitanerie</span></div>
      <div style="width:36px"></div>
    </header>
    <div class="page-content">
      <div class="card flex-col gap-8 text-center">
        <p class="text-sm text-muted" data-i18n="lobby.gameCode">Code de la partie</p>
        <div class="game-code-display" id="game-code">----</div>
        <div class="flex gap-8" style="justify-content:center">
          <button id="btn-copy-code" class="btn btn-secondary btn-sm" style="width:auto;gap:6px"><i class="fas fa-copy"></i> <span data-i18n="common.copy">Copier</span></button>
          <button id="btn-share-code" class="btn btn-secondary btn-sm" style="width:auto;gap:6px"><i class="fas fa-share-alt"></i> <span data-i18n="common.share">Partager</span></button>
        </div>
      </div>
      <div class="card flex-col gap-12">
        <div class="flex items-center justify-between">
          <h3 data-i18n="lw.players">Joueurs</h3>
          <span id="player-count" class="badge badge-muted">0</span>
        </div>
        <div id="players-list" class="players-list"><div class="text-muted text-sm text-center" data-i18n="wait.waiting">En attente...</div></div>
      </div>
      <details id="how-card" class="card">
        <summary style="font-weight:700;cursor:pointer"><i class="fas fa-circle-question" style="color:var(--gold)"></i> <span data-i18n="how.title">Comment ça se joue</span></summary>
        <div id="how-body" style="margin-top:12px"></div>
      </details>
      <div id="rules-section" class="hidden">
        <div class="rules-accordion" id="rules-accordion">
          <div class="rules-header" id="rules-toggle"><h3>⚙️ <span data-i18n="rules.title">Règles de la partie</span></h3><i class="fas fa-chevron-down chevron"></i></div>
          <div class="rules-body">
            <div class="rule-row">
              <div class="rule-info"><div class="rule-name" data-i18n="rules.rows">Rangées de la pyramide</div><div class="rule-desc" data-i18n="rules.rowsDesc">Nombre de rangées (haut = Cul Sec)</div></div>
              <div class="stepper"><button class="stepper-btn" id="rows-minus">−</button><span class="stepper-val" id="val-rows">5</span><button class="stepper-btn" id="rows-plus">+</button></div>
            </div>
            <div class="rule-row">
              <div class="rule-info"><div class="rule-name" data-i18n="rules.showPhase1">Cartes visibles (phase 1)</div><div class="rule-desc" data-i18n="rules.showPhase1Desc">Les autres voient la carte révélée pendant 3s</div></div>
              <label class="toggle"><input type="checkbox" id="rule-showPhase1" checked><span class="toggle-slider"></span></label>
            </div>
            <div class="rule-row" id="row-oral-interval" style="display:none">
              <div class="rule-info"><div class="rule-name" data-i18n="rules.cardTime">Temps par carte</div><div class="rule-desc" data-i18n="rules.cardTimeDesc">Délai avant que la pyramide retourne la carte suivante</div></div>
              <div class="segmented" data-seg="oralInterval">
                <button class="seg-btn" data-val="8">8s</button>
                <button class="seg-btn active" data-val="12">12s</button>
                <button class="seg-btn" data-val="20">20s</button>
              </div>
            </div>
            <div class="rule-row" id="row-cardStyle" style="display:none">
              <div class="rule-info"><div class="rule-name" data-i18n="rules.cardStyle">Style des cartes</div><div class="rule-desc" data-i18n="rules.cardStyleDesc">Habillage des cartes pendant la partie</div></div>
              <div class="segmented" data-seg="cardStyle">
                <button class="seg-btn active" data-val="classic" data-i18n="mode.classic">Classique</button>
                <button class="seg-btn" data-val="neon" data-i18n="rules.neon">Néon</button>
                <button class="seg-btn" data-val="gold" data-i18n="rules.gold">Or</button>
              </div>
            </div>
            <div class="rule-row" id="row-showProof">
              <div class="rule-info"><div class="rule-name" data-i18n="rules.showProof">Preuve visible pour tous</div><div class="rule-desc" data-i18n="rules.showProofDesc">Quand quelqu'un prouve au Menteur, tous voient la carte</div></div>
              <label class="toggle"><input type="checkbox" id="rule-showProof" checked><span class="toggle-slider"></span></label>
            </div>
            <div class="rule-row" id="row-mult">
              <div class="rule-info"><div class="rule-name" data-i18n="rules.mult">Multiplicateur de gorgées</div><div class="rule-desc" data-i18n="rules.multDesc">Multiplie toutes les gorgées de la pyramide</div></div>
              <div class="segmented" data-seg="mult">
                <button class="seg-btn active" data-val="1">×1</button>
                <button class="seg-btn" data-val="2">×2</button>
                <button class="seg-btn" data-val="3">×3</button>
              </div>
            </div>
            <div class="rule-row" id="row-timer">
              <div class="rule-info"><div class="rule-name" data-i18n="rules.timer">Timer par carte</div><div class="rule-desc" data-i18n="rules.timerDesc">Après ce délai, l'hôte peut retourner la carte suivante</div></div>
              <div class="segmented" data-seg="timer">
                <button class="seg-btn" data-val="45">45s</button>
                <button class="seg-btn active" data-val="60">60s</button>
                <button class="seg-btn" data-val="90">90s</button>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div id="invite-tip" class="hidden" style="padding:12px 16px;background:rgba(243,156,18,.07);border:1px solid rgba(243,156,18,.2);border-radius:var(--radius);text-align:center">
        <p class="text-sm text-muted" style="line-height:1.5" data-i18n-html="wait.inviteTip">Partage le code ci-dessus pour inviter tes amis.<br>Min. 2 joueurs pour lancer.</p>
      </div>
      <div class="flex-col gap-12 mt-auto">
        <div id="host-section" class="hidden flex-col gap-8">
          <p class="text-sm text-muted text-center"><i class="fas fa-crown" style="color:var(--gold)"></i> <span data-i18n="wait.hostHint">Tu es l'hôte. Lance quand tout le monde est prêt.</span></p>
          <button id="btn-start" class="btn btn-primary"><i class="fas fa-play"></i> <span data-i18n="lw.start">Lancer la partie</span></button>
        </div>
        <div id="guest-section" class="hidden flex-col gap-8">
          <button id="btn-ready" class="btn btn-primary"><i class="fas fa-check"></i> <span data-i18n="wait.imReady">Je suis prêt !</span></button>
          <p class="text-sm text-muted text-center" data-i18n="wait.hostWillStart">L'hôte lancera la partie.</p>
        </div>
        <div id="error-msg" class="hidden text-sm text-center" style="color:var(--red)"></div>
      </div>
    </div>
  </div>`;

export function mount(root, api) {
  const { gameId, playerId, isHost } = api;
  root.innerHTML = VIEW;
  window.I18N && window.I18N.apply(root);
  const $ = (id) => root.querySelector('#' + id);
  const gameRef   = ref(db, `games/${gameId}`);
  const playerRef = ref(db, `games/${gameId}/players/${playerId}`);

  let rules = { rows: 5, showPhase1: true, showProof: true, sipsMultiplier: 1, timerDuration: 60, oralInterval: 12, cardStyle: 'classic' };
  let isReady = false;
  let _modeApplied = false;

  // ── « Rejoindre rapidement » : l'hôte (compte connecté) publie sa partie en
  // attente pour que ses amis la voient et la rejoignent sans taper le code. ──
  const agRef = ref(db, `activeGames/${playerId}`);
  let agPublished = false;
  async function publishActiveGame(game) {
    const u = auth.currentUser;
    if (!isHost || agPublished || !u || u.isAnonymous || !game.gameCode) return;
    agPublished = true;
    const me = (game.players || {})[playerId] || {};
    try {
      await set(agRef, {
        code: game.gameCode, gameId,
        name: me.name || 'Joueur', avatar: me.avatar || '🎴', ts: Date.now(),
      });
      onDisconnect(agRef).remove();  // nettoyage si l'hôte ferme l'app
    } catch (e) { agPublished = false; }
  }
  async function unpublishActiveGame() {
    if (!isHost) return;
    try { onDisconnect(agRef).cancel(); } catch (e) {}
    try { await remove(agRef); } catch (e) {}
  }

  if (isHost) {
    $('host-section').classList.remove('hidden');
    $('rules-section').classList.remove('hidden');
  } else {
    $('guest-section').classList.remove('hidden');
  }

  $('btn-copy-code').onclick = async () => {
    const code = $('game-code').textContent;
    if (!code || code === '----') return;
    try {
      await navigator.clipboard.writeText(code);
      $('btn-copy-code').innerHTML = `<i class="fas fa-check"></i> ${t('common.copied')}`;
      setTimeout(() => { $('btn-copy-code').innerHTML = `<i class="fas fa-copy"></i> ${t('common.copy')}`; }, 2000);
    } catch { showToast(t('wait.copyUnsupported'), 'error'); }
  };
  $('btn-share-code').onclick = async () => {
    const code = $('game-code').textContent;
    if (!code || code === '----') return;
    // On partage un LIEN DIRECT vers la partie, pas l'accueil : le destinataire
    // entre en un tap au lieu de retaper le code à la main.
    const link = `${location.origin}/lobbypyramide.html?join=${code}`;
    if (navigator.share) {
      try { await navigator.share({ title: 'La Gitanerie', text: t('wait.shareText', { code }), url: link }); } catch {}
    } else {
      await navigator.clipboard.writeText(link).catch(() => {});
      showToast(t('wait.linkCopied'), 'success');
    }
  };

  $('btn-ready') && ($('btn-ready').onclick = async () => { await update(playerRef, { ready: !isReady }); });
  let _starting = false;
  $('btn-start') && ($('btn-start').onclick = onStart);

  $('btn-leave').onclick = async () => {
    const btn = $('btn-leave');
    btn.disabled = true;
    try {
      if (isHost) {
        await unpublishActiveGame();
        const snap = await get(gameRef);
        const gameCode = snap.val()?.gameCode;
        await update(gameRef, { status: 'abandoned' });
        setTimeout(async () => {
          if (gameCode) await remove(ref(db, `gameCodes/${gameCode}`));
          await remove(gameRef);
        }, 3000);
      } else {
        await leaveGame(gameId, playerId);
      }
      clearGameSession();
      window.location.href = '/lobbypyramide.html';
    } catch (e) {
      btn.disabled = false;
      showToast(t('wait.leaveError'), 'error');
    }
  };

  // Règles (hôte)
  $('rules-toggle') && ($('rules-toggle').onclick = () => $('rules-accordion').classList.toggle('open'));
  $('rows-minus')   && ($('rows-minus').onclick = () => changeRows(-1));
  $('rows-plus')    && ($('rows-plus').onclick  = () => changeRows(+1));
  let _numPlayers = 0;
  function changeRows(delta) {
    // Plafond réel : mains + pyramide se servent dans le même paquet de 52.
    const cap = Math.max(2, maxPyramidRows(_numPlayers || 2));
    rules.rows = Math.max(2, Math.min(cap, rules.rows + delta));
    paintRows();
  }
  function paintRows() {
    const cap = Math.max(2, maxPyramidRows(_numPlayers || 2));
    if (rules.rows > cap) rules.rows = cap;
    $('val-rows') && ($('val-rows').textContent = rules.rows);
    // Le + s'éteint au plafond : le joueur voit la limite au lieu de la subir.
    $('rows-plus')  && ($('rows-plus').disabled  = rules.rows >= cap);
    $('rows-minus') && ($('rows-minus').disabled = rules.rows <= 2);
  }
  root.querySelectorAll('.segmented').forEach(seg => {
    seg.querySelectorAll('.seg-btn').forEach(btn => {
      btn.onclick = () => {
        seg.querySelectorAll('.seg-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const raw = btn.dataset.val;
        if (seg.dataset.seg === 'mult')  rules.sipsMultiplier = Number(raw);
        if (seg.dataset.seg === 'timer') rules.timerDuration  = Number(raw);
        if (seg.dataset.seg === 'oralInterval') rules.oralInterval = Number(raw);
        if (seg.dataset.seg === 'cardStyle') rules.cardStyle = raw;
      };
    });
  });
  $('rule-showPhase1') && ($('rule-showPhase1').onchange = (e) => { rules.showPhase1 = e.target.checked; });
  $('rule-showProof')  && ($('rule-showProof').onchange  = (e) => { rules.showProof  = e.target.checked; });

  function update_(game) {
    const players = game.players || {};
    const entries = Object.entries(players);
    $('game-code').textContent = game.gameCode || '----';
    publishActiveGame(game);
    if (!$('how-body').innerHTML) $('how-body').innerHTML = howtoHTML(game.mode);

    // Affiche les bonnes règles selon le mode (une seule fois)
    if (!_modeApplied && isHost) {
      _modeApplied = true;
      const oral = game.mode === 'oral';
      const setDisp = (id, show) => { const el = $(id); if (el) el.style.display = show ? '' : 'none'; };
      setDisp('row-oral-interval', false); // plus de timer : l'hôte retourne les cartes
      setDisp('row-showProof', !oral);
      setDisp('row-mult', !oral);
      setDisp('row-timer', !oral);
      setDisp('row-cardStyle', oral);   // style des cartes : propre au mode Soirée
    }
    $('player-count').textContent = entries.length;

    const numPlayers = entries.length;
    _numPlayers = numPlayers;
    if (rules.rows === rules._defaultRows) {
      rules.rows = defaultPyramidRows(numPlayers);
      rules._defaultRows = rules.rows;
    } else if (!rules._defaultRows) {
      rules._defaultRows = defaultPyramidRows(numPlayers);
      rules.rows = rules._defaultRows;
    }
    // Un joueur qui arrive peut rendre le réglage de l'hôte intenable :
    // on rabaisse la pyramide plutôt que de distribuer des cases vides.
    paintRows();

    const tip = $('invite-tip');
    if (tip) tip.classList.toggle('hidden', entries.length >= 4);

    const list = $('players-list');
    list.innerHTML = '';
    entries.forEach(([id, p]) => {
      const isMe    = id === playerId;
      const isHost_ = id === game.hostId;
      const row = document.createElement('div');
      row.className = 'player-row';
      const borderClass = p.activeBorder ? `border-${p.activeBorder}` : '';
      row.innerHTML = `
        ${avatarHTML(p.avatar, 40, borderClass)}
        <div class="flex-col" style="flex:1">
          <span class="font-bold">${p.name}${isMe ? ` (${t('wait.you')})` : ''}</span>
          ${isHost_ ? `<span class="host-crown"><i class="fas fa-crown"></i> ${t('wait.host')}</span>` : ''}
        </div>
        <span class="badge ${p.ready ? 'badge-gold' : 'badge-muted'}">${p.ready ? t('wait.ready') : t('wait.pending')}</span>`;
      if (isHost && !isMe && !isHost_) {
        const kick = document.createElement('button');
        kick.innerHTML = '<i class="fas fa-times"></i>';
        kick.title = t('wait.kick');
        kick.style.cssText = 'background:none;border:none;color:var(--red);font-size:1rem;padding:4px 10px;cursor:pointer;margin-left:4px;opacity:.7';
        kick.onclick = async () => { await remove(ref(db, `games/${gameId}/players/${id}`)); showToast(t('wait.kicked', { name: p.name }), 'info'); };
        row.appendChild(kick);
      }
      list.appendChild(row);
      if (isMe) isReady = !!p.ready;
    });

    const btnStart = $('btn-start');
    if (btnStart) {
      const nonHostIds = entries.filter(([id]) => id !== game.hostId);
      const allReady   = nonHostIds.length > 0 && nonHostIds.every(([, p]) => p.ready);
      const canStart   = entries.length >= 2 && allReady;
      btnStart.disabled = !canStart;
      btnStart.innerHTML = canStart
        ? `<i class="fas fa-play"></i> ${t('lw.start')}`
        : `<i class="fas fa-hourglass-half"></i> ${t('wait.waitingPlayers')}`;
    }
    const btnReady = $('btn-ready');
    if (btnReady) {
      btnReady.className = isReady ? 'btn btn-secondary' : 'btn btn-primary';
      btnReady.innerHTML = isReady ? `<i class="fas fa-times"></i> ${t('wait.notReady')}` : `<i class="fas fa-check"></i> ${t('wait.imReady')}`;
    }
  }

  async function onStart() {
    // Un double-tap (mobile, réseau lent, impatience de soirée) déclenchait
    // deux lancements en parallèle : deux mélanges différents écrivaient sur
    // la même partie, et si un joueur avait déjà agi entre les deux écritures,
    // sa progression disparaissait sous la seconde. Un seul lancement à la fois.
    if (_starting) return;
    _starting = true;
    const btn = $('btn-start');
    if (btn) btn.disabled = true;
    try {
    const snap    = await get(gameRef);
    const game    = snap.val();
    const players = game.players || {};
    const ids     = Object.keys(players).filter(id => players[id]?.name);
    if (ids.length < 2) return showError(t('wait.need2'));
    if (ids.length > MAX_PLAYERS) return showError(t('wait.tooMany', { n: MAX_PLAYERS }));
    const nonHostIds = ids.filter(id => id !== playerId);
    const allReady   = nonHostIds.every(id => players[id]?.ready);
    if (!allReady) return showError(t('wait.allMustBeReady'));

    const deck    = createDeck();
    // Dernière barrière : entre l'affichage et le clic, l'effectif a pu bouger.
    const numRows = Math.max(2, Math.min(rules.rows, maxPyramidRows(ids.length)));
    const pyramid = createPyramid(numRows);
    const order   = createPyramidOrder(numRows);
    const updates = {
      status: 'started', phase: 'distribution', pyramid, pyramidOrder: order, deck,
      currentTurn: ids[0],
      rules: { showPhase1: rules.showPhase1, showProof: rules.showProof, sipsMultiplier: rules.sipsMultiplier, timerDuration: rules.timerDuration, oralInterval: rules.oralInterval, cardStyle: rules.cardStyle }
    };
    ids.forEach(id => {
      updates[`players/${id}/cards`]       = deck.splice(0, 4).map(c => ({ ...c, revealed: false }));
      updates[`players/${id}/sipsToDrink`] = 0;
      updates[`players/${id}/sipsGiven`]   = 0;
    });
    updates.deck = deck;
    await unpublishActiveGame();
    await update(gameRef, updates);
    } finally {
      _starting = false;
      // Le bouton disparaît de toute façon dès que `status` passe à 'started'
      // (le routeur démonte cette phase) ; le réactiver ne sert qu'en cas
      // d'erreur avant l'écriture (need2 / tooMany / allMustBeReady).
      if (btn) btn.disabled = false;
    }
  }

  function showError(msg) {
    const el = $('error-msg');
    el.textContent = msg;
    el.classList.remove('hidden');
    setTimeout(() => el.classList.add('hidden'), 4000);
  }

  function unmount() { unpublishActiveGame(); }

  return { update: update_, unmount };
}
