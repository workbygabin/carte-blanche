/** Les comptes, avec les émulateurs de Firebase déjà lancés et un site construit pour eux. */
import { defineConfig } from '@playwright/test'
import base from './playwright.config.ts'

const port = 4174

export default defineConfig(base, {
  testDir: './tests/comptes',
  use: { baseURL: `http://localhost:${port}/` },
  projects: base.projects!.filter((p) => p.name !== 'tablette'),
  webServer: {
    command: `npm run preview -- --outDir dist-emulateur --port ${port} --strictPort`,
    port,
    reuseExistingServer: !process.env.CI,
  },
})
