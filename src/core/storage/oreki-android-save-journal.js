const DATABASE = "oreki-android-saves";
const STORE = "root-saves";

export async function openAndroidSaveJournal(factory = globalThis.indexedDB) {
  const database = await new Promise((resolve, reject) => {
    const request = factory.open(DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error("存档数据库正被另一个页面使用"));
    request.onsuccess = () => resolve(request.result);
  });
  database.onversionchange = () => database.close();

  function commit(write) {
    return new Promise((resolve, reject) => {
      const transaction = database.transaction(STORE, "readwrite", { durability: "strict" });
      if (transaction.durability !== "strict") {
        transaction.abort();
        reject(new Error("当前 WebView 不支持持久存档事务"));
        return;
      }
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(transaction.error ?? new Error("存档事务已中止"));
      write(transaction.objectStore(STORE));
    });
  }

  try {
    // 验证可提交严格事务，不写入任何存档。
    await commit(() => {});
  } catch (error) {
    database.close();
    throw error;
  }

  return {
    read(key) {
      return new Promise((resolve, reject) => {
        const request = database.transaction(STORE).objectStore(STORE).get(key);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    },
    write(key, encoded) {
      return commit(store => store.put(encoded, key));
    },
  };
}
