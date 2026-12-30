/** Le texte des pages à lire. Les listes viennent des données du jeu : une correction dans `donnees/` les corrige aussi. */
import { FAMILLES, JUMEAUX } from '../../donnees/drapeaux-proches.ts'
import { type LieuAPlacer, LIEUX, lieuDe } from '../../donnees/lieux.ts'
import { avecArticle, deArticle, enumerer, majuscule, nomsDesCapitales, type Pays, PAYS, paysDeCode } from '../../donnees/pays.ts'
import { type Continent, CONTINENTS, continentDe, EXCLUS_PAR_JEU, PAYS_INTERROGES } from '../../donnees/perimetre.ts'
import { FICHES, type Fiche } from '../../src/config/fiches.ts'
import { AVEC_SILHOUETTE, type Carte, CARTE_DES_FLEUVES, CARTE_DES_MERS, CARTE_DES_NUMEROS, CARTES_VIERGES } from './cartes.ts'
import { lien, type PageALire, proteger } from './html.ts'

const alphabet = new Intl.Collator('fr')
const parNom = <T extends { nom: string }>(liste: readonly T[]) => [...liste].sort((a, b) => alphabet.compare(a.nom, b.nom))
const paysDe = (continent: Continent) => parNom(PAYS_INTERROGES[continent].map(paysDeCode))

const DU_CONTINENT: Record<Continent, string> = {
  afrique: 'd’Afrique', 'amerique-nord': 'd’Amérique du Nord et centrale', 'amerique-sud': 'd’Amérique du Sud', asie: 'd’Asie', europe: 'd’Europe', oceanie: 'd’Océanie',
}

const LE_CONTINENT: Record<Continent, string> = {
  afrique: 'L’Afrique', 'amerique-nord': 'L’Amérique du Nord et centrale', 'amerique-sud': 'L’Amérique du Sud', asie: 'L’Asie', europe: 'L’Europe', oceanie: 'L’Océanie',
}

/** Le jeu connaît ces villes sous leurs deux noms. Ici, un seul suffit. */
const DOUBLONS = new Set(['Mumbai', 'Saïgon', 'Cuzco'])

/** Toutes les images ont leur taille : la page ne saute pas pendant qu'elles arrivent. */
const drapeau = ({ code, nom, article }: Pays, decoratif = false) =>
  `<img src="../drapeaux/${code.toLowerCase()}.webp" alt="${decoratif ? '' : `Drapeau ${proteger(deArticle({ nom, article }))}`}" width="60" height="40" loading="lazy">`

const image = ({ nom, titre, largeur, hauteur }: Carte, tout_de_suite = false) =>
  `<img class="carte" src="../cartes/${nom}.svg" alt="${titre}" width="${largeur}" height="${hauteur}"${tout_de_suite ? '' : ' loading="lazy"'}>`

const telecharger = ({ nom, titre }: Carte) => `<a href="../cartes/${nom}.pdf" download>${titre}, en PDF</a>`

const tableau = (nom: string, colonnes: readonly string[], lignes: readonly (readonly string[])[]) =>
  `<div class="defile" tabindex="0" role="region" aria-label="${nom}"><table><thead><tr>${colonnes.map((c) => `<th scope="col">${c}</th>`).join('')}</tr></thead><tbody>${lignes
    .map(([premiere, ...suite]) => `<tr><th scope="row">${premiere}</th>${suite.map((c) => `<td>${c}</td>`).join('')}</tr>`)
    .join('')}</tbody></table></div>`

const parContinent = (contenu: (continent: Continent) => string) =>
  CONTINENTS.map(({ id }) => `<h2 id="${id}">${lien(id)} : ${PAYS_INTERROGES[id].length} pays</h2>${contenu(id)}`).join('\n')

const sommaire = `<nav class="sommaire" aria-label="Continents"><ul>${CONTINENTS.map(({ id, nom }) => `<li><a href="#${id}">${nom}</a></li>`).join('')}</ul></nav>`

const capitaleDe = (p: Pays) => (p.capitales.length ? nomsDesCapitales(p) : 'Disputée')

