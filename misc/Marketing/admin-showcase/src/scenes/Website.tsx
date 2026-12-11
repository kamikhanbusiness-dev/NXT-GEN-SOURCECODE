import { interpolate, useCurrentFrame } from 'remotion';
import { Bell, Calculator, Check, Globe, Home, Inbox, Mail, Phone } from 'lucide-react';
import type { SceneProps } from '../Showcase';
import { BrowserFrame } from '../BrowserFrame';
import { C, FONT, MONO, SUB_FONT } from '../theme';
import { GradientText, SceneHeader, Split } from '../ui';
import { Badge, beat, Button, Money, Panel, Pointer, useAt } from '../kit';

export function Website({ cues }: SceneProps) {
  const shots = [
    { src: 'site-home', at: 0 },
    { src: 'site-home-scroll', at: beat(cues, 'every service', 120) },
    { src: 'site-areas', at: beat(cues, 'every town', 170) },
    { src: 'site-blog', at: beat(cues, 'advice blog', 330) },
    { src: 'site-work', at: beat(cues, 'installation photos', 390) },
    {
      src: 'site-home',
      at: beat(cues, 'get a quote', 440),
      zoom: { rect: [0.12, 0.42, 0.76, 0.34] as [number, number, number, number], from: beat(cues, 'get a quote', 440) + 4, to: beat(cues, 'get a quote', 440) + 30 },
      callouts: [{ rect: [0.249, 0.572, 0.15, 0.055] as [number, number, number, number], at: beat(cues, 'get a quote', 440) + 30, label: 'One tap to an instant price' }],
    },
  ];
  return (
    <Split
      left={
        <SceneHeader
          icon={Globe}
          eyebrow="The website"
          title={
            <>
              Built to win <GradientText>local</GradientText> enquiries
            </>
          }
          bullets={['A page for every service & town', 'Advice blog that Google can rank', 'Your real installation photos', '"Get a quote" on every screen']}
          bulletStart={beat(cues, 'every service', 120)}
        />
      }
      right={<BrowserFrame width={960} url="nxtgen-aircon-website.onrender.com" shots={shots} />}
    />
  );
}

const STEPS = ['Property', 'Rooms', 'Options', 'Your details'];

