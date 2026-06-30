import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'fm.geaux.app',
  appName: 'Geaux',
  webDir: 'out',
  server: {
    url: 'https://www.geaux.fm',
    cleartext: false,
  },
  ios: {
    contentInset: 'always',
    backgroundColor: '#000000',
  },
};

export default config;