/** « Suisse. La Suisse n'a pas de capitale officielle… » : les cas particuliers, déjà expliqués dans le jeu. */
const particularites = (pays: readonly Pays[]) =>
  pays.flatMap((p) => {
    const phrases = [p.noteCapitale, EXCLUS_PAR_JEU.capitale![p.code]].filter((x) => x !== undefined)
    return phrases.length ? [`<li><strong>${p.nom}</strong> : ${phrases.join(' ')}</li>`] : []
  })
const pieges = (pays: readonly Pays[]) =>
  pays.flatMap((p) => Object.entries({ ...p.refus }).map(([ville, explication]) => `<li><strong>${ville}</strong> (${p.nom}) : ${explication}</li>`))

const groupeDeDrapeaux = ({ codes, difference }: { codes: readonly string[]; difference: string }) =>
  `<section class="groupe"><h3>${enumerer(codes.map((c) => paysDeCode(c).nom))}</h3><div class="rangee">${codes.map((c) => drapeau(paysDeCode(c))).join('')}</div><p>${difference}</p></section>`

const METHODE = 'Au début, tu choisis entre quatre réponses ; ensuite, tu réponds sans aide. Un pays est « révisé » après trois bonnes réponses, trois jours différents, puis il revient de plus en plus rarement. C’est le principe de la répétition espacée.'

const drapeaux: PageALire = {
  fiche: 'drapeaux',
  titre: 'Drapeaux du monde : les 195 drapeaux et un quiz gratuit',
  description: 'Les drapeaux des 195 pays du monde, rangés par continent, avec leur nom. Et un quiz gratuit, sans publicité, pour les retenir pour de bon.',
  h1: 'Drapeaux du monde : la liste et le quiz',
  intro: 'Voici les drapeaux des 195 pays du monde, rangés par continent : les 193 membres de l’ONU, le Vatican et la Palestine. Pour les retenir, le jeu te les demande un par un, quelques minutes par jour.',
  bouton: 'Jouer au quiz des drapeaux',
  revue: '2026-12-26',
  corps: `${sommaire}
${parContinent((c) => `<ul class="drapeaux">${paysDe(c).map((p) => `<li>${drapeau(p, true)}${p.nom}</li>`).join('')}</ul>`)}
<h2>Comment retenir tous les drapeaux ?</h2>
<p>${METHODE}</p>
<p>Commence par un seul continent : l’Amérique du Sud n’a que 12 pays. Garde pour la fin les ${lien('ressemblants', 'drapeaux qui se ressemblent')}, comme ceux du Tchad et de la Roumanie.</p>`,
}

const ressemblants: PageALire = {
  fiche: 'ressemblants',
  titre: 'Drapeaux qui se ressemblent : comment les reconnaître',
  description: 'Tchad et Roumanie, Indonésie et Monaco, Australie et Nouvelle-Zélande… Les drapeaux qui se ressemblent, côte à côte, avec le détail qui les sépare.',
  h1: 'Les drapeaux qui se ressemblent, et comment ne plus les confondre',
  intro: 'Les plus proches sont ceux du Tchad et de la Roumanie : les mêmes bandes bleue, jaune et rouge, avec un bleu un peu plus foncé pour le Tchad. Voici les autres groupes de drapeaux faciles à confondre, et le détail à regarder pour chacun.',
  bouton: 'Jouer au quiz des drapeaux',
  revue: '2026-12-26',
  corps: `<h2>Presque identiques</h2>
${JUMEAUX.map(groupeDeDrapeaux).join('\n')}
<h2>Ressemblants, mais un détail les sépare</h2>
${FAMILLES.map(groupeDeDrapeaux).join('\n')}
<p>Tous les autres sont dans la liste des ${lien('drapeaux', 'drapeaux du monde')}.</p>`,
}

