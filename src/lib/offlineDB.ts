/**
 * IndexedDB Service for Offline Data Storage
 * Manages local storage of tournament data, captures, and sync queue
 */

const DB_NAME = 'fish-tournament-offline';
const DB_VERSION = 4; // v4: hora_captura + cola persistente de envíos (upload_jobs)

export interface OfflineCaptura {
  id: string;
  equipo_id: string;
  torneo_id: string;
  especie: string;
  tag: boolean;
  tipo: 'PESAJE' | 'LIBERACION';
  estado: string;
  participante_id?: string | null;
  media_blob?: Blob;
  media_filename?: string;
  media_blobs?: Blob[];
  media_filenames?: string[];
  hora_captura?: string;
  created_at: string;
  synced: boolean;
  sync_error?: string;
}

/** Envío de captura persistido: sobrevive a cerrar la app o perder la señal. */
export interface PersistedUploadJob {
  id: string;
  userId: string;
  payload: {
    equipo_id: string;
    torneo_id: string;
    especie: string;
    tag: boolean;
    tipo: 'PESAJE' | 'LIBERACION';
    participante_id: string | null;
    hora_captura: string;
  };
  files: Array<{
    blob: Blob;
    name: string;
    type: 'image' | 'video';
    originalDate: string | null;
  }>;
  /** Archivos ya subidos a Storage (para reanudar sin resubirlos). */
  uploaded: Array<{ fileName: string; originalName: string; type: 'image' | 'video'; size: number; originalDate: string | null }>;
  /** Captura ya creada en el servidor (se registra antes de subir los archivos). */
  captura_id?: string | null;
  /** Archivos ya adjuntados a la captura (nombres en Storage). */
  attached?: string[];
  created_at: string;
  attempts: number;
}

export interface CachedTorneo {
  id: string;
  nombre: string;
  descripcion: string | null;
  fechas: string;
  sede: string;
  costo_inscripcion: number;
  activo: boolean;
  finalizado: boolean;
  cerrado_capturas: boolean;
  modalidad?: string;
  cached_at: string;
}

export interface CachedLeaderboard {
  torneo_id: string;
  equipos: Array<{
    id: string;
    nombre: string;
    capitan: string;
    puntos: number;
    capturas: number;
  }>;
  cached_at: string;
}

export interface SyncQueueItem {
  id: string;
  type: 'captura';
  data: OfflineCaptura;
  created_at: string;
  attempts: number;
  last_attempt?: string;
  error?: string;
}

export interface CachedSession {
  key: string;
  data: {
    userId: string;
    email: string;
    accessToken: string;
    refreshToken: string;
    expiresAt: number;
  };
  cached_at: string;
}

export class OfflineStorageUnavailable extends Error {
  constructor() {
    super("Almacenamiento del teléfono no disponible");
    this.name = "OfflineStorageUnavailable";
  }
}

/** Algunos navegadores (Modo Aislamiento de iOS, ventanas privadas, navegadores dentro de apps) no ofrecen IndexedDB. */
export function isOfflineStorageAvailable(): boolean {
  try {
    return typeof indexedDB !== "undefined" && indexedDB !== null;
  } catch {
    return false;
  }
}

class OfflineDBService {
  private db: IDBDatabase | null = null;
  private initPromise: Promise<IDBDatabase> | null = null;

