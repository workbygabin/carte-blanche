/** Les cartes et les silhouettes des pages à lire, en SVG : les mêmes tracés que dans le jeu. */
import { readFileSync } from 'node:fs'
import { geoPath } from 'd3-geo'
import type { Topology } from 'topojson-specification'
import { ANCRES } from '../../donnees/ancres.ts'
import { LIEUX, type TypeEnFrance } from '../../donnees/lieux.ts'
import { EXCLUS_PAR_JEU, PAYS_INTERROGES, TOUS_LES_PAYS } from '../../donnees/perimetre.ts'
import a3 from '../../src/carte/codes.ts'
import { COTE, tracer } from '../../src/carte/contour.ts'
import { formesDeFrance } from '../../src/carte/formes-de-france.ts'
import { sceneDeFrance } from '../../src/carte/france.ts'
import { lireFond } from '../../src/carte/lire.ts'
import { projectionDeZone } from '../../src/carte/projections.ts'
import type { Zone } from '../../src/carte/zones.ts'
import { SITE } from '../../src/config/site.ts'

const lire = (nom: string) => JSON.parse(readFileSync(new URL(`../../donnees/${nom}.json`, import.meta.url), 'utf8')) as Topology
const legere = lireFond(lire('carte-legere'))
const detaillee = lireFond(lire('carte-monde'))
const france = formesDeFrance(lire('carte-france'))

const TRAIT = '#5a5380'
const NATURAL_EARTH = 'Natural Earth'
const IGN = 'IGN ADMIN EXPRESS 2026'

const HOTE = new URL(SITE.adresse).host
const svg = (largeur: number, hauteur: number, contenu: string, source?: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${largeur} ${hauteur}" width="${largeur}" height="${hauteur}"><rect width="100%" height="100%" fill="#fff"/>${contenu}${
    source ? `<text x="${largeur - 8}" y="${hauteur - 7}" text-anchor="end" font-family="sans-serif" font-size="9" fill="${TRAIT}">${HOTE} · Données : ${source}</text>` : ''
  }</svg>`

export interface Carte {
  /** Sans extension : « cartes/<nom>.svg », et « .pdf » pour les cartes à imprimer. */
  nom: string
  titre: string
  largeur: number
  hauteur: number
  dessin: string
}

const LARGEUR = 1000
const HAUTEURS: Record<Zone, number> = { monde: 500, afrique: 1040, 'amerique-nord': 860, 'amerique-sud': 1300, asie: 760, europe: 900, oceanie: 720 }

/** Les pays trop petits pour leur tracé ont un rond, comme dans le jeu. */
function fondDesPays(zone: Zone): { traces: string; projeter: (lieu: [number, number]) => [number, number]; hauteur: number } {
  const hauteur = HAUTEURS[zone]
  const projection = projectionDeZone(zone, LARGEUR, hauteur, 12)
  if (zone !== 'monde') projection.clipAngle(100)
  projection.clipExtent([[-5, -5], [LARGEUR + 5, hauteur + 5]])
  const chemin = geoPath(projection).digits(1)
  const pays = (zone === 'monde' ? legere : detaillee).pays.map((p) => chemin(p) ?? '').join('')
  const petits = (zone === 'monde' ? TOUS_LES_PAYS : PAYS_INTERROGES[zone]).filter((code) => EXCLUS_PAR_JEU.silhouette![code])
  const projeter = (lieu: [number, number]) => projection(lieu)!.map((n) => Math.round(n * 10) / 10) as [number, number]
  const ronds = petits.map((code) => projeter(ANCRES[code]!.lieux[0]!)).map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${zone === 'monde' ? 2.5 : 5}"/>`)
  return { traces: `<g fill="#fff" stroke="${TRAIT}" stroke-width=".8" stroke-linejoin="round"><path d="${pays}"/>${ronds.join('')}</g>`, projeter, hauteur }
}

function carteDesPays(zone: Zone, titre: string): Carte {
  const { traces, hauteur } = fondDesPays(zone)
  return { nom: zone, titre, largeur: LARGEUR, hauteur, dessin: svg(LARGEUR, hauteur, traces, NATURAL_EARTH) }
}

