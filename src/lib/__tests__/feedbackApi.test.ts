import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const ORIGIN = 'https://chess-analysis-site.vercel.app';
type Handler = (req: unknown, res: unknown) => Promise<unknown>;

let handler: Handler;
const fetchMock = vi.fn();

async function send(body: unknown, { ip = '1.1.1.1', origin = ORIGIN } = {}) {
  let status = 0;
  const res = {
    status(code: number) {
      status = code;
      return res;
    },
    json: () => res,
  };
  await handler({ method: 'POST', headers: { origin, 'x-forwarded-for': ip }, body }, res);
  return status;
}

const lastEmbed = () => JSON.parse(fetchMock.mock.calls.at(-1)![1].body).embeds[0];

beforeEach(async () => {
  vi.resetModules();
  vi.stubEnv('DISCORD_WEBHOOK_URL', 'http://mock.invalid/hook');
  fetchMock.mockReset().mockResolvedValue({ ok: true, status: 204 });
  vi.stubGlobal('fetch', fetchMock);
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const path = '../../../api/feedback.js';
  handler = (await import(/* @vite-ignore */ path)).default;
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('/api/feedback', () => {
  it('delivers a valid message, email optional', async () => {
    expect(await send({ type: 'bug', message: 'merhaba' })).toBe(200);
    expect(lastEmbed().description).toBe('merhaba');
  });

  it('rejects a foreign origin, bad JSON, empty message and bad email', async () => {
    expect(await send({ message: 'x' }, { origin: 'https://evil.example' })).toBe(403);
    expect(await send('{bozuk', { ip: '2' })).toBe(400);
    expect(await send({ message: { a: 1 } }, { ip: '3' })).toBe(400);
    expect(await send({ message: 'x', email: 'not-an-email' }, { ip: '4' })).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('neutralises masked links in every user field', async () => {
    await send({ message: '[a](https://evil.example)', name: '[b](https://evil.example)' });
    expect(lastEmbed().description).toBe('\\[a\\]\\(https://evil.example\\)');
    expect(lastEmbed().fields[0].value).toBe('\\[b\\]\\(https://evil.example\\)');
  });

  it('does not accept inherited object keys as a type', async () => {
    await send({ type: 'constructor', message: 'x' });
    expect(lastEmbed().title).toContain('Genel Görüş');
  });

  it('limits per IP and in total', async () => {
    const sameIp = [];
    for (let i = 0; i < 4; i++) sameIp.push(await send({ message: 'x' }));
    expect(sameIp).toEqual([200, 200, 200, 429]);
    for (let i = 0; i < 17; i++) expect(await send({ message: 'x' }, { ip: `ip${i}` })).toBe(200);
    expect(await send({ message: 'x' }, { ip: 'yeni' })).toBe(429);
  });

  it('reports a failed delivery without logging the webhook URL', async () => {
    fetchMock.mockRejectedValue(new Error('failed http://mock.invalid/hook'));
    expect(await send({ message: 'x' })).toBe(500);
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain('mock.invalid');
  });
});
