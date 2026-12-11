import { interpolate, useCurrentFrame } from 'remotion';
import { CalendarCheck, CalendarPlus, Check, CheckCircle2, Clock, FileText, LayoutDashboard, MapPin, Phone, PhoneCall, Smartphone, UserRound, Users, XCircle } from 'lucide-react';
import type { SceneProps } from '../Showcase';
import { BrowserFrame, type Rect } from '../BrowserFrame';
import { C, FONT, MONO, SHADOW, SUB_FONT } from '../theme';
import { GradientText, SceneHeader, Split } from '../ui';
import { Badge, beat, Button, Field, Panel, Pointer, Typed, useAt } from '../kit';

const ADMIN = 'nxtgen-aircon-admin.onrender.com';

export function Dashboard({ cues }: SceneProps) {
  const a = beat(cues, 'quotations to review', 70);
  const b = beat(cues, 'thirty-day', 250);
  return (
    <Split
      left={
        <SceneHeader
          icon={LayoutDashboard}
          eyebrow="Your morning view"
          title={
            <>
              Everything that needs you, <GradientText>at a glance</GradientText>
            </>
          }
          bullets={['Quotations to review', 'New leads', "Today's visits", 'Reviews to approve', '30-day enquiry chart']}
          bulletStart={a}
        />
      }
      right={
        <BrowserFrame
          width={960}
          url={ADMIN}
          shots={[
            {
              src: 'dashboard',
              at: 0,
              zoom: { rect: [0.16, 0.06, 0.82, 0.24], from: a - 6, to: a + 24 },
              callouts: [{ rect: [0.178, 0.155, 0.79, 0.115], at: a + 26, label: 'Live counts' }],
            },
            {
              src: 'dashboard',
              at: b - 6,
              zoom: { rect: [0.16, 0.34, 0.82, 0.66], from: b, to: b + 30 },
              callouts: [{ rect: [0.178, 0.372, 0.522, 0.29], at: b + 30, label: 'Enquiries, last 30 days' }],
            },
          ]}
        />
      }
    />
  );
}

export function Quotations({ cues }: SceneProps) {
  const tabs = beat(cues, 'with tabs', 60);
  const rows = beat(cues, 'each row', 200);
  const est = beat(cues, 'price range', 280);
  const search = beat(cues, 'search by', 370);
  const R = (r: number[]) => r as Rect;
  return (
    <Split
      left={
        <SceneHeader
          icon={FileText}
          eyebrow="Quotations"
          title={
            <>
              Every quote request, <GradientText>in one list</GradientText>
            </>
          }
          bullets={['New · Visit scheduled · Rejected · Expired', 'Customer, postcode and online estimate', 'Search by name, phone or reference']}
          bulletStart={tabs}
        />
      }
      right={
        <BrowserFrame
          width={960}
          url={`${ADMIN}/quotations`}
          shots={[
            {
              src: 'quotations',
              at: 0,
              zoom: { rect: R([0.16, 0.06, 0.84, 0.6]), from: 20, to: 50 },
              callouts: [
                { rect: R([0.178, 0.158, 0.3, 0.038]), at: tabs + 8, label: 'Status tabs' },
                { rect: R([0.18, 0.3, 0.785, 0.29]), at: rows },
                { rect: R([0.56, 0.3, 0.12, 0.29]), at: est, label: 'Price they saw online' },
                { rect: R([0.188, 0.222, 0.18, 0.032]), at: search, label: 'Instant search' },
              ],
            },
          ]}
        />
      }
    />
  );
}

function Row({ k, v, at }: { k: string; v: string; at: number }) {
  const p = useAt(at, 12);
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 20, padding: '11px 0', borderBottom: `1px solid ${C.line}`, fontSize: 19, opacity: p, transform: `translateX(${(1 - p) * 20}px)` }}>
      <span style={{ color: C.muted }}>{k}</span>
      <b style={{ textAlign: 'right' }}>{v}</b>
    </div>
  );
}

