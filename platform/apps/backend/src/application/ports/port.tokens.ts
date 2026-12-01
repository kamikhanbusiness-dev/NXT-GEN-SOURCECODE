export const PORTS = {
  clock: Symbol('Clock'),
  events: Symbol('EventPublisher'),
  cache: Symbol('CacheStore'),
  hasher: Symbol('Hasher'),
  notifier: Symbol('Notifier'),
  uow: Symbol('UnitOfWork'),
  documents: Symbol('DocumentRenderer'),
  storage: Symbol('FileStorage'),
} as const;
