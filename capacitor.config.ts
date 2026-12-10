import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.hajirakhata.app',
  appName: 'হাজিরা খাতা',
  webDir: 'dist',
  server: {
    androidScheme: 'https'
  },
  plugins: {
    FirebaseAuthentication: {
      skipNativeAuth: false,
      providers: ['google.com']
    },
    PushNotifications: {
      presentationOptions: ['badge', 'sound', 'alert']
    },
    CapacitorUpdater: {
      autoUpdate: false,
      statsUrl: '',
      responseTimeout: 60
    }
  }
};

export default config;
