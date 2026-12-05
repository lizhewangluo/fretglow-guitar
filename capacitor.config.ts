import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'cc.fretglow.app',
  appName: '指板光',
  webDir: 'dist',
  server: {
    androidScheme: 'https'
  },
  android: {
    allowMixedContent: false,
    backgroundColor: '#F5F5F7'
  },
  ios: {
    contentInset: 'never',
    backgroundColor: '#F5F5F7',
    preferredContentMode: 'mobile',
    allowsLinkPreview: false,
    scrollEnabled: true
  },
  plugins: {
    StatusBar: {
      overlaysWebView: true,
      style: 'LIGHT',
      backgroundColor: '#F5F5F7'
    }
  }
};

export default config;
