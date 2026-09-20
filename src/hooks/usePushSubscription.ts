import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

let cachedVapidKey: string | null = null;
const PUSH_SCOPE = "/push/";
async function getVapidPublicKey(): Promise<string> {
  if (cachedVapidKey) return cachedVapidKey;
  const { data, error } = await supabase.functions.invoke("get-vapid-public-key", { method: "GET" });
  if (error || !data?.key) throw new Error("No se pudo obtener la clave VAPID del servidor");
  cachedVapidKey = data.key as string;
  return cachedVapidKey;
}

function urlBase64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const b64 = (base64 + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(b64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

const SUPPORTED = typeof window !== "undefined"
  && "serviceWorker" in navigator
  && "PushManager" in window
  && "Notification" in window;

export function usePushSubscription() {
  const [permission, setPermission] = useState<NotificationPermission>(
    SUPPORTED ? Notification.permission : "denied",
  );
  const [subscribed, setSubscribed] = useState(false);
  const [loading, setLoading] = useState(false);

  const checkStatus = useCallback(async () => {
    if (!SUPPORTED) return;
    try {
      const reg = await navigator.serviceWorker.getRegistration(PUSH_SCOPE);
      const sub = await reg?.pushManager.getSubscription();
      setSubscribed(!!sub);
    } catch (e) {
      console.error("check push", e);
    }
  }, []);

  useEffect(() => { checkStatus(); }, [checkStatus]);

  const subscribe = useCallback(async () => {
    if (!SUPPORTED) return { ok: false, error: "Tu navegador no soporta notificaciones push" };
    setLoading(true);
    try {
      let perm = Notification.permission;
      if (perm === "default") perm = await Notification.requestPermission();
      setPermission(perm);
      if (perm !== "granted") return { ok: false, error: "Permiso denegado" };

      let reg = await navigator.serviceWorker.getRegistration(PUSH_SCOPE);
      if (!reg) reg = await navigator.serviceWorker.register("/avisos-sw.js", { scope: PUSH_SCOPE });
      await reg.update().catch(() => undefined);

      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        const vapidKey = await getVapidPublicKey();
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidKey),
        });
      }

      const json = sub.toJSON() as any;
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return { ok: false, error: "Inicia sesión primero" };

      const { error } = await supabase.from("push_subscriptions").upsert({
        user_id: user.id,
        endpoint: sub.endpoint,
        p256dh: json.keys.p256dh,
        auth: json.keys.auth,
        user_agent: navigator.userAgent,
        last_used_at: new Date().toISOString(),
      }, { onConflict: "endpoint" });
      if (error) throw error;

      setSubscribed(true);
      return { ok: true };
    } catch (e: any) {
      console.error("subscribe push", e);
      return { ok: false, error: e?.message ?? "Error" };
    } finally {
      setLoading(false);
    }
  }, []);

  const unsubscribe = useCallback(async () => {
    if (!SUPPORTED) return;
    setLoading(true);
    try {
      const reg = await navigator.serviceWorker.getRegistration(PUSH_SCOPE);
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await supabase.from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
        await sub.unsubscribe();
      }
      setSubscribed(false);
    } finally {
      setLoading(false);
    }
  }, []);

  return { supported: SUPPORTED, permission, subscribed, loading, subscribe, unsubscribe };
}
