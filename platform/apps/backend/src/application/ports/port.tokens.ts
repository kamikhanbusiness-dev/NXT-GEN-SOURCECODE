export const PORTS = {
  clock: Symbol('Clock'),
  events: Symbol('EventPublisher'),
  cache: Symbol('CacheStore'),
  hasher: Symbol('Hasher'),
  notifier: Symbol('Notifier'),
  uow: Symbol('UnitOfWork'),
  storage: Symbol('FileStorage'),
} as const;
