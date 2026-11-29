export default {
  async fetch(request, env, ctx) {
    const corsHeaders = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Machine-Name',
    };

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    const url = new URL(request.url);

    // 1. Healthcheck (no auth required)
    if (request.method === 'GET' && url.pathname === '/') {
      return new Response('Axiode API', { status: 200, headers: corsHeaders });
    }

    // Require POST or GET for API routes
    if (request.method !== 'POST' && request.method !== 'GET') {
      return new Response('Method not allowed', { status: 405, headers: corsHeaders });
    }

    // 2. Extract and decode the API Key
    const authHeader = request.headers.get('Authorization') || '';
    let apiKey = '';

    if (authHeader.startsWith('Bearer ')) {
      apiKey = authHeader.slice(7).trim();
    } else if (authHeader.startsWith('Basic ')) {
      // WakaTime CLI sends: Basic base64(:api_key)
      const base64Key = authHeader.split(' ')[1];
      let decodedKey = '';
      try {
        decodedKey = atob(base64Key).trim();
      } catch {
        return new Response('Invalid authorization header', { status: 401, headers: corsHeaders });
      }
      apiKey = decodedKey.startsWith(':') ? decodedKey.slice(1) : decodedKey;
    } else {
      return new Response('Unauthorized', { status: 401, headers: corsHeaders });
    }
    
    // Normalize waka_ prefix to axiode_
    if (apiKey.startsWith('waka_')) {
      apiKey = 'axiode_' + apiKey.substring(5);
    } else if (!apiKey.startsWith('axiode_') && apiKey.length === 36) {
      apiKey = 'axiode_' + apiKey;
    }

    // 3. Verify the Key against Cloudflare KV
    let userId = await env.API_KEYS.get(apiKey);
    
    // Fallback: If it starts with axiode_ but not found, maybe it's a legacy key synced without prefix
    if (!userId && apiKey.startsWith('axiode_')) {
      userId = await env.API_KEYS.get(apiKey.substring(7));
    }

    if (!userId) {
      return new Response('Invalid API Key', { status: 401, headers: corsHeaders });
    }

    // 4. Rate Limiting (Native Cloudflare API)
    const { success } = await env.RATE_LIMITER.limit({ key: userId });
    
    if (!success) {
      return new Response('Too many requests', { status: 429, headers: corsHeaders });
    }

    // Handle GET requests
    if (request.method === 'GET') {
      if (url.pathname.includes('statusbar/today')) {
        return await handleStatusBarToday(request, env, userId, corsHeaders);
      }
      // WakaTime extension checks this to verify if it's online
      if (url.pathname.includes('users/current')) {
        return Response.json({ 
          data: { 
            id: userId, 
            email: "user@axiode.dev", 
            plan: "premium",
            is_onboarding_finished: true,
            timeout: 15,
            timezone: "America/New_York"
          } 
        }, { status: 200, headers: corsHeaders });
      }
      return new Response('Not found', { status: 404, headers: corsHeaders });
    }

    // 5. Parse the heartbeat data (POST requests)
    if (request.method === 'POST' && url.pathname.includes('plugins/errors')) {
      return Response.json({ data: { id: crypto.randomUUID() } }, { status: 201, headers: corsHeaders });
    }

    const contentType = request.headers.get('Content-Type') || '';
    if (!contentType.includes('application/json')) {
      return new Response('Unsupported Media Type', { status: 415, headers: corsHeaders });
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return new Response('Invalid JSON', { status: 400, headers: corsHeaders });
    }

    const inputHeartbeats = Array.isArray(body) ? body : [body];

    // Process all incoming heartbeats; we will chunk them later for Supabase
    const heartbeats = inputHeartbeats;
    
    // Sort chronologically to process correctly
    // Sort chronologically to process correctly, without mutating the original array
    const sorted = [...heartbeats].sort((a, b) => (a.time || 0) - (b.time || 0));

    const mappedHeartbeats = sorted.map(data => ({
      project: data.project || data.alternate_project || null,
      language: data.language || null,
      time: data.time,
      category: data.category || null,
      ai_line_changes: data.ai_line_changes || null,
      human_line_changes: data.human_line_changes || null,
      agent: data.agent || null,
      entity: data.entity || null,
      entity_type: data.type || data.entity_type || 'file',
      is_write: !!data.is_write,
      line_no: data.lineno || null,
      cursor_pos: data.cursorpos || null,
      lines_in_file: data.lines || data.lines_in_file || null,
      plugin: data.plugin || null,
      machine: request.headers.get('X-Machine-Name') || data.machine_name || null
    }));

    // 6. Fire to Supabase via batch RPCs, chunked to 100 items per request
    const saveToSupabase = async () => {
      let firstError = null;
      let errorStatus = 401; // Force 401 so the IDE extension actively shows an error
      try {
        // Chunk the mappedHeartbeats into batches of 100
        const chunkSize = 100;
        const chunks = [];
        for (let i = 0; i < mappedHeartbeats.length; i += chunkSize) {
          chunks.push(mappedHeartbeats.slice(i, i + chunkSize));
        }

        // Send all chunks to Supabase in parallel
        await Promise.all(chunks.map(async (chunk) => {
          const response = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/log_heartbeats_batch`, {
            method: 'POST',
            headers: {
              'apikey': env.SUPABASE_SECRET_KEY,
              'Authorization': `Bearer ${env.SUPABASE_SECRET_KEY}`,
              'Content-Type': 'application/json',
              'Prefer': 'return=minimal' // Saves bandwidth
            },
            body: JSON.stringify({
              p_user_id: userId,
              p_heartbeats: chunk
            })
          });

          if (!response.ok) {
            const errText = await response.text();
            console.error("Batch RPC API failed for a chunk:", errText);
            if (!firstError) {
              firstError = errText;
              // Return 401 to ensure the IDE surfaces the error (WakaTime CLI drops 400s silently)
              errorStatus = 401;
              
              // Cache the error so the status bar fetch can display it to the user
              try {
                // Store for 2 minutes (120 seconds) - minimum TTL for KV is 60s
                await env.API_KEYS.put(`error_${userId}`, errText, { expirationTtl: 120 });
              } catch (cacheErr) {
                console.error("Failed to cache error:", cacheErr);
              }
            }
          }
        }));
      } catch (err) {
        console.error("Batch RPC fetch failed:", err);
        if (!firstError) {
          firstError = err.message;
          errorStatus = 500;
        }
      }
      return { error: firstError, status: errorStatus };
    };

    const supabaseResult = await saveToSupabase();

    // 7. Format response correctly for WakaTime CLI
    // The CLI expects a "responses" array for bulk requests, otherwise it loops endlessly
    const isBulk = request.url.endsWith('.bulk') || Array.isArray(body);

    if (supabaseResult.error) {
      let errorMsg = supabaseResult.error;
      try {
        const parsed = JSON.parse(supabaseResult.error);
        if (parsed.message) errorMsg = parsed.message;
      } catch (e) {}
      
      if (isBulk) {
        // IMPORTANT: We must return a fake 201 Success here!
        // If we return 401/400, WakaTime CLI exits with 102/103/104 and the VS Code extension
        // DOES NOT trigger the getCodingActivity() polling, meaning our KV cached error
        // never gets shown to the user. By faking success, the CLI exits with 0, 
        // triggers the UI refresh, and the UI reads the real error from our KV cache.
        const responses = inputHeartbeats.map(() => [
          { data: { id: crypto.randomUUID() } },
          201
        ]);
        return Response.json({ data: responses, responses }, { status: 201, headers: corsHeaders });
      } else {
        return Response.json({ error: errorMsg }, { status: 401, headers: corsHeaders });
      }
    }

    if (isBulk) {
      // Must return EXACTLY the number of responses that the CLI sent!
      // Otherwise it thinks the batch failed and keeps them in offline mode forever.
      const responses = inputHeartbeats.map(() => [
        { data: { id: crypto.randomUUID() } },
        201
      ]);
      // WakaTime CLI expects the results in a "data" array envelope, not "responses" (or both)
      return Response.json({ data: responses, responses }, { status: 201, headers: corsHeaders });
    } else {
      return Response.json(
        { data: { id: crypto.randomUUID() } },
        { status: 201, headers: corsHeaders }
      );
    }
  },
};

// --- Helper Functions for Status Bar ---

function formatDuration(totalSeconds) {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.round((totalSeconds % 3600) / 60);

  if (hours === 0 && minutes === 0) return "0 mins";
  if (hours === 0) return `${minutes} mins`;
  if (minutes === 0) return `${hours} hrs`;
  return `${hours} hrs ${minutes} mins`;
}

function digital(totalSeconds) {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  return `${hours}:${String(minutes).padStart(2, "0")}`;
}

function decimal(totalSeconds) {
  return (totalSeconds / 3600).toFixed(2);
}

async function handleStatusBarToday(request, env, userId, corsHeaders) {
  try {
    const tzOffset = parseInt(request.headers.get("x-timezone-offset") || "0", 10);
    const now = new Date();
    // Shift real UTC to fake UTC matching the user's local timezone
    const localNow = new Date(now.getTime() - tzOffset * 60000);
    
    // Find midnight in fake UTC
    const startOfDayFakeUTC = new Date(Date.UTC(localNow.getUTCFullYear(), localNow.getUTCMonth(), localNow.getUTCDate()));
    
    // Shift fake UTC back to real UTC
    const startOfDay = new Date(startOfDayFakeUTC.getTime() + tzOffset * 60000);
    
    const startOfTomorrowFakeUTC = new Date(startOfDayFakeUTC);
    startOfTomorrowFakeUTC.setUTCDate(startOfTomorrowFakeUTC.getUTCDate() + 1);
    const startOfTomorrow = new Date(startOfTomorrowFakeUTC.getTime() + tzOffset * 60000);

    // Check if we cached a workspace error during the heartbeat ingestion
    const cachedError = await env.API_KEYS.get(`error_${userId}`);
    if (cachedError) {
      console.log("Found cached error for status bar:", cachedError);
      let errorMsg = "Axiode Error";
      try {
        const parsed = JSON.parse(cachedError);
        if (parsed.message) errorMsg = `Axiode Error: ${parsed.message}`;
      } catch (e) {}

      // Return 200 OK with the error message in the text field so the IDE extension directly displays it!
      const payload = {
        data: {
          id: crypto.randomUUID(),
          user_id: userId,
          range: "today",
          is_including_today: true,
          total_seconds: 0,
          human_readable_total: errorMsg,
          human_readable_daily_average: errorMsg,
          has_team_features: false,
          is_already_upgraded: false,
          is_upgrade_pending: false,
          grand_total: {
            text: errorMsg,
            digital: "0:00",
            decimal: "0.00",
            total_seconds: 0,
            hours: 0,
            minutes: 0,
          },
          categories: [],
        },
      };
      return Response.json(payload, { status: 200, headers: corsHeaders });
    }

    const response = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/get_daily_coding_stats`, {
      method: 'POST',
      headers: {
        'apikey': env.SUPABASE_SECRET_KEY,
        'Authorization': `Bearer ${env.SUPABASE_SECRET_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        p_user_id: userId,
        p_start_of_day: startOfDay.toISOString(),
        p_start_of_tomorrow: startOfTomorrow.toISOString()
      })
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error("Status bar RPC failed:", errText);
      let errorMsg = "Axiode Error";
      try {
        const parsed = JSON.parse(errText);
        if (parsed.message) errorMsg = `Axiode Error: ${parsed.message}`;
      } catch (e) {}

      // Return 200 OK with the error message in the text field so the IDE extension directly displays it!
      const payload = {
        data: {
          id: crypto.randomUUID(),
          user_id: userId,
          range: "today",
          is_including_today: true,
          total_seconds: 0,
          human_readable_total: errorMsg,
          human_readable_daily_average: errorMsg,
          has_team_features: false,
          is_already_upgraded: false,
          is_upgrade_pending: false,
          grand_total: {
            text: errorMsg,
            digital: "0:00",
            decimal: "0.00",
            total_seconds: 0,
            hours: 0,
            minutes: 0,
          },
          categories: [],
        },
      };
      return Response.json(payload, { status: 200, headers: corsHeaders });
    }

    const categoryData = await response.json();
    let totalSeconds = 0;
    
    const categories = categoryData.map(c => {
      const secs = Number(c.total_seconds) || 0;
      totalSeconds += secs;
      return {
        name: c.category,
        text: formatDuration(secs),
        total_seconds: secs,
        digital: digital(secs),
        decimal: decimal(secs),
      };
    });

    const text = formatDuration(totalSeconds);
    const dig = digital(totalSeconds);
    const dec = decimal(totalSeconds);

    if (categories.length === 0) {
      categories.push({
        name: "coding",
        text,
        total_seconds: totalSeconds,
        digital: dig,
        decimal: dec,
      });
    }

    const payload = {
      data: {
        id: crypto.randomUUID(),
        user_id: userId,
        range: "today",
        is_including_today: true,
        total_seconds: totalSeconds,
        human_readable_total: text,
        human_readable_daily_average: text,
        has_team_features: false,
        is_already_upgraded: false,
        is_upgrade_pending: false,
        grand_total: {
          text,
          digital: dig,
          decimal: dec,
          total_seconds: totalSeconds,
          hours: Math.floor(totalSeconds / 3600),
          minutes: Math.round((totalSeconds % 3600) / 60),
        },
        categories,
      },
    };

    // Add 60-second cache header for standard compliance
    const headers = new Headers(corsHeaders);
    headers.set('Cache-Control', 'public, max-age=60');

    return Response.json(payload, { status: 200, headers });
  } catch (err) {
    console.error("Status bar handling error:", err);
    return Response.json({ error: "Internal Server Error" }, { status: 500, headers: corsHeaders });
  }
}
