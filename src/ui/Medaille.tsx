import { type Badge, MATIERES, matieresDe } from '../jeux/badges.ts'

/** Deux images l'une sur l'autre : l'écaille, dont la matière dit le niveau, et l'objet du badge (voir `outils/badges/LISEZMOI.md`). */
export function Medaille({ badge, niveau }: { badge: Badge; niveau: number }) {
  const ecaille = niveau ? matieresDe(badge)[niveau - 1]! : 'argent'
  return (
    <span className={`medaille${niveau ? '' : ' medaille--vide'}`} data-matiere={ecaille} aria-hidden="true">
      {[`ecaille-${ecaille}`, badge.id].map((nom) => (
        <img key={nom} src={`badges/${nom}.webp`} width={288} height={288} alt="" loading="lazy" draggable={false} />
      ))}
    </span>
  )
}

/** Toutes les matières d'un badge, pour voir ce qui reste à gagner. */
export function Echelle({ badge, niveau }: { badge: Badge; niveau: number }) {
  if (badge.paliers.length === 1) return null
  return (
    <span className="echelle" aria-hidden="true">
      {matieresDe(badge).map((matiere, i) => (
        <i key={matiere} data-matiere={matiere} className={i < niveau ? 'atteint' : undefined} />
      ))}
    </span>
  )
}

export function niveauDit(badge: Badge, niveau: number): string | undefined {
  const n = badge.paliers.length
  if (n === 1) return undefined
  return niveau ? `Niveau ${niveau} sur ${n} : ${MATIERES[matieresDe(badge)[niveau - 1]!]}` : `${n} niveaux`
}
