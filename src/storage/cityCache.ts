/**
 * Separate IndexedDB object stores for Career City and Dev City data.
 * Keeps Community Chat reads/writes fast even when 2,300–10,000 connections are cached.
 * Safely upgrades the existing `know-you` database from v1 to v2 without touching `app`.
 */
export const DB_NAME = 'know-you'
export const DB_VERSION = 2
export const APP_STORE = 'app'
export const CACHE_STORE = 'city-cache'

export const CAREER_CACHE_KEY = 'career-city'
export const DEV_CACHE_KEY = 'dev-city'

export function openKnowYouDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(APP_STORE)) {
        db.createObjectStore(APP_STORE)
      }
      if (!db.objectStoreNames.contains(CACHE_STORE)) {
        db.createObjectStore(CACHE_STORE)
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

export async function readCache<T>(key: string): Promise<T | null> {
  const db = await openKnowYouDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(CACHE_STORE, 'readonly')
    const req = tx.objectStore(CACHE_STORE).get(key)
    req.onsuccess = () => resolve((req.result as T | undefined) ?? null)
    req.onerror = () => reject(req.error)
    tx.oncomplete = () => db.close()
    tx.onerror = () => {
      db.close()
      reject(tx.error)
    }
  })
}

export async function writeCache<T>(key: string, value: T): Promise<void> {
  const db = await openKnowYouDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(CACHE_STORE, 'readwrite')
    tx.objectStore(CACHE_STORE).put(value, key)
    tx.oncomplete = () => {
      db.close()
      resolve()
    }
    tx.onerror = () => {
      db.close()
      reject(tx.error)
    }
    tx.onabort = () => {
      db.close()
      reject(tx.error)
    }
  })
}

export async function removeCache(key: string): Promise<void> {
  const db = await openKnowYouDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(CACHE_STORE, 'readwrite')
    tx.objectStore(CACHE_STORE).delete(key)
    tx.oncomplete = () => {
      db.close()
      resolve()
    }
    tx.onerror = () => {
      db.close()
      reject(tx.error)
    }
  })
}
