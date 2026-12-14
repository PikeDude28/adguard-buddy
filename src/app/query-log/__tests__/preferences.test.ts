import {
  DEFAULT_QUERY_LOG_OPTIONS,
  QUERY_LOG_PREFERENCES_KEY,
  readQueryLogPreferences,
  writeQueryLogPreferences,
} from '../preferences';

describe('Query Log preferences', () => {
  beforeEach(() => window.localStorage.clear());

  it('returns defaults when no saved preferences exist', () => {
    expect(readQueryLogPreferences(window.localStorage)).toEqual({
      options: DEFAULT_QUERY_LOG_OPTIONS,
      filter: 'all',
    });
  });

  it('round-trips options and the selected status filter', () => {
    const preferences = {
      options: {
        refreshInterval: 10000,
        perServerLimit: 200,
        concurrency: 3,
        combinedMax: 1000,
        pageSize: 100,
      },
      filter: 'filtered' as const,
    };

    writeQueryLogPreferences(window.localStorage, preferences);

    expect(window.localStorage.getItem(QUERY_LOG_PREFERENCES_KEY)).toBe(JSON.stringify(preferences));
    expect(readQueryLogPreferences(window.localStorage)).toEqual(preferences);
  });

  it('falls back to safe defaults for invalid stored values', () => {
    window.localStorage.setItem(QUERY_LOG_PREFERENCES_KEY, JSON.stringify({
      options: { refreshInterval: 12345, perServerLimit: 9999, pageSize: 50 },
      filter: 'unexpected',
    }));

    expect(readQueryLogPreferences(window.localStorage)).toEqual({
      options: {
        ...DEFAULT_QUERY_LOG_OPTIONS,
        pageSize: 50,
      },
      filter: 'all',
    });
  });

  it('recovers from malformed stored JSON', () => {
    window.localStorage.setItem(QUERY_LOG_PREFERENCES_KEY, '{not-json');

    expect(readQueryLogPreferences(window.localStorage)).toEqual({
      options: DEFAULT_QUERY_LOG_OPTIONS,
      filter: 'all',
    });
  });
});
