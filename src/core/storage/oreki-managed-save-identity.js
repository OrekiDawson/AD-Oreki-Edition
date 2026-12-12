export function managedSaveKey() {
  const slot = globalThis.GameStorage?.currentSlot;
  const createdAt = globalThis.player?.records?.gameCreatedTime;
  return Number.isInteger(slot) && slot >= 0 && slot <= 2 && Number.isFinite(createdAt)
    ? `${slot}:${createdAt}` : null;
}

export function isUniqueLegacySave(saveKey) {
  const [slot, createdAt] = saveKey.split(":").map(Number);
  const saves = globalThis.GameStorage?.saves;
  return saves?.[slot] != null && saves[slot] === globalThis.player &&
    Object.values(saves).filter(save => save?.records?.gameCreatedTime === createdAt).length === 1;
}

// 保存可能在设备上异步落盘；回执只能清理本次快照仍拥有的记录。
export function createDeferredReleaseCleanup() {
  const pending = new WeakMap();
  return {
    has(owner, saveKey) {
      return pending.get(owner)?.saveKey === saveKey;
    },
    remember(owner, saveKey, records) {
      if (!owner || saveKey === null) return;
      pending.set(owner, { saveKey, records: records.filter(({ key, raw }) => key && raw != null) });
    },
    forget(owner) {
      pending.delete(owner);
    },
    capture(owner) {
      const release = pending.get(owner);
      if (!release?.records.length || release.saveKey !== managedSaveKey()) return null;
      return () => {
        if (pending.get(owner) !== release) return;
        try {
          for (const { key, raw, legacy, consume } of release.records) {
            if (legacy && !isUniqueLegacySave(release.saveKey)) continue;
            if (localStorage.getItem(key) !== raw) continue;
            if (consume) consume(localStorage, key, raw);
            else localStorage.removeItem(key);
          }
          // 在同一个存档实例内仍记得已经恢复，直到下一次接管。
          release.records = [];
        } catch (e) { /* 删除失败时留给下一次成功保存重试 */ }
      };
    },
  };
}
