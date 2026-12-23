'use strict';

importScripts('./chess-rules.js', './champions-data.js');

const INF = 1000000;
const MATE = 900000;

// Piece codes: 0 empty, 1..6 white P,N,B,R,Q,K, -1..-6 black p,n,b,r,q,k
const PIECE_MAP = {
  P: 1, N: 2, B: 3, R: 4, Q: 5, K: 6,
  p: -1, n: -2, b: -3, r: -4, q: -5, k: -6
};
const CODE_TO_CHAR = ['', 'P', 'N', 'B', 'R', 'Q', 'K'];

// PeSTO Tapered Evaluation Tables (from White's perspective, sq 0 = a8 .. 63 = h1)
const MG_VAL = [0, 82, 337, 365, 477, 1025, 0];
const EG_VAL = [0, 94, 281, 297, 512, 936, 0];
const PHASE_WEIGHT = [0, 0, 1, 1, 2, 4, 0];

const MG_PST = [
  null,
  // Pawn
  [
      0,   0,   0,   0,   0,   0,   0,   0,
     98, 134,  61,  95,  68, 126,  34, -11,
     -6,   7,  26,  31,  65,  56,  25, -20,
    -14,  13,   6,  21,  23,  12,  17, -23,
    -27,  -2,  -5,  12,  17,   6,  10, -25,
    -26,  -4,  -4, -10,   3,   3,  33, -12,
    -35,  -1, -20, -23, -15,  24,  38, -22,
      0,   0,   0,   0,   0,   0,   0,   0
  ],
  // Knight
  [
    -167, -89, -34, -49,  61, -97, -15, -107,
     -73, -41,  72,  36,  23,  62,   7,  -17,
     -47,  60,  37,  65,  84, 129,  73,   44,
      -9,  17,  19,  53,  37,  69,  18,   22,
     -13,   4,  16,  13,  28,  19,  21,   -8,
     -23,  -9,  12,  10,  19,  17,  25,  -16,
     -29, -53, -12,  -3,  -1,  18, -14,  -19,
    -105, -21, -58, -33, -17, -28, -19,  -23
  ],
  // Bishop
  [
    -29,   4, -82, -37, -25, -42,   7,  -8,
    -26,  16, -18, -13,  30,  59,  18, -47,
    -16,  37,  43,  40,  35,  50,  37,  -2,
     -4,   5,  19,  50,  37,  37,   7,  -2,
     -6,  13,  13,  26,  34,  12,  10,   4,
      0,  15,  15,  15,  14,  27,  18,  10,
      4,  15,  16,   0,   7,  21,  33,   1,
    -33,  -3, -14, -21, -13, -12, -39, -21
  ],
  // Rook
  [
     32,  42,  32,  51, 63,  9,  31,  43,
     27,  32,  58,  62, 80, 67,  26,  44,
     -5,  19,  26,  36, 17, 45,  61,  16,
    -24, -11,   7,  26, 24, 35,  -8, -20,
    -36, -26, -12,  -1,  9, -7,   6, -23,
    -45, -25, -16, -17,  3,  0,  -5, -33,
    -44, -16, -20,  -9, -1, 11,  -6, -71,
    -19, -13,   1,  17, 16,  7, -37, -26
  ],
  // Queen
  [
    -28,   0,  29,  12,  59,  44,  43,  45,
    -24, -39,  -5,   1, -16,  57,  28,  54,
    -13, -17,   7,   8,  29,  56,  47,  57,
    -27, -27, -16, -16,  -1,  17,  -2,   1,
     -9, -26,  -9, -10,  -2,  -4,   3,  -3,
    -14,   2, -11,  -2,  -5,   2,  14,   5,
    -35,  -8,  11,   2,   8,  15,  -3,   1,
     -1, -18,  -9,  10, -15, -25, -31, -50
  ],
  // King
  [
    -65,  23,  16, -15, -56, -34,   2,  13,
     29,  -1, -20,  -7,  -8,  -4, -38, -29,
     -9,  24,   2, -16, -20,   6,  22, -22,
    -17, -20, -12, -27, -30, -25, -14, -36,
    -49,  -1, -27, -39, -46, -44, -33, -51,
    -14, -14, -22, -46, -44, -30, -15, -27,
      1,   7,  -8, -64, -43, -16,   9,   8,
    -15,  36,  12, -54,   8, -28,  24,  14
  ]
];

