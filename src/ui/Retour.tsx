import { useSite } from '../etat.tsx'
import { Icone } from './Icone.tsx'

/** La flèche en haut d'une page qui n'est pas dans le menu. */
export function Retour({ vers, nom }: { vers: string; nom: string }) {
  return (
    <a className="bouton-rond" href={`#/${vers}`} aria-label={nom}>
      <Icone nom="retour" />
    </a>
  )
}

/** Ces pages s'ouvrent depuis les paramètres, ou depuis la première visite, qui n'a pas de menu. */
export function RetourAuxParametres() {
  return useSite().etat.joueur ? <Retour vers="parametres" nom="Paramètres" /> : <Retour vers="" nom="Accueil" />
}
