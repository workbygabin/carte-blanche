import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/gabarito'
import './styles/base.css'
import './styles/composants.css'
import './styles/pages.css'
import './styles/jeu.css'
import { suivreLesLiens } from './adresse.ts'
import { App } from './App.tsx'
import { creerCompte } from './compte/compte.ts'
import { FournirCompte } from './compte/contexte.tsx'
import { FournirEtat } from './etat.tsx'
import { Secours } from './Secours.tsx'
import { ouvrirStockage } from './stockage/stockage.ts'
import { demarrerSons } from './ui/sons.ts'
import { demarrerTheme } from './ui/theme.ts'

demarrerTheme()
demarrerSons()
suivreLesLiens()

const racine = document.getElementById('racine')
if (!racine) throw new Error('Élément #racine introuvable dans index.html')

const stockage = await ouvrirStockage()
const compte = creerCompte(stockage, () => import('./compte/nuage.ts'))
void compte.demarrer()
createRoot(racine).render(
  <StrictMode>
    <Secours stockage={stockage}>
      <FournirEtat stockage={stockage}>
        <FournirCompte compte={compte}>
          <App />
        </FournirCompte>
      </FournirEtat>
    </Secours>
  </StrictMode>,
)
