/** Les points du jeu sont des kilomètres : « 1 250 km ». Dans le code, ils s'appellent encore « xp ». */
export const enKm = (points: number): string => `${points.toLocaleString('fr-FR')}\u00a0km`
