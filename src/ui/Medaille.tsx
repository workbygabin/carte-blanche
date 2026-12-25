import { type Badge, FAMILLES, type Famille } from '../jeux/badges.ts'
import { estJeu, JEUX } from '../jeux/jeux.ts'
import { Icone, type NomIcone } from './Icone.tsx'

const ICONES: Partial<Record<Famille, NomIcone>> = { regularite: 'flamme', conquete: 'globe', amis: 'amis' }

/** Une écaille de la tortue : vide, gagnée, ou dorée au dernier niveau. */
export function Medaille({ badge: { famille, paliers }, niveau }: { badge: Badge; niveau: number }) {
  const etat = niveau === 0 ? 'vide' : niveau === paliers.length ? 'or' : 'gagnee'
  return (
    <span className={`medaille medaille--${etat}`} title={FAMILLES[famille]} aria-hidden="true">
      <Icone nom={ICONES[famille] ?? (estJeu(famille) ? JEUX[famille].icone : 'medaille')} />
    </span>
  )
}

export const niveauDit = ({ paliers }: Badge, niveau: number): string | undefined =>
  paliers.length === 1 ? undefined : niveau ? `Niveau ${niveau} sur ${paliers.length}` : `${paliers.length} niveaux`
