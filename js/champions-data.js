(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.ChampionsData = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Signature opening moves keyed by position (piece placement + turn + castling)
  // Used by both the 1000-level bot (high levels) and the 15 World Champions.
  const MASTER_OPENINGS = {
    // Starting position
    'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq': [
      { uci: 'e2e4', name: "Qirol piyodasi (1.e4)", styles: ['tactical', 'sharp', 'universal'] },
      { uci: 'd2d4', name: "Farzin piyodasi (1.d4)", styles: ['positional', 'solid', 'universal'] },
      { uci: 'c2c4', name: "Inglizcha debyut (1.c4)", styles: ['positional', 'solid'] },
      { uci: 'g1f3', name: "Reti debyuti (1.Nf3)", styles: ['hypermodern', 'solid'] }
    ],
    // After 1.e4
    'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq': [
      { uci: 'c7c5', name: "Sitsiliya himoyasi (1...c5)", styles: ['sharp', 'tactical'] },
      { uci: 'e7e5', name: "Ochiq o'yin (1...e5)", styles: ['universal', 'positional'] },
      { uci: 'c7c6', name: "Karo-Kann himoyasi (1...c6)", styles: ['solid', 'positional'] },
      { uci: 'e7e6', name: "Fransuzcha himoya (1...e6)", styles: ['sharp', 'solid'] }
    ],
    // After 1.e4 e5
    'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq': [
      { uci: 'g1f3', name: "Qirol oti hujumi (2.Nf3)", styles: ['universal', 'tactical', 'positional'] }
    ],
    // After 1.e4 e5 2.Nf3
    'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq': [
      { uci: 'b8c6', name: "Klassik himoya (2...Nc6)", styles: ['universal', 'tactical', 'positional'] },
      { uci: 'g8f6', name: "Petrov himoyasi (2...Nf6)", styles: ['solid'] }
    ],
    // After 1.e4 e5 2.Nf3 Nc6
    'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq': [
      { uci: 'f1b5', name: "Ispancha partiya (Ruy Lopez)", styles: ['positional', 'universal'] },
      { uci: 'f1c4', name: "Italyancha partiya (Giuoco Piano)", styles: ['tactical', 'sharp'] },
      { uci: 'd2d4', name: "Shotlandcha partiya (Scotch)", styles: ['sharp', 'tactical'] }
    ],
    // Ruy Lopez: 3.Bb5
    'r1bqkbnr/pppp1ppp/2n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R b KQkq': [
      { uci: 'a7a6', name: "Morfi himoyasi (3...a6)", styles: ['universal', 'sharp'] },
      { uci: 'g8f6', name: "Berlin himoyasi (3...Nf6)", styles: ['solid', 'positional'] }
    ],
    // Ruy Lopez 3...a6
    'r1bqkbnr/1ppp1ppp/p1n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R w KQkq': [
      { uci: 'b5a4', name: "Ispancha partiya (4.Ba4)", styles: ['universal', 'positional', 'tactical'] }
    ],
    // Ruy Lopez 4.Ba4 Nf6
    'r1bqkbnr/1ppp1ppp/p1n5/4p3/B3P3/5N2/PPPP1PPP/RNBQK2R b KQkq': [
      { uci: 'g8f6', name: "Ispancha: 4...Nf6", styles: ['universal', 'solid'] }
    ],
    // Italian: 3.Bc4
    'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq': [
      { uci: 'f8c5', name: "Giuoco Piano (3...Bc5)", styles: ['positional', 'universal'] },
      { uci: 'g8f6', name: "Ikki ot himoyasi (3...Nf6)", styles: ['sharp', 'tactical'] }
    ],
    // Sicilian: 1.e4 c5
    'rnbqkbnr/pp1ppppp/8/2p5/4P3/8/PPPP1PPP/RNBQKBNR w KQkq': [
      { uci: 'g1f3', name: "Ochiq Sitsiliya (2.Nf3)", styles: ['sharp', 'tactical', 'universal'] },
      { uci: 'b1c3', name: "Yopiq Sitsiliya (2.Nc3)", styles: ['positional'] }
    ],
    // 1.e4 c5 2.Nf3
    'rnbqkbnr/pp1ppppp/8/2p5/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq': [
      { uci: 'd7d6', name: "Najdorf / Ajdaho tizimi (2...d6)", styles: ['sharp', 'tactical'] },
      { uci: 'b8c6', name: "Sveshnikov / Rossolimo (2...Nc6)", styles: ['universal', 'sharp'] },
      { uci: 'e7e6', name: "Taimanov / Kan (2...e6)", styles: ['positional', 'solid'] }
    ],
    // 1.e4 c5 2.Nf3 d6
    'rnbqkbnr/pp2pppp/3p4/2p5/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq': [
      { uci: 'd2d4', name: "Ochiq Sitsiliya (3.d4)", styles: ['sharp', 'tactical'] },
      { uci: 'f1b5', name: "Moskva varianti (3.Bb5+)", styles: ['positional', 'solid'] }
    ],
    // 1.e4 c5 2.Nf3 d6 3.d4 cxd4
    'rnbqkbnr/pp2pppp/3p4/8/3NP3/8/PPP2PPP/RNBQKB1R b KQkq': [
      { uci: 'g8f6', name: "Najdorf yo'li (4...Nf6)", styles: ['sharp', 'tactical', 'universal'] }
    ],
    // 1.e4 c5 2.Nf3 d6 3.d4 cxd4 4.Nxd4 Nf6
    'rnbqkb1r/pp2pppp/3p1n2/8/3NP3/8/PPP2PPP/RNBQKB1R w KQkq': [
      { uci: 'b1c3', name: "Sitsiliya Najdorf (5.Nc3)", styles: ['sharp', 'tactical', 'universal'] }
    ],
    // Najdorf 5...a6
    'rnbqkb1r/pp2pppp/3p1n2/8/3NP3/2N5/PPP2PPP/R1BQKB1R b KQkq': [
      { uci: 'a7a6', name: "Sitsiliya Najdorf (5...a6)", styles: ['sharp', 'tactical'] },
      { uci: 'b8c6', name: "Klassik Sitsiliya (5...Nc6)", styles: ['universal'] }
    ],
    // After 1.d4
    'rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b KQkq': [
      { uci: 'g8f6', name: "Hind himoyasi (1...Nf6)", styles: ['sharp', 'universal', 'positional'] },
      { uci: 'd7d5', name: "Farzin gambiti rad (1...d5)", styles: ['solid', 'positional'] }
    ],
    // 1.d4 d5
    'rnbqkbnr/ppp1pppp/8/3p4/3P4/8/PPP1PPPP/RNBQKBNR w KQkq': [
      { uci: 'c2c4', name: "Farzin gambiti (2.c4)", styles: ['positional', 'universal'] },
      { uci: 'c1f4', name: "London tizimi (2.Bf4)", styles: ['solid'] }
    ],
    // 1.d4 d5 2.c4
    'rnbqkbnr/ppp1pppp/8/3p4/2PP4/8/PP2PPPP/RNBQKBNR b KQkq': [
      { uci: 'e7e6', name: "Rad etilgan Farzin gambiti (2...e6)", styles: ['solid', 'positional'] },
      { uci: 'c7c6', name: "Slavyan himoyasi (2...c6)", styles: ['solid', 'universal'] }
    ],
    // 1.d4 Nf6
    'rnbqkb1r/pppppppp/5n2/8/3P4/8/PPP1PPPP/RNBQKBNR w KQkq': [
      { uci: 'c2c4', name: "Hind tizimlari (2.c4)", styles: ['universal', 'positional', 'sharp'] },
      { uci: 'g1f3', name: "London / Torre (2.Nf3)", styles: ['solid'] }
    ],
    // 1.d4 Nf6 2.c4
    'rnbqkb1r/pppppppp/5n2/8/2PP4/8/PP2PPPP/RNBQKBNR b KQkq': [
      { uci: 'e7e6', name: "Nimzo-Hind / Katalon (2...e6)", styles: ['positional', 'solid'] },
      { uci: 'g7g6', name: "Qirol Hind / Grunfeld (2...g6)", styles: ['sharp', 'tactical'] }
    ],
    // 1.d4 Nf6 2.c4 e6
    'rnbqkb1r/pppp1ppp/4pn2/8/2PP4/8/PP2PPPP/RNBQKBNR w KQkq': [
      { uci: 'b1c3', name: "Nimzo-Hind (3.Nc3)", styles: ['universal', 'sharp'] },
      { uci: 'g1f3', name: "Katalon / Bogo-Hind (3.Nf3)", styles: ['positional', 'solid'] },
      { uci: 'g2g3', name: "Katalon tizimi (3.g3)", styles: ['positional', 'solid'] }
    ],
    // 1.d4 Nf6 2.c4 g6
    'rnbqkb1r/pppppp1p/5np1/8/2PP4/8/PP2PPPP/RNBQKBNR w KQkq': [
      { uci: 'b1c3', name: "Qirol Hind / Grunfeld (3.Nc3)", styles: ['sharp', 'tactical'] }
    ],
    // 1.c4
    'rnbqkbnr/pppppppp/8/8/2P5/8/PP1PPPPP/RNBQKBNR b KQkq': [
      { uci: 'e7e5', name: "Teskari Sitsiliya (1...e5)", styles: ['sharp', 'universal'] },
      { uci: 'g8f6', name: "Inglizcha simmetriya (1...Nf6)", styles: ['solid', 'positional'] }
    ]
  };

  const CHAMPIONS = [
    {
      id: 'gukesh',
      name: 'Gukesh Dommaraju',
      country: 'Hindiston',
      flag: '🇮🇳',
      rating: 2710,
      badge: '2026 Jahon Chempioni',
      title: 'Amaldagi Jahon Chempioni (2026)',
      color: '#f59e0b',
      rewardCoins: 5000,
      levelEquivalent: 990,
      styleTags: ['sharp', 'tactical', 'universal'],
      style: { aggression: 24, solidity: 12, tactical: 98, endgameSkill: 94, chaos: 22, searchTimeMs: 950, maxDepth: 6 },
      description: "2026-yilgi amaldagi FIDE Jahon Chempioni. O'tkir hisob-kitob, murakkab taktik vaziyatlarda sovuqqonlik va shoh qanotiga kuchli bosim bilan mashhur.",
      tacticalPhrases: [
        "Gukesh markazdagi kuchlanishni saqlab, chuqur taktik variantni hisoblamoqda...",
        "Amaldagi chempion qurbonsiz hujum va figuralar faolligini oshirmoqda.",
        "Gukesh endshpilga o'tishdan oldin raqib tuzilmasini zaiflashtirmoqda."
      ]
    },
    {
      id: 'sindarov',
      name: 'Javoxir Sindarov',
      country: "O'zbekiston",
      flag: '🇺🇿',
      rating: 2782,
      badge: "2026 JCH Da'vogari",
      title: "O'zbekiston Iftixori • 2026 JCH Finalchisi",
      color: '#06b6d4',
      rewardCoins: 4800,
      levelEquivalent: 985,
      styleTags: ['sharp', 'tactical', 'universal'],
      style: { aggression: 28, solidity: 10, tactical: 96, endgameSkill: 92, chaos: 28, searchTimeMs: 920, maxDepth: 6 },
      description: "2026-yilgi Nomzodlar Turniri g'olibi va Jahon Chempionati da'vogari! Tezkor taktik zarbalar, dinamik debyutlar va kutilmagan kombinatsiyalar ustasi.",
      tacticalPhrases: [
        "Javoxir Sindarov Sitsiliya va Ispancha uslubda keskin qarshi hujum qidirmoqda...",
        "Sindarov shoh qanotidagi zaif kataklarga tezkor taktika tayyorlamoqda.",
        "O'zbekistonlik grossmeyster tashabbusni qo'lga olib, figuraviy bosim o'tkazmoqda."
      ]
    },
    {
      id: 'carlsen',
      name: 'Magnus Carlsen',
      country: 'Norvegiya',
      flag: '🇳🇴',
      rating: 2804,
      badge: 'Jahon #1 • Rapid/Blitz Chempioni',
      title: 'FIDE #1 (2804) • 20 Karra Jahon Chempioni',
      color: '#eab308',
      rewardCoins: 5500,
      levelEquivalent: 1000,
      styleTags: ['positional', 'universal', 'solid'],
      style: { aggression: 16, solidity: 26, tactical: 95, endgameSkill: 100, chaos: 15, searchTimeMs: 1000, maxDepth: 6 },
      description: "2026-yilda ham FIDE reytingi yetakchisi va Rapid/Blitz Jahon Chempioni. Eng kichik pozitsion ustunlikni ham endshpilda g'alabaga aylantiradi.",
      tacticalPhrases: [
        "Magnus Carlsen minimal ustunlikni to'plab, uzoq muddatli pozitsion bosim o'tkazmoqda...",
        "Carlsen raqibining piyoda tuzilmasidagi mayda nuqsonni nishonga oldi.",
        "Endshpil Qiroli figuralarni eng qulay kataklarga joylashtirmoqda."
      ]
    },
    {
      id: 'abdusattorov',
      name: 'Nodirbek Abdusattorov',
      country: "O'zbekiston",
      flag: '🇺🇿',
      rating: 2751,
      badge: "O'zbekiston Elitasi • Top-10",
      title: 'Jahon Rapid Chempioni & Blitz Vitse-Chempioni',
      color: '#10b981',
      rewardCoins: 4200,
      levelEquivalent: 960,
      styleTags: ['tactical', 'sharp', 'universal'],
      style: { aggression: 25, solidity: 14, tactical: 94, endgameSkill: 93, chaos: 25, searchTimeMs: 880, maxDepth: 6 },
      description: "O'zbek shaxmatining yorqin yulduzi. Qat'iy xarakter, markazda tezkor kurash va keskin endshpilda xatosiz o'yin namoyish etadi.",
      tacticalPhrases: [
        "Nodirbek Abdusattorov markaziy kataklar uchun shiddatli kurash boshlamoqda...",
        "Abdusattorov taktik vilka va ochiq shoh tahdidlarini tekshirmoqda.",
        "Tezkor hisob-kitob: Nodirbek eng faol yurishni tanladi."
      ]
    },
    {
      id: 'caruana',
      name: 'Fabiano Caruana',
      country: 'AQSH',
      flag: '🇺🇸',
      rating: 2792,
      badge: 'Jahon #2',
      title: 'FIDE #2 (2792) • Debyut Nazariyotchisi',
      color: '#3b82f6',
      rewardCoins: 4600,
      levelEquivalent: 975,
      styleTags: ['positional', 'universal', 'solid'],
      style: { aggression: 18, solidity: 24, tactical: 95, endgameSkill: 95, chaos: 12, searchTimeMs: 900, maxDepth: 6 },
      description: "Chuqur debyut tayyorgarligi va kompyuter darajasidagi aniq hisob-kitob ustasi. Har bir yurishda mantiqiy bosim yaratadi.",
      tacticalPhrases: [
        "Fabiano Caruana chuqur debyut nazariyasiga tayangan holda aniq reja tuzmoqda...",
        "Caruana barcha taktik xavflarni bartaraf etib, markazni mustahkamlamoqda.",
        "Aniq strategiya: Caruana uzoq variantni oxirigacha hisobladi."
      ]
    },
    {
      id: 'nakamura',
      name: 'Hikaru Nakamura',
      country: 'AQSH',
      flag: '🇺🇸',
      rating: 2792,
      badge: 'Jahon #3 • Blits Qiroli',
      title: 'FIDE #3 (2792) • Tezkor Taktik & Tuzoqlar Ustasi',
      color: '#8b5cf6',
      rewardCoins: 4500,
      levelEquivalent: 970,
      styleTags: ['sharp', 'tactical', 'hypermodern'],
      style: { aggression: 26, solidity: 10, tactical: 96, endgameSkill: 92, chaos: 35, searchTimeMs: 850, maxDepth: 6 },
      description: "Murakkab va nostandart pozitsiyalarda tengsiz. Raqibni xato qilishga majbur qiladigan ayyor taktik tuzoqlar qo'yadi.",
      tacticalPhrases: [
        "Hikaru Nakamura raqib uchun kutilmagan taktik tuzoq tayyorlamoqda...",
        "Nakamura tezkor blits uslubida vaziyatni keskinlashtirmoqda.",
        "Ehtiyot bo'ling! Hikaru kutilmagan qarshi zarba imkoniyatini topdi."
      ]
    },
    {
      id: 'weiyi',
      name: 'Wei Yi',
      country: 'Xitoy',
      flag: '🇨🇳',
      rating: 2758,
      badge: 'Jahon #5',
      title: 'FIDE #5 (2758) • Sharqiy Taktik Daho',
      color: '#ef4444',
      rewardCoins: 3900,
      levelEquivalent: 950,
      styleTags: ['tactical', 'positional'],
      style: { aggression: 22, solidity: 18, tactical: 93, endgameSkill: 90, chaos: 20, searchTimeMs: 820, maxDepth: 5 },
      description: "Yoshligidan yorqin kombinatsiyalari bilan tanilgan, hozir esa juda muvozanatli va xavfli universal grossmeyster.",
      tacticalPhrases: [
        "Wei Yi kombinatsion zarba va shohga hujum chiziqlarini ochmoqda...",
        "Xitoylik grossmeyster markaz va flang o'rtasida muvozanat saqlamoqda.",
        "Wei Yi raqib figuralarini bog'lab qo'yish (pin) taktikasini qo'llamoqda."
      ]
    },
    {
      id: 'so',
      name: 'Wesley So',
      country: 'AQSH',
      flag: '🇺🇸',
      rating: 2757,
      badge: 'Jahon #6',
      title: 'FIDE #6 (2757) • Temir Himoya & Aniqlik',
      color: '#64748b',
      rewardCoins: 3800,
      levelEquivalent: 945,
      styleTags: ['solid', 'positional'],
      style: { aggression: 10, solidity: 30, tactical: 90, endgameSkill: 94, chaos: 8, searchTimeMs: 820, maxDepth: 5 },
      description: "Deyarli xato qilmaydigan o'ta ishonchli pozitsion usta. Raqibning shoshma-shoshar hujumlarini sovuqqonlik bilan qaytaradi.",
      tacticalPhrases: [
        "Wesley So temirdek mustahkam himoya qurib, qarshi hujumni kutmoqda...",
        "So pozitsiyadagi barcha zaifliklarni yopib, xavfsiz ustunlikka intilmoqda.",
        "Sovuqqon aniqlik: Wesley ortiqcha tavakkal qilmay, to'g'ri yurishni topdi."
      ]
    },
    {
      id: 'firouzja',
      name: 'Alireza Firouzja',
      country: 'Fransiya',
      flag: '🇫🇷',
      rating: 2756,
      badge: 'Jahon #7',
      title: 'FIDE #7 (2756) • Ijodiy Hujumchi',
      color: '#ec4899',
      rewardCoins: 3800,
      levelEquivalent: 945,
      styleTags: ['sharp', 'tactical'],
      style: { aggression: 32, solidity: 6, tactical: 94, endgameSkill: 89, chaos: 38, searchTimeMs: 820, maxDepth: 5 },
      description: "Nostandart piyoda qurbonliklari, shoh qanotiga shiddatli yurishlar va ijodiy hujumlar bilan ajralib turadi.",
      tacticalPhrases: [
        "Alireza Firouzja shoh qanotida kutilmagan piyoda hujumi boshlamoqda...",
        "Firouzja tashabbus uchun material qurbon qilishga ham tayyor!",
        "Ijodiy bosim: Alireza o'yinni eng murakkab yo'lga burmoqda."
      ]
    },
    {
      id: 'giri',
      name: 'Anish Giri',
      country: 'Niderlandiya',
      flag: '🇳🇱',
      rating: 2756,
      badge: 'Jahon #8',
      title: 'FIDE #8 (2756) • Strategiya & Nazariya',
      color: '#f97316',
      rewardCoins: 3600,
      levelEquivalent: 935,
      styleTags: ['solid', 'positional'],
      style: { aggression: 12, solidity: 28, tactical: 91, endgameSkill: 92, chaos: 10, searchTimeMs: 800, maxDepth: 5 },
      description: "Eng kuchli debyut bilimdoni va strategik himoya ustasi. Har bir zaif katakni darhol sezadi.",
      tacticalPhrases: [
        "Anish Giri klassik nazariya bo'yicha eng mustahkam strategik chiziqni tanladi...",
        "Giri raqibning hujum g'oyalarini oldindan neytrallashtirmoqda.",
        "Pozitsion nazorat: Anish muhim markaziy katakni egalladi."
      ]
    },
    {
      id: 'praggnanandhaa',
      name: 'R. Praggnanandhaa',
      country: 'Hindiston',
      flag: '🇮🇳',
      rating: 2751,
      badge: 'Jahon #10',
      title: 'FIDE #10 (2751) • Sovuqqon Taktik',
      color: '#14b8a6',
      rewardCoins: 3500,
      levelEquivalent: 930,
      styleTags: ['universal', 'tactical'],
      style: { aggression: 20, solidity: 18, tactical: 93, endgameSkill: 91, chaos: 18, searchTimeMs: 800, maxDepth: 5 },
      description: "Har qanday turdagi pozitsiyada juda aqlli va sabrli o'ynaydi. Taktik zarbalar va endshpilda juda kuchli.",
      tacticalPhrases: [
        "Praggnanandhaa ko'p yurishli taktik hisob-kitobni yakunlamoqda...",
        "Pragg figuralar uyg'unligini oshirib, qarshi zarbaga tayyorlanmoqda.",
        "Sovuqqon taktika: yosh grossmeyster eng aniq davomni topdi."
      ]
    },
    {
      id: 'keymer',
      name: 'Vincent Keymer',
      country: 'Germaniya',
      flag: '🇩🇪',
      rating: 2750,
      badge: 'Jahon #11',
      title: 'FIDE #11 (2750) • Klassik Strateg',
      color: '#6366f1',
      rewardCoins: 3200,
      levelEquivalent: 920,
      styleTags: ['positional', 'solid'],
      style: { aggression: 15, solidity: 22, tactical: 90, endgameSkill: 91, chaos: 12, searchTimeMs: 780, maxDepth: 5 },
      description: "Tartibli klassik shaxmat, chuqur strategik rejalar va og'ir figuralar bilan aniq o'ynash ustasi.",
      tacticalPhrases: [
        "Vincent Keymer ochiq vertikal liniyani ruxlar uchun egallamoqda...",
        "Keymer tartibli ravishda pozitsion ustunlikni kuchaytirmoqda.",
        "Klassik maktab: Vincent eng mantiqiy strategik yurishni amalga oshirdi."
      ]
    },
    {
      id: 'anand',
      name: 'Viswanathan Anand',
      country: 'Hindiston',
      flag: '🇮🇳',
      rating: 2739,
      badge: '5 Karra Jahon Chempioni',
      title: 'FIDE #13 (2739) • Tezkor Chaqmoq',
      color: '#d97706',
      rewardCoins: 3400,
      levelEquivalent: 925,
      styleTags: ['universal', 'tactical', 'sharp'],
      style: { aggression: 22, solidity: 18, tactical: 94, endgameSkill: 91, chaos: 20, searchTimeMs: 780, maxDepth: 5 },
      description: "Afsonaviy 5 karra Jahon Chempioni. 2026-yilda ham Top-15 safida! Chaqmoqdek tez taktik ko'rish qobiliyatiga ega.",
      tacticalPhrases: [
        "Vishy Anand afsonaviy tezkor hisob-kitob bilan klassik kombinatsiya izlamoqda...",
        "5 karra Jahon Chempioni markaziy figuralarni faollashtirmoqda.",
        "Anand raqib shohi himoyasidagi nozik bo'shliqni payqadi."
      ]
    },
    {
      id: 'nepomniachtchi',
      name: 'Ian Nepomniachtchi',
      country: 'FIDE',
      flag: '🏳️',
      rating: 2725,
      badge: "2 Karra JCH Da'vogari",
      title: 'FIDE #16 (2725) • Shiddatli Hujumchi',
      color: '#dc2626',
      rewardCoins: 3100,
      levelEquivalent: 915,
      styleTags: ['sharp', 'tactical'],
      style: { aggression: 30, solidity: 10, tactical: 93, endgameSkill: 88, chaos: 34, searchTimeMs: 760, maxDepth: 5 },
      description: "Juda tez qaror qabul qiladi va raqib shohiga qarshi qo'rqmasdan keskin hujumlar uyushtiradi.",
      tacticalPhrases: [
        "Ian Nepomniachtchi tezkor va shiddatli taktik hujum tayyorlamoqda...",
        "Nepo shohga qarshi og'ir figuralarni birlashtirmoqda.",
        "Keskin burilish: Nepomniachtchi tavakkalchi va xavfli yurish tanladi."
      ]
    },
    {
      id: 'erigaisi',
      name: 'Arjun Erigaisi',
      country: 'Hindiston',
      flag: '🇮🇳',
      rating: 2724,
      badge: 'Top-20 Elita',
      title: 'FIDE #17 (2724) • Agressiv Yirtqich',
      color: '#22c55e',
      rewardCoins: 3000,
      levelEquivalent: 910,
      styleTags: ['sharp', 'tactical', 'hypermodern'],
      style: { aggression: 35, solidity: 6, tactical: 94, endgameSkill: 89, chaos: 40, searchTimeMs: 760, maxDepth: 5 },
      description: "Zamonaviy shaxmatning eng agressiv o'yinchilaridan biri. Har bir partiyada g'alaba uchun maksimal keskinlik yaratadi.",
      tacticalPhrases: [
        "Arjun Erigaisi maksimal keskinlik va shohga to'g'ridan-to'g'ri hujum qidirmoqda...",
        "Erigaisi murakkab hisob-kitobda raqibni sinovdan o'tkazmoqda.",
        "Agressiv uslub: Arjun kutilmagan taktik zarba tayyorladi."
      ]
    }
  ];

  // 10 Tiers across the 1000 levels
  const LEVEL_TIERS = [
    { min: 1, max: 100, name: 'Yangi Boshlovchi', eloRange: '250 - 700', color: '#94a3b8' },
    { min: 101, max: 200, name: 'Havaskor', eloRange: '700 - 1050', color: '#38bdf8' },
    { min: 201, max: 300, name: 'Klub O\'yinchisi', eloRange: '1050 - 1350', color: '#22c55e' },
    { min: 301, max: 400, name: 'Razryadchi', eloRange: '1350 - 1650', color: '#10b981' },
    { min: 401, max: 500, name: 'Kuchli Taktik', eloRange: '1650 - 1900', color: '#eab308' },
    { min: 501, max: 600, name: 'Ustozlikka Nomzod', eloRange: '1900 - 2150', color: '#f97316' },
    { min: 601, max: 750, name: 'FIDE Ustasi (FM/IM)', eloRange: '2150 - 2450', color: '#ec4899' },
    { min: 751, max: 880, name: 'Grossmeyster (GM)', eloRange: '2450 - 2680', color: '#a855f7' },
    { min: 881, max: 960, name: 'Jahon Elitasi', eloRange: '2680 - 2820', color: '#ef4444' },
    { min: 961, max: 1000, name: 'Mutlaq Ustoz', eloRange: '2820 - 3000+', color: '#f59e0b' }
  ];

  function getLevelReward(level) {
    const lvl = Math.max(1, Math.min(1000, level | 0));
    // Smooth convex curve: Level 1 = 5 coins, Level 500 ~ 2778 coins, Level 1000 = 10000 coins
    return Math.round(5 + 9995 * Math.pow((lvl - 1) / 999, 1.85));
  }

  function getLevelTier(level) {
    for (let i = 0; i < LEVEL_TIERS.length; i++) {
      if (level >= LEVEL_TIERS[i].min && level <= LEVEL_TIERS[i].max) return LEVEL_TIERS[i];
    }
    return LEVEL_TIERS[0];
  }

  function getLevelElo(level) {
    const lvl = Math.max(1, Math.min(1000, level | 0));
    return Math.round(250 + 2750 * Math.pow((lvl - 1) / 999, 0.92));
  }

  return {
    MASTER_OPENINGS,
    CHAMPIONS,
    LEVEL_TIERS,
    getLevelReward,
    getLevelTier,
    getLevelElo
  };
});