const EG_PST = [
  null,
  // Pawn
  [
      0,   0,   0,   0,   0,   0,   0,   0,
    178, 173, 158, 134, 147, 132, 165, 187,
     94, 100,  85,  67,  56,  53,  82,  84,
     32,  24,  13,   5,  -2,   4,  17,  17,
     13,   9,  -3,  -7,  -7,  -8,   3,  -1,
      4,   7,  -6,   1,   0,  -5,  -1,  -8,
     13,   8,   8,  10,  13,   0,   2,  -7,
      0,   0,   0,   0,   0,   0,   0,   0
  ],
  // Knight
  [
    -58, -38, -13, -28, -31, -27, -63, -99,
    -25,  -8, -25,  -2,  -9, -25, -24, -52,
    -24, -20,  10,   9,  -1,  -9, -19, -41,
    -17,   3,  22,  22,  22,  11,   8, -18,
    -18,  -6,  16,  25,  16,  17,   4, -18,
    -23,  -3,  -1,  15,  10,  -3, -20, -22,
    -42, -20, -10,  -5,  -2, -20, -23, -44,
    -29, -51, -23, -15, -22, -18, -50, -64
  ],
  // Bishop
  [
    -14, -21, -11,  -8, -7,  -9, -17, -24,
     -8,  -4,   7, -12, -3, -13,  -4, -14,
      2,  -8,   0,  -1, -2,   6,   0,   4,
     -3,   9,  12,   9, 14,  10,   3,   2,
     -6,   3,  13,  19,  7,  10,  -3,  -9,
    -12,  -3,   8,  10, 13,   3,  -7, -15,
    -14, -18,  -7,  -1,  4,  -9, -15, -27,
    -23,  -9, -23,  -5, -9, -16,  -5, -17
  ],
  // Rook
  [
    13, 10, 18, 15, 12,  12,   8,   5,
    11, 13, 13, 11, -3,   3,   8,   3,
     7,  7,  7,  5,  4,  -3,  -5,  -3,
     4,  3, 13,  1,  2,   1,  -1,   2,
     3,  5,  8,  4, -5,  -6,  -8, -11,
    -4,  0, -5, -1, -7, -12,  -8, -16,
    -6, -6,  0,  2, -9,  -9, -11,  -3,
    -9,  2,  3, -1, -5, -13,   4, -20
  ],
  // Queen
  [
     -9,  22,  22,  27,  27,  19,  10,  20,
    -17,  20,  32,  41,  58,  25,  30,   0,
    -20,   6,   9,  49,  47,  35,  19,   9,
      3,  22,  24,  45,  57,  40,  57,  36,
    -18,  28,  19,  47,  31,  34,  39,  23,
    -16, -27,  15,   6,   9,  17,  10,   5,
    -22, -23, -30, -16, -16, -23, -36, -32,
    -33, -28, -22, -43,  -5, -32, -20, -41
  ],
  // King
  [
    -74, -35, -18, -18, -11,  15,   4, -17,
    -12,  17,  14,  17,  17,  38,  23,  11,
     10,  17,  23,  15,  20,  45,  44,  13,
     -8,  22,  24,  27,  26,  33,  26,   3,
    -18,  -4,  21,  24,  27,  23,   9, -11,
    -19,  -3,  11,  21,  23,  16,   7,  -9,
    -27, -11,   4,  13,  14,   4,  -5, -17,
    -53, -34, -21, -11, -28, -14, -24, -43
  ]
];

// Deterministic PRNG for Zobrist hashing
let zSeed = 0x9e3779b9;
function nextRand32() {
  zSeed ^= zSeed << 13;
  zSeed ^= zSeed >>> 17;
  zSeed ^= zSeed << 5;
  return zSeed >>> 0;
}

// 13 piece states (index = piece + 6) x 64 squares -> hi & lo 32-bit
const Z_PIECE_HI = new Uint32Array(13 * 64);
const Z_PIECE_LO = new Uint32Array(13 * 64);
for (let i = 0; i < 13 * 64; i++) {
  Z_PIECE_HI[i] = nextRand32();
  Z_PIECE_LO[i] = nextRand32();
}
const Z_TURN_HI = nextRand32();
const Z_TURN_LO = nextRand32();
const Z_CASTLE_HI = new Uint32Array(16);
const Z_CASTLE_LO = new Uint32Array(16);
for (let i = 0; i < 16; i++) {
  Z_CASTLE_HI[i] = nextRand32();
  Z_CASTLE_LO[i] = nextRand32();
}
const Z_EP_HI = new Uint32Array(9);
const Z_EP_LO = new Uint32Array(9);
for (let i = 0; i < 9; i++) {
  Z_EP_HI[i] = nextRand32();
  Z_EP_LO[i] = nextRand32();
}

// Transposition Table (131,072 entries)
const TT_SIZE = 1 << 17;
const TT_MASK = TT_SIZE - 1;
const ttKeyHi = new Uint32Array(TT_SIZE);
const ttKeyLo = new Uint32Array(TT_SIZE);
const ttScore = new Int32Array(TT_SIZE);
const ttMove = new Int32Array(TT_SIZE); // packed: from | (to << 6) | (promo << 12)
const ttDepth = new Int8Array(TT_SIZE);
const ttFlag = new Uint8Array(TT_SIZE); // 0=empty, 1=EXACT, 2=LOWER, 3=UPPER

const TT_EXACT = 1;
const TT_LOWER = 2;
const TT_UPPER = 3;

// Killer & History tables
const MAX_PLY = 64;
const killer1 = new Int32Array(MAX_PLY);
const killer2 = new Int32Array(MAX_PLY);
const historyTable = new Int32Array(64 * 64);

const KNIGHT_D = [-17, -15, -10, -6, 6, 10, 15, 17];
const KNIGHT_DR = [-2, -2, -1, -1, 1, 1, 2, 2];
const KNIGHT_DF = [-1, 1, -2, 2, -2, 2, -1, 1];
const BISHOP_D = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
const ROOK_D = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const KING_D = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];

function packMove(from, to, promo) {
  return from | (to << 6) | (promo << 12);
}

// Engine state
const board = new Int8Array(64);
let side = 1; // 1 = white, -1 = black
let castle = 0; // bit 0: K, 1: Q, 2: k, 3: q
let epSq = -1;
let halfmove = 0;
let hashHi = 0;
let hashLo = 0;

// Undo stack
const undoStack = new Array(256);
for (let i = 0; i < 256; i++) {
  undoStack[i] = {
    from: 0, to: 0, piece: 0, captured: 0, promo: 0, flags: 0, epPawnSq: -1,
    castle: 0, epSq: -1, halfmove: 0, hashHi: 0, hashLo: 0
  };
}
let undoTop = 0;
let nodesSearched = 0;
let searchDeadline = 0;
let searchAborted = false;
let currentStyle = { aggression: 15, solidity: 15, tactical: 85, endgameSkill: 85, chaos: 10 };

