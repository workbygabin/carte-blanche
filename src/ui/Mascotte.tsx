export type Humeur = 'neutre' | 'contente' | 'encourage' | 'fete'

/** Les quatre images se remplacent dans `public/mascotte/` (voir LISEZMOI.md). */
export function Mascotte({ humeur }: { humeur: Humeur }) {
  return <img className="mascotte" src={`mascotte/${humeur}.png`} width={512} height={512} alt="" draggable={false} />
}
