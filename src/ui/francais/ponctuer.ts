/**
 * En français, une espace précède « ? », « ! », « : », « ; » et longe les guillemets.
 * Rendue insécable, elle ne laisse jamais ces signes seuls au début ou à la fin d'une ligne.
 */
export const ponctuer = (texte: string): string => texte.replace(/ (?=[?!:;»])/g, '\u00a0').replace(/« /g, '«\u00a0')

/** Ponctue les textes d'une balise, sans toucher au reste. */
export function ponctuerBalise<T>(props: T): T {
  const { children } = props as { children?: unknown }
  if (typeof children === 'string') return { ...props, children: ponctuer(children) }
  if (!Array.isArray(children)) return props
  return { ...props, children: children.map((enfant: unknown) => (typeof enfant === 'string' ? ponctuer(enfant) : enfant)) }
}
