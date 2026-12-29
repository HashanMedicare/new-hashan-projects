import dns from 'node:dns';
import { createApiMiddleware } from '../server/api.mjs';
import { createSuggestions } from '../server/suggestions.mjs';

try {
  dns.setServers(['8.8.8.8', '1.1.1.1']);
} catch {
  // Ignore if runtime restricts custom DNS servers
}

const api = createApiMiddleware(process.env);
const suggestions = createSuggestions(process.env);

export default async function handler(req, res) {
  return api(req, res, () => suggestions(req, res));
}
