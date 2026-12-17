/** URL query string <-> search object, as plain text values (routes parse numbers themselves). */

export function parsePlainSearch(query: string): Record<string, string> {
  return Object.fromEntries(new URLSearchParams(query));
}

export function stringifyPlainSearch(search: Record<string, unknown>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(search)) {
    if (value !== undefined && value !== null && value !== "") params.set(key, String(value));
  }
  // Commas are safe in a query string; keep "ids=1,2" readable.
  const text = params.toString().replaceAll("%2C", ",");
  return text ? `?${text}` : "";
}
