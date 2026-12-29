import { existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { createSuggestions } from './suggestions.mjs';
import { createApiMiddleware } from './api.mjs';
import { getDb, isMongoConfigured } from './db.mjs';
import { isInventoryConfigured, retryFailedSyncJobs, syncAllFromCentral } from './inventorySync.mjs';

if (existsSync('.env.local') && typeof process.loadEnvFile === 'function') {
  process.loadEnvFile('.env.local');
}

const port = Number(process.env.PORT || 8787);
const api = createApiMiddleware(process.env);
const suggestions = createSuggestions(process.env);

createServer({ requestTimeout: 15000, headersTimeout: 10000 }, (req, res) => {
  api(req, res, () => suggestions(req, res));
}).listen(port, '127.0.0.1', () => {
  console.log('Hashan Projects API listening on localhost port', port);

  if (isMongoConfigured(process.env) && isInventoryConfigured(process.env)) {
    const intervalMs = Math.max(60_000, Number(process.env.INVENTORY_SYNC_INTERVAL_MS || 900_000));
    setInterval(async () => {
      try {
        const db = await getDb(process.env);
        if (!db) return;
        const settings = await db.collection('inventory_settings').findOne({ _id: 'default' });
        if (settings && settings.autoSyncEnabled === false) return;
        await retryFailedSyncJobs(db, process.env, fetch);
        await syncAllFromCentral(db, process.env, fetch, 'scheduled');
      } catch (err) {
        console.error('Scheduled inventory sync error:', err.message);
      }
    }, intervalMs).unref();
  }
});