  async init(): Promise<IDBDatabase> {
    if (this.db) return this.db;
    if (this.initPromise) return this.initPromise;
    if (!isOfflineStorageAvailable()) {
      throw new OfflineStorageUnavailable();
    }

    this.initPromise = new Promise((resolve, reject) => {
      let request: IDBOpenDBRequest;
      try {
        request = indexedDB.open(DB_NAME, DB_VERSION);
      } catch (e) {
        this.initPromise = null;
        reject(e);
        return;
      }

      request.onerror = () => {
        console.error('Error opening IndexedDB:', request.error);
        this.initPromise = null;
        reject(request.error);
      };


      request.onsuccess = () => {
        this.db = request.result;
        console.log('IndexedDB initialized successfully');
        resolve(this.db);
      };

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;

        // Store for offline captures pending sync
        if (!db.objectStoreNames.contains('capturas_offline')) {
          const capturasStore = db.createObjectStore('capturas_offline', { keyPath: 'id' });
          capturasStore.createIndex('synced', 'synced', { unique: false });
          capturasStore.createIndex('torneo_id', 'torneo_id', { unique: false });
        }

        // Store for cached tournament data
        if (!db.objectStoreNames.contains('torneos_cache')) {
          db.createObjectStore('torneos_cache', { keyPath: 'id' });
        }

        // Store for cached leaderboard data
        if (!db.objectStoreNames.contains('leaderboard_cache')) {
          db.createObjectStore('leaderboard_cache', { keyPath: 'torneo_id' });
        }

        // Store for sync queue
        if (!db.objectStoreNames.contains('sync_queue')) {
          const syncStore = db.createObjectStore('sync_queue', { keyPath: 'id' });
          syncStore.createIndex('type', 'type', { unique: false });
          syncStore.createIndex('created_at', 'created_at', { unique: false });
        }

        // Store for user/equipo cache
        if (!db.objectStoreNames.contains('user_cache')) {
          db.createObjectStore('user_cache', { keyPath: 'key' });
        }

        // NEW: Store for session persistence
        if (!db.objectStoreNames.contains('session_cache')) {
          db.createObjectStore('session_cache', { keyPath: 'key' });
        }

        // v4: cola persistente de envíos de captura (datos + archivos)
        if (!db.objectStoreNames.contains('upload_jobs')) {
          const jobsStore = db.createObjectStore('upload_jobs', { keyPath: 'id' });
          jobsStore.createIndex('created_at', 'created_at', { unique: false });
        }

        console.log('IndexedDB schema created/upgraded');
      };
    });

