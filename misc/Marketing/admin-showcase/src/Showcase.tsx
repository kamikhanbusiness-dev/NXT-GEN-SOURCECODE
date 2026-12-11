import type { ComponentType } from 'react';
import {
  AbsoluteFill,
  Html5Audio,
  Sequence,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
  Easing,
} from 'remotion';
import { C, FONT, SUB_FONT, SHADOW, gradient } from './theme';
import { OVERLAP } from './timing';
import { Lockup } from './Logo';
import { SCENES, SPLASH_HIT } from './scenes';

export type Cue = { text: string; start: number; end: number };
export type SceneTiming = { id: string; text: string; audio: string | null; frames: number; cues: Cue[] };
export type ShowcaseProps = { scenes: SceneTiming[] };
export type SceneProps = { duration: number; cues: Cue[] };

/** Scenes without the persistent logo header. */
const BARE = new Set(['splash', 'intro', 'outro']);

/** Voice starts once the cross-fade into the scene is halfway done. */
export const VOICE_DELAY = Math.round(OVERLAP / 2) + 4;
const MUSIC_BED = 0.08;
const MUSIC_OPEN = 0.3;

export function Showcase({ scenes }: ShowcaseProps) {
  const { durationInFrames } = useVideoConfig();
  let start = 0;
  const placed = scenes.map((s) => {
    const from = start;
    start += s.frames - OVERLAP;
    return { ...s, from };
  });
  const firstVoice = placed.find((s) => s.audio)?.from ?? 0;

  return (
    <AbsoluteFill style={{ background: C.bg, fontFamily: FONT, color: C.text }}>
      <Backdrop />
      {placed.map((s, i) => {
        const Scene = SCENES[s.id];
        return (
          <Sequence key={s.id} from={s.from} durationInFrames={s.frames} name={s.id}>
            <SceneTransition duration={s.frames} first={i === 0} last={i === placed.length - 1}>
              <Scene duration={s.frames} cues={s.cues} />
            </SceneTransition>
            {s.audio && (
              <Sequence from={VOICE_DELAY} name={`voice:${s.id}`}>
                <Html5Audio src={staticFile(s.audio)} />
              </Sequence>
            )}
            {s.id !== 'outro' && <Subtitles cues={s.cues} />}
            {i > 1 && (
              <Sequence durationInFrames={30} name="whoosh">
                <Html5Audio src={staticFile('sfx/whoosh.wav')} volume={0.22} />
              </Sequence>
            )}
          </Sequence>
        );
      })}

      <Sequence name="splash sfx" durationInFrames={150}>
        <Html5Audio src={staticFile('sfx/splash.wav')} volume={0.9} />
      </Sequence>

      <Sequence from={SPLASH_HIT} name="music">
        <Html5Audio
          src={staticFile('sfx/music.wav')}
          loop
          volume={(f) => {
            const g = f + SPLASH_HIT;
            return interpolate(
              g,
              [SPLASH_HIT, SPLASH_HIT + 30, firstVoice, firstVoice + 24, durationInFrames - 75, durationInFrames],
              [0, MUSIC_OPEN, MUSIC_OPEN, MUSIC_BED, MUSIC_BED * 1.6, 0],
              { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
            );
          }}
        />
      </Sequence>

      <Header scenes={placed} />
    </AbsoluteFill>
  );
}

/** Soft fade with a gentle lift-and-blur, like a camera easing between shots. */
export function SceneTransition({
  duration,
  first,
  last,
  children,
}: {
  duration: number;
  first: boolean;
  last: boolean;
  children: React.ReactNode;
}) {
  const frame = useCurrentFrame();
  const ease = Easing.inOut(Easing.cubic);
  const inP = first ? 1 : interpolate(frame, [0, OVERLAP], [0, 1], { extrapolateRight: 'clamp', easing: ease });
  const outP = last
    ? 0
    : interpolate(frame, [duration - OVERLAP, duration], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: ease });
  const drift = interpolate(frame, [0, duration], [1.015, 1]);
  return (
    <AbsoluteFill
      style={{
        opacity: inP * (1 - outP),
        filter: `blur(${(1 - inP) * 10 + outP * 10}px)`,
        transform: `translateY(${(1 - inP) * 30 - outP * 30}px) scale(${drift})`,
      }}
    >
      {children}
    </AbsoluteFill>
  );
}

