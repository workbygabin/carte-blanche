import { useEffect, useState } from 'react'
import type { Topology } from 'topojson-specification'
import adresseDesMers from '../../donnees/carte-mers.json?url'
import adresseFrance from '../../donnees/carte-france.json?url'
import adresseDetaillee from '../../donnees/carte-monde.json?url'
import adresseLegere from '../../donnees/carte-legere.json?url'
import { type FormesDeFrance, formesDeFrance } from './formes-de-france.ts'
import { type FormeDeMer, formesDesMers } from './formes-des-mers.ts'
import { type Fond, lireFond } from './lire.ts'

interface Cartes {
  /** Le monde, pour l'accueil. */
  legere: Fond
  /** Le monde, pour jouer. */
  detaillee: Fond
  france: FormesDeFrance
  mers: FormeDeMer[]
}

const SOURCES: { [N in keyof Cartes]: { adresse: string; lire: (topo: Topology) => Cartes[N] } } = {
  legere: { adresse: adresseLegere, lire: lireFond },
  detaillee: { adresse: adresseDetaillee, lire: lireFond },
  france: { adresse: adresseFrance, lire: formesDeFrance },
  mers: { adresse: adresseDesMers, lire: formesDesMers },
}
const chargements: { [N in keyof Cartes]?: Promise<Cartes[N]> } = {}

/** Charge une seule fois chaque fond de carte. */
export function chargerFond<N extends keyof Cartes>(nom: N): Promise<Cartes[N]> {
  const deja: Promise<Cartes[N]> | undefined = chargements[nom]
  if (deja) return deja
  const { adresse, lire } = SOURCES[nom]
  const promesse: Promise<Cartes[N]> = fetch(adresse)
    .then((r) => {
      if (!r.ok) throw new Error(`Carte introuvable (${r.status})`)
      return r.json() as Promise<Topology>
    })
    .then(lire)
  // Un échec de réseau ne doit pas être gardé : le prochain essai repart de zéro.
  promesse.catch(() => delete chargements[nom])
  Object.assign(chargements, { [nom]: promesse })
  return promesse
}

/** Le fond de carte, dès qu'il est là. Rien si aucun n'est demandé. Si le réseau manque, un nouvel essai a lieu toutes les trois secondes. */
export function useFond<N extends keyof Cartes>(nom: N | undefined): Cartes[N] | undefined {
  const [recu, setRecu] = useState<{ nom: N; fond: Cartes[N] }>()
  useEffect(() => {
    if (!nom) return
    let actif = true
    let minuteur: ReturnType<typeof setTimeout> | undefined
    const essayer = () =>
      chargerFond(nom).then(
        (fond) => actif && setRecu({ nom, fond }),
        () => {
          if (actif) minuteur = setTimeout(essayer, 3000)
        },
      )
    essayer()
    return () => {
      actif = false
      clearTimeout(minuteur)
    }
  }, [nom])
  // Juste après un changement de carte, l'ancienne est encore en mémoire.
  return recu && recu.nom === nom ? recu.fond : undefined
}
