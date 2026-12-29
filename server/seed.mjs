import { existsSync, readFileSync } from 'node:fs';
import { getDb, closeDb } from './db.mjs';

if (existsSync('.env.local') && typeof process.loadEnvFile === 'function') {
  process.loadEnvFile('.env.local');
}

const db = await getDb();
if (!db) {
  console.error('MONGODB_URI is not configured in .env.local');
  process.exit(1);
}

const catalog = JSON.parse(readFileSync('src/data/catalog.json', 'utf8'));
const productsCol = db.collection('products');
await productsCol.createIndex({ slug: 1 }, { unique: true });

const ops = catalog.map((p) => ({
  updateOne: {
    filter: { slug: p.slug },
    update: { $set: p },
    upsert: true,
  },
}));

const res = await productsCol.bulkWrite(ops);
const count = await productsCol.countDocuments();
console.log(
  `MongoDB seeded: ${count} products (upserted: ${res.upsertedCount}, matched: ${res.matchedCount})`
);
await closeDb();
