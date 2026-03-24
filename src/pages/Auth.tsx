import { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { Waves, WifiOff } from "lucide-react";
import mastersLogo from "@/assets/masters-logo.png";
import { useOffline } from "@/hooks/useOffline";
import { offlineDB } from "@/lib/offlineDB";

async function hashCredentials(email: string, password: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(`${email.toLowerCase()}:${password}`);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

const Auth = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [nombre, setNombre] = useState("");
  const { isOnline, getCachedSession, cacheSession } = useOffline();
  const isMounted = useRef(true);
  const sessionAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    isMounted.current = true;
    return () => { isMounted.current = false; };
  }, []);

  // Cancel any pending checkSession request — called before login
  const cancelPendingRequests = useCallback(() => {
    if (sessionAbortRef.current) {
      console.log("[Auth] aborting pending checkSession request");
      sessionAbortRef.current.abort();
      sessionAbortRef.current = null;
    }
  }, []);

  useEffect(() => {
    const abortController = new AbortController();
    sessionAbortRef.current = abortController;

    const checkSession = async () => {
      try {
        console.log("[Auth] checkSession start");
        const sessionResult = await Promise.race([
          supabase.auth.getSession(),
          new Promise<never>((_, reject) => {
            const tid = setTimeout(() => reject(new Error('getSession timeout')), 5000);
            abortController.signal.addEventListener('abort', () => {
              clearTimeout(tid);
              reject(new Error('aborted'));
            });
          })
        ]);
        if (abortController.signal.aborted) return;
        const session = sessionResult.data?.session;
        if (session && isMounted.current) {
          console.log("[Auth] active session found, navigating");
          await cacheSession(session);
          navigate("/");
          return;
        }
      } catch (err) {
        if (abortController.signal.aborted) return;
        console.log("[Auth] checkSession error/timeout:", (err as Error)?.message);
      }

      if (abortController.signal.aborted) return;
      const cached = await getCachedSession();
      if (cached && isMounted.current) {
        console.log("[Auth] cached session found, navigating");
        navigate("/");
        return;
      }
      console.log("[Auth] no session found");
    };

    checkSession();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (session && event === "SIGNED_IN" && isMounted.current) {
        console.log("[Auth] onAuthStateChange SIGNED_IN");
        await cacheSession(session);
        navigate("/");
      }
    });

    return () => {
      abortController.abort();
      subscription.unsubscribe();
    };
  }, [navigate]);

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { nombre },
          emailRedirectTo: `${window.location.origin}/`
        }
      });

      if (error) throw error;
      
      toast.success("Cuenta creada exitosamente. Ya puedes iniciar sesión.");
      setEmail("");
      setPassword("");
      setNombre("");
    } catch (error: any) {
      toast.error(error.message || "Error al crear cuenta");
    } finally {
      setLoading(false);
    }
  };

  const tryOfflineLogin = async (): Promise<boolean> => {
    const inputHash = await hashCredentials(email, password);
    const storedHash = await offlineDB.getCredentialHash(email);

    if (!storedHash) {
      toast.error("Nunca has iniciado sesión en este dispositivo. Conéctate a internet la primera vez.");
      return false;
    }

    if (inputHash !== storedHash) {
      toast.error("Email o contraseña incorrectos.");
      return false;
    }

    const cached = await getCachedSession();
    if (!cached) {
      toast.error("No hay sesión guardada. Conéctate a internet para iniciar sesión.");
      return false;
    }

    toast.success("Entrando en modo offline con credenciales verificadas.");
    navigate("/");
    return true;
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    console.log("[Auth] handleSignIn start, isOnline:", isOnline);

    try {
      if (!isOnline) {
        console.log("[Auth] offline path");
        await tryOfflineLogin();
        return;
      }

      // Cancel any competing requests from checkSession before attempting login
      cancelPendingRequests();

      // Online login with 15s timeout (mobile networks need more time)
      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('TIMEOUT')), 15000)
      );

      const loginPromise = supabase.auth.signInWithPassword({ email, password });

      let result;
      try {
        result = await Promise.race([loginPromise, timeoutPromise]);
      } catch (raceError: any) {
        console.log("[Auth] login timeout/error, trying offline...", raceError?.message);
        const offlineOk = await tryOfflineLogin();
        if (!offlineOk) {
          toast.error("No se pudo conectar al servidor. Intenta de nuevo en unos segundos.");
        }
        return;
      }

      if (result.error) {
        const msg = result.error.message?.toLowerCase() || '';
        if (msg.includes("fetch") || msg.includes("network") || msg.includes("timeout")) {
          console.log("[Auth] network error, trying offline...");
          const offlineOk = await tryOfflineLogin();
          if (!offlineOk) {
            toast.error("Sin conexión. No se pudo verificar offline.");
          }
          return;
        }
        throw result.error;
      }

      // Online success — save hash for future offline login
      const credHash = await hashCredentials(email, password);
      await offlineDB.saveCredentialHash(email, credHash);
      if (isMounted.current) {
        toast.success("Sesión iniciada correctamente");
      }
    } catch (error: any) {
      if (isMounted.current) {
        toast.error(error.message || "Error al iniciar sesión");
      }
    } finally {
      if (isMounted.current) {
        setLoading(false);
      }
      console.log("[Auth] handleSignIn end");
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary via-primary-glow to-secondary p-4">
      <div className="absolute inset-0 opacity-10">
        <Waves className="w-full h-full" />
      </div>
      
      <Card className="w-full max-w-md relative z-10 shadow-2xl">
        {!isOnline && (
          <div className="bg-amber-100 text-amber-800 px-4 py-3 rounded-t-lg flex items-center gap-2 text-sm">
            <WifiOff className="h-4 w-4 flex-shrink-0" />
            <span>Modo offline. Puedes entrar con credenciales guardadas.</span>
          </div>
        )}
        <CardHeader className="space-y-3 text-center">
          <div className="flex justify-center">
            <img src={mastersLogo} alt="Masters del Golfo" className="h-20 w-auto" />
          </div>
          <CardTitle className="text-3xl font-bold">Masters del Golfo</CardTitle>
          <CardDescription>Sistema de gestión integral</CardDescription>
        </CardHeader>
        
        <CardContent>
          <Tabs defaultValue="signin" className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="signin">Iniciar Sesión</TabsTrigger>
              <TabsTrigger value="signup">Registrarse</TabsTrigger>
            </TabsList>

            <TabsContent value="signin">
              <form onSubmit={handleSignIn} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="signin-email">Email</Label>
                  <Input
                    id="signin-email"
                    type="email"
                    placeholder="tu@email.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="signin-password">Contraseña</Label>
                  <Input
                    id="signin-password"
                    type="password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>
                <Button type="submit" className="w-full" disabled={loading}>
                  {loading ? "Cargando..." : "Iniciar Sesión"}
                </Button>
              </form>
            </TabsContent>

            <TabsContent value="signup">
              <form onSubmit={handleSignUp} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="signup-nombre">Nombre Completo</Label>
                  <Input
                    id="signup-nombre"
                    type="text"
                    placeholder="Juan Pérez"
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="signup-email">Email</Label>
                  <Input
                    id="signup-email"
                    type="email"
                    placeholder="tu@email.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="signup-password">Contraseña</Label>
                  <Input
                    id="signup-password"
                    type="password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    minLength={6}
                  />
                </div>
                <Button type="submit" className="w-full" disabled={loading}>
                  {loading ? "Cargando..." : "Crear Cuenta"}
                </Button>
              </form>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
};

export default Auth;
