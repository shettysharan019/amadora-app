/**
 * A thin promise wrapper over IndexedDB, the phone's own database. Two object stores:
 * `kv` for single records (profile, meta, weights, avoid, the workout in progress) and
 * `sessions`, one row per finished workout, so saving a workout never rewrites the history.
 */

const NAME = "amadora";
const VERSION = 1;

let opening: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  opening ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(NAME, VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("kv")) db.createObjectStore("kv");
      if (!db.objectStoreNames.contains("sessions")) db.createObjectStore("sessions", { keyPath: "id" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      opening = null;
      reject(req.error);
    };
  });
  return opening;
}

function done(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

function result<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function getAll(): Promise<{ kv: Record<string, unknown>; sessions: unknown[] }> {
  const db = await open();
  const tx = db.transaction(["kv", "sessions"], "readonly");
  const kvStore = tx.objectStore("kv");
  const [keys, values, sessions] = await Promise.all([
    result(kvStore.getAllKeys()),
    result(kvStore.getAll()),
    result(tx.objectStore("sessions").getAll()),
  ]);
  const kv: Record<string, unknown> = {};
  keys.forEach((k, i) => (kv[String(k)] = values[i]));
  return { kv, sessions };
}

export async function putKv(key: string, value: unknown): Promise<void> {
  const db = await open();
  const tx = db.transaction("kv", "readwrite");
  if (value === undefined) tx.objectStore("kv").delete(key);
  else tx.objectStore("kv").put(value, key);
  return done(tx);
}

export async function putSession(value: { id: string }): Promise<void> {
  const db = await open();
  const tx = db.transaction("sessions", "readwrite");
  tx.objectStore("sessions").put(value);
  return done(tx);
}

export async function deleteSession(id: string): Promise<void> {
  const db = await open();
  const tx = db.transaction("sessions", "readwrite");
  tx.objectStore("sessions").delete(id);
  return done(tx);
}

/** Replace everything at once (restore, import, wipe). */
export async function replaceAll(kv: Record<string, unknown>, sessions: { id: string }[]): Promise<void> {
  const db = await open();
  const tx = db.transaction(["kv", "sessions"], "readwrite");
  const k = tx.objectStore("kv");
  const s = tx.objectStore("sessions");
  k.clear();
  s.clear();
  for (const [key, value] of Object.entries(kv)) if (value !== undefined) k.put(value, key);
  for (const row of sessions) s.put(row);
  return done(tx);
}

/** Ask the browser not to evict this app's storage under disk pressure. */
export async function persist(): Promise<boolean> {
  try {
    if (!navigator.storage?.persist) return false;
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}
