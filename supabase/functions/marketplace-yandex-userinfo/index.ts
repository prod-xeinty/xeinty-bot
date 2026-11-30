const clientId = Deno.env.get('MARKETPLACE_YANDEX_CLIENT_ID');
const userinfoUrl = 'https://login.yandex.ru/info?format=json';

function json(payload: object, status = 200, cors = false) {
  return Response.json(payload, {
    status,
    headers: {
      'Cache-Control': 'no-store',
      ...(cors ? { 'Access-Control-Allow-Origin': '*' } : {}),
    },
  });
}

Deno.serve(async (request) => {
  if (request.method !== 'GET') return json({ error: 'method_not_allowed' }, 405);
  if (new URL(request.url).searchParams.get('status') === '1') {
    return json({ enabled: Boolean(clientId) }, 200, true);
  }

  if (!clientId) return json({ error: 'provider_not_configured' }, 503);
  const token = request.headers.get('Authorization')?.match(/^Bearer ([a-z0-9._~+\/-]+={0,2})$/i)?.[1];
  if (!token || token.length > 4096) return json({ error: 'invalid_token' }, 401);

  try {
    const upstream = await fetch(userinfoUrl, {
      headers: { Authorization: 'OAuth ' + token, Accept: 'application/json' },
      redirect: 'error',
      signal: AbortSignal.timeout(6000),
    });
    if (!upstream.ok) {
      return json({ error: upstream.status === 401 || upstream.status === 403 ? 'invalid_token' : 'provider_unavailable' }, upstream.status === 401 || upstream.status === 403 ? 401 : 502);
    }
    const identity: { client_id?: unknown; psuid?: unknown; display_name?: unknown } = await upstream.json();
    if (identity.client_id !== clientId || typeof identity.psuid !== 'string' || !identity.psuid || identity.psuid.length > 255) {
      return json({ error: 'invalid_identity' }, 401);
    }
    const name = typeof identity.display_name === 'string' ? identity.display_name.trim().slice(0, 60) : undefined;
    return json({ sub: identity.psuid, name: name || undefined });
  } catch {
    return json({ error: 'provider_unavailable' }, 502);
  }
});
