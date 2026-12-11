import { interpolate, useCurrentFrame } from 'remotion';
import { Calculator, Check, Save, Sigma, Zap } from 'lucide-react';
import type { SceneProps } from '../Showcase';
import { BrowserFrame } from '../BrowserFrame';
import { C, FONT, MONO, SHADOW, SUB_FONT, gradient } from '../theme';
import { Eyebrow, FadeUp, GradientText, SceneHeader, Split } from '../ui';
import { Badge, beat, Button, Headline, Panel, Pointer, useAt } from '../kit';

/** Live prices from the admin's quote estimator (wall-mounted split, per indoor unit). */
const WALL: [string, number, number][] = [
  ['2.0 kW', 750, 1050],
  ['2.5 kW', 800, 1150],
  ['3.5 kW', 950, 1350],
  ['5.0 kW', 1300, 1800],
  ['7.1 kW', 1850, 2500],
];

function Cell({ children, hi = false, focus = false }: { children: React.ReactNode; hi?: boolean; focus?: boolean }) {
  return (
    <div
      style={{
        padding: '8px 12px',
        borderRadius: 9,
        border: `1.5px solid ${focus ? C.azure : hi ? C.red : C.line}`,
        boxShadow: focus ? `0 0 0 4px ${C.azure}22` : 'none',
        background: hi ? `${C.red}0c` : '#fff',
        fontFamily: MONO,
        fontSize: 18,
        minWidth: 92,
        textAlign: 'right',
      }}
    >
      {children}
    </div>
  );
}

export function Estimator({ cues }: SceneProps) {
  const frame = useCurrentFrame();
  const units = beat(cues, 'unit type', 70);
  const factors = beat(cues, 'factors', 220);
  const min = beat(cues, 'minimum installation', 290);
  const edit = beat(cues, 'change a number', 400);
  const save = beat(cues, 'press save', 440);
  const panel = useAt(units - 10, 18);
  const minP = useAt(min, 14);
  const saved = useAt(save + 8, 12);
  const editing = frame >= edit && frame < save;
  const newVal = frame >= edit + 12 ? 995 : 950;
  return (
    <Split
      left={
        <SceneHeader
          icon={Calculator}
          eyebrow="Quote estimator"
          title={
            <>
              You set the prices. <GradientText>The website follows.</GradientText>
            </>
          }
          bullets={['Unit prices by type and size', 'System, pipework and add-ons', 'Commercial and replacement factors', 'Minimum install price: £1,600']}
          bulletStart={units}
        />
      }
      right={
        <>
          <div style={{ opacity: 1 - 0.6 * panel }}>
            <BrowserFrame width={960} url="nxtgen-aircon-admin.onrender.com/quote-estimator" shots={[{ src: 'estimator', at: 0 }]} />
          </div>
          <Panel style={{ position: 'absolute', left: 60, right: 60, top: 40, padding: 30, display: 'flex', flexDirection: 'column', gap: 16, opacity: panel, transform: `translateY(${(1 - panel) * 50}px)` }}>
            <div style={{ display: 'flex', alignItems: 'center' }}>
              <div>
                <div style={{ fontFamily: FONT, fontSize: 26, fontWeight: 800 }}>Unit types · Wall-mounted split</div>
                <div style={{ fontSize: 16, color: C.muted }}>Price per indoor unit, lowest and highest (visitors see a range)</div>
              </div>
              <Button pressed={interpolate(frame, [save, save + 4, save + 10], [0, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })} style={{ marginLeft: 'auto', background: saved > 0 ? C.success : C.azure, fontSize: 17 }}>
                {saved > 0 ? <Check size={18} /> : <Save size={18} />} {saved > 0 ? 'Saved' : 'Save'}
              </Button>
            </div>
            {WALL.map(([kw, lo, hi], i) => (
              <div key={kw} style={{ display: 'flex', alignItems: 'center', gap: 14, fontSize: 19, opacity: useAt(units + i * 6, 10) }}>
                <span style={{ width: 110, fontWeight: 700 }}>{kw}</span>
                <Cell focus={i === 2 && editing}>£{(i === 2 ? newVal : lo).toLocaleString('en-GB')}</Cell>
                <span style={{ color: C.muted }}>to</span>
                <Cell>£{hi.toLocaleString('en-GB')}</Cell>
              </div>
            ))}
            <div style={{ display: 'flex', gap: 14, marginTop: 6, opacity: useAt(factors, 12) }}>
              {[
                ['Commercial factor', '× 1.12'],
                ['Replacement factor', '× 0.95'],
                ['Pipework 6–15 m', '£250 – £450'],
              ].map(([k, v]) => (
                <div key={k} style={{ flex: 1, padding: '12px 14px', borderRadius: 12, background: C.ice, fontSize: 16 }}>
                  <div style={{ color: C.muted }}>{k}</div>
                  <b style={{ fontFamily: MONO, fontSize: 19 }}>{v}</b>
                </div>
              ))}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '14px 18px', borderRadius: 14, border: `2px solid ${minP > 0.5 ? C.red : C.line}`, background: `${C.red}${minP > 0.5 ? '0c' : '00'}`, opacity: 0.4 + 0.6 * minP, transform: `scale(${1 + 0.03 * Math.sin(minP * Math.PI)})` }}>
              <b style={{ fontSize: 20 }}>Minimum installation price</b>
              <span style={{ marginLeft: 'auto', fontFamily: FONT, fontSize: 30, fontWeight: 800, color: C.red }}>£1,600</span>
            </div>
          </Panel>
          <Pointer
            path={[
              { x: 500, y: 700, at: edit - 24 },
              { x: 250, y: 320, at: edit },
              { x: 250, y: 320, at: save - 22 },
              { x: 800, y: 110, at: save },
            ]}
            clicks={[edit, save]}
          />
          <div style={{ position: 'absolute', left: 60, bottom: 0, opacity: saved, transform: `translateY(${(1 - saved) * 20}px)` }}>
            <Badge color={C.success} style={{ fontSize: 20, padding: '10px 18px', background: '#fff', boxShadow: SHADOW }}>
              <Zap size={20} /> Live on the website in seconds
            </Badge>
          </div>
        </>
      }
    />
  );
}

