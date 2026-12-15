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
    backgroundColor: '#F2F2F7'
  },
  ios: {
    contentInset: 'never',
    backgroundColor: '#F2F2F7',
    preferredContentMode: 'recommended',
    allowsLinkPreview: false,
    scrollEnabled: true
  },
  plugins: {
    StatusBar: {
      overlaysWebView: true,
      style: 'LIGHT',
      backgroundColor: '#F2F2F7'
    }
  }
};

export default config;
