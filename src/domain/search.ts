import type { Fragrance } from "./fragrance";

function normalizeSearchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['’`]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

export function filterCatalog(
  catalog: readonly Fragrance[],
  query: string,
): Fragrance[] {
  const normalizedQuery = normalizeSearchText(query);
  if (!normalizedQuery) {
    return [...catalog];
  }

  const tokens = normalizedQuery.split(" ");

  return catalog.filter((bottle) => {
    const haystack = normalizeSearchText(
      [
        bottle.name,
        bottle.house,
        bottle.family,
        bottle.concentration,
        ...bottle.notes.map((note) => note.name),
      ].join(" "),
    );

    return tokens.every((token) => haystack.includes(token));
  });
}
