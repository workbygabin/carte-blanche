/**
 * Dessine chaque mer : une forme arrondie qui suit les côtes de loin, faite de couches emboîtées qui donnent un dégradé.
 *
 * 1. On part de la vraie étendue de la mer, dont on bouche les petites îles.
 * 2. On s'écarte des côtes et des voisines : deux formes ne peuvent donc jamais se toucher.
 * 3. On arrondit, puis on découpe des couches de plus en plus loin du bord.
 *
 * Les mesures sont en pixels, sur une carte du monde large comme un téléphone (360).
 */
import { type ExtendedFeature, geoEqualEarth, geoPath } from 'd3-geo'
import polygonClipping from 'polygon-clipping'
import { type DegradeDeMer, ECHELLE_DES_FORMES } from '../../src/carte/formes-des-mers.ts'

type P = [number, number]
const TELEPHONE = 65
const proj = geoEqualEarth().rotate([-11, 0]).scale(TELEPHONE).translate([0, 0])

/** Des mers qu'on ne demande pas, au large d'un océan : il les recouvre, pour ne pas laisser de trou. */
const RATTACHEES: Record<string, string[]> = {
  Opacifique: ['mer des Philippines', 'détroit de Luçon', 'mer de Bismarck', 'mer des Salomon'],
  Oatlantique: ['mer du Labrador', 'mer de Norvège', 'mer d’Irlande', 'mer des Hébrides', 'mer de la Scotia', 'passage de Drake', 'canal de Bristol', 'Mers intérieures de la côte occidentale de l’Écosse'],
  Oindien: ['golfe du Bengale', 'mer d’Andaman', 'mer des Laquedives', 'mer de Timor', 'golfe de Mannar'],
  Oarctique: ['mer du Groenland'],
}
/** Des bandes étroites, qu'un grand arrondi couperait en morceaux. */
const SOUPLE: Record<string, number> = { Oarctique: 0.4, Oaustral: 0.4, Omediterranee: 0.55, Obaltique: 0.6 }
/** L'écart avec la côte et l'arrondi : une limite, et une part de la largeur de la mer. */
const ECART = [2.8, 0.17] as const
const ARRONDI = [6, 0.28] as const
/** Sur quelle distance le dégradé monte. Dans une petite mer, il occupe presque toute la largeur. */
const MONTEE = [20, 0.9] as const

