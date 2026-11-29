import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from './index.js';

function createMockEnv({ keys = {}, allowRateLimit = true } = {}) {
  const store = new Map(Object.entries(keys));
  return {
    SUPABASE_URL: 'https://example.supabase.co',
    SUPABASE_SECRET_KEY: 'test-supabase-secret',
    API_KEYS: {
      async get(key) {
        return store.get(key) ?? null;
      },
      async put(key, value) {
        store.set(key, value);
      },
    },
    RATE_LIMITER: {
      async limit() {
        return { success: allowRateLimit };
      },
    },
  };
}

test('heartbeat worker - GET / returns healthcheck 200', async () => {
  const res = await worker.fetch(new Request('https://api.axiode.dev/'), createMockEnv(), {});
  assert.strictEqual(res.status, 200);
  assert.strictEqual(await res.text(), 'Axiode API');
});

test('heartbeat worker - rejects missing or invalid API key with 401', async () => {
  const env = createMockEnv({ keys: { 'axiode_valid-key': 'user-1' } });

  const noAuth = await worker.fetch(
    new Request('https://api.axiode.dev/users/current'),
    env,
    {}
  );
  assert.strictEqual(noAuth.status, 401);

  const badAuth = await worker.fetch(
    new Request('https://api.axiode.dev/users/current', {
      headers: { Authorization: 'Bearer axiode_wrong-key' },
    }),
    env,
    {}
  );
  assert.strictEqual(badAuth.status, 401);
});

test('heartbeat worker - normalizes waka_ prefix in Basic auth and enforces rate limit', async () => {
  const uuid = '11111111-2222-3333-4444-555555555555';
  const basicToken = btoa(`:waka_${uuid}`);

  const okRes = await worker.fetch(
    new Request('https://api.axiode.dev/users/current', {
      headers: { Authorization: `Basic ${basicToken}` },
    }),
    createMockEnv({ keys: { [`axiode_${uuid}`]: 'user-1' } }),
    {}
  );
  assert.strictEqual(okRes.status, 200);
  const body = await okRes.json();
  assert.strictEqual(body.data.id, 'user-1');

  const limitedRes = await worker.fetch(
    new Request('https://api.axiode.dev/users/current', {
      headers: { Authorization: `Basic ${basicToken}` },
    }),
    createMockEnv({ keys: { [`axiode_${uuid}`]: 'user-1' }, allowRateLimit: false }),
    {}
  );
  assert.strictEqual(limitedRes.status, 429);
});

test('heartbeat worker - POST .bulk chunks batches of 100 and returns exact response count', async () => {
  const env = createMockEnv({ keys: { axiode_test: 'user-1' } });
  const rpcBatches = [];
  const origFetch = globalThis.fetch;

  globalThis.fetch = async (url, init) => {
    assert.match(String(url), /\/rest\/v1\/rpc\/log_heartbeats_batch$/);
    const parsed = JSON.parse(init.body);
    rpcBatches.push(parsed.p_heartbeats.length);
    return new Response(null, { status: 204 });
  };

  try {
    const heartbeats = Array.from({ length: 105 }, (_, i) => ({
      time: 1700000000 + i,
      entity: `/repo/file-${i}.ts`,
      project: 'axiode',
      language: 'TypeScript',
      is_write: i % 2 === 0,
    }));

    const res = await worker.fetch(
      new Request('https://api.axiode.dev/users/current/heartbeats.bulk', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer axiode_test',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(heartbeats),
      }),
      env,
      {}
    );

    assert.strictEqual(res.status, 201);
    const json = await res.json();
    assert.strictEqual(json.responses.length, 105);
    assert.strictEqual(json.data.length, 105);
    assert.deepStrictEqual(rpcBatches, [100, 5]);
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('heartbeat worker - GET statusbar/today formats totals and surfaces cached KV errors', async () => {
  const origFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    Response.json([
      { category: 'coding', total_seconds: 5400 },
      { category: 'debugging', total_seconds: 900 },
    ]);

  try {
    const res = await worker.fetch(
      new Request('https://api.axiode.dev/users/current/statusbar/today', {
        headers: { Authorization: 'Bearer axiode_test' },
      }),
      createMockEnv({ keys: { axiode_test: 'user-1' } }),
      {}
    );
    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert.strictEqual(json.data.total_seconds, 6300);
    assert.strictEqual(json.data.grand_total.text, '1 hrs 45 mins');
    assert.strictEqual(json.data.grand_total.digital, '1:45');
    assert.strictEqual(json.data.categories.length, 2);
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('heartbeat worker - statusbar/today displays cached error_${userId} message', async () => {
  const res = await worker.fetch(
    new Request('https://api.axiode.dev/users/current/statusbar/today', {
      headers: { Authorization: 'Bearer axiode_test' },
    }),
    createMockEnv({
      keys: {
        axiode_test: 'user-1',
        'error_user-1': JSON.stringify({ message: 'Workspace paused' }),
      },
    }),
    {}
  );
  assert.strictEqual(res.status, 200);
  const json = await res.json();
  assert.strictEqual(json.data.grand_total.text, 'Axiode Error: Workspace paused');
});
