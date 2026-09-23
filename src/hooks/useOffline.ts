import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { offlineDB, OfflineCaptura, SyncQueueItem } from '@/lib/offlineDB';
import { toast } from 'sonner';
import { uploadWithRetry } from '@/lib/uploadCaptura';

let globalSyncInProgress = false;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SYNC_LOCK_KEY = 'mdg_offline_sync_lock';
const SYNC_LOCK_TTL_MS = 45_000;

function isUuid(value: string) {
  return UUID_PATTERN.test(value);
}

function fnv1a(input: string, seed = 0x811c9dc5) {
  let hash = seed >>> 0;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

function toUuidFromHex(hex: string) {
  const chars = hex.padEnd(32, '0').slice(0, 32).split('');
  chars[12] = '4';
  chars[16] = ((parseInt(chars[16], 16) & 0x3) | 0x8).toString(16);

  return `${chars.slice(0, 8).join('')}-${chars.slice(8, 12).join('')}-${chars.slice(12, 16).join('')}-${chars.slice(16, 20).join('')}-${chars.slice(20, 32).join('')}`;
}

function getStableServerCapturaId(localId: string) {
  if (isUuid(localId)) return localId;

  const hex = [
    fnv1a(localId).toString(16).padStart(8, '0'),
    fnv1a(`mdg:${localId}`).toString(16).padStart(8, '0'),
    fnv1a(`${localId}:captura`).toString(16).padStart(8, '0'),
    fnv1a(`offline:${localId}`).toString(16).padStart(8, '0'),
  ].join('');

  return toUuidFromHex(hex);
}

function isDuplicateDatabaseError(error: unknown) {
  if (!error || typeof error !== 'object') return false;
  const maybeError = error as { code?: string; message?: string; details?: string };
  const message = `${maybeError.message || ''} ${maybeError.details || ''}`.toLowerCase();

  return maybeError.code === '23505' || message.includes('duplicate key') || message.includes('already exists');
}

function isDuplicateStorageError(error: unknown) {
  if (!error || typeof error !== 'object') return false;
  const maybeError = error as { message?: string; statusCode?: string };
  const message = (maybeError.message || '').toLowerCase();

  return maybeError.statusCode === '409' || message.includes('already exists') || message.includes('duplicate');
}

function readSyncLock() {
  if (typeof window === 'undefined') return null;

  try {
    const raw = window.localStorage.getItem(SYNC_LOCK_KEY);
    return raw ? JSON.parse(raw) as { ownerId: string; timestamp: number } : null;
  } catch {
    return null;
  }
}

function writeSyncLock(ownerId: string) {
  if (typeof window === 'undefined') return;

  window.localStorage.setItem(
    SYNC_LOCK_KEY,
    JSON.stringify({ ownerId, timestamp: Date.now() })
  );
}

function tryAcquireSyncLock(ownerId: string) {
  if (typeof window === 'undefined') return true;

  const currentLock = readSyncLock();
  const now = Date.now();

  if (currentLock && currentLock.ownerId !== ownerId && now - currentLock.timestamp < SYNC_LOCK_TTL_MS) {
    return false;
  }

  writeSyncLock(ownerId);
  const confirmedLock = readSyncLock();
  return confirmedLock?.ownerId === ownerId;
}

function refreshSyncLock(ownerId: string) {
  if (typeof window === 'undefined') return;

  const currentLock = readSyncLock();
  if (!currentLock || currentLock.ownerId === ownerId) {
    writeSyncLock(ownerId);
  }
}

function releaseSyncLock(ownerId: string) {
  if (typeof window === 'undefined') return;

  const currentLock = readSyncLock();
  if (currentLock?.ownerId === ownerId) {
    window.localStorage.removeItem(SYNC_LOCK_KEY);
  }
}

export interface OfflineState {
  isOnline: boolean;
  pendingSync: number;
  isSyncing: boolean;
  lastSyncTime: Date | null;
}

// Ping a single endpoint, true if reachable within timeout
async function pingEndpoint(url: string, timeoutMs: number, headers?: Record<string, string>): Promise<boolean> {
  try {
    const controller = new AbortController();
    const tid = setTimeout(() => controller.abort(), timeoutMs);
    const res = await fetch(url, {
      method: 'HEAD',
      cache: 'no-store',
      mode: 'no-cors',
      signal: controller.signal,
      headers,
    });
    clearTimeout(tid);
    return res.status >= 0;
  } catch {
    return false;
  }
}

// Check actual connectivity using multiple endpoints in parallel.
// Returns true if ANY endpoint (Supabase, Google, Cloudflare) is reachable,
// OR if navigator reports we're online (last-resort trust).
async function checkRealConnectivity(): Promise<boolean> {
  const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
  const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  const TIMEOUT = 6000;

  const [supabaseOk, googleOk, cloudflareOk] = await Promise.all([
    pingEndpoint(`${SUPABASE_URL}/rest/v1/`, TIMEOUT, { apikey: SUPABASE_KEY }),
    pingEndpoint('https://www.gstatic.com/generate_204', TIMEOUT),
    pingEndpoint('https://www.cloudflare.com/cdn-cgi/trace', TIMEOUT),
  ]);

  if (supabaseOk || googleOk || cloudflareOk) return true;

  // Last-resort: trust navigator.onLine
  if (typeof navigator !== 'undefined' && navigator.onLine) return true;

  return false;
}

export function useOffline() {
  const [state, setState] = useState<OfflineState>({
    isOnline: true,
    pendingSync: 0,
    isSyncing: false,
    lastSyncTime: null,
  });
  
  const syncInProgress = useRef(false);
  const initialized = useRef(false);
  const syncLockOwner = useRef(
    globalThis.crypto?.randomUUID?.() || `sync_lock_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`
  );

  useEffect(() => {
    if (!initialized.current) {
      initialized.current = true;
      offlineDB.init().then(() => {
        updatePendingCount();
      }).catch((e) => console.warn("Modo sin señal no disponible:", e?.message || e));
      
      checkRealConnectivity().then((isOnline) => {
        setState(prev => ({ ...prev, isOnline }));
      });
    }
  }, []);

  useEffect(() => {
    const handleOnline = async () => {
      const reallyOnline = await checkRealConnectivity();
      if (reallyOnline) {
        setState(prev => ({ ...prev, isOnline: true }));
        toast.success('Conexión restaurada', {
          description: 'Sincronizando datos pendientes...',
        });
        syncPendingData();
      }
    };

    const handleOffline = () => {
      setState(prev => ({ ...prev, isOnline: false }));
      toast.warning('Sin conexión', {
        description: 'Los datos se guardarán localmente',
      });
    };

    // Reintento activo: el evento 'online' del sistema no siempre llega en datos
    // móviles, así que también revisamos la conexión real por reloj y al volver
    // a la app (pantalla visible / foco).
    const revisarYSincronizar = async () => {
      const reallyOnline = await checkRealConnectivity();
      if (reallyOnline) {
        if (!state.isOnline) {
          handleOnline();
        } else {
          syncPendingData();
        }
      } else if (state.isOnline) {
        setState(prev => ({ ...prev, isOnline: false }));
      }
    };

    const onVisible = () => {
      if (document.visibilityState === 'visible') void revisarYSincronizar();
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('focus', onVisible);
    document.addEventListener('visibilitychange', onVisible);

    const intervalId = setInterval(() => {
      void revisarYSincronizar();
    }, 30000);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('focus', onVisible);
      document.removeEventListener('visibilitychange', onVisible);
      clearInterval(intervalId);
    };
  }, [state.isOnline]);

  useEffect(() => {
    if (state.isOnline && state.pendingSync > 0 && !state.isSyncing) {
      syncPendingData();
    }
  }, [state.isOnline, state.pendingSync]);

  const updatePendingCount = useCallback(async () => {
    try {
      const queue = await offlineDB.getSyncQueue();
      setState(prev => ({ ...prev, pendingSync: queue.length }));
    } catch (error) {
      console.error('Error getting pending count:', error);
    }
  }, []);

  const syncPendingData = useCallback(async () => {
    if (syncInProgress.current || globalSyncInProgress || !state.isOnline) return;
    if (!tryAcquireSyncLock(syncLockOwner.current)) return;
    
    syncInProgress.current = true;
    globalSyncInProgress = true;
    setState(prev => ({ ...prev, isSyncing: true }));

    try {
      const queue = await offlineDB.getSyncQueue();
      
      if (queue.length === 0) {
        setState(prev => ({ 
          ...prev, 
          isSyncing: false, 
          pendingSync: 0,
          lastSyncTime: new Date() 
        }));
        syncInProgress.current = false;
        return;
      }

      let successCount = 0;
      let failCount = 0;

      for (const item of queue) {
        try {
          refreshSyncLock(syncLockOwner.current);

          if (item.type === 'captura') {
            await syncCaptura(item);
            successCount++;
          }
        } catch (error) {
          console.error(`Error syncing item ${item.id}:`, error);
          failCount++;
          
          item.attempts += 1;
          item.last_attempt = new Date().toISOString();
          item.error = error instanceof Error ? error.message : 'Unknown error';
          
          if (item.attempts >= 3) {
            toast.error('Error de sincronización', {
              description: `Fallo al sincronizar captura después de ${item.attempts} intentos`,
            });
          }
          
          await offlineDB.updateSyncQueueItem(item);
        }
      }

      await updatePendingCount();

      if (successCount > 0) {
        toast.success('Sincronización completada', {
          description: `${successCount} elemento(s) sincronizado(s)`,
        });
      }

      setState(prev => ({ 
        ...prev, 
        isSyncing: false,
        lastSyncTime: new Date() 
      }));
    } catch (error) {
      console.error('Error during sync:', error);
      setState(prev => ({ ...prev, isSyncing: false }));
    } finally {
      syncInProgress.current = false;
      globalSyncInProgress = false;
      releaseSyncLock(syncLockOwner.current);
    }
  }, [state.isOnline, updatePendingCount]);

  const syncCaptura = async (item: SyncQueueItem): Promise<void> => {
    const captura = item.data as OfflineCaptura;
    const normalizedCapturaId = getStableServerCapturaId(captura.id);
    
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('Usuario no autenticado');

    // Idempotency check #1: direct ID lookup (covers case where online insert succeeded but response was lost)
    const { data: existingById } = await supabase
      .from('capturas')
      .select('id')
      .eq('id', normalizedCapturaId)
      .limit(1);

    let syncedCapturaId = existingById?.[0]?.id || null;

    // Idempotency check #2: time-window match (wider 60s window to handle client/server clock skew)
    if (!syncedCapturaId) {
      const createdAt = new Date(captura.created_at);
      const windowStart = new Date(createdAt.getTime() - 60000).toISOString();
      const windowEnd = new Date(createdAt.getTime() + 60000).toISOString();
      
      const { data: existingByWindow } = await supabase
        .from('capturas')
        .select('id')
        .eq('equipo_id', captura.equipo_id)
        .eq('torneo_id', captura.torneo_id)
        .eq('especie', captura.especie)
        .eq('tipo', captura.tipo)
        .eq('tag', captura.tag)
        .gte('created_at', windowStart)
        .lte('created_at', windowEnd)
        .limit(1);

      syncedCapturaId = existingByWindow?.[0]?.id || null;
    }

    // If no existing captura found, upsert to prevent duplicates from race conditions
    if (!syncedCapturaId) {
      syncedCapturaId = normalizedCapturaId;

      const { error: upsertError } = await supabase
        .from('capturas')
        .upsert({
          id: normalizedCapturaId,
          equipo_id: captura.equipo_id,
          torneo_id: captura.torneo_id,
          especie: captura.especie,
          tag: captura.tag,
          tipo: captura.tipo,
          participante_id: captura.participante_id ?? null,
          created_at: captura.created_at,
          // Hora real de la captura (momento en que se pescó), no la de sincronización
          hora_captura: captura.hora_captura || captura.created_at,
          estado: 'REPORTADO',
          media_url: null,
          peso_lb: null,
          longitud_in: null,
        } as any, { onConflict: 'id' });

      if (upsertError && !isDuplicateDatabaseError(upsertError)) {
        throw upsertError;
      }
    }

    // Upload all media files (multi-media support)
    const blobs = captura.media_blobs || (captura.media_blob ? [captura.media_blob] : []);
    const filenames = captura.media_filenames || (captura.media_filename ? [captura.media_filename] : []);

    let primaryMediaUrl: string | null = null;

    for (let i = 0; i < blobs.length; i++) {
      const blob = blobs[i];
      const filename = filenames[i] || `file_${i}`;
      const fileExt = filename.split('.').pop();
      const fileName = `${user.id}/${syncedCapturaId}_${i}.${fileExt}`;

      const { data: existingMedia } = await supabase
        .from('captura_media')
        .select('id')
        .eq('captura_id', syncedCapturaId)
        .eq('media_url', fileName)
        .limit(1);

      if (!existingMedia || existingMedia.length === 0) {
        // Subida reanudable por partes: soporta videos pesados en señal débil.
        const fileToUpload =
          blob instanceof File
            ? blob
            : new File([blob], filename, { type: blob.type || 'application/octet-stream' });

        const { success, error: uploadError } = await uploadWithRetry(fileName, fileToUpload);

        if (!success && !isDuplicateStorageError(uploadError)) {
          console.error(`Error uploading file ${i}:`, uploadError);
          continue;
        }

        // Insert into captura_media table
        const mediaType = blob.type?.startsWith('video') ? 'video' : 'image';
        const { error: mediaInsertError } = await supabase
          .from('captura_media')
          .insert({
            captura_id: syncedCapturaId,
            media_url: fileName,
            media_type: mediaType,
            original_filename: filename,
            file_size_bytes: blob.size,
          });

        if (mediaInsertError && !isDuplicateDatabaseError(mediaInsertError)) {
          console.error(`Error inserting media ${i}:`, mediaInsertError);
        }
      }

      if (i === 0) {
        primaryMediaUrl = fileName;
      }
    }

    // Update primary media_url
    if (primaryMediaUrl) {
      await supabase
        .from('capturas')
        .update({ media_url: primaryMediaUrl })
        .eq('id', syncedCapturaId)
        .is('media_url', null);
    }

    // Mark as synced and remove from queue
    await offlineDB.markCapturaSynced(captura.id);
    await offlineDB.removeSyncQueueItem(item.id);
  };

  const saveOfflineCaptura = useCallback(async (
    capturaData: Omit<OfflineCaptura, 'id' | 'synced' | 'created_at'>,
    mediaFiles?: File[]
  ): Promise<string> => {
    const id = globalThis.crypto?.randomUUID?.() || getStableServerCapturaId(`offline_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`);
    
    const mediaBlobs: Blob[] = [];
    const mediaFilenames: string[] = [];
    
    if (mediaFiles && mediaFiles.length > 0) {
      for (const file of mediaFiles) {
        mediaBlobs.push(file);
        mediaFilenames.push(file.name);
      }
    }

    const captura: OfflineCaptura = {
      ...capturaData,
      id,
      media_blobs: mediaBlobs.length > 0 ? mediaBlobs : undefined,
      media_filenames: mediaFilenames.length > 0 ? mediaFilenames : undefined,
      // Keep backwards compat
      media_blob: mediaBlobs[0],
      media_filename: mediaFilenames[0],
      created_at: new Date().toISOString(),
      synced: false,
    };

    await offlineDB.saveOfflineCaptura(captura);
    await updatePendingCount();

    if (state.isOnline) {
      setTimeout(() => syncPendingData(), 1000);
    }

    return id;
  }, [state.isOnline, updatePendingCount, syncPendingData]);

  // ============ Session Caching ============
  const cacheSession = useCallback(async (session: any) => {
    if (!session?.user) return;
    try {
      await offlineDB.cacheSession({
        userId: session.user.id,
        email: session.user.email || '',
        accessToken: session.access_token,
        refreshToken: session.refresh_token,
        expiresAt: session.expires_at || 0,
      });
      // Also cache profile and roles
      const { data: profile } = await supabase
        .from('profiles')
        .select('*')
        .eq('user_id', session.user.id)
        .single();
      if (profile) {
        await offlineDB.cacheUserData(`profile_${session.user.id}`, profile);
      }
      
      const { data: roles } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', session.user.id);
      if (roles) {
        await offlineDB.cacheUserData(`roles_${session.user.id}`, roles.map(r => r.role));
      }
    } catch (e) {
      console.error('Error caching session:', e);
    }
  }, []);

  const getCachedSession = useCallback(async () => {
    return offlineDB.getCachedSession();
  }, []);

  const getCachedProfile = useCallback(async (userId: string) => {
    return offlineDB.getCachedUserData(`profile_${userId}`);
  }, []);

  const getCachedRoles = useCallback(async (userId: string): Promise<string[]> => {
    const roles = await offlineDB.getCachedUserData(`roles_${userId}`);
    return roles || [];
  }, []);

  const clearCachedSession = useCallback(async () => {
    await offlineDB.clearSession();
  }, []);

  const cacheTorneoData = useCallback(async (torneo: any) => {
    await offlineDB.cacheTorneo({
      id: torneo.id,
      nombre: torneo.nombre,
      descripcion: torneo.descripcion,
      fechas: torneo.fechas,
      sede: torneo.sede,
      costo_inscripcion: torneo.costo_inscripcion,
      activo: torneo.activo,
      finalizado: torneo.finalizado,
      cerrado_capturas: torneo.cerrado_capturas,
      modalidad: torneo.modalidad,
      cached_at: new Date().toISOString(),
    });
  }, []);

  const cacheLeaderboardData = useCallback(async (torneoId: string, equipos: any[]) => {
    await offlineDB.cacheLeaderboard({
      torneo_id: torneoId,
      equipos: equipos.map(e => ({
        id: e.id,
        nombre: e.nombre,
        capitan: e.capitan,
        puntos: e.puntos,
        capturas: e.capturas,
      })),
      cached_at: new Date().toISOString(),
    });
  }, []);

  const getCachedTorneos = useCallback(async () => {
    return offlineDB.getCachedTorneos();
  }, []);

  const getCachedLeaderboard = useCallback(async (torneoId: string) => {
    return offlineDB.getCachedLeaderboard(torneoId);
  }, []);

  const getOfflineCapturas = useCallback(async (torneoId?: string) => {
    return offlineDB.getOfflineCapturas(torneoId);
  }, []);

  const cacheUserEquipo = useCallback(async (userId: string, equipoId: string) => {
    await offlineDB.cacheUserData(`equipo_${userId}`, { equipoId });
  }, []);

  const getCachedUserEquipo = useCallback(async (userId: string): Promise<string | null> => {
    const data = await offlineDB.getCachedUserData(`equipo_${userId}`);
    return data?.equipoId || null;
  }, []);

  // Cache full equipo data for MiEquipo offline
  const cacheEquipoData = useCallback(async (userId: string, data: any) => {
    await offlineDB.cacheUserData(`equipo_full_${userId}`, data);
  }, []);

  const getCachedEquipoData = useCallback(async (userId: string) => {
    return offlineDB.getCachedUserData(`equipo_full_${userId}`);
  }, []);

  const clearTournamentData = useCallback(async (torneoId: string) => {
    await offlineDB.clearTournamentData(torneoId);
    await updatePendingCount();
    toast.success('Datos del torneo limpiados');
  }, [updatePendingCount]);

  const clearAllOfflineData = useCallback(async () => {
    await offlineDB.clearAllData();
    setState(prev => ({ ...prev, pendingSync: 0 }));
    toast.success('Todos los datos offline eliminados');
  }, []);

  const forcSync = useCallback(() => {
    if (state.isOnline) {
      syncPendingData();
    } else {
      toast.error('Sin conexión', {
        description: 'No se puede sincronizar sin conexión a internet',
      });
    }
  }, [state.isOnline, syncPendingData]);

  return {
    ...state,
    saveOfflineCaptura,
    cacheTorneoData,
    cacheLeaderboardData,
    getCachedTorneos,
    getCachedLeaderboard,
    getOfflineCapturas,
    cacheUserEquipo,
    getCachedUserEquipo,
    cacheEquipoData,
    getCachedEquipoData,
    clearTournamentData,
    clearAllOfflineData,
    forcSync,
    syncPendingData,
    // Session
    cacheSession,
    getCachedSession,
    getCachedProfile,
    getCachedRoles,
    clearCachedSession,
  };
}
