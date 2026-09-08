// @refresh reset
import { createContext, useContext, useState, useEffect, useCallback, useRef, ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { offlineDB } from "@/lib/offlineDB";
import { useOffline } from "@/hooks/useOffline";
import { clearLocalIdentity } from "@/lib/appReset";
import { isTestMode, fetchTorneoVigente } from "@/lib/testMode";
import mastersLogo from "@/assets/masters-logo.png";


interface BootstrapState {
  phase: "initializing" | "checking_session" | "loading_data" | "ready";
  user: any | null;
  profile: any | null;
  roles: string[];
  hasInscription: boolean;
  torneoActivo: any | null;
  torneoModalidad: string | null;
  isOnline: boolean;
  connectivityChecked: boolean;
  usedCache: boolean;
  // Diagnostics
  hasInternet: boolean; // navigator.onLine OR any non-Supabase ping ok
  serverReachable: boolean; // Supabase reachable
}

interface AppBootstrapContextValue extends BootstrapState {
  refreshUser: () => Promise<void>;
  signOut: () => Promise<void>;
  isStaff: boolean;
  hasRole: (role: string) => boolean;
  // Expose offline helpers
  offline: ReturnType<typeof useOffline>;
}

const AppBootstrapContext = createContext<AppBootstrapContextValue | null>(null);

// Fallback seguro: si por una recarga HMR o un render concurrente el contexto
// llega null por un tick, devolvemos un valor por defecto en vez de tirar el
// árbol completo (que causaba la pantalla en blanco).
const FALLBACK_BOOTSTRAP: AppBootstrapContextValue = {
  phase: "initializing",
  user: null,
  profile: null,
  roles: [],
  hasInscription: false,
  torneoActivo: null,
  torneoModalidad: null,
  isOnline: true,
  connectivityChecked: false,
  usedCache: false,
  hasInternet: true,
  serverReachable: true,
  refreshUser: async () => {},
  signOut: async () => {},
  isStaff: false,
  hasRole: () => false,
  offline: {} as ReturnType<typeof useOffline>,
};

export function useAppBootstrap() {
  const ctx = useContext(AppBootstrapContext);
  if (!ctx) {
    if (import.meta.env.DEV) {
      console.warn("[useAppBootstrap] contexto null — usando fallback (probablemente HMR)");
    }
    return FALLBACK_BOOTSTRAP;
  }
  return ctx;
}

// Timeout helper that resolves with fallback instead of rejecting (v2)
function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms)),
  ]);
}

// Ping a single endpoint, return true if reachable within timeout
async function pingEndpoint(url: string, timeoutMs: number, headers?: Record<string, string>): Promise<boolean> {
  try {
    const controller = new AbortController();
    const tid = setTimeout(() => controller.abort(), timeoutMs);
    const res = await fetch(url, {
      method: "HEAD",
      cache: "no-store",
      mode: "no-cors", // tolerate CORS for gstatic/cloudflare
      signal: controller.signal,
      headers,
    });
    clearTimeout(tid);
    // With no-cors we get opaque responses (status 0) — that's still proof of network
    return res.status >= 0;
  } catch {
    return false;
  }
}

// Check connectivity using multiple endpoints in parallel.
// Returns: { internet: any host reachable, server: supabase reachable }
async function checkConnectivity(): Promise<{ internet: boolean; server: boolean }> {
  const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
  const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  const TIMEOUT = 8000;

  const attempt = async () => {
    const [supabaseOk, googleOk, cloudflareOk] = await Promise.all([
      pingEndpoint(`${SUPABASE_URL}/rest/v1/`, TIMEOUT, { apikey: SUPABASE_KEY }),
      pingEndpoint("https://www.gstatic.com/generate_204", TIMEOUT),
      pingEndpoint("https://www.cloudflare.com/cdn-cgi/trace", TIMEOUT),
    ]);
    return {
      internet: supabaseOk || googleOk || cloudflareOk,
      server: supabaseOk,
    };
  };

  // First attempt
  let result = await attempt();
  if (result.internet) return result;

  // One retry if everything failed
  result = await attempt();

  // Fallback: trust navigator.onLine if all pings failed
  if (!result.internet && typeof navigator !== "undefined" && navigator.onLine) {
    return { internet: true, server: false };
  }

  return result;
}

