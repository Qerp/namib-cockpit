// redis si les variables sont la (vercel), sinon en memoire.
// si redis rame ou tombe, on bascule en memoire 30 s : l'accueil doit toujours repondre

const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;

let redis = null;
if (url && token) {
  const { Redis } = require('@upstash/redis');
  redis = new Redis({ url, token, retry: { retries: 0 } });
}

const P = 'namib:';
const LOG_MAX = 30;
const TIMEOUT_MS = 2500;
const PAUSE_MS = 30e3;
const mem = { sets: {}, lists: {}, kv: {} };
const parse = (x) => (typeof x === 'string' ? JSON.parse(x) : x);
let downUntil = 0;

async function run(onRedis, onMem) {
  if (!redis || Date.now() < downUntil) return onMem();
  let timer;
  try {
    const timeout = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('redis trop lent')), TIMEOUT_MS); });
    return await Promise.race([onRedis(), timeout]);
  } catch (e) {
    console.error('redis indisponible, repli en memoire :', e.message);
    downUntil = Date.now() + PAUSE_MS;
    return onMem();
  } finally {
    clearTimeout(timer);
  }
}

const members = (name) => run(
  async () => (await redis.smembers(P + 'set:' + name)) || [],
  () => [...(mem.sets[name] || [])],
);
const add = (name, id) => run(
  () => redis.sadd(P + 'set:' + name, id),
  () => { (mem.sets[name] = mem.sets[name] || new Set()).add(id); },
);
const remove = (name, id) => run(
  () => redis.srem(P + 'set:' + name, id),
  () => { mem.sets[name]?.delete(id); },
);
const clear = (name) => run(
  () => redis.del(P + 'set:' + name),
  () => { delete mem.sets[name]; },
);

const push = (name, entry, max = LOG_MAX) => run(
  async () => {
    await redis.lpush(P + 'list:' + name, JSON.stringify(entry));
    await redis.ltrim(P + 'list:' + name, 0, max - 1);
  },
  () => {
    const l = (mem.lists[name] = mem.lists[name] || []);
    l.unshift(entry);
    l.length = Math.min(l.length, max);
  },
);
const list = (name, n = LOG_MAX) => run(
  async () => ((await redis.lrange(P + 'list:' + name, 0, n - 1)) || []).map(parse),
  () => (mem.lists[name] || []).slice(0, n),
);

const get = (key) => run(
  async () => parse(await redis.get(P + key)),
  () => {
    const v = mem.kv[key];
    if (!v || (v.exp && v.exp < Date.now())) return null;
    return v.value;
  },
);
const set = (key, value, ttlSec) => run(
  () => redis.set(P + key, JSON.stringify(value), ttlSec ? { ex: ttlSec } : undefined),
  () => { mem.kv[key] = { value, exp: ttlSec ? Date.now() + ttlSec * 1000 : 0 }; },
);

function backend() {
  if (!redis) return 'memoire';
  return Date.now() < downUntil ? 'memoire (redis en panne)' : 'redis';
}

module.exports = { members, add, remove, clear, push, list, get, set, backend };
