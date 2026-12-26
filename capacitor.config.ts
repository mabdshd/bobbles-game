import type { CapacitorConfig } from '@capacitor/cli';

/** The phone app: Bobbles for Android. */
const config: CapacitorConfig = {
  appId: 'com.bobblesgame.app',
  appName: 'Bobbles',
  webDir: 'dist',
  backgroundColor: '#9ED3F2',
  plugins: {
    SystemBars: { insetsHandling: 'css', style: 'LIGHT' },
  },
};

export default config;
