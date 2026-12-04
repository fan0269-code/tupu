export function hashString(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36);
}

export function slug(input: string): string {
  return hashString(input.trim().toLowerCase());
}

export function taskOriginKey(domainKey: string, stageTitle: string, taskTitle: string): string {
  return `${domainKey}|${slug(stageTitle)}|${slug(taskTitle)}`;
}

export function makeId(prefix: string, seed?: string): string {
  const base = seed ? slug(seed) : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${base}-${Date.now().toString(36)}`;
}
