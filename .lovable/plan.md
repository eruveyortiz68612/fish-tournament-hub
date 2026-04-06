

## Plan: Fix PWA Not Updating / Stuck Offline

### Problem
Your phone's app shows "datos guardados localmente" despite having internet. Two root causes:

1. **The connectivity check is being intercepted by the Service Worker cache** — the ping to Supabase (`/rest/v1/`) matches the SW's `runtimeCaching` rule for `supabase-api`, so it can return a stale cached response instead of actually hitting the network, making the app think it's offline.

2. **The Service Worker doesn't auto-update properly** — the manual registration in `main.tsx` never checks for updates (`reg.update()`) or reloads the page when a new version activates. So even after publishing changes, the phone keeps serving the old cached version indefinitely.

### Changes

#### 1. Fix connectivity check bypass (`src/hooks/useOffline.ts` + `src/context/AppBootstrapContext.tsx`)
- Add `cache: 'no-store'` to the fetch call in `checkRealConnectivity()` and `checkConnectivity()` so the Service Worker doesn't intercept it with a cached response

#### 2. Add SW update detection (`src/main.tsx`)
- After registering the SW, periodically call `reg.update()` (every 60 seconds) to check for new versions
- Listen for `controllerchange` to auto-reload when a new SW takes over
- This ensures published changes reach the user's phone without manual intervention

#### 3. Exclude health-check from SW cache (`vite.config.ts`)
- Narrow the `supabase-api` runtimeCaching `urlPattern` to exclude bare `/rest/v1/` (the connectivity ping) so only actual data queries get cached

### Files to modify
- `src/hooks/useOffline.ts` — add `cache: 'no-store'` to connectivity fetch
- `src/context/AppBootstrapContext.tsx` — same fix for its connectivity check
- `src/main.tsx` — add `reg.update()` polling + `controllerchange` listener
- `vite.config.ts` — refine runtimeCaching pattern to skip health pings

