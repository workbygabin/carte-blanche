import { surOrdinateur } from './surOrdinateur.ts'

/** Donne le focus sans faire défiler la page. Au doigt, le cadre du focus n'apprend rien au joueur : il reste invisible. */
export const prendreLeFocus = (element: HTMLElement | null) =>
  element?.focus({ preventScroll: true, ...(surOrdinateur() ? {} : { focusVisible: false }) })
