import { interpolate, useCurrentFrame, Easing } from 'remotion';
import { ArrowRight, Globe, KeyRound, LayoutDashboard, Lock, Mail, MailCheck, Search, ShieldCheck, Sparkles, ThumbsUp } from 'lucide-react';
import type { SceneProps } from '../Showcase';
import { Lockup } from '../Logo';
import { C, FONT, MONO, SHADOW, SUB_FONT, gradient } from '../theme';
import { Eyebrow, FadeUp, GradientText, IconBadge } from '../ui';
import { Badge, beat, Headline, Panel, useAt } from '../kit';

const DOMAIN = 'nxtgenairconltd.com';

function Url({ children, struck = 0, color = C.navy }: { children: string; struck?: number; color?: string }) {
  return (
    <div style={{ position: 'relative', fontFamily: MONO, fontSize: 25, color, padding: '10px 0' }}>
      {children}
      <div style={{ position: 'absolute', left: 0, top: '52%', height: 3, width: `${struck * 100}%`, background: C.red, borderRadius: 3 }} />
    </div>
  );
}

export function Domain({ cues }: SceneProps) {
  const now = beat(cues, 'right now', 60);
  const dns = beat(cues, 'dns settings', 230);
  const strike = useAt(dns, 30);
  const own = useAt(dns + 26, 18);
  return (
    <div style={{ position: 'absolute', inset: 0, fontFamily: FONT }}>
      <div style={{ position: 'absolute', top: 140, left: 0, right: 0, textAlign: 'center' }}>
        <FadeUp delay={4}>
          <Eyebrow icon={KeyRound}>Before launch</Eyebrow>
        </FadeUp>
        <FadeUp delay={10} style={{ marginTop: 20 }}>
          <Headline size={64}>
            Everything under <GradientText>your own name</GradientText>
          </Headline>
        </FadeUp>
      </div>
      <div style={{ position: 'absolute', top: 400, left: 0, right: 0, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 50 }}>
        <Panel delay={now} style={{ padding: '28px 36px', width: 700 }}>
          <div style={{ fontSize: 18, fontWeight: 800, letterSpacing: 2, color: C.muted, marginBottom: 8 }}>TODAY · TEMPORARY ADDRESSES</div>
          <Url struck={strike}>nxtgen-aircon-website.onrender.com</Url>
          <Url struck={strike}>nxtgen-aircon-admin.onrender.com</Url>
          <Url struck={strike}>nxt-gen.onrender.com</Url>
        </Panel>
        <ArrowRight size={64} color={C.azure} style={{ opacity: own }} />
        <div style={{ opacity: own, transform: `scale(${0.85 + 0.15 * own})` }}>
          <div style={{ padding: '34px 44px', borderRadius: 26, background: C.navy, color: '#fff', boxShadow: SHADOW, textAlign: 'center' }}>
            <div style={{ fontSize: 18, fontWeight: 800, letterSpacing: 2, color: '#9fc4e6' }}>WITH DNS ACCESS</div>
            <div style={{ fontSize: 50, fontWeight: 800, marginTop: 10, display: 'flex', alignItems: 'center', gap: 14 }}>
              <Lock size={40} color="#7ee2a8" /> {DOMAIN}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Branch({ at, sub, label, desc, icon, color, rec = false, y }: { at: number; sub: string; label: string; desc: string; icon: typeof Globe; color: string; rec?: boolean; y: number }) {
  const frame = useCurrentFrame();
  const p = useAt(at, 18);
  const line = interpolate(frame, [at - 10, at + 8], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic) });
  return (
    <>
      <svg style={{ position: 'absolute', left: 560, top: 0, overflow: 'visible' }} width={10} height={10}>
        <path d={`M0 580 C 120 580, 120 ${y + 50}, 240 ${y + 50}`} stroke={color} strokeWidth={4} fill="none" pathLength={1} strokeDasharray="1" strokeDashoffset={1 - line} />
      </svg>
      <div style={{ position: 'absolute', left: 800, top: y, width: 960, opacity: p, transform: `translateX(${(1 - p) * 40}px)` }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 22, padding: '18px 26px', borderRadius: 22, background: '#fff', border: `2px solid ${rec ? color : C.line}`, boxShadow: SHADOW }}>
          <IconBadge icon={icon} color={color} size={64} />
          <div style={{ flex: 1 }}>
            <div style={{ fontFamily: MONO, fontSize: 30, fontWeight: 700, color: C.navy }}>
              <span style={{ color }}>{sub}</span>
              {DOMAIN}
            </div>
            <div style={{ fontFamily: SUB_FONT, fontSize: 21, color: C.muted, marginTop: 2 }}>{desc}</div>
          </div>
          <Badge color={color} solid={rec} style={{ fontSize: 17 }}>
            {label}
          </Badge>
        </div>
      </div>
    </>
  );
}