function anneaux(f: any): P[][] {
  const out: P[][] = []; let a: P[] = []
  geoPath(proj, { moveTo(x: number, y: number) { a = [[x, y]]; out.push(a) }, lineTo(x: number, y: number) { a.push([x, y]) }, closePath() {}, arc() {}, beginPath() {} } as any)(f)
  return out.filter((r) => r.length > 2)
}
const aire = (r: P[]) => { let s = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) s += r[j]![0] * r[i]![1] - r[i]![0] * r[j]![1]; return s / 2 }
interface G { x0: number; y0: number; pas: number; w: number; h: number }
function peindre(g: G, rs: P[][], m = new Uint8Array(g.w * g.h)) {
  const lignes: number[][] = Array.from({ length: g.h }, () => [])
  for (const r of rs) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    let [xa, ya] = r[j]!, [xb, yb] = r[i]!; if (ya === yb) continue
    if (ya > yb) [xa, ya, xb, yb] = [xb, yb, xa, ya]
    for (let k = Math.max(0, Math.ceil((ya - g.y0) / g.pas - .50037)); k < g.h; k++) { const y = g.y0 + (k + .50037) * g.pas; if (y >= yb) break; lignes[k]!.push(xa + (y - ya) / (yb - ya) * (xb - xa)) }
  }
  lignes.forEach((c, k) => { c.sort((a, b) => a - b); for (let n = 0; n + 1 < c.length; n += 2) for (let i = Math.max(0, Math.ceil((c[n]! - g.x0) / g.pas - .5)); i < g.w && g.x0 + (i + .5) * g.pas < c[n + 1]!; i++) m[k * g.w + i] = 1 })
  return m
}
/** Distance au plus proche point où `dans` est vrai. */
function distance(g: G, dans: (i: number) => boolean) {
  const { w, h } = g, INF = 1e12, d = new Float64Array(w * h); for (let i = 0; i < d.length; i++) d[i] = dans(i) ? 0 : INF
  const n = Math.max(w, h), f = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1)
  const un = (deb: number, saut: number, c: number) => {
    for (let i = 0; i < c; i++) f[i] = d[deb + i * saut]!
    let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF
    for (let i = 1; i < c; i++) { let s; do { const a = v[k]!; s = (f[i]! + i * i - f[a]! - a * a) / (2 * i - 2 * a) } while (s <= z[k]! && --k >= 0); k++; v[k] = i; z[k] = s; z[k + 1] = INF }
    k = 0; for (let i = 0; i < c; i++) { while (z[k + 1]! < i) k++; d[deb + i * saut] = (i - v[k]!) ** 2 + f[v[k]!]! }
  }
  for (let x = 0; x < w; x++) un(x, w, h); for (let y = 0; y < h; y++) un(y * w, 1, w)
  for (let i = 0; i < d.length; i++) d[i] = Math.sqrt(d[i]!) * g.pas
  return d
}
function flou(g: G, a: Float64Array, rayon: number) {
  const r = Math.max(1, Math.round(rayon / g.pas / 1.7)); let s = a
  for (let t = 0; t < 3; t++) for (const [n, m, p, l] of [[g.h, g.w, 1, g.w], [g.w, g.h, g.w, 1]]) {
    const o = new Float64Array(s.length)
    for (let k = 0; k < n!; k++) { let c = 0; const at = (i: number) => s[k * l! + Math.min(m! - 1, Math.max(0, i)) * p!]!; for (let i = -r; i <= r; i++) c += at(i); for (let i = 0; i < m!; i++) { o[k * l! + i * p!] = c / (2 * r + 1); c += at(i + r + 1) - at(i - r) } }
    s = o
  }
  return s
}
/** Les contours où `a` vaut `seuil`. */
function contours(g: G, a: Float64Array, seuil: number): P[][] {
  const suite = new Map<number, [number, P]>(), { w, h } = g
  const pt = (i: number, j: number, i2: number, j2: number): P => { const u = a[j * w + i]!, v = a[j2 * w + i2]!, t = (seuil - u) / (v - u); return [g.x0 + (i + .5 + t * (i2 - i)) * g.pas, g.y0 + (j + .5 + t * (j2 - j)) * g.pas] }
  for (let j = 0; j + 1 < h; j++) for (let i = 0; i + 1 < w; i++) {
    const c = [a[j * w + i]!, a[j * w + i + 1]!, a[(j + 1) * w + i + 1]!, a[(j + 1) * w + i]!].map((v) => v > seuil)
    const n = c.filter(Boolean).length; if (!n || n === 4) continue
    const cle = [2 * (j * w + i), 2 * (j * w + i + 1) + 1, 2 * ((j + 1) * w + i), 2 * (j * w + i) + 1]
    const p = [() => pt(i, j, i + 1, j), () => pt(i + 1, j, i + 1, j + 1), () => pt(i, j + 1, i + 1, j + 1), () => pt(i, j, i, j + 1)]
    // Intérieur à droite : on entre par un côté qui passe de dehors à dedans.
    for (let e = 0; e < 4; e++) if (c[e] && !c[(e + 1) % 4]) { let f = (e + 3) % 4; while (!(c[(f + 1) % 4] && !c[f])) f = (f + 3) % 4; suite.set(cle[e]!, [cle[f]!, p[e]!()]) }
  }
  const out: P[][] = []
  while (suite.size) { const deb = suite.keys().next().value!; let k = deb; const r: P[] = []; while (suite.has(k)) { const [n, p] = suite.get(k)!; suite.delete(k); r.push(p); k = n } if (r.length > 6) out.push(r) }
  return out
}
function simplifier(r: P[], tol: number): P[] {
  const rdp = (a: P[]): P[] => { let m = 0, k = 0; const [p, q] = [a[0]!, a.at(-1)!], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1e-9; for (let i = 1; i < a.length - 1; i++) { const d = Math.abs((q[0] - p[0]) * (p[1] - a[i]![1]) - (p[0] - a[i]![0]) * (q[1] - p[1])) / l; if (d > m) { m = d; k = i } } return m > tol ? [...rdp(a.slice(0, k + 1)).slice(0, -1), ...rdp(a.slice(k))] : [p, q] }
  const t = r.length >> 1; return [...rdp(r.slice(0, t + 1)).slice(0, -1), ...rdp([...r.slice(t), r[0]!]).slice(0, -1)]
}

/** En entiers et en écarts d'un point au suivant : le fichier est trois fois plus léger. */
const chemin = (c: P[][]) =>
  c.map((a) => {
    const e = a.map((p) => p.map((v) => Math.round((v * ECHELLE_DES_FORMES) / TELEPHONE)) as P)
    return `M${e[0]!.join(' ')}l${e.slice(1).map(([x, y], i) => `${x - e[i]![0]} ${y - e[i]![1]}`).join(' ')}z`.replaceAll(' -', '-')
  }).join('')

interface Mer extends ExtendedFeature { properties: { code?: string; nom?: string } }

