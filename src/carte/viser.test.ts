import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { continentDe, TOUS_LES_PAYS } from '../../donnees/perimetre.ts'
import { lireFond } from './lire.ts'
import { horsJeu, type Point, type Scene, sceneDeZone } from './scene.ts'
import { aLEcran, pastilles, type Pointeur, viser, type Vue, VUE_ENTIERE, zoomerSur, zoomMaximal } from './viser.ts'
import type { Zone } from './zones.ts'

const fond = lireFond(JSON.parse(readFileSync(new URL('../../donnees/carte-monde.json', import.meta.url), 'utf8')))
/** La carte dans un téléphone de 360 pixels, avec la barre du navigateur, puis sur un ordinateur. */
const TELEPHONE = [328, 300] as const
const ORDINATEUR = [1080, 470] as const

/** Touche un pays en son repère, à `ecart` près, jusqu'à ce qu'il soit choisi. */
function chercher(scene: Scene, code: string, [dx, dy]: Point, pointeur: Pointeur) {
  const repere = scene.parCode.get(code)!.points[0]!
  let vue: Vue = VUE_ENTIERE
  for (let touchers = 1; touchers <= 5; touchers++) {
    const [x, y] = aLEcran(vue, repere)
    const visee = viser(scene, vue, [x + dx, y + dy], pointeur)
    if (visee.type === 'choisir') return { touchers, choisi: visee.lieu.code, k: vue.k }
    if (visee.type === 'rien') return { touchers, choisi: 'rien', k: vue.k }
    vue = visee.vue
  }
  return { touchers: Infinity, choisi: 'aucun', k: vue.k }
}

const autour = (rayon: number): Point[] => [[rayon, 0], [-rayon, 0], [0, rayon], [0, -rayon]]

describe('un toucher imprécis choisit toujours le bon pays', () => {
  const cas: [string, readonly [number, number], Pointeur, Point[]][] = [
    ['au doigt, sur un téléphone', TELEPHONE, 'doigt', autour(8)],
    ['à la souris, sur un ordinateur', ORDINATEUR, 'souris', autour(3)],
  ]
  for (const [nom, cadre, pointeur, ecarts] of cas) {
    for (const vue of ['monde', 'continent'] as const) {
      it(`${nom}, depuis la carte du ${vue}, en 3 touchers au plus`, () => {
        const rates: string[] = []
        for (const code of TOUS_LES_PAYS) {
          const zone: Zone = vue === 'monde' ? 'monde' : continentDe(code)!
          for (const ecart of ecarts) {
            const { touchers, choisi } = chercher(sceneDeZone(fond, zone, ...cadre), code, ecart, pointeur)
            if (choisi !== code || touchers > 3) rates.push(`${code} (${ecart}) : ${choisi} en ${touchers}`)
          }
        }
        expect(rates).toEqual([])
      })
    }
  }
})

describe('les plus petits pays ne gênent pas leurs voisins', () => {
  /** Un point du grand pays, tout près du petit. */
  const cas: [string, string, Zone, Point][] = [
    ['Italie, au nord de Monaco', 'IT', 'europe', [8.2, 44.6]],
    ['Italie, à côté du Vatican', 'IT', 'europe', [13.8, 42.2]],
    ['France, à côté de Monaco', 'FR', 'europe', [5.6, 44.3]],
    ['Malaisie, au nord de Singapour', 'MY', 'asie', [102.6, 3.6]],
  ]
  for (const [nom, code, zone, lieu] of cas) {
    it(nom, () => {
      const scene = sceneDeZone(fond, zone, ...TELEPHONE)
      const position = positionDe(scene, lieu)
      let vue: Vue = VUE_ENTIERE
      for (let touchers = 1; touchers <= 3; touchers++) {
        const visee = viser(scene, vue, aLEcran(vue, position), 'doigt')
        if (visee.type === 'zoomer') vue = visee.vue
        else {
          expect(visee.type === 'choisir' && visee.lieu.code).toBe(code)
          return
        }
      }
      expect.fail('toujours pas choisi après 3 touchers')
    })
  }
})

/** Cherche le pixel d'un lieu, par dichotomie sur la grille : la scène ne donne que l'inverse. */
function positionDe(scene: Scene, [lon, lat]: Point): Point {
  let meilleur: Point = [0, 0]
  let ecartMin = Infinity
  let [x0, y0, pas] = [scene.largeur / 2, scene.hauteur / 2, 8]
  for (let tour = 0; tour < 5; tour++) {
    const demi = tour === 0 ? Math.ceil(Math.max(scene.largeur, scene.hauteur) / 2 / pas) : 8
    for (let i = -demi; i <= demi; i++) {
      for (let j = -demi; j <= demi; j++) {
        const p: Point = [x0 + i * pas, y0 + j * pas]
        const g = scene.geographie(p)
        const ecart = g ? Math.hypot(g[0] - lon, g[1] - lat) : Infinity
        if (ecart < ecartMin) [ecartMin, meilleur] = [ecart, p]
      }
    }
    ;[x0, y0, pas] = [...meilleur, pas / 8]
  }
  return meilleur
}

