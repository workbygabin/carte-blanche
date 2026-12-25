import { describe, expect, it } from 'vitest'
import { FAUX_AMIS } from '../../donnees/faux-amis.ts'
import { JUMEAUX } from '../../donnees/drapeaux-proches.ts'
import { avecArticle, PAYS, paysDeCode } from '../../donnees/pays.ts'
import insee from '../../donnees/sources/insee-pays-2026.json' with { type: 'json' }
import { type Cible, corriger, corrigerDrapeau } from './corriger.ts'
import { distance, ecart, ecartMinimal, ecrire, normaliser, prononcer } from './ecriture.ts'

const verdict = (saisie: string, nature: Cible['nature'], code: string) => corriger(saisie, { nature, code }).type
const formesPays = (code: string) => [paysDeCode(code).nom, ...(paysDeCode(code).variantes ?? [])]
const formesCapitales = (code: string) => paysDeCode(code).capitales.flatMap((c) => [c.nom, ...(c.variantes ?? []), ...(c.fautes ?? [])])
const avecCapitale = PAYS.filter((p) => p.capitales.length)

describe('outils', () => {
  it('ignore accents, majuscules, tirets, espaces et articles', () => {
    for (const s of ['Côte d’Ivoire', "cote d'ivoire", 'COTE D IVOIRE', 'la Côte-d’Ivoire', ' cotedivoire '])
      expect(normaliser(s)).toBe('cotedivoire')
    expect(normaliser('St Marin')).toBe('saintmarin')
    expect(normaliser('Rép. dominicaine')).toBe('republiquedominicaine')
    expect(normaliser('L’')).toBe('')
  })

  it('compte les fautes', () => {
    expect(distance('bresil', 'bresil')).toBe(0)
    expect(distance('eygpte', 'egypte')).toBe(1)
    expect(distance('irak', 'iran')).toBe(1)
    expect(distance('', 'mali')).toBe(4)
    expect(distance('niger', 'nigeria')).toBe(2)
  })

  it('n’écarte jamais trop vite deux mots proches', () => {
    const mots = PAYS.flatMap((p) => formesPays(p.code)).map(ecrire)
    for (const a of mots) for (const b of mots) if (ecartMinimal(a, b) > ecart(a, b)) throw new Error(`${a.texte} et ${b.texte}`)
    // Trois lettres de plus, mais les mêmes sons.
    expect(ecart(ecrire('taureau'), ecrire('toro'))).toBe(0.5)
    expect(ecartMinimal(ecrire('taureau'), ecrire('toro'))).toBe(0.5)
  })

  it('rapproche les mots qui se prononcent pareil', () => {
    for (const [a, b] of [['lybie', 'libye'], ['slovakie', 'slovaquie'], ['mexik', 'mexique'], ['ongri', 'hongrie'], ['pequin', 'pekin'], ['filipines', 'philippines'], ['jamaik', 'jamaique'], ['quenia', 'kenya']])
      expect(prononcer(a!), a).toBe(prononcer(b!))
    for (const [a, b] of [['niger', 'nigeria'], ['irak', 'iran'], ['slovenie', 'slovaquie'], ['guyana', 'guyane'], ['chine', 'chili']])
      expect(prononcer(a!), a).not.toBe(prononcer(b!))
  })
})

