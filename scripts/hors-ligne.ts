/** Écrit `sw.js` à la fin de la construction : la liste des fichiers du site, chacun avec l'empreinte de son contenu. */
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import type { Plugin } from 'vite'

/** Lus par le téléphone, les moteurs de recherche ou les curieux, mais jamais par le jeu. */
const HORS_DU_JEU = /^(sw\.js|partage\.png|site\.webmanifest|CNAME|icones\/|icone\.svg|licences\/|pages\/|cartes\/|silhouettes\/|404\.html|sitemap\.xml|\w+\.txt|[\w-]+\/index\.html|\.)/
/** Tout le reste suit, une fois le jeu ouvert. */
const IMAGES = /^(drapeaux|badges)\//

export type Listes = { essentiels: Record<string, string>; images: Record<string, string> }

/** Même calcul que dans `service.js`. */
export const empreinteDe = (contenu: Uint8Array) => createHash('sha256').update(contenu).digest('hex').slice(0, 16)

export function trier(fichiers: readonly string[], lire: (fichier: string) => Uint8Array): Listes {
  const listes: Listes = { essentiels: {}, images: {} }
  for (const fichier of [...fichiers].sort()) {
    if (HORS_DU_JEU.test(fichier)) continue
    const liste = IMAGES.test(fichier) ? listes.images : listes.essentiels
    // La page s'ouvre par l'adresse du site, sans « index.html ».
    liste[fichier === 'index.html' ? './' : fichier] = empreinteDe(lire(fichier))
  }
  return listes
}

export function horsLigne(): Plugin {
  let sortie = ''
  return {
    name: 'hors-ligne',
    apply: 'build',
    configResolved: (config) => void (sortie = resolve(config.root, config.build.outDir)),
    closeBundle: {
      order: 'post',
      handler() {
        const fichiers = readdirSync(sortie, { recursive: true, withFileTypes: true })
          .filter((f) => f.isFile())
          .map((f) => join(f.parentPath, f.name).slice(sortie.length + 1).replaceAll('\\', '/'))
        const { essentiels, images } = trier(fichiers, (f) => readFileSync(join(sortie, f)))
        const service = readFileSync(new URL('../src/hors-ligne/service.js', import.meta.url), 'utf8')
          .replace('__ESSENTIELS__', () => JSON.stringify(essentiels))
          .replace('__IMAGES__', () => JSON.stringify(images))
        writeFileSync(join(sortie, 'sw.js'), service)
      },
    },
  }
}
