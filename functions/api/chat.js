export async function onRequest(context) {
  const { request, env } = context;
  const method = (request.method || 'GET').toUpperCase();

  const cors = {
    'access-control-allow-origin': '*',
    'access-control-allow-methods': 'POST, OPTIONS',
    'access-control-allow-headers': 'content-type, x-access-code',
  };

  if (method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: cors });
  }

  if (method === 'GET') {
    return new Response('OK /api/chat: Use POST with JSON body.', {
      status: 200,
      headers: { ...cors, 'content-type': 'text/plain; charset=utf-8' },
    });
  }

  if (method !== 'POST') {
    return new Response(null, { status: 405, headers: cors });
  }

  const accessCode = request.headers.get('X-Access-Code') || '';
  const expected = env.ACCESS_CODE || 'abcdedu01!';
  if (!accessCode || accessCode !== expected) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { ...cors, 'content-type': 'application/json' },
    });
  }

  const apiKey = env.OPENAI_API_KEY;
  if (!apiKey) {
    return new Response(JSON.stringify({ error: 'Missing OPENAI_API_KEY' }), {
      status: 500,
      headers: { ...cors, 'content-type': 'application/json' },
    });
  }

  let body;
  try {
    body = await request.json();
  } catch (e) {
    return new Response(JSON.stringify({ error: 'Invalid JSON' }), {
      status: 400,
      headers: { ...cors, 'content-type': 'application/json' },
    });
  }

  const { model = 'gpt-4o-mini', messages = [], stream = true } = body || {};

  const upstream = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({ model, messages, stream }),
  });

  if (!upstream.ok || !upstream.body) {
    const text = await upstream.text();
    return new Response(JSON.stringify({ error: 'Upstream error', detail: text }), {
      status: 502,
      headers: { ...cors, 'content-type': 'application/json' },
    });
  }

  const { readable, writable } = new TransformStream();
  upstream.body.pipeTo(writable);
  return new Response(readable, {
    headers: {
      ...cors,
      'content-type': 'text/event-stream; charset=utf-8',
      'cache-control': 'no-cache',
      'connection': 'keep-alive',
    },
  });
}


