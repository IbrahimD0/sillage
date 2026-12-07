import type { Concentration, Fragrance } from "@/domain/fragrance";
import type { ProposedBottle } from "./extract-bottles";

export type BottleMatch =
  | {
      status: "matched";
      proposal: ProposedBottle;
      fragrance: Fragrance;
    }
  | {
      status: "ambiguous";
      proposal: ProposedBottle;
      candidates: Fragrance[];
      rawLabel: string;
    }
  | {
      status: "unmatched";
      proposal: ProposedBottle;
      rawLabel: string;
    };

const HOUSE_ALIASES: Readonly<Record<string, string>> = {
  "d and g": "dolce and gabbana",
  dg: "dolce and gabbana",
  "dolce gabbana": "dolce and gabbana",
  ysl: "yves saint laurent",
  ck: "calvin klein",
  pdm: "parfums de marly",
  "giorgio armani": "emporio armani",
};

const CONCENTRATION_PHRASES: ReadonlyArray<{
  pattern: RegExp;
  canonical: Concentration;
}> = [
  { pattern: /\bextrait de parfum\b/g, canonical: "extrait" },
  { pattern: /\beau de parfum\b/g, canonical: "edp" },
  { pattern: /\beau de toilette\b/g, canonical: "edt" },
  { pattern: /\beau de cologne\b/g, canonical: "edc" },
  { pattern: /\bextrait\b/g, canonical: "extrait" },
  { pattern: /\bparfum\b/g, canonical: "parfum" },
  { pattern: /\bedp\b/g, canonical: "edp" },
  { pattern: /\bedt\b/g, canonical: "edt" },
  { pattern: /\bedc\b/g, canonical: "edc" },
];

const TRAILING_CONCENTRATION_REGEX =
  /\s+(?:extrait de parfum|eau de parfum|eau de toilette|eau de cologne|extrait|parfum|edp|edt|edc)(?:\s+spray)?$/;

function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/['’`]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function canonicalHouse(rawHouse: string): string {
  const normalized = normalizeText(rawHouse);
  const alias = HOUSE_ALIASES[normalized];
  return alias ? alias : normalized;
}

function normalizeConcentration(
  rawConcentration: string | undefined,
): Concentration | null {
  if (!rawConcentration) {
    return null;
  }

  const normalized = normalizeText(rawConcentration);
  for (const entry of CONCENTRATION_PHRASES) {
    entry.pattern.lastIndex = 0;
    if (entry.pattern.test(normalized)) {
      return entry.canonical;
    }
  }
  return null;
}

function normalizeNameForCompare(
  rawName: string,
  proposalHouse?: string,
): string {
  let normalized = normalizeText(rawName);

  if (proposalHouse) {
    const houseNorm = normalizeText(proposalHouse);
    const houseCanonical = canonicalHouse(proposalHouse);
    for (const prefix of [houseNorm, houseCanonical]) {
      if (prefix && normalized.startsWith(`${prefix} `)) {
        const stripped = normalized.slice(prefix.length).trim();
        if (stripped) {
          normalized = stripped;
          break;
        }
      }
    }
  }

  normalized = normalized
    .replace(/\bextrait de parfum\b/g, "extrait")
    .replace(/\beau de parfum\b/g, "edp")
    .replace(/\beau de toilette\b/g, "edt")
    .replace(/\beau de cologne\b/g, "edc");

  const withoutTrailing = normalized
    .replace(TRAILING_CONCENTRATION_REGEX, "")
    .trim();
  return withoutTrailing ? withoutTrailing : normalized;
}

