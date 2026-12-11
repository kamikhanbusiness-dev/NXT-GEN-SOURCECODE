import { Img, staticFile } from 'remotion';
import { Camera, HelpCircle, MapPin, PenSquare, ScrollText, Settings2, ShieldCheck, Star, Users, Wrench } from 'lucide-react';
import type { SceneProps } from '../Showcase';
import { BrowserFrame } from '../BrowserFrame';
import { C, FONT, SHADOW, SUB_FONT } from '../theme';
import { Eyebrow, FadeUp, GradientText, SceneHeader, Split } from '../ui';
import { Badge, beat, Headline, useAt } from '../kit';

function Tile({ src, label, icon: Icon, at }: { src: string; label: string; icon: typeof Star; at: number }) {
  const p = useAt(at, 16);
  return (
    <div style={{ width: 520, opacity: p, transform: `translateY(${(1 - p) * 40}px) scale(${0.92 + 0.08 * p})` }}>
      <div style={{ borderRadius: 16, overflow: 'hidden', border: `1px solid ${C.line}`, boxShadow: SHADOW, background: '#fff' }}>
        <Img src={staticFile(`screens/thumbs/${src}.jpg`)} style={{ width: 520, height: 325, display: 'block' }} />
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 14, fontFamily: FONT, fontSize: 26, fontWeight: 800, color: C.navy }}>
        <Icon size={26} color={C.azure} /> {label}
      </div>
    </div>
  );
}

export function Cms({ cues }: SceneProps) {
  const a = beat(cues, 'site settings', 90);
  const b = beat(cues, 'services and prices', 150);
  const c = beat(cues, 'job photos', 200);
  const d = beat(cues, 'service areas', 260);
  const e = beat(cues, 'customer reviews', 320);
  return (
    <div style={{ position: 'absolute', inset: 0, fontFamily: FONT }}>
      <div style={{ position: 'absolute', top: 130, left: 0, right: 0, textAlign: 'center' }}>
        <FadeUp delay={4}>
          <Eyebrow icon={PenSquare}>Edit your website</Eyebrow>
        </FadeUp>
        <FadeUp delay={10} style={{ marginTop: 18 }}>
          <Headline size={56}>
            Change your site <GradientText>without calling anyone</GradientText>
          </Headline>
        </FadeUp>
      </div>
      <div style={{ position: 'absolute', top: 320, left: 0, right: 0, display: 'flex', justifyContent: 'center', gap: 44 }}>
        <Tile src="settings" label="Site settings" icon={Settings2} at={a} />
        <Tile src="services" label="Services & prices" icon={Wrench} at={b} />
        <Tile src="our-work" label="Our work photos" icon={Camera} at={c} />
      </div>
      <div style={{ position: 'absolute', top: 730, left: 0, right: 0, display: 'flex', justifyContent: 'center', gap: 18 }}>
        {[
          { icon: MapPin, t: 'Service areas', at: d },
          { icon: HelpCircle, t: 'FAQs', at: d + 12 },
          { icon: Star, t: 'Reviews, approved by you', at: e },
        ].map((x) => (
          <div key={x.t} style={{ opacity: useAt(x.at, 12) }}>
            <Badge color={C.azure} style={{ fontSize: 24, padding: '12px 22px', background: '#fff', boxShadow: SHADOW, fontFamily: SUB_FONT }}>
              <x.icon size={24} /> {x.t}
            </Badge>
          </div>
        ))}
      </div>
    </div>
  );
}

export function Team({ cues }: SceneProps) {
  const owners = beat(cues, 'owners see', 70);
  const workers = beat(cues, 'workers see', 130);
  const audit = beat(cues, 'audit log', 200);
  const auditP = useAt(audit - 6, 18);
  return (
    <Split
      left={
        <div style={{ display: 'flex', flexDirection: 'column', gap: 34 }}>
          <SceneHeader
            icon={ShieldCheck}
            eyebrow="Team & security"
            title={
              <>
                The right access <GradientText>for each person</GradientText>
              </>
            }
            bullets={[]}
          />
          {[
            { icon: Users, t: 'Owner', d: 'Sales, visits, prices, website: everything', at: owners, color: C.azure },
            { icon: Wrench, t: 'Worker', d: 'Only the visits assigned to them', at: workers, color: C.red },
            { icon: ScrollText, t: 'Audit log', d: 'Every change: who, what and when', at: audit, color: C.navy },
          ].map((r) => (
            <div key={r.t} style={{ display: 'flex', gap: 18, alignItems: 'center', opacity: useAt(r.at, 12), width: 640 }}>
              <div style={{ width: 60, height: 60, borderRadius: 18, background: `${r.color}14`, color: r.color, display: 'grid', placeItems: 'center', flexShrink: 0 }}>
                <r.icon size={30} />
              </div>
              <div style={{ fontFamily: SUB_FONT }}>
                <div style={{ fontFamily: FONT, fontSize: 30, fontWeight: 800, color: C.navy }}>{r.t}</div>
                <div style={{ fontSize: 23, color: C.muted }}>{r.d}</div>
              </div>
            </div>
          ))}
        </div>
      }
      right={
        <>
          <BrowserFrame width={880} url="nxtgen-aircon-admin.onrender.com/users" shots={[{ src: 'users', at: 0, zoom: { rect: [0.16, 0.06, 0.84, 0.5], from: 10, to: 40 } }]} />
          <div style={{ position: 'absolute', left: 80, top: 220, opacity: auditP, transform: `translateY(${(1 - auditP) * 60}px)` }}>
            <BrowserFrame width={880} url="nxtgen-aircon-admin.onrender.com/audit" shots={[{ src: 'audit', at: 0, zoom: { rect: [0.16, 0.06, 0.84, 0.5], from: audit, to: audit + 30 } }]} delay={0} />
          </div>
        </>
      }
    />
  );
}
