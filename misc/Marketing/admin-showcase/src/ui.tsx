import type { CSSProperties, ReactNode } from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig, Easing } from 'remotion';
import type { LucideIcon } from 'lucide-react';
import { C, FONT, SHADOW, gradient } from './theme';

/** 0 → 1 spring that starts at `delay` frames. */
export function useEnter(delay = 0, damping = 18) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: frame - delay, fps, config: { damping, mass: 0.8 } });
}

/** Linear-eased 0 → 1 progress between two frames. */
export function useProgress(from: number, to: number) {
  const frame = useCurrentFrame();
  return interpolate(frame, [from, to], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });
}

export function FadeUp({
  delay = 0,
  distance = 40,
  children,
  style,
}: {
  delay?: number;
  distance?: number;
  children: ReactNode;
  style?: CSSProperties;
}) {
  const p = useEnter(delay);
  return (
    <div style={{ opacity: p, transform: `translateY(${(1 - p) * distance}px)`, ...style }}>
      {children}
    </div>
  );
}

export function Pop({
  delay = 0,
  children,
  style,
}: {
  delay?: number;
  children: ReactNode;
  style?: CSSProperties;
}) {
  const p = useEnter(delay, 12);
  return (
    <div style={{ opacity: Math.min(1, p * 1.5), transform: `scale(${0.6 + 0.4 * p})`, ...style }}>
      {children}
    </div>
  );
}

export function Eyebrow({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 12,
        padding: '10px 20px',
        borderRadius: 999,
        background: `${C.azure}10`,
        border: `1px solid ${C.azure}30`,
        color: C.azure,
        fontSize: 20,
        fontWeight: 700,
        letterSpacing: 2.5,
        textTransform: 'uppercase',
      }}
    >
      <Icon size={24} strokeWidth={2.4} />
      {children}
    </div>
  );
}

export function GradientText({ children }: { children: ReactNode }) {
  return (
    <span
      style={{
        background: gradient,
        WebkitBackgroundClip: 'text',
        backgroundClip: 'text',
        color: 'transparent',
      }}
    >
      {children}
    </span>
  );
}

/** Left-column scene header: module pill, headline, supporting bullets. */
export function SceneHeader({
  icon,
  eyebrow,
  title,
  bullets,
  bulletStart = 30,
}: {
  icon: LucideIcon;
  eyebrow: string;
  title: ReactNode;
  bullets: string[];
  bulletStart?: number;
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 32, width: 640 }}>
      <FadeUp delay={4}>
        <Eyebrow icon={icon}>{eyebrow}</Eyebrow>
      </FadeUp>
      <FadeUp delay={10}>
        <h1 style={{ margin: 0, fontSize: 74, lineHeight: 1.06, fontWeight: 700, letterSpacing: -2.2, color: C.navy }}>
          {title}
        </h1>
      </FadeUp>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 18, marginTop: 8 }}>
        {bullets.map((b, i) => (
          <FadeUp key={b} delay={bulletStart + i * 12} distance={24}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16, fontSize: 30, color: C.muted }}>
              <span
                style={{ width: 10, height: 10, borderRadius: 99, background: gradient, flexShrink: 0 }}
              />
              {b}
            </div>
          </FadeUp>
        ))}
      </div>
    </div>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return (
    <div
      style={{
        background: C.card,
        border: `1px solid ${C.line}`,
        borderRadius: 24,
        boxShadow: SHADOW,
        ...style,
      }}
    >
      {children}
    </div>
  );
}

export function Chip({
  children,
  color = C.azure,
  style,
}: {
  children: ReactNode;
  color?: string;
  style?: CSSProperties;
}) {
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 8,
        padding: '6px 14px',
        borderRadius: 999,
        fontSize: 20,
        fontWeight: 700,
        color,
        background: `${color}12`,
        border: `1px solid ${color}40`,
        ...style,
      }}
    >
      {children}
    </span>
  );
}

export function IconBadge({
  icon: Icon,
  color = C.azure,
  size = 64,
}: {
  icon: LucideIcon;
  color?: string;
  size?: number;
}) {
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.3,
        display: 'grid',
        placeItems: 'center',
        background: `${color}12`,
        border: `1px solid ${color}33`,
        color,
        flexShrink: 0,
      }}
    >
      <Icon size={size * 0.5} strokeWidth={2.2} />
    </div>
  );
}

/** Standard two-column feature layout. */
export function Split({ left, right }: { left: ReactNode; right: ReactNode }) {
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 120px 110px',
        fontFamily: FONT,
        color: C.text,
      }}
    >
      {left}
      <div style={{ width: 960, height: 760, position: 'relative' }}>{right}</div>
    </div>
  );
}