describe('critères du brief', () => {
  it.each([
    ['Bresil', 'BR'], ['BRÉSIL', 'BR'], ['le brésil', 'BR'], ['USA', 'US'], ['RDC', 'CD'], ['etats unis', 'US'], ['Pays bas', 'NL'],
  ])('accepte %s (%s)', (saisie, code) => expect(corriger(saisie, { nature: 'pays', code })).toMatchObject({ type: 'juste', faute: false }))

  it('accepte la réponse comme la question y invite : « Au Japon », « Du Japon », « C’est le Japon »', () => {
    const contracter = (p: (typeof PAYS)[number], mot: string, le: string, les: string) =>
      p.article === 'le' ? `${le} ${p.nom}` : p.article === 'les' ? `${les} ${p.nom}` : `${mot} ${avecArticle(p)}`
    for (const p of PAYS) {
      const phrases = [
        contracter(p, 'À', 'Au', 'Aux'), contracter(p, 'a', 'au', 'aux'), contracter(p, 'De', 'Du', 'Des'), `En ${p.nom}`, `D’${p.nom}`, `d' ${p.nom}`,
        `C’est ${avecArticle(p)}`, `c'est ${p.nom}`, `cest ${avecArticle(p)}`, `Ce sont ${avecArticle(p)}`, `C’est au ${p.nom}`,
      ]
      for (const saisie of phrases) expect(corriger(saisie, { nature: 'pays', code: p.code }), saisie).toEqual({ type: 'juste', nom: p.nom, faute: false })
    }
    for (const p of avecCapitale) for (const { nom } of p.capitales) expect(corriger(`C’est ${nom}`, { nature: 'capitale', code: p.code }), nom).toMatchObject({ type: 'juste', faute: false })
    // Ce qui suit est corrigé comme d'habitude.
    expect(corriger('Au Nigeria', { nature: 'pays', code: 'NE' })).toEqual({ type: 'faux', confusion: 'NG' })
    expect(corrigerDrapeau('Aux Pays-Bas', 'LU')).toMatchObject({ type: 'neutre', confusion: 'NL' })
    expect(verdict('Au Dhabi', 'capitale', 'AE')).toBe('juste')
    for (const saisie of ['au', 'C’est', 'de la ', 'à']) expect(verdict(saisie, 'pays', 'JP'), saisie).toBe('vide')
  })

  it.each([
    ['Nigeria', 'NE'], ['Niger', 'NG'], ['Iran', 'IQ'], ['Irak', 'IR'], ['Slovaquie', 'SI'], ['Slovénie', 'SK'],
    ['Islande', 'IE'], ['Irlande', 'IS'], ['Gambie', 'ZM'], ['Zambie', 'GM'], ['Autriche', 'AU'], ['Australie', 'AT'],
    ['Dominique', 'DO'], ['République dominicaine', 'DM'], ['Guinée', 'GW'], ['Soudan', 'SS'], ['Malte', 'ML'], ['Mauritanie', 'MU'],
  ])('refuse %s pour %s, sans second essai', (saisie, code) => {
    const v = corriger(saisie, { nature: 'pays', code })
    expect(v.type).toBe('faux')
    expect(v).toHaveProperty('confusion')
  })
})

describe('toutes les paires', () => {
  it('chaque nom de pays est accepté pour lui, et refusé pour les 194 autres', () => {
    for (const p of PAYS)
      for (const nom of formesPays(p.code)) {
        expect(corriger(nom, { nature: 'pays', code: p.code }), nom).toMatchObject({ type: 'juste', faute: false })
        for (const autre of PAYS) if (autre !== p) expect(verdict(nom, 'pays', autre.code), `${nom} pour ${autre.nom}`).toBe('faux')
      }
  })

  it('chaque capitale est acceptée pour son pays, et refusée pour les autres', () => {
    for (const p of avecCapitale)
      for (const nom of formesCapitales(p.code)) {
        expect(corriger(nom, { nature: 'capitale', code: p.code }), nom).toMatchObject({ type: 'juste', faute: false })
        for (const autre of avecCapitale) if (autre !== p) expect(verdict(nom, 'capitale', autre.code), `${nom} pour ${autre.nom}`).toBe('faux')
      }
  })

  it('une faute de frappe n’est jamais acceptée pour deux pays', () => {
    for (const [n, p] of PAYS.entries()) {
      const mot = p.nom
      const i = 1 + ((n * 7) % (mot.length - 2))
      const l = 'aeinrstlo'[n % 9]!
      const faute = [mot.slice(0, i) + mot.slice(i + 1), mot.slice(0, i) + l + mot.slice(i), mot.slice(0, i) + l + mot.slice(i + 1), mot.slice(0, i) + mot[i + 1] + mot[i] + mot.slice(i + 2)][n % 4]!
      // Inutile d'essayer les noms très éloignés : la tolérance ne dépasse jamais trois fautes.
      const voisins = PAYS.filter((q) => formesPays(q.code).some((nom) => distance(normaliser(faute), normaliser(nom)) <= 6))
      const gagnants = voisins.filter((q) => verdict(faute, 'pays', q.code) === 'juste')
      expect(gagnants.length, `${faute} : ${gagnants.map((g) => g.nom).join(', ')}`).toBeLessThanOrEqual(1)
    }
  })

  it('une lettre oubliée ou inversée passe presque toujours, et n’est jamais refusée d’office', () => {
    const connus = new Set(PAYS.flatMap((p) => [...formesPays(p.code), ...formesCapitales(p.code), ...(p.villes ?? [])]).map(normaliser))
    const comptes: Record<string, number> = {}
    for (const nature of ['pays', 'capitale'] as const)
      for (const p of nature === 'pays' ? PAYS : avecCapitale) {
        const mot = normaliser(nature === 'pays' ? p.nom : p.capitales[0]!.nom)
        if (mot.length <= 3) continue
        for (let i = 0; i < mot.length; i++)
          for (const faute of [mot.slice(0, i) + mot.slice(i + 1), mot.slice(0, i) + (mot[i + 1] ?? '') + mot[i] + mot.slice(i + 2)]) {
            // « Male » pour Malte : c'est le nom exact d'une autre capitale.
            if (faute === mot || connus.has(faute)) continue
            const v = verdict(faute, nature, p.code)
            comptes[v] = (comptes[v] ?? 0) + 1
            expect(['juste', 'presque'], `${faute} pour ${p.nom}`).toContain(v)
          }
      }
    expect(comptes.juste! / (comptes.juste! + comptes.presque!)).toBeGreaterThan(0.97)
  })
})

