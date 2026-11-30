import { RequestContextStore } from '../../shared/context/request-context';

export const requestMeta = () => {
  const ctx = RequestContextStore.get();
  return { ip: ctx?.ip, userAgent: ctx?.userAgent };
};