export function degradesDesMers(mers: readonly Mer[], pays: readonly ExtendedFeature[]): Record<string, DegradeDeMer> {
  const rings = new Map(mers.map((f) => [(f.properties.code ?? f.properties.nom)!, anneaux(f)]))
  for (const nom of Object.values(RATTACHEES).flat()) if (!rings.has(nom)) throw new Error(`Mer inconnue : ${nom}`)
  const terres = pays.flatMap((f) => anneaux(f))
  const bords = new Map<string, P[][]>()
  const sorties: Record<string, DegradeDeMer> = {}
  for (const { properties: { code } } of mers) {
    if (!code) continue
    const siennes = [code, ...(RATTACHEES[code] ?? [])], rs = siennes.flatMap((c) => rings.get(c)!)
    const xs = rs.flat().map((a) => a[0]), ys = rs.flat().map((a) => a[1])
    const b = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] as const
    const pas = Math.min(.22, Math.max(b[2] - b[0], b[3] - b[1]) / 640), g: G = { x0: b[0] - 8 * pas, y0: b[1] - 8 * pas, pas, w: Math.ceil((b[2] - b[0]) / pas) + 16, h: Math.ceil((b[3] - b[1]) / pas) + 16 }
    const m = new Uint8Array(g.w * g.h); for (const c of siennes) { const u = peindre(g, rings.get(c)!); for (let i = 0; i < m.length; i++) m[i]! |= u[i]! }
    const autres = new Uint8Array(m.length); for (const [n, r] of rings) if (!siennes.includes(n)) { const u = peindre(g, r); for (let i = 0; i < m.length; i++) autres[i]! |= u[i]! }
    let dehors = distance(g, (i) => !m[i]); const rayon0 = dehors.reduce((a, x) => Math.max(a, x), 0)
    const petites = terres.filter((r) => Math.abs(aire(r)) < Math.min(3, .35 * rayon0 ** 2)), grandes = terres.filter((r) => Math.abs(aire(r)) >= Math.min(3, .35 * rayon0 ** 2))
    const grande = new Uint8Array(m.length); for (const r of grandes) { const u = peindre(g, [r]); for (let i = 0; i < m.length; i++) grande[i]! |= u[i]! }
    const dm = distance(g, (i) => m[i] === 1), da = distance(g, (i) => autres[i] === 1)
    const ile = peindre(g, []); for (const r of petites) { const u = peindre(g, [r]); for (let i = 0; i < m.length; i++) ile[i]! |= u[i]! }
    const eau = new Uint8Array(m.length); for (let i = 0; i < m.length; i++) eau[i] = m[i] || (!grande[i] && !autres[i] && dm[i]! < da[i]! && (ile[i] || dm[i]! < 2.5 * pas)) ? 1 : 0
    dehors = distance(g, (i) => !eau[i]); const rayon = dehors.reduce((a, x) => Math.max(a, x), 0)
    const f = SOUPLE[code] ?? 1, d = f * Math.min(ECART[0], ECART[1] * rayon), r = f * Math.min(ARRONDI[0], ARRONDI[1] * rayon)
    const coeur = distance(g, (i) => dehors[i]! > d + r)
    const bord = distance(g, (i) => coeur[i]! >= r), hors = distance(g, (i) => coeur[i]! < r)
    const lisse = flou(g, bord.map((x, i) => x - hors[i]!), d * .45)
    let base = contours(g, lisse, 0).map((c) => simplifier(c, pas * .5)); const tot = base.reduce((s, c) => Math.max(s, Math.abs(aire(c))), 0)
    base = base.filter((c) => Math.abs(aire(c)) > tot * .03)
    const dedans = peindre(g, base), prof = distance(g, (i) => !dedans[i]), max = prof.reduce((a, x) => Math.max(a, x), 0), D = Math.min(max * MONTEE[1], MONTEE[0])
    const doux = flou(g, prof, D * .12).map((x, i) => (dedans[i] ? x : 0)), n = Math.round(Math.min(44, 13 + D * 1.6))
    const couches = [chemin(base)]
    for (let k = 1; k < n; k++) {
      const c = contours(g, doux, (D * k) / n).map((a) => simplifier(a, pas * .7))
      if (c.length) couches.push(chemin(c))
    }
    bords.set(code, base)
    sorties[code] = { n, couches }
  }
  const codes = [...bords.keys()]
  codes.forEach((a, i) => codes.slice(i + 1).forEach((b) => {
    if (polygonClipping.intersection(bords.get(a)!.map((r) => [r]), bords.get(b)!.map((r) => [r])).length) throw new Error(`${a} et ${b} se chevauchent`)
  }))
  return sorties
}
