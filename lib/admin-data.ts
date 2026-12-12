export function normalizeListResponse<T>(payload: unknown, key: string): T[] {
  if (Array.isArray(payload)) return payload as T[];

  if (payload && typeof payload === "object") {
    const list = (payload as Record<string, unknown>)[key];
    if (Array.isArray(list)) return list as T[];
  }

  throw new Error(`Format respons ${key} tidak valid.`);
}