/** Bright backdrop: white canvas, soft drifting brand-blue light and a faint grid. */
export function Backdrop() {
  const frame = useCurrentFrame();
  const t = frame / 30;
  const glow = (color: string, x: number, y: number, size: number, speed: number, phase: number, opacity: number) => (
    <div
      style={{
        position: 'absolute',
        left: x + Math.sin(t * speed + phase) * 100,
        top: y + Math.cos(t * speed * 0.8 + phase) * 70,
        width: size,
        height: size,
        borderRadius: '50%',
        background: color,
        filter: 'blur(160px)',
        opacity,
      }}
    />
  );
  return (
    <AbsoluteFill style={{ overflow: 'hidden', background: 'linear-gradient(180deg, #FFFFFF 0%, #F4F8FE 100%)' }}>
      {glow('#a9d4f0', -250, -300, 900, 0.2, 0, 0.45)}
      {glow('#cdf5f5', 1250, 450, 900, 0.16, 2, 0.5)}
      {glow('#f3c9cb', 600, 750, 700, 0.25, 4, 0.35)}
      <AbsoluteFill
        style={{
          backgroundImage: `linear-gradient(${C.line} 1px, transparent 1px), linear-gradient(90deg, ${C.line} 1px, transparent 1px)`,
          backgroundSize: '80px 80px',
          backgroundPosition: `${(frame * 0.25) % 80}px 0px`,
          opacity: 0.55,
          maskImage: 'radial-gradient(ellipse at center, black 20%, transparent 75%)',
        }}
      />
    </AbsoluteFill>
  );
}

/** Persistent logo + progress hairline during the feature scenes. */
export function Header({ scenes, bare = BARE }: { scenes: (SceneTiming & { from: number })[]; bare?: Set<string> }) {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const content = scenes.filter((s) => !bare.has(s.id));
  const first = content[0];
  const lastScene = content[content.length - 1];
  if (!first || !lastScene) return null;
  const end = lastScene.from + lastScene.frames;
  const opacity = interpolate(frame, [first.from, first.from + OVERLAP, end - OVERLAP, end], [0, 1, 1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  return (
    <AbsoluteFill style={{ opacity, pointerEvents: 'none', fontFamily: FONT }}>
      <div style={{ position: 'absolute', top: 52, left: 120 }}>
        <Lockup height={50} />
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 4, background: C.line }} />
      <div
        style={{
          position: 'absolute',
          left: 0,
          bottom: 0,
          height: 4,
          width: `${(frame / durationInFrames) * 100}%`,
          background: gradient,
        }}
      />
    </AbsoluteFill>
  );
}

/** Word-by-word subtitles, timed to pauses detected in the narration. */
export function Subtitles({ cues }: { cues: Cue[] }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = (frame - VOICE_DELAY) / fps;
  const cue = cues.find((c) => t >= c.start - 0.05 && t < c.end + 0.1);
  if (!cue) return null;

  const words = cue.text.split(' ');
  const total = words.reduce((n, w) => n + w.length + 1, 0);
  const span = Math.max(0.3, cue.end - cue.start - 0.15);
  let acc = 0;
  const local = t - cue.start;
  const enter = interpolate(local, [-0.05, 0.15], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const exit = interpolate(t, [cue.end - 0.02, cue.end + 0.1], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <div style={{ position: 'absolute', left: 0, right: 0, bottom: 58, display: 'flex', justifyContent: 'center' }}>
      <div
        style={{
          opacity: Math.min(enter, exit),
          transform: `translateY(${(1 - enter) * 10}px)`,
          maxWidth: 1300,
          padding: '14px 30px',
          borderRadius: 16,
          background: 'rgba(255, 255, 255, 0.86)',
          backdropFilter: 'blur(14px)',
          border: `1px solid ${C.line}`,
          boxShadow: SHADOW,
          fontFamily: SUB_FONT,
          fontSize: 34,
          fontWeight: 500,
          letterSpacing: -0.2,
          lineHeight: 1.3,
          textAlign: 'center',
        }}
      >
        {words.map((w, i) => {
          const at = (acc / total) * span;
          acc += w.length + 1;
          const lit = interpolate(local, [at - 0.04, at + 0.12], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
          return (
            <span key={i} style={{ color: lit > 0.5 ? C.navy : '#A3AFC2', transition: 'none' }}>
              {w}
              {i < words.length - 1 ? ' ' : ''}
            </span>
          );
        })}
      </div>
    </div>
  );
}
