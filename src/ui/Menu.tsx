import { Icone, type NomIcone } from './Icone.tsx'

const ONGLETS = [
  { page: '', nom: 'Jeu', icone: 'globe', pages: [] },
  { page: 'stats', nom: 'Stats', icone: 'progres', pages: ['carte', 'progres', 'badges'] },
  { page: 'amis', nom: 'Amis', icone: 'amis', pages: ['ami'] },
  { page: 'parametres', nom: 'Paramètres', icone: 'reglages', pages: ['joueurs', 'compte', 'nouveautes', 'credits'] },
] as const satisfies readonly { page: string; nom: string; icone: NomIcone; pages: readonly string[] }[]

/** Les quatre parties du site, en bas de l'écran. Rien pendant une partie, ni sur son bilan. */
export function Menu({ page }: { page: string }) {
  const actuel = ONGLETS.find((o) => o.page === page || (o.pages as readonly string[]).includes(page)) ?? ONGLETS[0]
  return (
    <nav className="menu" aria-label="Menu">
      <ul>
        {ONGLETS.map((o) => (
          <li key={o.page}>
            <a href={`#/${o.page}`} aria-current={o === actuel ? 'page' : undefined}>
              <Icone nom={o.icone} />
              {o.nom}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}