/** Fautes plausibles, d'oreille ou de frappe : elles doivent toutes passer. */
const FAUTES_PAYS = `
AF afganistan, AF afghanistant, ZA afrique du sude, AL albani, DZ algeri, DZ aljerie, DE alemagne, DE allemange, DE almagne, AD andore,
AO engola, SA arabi saoudite, SA arabie sahoudite, AR argentinne, AR arjentine, AM armeni, AU australi, AU ostralie, AT autrich, AT otriche,
AZ azerbaijan, AZ azerbaidjant, BS bahamasse, BH barhein, BH bahrain, BD bengladesh, BD bangladech, BB barbades, BE belgiqe, BE beljique,
BY bielorussi, BY bielorusie, BY bielo russie, MM birmani, BO boliivie, BA bosnie herzegovinne, BA bosni, BW botswanna, BR brezil, BR bresile,
BN bruneil, BG bulgari, BF burkina fasso, BF bourkina faso, BI burundie, BI bouroundi, KH cambodje, KH camboge, CM camerun, CM cameroune,
CA canadas, CL chilli, CN chinne, CY chipre, CY chypres, CO colombi, CO collombie, KP corée du nor, KR coree du sude, CR costarica,
CI cote divoir, CI cotte d'ivoire, HR croati, HR croassie, CU cubba, DK danemarc, DK danmark, DJ djibouti, DM dominike, EG egipte,
EG eygpte, EG égypt, AE emirat arabe unis, AE émirats arabes uni, EC equateure, ER erythré, ES espange, ES espane, EE estoni,
US etats uni, US état unis, US etatsunis, ET ethiopi, ET étiopie, FI finelande, FI finland, FR françe, FR frace, GA gabom,
GE georgi, GE géorgi, GH gana, GH gahna, GR grece, GR gréce, GR graisse, GT guatemalla, GN guiné, GW guinee bisau,
HT aiti, HT haitie, HN onduras, HN hondurasse, HU hongri, HU ongrie, HU ongri, IN indes, ID indonesi, ID indonnesie,
IQ iraq, IR irane, IE irelande, IE irlende, IS islende, IL israel, IL israël, IL israêl, IT itali,
JM jamaique, JM jamaik, JM jamaïk, JP japon, JP japom, JO jordani, KZ kazakstan, KZ kazakhstant, KE kenia, KE quenya,
KG kirghistan, KG kirgistan, KW koweit, KW kowait, LA laosse, LS lessotho, LV letonie, LV lettoni, LB libant, LR libéria,
LY lybie, LY libie, LI lichtenstein, LI liechtenstain, LT lithuanie, LT lituani, LU luxembour, LU luxembourgue, MK macedoine du nor, MK massedoine du nord,
MG madagasquar, MG madagaskar, MY malaisi, MY malésie, MW malawie, MA marroc, MA marok, MR mauritani, MR moritanie, MX mexic,
MX mexik, MX mexiqe, MD moldavi, MC monacco, MN mongoli, ME montenegros, MZ mozanbique, MZ mosambique, NA namibi, NP nepale,
NI nicaragoua, NO norvege, NO norvége, NO norvèje, NO norveige, NZ nouvelle zelande, NZ nouvel zélande, NZ nouvelle zeland, UG ouguanda, UG uganda,
UZ ouzbekistant, UZ uzbekistan, PK pakistant, PY paragay, NL pays ba, NL pay bas, NL païs bas, PE perrou, PH filipines, PH philipines,
PH phillipines, PL polognne, PL polone, PT portugale, PT portugual, QA quatar, QA katar, RO roumani, RO romanie, GB royaume unis,
GB royaum uni, RU russi, RU rusie, RU russe, RW ruanda, RW rwanda, SM san marin, SN senegale, SN sénégal, RS serbi, SG singapoure,
SK slovaqui, SK slovakie, SI sloveni, SI slovénnie, SO somali, SD soudant, LK srilanka, LK sri lanca, SE suede, SE suéde,
SE suedde, CH suise, CH suissse, SR surinam, SY siri, SY syri, SY sirie, TJ tajikistan, TJ tadjikistant, TZ tanzani,
TD tchade, TD tchat, CZ tchequi, CZ tchéki, CZ tchekie, TH tailande, TH thailand, TG togos, TT trinité et tobaggo, TT trinite tobago,
TN tunisi, TN tunizie, TM turkmenistan, TR turqui, TR turkie, UA ukrane, UA ukrainne, UA ucraine, UY urugay, UY urugway,
VE venezuella, VE vénézuela, VE venezuala, VN viet nam, VN vietname, YE yemene, ZM zambi, ZW zimbabwé, ZW zimbabwee
`

