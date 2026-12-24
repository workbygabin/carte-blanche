interface Props {
  /** Code ISO à deux lettres, en majuscules. */
  code: string
  /** Texte lu à la place de l'image. Vide si le nom est déjà écrit à côté. */
  texte?: string
}

export function Drapeau({ code, texte = '' }: Props) {
  return (
    <div className={code === 'NP' ? 'drapeau drapeau--libre' : 'drapeau'}>
      <img src={`drapeaux/${code.toLowerCase()}.svg`} alt={texte} draggable={false} />
    </div>
  )
}
