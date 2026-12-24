/**
 * Cloudflare Worker Relay (Miễn phí 100.000 requests/ngày - Dùng đi đường ngoài trời qua 4G/5G)
 * Deploy trong 1 phút: npx wrangler deploy
 * Sau khi deploy, dán URL https://gnav-vela-relay.<subdomain>.workers.dev vào App & src/pages/pair/pair.ux
 */
const memoryRooms = new Map();

export default {
  async fetch(request) {
    const corsHeaders = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    };

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    const url = new URL(request.url);
    const match = url.pathname.match(/^\/room\/([a-zA-Z0-9_-]+)/);
    if (!match) {
      return new Response(
        JSON.stringify({ ok: true, service: 'GNav Cloudflare Vela Map Relay' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const pin = match[1];

    if (request.method === 'POST') {
      const text = await request.text();
      memoryRooms.set(pin, text);
      return new Response('{"ok":1}', {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (request.method === 'GET') {
      const saved = memoryRooms.get(pin);
      if (!saved) {
        return new Response('{"error":"empty"}', {
          status: 404,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      return new Response(saved, {
        headers: { ...corsHeaders, 'Content-Type': 'application/json; charset=utf-8' },
      });
    }

    return new Response('Method not allowed', { status: 405, headers: corsHeaders });
  },
};