const capitales: PageALire = {
  fiche: 'capitales',
  titre: 'Capitales du monde : la liste des 195 pays et un quiz gratuit',
  description: 'La capitale de chaque pays du monde, par continent, les pays qui en ont plusieurs et les pièges à éviter. Avec un quiz gratuit pour les apprendre.',
  h1: 'Capitales du monde : la liste et le quiz',
  intro: 'Voici la capitale de chacun des 195 pays du monde, par continent. Certains pays en ont plusieurs, d’autres n’en ont pas d’officielle, et la plus grande ville n’est pas toujours la bonne réponse : ces cas sont expliqués plus bas.',
  bouton: 'Jouer au quiz des capitales',
  revue: '2026-12-26',
  corps: `${sommaire}
${parContinent((c) => tableau(`Capitales ${DU_CONTINENT[c]}`, ['Pays', 'Capitale'], paysDe(c).map((p) => [`${drapeau(p, true)}${p.nom}`, capitaleDe(p)])))}
<h2 id="particularites">Les capitales qui demandent une explication</h2>
<ul>${particularites(parNom(PAYS)).join('')}</ul>
<h2 id="pieges">Les pièges : ce ne sont pas des capitales</h2>
<ul>${pieges(parNom(PAYS)).join('')}</ul>
<h2>Comment apprendre les capitales ?</h2>
<p>${METHODE} Pour une capitale, il faut réussir dans les deux sens : trouver la capitale du pays, et le pays de la capitale.</p>`,
}

const silhouettes: PageALire = {
  fiche: 'silhouettes',
  titre: 'Silhouettes des pays : reconnais leur forme (quiz gratuit)',
  description: `La forme de ${AVEC_SILHOUETTE.length} pays du monde, par continent. Regarde-les, puis essaie de les reconnaître sans leur nom dans un quiz gratuit.`,
  h1: 'Silhouettes des pays : reconnais leur forme',
  intro: `Voici la silhouette de ${AVEC_SILHOUETTE.length} pays, le nord en haut. Toutes ont la même taille à l’écran : c’est la forme qui compte. Les pays trop petits pour être reconnus, comme Monaco ou les Tuvalu, n’y sont pas.`,
  bouton: 'Jouer au quiz des silhouettes',
  revue: '2026-12-26',
  corps: `${sommaire}
${CONTINENTS.map(({ id, nom }) => {
    const visibles = paysDe(id).filter((p) => AVEC_SILHOUETTE.includes(p.code))
    return `<h2 id="${id}">${nom}</h2><ul class="silhouettes">${visibles
      .map((p) => `<li><img src="../silhouettes/${p.code.toLowerCase()}.svg" alt="Silhouette ${proteger(deArticle(p))}" width="100" height="100" loading="lazy">${p.nom}</li>`)
      .join('')}</ul>`
  }).join('\n')}
<p>Les îles lointaines ne sont pas dessinées : la France est ici sans ses régions d’outre-mer. Pour voir les pays à leur place, prends une ${lien('cartes', 'carte vierge')}.</p>`,
}

const descriptionDe = (l: LieuAPlacer) => `<li><strong>${majuscule(avecArticle(l))}</strong> : ${l.note}</li>`

const oceans = LIEUX.mers.filter((l) => l.nom.startsWith('océan'))
const mers: PageALire = {
  fiche: 'mers',
  titre: 'Océans et mers du monde : carte, liste et quiz gratuit',
  description: `Les ${oceans.length} océans et ${LIEUX.mers.length - oceans.length} grandes mers du monde : où ils se trouvent, sur une carte numérotée. Avec un quiz gratuit pour les placer.`,
  h1: 'Océans et mers du monde',
  intro: `Il y a ${oceans.length} océans : ${enumerer(oceans.map((l) => l.nom.replace('océan ', 'l’').replace('l’Pacifique', 'le Pacifique').replace('l’Indien', 'l’océan Indien')))}. Voici où ils sont, avec ${LIEUX.mers.length - oceans.length} grandes mers. Les numéros de la carte sont ceux de la liste.`,
  bouton: 'Jouer au quiz des océans et des mers',
  revue: '2026-12-26',
  corps: `${image(CARTE_DES_MERS, true)}
<h2>La liste, dans l’ordre des numéros</h2>
<ol>${LIEUX.mers.map(descriptionDe).join('')}</ol>`,
}

