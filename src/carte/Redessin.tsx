import { useLayoutEffect, useRef } from 'react'

/**
 * Fait redessiner toute la carte quand `pour` change. Sur iPhone, Safari oublie sinon une partie d'une grande forme
 * qui vient d'apparaître : le pays choisi ne se colore qu'à moitié. Ce rectangle invisible couvre la carte,
 * et change à peine d'opacité au même moment.
 */
export function Redessin({ pour }: { pour: string | undefined }) {
  const rect = useRef<SVGRectElement>(null)
  const passage = useRef(0)
  useLayoutEffect(() => {
    rect.current?.setAttribute('fill-opacity', ++passage.current % 2 ? '0.002' : '0')
  }, [pour])
  return <rect ref={rect} className="redessin" width="100%" height="100%" fillOpacity="0" />
}
