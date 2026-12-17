import type { TokenMap } from './parseTokens';

export interface TraceStep {
  key: string;
  /** The token's declared value, or undefined if it isn't defined */
  value?: string;
  deprecated?: string;
  /** The token isn't defined in any `:root` or `:scope` block */
  missing?: boolean;
  /** The token refers back to a token earlier in the chain */
  cycle?: boolean;
}

export interface TokenTrace {
  /** Every token in the chain, starting with the one traced */
  steps: TraceStep[];
  /** The value at the end of the chain */
  resolved: string;
  /**
   * Tokens referenced by the resolved value when it combines several
   * values, e.g. `color-mix(in srgb, var(--a), var(--b))`
   */
  references: string[];
}

const MAX_HOPS = 20;
// Anchored with no nested quantifiers, so it cannot backtrack badly
// eslint-disable-next-line security/detect-unsafe-regex
const SINGLE_VAR_REGEX = /^var\(\s*(--[\w-]+)\s*(,[\s\S]*)?\)$/;
const VAR_REFERENCE_REGEX = /var\(\s*(--[\w-]+)/g;

export function getReferences(value: string): string[] {
  const references: string[] = [];
  let match;
  VAR_REFERENCE_REGEX.lastIndex = 0;

  while ((match = VAR_REFERENCE_REGEX.exec(value)) !== null) {
    if (!references.includes(match[1])) {
      references.push(match[1]);
    }
  }

  return references;
}

function normalise(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

/**
 * Follows a token through its `var()` aliases to the value it ends up with.
 */
export default function traceToken(key: string, map: TokenMap): TokenTrace {
  const steps: TraceStep[] = [];
  const visited: Record<string, boolean> = Object.create(null);
  let currentKey = key;
  let fallback: string | undefined;

  while (steps.length < MAX_HOPS) {
    if (visited[currentKey]) {
      steps.push({ key: currentKey, cycle: true });
      return { steps, resolved: fallback ?? '', references: [] };
    }

    visited[currentKey] = true;
    const token = map.tokens[currentKey];

    if (!token) {
      steps.push({ key: currentKey, missing: true });
      return { steps, resolved: fallback ?? '', references: [] };
    }

    const step: TraceStep = { key: currentKey, value: normalise(token.value) };
    if (token.deprecated) {
      step.deprecated = token.deprecated;
    }
    steps.push(step);

    const value = step.value as string;
    const single = SINGLE_VAR_REGEX.exec(value);

    // A fallback that contains its own var() is a composite, not a single alias
    if (single && !(single[2] && /var\(/.test(single[2]))) {
      currentKey = single[1];
      fallback = single[2]?.slice(1).trim();
      continue;
    }

    return { steps, resolved: value, references: getReferences(value) };
  }

  return {
    steps,
    resolved: steps[steps.length - 1].value ?? '',
    references: [],
  };
}
