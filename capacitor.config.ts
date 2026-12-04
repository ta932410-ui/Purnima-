import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.purnima.bloodmoon',
  appName: 'Purnima: The Curse of the Blood Moon',
  webDir: 'dist',
  android: {
    allowMixedContent: false,
    backgroundColor: '#080406',
    buildOptions: {
      keystorePath: undefined,
      keystoreAlias: undefined,
    },
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1500,
      backgroundColor: '#080406',
      showSpinner: false,
    },
  },
};

export default config;
