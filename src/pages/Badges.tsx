import { useMemo } from 'react'
import { usePalmares, useSite } from '../etat.tsx'
import { type Badge, BADGES, FAMILLES, type Famille, type Faits, niveauxDe } from '../jeux/badges.ts'
import { type Palmares, XP_DU_DEFI, XP_PAR_ERREUR, XP_PAR_PROGRES } from '../jeux/palmares.ts'
import { lireFaits } from '../stockage/faits.ts'
import { Icone } from '../ui/Icone.tsx'
import { enKm } from '../ui/km.ts'
import { Echelle, Medaille, niveauDit } from '../ui/Medaille.tsx'

/** À l'équateur. */
const TOUR_DE_LA_TERRE = 40_075

const jours = (n: number) => `${n} jour${n > 1 ? 's' : ''}`

function Ligne({ badge, niveau, valeur }: { badge: Badge; niveau: number; valeur: number }) {
  const { nom, paliers, but } = badge
  const suivant = paliers[niveau]
  const detail = niveauDit(badge, niveau)
  return (
    <li>
      <Medaille badge={badge} niveau={niveau} />
      <div>
        <h3>{nom}</h3>
        <p>{but(suivant ?? paliers.at(-1)!)}</p>
        <p className="avancee">
          {suivant === undefined ? (
            <strong>Gagné</strong>
          ) : (
            <>
              <progress max={suivant} value={Math.min(valeur, suivant)} aria-label={`${nom}, prochain palier`} />
              {valeur.toLocaleString('fr-FR')} sur {suivant.toLocaleString('fr-FR')}
            </>
          )}
        </p>
        {detail && (
          <p className="avancee">
            <Echelle badge={badge} niveau={niveau} />
            {detail}
          </p>
        )}
      </div>
    </li>
  )
}

function Serie({ serie: { actuelle, record, joker, joueAujourdhui } }: Pick<Palmares, 'serie'>) {
  return (
    <section>
      <h2>Ta série</h2>
      <p>
        {actuelle ? `Tu as joué ${jours(actuelle)} d’affilée.` : 'Joue aujourd’hui pour commencer une série.'}
        {actuelle > 0 && !joueAujourdhui && ' Une partie aujourd’hui, et elle s’allonge.'}
        {record > actuelle && ` Ton record : ${jours(record)}.`}
      </p>
      <p>{joker ? 'Tu peux sauter un jour par semaine sans la perdre.' : 'Ton jour de pause de la semaine est pris. Le prochain arrive lundi.'}</p>
    </section>
  )
}

function Famille({ famille, palmares, faits, niveaux }: { famille: Famille; palmares: Palmares; faits: Faits; niveaux: ReadonlyMap<string, number> }) {
  const badges = BADGES.filter((b) => b.famille === famille)
  return (
    <details className="famille">
      <summary>
        <h2>{FAMILLES[famille]}</h2>
        <small>
          {badges.filter((b) => niveaux.has(b.id)).length} sur {badges.length}
        </small>
        <Icone nom="retour" />
      </summary>
      <ul className="badges">
        {badges.map((badge) => (
          <Ligne key={badge.id} badge={badge} niveau={niveaux.get(badge.id) ?? 0} valeur={badge.valeur(palmares, faits)} />
        ))}
      </ul>
    </details>
  )
}

export function Badges() {
  const { stockage, etat } = useSite()
  const palmares = usePalmares()
  const faits = lireFaits(stockage, etat.joueur?.id)
  const niveaux = useMemo(() => niveauxDe(palmares, faits), [palmares, JSON.stringify(faits)])
  return (
    <div className="ecran">
      <main className="page recompenses">
        <a className="bouton-rond" href="#/" aria-label="Accueil">
          <Icone nom="retour" />
        </a>
        <h1>Tes badges</h1>
        <ul className="elan">
          <li>
            <Icone nom="flamme" />
            <strong>{palmares.serie.actuelle}</strong> jour{palmares.serie.actuelle > 1 ? 's' : ''}
          </li>
          <li>
            <Icone nom="trajet" />
            <strong>{palmares.xp.toLocaleString('fr-FR')}</strong> km
          </li>
          <li>
            <Icone nom="medaille" />
            <strong>{niveaux.size}</strong> badge{niveaux.size > 1 ? 's' : ''}
          </li>
        </ul>
        <Serie serie={palmares.serie} />
        <section>
          <h2>Parcourir des kilomètres</h2>
          <p>Ce que tu apprends te fait avancer sur la route. Le tour de la Terre fait {enKm(TOUR_DE_LA_TERRE)}.</p>
          <ul className="gains">
            <li>
              <strong>+{enKm(XP_PAR_PROGRES)}</strong> Un drapeau, une capitale, une place ou une silhouette monte d’une étape : En cours, Presque, puis Connu.
            </li>
            <li>
              <strong>+{enKm(XP_PAR_PROGRES)}</strong> Ce que tu connais revient pour une révision, et tu le sais toujours.
            </li>
            <li className="perte">
              <strong>−{enKm(XP_PAR_ERREUR)}</strong> Tu te trompes. Une partie ne descend jamais sous zéro.
            </li>
            <li>
              <strong>+{enKm(XP_DU_DEFI)}</strong> Tu finis le défi du jour, quel que soit ton score.
            </li>
          </ul>
          <p>Refaire tout de suite ce que tu viens de réussir ne rapporte rien.</p>
        </section>
        <h2>Ta collection</h2>
        {(Object.keys(FAMILLES) as Famille[]).map((famille) => (
          <Famille key={famille} famille={famille} palmares={palmares} faits={faits} niveaux={niveaux} />
        ))}
      </main>
    </div>
  )
}