/** Les mers portent leur rang dans la liste de la page. */
function carteDesMers(): Carte {
  const { traces, projeter, hauteur } = fondDesPays('monde')
  const numeros = LIEUX.mers.map(({ lieu }, i) => {
    const [x, y] = projeter(lieu)
    return `<circle cx="${x}" cy="${y}" r="9" fill="#5546e0"/><text x="${x}" y="${y + 3.7}">${i + 1}</text>`
  })
  const lettres = `<g font-family="sans-serif" font-size="10.5" font-weight="700" fill="#fff" text-anchor="middle">${numeros.join('')}</g>`
  return { nom: 'oceans-et-mers', titre: 'Les océans et les mers', largeur: LARGEUR, hauteur, dessin: svg(LARGEUR, hauteur, traces + lettres, NATURAL_EARTH) }
}

function carteDeFrance(type: TypeEnFrance, nom: string, titre: string, numeros = false): Carte {
  const hauteur = 1200
  const { lieux, decor } = sceneDeFrance(france, type, LARGEUR, hauteur)
  /** Le jeu zoome, pas cette image : un chiffre après la virgule suffit. */
  const alleger = (trace: string) => trace.replace(/(\.\d)\d+/g, '$1')
  const ligne = type === 'fleuves'
  const cartouches = decor!.cartouches.map((c) => `<rect x="${c.x}" y="${c.y}" width="${c.largeur}" height="${c.hauteur}" rx="8" fill="none" stroke="#c3bbf0"/><text x="${c.x + 8}" y="${c.y + 14}" font-family="sans-serif" font-size="11" fill="${TRAIT}">${c.nom}</text>`)
  const socle = decor!.socle ? `<path d="${alleger(decor!.socle)}" fill="#f1eefe" stroke="#c3bbf0" stroke-width=".8"/>` : ''
  const limites = numeros ? `<path d="${alleger(decor!.regions!)}" fill="none" stroke="${TRAIT}" stroke-width="2.4" stroke-linejoin="round"/>` : ''
  const traces = lieux.map((l) => `<path d="${alleger(l.trace)}"/>`).join('')
  const etiquettes = numeros
    ? `<g font-family="sans-serif" font-size="13" font-weight="700" fill="#382aa8" text-anchor="middle">${lieux.map((l) => {
        const [x, y] = l.points[0]!
        const petit = l.taille < 26
        return `<text x="${x.toFixed(1)}" y="${(y + (petit ? 2.5 : 4.5)).toFixed(1)}"${petit ? ' font-size="7"' : ''}>${l.code!.slice(1)}</text>`
      }).join('')}</g>`
    : ''
  const style = ligne ? 'fill="none" stroke="#5546e0" stroke-width="2.5" stroke-linecap="round"' : `fill="#fff" stroke="${TRAIT}" stroke-width=".9"`
  return { nom, titre, largeur: LARGEUR, hauteur: hauteur + 22, dessin: svg(LARGEUR, hauteur + 22, `${socle}<g ${style} stroke-linejoin="round">${traces}</g>${limites}${cartouches.join('')}${etiquettes}`, ligne ? `${IGN}, Sandre` : IGN) }
}

export const CARTES_VIERGES: readonly Carte[] = [
  carteDesPays('monde', 'Carte du monde vierge'),
  carteDesPays('europe', 'Carte d’Europe vierge'),
  carteDesPays('afrique', 'Carte d’Afrique vierge'),
  carteDesPays('asie', 'Carte d’Asie vierge'),
  carteDesPays('amerique-nord', 'Carte d’Amérique du Nord et centrale vierge'),
  carteDesPays('amerique-sud', 'Carte d’Amérique du Sud vierge'),
  carteDesPays('oceanie', 'Carte d’Océanie vierge'),
  carteDeFrance('regions', 'regions-de-france', 'Carte des régions de France vierge'),
  carteDeFrance('departements', 'departements-de-france', 'Carte des départements de France vierge'),
]

export const CARTE_DES_NUMEROS = carteDeFrance('departements', 'departements-numeros', 'Carte des départements de France avec leurs numéros', true)
export const CARTE_DES_FLEUVES = carteDeFrance('fleuves', 'fleuves-de-france', 'Carte des fleuves de France')
export const CARTE_DES_MERS = carteDesMers()

export const TOUTES_LES_CARTES: readonly Carte[] = [...CARTES_VIERGES, CARTE_DES_NUMEROS, CARTE_DES_FLEUVES, CARTE_DES_MERS]

export const AVEC_SILHOUETTE: readonly string[] = TOUS_LES_PAYS.filter((code) => !EXCLUS_PAR_JEU.silhouette![code])

export const silhouetteDe = (code: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${COTE} ${COTE}" width="${COTE}" height="${COTE}"><path fill="#5546e0" d="${tracer(code, detaillee.parCode.get(a3[code]!)!)}"/></svg>`
