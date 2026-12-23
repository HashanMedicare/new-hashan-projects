import { configured, propose } from './provider.mjs';

export function createSuggestions(env, { transport = fetch, timeout = 12000, now = Date.now } = {}) {
  const clients = new Map();
  let reset = now() + 60000;
  let total = 0;
  let active = 0;
  return async function handle(req, res, next) {
    if (req.url.split('?')[0] !== '/api/suggestions') {
      if (next) return next();
      res.writeHead(404).end();
      return;
    }
    function reply(status, payload) {
      res.writeHead(status, {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      });
      res.end(JSON.stringify(typeof payload === 'string' ? { error: payload } : payload));
    }
    const available = configured(env);
    if (req.method === 'GET') return reply(200, { available });
    if (req.method !== 'POST') return reply(405, 'Use POST.');
    if (
      req.headers['sec-fetch-site'] === 'cross-site' ||
      (env.SITE_ORIGIN && req.headers.origin && req.headers.origin !== env.SITE_ORIGIN)
    ) {
      return reply(403, 'Origin rejected.');
    }
    if (!available) return reply(503, 'Automatic suggestions are unavailable.');
    if (now() >= reset) {
      reset = now() + 60000;
      total = 0;
      clients.clear();
    }
    const ip = req.socket.remoteAddress;
    const count = clients.get(ip) || 0;
    if (count >= 6 || total >= 60 || active >= 4) {
      res.setHeader('Retry-After', Math.max(1, Math.ceil((reset - now()) / 1000)));
      return reply(429, 'Too many requests. Please try again in a minute.');
    }
    clients.set(ip, count + 1);
    total++;
    if (req.headers['content-type']?.split(';')[0].trim() !== 'application/json')
      return reply(415, 'Expected JSON.');
    if (Number(req.headers['content-length']) > 8192) return reply(413, 'Description too long.');
    let description;
    try {
      const chunks = [];
      let bytes = 0;
      for await (const chunk of req.iterator({ destroyOnReturn: false })) {
        bytes += chunk.length;
        if (bytes > 8192) {
          req.resume();
          return reply(413, 'Description too long.');
        }
        chunks.push(chunk);
      }
      const input = JSON.parse(Buffer.concat(chunks).toString());
      if (typeof input?.description !== 'string' || Object.keys(input).length !== 1)
        return reply(400, 'Expected only a description.');
      description = input.description.trim();
      if (description.length < 10 || description.length > 1800)
        return reply(400, 'Use 10 to 1800 characters.');
    } catch {
      return reply(400, 'Invalid JSON.');
    }
    if (active >= 4) return reply(429, 'Please try again later.');
    active++;
    const signal = AbortSignal.timeout(timeout);
    try {
      reply(200, await propose(description, env, signal, transport));
    } catch {
      if (signal.aborted) reply(504, 'Suggestion request timed out.');
      else reply(502, 'No usable suggestions returned.');
    } finally {
      active--;
    }
  };
}
