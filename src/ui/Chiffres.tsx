import type { ReactNode } from 'react'
import { TOUS_LES_PAYS } from '../../donnees/perimetre.ts'
import { xpDUnAmi } from '../compte/classement.ts'
import type { Resume } from '../compte/resume.ts'
import { useSite } from '../etat.tsx'
import { lireNiveaux } from '../jeux/badges.ts'
import { defiDuJour, QUESTIONS_DU_DEFI } from '../jeux/defi.ts'
import { semaineDe } from '../moteur/serie.ts'
import { Icone, type NomIcone } from './Icone.tsx'
import { enKm } from './km.ts'

const pluriel = (n: number) => (n > 1 ? 's' : '')

/** Les chiffres d'un joueur, les mêmes pour soi et pour ses amis. Un vieux résumé en a moins. */
export function Chiffres({ resume, moi = false }: { resume: Resume; moi?: boolean }) {
  const { etat, jour } = useSite()
  // Le résumé d'un ami date de sa dernière partie : hier, il n'a encore rien fait aujourd'hui.
  const parties = resume.jour === jour ? resume.parties : 0
  const serie = (resume.serieJusqua ?? 0) >= jour ? (resume.serie ?? 0) : 0
  const defiFait = resume.defiJour === jour && resume.defi !== undefined
  // Son score ne se voit qu'après avoir fait le sien.
  const scoreVisible = moi || defiDuJour(etat.parties, jour)?.close
  const chiffres: [NomIcone, ReactNode, string][] = [
    ['progres', parties, `partie${pluriel(parties)} aujourd’hui`],
    ...(resume.badges === undefined
      ? []
      : ([
          ['flamme', serie, `jour${pluriel(serie)} d’affilée`],
          ['defi', !defiFait ? 'Pas fait' : scoreVisible ? `${resume.defi} sur ${QUESTIONS_DU_DEFI}` : 'Fait', !defiFait || scoreVisible ? 'Défi du jour' : 'Fais le tien pour voir son score'],
          ['trajet', enKm(xpDUnAmi(resume, semaineDe(jour))), 'cette semaine'],
          ['medaille', lireNiveaux(resume.badges).size, `badge${pluriel(lireNiveaux(resume.badges).size)}`],
        ] satisfies [NomIcone, ReactNode, string][])),
    ...(resume.decouverts === undefined
      ? []
      : ([['globe', `${resume.decouverts} sur ${TOUS_LES_PAYS.length}`, 'pays découverts']] satisfies [NomIcone, ReactNode, string][])),
  ]
  return (
    <ul className="chiffres">
      {chiffres.map(([icone, valeur, quoi]) => (
        <li key={icone}>
          <Icone nom={icone} />
          <strong>{valeur}</strong>
          <span>{quoi}</span>
        </li>
      ))}
    </ul>
  )
}
