// MOCKED — in-memory Redis store, data lost on container sleep
const store = new Map();
const expirations = new Map();

const isExpired = (key) => {
  const exp = expirations.get(key);
  if (exp && Date.now() > exp) {
    store.delete(key);
    expirations.delete(key);
    return true;
  }
  return false;
};

export const redis = {
  isOpen: true,
  get: async (k) => {
    if (isExpired(k)) return null;
    return store.get(k) ?? null;
  },
  set: async (k, v, options) => {
    store.set(k, v);
    if (options?.EX) {
      expirations.set(k, Date.now() + options.EX * 1000);
    } else {
      expirations.delete(k);
    }
    return "OK";
  },
  del: async (k) => {
    expirations.delete(k);
    return store.delete(k);
  },
  incr: async (k) => {
    const n = (Number(store.get(k)) || 0) + 1;
    store.set(k, n);
    return n;
  },
  keys: async (pattern = "*") => {
    const regex = new RegExp(
      "^" + pattern.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*") + "$"
    );
    const result = [];
    for (const k of store.keys()) {
      if (!isExpired(k) && regex.test(k)) {
        result.push(k);
      }
    }
    return result;
  },
  quit: async () => "OK",
};

export const getRedisClient = async () => redis;
