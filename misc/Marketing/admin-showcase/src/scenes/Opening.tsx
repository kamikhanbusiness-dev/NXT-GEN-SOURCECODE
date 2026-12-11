import { interpolate, useCurrentFrame, Easing } from 'remotion';
import { Database, Globe, LayoutDashboard, Lock, ShieldCheck, Sparkles, Zap } from 'lucide-react';
import type { SceneProps } from '../Showcase';
import { BrowserFrame } from '../BrowserFrame';
import { LogoMark } from '../Logo';
import { C, FONT, SHADOW, SUB_FONT, gradient } from '../theme';
import { Eyebrow, FadeUp, GradientText, IconBadge, Pop, Split, useEnter } from '../ui';
import { Badge, beat, Headline, useAt } from '../kit';

export const SPLASH_HIT = 40;

export function Splash({ duration }: SceneProps) {
  const frame = useCurrentFrame();
  const draw = interpolate(frame, [10, 38], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const word = useEnter(SPLASH_HIT - 2, 16);
  const cap = useEnter(SPLASH_HIT + 14, 18);
  const hit = interpolate(frame, [SPLASH_HIT, SPLASH_HIT + 6, SPLASH_HIT + 22], [1, 1.08, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const ring = interpolate(frame, [SPLASH_HIT, SPLASH_HIT + 40], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic) });
  const out = interpolate(frame, [duration - 20, duration], [1, 1.06], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 34, fontFamily: FONT, transform: `scale(${out})` }}>
      <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 34 }}>
        <div style={{ position: 'relative', width: 190, height: 190, transform: `scale(${hit})` }}>
          <div
            style={{
              position: 'absolute',
              inset: -40 - ring * 120,
              borderRadius: '50%',
              border: `3px solid ${C.logoBlue}`,
              opacity: (1 - ring) * 0.5,
            }}
          />
          <div style={{ position: 'absolute', inset: 0, borderRadius: 48, background: '#fff', boxShadow: SHADOW, display: 'grid', placeItems: 'center' }}>
            <LogoMark size={136} draw={draw} />
          </div>
        </div>
        <div style={{ opacity: word, transform: `translateX(${(1 - word) * -30}px)`, lineHeight: 1 }}>
          <div style={{ fontSize: 120, letterSpacing: -2, color: C.navy }}>
            <span style={{ fontWeight: 800 }}>NXT</span>
            <span style={{ fontWeight: 700, opacity: 0.72 }}>GEN</span>
          </div>
          <div style={{ marginTop: 10, fontSize: 30, fontWeight: 700, letterSpacing: 9, color: C.muted }}>AIR CONDITIONING</div>
        </div>
      </div>
      <div style={{ opacity: cap, transform: `translateY(${(1 - cap) * 16}px)` }}>
        <Eyebrow icon={Sparkles}>Website &amp; admin portal walkthrough</Eyebrow>
      </div>
    </div>
  );
}

export function Intro({ cues }: SceneProps) {
  const site = useAt(beat(cues, 'website', 40) - 8, 20);
  const admin = useAt(beat(cues, 'private admin portal', 90) - 8, 20);
  return (
    <Split
      left={
        <div style={{ display: 'flex', flexDirection: 'column', gap: 30, width: 700 }}>
          <FadeUp delay={4}>
            <Eyebrow icon={Sparkles}>Prepared for Ian · NXTGEN</Eyebrow>
          </FadeUp>
          <FadeUp delay={10}>
            <Headline size={84}>
              Your new website &amp; <GradientText>admin portal</GradientText>, explained.
            </Headline>
          </FadeUp>
          <FadeUp delay={22}>
            <p style={{ margin: 0, fontFamily: SUB_FONT, fontSize: 30, lineHeight: 1.45, color: C.muted }}>
              How customers find you, how quotes reach you, and how you run it all day to day.
            </p>
          </FadeUp>
        </div>
      }
      right={
        <>
          <div style={{ position: 'absolute', right: 30, top: 10, opacity: site, transform: `translateY(${(1 - site) * 60}px) rotate(${-3 + site}deg)` }}>
            <BrowserFrame width={720} url="nxtgen-aircon-website.onrender.com" shots={[{ src: 'site-home', at: 0 }]} delay={0} />
            <Badge color={C.red} solid style={{ position: 'absolute', top: -18, left: 24, fontSize: 18 }}>
              <Globe size={18} /> For customers
            </Badge>
          </div>
          <div style={{ position: 'absolute', left: 0, bottom: 0, opacity: admin, transform: `translateY(${(1 - admin) * 60}px)` }}>
            <BrowserFrame width={720} url="nxtgen-aircon-admin.onrender.com" shots={[{ src: 'dashboard', at: 0 }]} delay={0} />
            <Badge color={C.azure} solid style={{ position: 'absolute', top: -18, left: 24, fontSize: 18 }}>
              <Lock size={18} /> For you &amp; your team
            </Badge>
          </div>
        </>
      }
    />
  );
}

