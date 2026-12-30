import { useRef } from 'react'
import { majuscule } from '../../donnees/pays.ts'
import { typeDeLieu } from '../../donnees/lieux.ts'
import { useTaille } from '../ui/useTaille.ts'
import { Chargement } from './Chargement.tsx'
import { Decor } from './Decor.tsx'
import { FormeDuLieu } from './FormeDuLieu.tsx'
import { Redessin } from './Redessin.tsx'
import { cadrer, morceauDe } from './france.ts'
import type { Lieu } from './scene.ts'
import { useScene } from './useScene.ts'
import { aLEcran } from './viser.ts'

/** En dessous de cette taille à l'écran, un cercle aide à trouver le lieu. */
const PETIT = 26

/** Montre où se trouve un lieu de France, un océan ou une mer. `montre` : celui que le joueur a choisi à tort. */
export function SituationDuLieu({ code, montre }: { code: string; montre?: string }) {
  const cadre = useRef<HTMLDivElement>(null)
  const [largeur, hauteur] = useTaille(cadre)
  const scene = useScene(typeDeLieu(code), largeur, hauteur)
  const cible = scene?.parCode.get(code)
  const autre = montre === undefined ? undefined : scene?.parCode.get(montre)
  const vue = scene && cible && cadrer(scene, [cible, ...(autre ? [autre] : [])])

  const placer = (lieu: Lieu, dessus: boolean) => {
    const [x, y] = aLEcran(vue!, lieu.points[0]!)
    const taille = lieu.taille * vue!.k
    const demi = Math.min(largeur / 2, lieu.nom.length * 4.5 + 6)
    const ecart = Math.max(PETIT, taille) / 2 + 6
    // Un cartouche porte son nom au-dessus : celui du lieu s'écrit alors sur la mer, plus haut encore.
    const haut = dessus || morceauDe(lieu.a3) > 0
    // Un océan est assez grand pour porter son nom.
    const dedans = !!scene!.terres && lieu.epaisseur * vue!.k > 2.4 * demi
    const ligne = dedans ? y + 6 : haut ? y - ecart - (morceauDe(lieu.a3) > 0 ? 24 : 0) : y + ecart + 14
    return { x, y, petit: !lieu.ligne && taille < PETIT, milieu: Math.min(largeur - demi, Math.max(demi, x)), ligne: Math.min(hauteur - 10, Math.max(22, ligne)) }
  }
  const auNord = !!autre && !!cible && autre.points[0]![1] <= cible.points[0]![1]
  const places = vue && cible && { cible: placer(cible, !!autre && !auNord), autre: autre && placer(autre, auNord) }

  return (
    <div className="carte carte--france" ref={cadre}>
      {scene && cible && places ? (
        <svg viewBox={`0 0 ${largeur} ${hauteur}`} role="img" aria-label={`${typeDeLieu(code) === 'mers' ? 'Carte du monde' : 'Carte de France'} : ${cible.nom}`}>
          <Redessin pour={`${code} ${montre}`} />
          <g className={`plan plan--${typeDeLieu(code)}`} transform={`translate(${vue.x},${vue.y}) scale(${vue.k})`} style={{ '--zoom': vue.k } as React.CSSProperties}>
            {scene.decor && <Decor decor={scene.decor} />}
            <g className="en-jeu">
              {scene.lieux.map((l) => l !== cible && l !== autre && (l.degrade || l.trace) && <FormeDuLieu key={l.a3} lieu={l} etat="en-jeu" classe={undefined} />)}
            </g>
            {autre && <FormeDuLieu lieu={autre} etat="montre" />}
            <FormeDuLieu lieu={cible} etat="cible" />
            {scene.decor?.regions && <path className="limites" d={scene.decor.regions} />}
            {scene.terres && <path className="terres" d={scene.terres} />}
          </g>
          {places.autre?.petit && <circle className="repere repere--montre" cx={places.autre.x} cy={places.autre.y} r={16} />}
          {places.cible.petit && <circle className="repere" cx={places.cible.x} cy={places.cible.y} r={20} />}
          {places.autre && (
            <text className="etiquette etiquette--montre" x={places.autre.milieu} y={places.autre.ligne}>
              {majuscule(autre!.nom)}
            </text>
          )}
          <text className="etiquette" x={places.cible.milieu} y={places.cible.ligne}>
            {majuscule(cible.nom)}
          </text>
        </svg>
      ) : (
        <Chargement />
      )}
    </div>
  )
}
