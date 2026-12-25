/** Les quelques faits utiles aux badges que les parties ne disent pas, pour chaque joueur de l'appareil. */
import { AUCUN_FAIT, type Faits, reunirFaits } from '../jeux/badges.ts'
import type { Stockage } from './stockage.ts'

const cle = (joueur: string) => `faits:${joueur}`

export function lireFaits(stockage: Pick<Stockage, 'lireReglage'>, joueur: string | undefined): Faits {
  try {
    const lu = JSON.parse((joueur && stockage.lireReglage(cle(joueur))) || 'null')
    return lu ? { compte: lu.compte === true, amis: Number.isInteger(lu.amis) ? lu.amis : 0, premier: lu.premier === true } : AUCUN_FAIT
  } catch {
    return AUCUN_FAIT
  }
}

/** Ajoute des faits, sans jamais en retirer. */
export function noterFaits(stockage: Pick<Stockage, 'lireReglage' | 'ecrireReglage'>, joueur: string, nouveaux: Partial<Faits>): Faits {
  const avant = lireFaits(stockage, joueur)
  const apres = reunirFaits(avant, nouveaux)
  if (JSON.stringify(apres) !== JSON.stringify(avant)) stockage.ecrireReglage(cle(joueur), JSON.stringify(apres))
  return apres
}
