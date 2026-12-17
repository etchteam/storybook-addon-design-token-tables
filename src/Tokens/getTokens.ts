import type { ParseTokensOptions, TokenMap } from './parseTokens';
import parseTokens from './parseTokens.ts';

export interface Token {
  key: string;
  value: string;
  deprecated?: string;
}

export function getTokensFromMap(map: TokenMap, collection: string): Token[] {
  const prefix = `--${collection}`;

  return map.order
    .filter((key) => key.indexOf(prefix) === 0)
    .map((key) => map.tokens[key]);
}

export default function getTokens(
  rawTokens: string,
  collection: string,
  options?: ParseTokensOptions,
): Token[] {
  return getTokensFromMap(parseTokens(rawTokens, options), collection);
}
