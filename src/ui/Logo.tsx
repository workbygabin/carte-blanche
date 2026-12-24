import { SITE } from '../config/site.ts'

/** Une tortue dont la carapace est faite des trois crans : il en reste toujours un à gagner. */
export function Logo() {
  return (
    <span className="logo">
      <svg viewBox="0 0 39 24" aria-hidden="true">
        <g fill="currentcolor" stroke="currentcolor" strokeWidth="2.4" strokeLinejoin="round">
          <path d="M9.4 14.6L15.2 3.8L21 14.6zM17.4 2.4L29 2.4L23.2 13.2z" />
          <path d="M25.4 14.6L31.2 3.8L37 14.6z" opacity="0.5" />
          <path d="M1.6 8.8L6.1 8.2L6.8 13.8L2.3 13.9zM12.5 17.5L16.9 17.5L16.2 21.9L13.1 21.9zM29.5 17.5L33.9 17.5L33.2 21.9L30.1 21.9z" />
        </g>
      </svg>
      {SITE.nom}
    </span>
  )
}