function stripForHim(value: string): string {
  return value
    .replace(/\bfor him\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function hasWholeWordSubphrase(haystack: string, needle: string): boolean {
  if (!haystack || !needle) {
    return false;
  }
  return ` ${haystack} `.includes(` ${needle} `);
}

function housesMatch(proposedHouse: string, catalogHouse: string): boolean {
  const proposed = canonicalHouse(proposedHouse);
  const catalog = canonicalHouse(catalogHouse);

  if (!proposed || !catalog) {
    return false;
  }

  if (proposed === catalog) {
    return true;
  }

  return (
    hasWholeWordSubphrase(catalog, proposed) ||
    hasWholeWordSubphrase(proposed, catalog)
  );
}

function isWholeWordPrefix(shorter: string, longer: string): boolean {
  if (!shorter || !longer || shorter === longer) {
    return false;
  }
  return longer.startsWith(`${shorter} `);
}

function formatProposalLabel(proposal: ProposedBottle): string {
  const parts = [proposal.house];
  if (proposal.name) {
    parts.push(proposal.name);
  }
  if (proposal.concentration) {
    parts.push(proposal.concentration);
  }
  return parts.join(" ");
}

function narrowExactMatches(
  exactMatches: readonly Fragrance[],
  proposal: ProposedBottle,
  proposedConcentration: Concentration | null,
  rawLabel: string,
  requireHouseConfirmation: boolean,
): BottleMatch {
  const sameHouse = exactMatches.filter((bottle) =>
    housesMatch(proposal.house, bottle.house),
  );

  if (requireHouseConfirmation && sameHouse.length === 0) {
    return {
      status: "ambiguous",
      proposal,
      candidates: [...exactMatches],
      rawLabel,
    };
  }

  let narrowed = sameHouse.length > 0 ? sameHouse : [...exactMatches];

  if (narrowed.length === 1) {
    const onlyMatch = narrowed[0];
    if (onlyMatch) {
      return { status: "matched", proposal, fragrance: onlyMatch };
    }
  }

  if (proposedConcentration) {
    const byConcentration = narrowed.filter(
      (bottle) => bottle.concentration === proposedConcentration,
    );
    if (byConcentration.length === 1) {
      const onlyMatch = byConcentration[0];
      if (onlyMatch) {
        return { status: "matched", proposal, fragrance: onlyMatch };
      }
    }
    if (byConcentration.length > 1) {
      narrowed = byConcentration;
    }
  }

  return {
    status: "ambiguous",
    proposal,
    candidates: narrowed,
    rawLabel,
  };
}

type NameCandidate = {
  normalized: string;
  requireHouseConfirmation: boolean;
};

function buildExactNameCandidates(proposal: ProposedBottle): NameCandidate[] {
  const candidates: NameCandidate[] = [];
  const seen = new Set<string>();

  function pushCandidate(
    value: string,
    requireHouseConfirmation: boolean,
  ): void {
    const trimmed = value.trim();
    if (!trimmed || seen.has(trimmed)) {
      return;
    }
    seen.add(trimmed);
    candidates.push({ normalized: trimmed, requireHouseConfirmation });
  }

  if (proposal.name) {
    const nameOnly = normalizeNameForCompare(proposal.name, proposal.house);
    pushCandidate(nameOnly, true);
    pushCandidate(stripForHim(nameOnly), true);

    if (proposal.concentration) {
      const withConcentration = normalizeNameForCompare(
        `${proposal.name} ${proposal.concentration}`,
        proposal.house,
      );
      pushCandidate(withConcentration, true);
      pushCandidate(stripForHim(withConcentration), true);
    }

    const combinedHouseName = normalizeNameForCompare(
      `${proposal.house} ${proposal.name}`,
    );
    pushCandidate(combinedHouseName, false);
    pushCandidate(stripForHim(combinedHouseName), false);
  }

  return candidates;
}

function resolveSingleProposal(
  proposal: ProposedBottle,
  catalog: readonly Fragrance[],
): BottleMatch {
  const rawLabel = formatProposalLabel(proposal);

  if (!proposal.name || !proposal.name.trim()) {
    const houseCandidates = catalog.filter((bottle) =>
      housesMatch(proposal.house, bottle.house),
    );
    if (houseCandidates.length > 0) {
      return {
        status: "ambiguous",
        proposal,
        candidates: houseCandidates,
        rawLabel,
      };
    }

    const houseAsName = normalizeNameForCompare(proposal.house);
    const exactByHouseField = catalog.filter(
      (bottle) => normalizeNameForCompare(bottle.name) === houseAsName,
    );
    if (exactByHouseField.length > 0) {
      return narrowExactMatches(
        exactByHouseField,
        proposal,
        normalizeConcentration(proposal.concentration),
        rawLabel,
        false,
      );
    }

    return { status: "unmatched", proposal, rawLabel };
  }

  const proposedConcentration = normalizeConcentration(proposal.concentration);
  const nameCandidates = buildExactNameCandidates(proposal);

  for (const candidate of nameCandidates) {
    const exactMatches = catalog.filter(
      (bottle) => normalizeNameForCompare(bottle.name) === candidate.normalized,
    );
    if (exactMatches.length > 0) {
      return narrowExactMatches(
        exactMatches,
        proposal,
        proposedConcentration,
        rawLabel,
        candidate.requireHouseConfirmation,
      );
    }
  }

  const primaryName = normalizeNameForCompare(proposal.name, proposal.house);
  const sameHouseCatalog = catalog.filter((bottle) =>
    housesMatch(proposal.house, bottle.house),
  );

  const flankerCandidates = sameHouseCatalog.filter((bottle) => {
    const catalogName = normalizeNameForCompare(bottle.name);
    return (
      isWholeWordPrefix(primaryName, catalogName) ||
      isWholeWordPrefix(catalogName, primaryName)
    );
  });

  if (flankerCandidates.length > 0) {
    return {
      status: "ambiguous",
      proposal,
      candidates: flankerCandidates,
      rawLabel,
    };
  }

  return { status: "unmatched", proposal, rawLabel };
}

export function matchBottles(
  proposals: readonly ProposedBottle[],
  catalog: readonly Fragrance[],
): BottleMatch[] {
  const resolved = proposals.map((proposal) =>
    resolveSingleProposal(proposal, catalog),
  );

  const seenMatchedIds = new Set<string>();
  const seenAmbiguousKeys = new Set<string>();
  const seenUnmatchedLabels = new Set<string>();
  const deduplicated: BottleMatch[] = [];

  for (const item of resolved) {
    switch (item.status) {
      case "matched": {
        if (seenMatchedIds.has(item.fragrance.id)) {
          continue;
        }
        seenMatchedIds.add(item.fragrance.id);
        deduplicated.push(item);
        break;
      }
      case "ambiguous": {
        const key = item.candidates
          .map((candidate) => candidate.id)
          .sort()
          .join(",");
        if (seenAmbiguousKeys.has(key)) {
          continue;
        }
        seenAmbiguousKeys.add(key);
        deduplicated.push(item);
        break;
      }
      case "unmatched": {
        const key = normalizeText(item.rawLabel);
        if (seenUnmatchedLabels.has(key)) {
          continue;
        }
        seenUnmatchedLabels.add(key);
        deduplicated.push(item);
        break;
      }
      default: {
        const exhaustive: never = item;
        throw new Error(`Unhandled match status: ${String(exhaustive)}`);
      }
    }
  }

  return deduplicated;
}
