export function parsePageParam(raw: unknown, defaultVal: number, max: number): number {
  const n = typeof raw === 'string' ? Number(raw) : typeof raw === 'number' ? raw : NaN;
  if (!Number.isFinite(n) || n < 0) return defaultVal;
  return Math.min(Math.floor(n), max);
}
