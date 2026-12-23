export type CacheOptions = {
  /** Fetch a fresh value without reading the cache, then update it. */
  cache?: boolean;
};

export type CachedFn<T> = {
  (options?: CacheOptions): Promise<T>;
  refresh(): Promise<T>;
  invalidate(): void;
  setValue(value: T): void;
};

export function cached<T>(cb: () => Promise<T>): CachedFn<T> {
  let value: T | undefined;
  let pending: Promise<T> | undefined;
  let gen = 0;

  function startFetch(currentGen: number): Promise<T> {
    pending = cb().then(
      (v) => {
        if (gen === currentGen) {
          value = v;
          pending = undefined;
        }
        return v;
      },
      (e) => {
        if (gen === currentGen) pending = undefined;
        throw e;
      },
    );
    return pending;
  }

  const fn = (options?: CacheOptions): Promise<T> => {
    if (options?.cache === false) {
      gen++;
      value = undefined;
      pending = undefined;
      return startFetch(gen);
    }
    if (value !== undefined) return Promise.resolve(value);
    return pending ?? startFetch(gen);
  };
  fn.refresh = (): Promise<T> => {
    gen++;
    value = undefined;
    pending = undefined;
    return fn();
  };
  fn.invalidate = (): void => {
    gen++;
    value = undefined;
    pending = undefined;
  };
  fn.setValue = (v: T): void => {
    value = v;
    pending = undefined;
  };

  return fn;
}

export type CachedResponseFn<R, T> = {
  (options?: CacheOptions): Promise<T>;
  refresh(): Promise<T>;
  invalidate(): void;
  setResponse(response: R): void;
};

/**
 * Caches what the game sent back, and turns it into game data on every read.
 * Game data lookups are local, and resolving afresh means a reload of the
 * game data can never leave stale objects behind in the cache.
 */
export function cachedResponse<R, T>(
  fetch: () => Promise<R>,
  resolve: (response: R) => Promise<T>,
): CachedResponseFn<R, T> {
  const response = cached(fetch);
  const fn = async (options?: CacheOptions) => resolve(await response(options));
  fn.refresh = async () => resolve(await response.refresh());
  fn.invalidate = () => response.invalidate();
  fn.setResponse = (value: R) => response.setValue(value);
  return fn;
}
