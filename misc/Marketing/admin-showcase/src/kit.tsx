/** Building blocks for the recreated admin UI moments (dialogs, cards, typing, cursor). */
import type { CSSProperties, ReactNode } from 'react';
import { interpolate, useCurrentFrame, Easing } from 'remotion';
import { C, FONT, SHADOW, SUB_FONT } from './theme';
import { useEnter } from './ui';

/** Admin-portal styled surface (white card, hairline border, soft shadow). */
export function Panel({ children, style, delay = 0 }: { children: ReactNode; style?: CSSProperties; delay?: number }) {
  const p = useEnter(delay, 16);
  return (
    <div
      style={{
        background: '#fff',
        border: `1px solid ${C.line}`,
        borderRadius: 18,
        boxShadow: SHADOW,
        opacity: p,
        transform: `translateY(${(1 - p) * 40}px) scale(${0.97 + 0.03 * p})`,
        fontFamily: SUB_FONT,
        color: C.navy,
        ...style,
      }}
    >
      {children}
    </div>
  );
}

/** Text that types itself in from `from` at `cps` characters per second. */
export function Typed({ text, from, cps = 28, caret = true }: { text: string; from: number; cps?: number; caret?: boolean }) {
  const frame = useCurrentFrame();
  const n = Math.max(0, Math.floor(((frame - from) / 30) * cps));
  const done = n >= text.length;
  const blink = Math.floor(frame / 15) % 2 === 0;
  return (
    <span>
      {text.slice(0, n)}
      {caret && frame >= from && !done && blink && <span style={{ color: C.azure }}>|</span>}
    </span>
  );
}

export function Field({ label, children, focus = false, style }: { label: string; children: ReactNode; focus?: boolean; style?: CSSProperties }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, ...style }}>
      <div style={{ fontSize: 17, fontWeight: 600, color: C.navy }}>{label}</div>
      <div
        style={{
          minHeight: 48,
          padding: '11px 14px',
          borderRadius: 10,
          border: `1.5px solid ${focus ? C.azure : C.line}`,
          boxShadow: focus ? `0 0 0 4px ${C.azure}22` : 'none',
          fontSize: 18,
          color: C.navy,
          background: '#fff',
          display: 'flex',
          alignItems: 'center',
          gap: 10,
        }}
      >
        {children}
      </div>
    </div>
  );
}

export function Badge({ children, color = C.azure, solid = false, style }: { children: ReactNode; color?: string; solid?: boolean; style?: CSSProperties }) {
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        padding: '4px 12px',
        borderRadius: 999,
        fontSize: 15,
        fontWeight: 700,
        color: solid ? '#fff' : color,
        background: solid ? color : `${color}14`,
        border: `1px solid ${color}40`,
        fontFamily: SUB_FONT,
        whiteSpace: 'nowrap',
        ...style,
      }}
    >
      {children}
    </span>
  );
}

export function Button({ children, primary = true, pressed = 0, style }: { children: ReactNode; primary?: boolean; pressed?: number; style?: CSSProperties }) {
  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 10,
        padding: '12px 22px',
        borderRadius: 10,
        fontSize: 18,
        fontWeight: 700,
        fontFamily: SUB_FONT,
        color: primary ? '#fff' : C.navy,
        background: primary ? C.azure : '#fff',
        border: primary ? 'none' : `1.5px solid ${C.line}`,
        boxShadow: primary ? `0 8px 20px ${C.azure}40` : 'none',
        transform: `scale(${1 - pressed * 0.06})`,
        ...style,
      }}
    >
      {children}
    </div>
  );
}

/** Pointer that glides through `path` ({x, y, at}) and ripples on each `click` frame. */
export function Pointer({ path, clicks = [] }: { path: { x: number; y: number; at: number }[]; clicks?: number[] }) {
  const frame = useCurrentFrame();
  if (frame < path[0].at - 6) return null;
  const ease = Easing.inOut(Easing.cubic);
  const at = path.map((p) => p.at);
  const x = interpolate(frame, at, path.map((p) => p.x), { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: ease });
  const y = interpolate(frame, at, path.map((p) => p.y), { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: ease });
  const appear = interpolate(frame, [path[0].at - 6, path[0].at], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const click = clicks.find((c) => frame >= c && frame < c + 18);
  const r = click !== undefined ? (frame - click) / 18 : 0;
  return (
    <div style={{ position: 'absolute', left: x, top: y, pointerEvents: 'none', opacity: appear, zIndex: 50 }}>
      {click !== undefined && (
        <div
          style={{
            position: 'absolute',
            left: -30 * r - 4,
            top: -30 * r - 4,
            width: 60 * r + 8,
            height: 60 * r + 8,
            borderRadius: '50%',
            border: `3px solid ${C.azure}`,
            opacity: 1 - r,
          }}
        />
      )}
      <svg width="34" height="34" viewBox="0 0 24 24" style={{ filter: 'drop-shadow(0 4px 8px rgba(0,0,0,0.3))', transform: `scale(${click !== undefined && r < 0.3 ? 0.88 : 1})` }}>
        <path d="M4 2 L4 19 L8.5 14.8 L11.6 21.5 L14.4 20.2 L11.4 13.7 L17.5 13.4 Z" fill="#fff" stroke={C.navy} strokeWidth="1.5" strokeLinejoin="round" />
      </svg>
    </div>
  );
}

/** Counts from `from` to `to` (GBP) between two frames. */
export function Money({ value, start, end, style }: { value: number; start: number; end: number; style?: CSSProperties }) {
  const frame = useCurrentFrame();
  const v = interpolate(frame, [start, end], [0, value], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic) });
  return <span style={{ fontVariantNumeric: 'tabular-nums', ...style }}>£{(Math.round(v / 50) * 50).toLocaleString('en-GB')}</span>;
}

/** Big headline used by centred scenes. */
export function Headline({ children, size = 76, style }: { children: ReactNode; size?: number; style?: CSSProperties }) {
  return (
    <h1 style={{ margin: 0, fontFamily: FONT, fontSize: size, lineHeight: 1.06, fontWeight: 800, letterSpacing: -2.2, color: C.navy, ...style }}>
      {children}
    </h1>
  );
}

/**
 * Scene frame at which `phrase` is spoken, from the aligned captions (estimated within a cue by
 * character position). Falls back to `fallback` when there is no voice-over yet.
 */
export function beat(cues: { text: string; start: number; end: number }[], phrase: string, fallback: number, voiceDelay = 10) {
  const p = phrase.toLowerCase();
  const cue = cues.find((c) => c.text.toLowerCase().includes(p));
  if (!cue) return fallback;
  const i = cue.text.toLowerCase().indexOf(p);
  const t = cue.start + ((cue.end - cue.start) * i) / Math.max(1, cue.text.length);
  return Math.round(voiceDelay + t * 30);
}

/** 0 → 1 as `frame` passes `at`, for staged reveals keyed to the narration. */
export function useAt(at: number, len = 14) {
  const frame = useCurrentFrame();
  return interpolate(frame, [at, at + len], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic) });
}
