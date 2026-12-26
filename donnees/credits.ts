/** Sources du jeu, affichées dans la page Crédits. */
export interface Credit {
  sujet: string
  sources: {
    nom: string
    adresse: string
    licence: string
    /** Texte complet de la licence, embarqué dans le site. */
    texte?: string
    precision?: string
  }[]
}

export const CREDITS: readonly Credit[] = [
  {
    sujet: 'Cartes',
    sources: [
      {
        nom: 'world-atlas, de Visionscarto',
        adresse: 'https://github.com/visionscarto/world-atlas',
        licence: 'BSD 3-Clause',
        texte: 'licences/carte.txt',
        precision: 'Version 1.0.1. Quatre tracés ont été modifiés : le Golan, le Somaliland, Chypre du Nord et le glacier de Siachen.',
      },
      {
        nom: 'Natural Earth',
        adresse: 'https://www.naturalearthdata.com/',
        licence: 'Domaine public',
        precision: 'Version 5.1.2.',
      },
      {
        nom: 'IGN, ADMIN EXPRESS COG CARTO PE',
        adresse: 'https://geoservices.ign.fr/adminexpress',
        licence: 'Licence Ouverte 2.0',
        precision: 'Édition du 1er janvier 2026. Contours simplifiés des départements, réunis pour former les régions. Position des villes.',
      },
      {
        nom: 'Sandre, BD Topage et BD Carthage',
        adresse: 'https://www.data.gouv.fr/datasets/bd-topage-r',
        licence: 'Licence Ouverte 2.0',
        precision: 'Tracés simplifiés des fleuves, version 2026 en métropole et 2015 en Guyane.',
      },
    ],
  },
  {
    sujet: 'Drapeaux',
    sources: [
      {
        nom: 'country-flags',
        adresse: 'https://github.com/hampusborgos/country-flags',
        licence: 'Domaine public',
      },
      {
        nom: 'Wikimedia Commons',
        adresse: 'https://commons.wikimedia.org/wiki/Category:SVG_flags_by_country',
        licence: 'Domaine public',
        precision: 'Onze drapeaux plus récents ou plus exacts.',
      },
      {
        nom: 'Drapeau d’Oman, sur Wikimedia Commons',
        adresse: 'https://commons.wikimedia.org/wiki/File:Flag_of_Oman.svg',
        licence: 'Open Government Licence – Oman, version 1.0',
      },
    ],
  },
  {
    sujet: 'Noms des pays, des capitales, des régions et des départements',
    sources: [
      {
        nom: 'Fiches pays du ministère de l’Europe et des Affaires étrangères',
        adresse: 'https://www.diplomatie.gouv.fr/fr/information-par-pays/',
        licence: 'Licence Ouverte 2.0',
      },
      {
        nom: 'Code officiel géographique 2026, Insee',
        adresse: 'https://www.insee.fr/fr/information/8740222',
        licence: 'Licence Ouverte 2.0',
      },
      {
        nom: 'Populations de référence, Insee',
        adresse: 'https://www.insee.fr/fr/statistiques/9178186',
        licence: 'Licence Ouverte 2.0',
        precision: 'Elles servent à présenter les régions et les départements les plus peuplés en premier.',
      },
      {
        nom: 'Unicode CLDR',
        adresse: 'https://cldr.unicode.org/',
        licence: 'Unicode License v3',
        texte: 'licences/unicode.txt',
        precision: 'Version 49.1.',
      },
      {
        nom: 'Wikidata',
        adresse: 'https://www.wikidata.org/',
        licence: 'CC0',
      },
      {
        nom: 'Statistiques de consultation de Wikipédia en français',
        adresse: 'https://pageviews.wmcloud.org/',
        licence: 'CC0',
        precision: 'Elles servent à présenter les pays les plus connus en premier.',
      },
    ],
  },
  {
    sujet: 'Site',
    sources: [
      {
        nom: 'Police Gabarito',
        adresse: 'https://github.com/naipefoundry/gabarito',
        licence: 'SIL Open Font License 1.1',
        texte: 'licences/gabarito.txt',
      },
      {
        nom: 'Logiciels libres',
        adresse: 'https://github.com/workbygabin/carte-blanche/blob/main/package.json',
        licence: 'Licences MIT, ISC et BSD',
        texte: 'licences/logiciels.md',
        precision: 'React, D3, TopoJSON et idb.',
      },
    ],
  },
]
