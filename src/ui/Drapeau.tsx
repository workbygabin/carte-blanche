interface Props {
  /** Code ISO à deux lettres, en majuscules. */
  code: string
  /** Texte lu à la place de l'image. Vide si le nom est déjà écrit à côté. */
  texte?: string
}

const adresse = (code: string) => `drapeaux/${code.toLowerCase()}.svg`

export function Drapeau({ code, texte = '' }: Props) {
  return (
    <div className={code === 'NP' ? 'drapeau drapeau--libre' : 'drapeau'}>
      {/* La clé crée une nouvelle image : sinon le drapeau précédent reste visible pendant le chargement. */}
      <img key={code} src={adresse(code)} alt={texte} draggable={false} />
    </div>
  )
}

/** Charge des drapeaux d'avance, pour qu'ils s'affichent sans attendre. */
export function preparerDrapeaux(codes: readonly string[]) {
  for (const code of codes) new Image().src = adresse(code)
}
