/**
 * Garde le jeu sur l'appareil, pour jouer sans Internet. `vite.config.ts` remplit les listes et écrit `sw.js`.
 *
 * Chaque fichier est rangé avec l'empreinte de son contenu : une nouvelle version ne télécharge que ce qui a changé,
 * et l'ancienne reste entière tant qu'une page ouverte s'en sert.
 */
/** @type {Record<string, string>} Sans eux, le jeu ne démarre pas : adresse, puis empreinte. */
const ESSENTIELS = __ESSENTIELS__
/** @type {Record<string, string>} Les images, téléchargées ensuite. */
const IMAGES = __IMAGES__
const TOUS = { ...ESSENTIELS, ...IMAGES }

// Les autres sites du même domaine partagent peut-être ce rangement : le nom est le nôtre.
const CACHE = 'carte-blanche'
const PAGE = './'
/** Au-delà, un réseau trop lent laisse la place à la copie de l'appareil. */
const ATTENTE_DE_LA_PAGE = 3000
const A_LA_FOIS = 6

const adresseDe = (fichier) => new URL(fichier, self.registration.scope).href
const cleDe = (fichier) => `${adresseDe(fichier)}?empreinte=${TOUS[fichier]}`

async function empreinteDe(octets) {
  const hache = await crypto.subtle.digest('SHA-256', octets)
  return [...new Uint8Array(hache)].slice(0, 8).map((n) => n.toString(16).padStart(2, '0')).join('')
}

/** Un fichier d'une autre version, ou la page d'accueil d'un Wi-Fi public, n'entre jamais dans le rangement. */
async function garder(cache, fichier) {
  const reponse = await fetch(adresseDe(fichier), { cache: 'no-cache' })
  if (!reponse.ok) throw new Error(`${fichier} : ${reponse.status}`)
  if ((await empreinteDe(await reponse.clone().arrayBuffer())) !== TOUS[fichier]) throw new Error(`${fichier} : autre version`)
  await cache.put(cleDe(fichier), reponse)
}

async function manquants(cache, fichiers) {
  const gardes = new Set((await cache.keys()).map((r) => r.url))
  return Object.keys(fichiers).filter((f) => !gardes.has(cleDe(f)))
}

/** Télécharge ce qui manque. `surAvance` : combien de fichiers restent. */
async function completer(fichiers, surAvance = () => {}) {
  const cache = await caches.open(CACHE)
  const file = await manquants(cache, fichiers)
  let reste = file.length
  let echec
  surAvance(reste)
  const suivre = async () => {
    for (let f = file.shift(); f !== undefined && !echec; f = file.shift()) {
      try {
        await garder(cache, f)
        surAvance(--reste)
      } catch (e) {
        echec = e
      }
    }
  }
  await Promise.all(Array.from({ length: A_LA_FOIS }, suivre))
  if (echec) throw echec
}

self.addEventListener('install', (e) => e.waitUntil(completer(ESSENTIELS)))

self.addEventListener('activate', (e) =>
  e.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE)
      const utiles = new Set(Object.keys(TOUS).map(cleDe))
      await Promise.all((await cache.keys()).filter((r) => !utiles.has(r.url)).map((r) => cache.delete(r)))
      await self.clients.claim()
    })(),
  ),
)

/** La page demande les images, et reçoit l'avancée : { reste, total }, avec `echec` si le réseau a manqué. */
let enCours
self.addEventListener('message', (e) => {
  const port = e.ports[0]
  if (e.data !== 'images' || !port) return
  const total = Object.keys(TOUS).length
  let dernier = total
  const dire = (reste) => port.postMessage({ reste: (dernier = reste), total })
  // Deux onglets ne téléchargent pas deux fois.
  const suite = (enCours ?? Promise.resolve()).catch(() => {}).then(() => completer(TOUS, dire))
  enCours = suite
  e.waitUntil(suite.catch(() => port.postMessage({ reste: dernier, total, echec: true })))
})

/** La page vient du réseau, pour avoir la dernière version ; sans réseau, de l'appareil. */
async function servirLaPage(requete) {
  const reseau = fetch(requete.url, { cache: 'no-cache' }).then((r) => {
    if (!r.ok) throw new Error(`Page : ${r.status}`)
    return r
  })
  reseau.catch(() => {})
  const cache = await caches.open(CACHE)
  const copie = await cache.match(cleDe(PAGE))
  if (!copie) return reseau
  const patience = new Promise((resolve) => setTimeout(() => resolve(copie), ATTENTE_DE_LA_PAGE))
  return Promise.race([reseau, patience]).catch(() => copie)
}

async function servirLeFichier(requete, fichier) {
  const cache = await caches.open(CACHE)
  const garde = await cache.match(cleDe(fichier))
  return garde ?? fetch(requete)
}

self.addEventListener('fetch', (e) => {
  const { request: requete } = e
  if (requete.method !== 'GET') return
  const [adresse] = requete.url.split(/[?#]/)
  const { scope } = self.registration
  if (!adresse.startsWith(scope)) return
  const fichier = adresse.slice(scope.length)
  if (requete.mode === 'navigate') {
    if (fichier === '' || fichier === 'index.html') e.respondWith(servirLaPage(requete))
  } else if (Object.hasOwn(TOUS, fichier)) e.respondWith(servirLeFichier(requete, fichier))
})
