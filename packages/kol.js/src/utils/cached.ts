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
