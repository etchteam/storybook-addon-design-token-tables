export interface TokenDefinition {
  key: string;
  value: string;
  deprecated?: string;
}

export interface TokenMap {
  /** Token definitions keyed by custom property name, e.g. `--palette-red` */
  tokens: Record<string, TokenDefinition>;
  /** Token names in the order they were first declared */
  order: string[];
}

export interface ParseTokensOptions {
  /**
   * Matches the start of a comment that marks the next token as
   * deprecated. The rest of the comment is used as the deprecation message.
   */
  deprecationPattern?: RegExp;
}

export const DEFAULT_DEPRECATION_PATTERN = /^\s*Deprecated:\s*/i;

const ROOT_BLOCK_REGEX = /^(?::root|:scope)[^{]*\{([^}]*)\}\s*$/gm;

// A comment or a custom property declaration
const BODY_REGEX = /\/\*([\s\S]*?)\*\/|(--[\w-]+)\s*:\s*([^;]+);/g;

function getDeprecationMessage(
  comment: string,
  pattern: RegExp,
): string | undefined {
  const match = pattern.exec(comment);

  if (!match) {
    return undefined;
  }

  return comment.slice(match.index + match[0].length).trim() || 'Deprecated';
}

/**
 * Parses every `:root` and `:scope` block in the CSS into a map of tokens.
 *
 * Later definitions overwrite earlier ones, as they would in the cascade.
 * A deprecation is kept when a token is redefined without one.
 */
export default function parseTokens(
  rawCss: string,
  options: ParseTokensOptions = {},
): TokenMap {
  const pattern = options.deprecationPattern || DEFAULT_DEPRECATION_PATTERN;
  const map: TokenMap = { tokens: {}, order: [] };

  let block;
  ROOT_BLOCK_REGEX.lastIndex = 0;

  while ((block = ROOT_BLOCK_REGEX.exec(rawCss)) !== null) {
    const body = block[1];
    let deprecated: string | undefined;
    let match;
    BODY_REGEX.lastIndex = 0;

    while ((match = BODY_REGEX.exec(body)) !== null) {
      const [, comment, key, value] = match;

      if (comment !== undefined) {
        const message = getDeprecationMessage(comment, pattern);
        if (message) {
          deprecated = message;
        }
      } else if (key !== undefined) {
        const existing = map.tokens[key];

        if (!existing) {
          map.order.push(key);
        }

        map.tokens[key] = {
          key,
          value,
          deprecated: deprecated || existing?.deprecated,
        };

        if (!map.tokens[key].deprecated) {
          delete map.tokens[key].deprecated;
        }

        // A deprecation comment applies to the next declaration only
        deprecated = undefined;
      }
    }
  }

  return map;
}
