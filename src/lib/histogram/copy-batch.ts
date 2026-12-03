export const DEFAULT_CONVEX_ARG_MAX_BYTES = 64 * 1024;

/**
 * Merge newly generated copy entries into an existing copy list by `slug`,
 * preserving untouched species and sorting deterministically by `slug`.
 */
export function mergeCopyEntries<T extends { slug: string }>(
  existing: readonly T[],
  incoming: readonly T[],
): T[] {
  const bySlug = new Map<string, T>();
  for (const entry of existing) {
    bySlug.set(entry.slug, entry);
  }
  for (const entry of incoming) {
    bySlug.set(entry.slug, entry);
  }
  return Array.from(bySlug.values()).sort((a, b) =>
    a.slug.localeCompare(b.slug),
  );
}

/**
 * Split copy entries into batches whose serialized `{ copies: [...] }` JSON
 * stays within `maxBytes` UTF-8 bytes, staying safely below Linux's
 * 128 KiB `MAX_ARG_STRLEN` limit when invoking `convex run`.
 */
export function chunkCopyEntries<T>(
  entries: readonly T[],
  maxBytes: number = DEFAULT_CONVEX_ARG_MAX_BYTES,
): T[][] {
  if (entries.length === 0) return [];
  const batches: T[][] = [];
  let current: T[] = [];

  for (const entry of entries) {
    const candidate = [...current, entry];
    const bytes = Buffer.byteLength(
      JSON.stringify({ copies: candidate }),
      "utf8",
    );
    if (current.length > 0 && bytes > maxBytes) {
      batches.push(current);
      current = [entry];
    } else {
      current = candidate;
    }
  }
  if (current.length > 0) {
    batches.push(current);
  }
  return batches;
}
