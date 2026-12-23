(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.ChessRules = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const FILES = 'abcdefgh';
  const RANKS = '87654321';

  const KNIGHT_OFFSETS = [
    [-2, -1], [-2, 1], [-1, -2], [-1, 2],
    [1, -2], [1, 2], [2, -1], [2, 1]
  ];
  const BISHOP_DIRS = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  const ROOK_DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  const KING_OFFSETS = [
    [-1, -1], [-1, 0], [-1, 1],
    [0, -1],           [0, 1],
    [1, -1],  [1, 0],  [1, 1]
  ];

  function isWhitePiece(p) {
    return p !== null && p >= 'A' && p <= 'Z';
  }

  function pieceColor(p) {
    if (!p) return null;
    return p >= 'A' && p <= 'Z' ? 'w' : 'b';
  }

  function oppositeColor(c) {
    return c === 'w' ? 'b' : 'w';
  }

  function squareToAlg(sq) {
    if (sq < 0 || sq > 63) return '-';
    return FILES[sq & 7] + RANKS[sq >> 3];
  }

  function algToSquare(alg) {
    if (!alg || alg.length < 2) return -1;
    const f = FILES.indexOf(alg[0].toLowerCase());
    const r = RANKS.indexOf(alg[1]);
    if (f === -1 || r === -1) return -1;
    return (r << 3) + f;
  }

  function createEmptyState() {
    return {
      board: new Array(64).fill(null),
      turn: 'w',
      castling: { K: false, Q: false, k: false, q: false },
      ep: -1,
      halfmove: 0,
      fullmove: 1,
      history: [],
      positionCounts: Object.create(null)
    };
  }

  function positionKey(state) {
    let b = '';
    let empty = 0;
    for (let i = 0; i < 64; i++) {
      const p = state.board[i];
      if (!p) {
        empty++;
      } else {
        if (empty > 0) {
          b += empty;
          empty = 0;
        }
        b += p;
      }
      if ((i & 7) === 7) {
        if (empty > 0) {
          b += empty;
          empty = 0;
        }
        if (i < 63) b += '/';
      }
    }
    let c = '';
    if (state.castling.K) c += 'K';
    if (state.castling.Q) c += 'Q';
    if (state.castling.k) c += 'k';
    if (state.castling.q) c += 'q';
    if (!c) c = '-';
    const epStr = state.ep === -1 ? '-' : squareToAlg(state.ep);
    return b + ' ' + state.turn + ' ' + c + ' ' + epStr;
  }

  function toFEN(state) {
    return positionKey(state) + ' ' + state.halfmove + ' ' + state.fullmove;
  }

  function loadFEN(state, fen) {
    const parts = (fen || START_FEN).trim().split(/\s+/);
    if (parts.length < 4) throw new Error('Invalid FEN: ' + fen);

    state.board.fill(null);
    const rows = parts[0].split('/');
    if (rows.length !== 8) throw new Error('Invalid FEN board rows');

    for (let r = 0; r < 8; r++) {
      let f = 0;
      for (let i = 0; i < rows[r].length; i++) {
        const ch = rows[r][i];
        if (ch >= '1' && ch <= '8') {
          f += parseInt(ch, 10);
        } else {
          if (f > 7) throw new Error('Invalid FEN file overflow');
          state.board[(r << 3) + f] = ch;
          f++;
        }
      }
      if (f !== 8) throw new Error('Invalid FEN row length');
    }

    state.turn = parts[1] === 'b' ? 'b' : 'w';
    const cast = parts[2] || '-';
    state.castling = {
      K: cast.indexOf('K') !== -1,
      Q: cast.indexOf('Q') !== -1,
      k: cast.indexOf('k') !== -1,
      q: cast.indexOf('q') !== -1
    };
    state.ep = parts[3] && parts[3] !== '-' ? algToSquare(parts[3]) : -1;
    state.halfmove = parts[4] ? parseInt(parts[4], 10) || 0 : 0;
    state.fullmove = parts[5] ? parseInt(parts[5], 10) || 1 : 1;
    state.history = [];
    state.positionCounts = Object.create(null);
    const key = positionKey(state);
    state.positionCounts[key] = 1;
    return state;
  }

  function createGame(fen) {
    const st = createEmptyState();
    return loadFEN(st, fen || START_FEN);
  }

  function cloneState(state) {
    const st = createEmptyState();
    st.board = state.board.slice();
    st.turn = state.turn;
    st.castling = { ...state.castling };
    st.ep = state.ep;
    st.halfmove = state.halfmove;
    st.fullmove = state.fullmove;
    st.history = state.history.map((h) => ({ ...h, castling: { ...h.castling } }));
    st.positionCounts = Object.assign(Object.create(null), state.positionCounts);
    return st;
  }

  function findKing(state, color) {
    const target = color === 'w' ? 'K' : 'k';
    for (let i = 0; i < 64; i++) {
      if (state.board[i] === target) return i;
    }
    return -1;
  }

  function isSquareAttacked(state, sq, byColor) {
    const r = sq >> 3;
    const f = sq & 7;
    const board = state.board;

    // Pawns
    if (byColor === 'w') {
      const pr = r + 1;
      if (pr < 8) {
        if (f > 0 && board[(pr << 3) + f - 1] === 'P') return true;
        if (f < 7 && board[(pr << 3) + f + 1] === 'P') return true;
      }
    } else {
      const pr = r - 1;
      if (pr >= 0) {
        if (f > 0 && board[(pr << 3) + f - 1] === 'p') return true;
        if (f < 7 && board[(pr << 3) + f + 1] === 'p') return true;
      }
    }

    // Knights
    const knight = byColor === 'w' ? 'N' : 'n';
    for (let i = 0; i < 8; i++) {
      const nr = r + KNIGHT_OFFSETS[i][0];
      const nf = f + KNIGHT_OFFSETS[i][1];
      if (nr >= 0 && nr < 8 && nf >= 0 && nf < 8) {
        if (board[(nr << 3) + nf] === knight) return true;
      }
    }

    // King
    const king = byColor === 'w' ? 'K' : 'k';
    for (let i = 0; i < 8; i++) {
      const kr = r + KING_OFFSETS[i][0];
      const kf = f + KING_OFFSETS[i][1];
      if (kr >= 0 && kr < 8 && kf >= 0 && kf < 8) {
        if (board[(kr << 3) + kf] === king) return true;
      }
    }

    // Diagonal sliders (Bishop / Queen)
    const bishop = byColor === 'w' ? 'B' : 'b';
    const queen = byColor === 'w' ? 'Q' : 'q';
    for (let d = 0; d < 4; d++) {
      const dr = BISHOP_DIRS[d][0];
      const df = BISHOP_DIRS[d][1];
      let cr = r + dr;
      let cf = f + df;
      while (cr >= 0 && cr < 8 && cf >= 0 && cf < 8) {
        const p = board[(cr << 3) + cf];
        if (p) {
          if (p === bishop || p === queen) return true;
          break;
        }
        cr += dr;
        cf += df;
      }
    }

    // Orthogonal sliders (Rook / Queen)
    const rook = byColor === 'w' ? 'R' : 'r';
    for (let d = 0; d < 4; d++) {
      const dr = ROOK_DIRS[d][0];
      const df = ROOK_DIRS[d][1];
      let cr = r + dr;
      let cf = f + df;
      while (cr >= 0 && cr < 8 && cf >= 0 && cf < 8) {
        const p = board[(cr << 3) + cf];
        if (p) {
          if (p === rook || p === queen) return true;
          break;
        }
        cr += dr;
        cf += df;
      }
    }

    return false;
  }

  function inCheck(state, color) {
    const c = color || state.turn;
    const kSq = findKing(state, c);
    if (kSq === -1) return false;
    return isSquareAttacked(state, kSq, oppositeColor(c));
  }

  function generatePseudoMoves(state, onlyFromSq) {
    const moves = [];
    const turn = state.turn;
    const enemy = oppositeColor(turn);
    const board = state.board;

    const startSq = onlyFromSq !== undefined && onlyFromSq !== null ? onlyFromSq : 0;
    const endSq = onlyFromSq !== undefined && onlyFromSq !== null ? onlyFromSq : 63;

    for (let sq = startSq; sq <= endSq; sq++) {
      const p = board[sq];
      if (!p || pieceColor(p) !== turn) continue;
      const type = p.toUpperCase();
      const r = sq >> 3;
      const f = sq & 7;

      if (type === 'P') {
        const dir = turn === 'w' ? -1 : 1;
        const startRank = turn === 'w' ? 6 : 1;
        const promoRank = turn === 'w' ? 0 : 7;
        const oneSq = ((r + dir) << 3) + f;

        if (r + dir >= 0 && r + dir < 8 && !board[oneSq]) {
          if (r + dir === promoRank) {
            const promos = turn === 'w' ? ['Q', 'R', 'B', 'N'] : ['q', 'r', 'b', 'n'];
            for (let i = 0; i < 4; i++) {
              moves.push({ from: sq, to: oneSq, piece: p, captured: null, promotion: promos[i], flags: 'p' });
            }
          } else {
            moves.push({ from: sq, to: oneSq, piece: p, captured: null, promotion: null, flags: 'n' });
            if (r === startRank) {
              const twoSq = ((r + dir * 2) << 3) + f;
              if (!board[twoSq]) {
                moves.push({ from: sq, to: twoSq, piece: p, captured: null, promotion: null, flags: 'b' });
              }
            }
          }
        }

        // Captures + En Passant
        for (let df = -1; df <= 1; df += 2) {
          const nf = f + df;
          const nr = r + dir;
          if (nf < 0 || nf > 7 || nr < 0 || nr > 7) continue;
          const capSq = (nr << 3) + nf;
          const target = board[capSq];
          if (target && pieceColor(target) === enemy) {
            if (nr === promoRank) {
              const promos = turn === 'w' ? ['Q', 'R', 'B', 'N'] : ['q', 'r', 'b', 'n'];
              for (let i = 0; i < 4; i++) {
                moves.push({ from: sq, to: capSq, piece: p, captured: target, promotion: promos[i], flags: 'cp' });
              }
            } else {
              moves.push({ from: sq, to: capSq, piece: p, captured: target, promotion: null, flags: 'c' });
            }
          } else if (capSq === state.ep) {
            const epPawnSq = (r << 3) + nf;
            moves.push({
              from: sq,
              to: capSq,
              piece: p,
              captured: board[epPawnSq],
              promotion: null,
              flags: 'e',
              epPawnSq: epPawnSq
            });
          }
        }
      } else if (type === 'N') {
        for (let i = 0; i < 8; i++) {
          const nr = r + KNIGHT_OFFSETS[i][0];
          const nf = f + KNIGHT_OFFSETS[i][1];
          if (nr < 0 || nr > 7 || nf < 0 || nf > 7) continue;
          const to = (nr << 3) + nf;
          const target = board[to];
          if (!target) {
            moves.push({ from: sq, to: to, piece: p, captured: null, promotion: null, flags: 'n' });
          } else if (pieceColor(target) === enemy) {
            moves.push({ from: sq, to: to, piece: p, captured: target, promotion: null, flags: 'c' });
          }
        }
      } else if (type === 'B' || type === 'R' || type === 'Q') {
        const dirs = type === 'B' ? BISHOP_DIRS : type === 'R' ? ROOK_DIRS : BISHOP_DIRS.concat(ROOK_DIRS);
        for (let d = 0; d < dirs.length; d++) {
          const dr = dirs[d][0];
          const df = dirs[d][1];
          let nr = r + dr;
          let nf = f + df;
          while (nr >= 0 && nr < 8 && nf >= 0 && nf < 8) {
            const to = (nr << 3) + nf;
            const target = board[to];
            if (!target) {
              moves.push({ from: sq, to: to, piece: p, captured: null, promotion: null, flags: 'n' });
            } else {
              if (pieceColor(target) === enemy) {
                moves.push({ from: sq, to: to, piece: p, captured: target, promotion: null, flags: 'c' });
              }
              break;
            }
            nr += dr;
            nf += df;
          }
        }
      } else if (type === 'K') {
        for (let i = 0; i < 8; i++) {
          const nr = r + KING_OFFSETS[i][0];
          const nf = f + KING_OFFSETS[i][1];
          if (nr < 0 || nr > 7 || nf < 0 || nf > 7) continue;
          const to = (nr << 3) + nf;
          const target = board[to];
          if (!target) {
            moves.push({ from: sq, to: to, piece: p, captured: null, promotion: null, flags: 'n' });
          } else if (pieceColor(target) === enemy) {
            moves.push({ from: sq, to: to, piece: p, captured: target, promotion: null, flags: 'c' });
          }
        }

        // Castling
        if (turn === 'w' && sq === 60) {
          if (
            state.castling.K &&
            board[63] === 'R' &&
            !board[61] &&
            !board[62] &&
            !isSquareAttacked(state, 60, 'b') &&
            !isSquareAttacked(state, 61, 'b') &&
            !isSquareAttacked(state, 62, 'b')
          ) {
            moves.push({ from: 60, to: 62, piece: p, captured: null, promotion: null, flags: 'k' });
          }
          if (
            state.castling.Q &&
            board[56] === 'R' &&
            !board[59] &&
            !board[58] &&
            !board[57] &&
            !isSquareAttacked(state, 60, 'b') &&
            !isSquareAttacked(state, 59, 'b') &&
            !isSquareAttacked(state, 58, 'b')
          ) {
            moves.push({ from: 60, to: 58, piece: p, captured: null, promotion: null, flags: 'q' });
          }
        } else if (turn === 'b' && sq === 4) {
          if (
            state.castling.k &&
            board[7] === 'r' &&
            !board[5] &&
            !board[6] &&
            !isSquareAttacked(state, 4, 'w') &&
            !isSquareAttacked(state, 5, 'w') &&
            !isSquareAttacked(state, 6, 'w')
          ) {
            moves.push({ from: 4, to: 6, piece: p, captured: null, promotion: null, flags: 'k' });
          }
          if (
            state.castling.q &&
            board[0] === 'r' &&
            !board[3] &&
            !board[2] &&
            !board[1] &&
            !isSquareAttacked(state, 4, 'w') &&
            !isSquareAttacked(state, 3, 'w') &&
            !isSquareAttacked(state, 2, 'w')
          ) {
            moves.push({ from: 4, to: 2, piece: p, captured: null, promotion: null, flags: 'q' });
          }
        }
      }
    }

    return moves;
  }

  function applyMoveRaw(state, move) {
    const board = state.board;
    const prevCastling = { ...state.castling };
    const prevEp = state.ep;
    const prevHalf = state.halfmove;
    const prevFull = state.fullmove;
    const turn = state.turn;

    board[move.to] = move.promotion || move.piece;
    board[move.from] = null;

    if (move.flags === 'e') {
      board[move.epPawnSq] = null;
    } else if (move.flags === 'k') {
      if (turn === 'w') {
        board[61] = 'R';
        board[63] = null;
      } else {
        board[5] = 'r';
        board[7] = null;
      }
    } else if (move.flags === 'q') {
      if (turn === 'w') {
        board[59] = 'R';
        board[56] = null;
      } else {
        board[3] = 'r';
        board[0] = null;
      }
    }

    // Update castling rights
    if (move.piece === 'K') {
      state.castling.K = false;
      state.castling.Q = false;
    } else if (move.piece === 'k') {
      state.castling.k = false;
      state.castling.q = false;
    }
    if (move.from === 63 || move.to === 63) state.castling.K = false;
    if (move.from === 56 || move.to === 56) state.castling.Q = false;
    if (move.from === 7 || move.to === 7) state.castling.k = false;
    if (move.from === 0 || move.to === 0) state.castling.q = false;

    // En passant square
    if (move.flags === 'b') {
      state.ep = (move.from + move.to) >> 1;
    } else {
      state.ep = -1;
    }

    // Clocks
    if (move.piece.toUpperCase() === 'P' || move.captured) {
      state.halfmove = 0;
    } else {
      state.halfmove++;
    }
    if (turn === 'b') state.fullmove++;
    state.turn = oppositeColor(turn);

    return {
      move: move,
      castling: prevCastling,
      ep: prevEp,
      halfmove: prevHalf,
      fullmove: prevFull
    };
  }

  function revertMoveRaw(state, undo) {
    const move = undo.move;
    const board = state.board;
    const prevTurn = oppositeColor(state.turn);
    state.turn = prevTurn;
    state.castling = undo.castling;
    state.ep = undo.ep;
    state.halfmove = undo.halfmove;
    state.fullmove = undo.fullmove;

    board[move.from] = move.piece;
    board[move.to] = move.flags === 'e' ? null : move.captured;

    if (move.flags === 'e') {
      board[move.epPawnSq] = move.captured;
    } else if (move.flags === 'k') {
      if (prevTurn === 'w') {
        board[63] = 'R';
        board[61] = null;
      } else {
        board[7] = 'r';
        board[5] = null;
      }
    } else if (move.flags === 'q') {
      if (prevTurn === 'w') {
        board[56] = 'R';
        board[59] = null;
      } else {
        board[0] = 'r';
        board[3] = null;
      }
    }
  }

  function generateLegalMoves(state, onlyFromSq) {
    const pseudo = generatePseudoMoves(state, onlyFromSq);
    const legal = [];
    const movingColor = state.turn;
    for (let i = 0; i < pseudo.length; i++) {
      const m = pseudo[i];
      const undo = applyMoveRaw(state, m);
      const illegal = inCheck(state, movingColor);
      revertMoveRaw(state, undo);
      if (!illegal) legal.push(m);
    }
    return legal;
  }

  function computeSAN(state, move, allLegalMoves) {
    if (move.flags === 'k') return 'O-O';
    if (move.flags === 'q') return 'O-O-O';

    const type = move.piece.toUpperCase();
    let san = '';
    if (type !== 'P') {
      san += type;
      let sameFile = false;
      let sameRank = false;
      let ambig = false;
      const fromR = move.from >> 3;
      const fromF = move.from & 7;
      for (let i = 0; i < allLegalMoves.length; i++) {
        const other = allLegalMoves[i];
        if (other.from !== move.from && other.to === move.to && other.piece === move.piece) {
          ambig = true;
          if ((other.from & 7) === fromF) sameFile = true;
          if ((other.from >> 3) === fromR) sameRank = true;
        }
      }
      if (ambig) {
        if (!sameFile) san += FILES[fromF];
        else if (!sameRank) san += RANKS[fromR];
        else san += squareToAlg(move.from);
      }
    } else if (move.captured) {
      san += FILES[move.from & 7];
    }

    if (move.captured) san += 'x';
    san += squareToAlg(move.to);
    if (move.promotion) san += '=' + move.promotion.toUpperCase();
    return san;
  }

  function makeMove(state, moveInput) {
    const fromSq = typeof moveInput.from === 'string' ? algToSquare(moveInput.from) : moveInput.from;
    const toSq = typeof moveInput.to === 'string' ? algToSquare(moveInput.to) : moveInput.to;
    const promo = moveInput.promotion ? moveInput.promotion.toUpperCase() : null;

    const allLegal = generateLegalMoves(state);
    let chosen = null;
    for (let i = 0; i < allLegal.length; i++) {
      const m = allLegal[i];
      if (m.from === fromSq && m.to === toSq) {
        if (!m.promotion || !promo || m.promotion.toUpperCase() === promo) {
          chosen = m;
          break;
        }
      }
    }
    if (!chosen) return null;

    let san = computeSAN(state, chosen, allLegal);
    const undo = applyMoveRaw(state, chosen);

    const oppInCheck = inCheck(state, state.turn);
    const oppMoves = generateLegalMoves(state);
    if (oppInCheck) {
      san += oppMoves.length === 0 ? '#' : '+';
    }

    const posKey = positionKey(state);
    state.positionCounts[posKey] = (state.positionCounts[posKey] || 0) + 1;

    const record = {
      ...undo,
      san: san,
      uci: moveToUci(chosen),
      posKey: posKey
    };
    state.history.push(record);
    return record;
  }

  function undoMove(state) {
    if (state.history.length === 0) return null;
    const rec = state.history.pop();
    if (rec.posKey && state.positionCounts[rec.posKey]) {
      state.positionCounts[rec.posKey]--;
    }
    revertMoveRaw(state, rec);
    return rec;
  }

  function isInsufficientMaterial(state) {
    const pieces = [];
    for (let i = 0; i < 64; i++) {
      const p = state.board[i];
      if (p && p !== 'K' && p !== 'k') {
        pieces.push({ p: p, sq: i });
      }
    }
    if (pieces.length === 0) return true;
    if (pieces.length === 1) {
      const t = pieces[0].p.toUpperCase();
      return t === 'N' || t === 'B';
    }
    if (pieces.length === 2) {
      const a = pieces[0];
      const b = pieces[1];
      if (a.p.toUpperCase() === 'B' && b.p.toUpperCase() === 'B') {
        const colorA = ((a.sq >> 3) + (a.sq & 7)) & 1;
        const colorB = ((b.sq >> 3) + (b.sq & 7)) & 1;
        return colorA === colorB;
      }
    }
    return false;
  }

  function getGameStatus(state) {
    const turn = state.turn;
    const check = inCheck(state, turn);
    const checkSq = check ? findKing(state, turn) : -1;
    const legal = generateLegalMoves(state);

    if (legal.length === 0) {
      if (check) {
        return {
          over: true,
          result: turn === 'w' ? '0-1' : '1-0',
          winner: oppositeColor(turn),
          reason: 'checkmate',
          inCheck: true,
          checkSq: checkSq
        };
      }
      return {
        over: true,
        result: '1/2-1/2',
        winner: null,
        reason: 'stalemate',
        inCheck: false,
        checkSq: -1
      };
    }

    const posKey = positionKey(state);
    if ((state.positionCounts[posKey] || 0) >= 3) {
      return {
        over: true,
        result: '1/2-1/2',
        winner: null,
        reason: 'threefold',
        inCheck: check,
        checkSq: checkSq
      };
    }

    if (state.halfmove >= 100) {
      return {
        over: true,
        result: '1/2-1/2',
        winner: null,
        reason: 'fifty',
        inCheck: check,
        checkSq: checkSq
      };
    }

    if (isInsufficientMaterial(state)) {
      return {
        over: true,
        result: '1/2-1/2',
        winner: null,
        reason: 'insufficient',
        inCheck: check,
        checkSq: checkSq
      };
    }

    return {
      over: false,
      result: null,
      winner: null,
      reason: null,
      inCheck: check,
      checkSq: checkSq
    };
  }

  function moveToUci(move) {
    return squareToAlg(move.from) + squareToAlg(move.to) + (move.promotion ? move.promotion.toLowerCase() : '');
  }

  function uciToMove(state, uci) {
    if (!uci || uci.length < 4) return null;
    const from = algToSquare(uci.slice(0, 2));
    const to = algToSquare(uci.slice(2, 4));
    const promotion = uci.length >= 5 ? uci[4].toLowerCase() : null;
    const legal = generateLegalMoves(state, from);
    for (let i = 0; i < legal.length; i++) {
      const m = legal[i];
      if (m.to === to && (!m.promotion || !promotion || m.promotion.toLowerCase() === promotion)) {
        return m;
      }
    }
    return null;
  }

  function perft(state, depth) {
    if (depth === 0) return 1;
    const moves = generateLegalMoves(state);
    if (depth === 1) return moves.length;
    let nodes = 0;
    for (let i = 0; i < moves.length; i++) {
      const undo = applyMoveRaw(state, moves[i]);
      nodes += perft(state, depth - 1);
      revertMoveRaw(state, undo);
    }
    return nodes;
  }

  return {
    START_FEN,
    createGame,
    cloneState,
    loadFEN,
    toFEN,
    positionKey,
    squareToAlg,
    algToSquare,
    isWhitePiece,
    pieceColor,
    oppositeColor,
    isSquareAttacked,
    inCheck,
    findKing,
    generateLegalMoves,
    makeMove,
    undoMove,
    getGameStatus,
    moveToUci,
    uciToMove,
    perft
  };
});
