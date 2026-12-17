/** "1,2,2,x,3,4" -> [1, 2, 3] (unique positive ids, at most 3). */
export function parseIds(ids: string | undefined): number[] {
  const out: number[] = [];
  for (const part of (ids ?? "").split(",")) {
    const n = Number(part);
    if (Number.isInteger(n) && n > 0 && !out.includes(n)) out.push(n);
  }
  return out.slice(0, 3);
}
