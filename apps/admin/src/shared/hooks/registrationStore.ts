export interface SavedRegistration<T> {
  title: string
  form: T
  step: number
  savedAt: number
  hadLocation: boolean
}

let connection: Promise<IDBDatabase> | undefined

function openStore() {
  if (!connection) {
    connection = new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('hashi.admin.registrations', 1)
      request.onupgradeneeded = () => request.result.createObjectStore('drafts')
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    }).catch((error) => {
      connection = undefined
      throw error
    })
  }
  return connection
}

async function transact<T>(op: (store: IDBObjectStore) => IDBRequest<T>) {
  const db = await openStore()
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction('drafts', 'readwrite')
    const request = op(tx.objectStore('drafts'))
    tx.oncomplete = () => resolve(request.result)
    tx.onabort = () => reject(tx.error)
  })
}

export const registrationStore = {
  read: <T>(key: string): Promise<SavedRegistration<T> | undefined> =>
    transact((store) => store.get(key)),
  write: <T>(key: string, data: SavedRegistration<T>) =>
    transact((store) => store.put(data, key)),
  remove: (key: string, previousKey?: string) =>
    transact((store) => {
      if (previousKey) store.delete(previousKey)
      return store.delete(key)
    }),
}
