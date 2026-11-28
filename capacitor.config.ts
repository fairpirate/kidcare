import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'ai.kidscare.app',
  appName: 'KidsCare AI',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  plugins: {
    LocalNotifications: {
      smallIcon: 'ic_stat_kidscare',
      iconColor: '#4CAE88',
    },
  },
};

export default config;