function loadStateFromRules(st) {
  board.fill(0);
  for (let i = 0; i < 64; i++) {
    const ch = st.board[i];
    if (ch) board[i] = PIECE_MAP[ch] || 0;
  }
  side = st.turn === 'w' ? 1 : -1;
  castle = (st.castling.K ? 1 : 0) | (st.castling.Q ? 2 : 0) | (st.castling.k ? 4 : 0) | (st.castling.q ? 8 : 0);
  epSq = st.ep;
  halfmove = st.halfmove;
  undoTop = 0;
  recomputeHash();
}

function recomputeHash() {
  let hi = 0;
  let lo = 0;
  for (let sq = 0; sq < 64; sq++) {
    const p = board[sq];
    if (p !== 0) {
      const idx = (p + 6) * 64 + sq;
      hi ^= Z_PIECE_HI[idx];
      lo ^= Z_PIECE_LO[idx];
    }
  }
  if (side === -1) {
    hi ^= Z_TURN_HI;
    lo ^= Z_TURN_LO;
  }
  hi ^= Z_CASTLE_HI[castle];
  lo ^= Z_CASTLE_LO[castle];
  const epIdx = epSq === -1 ? 8 : (epSq & 7);
  hi ^= Z_EP_HI[epIdx];
  lo ^= Z_EP_LO[epIdx];
  hashHi = hi >>> 0;
  hashLo = lo >>> 0;
}

function isAttacked(sq, bySide) {
  const r = sq >> 3;
  const f = sq & 7;
  // Pawns
  const pawn = bySide;
  const pr = bySide === 1 ? r + 1 : r - 1;
  if (pr >= 0 && pr < 8) {
    if (f > 0 && board[(pr << 3) + f - 1] === pawn) return true;
    if (f < 7 && board[(pr << 3) + f + 1] === pawn) return true;
  }
  // Knights
  const knight = 2 * bySide;
  for (let i = 0; i < 8; i++) {
    const nr = r + KNIGHT_DR[i];
    const nf = f + KNIGHT_DF[i];
    if (nr >= 0 && nr < 8 && nf >= 0 && nf < 8 && board[(nr << 3) + nf] === knight) return true;
  }
  // King
  const king = 6 * bySide;
  for (let i = 0; i < 8; i++) {
    const nr = r + KING_D[i][0];
    const nf = f + KING_D[i][1];
    if (nr >= 0 && nr < 8 && nf >= 0 && nf < 8 && board[(nr << 3) + nf] === king) return true;
  }
  // Bishop / Queen
  const bishop = 3 * bySide;
  const queen = 5 * bySide;
  for (let d = 0; d < 4; d++) {
    const dr = BISHOP_D[d][0];
    const df = BISHOP_D[d][1];
    let nr = r + dr;
    let nf = f + df;
    while (nr >= 0 && nr < 8 && nf >= 0 && nf < 8) {
      const p = board[(nr << 3) + nf];
      if (p !== 0) {
        if (p === bishop || p === queen) return true;
        break;
      }
      nr += dr;
      nf += df;
    }
  }
  // Rook / Queen
  const rook = 4 * bySide;
  for (let d = 0; d < 4; d++) {
    const dr = ROOK_D[d][0];
    const df = ROOK_D[d][1];
    let nr = r + dr;
    let nf = f + df;
    while (nr >= 0 && nr < 8 && nf >= 0 && nf < 8) {
      const p = board[(nr << 3) + nf];
      if (p !== 0) {
        if (p === rook || p === queen) return true;
        break;
      }
      nr += dr;
      nf += df;
    }
  }
  return false;
}

function findKingSq(s) {
  const target = 6 * s;
  for (let i = 0; i < 64; i++) {
    if (board[i] === target) return i;
  }
  return -1;
}

