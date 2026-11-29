import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from '../api/client.js';

describe('api client', () => {
  afterEach(() => {
    localStorage.clear();
    vi.unstubAllGlobals();
  });

  it('sends the stored bearer token and surfaces API error details', async () => {
    localStorage.setItem('dtr_token', 'test-token');
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 409,
      json: async () => ({ message: 'Table is no longer available.', errors: [{ code: 'conflict' }] })
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(api('/reservations')).rejects.toMatchObject({
      message: 'Table is no longer available.',
      status: 409,
      details: [{ code: 'conflict' }]
    });
    expect(fetchMock.mock.calls[0][1].headers.get('Authorization')).toBe('Bearer test-token');
  });

  it('translates network errors into a useful message', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network unavailable')));
    await expect(api('/restaurants')).rejects.toThrow('Could not reach the server.');
  });
});
