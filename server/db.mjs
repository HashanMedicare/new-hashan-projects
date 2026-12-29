import { MongoClient } from 'mongodb';

let cachedClient = null;
let cachedDb = null;

export function isMongoConfigured(env = process.env) {
  return Boolean(env.MONGODB_URI && env.MONGODB_URI.trim());
}

export async function getDb(env = process.env) {
  if (!isMongoConfigured(env)) return null;
  if (cachedDb) return cachedDb;

  const uri = env.MONGODB_URI.trim();
  const dbName = (env.MONGODB_DB || 'hashan_projects').trim();

  if (!cachedClient) {
    cachedClient = new MongoClient(uri, {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 5000,
    });
    await cachedClient.connect();
  }

  cachedDb = cachedClient.db(dbName);
  return cachedDb;
}

export async function closeDb() {
  if (cachedClient) {
    await cachedClient.close();
    cachedClient = null;
    cachedDb = null;
  }
}
