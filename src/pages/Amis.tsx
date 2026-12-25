import { useEffect, useState } from 'react'
import { CONTINENTS } from '../../donnees/perimetre.ts'
import { aller } from '../adresse.ts'
import type { Ami } from '../compte/compte.ts'
import { classer, xpDUnAmi } from '../compte/classement.ts'
import { useCompte } from '../compte/contexte.tsx'
import type { Invitation } from '../compte/nuage.ts'
import type { Resume } from '../compte/resume.ts'
import { SITE } from '../config/site.ts'
import { usePalmares, useSite } from '../etat.tsx'
import { BADGES, lireNiveaux } from '../jeux/badges.ts'
import { defiDuJour, QUESTIONS_DU_DEFI } from '../jeux/defi.ts'
import { XP_MAX_PAR_JOUR, xpDeLaSemaine } from '../jeux/palmares.ts'
import { semaineDe } from '../moteur/serie.ts'
import { Avancement, detailEnPays } from '../ui/Avancement.tsx'
import { Icone } from '../ui/Icone.tsx'
import { Medaille, niveauDit } from '../ui/Medaille.tsx'
import { useDemande } from '../ui/useDemande.ts'
import { Entrer } from './Compte.tsx'

/** Pays découverts, puis une barre par continent, avec les mêmes couleurs que la page Progrès. */
function Avancee({ resume, decouverts }: { resume: Resume; decouverts: number }) {
  const suite = detailEnPays({ presque: resume.presque ?? 0, connu: resume.connus })
  return (
    <>
      <p>
        <strong>{decouverts}</strong> pays découvert{decouverts > 1 ? 's' : ''} sur 195{suite && `, ${suite}`}
      </p>
      <ul className="lignes">
        {CONTINENTS.map(({ id, nom }) => {
          const connu = resume.continents[id]
          const presque = resume.continentsPresque?.[id] ?? 0
          const decouvert = resume.continentsDecouverts?.[id] ?? 0
          const etapes = [connu, presque, Math.max(0, decouvert - presque - connu), 100 - decouvert]
          return (
            <li key={id}>
              <span className="nom">{nom}</span>
              <span className="repartition" aria-hidden="true">
                {etapes.map((part, i) => part > 0 && <span key={i} className={`etat-${3 - i}`} style={{ flexGrow: part / 100 }} />)}
              </span>
              <Avancement parts={{ decouvert, presque, connu }} />
            </li>
          )
        })}
      </ul>
    </>
  )
}

const MOI = 'moi'

/** L'XP de la semaine. Celle du joueur se lit sur l'appareil : elle est toujours à jour. */
function Classement({ amis }: { amis: readonly Ami[] }) {
  const { etat, jour } = useSite()
  const palmares = usePalmares()
  const semaine = semaineDe(jour)
  const places = classer([
    { uid: MOI, pseudo: etat.joueur?.pseudo ?? 'Toi', xp: xpDeLaSemaine(palmares, semaine) },
    ...amis.map(({ uid, resume }) => ({ uid, pseudo: resume?.pseudo ?? 'Ton ami', xp: xpDUnAmi(resume, semaine) })),
  ])
  return (
    <section className="classement">
      <h2>Classement de la semaine</h2>
      <ol>
        {places.map(({ uid, pseudo, xp, rang }) => (
          <li key={uid} aria-current={uid === MOI || undefined}>
            <span className={`rang${rang === 1 && xp > 0 ? ' rang--1' : ''}`}>{rang}</span>
            <span className="nom">
              {pseudo}
              {uid === MOI && ' (toi)'}
            </span>
            <strong>{xp}&nbsp;XP</strong>
          </li>
        ))}
      </ol>
      <p>Il repart de zéro chaque lundi, et compte {XP_MAX_PAR_JOUR}&nbsp;XP par jour au plus.</p>
    </section>
  )
}

