/** Régions françaises dessinées loin de l'Europe. Les toucher montre la France, ce qui mérite un mot. */
const REGIONS: { nom: string; lieu: [number, number] }[] = [
  { nom: 'la Guyane', lieu: [-53.2, 3.9] },
  { nom: 'la Martinique', lieu: [-61, 14.7] },
  { nom: 'la Guadeloupe', lieu: [-61.5, 16.2] },
  { nom: 'La Réunion', lieu: [55.5, -21.1] },
  { nom: 'Mayotte', lieu: [45.1, -12.8] },
]

/** Le nom de la région d'outre-mer qui se trouve à cet endroit de la France, s'il y en a une. */
export function regionDOutreMer([lon, lat]: readonly [number, number]): string | undefined {
  const ecart = ([x, y]: [number, number]) => Math.hypot(x - lon, y - lat)
  return [...REGIONS].sort((a, b) => ecart(a.lieu) - ecart(b.lieu)).find(({ lieu }) => ecart(lieu) < 4)?.nom
}
