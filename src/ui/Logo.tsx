import { SITE } from '../config/site.ts'

/** Trois facettes blanches qui s'emboîtent : un morceau de carte à remplir. */
export function Logo() {
  return (
    <span className="logo">
      <svg viewBox="0 0 34 28" aria-hidden="true">
        <g fill="currentcolor" stroke="currentcolor" strokeWidth="3" strokeLinejoin="round">
          <path d="M2.500 25.500h12L8.500 14z" />
          <path d="M10.800 12h12.400L17 2.500z" />
          <path d="M19.500 25.500h12L25.500 14z" />
          <path d="M11.500 14.500h11L17 24.500z" fillOpacity="0.45" strokeOpacity="0" />
        </g>
      </svg>
      {SITE.nom}
    </span>
  )
}
