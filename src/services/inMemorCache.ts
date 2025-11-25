const store: {
  [key: string]: {
    data: unknown;
    expire: number;
  };
} = {};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function inMemoryCache<T extends (...args: any) => any | Promise<any>>(fn: T, name: string, ttl = 10): Promise<Awaited<ReturnType<T>>> {
  const currentDate = Date.now();
  const cached = store[name];
  if (cached && currentDate < cached.expire) {
    return cached.data as Awaited<ReturnType<T>>;
  }

  const result = await fn();
  if (result == null) {
    return result;
  }

  store[name] = {
    data: result,
    expire: currentDate + ttl * 60 * 1000,
  };

  return result;
}

export default inMemoryCache;
