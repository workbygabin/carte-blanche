/** Lit la sauvegarde restée à l'ancienne adresse et l'emporte vers la nouvelle. Rien n'est effacé ici. */
const JEU = 'https://carteblanche.workbygabin.com/'
const BASE = 'carte-blanche'

/** Les joueurs et leurs parties, ou rien. Une base absente n'est pas créée. */
const lire = () =>
  new Promise((resoudre, rejeter) => {
    const demande = indexedDB.open(BASE)
    let absente = false
    demande.onupgradeneeded = () => {
      absente = true
      demande.transaction.abort()
    }
    demande.onerror = () => (absente ? resoudre(undefined) : rejeter(demande.error))
    demande.onsuccess = () => {
      const base = demande.result
      const lecture = base.transaction(['profils', 'parties'])
      const profils = lecture.objectStore('profils').getAll()
      const parties = lecture.objectStore('parties').getAll()
      lecture.onerror = () => rejeter(lecture.error)
      lecture.oncomplete = () => {
        base.close()
        resoudre(profils.result.length ? { profils: profils.result, parties: parties.result } : undefined)
      }
    }
  })

/** Du texte, accents compris, en caractères permis dans une adresse. */
const coder = (texte) => {
  let binaire = ''
  for (const octet of new TextEncoder().encode(texte)) binaire += String.fromCharCode(octet)
  return btoa(binaire).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
}

lire().then(
  (trouve) => location.replace(`${JEU}#/transfert/${trouve ? coder(JSON.stringify({ format: BASE, v: 1, ...trouve })) : 'vide'}`),
  () => {
    document.getElementById('message').textContent = 'Ta progression n’a pas pu être lue. Recharge la page pour réessayer.'
  },
)
