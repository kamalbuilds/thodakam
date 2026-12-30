'use client';
import { useEffect, useRef } from 'react';
import { levels } from './sound';

const COUNT = 16;

/** The running stitch on the red cloth is the sound meter: flat in silence, up with the voice you hear. */
export function Stitches() {
  const row = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let frame = 0;
    const draw = () => {
      const now = levels(COUNT);
      [...row.current!.children].forEach((s, i) => ((s as HTMLElement).style.transform = `scaleY(${0.1 + now[i] * 0.9})`));
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, []);
  return <span ref={row} aria-hidden="true" className="stitches">{Array.from({ length: COUNT }, (_, i) => <span key={i} />)}</span>;
}
