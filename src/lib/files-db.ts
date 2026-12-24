// Uploaded files stay on this device and use a separate database for each account.
const DB_NAME = "interntrack-files";
const STORE = "files";

function open(userId: string): Promise<IDBDatabase> {
  if (!userId) return Promise.reject(new Error("A signed-in user is required to access files."));
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(`${DB_NAME}:${userId}`, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("Could not open file storage"));
  });
}

async function run<T>(
  userId: string,
  mode: IDBTransactionMode,
  fn: (s: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await open(userId);
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const req = fn(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(req.result);
      tx.onerror = () => reject(tx.error ?? new Error("File storage failed"));
      tx.onabort = () => reject(tx.error ?? new Error("File storage failed"));
    });
  } finally {
    db.close();
  }
}

export const putFile = (userId: string, id: string, file: Blob) =>
  run(userId, "readwrite", (s) => s.put(file, id));
export const getFile = (userId: string, id: string) =>
  run<Blob | undefined>(userId, "readonly", (s) => s.get(id));
export const deleteFile = (userId: string, id: string) =>
  run(userId, "readwrite", (s) => s.delete(id));
export const clearFiles = (userId: string) => run(userId, "readwrite", (s) => s.clear());
