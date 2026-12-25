import { type FormEvent, useId, useState } from 'react'
import { useCompte } from '../compte/contexte.tsx'
import { useSite } from '../etat.tsx'
import { nettoyerPseudo } from '../stockage/fichier.ts'
import { Icone } from '../ui/Icone.tsx'
import { useDemande } from '../ui/useDemande.ts'

const MOT_DE_PASSE_MIN = 8

interface Champ {
  nom: string
  type: 'text' | 'email' | 'password'
  valeur: string
  changer: (v: string) => void
  autoComplete: string
  aide?: string
  max?: number
}

function Champ({ nom, type, valeur, changer, autoComplete, aide, max }: Champ) {
  const id = useId()
  return (
    <div className="case">
      <label htmlFor={id}>{nom}</label>
      <input
        id={id}
        className="champ"
        type={type}
        value={valeur}
        onChange={(e) => changer(e.target.value)}
        autoComplete={autoComplete}
        autoCapitalize="none"
        spellCheck={false}
        maxLength={max}
        required
        aria-describedby={aide && `${id}-aide`}
      />
      {aide && <small id={`${id}-aide`}>{aide}</small>}
    </div>
  )
}

function Inscription() {
  const { compte } = useCompte()
  const { etat } = useSite()
  const [pseudo, setPseudo] = useState(etat.joueur?.pseudo ?? '')
  const [email, setEmail] = useState('')
  const [motDePasse, setMotDePasse] = useState('')
  const [age, setAge] = useState<'moins' | 'plus'>()
  const [parent, setParent] = useState(false)
  const { occupe, erreur, setErreur, lancer } = useDemande()

  const envoyer = (e: FormEvent) => {
    e.preventDefault()
    const propre = nettoyerPseudo(pseudo)
    if (!propre) return setErreur('Écris un pseudo.')
    if (motDePasse.length < MOT_DE_PASSE_MIN) return setErreur(`Il faut au moins ${MOT_DE_PASSE_MIN} caractères dans le mot de passe.`)
    if (!age) return setErreur('Dis si tu as 15 ans ou plus.')
    if (age === 'moins' && !parent) return setErreur('Avant 15 ans, il faut l’accord d’un parent.')
    void lancer(() => compte.inscrire(email.trim(), motDePasse, propre, age === 'moins'))
  }

  return (
    <form className="formulaire" onSubmit={envoyer} noValidate>
      <Champ nom="Pseudo" type="text" valeur={pseudo} changer={setPseudo} autoComplete="nickname" max={20} aide="Pas ton vrai nom : tes amis le verront." />
      <Champ nom="Adresse e-mail" type="email" valeur={email} changer={setEmail} autoComplete="email" aide="Seulement pour te connecter, ou changer de mot de passe. Tes amis ne la voient pas." />
      <Champ nom="Mot de passe" type="password" valeur={motDePasse} changer={setMotDePasse} autoComplete="new-password" aide={`Au moins ${MOT_DE_PASSE_MIN} caractères.`} />
      <fieldset>
        <legend>Ton âge</legend>
        <label>
          <input type="radio" name="age" checked={age === 'plus'} onChange={() => setAge('plus')} />
          J’ai 15 ans ou plus
        </label>
        <label>
          <input type="radio" name="age" checked={age === 'moins'} onChange={() => setAge('moins')} />
          J’ai moins de 15 ans
        </label>
        {age === 'moins' && (
          <div className="accord">
            <p>Lis cette page avec un de tes parents. Le mieux est de mettre son adresse e-mail.</p>
            <label>
              <input type="checkbox" checked={parent} onChange={(e) => setParent(e.target.checked)} />
              Mon parent est avec moi, et il est d’accord pour créer ce compte
            </label>
          </div>
        )}
      </fieldset>
      <p>
        Avec un compte, ta progression est aussi gardée en ligne. <a href="#/credits">Ce que deviennent tes données</a>
      </p>
      <button type="submit" className="bouton" disabled={occupe}>
        {occupe ? 'Un instant…' : 'Créer mon compte'}
      </button>
      <p className="aide aide--alerte" role="alert">
        {erreur}
      </p>
    </form>
  )
}

