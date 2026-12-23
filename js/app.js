(function () {
  'use strict';

  const PIECE_VALUES = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
  const PIECE_UNICODE = {
    P: '♙', N: '♘', B: '♗', R: '♖', Q: '♕', K: '♔',
    p: '♟', n: '♞', b: '♝', r: '♜', q: '♛', k: '♚'
  };

  let profile = StorageSync.loadProfile();
  // Ensure strict sequential unlocking bounds (1..1000)
  profile.unlockedLevel = Math.max(1, Math.min(1000, parseInt(profile.unlockedLevel, 10) || 1));

  // Game & App State
  let game = ChessRules.createGame();
  let mode = 'bot'; // 'bot' | 'champion' | 'friend' | 'online'
  let currentLevel = profile.unlockedLevel;
  let currentChampion = null;
  let playerColor = 'w';
  let flipped = false;
  let selectedSq = -1;
  let legalForSelected = [];
  let lastMove = null; // { from, to }
  let pendingPromotion = null; // { from, to, color }
  let isThinking = false;
  let gameOverHandled = false;
  let searchReqId = 0;

  // Timers
  let baseTimeSec = 600;
  let clocks = { w: 600, b: 600 };
  let clockInterval = null;
  let lastTickMs = 0;

  // UI view state
  let currentView = 'play';
  let selectedTierIdx = Math.min(9, Math.floor((profile.unlockedLevel - 1) / 100));
  let shopTab = 'boards'; // 'boards' | 'pieces'
  let toastTimer = null;
  let dragState = null;

  // Engine worker (with safe fallback)
  let worker = null;
  function initWorker() {
    if (worker) return;
    try {
      worker = new Worker('./js/engine-worker.js');
      worker.onmessage = handleWorkerMessage;
      worker.onerror = (err) => {
        console.warn('Worker error:', err);
        worker = null;
      };
    } catch (e) {
      console.warn('Web Worker unavailable (possibly file:// origin).', e);
      worker = null;
    }
  }

  // Online manager
  const online = new OnlineManager({
    onStatus(status, text) {
      const cStat = $('createRoomStatus');
      const jStat = $('joinRoomStatus');
      const aStat = $('autoMatchStatus');
      if (cStat) cStat.textContent = text;
      if (jStat) jStat.textContent = text;
      if (aStat) aStat.textContent = text;

      if (status === 'connected') {
        showToast('✅ ' + text);
        startOnlineMatch(online.myColor);
      } else if (status === 'disconnected') {
        showToast('⚠️ ' + text);
      } else if (status === 'error') {
        showToast('❌ ' + text);
      }
    },
    onMessage(msg) {
      if (!msg) return;
      if (msg.type === 'move' && mode === 'online') {
        const rec = ChessRules.makeMove(game, { from: msg.from, to: msg.to, promotion: msg.promotion || null });
        if (rec) {
          onMoveApplied(rec, true);
        }
      } else if (msg.type === 'resign' && mode === 'online') {
        finishGame(online.myColor, 'resign', `${online.opponentName} taslim bo'ldi!`);
      } else if (msg.type === 'rematch' && mode === 'online') {
        showToast('🔄 Raqib qayta o\'ynashni boshladi!');
        startOnlineMatch(online.myColor);
      } else if (msg.type === 'chat') {
        appendChat(msg.name || 'Raqib', msg.text || '', false);
      }
    }
  });

  function $(id) {
    return document.getElementById(id);
  }

  function formatClock(sec) {
    if (baseTimeSec === 0) return '∞';
    const s = Math.max(0, Math.ceil(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m}:${r < 10 ? '0' : ''}${r}`;
  }

  function showToast(msg) {
    const box = $('toastBox');
    if (!box) return;
    box.textContent = msg;
    box.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => box.classList.add('hidden'), 3000);
  }

  function persistProfile(skipCloud) {
    StorageSync.saveProfileLocal(profile);
    if (!skipCloud && StorageSync.isFirebaseReady()) {
      StorageSync.pushCloudProfile(profile);
    }
  }

  function addCoins(amount) {
    const n = Math.round(amount);
    if (n <= 0) return;
    profile.coins = (profile.coins || 0) + n;
    persistProfile();
    updateHeaderUI();
    SoundFX.coin();
    const pill = $('coinPillBtn');
    if (pill) {
      pill.classList.remove('pop');
      void pill.offsetWidth;
      pill.classList.add('pop');
    }
  }

  function applyBoardTheme() {
    const theme = ShopData.BOARD_THEMES.find((t) => t.id === profile.equippedBoard) || ShopData.BOARD_THEMES[0];
    const frame = $('boardFrame');
    if (!frame) return;
    frame.style.setProperty('--board-border', theme.border);
    frame.style.setProperty('--sq-light', theme.light);
    frame.style.setProperty('--sq-dark', theme.dark);
    frame.style.setProperty('--sq-highlight', theme.highlight);
    frame.style.setProperty('--coord-light', theme.coordLight);
    frame.style.setProperty('--coord-dark', theme.coordDark);
    frame.style.setProperty('--board-glow', theme.glow || 'var(--shadow)');
  }

  function updateHeaderUI() {
    $('coinCount').textContent = (profile.coins || 0).toLocaleString('uz-UZ');
    const bal = $('shopCoinBalance');
    if (bal) bal.textContent = (profile.coins || 0).toLocaleString('uz-UZ');

    const name = profile.user.name || 'Shaxmatchi';
    $('userNameSm').textContent = name.split(' ')[0];
    const av = $('userAvatarSm');
    if (profile.user.photoURL) {
      av.innerHTML = `<img src="${profile.user.photoURL}" alt="" style="width:100%;height:100%;border-radius:50%;object-fit:cover;">`;
    } else {
      av.textContent = name[0].toUpperCase();
    }

    $('profileModalName').textContent = name;
    $('profileModalStatus').textContent =
      profile.user.provider === 'google'
        ? `Google ulangan (${profile.user.email})`
        : 'Lokal saqlash faol (doimiy sahranit)';
    $('playerNameInput').value = name;
    $('statWins').textContent = profile.stats.wins || 0;
    $('statLvl').textContent = `${profile.unlockedLevel} / 1000`;
    $('statChamps').textContent = `${(profile.defeatedChampions || []).length} / ${ChampionsData.CHAMPIONS.length}`;
    $('soundToggleCheck').checked = profile.soundEnabled !== false;
    SoundFX.setEnabled(profile.soundEnabled !== false);
    const progTxt = $('levelProgressText');
    if (progTxt) progTxt.textContent = `${profile.unlockedLevel} / 1000 ochiq`;
    const progFill = $('levelProgressFill');
    if (progFill) progFill.style.width = `${Math.max(0.5, (profile.unlockedLevel / 1000) * 100)}%`;
  }

  function switchView(view) {
    currentView = view;
    document.querySelectorAll('.view-section').forEach((sec) => {
      sec.classList.toggle('hidden', sec.id !== 'view-' + view);
    });
    document.querySelectorAll('[data-view]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === view);
    });
    if (view === 'levels') renderLevelsView();
    if (view === 'champions') renderChampionsView();
    if (view === 'shop') renderShopView();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function updateQuickModeButtons() {
    $('qmBot').classList.toggle('active', mode === 'bot');
    $('qmChampions').classList.toggle('active', mode === 'champion');
    $('qmFriend').classList.toggle('active', mode === 'friend');
    $('qmOnline').classList.toggle('active', mode === 'online');
    $('onlineChatBox').classList.toggle('hidden', mode !== 'online');
  }

  function saveActiveGameState() {
    if (mode === 'online') return; // online rooms are live
    const status = ChessRules.getGameStatus(game);
    if (status.over) {
      profile.activeGame = null;
    } else {
      profile.activeGame = {
        fen: ChessRules.toFEN(game),
        moves: game.history.map((h) => ({ uci: h.uci, san: h.san })),
        mode,
        level: currentLevel,
        championId: currentChampion ? currentChampion.id : null,
        playerColor,
        baseTimeSec,
        clocks: { ...clocks },
        lastMove
      };
    }
    persistProfile(true);
  }

  function restoreActiveGameIfAny() {
    const saved = profile.activeGame;
    if (!saved || !saved.fen) return false;
    try {
      game = ChessRules.createGame();
      if (saved.moves && saved.moves.length > 0) {
        for (let i = 0; i < saved.moves.length; i++) {
          const mv = ChessRules.uciToMove(game, saved.moves[i].uci);
          if (mv) ChessRules.makeMove(game, mv);
        }
      } else {
        ChessRules.loadFEN(game, saved.fen);
      }
      mode = saved.mode || 'bot';
      // Enforce strict sequential level cap on restore
      currentLevel = Math.min(profile.unlockedLevel, Math.max(1, saved.level || 1));
      currentChampion = saved.championId
        ? ChampionsData.CHAMPIONS.find((c) => c.id === saved.championId) || null
        : null;
      playerColor = saved.playerColor === 'b' ? 'b' : 'w';
      flipped = playerColor === 'b';
      baseTimeSec = saved.baseTimeSec !== undefined ? saved.baseTimeSec : 600;
      clocks = saved.clocks || { w: baseTimeSec, b: baseTimeSec };
      lastMove = saved.lastMove || null;
      $('timeControlSelect').value = String(baseTimeSec);
      $('sideSelect').value = playerColor;
      return true;
    } catch (e) {
      profile.activeGame = null;
      return false;
    }
  }

  // Timers
  function stopClock() {
    if (clockInterval) {
      clearInterval(clockInterval);
      clockInterval = null;
    }
  }

  function startClock() {
    stopClock();
    if (baseTimeSec <= 0 || gameOverHandled) {
      updateClockUI();
      return;
    }
    lastTickMs = performance.now();
    clockInterval = setInterval(() => {
      const now = performance.now();
      const dt = (now - lastTickMs) / 1000;
      lastTickMs = now;
      if (game.history.length === 0 || gameOverHandled) {
        updateClockUI();
        return;
      }
      const turn = game.turn;
      clocks[turn] = Math.max(0, clocks[turn] - dt);
      updateClockUI();
      if (clocks[turn] <= 0) {
        stopClock();
        const winner = ChessRules.oppositeColor(turn);
        finishGame(winner, 'timeout', `${turn === 'w' ? 'Oq' : 'Qora'}ning vaqti tugadi!`);
      }
    }, 200);
  }

  function updateClockUI() {
    const topColor = flipped ? 'w' : 'b';
    const botColor = flipped ? 'b' : 'w';
    const topEl = $('topClock');
    const botEl = $('bottomClock');
    topEl.textContent = formatClock(clocks[topColor]);
    botEl.textContent = formatClock(clocks[botColor]);

    const running = baseTimeSec > 0 && game.history.length > 0 && !gameOverHandled;
    topEl.classList.toggle('running', running && game.turn === topColor);
    botEl.classList.toggle('running', running && game.turn === botColor);
    topEl.classList.toggle('low-time', baseTimeSec > 0 && clocks[topColor] < 20);
    botEl.classList.toggle('low-time', baseTimeSec > 0 && clocks[botColor] < 20);

    $('topPlayerBar').classList.toggle('active-turn', !gameOverHandled && game.turn === topColor);
    $('bottomPlayerBar').classList.toggle('active-turn', !gameOverHandled && game.turn === botColor);
  }

  function updateModeMetaUI() {
    updateQuickModeButtons();
    const topColor = flipped ? 'w' : 'b';
    const botColor = flipped ? 'b' : 'w';

    let topName = 'Raqib', topSub = '', topAv = '♟️';
    let botName = profile.user.name || 'Siz', botSub = botColor === 'w' ? 'Oq figuralar' : 'Qora figuralar', botAv = '👤';

    if (mode === 'bot') {
      const tier = ChampionsData.getLevelTier(currentLevel);
      const elo = ChampionsData.getLevelElo(currentLevel);
      const reward = ChampionsData.getLevelReward(currentLevel);
      const isCleared = !!profile.clearedLevels[currentLevel];
      $('arenaModeTitle').textContent = `🤖 Bot: ${currentLevel}-Daraja`;
      $('arenaRewardBadge').textContent = isCleared
        ? `🪙 +${Math.max(1, Math.round(reward * 0.3))} (takror)`
        : `🪙 +${reward} coin`;
      $('arenaModeSub').textContent = `${tier.name} • Elo ~${elo} • ${currentLevel < 1000 ? `G'alaba ${currentLevel + 1}-darajani ochadi!` : 'Eng yuqori 1000-daraja!'}`;
      topName = `Bot — ${currentLevel}-Daraja`;
      topSub = `Elo ~${elo} • ${tier.name}`;
      topAv = currentLevel >= 900 ? '🔥' : currentLevel >= 500 ? '⚡' : '🤖';
    } else if (mode === 'champion' && currentChampion) {
      const defeated = (profile.defeatedChampions || []).includes(currentChampion.id);
      $('arenaModeTitle').textContent = `${currentChampion.flag} ${currentChampion.name}`;
      $('arenaRewardBadge').textContent = defeated
        ? `🪙 +${Math.round(currentChampion.rewardCoins * 0.25)} (takror)`
        : `🪙 +${currentChampion.rewardCoins} coin`;
      $('arenaModeSub').textContent = `${currentChampion.title} • FIDE ${currentChampion.rating}`;
      topName = currentChampion.name;
      topSub = `${currentChampion.badge} • ${currentChampion.rating}`;
      topAv = currentChampion.flag;
    } else if (mode === 'friend') {
      $('arenaModeTitle').textContent = '🤝 Do\'st bilan (Shu qurilmada)';
      $('arenaRewardBadge').textContent = '2 O\'yinchi';
      $('arenaModeSub').textContent = 'Navbatma-navbat o\'ynang!';
      topName = topColor === 'w' ? '1-O\'yinchi (Oq)' : '2-O\'yinchi (Qora)';
      botName = botColor === 'w' ? '1-O\'yinchi (Oq)' : '2-O\'yinchi (Qora)';
      topSub = topColor === 'w' ? 'Oq' : 'Qora';
      botSub = botColor === 'w' ? 'Oq' : 'Qora';
      topAv = '🧑';
      botAv = '🧑‍🤝‍🧑';
    } else if (mode === 'online') {
      $('arenaModeTitle').textContent = `🌐 Onlayn Xona: ${online.roomId || '-'}`;
      $('arenaRewardBadge').textContent = '🪙 +100 coin';
      $('arenaModeSub').textContent = online.connected
        ? `Raqib: ${online.opponentName} (Ulangan)`
        : 'Raqib ulanishi kutilmoqda...';
      topName = online.opponentName || 'Raqib';
      topSub = topColor === 'w' ? 'Oq' : 'Qora';
      topAv = '🌍';
    }

    $('topName').textContent = topName;
    $('topSubtitle').textContent = topSub;
    $('topAvatar').textContent = topAv;
    $('bottomName').textContent = botName;
    $('bottomSubtitle').textContent = botSub;
    $('bottomAvatar').textContent = botAv;
  }

  function computeCaptured() {
    const startCounts = { P: 8, N: 2, B: 2, R: 2, Q: 1, p: 8, n: 2, b: 2, r: 2, q: 1 };
    const curCounts = { P: 0, N: 0, B: 0, R: 0, Q: 0, p: 0, n: 0, b: 0, r: 0, q: 0 };
    for (let i = 0; i < 64; i++) {
      const p = game.board[i];
      if (p && curCounts[p] !== undefined) curCounts[p]++;
    }
    const wCaptured = []; // black pieces captured by white
    const bCaptured = []; // white pieces captured by black
    let wMat = 0, bMat = 0;
    ['Q', 'R', 'B', 'N', 'P'].forEach((t) => {
      const lp = t.toLowerCase();
      wMat += curCounts[t] * PIECE_VALUES[lp];
      bMat += curCounts[lp] * PIECE_VALUES[lp];
      for (let k = 0; k < startCounts[lp] - curCounts[lp]; k++) wCaptured.push(lp);
      for (let k = 0; k < startCounts[t] - curCounts[t]; k++) bCaptured.push(t);
    });
    return { wCaptured, bCaptured, diff: wMat - bMat };
  }

  function renderBoard() {
    const grid = $('boardGrid');
    grid.innerHTML = '';
    const status = ChessRules.getGameStatus(game);
    const files = 'abcdefgh';
    const ranks = '87654321';
    const legalTargets = new Map();
    legalForSelected.forEach((m) => legalTargets.set(m.to, m));

    for (let vr = 0; vr < 8; vr++) {
      for (let vf = 0; vf < 8; vf++) {
        const r = flipped ? 7 - vr : vr;
        const f = flipped ? 7 - vf : vf;
        const sq = (r << 3) + f;
        const isLight = ((r + f) & 1) === 0;

        const cell = document.createElement('div');
        cell.className = 'sq ' + (isLight ? 'light' : 'dark');
        cell.dataset.sq = String(sq);

        if (lastMove && (sq === lastMove.from || sq === lastMove.to)) {
          cell.classList.add('last-move');
        }
        if (sq === selectedSq) {
          cell.classList.add('selected');
        }
        if (status.checkSq === sq) {
          cell.classList.add('in-check');
        }

        // Coordinates on board edges
        if (vf === 0) {
          const rLbl = document.createElement('span');
          rLbl.className = 'coord-rank';
          rLbl.textContent = ranks[r];
          cell.appendChild(rLbl);
        }
        if (vr === 7) {
          const fLbl = document.createElement('span');
          fLbl.className = 'coord-file';
          fLbl.textContent = files[f];
          cell.appendChild(fLbl);
        }

        const piece = game.board[sq];
        if (piece) {
          const pw = document.createElement('div');
          pw.className = 'piece-wrap';
          pw.innerHTML = ShopData.renderPieceSVG(piece, profile.equippedPiece);
          cell.appendChild(pw);
        }

        if (legalTargets.has(sq)) {
          const marker = document.createElement('div');
          marker.className = piece || legalTargets.get(sq).flags === 'e' ? 'legal-ring' : 'legal-dot';
          cell.appendChild(marker);
        }

        cell.addEventListener('pointerdown', (e) => onSquarePointerDown(e, sq));
        grid.appendChild(cell);
      }
    }

    // Update captured strips
    const cap = computeCaptured();
    const topColor = flipped ? 'w' : 'b';
    const topCap = topColor === 'w' ? cap.wCaptured : cap.bCaptured;
    const botCap = topColor === 'w' ? cap.bCaptured : cap.wCaptured;
    const topAdv = topColor === 'w' ? (cap.diff > 0 ? `+${cap.diff}` : '') : (cap.diff < 0 ? `+${-cap.diff}` : '');
    const botAdv = topColor === 'w' ? (cap.diff < 0 ? `+${-cap.diff}` : '') : (cap.diff > 0 ? `+${cap.diff}` : '');

    $('topCaptured').textContent = topCap.map((p) => PIECE_UNICODE[p]).join('') + (topAdv ? ` ${topAdv}` : '');
    $('bottomCaptured').textContent = botCap.map((p) => PIECE_UNICODE[p]).join('') + (botAdv ? ` ${botAdv}` : '');

    renderMoveHistory();
    updateClockUI();
  }

  function renderMoveHistory() {
    const grid = $('movesGrid');
    grid.innerHTML = '';
    const hist = game.history;
    for (let i = 0; i < hist.length; i += 2) {
      const num = document.createElement('div');
      num.className = 'move-num';
      num.textContent = (i / 2 + 1) + '.';
      grid.appendChild(num);

      const wMove = document.createElement('div');
      wMove.className = 'move-cell' + (i === hist.length - 1 ? ' latest' : '');
      wMove.textContent = hist[i].san;
      grid.appendChild(wMove);

      const bMove = document.createElement('div');
      if (hist[i + 1]) {
        bMove.className = 'move-cell' + (i + 1 === hist.length - 1 ? ' latest' : '');
        bMove.textContent = hist[i + 1].san;
      }
      grid.appendChild(bMove);
    }
    const box = $('movesBox');
    box.scrollTop = box.scrollHeight;
  }

  function isHumanTurn() {
    if (gameOverHandled || isThinking) return false;
    if (mode === 'friend') return true;
    if (mode === 'online') return online.connected && game.turn === online.myColor;
    return game.turn === playerColor;
  }

  function onSquarePointerDown(e, sq) {
    if (e.button && e.button !== 0) return;
    if (!isHumanTurn()) return;

    const piece = game.board[sq];
    const myTurnColor = game.turn;

    // If clicking a legal move destination for the currently selected square
    if (selectedSq !== -1 && legalForSelected.some((m) => m.to === sq)) {
      attemptMove(selectedSq, sq);
      return;
    }

    // Select own piece & start optional drag
    if (piece && ChessRules.pieceColor(piece) === myTurnColor) {
      selectedSq = sq;
      legalForSelected = ChessRules.generateLegalMoves(game, sq);
      renderBoard();

      const ghost = document.createElement('div');
      ghost.className = 'drag-ghost';
      ghost.innerHTML = ShopData.renderPieceSVG(piece, profile.equippedPiece);
      ghost.style.left = e.clientX + 'px';
      ghost.style.top = e.clientY + 'px';
      document.body.appendChild(ghost);
      dragState = { fromSq: sq, ghost, startX: e.clientX, startY: e.clientY, moved: false };
    } else {
      selectedSq = -1;
      legalForSelected = [];
      renderBoard();
    }
  }

  window.addEventListener('pointermove', (e) => {
    if (!dragState) return;
    const dx = e.clientX - dragState.startX;
    const dy = e.clientY - dragState.startY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) dragState.moved = true;
    dragState.ghost.style.left = e.clientX + 'px';
    dragState.ghost.style.top = e.clientY + 'px';
  });

  window.addEventListener('pointerup', (e) => {
    if (!dragState) return;
    const { fromSq, ghost, moved } = dragState;
    ghost.remove();
    dragState = null;

    if (!moved) return;
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const sqEl = el ? el.closest('.sq') : null;
    if (sqEl) {
      const toSq = parseInt(sqEl.dataset.sq, 10);
      if (toSq !== fromSq && legalForSelected.some((m) => m.to === toSq)) {
        attemptMove(fromSq, toSq);
      }
    }
  });

  function attemptMove(fromSq, toSq) {
    const candidates = ChessRules.generateLegalMoves(game, fromSq).filter((m) => m.to === toSq);
    if (candidates.length === 0) return;

    if (candidates.length > 1 && candidates[0].promotion) {
      pendingPromotion = { from: fromSq, to: toSq, color: game.turn };
      showPromotionModal(game.turn);
      return;
    }

    const rec = ChessRules.makeMove(game, { from: fromSq, to: toSq });
    if (rec) {
      if (mode === 'online') {
        online.send({ type: 'move', from: fromSq, to: toSq, promotion: null });
      }
      onMoveApplied(rec, false);
    }
  }

  function showPromotionModal(color) {
    const modal = $('promoModal');
    const container = $('promoChoices');
    container.innerHTML = '';
    const pieces = color === 'w' ? ['Q', 'R', 'B', 'N'] : ['q', 'r', 'b', 'n'];
    const labels = { Q: 'Farzin', R: 'Rux', B: 'Fil', N: 'Ot' };
    pieces.forEach((p) => {
      const btn = document.createElement('button');
      btn.className = 'promo-btn';
      btn.innerHTML = `<div style="width:46px;height:46px;">${ShopData.renderPieceSVG(p, profile.equippedPiece)}</div><span style="font-size:0.74rem;font-weight:700;">${labels[p.toUpperCase()]}</span>`;
      btn.onclick = () => {
        modal.classList.add('hidden');
        if (!pendingPromotion) return;
        const rec = ChessRules.makeMove(game, {
          from: pendingPromotion.from,
          to: pendingPromotion.to,
          promotion: p
        });
        if (rec && mode === 'online') {
          online.send({ type: 'move', from: pendingPromotion.from, to: pendingPromotion.to, promotion: p });
        }
        pendingPromotion = null;
        if (rec) onMoveApplied(rec, false);
      };
      container.appendChild(btn);
    });
    modal.classList.remove('hidden');
  }

  function onMoveApplied(rec, isRemote) {
    selectedSq = -1;
    legalForSelected = [];
    lastMove = { from: rec.move.from, to: rec.move.to };

    const status = ChessRules.getGameStatus(game);
    if (status.inCheck) SoundFX.check();
    else if (rec.move.flags === 'k' || rec.move.flags === 'q') SoundFX.castle();
    else if (rec.move.captured) SoundFX.capture();
    else SoundFX.move();

    if (mode === 'friend' && profile.autoFlipFriend) {
      flipped = game.turn === 'b';
    }

    renderBoard();
    saveActiveGameState();

    if (status.over) {
      stopClock();
      let desc = 'Partiya yakunlandi';
      if (status.reason === 'checkmate') desc = `SHAX VA MAT! ${status.winner === 'w' ? 'Oqlar' : 'Qoralar'} g'olib!`;
      else if (status.reason === 'stalemate') desc = 'Pat! Durang natija.';
      else if (status.reason === 'threefold') desc = '3 marta takrorlanish — Durang!';
      else if (status.reason === 'fifty') desc = '50 yurish qoidasi — Durang!';
      else if (status.reason === 'insufficient') desc = 'Yetarli figura yo\'q — Durang!';
      finishGame(status.winner, status.reason, desc);
      return;
    }

    if ((mode === 'bot' || mode === 'champion') && game.turn !== playerColor && !isRemote) {
      triggerAiMove();
    }
  }

  function setThinking(val, text) {
    isThinking = val;
    $('thinkingDot').classList.toggle('hidden', !val);
    if (text) $('tacticText').textContent = text;
    if (val) {
      $('tacticHeader').textContent = mode === 'champion' && currentChampion
        ? `🧠 ${currentChampion.name} tahlil qilmoqda...`
        : `🧠 Bot (${currentLevel}-LVL) o'ylamoqda...`;
    } else {
      $('tacticHeader').textContent = '⚡ Taktik Tahlil & Debyut';
    }
  }

  async function tryMasterOpeningLookup(fen, champion) {
    // Only query Master DB in the opening (first 14 moves) with strict 280ms timeout so ZERO lag!
    if (game.history.length > 14 || !champion) return null;
    if (typeof AbortController === 'undefined') return null;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 280);
    try {
      const url = 'https://explorer.lichess.ovh/masters?moves=5&fen=' + encodeURIComponent(fen);
      const res = await fetch(url, { signal: ctrl.signal });
      clearTimeout(timer);
      if (!res.ok) return null;
      const data = await res.json();
      if (!data || !data.moves || data.moves.length === 0) return null;

      // Pick among top 3 master moves favoring champion style (sharp vs solid)
      const top = data.moves.slice(0, 3);
      const isSharp = champion.styleTags.includes('sharp') || champion.style.aggression >= 24;
      const chosen = isSharp && top.length > 1 && Math.random() < 0.45 ? top[1] : top[0];
      const total = chosen.white + chosen.draws + chosen.black;
      const winPct = total > 0 ? Math.round(((game.turn === 'w' ? chosen.white : chosen.black) / total) * 100) : 0;
      const opName = data.opening ? data.opening.name : 'Grossmeyster debyuti';
      return {
        uci: chosen.uci,
        note: `🌐 Master bazasi (${opName}): ${chosen.san} (${winPct}% g'alaba, ${total} partiya)`
      };
    } catch (e) {
      clearTimeout(timer);
      return null;
    }
  }

  async function triggerAiMove() {
    if (gameOverHandled) return;
    const reqId = ++searchReqId;
    const fen = ChessRules.toFEN(game);

    const thinkMsg = mode === 'champion' && currentChampion
      ? currentChampion.tacticalPhrases[(Math.random() * currentChampion.tacticalPhrases.length) | 0]
      : `Bot ${currentLevel}-daraja strategiyasini hisoblamoqda...`;
    setThinking(true, thinkMsg);

    // Hybrid for World Champions: fast 280ms online Master DB check, instant fallback to Web Worker
    if (mode === 'champion' && currentChampion) {
      const masterMove = await tryMasterOpeningLookup(fen, currentChampion);
      if (reqId !== searchReqId || gameOverHandled) return;
      if (masterMove) {
        const legal = ChessRules.uciToMove(game, masterMove.uci);
        if (legal) {
          setTimeout(() => {
            if (reqId !== searchReqId || gameOverHandled) return;
            setThinking(false, masterMove.note);
            const rec = ChessRules.makeMove(game, legal);
            if (rec) onMoveApplied(rec, false);
          }, 220);
          return;
        }
      }
    }

    initWorker();
    if (worker) {
      worker.postMessage({
        type: 'search',
        requestId: reqId,
        fen,
        level: currentLevel,
        champion: mode === 'champion' ? currentChampion : null
      });
    } else {
      // Lightweight fallback if Web Worker is blocked (e.g. file://)
      setTimeout(() => {
        if (reqId !== searchReqId || gameOverHandled) return;
        const legal = ChessRules.generateLegalMoves(game);
        if (legal.length === 0) return;
        // Prefer captures at higher levels in fallback
        const caps = legal.filter((m) => m.captured);
        const pick = (currentLevel > 50 && caps.length > 0)
          ? caps[(Math.random() * caps.length) | 0]
          : legal[(Math.random() * legal.length) | 0];
        setThinking(false, 'Tezkor lokal yurish (server orqali ochsangiz to\'liq AI ishlaydi).');
        const rec = ChessRules.makeMove(game, pick);
        if (rec) onMoveApplied(rec, false);
      }, 260);
    }
  }

  function handleWorkerMessage(e) {
    const data = e.data;
    if (!data || data.requestId !== searchReqId || gameOverHandled) return;

    if (data.type === 'bestmove' && data.uci) {
      const minDelay = mode === 'champion' ? 280 : 180;
      const wait = Math.max(0, minDelay - (data.elapsedMs || 0));
      setTimeout(() => {
        if (data.requestId !== searchReqId || gameOverHandled) return;
        const legal = ChessRules.uciToMove(game, data.uci);
        if (legal) {
          const depthInfo = data.depth ? ` • Chuqurlik: ${data.depth}` : '';
          setThinking(false, (data.tacticNote || 'Yurish bajarildi.') + depthInfo);
          const rec = ChessRules.makeMove(game, legal);
          if (rec) onMoveApplied(rec, false);
        } else {
          setThinking(false, 'Tayyor.');
        }
      }, wait);
    } else if (data.type === 'error') {
      setThinking(false, 'Tahlil xatosi: ' + data.message);
    }
  }

  function finishGame(winnerColor, reason, desc) {
    if (gameOverHandled) return;
    gameOverHandled = true;
    isThinking = false;
    searchReqId++;
    stopClock();
    profile.activeGame = null;

    let title = 'Durang!';
    let emoji = '🤝';
    let rewardText = '';
    const isWin =
      (mode === 'friend' && winnerColor !== null) ||
      (mode === 'online' && winnerColor === online.myColor) ||
      ((mode === 'bot' || mode === 'champion') && winnerColor === playerColor);

    if (winnerColor === null) {
      profile.stats.draws = (profile.stats.draws || 0) + 1;
      SoundFX.move();
    } else if (isWin) {
      emoji = '🏆';
      title = mode === 'friend'
        ? `${winnerColor === 'w' ? 'Oqlar' : 'Qoralar'} G'olib!`
        : "Tabriklaymiz, G'alaba!";
      SoundFX.win();

      if (mode === 'bot') {
        profile.stats.wins = (profile.stats.wins || 0) + 1;
        const firstClear = !profile.clearedLevels[currentLevel];
        const baseReward = ChampionsData.getLevelReward(currentLevel);
        const earned = firstClear ? baseReward : Math.max(1, Math.round(baseReward * 0.3));
        profile.clearedLevels[currentLevel] = Math.min(
          profile.clearedLevels[currentLevel] || 999,
          Math.ceil(game.history.length / 2)
        );
        // STRICT SEQUENTIAL UNLOCK: winning unlockedLevel unlocks unlockedLevel + 1 (1 -> 2 -> ... -> 1000)
        if (currentLevel === profile.unlockedLevel && profile.unlockedLevel < 1000) {
          profile.unlockedLevel++;
          rewardText = `🪙 +${earned.toLocaleString('uz-UZ')} coin • 🔓 ${profile.unlockedLevel}-daraja ochildi!`;
        } else if (currentLevel === 1000 && firstClear) {
          rewardText = `👑 MUTLAQ CHEMPION! 🪙 +${earned.toLocaleString('uz-UZ')} coin!`;
        } else {
          rewardText = `🪙 +${earned.toLocaleString('uz-UZ')} coin yutdingiz!`;
        }
        addCoins(earned);
      } else if (mode === 'champion' && currentChampion) {
        profile.stats.wins = (profile.stats.wins || 0) + 1;
        const firstChamp = !profile.defeatedChampions.includes(currentChampion.id);
        const earned = firstChamp
          ? currentChampion.rewardCoins
          : Math.round(currentChampion.rewardCoins * 0.25);
        if (firstChamp) profile.defeatedChampions.push(currentChampion.id);
        rewardText = `👑 ${currentChampion.name} mag'lub etildi! 🪙 +${earned.toLocaleString('uz-UZ')} coin`;
        addCoins(earned);
      } else if (mode === 'online') {
        profile.stats.wins = (profile.stats.wins || 0) + 1;
        profile.stats.onlineWins = (profile.stats.onlineWins || 0) + 1;
        rewardText = `🌐 Onlayn g'alaba! 🪙 +100 coin`;
        addCoins(100);
      }
    } else {
      emoji = '😔';
      title = "Mag'lubiyat";
      profile.stats.losses = (profile.stats.losses || 0) + 1;
      SoundFX.lose();
    }

    persistProfile();
    updateHeaderUI();

    $('goEmoji').textContent = emoji;
    $('goTitle').textContent = title;
    $('goDesc').textContent = desc;
    const rb = $('goRewardBox');
    if (rewardText) {
      rb.textContent = rewardText;
      rb.classList.remove('hidden');
    } else {
      rb.classList.add('hidden');
    }

    const nextBtn = $('goNextBtn');
    if (mode === 'bot' && isWin && currentLevel < 1000) {
      nextBtn.classList.remove('hidden');
      nextBtn.textContent = `➡️ ${currentLevel + 1}-darajaga o'tish`;
      nextBtn.onclick = () => {
        $('gameOverModal').classList.add('hidden');
        startBotLevel(currentLevel + 1);
      };
    } else {
      nextBtn.classList.add('hidden');
    }

    $('gameOverModal').classList.remove('hidden');
  }

  // Start Game helpers
  function resetBoardCore(newColor) {
    searchReqId++;
    stopClock();
    game = ChessRules.createGame();
    playerColor = newColor || $('sideSelect').value || 'w';
    flipped = playerColor === 'b';
    selectedSq = -1;
    legalForSelected = [];
    lastMove = null;
    pendingPromotion = null;
    gameOverHandled = false;
    isThinking = false;
    baseTimeSec = parseInt($('timeControlSelect').value, 10) || 0;
    clocks = { w: baseTimeSec, b: baseTimeSec };
    setThinking(false, 'O\'yin boshlandi. Omad tilaymiz!');
    updateModeMetaUI();
    renderBoard();
    startClock();
  }

  function startBotLevel(level) {
    // STRICT SEQUENTIAL CHECK: Cannot play a level higher than unlockedLevel
    const clamped = Math.max(1, Math.min(1000, parseInt(level, 10) || 1));
    if (clamped > profile.unlockedLevel) {
      showToast(`🔒 Avval ${profile.unlockedLevel}-darajani yutib, ketma-ket o'ting!`);
      return;
    }
    mode = 'bot';
    currentLevel = clamped;
    currentChampion = null;
    switchView('play');
    resetBoardCore($('sideSelect').value);
    saveActiveGameState();
    if (playerColor === 'b') triggerAiMove();
  }

  function startChampionMatch(champId) {
    const champ = ChampionsData.CHAMPIONS.find((c) => c.id === champId);
    if (!champ) return;
    mode = 'champion';
    currentChampion = champ;
    switchView('play');
    resetBoardCore($('sideSelect').value);
    setThinking(false, `${champ.name} (${champ.rating}) bilan partiya boshlandi!`);
    saveActiveGameState();
    if (playerColor === 'b') triggerAiMove();
  }

  function startFriendMatch() {
    mode = 'friend';
    currentChampion = null;
    switchView('play');
    resetBoardCore('w');
    flipped = false;
    updateModeMetaUI();
    renderBoard();
    saveActiveGameState();
  }

  function startOnlineMatch(myColor) {
    mode = 'online';
    currentChampion = null;
    switchView('play');
    resetBoardCore(myColor);
    $('chatMsgs').innerHTML = '';
    setThinking(false, `Onlayn raqib (${online.opponentName}) bilan ulanish o'rnatildi!`);
  }

  // 1000-Level Browser (strictly sequential 1 -> 1000)
  function renderLevelsView() {
    const chips = $('tierChips');
    chips.innerHTML = '';
    ChampionsData.LEVEL_TIERS.forEach((tier, idx) => {
      const btn = document.createElement('button');
      btn.className = 'tier-chip' + (idx === selectedTierIdx ? ' active' : '');
      btn.textContent = `${tier.min}–${tier.max}`;
      btn.onclick = () => {
        selectedTierIdx = idx;
        renderLevelsView();
      };
      chips.appendChild(btn);
    });

    const tier = ChampionsData.LEVEL_TIERS[selectedTierIdx];
    $('selectedTierSummary').textContent = `${tier.name} (Elo: ${tier.eloRange}) • Ochilgan darajangiz: ${profile.unlockedLevel} / 1000 • Ketma-ketlikda g'alaba qozonib keyingi darajani ochasiz!`;
    $('levelSlider').value = Math.min(profile.unlockedLevel, currentLevel);
    $('levelJumpInput').value = Math.min(profile.unlockedLevel, currentLevel);
    $('levelProgressText').textContent = `${profile.unlockedLevel} / 1000 ochiq`;
    const pf = $('levelProgressFill');
    if (pf) pf.style.width = `${Math.max(0.5, (profile.unlockedLevel / 1000) * 100)}%`;

    const grid = $('levelGrid');
    grid.innerHTML = '';
    for (let lvl = tier.min; lvl <= tier.max; lvl++) {
      const unlocked = lvl <= profile.unlockedLevel;
      const cleared = !!profile.clearedLevels[lvl];
      const elo = ChampionsData.getLevelElo(lvl);
      const reward = ChampionsData.getLevelReward(lvl);

      const card = document.createElement('div');
      card.className = 'lvl-card' + (cleared ? ' cleared' : '') + (!unlocked ? ' locked' : '');
      if (lvl === profile.unlockedLevel && !cleared) {
        card.style.borderColor = '#f59e0b';
      }
      card.innerHTML = `
        <div class="lvl-num">${cleared ? '✅ ' : !unlocked ? '🔒 ' : '▶️ '}${lvl}</div>
        <div class="lvl-elo">Elo ~${elo}</div>
        <div class="lvl-reward">🪙 +${reward.toLocaleString('uz-UZ')}</div>
      `;
      card.onclick = () => startBotLevel(lvl);
      grid.appendChild(card);
    }
  }

  // 15 World Champions View
  function renderChampionsView() {
    const grid = $('championsGrid');
    grid.innerHTML = '';
    ChampionsData.CHAMPIONS.forEach((c) => {
      const defeated = (profile.defeatedChampions || []).includes(c.id);
      const card = document.createElement('div');
      card.className = 'champ-card';
      card.innerHTML = `
        <div class="champ-top">
          <div class="champ-avatar" style="background:${c.color}22;border-color:${c.color};">${c.flag}</div>
          <div style="min-width:0;flex:1;">
            <span class="champ-badge">${defeated ? '✅ Yengilgan • ' : ''}${c.badge}</span>
            <div class="champ-name">${c.name}</div>
            <div class="champ-rating">FIDE ${c.rating} • ${c.country}</div>
          </div>
        </div>
        <div class="champ-desc">${c.description}</div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:4px;">
          <span style="font-weight:800;font-size:0.84rem;color:#fde68a;">🪙 +${c.rewardCoins.toLocaleString('uz-UZ')}</span>
          <button class="btn btn-primary btn-sm">⚔️ O'ynash</button>
        </div>
      `;
      card.querySelector('button').onclick = () => startChampionMatch(c.id);
      grid.appendChild(card);
    });
  }

  // Luxury Shop View
  function renderShopView() {
    $('shopTabBoards').className = 'btn ' + (shopTab === 'boards' ? 'btn-primary' : 'btn-secondary');
    $('shopTabPieces').className = 'btn ' + (shopTab === 'pieces' ? 'btn-primary' : 'btn-secondary');
    $('shopCoinBalance').textContent = (profile.coins || 0).toLocaleString('uz-UZ');

    const grid = $('shopGrid');
    grid.innerHTML = '';

    if (shopTab === 'boards') {
      ShopData.BOARD_THEMES.forEach((b) => {
        const owned = profile.ownedBoards.includes(b.id);
        const equipped = profile.equippedBoard === b.id;
        const card = document.createElement('div');
        card.className = 'shop-card' + (equipped ? ' equipped' : '');

        let previewSquares = '';
        for (let r = 0; r < 2; r++) {
          for (let f = 0; f < 4; f++) {
            const bg = ((r + f) & 1) === 0 ? b.light : b.dark;
            previewSquares += `<div style="background:${bg};"></div>`;
          }
        }

        card.innerHTML = `
          <div class="board-preview" style="border-color:${b.border};box-shadow:${b.glow || 'none'};">${previewSquares}</div>
          <span class="rarity-tag">${b.rarity}</span>
          <div style="font-weight:800;font-size:1rem;">${b.name}</div>
          <div style="font-size:0.8rem;color:var(--text-muted);flex:1;">${b.desc}</div>
          <button class="btn ${equipped ? 'btn-secondary' : owned ? 'btn-cyan' : 'btn-primary'} btn-sm" style="width:100%;">
            ${equipped ? '✅ Ishlatilmoqda' : owned ? 'Tanlash' : `🪙 ${b.price.toLocaleString('uz-UZ')} — Sotib olish`}
          </button>
        `;
        card.querySelector('button').onclick = () => {
          if (equipped) return;
          if (owned) {
            profile.equippedBoard = b.id;
            persistProfile();
            applyBoardTheme();
            renderShopView();
            showToast(`🎨 "${b.name}" doskasi tanlandi!`);
          } else {
            if (profile.coins < b.price) {
              showToast(`🪙 Coin yetarli emas! Yana ${(b.price - profile.coins).toLocaleString('uz-UZ')} coin kerak.`);
              return;
            }
            profile.coins -= b.price;
            profile.ownedBoards.push(b.id);
            profile.equippedBoard = b.id;
            persistProfile();
            SoundFX.coin();
            updateHeaderUI();
            applyBoardTheme();
            renderShopView();
            showToast(`🎉 "${b.name}" sotib olindi va o'rnatildi!`);
          }
        };
        grid.appendChild(card);
      });
    } else {
      ShopData.PIECE_SETS.forEach((ps) => {
        const owned = profile.ownedPieces.includes(ps.id);
        const equipped = profile.equippedPiece === ps.id;
        const card = document.createElement('div');
        card.className = 'shop-card' + (equipped ? ' equipped' : '');
        card.innerHTML = `
          <div class="pieces-preview">
            ${ShopData.renderPieceSVG('K', ps.id)}
            ${ShopData.renderPieceSVG('Q', ps.id)}
            ${ShopData.renderPieceSVG('n', ps.id)}
            ${ShopData.renderPieceSVG('r', ps.id)}
          </div>
          <span class="rarity-tag">${ps.rarity}</span>
          <div style="font-weight:800;font-size:1rem;">${ps.name}</div>
          <div style="font-size:0.8rem;color:var(--text-muted);flex:1;">${ps.desc}</div>
          <button class="btn ${equipped ? 'btn-secondary' : owned ? 'btn-cyan' : 'btn-primary'} btn-sm" style="width:100%;">
            ${equipped ? '✅ Ishlatilmoqda' : owned ? 'Tanlash' : `🪙 ${ps.price.toLocaleString('uz-UZ')} — Sotib olish`}
          </button>
        `;
        card.querySelector('button').onclick = () => {
          if (equipped) return;
          if (owned) {
            profile.equippedPiece = ps.id;
            persistProfile();
            renderBoard();
            renderShopView();
            showToast(`♞ "${ps.name}" figuralari tanlandi!`);
          } else {
            if (profile.coins < ps.price) {
              showToast(`🪙 Coin yetarli emas! Yana ${(ps.price - profile.coins).toLocaleString('uz-UZ')} coin kerak.`);
              return;
            }
            profile.coins -= ps.price;
            profile.ownedPieces.push(ps.id);
            profile.equippedPiece = ps.id;
            persistProfile();
            SoundFX.coin();
            updateHeaderUI();
            renderBoard();
            renderShopView();
            showToast(`🎉 "${ps.name}" sotib olindi va o'rnatildi!`);
          }
        };
        grid.appendChild(card);
      });
    }
  }

  function appendChat(name, text, isMe) {
    const box = $('chatMsgs');
    const div = document.createElement('div');
    div.style.color = isMe ? '#fde68a' : '#67e8f9';
    div.innerHTML = `<b>${name}:</b> `;
    const span = document.createElement('span');
    span.style.color = '#f1f5f9';
    span.textContent = text;
    div.appendChild(span);
    box.appendChild(div);
    box.scrollTop = box.scrollHeight;
  }

  async function shareUrl(customUrl, title) {
    const url = customUrl || location.href.split('?')[0];
    if (navigator.share) {
      try {
        await navigator.share({ title: title || 'Shaxmat Arena 2026', text: 'Shaxmat o\'ynaymizmi? Havoladan kiring!', url });
        return;
      } catch (e) {}
    }
    try {
      await navigator.clipboard.writeText(url);
      showToast('📋 Havola nusxalandi! Do\'stlaringizga yuboring.');
    } catch (e) {
      prompt('Havolani nusxalang:', url);
    }
  }

  // Bind all UI Events
  function bindEvents() {
    $('brandHomeBtn').onclick = () => switchView('play');
    $('coinPillBtn').onclick = () => switchView('shop');
    $('shareTopBtn').onclick = () => shareUrl();

    document.querySelectorAll('[data-view]').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });

    // Quick Mode Buttons
    $('qmBot').onclick = () => switchView('levels');
    $('qmChampions').onclick = () => switchView('champions');
    $('qmFriend').onclick = () => startFriendMatch();
    $('qmOnline').onclick = () => switchView('online');

    // Arena controls
    $('newGameBtn').onclick = () => {
      if (mode === 'online' && online.connected) {
        online.send({ type: 'rematch' });
        startOnlineMatch(online.myColor);
      } else if (mode === 'bot') {
        startBotLevel(currentLevel);
      } else if (mode === 'champion' && currentChampion) {
        startChampionMatch(currentChampion.id);
      } else {
        startFriendMatch();
      }
    };

    $('undoBtn').onclick = () => {
      if (mode === 'online') {
        showToast('Onlayn o\'yinda orqaga qaytarib bo\'lmaydi.');
        return;
      }
      if (isThinking) return;
      if (game.history.length === 0) return;
      if (mode === 'bot' || mode === 'champion') {
        ChessRules.undoMove(game);
        if (game.turn !== playerColor && game.history.length > 0) ChessRules.undoMove(game);
      } else {
        ChessRules.undoMove(game);
      }
      lastMove = game.history.length > 0
        ? { from: game.history[game.history.length - 1].move.from, to: game.history[game.history.length - 1].move.to }
        : null;
      selectedSq = -1;
      legalForSelected = [];
      gameOverHandled = false;
      renderBoard();
      saveActiveGameState();
    };

    $('flipBoardBtn').onclick = () => {
      flipped = !flipped;
      updateModeMetaUI();
      renderBoard();
    };

    $('resignBtn').onclick = () => {
      if (gameOverHandled) return;
      if (mode === 'online' && online.connected) {
        online.send({ type: 'resign' });
        finishGame(ChessRules.oppositeColor(online.myColor), 'resign', 'Siz taslim bo\'ldingiz.');
      } else {
        const loser = mode === 'friend' ? game.turn : playerColor;
        finishGame(ChessRules.oppositeColor(loser), 'resign', `${loser === 'w' ? 'Oq' : 'Qora'} taslim bo'ldi.`);
      }
    };

    $('timeControlSelect').onchange = () => {
      if (game.history.length === 0) {
        baseTimeSec = parseInt($('timeControlSelect').value, 10) || 0;
        clocks = { w: baseTimeSec, b: baseTimeSec };
        startClock();
      } else {
        showToast('Vaqt o\'zgarishi keyingi o\'yinda qo\'llanadi.');
      }
    };

    $('sideSelect').onchange = () => {
      if (mode === 'bot' || mode === 'champion') {
        if (mode === 'bot') startBotLevel(currentLevel);
        else if (currentChampion) startChampionMatch(currentChampion.id);
      }
    };

    // Level jump controls (strictly capped to unlockedLevel)
    const slider = $('levelSlider');
    const jumpIn = $('levelJumpInput');
    slider.oninput = () => { jumpIn.value = slider.value; };
    jumpIn.oninput = () => {
      const v = Math.max(1, Math.min(1000, parseInt(jumpIn.value, 10) || 1));
      slider.value = v;
    };
    $('playJumpLevelBtn').onclick = () => {
      const target = Math.max(1, Math.min(1000, parseInt(jumpIn.value, 10) || 1));
      startBotLevel(target);
    };

    // Online controls
    $('autoFlipCheck').checked = !!profile.autoFlipFriend;
    $('autoFlipCheck').onchange = () => {
      profile.autoFlipFriend = $('autoFlipCheck').checked;
      persistProfile();
    };
    $('startFriendBtn').onclick = startFriendMatch;

    $('createRoomBtn').onclick = async () => {
      const code = await online.createRoom(profile.user.name);
      $('createdRoomCode').textContent = code;
    };

    $('copyRoomLinkBtn').onclick = () => {
      const code = online.roomId || $('createdRoomCode').textContent;
      if (!code || code === '------') {
        showToast('Avval "Xona yaratish" tugmasini bosing!');
        return;
      }
      const link = `${location.href.split('?')[0]}?room=${encodeURIComponent(code)}`;
      shareUrl(link, `Shaxmat xonasi: ${code}`);
    };

    $('joinRoomBtn').onclick = async () => {
      const code = $('joinCodeInput').value.trim().toUpperCase();
      if (code.length < 3) {
        showToast('To\'g\'ri ID kod kiriting!');
        return;
      }
      await online.joinRoom(code, profile.user.name);
    };

    $('autoMatchBtn').onclick = async () => {
      $('cancelAutoBtn').classList.remove('hidden');
      await online.autoMatch(profile.user.name);
    };
    $('cancelAutoBtn').onclick = () => {
      online.disconnect();
      $('cancelAutoBtn').classList.add('hidden');
      $('autoMatchStatus').textContent = 'Qidiruv bekor qilindi.';
    };

    // Online chat
    const sendChat = () => {
      const inp = $('chatInput');
      const txt = inp.value.trim();
      if (!txt) return;
      online.send({ type: 'chat', name: profile.user.name, text: txt });
      appendChat('Siz', txt, true);
      inp.value = '';
    };
    $('chatSendBtn').onclick = sendChat;
    $('chatInput').onkeydown = (e) => { if (e.key === 'Enter') sendChat(); };

    // Shop tabs
    $('shopTabBoards').onclick = () => { shopTab = 'boards'; renderShopView(); };
    $('shopTabPieces').onclick = () => { shopTab = 'pieces'; renderShopView(); };

    // Game over modal
    $('goReplayBtn').onclick = () => {
      $('gameOverModal').classList.add('hidden');
      $('newGameBtn').click();
    };
    $('goCloseBtn').onclick = () => $('gameOverModal').classList.add('hidden');

    // Account modal
    $('accountBtn').onclick = () => {
      updateHeaderUI();
      const savedCfg = StorageSync.getFirebaseConfig();
      if (savedCfg) $('firebaseCfgInput').value = JSON.stringify(savedCfg, null, 2);
      $('accountModal').classList.remove('hidden');
    };
    $('closeAccountModal').onclick = () => $('accountModal').classList.add('hidden');

    $('saveNameBtn').onclick = () => {
      const n = $('playerNameInput').value.trim();
      if (!n) return;
      profile.user.name = n.slice(0, 28);
      persistProfile();
      updateHeaderUI();
      updateModeMetaUI();
      showToast('✅ Ism saqlandi!');
    };

    $('soundToggleCheck').onchange = () => {
      profile.soundEnabled = $('soundToggleCheck').checked;
      SoundFX.setEnabled(profile.soundEnabled);
      persistProfile();
    };

    $('googleSignInBtn').onclick = async () => {
      try {
        const res = await StorageSync.signInWithGoogle(profile);
        if (res.mode === 'firebase') {
          profile.user = res.user;
          const cloud = await StorageSync.pullCloudProfile(res.user.uid);
          if (cloud) profile = StorageSync.mergeProfiles(profile, cloud);
          persistProfile();
          updateHeaderUI();
          applyBoardTheme();
          renderBoard();
          showToast('✅ Google akkauntga muvaffaqiyatli kirdingiz!');
        } else {
          showToast('ℹ️ Haqiqiy Google kirish uchun pastdagi Firebase JSON sozlamasini kiriting.');
        }
      } catch (err) {
        showToast('❌ Google kirishda xato: ' + err.message);
      }
    };

    $('saveFirebaseBtn').onclick = async () => {
      try {
        const raw = $('firebaseCfgInput').value.trim();
        const cfg = JSON.parse(raw);
        if (!cfg.apiKey) throw new Error('apiKey topilmadi');
        StorageSync.saveFirebaseConfig(cfg);
        const ok = await StorageSync.initFirebaseIfConfigured();
        showToast(ok ? '✅ Firebase ulandi! Endi Google bilan kirishingiz mumkin.' : '⚠️ Firebase SDK yuklanmadi (internetni tekshiring).');
      } catch (e) {
        showToast('❌ Noto\'g\'ri JSON format: ' + e.message);
      }
    };

    $('exportSaveBtn').onclick = () => {
      const blob = new Blob([JSON.stringify(profile, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'shaxmat-arena-save.json';
      a.click();
      URL.revokeObjectURL(a.href);
    };

    $('importSaveBtn').onclick = () => $('importFileInput').click();
    $('importFileInput').onchange = (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const data = JSON.parse(reader.result);
          profile = StorageSync.mergeProfiles(profile, data);
          profile.unlockedLevel = Math.max(1, Math.min(1000, profile.unlockedLevel || 1));
          persistProfile();
          updateHeaderUI();
          applyBoardTheme();
          renderBoard();
          showToast('✅ Saqlangan ma\'lumotlar tiklandi!');
        } catch (err) {
          showToast('❌ Faylni o\'qishda xato.');
        }
      };
      reader.readAsText(file);
    };
  }

  // Deep links (?room=CODE or ?champ=ID)
  function checkUrlParams() {
    const params = new URLSearchParams(location.search);
    const room = params.get('room');
    const champ = params.get('champ');
    if (room) {
      switchView('online');
      $('joinCodeInput').value = room.toUpperCase();
      setTimeout(() => online.joinRoom(room, profile.user.name), 500);
      return true;
    }
    if (champ) {
      startChampionMatch(champ);
      return true;
    }
    return false;
  }

  // Bootstrap
  function init() {
    applyBoardTheme();
    updateHeaderUI();
    bindEvents();
    initWorker();

    StorageSync.onAuthStateChanged((fbUser, cloudData) => {
      if (fbUser) {
        profile.user = {
          uid: fbUser.uid,
          name: fbUser.displayName || profile.user.name,
          email: fbUser.email || '',
          photoURL: fbUser.photoURL || '',
          provider: 'google'
        };
        if (cloudData) profile = StorageSync.mergeProfiles(profile, cloudData);
        persistProfile(true);
        updateHeaderUI();
        applyBoardTheme();
        renderBoard();
      }
    });
    StorageSync.initFirebaseIfConfigured();

    if (!checkUrlParams()) {
      const restored = restoreActiveGameIfAny();
      if (!restored) {
        startBotLevel(profile.unlockedLevel);
      } else {
        updateModeMetaUI();
        renderBoard();
        startClock();
        if ((mode === 'bot' || mode === 'champion') && game.turn !== playerColor) {
          triggerAiMove();
        }
      }
    }

    // Register PWA Service Worker
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
