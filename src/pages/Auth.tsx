import { useState, useRef, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { Waves, WifiOff, Mail } from "lucide-react";
import mastersLogo from "@/assets/masters-logo.png";
import { offlineDB } from "@/lib/offlineDB";
import { useAppBootstrap } from "@/context/AppBootstrapContext";
import { Separator } from "@/components/ui/separator";

async function hashCredentials(email: string, password: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(`${email.toLowerCase()}:${password}`);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

const Auth = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const rawNext = searchParams.get("next");
  // Only allow same-origin relative paths (defense-in-depth).
  const nextPath = rawNext && rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : null;
  const goNext = () => {
    if (nextPath) window.location.href = nextPath;
    else navigate("/");
  };
  const oauthRedirect = nextPath
    ? `${window.location.origin}/auth?next=${encodeURIComponent(nextPath)}`
    : window.location.origin;

  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [nombre, setNombre] = useState("");
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotLoading, setForgotLoading] = useState(false);
  const isMounted = useRef(true);

  const { user, isOnline, offline } = useAppBootstrap();

  useEffect(() => {
    if (user) {
      goNext();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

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
    try { localStorage.removeItem("mdg-user-signed-out"); } catch {}
    navigate("/");
    return true;
  };


  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!forgotEmail) {
      toast.error("Ingresa tu email");
      return;
    }
    setForgotLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(forgotEmail, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) throw error;
      toast.success("Se envió un enlace de recuperación a tu email. Revisa tu bandeja de entrada.");
      setShowForgotPassword(false);
      setForgotEmail("");
    } catch (error: any) {
      toast.error(error.message || "Error al enviar el enlace de recuperación");
    } finally {
      setForgotLoading(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { nombre },
          emailRedirectTo: `${window.location.origin}/`
        }
      });

      if (error) throw error;

      // Con auto-confirm activo, signUp devuelve sesión activa: redirigimos directo.
      if (data.session) {
        const credHash = await hashCredentials(email, password);
        await offlineDB.saveCredentialHash(email, credHash);
        try { localStorage.removeItem("mdg-user-signed-out"); } catch {}
        toast.success("¡Bienvenido! Cuenta creada e iniciada sesión.");

        navigate("/");
        return;
      }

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

      const credHash = await hashCredentials(email, password);
      await offlineDB.saveCredentialHash(email, credHash);
      try { localStorage.removeItem("mdg-user-signed-out"); } catch {}
      toast.success("Sesión iniciada correctamente");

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

  const handleGoogleSignIn = async () => {
    setLoading(true);
    try {
      const { error } = await lovable.auth.signInWithOAuth("google", {
        redirect_uri: window.location.origin,
      });
      if (error) {
        toast.error("Error al iniciar sesión con Google");
      }
    } catch (error: any) {
      toast.error(error.message || "Error al iniciar sesión con Google");
    } finally {
      if (isMounted.current) setLoading(false);
    }
  };

  const handleAppleSignIn = async () => {
    setLoading(true);
    try {
      const { error } = await lovable.auth.signInWithOAuth("apple", {
        redirect_uri: window.location.origin,
      });
      if (error) {
        toast.error("Error al iniciar sesión con Apple");
      }
    } catch (error: any) {
      toast.error(error.message || "Error al iniciar sesión con Apple");
    } finally {
      if (isMounted.current) setLoading(false);
    }
  };

  const SocialButtons = () => (
    <div className="space-y-3">
      <Separator className="my-4" />
      <p className="text-center text-sm text-muted-foreground">O continúa con</p>
      <div className="grid grid-cols-2 gap-3">
        <Button
          type="button"
          variant="outline"
          onClick={handleGoogleSignIn}
          disabled={loading || !isOnline}
          className="w-full"
        >
          <svg className="h-4 w-4 mr-2" viewBox="0 0 24 24">
            <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4" />
            <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
            <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
            <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
          </svg>
          Google
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={handleAppleSignIn}
          disabled={loading || !isOnline}
          className="w-full"
        >
          <svg className="h-4 w-4 mr-2" viewBox="0 0 24 24" fill="currentColor">
            <path d="M17.05 20.28c-.98.95-2.05.88-3.08.4-1.09-.5-2.08-.48-3.24 0-1.44.62-2.2.44-3.06-.4C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z" />
          </svg>
          Apple
        </Button>
      </div>
    </div>
  );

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
              {showForgotPassword ? (
                <form onSubmit={handleForgotPassword} className="space-y-4">
                  <div className="text-center space-y-2 mb-2">
                    <Mail className="h-10 w-10 mx-auto text-primary" />
                    <p className="text-sm text-muted-foreground">
                      Ingresa tu email y te enviaremos un enlace para restablecer tu contraseña.
                    </p>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="forgot-email">Email</Label>
                    <Input
                      id="forgot-email"
                      type="email"
                      placeholder="tu@email.com"
                      value={forgotEmail}
                      onChange={(e) => setForgotEmail(e.target.value)}
                      required
                    />
                  </div>
                  <Button type="submit" className="w-full" disabled={forgotLoading}>
                    {forgotLoading ? "Enviando..." : "Enviar enlace de recuperación"}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    className="w-full"
                    onClick={() => setShowForgotPassword(false)}
                  >
                    Volver al inicio de sesión
                  </Button>
                </form>
              ) : (
                <>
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
                    <div className="flex justify-end">
                      <button
                        type="button"
                        className="text-sm text-primary hover:underline"
                        onClick={() => {
                          setShowForgotPassword(true);
                          setForgotEmail(email);
                        }}
                      >
                        ¿Olvidaste tu contraseña?
                      </button>
                    </div>
                    <Button type="submit" className="w-full" disabled={loading}>
                      {loading ? "Cargando..." : "Iniciar Sesión"}
                    </Button>
                  </form>
                  <SocialButtons />
                </>
              )}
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
              <SocialButtons />
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
};

export default Auth;
