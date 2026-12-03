// Etat partage entre le web et le terminal.
// En ligne : Upstash Redis (variables d'env injectees par Vercel / Upstash).
// En local sans variables : memoire du processus (perdue au redemarrage).

const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;

let redis = null;
if (url && token) {
  const { Redis } = require('@upstash/redis');
  redis = new Redis({ url, token });
}

const P = 'namib:';
const LOG_MAX = 30;
const mem = { sets: {}, lists: {}, kv: {} };
const parse = (x) => (typeof x === 'string' ? JSON.parse(x) : x);

// --- ensembles (elements coches, missions faites) ---------------------------
async function members(name) {
  if (redis) return (await redis.smembers(P + 'set:' + name)) || [];
  return [...(mem.sets[name] || [])];
}
async function add(name, id) {
  if (redis) return redis.sadd(P + 'set:' + name, id);
  (mem.sets[name] = mem.sets[name] || new Set()).add(id);
}
async function remove(name, id) {
  if (redis) return redis.srem(P + 'set:' + name, id);
  mem.sets[name]?.delete(id);
}
async function clear(name) {
  if (redis) return redis.del(P + 'set:' + name);
  delete mem.sets[name];
}

// --- listes bornees (journal, controles de vigilance) -----------------------
async function push(name, entry, max = LOG_MAX) {
  if (redis) {
    await redis.lpush(P + 'list:' + name, JSON.stringify(entry));
    await redis.ltrim(P + 'list:' + name, 0, max - 1);
    return;
  }
  const l = (mem.lists[name] = mem.lists[name] || []);
  l.unshift(entry);
  l.length = Math.min(l.length, max);
}
async function list(name, n = LOG_MAX) {
  if (redis) return ((await redis.lrange(P + 'list:' + name, 0, n - 1)) || []).map(parse);
  return (mem.lists[name] || []).slice(0, n);
}

// --- valeurs simples (defi de vigilance en cours) ---------------------------
async function get(key) {
  if (redis) return parse(await redis.get(P + key));
  return mem.kv[key] ?? null;
}
async function set(key, value, ttlSec) {
  if (redis) return redis.set(P + key, JSON.stringify(value), ttlSec ? { ex: ttlSec } : undefined);
  mem.kv[key] = value;
}

module.exports = { members, add, remove, clear, push, list, get, set, backend: redis ? 'redis' : 'memoire' };
