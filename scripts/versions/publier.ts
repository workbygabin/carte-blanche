/**
 * Crée la fiche publique d'une version dans les « Releases » de GitHub, avec les textes de donnees/versions.ts.
 *
 * `npm run version:publier` pour la dernière, ou `npm run version:publier -- 1 <commit>` pour une version plus ancienne.
 */
import { execFileSync } from 'node:child_process'
import { VERSIONS } from '../../donnees/versions.ts'
import { SITE } from '../../src/config/site.ts'
import { ponctuer } from '../../src/ui/francais/ponctuer.ts'

const [numero = VERSIONS[0].numero, commit = 'main'] = process.argv.slice(2)
const version = VERSIONS.find((v) => v.numero === numero)
if (!version) throw new Error(`La version ${numero} n'est pas dans donnees/versions.ts`)

const notes = `${version.changements.map((c) => `- ${c}`).join('\n')}\n\n**[Jouer à ${SITE.nom}](${SITE.adresse})**`
execFileSync('gh', ['release', 'create', `v${numero}`, '--target', commit, '--title', ponctuer(`V${numero} : ${version.titre}`), '--notes', ponctuer(notes)], { stdio: 'inherit' })
