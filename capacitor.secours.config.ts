import type { CapacitorConfig } from '@capacitor/cli'

/**
 * Build Android dédié « SécurPats Secours » (SDIS / Gendarmerie).
 * Usage :
 *   npx cap sync android --config capacitor.secours.config.ts
 * (ou copier ce fichier vers capacitor.config.ts avant sync)
 */
const config: CapacitorConfig = {
  appId: 'fr.securpats.secours',
  appName: 'SécurPats Secours',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1200,
      launchAutoHide: true,
      backgroundColor: '#0f172a',
      showSpinner: false,
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#0f172a',
    },
  },
  android: {
    allowMixedContent: false,
    backgroundColor: '#0f172a',
  },
}

export default config
