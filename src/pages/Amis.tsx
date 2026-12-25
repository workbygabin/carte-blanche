import { useEffect, useState } from 'react'
import { CONTINENTS } from '../../donnees/perimetre.ts'
import { aller } from '../adresse.ts'
import type { Ami } from '../compte/compte.ts'
import { useCompte } from '../compte/contexte.tsx'
import type { Invitation } from '../compte/nuage.ts'
import type { Resume } from '../compte/resume.ts'
import { SITE } from '../config/site.ts'
import { useSite } from '../etat.tsx'
import { Avancement, detailEnPays } from '../ui/Avancement.tsx'
import { Icone } from '../ui/Icone.tsx'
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
            <ul className="fiches">{etat.amis?.map((ami) => <Fiche key={ami.uid} ami={ami} />)}</ul>
            <Inviter />
          </>
        ) : etat.statut === 'ouverture' ? (
          <p role="status">{etat.synchro === 'ratee' ? 'Pas de connexion à Internet. Tes amis reviendront avec elle.' : 'Un instant…'}</p>
        ) : (
          <>
            <p>Avec un compte, tu vois combien de parties tes amis ont faites aujourd’hui et ce qu’ils connaissent du monde. Eux voient la même chose de toi, et rien d’autre.</p>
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
              <strong>{invitation.pseudo}</strong> veut t’ajouter. Vous verrez chacun le pseudo de l’autre, ses parties du jour et sa progression. Accepte seulement si tu sais qui c’est.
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
