export type QueryLogOptions = {
  refreshInterval: number;
  perServerLimit: number;
  concurrency: number;
  combinedMax: number;
  pageSize: number;
};

export type FilterStatus = "all" | "processed" | "filtered";

export const QUERY_LOG_PREFERENCES_KEY = "adguard-buddy:query-log-preferences:v1";

export const DEFAULT_QUERY_LOG_OPTIONS: QueryLogOptions = {
  refreshInterval: 5000,
  perServerLimit: 100,
  concurrency: 5,
  combinedMax: 500,
  pageSize: 50,
};

export type QueryLogPreferences = {
  options: QueryLogOptions;
  filter: FilterStatus;
};

const ALLOWED_OPTIONS = {
  refreshInterval: [0, 2000, 5000, 10000, 30000],
  perServerLimit: [25, 50, 100, 200],
  concurrency: [1, 2, 3, 5, 8, 10],
  combinedMax: [100, 250, 500, 1000],
  pageSize: [25, 50, 100],
} as const;

function allowedNumber<T extends number>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === "number" && allowed.includes(value as T) ? value as T : fallback;
}

/** Read and validate browser-local Query Log preferences. */
export function readQueryLogPreferences(storage: Pick<Storage, "getItem">): QueryLogPreferences {
  const defaults: QueryLogPreferences = {
    options: { ...DEFAULT_QUERY_LOG_OPTIONS },
    filter: "all",
  };

  try {
    const raw = storage.getItem(QUERY_LOG_PREFERENCES_KEY);
    if (!raw) return defaults;

    const parsed = JSON.parse(raw) as {
      options?: Partial<QueryLogOptions>;
      filter?: unknown;
    };
    const stored = parsed?.options ?? {};

    return {
      options: {
        refreshInterval: allowedNumber(stored.refreshInterval, ALLOWED_OPTIONS.refreshInterval, defaults.options.refreshInterval),
        perServerLimit: allowedNumber(stored.perServerLimit, ALLOWED_OPTIONS.perServerLimit, defaults.options.perServerLimit),
        concurrency: allowedNumber(stored.concurrency, ALLOWED_OPTIONS.concurrency, defaults.options.concurrency),
        combinedMax: allowedNumber(stored.combinedMax, ALLOWED_OPTIONS.combinedMax, defaults.options.combinedMax),
        pageSize: allowedNumber(stored.pageSize, ALLOWED_OPTIONS.pageSize, defaults.options.pageSize),
      },
      filter: parsed?.filter === "processed" || parsed?.filter === "filtered" ? parsed.filter : "all",
    };
  } catch {
    return defaults;
  }
}

/** Save Query Log preferences for this browser profile only. */
export function writeQueryLogPreferences(
  storage: Pick<Storage, "setItem">,
  preferences: QueryLogPreferences,
): void {
  storage.setItem(QUERY_LOG_PREFERENCES_KEY, JSON.stringify(preferences));
}
