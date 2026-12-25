/** La même chose que jsx-runtime.ts, pour le serveur de développement. */
import * as react from 'react/jsx-dev-runtime'
import { ponctuerBalise } from './ponctuer.ts'

export { Fragment } from 'react/jsx-dev-runtime'
export const jsxDEV: typeof react.jsxDEV = (type, props, ...suite) => react.jsxDEV(type, ponctuerBalise(props), ...suite)
