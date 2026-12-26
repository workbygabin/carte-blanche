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
import { Nouveautes } from './pages/Nouveautes.tsx'
import { Parametres } from './pages/Parametres.tsx'
import { Stats } from './pages/Stats.tsx'
import { Menu } from './ui/Menu.tsx'

function Page({ page, id }: { page: string; id: string }) {
  const { joueur, profils } = useSite().etat
  if (page === 'credits') return <Credits />
  if (page === 'nouveautes') return <Nouveautes />
  if (page === 'compte') return <Compte key={id} connexion={id === 'connexion'} />
  if (page === 'ami') return <Invitation code={id} />
  // « joueurs », « progres » et « badges » sont les adresses d'avant la V4.4.
  if (page === 'parametres' || page === 'joueurs') return <Parametres />
  // Une copie avec plusieurs joueurs vient d'être ouverte : chacun choisit son nom.
  if (!joueur) return profils.length ? <Parametres /> : <Bienvenue etape={page === 'bienvenue' ? id : ''} />
  if (page === 'partie') return <Partie />
  if (page === 'fin') return <FinDePartie id={id} />
  if (page === 'amis') return id ? <FicheAmi key={id} uid={id} /> : <Amis />
  if (page === 'badges' || (page === 'stats' && id === 'badges')) return <Badges />
  if (page === 'carte') return <Conquete />
  if (page === 'stats' || page === 'progres') return <Stats />
  return <Accueil />
}

export function App() {
  const [page = '', id = ''] = useAdresse()
  const { joueur } = useSite().etat
  return (
    <>
      <Page page={page} id={id} />
      {joueur && page !== 'partie' && page !== 'fin' && <Menu page={page} />}
    </>
  )
}
