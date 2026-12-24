import { Component, type ReactNode } from 'react'
import type { Stockage } from './stockage/stockage.ts'

/** Si un écran plante, on repart de l'accueil plutôt que d'une page blanche. */
export class Secours extends Component<{ stockage: Stockage; children: ReactNode }, { panne: boolean }> {
  override state = { panne: false }

  static getDerivedStateFromError() {
    return { panne: true }
  }

  repartir = async () => {
    const { stockage } = this.props
    // La partie en cours est peut-être la cause : ses réponses comptent, mais on ne la reprend pas.
    stockage.abandonner()
    await stockage.enregistrement()
    location.replace('#/')
    location.reload()
  }

  override render() {
    if (!this.state.panne) return this.props.children
    return (
      <main className="attente">
        <h1>Oups, le jeu a trébuché</h1>
        <p>Tes réponses sont enregistrées.</p>
        <button type="button" className="bouton" onClick={() => void this.repartir()}>
          Revenir à l’accueil
        </button>
      </main>
    )
  }
}
