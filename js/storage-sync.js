(function (root) {
  'use strict';

  const STORAGE_KEY = 'shaxmat_arena_profile_v1';
  const FB_CONFIG_KEY = 'shaxmat_arena_firebase_cfg_v1';

  const DEFAULT_PROFILE = {
    user: {
      uid: 'local_' + Math.random().toString(36).slice(2, 10),
      name: 'Shaxmatchi',
      email: '',
      photoURL: '',
      provider: 'local'
    },
    coins: 50,
    unlockedLevel: 1,
    clearedLevels: {},
    defeatedChampions: [],
    ownedBoards: ['wood'],
    ownedPieces: ['classic'],
    equippedBoard: 'wood',
    equippedPiece: 'classic',
    soundEnabled: true,
    autoFlipFriend: false,
    stats: {
      wins: 0,
      losses: 0,
      draws: 0,
      onlineWins: 0
    },
    activeGame: null,
    updatedAt: Date.now()
  };

  let firebaseApp = null;
  let firebaseAuth = null;
  let firebaseDb = null; // Firestore
  let firebaseRtdb = null; // Realtime DB
  let authChangeCallbacks = [];

  function cloneDefault() {
    return JSON.parse(JSON.stringify(DEFAULT_PROFILE));
  }

  function loadProfile() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return cloneDefault();
      const parsed = JSON.parse(raw);
      return {
        ...cloneDefault(),
        ...parsed,
        user: { ...DEFAULT_PROFILE.user, ...(parsed.user || {}) },
        stats: { ...DEFAULT_PROFILE.stats, ...(parsed.stats || {}) }
      };
    } catch (e) {
      return cloneDefault();
    }
  }

  function saveProfileLocal(profile) {
    profile.updatedAt = Date.now();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
    } catch (e) {
      console.warn('LocalStorage save failed:', e);
    }
  }

  function getFirebaseConfig() {
    if (root.SHAXMAT_FIREBASE_CONFIG && root.SHAXMAT_FIREBASE_CONFIG.apiKey) {
      return root.SHAXMAT_FIREBASE_CONFIG;
    }
    try {
      const raw = localStorage.getItem(FB_CONFIG_KEY);
      if (!raw) return null;
      const cfg = JSON.parse(raw);
      return cfg && cfg.apiKey ? cfg : null;
    } catch (e) {
      return null;
    }
  }

  function saveFirebaseConfig(cfg) {
    if (!cfg || !cfg.apiKey) {
      localStorage.removeItem(FB_CONFIG_KEY);
      return false;
    }
    localStorage.setItem(FB_CONFIG_KEY, JSON.stringify(cfg));
    return true;
  }

  function isFirebaseReady() {
    return !!(firebaseApp && firebaseAuth);
  }

  async function initFirebaseIfConfigured() {
    const cfg = getFirebaseConfig();
    if (!cfg || typeof root.firebase === 'undefined') return false;
    try {
      if (!firebaseApp) {
        firebaseApp = root.firebase.apps && root.firebase.apps.length
          ? root.firebase.app()
          : root.firebase.initializeApp(cfg);
      }
      firebaseAuth = root.firebase.auth();
      if (root.firebase.firestore) firebaseDb = root.firebase.firestore();
      if (root.firebase.database && cfg.databaseURL) firebaseRtdb = root.firebase.database();

      firebaseAuth.onAuthStateChanged(async (fbUser) => {
        if (fbUser) {
          const cloudData = await pullCloudProfile(fbUser.uid);
          authChangeCallbacks.forEach((cb) => cb(fbUser, cloudData));
        } else {
          authChangeCallbacks.forEach((cb) => cb(null, null));
        }
      });
      return true;
    } catch (err) {
      console.warn('Firebase init error:', err);
      return false;
    }
  }

  async function signInWithGoogle(currentProfile) {
    if (!firebaseAuth) {
      await initFirebaseIfConfigured();
    }
    if (firebaseAuth && root.firebase && root.firebase.auth) {
      const provider = new root.firebase.auth.GoogleAuthProvider();
      const result = await firebaseAuth.signInWithPopup(provider);
      const u = result.user;
      return {
        mode: 'firebase',
        user: {
          uid: u.uid,
          name: u.displayName || 'Google Foydalanuvchi',
          email: u.email || '',
          photoURL: u.photoURL || '',
          provider: 'google'
        }
      };
    }
    // Fallback when Firebase project keys are not yet configured
    return { mode: 'needs_config' };
  }

  async function signOutGoogle() {
    if (firebaseAuth) {
      await firebaseAuth.signOut();
    }
  }

  async function pushCloudProfile(profile) {
    if (!firebaseDb || !firebaseAuth || !firebaseAuth.currentUser) return false;
    try {
      const uid = firebaseAuth.currentUser.uid;
      await firebaseDb.collection('shaxmat_users').doc(uid).set(profile, { merge: true });
      return true;
    } catch (e) {
      console.warn('Cloud push error:', e);
      return false;
    }
  }

  async function pullCloudProfile(uid) {
    if (!firebaseDb || !uid) return null;
    try {
      const doc = await firebaseDb.collection('shaxmat_users').doc(uid).get();
      return doc.exists ? doc.data() : null;
    } catch (e) {
      console.warn('Cloud pull error:', e);
      return null;
    }
  }

  function mergeProfiles(localProf, cloudProf) {
    if (!cloudProf) return localProf;
    const ownedBoards = Array.from(new Set([...(localProf.ownedBoards || []), ...(cloudProf.ownedBoards || [])]));
    const ownedPieces = Array.from(new Set([...(localProf.ownedPieces || []), ...(cloudProf.ownedPieces || [])]));
    const defeatedChampions = Array.from(new Set([...(localProf.defeatedChampions || []), ...(cloudProf.defeatedChampions || [])]));
    const clearedLevels = { ...(localProf.clearedLevels || {}), ...(cloudProf.clearedLevels || {}) };

    const useCloudPrimary = (cloudProf.updatedAt || 0) >= (localProf.updatedAt || 0);
    const primary = useCloudPrimary ? cloudProf : localProf;
    return {
      ...cloneDefault(),
      ...primary,
      coins: Math.max(localProf.coins || 0, cloudProf.coins || 0),
      unlockedLevel: Math.max(localProf.unlockedLevel || 1, cloudProf.unlockedLevel || 1),
      ownedBoards,
      ownedPieces,
      defeatedChampions,
      clearedLevels
    };
  }

  root.StorageSync = {
    loadProfile,
    saveProfileLocal,
    getFirebaseConfig,
    saveFirebaseConfig,
    initFirebaseIfConfigured,
    isFirebaseReady,
    getRtdb: () => firebaseRtdb,
    signInWithGoogle,
    signOutGoogle,
    pushCloudProfile,
    pullCloudProfile,
    mergeProfiles,
    onAuthStateChanged(cb) {
      authChangeCallbacks.push(cb);
    }
  };
})(window);