describe('hors des pays demandés', () => {
  it('en pleine mer, un toucher ne choisit rien', () => {
    const scene = sceneDeZone(fond, 'afrique', ...TELEPHONE)
    expect(viser(scene, VUE_ENTIERE, positionDe(scene, [-10, -20]), 'doigt')).toEqual({ type: 'rien' })
  })

  it('un territoire ou un pays d’une autre zone se choisit, mais n’est pas une réponse', () => {
    const scene = sceneDeZone(fond, 'afrique', ...TELEPHONE)
    const toucher = (lieu: Point) => {
      const visee = viser(scene, VUE_ENTIERE, positionDe(scene, lieu), 'doigt')
      return visee.type === 'choisir' ? horsJeu(visee.lieu) : visee.type
    }
    expect(toucher([-4, 40])).toBe('Espagne : c’est dans la zone Europe.')
    expect(toucher([45, 24])).toBe('Arabie saoudite : c’est dans la zone Asie.')
    // L'Algérie, elle, est bien demandée ici.
    expect(toucher([3, 28])).toBeUndefined()
  })

  it('nomme la région d’outre-mer touchée, plutôt que la France', () => {
    const scene = sceneDeZone(fond, 'amerique-sud', ...ORDINATEUR)
    const guyane: Point = [-53.2, 3.9]
    const visee = viser(scene, VUE_ENTIERE, positionDe(scene, guyane), 'souris')
    expect(visee.type === 'choisir' && horsJeu(visee.lieu, guyane)).toBe('La Guyane fait partie de la France, un pays de la zone Europe.')
  })

  it('le Sahara occidental est montré à part et n’est jamais une réponse', () => {
    const scene = sceneDeZone(fond, 'afrique', ...ORDINATEUR)
    const visee = viser(scene, VUE_ENTIERE, positionDe(scene, [-13, 25]), 'souris')
    expect(visee.type === 'choisir' && horsJeu(visee.lieu)).toBe('Sahara occidental : jamais demandé dans ce jeu.')
  })
})

describe('zoom', () => {
  it('la carte remplit toujours son cadre, même touchée dans un coin', () => {
    const scene = sceneDeZone(fond, 'monde', ...TELEPHONE)
    const [l, h] = TELEPHONE
    for (const point of [[0, 0], [l, 0], [0, h], [l, h], [l / 2, h / 2]] as Point[]) {
      for (const rapport of [0.25, 2, 8, 1000]) {
        const vue = zoomerSur(scene, VUE_ENTIERE, point, rapport)
        const [x0, y0] = aLEcran(vue, [0, 0])
        const [x1, y1] = aLEcran(vue, [l, h])
        expect(Math.max(x0, y0)).toBeLessThanOrEqual(1e-6)
        expect(Math.min(x1 - l, y1 - h)).toBeGreaterThanOrEqual(-1e-6)
        expect(vue.k).toBeLessThanOrEqual(zoomMaximal(scene))
      }
    }
  })

  it('un très petit pays reste signalé jusqu’au moment où on le choisit', () => {
    const perdus: string[] = []
    for (const [[largeur, hauteur], pointeur] of [[TELEPHONE, 'doigt'], [ORDINATEUR, 'souris']] as const) {
      for (const code of TOUS_LES_PAYS) {
        for (const zone of ['monde', continentDe(code)!] as const) {
          const scene = sceneDeZone(fond, zone, largeur, hauteur)
          const { epaisseur } = scene.parCode.get(code)!
          const { k } = chercher(scene, code, [0, 0], pointeur)
          const petit = epaisseur * scene.km < 60 && epaisseur * k < 14
          if (petit && !pastilles(scene, k).some((p) => p.lieu.code === code)) perdus.push(`${code}, ${zone}, ${pointeur}`)
        }
      }
    }
    expect(perdus).toEqual([])
  })

  it('chaque pays trop petit pour être vu finit par avoir son rond', () => {
    const scene = sceneDeZone(fond, 'monde', ...TELEPHONE)
    const montres = new Set([1, 8, 30, 64].flatMap((k) => pastilles(scene, k).map((p) => p.lieu.code)))
    for (const code of ['MC', 'VA', 'SM', 'MT', 'SG', 'MV', 'NR', 'TV', 'KN', 'LI', 'AD', 'BH']) expect(montres, code).toContain(code)
  })
})