// Move flags: 0=normal, 1=double pawn, 2=ep, 3=castleK, 4=castleQ
function genMoves(capturesOnly) {
  const list = [];
  const s = side;
  for (let sq = 0; sq < 64; sq++) {
    const p = board[sq];
    if (p === 0 || (p > 0 ? 1 : -1) !== s) continue;
    const type = p > 0 ? p : -p;
    const r = sq >> 3;
    const f = sq & 7;

    if (type === 1) {
      const dir = s === 1 ? -1 : 1;
      const startR = s === 1 ? 6 : 1;
      const promoR = s === 1 ? 0 : 7;
      const nr = r + dir;
      if (nr >= 0 && nr < 8) {
        const one = (nr << 3) + f;
        if (board[one] === 0) {
          if (nr === promoR) {
            list.push({ from: sq, to: one, promo: 5 * s, flags: 0, cap: 0 });
            if (!capturesOnly) {
              list.push({ from: sq, to: one, promo: 2 * s, flags: 0, cap: 0 });
              list.push({ from: sq, to: one, promo: 4 * s, flags: 0, cap: 0 });
              list.push({ from: sq, to: one, promo: 3 * s, flags: 0, cap: 0 });
            }
          } else if (!capturesOnly) {
            list.push({ from: sq, to: one, promo: 0, flags: 0, cap: 0 });
            if (r === startR) {
              const two = ((r + dir * 2) << 3) + f;
              if (board[two] === 0) {
                list.push({ from: sq, to: two, promo: 0, flags: 1, cap: 0 });
              }
            }
          }
        }
        for (let df = -1; df <= 1; df += 2) {
          const nf = f + df;
          if (nf < 0 || nf > 7) continue;
          const capSq = (nr << 3) + nf;
          const target = board[capSq];
          if (target !== 0 && (target > 0 ? 1 : -1) === -s) {
            if (nr === promoR) {
              list.push({ from: sq, to: capSq, promo: 5 * s, flags: 0, cap: target });
              if (!capturesOnly) {
                list.push({ from: sq, to: capSq, promo: 2 * s, flags: 0, cap: target });
              }
            } else {
              list.push({ from: sq, to: capSq, promo: 0, flags: 0, cap: target });
            }
          } else if (capSq === epSq) {
            const epPawn = (r << 3) + nf;
            list.push({ from: sq, to: capSq, promo: 0, flags: 2, cap: board[epPawn], epPawnSq: epPawn });
          }
        }
      }
    } else if (type === 2) {
      for (let i = 0; i < 8; i++) {
        const nr = r + KNIGHT_DR[i];
        const nf = f + KNIGHT_DF[i];
        if (nr < 0 || nr > 7 || nf < 0 || nf > 7) continue;
        const to = (nr << 3) + nf;
        const t = board[to];
        if (t === 0) {
          if (!capturesOnly) list.push({ from: sq, to: to, promo: 0, flags: 0, cap: 0 });
        } else if ((t > 0 ? 1 : -1) === -s) {
          list.push({ from: sq, to: to, promo: 0, flags: 0, cap: t });
        }
      }
    } else if (type === 3 || type === 4 || type === 5) {
      const dirs = type === 3 ? BISHOP_D : type === 4 ? ROOK_D : BISHOP_D.concat(ROOK_D);
      for (let d = 0; d < dirs.length; d++) {
        const dr = dirs[d][0];
        const df = dirs[d][1];
        let nr = r + dr;
        let nf = f + df;
        while (nr >= 0 && nr < 8 && nf >= 0 && nf < 8) {
          const to = (nr << 3) + nf;
          const t = board[to];
          if (t === 0) {
            if (!capturesOnly) list.push({ from: sq, to: to, promo: 0, flags: 0, cap: 0 });
          } else {
            if ((t > 0 ? 1 : -1) === -s) {
              list.push({ from: sq, to: to, promo: 0, flags: 0, cap: t });
            }
            break;
          }
          nr += dr;
          nf += df;
        }
      }
    } else if (type === 6) {
      for (let i = 0; i < 8; i++) {
        const nr = r + KING_D[i][0];
        const nf = f + KING_D[i][1];
        if (nr < 0 || nr > 7 || nf < 0 || nf > 7) continue;
        const to = (nr << 3) + nf;
        const t = board[to];
        if (t === 0) {
          if (!capturesOnly) list.push({ from: sq, to: to, promo: 0, flags: 0, cap: 0 });
        } else if ((t > 0 ? 1 : -1) === -s) {
          list.push({ from: sq, to: to, promo: 0, flags: 0, cap: t });
        }
      }
      if (!capturesOnly) {
        if (s === 1 && sq === 60) {
          if ((castle & 1) && board[63] === 4 && board[61] === 0 && board[62] === 0 &&
              !isAttacked(60, -1) && !isAttacked(61, -1) && !isAttacked(62, -1)) {
            list.push({ from: 60, to: 62, promo: 0, flags: 3, cap: 0 });
          }
          if ((castle & 2) && board[56] === 4 && board[59] === 0 && board[58] === 0 && board[57] === 0 &&
              !isAttacked(60, -1) && !isAttacked(59, -1) && !isAttacked(58, -1)) {
            list.push({ from: 60, to: 58, promo: 0, flags: 4, cap: 0 });
          }
        } else if (s === -1 && sq === 4) {
          if ((castle & 4) && board[7] === -4 && board[5] === 0 && board[6] === 0 &&
              !isAttacked(4, 1) && !isAttacked(5, 1) && !isAttacked(6, 1)) {
            list.push({ from: 4, to: 6, promo: 0, flags: 3, cap: 0 });
          }
          if ((castle & 8) && board[0] === -4 && board[3] === 0 && board[2] === 0 && board[1] === 0 &&
              !isAttacked(4, 1) && !isAttacked(3, 1) && !isAttacked(2, 1)) {
            list.push({ from: 4, to: 2, promo: 0, flags: 4, cap: 0 });
          }
        }
      }
    }
  }
  return list;
}

