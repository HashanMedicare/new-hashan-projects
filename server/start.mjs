import { existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { createSuggestions } from './suggestions.mjs';
import { createApiMiddleware } from './api.mjs';

if (existsSync('.env.local') && typeof process.loadEnvFile === 'function') {
  process.loadEnvFile('.env.local');
}

const port = Number(process.env.PORT || 8787);
const api = createApiMiddleware(process.env);
const suggestions = createSuggestions(process.env);

createServer({ requestTimeout: 15000, headersTimeout: 10000 }, (req, res) => {
  api(req, res, () => suggestions(req, res));
}).listen(port, '127.0.0.1', () =>
  console.log('Hashan Projects API listening on localhost port', port)
);
