

## Plan: Password Recovery + Google Sign-In

### 1. Add "Forgot Password" link to login form (`src/pages/Auth.tsx`)
- Add a "¿Olvidaste tu contraseña?" link below the password field in the sign-in tab
- On click, show an inline form (or dialog) that asks for email and calls `supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin + '/reset-password' })`
- Show success toast confirming the recovery email was sent

### 2. Password reset page already exists (`src/pages/ResetPassword.tsx`)
- Already implemented and routed at `/reset-password` — no changes needed

### 3. Add Google Sign-In (`src/pages/Auth.tsx`)
- Use Lovable Cloud's managed Google OAuth (no API key needed)
- Call the Configure Social Auth tool to generate the `lovable` module
- Add a "Continuar con Google" button with Google icon in both sign-in and sign-up tabs
- Use `lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin })`

### 4. Social providers scope
- **Google**: Supported natively by Lovable Cloud — will be added
- **Microsoft, Apple**: Apple is supported by Lovable Cloud. Microsoft is **not supported**
- I will add Google and Apple sign-in buttons. Microsoft is not available in Lovable Cloud

### Files to modify
- `src/pages/Auth.tsx` — add forgot password flow + social login buttons

### Technical details
- Social auth uses `@lovable.dev/cloud-auth-js` package via the Configure Social Auth tool
- Managed Google/Apple OAuth — no credentials needed from user
- Password recovery uses existing Supabase auth `resetPasswordForEmail`

