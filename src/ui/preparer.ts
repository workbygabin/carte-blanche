/** Garde les images en mémoire : une coupure de réseau n'arrête pas la partie. */
const pretes = new Map<string, HTMLImageElement>()

/** Charge des images d'avance, pour qu'elles s'affichent sans attendre. */
export function preparer(adresses: readonly string[]) {
  for (const adresse of adresses) {
    if (pretes.has(adresse)) continue
    const image = new Image()
    image.onerror = () => pretes.delete(adresse)
    image.src = adresse
    pretes.set(adresse, image)
  }
}
