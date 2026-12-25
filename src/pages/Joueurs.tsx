import { type ChangeEvent, useEffect, useRef, useState } from 'react'
import { aller } from '../adresse.ts'
import { useCompte } from '../compte/contexte.tsx'
import { SITE } from '../config/site.ts'
import { useSite } from '../etat.tsx'
import type { Import } from '../stockage/stockage.ts'
import { lireTransfert } from '../stockage/transfert.ts'
import { Icone } from '../ui/Icone.tsx'
import { choisirTheme, type Theme, themeChoisi, THEMES } from '../ui/theme.ts'

const parties = (n: number) => `${n} partie${n > 1 ? 's' : ''}`

/** Propose le fichier : menu de partage sur téléphone, téléchargement ailleurs. */
async function donner(texte: string) {
  const jour = new Date().toLocaleDateString('sv-SE', { timeZone: SITE.fuseau })
  const fichier = new File([texte], `${SITE.cleDeStockage}-${jour}.json`, { type: 'application/json' })
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [fichier] })) {
    try {
      return await navigator.share({ files: [fichier] })
    } catch (e) {
      // Le joueur a refermé le menu : rien à faire. Toute autre raison mène au téléchargement.
      if ((e as Error).name === 'AbortError') return
    }
  }
  const lien = document.createElement('a')
  lien.href = URL.createObjectURL(fichier)
  lien.download = fichier.name
  lien.click()
  setTimeout(() => URL.revokeObjectURL(lien.href), 60_000)
}

function Sauvegarde({ transfert }: { transfert?: string | undefined }) {
  const { stockage, etat } = useSite()
  const [copie, setCopie] = useState<{ texte: string; contenu: Import }>()
  const [message, setMessage] = useState<{ texte: string; erreur?: boolean }>()
  const champ = useRef<HTMLInputElement>(null)
  const apercu = useRef<HTMLDivElement>(null)

  // Sur téléphone, le bouton « Ajouter » arrive sous le bas de l'écran.
  useEffect(() => {
    apercu.current?.scrollIntoView({ block: 'nearest' })
  }, [copie])

  // Montré comme un fichier, jamais ajouté d'office : n'importe qui peut fabriquer un lien.
  useEffect(() => {
    if (transfert === undefined) return
    setCopie(undefined)
    setMessage(undefined)
    try {
      const texte = lireTransfert(transfert)
      setCopie({ texte, contenu: stockage.apercu(texte) })
    } catch (e) {
      setMessage({ texte: (e as Error).message, erreur: true })
    }
  }, [transfert, stockage])

  const lire = async (e: ChangeEvent<HTMLInputElement>) => {
    const fichier = e.target.files?.[0]
    // Vidé tout de suite : choisir deux fois le même fichier doit marcher.
    e.target.value = ''
    if (!fichier) return
    setCopie(undefined)
    setMessage(undefined)
    try {
      const texte = await fichier.text()
      setCopie({ texte, contenu: stockage.apercu(texte) })
    } catch (e) {
      setMessage({ texte: (e as Error).message, erreur: true })
    }
  }
  const ajouter = () => {
    if (!copie) return
    const { joueurs } = stockage.importer(copie.texte)
    if (transfert !== undefined) aller('joueurs', { remplacer: true })
    const total = joueurs.reduce((n, j) => n + j.parties, 0)
    setCopie(undefined)
    setMessage({ texte: total ? `C’est fait : ${parties(total)} en plus.` : joueurs.some((j) => j.nouveau) ? 'C’est fait.' : 'C’est fait : tout était déjà là.' })
  }

  return (
    <section>
      <h2>Sauvegarde</h2>
      <p>
        Une copie est un fichier à garder, pour ne rien perdre ou pour retrouver ta progression ailleurs, même sans compte. L’ouvrir n’écrase rien.
      </p>
      <div className="boutons">
        <button type="button" className="bouton bouton--contour" disabled={!etat.profils.length} onClick={() => void donner(stockage.exporter())}>
          Garder une copie
        </button>
        <button type="button" className="bouton bouton--contour" onClick={() => champ.current?.click()}>
          Ouvrir une copie
        </button>
        <input ref={champ} type="file" accept=".json,application/json" className="discret" tabIndex={-1} aria-label="Fichier de sauvegarde" onChange={lire} />
      </div>
      {copie && (
        <div ref={apercu} className="copie">
          <p>Cette copie contient :</p>
          <ul>
            {copie.contenu.joueurs.map(({ pseudo, parties: n, nouveau }) => (
              <li key={pseudo}>
                <strong>{pseudo}</strong> {n ? `${parties(n)} à ajouter` : nouveau ? 'à ajouter' : 'rien de nouveau'}
              </li>
            ))}
          </ul>
          {copie.contenu.ignorees > 0 && <p>{parties(copie.contenu.ignorees)} illisible{copie.contenu.ignorees > 1 ? 's' : ''}, laissée{copie.contenu.ignorees > 1 ? 's' : ''} de côté.</p>}
          <div className="boutons">
            <button type="button" className="bouton" onClick={ajouter}>
              Ajouter
            </button>
            <button type="button" className="lien" onClick={() => setCopie(undefined)}>
              Annuler
            </button>
          </div>
        </div>
      )}
      <p className={message?.erreur ? 'aide aide--alerte' : 'aide'} role="status">
        {message?.texte}
      </p>
    </section>
  )
}