export function Review({ cues }: SceneProps) {
  const frame = useCurrentFrame();
  const open = beat(cues, 'open a quotation', 14);
  const prop = beat(cues, 'the property', 90);
  const call = beat(cues, 'log the call', 240);
  const timeline = beat(cues, 'timeline', 330);
  const logged = useAt(call + 30, 14);
  return (
    <Split
      left={
        <SceneHeader
          icon={FileText}
          eyebrow="Review a quotation"
          title={
            <>
              See exactly <GradientText>what they asked for</GradientText>
            </>
          }
          bullets={['Property, rooms, system and add-ons', 'The estimate they were shown', 'Log calls and notes on a timeline']}
          bulletStart={prop}
        />
      }
      right={
        <Panel delay={open} style={{ position: 'absolute', inset: 0, padding: 34, display: 'flex', flexDirection: 'column', gap: 22 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <div style={{ fontFamily: MONO, fontSize: 18, color: C.muted }}>Q-2026-000001</div>
            <Badge>New</Badge>
            <div style={{ marginLeft: 'auto', display: 'flex', gap: 10 }}>
              <Button primary={false} style={{ fontSize: 16, padding: '9px 14px' }}>Expire</Button>
              <Button primary={false} style={{ fontSize: 16, padding: '9px 14px' }}>
                <XCircle size={18} /> Reject
              </Button>
              <Button style={{ fontSize: 16, padding: '9px 14px' }}>
                <CalendarPlus size={18} /> Schedule visit
              </Button>
            </div>
          </div>
          <div style={{ fontFamily: FONT, fontSize: 42, fontWeight: 800, letterSpacing: -1 }}>Sarah Mitchell</div>
          <div style={{ display: 'flex', gap: 22, fontSize: 18, color: C.muted, marginTop: -12 }}>
            <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <Phone size={18} /> 07123 456123
            </span>
            <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <MapPin size={18} /> NG2 5GT
            </span>
            <span>Website quote · 4 Dec</span>
          </div>
          <div style={{ display: 'flex', gap: 26, flex: 1 }}>
            <div style={{ flex: 1.15 }}>
              <div style={{ fontSize: 15, fontWeight: 800, letterSpacing: 1.5, color: C.muted, marginBottom: 4 }}>WHAT THEY ASKED FOR</div>
              <Row k="Property" v="Semi-detached home · medium" at={prop} />
              <Row k="Main bedroom" v="4 × 3.5 m" at={prop + 14} />
              <Row k="Home office" v="3 × 2.8 m" at={prop + 22} />
              <Row k="System" v="Multi-split · new install" at={prop + 34} />
              <Row k="Add-ons" v="Wi-Fi smart control" at={prop + 44} />
              <div style={{ marginTop: 18, padding: '16px 20px', borderRadius: 14, background: C.navy, color: '#fff', opacity: useAt(prop + 58, 12) }}>
                <div style={{ fontSize: 14, letterSpacing: 2, color: '#9fc4e6', fontWeight: 700 }}>ONLINE ESTIMATE</div>
                <div style={{ fontFamily: FONT, fontSize: 34, fontWeight: 800 }}>£3,000 – £4,150</div>
              </div>
            </div>
            <div style={{ flex: 1, borderLeft: `1px solid ${C.line}`, paddingLeft: 24, display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ fontSize: 15, fontWeight: 800, letterSpacing: 1.5, color: C.muted }}>ACTIVITY</div>
              <div style={{ padding: '12px 14px', borderRadius: 12, border: `1.5px solid ${frame >= call - 10 && logged < 1 ? C.azure : C.line}`, fontSize: 17, minHeight: 50, color: C.navy }}>
                {frame < call - 10 ? <span style={{ color: C.muted }}>Add a note or log a call…</span> : <Typed text="Spoke to Sarah. Wants a survey early next week, mornings." from={call - 10} cps={34} />}
              </div>
              {[
                logged > 0 && { icon: PhoneCall, title: 'Phone call · Kami', body: 'Spoke to Sarah. Wants a survey early next week, mornings.', p: logged, color: C.azure },
                { icon: FileText, title: 'Quotation received', body: 'From the website instant quote', p: 1, color: C.muted },
              ]
                .filter(Boolean)
                .map((e) => {
                  const it = e as { icon: typeof Phone; title: string; body: string; p: number; color: string };
                  return (
                    <div key={it.title} style={{ display: 'flex', gap: 12, opacity: it.p, transform: `translateY(${(1 - it.p) * -14}px)` }}>
                      <div style={{ width: 36, height: 36, borderRadius: 99, background: `${it.color}18`, color: it.color, display: 'grid', placeItems: 'center', flexShrink: 0 }}>
                        <it.icon size={18} />
                      </div>
                      <div style={{ fontSize: 16 }}>
                        <b>{it.title}</b>
                        <div style={{ color: C.muted }}>{it.body}</div>
                      </div>
                    </div>
                  );
                })}
              <div style={{ marginTop: 'auto', opacity: useAt(timeline, 14) }}>
                <Badge color={C.success} style={{ fontSize: 16 }}>
                  <Check size={16} /> Saved for the whole team
                </Badge>
              </div>
            </div>
          </div>
        </Panel>
      }
    />
  );
}

export function Schedule({ cues }: SceneProps) {
  const frame = useCurrentFrame();
  const press = beat(cues, 'schedule visit', 30);
  const date = beat(cues, 'date and time', 80);
  const who = beat(cues, 'pick the engineer', 130);
  const addr = beat(cues, 'confirm the address', 170);
  const brief = beat(cues, 'short brief', 215);
  const send = beat(cues, 'email straight away', 330);
  const moved = beat(cues, 'moves to visit', 410);
  const dialog = useAt(press + 10, 16);
  const done = useAt(send + 10, 12);
  const status = useAt(moved, 14);
  const focus = (from: number, to: number) => frame >= from && frame < to;
  return (
    <Split
      left={
        <SceneHeader
          icon={CalendarCheck}
          eyebrow="Schedule a visit"
          title={
            <>
              Book the survey <GradientText>in one step</GradientText>
            </>
          }
          bullets={['Date and time', 'Pick the engineer', 'Address and a short brief', 'Engineer emailed instantly']}
          bulletStart={date}
        />
      }
      right={
        <>
          <div style={{ position: 'absolute', inset: 0, borderRadius: 22, background: `rgba(28,32,51,${0.25 * dialog})` }} />
          <Panel style={{ position: 'absolute', left: 90, right: 90, top: 10, padding: 34, display: 'flex', flexDirection: 'column', gap: 18, opacity: dialog, transform: `scale(${0.94 + 0.06 * dialog})` }}>
            <div>
              <div style={{ fontFamily: FONT, fontSize: 32, fontWeight: 800 }}>Schedule a visit</div>
              <div style={{ fontSize: 18, color: C.muted, marginTop: 4 }}>For Sarah Mitchell. The person you choose gets an email.</div>
            </div>
            <div style={{ display: 'flex', gap: 16 }}>
              <Field label="Date" focus={focus(date, date + 30)} style={{ flex: 1 }}>
                {frame >= date && <Typed text="Tue 8 Dec 2026" from={date} cps={40} caret={false} />}
              </Field>
              <Field label="Time (optional)" focus={focus(date + 30, who)} style={{ flex: 1 }}>
                <Clock size={18} color={C.muted} />
                {frame >= date + 30 && <Typed text="10:00" from={date + 30} cps={20} caret={false} />}
              </Field>
            </div>
            <Field label="Assign to" focus={focus(who, addr)}>
              <UserRound size={18} color={C.muted} />
              {frame >= who + 8 ? <b>Dan (engineer)</b> : <span style={{ color: C.muted }}>Choose a person…</span>}
            </Field>
            <Field label="Address" focus={focus(addr, brief)}>
              {frame >= addr && <Typed text="14 Musters Road, West Bridgford, NG2 5GT" from={addr} cps={60} caret={false} />}
            </Field>
            <Field label="Brief (optional)" focus={focus(brief, send - 20)} style={{ minHeight: 100 }}>
              <span style={{ alignSelf: 'flex-start', lineHeight: 1.4 }}>
                {frame >= brief && <Typed text="Survey 2 rooms for a multi-split. Check the rear wall for the outdoor unit and bring the ladder." from={brief} cps={44} />}
              </span>
            </Field>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
              <Button primary={false}>Cancel</Button>
              <Button pressed={interpolate(frame, [send, send + 4, send + 10], [0, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })} style={{ background: done > 0 ? C.success : C.azure }}>
                {done > 0 ? <Check size={20} /> : <CalendarPlus size={20} />} {done > 0 ? 'Scheduled' : 'Schedule visit'}
              </Button>
            </div>
          </Panel>
          <Pointer
            path={[
              { x: 560, y: 760, at: send - 30 },
              { x: 745, y: 552, at: send },
            ]}
            clicks={[send]}
          />
          <div style={{ position: 'absolute', left: 90, bottom: -10, display: 'flex', gap: 14, opacity: done, transform: `translateY(${(1 - done) * 20}px)` }}>
            <Badge color={C.success} style={{ fontSize: 19, padding: '10px 16px', background: '#fff', boxShadow: SHADOW }}>
              <CheckCircle2 size={20} /> Dan has been emailed
            </Badge>
            <Badge color={C.azure} style={{ fontSize: 19, padding: '10px 16px', background: '#fff', boxShadow: SHADOW, opacity: status }}>
              Q-2026-000001 → Visit scheduled
            </Badge>
          </div>
        </>
      }
    />
  );
}

export function Visits({ cues }: SceneProps) {
  const frame = useCurrentFrame();
  const worker = beat(cues, 'worker account', 20);
  const only = beat(cues, 'only see', 80);
  const mark = beat(cues, 'mark it done', 250);
  const notified = beat(cues, 'notified', 340);
  const phone = useAt(worker, 18);
  const doneP = useAt(mark + 60, 12);
  const toast = useAt(notified, 14);
  return (
    <Split
      left={
        <SceneHeader
          icon={Smartphone}
          eyebrow="Your engineers"
          title={
            <>
              Each engineer sees <GradientText>only their visits</GradientText>
            </>
          }
          bullets={['Worker accounts, on any phone', "Customer details and your brief", 'Mark done with remarks', 'You get notified']}
          bulletStart={only}
        />
      }
      right={
        <>
          <div style={{ position: 'absolute', left: 300, top: -40, width: 420, height: 840, borderRadius: 58, background: C.navy, padding: 16, boxShadow: '0 50px 100px rgba(20,30,60,0.35)', opacity: phone, transform: `translateY(${(1 - phone) * 80}px)` }}>
            <div style={{ width: '100%', height: '100%', borderRadius: 44, background: C.bg, overflow: 'hidden', fontFamily: SUB_FONT, color: C.navy, display: 'flex', flexDirection: 'column' }}>
              <div style={{ padding: '46px 24px 16px', background: '#fff', borderBottom: `1px solid ${C.line}` }}>
                <div style={{ fontSize: 14, color: C.muted, fontWeight: 700, letterSpacing: 1.5 }}>NXTGEN · WORKER</div>
                <div style={{ fontFamily: FONT, fontSize: 30, fontWeight: 800 }}>My visits</div>
              </div>
              <div style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ background: '#fff', borderRadius: 18, border: `1px solid ${C.line}`, padding: 18, display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <b style={{ fontSize: 17 }}>Tue 8 Dec · 10:00</b>
                    <Badge color={doneP > 0 ? C.success : C.azure} style={{ fontSize: 13 }}>
                      {doneP > 0 ? 'Done' : 'Scheduled'}
                    </Badge>
                  </div>
                  <div style={{ fontFamily: FONT, fontSize: 24, fontWeight: 800 }}>Sarah Mitchell</div>
                  <div style={{ fontSize: 15, color: C.muted, display: 'flex', gap: 6 }}>
                    <MapPin size={16} /> 14 Musters Road, West Bridgford
                  </div>
                  <div style={{ fontSize: 15, color: C.muted, display: 'flex', gap: 6 }}>
                    <Phone size={16} /> 07123 456123
                  </div>
                  <div style={{ fontSize: 15, background: C.ice, borderRadius: 10, padding: 10, lineHeight: 1.4 }}>
                    <b>Brief:</b> Survey 2 rooms for a multi-split. Check the rear wall for the outdoor unit.
                  </div>
                  {frame >= mark && (
                    <div style={{ fontSize: 15, border: `1.5px solid ${C.azure}`, borderRadius: 10, padding: 10, lineHeight: 1.4, minHeight: 64 }}>
                      <Typed text="Measured both rooms. 2.5 kW + 3.5 kW multi-split, outdoor unit on rear wall." from={mark} cps={40} />
                    </div>
                  )}
                  <Button style={{ justifyContent: 'center', fontSize: 16, background: doneP > 0 ? C.success : C.azure }} pressed={interpolate(frame, [mark + 56, mark + 60, mark + 66], [0, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })}>
                    <Check size={18} /> {doneP > 0 ? 'Visit done' : 'Mark done'}
                  </Button>
                </div>
                <div style={{ background: '#fff', borderRadius: 18, border: `1px solid ${C.line}`, padding: 18, opacity: 0.6 }}>
                  <b style={{ fontSize: 16 }}>Wed 9 Dec · 14:00</b>
                  <div style={{ fontSize: 20, fontWeight: 800, fontFamily: FONT }}>James Patel</div>
                  <div style={{ fontSize: 15, color: C.muted }}>Loft conversion · Beeston</div>
                </div>
              </div>
            </div>
          </div>
          <div style={{ position: 'absolute', right: -30, top: 120, width: 330, opacity: toast, transform: `translateX(${(1 - toast) * 60}px)` }}>
            <Panel style={{ padding: 20, display: 'flex', gap: 14 }}>
              <div style={{ width: 44, height: 44, borderRadius: 12, background: `${C.success}18`, color: C.success, display: 'grid', placeItems: 'center', flexShrink: 0 }}>
                <CheckCircle2 size={24} />
              </div>
              <div style={{ fontSize: 16 }}>
                <b>Visit done: Sarah Mitchell</b>
                <div style={{ color: C.muted }}>Dan added remarks · just now</div>
              </div>
            </Panel>
          </div>
          <div style={{ position: 'absolute', left: -40, top: 300, width: 250, opacity: useAt(only, 14) }}>
            <Panel style={{ padding: 18, fontSize: 16, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <b style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <Users size={18} color={C.azure} /> Worker can't see
              </b>
              {['Other quotations', 'Leads & prices', 'Website settings'].map((t) => (
                <div key={t} style={{ color: C.muted, display: 'flex', gap: 8, alignItems: 'center' }}>
                  <XCircle size={16} color={C.red} /> {t}
                </div>
              ))}
            </Panel>
          </div>
        </>
      }
    />
  );
}

export function Leads({ cues }: SceneProps) {
  const arrive = beat(cues, 'arrive as leads', 90);
  const call = beat(cues, 'call them', 150);
  const merged = beat(cues, 'merged', 380);
  const chip = useAt(merged, 14);
  const R = (r: number[]) => r as Rect;
  return (
    <Split
      left={
        <SceneHeader
          icon={UserRound}
          eyebrow="Leads"
          title={
            <>
              Enquiries and call-backs, <GradientText>never lost</GradientText>
            </>
          }
          bullets={['Contact form & call-back requests', 'Call, then mark contacted', 'Schedule a visit or close it', 'Repeat enquiries merged']}
          bulletStart={arrive}
        />
      }
      right={
        <>
          <BrowserFrame
            width={960}
            url={`${ADMIN}/leads`}
            shots={[
              {
                src: 'leads',
                at: 0,
                zoom: { rect: R([0.16, 0.06, 0.84, 0.52]), from: 16, to: 46 },
                callouts: [
                  { rect: R([0.643, 0.31, 0.09, 0.21]), at: arrive, label: 'Form or call-back' },
                  { rect: R([0.178, 0.158, 0.33, 0.038]), at: call, label: 'New → Contacted → Visit' },
                ],
              },
            ]}
          />
          <div style={{ position: 'absolute', right: 30, bottom: 20, opacity: chip, transform: `translateY(${(1 - chip) * 20}px)` }}>
            <Badge color={C.success} style={{ fontSize: 20, padding: '10px 18px', background: '#fff', boxShadow: SHADOW }}>
              <Check size={20} /> Same person twice? One lead, 2 enquiries
            </Badge>
          </div>
        </>
      }
    />
  );
}
