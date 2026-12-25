import { preparer } from './preparer.ts'

const HUMEURS = ['neutre', 'contente', 'encourage', 'fete'] as const
export type Humeur = (typeof HUMEURS)[number]

/** Les quatre images se remplacent dans `public/mascotte/` (voir `outils/mascotte/LISEZMOI.md`). */
const adresse = (humeur: Humeur) => `mascotte/${humeur}.png`

export function Mascotte({ humeur }: { humeur: Humeur }) {
  return <img className="mascotte" src={adresse(humeur)} width={512} height={512} alt="" draggable={false} />
}

export const preparerMascotte = () => preparer(HUMEURS.map(adresse))
