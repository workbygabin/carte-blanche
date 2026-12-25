<p align="center">
  <a href="https://workbygabin.github.io/carte-blanche/"><img src="docs/images/banniere.png" width="880" alt="Carte Blanche. Le monde à conquérir, pays par pays. Jouer."></a>
</p>

Carte Blanche est un jeu gratuit pour connaître les 195 pays du monde : leur drapeau, leur capitale et leur place sur la carte.
Une partie dure quelques minutes, sur téléphone, tablette ou ordinateur.

Pas de publicité, pas de compte à créer, rien à installer : **[ouvre le jeu](https://workbygabin.github.io/carte-blanche/)**, choisis un pseudo et joue.

<br>
<img src="docs/images/barre-1.png" width="260" alt="">

## Trois jeux

<table>
  <tr>
    <td width="33%"><img src="docs/images/drapeaux.png" alt="Le drapeau du Kenya et quatre pays au choix"></td>
    <td width="33%"><img src="docs/images/capitales.png" alt="La capitale du Kenya, avec quatre villes au choix"></td>
    <td width="33%"><img src="docs/images/localisation.png" alt="Une carte de l’Afrique de l’Est, avec quatre pays marqués A, B, C et D"></td>
  </tr>
  <tr>
    <td align="center"><strong>Drapeaux</strong><br>À quel pays appartient ce drapeau ?</td>
    <td align="center"><strong>Capitales</strong><br>La capitale d’un pays, et le pays d’une capitale.</td>
    <td align="center"><strong>Localisation</strong><br>Où se trouve ce pays ?</td>
  </tr>
</table>

Chaque jeu se joue avec le monde entier, ou un seul continent.

<br>
<img src="docs/images/barre-2.png" width="260" alt="">

## Connaître pour de bon

Un pays devient « Connu » après trois bonnes réponses, **trois jours différents**.

<p align="center">
  <img src="docs/images/etapes.png" width="720" alt="Les quatre étapes : Nouveau, En cours le premier jour, Presque le deuxième, Connu le troisième">
</p>

- **Découvrir.** La première fois, tu choisis entre quatre réponses.
- **Retrouver sans aide.** Ensuite, tu écris la réponse, ou tu montres le pays sur une carte sans aucun nom. Pour une capitale, il faut réussir dans les deux sens.
- **Réviser.** Un pays connu revient au bout d’une semaine, puis de plus en plus rarement. Si tu l’as oublié, il recule d’une étape.
- **Se tromper.** Le jeu montre la bonne réponse et le pays sur la carte, puis repose la question un peu plus loin.

Chaque partie est composée pour toi : ce qu’il est temps de réviser, ce que tu es en train d’apprendre, et huit nouveaux pays au plus. Elle compte de 12 à 25 questions, selon ton rythme.

<table>
  <tr>
    <td width="33%"><img src="docs/images/erreur.png" alt="Après une erreur : la capitale est Canberra, et Sydney se trouve bien en Australie"></td>
    <td width="33%"><img src="docs/images/fin.png" alt="Fin de partie : neuf pays ont avancé, dont trois sont connus"></td>
    <td width="33%"><img src="docs/images/progres.png" alt="La page Progrès : 32 % du monde connu, et une couleur par étape"></td>
  </tr>
  <tr>
    <td align="center">Une erreur, et son explication</td>
    <td align="center">Les pays qui ont avancé</td>
    <td align="center">Où tu en es, une couleur par étape</td>
  </tr>
</table>

<br>
<img src="docs/images/barre-3.png" width="260" alt="">

## Des réponses jugées avec bon sens

- **Les petites fautes sont pardonnées.** « bresil » est juste, et le jeu te montre « Brésil ».
- **Un autre nom juste est accepté.** « Beijing » reste « Beijing », avec une simple note : on dit aussi « Pékin ».
- **Deux pays ne se confondent pas.** « Nigeria » n’est pas « Niger ».
- **Même Monaco se touche du doigt.** Un point marque les plus petits pays. Si plusieurs pays sont sous ton doigt, la carte s’approche au lieu de choisir à ta place.
- **Au clavier aussi.** Sur ordinateur, tout se joue sans souris, même la carte.

Les 195 pays sont les 193 membres de l’ONU, le Vatican et la Palestine. Les autres territoires sont sur la carte, mais ne sont jamais demandés. Quand un pays a plusieurs capitales, elles sont toutes acceptées. Quand une capitale est disputée, elle n’est pas demandée.

<br>
<img src="docs/images/barre-4.png" width="260" alt="">

## Sur ton téléphone

Ajouté à l’écran d’accueil, le jeu s’ouvre comme une application.

- **iPhone et iPad** : dans Safari, touche « Partager », puis « Sur l’écran d’accueil ». Fais-le avant ta première partie, car cette version garde sa propre progression.
- **Android** : dans le menu de Chrome, touche « Ajouter à l’écran d’accueil ».

Ta progression reste sur ton appareil. Le jeu ne demande qu’un pseudo, n’envoie rien et ne contient aucun traceur. Plusieurs joueurs peuvent partager le même appareil. Pour en changer, « Garder une copie » puis « Ouvrir une copie » suffisent : rien n’est écrasé.

<br>
<img src="docs/images/barre-5.png" width="260" alt="">

## Comment c’est fait

- **Le site** est écrit avec React et TypeScript, sans serveur. Avant chaque mise en ligne, des centaines de tests vérifient les règles et rejouent des parties entières, aux formats téléphone, tablette et ordinateur.
- **La carte** est tracée avec D3, dans une projection qui respecte la taille réelle des pays.
- **Les noms et les capitales** sont comparés entre plusieurs sources, dont le ministère des Affaires étrangères et l’Insee.
- **La tortue** est modélisée en 3D dans Blender. Sa carapace est un globe.

Pour lancer le site chez toi ou corriger une donnée, tout est dans [DEVELOPPEMENT.md](DEVELOPPEMENT.md).

<br>
<img src="docs/images/barre-6.png" width="260" alt="">

## Versions

| Version | Date | En bref |
|---|---|---|
| **[V1.1](https://github.com/workbygabin/carte-blanche/releases/tag/v1.1)** | 25 décembre 2026 | Les premiers retours : le clavier s’ouvre seul, une réponse juste reste comme tu l’as écrite, chaque étape a sa couleur. |
| **[V1](https://github.com/workbygabin/carte-blanche/releases/tag/v1)** | 25 décembre 2026 | La première version jouable : trois jeux et 195 pays. |

Le second numéro change à chaque mise à jour, le premier à chaque grande étape. Dans le jeu, la page [Nouveautés](https://workbygabin.github.io/carte-blanche/#/nouveautes) donne le détail.

## Crédits

Cartes de Visionscarto et Natural Earth, drapeaux de country-flags et Wikimedia Commons, police Gabarito. Toutes les sources et leurs licences sont dans la page [Crédits](https://workbygabin.github.io/carte-blanche/#/credits) du jeu.
