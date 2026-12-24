/** Hasard reproductible (mulberry32) : la même graine redonne toujours les mêmes tirages. */
export function hasard(graine: number | string): () => number {
  let a = typeof graine === 'number' ? graine >>> 0 : empreinte(graine)
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Nombre tiré d'un texte (FNV-1a) : deux textes voisins donnent des nombres éloignés. */
function empreinte(texte: string): number {
  let h = 2166136261
  for (let i = 0; i < texte.length; i++) h = Math.imul(h ^ texte.charCodeAt(i), 16777619)
  return h >>> 0
}

/** Mélange une copie de la liste. `tirer` renvoie un nombre entre 0 et 1. */
export function melanger<T>(liste: readonly T[], tirer: () => number): T[] {
  const m = [...liste]
  for (let i = m.length - 1; i > 0; i--) {
    const j = Math.floor(tirer() * (i + 1))
    ;[m[i], m[j]] = [m[j]!, m[i]!]
  }
  return m
}