export function DomainMap({ cues }: SceneProps) {
  const site = beat(cues, 'website goes live', 20);
  const hub = beat(cues, 'admin portal moves', 120);
  const api = beat(cues, 'engine sits', 290);
  const alt = useAt(hub + 90, 14);
  const mail = useAt(api + 60, 14);
  return (
    <div style={{ position: 'absolute', inset: 0, fontFamily: FONT }}>
      <div style={{ position: 'absolute', left: 150, top: 480, width: 410 }}>
        <Panel style={{ padding: '30px 32px', textAlign: 'center' }}>
          <Globe size={54} color={C.azure} />
          <div style={{ fontFamily: MONO, fontSize: 28, fontWeight: 700, marginTop: 10 }}>{DOMAIN}</div>
          <div style={{ fontFamily: SUB_FONT, fontSize: 19, color: C.muted, marginTop: 6 }}>Your domain, one home for everything</div>
        </Panel>
      </div>
      <Branch at={site} y={210} sub="" label="Website" desc="The public site, also on www." icon={Globe} color={C.red} />
      <Branch at={hub} y={370} sub="hub." label="Recommended" desc="Admin portal: short, private, easy to remember" icon={LayoutDashboard} color={C.azure} rec />
      <Branch at={api} y={530} sub="api." label="Engine" desc="The secure API behind the site and portal" icon={ShieldCheck} color={C.navy} />
      <div style={{ position: 'absolute', left: 800, top: 690, width: 960, display: 'flex', gap: 16, alignItems: 'center' }}>
        <div style={{ opacity: alt, fontFamily: SUB_FONT, fontSize: 21, color: C.muted, display: 'flex', gap: 10, alignItems: 'center' }}>
          Other good names:
          <Badge color={C.muted} style={{ fontSize: 18, fontFamily: MONO }}>portal.</Badge>
          <Badge color={C.muted} style={{ fontSize: 18, fontFamily: MONO }}>office.</Badge>
        </div>
        <div style={{ marginLeft: 'auto', opacity: mail }}>
          <Badge color={C.success} style={{ fontSize: 20, padding: '10px 16px', background: '#fff' }}>
            <Mail size={20} /> Your email stays exactly as it is
          </Badge>
        </div>
      </div>
    </div>
  );
}

export function DomainWhy({ cues }: SceneProps) {
  const items = [
    { icon: Search, t: 'Google ranks your name', d: 'SEO builds up on nxtgenairconltd.com, not a temporary address.', at: beat(cues, 'google ranks', 60), color: C.azure },
    { icon: ThumbsUp, t: 'Customers trust it', d: 'Links that match your vans, cards and email.', at: beat(cues, 'customers trust', 150), color: C.red },
    { icon: MailCheck, t: 'Emails reach the inbox', d: 'Quote emails signed for your domain (SPF, DKIM, DMARC).', at: beat(cues, 'quote emails', 230), color: C.success },
    { icon: Lock, t: 'Secure everywhere', d: 'A free HTTPS certificate on every address.', at: beat(cues, 'security certificate', 340), color: C.navy },
  ];
  const note = useAt(beat(cues, 'only add', 420), 16);
  return (
    <div style={{ position: 'absolute', inset: 0, fontFamily: FONT }}>
      <div style={{ position: 'absolute', top: 140, left: 0, right: 0, textAlign: 'center' }}>
        <FadeUp delay={4}>
          <Eyebrow icon={Sparkles}>Why we need DNS access</Eyebrow>
        </FadeUp>
        <FadeUp delay={10} style={{ marginTop: 20 }}>
          <Headline size={60}>
            Your own domain <GradientText>works harder for you</GradientText>
          </Headline>
        </FadeUp>
      </div>
      <div style={{ position: 'absolute', top: 360, left: 120, right: 120, display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 28 }}>
        {items.map((it) => {
          const p = useAt(it.at, 16);
          return (
            <div key={it.t} style={{ padding: 30, borderRadius: 24, background: '#fff', border: `1px solid ${C.line}`, boxShadow: SHADOW, opacity: p, transform: `translateY(${(1 - p) * 40}px)`, display: 'flex', flexDirection: 'column', gap: 16, minHeight: 330 }}>
              <IconBadge icon={it.icon} color={it.color} size={70} />
              <div style={{ fontSize: 31, fontWeight: 800, color: C.navy, letterSpacing: -0.6, lineHeight: 1.12 }}>{it.t}</div>
              <div style={{ fontFamily: SUB_FONT, fontSize: 22, lineHeight: 1.45, color: C.muted }}>{it.d}</div>
            </div>
          );
        })}
      </div>
      <div style={{ position: 'absolute', top: 760, left: 0, right: 0, display: 'flex', justifyContent: 'center', opacity: note, transform: `translateY(${(1 - note) * 20}px)` }}>
        <div style={{ padding: '18px 30px', borderRadius: 18, background: C.ice, fontFamily: SUB_FONT, fontSize: 23, color: C.navy, display: 'flex', gap: 14, alignItems: 'center' }}>
          <KeyRound size={26} color={C.azure} /> We only add a few DNS records for the site, hub, api and email signing. Your existing mailbox isn't touched.
        </div>
      </div>
    </div>
  );
}

export function Outro({ cues }: SceneProps) {
  const p = useAt(6, 20);
  const cta = useAt(beat(cues, 'send over', 150), 16);
  const frame = useCurrentFrame();
  return (
    <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 40, fontFamily: FONT }}>
      <div style={{ opacity: p, transform: `scale(${0.9 + 0.1 * p})` }}>
        <Lockup height={110} />
      </div>
      <Headline size={78} style={{ textAlign: 'center', opacity: p }}>
        Every enquiry, <GradientText>one place.</GradientText>
      </Headline>
      <div style={{ display: 'flex', gap: 18, opacity: useAt(40, 16) }}>
        {['Instant prices for customers', 'Alerts the moment they ask', 'Visits booked in one step'].map((t) => (
          <Badge key={t} color={C.azure} style={{ fontSize: 22, padding: '10px 20px', background: '#fff' }}>
            {t}
          </Badge>
        ))}
      </div>
      <div style={{ opacity: cta, transform: `translateY(${(1 - cta) * 20}px)`, marginTop: 10 }}>
        <div style={{ padding: '20px 40px', borderRadius: 999, background: gradient, color: '#fff', fontSize: 30, fontWeight: 800, boxShadow: `0 20px 50px ${C.azure}55`, transform: `scale(${1 + 0.015 * Math.sin(frame / 8)})` }}>
          Next step: share DNS access for {DOMAIN}
        </div>
      </div>
    </div>
  );
}