const FAUTES_CAPITALES = `
AF kabou, AF caboul, DZ algers, DZ aljer, DE berlinn, DE berlain, SA riad, SA riyad, AR buenos aire, AR buenosaires,
AR buenos ayres, AM erevant, AU camberra, AU canbera, AT viene, AT viennes, BE bruxelle, BE brussel, BE brucelles, BR brazilia,
BR brasillia, BG soffia, BF ouagadougu, BF wagadougou, BF ouagadogou, KH phnom pen, KH pnom penh, KH phnom phen, CM yaounde, CM yaoundai,
CA otawa, CA ottawas, CL santiagos, CN pequin, CN pekins, CY nicosi, CO bogotta, KP pyong yang, KP piongyang, KP pyongiang,
KR seoule, KR séoule, CI yamoussoukrau, CI yamousoukro, HR zagreeb, CU la avane, CU havane, CU la havanne, DK copenague, DK copenhage,
EG le cair, EG caire, EG le quaire, AE abu dabi, AE abou dabhi, ES madride, ES madrit, US washigton, US washinton, US whashington,
US washingtone, ET adis abeba, ET addis abéba, ET adis ababa, FI helsinky, FI elsinki, FR pari, GR athene, GR athenes, GR atènes,
HT port au prince, HT porte au prince, HU budapeste, HU boudapest, IN new deli, IN new dehli, ID jacarta, ID djacarta, IQ bagdade,
IR teheran, IR téeran, IE dublain, IE dubline, IS reykjavic, IS reikjavik, IS rejkiavik, IT romme, JM kingstone,
JP tokio, JP tokyau, JO aman, KE nairobie, KE nairobbi, LB beyrout, LB beirouth, LB bérouth, LY tripolie, LU luxembour,
MG antanarivo, MG tananarive, MY kuala lumpure, MY kouala lumpur, MY kuala lampur, ML bamakau, ML bamacko, MT la valete, MT valette, MA raba,
MX mexicco, MC monacco, MN oulan batore, MN oulanbator, NP katmandu, NP katmandoo, NE niamé, NG abudja, NO oslau, NZ welington,
NZ wellinton, PK islamabade, PE limma, PH manilles, PL varsovi, PL varsavie, PT lisbone, QA dohha, CD kinchassa,
CD kinchasa, CG brazaville, CG brazzavil, RO boucarest, RO bukarest, GB londre, GB londress, RU moscoue, RU mosscou, SN dacar,
SN dakkar, RS belgrad, RS bellegrade, SG singapoure, SK bratislave, SK bratislawa, SO mogadishio, SO mogadicio, SD kartoum, SD khartoume,
SE stocholm, SE stokholm, SE stockolm, CH bernes, CH berne, SY damasse, CZ pragues, CZ pragge, TH bangcok, TH bankok,
TN tunisse, TR ankarra, UA kiyv, UA quiev, UY montevideau, UY montévidéo, VE caraccas, VE karacas, VN hanoie, VN anoï,
YE sana, YE sanna, ZW hararre, TG lommé, TD n'djamena, TD ndjamena, TD jamena, GA librevile, GE tbilisi, KZ astanna
`
const lire = (texte: string) => texte.trim().split(/,\s*/).map((l) => [l.slice(0, 2), l.slice(3).trim()] as const)