function doMove(m) {
  const u = undoStack[undoTop++];
  const p = board[m.from];
  u.from = m.from;
  u.to = m.to;
  u.piece = p;
  u.captured = m.cap;
  u.promo = m.promo;
  u.flags = m.flags;
  u.epPawnSq = m.epPawnSq || -1;
  u.castle = castle;
  u.epSq = epSq;
  u.halfmove = halfmove;
  u.hashHi = hashHi;
  u.hashLo = hashLo;

  let hi = hashHi;
  let lo = hashLo;

  // Remove old ep & castle
  hi ^= Z_CASTLE_HI[castle];
  lo ^= Z_CASTLE_LO[castle];
  const oldEpIdx = epSq === -1 ? 8 : (epSq & 7);
  hi ^= Z_EP_HI[oldEpIdx];
  lo ^= Z_EP_LO[oldEpIdx];

  // Remove piece from `from`
  const fromIdx = (p + 6) * 64 + m.from;
  hi ^= Z_PIECE_HI[fromIdx];
  lo ^= Z_PIECE_LO[fromIdx];

  // Remove captured piece
  if (m.flags === 2) {
    const epP = m.epPawnSq;
    const capIdx = (board[epP] + 6) * 64 + epP;
    hi ^= Z_PIECE_HI[capIdx];
    lo ^= Z_PIECE_LO[capIdx];
    board[epP] = 0;
  } else if (m.cap !== 0) {
    const capIdx = (m.cap + 6) * 64 + m.to;
    hi ^= Z_PIECE_HI[capIdx];
    lo ^= Z_PIECE_LO[capIdx];
  }

  const placed = m.promo !== 0 ? m.promo : p;
  board[m.to] = placed;
  board[m.from] = 0;
  const toIdx = (placed + 6) * 64 + m.to;
  hi ^= Z_PIECE_HI[toIdx];
  lo ^= Z_PIECE_LO[toIdx];

  if (m.flags === 3) {
    if (side === 1) {
      board[61] = 4; board[63] = 0;
      hi ^= Z_PIECE_HI[(4 + 6) * 64 + 63] ^ Z_PIECE_HI[(4 + 6) * 64 + 61];
      lo ^= Z_PIECE_LO[(4 + 6) * 64 + 63] ^ Z_PIECE_LO[(4 + 6) * 64 + 61];
    } else {
      board[5] = -4; board[7] = 0;
      hi ^= Z_PIECE_HI[(-4 + 6) * 64 + 7] ^ Z_PIECE_HI[(-4 + 6) * 64 + 5];
      lo ^= Z_PIECE_LO[(-4 + 6) * 64 + 7] ^ Z_PIECE_LO[(-4 + 6) * 64 + 5];
    }
  } else if (m.flags === 4) {
    if (side === 1) {
      board[59] = 4; board[56] = 0;
      hi ^= Z_PIECE_HI[(4 + 6) * 64 + 56] ^ Z_PIECE_HI[(4 + 6) * 64 + 59];
      lo ^= Z_PIECE_LO[(4 + 6) * 64 + 56] ^ Z_PIECE_LO[(4 + 6) * 64 + 59];
    } else {
      board[3] = -4; board[0] = 0;
      hi ^= Z_PIECE_HI[(-4 + 6) * 64 + 0] ^ Z_PIECE_HI[(-4 + 6) * 64 + 3];
      lo ^= Z_PIECE_LO[(-4 + 6) * 64 + 0] ^ Z_PIECE_LO[(-4 + 6) * 64 + 3];
    }
  }

  if (p === 6) castle &= ~3;
  else if (p === -6) castle &= ~12;
  if (m.from === 63 || m.to === 63) castle &= ~1;
  if (m.from === 56 || m.to === 56) castle &= ~2;
  if (m.from === 7 || m.to === 7) castle &= ~4;
  if (m.from === 0 || m.to === 0) castle &= ~8;

  epSq = m.flags === 1 ? ((m.from + m.to) >> 1) : -1;
  halfmove = (p === 1 || p === -1 || m.cap !== 0) ? 0 : halfmove + 1;
  side = -side;

  hi ^= Z_TURN_HI ^ Z_CASTLE_HI[castle];
  lo ^= Z_TURN_LO ^ Z_CASTLE_LO[castle];
  const newEpIdx = epSq === -1 ? 8 : (epSq & 7);
  hi ^= Z_EP_HI[newEpIdx];
  lo ^= Z_EP_LO[newEpIdx];
  hashHi = hi >>> 0;
  hashLo = lo >>> 0;

  const kSq = findKingSq(-side);
  if (kSq === -1 || isAttacked(kSq, side)) {
    undoMove();
    return false;
  }
  return true;
}

function undoMove() {
  const u = undoStack[--undoTop];
  side = -side;
  castle = u.castle;
  epSq = u.epSq;
  halfmove = u.halfmove;
  hashHi = u.hashHi;
  hashLo = u.hashLo;

  board[u.from] = u.piece;
  board[u.to] = u.flags === 2 ? 0 : u.captured;

  if (u.flags === 2) {
    board[u.epPawnSq] = u.captured;
  } else if (u.flags === 3) {
    if (side === 1) { board[63] = 4; board[61] = 0; }
    else { board[7] = -4; board[5] = 0; }
  } else if (u.flags === 4) {
    if (side === 1) { board[56] = 4; board[59] = 0; }
    else { board[0] = -4; board[3] = 0; }
  }
}

function evaluate() {
  let mgW = 0, mgB = 0, egW = 0, egB = 0, phase = 0;
  let wBishops = 0, bBishops = 0;
  let wPawnFiles = 0, bPawnFiles = 0;

  for (let sq = 0; sq < 64; sq++) {
    const p = board[sq];
    if (p === 0) continue;
    if (p > 0) {
      const type = p;
      phase += PHASE_WEIGHT[type];
      mgW += MG_VAL[type] + MG_PST[type][sq];
      egW += EG_VAL[type] + EG_PST[type][sq];
      if (type === 3) wBishops++;
      else if (type === 1) wPawnFiles |= (1 << (sq & 7));
    } else {
      const type = -p;
      const mirrorSq = sq ^ 56;
      phase += PHASE_WEIGHT[type];
      mgB += MG_VAL[type] + MG_PST[type][mirrorSq];
      egB += EG_VAL[type] + EG_PST[type][mirrorSq];
      if (type === 3) bBishops++;
      else if (type === 1) bPawnFiles |= (1 << (sq & 7));
    }
  }

  // Bishop pair
  if (wBishops >= 2) { mgW += 30; egW += 45; }
  if (bBishops >= 2) { mgB += 30; egB += 45; }

  // Style modifiers
  const agg = currentStyle.aggression || 0;
  const sol = currentStyle.solidity || 0;
  mgW += ((wPawnFiles & 0x18) ? 8 : 0) + (side === 1 ? agg * 0.25 : 0);
  mgB += ((bPawnFiles & 0x18) ? 8 : 0) + (side === -1 ? agg * 0.25 : 0);
  if (sol > 15) {
    // Reward pawn shield in castled structure
    if (board[62] === 6 && board[54] === 1 && board[55] === 1) mgW += sol * 0.8;
    if (board[6] === -6 && board[14] === -1 && board[15] === -1) mgB += sol * 0.8;
  }

  if (phase > 24) phase = 24;
  const mgScore = mgW - mgB;
  const egScore = egW - egB;
  const score = ((mgScore * phase + egScore * (24 - phase)) / 24) | 0;
  return side === 1 ? score : -score;
}