const paysVierges = CARTES_VIERGES.filter((c) => !c.nom.endsWith('-de-france'))
const franceVierges = CARTES_VIERGES.filter((c) => c.nom.endsWith('-de-france'))
const cartes: PageALire = {
  fiche: 'cartes',
  titre: 'Carte du monde vierge à imprimer, continents et France (PDF)',
  description: 'Neuf cartes vierges gratuites à imprimer en PDF : le monde, les six continents, les régions et les départements de France. Sans inscription.',
  h1: 'Cartes vierges à imprimer : monde, continents et France',
  intro: 'Neuf cartes muettes, sans aucun nom, à imprimer sur une feuille A4 pour s’entraîner ou préparer un cours. Elles sont gratuites, sans inscription. Tu peux les copier et les distribuer en classe en gardant la petite ligne en bas, qui cite les sources.',
  bouton: 'S’entraîner en ligne sur la carte',
  revue: '2026-12-26',
  corps: `<ul>${CARTES_VIERGES.map((c) => `<li>${telecharger(c)}</li>`).join('')}</ul>
${[...paysVierges, ...franceVierges].map((c, i) => `<section><h2 id="${c.nom}">${c.titre}</h2>${image(c, i === 0)}<p>${telecharger(c)}</p></section>`).join('\n')}
<h2>Que montrent ces cartes ?</h2>
<p>Les pays y ont leurs vraies proportions : l’Afrique est bien quatorze fois plus grande que le Groenland. Les plus petits pays, invisibles à cette échelle, sont marqués par un rond.</p>
<h2>En classe</h2>
<p>Le jeu demande de placer les pays, les mers, les régions ou les départements sur ces mêmes cartes, et corrige tout de suite. Il marche sur ordinateur, tablette et téléphone, sans publicité. Les élèves n’ont pas besoin de compte : un pseudo suffit, et la progression reste sur l’appareil.</p>
<p>Pour les réponses : ${enumerer([lien('europe'), lien('afrique'), lien('asie'), lien('departements')])}.</p>`,
}

const numeroDe = (l: LieuAPlacer) => l.code.slice(1)
const REGIONS = parNom(LIEUX.regions)
const departementsDe = (region: string) => LIEUX.departements.filter((d) => d.region === region).sort((a, b) => numeroDe(a).localeCompare(numeroDe(b)))
const departements: PageALire = {
  fiche: 'departements',
  titre: 'Départements et régions de France : carte, liste et quiz',
  description: 'Les 101 départements français avec leur numéro, rangés par région, et leur carte. Avec un jeu gratuit pour apprendre à les placer.',
  h1: 'Départements et régions de France',
  intro: `La France compte ${LIEUX.departements.length} départements, répartis dans ${LIEUX.regions.length} régions : 13 en métropole, Corse comprise, et 5 outre-mer. Voici chaque département avec son numéro et sa région.`,
  bouton: 'Jouer à placer les départements',
  revue: '2026-12-30',
  corps: `<h2>La carte des départements avec leurs numéros</h2>
${image(CARTE_DES_NUMEROS, true)}
<p>Les traits épais délimitent les régions. Autour de Paris (75), les trois plus petits sont les Hauts-de-Seine (92) à l’ouest, la Seine-Saint-Denis (93) au nord-est et le Val-de-Marne (94) au sud-est.</p>
<p>Pour t’entraîner sur papier : ${franceVierges.map(telecharger).join(' ou ')}.</p>
<h2>Les départements, région par région</h2>
${REGIONS.map((r) => `<h3>${r.nom}</h3><ul class="colonnes">${departementsDe(r.code).map((d) => `<li>${numeroDe(d)} · ${d.nom}</li>`).join('')}</ul>`).join('\n')}
<h2>Pourquoi n’y a-t-il pas de département 20 ?</h2>
<p>La Corse portait le numéro 20. Elle est partagée en deux départements : la Corse-du-Sud, 2A, et la Haute-Corse, 2B.</p>`,
}