describe('fautes réalistes', () => {
  it('rend la réponse bien écrite', () => {
    expect(corriger('bresil', { nature: 'pays', code: 'BR' })).toEqual({ type: 'juste', nom: 'Brésil', faute: false })
    expect(corriger('kirgistan', { nature: 'pays', code: 'KG' })).toEqual({ type: 'juste', nom: 'Kirghizstan', faute: true })
    expect(corriger('pretorria', { nature: 'capitale', code: 'ZA' })).toEqual({ type: 'juste', nom: 'Pretoria', faute: true })
    for (const [saisie, faute] of [['lapaz', false], ['la paze', false], ['la pase', true]] as const)
      expect(corriger(saisie, { nature: 'capitale', code: 'BO' }), saisie).toEqual({ type: 'juste', nom: 'La Paz', faute })
  })

  it('ne remplace pas un autre nom juste par celui du jeu', () => {
    expect(corriger('beijing', { nature: 'capitale', code: 'CN' })).toEqual({ type: 'juste', nom: 'Beijing', faute: false, nomDuJeu: 'Pékin' })
    expect(corriger('bejing', { nature: 'capitale', code: 'CN' })).toEqual({ type: 'juste', nom: 'Beijing', faute: true, nomDuJeu: 'Pékin' })
    expect(corriger('usa', { nature: 'pays', code: 'US' })).toEqual({ type: 'juste', nom: 'USA', faute: false, nomDuJeu: 'États-Unis' })
    expect(corriger('kiev', { nature: 'capitale', code: 'UA' })).toEqual({ type: 'juste', nom: 'Kiev', faute: false, nomDuJeu: 'Kyiv' })
    expect(corriger('kyiv', { nature: 'capitale', code: 'UA' })).toEqual({ type: 'juste', nom: 'Kyiv', faute: false })
    // Le nom rendu est toujours celui du joueur, aux accents, majuscules et espaces près.
    for (const p of PAYS) {
      for (const nom of formesPays(p.code)) expect(normaliser((corriger(nom.toLowerCase(), { nature: 'pays', code: p.code }) as { nom: string }).nom), nom).toBe(normaliser(nom))
      for (const c of p.capitales) for (const nom of [c.nom, ...(c.variantes ?? [])]) expect(normaliser((corriger(nom.toLowerCase(), { nature: 'capitale', code: p.code }) as { nom: string }).nom), nom).toBe(normaliser(nom))
    }
  })

  it.each([
    ['pays', FAUTES_PAYS],
    ['capitale', FAUTES_CAPITALES],
  ] as const)('sont acceptées (%s)', (nature, texte) => {
    const refusees = lire(texte)
      .map(([code, saisie]) => ({ code, saisie, v: verdict(saisie, nature, code) }))
      .filter(({ v }) => v !== 'juste')
    expect(refusees.map(({ code, saisie, v }) => `${saisie} (${code}) : ${v}`)).toEqual([])
  })
})

