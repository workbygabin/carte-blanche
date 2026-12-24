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
  // A : connu. B : 2 crans. C : 1 cran. D : ratée, donc toujours nouvelle. E : jamais vue.
  expect(bilan(notions, suivis, jour(3))).toEqual({ total: 5, parCrans: [2, 1, 1, 1], aReviser: 0, enAttente: 3, aGagner: 4 })
  expect(bilan(notions, suivis, jour(9))).toMatchObject({ aReviser: 1, enAttente: 4, aGagner: 5 })
  expect(bilan(notions, suivis, jour(2))).toMatchObject({ aGagner: 3 })
})

it('liste les notions les plus ratées, sauf celles qui sont connues', () => {
  const r = rejouer([partie([rep('drapeau:A', 0, 'faux'), ...[1, 2, 3].map((n) => rep('drapeau:A', n)), rep('drapeau:B', 0, 'faux'), ...[0, 1].map((n) => rep('drapeau:C', n, 'faux'))])], midi(100))
  expect(plusRatees(notions, r, 10).map((x) => [x.notion.id, x.rates])).toEqual([
    ['drapeau:C', 2],
    ['drapeau:B', 1],
  ])
  expect(plusRatees(notions, r, 1)).toHaveLength(1)
})