function Block({ at, title, sub, color = C.azure, wide = false }: { at: number; title: string; sub: string; color?: string; wide?: boolean }) {
  const p = useAt(at, 14);
  return (
    <div
      style={{
        padding: '22px 24px',
        borderRadius: 20,
        background: '#fff',
        border: `2px solid ${color}40`,
        boxShadow: SHADOW,
        minWidth: wide ? 300 : 230,
        opacity: p,
        transform: `translateY(${(1 - p) * 30}px) scale(${0.9 + 0.1 * p})`,
        fontFamily: SUB_FONT,
      }}
    >
      <div style={{ fontFamily: FONT, fontSize: 26, fontWeight: 800, color }}>{title}</div>
      <div style={{ fontSize: 18, color: C.muted, marginTop: 4, lineHeight: 1.35 }}>{sub}</div>
    </div>
  );
}

function Op({ at, children }: { at: number; children: React.ReactNode }) {
  const p = useAt(at, 10);
  return <div style={{ fontFamily: FONT, fontSize: 54, fontWeight: 800, color: C.muted, opacity: p, transform: `scale(${0.6 + 0.4 * p})` }}>{children}</div>;
}

export function Formula({ cues }: SceneProps) {
  const room = beat(cues, 'for each room', 60);
  const unit = beat(cues, 'price of the right unit', 130);
  const sys = beat(cues, 'system cost', 190);
  const mult = beat(cues, 'multiply', 250);
  const round = beat(cues, 'round it off', 330);
  const min = beat(cues, 'never go below', 360);
  const range = beat(cues, 'sees a range', 430);
  const res = useAt(range, 16);
  return (
    <div style={{ position: 'absolute', inset: 0, fontFamily: FONT }}>
      <div style={{ position: 'absolute', top: 140, left: 0, right: 0, textAlign: 'center' }}>
        <FadeUp delay={4}>
          <Eyebrow icon={Sigma}>The price formula</Eyebrow>
        </FadeUp>
        <FadeUp delay={10} style={{ marginTop: 20 }}>
          <Headline size={60}>
            How the instant price is <GradientText>worked out</GradientText>
          </Headline>
        </FadeUp>
      </div>
      <div style={{ position: 'absolute', top: 360, left: 90, right: 90, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 22 }}>
        <Block at={room} title="Each room" sub="Size, sun & insulation → cooling power (kW)" />
        <Op at={unit}>→</Op>
        <Block at={unit} title="Unit price" sub="The right size of your chosen unit type" />
        <Op at={sys}>+</Op>
        <Block at={sys} title="System & extras" sub="System cost, pipework, options" />
      </div>
      <div style={{ position: 'absolute', top: 580, left: 90, right: 90, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 22 }}>
        <Op at={mult}>×</Op>
        <Block at={mult} title="Factors" sub="Home or business · new or replacement" color={C.navy} />
        <Op at={round}>→</Op>
        <Block at={round} title="Round" sub="To a tidy figure" color={C.navy} />
        <Op at={min}>≥</Op>
        <Block at={min} title="£1,600" sub="Your minimum install price" color={C.red} />
      </div>
      <div style={{ position: 'absolute', top: 800, left: 0, right: 0, display: 'flex', justifyContent: 'center', opacity: res, transform: `translateY(${(1 - res) * 30}px)` }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 26, padding: '20px 36px', borderRadius: 24, background: C.navy, color: '#fff', boxShadow: SHADOW }}>
          <span style={{ fontSize: 22, color: '#9fc4e6', fontFamily: SUB_FONT }}>Sarah's 2-room multi-split:</span>
          <span style={{ fontSize: 44, fontWeight: 800 }}>£3,000 – £4,150</span>
          <span style={{ fontSize: 20, padding: '8px 16px', borderRadius: 999, background: gradient, fontFamily: SUB_FONT, fontWeight: 700 }}>Fixed price confirmed at survey</span>
        </div>
      </div>
    </div>
  );
}