function Node({ icon, title, sub, color, at, x, y, glow }: { icon: typeof Globe; title: string; sub: string; color: string; at: number; x: number; y: number; glow: number }) {
  const p = useAt(at, 18);
  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: y,
        width: 420,
        padding: 30,
        borderRadius: 26,
        background: '#fff',
        border: `1px solid ${C.line}`,
        boxShadow: `${SHADOW}, 0 0 ${glow * 60}px ${color}55`,
        opacity: p,
        transform: `translateY(${(1 - p) * 40}px) scale(${0.92 + 0.08 * p + glow * 0.03})`,
        display: 'flex',
        flexDirection: 'column',
        gap: 16,
        fontFamily: FONT,
      }}
    >
      <IconBadge icon={icon} color={color} size={72} />
      <div style={{ fontSize: 36, fontWeight: 800, color: C.navy, letterSpacing: -0.8 }}>{title}</div>
      <div style={{ fontSize: 23, lineHeight: 1.4, color: C.muted, fontFamily: SUB_FONT }}>{sub}</div>
    </div>
  );
}

export function Build({ cues }: SceneProps) {
  const frame = useCurrentFrame();
  const tWeb = beat(cues, 'website your customers', 60);
  const tAdmin = beat(cues, 'admin portal', 110);
  const tEngine = beat(cues, 'secure engine', 170);
  const tLive = beat(cues, 'change something', 330);
  const flow = interpolate(frame, [tLive, tLive + 70], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.inOut(Easing.cubic) });
  const glow = (from: number, to: number) => interpolate(flow, [from, (from + to) / 2, to], [0, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const lines = useAt(tEngine + 10, 30);
  const live = useAt(tLive + 60, 16);
  // Admin (left) → engine (middle) → website (right)
  const Y = 520;
  const dot = (from: number, to: number, x1: number, x2: number) => {
    const p = interpolate(flow, [from, to], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
    if (p <= 0 || p >= 1) return null;
    return <div style={{ position: 'absolute', left: x1 + (x2 - x1) * p - 12, top: Y - 12, width: 24, height: 24, borderRadius: 99, background: gradient, boxShadow: `0 0 24px ${C.sky}` }} />;
  };
  return (
    <div style={{ position: 'absolute', inset: 0, fontFamily: FONT }}>
      <div style={{ position: 'absolute', top: 150, left: 0, right: 0, textAlign: 'center' }}>
        <FadeUp delay={4}>
          <Eyebrow icon={Database}>How it's built</Eyebrow>
        </FadeUp>
        <FadeUp delay={10} style={{ marginTop: 22 }}>
          <Headline size={66}>
            Three parts, <GradientText>one source of truth</GradientText>
          </Headline>
        </FadeUp>
      </div>
      {[
        [560, 750],
        [1170, 1360],
      ].map(([a, b], i) => (
        <div key={i} style={{ position: 'absolute', left: a, top: Y - 2, width: (b - a) * lines, height: 4, borderRadius: 4, background: `repeating-linear-gradient(90deg, ${C.sky} 0 14px, transparent 14px 24px)`, backgroundPosition: `${frame}px 0` }} />
      ))}
      {dot(0.05, 0.45, 560, 750)}
      {dot(0.5, 0.9, 1170, 1360)}
      <Node icon={LayoutDashboard} title="Admin portal" sub="Private. Only you and your team can sign in." color={C.azure} at={tAdmin} x={140} y={360} glow={glow(0, 0.35)} />
      <Node icon={ShieldCheck} title="Secure engine" sub="API + database: prices, services, reviews and every enquiry." color={C.navy} at={tEngine} x={750} y={360} glow={glow(0.3, 0.65)} />
      <Node icon={Globe} title="Website" sub="What customers see, on any phone or computer." color={C.red} at={tWeb} x={1360} y={360} glow={glow(0.6, 1)} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 760, display: 'flex', justifyContent: 'center', opacity: live, transform: `scale(${0.8 + 0.2 * live})` }}>
        <Pop>
          <Badge color={C.success} style={{ fontSize: 28, padding: '14px 28px', fontFamily: FONT }}>
            <Zap size={28} /> Save in the portal → live on the website in seconds. No developer needed.
          </Badge>
        </Pop>
      </div>
    </div>
  );
}