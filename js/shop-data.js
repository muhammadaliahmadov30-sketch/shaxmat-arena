(function (root) {
  'use strict';

  const BOARD_THEMES = [
    {
      id: 'wood',
      name: "Klassik Yog'och",
      desc: "An'anaviy yong'oq va chinor yog'ochi uslubi",
      price: 0,
      rarity: 'Bepul',
      light: '#eed2aa',
      dark: '#b47b4a',
      border: '#5c3a21',
      highlight: 'rgba(245, 158, 11, 0.45)',
      coordLight: '#7c4e2a',
      coordDark: '#f5dec0'
    },
    {
      id: 'emerald',
      name: 'Zumrad Turnir',
      desc: 'Jahon chempionatlari standartidagi yashil doska',
      price: 50,
      rarity: 'Ommabop',
      light: '#eeeed2',
      dark: '#5d8a47',
      border: '#2d4722',
      highlight: 'rgba(250, 204, 21, 0.48)',
      coordLight: '#496e38',
      coordDark: '#eeeed2'
    },
    {
      id: 'ocean',
      name: 'Moviy Okean',
      desc: 'Tinch okeani moviy va muzli oq kataklari',
      price: 150,
      rarity: 'Noyob',
      light: '#e2eef8',
      dark: '#3b6ea5',
      border: '#1c3b5e',
      highlight: 'rgba(56, 189, 248, 0.5)',
      coordLight: '#2c5480',
      coordDark: '#e2eef8'
    },
    {
      id: 'neon',
      name: 'Tungi Neon',
      desc: 'Kiberpank shahri: binafsha va neon nurli doska',
      price: 500,
      rarity: 'Epik',
      light: '#272b45',
      dark: '#14172b',
      border: '#06b6d4',
      highlight: 'rgba(6, 182, 212, 0.45)',
      coordLight: '#38bdf8',
      coordDark: '#a855f7',
      glow: '0 0 28px rgba(6, 182, 212, 0.35)'
    },
    {
      id: 'marble',
      name: 'Qora Marmar & Oltin',
      desc: 'Qimmatbaho qora marmar va 24K oltin hoshiya',
      price: 1500,
      rarity: 'Epik',
      light: '#e7e1d5',
      dark: '#2c2b29',
      border: '#d4af37',
      highlight: 'rgba(234, 179, 8, 0.45)',
      coordLight: '#4b473f',
      coordDark: '#f1d77c',
      glow: '0 0 24px rgba(212, 175, 55, 0.25)'
    },
    {
      id: 'crimson',
      name: 'Qirollik Yoqut',
      desc: 'Saroy baxmali va yoqut toshlari uyg\'unligi',
      price: 3500,
      rarity: 'Afsonaviy',
      light: '#f4d9d9',
      dark: '#881337',
      border: '#fbbf24',
      highlight: 'rgba(251, 191, 36, 0.45)',
      coordLight: '#881337',
      coordDark: '#fde68a',
      glow: '0 0 26px rgba(225, 29, 72, 0.3)'
    },
    {
      id: 'galaxy',
      name: 'Kosmik Galaktika',
      desc: 'Yulduzlar va tumanlik ranglaridagi sehrli doska',
      price: 7500,
      rarity: 'Afsonaviy',
      light: '#3b2d5e',
      dark: '#191130',
      border: '#c084fc',
      highlight: 'rgba(192, 132, 252, 0.45)',
      coordLight: '#e9d5ff',
      coordDark: '#a78bfa',
      glow: '0 0 32px rgba(168, 85, 247, 0.4)'
    },
    {
      id: 'diamond',
      name: 'Olmos Imperiyasi',
      desc: 'Eng oliy maqomdagi platinaviy va olmos doska',
      price: 15000,
      rarity: 'Mutlaq',
      light: '#e0f7fa',
      dark: '#0f2942',
      border: '#67e8f9',
      highlight: 'rgba(103, 232, 249, 0.5)',
      coordLight: '#0f2942',
      coordDark: '#a5f3fc',
      glow: '0 0 38px rgba(34, 211, 238, 0.45)'
    }
  ];

  const PIECE_SETS = [
    {
      id: 'classic',
      name: 'Klassik Staunton',
      desc: 'Standart professional turnir figuralari',
      price: 0,
      rarity: 'Bepul',
      wFill: ['#ffffff', '#e5dccb'],
      wStroke: '#2b241d',
      bFill: ['#453b34', '#1b1612'],
      bStroke: '#0e0b09',
      bDetail: '#d6c7b2'
    },
    {
      id: 'minimal',
      name: 'Minimalist Modern',
      desc: 'Skandinaviya uslubidagi silliq va toza dizayn',
      price: 100,
      rarity: 'Ommabop',
      wFill: ['#f8fafc', '#cbd5e1'],
      wStroke: '#1e293b',
      bFill: ['#334155', '#0f172a'],
      bStroke: '#020617',
      bDetail: '#94a3b8'
    },
    {
      id: 'crystal',
      name: 'Shisha va Kristall',
      desc: 'Yorqin muz kristalli va ametist shisha figuralar',
      price: 400,
      rarity: 'Noyob',
      wFill: ['#e0f2fe', '#7dd3fc'],
      wStroke: '#0369a1',
      bFill: ['#7e22ce', '#3b0764'],
      bStroke: '#f0abfc',
      bDetail: '#e9d5ff',
      filter: 'drop-shadow(0 3px 5px rgba(56,189,248,0.4))'
    },
    {
      id: 'neon',
      name: 'Cyberpunk Neon',
      desc: 'Kiber neon ko\'k va pushti nur sochuvchi figuralar',
      price: 1200,
      rarity: 'Epik',
      wFill: ['#67e8f9', '#0891b2'],
      wStroke: '#ecfeff',
      bFill: ['#f472b6', '#be185d'],
      bStroke: '#fdf2f8',
      bDetail: '#fbcfe8',
      filter: 'drop-shadow(0 0 6px rgba(34,211,238,0.65))'
    },
    {
      id: 'samarkand',
      name: 'Samarqand Firuza',
      desc: 'Registon firuzasi va qadimiy bronza naqshlari',
      price: 3000,
      rarity: 'Epik',
      wFill: ['#5eead4', '#0f766e'],
      wStroke: '#fef3c7',
      bFill: ['#d97706', '#78350f'],
      bStroke: '#fde68a',
      bDetail: '#fef08a',
      filter: 'drop-shadow(0 3px 6px rgba(20,184,166,0.45))'
    },
    {
      id: 'gold',
      name: '24K Oltin Qirollik',
      desc: 'Sof oltin va qora obsidian hashamatli to\'plami',
      price: 8000,
      rarity: 'Afsonaviy',
      wFill: ['#fef08a', '#ca8a04'],
      wStroke: '#713f12',
      bFill: ['#27272a', '#09090b'],
      bStroke: '#facc15',
      bDetail: '#fde047',
      filter: 'drop-shadow(0 4px 7px rgba(234,179,8,0.5))'
    },
    {
      id: 'diamond',
      name: 'Imperator Olmosi',
      desc: 'Eng noyob olmos va sapfir qirollik to\'plami',
      price: 20000,
      rarity: 'Mutlaq',
      wFill: ['#ffffff', '#a5f3fc'],
      wStroke: '#0284c7',
      bFill: ['#1e3a8a', '#090d24'],
      bStroke: '#67e8f9',
      bDetail: '#cffafe',
      filter: 'drop-shadow(0 0 8px rgba(103,232,249,0.75))'
    }
  ];

  // Crisp vector silhouettes (45x45 viewBox) for every chess piece
  function renderPieceSVG(pieceChar, setId) {
    const isWhite = pieceChar === pieceChar.toUpperCase();
    const type = pieceChar.toUpperCase();
    const set = PIECE_SETS.find((s) => s.id === setId) || PIECE_SETS[0];
    const gradId = `pg_${set.id}_${isWhite ? 'w' : 'b'}`;
    const cTop = isWhite ? set.wFill[0] : set.bFill[0];
    const cBot = isWhite ? set.wFill[1] : set.bFill[1];
    const stroke = isWhite ? set.wStroke : set.bStroke;
    const detail = isWhite ? set.wStroke : set.bDetail;
    const filterStyle = set.filter ? `style="filter:${set.filter}"` : '';

    let body = '';
    if (type === 'P') {
      body = `
        <path d="M22.5,9 C19.5,9 17.5,11.2 17.5,14 C17.5,15.8 18.4,17.4 19.7,18.3 C16.9,19.7 15.2,22.4 15.2,25.5 C15.2,27.8 16.3,29.8 17.8,31.2 L12.5,38.5 L32.5,38.5 L27.2,31.2 C28.7,29.8 29.8,27.8 29.8,25.5 C29.8,22.4 28.1,19.7 25.3,18.3 C26.6,17.4 27.5,15.8 27.5,14 C27.5,11.2 25.5,9 22.5,9 Z" fill="url(#${gradId})" stroke="${stroke}" stroke-width="1.8" stroke-linejoin="round"/>
        <rect x="11" y="38.5" width="23" height="3.2" rx="1.5" fill="url(#${gradId})" stroke="${stroke}" stroke-width="1.5"/>
      `;
    } else if (type === 'R') {
      body = `
        <path d="M12,9 L16,9 L16,13 L19.5,13 L19.5,9 L25.5,9 L25.5,13 L29,13 L29,9 L33,9 L33,17 L29.5,20 L29.5,33 L33,36.5 L33,40 L12,40 L12,36.5 L15.5,33 L15.5,20 L12,17 Z" fill="url(#${gradId})" stroke="${stroke}" stroke-width="1.8" stroke-linejoin="round"/>
        <line x1="15.5" y1="20" x2="29.5" y2="20" stroke="${detail}" stroke-width="1.4"/>
        <line x1="15.5" y1="33" x2="29.5" y2="33" stroke="${detail}" stroke-width="1.4"/>
      `;
    } else if (type === 'N') {
      body = `
        <path d="M22,10 C17,10.5 14,14 13,18.5 L10.5,23.5 L14,25.5 L16.5,23 L20,23.5 C19.5,27.5 16,31 13,34.5 L13,39.5 L33,39.5 L33,34.5 C33,24 30.5,14 25.5,11 L24.5,7.5 L21.5,10 Z" fill="url(#${gradId})" stroke="${stroke}" stroke-width="1.8" stroke-linejoin="round"/>
        <circle cx="16.2" cy="17.2" r="1.3" fill="${detail}"/>
        <path d="M25,13.5 C28,17 29.5,23 29.5,32" fill="none" stroke="${detail}" stroke-width="1.3" stroke-linecap="round"/>
      `;
    } else if (type === 'B') {
      body = `
        <circle cx="22.5" cy="7.5" r="2.6" fill="url(#${gradId})" stroke="${stroke}" stroke-width="1.6"/>
        <path d="M22.5,10.2 C16.5,14 14.5,20.5 16,26.5 C16.8,29.5 18.2,31.5 18.2,31.5 L13,36.5 L13,40 L32,40 L32,36.5 L26.8,31.5 C26.8,31.5 28.2,29.5 29,26.5 C30.5,20.5 28.5,14 22.5,10.2 Z" fill="url(#${gradId})" stroke="${stroke}" stroke-width="1.8" stroke-linejoin="round"/>
        <path d="M19.5,19.5 L25.5,25.5 M25.5,19.5 L19.5,25.5" stroke="${detail}" stroke-width="1.5" stroke-linecap="round"/>
        <line x1="17" y1="32" x2="28" y2="32" stroke="${detail}" stroke-width="1.3"/>
      `;
    } else if (type === 'Q') {
      body = `
        <circle cx="9.5" cy="13.5" r="2.2" fill="url(#${gradId})" stroke="${stroke}" stroke-width="1.4"/>
        <circle cx="15.5" cy="10" r="2.2" fill="url(#${gradId})" stroke="${stroke}" stroke-width="1.4"/>
        <circle cx="22.5" cy="8.5" r="2.3" fill="url(#${gradId})" stroke="${stroke}" stroke-width="1.4"/>
        <circle cx="29.5" cy="10" r="2.2" fill="url(#${gradId})" stroke="${stroke}" stroke-width="1.4"/>
        <circle cx="35.5" cy="13.5" r="2.2" fill="url(#${gradId})" stroke="${stroke}" stroke-width="1.4"/>
        <path d="M10.5,15.8 L15.5,27 L16,12.2 L20.5,26.5 L22.5,10.8 L24.5,26.5 L29,12.2 L29.5,27 L34.5,15.8 L31.5,34.5 L33.5,39.5 L11.5,39.5 L13.5,34.5 Z" fill="url(#${gradId})" stroke="${stroke}" stroke-width="1.8" stroke-linejoin="round"/>
        <line x1="13.5" y1="34.5" x2="31.5" y2="34.5" stroke="${detail}" stroke-width="1.4"/>
      `;
    } else if (type === 'K') {
      body = `
        <path d="M22.5,6 L22.5,13 M19,9.2 L26,9.2" stroke="${stroke}" stroke-width="2.4" stroke-linecap="round"/>
        <path d="M22.5,13.5 C16.5,13.5 11.5,17.5 11.5,23 C11.5,27.2 14,31 15.5,34 L12.5,39.5 L32.5,39.5 L29.5,34 C31,31 33.5,27.2 33.5,23 C33.5,17.5 28.5,13.5 22.5,13.5 Z" fill="url(#${gradId})" stroke="${stroke}" stroke-width="1.8" stroke-linejoin="round"/>
        <path d="M15.5,34 L29.5,34 M16.5,23 C19,20.5 26,20.5 28.5,23" fill="none" stroke="${detail}" stroke-width="1.4" stroke-linecap="round"/>
      `;
    }

    return `<svg class="chess-piece-svg" viewBox="0 0 45 45" ${filterStyle}>
      <defs>
        <linearGradient id="${gradId}" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${cTop}"/>
          <stop offset="100%" stop-color="${cBot}"/>
        </linearGradient>
      </defs>
      ${body}
    </svg>`;
  }

  root.ShopData = {
    BOARD_THEMES,
    PIECE_SETS,
    renderPieceSVG
  };
})(window);