describe('noms longs', () => {
  it('lit le nom qui suit un titre', () => {
    for (const [saisie, code] of [
      ['République du Togo', 'TG'], ['royaume de belgique', 'BE'], ['Principauté de Monaco', 'MC'], ['République du Tgo', 'TG'], ['Rép. dém. du Congo', 'CD'],
      ['Republike democratik du congo', 'CD'], ['République de l’Union de Birmanie', 'MM'], ['États-Unis du Mexique', 'MX'], ['États-Unis d’Amérique', 'US'],
      ['République d’Irlande', 'IE'], ['République de Centrafrique', 'CF'], ['Îles Palau', 'PW'], ['îles vanuatu', 'VU'],
    ] as const)
      expect(verdict(saisie, 'pays', code), saisie).toBe('juste')
  })

  it('compare la fin du nom, pas le titre', () => {
    for (const [saisie, code, donne] of [
      ['République du Togo', 'CG', 'TG'], ['République de Chine', 'KR', 'CN'], ['République de Hongrie', 'MU', 'HU'], ['Rép. dém. du Congo', 'CG', 'CD'],
      ['République du Congo', 'CD', 'CG'], ['République d’Islande', 'IE', 'IS'], ['États-Unis du Mexique', 'US', 'MX'], ['République du Soudan du Sud', 'SD', 'SS'],
    ] as const)
      expect(corriger(saisie, { nature: 'pays', code }), saisie).toEqual({ type: 'faux', confusion: donne })
    expect(verdict('République populaire de Corée', 'pays', 'CN')).toBe('faux')
    expect(verdict('République populaire de Corée', 'pays', 'KP')).toBe('preciser')
  })

  it('accepte un petit mot en trop dans un nom qui commence par un titre', () => {
    for (const [saisie, code] of [
      ['République de dominicaine', 'DO'], ['République de la Dominicaine', 'DO'], ['République de centrafricaine', 'CF'], ['Royaume d’Uni', 'GB'], ['Etats d’Unis', 'US'], ['Timor de l’Est', 'TL'],
    ] as const) {
      expect(verdict(saisie, 'pays', code), saisie).toBe('juste')
      for (const p of PAYS) if (p.code !== code) expect(verdict(saisie, 'pays', p.code), `${saisie} pour ${p.nom}`).not.toBe('juste')
    }
  })

  it('ne prend aucun nom officiel pour celui d’un autre pays', () => {
    const officiels = insee.filter(({ code, long }) => long && PAYS.some((p) => p.code === code))
    for (const { code, long } of officiels)
      for (const p of PAYS) if (p.code !== code) expect(verdict(long, 'pays', p.code), `${long} pour ${p.nom}`).not.toBe('juste')
    expect(officiels.filter(({ code, long }) => verdict(long, 'pays', code) === 'juste').length).toBeGreaterThan(175)
  })
})

describe('capitales écrites autrement', () => {
  it.each([
    ['Panama City', 'PA'], ['Ville de Panama', 'PA'], ['Mexico City', 'MX'], ['Luxembourg-Ville', 'LU'], ['Djibouti-ville', 'DJ'], ['la ville de Koweït', 'KW'], ['ville de Saint-Marin', 'SM'],
    ['Kuwait', 'KW'], ['Lapaz', 'BO'], ['la pase', 'BO'], ['Lecap', 'ZA'], ['le kap', 'ZA'],
  ])('accepte %s', (saisie, code) => expect(verdict(saisie, 'capitale', code)).toBe('juste'))

  it.each([
    ['Ville de Managua', 'PA'], ['Ville de Monaco', 'MX'], ['Hô Chi Minh-Ville', 'VN'], ['Ciudad de la Paz', 'BO'], ['la pas', 'BO'], ['Manama City', 'PA'],
  ])('refuse %s pour %s', (saisie, code) => expect(verdict(saisie, 'capitale', code)).toBe('faux'))

  it('accepte une bonne réponse suivie d’une précision sur le même pays', () => {
    for (const [saisie, nature, code, nom] of [
      ['Pays-Bas (Hollande)', 'pays', 'NL', 'Pays-Bas'], ['Royaume-Uni / Angleterre', 'pays', 'GB', 'Royaume-Uni'],
      ['Sucre ou La Paz', 'capitale', 'BO', 'Sucre et La Paz'], ['La Paz - Sucre', 'capitale', 'BO', 'La Paz et Sucre'],
    ] as const)
      expect(corriger(saisie, { nature, code }), saisie).toMatchObject({ type: 'juste', nom })
    for (const [saisie, code] of [['Pays-Bas (Belgique)', 'NL'], ['Pays-Bas ou Luxembourg', 'NL'], ['Hollande (Angleterre)', 'NL'], ['Niger ou Nigeria', 'NE'], ['Corée - Japon', 'KR']] as const)
      expect(verdict(saisie, 'pays', code), saisie).not.toBe('juste')
    expect(corrigerDrapeau('Pays-Bas (Hollande)', 'LU')).toMatchObject({ type: 'neutre', confusion: 'NL' })
  })

  it('accepte plusieurs noms ensemble, si chacun est juste', () => {
    for (const [saisie, nature, code, nom] of [
      ['Sucre et La Paz', 'capitale', 'BO', 'Sucre et La Paz'], ['Le Cap, Pretoria et Bloemfontein', 'capitale', 'ZA', 'Le Cap, Pretoria et Bloemfontein'],
      ['Tegucigalpa et Comayagüela', 'capitale', 'HN', 'Tegucigalpa et Comayagüela'], ['Birmanie (Myanmar)', 'pays', 'MM', 'Birmanie et Myanmar'],
    ] as const)
      expect(corriger(saisie, { nature, code }), saisie).toEqual({ type: 'juste', nom, faute: false })
    for (const [saisie, code] of [['Pretoria et Johannesburg', 'ZA'], ['Sucre et Lima', 'BO'], ['Amsterdam et La Haye', 'NL']] as const) expect(verdict(saisie, 'capitale', code), saisie).toBe('faux')
  })
})

