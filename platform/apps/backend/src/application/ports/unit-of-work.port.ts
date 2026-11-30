/** Savepoints inside the request transaction: isolate per-item failures in bulk actions. */
export interface UnitOfWork {
  savepoint<T>(fn: () => Promise<T>): Promise<T>;
}
