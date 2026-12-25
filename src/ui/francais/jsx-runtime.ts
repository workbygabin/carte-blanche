/** Le JSX de React, avec la ponctuation française en plus. Il est branché dans vite.config.ts. */
import * as react from 'react/jsx-runtime'
import { ponctuerBalise } from './ponctuer.ts'

export { Fragment } from 'react/jsx-runtime'
export const jsx: typeof react.jsx = (type, props, cle) => react.jsx(type, ponctuerBalise(props), cle)
export const jsxs: typeof react.jsxs = (type, props, cle) => react.jsxs(type, ponctuerBalise(props), cle)
