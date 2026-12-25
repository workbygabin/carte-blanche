import { useMemo, useState } from 'react'
import { paysDeCode } from '../../donnees/pays.ts'
import { CarteConquise } from '../carte/CarteConquise.tsx'
import { ORDRE_DES_ZONES, type Zone, ZONES } from '../carte/zones.ts'
import { useLancer, useSite } from '../etat.tsx'
import { nomDe, partieDeZone } from '../jeux/avancee.ts'
import { compterEtapes, type Conquete as Etat, conquetes, paysDe, presqueConquis } from '../jeux/conquete.ts'
import { JEUX, JEUX_DE_CONQUETE } from '../jeux/jeux.ts'
import { Crans } from '../ui/Crans.tsx'
import { Drapeau } from '../ui/Drapeau.tsx'
import { Icone } from '../ui/Icone.tsx'

/** Assez pour donner un but, assez peu pour tenir à l'écran. */
const PROCHAINS = 5

const ETAPES = [
  [3, 'Conquis'],
  [2, 'Presque'],
  [1, 'Découverts'],
  [0, 'À découvrir'],
] as const

/** L'avancée d'un pays, jeu par jeu. Sans drapeau ni capitale : la réponse ne se lit pas juste avant de jouer. */
function Prochain({ code, jeux }: { code: string; jeux: Etat['jeux'] }) {
  return (
    <li>
      <strong>{paysDeCode(code).nom}</strong>
      <ul>
        {JEUX_DE_CONQUETE.filter((jeu) => jeux[jeu] !== undefined).map((jeu) => (
          <li key={jeu}>
            <span>{JEUX[jeu].nom}</span>
            <Crans crans={jeux[jeu]!} />
          </li>
        ))}
      </ul>
    </li>
  )
}

export function Conquete() {
  const { suivis, jour } = useSite()
  const { choisir } = useLancer()
  const [zone, setZone] = useState<Zone>('monde')
  const carte = useMemo(() => conquetes(suivis), [suivis])
  const codes = paysDe(zone)
  const nombres = compterEtapes(codes, carte)
  const prochains = presqueConquis(codes, carte, PROCHAINS)
  const conquis = codes.filter((code) => carte.get(code)!.etape === 3)
  const suite = partieDeZone(zone, suivis, jour)
  return (
    <div className="ecran">
      <main className="page conquete">
        <a className="bouton-rond" href="#/" aria-label="Accueil">
          <Icone nom="retour" />
        </a>
        <h1>Ta carte</h1>
        <div className="continents" role="group" aria-label="Partie du monde">
          {ORDRE_DES_ZONES.map((z) => (
            <button key={z} type="button" aria-pressed={z === zone} onClick={() => setZone(z)}>
              {ZONES[z].nom}
            </button>
          ))}
        </div>
        <CarteConquise carte={carte} zone={zone} titre={`${ZONES[zone].nom} : ${ETAPES.map(([n, nom]) => `${nom.toLowerCase()} ${nombres[n]}`).join(', ')}`} />
        <ul className="etats">
          {ETAPES.map(([n, nom]) => (
            <li key={n}>
              <Crans crans={n} />
              <strong>{nombres[n]}</strong>
              {nom}
            </li>
          ))}
        </ul>
        <p>Un pays est conquis quand tu connais son drapeau, sa capitale et sa place sur la carte. Si tu reconnais aussi sa silhouette, son contour devient doré.</p>
        <button type="button" className="bouton" onClick={() => choisir(suite, 'decouverte')}>
          <span>
            Jouer
            <small>{nomDe(suite)}</small>
          </span>
        </button>

        {prochains.length > 0 && (
          <section>
            <h2>Bientôt conquis</h2>
            <ul className="prochains">
              {prochains.map((code) => (
                <Prochain key={code} code={code} jeux={carte.get(code)!.jeux} />
              ))}
            </ul>
          </section>
        )}
        {conquis.length > 0 && (
          <section className="groupe">
            <h2>Conquis</h2>
            <ul className="pays">
              {conquis.map((code) => (
                <li key={code}>
                  <Drapeau code={code} />
                  {paysDeCode(code).nom}
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </div>
  )
}
