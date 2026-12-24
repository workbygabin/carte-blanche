import { SITE } from './config/site.ts'

export function App() {
  return (
    <main>
      <h1>{SITE.nom}</h1>
      <p>{SITE.accroche}</p>
      <p>Le jeu arrive bientôt.</p>
    </main>
  )
}
