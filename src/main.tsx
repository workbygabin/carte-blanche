import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/gabarito'
import './styles/base.css'
import './styles/composants.css'
import './styles/pages.css'
import './styles/jeu.css'
import { App } from './App.tsx'
import { FournirEtat } from './etat.tsx'
import { Secours } from './Secours.tsx'
import { ouvrirStockage } from './stockage/stockage.ts'

const racine = document.getElementById('racine')
if (!racine) throw new Error('Élément #racine introuvable dans index.html')

const stockage = await ouvrirStockage()
createRoot(racine).render(
  <StrictMode>
    <Secours stockage={stockage}>
      <FournirEtat stockage={stockage}>
        <App />
      </FournirEtat>
    </Secours>
  </StrictMode>,
)
