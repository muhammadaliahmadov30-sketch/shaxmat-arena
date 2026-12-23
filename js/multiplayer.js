(function (root) {
  'use strict';

  const ROOM_PREFIX = 'shaxmat-arena-2026-';
  const AUTO_SLOTS = 4; // PeerJS public auto-match slots when Firebase RTDB isn't configured

  class OnlineManager {
    constructor(handlers) {
      this.handlers = handlers || {};
      this.peer = null;
      this.conn = null;
      this.bc = null;
      this.roomId = null;
      this.myColor = 'w';
      this.connected = false;
      this.opponentName = 'Raqib';
      this.rtdbRef = null;
      this.autoAbort = false;
    }

    generateCode() {
      const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      let code = '';
      for (let i = 0; i < 6; i++) {
        code += chars[(Math.random() * chars.length) | 0];
      }
      return code;
    }

    emitStatus(status, text) {
      if (this.handlers.onStatus) this.handlers.onStatus(status, text);
    }

    emitMessage(msg) {
      if (this.handlers.onMessage) this.handlers.onMessage(msg);
    }

    send(payload) {
      if (this.conn && this.conn.open) {
        this.conn.send(payload);
      }
      if (this.bc) {
        this.bc.postMessage({ roomId: this.roomId, sender: this.myColor, payload });
      }
      if (this.rtdbRef) {
        this.rtdbRef.child('messages').push({ sender: this.myColor, payload, ts: Date.now() });
      }
    }

    setupBroadcastChannel(roomId) {
      if (typeof BroadcastChannel === 'undefined') return;
      if (this.bc) this.bc.close();
      this.bc = new BroadcastChannel('shaxmat_bc_' + roomId);
      this.bc.onmessage = (ev) => {
        const d = ev.data;
        if (!d || d.sender === this.myColor) return;
        if (d.payload && d.payload.type === 'hello') {
          this.connected = true;
          this.opponentName = d.payload.name || 'Raqib';
          if (this.myColor === 'w') {
            this.bc.postMessage({
              roomId,
              sender: this.myColor,
              payload: { type: 'welcome', name: this.myName || 'Mezbon' }
            });
          }
          this.emitStatus('connected', `Ulandi (${this.opponentName})`);
        } else if (d.payload && d.payload.type === 'welcome') {
          this.connected = true;
          this.opponentName = d.payload.name || 'Mezbon';
          this.emitStatus('connected', `Ulandi (${this.opponentName})`);
        }
        this.emitMessage(d.payload);
      };
    }

    async createRoom(playerName, preferredCode) {
      this.disconnect();
      this.myName = playerName || 'Shaxmatchi';
      this.roomId = (preferredCode || this.generateCode()).toUpperCase();
      this.myColor = 'w';
      this.setupBroadcastChannel(this.roomId);

      // Try Firebase RTDB first if configured
      const rtdb = root.StorageSync && root.StorageSync.getRtdb();
      if (rtdb) {
        return this._createFirebaseRoom(rtdb, this.roomId);
      }

      // PeerJS WebRTC P2P
      if (typeof root.Peer === 'undefined') {
        this.emitStatus('waiting', `Xona tayyor (faqat shu brauzer tablari uchun, internet P2P kutubxonasi yuklanmadi). Kod: ${this.roomId}`);
        return this.roomId;
      }

      return new Promise((resolve) => {
        this.emitStatus('connecting', 'Onlayn xona ochilmoqda...');
        const peerId = ROOM_PREFIX + this.roomId;
        const peer = new root.Peer(peerId);
        this.peer = peer;

        peer.on('open', () => {
          this.emitStatus('waiting', `Do'stingizni kuting. Xona ID: ${this.roomId}`);
          resolve(this.roomId);
        });

        peer.on('connection', (conn) => {
          this.conn = conn;
          this._bindPeerConn(conn);
        });

        peer.on('error', (err) => {
          if (err.type === 'unavailable-id') {
            // Retry with a fresh code
            this.roomId = this.generateCode();
            this.createRoom(playerName, this.roomId).then(resolve);
          } else {
            this.emitStatus('error', 'Server bilan ulanishda xato: ' + err.type);
            resolve(this.roomId);
          }
        });
      });
    }

    async joinRoom(code, playerName) {
      this.disconnect();
      this.myName = playerName || 'Mehmon';
      this.roomId = code.trim().toUpperCase();
      this.myColor = 'b';
      this.setupBroadcastChannel(this.roomId);

      // Notify same-browser BroadcastChannel tab immediately
      if (this.bc) {
        this.bc.postMessage({
          roomId: this.roomId,
          sender: this.myColor,
          payload: { type: 'hello', name: this.myName }
        });
      }

      const rtdb = root.StorageSync && root.StorageSync.getRtdb();
      if (rtdb) {
        return this._joinFirebaseRoom(rtdb, this.roomId);
      }

      if (typeof root.Peer === 'undefined') {
        this.emitStatus('waiting', 'PeerJS kutubxonasi topilmadi — lokal tab orqali ulanildi.');
        return false;
      }

      return new Promise((resolve) => {
        this.emitStatus('connecting', `${this.roomId} xonasiga ulanilmoqda...`);
        const peer = new root.Peer();
        this.peer = peer;

        peer.on('open', () => {
          const conn = peer.connect(ROOM_PREFIX + this.roomId, { reliable: true });
          this.conn = conn;
          this._bindPeerConn(conn);
          conn.on('open', () => resolve(true));
        });

        peer.on('error', (err) => {
          this.emitStatus('error', `Xona topilmadi yoki ulanish uzildi (${err.type}).`);
          resolve(false);
        });
      });
    }

    _bindPeerConn(conn) {
      conn.on('open', () => {
        this.connected = true;
        conn.send({ type: 'hello', name: this.myName });
        this.emitStatus('connected', 'Raqib bilan ulanish o\'rnatildi!');
      });

      conn.on('data', (data) => {
        if (data && data.type === 'hello') {
          this.opponentName = data.name || 'Raqib';
          if (this.myColor === 'w') {
            conn.send({ type: 'welcome', name: this.myName });
          }
          this.emitStatus('connected', `Ulandi: ${this.opponentName}`);
        } else if (data && data.type === 'welcome') {
          this.opponentName = data.name || 'Mezbon';
          this.emitStatus('connected', `Ulandi: ${this.opponentName}`);
        }
        this.emitMessage(data);
      });

      conn.on('close', () => {
        this.connected = false;
        this.emitStatus('disconnected', 'Raqib aloqadan uzildi.');
      });
    }

    async _createFirebaseRoom(rtdb, roomId) {
      this.rtdbRef = rtdb.ref('shaxmat_rooms/' + roomId);
      await this.rtdbRef.set({
        host: this.myName,
        status: 'waiting',
        createdAt: Date.now()
      });
      this._listenFirebaseRoom();
      this.emitStatus('waiting', `Firebase Xona tayyor! ID: ${roomId}`);
      return roomId;
    }

    async _joinFirebaseRoom(rtdb, roomId) {
      this.rtdbRef = rtdb.ref('shaxmat_rooms/' + roomId);
      const snap = await this.rtdbRef.once('value');
      if (!snap.exists()) {
        this.emitStatus('error', 'Bunday ID li xona topilmadi.');
        return false;
      }
      const val = snap.val();
      this.opponentName = val.host || 'Mezbon';
      await this.rtdbRef.update({ guest: this.myName, status: 'playing' });
      this._listenFirebaseRoom();
      this.connected = true;
      this.emitStatus('connected', `Ulandi: ${this.opponentName}`);
      this.send({ type: 'hello', name: this.myName });
      return true;
    }

    _listenFirebaseRoom() {
      if (!this.rtdbRef) return;
      this.rtdbRef.child('messages').on('child_added', (snap) => {
        const msg = snap.val();
        if (!msg || msg.sender === this.myColor) return;
        if (msg.payload && msg.payload.type === 'hello') {
          this.connected = true;
          this.opponentName = msg.payload.name || 'Raqib';
          this.emitStatus('connected', `Ulandi: ${this.opponentName}`);
        }
        this.emitMessage(msg.payload);
      });
    }

    async autoMatch(playerName) {
      this.disconnect();
      this.autoAbort = false;
      this.myName = playerName || 'Shaxmatchi';

      // 1. Firebase RTDB matchmaking queue if configured
      const rtdb = root.StorageSync && root.StorageSync.getRtdb();
      if (rtdb) {
        this.emitStatus('connecting', 'Global navbatdan raqib qidirilmoqda...');
        const qRef = rtdb.ref('shaxmat_queue');
        const snap = await qRef.orderByChild('ts').limitToFirst(5).once('value');
        const now = Date.now();
        let matchedRoom = null;
        let matchedKey = null;
        snap.forEach((child) => {
          const val = child.val();
          if (val && now - val.ts < 45000 && val.roomId) {
            matchedRoom = val.roomId;
            matchedKey = child.key;
          }
        });
        if (matchedRoom && matchedKey) {
          await qRef.child(matchedKey).remove();
          return this.joinRoom(matchedRoom, playerName);
        }
        const newCode = this.generateCode();
        const myEntry = qRef.push({ roomId: newCode, name: this.myName, ts: Date.now() });
        myEntry.onDisconnect().remove();
        return this.createRoom(playerName, newCode);
      }

      // 2. PeerJS deterministic lobby slot fallback
      if (typeof root.Peer === 'undefined') {
        this.emitStatus('error', "Avto-qidiruv uchun internet yoki Firebase RTDB ulanishi kerak.");
        return null;
      }

      this.emitStatus('connecting', 'Onlayn raqib qidirilmoqda...');
      // Try joining slot 0..AUTO_SLOTS-1; if none waiting, claim the first free slot as host
      for (let slot = 1; slot <= AUTO_SLOTS; slot++) {
        if (this.autoAbort) return null;
        const code = 'AUTO' + slot;
        const ok = await this._tryAutoJoinOrHost(code, playerName);
        if (ok) return code;
      }
      this.emitStatus('error', "Hozircha bo'sh xona topilmadi, ID yarating.");
      return null;
    }

    _tryAutoJoinOrHost(code, playerName) {
      return new Promise((resolve) => {
        const peerId = ROOM_PREFIX + code;
        const testPeer = new root.Peer(peerId);
        let settled = false;

        testPeer.on('open', () => {
          // We claimed the host slot! Wait for an opponent to join
          if (settled) return;
          settled = true;
          this.peer = testPeer;
          this.roomId = code;
          this.myColor = 'w';
          this.emitStatus('waiting', 'Navbatda turibsiz... Boshqa o\'yinchi kirishi kutilmoqda.');
          testPeer.on('connection', (conn) => {
            this.conn = conn;
            this._bindPeerConn(conn);
          });
          resolve(true);
        });

        testPeer.on('error', (err) => {
          if (settled) return;
          if (err.type === 'unavailable-id') {
            // Someone is already waiting in this slot! Connect as guest
            settled = true;
            testPeer.destroy();
            this.joinRoom(code, playerName).then((joined) => resolve(joined));
          } else {
            settled = true;
            resolve(false);
          }
        });
      });
    }

    disconnect() {
      this.autoAbort = true;
      this.connected = false;
      if (this.conn) {
        try { this.conn.close(); } catch (e) {}
        this.conn = null;
      }
      if (this.peer) {
        try { this.peer.destroy(); } catch (e) {}
        this.peer = null;
      }
      if (this.bc) {
        try { this.bc.close(); } catch (e) {}
        this.bc = null;
      }
      if (this.rtdbRef) {
        try { this.rtdbRef.child('messages').off(); } catch (e) {}
        this.rtdbRef = null;
      }
    }
  }

  root.OnlineManager = OnlineManager;
})(window);