const relief: PageALire = {
  fiche: 'relief',
  titre: 'Fleuves et montagnes de France : carte, liste et quiz',
  description: `${LIEUX.fleuves.length} fleuves, ${LIEUX.massifs.length} massifs et ${LIEUX.villes.length} grandes villes de France : où ils sont et comment les retenir. Avec un quiz gratuit pour les placer sur la carte.`,
  h1: 'Fleuves, montagnes et grandes villes de France',
  intro: `Voici ${LIEUX.fleuves.length} fleuves, dont deux en Guyane, les ${LIEUX.massifs.length} massifs montagneux et les grandes villes que le jeu te demande de placer sur la carte de France.`,
  bouton: 'Jouer sur la carte de France',
  revue: '2026-12-26',
  corps: `<h2>Les fleuves</h2>
${image(CARTE_DES_FLEUVES, true)}
<ul>${LIEUX.fleuves.map(descriptionDe).join('')}</ul>
<h2>Les massifs montagneux</h2>
<ul>${LIEUX.massifs.map(descriptionDe).join('')}</ul>
<h2>Les grandes villes</h2>
${tableau('Grandes villes de France', ['Ville', 'Région'], parNom(LIEUX.villes).map((v) => [v.nom, lieuDe(v.region!)!.nom]))}
<p>Voir aussi les ${lien('departements', 'départements et régions de France')}.</p>`,
}

const PRECISIONS: Partial<Record<Continent, string>> = {
  'amerique-nord': 'L’Amérique centrale et les Antilles en font partie.',
  asie: 'La Turquie, Chypre, la Géorgie, l’Arménie et l’Azerbaïdjan y sont, comme dans les statistiques de l’ONU. Taïwan, qui n’est pas membre de l’ONU, n’est pas compté.',
  europe: 'La Russie y est, comme dans les statistiques de l’ONU, alors que la plus grande partie de son territoire est en Asie. Le Kosovo, qui n’est pas membre de l’ONU, n’est pas compté.',
}

function pageDuContinent(id: Continent): PageALire {
  const liste = paysDe(id)
  const du = DU_CONTINENT[id]
  const carte = CARTES_VIERGES.find((c) => c.nom === id)!
  const notes = particularites(liste)
  const proches = [...JUMEAUX, ...FAMILLES].filter(({ codes }) => codes.every((c) => continentDe(c) === id))
  const erreurs = pieges(liste)
  return {
    fiche: id,
    titre: id === 'amerique-nord' ? 'Pays d’Amérique du Nord et centrale : liste et capitales' : `Pays ${du} : liste, capitales, drapeaux et carte`,
    description: `Les ${liste.length} pays ${du} avec leur drapeau, leur capitale, une carte vierge à imprimer et un quiz gratuit pour les apprendre.`,
    h1: `Les ${liste.length} pays ${du}`,
    intro: `${LE_CONTINENT[id]} compte ${liste.length} pays. Voici leur drapeau, leur capitale et d’autres lieux connus. ${PRECISIONS[id] ?? ''}`.trim(),
    bouton: `Jouer avec les pays ${du}`,
    revue: '2026-12-26',
    corps: `<h2>La liste, avec les capitales</h2>
${tableau(`Pays ${du}`, ['Pays', 'Capitale', 'Autres lieux connus'], liste.map((p) => [`${drapeau(p, true)}${p.nom}`, capitaleDe(p), p.villes?.filter((v) => !DOUBLONS.has(v)).join(', ') ?? '']))}
${notes.length + erreurs.length ? `<h2>Les capitales à regarder de près</h2><ul>${[...notes, ...erreurs].join('')}</ul>` : ''}
${proches.length ? `<h2>Les drapeaux à ne pas confondre</h2>${proches.map(groupeDeDrapeaux).join('\n')}` : ''}
<h2>La carte vierge ${du}</h2>
${image(carte)}
<p>${telecharger(carte)}</p>`,
  }
}

export const PAGES: readonly PageALire[] = (Object.keys(FICHES) as Fiche[]).map(
  (fiche) => ({ drapeaux, ressemblants, capitales, silhouettes, mers, cartes, departements, relief })[fiche as string] ?? pageDuContinent(fiche as Continent),
)
