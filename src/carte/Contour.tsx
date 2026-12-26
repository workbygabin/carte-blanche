import { geoAzimuthalEqualArea, geoOrthographic, geoPath } from 'd3-geo'
import { useId, useMemo } from 'react'
import { type LieuAPlacer, lieuDe, typeDeLieu } from '../../donnees/lieux.ts'
import a3 from './codes.ts'
import { COTE, tracer } from './contour.ts'
import { useFond } from './fond.ts'
import type { FormesDeFrance } from './formes-de-france.ts'
import { morceauDe } from './france.ts'

type Props = { code: string; texte?: string }

/** Une image pour chaque élément : la forme d'un pays, d'une région ou d'un département, sinon une petite carte. `texte` : lu à la place de l'image, vide si le nom est déjà écrit à côté. */
export function Contour(props: Props) {
  const lieu = lieuDe(props.code)
  if (!lieu) return <ContourDePays {...props} />
  return typeDeLieu(props.code) === 'mers' ? <Globe {...props} lieu={lieu} /> : <ContourDeFrance {...props} lieu={lieu} />
}

function ContourDePays({ code, texte }: Props) {
  const forme = useFond('detaillee')?.parCode.get(a3[code]!)
  const trace = useMemo(() => forme && tracer(code, forme), [forme, code])
  return <Cadre texte={texte}>{trace && <path d={trace} />}</Cadre>
}

function ContourDeFrance({ code, texte, lieu }: Props & { lieu: LieuAPlacer }) {
  const formes = useFond('france')
  const dessin = useMemo(() => {
    if (!formes) return undefined
    const type = typeDeLieu(code)
    if (type === 'regions' || type === 'departements') return <path d={tracer(code, formes[type].get(code)!)} />
    return <SurLaFrance formes={formes} lieu={lieu} />
  }, [formes, code])
  return <Cadre texte={texte}>{dessin}</Cadre>
}

/** Une ville, un massif ou un fleuve, sur la métropole ou sur sa région d'outre-mer. */
function SurLaFrance({ formes, lieu: { code, lieu } }: { formes: FormesDeFrance; lieu: LieuAPlacer }) {
  const regions = [...formes.regions].filter(([region]) => morceauDe(region) === morceauDe(code)).map(([, forme]) => forme)
  const ensemble = { type: 'FeatureCollection' as const, features: regions }
  const projection = geoAzimuthalEqualArea()
    .rotate([-lieu[0], -lieu[1]])
    .fitExtent([[4, 4], [COTE - 4, COTE - 4]], ensemble)
  const chemin = geoPath(projection).digits(1)
  const [massif, fleuve] = [formes.massifs.get(code), formes.fleuves.get(code)]
  const [x, y] = projection(lieu)!
  return (
    <>
      <path className="fond" d={regions.map((r) => chemin(r)).join('')} />
      {massif ? <path d={chemin(massif) ?? ''} /> : fleuve ? <path className="fleuve" d={chemin(fleuve) ?? ''} /> : <circle cx={x} cy={y} r={17} />}
    </>
  )
}

/** Les deux océans des pôles font le tour du globe : ici, un disque autour du pôle, de ce rayon en degrés. */
const AU_POLE: Record<string, { pole: [number, number]; rayon: number }> = {
  Oarctique: { pole: [0, 90], rayon: 28 },
  Oaustral: { pole: [0, -90], rayon: 46 },
}

/** Un océan ou une mer, sur le globe tourné vers elle. En petit, un ovale se repère mieux que sa vraie forme. */
function Globe({ code, texte, lieu: { lieu, ovales } }: Props & { lieu: LieuAPlacer }) {
  const degrade = useId()
  const monde = useFond('legere')
  const dessin = useMemo(() => {
    if (!monde || !ovales) return undefined
    const projection = geoOrthographic()
      .rotate([-lieu[0], -lieu[1]])
      .fitExtent([[4, 4], [COTE - 4, COTE - 4]], { type: 'Sphere' })
    const chemin = geoPath(projection).digits(1)
    const auPole = AU_POLE[code]
    const [lon, lat, largeur, hauteur, angle] = auPole ? [...auPole.pole, auPole.rayon, auPole.rayon, 0] : ovales[0]!
    const [x, y] = projection([lon, lat])!
    // La Manche ne se verrait pas sur un globe aussi petit.
    const [rx, ry] = [Math.max(9, largeur), Math.max(7, hauteur)].map((degres) => ((COTE / 2 - 4) * Math.sin((degres * Math.PI) / 180)).toFixed(1))
    return (
      <>
        <circle className="eau" cx={COTE / 2} cy={COTE / 2} r={COTE / 2 - 4} />
        <radialGradient id={degrade} className="degrade">
          <stop offset="0" />
          <stop offset="0.6" stopOpacity="0.9" />
          <stop offset="1" stopOpacity="0" />
        </radialGradient>
        <ellipse rx={rx} ry={ry} transform={`translate(${x.toFixed(1)},${y.toFixed(1)}) rotate(${angle})`} style={{ fill: `url(#${degrade})` }} />
        <path className="terre" d={monde.pays.map((p) => chemin(p) ?? '').join('')} />
      </>
    )
  }, [monde, ovales, code])
  return <Cadre texte={texte}>{dessin}</Cadre>
}

function Cadre({ texte = '', children }: { texte?: string | undefined; children: React.ReactNode }) {
  return (
    // Même place qu'un drapeau dans chaque écran.
    <div className="drapeau contour">
      <svg viewBox={`0 0 ${COTE} ${COTE}`} {...(texte ? { role: 'img', 'aria-label': texte } : { 'aria-hidden': true })}>
        {children}
      </svg>
    </div>
  )
}
