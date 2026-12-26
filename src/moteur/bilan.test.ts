import { expect, it } from 'vitest'
import { bilan, plusRatees } from './bilan.ts'
import { drapeau, jour, midi, partie, rep } from './outils-de-test.ts'
import { rejouer } from './suivi.ts'

const notions = ['A', 'B', 'C', 'D', 'E'].map(drapeau)
const suivis = rejouer(
  [
    partie([
      ...[0, 1, 2].map((n) => rep('drapeau:A', n)),
      ...[0, 1].map((n) => rep('drapeau:B', n)),
      rep('drapeau:C', 0),
      ...[0, 1, 2].map((n) => rep('drapeau:D', n, 'faux', 'qcm')),
    ]),
  ],
  midi(100),
)

it('compte les états, les révisions et ce qui reste à gagner', () => {
  // A : révisée. B : 2 crans. C : 1 cran. D : ratée, donc toujours inconnue. E : jamais vue.
  expect(bilan(notions, suivis, jour(3))).toEqual({ total: 5, parCrans: [2, 1, 1, 1], aReviser: 0, enAttente: 3, aGagner: 4 })
  expect(bilan(notions, suivis, jour(9))).toMatchObject({ aReviser: 1, enAttente: 4, aGagner: 5 })
  expect(bilan(notions, suivis, jour(2))).toMatchObject({ aGagner: 3 })
})

it('liste les notions les plus ratées, sauf celles qui sont révisées', () => {
  const r = rejouer([partie([rep('drapeau:A', 0, 'faux'), ...[1, 2, 3].map((n) => rep('drapeau:A', n)), rep('drapeau:B', 0, 'faux'), ...[0, 1].map((n) => rep('drapeau:C', n, 'faux'))])], midi(100))
  expect(plusRatees(notions, r, jour(4), 10).map((n) => n.id)).toEqual(['drapeau:C', 'drapeau:B'])
  expect(plusRatees(notions, r, jour(4), 1)).toHaveLength(1)
  // C a déjà été jouée ce jour-là : elle ne peut plus avancer, B passe devant.
  expect(plusRatees(notions, r, jour(1), 10).map((n) => n.id)).toEqual(['drapeau:B', 'drapeau:C'])
})
