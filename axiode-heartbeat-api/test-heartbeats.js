import crypto from 'node:crypto';

// The URL of your Cloudflare Worker. Change to your deployed URL if testing production.
const DEFAULT_URL = 'https://axiode-heartbeat-api.axiode.workers.dev/users/current/heartbeats.bulk';

// The API key to test with. Must be in KV for authentication to pass.
const API_KEY = process.env.AXIODE_API_KEY || 'waka_your_api_key_here'; // Set AXIODE_API_KEY env var

async function sendHeartbeats(apiUrl = DEFAULT_URL) {
  const heartbeats = [
    {
      time: Date.now() / 1000,
      entity: '/home/cipheroot/allcode/saas/axiode-heartbeat-api/src/index.js',
      type: 'file',
      category: 'coding',
      project: 'axiode-heartbeat-api',
      language: 'JavaScript',
      lines: 150,
      lineno: 42,
      cursorpos: 10,
      is_write: true,
      plugin: 'vscode-axiode/1.0.38'
    },
    {
      time: (Date.now() / 1000) + 1,
      entity: '/home/cipheroot/allcode/saas/axiode-heartbeat-api/src/utils.js',
      type: 'file',
      category: 'coding',
      project: 'axiode-heartbeat-api',
      language: 'JavaScript',
      lines: 80,
      lineno: 10,
      cursorpos: 5,
      is_write: false,
      plugin: 'vscode-axiode/1.0.38'
    }
  ];

  console.log(`Sending ${heartbeats.length} heartbeats to ${apiUrl}...`);
  console.log(`Using API Key: ${API_KEY}\n`);

  try {
    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${API_KEY}`,
        'User-Agent': 'wakatime/v2.15.0 (linux-amd64) go1.26.3 vscode-axiode/1.0.38'
      },
      body: JSON.stringify(heartbeats)
    });

    const status = response.status;
    const text = await response.text();

    console.log(`Response Status: ${status}`);
    console.log(`Response Body: ${text}`);

    if (status === 201) {
      console.log('✅ Heartbeats successfully processed!');
    } else if (status === 401) {
      console.log('❌ Authentication failed. Make sure the API key is in your KV namespace.');
    } else {
      console.log('⚠️ Unexpected response status.');
    }
  } catch (err) {
    console.error('Failed to send request:', err.message);
    if (err.message.includes('ECONNREFUSED')) {
      console.log('\n💡 Hint: It looks like the worker isn\'t running locally. Start it with `npx wrangler dev` in another terminal, or specify your production URL as an argument:');
      console.log('   node test-heartbeats.js https://axiode-heartbeat-api.<your-account>.workers.dev');
    }
  }
}

const argUrl = process.argv[2];
sendHeartbeats(argUrl);
