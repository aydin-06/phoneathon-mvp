/**
 * Slug helpers. Slugs are generated server-side from a name and must be
 * unique within a scope (all participants in an org; all campaigns in an
 * org) so the public `/donate/[slug]` and `/manager/campaigns` URLs
 * resolve to exactly one row. Never trust a slug sent by the client.
 */

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "") // strip combining accent marks
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

/**
 * Return a slug derived from `base` that isn't already in `taken`: the
 * plain slug if free, otherwise `slug-2`, `slug-3`, … `fallback` is used
 * when `base` slugifies to an empty string (e.g. a name with no ASCII
 * letters).
 */
export function uniqueSlug(
  base: string,
  taken: Iterable<string>,
  fallback = "x"
): string {
  const takenSet = new Set(taken);
  const root = slugify(base) || fallback;
  if (!takenSet.has(root)) return root;
  for (let n = 2; ; n++) {
    const candidate = `${root}-${n}`;
    if (!takenSet.has(candidate)) return candidate;
  }
}
