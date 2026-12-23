import { createServer } from 'node:http';
import { createSuggestions } from './suggestions.mjs';

const port = Number(process.env.PORT || 8787);
createServer({ requestTimeout: 15000, headersTimeout: 10000 }, createSuggestions(process.env)).listen(
  port,
  '127.0.0.1',
  () => console.log('Suggestion API listening on localhost port', port),
);
