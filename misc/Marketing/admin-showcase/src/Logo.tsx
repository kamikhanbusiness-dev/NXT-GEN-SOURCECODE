import { interpolate, useCurrentFrame, Easing } from 'remotion';
import { C, FONT } from './theme';

/**
 * NXTGEN mark (same paths as the website / admin logo): red ribbon crossed by the blue double arrow.
 * `draw` (0 → 1) assembles it piece by piece for the splash.
 */
export function LogoMark({ size = 48, draw = 1 }: { size?: number; draw?: number }) {
  const seg = (from: number, to: number) =>
    interpolate(draw, [from, to], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic) });
  const red = seg(0, 0.45);
  const blue = seg(0.35, 0.8);
  const heads = seg(0.7, 1);
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} style={{ overflow: 'visible' }}>
      <path d="M8 40 L22 26" stroke={C.logoRed} strokeWidth="8" strokeLinecap="square" pathLength={1} strokeDasharray="1" strokeDashoffset={1 - red} />
      <path d="M26 22 L36 12" stroke={C.logoRed} strokeWidth="8" strokeLinecap="square" pathLength={1} strokeDasharray="1" strokeDashoffset={1 - red} />
      <path d="M33 6 L43 6 L43 16 Z" fill={C.logoRed} style={{ opacity: red, transformOrigin: '38px 11px', transform: `scale(${red})` }} />
      <path d="M13 13 L35 35" stroke="#fff" strokeWidth="12" pathLength={1} strokeDasharray="1" strokeDashoffset={1 - blue} />
      <path d="M13 13 L35 35" stroke={C.logoBlue} strokeWidth="7" pathLength={1} strokeDasharray="1" strokeDashoffset={1 - blue} />
      <path d="M6 6 L19 8 L8 19 Z" fill={C.logoBlue} style={{ opacity: heads, transformOrigin: '11px 11px', transform: `scale(${heads})` }} />
      <path d="M42 42 L29 40 L40 29 Z" fill={C.logoBlue} style={{ opacity: heads, transformOrigin: '37px 37px', transform: `scale(${heads})` }} />
    </svg>
  );
}

/** Mark on its white tile + NXTGEN wordmark and caption. */
export function Lockup({ height = 46, caption = 'Air Conditioning' }: { height?: number; caption?: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: height * 0.28, fontFamily: FONT }}>
      <div
        style={{
          width: height,
          height,
          borderRadius: height * 0.28,
          background: '#fff',
          display: 'grid',
          placeItems: 'center',
          boxShadow: '0 1px 2px rgba(15,23,42,0.12), 0 0 0 1px rgba(15,23,42,0.06)',
        }}
      >
        <LogoMark size={height * 0.72} />
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1 }}>
        <div style={{ fontSize: height * 0.5, color: C.navy, letterSpacing: -0.3 }}>
          <span style={{ fontWeight: 800 }}>NXT</span>
          <span style={{ fontWeight: 700, opacity: 0.75 }}>GEN</span>
        </div>
        <div style={{ marginTop: height * 0.08, fontSize: height * 0.2, fontWeight: 700, letterSpacing: height * 0.035, color: C.muted, textTransform: 'uppercase' }}>
          {caption}
        </div>
      </div>
    </div>
  );
}

export function useLogoDraw(from: number, to: number) {
  const frame = useCurrentFrame();
  return interpolate(frame, [from, to], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
}