export function Journey({ cues }: SceneProps) {
  const frame = useCurrentFrame();
  const t = [beat(cues, 'tell us about', 70), beat(cues, 'add each room', 130), beat(cues, 'pick their system', 200), beat(cues, 'leave their details', 380)];
  const step = t.filter((x) => frame >= x).length - 1;
  const price = beat(cues, 'price range', 260);
  const send = beat(cues, 'free survey', 430);
  const card = useAt(t[0] - 10, 18);
  const priceIn = useAt(price, 16);
  const sent = useAt(send + 14, 12);
  const rooms = [
    { name: 'Main bedroom', size: '4 × 3.5 m', at: t[1] + 8 },
    { name: 'Home office', size: '3 × 2.8 m', at: t[1] + 26 },
  ];
  const overlay = (
    <div style={{ position: 'absolute', left: 40, right: 40, bottom: 30, opacity: card, transform: `translateY(${(1 - card) * 60}px)` }}>
      <Panel style={{ padding: 28, display: 'flex', flexDirection: 'column', gap: 20 }}>
        <div style={{ display: 'flex', gap: 10 }}>
          {STEPS.map((s, i) => (
            <div key={s} style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ height: 6, borderRadius: 6, background: i <= step ? C.red : C.line }} />
              <div style={{ fontSize: 16, fontWeight: 700, color: i <= step ? C.navy : C.muted }}>
                {i + 1}. {s}
              </div>
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 20, alignItems: 'stretch', minHeight: 170 }}>
          <div style={{ flex: 1.3, display: 'flex', flexDirection: 'column', gap: 10, fontSize: 19 }}>
            {step === 0 && (
              <>
                <b style={{ fontSize: 22 }}>Tell us about your property</b>
                <div style={{ display: 'flex', gap: 10 }}>
                  {['Semi-detached', 'Medium', 'My home'].map((o) => (
                    <Badge key={o} color={C.azure} style={{ fontSize: 17 }}>
                      <Home size={16} /> {o}
                    </Badge>
                  ))}
                </div>
              </>
            )}
            {step === 1 && (
              <>
                <b style={{ fontSize: 22 }}>Which rooms need air conditioning?</b>
                {rooms.map((r) =>
                  frame >= r.at ? (
                    <div key={r.name} style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 14px', borderRadius: 10, border: `1px solid ${C.line}` }}>
                      <span>{r.name}</span>
                      <span style={{ fontFamily: MONO, color: C.muted }}>{r.size}</span>
                    </div>
                  ) : null,
                )}
              </>
            )}
            {step === 2 && (
              <>
                <b style={{ fontSize: 22 }}>Choose your system &amp; options</b>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  {['Multi-split', 'New installation', 'Wi-Fi control'].map((o) => (
                    <Badge key={o} color={C.azure} style={{ fontSize: 17 }}>
                      <Check size={16} /> {o}
                    </Badge>
                  ))}
                </div>
              </>
            )}
            {step >= 3 && (
              <>
                <b style={{ fontSize: 22 }}>Where should we send your estimate?</b>
                <div style={{ display: 'flex', gap: 10, color: C.muted }}>
                  <span>Sarah Mitchell</span>·<span>07123 456123</span>·<span>NG2 5GT</span>
                </div>
                <div style={{ position: 'relative', alignSelf: 'flex-start', marginTop: 6 }}>
                  <Button primary pressed={interpolate(frame, [send, send + 4, send + 10], [0, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })} style={{ background: sent > 0 ? C.success : C.red, boxShadow: 'none' }}>
                    {sent > 0 ? (
                      <>
                        <Check size={20} /> Request sent
                      </>
                    ) : (
                      'Book my free survey'
                    )}
                  </Button>
                </div>
              </>
            )}
          </div>
          <div
            style={{
              flex: 1,
              borderRadius: 14,
              padding: 22,
              background: C.navy,
              color: '#fff',
              opacity: 0.35 + 0.65 * priceIn,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              gap: 6,
            }}
          >
            <div style={{ fontSize: 15, letterSpacing: 2, fontWeight: 700, color: '#9fc4e6' }}>LIVE ESTIMATE</div>
            <div style={{ fontFamily: FONT, fontSize: 38, fontWeight: 800 }}>
              <Money value={3000} start={price} end={price + 30} /> – <Money value={4150} start={price} end={price + 36} />
            </div>
            <div style={{ fontSize: 16, color: '#c7d6e6' }}>2 indoor units · multi-split · installed</div>
          </div>
        </div>
      </Panel>
    </div>
  );
  return (
    <Split
      left={
        <SceneHeader
          icon={Calculator}
          eyebrow="The customer's side"
          title={
            <>
              An <GradientText>instant quote</GradientText> in four steps
            </>
          }
          bullets={['Property, rooms, options, details', 'Price range updates as they type', 'Uses your prices, set in the portal', 'Ends with a free survey request']}
          bulletStart={t[0]}
        />
      }
      right={
        <>
          <BrowserFrame
            width={960}
            url="nxtgen-aircon-website.onrender.com/get-a-quote"
            shots={[{ src: 'site-quote', at: 0, zoom: { rect: [0, 0, 1, 0.62], from: 10, to: 50 } }]}
            overlay={overlay}
          />
          <Pointer
            path={[
              { x: 640, y: 640, at: send - 26 },
              { x: 185, y: 512, at: send },
            ]}
            clicks={[send]}
          />
        </>
      }
    />
  );
}

