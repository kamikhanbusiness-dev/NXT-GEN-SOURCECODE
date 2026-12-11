import type { ComponentType } from 'react';
import type { SceneProps } from '../Showcase';
import { Build, Intro, Splash, SPLASH_HIT } from './Opening';
import { Journey, Notify, Website } from './Website';
import { Dashboard, Leads, Quotations, Review, Schedule, Visits } from './Sales';
import { Estimator, Formula } from './Pricing';
import { Cms, Team } from './Manage';
import { Domain, DomainMap, DomainWhy, Outro } from './Domain';

export { SPLASH_HIT };

export const SCENES: Record<string, ComponentType<SceneProps>> = {
  splash: Splash,
  intro: Intro,
  build: Build,
  website: Website,
  journey: Journey,
  notify: Notify,
  dashboard: Dashboard,
  quotations: Quotations,
  review: Review,
  schedule: Schedule,
  visits: Visits,
  leads: Leads,
  estimator: Estimator,
  formula: Formula,
  cms: Cms,
  team: Team,
  domain: Domain,
  domainmap: DomainMap,
  domainwhy: DomainWhy,
  outro: Outro,
};
