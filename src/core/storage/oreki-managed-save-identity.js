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
