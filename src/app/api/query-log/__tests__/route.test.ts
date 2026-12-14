import { POST } from '../route';
import { httpRequest } from '@/lib/httpRequest';
import { resolveConnection } from '@/lib/serverConnections';

jest.mock('@/lib/httpRequest');
jest.mock('@/lib/serverConnections', () => ({
  ...jest.requireActual('@/lib/serverConnections'),
  resolveConnection: jest.fn(),
}));
jest.mock('../../logger', () => ({
  __esModule: true,
  default: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

const mockHttpRequest = httpRequest as jest.MockedFunction<typeof httpRequest>;
const mockResolve = resolveConnection as jest.MockedFunction<typeof resolveConnection>;
const request = (body: unknown) => ({ json: async () => body }) as never;

const okResponse = { statusCode: 200, headers: {}, body: '{"data":[]}' };

describe('POST /api/query-log', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockResolve.mockResolvedValue({ ip: '1.2.3.4', port: 80, username: 'u', password: 'p' });
    mockHttpRequest.mockResolvedValue(okResponse);
  });

  it('applies defaults and omits the reason filter for all statuses', async () => {
    await POST(request({ connectionId: '1.2.3.4:80' }));

    const url = new URL(mockHttpRequest.mock.calls[0][0].url);
    expect(url.pathname).toBe('/control/querylog');
    expect(url.searchParams.get('limit')).toBe('100');
    expect(url.searchParams.get('offset')).toBe('0');
    expect(url.searchParams.has('response_status')).toBe(false);
    expect(url.searchParams.getAll('reason')).toEqual([]);
  });

  it('maps a legacy single status to the modern reason parameter', async () => {
    await POST(request({ connectionId: '1.2.3.4:80', limit: 25, offset: 50, response_status: 'blocked_parental' }));

    const url = new URL(mockHttpRequest.mock.calls[0][0].url);
    expect(url.searchParams.get('limit')).toBe('25');
    expect(url.searchParams.get('offset')).toBe('50');
    expect(url.searchParams.getAll('reason')).toEqual(['FilteredParental']);
    expect(url.searchParams.has('response_status')).toBe(false);
  });

  it('maps the Processed filter using AdGuard's legacy status semantics', async () => {
    await POST(request({ connectionId: '1.2.3.4:80', response_status: 'processed' }));

    const url = new URL(mockHttpRequest.mock.calls[0][0].url);
    expect(url.searchParams.getAll('reason')).toEqual([
      'NotFilteredNotFound',
      'NotFilteredError',
      'FilteredSafeBrowsing',
      'FilteredParental',
      'FilteredInvalid',
      'FilteredSafeSearch',
      'Rewrite',
      'RewriteEtcHosts',
      'RewriteRule',
    ]);
  });
  it('maps the legacy Blocked filter to blocked domains and services', async () => {
    await POST(request({ connectionId: '1.2.3.4:80', response_status: 'blocked' }));

    const url = new URL(mockHttpRequest.mock.calls[0][0].url);
    expect(url.searchParams.getAll('reason')).toEqual([
      'FilteredBlackList',
      'FilteredBlockedService',
    ]);
  });

  it('maps the Filtered filter using AdGuard's legacy status semantics', async () => {
    await POST(request({ connectionId: '1.2.3.4:80', response_status: 'filtered' }));

    const url = new URL(mockHttpRequest.mock.calls[0][0].url);
    expect(url.searchParams.getAll('reason')).toEqual([
      'FilteredBlackList',
      'FilteredSafeBrowsing',
      'FilteredParental',
      'FilteredInvalid',
      'FilteredSafeSearch',
      'FilteredBlockedService',
      'NotFilteredWhiteList',
      'Rewrite',
      'RewriteEtcHosts',
      'RewriteRule',
    ]);
  });

  it('rejects an out-of-range limit', async () => {
    const response = await POST(request({ connectionId: '1.2.3.4:80', limit: 99999 }));
    expect(response.status).toBe(400);
    expect(mockHttpRequest).not.toHaveBeenCalled();
  });

  it('rejects an unknown response_status instead of forwarding it', async () => {
    const response = await POST(request({ connectionId: '1.2.3.4:80', response_status: 'x"&injected' }));
    expect(response.status).toBe(400);
    expect(mockHttpRequest).not.toHaveBeenCalled();
  });

  it('returns 502 for a non-2xx AdGuard response', async () => {
    mockHttpRequest.mockResolvedValue({ statusCode: 401, headers: {}, body: '' });
    expect((await POST(request({ connectionId: '1.2.3.4:80' }))).status).toBe(502);
  });

  it('returns 404 for an unknown connection', async () => {
    mockResolve.mockResolvedValue(null);
    expect((await POST(request({ connectionId: 'ghost' }))).status).toBe(404);
  });
});