export function Notify({ cues }: SceneProps) {
  const frame = useCurrentFrame();
  const tEmail = beat(cues, 'an email lands', 60);
  const tBell = beat(cues, 'notification bell', 230);
  const email = useAt(tEmail, 18);
  const ring = frame >= tBell ? Math.sin((frame - tBell) / 2.2) * interpolate(frame, [tBell, tBell + 40], [16, 0], { extrapolateRight: 'clamp' }) : 0;
  const lines: [string, string][] = [
    ['Phone', '07123 456123'],
    ['Postcode', 'NG2 5GT'],
    ['Online estimate', '£3,000 – £4,150'],
  ];
  return (
    <Split
      left={
        <div style={{ position: 'relative', width: 700, height: 700 }}>
          <div style={{ position: 'absolute', top: 0, left: 0, right: 0 }}>
            <SceneHeader
              icon={Bell}
              eyebrow="Instant alerts"
              title={
                <>
                  You know <GradientText>the moment</GradientText> it arrives
                </>
              }
              bullets={[]}
            />
          </div>
          <div style={{ position: 'absolute', top: 290, left: 0, width: 680, opacity: email, transform: `translateX(${(1 - email) * -80}px)` }}>
            <Panel style={{ padding: 0, overflow: 'hidden' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '16px 22px', background: '#f4f7fb', borderBottom: `1px solid ${C.line}`, fontSize: 17, color: C.muted }}>
                <Inbox size={20} color={C.azure} /> sales@nxtgenairconltd.com
                <span style={{ marginLeft: 'auto' }}>now</span>
              </div>
              <div style={{ padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 21, fontWeight: 700 }}>
                  <Mail size={22} color={C.red} /> New quotation request Q-2026-000001 from Sarah Mitchell
                </div>
                <div style={{ fontSize: 18, color: C.muted }}>Sarah Mitchell asked for a quotation on the website.</div>
                {lines.map(([k, v], i) => (
                  <div key={k} style={{ display: 'flex', gap: 12, fontSize: 19, opacity: useAt(tEmail + 20 + i * 10, 10) }}>
                    <span style={{ width: 170, color: C.muted }}>{k}</span>
                    <b>{v}</b>
                  </div>
                ))}
              </div>
            </Panel>
          </div>
        </div>
      }
      right={
        <>
          <BrowserFrame
            width={960}
            url="nxtgen-aircon-admin.onrender.com"
            shots={[
              { src: 'dashboard', at: 0 },
              {
                src: 'notifications',
                at: tBell + 14,
                zoom: { rect: [0.6, 0.02, 0.4, 0.62], from: tBell + 24, to: tBell + 60 },
                callouts: [{ rect: [0.677, 0.165, 0.229, 0.115], at: tBell + 64, label: 'New enquiries, live' }],
              },
            ]}
          />
          <div style={{ position: 'absolute', right: 40, top: -50, transform: `rotate(${ring}deg)`, opacity: useAt(tBell - 4, 8) }}>
            <div style={{ width: 92, height: 92, borderRadius: 28, background: '#fff', boxShadow: '0 20px 40px rgba(0,0,0,0.18)', display: 'grid', placeItems: 'center', position: 'relative' }}>
              <Bell size={46} color={C.azure} />
              <span style={{ position: 'absolute', top: 12, right: 12, minWidth: 30, height: 30, borderRadius: 99, background: C.red, color: '#fff', fontSize: 17, fontWeight: 800, display: 'grid', placeItems: 'center', fontFamily: SUB_FONT }}>8</span>
            </div>
          </div>
          <div style={{ position: 'absolute', left: -30, bottom: -20, opacity: useAt(tBell + 90, 14) }}>
            <Badge color={C.success} style={{ fontSize: 20, padding: '10px 18px', background: '#fff' }}>
              <Phone size={20} /> Calls, quotes &amp; call-backs all in one feed
            </Badge>
          </div>
        </>
      }
    />
  );
}
