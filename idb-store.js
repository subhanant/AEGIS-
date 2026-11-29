// AEGIS — IndexedDB Offline Cache & Sync Queue
// Persists server responses (user profile, SOS event history) for offline viewing
// and stores offline mutations (profile updates, SOS dispatches) for automatic sync.
(function (globalScope) {
  'use strict';

  const DB_NAME = 'aegis_offline_db';
  const DB_VERSION = 1;
  const STORE_CACHE = 'cache';
  const STORE_PENDING = 'pending_sync';

  let dbPromise = null;

  function openDb() {
    if (typeof indexedDB === 'undefined') {
      return Promise.resolve(null);
    }
    if (dbPromise) return dbPromise;

    dbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = (event) => {
          const db = event.target.result;
          if (!db.objectStoreNames.contains(STORE_CACHE)) {
            db.createObjectStore(STORE_CACHE, { keyPath: 'key' });
          }
          if (!db.objectStoreNames.contains(STORE_PENDING)) {
            db.createObjectStore(STORE_PENDING, { keyPath: 'id', autoIncrement: true });
          }
        };
        req.onsuccess = () => {
          const db = req.result;
          db.onversionchange = () => {
            db.close();
            dbPromise = null;
          };
          resolve(db);
        };
        req.onerror = () => {
          dbPromise = null;
          resolve(null);
        };
        req.onblocked = () => resolve(null);
      } catch {
        dbPromise = null;
        resolve(null);
      }
    });

    return dbPromise;
  }

  async function runStoreTx(storeName, mode, operation, fallbackValue) {
    const db = await openDb();
    if (!db) return fallbackValue;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(storeName, mode);
        const store = tx.objectStore(storeName);
        const req = operation(store);
        if (req && typeof req.onsuccess !== 'undefined') {
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => resolve(fallbackValue);
        } else {
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => resolve(fallbackValue);
        }
      } catch {
        resolve(fallbackValue);
      }
    });
  }

  async function getCache(key) {
    const record = await runStoreTx(STORE_CACHE, 'readonly', (s) => s.get(key), null);
    return record ? record.value : null;
  }

  async function setCache(key, value) {
    return runStoreTx(
      STORE_CACHE,
      'readwrite',
      (s) => s.put({ key, value, updatedAt: Date.now() }),
      false
    );
  }

  async function deleteCache(key) {
    return runStoreTx(STORE_CACHE, 'readwrite', (s) => s.delete(key), false);
  }

  async function getPendingSync() {
    const list = await runStoreTx(STORE_PENDING, 'readonly', (s) => s.getAll(), []);
    return Array.isArray(list) ? list : [];
  }

  async function addPendingSync(kind, payload, dedupeKey = null) {
    const db = await openDb();
    if (!db) return false;
    const existing = dedupeKey ? await getPendingSync() : [];
    const match = dedupeKey
      ? existing.find((item) => item.kind === kind && item.dedupeKey === dedupeKey)
      : null;

    const record = {
      kind,
      payload,
      dedupeKey: dedupeKey || null,
      createdAt: match ? match.createdAt : new Date().toISOString(),
      updatedAt: Date.now()
    };
    if (match && typeof match.id !== 'undefined') {
      record.id = match.id;
    }

    return runStoreTx(STORE_PENDING, 'readwrite', (s) => s.put(record), false);
  }

  async function removePendingSync(id) {
    return runStoreTx(STORE_PENDING, 'readwrite', (s) => s.delete(id), false);
  }

  async function clearPendingSync() {
    return runStoreTx(STORE_PENDING, 'readwrite', (s) => s.clear(), false);
  }

  async function getCachedProfile() {
    return getCache('user_profile');
  }

  async function setCachedProfile(user) {
    if (!user) return false;
    return setCache('user_profile', user);
  }

  async function getCachedSosEvents() {
    const events = await getCache('sos_events');
    return Array.isArray(events) ? events : [];
  }

  async function setCachedSosEvents(events) {
    if (!Array.isArray(events)) return false;
    return setCache('sos_events', events);
  }

  async function clearCachedUserData() {
    await deleteCache('user_profile');
    await deleteCache('sos_events');
    await clearPendingSync();
  }

  globalScope.AegisIDB = {
    getCache,
    setCache,
    deleteCache,
    getCachedProfile,
    setCachedProfile,
    getCachedSosEvents,
    setCachedSosEvents,
    addPendingSync,
    getPendingSync,
    removePendingSync,
    clearPendingSync,
    clearCachedUserData
  };
})(window);