/** Clair, sombre, ou comme le téléphone. */
function Apparence() {
  const [theme, setTheme] = useState(themeChoisi)
  return (
    <section>
      <h2>Apparence</h2>
      <div className="onglets" role="group" aria-label="Apparence">
        {(Object.keys(THEMES) as Theme[]).map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={t === theme}
            onClick={() => {
              choisirTheme(t)
              setTheme(t)
            }}
          >
            {THEMES[t]}
          </button>
        ))}
      </div>
      <p className="aide">{theme === 'auto' ? 'Clair ou sombre, comme ton appareil.' : 'Sur cet appareil seulement.'}</p>
    </section>
  )
}

/** Qui joue, et où est gardée sa progression. `transfert` : celle rapportée de l'ancienne adresse. */
export function Joueurs({ transfert }: { transfert?: string }) {
  const { stockage, etat } = useSite()
  const { profils, joueur } = etat
  const { statut } = useCompte().etat
  const connecte = statut === 'connecte' || statut === 'ouverture'
  return (
    <div className="ecran">
      <main className="page joueurs">
        {(joueur || !profils.length) && (
          <a className="bouton-rond" href="#/" aria-label="Accueil">
            <Icone nom="retour" />
          </a>
        )}
        <h1>{!profils.length ? 'Ta sauvegarde' : joueur && profils.length === 1 ? joueur.pseudo : 'Qui joue ?'}</h1>
        {(profils.length > 1 || (profils.length > 0 && !joueur)) && (
          <ul className="liste">
            {profils.map(({ id, pseudo }) => (
              <li key={id}>
                <button
                  type="button"
                  aria-current={id === joueur?.id ? true : undefined}
                  onClick={() => {
                    stockage.choisirJoueur(id)
                    aller('')
                  }}
                >
                  <Icone nom="profil" />
                  {pseudo}
                  {id === joueur?.id && (
                    <span>
                      <Icone nom="valide" />
                      Joue en ce moment
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}
        {joueur && (
          <section>
            <h2>Compte</h2>
            <p>{connecte ? 'Ta progression te suit sur tous tes appareils.' : 'Avec un compte, ta progression te suit sur tous tes appareils, et tu peux ajouter des amis.'}</p>
            <div className="boutons">
              <a className="bouton bouton--contour" href="#/compte">
                {connecte ? 'Voir mon compte' : 'Créer un compte ou me connecter'}
              </a>
            </div>
          </section>
        )}
        {joueur && <Apparence />}
        <Sauvegarde transfert={transfert} />
      </main>
    </div>
  )
}