const MVV_VAL = [0, 100, 320, 330, 500, 900, 10000];

function scoreMoves(moves, ttBest, ply) {
  for (let i = 0; i < moves.length; i++) {
    const m = moves[i];
    const packed = packMove(m.from, m.to, m.promo < 0 ? -m.promo : m.promo);
    if (packed === ttBest) {
      m._s = 2000000;
    } else if (m.cap !== 0) {
      const vic = m.cap > 0 ? m.cap : -m.cap;
      const att = board[m.from] > 0 ? board[m.from] : -board[m.from];
      m._s = 1000000 + MVV_VAL[vic] * 10 - MVV_VAL[att];
    } else if (m.promo !== 0) {
      m._s = 950000 + (m.promo > 0 ? m.promo : -m.promo) * 100;
    } else if (ply < MAX_PLY && packed === killer1[ply]) {
      m._s = 900000;
    } else if (ply < MAX_PLY && packed === killer2[ply]) {
      m._s = 800000;
    } else {
      m._s = historyTable[(m.from << 6) | m.to];
    }
  }
  moves.sort((a, b) => b._s - a._s);
}

function quiescence(alpha, beta, ply) {
  nodesSearched++;
  if ((nodesSearched & 2047) === 0 && performance.now() > searchDeadline) {
    searchAborted = true;
    return 0;
  }

  const standPat = evaluate();
  if (standPat >= beta) return beta;
  if (alpha < standPat) alpha = standPat;

  if (ply >= MAX_PLY - 1) return alpha;

  const caps = genMoves(true);
  scoreMoves(caps, 0, ply);

  for (let i = 0; i < caps.length; i++) {
    const m = caps[i];
    // Delta pruning
    const capVal = MVV_VAL[m.cap > 0 ? m.cap : -m.cap];
    if (m.promo === 0 && standPat + capVal + 200 < alpha) continue;
    if (!doMove(m)) continue;
    const score = -quiescence(-beta, -alpha, ply + 1);
    undoMove();
    if (searchAborted) return 0;
    if (score >= beta) return beta;
    if (score > alpha) alpha = score;
  }
  return alpha;
}

function alphabeta(depth, alpha, beta, ply, allowNull) {
  if ((nodesSearched & 2047) === 0 && performance.now() > searchDeadline) {
    searchAborted = true;
    return 0;
  }

  if (halfmove >= 100) return 0;

  const kSq = findKingSq(side);
  const inChk = kSq !== -1 && isAttacked(kSq, -side);
  if (inChk && depth < 6) depth++;

  if (depth <= 0) {
    return quiescence(alpha, beta, ply);
  }
  nodesSearched++;

  const ttIdx = hashLo & TT_MASK;
  let ttBest = 0;
  if (ttFlag[ttIdx] !== 0 && ttKeyHi[ttIdx] === hashHi && ttKeyLo[ttIdx] === hashLo) {
    ttBest = ttMove[ttIdx];
    if (ttDepth[ttIdx] >= depth && ply > 0) {
      let s = ttScore[ttIdx];
      if (s > MATE - 100) s -= ply;
      else if (s < -MATE + 100) s += ply;
      const fl = ttFlag[ttIdx];
      if (fl === TT_EXACT) return s;
      if (fl === TT_LOWER && s >= beta) return s;
      if (fl === TT_UPPER && s <= alpha) return s;
    }
  }

  // Null move pruning (when not in check and depth >= 3)
  if (allowNull && !inChk && depth >= 3 && ply > 0) {
    let hasNonPawn = false;
    for (let i = 0; i < 64; i++) {
      const p = board[i];
      if (p !== 0 && (p > 0 ? 1 : -1) === side) {
        const t = p > 0 ? p : -p;
        if (t >= 2 && t <= 5) { hasNonPawn = true; break; }
      }
    }
    if (hasNonPawn) {
      const savedEp = epSq;
      const savedHi = hashHi;
      const savedLo = hashLo;
      side = -side;
      epSq = -1;
      hashHi ^= Z_TURN_HI ^ Z_EP_HI[savedEp === -1 ? 8 : (savedEp & 7)] ^ Z_EP_HI[8];
      hashLo ^= Z_TURN_LO ^ Z_EP_LO[savedEp === -1 ? 8 : (savedEp & 7)] ^ Z_EP_LO[8];
      const nullScore = -alphabeta(depth - 3, -beta, -beta + 1, ply + 1, false);
      side = -side;
      epSq = savedEp;
      hashHi = savedHi;
      hashLo = savedLo;
      if (searchAborted) return 0;
      if (nullScore >= beta) return beta;
    }
  }

  const moves = genMoves(false);
  scoreMoves(moves, ttBest, ply);

  let legalCount = 0;
  let bestScore = -INF;
  let bestMovePacked = 0;
  const origAlpha = alpha;

  for (let i = 0; i < moves.length; i++) {
    const m = moves[i];
    if (!doMove(m)) continue;
    legalCount++;

    let score;
    // Late Move Reductions (LMR) for quiet late moves
    if (legalCount >= 4 && depth >= 3 && !inChk && m.cap === 0 && m.promo === 0) {
      score = -alphabeta(depth - 2, -alpha - 1, -alpha, ply + 1, true);
      if (!searchAborted && score > alpha) {
        score = -alphabeta(depth - 1, -beta, -alpha, ply + 1, true);
      }
    } else {
      score = -alphabeta(depth - 1, -beta, -alpha, ply + 1, true);
    }

    undoMove();
    if (searchAborted) return 0;

    if (score > bestScore) {
      bestScore = score;
      bestMovePacked = packMove(m.from, m.to, m.promo < 0 ? -m.promo : m.promo);
    }
    if (score > alpha) {
      alpha = score;
      if (alpha >= beta) {
        if (m.cap === 0 && ply < MAX_PLY) {
          killer2[ply] = killer1[ply];
          killer1[ply] = bestMovePacked;
          historyTable[(m.from << 6) | m.to] += depth * depth;
        }
        break;
      }
    }
  }

  if (legalCount === 0) {
    return inChk ? -MATE + ply : 0;
  }

  // Save to TT
  let storeScore = bestScore;
  if (storeScore > MATE - 100) storeScore += ply;
  else if (storeScore < -MATE + 100) storeScore -= ply;

  ttKeyHi[ttIdx] = hashHi;
  ttKeyLo[ttIdx] = hashLo;
  ttScore[ttIdx] = storeScore;
  ttMove[ttIdx] = bestMovePacked;
  ttDepth[ttIdx] = depth;
  ttFlag[ttIdx] = bestScore <= origAlpha ? TT_UPPER : bestScore >= beta ? TT_LOWER : TT_EXACT;

  return bestScore;
}

