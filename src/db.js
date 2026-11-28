const DB_NAME = "School_Groups";
const STORE_NAME = "Groups";

let dbPromise = null;

export function openDatabase() {
  if (dbPromise) return dbPromise;

  const promise = new Promise((resolve, reject) => {
    if (!("indexedDB" in window)) {
      reject(new Error("IndexedDB is not supported in this browser."));
      return;
    }

    const request = indexedDB.open(DB_NAME);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: "name" });
        store.createIndex("by_name", "name", { unique: true });
      }
    };

    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
        window.dispatchEvent(new Event("numberdraw:versionchange"));
      };
      resolve(db);
    };

    request.onerror = () => {
      reject(request.error || new Error("Could not open browser storage."));
    };

    request.onblocked = () => {
      reject(new Error("Browser storage is blocked by another tab."));
    };
  });

  dbPromise = promise.catch((error) => {
    dbPromise = null;
    throw error;
  });

  return dbPromise;
}

export async function closeDatabase() {
  if (!dbPromise) return;

  const db = await dbPromise.catch(() => null);
  if (db) db.close();
  dbPromise = null;
}

export async function getAllGroups() {
  const db = await openDatabase();

  return new Promise((resolve, reject) => {
    let transaction;
    try {
      transaction = db.transaction(STORE_NAME, "readonly");
    } catch (error) {
      reject(error);
      return;
    }

    const request = transaction.objectStore(STORE_NAME).getAll();
    request.onsuccess = () => resolve(request.result || []);
    request.onerror = () => reject(request.error);
    transaction.onabort = () =>
      reject(transaction.error || new Error("Could not read groups."));
  });
}

export async function addGroup(group) {
  const db = await openDatabase();

  return new Promise((resolve, reject) => {
    let transaction;
    try {
      transaction = db.transaction(STORE_NAME, "readwrite");
      transaction.objectStore(STORE_NAME).add(group);
    } catch (error) {
      reject(error);
      return;
    }

    transaction.oncomplete = () => resolve();
    transaction.onerror = () =>
      reject(transaction.error || new Error("Could not save the group."));
    transaction.onabort = () =>
      reject(transaction.error || new Error("Could not save the group."));
  });
}

export async function deleteRecord(name) {
  const db = await openDatabase();

  return new Promise((resolve, reject) => {
    let transaction;
    try {
      transaction = db.transaction(STORE_NAME, "readwrite");
      transaction.objectStore(STORE_NAME).delete(name);
    } catch (error) {
      reject(error);
      return;
    }

    transaction.oncomplete = () => resolve();
    transaction.onerror = () =>
      reject(transaction.error || new Error("Could not delete the group."));
    transaction.onabort = () =>
      reject(transaction.error || new Error("Could not delete the group."));
  });
}

/**
 * Reads and updates one group inside a single readwrite transaction, so rapid
 * clicks cannot overwrite a newer `next` value.
 */
export async function mutateGroup(name, mutate) {
  const db = await openDatabase();

  return new Promise((resolve, reject) => {
    let transaction;
    try {
      transaction = db.transaction(STORE_NAME, "readwrite");
    } catch (error) {
      reject(error);
      return;
    }

    let updatedGroup = null;
    let failure = null;
    const store = transaction.objectStore(STORE_NAME);
    const request = store.get(name);

    request.onsuccess = () => {
      const group = request.result;
      if (!group) return;

      try {
        const nextGroup = mutate(group);
        if (nextGroup) {
          store.put(nextGroup);
          updatedGroup = nextGroup;
        }
      } catch (error) {
        failure = error;
        transaction.abort();
      }
    };

    request.onerror = () => {
      failure = request.error;
    };

    transaction.oncomplete = () => resolve(updatedGroup);
    transaction.onerror = () =>
      reject(
        failure || transaction.error || new Error("Could not update the group."),
      );
    transaction.onabort = () =>
      reject(
        failure || transaction.error || new Error("Could not update the group."),
      );
  });
}

export function deleteDatabase() {
  return new Promise((resolve, reject) => {
    if (!("indexedDB" in window)) {
      reject(new Error("IndexedDB is not supported in this browser."));
      return;
    }

    const request = indexedDB.deleteDatabase(DB_NAME);
    request.onsuccess = () => resolve();
    request.onerror = () =>
      reject(request.error || new Error("Could not delete browser storage."));
    request.onblocked = () =>
      reject(new Error("Close other Number Draw tabs and try again."));
  });
}
