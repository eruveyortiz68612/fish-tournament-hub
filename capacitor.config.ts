import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.lovable.945094eda7a947d3a76ac33e5b4c293f',
  appName: 'Masters del Golfo',
  webDir: 'dist',
  // NOTE: For development previews, uncomment the server block below.
  // For production builds (Codemagic / store releases), keep it commented out
  // so the native app loads from local bundled files.
  // server: {
  //   url: 'https://945094ed-a7a9-47d3-a76a-c33e5b4c293f.lovableproject.com?forceHideBadge=true',
  //   cleartext: true
  // }
};

export default config;