function toUci(m) {
  let u = ChessRules.squareToAlg(m.from) + ChessRules.squareToAlg(m.to);
  if (m.promo) {
    const t = m.promo > 0 ? m.promo : -m.promo;
    u += CODE_TO_CHAR[t].toLowerCase();
  }
  return u;
}

function getBookMove(fen, styleTags, useBookProb) {
  if (Math.random() > useBookProb) return null;
  const parts = fen.split(' ');
  const key = parts[0] + ' ' + parts[1] + ' ' + parts[2];
  const entries = ChampionsData.MASTER_OPENINGS[key];
  if (!entries || entries.length === 0) return null;

  if (styleTags && styleTags.length > 0) {
    const matched = entries.filter((e) => e.styles.some((s) => styleTags.includes(s)));
    if (matched.length > 0) {
      return matched[(Math.random() * matched.length) | 0];
    }
  }
  return entries[(Math.random() * entries.length) | 0];
}

function getDifficultyParams(level, champion) {
  if (champion) {
    return {
      maxDepth: champion.style.maxDepth || 6,
      timeMs: champion.style.searchTimeMs || 850,
      noiseCp: 0,
      blunderProb: 0,
      topK: 1,
      bookProb: 0.95,
      styleTags: champion.styleTags,
      style: champion.style
    };
  }

  const lvl = Math.max(1, Math.min(1000, level | 0));
  if (lvl <= 40) {
    const t = (lvl - 1) / 39;
    return {
      maxDepth: 1,
      timeMs: 90,
      noiseCp: Math.round(420 - 180 * t),
      blunderProb: 0.65 - 0.30 * t,
      topK: Math.max(2, Math.round(6 - 3 * t)),
      bookProb: 0.05,
      styleTags: [],
      style: { aggression: 0, solidity: 0, tactical: 20, endgameSkill: 20, chaos: 50 }
    };
  }
  if (lvl <= 150) {
    const t = (lvl - 41) / 109;
    return {
      maxDepth: lvl < 90 ? 1 : 2,
      timeMs: 140,
      noiseCp: Math.round(240 - 130 * t),
      blunderProb: 0.32 - 0.22 * t,
      topK: 2,
      bookProb: 0.15,
      styleTags: ['universal'],
      style: { aggression: 5, solidity: 5, tactical: 40, endgameSkill: 40, chaos: 30 }
    };
  }
  if (lvl <= 350) {
    const t = (lvl - 151) / 199;
    return {
      maxDepth: 2 + (t > 0.6 ? 1 : 0),
      timeMs: 220,
      noiseCp: Math.round(110 - 65 * t),
      blunderProb: 0.10 - 0.08 * t,
      topK: 1,
      bookProb: 0.35 + 0.25 * t,
      styleTags: ['universal'],
      style: { aggression: 10, solidity: 10, tactical: 60, endgameSkill: 60, chaos: 15 }
    };
  }
  if (lvl <= 600) {
    const t = (lvl - 351) / 249;
    return {
      maxDepth: 3 + (t > 0.5 ? 1 : 0),
      timeMs: Math.round(260 + 140 * t),
      noiseCp: Math.round(45 - 30 * t),
      blunderProb: 0.02 * (1 - t),
      topK: 1,
      bookProb: 0.65 + 0.2 * t,
      styleTags: ['universal', 'positional'],
      style: { aggression: 15, solidity: 15, tactical: 78, endgameSkill: 78, chaos: 8 }
    };
  }
  if (lvl <= 850) {
    const t = (lvl - 601) / 249;
    return {
      maxDepth: 4 + (t > 0.45 ? 1 : 0),
      timeMs: Math.round(420 + 260 * t),
      noiseCp: Math.round(15 - 12 * t),
      blunderProb: 0,
      topK: 1,
      bookProb: 0.9,
      styleTags: ['universal', 'tactical', 'positional'],
      style: { aggression: 18, solidity: 18, tactical: 90, endgameSkill: 90, chaos: 5 }
    };
  }
  // 851 - 1000: Master to Super-GM Engine
  const t = (lvl - 851) / 149;
  return {
    maxDepth: 5 + (t > 0.5 ? 1 : 0),
    timeMs: Math.round(700 + 450 * t),
    noiseCp: Math.round(3 * (1 - t)),
    blunderProb: 0,
    topK: 1,
    bookProb: 0.96,
    styleTags: ['universal', 'tactical', 'sharp', 'positional'],
    style: { aggression: 20, solidity: 20, tactical: 98, endgameSkill: 98, chaos: 4 }
  };
}

