import { useState, useRef, useCallback } from "react";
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
import { offlineDB } from "@/lib/offlineDB";
import { useAppBootstrap } from "@/context/AppBootstrapContext";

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
  const isMounted = useRef(true);

  const { user, isOnline, offline } = useAppBootstrap();

  // If bootstrap already found a session, redirect immediately
  if (user) {
    // Use a timeout to avoid state update during render
    setTimeout(() => navigate("/"), 0);
    return null;
  }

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

    const cached = await offline.getCachedSession();
    if (!cached) {
      toast.error("No hay sesión guardada. Conéctate a internet para iniciar sesión.");
      return false;
    }

    toast.success("Entrando en modo offline con credenciales verificadas.");
    navigate("/");
    return true;
  };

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

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (!isOnline) {
        await tryOfflineLogin();
        return;
      }

      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('TIMEOUT')), 15000)
      );

      const loginPromise = supabase.auth.signInWithPassword({ email, password });

      let result;
      try {
        result = await Promise.race([loginPromise, timeoutPromise]);
      } catch (raceError: any) {
        const offlineOk = await tryOfflineLogin();
        if (!offlineOk) {
          toast.error("No se pudo conectar al servidor. Intenta de nuevo en unos segundos.");
        }
        return;
      }

      if (result.error) {
        const msg = result.error.message?.toLowerCase() || '';
        if (msg.includes("fetch") || msg.includes("network") || msg.includes("timeout")) {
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
      toast.success("Sesión iniciada correctamente");
      // onAuthStateChange in bootstrap will handle navigation
    } catch (error: any) {
      if (isMounted.current) {
        toast.error(error.message || "Error al iniciar sesión");
      }
    } finally {
      if (isMounted.current) {
        setLoading(false);
      }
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
