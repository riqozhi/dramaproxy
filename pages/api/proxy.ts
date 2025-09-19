// Pages Router API route with Edge runtime
export const config = { runtime: 'edge' };

const ALLOW_HOSTS = new Set(['www.dramaboxdb.com']);
const ALLOW_PATH_PREFIX = '/_next/data/';

export default async function handler(req: Request): Promise<Response> {
  try {
    const { searchParams } = new URL(req.url);
    const target = searchParams.get('target');
    if (!target) {
      return new Response(JSON.stringify({ error: 'Missing target param' }), { status: 400 });
    }

    let t: URL;
    try { t = new URL(target); } catch {
      return new Response(JSON.stringify({ error: 'Invalid URL' }), { status: 400 });
    }

    if (t.protocol !== 'https:' || !ALLOW_HOSTS.has(t.hostname) || !t.pathname.startsWith(ALLOW_PATH_PREFIX)) {
      return new Response(JSON.stringify({ error: 'Forbidden target' }), { status: 403 });
    }

    const upstream = await fetch(t.toString(), {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; dramabox-proxy/1.0)',
        'Accept': 'application/json,text/plain,*/*',
        'Accept-Language': 'en-US,en;q=0.9,id-ID;q=0.8',
        'Cache-Control': 'no-cache'
      },
      cache: 'no-store',
      redirect: 'follow'
    });

    if (!upstream.ok) {
      return new Response(JSON.stringify({ error: `Upstream ${upstream.status}` }), {
        status: upstream.status,
        headers: { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*' }
      });
    }

    const body = await upstream.text();
    const ct = upstream.headers.get('content-type') || '';
    if (!ct.includes('application/json') && body.trim().startsWith('<')) {
      return new Response(JSON.stringify({ error: 'Upstream returned HTML (mungkin buildId salah)' }), {
        status: 502,
        headers: { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*' }
      });
    }

    return new Response(body, {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Access-Control-Allow-Origin': '*'
      }
    });
  } catch (e: any) {
    return new Response(JSON.stringify({ error: String(e?.message || e) }), {
      status: 500,
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*' }
    });
  }
}