function searchBestMove(fen, level, champion) {
  const startMs = performance.now();
  const params = getDifficultyParams(level, champion);
  currentStyle = params.style;

  const state = ChessRules.createGame(fen);
  const legalRulesMoves = ChessRules.generateLegalMoves(state);
  if (legalRulesMoves.length === 0) {
    return { uci: null, scoreCp: 0, depth: 0, openingName: null, tacticNote: null };
  }

  // 1. Check master opening book first
  const bookEntry = getBookMove(fen, params.styleTags, params.bookProb);
  if (bookEntry) {
    const valid = legalRulesMoves.find((m) => ChessRules.moveToUci(m) === bookEntry.uci);
    if (valid) {
      return {
        uci: bookEntry.uci,
        scoreCp: 15,
        depth: 0,
        openingName: bookEntry.name,
        tacticNote: champion
          ? `${champion.name} debyut nazariyasi bo'yicha "${bookEntry.name}" yo'lini tanladi.`
          : `Debyut: ${bookEntry.name}`,
        elapsedMs: Math.round(performance.now() - startMs)
      };
    }
  }

  // 2. Load into fast internal engine
  loadStateFromRules(state);
  killer1.fill(0);
  killer2.fill(0);
  for (let i = 0; i < historyTable.length; i++) historyTable[i] >>= 2;

  const rawMoves = genMoves(false);
  const rootMoves = [];
  for (let i = 0; i < rawMoves.length; i++) {
    if (doMove(rawMoves[i])) {
      undoMove();
      rootMoves.push(rawMoves[i]);
    }
  }
  if (rootMoves.length === 0) {
    return { uci: null, scoreCp: 0, depth: 0, openingName: null, tacticNote: null };
  }

  // Low-level deliberate blunder or random pick
  if (params.blunderProb > 0 && Math.random() < params.blunderProb) {
    const randMove = rootMoves[(Math.random() * rootMoves.length) | 0];
    return {
      uci: toUci(randMove),
      scoreCp: 0,
      depth: 1,
      openingName: null,
      tacticNote: "Erkin yurish",
      elapsedMs: Math.round(performance.now() - startMs)
    };
  }

  searchDeadline = startMs + params.timeMs;
  searchAborted = false;
  nodesSearched = 0;

  let bestMove = rootMoves[0];
  let bestScore = 0;
  let completedDepth = 0;
  let scoredList = [];

  for (let depth = 1; depth <= params.maxDepth; depth++) {
    const iterScores = [];
    let alpha = -INF;
    const beta = INF;
    let iterBest = rootMoves[0];
    let iterBestScore = -INF;

    // Order root moves by previous iteration score
    if (scoredList.length > 0) {
      scoredList.sort((a, b) => b.score - a.score);
      for (let i = 0; i < scoredList.length; i++) rootMoves[i] = scoredList[i].move;
    }

    for (let i = 0; i < rootMoves.length; i++) {
      const m = rootMoves[i];
      doMove(m);
      const score = -alphabeta(depth - 1, -beta, -alpha, 1, true);
      undoMove();
      if (searchAborted) break;

      const noisyScore = params.noiseCp > 0 ? score + ((Math.random() * 2 - 1) * params.noiseCp) : score;
      iterScores.push({ move: m, score: noisyScore, rawScore: score });
      if (noisyScore > iterBestScore) {
        iterBestScore = noisyScore;
        iterBest = m;
      }
      if (score > alpha) alpha = score;
    }

    if (searchAborted) break;
    bestMove = iterBest;
    bestScore = iterBestScore;
    completedDepth = depth;
    scoredList = iterScores;

    if (Math.abs(bestScore) > MATE - 100) break;
    if (performance.now() - startMs > params.timeMs * 0.72) break;
  }

  // Apply Top-K / Chaos variation for low levels or aggressive champions
  if (scoredList.length > 1) {
    scoredList.sort((a, b) => b.score - a.score);
    if (params.topK > 1) {
      const k = Math.min(params.topK, scoredList.length);
      const chosen = scoredList[(Math.random() * k) | 0];
      bestMove = chosen.move;
      bestScore = chosen.score;
    } else if (champion && champion.style.chaos >= 25 && Math.random() < 0.25) {
      // Pick 2nd move if within 25 centipawns for dynamic unpredictability
      if (scoredList[0].rawScore - scoredList[1].rawScore <= 25) {
        bestMove = scoredList[1].move;
        bestScore = scoredList[1].score;
      }
    }
  }

  // Generate tactical note for UI
  const uci = toUci(bestMove);
  let tacticNote = 'Pozitsion bosim va figuralar faolligi';
  if (Math.abs(bestScore) > MATE - 100) {
    tacticNote = 'Mat kombinatsiyasi aniqlandi!';
  } else if (bestMove.cap !== 0) {
    tacticNote = 'Taktik zarba: raqib figurasini urib olish';
  } else if (bestMove.flags === 3 || bestMove.flags === 4) {
    tacticNote = 'Shoh xavfsizligi: Rokirovka';
  } else if (bestMove.promo !== 0) {
    tacticNote = 'Piyoda farzinga chiqmoqda!';
  } else if (champion && champion.tacticalPhrases && champion.tacticalPhrases.length) {
    tacticNote = champion.tacticalPhrases[(Math.random() * champion.tacticalPhrases.length) | 0];
  }

  return {
    uci: uci,
    scoreCp: Math.round(bestScore),
    depth: completedDepth,
    nodes: nodesSearched,
    openingName: null,
    tacticNote: tacticNote,
    elapsedMs: Math.round(performance.now() - startMs)
  };
}

self.onmessage = function (e) {
  const data = e.data || {};
  if (data.type === 'search') {
    try {
      const result = searchBestMove(data.fen, data.level || 1, data.champion || null);
      self.postMessage({ type: 'bestmove', requestId: data.requestId, ...result });
    } catch (err) {
      self.postMessage({ type: 'error', requestId: data.requestId, message: err.message });
    }
  }
};
