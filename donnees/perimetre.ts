/**
 * Périmètre du jeu. C'est le SEUL fichier à modifier pour ajouter, retirer ou
 * exclure un pays. Les codes sont les codes ISO à deux lettres.
 *
 * Après un changement, lancer `npm test` : les contrôles signalent tout pays sans
 * nom, drapeau, capitale, continent ou forme sur la carte.
 */

export const CONTINENTS = [
  { id: 'afrique', nom: 'Afrique' },
  { id: 'amerique-nord', nom: 'Amérique du Nord et centrale' },
  { id: 'amerique-sud', nom: 'Amérique du Sud' },
  { id: 'asie', nom: 'Asie' },
  { id: 'europe', nom: 'Europe' },
  { id: 'oceanie', nom: 'Océanie' },
] as const

export type Continent = (typeof CONTINENTS)[number]['id']

/** Les 193 membres de l'ONU, plus le Vatican (VA) et la Palestine (PS). */
export const PAYS_INTERROGES: Record<Continent, readonly string[]> = {
  afrique: [
    'DZ', 'AO', 'BJ', 'BW', 'BF', 'BI', 'CM', 'CV', 'CF', 'KM', 'CG', 'CI', 'DJ', 'EG', 'ER', 'SZ', 'ET', 'GA',
    'GM', 'GH', 'GN', 'GW', 'GQ', 'KE', 'LS', 'LR', 'LY', 'MG', 'MW', 'ML', 'MA', 'MU', 'MR', 'MZ', 'NA', 'NE',
    'NG', 'UG', 'CD', 'RW', 'ST', 'SN', 'SC', 'SL', 'SO', 'SD', 'SS', 'TZ', 'TD', 'TG', 'TN', 'ZA', 'ZM', 'ZW',
  ],
  'amerique-nord': [
    'AG', 'BS', 'BB', 'BZ', 'CA', 'CR', 'CU', 'DM', 'US', 'GD', 'GT', 'HT', 'HN', 'JM', 'MX', 'NI', 'PA', 'DO',
    'KN', 'LC', 'VC', 'SV', 'TT',
  ],
  'amerique-sud': ['AR', 'BO', 'BR', 'CL', 'CO', 'EC', 'GY', 'PY', 'PE', 'SR', 'UY', 'VE'],
  asie: [
    'AF', 'SA', 'AM', 'AZ', 'BH', 'BD', 'BT', 'MM', 'BN', 'KH', 'CN', 'CY', 'KP', 'KR', 'AE', 'GE', 'IN', 'ID',
    'IQ', 'IR', 'IL', 'JP', 'JO', 'KZ', 'KG', 'KW', 'LA', 'LB', 'MY', 'MV', 'MN', 'NP', 'OM', 'UZ', 'PK', 'PS',
    'PH', 'QA', 'SG', 'LK', 'SY', 'TJ', 'TH', 'TL', 'TM', 'TR', 'VN', 'YE',
  ],
  europe: [
    'AL', 'DE', 'AD', 'AT', 'BE', 'BY', 'BA', 'BG', 'HR', 'DK', 'ES', 'EE', 'FI', 'FR', 'GR', 'HU', 'IE', 'IS',
    'IT', 'LV', 'LI', 'LT', 'LU', 'MK', 'MT', 'MD', 'MC', 'ME', 'NO', 'NL', 'PL', 'PT', 'RO', 'GB', 'RU', 'SM',
    'RS', 'SK', 'SI', 'SE', 'CH', 'CZ', 'UA', 'VA',
  ],
  oceanie: ['AU', 'FJ', 'KI', 'MH', 'FM', 'NR', 'NZ', 'PW', 'PG', 'SB', 'WS', 'TO', 'TV', 'VU'],
}

/**
 * Territoires dessinés et nommés sur la carte, mais jamais interrogés, avec leur
 * statut particulier. Les autres territoires (Groenland, Porto Rico…) suivent
 * automatiquement la même règle.
 */
export const AFFICHES_SEULEMENT = ['XK', 'TW', 'EH'] as const

/** Sur notre carte, leur contour n'a que quelques points : on n'y reconnaîtrait rien. Vérifié par `src/carte/contour.test.ts`. */
const SANS_FORME = [
  'MC', 'NR', 'TV', 'MV', 'VA', 'LI', 'MT', 'SM', 'SC', 'AG', 'SG', 'BB', 'DM', 'GD', 'LC',
  'VC', 'MH', 'AD', 'ST', 'FM', 'PW', 'BH', 'CV', 'KM', 'WS', 'TO', 'KI', 'KN', 'MU',
]

/** Pays retirés d'un jeu précis, avec la raison. */
export const EXCLUS_PAR_JEU: Record<string, Record<string, string>> = {
  capitale: {
    IL: 'Capitale disputée : le statut de Jérusalem ne fait pas l’objet d’un accord international.',
    PS: 'Capitale disputée : le statut de Jérusalem ne fait pas l’objet d’un accord international.',
  },
  silhouette: Object.fromEntries(SANS_FORME.map((code) => [code, 'Trop petit : sa forme est illisible sur la carte.'])),
}

export const TOUS_LES_PAYS: readonly string[] = Object.values(PAYS_INTERROGES).flat()

export function continentDe(code: string): Continent | undefined {
  return CONTINENTS.find((c) => PAYS_INTERROGES[c.id].includes(code))?.id
}
