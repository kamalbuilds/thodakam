const P = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

export const Mic = ({ size = 22 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...P}>
    <rect x="9" y="3" width="6" height="11" rx="3" />
    <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
  </svg>
);
export const Phone = ({ size = 22, down = false }: { size?: number; down?: boolean }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...P} style={down ? { rotate: '135deg' } : undefined}>
    <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A15 15 0 0 1 3 6a2 2 0 0 1 2-2" />
  </svg>
);
const icon = (d: string) =>
  function Icon({ size = 22 }: { size?: number }) {
    return <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...P}><path d={d} /></svg>;
  };
export const Send = icon('M12 20V4M5 11l7-7 7 7');
export const Plus = icon('M12 5v14M5 12h14');
export const Menu = icon('M4 7h16M4 12h16M4 17h16');
export const Close = icon('M6 6l12 12M18 6L6 18');
export const Play = icon('M8 5l11 7-11 7z');
export const Sound = icon('M4 10v4h4l5 4V6L8 10zM17 9a4.5 4.5 0 0 1 0 6');
export const Muted = icon('M4 10v4h4l5 4V6L8 10zM17 10l4 4M21 10l-4 4');
export const Chart = icon('M5 12l4 4L19 6M5 20h14');
