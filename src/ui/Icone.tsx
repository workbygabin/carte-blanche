const TRACES = {
  drapeau: <path d="M6 21V4.2M6 5.2c4-2.6 8 2.4 12.5 0v9c-4.5 2.5-8.5-2.5-12.5 0" />,
  capitale: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path
        fill="currentcolor"
        strokeWidth="1"
        d="m12 6.8 1.5 3.2 3.5.45-2.6 2.45.7 3.5L12 14.7l-3.1 1.7.7-3.5L7 10.45 10.5 10z"
      />
    </>
  ),
  localisation: (
    <>
      <path d="M12 21.2s-7-6.3-7-11.7a7 7 0 0 1 14 0c0 5.4-7 11.7-7 11.7z" />
      <circle cx="12" cy="9.7" r="2.2" />
    </>
  ),
  silhouette: (
    <path
      fill="currentcolor"
      d="M9.2 3.6 12 5.4l3.4-1.6 1.2 3 3.6 1.8-1.6 3.6 1 3.4-3.8 1.2-1.6 3.6-3.4-1.4-3.8.6-.6-4-2.8-2.4 2.4-2.8-.8-4.2 4-.4z"
    />
  ),
  mer: <path d="M3 7.5c3-2.6 6 2.6 9 0s6 2.6 9 0M3 12.5c3-2.6 6 2.6 9 0s6 2.6 9 0M3 17.5c3-2.6 6 2.6 9 0s6 2.6 9 0" />,
  france: <path d="m12.6 2.8 7.2 4.4-1.2 5.2 1 5.6-5 1.2-1.6 2-6.2-1.8.4-6.2-4-4.4 5.6-.6z" />,
  flamme: <path d="M12 2.8c.6 3.6 5.6 5.7 5.6 11a5.6 5.6 0 0 1-11.2 0c0-2.3 1.1-3.7 2.3-5 .3 1.5.9 2.3 1.8 2.7-.5-3.3.2-6.5 1.5-8.7z" />,
  trajet: (
    <>
      <circle cx="6" cy="18.5" r="2.4" />
      <path d="M8.6 18.5h7.2a3.4 3.4 0 0 0 0-6.8H8.4a3.3 3.3 0 0 1 0-6.6h6.2" />
      <path d="m13 2.4 2.9 2.7L13 7.8" />
    </>
  ),
  medaille: (
    <>
      <circle cx="12" cy="9" r="5.8" />
      <path d="m8.6 14-1.5 7.2 4.9-2.7 4.9 2.7-1.5-7.2" />
    </>
  ),
  defi: (
    <>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="4.6" />
      <circle cx="12" cy="12" r=".8" />
    </>
  ),
  globe: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c5 5 5 13 0 18-5-5-5-13 0-18" />
    </>
  ),
  retour: <path d="M14.5 5 7.5 12l7 7" />,
  suite: <path d="m9.5 5 7 7-7 7" />,
  fermer: <path d="M6 6l12 12M18 6 6 18" />,
  valide: <path d="m5 12.8 4.7 4.7L19.2 7.4" />,
  plus: <path d="M12 5.5v13M5.5 12h13" />,
  moins: <path d="M5.5 12h13" />,
  egal: <path d="M5.5 9.2h13M5.5 14.8h13" />,
  revoir: <path d="M19.5 12a7.5 7.5 0 1 1-2.4-5.5M19.7 3.6v4.2h-4.2" />,
  progres: <path d="M5 20v-6M12 20V5M19 20V10" />,
  amis: (
    <>
      <circle cx="9" cy="8.6" r="3.4" />
      <path d="M2.8 19.4c.9-3.4 3.2-5 6.2-5s5.3 1.6 6.2 5M15.6 5.5a3.4 3.4 0 0 1 0 6.2M17.6 14.8c1.9.7 3.1 2.2 3.7 4.6" />
    </>
  ),
  reglages: (
    <>
      <path d="M3.5 7.5h8M17.5 7.5h3M3.5 16.5h3M12.5 16.5h8" />
      <circle cx="14.5" cy="7.5" r="2.8" />
      <circle cx="9.5" cy="16.5" r="2.8" />
    </>
  ),
  profil: (
    <>
      <circle cx="12" cy="8.2" r="3.9" />
      <path d="M4.6 20.3c1.1-3.9 3.9-5.7 7.4-5.7s6.3 1.8 7.4 5.7" />
    </>
  ),
}

export type NomIcone = keyof typeof TRACES

export function Icone({ nom }: { nom: NomIcone }) {
  return (
    <svg className="icone" viewBox="0 0 24 24" aria-hidden="true">
      {TRACES[nom]}
    </svg>
  )
}
