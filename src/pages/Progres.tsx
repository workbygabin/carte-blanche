import { type ReactNode, useMemo } from 'react'
import { majuscule } from '../../donnees/pays.ts'
import { ORDRE_DES_ZONES, ZONES } from '../carte/zones.ts'
import { resumer } from '../compte/resume.ts'
import { useLancer, useSite } from '../etat.tsx'
import { avancement, paysEnAttente } from '../jeux/avancee.ts'
import { compter, elementDe, type Jeu, JEUX, lireCle, notionsDe, notionsDeConquete, ORDRE_DES_JEUX, toutesLesNotions } from '../jeux/jeux.ts'
import { type Bilan, bilan, plusRatees } from '../moteur/bilan.ts'
import { lireFaits } from '../stockage/faits.ts'
import type { Notion } from '../moteur/suivi.ts'
import { Avancement, detail } from '../ui/Avancement.tsx'
import { Chiffres } from '../ui/Chiffres.tsx'
import { Crans, NOMS_DES_ETATS } from '../ui/Crans.tsx'
import { Icone } from '../ui/Icone.tsx'
import { Mascotte } from '../ui/Mascotte.tsx'
import { Repartition } from '../ui/Repartition.tsx'

/** Assez pour remplir une partie, assez peu pour tenir à l'écran. */
const NOMBRE_DE_RATES = 8

const CE_QU_ON_RATE: Record<Jeu, string> = { drapeau: 'Drapeau', capitale: 'Capitale', localisation: 'Sur la carte', silhouette: 'Silhouette', mers: 'Sur la carte', france: 'Sur la carte' }

/** Une ligne par jeu ou par continent : son nom, sa barre, ce qui est découvert, presque et connu. */
function Lignes({ lignes }: { lignes: { nom: string; icone?: ReactNode; bilan: Bilan }[] }) {
  return (
    <ul className="lignes">
      {lignes.map(({ nom, icone, bilan }) => (
        <li key={nom}>
          <span className="nom">
            {icone}
            {nom}
          </span>
          <Repartition bilan={bilan} />
          <Avancement parts={avancement(bilan)} />
        </li>
      ))}
    </ul>
  )
}

export function Progres() {
  const { stockage, etat, suivis, jour } = useSite()
  const { entrainer, consolider } = useLancer()
  // Exactement ce que verraient ses amis.
  const resume = useMemo(() => resumer(etat.joueur?.pseudo ?? '', etat.parties, Date.now(), lireFaits(stockage, etat.joueur?.id)), [stockage, etat.joueur, etat.parties, jour])
  const { total, parJeu, parContinent, attente, rates } = useMemo(() => {
    const notions = toutesLesNotions()
    const faire = (liste: readonly Notion[]) => bilan(liste, suivis, jour)
    return {
      total: faire(notionsDeConquete()),
      parJeu: ORDRE_DES_JEUX.map((jeu) => ({ nom: JEUX[jeu].nom, icone: <Icone nom={JEUX[jeu].icone} />, bilan: faire(notionsDe(jeu)) })),
      parContinent: ORDRE_DES_ZONES.filter((z) => z !== 'monde').map((z) => ({ nom: ZONES[z].nom, bilan: faire(notionsDeConquete(z)) })),
      attente: paysEnAttente(suivis, jour),
      rates: plusRatees(notions, suivis, NOMBRE_DE_RATES),
    }
  }, [suivis, jour])
  const parts = avancement(total)

  return (
    <div className="ecran">
      <main className="progres">
        <header className="affiche">
          <a className="bouton-rond" href="#/" aria-label="Accueil">
            <Icone nom="retour" />
          </a>
          <h1>Progrès</h1>
          <p className="chiffre">
            <strong>{parts.decouvert}&nbsp;%</strong>
            du monde découvert
            {detail(parts) && <small>{detail(parts)}</small>}
          </p>
          <Mascotte humeur={parts.decouvert ? 'contente' : 'neutre'} />
        </header>

        <div className="tableau">
          <section className="ensemble">
            <h2>Tes chiffres</h2>
            <Chiffres resume={resume} moi />
          </section>

          <section className="ensemble">
            <h2>Où tu en es</h2>
            <Repartition bilan={total} />
            <ul className="etats">
              {([3, 2, 1, 0] as const).map((n) => (
                <li key={n}>
                  <Crans crans={n} />
                  <strong>{total.parCrans[n]}</strong>
                  {NOMS_DES_ETATS[n]}
                </li>
              ))}
            </ul>
            <p>Chaque couleur est une étape. « Découvert », c’est au moins une bonne réponse. « Connu », c’est trois bonnes réponses, trois jours différents. Pour une capitale, dans les deux sens. Les silhouettes, les mers et la France sont comptées à part, plus bas.</p>
          </section>

          <section>
            <h2>À consolider</h2>
            {attente.size > 0 ? (
              <>
                <p>
                  {compter(attente)} à revoir aujourd’hui, pour ne pas les oublier.
                </p>
                <button type="button" className="bouton" onClick={consolider}>
                  Consolider
                </button>
              </>
            ) : (
              <p>{suivis.size ? 'Rien à revoir aujourd’hui : tout est encore frais.' : 'Ce que tu découvres revient ici les jours suivants.'}</p>
            )}
          </section>

          <section>
            <h2>Par jeu</h2>
            <Lignes lignes={parJeu} />
          </section>

          <section>
            <h2>Par continent</h2>
            <Lignes lignes={parContinent} />
          </section>

          <section>
            <h2>Les plus ratés</h2>
            {rates.length > 0 ? (
              <>
                {/* Sans drapeau ni capitale : la réponse ne se lit pas juste avant l'entraînement. */}
                <ul className="rates">
                  {rates.map(({ notion: { id }, rates: fois }) => {
                    const { jeu, code } = lireCle(id)
                    return (
                      <li key={id}>
                        <Icone nom={JEUX[jeu].icone} />
                        <strong>{majuscule(elementDe(code).nom)}</strong>
                        <span>
                          {CE_QU_ON_RATE[jeu]}, {fois} erreur{fois > 1 ? 's' : ''}
                        </span>
                      </li>
                    )
                  })}
                </ul>
                <button type="button" className="bouton" onClick={() => entrainer(rates.map((r) => r.notion))}>
                  M’entraîner dessus
                </button>
              </>
            ) : (
              <p>Rien pour l’instant. Ce qui te résiste apparaîtra ici.</p>
            )}
          </section>
        </div>
      </main>
    </div>
  )
}
