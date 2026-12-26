import { defineConfig, devices } from '@playwright/test'

const enLigne = Boolean(process.env.CI)
const port = 4173

/** En local, Chrome Canary évite de télécharger un navigateur de plus. */
const navigateur = enLigne ? {} : { channel: 'chrome-canary' as const }

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: enLigne,
  retries: enLigne ? 1 : 0,
  reporter: enLigne ? [['list'], ['github']] : 'list',
  use: {
    baseURL: `http://localhost:${port}/`,
    locale: 'fr-FR',
    timezoneId: 'Europe/Paris',
    // La copie du jeu sur l'appareil a ses propres essais : ailleurs, elle cacherait les coupures qu'on simule.
    serviceWorkers: 'block',
  },
  projects: [
    {
      name: 'telephone',
      use: { ...devices['Pixel 7'], viewport: { width: 360, height: 740 }, ...navigateur },
    },
    {
      name: 'tablette',
      use: { ...devices['Galaxy Tab S4'], viewport: { width: 768, height: 1024 }, ...navigateur },
    },
    {
      name: 'ordinateur',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 }, ...navigateur },
    },
    // Safari est testé en ligne avec WebKit, et sur ce Mac dans le simulateur iPhone.
    ...(enLigne ? [{ name: 'iphone', use: { ...devices['iPhone 13 Mini'] } }] : []),
  ],
  webServer: {
    command: `npm run preview -- --port ${port} --strictPort`,
    port,
    reuseExistingServer: !enLigne,
  },
})