/** Série, défi du jour et badges d'un ami. Rien si son site date d'avant la V3. */
function Elan({ resume }: { resume: Resume }) {
  const { etat, jour } = useSite()
  if (resume.badges === undefined) return null
  const serie = (resume.serieJusqua ?? 0) >= jour ? (resume.serie ?? 0) : 0
  const defiFait = resume.defiJour === jour && resume.defi !== undefined
  // Son score ne se voit qu'après avoir fait le sien.
  const lesDeux = defiFait && defiDuJour(etat.parties, jour)?.close
  const niveaux = lireNiveaux(resume.badges)
  const badges = BADGES.filter((b) => niveaux.has(b.id))
  return (
    <>
      {serie > 1 && <p>{serie} jours d’affilée</p>}
      {defiFait && <p>{lesDeux ? `Défi du jour : ${resume.defi} sur ${QUESTIONS_DU_DEFI}` : 'Défi du jour fait. Fais le tien pour voir son score.'}</p>}
      {badges.length > 0 && (
        <details>
          <summary>
            {badges.length} badge{badges.length > 1 ? 's' : ''}
          </summary>
          <ul className="badges">
            {badges.map((badge) => (
              <li key={badge.id}>
                <Medaille badge={badge} niveau={niveaux.get(badge.id)!} />
                <div>
                  <h3>{badge.nom}</h3>
                  <p>{badge.but(badge.paliers[niveaux.get(badge.id)! - 1]!)}</p>
                  {niveauDit(badge, niveaux.get(badge.id)!) && <p className="avancee">{niveauDit(badge, niveaux.get(badge.id)!)}</p>}
                </div>
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  )
}

function Fiche({ ami: { uid, resume } }: { ami: Ami }) {
  const { compte } = useCompte()
  const { jour } = useSite()
  const [confirmer, setConfirmer] = useState(false)
  const { occupe, erreur, lancer } = useDemande()
  // Le résumé date de sa dernière partie : hier, il n'a encore rien fait aujourd'hui.
  const parties = resume?.jour === jour ? resume.parties : 0
  const nom = resume?.pseudo ?? 'Ton ami'
  return (
    <li className="ami">
      <h2>{nom}</h2>
      {resume ? (
        <>
          <p className={parties ? 'actif' : undefined}>{parties ? `${parties} partie${parties > 1 ? 's' : ''} aujourd’hui` : 'Pas encore joué aujourd’hui'}</p>
          <Elan resume={resume} />
          {resume.decouverts === undefined ? (
            <p>Le détail de sa progression arrivera à sa prochaine visite.</p>
          ) : (
            <Avancee resume={resume} decouverts={resume.decouverts} />
          )}
        </>
      ) : (
        <p>Sa progression n’est pas encore arrivée.</p>
      )}
      {confirmer ? (
        <div className="boutons">
          <button type="button" className="bouton" disabled={occupe} onClick={() => void lancer(() => compte.retirer(uid))}>
            Oui, retirer {nom}
          </button>
          <button type="button" className="lien" onClick={() => setConfirmer(false)}>
            Annuler
          </button>
        </div>
      ) : (
        <button type="button" className="lien" onClick={() => setConfirmer(true)} aria-label={`Retirer ${nom} de mes amis`}>
          Retirer
        </button>
      )}
      {erreur && <p className="aide aide--alerte" role="alert">{erreur}</p>}
    </li>
  )
}

function Inviter() {
  const { compte } = useCompte()
  const [adresse, setAdresse] = useState<string>()
  const [copie, setCopie] = useState(false)
  const { occupe, erreur, lancer } = useDemande()

  const partager = async (url: string) => {
    if (matchMedia('(pointer: coarse)').matches && navigator.share) {
      try {
        return await navigator.share({ title: SITE.nom, text: `Rejoins-moi sur ${SITE.nom} !`, url })
      } catch (e) {
        if ((e as Error).name === 'AbortError') return
      }
    }
    await navigator.clipboard?.writeText(url).then(() => setCopie(true), () => {})
  }

  return (
    <section>
      <h2>Ajouter un ami</h2>
      <p>Envoie-lui un lien. Vous serez amis dès qu’il l’aura accepté. Le lien marche une semaine : ne l’envoie qu’à des gens que tu connais.</p>
      <div className="boutons">
        {adresse ? (
          <button type="button" className="bouton" onClick={() => void partager(adresse)}>
            {copie ? 'Lien copié' : 'Envoyer le lien'}
          </button>
        ) : (
          <button type="button" className="bouton" disabled={occupe} onClick={() => void lancer(async () => setAdresse(`${SITE.adresse}#/ami/${await compte.inviter()}`))}>
            {occupe ? 'Un instant…' : 'Préparer un lien'}
          </button>
        )}
      </div>
      {adresse && <input className="champ adresse" readOnly value={adresse} aria-label="Lien d’invitation" onFocus={(e) => e.target.select()} />}
      <p className="aide aide--alerte" role="alert">
        {erreur}
      </p>
    </section>
  )
}

export function Amis() {
  const { compte, etat } = useCompte()
  const { erreur, lancer } = useDemande()
  const connecte = etat.statut === 'connecte'
  useEffect(() => {
    if (connecte) void lancer(() => compte.chargerAmis())
  }, [connecte, compte])

  return (
    <div className="ecran">
      <main className="page amis">
        <a className="bouton-rond" href="#/" aria-label="Accueil">
          <Icone nom="retour" />
        </a>
        <h1>Amis</h1>
        {connecte ? (
          <>
            {etat.amis?.length === 0 && <p>Tu n’as pas encore d’amis ici.</p>}
            {!etat.amis && !erreur && <p role="status">Un instant…</p>}
            <p className="aide aide--alerte" role="alert">
              {erreur}
            </p>
            {!!etat.amis?.length && <Classement amis={etat.amis} />}
            <ul className="fiches">{etat.amis?.map((ami) => <Fiche key={ami.uid} ami={ami} />)}</ul>
            <Inviter />
          </>
        ) : etat.statut === 'ouverture' ? (
          <p role="status">{etat.synchro === 'ratee' ? 'Pas de connexion à Internet. Tes amis reviendront avec elle.' : 'Un instant…'}</p>
        ) : (
          <>
            <p>Avec un compte, tu te mesures à tes amis dans un classement qui repart de zéro chaque lundi. Vous voyez vos parties du jour, votre série, vos badges, votre score au défi du jour et ce que vous connaissez du monde. Rien d’autre.</p>
            <Entrer dejaUnCompte={etat.statut === 'perdu'} />
          </>
        )}
      </main>
    </div>
  )
}

/** Ce qu'ouvre un lien d'invitation. */
export function Invitation({ code }: { code: string }) {
  const { compte, etat } = useCompte()
  const [invitation, setInvitation] = useState<(Invitation & { soi: boolean }) | 'perimee'>()
  const { occupe, erreur, lancer } = useDemande()
  const connecte = etat.statut === 'connecte'
  useEffect(() => {
    if (connecte) void lancer(async () => setInvitation((await compte.lireInvitation(code)) ?? 'perimee'))
  }, [connecte, code, compte])

  const accepter = (de: string) =>
    lancer(async () => {
      await compte.accepter(code, de)
      aller('amis', { remplacer: true })
    })

  return (
    <div className="ecran">
      <main className="page amis">
        <a className="bouton-rond" href="#/" aria-label="Accueil">
          <Icone nom="retour" />
        </a>
        <h1>Une invitation</h1>
        {!connecte && etat.statut !== 'ouverture' ? (
          <>
            <p>Quelqu’un t’invite à suivre vos progrès sur {SITE.nom}, un jeu pour apprendre les pays du monde. Il te faut un compte pour accepter.</p>
            <Entrer dejaUnCompte={etat.statut === 'perdu'} />
          </>
        ) : invitation === 'perimee' ? (
          <p>Ce lien ne marche plus. Demande-lui de t’en envoyer un nouveau.</p>
        ) : invitation?.soi ? (
          <p>C’est ton propre lien : envoie-le à un ami.</p>
        ) : invitation ? (
          <>
            <p>
              <strong>{invitation.pseudo}</strong> veut t’ajouter. Vous verrez chacun le pseudo de l’autre, ses parties du jour, son XP de la semaine, sa série, ses badges, son score au défi du jour et sa progression. Accepte seulement si tu sais qui c’est.
            </p>
            <div className="boutons">
              <button type="button" className="bouton" disabled={occupe} onClick={() => void accepter(invitation.de)}>
                Accepter
              </button>
              <a className="bouton bouton--contour" href="#/">
                Non merci
              </a>
            </div>
          </>
        ) : (
          !erreur && <p role="status">Un instant…</p>
        )}
        <p className="aide aide--alerte" role="alert">
          {erreur}
        </p>
      </main>
    </div>
  )
}
