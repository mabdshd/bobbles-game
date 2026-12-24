import type { CapacitorConfig } from '@capacitor/cli';

/** The phone app: Bobbles for Android. */
const config: CapacitorConfig = {
  appId: 'com.bobblesgame.app',
  appName: 'Bobbles',
  webDir: 'dist',
  backgroundColor: '#F8DFC8',
  plugins: {
    SystemBars: { insetsHandling: 'css', style: 'LIGHT' },
  },
};

export default config;