export function AppBootstrapProvider({ children }: { children: ReactNode }) {
  const offline = useOffline();
  const [state, setState] = useState<BootstrapState>({
    phase: "initializing",
    user: null,
    profile: null,
    roles: [],
    hasInscription: false,
    torneoActivo: null,
    torneoModalidad: null,
    isOnline: true,
    connectivityChecked: false,
    usedCache: false,
    hasInternet: true,
    serverReachable: true,
  });

  const [showSkipButton, setShowSkipButton] = useState(false);
  const bootstrapRan = useRef(false);
  const bootstrapInProgress = useRef(false);
  const prevOfflineOnlineRef = useRef(offline.isOnline);

  const setPhase = (phase: BootstrapState["phase"]) =>
    setState((prev) => ({ ...prev, phase }));

  // ----------- Data fetchers -----------

  const fetchProfile = async (userId: string) => {
    const { data } = await supabase.from("profiles").select("*").eq("user_id", userId).single();
    return data;
  };

  const fetchRoles = async (userId: string) => {
    const { data } = await supabase.from("user_roles").select("role").eq("user_id", userId);
    return data?.map((r) => r.role) || [];
  };

  // Id del torneo vigente (no de prueba, no finalizado). Memoizado por sesión de app.
  const activeTorneoIdRef = useRef<string | null | undefined>(undefined);
  const getActiveTorneoId = async (): Promise<string | null> => {
    if (activeTorneoIdRef.current !== undefined) return activeTorneoIdRef.current;
    const torneo = await fetchTorneoVigente("id");
    activeTorneoIdRef.current = torneo?.id || null;
    return activeTorneoIdRef.current;
  };

  const LAST_TORNEO_KEY = "mdg-last-torneo-id";
  const inscriptionCacheKey = (userId: string, torneoId: string) =>
    `has_inscription_${userId}_${torneoId}`;

  // Solo cuenta como inscrito si tiene una inscripción PAGADO en el torneo VIGENTE.
  const fetchInscription = async (userId: string, torneoId?: string | null): Promise<boolean> => {
    const tId = torneoId ?? (await getActiveTorneoId());
    if (!tId) return false;
    try { localStorage.setItem(LAST_TORNEO_KEY, tId); } catch {}

    const { data: parts } = await supabase
      .from("participantes")
      .select("equipo_id")
      .eq("user_id", userId);
    const equipoIds = (parts || []).map((p: any) => p.equipo_id).filter(Boolean);
    if (equipoIds.length === 0) return false;

    const { data } = await supabase
      .from("inscripciones")
      .select("id")
      .eq("torneo_id", tId)
      .eq("estado_pago", "PAGADO")
      .in("equipo_id", equipoIds)
      .limit(1);

    return !!(data && data.length > 0);
  };


  const fetchTorneoActivo = async () => {
    // Modo prueba (solo staff): la app apunta al torneo de prueba seleccionado.
    if (isTestMode()) {
      const testTorneo = await fetchTorneoVigente("*");
      if (testTorneo) {
        void offline.cacheTorneoData(testTorneo);
        return testTorneo;
      }
    }

    // Trae todos los torneos no de prueba para refrescar el caché completo
    // (incluye torneos finalizados, así el caché refleja su estado actual).
    const { data } = await supabase
      .from("torneos")
      .select("*")
      .eq("es_prueba", false)
      .order("created_at", { ascending: false });

    const torneos = data || [];

    // Refresca el caché de TODOS los torneos para que finalizados ya no
    // aparezcan como vigentes en sesiones offline.
    for (const t of torneos) {
      void offline.cacheTorneoData(t);
    }

    return torneos.find((t) => t.activo && !t.finalizado) || null;
  };

  // ----------- Cache loaders -----------

  const SIGNED_OUT_FLAG = "mdg-user-signed-out";

  const loadCachedUser = async (): Promise<Partial<BootstrapState>> => {
    const result: Partial<BootstrapState> = { usedCache: true };
    try {
      // Si el usuario cerró sesión explícitamente, NO restaurar usuario desde caché.
      if (localStorage.getItem(SIGNED_OUT_FLAG) === "1") {
        return result;
      }
      const cachedSession = await offline.getCachedSession();
      if (cachedSession) {
        result.user = { id: cachedSession.userId, email: cachedSession.email };
        const cachedProfile = await offline.getCachedProfile(cachedSession.userId);
        if (cachedProfile) result.profile = cachedProfile;
        const cachedRoles = await offline.getCachedRoles(cachedSession.userId);
        result.roles = cachedRoles;
        try {
          const lastTorneoId = (() => { try { return localStorage.getItem(LAST_TORNEO_KEY); } catch { return null; } })();
          const cachedInsc = lastTorneoId
            ? await offlineDB.getCachedUserData(inscriptionCacheKey(cachedSession.userId, lastTorneoId))
            : null;
          if (cachedInsc !== null) result.hasInscription = !!cachedInsc;
        } catch {}
      }
    } catch (e) {
      console.error("[Bootstrap] cache load error:", e);
    }
    return result;
  };

  const loadCachedTorneo = async (): Promise<any | null> => {
    try {
      const cached = await offline.getCachedTorneos();
      return cached.find((t) => t.activo && !t.finalizado) || null;
    } catch {
      return null;
    }
  };


  // ----------- Main bootstrap -----------

  const runBootstrap = async () => {
    if (bootstrapInProgress.current) return;
    bootstrapInProgress.current = true;
    const skipTimer = setTimeout(() => setShowSkipButton(true), 5000);

    try {
      // Phase 1: Check connectivity (multi-endpoint, ~16s worst case with retry)
      setState((prev) => ({ ...prev, phase: "initializing" }));
      const conn = await withTimeout(
        checkConnectivity(),
        20000,
        { internet: false, server: false }
      );
      const online = conn.server;
      setState((prev) => ({
        ...prev,
        isOnline: online,
        hasInternet: conn.internet,
        serverReachable: conn.server,
        connectivityChecked: true,
      }));

      // Phase 2: Session
      setState((prev) => ({ ...prev, phase: "checking_session" }));

      let sessionUser: any = null;
      let profileData: any = null;
      let rolesData: string[] = [];
      let hasInsc = false;
      let usedCache = false;

      // Even if Supabase ping failed, if we have any internet at all, try getSession
      const shouldTryServer = online || conn.internet || (typeof navigator !== "undefined" && navigator.onLine);

      const userSignedOut = localStorage.getItem(SIGNED_OUT_FLAG) === "1";

      if (shouldTryServer && !userSignedOut) {
        const sessionResult = await withTimeout(
          supabase.auth.getSession(),
          5000,
          { data: { session: null } } as any
        );
        const session = sessionResult?.data?.session;

        if (session?.user) {

          sessionUser = session.user;
          // If we got a session, server actually IS reachable
          if (!online) {
            setState((prev) => ({ ...prev, isOnline: true, serverReachable: true }));
          }
          void offline.cacheSession(session);

          setState((prev) => ({ ...prev, phase: "loading_data" }));

          const [profileResult, rolesResult, inscResult] = await Promise.allSettled([
            withTimeout(fetchProfile(session.user.id), 4000, null),
            withTimeout(fetchRoles(session.user.id), 4000, []),
            withTimeout(fetchInscription(session.user.id), 4000, false),
          ]);

          profileData = profileResult.status === "fulfilled" ? profileResult.value : null;
          rolesData = rolesResult.status === "fulfilled" ? (rolesResult.value as string[]) : [];
          hasInsc = inscResult.status === "fulfilled" ? (inscResult.value as boolean) : false;

          try {
            const tId = await getActiveTorneoId();
            if (tId) await offlineDB.cacheUserData(inscriptionCacheKey(session.user.id, tId), hasInsc);
          } catch {}
        } else {
          const cached = await loadCachedUser();
          sessionUser = cached.user || null;
          profileData = cached.profile || null;
          rolesData = cached.roles || [];
          hasInsc = cached.hasInscription || false;
          usedCache = !!cached.user;
        }
      } else {
        const cached = await loadCachedUser();
        sessionUser = cached.user || null;
        profileData = cached.profile || null;
        rolesData = cached.roles || [];
        hasInsc = cached.hasInscription || false;
        usedCache = true;
      }

      // Phase 4: Load torneo
      setState((prev) => ({ ...prev, phase: "loading_data" }));
      let torneo: any = null;
      const effectiveOnline = online || !!sessionUser;
      if (effectiveOnline) {
        torneo = await withTimeout(fetchTorneoActivo(), 4000, null);
        if (!torneo) {
          torneo = await loadCachedTorneo();
        }
      } else {
        torneo = await loadCachedTorneo();
      }

      // Defensa en profundidad: nunca tratar un torneo finalizado como activo.
      if (torneo && torneo.finalizado) {
        torneo = null;
      }

      // Done!
      setState({
        phase: "ready",
        user: sessionUser,
        profile: profileData,
        roles: rolesData,
        hasInscription: hasInsc,
        torneoActivo: torneo,
        torneoModalidad: torneo?.modalidad || null,
        isOnline: effectiveOnline,
        connectivityChecked: true,
        usedCache,
        hasInternet: conn.internet || (typeof navigator !== "undefined" && navigator.onLine),
        serverReachable: effectiveOnline,
      });
    } catch (err) {
      console.error("[Bootstrap] fatal error, falling back to cache:", err);
      const cached = await loadCachedUser();
      const cachedTorneo = await loadCachedTorneo();
      setState({
        phase: "ready",
        user: cached.user || null,
        profile: cached.profile || null,
        roles: cached.roles || [],
        hasInscription: cached.hasInscription || false,
        torneoActivo: cachedTorneo,
        torneoModalidad: cachedTorneo?.modalidad || null,
        isOnline: false,
        connectivityChecked: true,
        usedCache: true,
        hasInternet: typeof navigator !== "undefined" ? navigator.onLine : false,
        serverReachable: false,
      });
    } finally {
      clearTimeout(skipTimer);
      bootstrapInProgress.current = false;
    }
  };

  const forceSkip = useCallback(async () => {
    const cached = await loadCachedUser();
    const cachedTorneo = await loadCachedTorneo();
    setState({
      phase: "ready",
      user: cached.user || null,
      profile: cached.profile || null,
      roles: cached.roles || [],
      hasInscription: cached.hasInscription || false,
      torneoActivo: cachedTorneo,
      torneoModalidad: cachedTorneo?.modalidad || null,
      isOnline: false,
      connectivityChecked: true,
      usedCache: true,
      hasInternet: typeof navigator !== "undefined" ? navigator.onLine : false,
      serverReachable: false,
    });
    setShowSkipButton(false);
  }, []);

  const retryBootstrap = useCallback(() => {
    setShowSkipButton(false);
    setState((prev) => ({
      ...prev,
      phase: "initializing",
      connectivityChecked: false,
    }));
    void runBootstrap();
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) return;
      const [profile, roles, hasInsc] = await Promise.all([
        fetchProfile(session.user.id),
        fetchRoles(session.user.id),
        fetchInscription(session.user.id),
      ]);
      setState((prev) => ({
        ...prev,
        user: session.user,
        profile,
        roles,
        hasInscription: hasInsc,
      }));
    } catch (e) {
      console.error("[Bootstrap] refreshUser error:", e);
    }
  }, []);

  const signOut = useCallback(async () => {
    // Desliga identidad de este navegador (tokens, sesión offline, profile/roles/cred cache)
    // pero preserva capturas offline y datos del torneo.
    try {
      await clearLocalIdentity();
    } catch (e) {
      console.error("[Bootstrap] clearLocalIdentity error:", e);
    }

    setState((prev) => ({
      ...prev,
      user: null,
      profile: null,
      roles: [],
      hasInscription: false,
    }));
  }, []);




  // Run bootstrap once
  useEffect(() => {
    if (bootstrapRan.current) return;
    bootstrapRan.current = true;
    void runBootstrap();
  }, []);

  // Listen for auth state changes AFTER bootstrap
  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (state.phase !== "ready") return; // Don't interfere with bootstrap

      if (session?.user && event === "SIGNED_IN") {
        // Login real: quita la marca de "cerró sesión"
        try { localStorage.removeItem(SIGNED_OUT_FLAG); } catch {}
        // Fire-and-forget: hydrate user data
        void (async () => {
          void offline.cacheSession(session);

          const [profile, roles, hasInsc] = await Promise.allSettled([
            withTimeout(fetchProfile(session.user.id), 4000, null),
            withTimeout(fetchRoles(session.user.id), 4000, []),
            withTimeout(fetchInscription(session.user.id), 4000, false),
          ]);
          setState((prev) => ({
            ...prev,
            user: session.user,
            profile: profile.status === "fulfilled" ? profile.value : prev.profile,
            roles: roles.status === "fulfilled" ? (roles.value as string[]) : prev.roles,
            hasInscription: hasInsc.status === "fulfilled" ? (hasInsc.value as boolean) : prev.hasInscription,
          }));
        })();
      } else if (event === "SIGNED_OUT") {
        setState((prev) => ({
          ...prev,
          user: null,
          profile: null,
          roles: [],
          hasInscription: false,
        }));
        void offline.clearCachedSession();
      }
    });

    return () => subscription.unsubscribe();
  }, [state.phase]);

  // Update isOnline when offline hook detects changes + auto re-bootstrap when network returns
  useEffect(() => {
    const cameBackOnline = !prevOfflineOnlineRef.current && offline.isOnline;
    prevOfflineOnlineRef.current = offline.isOnline;

    if (!state.connectivityChecked) return;
    setState((prev) => (prev.isOnline === offline.isOnline ? prev : { ...prev, isOnline: offline.isOnline }));

    // Only re-run bootstrap when the app actually transitions from offline to online
    if (cameBackOnline && state.usedCache && state.phase === "ready" && !bootstrapInProgress.current) {
      console.log("[Bootstrap] Network returned, re-running bootstrap to refresh data");
      void runBootstrap();
    }
  }, [offline.isOnline, state.connectivityChecked, state.usedCache, state.phase]);

  // Listen for browser online events to trigger re-bootstrap when in cache/offline state
  useEffect(() => {
    const handleOnline = () => {
      // Only re-bootstrap if we're stuck in cache mode or showing offline
      if (state.phase === "ready" && (state.usedCache || !state.serverReachable) && !bootstrapInProgress.current) {
        console.log("[Bootstrap] Browser online event — re-running bootstrap");
        void runBootstrap();
      }
    };
    const handleConnectionChange = () => handleOnline();

    window.addEventListener("online", handleOnline);
    const conn = (navigator as any).connection;
    if (conn?.addEventListener) {
      conn.addEventListener("change", handleConnectionChange);
    }
    return () => {
      window.removeEventListener("online", handleOnline);
      if (conn?.removeEventListener) {
        conn.removeEventListener("change", handleConnectionChange);
      }
    };
  }, [state.phase, state.usedCache, state.serverReachable]);

  // Silent revalidation: if bootstrap finished in cache mode but the browser
  // claims we're online, try a tiny real query. If it works, clear the banner
  // without re-running the whole bootstrap.
  useEffect(() => {
    if (state.phase !== "ready") return;
    if (!state.usedCache) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) return;

    let cancelled = false;
    (async () => {
      try {
        const probe = await withTimeout(
          Promise.resolve(supabase.from("torneos").select("id").limit(1)),
          3500,
          { error: new Error("timeout") } as any
        );
        if (cancelled) return;
        if (!(probe as any)?.error) {
          console.log("[Bootstrap] Silent revalidation OK — clearing cache banner");
          setState((prev) => ({
            ...prev,
            usedCache: false,
            isOnline: true,
            serverReachable: true,
            hasInternet: true,
          }));
        }
      } catch {
        // ignore — keep cache banner until network truly returns
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [state.phase, state.usedCache]);

  const hasRole = useCallback((role: string) => state.roles.includes(role), [state.roles]);
  const isStaff = hasRole("ADMIN") || hasRole("JUEZ") || hasRole("FINANZAS") || hasRole("MARKETING");

  const phaseMessages: Record<string, string> = {
    initializing: "Verificando conexión…",
    checking_session: "Verificando sesión…",
    loading_data: "Cargando torneos y datos…",
  };

  // Render loading screen if not ready
  if (state.phase !== "ready") {
    return (
      <div className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-background p-6">
        <img
          src={mastersLogo}
          alt="Masters del Golfo"
          className="h-20 w-auto mb-6 animate-pulse"
          onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
        />
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary border-t-transparent mb-4" />
        <p className="text-lg font-medium text-foreground">
          {phaseMessages[state.phase] || "Cargando…"}
        </p>
        <p className="text-sm text-muted-foreground mt-1">Por favor espera un momento</p>

        {/* Diagnostics shown after connectivity check completes */}
        {state.connectivityChecked && (!state.serverReachable || !state.hasInternet) && (
          <div className="mt-4 text-xs text-muted-foreground border border-border rounded-md p-3 max-w-xs w-full bg-card">
            <p className="font-medium mb-1 text-foreground">Estado de red:</p>
            <p>{state.hasInternet ? "✓" : "✗"} Internet (WiFi/datos)</p>
            <p>{state.serverReachable ? "✓" : "✗"} Servidor de la app</p>
            {state.hasInternet && !state.serverReachable && (
              <p className="mt-2 text-amber-600">
                Tienes internet pero no podemos contactar al servidor. Reintentando…
              </p>
            )}
          </div>
        )}

        {!state.isOnline && state.connectivityChecked && (
          <p className="text-sm text-amber-600 mt-2">Usando datos guardados localmente</p>
        )}

        {showSkipButton && (
          <div className="mt-6 flex flex-col gap-2 w-full max-w-xs">
            <button
              onClick={retryBootstrap}
              className="px-4 py-2 rounded-md bg-primary text-primary-foreground text-sm hover:opacity-90 transition-opacity"
            >
              Reintentar conexión
            </button>
            <button
              onClick={forceSkip}
              className="px-4 py-2 rounded-md border border-border bg-background text-foreground text-sm hover:bg-muted transition-colors"
            >
              Continuar sin conexión
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <AppBootstrapContext.Provider
      value={{
        ...state,
        refreshUser,
        signOut,
        isStaff,
        hasRole,
        offline,
      }}
    >
      {children}
    </AppBootstrapContext.Provider>
  );
}
