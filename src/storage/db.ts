import type { AppData } from './types'
import { emptyData, normalizeData } from './types'
import { APP_STORE, openKnowYouDb } from './cityCache'

const KEY = 'data'

export async function loadData(): Promise<AppData> {
  const db = await openKnowYouDb()
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(APP_STORE, 'readonly')
    const request = transaction.objectStore(APP_STORE).get(KEY)
    request.onsuccess = () => resolve(normalizeData(request.result ?? structuredClone(emptyData)))
    request.onerror = () => reject(request.error)
    transaction.oncomplete = () => db.close()
    transaction.onerror = () => { db.close(); reject(transaction.error) }
  })
}

export async function saveData(data: AppData): Promise<void> {
  const db = await openKnowYouDb()
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(APP_STORE, 'readwrite')
    transaction.objectStore(APP_STORE).put(data, KEY)
    transaction.oncomplete = () => { db.close(); resolve() }
    transaction.onerror = () => { db.close(); reject(transaction.error) }
    transaction.onabort = () => { db.close(); reject(transaction.error) }
  })
}
