import { type ReactNode, useMemo, useState } from 'react'
import { ORDRE_DES_ZONES, ZONES } from '../carte/zones.ts'
import { useSite } from '../etat.tsx'
import { avancement } from '../jeux/avancee.ts'
import { type Badge, BADGES } from '../jeux/badges.ts'
import { JEUX, notionsDe, notionsDeConquete, ORDRE_DES_JEUX } from '../jeux/jeux.ts'
import { type Palmares, xpDeLaSemaine } from '../jeux/palmares.ts'
import { type Bilan, bilan } from '../moteur/bilan.ts'
import { estUneLecon } from '../moteur/journal.ts'
import { jourDe } from '../moteur/jours.ts'
import { semaineDe } from '../moteur/serie.ts'
import type { Notion } from '../moteur/suivi.ts'
import { Avancement } from '../ui/Avancement.tsx'
import { Crans, NOMS_DES_ETATS } from '../ui/Crans.tsx'
import { Icone, type NomIcone } from '../ui/Icone.tsx'
import { enKm } from '../ui/km.ts'
import { Mascotte } from '../ui/Mascotte.tsx'
import { Repartition } from '../ui/Repartition.tsx'
import { LigneDeBadge, useBadges } from './Badges.tsx'

/** Assez pour donner un but, assez peu pour tenir à l'écran. */
const PROCHAINS_BADGES = 3

/** Ce qu'il faut pour atteindre chaque stade. */
const CONDITIONS = ['Pas encore trouvé', '1 bonne réponse', '2 jours différents', '3 jours différents'] as const

const pluriel = (n: number) => (n > 1 ? 's' : '')

/** Trois totaux, chacun avec ce qui vient de bouger. */
function Totaux({ palmares }: { palmares: Palmares }) {
  const { etat, jour } = useSite()
  const { actuelle, record, joker, joueAujourdhui } = palmares.serie
  const aujourdhui = etat.parties.filter((p) => estUneLecon(p) && jourDe(p.reponses.at(-1)!.heure) === jour).length
  const totaux: [NomIcone, string, string][] = [
    ['flamme', `${actuelle} jour${pluriel(actuelle)}`, `d’affilée, record ${record}`],
    ['trajet', enKm(palmares.xp), `+${xpDeLaSemaine(palmares, semaineDe(jour)).toLocaleString('fr-FR')} cette semaine`],
    ['valide', `${palmares.lecons.toLocaleString('fr-FR')} partie${pluriel(palmares.lecons)}`, `${aujourdhui} aujourd’hui`],
  ]
  return (
    <section className="ensemble">
      <h2 className="discret">Tes totaux</h2>
      <ul className="chiffres totaux">
        {totaux.map(([icone, valeur, quoi]) => (
          <li key={icone}>
            <Icone nom={icone} />
            <strong>{valeur}</strong>
            <span>{quoi}</span>
          </li>
        ))}
      </ul>
      {actuelle > 0 && (
        <p>
          {!joueAujourdhui && 'Une partie aujourd’hui, et ta série s’allonge. '}
          {joker ? 'Tu peux sauter un jour par semaine sans la perdre.' : 'Ton jour de pause de la semaine est pris. Le prochain arrive lundi.'}
        </p>
      )}
    </section>
  )
}

const VUES = { jeu: 'Par jeu', continent: 'Par continent' } as const
type Vue = keyof typeof VUES

/** Le détail, par jeu ou par continent : jamais les deux listes à la suite. */
function Detail({ lignes }: { lignes: Record<Vue, { nom: string; icone?: ReactNode; bilan: Bilan }[]> }) {
  const [vue, setVue] = useState<Vue>('jeu')
  return (
    <section>
      <h2>En détail</h2>
      <div className="onglets" role="group" aria-label="Détail">
        {(Object.keys(VUES) as Vue[]).map((v) => (
          <button key={v} type="button" aria-pressed={v === vue} onClick={() => setVue(v)}>
            {VUES[v]}
          </button>
        ))}
      </div>
      <ul className="lignes">
        {lignes[vue].map(({ nom, icone, bilan }) => (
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
      <a className="bouton bouton--contour" href="#/carte">
        Voir ta carte
      </a>
    </section>
  )
}

/** Les badges les plus près d'être gagnés, ou de monter d'un niveau. Toute la collection est sur sa propre page. */
function ProchainsBadges({ palmares, faits, niveaux }: ReturnType<typeof useBadges>) {
  const part = (badge: Badge) => badge.valeur(palmares, faits) / badge.paliers[niveaux.get(badge.id) ?? 0]!
  const prochains = BADGES.filter((b) => (niveaux.get(b.id) ?? 0) < b.paliers.length)
    .sort((a, b) => part(b) - part(a))
    .slice(0, PROCHAINS_BADGES)
  return (
    <section className="recompenses">
      <h2>
        Badges
        <small>
          {niveaux.size} sur {BADGES.length}
        </small>
      </h2>
      {prochains.length > 0 && <p>Les plus proches :</p>}
      <ul className="badges">
        {prochains.map((badge) => (
          <LigneDeBadge key={badge.id} badge={badge} niveau={niveaux.get(badge.id) ?? 0} valeur={badge.valeur(palmares, faits)} />
        ))}
      </ul>
      <a className="bouton bouton--contour" href="#/stats/badges">
        Toute la collection
      </a>
    </section>
  )
}

/** Une seule page pour les progrès et les badges : chaque nombre n'y est écrit qu'une fois. */
export function Stats() {
  const { suivis, jour } = useSite()
  const badges = useBadges()
  const { total, lignes } = useMemo(() => {
    const faire = (liste: readonly Notion[]) => bilan(liste, suivis, jour)
    return {
      total: faire(notionsDeConquete()),
      lignes: {
        jeu: ORDRE_DES_JEUX.map((jeu) => ({ nom: JEUX[jeu].nom, icone: <Icone nom={JEUX[jeu].icone} />, bilan: faire(notionsDe(jeu)) })),
        continent: ORDRE_DES_ZONES.filter((z) => z !== 'monde').map((z) => ({ nom: ZONES[z].nom, bilan: faire(notionsDeConquete(z)) })),
      },
    }
  }, [suivis, jour])
  const { decouvert } = avancement(total)

  return (
    <div className="ecran">
      <main className="progres">
        <header className="affiche">
          <h1>Stats</h1>
          <p className="chiffre">
            <strong>{decouvert}&nbsp;%</strong>
            du monde découvert
            <small>Drapeaux, capitales et places sur la carte</small>
          </p>
          <Mascotte humeur={decouvert ? 'contente' : 'neutre'} />
        </header>

        <div className="tableau">
          <section className="ensemble">
            <h2 className="discret">Où tu en es</h2>
            <Repartition bilan={total} />
            <ul className="etats">
              {([3, 2, 1, 0] as const).map((n) => (
                <li key={n}>
                  <Crans crans={n} />
                  <strong>{total.parCrans[n]}</strong>
                  <span>
                    {NOMS_DES_ETATS[n]}
                    <small>{CONDITIONS[n]}</small>
                  </span>
                </li>
              ))}
            </ul>
          </section>
          <Totaux palmares={badges.palmares} />
          <Detail lignes={lignes} />
          <ProchainsBadges {...badges} />
        </div>
      </main>
    </div>
  )
}
