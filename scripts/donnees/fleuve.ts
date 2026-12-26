/** Le cours principal d'un fleuve : une seule ligne, de l'amont à l'aval, sans les bras autour des îles. */
type Point = [number, number]

const ecart = ([ax, ay]: Point, [bx, by]: Point) => Math.hypot((ax - bx) * Math.cos((ay * Math.PI) / 180), ay - by)
/** Passer d'un tronçon à un autre qui ne se touchent pas coûte plus cher que suivre l'eau. */
const SAUT = 5

export function tracerFleuve(lignes: readonly Point[][], de: Point, a: Point): Point[] {
  const cle = ([x, y]: Point) => `${x.toFixed(5)},${y.toFixed(5)}`
  const points: Point[] = []
  const rangs = new Map<string, number>()
  const voies: [number, number][][] = []
  const rang = (p: Point) => {
    const c = cle(p)
    if (!rangs.has(c)) {
      rangs.set(c, points.length)
      points.push([p[0], p[1]])
      voies.push([])
    }
    return rangs.get(c)!
  }
  const relier = (i: number, j: number, cout: number) => {
    voies[i]!.push([j, cout])
    voies[j]!.push([i, cout])
  }
  const bouts: number[] = []
  for (const ligne of lignes) {
    ligne.forEach((p, i) => i > 0 && relier(rang(ligne[i - 1]!), rang(p), ecart(ligne[i - 1]!, p)))
    bouts.push(rang(ligne[0]!), rang(ligne.at(-1)!))
  }
  bouts.forEach((i, n) => bouts.slice(0, n).forEach((j) => i !== j && relier(i, j, SAUT * ecart(points[i]!, points[j]!))))

  const proche = (vise: Point) => points.reduce((m, p, i) => (ecart(p, vise) < ecart(points[m]!, vise) ? i : m), 0)
  const [depart, arrivee] = [proche(de), proche(a)]
  const couts = new Map([[depart, 0]])
  const avant = new Map<number, number>()
  const finis = new Set<number>()
  const file = [[0, depart]] as [number, number][]
  while (file.length) {
    const [cout, i] = retirer(file)
    if (finis.has(i)) continue
    if (i === arrivee) break
    finis.add(i)
    for (const [j, c] of voies[i]!)
      if (cout + c < (couts.get(j) ?? Infinity)) {
        couts.set(j, cout + c)
        avant.set(j, i)
        ajouter(file, [cout + c, j])
      }
  }
  const cours = [arrivee]
  while (cours[0] !== depart) cours.unshift(avant.get(cours[0]!)!)
  return cours.map((i) => points[i]!)
}

/** Un tas : le moins cher sort en premier. */
function ajouter(tas: [number, number][], x: [number, number]) {
  let i = tas.push(x) - 1
  while (i > 0) {
    const p = (i - 1) >> 1
    if (tas[p]![0] <= x[0]) break
    tas[i] = tas[p]!
    i = p
  }
  tas[i] = x
}
function retirer(tas: [number, number][]): [number, number] {
  const premier = tas[0]!
  const x = tas.pop()!
  if (!tas.length) return premier
  let i = 0
  for (;;) {
    let f = 2 * i + 1
    if (f >= tas.length) break
    if (f + 1 < tas.length && tas[f + 1]![0] < tas[f]![0]) f++
    if (tas[f]![0] >= x[0]) break
    tas[i] = tas[f]!
    i = f
  }
  tas[i] = x
  return premier
}
