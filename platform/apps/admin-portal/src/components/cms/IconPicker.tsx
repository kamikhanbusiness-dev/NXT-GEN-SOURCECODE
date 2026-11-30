/** Visual icon picker: a grid of the icons the website can show, with plain-English names. */
import * as React from 'react';
import { Popover as P } from 'radix-ui';
import {
  ArrowRight,
  Award,
  Briefcase,
  Building2,
  Calendar,
  Check,
  ChevronDown,
  CircleCheck,
  Clock,
  CreditCard,
  Gauge,
  Globe,
  HardHat,
  House,
  Info,
  Leaf,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  PoundSterling,
  Quote,
  Ruler,
  Server,
  Shield,
  Snowflake,
  Sparkles,
  Star,
  Sun,
  Thermometer,
  Trophy,
  Users,
  Wind,
  Wrench,
} from 'lucide-react';
import { type ICON_NAMES } from '@nxtgen/shared-types';
import { cn } from '@/lib/utils';

export type IconName = (typeof ICON_NAMES)[number];

/** Each website icon with a matching symbol and a name people recognise. */
export const ICONS: Record<IconName, { icon: React.ElementType; label: string }> = {
  phone: { icon: Phone, label: 'Phone' },
  mail: { icon: Mail, label: 'Email' },
  check: { icon: Check, label: 'Tick' },
  checkCircle: { icon: CircleCheck, label: 'Tick in circle' },
  arrowRight: { icon: ArrowRight, label: 'Arrow' },
  snowflake: { icon: Snowflake, label: 'Cooling' },
  wrench: { icon: Wrench, label: 'Repair' },
  gauge: { icon: Gauge, label: 'Gauge' },
  shield: { icon: Shield, label: 'Guarantee' },
  star: { icon: Star, label: 'Star' },
  clock: { icon: Clock, label: 'Time' },
  mapPin: { icon: MapPin, label: 'Location' },
  home: { icon: House, label: 'Home' },
  building: { icon: Building2, label: 'Business' },
  thermometer: { icon: Thermometer, label: 'Temperature' },
  sun: { icon: Sun, label: 'Sun / heat' },
  users: { icon: Users, label: 'Team' },
  calendar: { icon: Calendar, label: 'Calendar' },
  award: { icon: Award, label: 'Award' },
  leaf: { icon: Leaf, label: 'Eco' },
  wind: { icon: Wind, label: 'Airflow' },
  pound: { icon: PoundSterling, label: 'Price' },
  info: { icon: Info, label: 'Info' },
  sparkles: { icon: Sparkles, label: 'New / clean' },
  ruler: { icon: Ruler, label: 'Measure' },
  server: { icon: Server, label: 'Server room' },
  quote: { icon: Quote, label: 'Quote marks' },
  engineer: { icon: HardHat, label: 'Engineer' },
  trophy: { icon: Trophy, label: 'Trophy' },
  globe: { icon: Globe, label: 'Web' },
  card: { icon: CreditCard, label: 'Card payment' },
  briefcase: { icon: Briefcase, label: 'Commercial' },
  chat: { icon: MessageCircle, label: 'Chat' },
};

export function IconPicker({
  value,
  onChange,
  label = 'Icon',
}: {
  value: string;
  onChange: (v: IconName) => void;
  label?: string;
}) {
  const [open, setOpen] = React.useState(false);
  const current = ICONS[value as IconName] ?? ICONS.check;
  return (
    <P.Root open={open} onOpenChange={setOpen}>
      <P.Trigger
        type="button"
        aria-label={`${label}: ${current.label}. Change icon`}
        className="group flex h-9 w-full items-center gap-2 rounded-lg border border-input bg-card px-2 text-[13px] shadow-card hover:border-foreground/20 data-[state=open]:border-ring data-[state=open]:ring-3 data-[state=open]:ring-ring/20"
      >
        <span className="grid size-6 place-items-center rounded-md bg-secondary text-secondary-foreground">
          <current.icon className="size-3.5" />
        </span>
        <span className="truncate">{current.label}</span>
        <ChevronDown className="ml-auto size-3.5 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" />
      </P.Trigger>
      <P.Portal>
        <P.Content
          sideOffset={6}
          align="start"
          collisionPadding={12}
          className="z-[60] w-[320px] animate-pop rounded-xl border bg-popover p-2 shadow-pop"
        >
          <p className="px-1 pb-2 text-xs font-medium text-muted-foreground">Choose an icon</p>
          <div role="radiogroup" aria-label={label} className="grid grid-cols-5 gap-1">
            {(Object.keys(ICONS) as IconName[]).map((k) => {
              const I = ICONS[k].icon;
              const on = k === value;
              return (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  aria-label={ICONS[k].label}
                  title={ICONS[k].label}
                  onClick={() => {
                    onChange(k);
                    setOpen(false);
                  }}
                  className={cn(
                    'flex flex-col items-center gap-1 rounded-lg px-1 py-2 text-[10px] leading-tight text-muted-foreground hover:bg-accent hover:text-foreground',
                    on && 'bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground',
                  )}
                >
                  <I className="size-4" />
                  <span className="line-clamp-1 w-full text-center">{ICONS[k].label}</span>
                </button>
              );
            })}
          </div>
        </P.Content>
      </P.Portal>
    </P.Root>
  );
}
