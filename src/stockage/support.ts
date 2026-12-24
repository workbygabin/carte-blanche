import { type IDBPDatabase, openDB } from 'idb'
import { SITE } from '../config/site.ts'
import { type Partie, reunir } from '../moteur/journal.ts'
import type { Seance } from '../moteur/seance.ts'

export interface Profil {
  id: string
  pseudo: string
  cree: number
  v: 1
}

/** Les tables gardées sur l'appareil, et ce que contient chacune. */
interface Valeurs {
  profils: Profil
  parties: Partie
  /** La partie en cours de chaque joueur, avec ses questions. Sa clé est celle du joueur. */
  seances: Seance
  reglages: string
}
type Table = keyof Valeurs
const TABLES = ['profils', 'parties', 'seances', 'reglages'] as const satisfies readonly Table[]

export type Contenu = { [T in Table]: Map<string, Valeurs[T]> }
export const contenuVide = (): Contenu => ({ profils: new Map(), parties: new Map(), seances: new Map(), reglages: new Map() })

/** Sans valeur, l'entrée est supprimée. */
export type Operation = { [T in Table]: { table: T; cle: string; valeur?: Valeurs[T] } }[Table]

/** L'endroit où les données sont gardées. */
export interface Support {
  lire(): Promise<Contenu>
  /** Écrit tout, ou rien. */
  ecrire(operations: readonly Operation[]): Promise<void>
  /** Demande au navigateur de ne pas effacer la sauvegarde pour faire de la place. */
  proteger?(): Promise<unknown>
}

export function supportIndexedDB(nom: string = SITE.cleDeStockage): Support {
  let base: Promise<IDBPDatabase> | undefined

  const fermer = () => {
    base?.then((db) => db.close()).catch(() => {})
    base = undefined
  }
  const ouvrir = () =>
    (base ??= openDB(nom, 1, {
      upgrade(db) {
        for (const table of TABLES) db.createObjectStore(table)
      },
      // Un autre onglet ouvre une version plus récente du site : on lui laisse la place.
      blocking: fermer,
    }))

  /** Un téléphone peut couper la connexion en arrière-plan : on la rouvre, une fois. */
  async function avecBase<T>(action: (db: IDBPDatabase) => Promise<T>): Promise<T> {
    try {
      return await action(await ouvrir())
    } catch {
      fermer()
      return action(await ouvrir())
    }
  }

  return {
    lire: () =>
      avecBase(async (db) => {
        const tx = db.transaction(TABLES)
        const lireTable = async (table: Table) => {
          const [cles, valeurs] = await Promise.all([tx.objectStore(table).getAllKeys(), tx.objectStore(table).getAll()])
          return [table, new Map(cles.map((cle, i) => [cle, valeurs[i]]))] as const
        }
        const [tables] = await Promise.all([Promise.all(TABLES.map(lireTable)), tx.done])
        return Object.fromEntries(tables) as Contenu
      }),

    ecrire: (operations) =>
      avecBase(async (db) => {
        const tx = db.transaction(TABLES, 'readwrite')
        const ecrireTout = async () => {
          for (const op of operations) {
            const table = tx.objectStore(op.table)
            if (op.valeur === undefined) await table.delete(op.cle)
            // Un autre onglet a pu avancer la même partie : on ne perd aucune réponse.
            else await table.put(op.table === 'parties' ? reunir(await table.get(op.cle), op.valeur) : op.valeur, op.cle)
          }
        }
        await Promise.all([ecrireTout(), tx.done])
      }),

    proteger: async () => navigator.storage?.persist?.(),
  }
}
