import { useAdresse } from './adresse.ts'
import { useSite } from './etat.tsx'
import { Partie } from './jeux/Partie.tsx'
import { Accueil } from './pages/Accueil.tsx'
import { Amis, FicheAmi, Invitation } from './pages/Amis.tsx'
import { Badges } from './pages/Badges.tsx'
import { Bienvenue } from './pages/Bienvenue.tsx'
import { Compte } from './pages/Compte.tsx'
import { Conquete } from './pages/Conquete.tsx'
import { Credits } from './pages/Credits.tsx'
import { FinDePartie } from './pages/FinDePartie.tsx'
import { Joueurs } from './pages/Joueurs.tsx'
import { Nouveautes } from './pages/Nouveautes.tsx'
import { Progres } from './pages/Progres.tsx'

export function App() {
  const [page, id = ''] = useAdresse()
  const { joueur, profils } = useSite().etat
  if (page === 'credits') return <Credits />
  if (page === 'nouveautes') return <Nouveautes />
  if (page === 'compte') return <Compte key={id} connexion={id === 'connexion'} />
  if (page === 'ami') return <Invitation code={id} />
  if (page === 'joueurs') return <Joueurs />
  if (page === 'transfert') return <Joueurs transfert={id} />
  // Une copie avec plusieurs joueurs vient d'être ouverte : chacun choisit son nom.
  if (!joueur) return profils.length ? <Joueurs /> : <Bienvenue etape={page === 'bienvenue' ? id : ''} />
  if (page === 'partie') return <Partie />
  if (page === 'fin') return <FinDePartie id={id} />
  if (page === 'amis') return id ? <FicheAmi key={id} uid={id} /> : <Amis />
  if (page === 'badges') return <Badges />
  if (page === 'carte') return <Conquete />
  if (page === 'progres') return <Progres />
  return <Accueil />
}
