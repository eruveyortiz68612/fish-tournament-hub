import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { offlineDB, OfflineCaptura, SyncQueueItem } from '@/lib/offlineDB';
import { toast } from 'sonner';

export interface OfflineState {
  isOnline: boolean;
  pendingSync: number;
  isSyncing: boolean;
  lastSyncTime: Date | null;
}

// Check actual connectivity by pinging the server
async function checkRealConnectivity(): Promise<boolean> {
  try {
    // Use a simple HEAD request to Supabase to check real connectivity
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3000);
    
    const response = await fetch(
      `${import.meta.env.VITE_SUPABASE_URL}/rest/v1/`,
      {
        method: 'HEAD',
        signal: controller.signal,
        headers: {
          apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
        },
      }
    );
    
    clearTimeout(timeoutId);
    // If we got any HTTP response at all, we are online.
    // (Some environments report navigator.onLine=false even with working network.)
    return response.status > 0;
  } catch {
    return false;
  }
}

export function useOffline() {
  const [state, setState] = useState<OfflineState>({
    isOnline: true, // Assume online initially, will verify
    pendingSync: 0,
    isSyncing: false,
    lastSyncTime: null,
  });
  
  const syncInProgress = useRef(false);
  const initialized = useRef(false);

  // Initialize offline DB and verify connectivity
  useEffect(() => {
    if (!initialized.current) {
      initialized.current = true;
      offlineDB.init().then(() => {
        updatePendingCount();
      }).catch(console.error);
      
      // Verify real connectivity on mount
      checkRealConnectivity().then((isOnline) => {
        setState(prev => ({ ...prev, isOnline }));
      });
    }
  }, []);

  // Monitor online/offline status
  useEffect(() => {
    const handleOnline = async () => {
      // Verify real connectivity before announcing online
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

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Periodic connectivity check every 30 seconds when supposedly offline
    const intervalId = setInterval(async () => {
      if (!state.isOnline) {
        const reallyOnline = await checkRealConnectivity();
        if (reallyOnline) {
          handleOnline();
        }
      }
    }, 30000);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      clearInterval(intervalId);
    };
  }, [state.isOnline]);

  // Auto-sync when coming online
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
    if (syncInProgress.current || !state.isOnline) return;
    
    syncInProgress.current = true;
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
          if (item.type === 'captura') {
            await syncCaptura(item);
            successCount++;
          }
        } catch (error) {
          console.error(`Error syncing item ${item.id}:`, error);
          failCount++;
          
          // Update attempt count
          item.attempts += 1;
          item.last_attempt = new Date().toISOString();
          item.error = error instanceof Error ? error.message : 'Unknown error';
          
          if (item.attempts >= 3) {
            // After 3 attempts, mark as failed but keep in queue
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
    }
  }, [state.isOnline, updatePendingCount]);

  const syncCaptura = async (item: SyncQueueItem): Promise<void> => {
    const captura = item.data as OfflineCaptura;
    
    // Upload media if exists
    let mediaUrl: string | null = null;
    if (captura.media_blob && captura.media_filename) {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Usuario no autenticado');

      const fileExt = captura.media_filename.split('.').pop();
      const fileName = `${user.id}/${Date.now()}.${fileExt}`;
      
      const { error: uploadError } = await supabase.storage
        .from('capturas')
        .upload(fileName, captura.media_blob);

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('capturas')
        .getPublicUrl(fileName);

      mediaUrl = publicUrl;
    }

    // Insert captura
    const { error } = await supabase
      .from('capturas')
      .insert({
        equipo_id: captura.equipo_id,
        torneo_id: captura.torneo_id,
        especie: captura.especie,
        tag: captura.tag,
        tipo: captura.tipo,
        estado: 'REPORTADO',
        media_url: mediaUrl,
        peso_lb: null,
        longitud_in: null,
      });

    if (error) throw error;

    // Mark as synced and remove from queue
    await offlineDB.markCapturaSynced(captura.id);
    await offlineDB.removeSyncQueueItem(item.id);
  };

  const saveOfflineCaptura = useCallback(async (
    capturaData: Omit<OfflineCaptura, 'id' | 'synced' | 'created_at'>,
    mediaFile?: File
  ): Promise<string> => {
    const id = `offline_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    let mediaBlob: Blob | undefined;
    let mediaFilename: string | undefined;
    
    if (mediaFile) {
      mediaBlob = mediaFile;
      mediaFilename = mediaFile.name;
    }

    const captura: OfflineCaptura = {
      ...capturaData,
      id,
      media_blob: mediaBlob,
      media_filename: mediaFilename,
      created_at: new Date().toISOString(),
      synced: false,
    };

    await offlineDB.saveOfflineCaptura(captura);
    await updatePendingCount();

    // Try to sync immediately if online
    if (state.isOnline) {
      setTimeout(() => syncPendingData(), 1000);
    }

    return id;
  }, [state.isOnline, updatePendingCount, syncPendingData]);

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
    clearTournamentData,
    clearAllOfflineData,
    forcSync,
    syncPendingData,
  };
}