function Connexion() {
  const { compte } = useCompte()
  const { etat } = useSite()
  const [email, setEmail] = useState('')
  const [motDePasse, setMotDePasse] = useState('')
  const [garder, setGarder] = useState(true)
  const [message, setMessage] = useState<string>()
  const { occupe, erreur, setErreur, lancer } = useDemande()

  const envoyer = (e: FormEvent) => {
    e.preventDefault()
    setMessage(undefined)
    void lancer(() => compte.connecter(email.trim(), motDePasse, garder))
  }
  const oublier = () => {
    setMessage(undefined)
    if (!email.trim()) return setErreur('Écris d’abord ton adresse e-mail.')
    void lancer(async () => {
      await compte.oublier(email.trim())
      setMessage('Si un compte existe avec cette adresse, un e-mail vient de partir. Regarde aussi dans les indésirables.')
    })
  }

  return (
    <form className="formulaire" onSubmit={envoyer} noValidate>
      <Champ nom="Adresse e-mail" type="email" valeur={email} changer={setEmail} autoComplete="email" />
      <Champ nom="Mot de passe" type="password" valeur={motDePasse} changer={setMotDePasse} autoComplete="current-password" />
      {etat.parties.length > 0 && (
        <label>
          <input type="checkbox" checked={garder} onChange={(e) => setGarder(e.target.checked)} />
          Ajouter à mon compte les parties de {etat.joueur?.pseudo}, déjà jouées sur cet appareil
        </label>
      )}
      <button type="submit" className="bouton" disabled={occupe}>
        {occupe ? 'Un instant…' : 'Me connecter'}
      </button>
      <button type="button" className="lien" disabled={occupe} onClick={oublier}>
        Mot de passe oublié
      </button>
      <p className={erreur ? 'aide aide--alerte' : 'aide'} role="status">
        {erreur ?? message}
      </p>
    </form>
  )
}

/** Créer un compte ou se connecter. */
export function Entrer({ dejaUnCompte = false }: { dejaUnCompte?: boolean }) {
  const [connexion, setConnexion] = useState(dejaUnCompte)
  return (
    <>
      <div className="onglets" role="group" aria-label="Compte">
        <button type="button" aria-pressed={!connexion} onClick={() => setConnexion(false)}>
          Créer un compte
        </button>
        <button type="button" aria-pressed={connexion} onClick={() => setConnexion(true)}>
          Me connecter
        </button>
      </div>
      {connexion ? <Connexion /> : <Inscription />}
    </>
  )
}

const SYNCHRO = {
  encours: 'Ta progression s’envoie…',
  faite: 'Ta progression est à jour en ligne.',
  ratee: 'Ta progression n’est pas encore partie. Elle est gardée ici, et repartira toute seule.',
}

function Suppression() {
  const { compte } = useCompte()
  const [ouvert, setOuvert] = useState(false)
  const [motDePasse, setMotDePasse] = useState('')
  const { occupe, erreur, lancer } = useDemande()
  if (!ouvert)
    return (
      <button type="button" className="lien" onClick={() => setOuvert(true)}>
        Supprimer mon compte
      </button>
    )
  return (
    <form
      className="formulaire copie"
      onSubmit={(e) => {
        e.preventDefault()
        void lancer(() => compte.supprimer(motDePasse))
      }}
    >
      <p>Ton compte, ta progression en ligne et tes amis seront effacés pour toujours. Les parties de cet appareil y restent.</p>
      <Champ nom="Ton mot de passe" type="password" valeur={motDePasse} changer={setMotDePasse} autoComplete="current-password" />
      <div className="boutons">
        <button type="submit" className="bouton" disabled={occupe || !motDePasse}>
          {occupe ? 'Un instant…' : 'Supprimer pour toujours'}
        </button>
        <button type="button" className="lien" onClick={() => setOuvert(false)}>
          Annuler
        </button>
      </div>
      <p className="aide aide--alerte" role="alert">
        {erreur}
      </p>
    </form>
  )
}

export function Compte({ connexion = false }: { connexion?: boolean }) {
  const { compte, etat } = useCompte()
  const { joueur } = useSite().etat
  const { occupe, erreur, lancer } = useDemande()
  const connecte = etat.statut === 'connecte' || etat.statut === 'ouverture'
  return (
    <div className="ecran">
      <main className="page compte">
        <a className="bouton-rond" href="#/" aria-label="Accueil">
          <Icone nom="retour" />
        </a>
        <h1>{connecte ? joueur?.pseudo : 'Ton compte'}</h1>
        {connecte ? (
          <>
            {etat.email && <p>Connecté avec {etat.email}</p>}
            <p role="status">{SYNCHRO[etat.synchro ?? 'encours']}</p>
            <div className="boutons">
              <a className="bouton" href="#/amis">
                Mes amis
              </a>
              <button type="button" className="bouton bouton--contour" disabled={occupe} onClick={() => void lancer(() => compte.deconnecter())}>
                Me déconnecter
              </button>
            </div>
            <p className="aide aide--alerte" role="alert">
              {erreur}
            </p>
            <section>
              <Suppression />
            </section>
          </>
        ) : (
          <>
            <p>
              {etat.statut === 'perdu'
                ? 'Tu as été déconnecté. Redonne ton mot de passe pour retrouver ton compte.'
                : 'Retrouve ta progression sur tous tes appareils, et suis celle de tes amis. Le jeu reste complet sans compte.'}
            </p>
            <Entrer dejaUnCompte={connexion || etat.statut === 'perdu'} />
          </>
        )}
      </main>
    </div>
  )
}