    return this.initPromise;
  }

  private async getDB(): Promise<IDBDatabase> {
    if (!this.db) {
      await this.init();
    }
    return this.db!;
  }

  // ============ Cola persistente de envíos ============
  async saveUploadJob(job: PersistedUploadJob): Promise<void> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('upload_jobs', 'readwrite');
      transaction.objectStore('upload_jobs').put(job);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
  }

  async getUploadJobs(): Promise<PersistedUploadJob[]> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('upload_jobs', 'readonly');
      const request = transaction.objectStore('upload_jobs').getAll();
      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => reject(request.error);
    });
  }

  async deleteUploadJob(id: string): Promise<void> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('upload_jobs', 'readwrite');
      transaction.objectStore('upload_jobs').delete(id);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
  }

  // ============ Capturas Offline ============
  async saveOfflineCaptura(captura: OfflineCaptura): Promise<void> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(['capturas_offline', 'sync_queue'], 'readwrite');
      const capturasStore = transaction.objectStore('capturas_offline');
      const syncStore = transaction.objectStore('sync_queue');

      capturasStore.put(captura);
      
      // Add to sync queue
      const syncItem: SyncQueueItem = {
        id: `sync_${captura.id}`,
        type: 'captura',
        data: captura,
        created_at: new Date().toISOString(),
        attempts: 0,
      };
      syncStore.put(syncItem);

      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
  }

  async getOfflineCapturas(torneoId?: string): Promise<OfflineCaptura[]> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('capturas_offline', 'readonly');
      const store = transaction.objectStore('capturas_offline');
      
      let request: IDBRequest;
      if (torneoId) {
        const index = store.index('torneo_id');
        request = index.getAll(torneoId);
      } else {
        request = store.getAll();
      }

      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => reject(request.error);
    });
  }

  async getPendingCapturas(): Promise<OfflineCaptura[]> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('capturas_offline', 'readonly');
      const store = transaction.objectStore('capturas_offline');
      const index = store.index('synced');
      const request = index.getAll(IDBKeyRange.only(0));

      request.onsuccess = () => {
        const results = (request.result || []).filter((item: OfflineCaptura) => !item.synced);
        resolve(results);
      };
      request.onerror = () => reject(request.error);
    });
  }

  async markCapturaSynced(id: string): Promise<void> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(['capturas_offline', 'sync_queue'], 'readwrite');
      const capturasStore = transaction.objectStore('capturas_offline');
      const syncStore = transaction.objectStore('sync_queue');

      const getRequest = capturasStore.get(id);
      getRequest.onsuccess = () => {
        if (getRequest.result) {
          const captura = getRequest.result;
          captura.synced = true;
          capturasStore.put(captura);
        }
        syncStore.delete(`sync_${id}`);
      };

      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
  }

  async deleteOfflineCaptura(id: string): Promise<void> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(['capturas_offline', 'sync_queue'], 'readwrite');
      const capturasStore = transaction.objectStore('capturas_offline');
      const syncStore = transaction.objectStore('sync_queue');

      capturasStore.delete(id);
      syncStore.delete(`sync_${id}`);

      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
  }

  // ============ Torneo Cache ============
  async cacheTorneo(torneo: CachedTorneo): Promise<void> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('torneos_cache', 'readwrite');
      const store = transaction.objectStore('torneos_cache');
      store.put({ ...torneo, cached_at: new Date().toISOString() });

      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
  }

  async getCachedTorneos(): Promise<CachedTorneo[]> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('torneos_cache', 'readonly');
      const store = transaction.objectStore('torneos_cache');
      const request = store.getAll();

      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => reject(request.error);
    });
  }

  async getCachedTorneo(id: string): Promise<CachedTorneo | null> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('torneos_cache', 'readonly');
      const store = transaction.objectStore('torneos_cache');
      const request = store.get(id);

      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
    });
  }

  // ============ Leaderboard Cache ============
  async cacheLeaderboard(data: CachedLeaderboard): Promise<void> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('leaderboard_cache', 'readwrite');
      const store = transaction.objectStore('leaderboard_cache');
      store.put({ ...data, cached_at: new Date().toISOString() });

      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
  }

  async getCachedLeaderboard(torneoId: string): Promise<CachedLeaderboard | null> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('leaderboard_cache', 'readonly');
      const store = transaction.objectStore('leaderboard_cache');
      const request = store.get(torneoId);

      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
    });
  }

  // ============ User Cache ============
  async cacheUserData(key: string, data: any): Promise<void> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('user_cache', 'readwrite');
      const store = transaction.objectStore('user_cache');
      store.put({ key, data, cached_at: new Date().toISOString() });

      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
  }

  async getCachedUserData(key: string): Promise<any | null> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('user_cache', 'readonly');
      const store = transaction.objectStore('user_cache');
      const request = store.get(key);

      request.onsuccess = () => resolve(request.result?.data || null);
      request.onerror = () => reject(request.error);
    });
  }

  // ============ Session Cache ============
  async cacheSession(sessionData: CachedSession['data']): Promise<void> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('session_cache', 'readwrite');
      const store = transaction.objectStore('session_cache');
      store.put({ key: 'current_session', data: sessionData, cached_at: new Date().toISOString() });

      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
  }

  async getCachedSession(): Promise<CachedSession['data'] | null> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('session_cache', 'readonly');
      const store = transaction.objectStore('session_cache');
      const request = store.get('current_session');

      request.onsuccess = () => resolve(request.result?.data || null);
      request.onerror = () => reject(request.error);
    });
  }

  async clearSession(): Promise<void> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('session_cache', 'readwrite');
      const store = transaction.objectStore('session_cache');
      store.clear();

      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
  }

  /**
   * Borra del `user_cache` todo lo que ata este navegador a un usuario:
   * profile_*, roles_*, has_inscription_* y cred_*. No toca capturas
   * offline ni sync_queue ni torneos cacheados.
   */
  async clearIdentityCache(): Promise<void> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('user_cache', 'readwrite');
      const store = tx.objectStore('user_cache');
      const req = store.getAllKeys();
      req.onsuccess = () => {
        const keys = (req.result || []) as IDBValidKey[];
        for (const k of keys) {
          const sk = String(k);
          if (
            sk.startsWith('profile_') ||
            sk.startsWith('roles_') ||
            sk.startsWith('has_inscription_') ||
            sk.startsWith('cred_')
          ) {
            store.delete(k);
          }
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  // ============ Credential Hash Cache ============
  async saveCredentialHash(email: string, hash: string): Promise<void> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('user_cache', 'readwrite');
      const store = transaction.objectStore('user_cache');
      store.put({ key: `cred_${email.toLowerCase()}`, data: hash, cached_at: new Date().toISOString() });
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
  }

  async getCredentialHash(email: string): Promise<string | null> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('user_cache', 'readonly');
      const store = transaction.objectStore('user_cache');
      const request = store.get(`cred_${email.toLowerCase()}`);
      request.onsuccess = () => resolve(request.result?.data || null);
      request.onerror = () => reject(request.error);
    });
  }

  // ============ Sync Queue ============
  async getSyncQueue(): Promise<SyncQueueItem[]> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('sync_queue', 'readonly');
      const store = transaction.objectStore('sync_queue');
      const index = store.index('created_at');
      const request = index.getAll();

      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => reject(request.error);
    });
  }

  async updateSyncQueueItem(item: SyncQueueItem): Promise<void> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('sync_queue', 'readwrite');
      const store = transaction.objectStore('sync_queue');
      store.put(item);

      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
  }

  async removeSyncQueueItem(id: string): Promise<void> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('sync_queue', 'readwrite');
      const store = transaction.objectStore('sync_queue');
      store.delete(id);

      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
  }

  // ============ Cleanup ============
  async clearTournamentData(torneoId: string): Promise<void> {
    const db = await this.getDB();
    return new Promise(async (resolve, reject) => {
      try {
        const capturas = await this.getOfflineCapturas(torneoId);
        
        const transaction = db.transaction(
          ['capturas_offline', 'leaderboard_cache', 'torneos_cache', 'sync_queue'],
          'readwrite'
        );

        const capturasStore = transaction.objectStore('capturas_offline');
        const leaderboardStore = transaction.objectStore('leaderboard_cache');
        const torneosStore = transaction.objectStore('torneos_cache');
        const syncStore = transaction.objectStore('sync_queue');

        capturas.forEach(c => {
          capturasStore.delete(c.id);
          syncStore.delete(`sync_${c.id}`);
        });

        leaderboardStore.delete(torneoId);
        torneosStore.delete(torneoId);

        transaction.oncomplete = () => {
          console.log(`Cleaned up offline data for tournament ${torneoId}`);
          resolve();
        };
        transaction.onerror = () => reject(transaction.error);
      } catch (error) {
        reject(error);
      }
    });
  }

  async clearAllData(): Promise<void> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(
        ['capturas_offline', 'torneos_cache', 'leaderboard_cache', 'sync_queue', 'user_cache', 'session_cache'],
        'readwrite'
      );

      transaction.objectStore('capturas_offline').clear();
      transaction.objectStore('torneos_cache').clear();
      transaction.objectStore('leaderboard_cache').clear();
      transaction.objectStore('sync_queue').clear();
      transaction.objectStore('user_cache').clear();
      transaction.objectStore('session_cache').clear();

      transaction.oncomplete = () => {
        console.log('All offline data cleared');
        resolve();
      };
      transaction.onerror = () => reject(transaction.error);
    });
  }
}

export const offlineDB = new OfflineDBService();
