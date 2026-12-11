import type { ReactNode } from 'react';
import { Img, interpolate, staticFile, useCurrentFrame, Easing } from 'remotion';
import { C } from './theme';
import { useEnter } from './ui';

/** Region of a screenshot as fractions of its width/height: [x, y, w, h]. */
export type Rect = [number, number, number, number];

export type Shot = {
  /** File in public/screens, without extension. */
  src: string;
  /** Frame (scene-local) this shot becomes visible. */
  at: number;
  /** Region to zoom into, and when. */
  zoom?: { rect: Rect; from: number; to: number };
  /** Highlight boxes drawn over the shot. */
  callouts?: { rect: Rect; at: number; label?: string }[];
};

const BAR = 44;
const EASE = Easing.inOut(Easing.cubic);

/** Browser window showing real product screenshots, with zoom-ins and callouts. */
export function BrowserFrame({
  shots,
  width,
  url,
  delay = 6,
  overlay,
}: {
  shots: Shot[];
  width: number;
  url: string;
  delay?: number;
  overlay?: ReactNode;
}) {
  const frame = useCurrentFrame();
  const enter = useEnter(delay, 20);
  // screenshots are 1600×1000
  const height = (width * 1000) / 1600;
  const current = [...shots].reverse().find((s) => frame >= s.at) ?? shots[0];

  return (
    <div
      style={{
        width,
        opacity: enter,
        transform: `perspective(2400px) translateY(${(1 - enter) * 80}px) rotateX(${(1 - enter) * 12}deg)`,
        borderRadius: 18,
        overflow: 'hidden',
        background: '#fff',
        border: `1px solid ${C.line}`,
        boxShadow: `0 50px 120px rgba(0,0,0,0.55), 0 0 80px ${C.azure}22`,
      }}
    >
      <div
        style={{
          height: BAR,
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '0 16px',
          background: '#1a2335',
        }}
      >
        {['#ff5f57', '#febc2e', '#28c840'].map((c) => (
          <span key={c} style={{ width: 13, height: 13, borderRadius: 99, background: c }} />
        ))}
        <div
          style={{
            marginLeft: 16,
            flex: 1,
            maxWidth: 560,
            height: 26,
            borderRadius: 8,
            background: 'rgba(255,255,255,0.08)',
            color: C.muted,
            fontSize: 15,
            display: 'flex',
            alignItems: 'center',
            padding: '0 12px',
          }}
        >
          {url}
        </div>
      </div>
      <div style={{ position: 'relative', width, height, overflow: 'hidden' }}>
        {shots.map((s) => (
          <ShotLayer key={s.src + s.at} shot={s} width={width} height={height} visible={s === current} />
        ))}
        {overlay}
      </div>
    </div>
  );
}

function ShotLayer({ shot, width, height, visible }: { shot: Shot; width: number; height: number; visible: boolean }) {
  const frame = useCurrentFrame();
  const fadeIn = interpolate(frame, [shot.at, shot.at + 10], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  if (!visible && frame < shot.at) return null;

  let scale = 1;
  let tx = 0;
  let ty = 0;
  if (shot.zoom) {
    const [x, y, w, h] = shot.zoom.rect;
    const p = interpolate(frame, [shot.zoom.from, shot.zoom.to], [0, 1], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
      easing: EASE,
    });
    const target = Math.min(1 / w, 1 / h);
    scale = 1 + (target - 1) * p;
    // keep the focus rect centred, but never show outside the screenshot
    const cx = (x + w / 2) * width;
    const cy = (y + h / 2) * height;
    const maxX = (width * scale - width) / 2;
    const maxY = (height * scale - height) / 2;
    tx = Math.max(-maxX, Math.min(maxX, (width / 2 - cx) * scale));
    ty = Math.max(-maxY, Math.min(maxY, (height / 2 - cy) * scale));
  }

  return (
    <div style={{ position: 'absolute', inset: 0, opacity: visible ? fadeIn : 0 }}>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          transform: `translate(${tx}px, ${ty}px) scale(${scale})`,
          transformOrigin: 'center center',
        }}
      >
        <Img src={staticFile(`screens/${shot.src}.jpg`)} style={{ width, height, display: 'block' }} />
        {shot.callouts?.map((c, i) => (
          <Callout key={i} rect={c.rect} at={c.at} label={c.label} width={width} height={height} scale={scale} />
        ))}
      </div>
    </div>
  );
}

function Callout({
  rect,
  at,
  label,
  width,
  height,
  scale,
}: {
  rect: Rect;
  at: number;
  label?: string;
  width: number;
  height: number;
  scale: number;
}) {
  const frame = useCurrentFrame();
  const p = useEnter(at, 14);
  if (frame < at) return null;
  const [x, y, w, h] = rect;
  const pulse = 0.5 + 0.5 * Math.sin((frame - at) / 7);
  return (
    <div
      style={{
        position: 'absolute',
        left: x * width - 6 / scale,
        top: y * height - 6 / scale,
        width: w * width + 12 / scale,
        height: h * height + 12 / scale,
        borderRadius: 10 / scale,
        border: `${3 / scale}px solid ${C.azure}`,
        boxShadow: `0 0 ${(18 + pulse * 18) / scale}px ${C.azure}aa`,
        opacity: p,
        transform: `scale(${1.08 - 0.08 * p})`,
      }}
    >
      {label && (
        <div
          style={{
            position: 'absolute',
            left: -3 / scale,
            top: -44 / scale,
            padding: `${6 / scale}px ${12 / scale}px`,
            borderRadius: 8 / scale,
            background: C.azure,
            color: C.navy,
            fontSize: 18 / scale,
            fontWeight: 800,
            whiteSpace: 'nowrap',
          }}
        >
          {label}
        </div>
      )}
    </div>
  );
}
