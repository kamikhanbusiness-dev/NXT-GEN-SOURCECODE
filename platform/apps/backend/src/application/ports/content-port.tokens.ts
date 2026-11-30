export const CONTENT_PORTS = {
  store: Symbol('ContentStore'),
  coverage: Symbol('CoverageStore'),
  reviews: Symbol('ReviewStore'),
  publicReader: Symbol('PublicContentReader'),
  dashboard: Symbol('DashboardReader'),
} as const;
