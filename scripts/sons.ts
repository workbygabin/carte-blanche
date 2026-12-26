/** Transforme des sons WAV en MP3 pour le jeu : `npm run sons -- ../sons`. Il faut l'outil `ffmpeg`. */
import { execFileSync } from 'node:child_process'
import { readdirSync, statSync } from 'node:fs'
import { join, parse } from 'node:path'
import { SONS } from '../src/ui/noms-des-sons.ts'

const [dossier] = process.argv.slice(2)
if (!dossier) throw new Error('Donne le dossier des sons : npm run sons -- ../sons')

const recus = readdirSync(dossier).filter((f) => /\.(wav|aiff?)$/i.test(f))
for (const fichier of recus) {
  const nom = parse(fichier).name
  if (!(SONS as readonly string[]).includes(nom)) {
    console.log(`✗ ${fichier} : ce nom n’est pas dans la liste`)
    continue
  }
  const sortie = join('src/sons', `${nom}.mp3`)
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', join(dossier, fichier), '-map_metadata', '-1', '-ac', '1', '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '128k', sortie])
  console.log(`✓ ${nom} : ${Math.ceil(statSync(sortie).size / 1024)} Ko`)
}
const presents = new Set(readdirSync('src/sons').map((f) => parse(f).name))
const absents = SONS.filter((s) => !presents.has(s))
console.log(absents.length ? `Encore muets : ${absents.join(', ')}` : 'Tous les sons sont là.')
