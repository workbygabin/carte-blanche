import { useAdresse } from './adresse.ts'
import { SITE } from './config/site.ts'
import { Credits } from './pages/Credits.tsx'

export function App() {
  const [page] = useAdresse()
  if (page === 'credits') return <Credits />
  return (
    <main className="attente">
      <h1>{SITE.nom}</h1>
      <p>{SITE.accroche}</p>
      <p>Le jeu arrive bientôt.</p>
      <p>
        <a href="#/credits">Crédits</a>
      </p>
    </main>
  )
}
