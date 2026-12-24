import { randomBytes, scrypt as scryptCallback, timingSafeEqual, createHash } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { promisify } from 'node:util';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cats as seedCats } from '../src/data.js';

const scrypt = promisify(scryptCallback);
const projectDirectory = path.dirname(fileURLToPath(new URL('../package.json', import.meta.url)));
const dataDirectory = path.resolve(process.env.DATA_DIR || path.join(projectDirectory, 'data'));
const dataFile = path.join(dataDirectory, 'meow-match.json');
const database = {
  cats: [],
  users: [],
  adoptions: [],
  sessions: [],
  contactMessages: [],
  passwordResetTokens: [],
  catIntakes: [],
  catUpdates: [],
  siteSettings: {},
};
let writeQueue = Promise.resolve();
let sequence = 0;

export async function initializeStore() {
  await mkdir(dataDirectory, { recursive: true });
  try {
    const stored = JSON.parse(await readFile(dataFile, 'utf8'));
    for (const table of ['cats', 'users', 'adoptions', 'sessions', 'contactMessages', 'passwordResetTokens', 'catIntakes', 'catUpdates']) {
      database[table] = Array.isArray(stored[table]) ? stored[table] : [];
    }
    database.siteSettings = stored.siteSettings && typeof stored.siteSettings === 'object' && !Array.isArray(stored.siteSettings)
      ? stored.siteSettings
      : {};
    if (database.cats.length === 0) database.cats = structuredClone(seedCats);
  } catch (error) {
    if (error.code !== 'ENOENT') throw new Error(`Could not read application database: ${error.message}`);
    database.cats = structuredClone(seedCats);
    await persistStore();
  }

  const catIdMap = new Map();
  database.cats = database.cats.map((cat) => {
    if (typeof cat.id !== 'string' || !cat.id.startsWith('M') || cat.id.startsWith('ML')) return cat;
    const migratedId = `ML${cat.id.slice(1)}`;
    catIdMap.set(cat.id, migratedId);
    return { ...cat, id: migratedId };
  });
  if (catIdMap.size) {
    for (const user of database.users) {
      user.favoriteCatIds = (user.favoriteCatIds || []).map((id) => catIdMap.get(id) || id);
    }
    for (const item of [...database.adoptions, ...database.catIntakes, ...database.catUpdates]) {
      if (catIdMap.has(item.catId)) item.catId = catIdMap.get(item.catId);
    }
    await persistStore();
  }
}

export function getStore() {
  return database;
}

export function persistStore() {
  const contents = JSON.stringify(database, null, 2);
  writeQueue = writeQueue.catch(() => {}).then(async () => {
    await mkdir(dataDirectory, { recursive: true });
    const temporaryFile = `${dataFile}.${process.pid}.${sequence += 1}.tmp`;
    await writeFile(temporaryFile, contents, { encoding: 'utf8', mode: 0o600 });
    await rename(temporaryFile, dataFile);
  });
  return writeQueue;
}

export function createSessionToken() {
  return randomBytes(32).toString('base64url');
}

export function hashSessionToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const derivedKey = await scrypt(password, salt, 64);
  return `${salt.toString('hex')}:${derivedKey.toString('hex')}`;
}

export async function verifyPassword(password, passwordHash) {
  const [saltHex, keyHex] = String(passwordHash).split(':');
  if (!saltHex || !keyHex) return false;
  const expected = Buffer.from(keyHex, 'hex');
  const actual = await scrypt(password, Buffer.from(saltHex, 'hex'), expected.length);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