describe('pièges', () => {
  it.each([
    ['Tanzani', 'CH'], ['usb', 'US'], ['Lagos', 'LA'], ['Paraguay', 'UY'], ['Guinée équatoriale', 'GN'], ['Suisse', 'SE'], ['Congo', 'KE'], ['zzz', 'FR'],
  ])('refuse %s pour %s', (saisie, code) => expect(verdict(saisie, 'pays', code)).toBe('faux'))

  it.each([
    ['pas', 'BO'], ['Mali', 'MV'], ['Malte', 'MV'], ['Cuba', 'SS'], ['Rome', 'TG'], ['Lomé', 'IT'], ['Kingston', 'VC'], ['Kingstown', 'JM'],
    ['Manama', 'PA'], ['Panama', 'BH'], ['Sydney', 'AU'], ['New York', 'US'], ['Istanbul', 'TR'], ['Rangoun', 'MM'], ['La Haye', 'NL'],
  ])('refuse la capitale %s pour %s', (saisie, code) => expect(verdict(saisie, 'capitale', code)).toBe('faux'))

  it('refuse les faux amis, avec une explication', () => {
    for (const [nom, nature, code] of [['Guyane', 'pays', 'GY'], ['Saint Martin', 'pays', 'SM'], ['Tasmanie', 'pays', 'TZ'], ['Bali', 'pays', 'ML'], ['Maroni', 'capitale', 'KM'], ['Timor occidental', 'pays', 'TL'], ['Macédoine du Sud', 'pays', 'MK']] as const)
      expect(corriger(nom, { nature, code }), nom).toMatchObject({ type: 'faux', message: expect.stringMatching(/\.$/) })
    expect(corriger('Guyane', { nature: 'pays', code: 'FR' })).toEqual({ type: 'faux' })
    // Chaque faux ami de la liste ressemble vraiment à une réponse, sinon il est inutile.
    for (const { nom } of FAUX_AMIS) {
      const utile = PAYS.some((p) => (['pays', 'capitale'] as const).some((nature) => (nature === 'pays' || p.capitales.length) && 'message' in corriger(nom, { nature, code: p.code })))
      expect(utile, nom).toBe(true)
    }
  })

  it('demande de préciser quand la réponse est incomplète, seulement pour le bon pays', () => {
    for (const [saisie, code] of [['Congo', 'CD'], ['le congo', 'CG'], ['Corée', 'KR'], ['Angleterre', 'GB'], ['GB', 'GB'], ['Hollande', 'NL'], ['Amérique', 'US'], ['Zaïre', 'CD']] as const)
      expect(verdict(saisie, 'pays', code), saisie).toBe('preciser')
    expect(verdict('Corée', 'pays', 'JP')).toBe('faux')
  })

  it('reconnaît ces noms avec une faute, et les noms écrits à moitié', () => {
    for (const [saisie, code] of [
      ['Grand Bretagne', 'GB'], ['Grande Bretange', 'GB'], ['Anglaterre', 'GB'], ['Hollade', 'NL'], ['America', 'US'],
      ['Arabie', 'SA'], ['Timor', 'TL'], ['Les Grenadines', 'VC'], ['dominicaine', 'DO'],
    ] as const)
      expect(corriger(saisie, { nature: 'pays', code }), saisie).toMatchObject({ type: 'preciser', message: expect.stringMatching(/\.$/) })
    expect(verdict('Mexique', 'pays', 'US')).toBe('faux')
    expect(verdict('Trinité', 'pays', 'TT')).toBe('juste')
  })

  it('signale une confusion entre le pays et sa capitale', () => {
    expect(verdict('Paris', 'pays', 'FR')).toBe('preciser')
    expect(verdict('France', 'capitale', 'FR')).toBe('preciser')
    expect(verdict('Sydney', 'pays', 'AU')).toBe('preciser')
    expect(verdict('Rome', 'pays', 'FR')).toBe('faux')
    expect(corriger('Paris', { nature: 'pays', code: 'FR' })).toMatchObject({ message: expect.stringContaining('sa capitale') })
    expect(corriger('Bloemfontein', { nature: 'pays', code: 'ZA' })).toMatchObject({ message: expect.stringContaining('une de ses capitales') })
  })

  it('ne place pas Mahé aux Maldives', () => {
    expect(corriger('Mahé', { nature: 'capitale', code: 'SC' })).toMatchObject({ type: 'faux', message: expect.stringContaining('Victoria') })
    expect(verdict('Mahé', 'capitale', 'MV')).not.toBe('juste')
  })

  it('explique les sièges de gouvernement, et ne pénalise pas Malabo', () => {
    expect(corriger('Abidjan', { nature: 'capitale', code: 'CI' })).toMatchObject({ type: 'faux', message: expect.stringContaining('Yamoussoukro') })
    expect(corriger('malabo', { nature: 'capitale', code: 'GQ' })).toMatchObject({ type: 'neutre' })
  })

  it('accepte chaque capitale d’un pays qui en a plusieurs', () => {
    for (const nom of ['Pretoria', 'Le Cap', 'Bloemfontein']) expect(verdict(nom, 'capitale', 'ZA')).toBe('juste')
    for (const nom of ['Sucre', 'La Paz']) expect(verdict(nom, 'capitale', 'BO')).toBe('juste')
    for (const nom of ['Gitega', 'Bujumbura']) expect(verdict(nom, 'capitale', 'BI')).toBe('juste')
  })

  it('donne un second essai quand il manque peu', () => {
    for (const [saisie, code] of [['Nigera', 'NE'], ['Slovanie', 'SK'], ['Irap', 'IQ'], ['Vietman', 'VN'], ['Espagnol', 'ES']] as const) expect(verdict(saisie, 'pays', code), saisie).toBe('presque')
  })

  it('ne pénalise pas une confusion entre deux drapeaux presque identiques', () => {
    for (const { codes, difference } of JUMEAUX)
      for (const [code, jumeau] of [codes, [...codes].reverse()]) {
        expect(corrigerDrapeau(paysDeCode(code!).nom, code!)).toMatchObject({ type: 'juste', faute: false })
        expect(corrigerDrapeau(paysDeCode(jumeau!).nom, code!)).toEqual({ type: 'neutre', confusion: jumeau, message: difference })
      }
    expect(corrigerDrapeau('roumani', 'TD').type).toBe('neutre')
    // Le joueur pense bien aux Pays-Bas, même s'il en donne une région ou la capitale.
    for (const saisie of ['Hollande', 'Amsterdam']) expect(corrigerDrapeau(saisie, 'LU')).toMatchObject({ type: 'neutre', confusion: 'NL' })
    expect(corrigerDrapeau('Hollande', 'NL').type).toBe('preciser')
    expect(corrigerDrapeau('Belgique', 'TD').type).toBe('faux')
    // Hors du jeu des drapeaux, la confusion reste une erreur.
    expect(verdict('Roumanie', 'pays', 'TD')).toBe('faux')
  })

  it('ne corrige pas une saisie vide', () => {
    for (const s of ['', '  ', '-', 'la']) expect(verdict(s, 'pays', 'FR')).toBe('vide')
  })
})
