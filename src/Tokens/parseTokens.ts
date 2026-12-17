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

const TOKEN_NAME_REGEX = /^--[\w-]+$/;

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
 * Splits a declaration such as `--space-sm: 0.5rem` into its name and value.
 * Returns undefined for anything that isn't a custom property.
 */
function parseDeclaration(
  declaration: string,
): { key: string; value: string } | undefined {
  const colon = declaration.indexOf(':');
  const key = declaration.slice(0, colon).trim();

  if (colon === -1 || !TOKEN_NAME_REGEX.test(key)) {
    return undefined;
  }

  return { key, value: declaration.slice(colon + 1).trim() };
}

/**
 * Calls onComment and onDeclaration in source order for a block body.
 * Scans with indexOf, so the time it takes grows linearly with the CSS.
 */
function scanBlock(
  body: string,
  onComment: (comment: string) => void,
  onDeclaration: (declaration: string) => void,
) {
  let index = 0;
  // Declaration text that a comment interrupted
  let pending = '';

  while (index < body.length) {
    const commentStart = body.indexOf('/*', index);
    const semicolon = body.indexOf(';', index);

    if (commentStart !== -1 && (semicolon === -1 || commentStart < semicolon)) {
      const commentEnd = body.indexOf('*/', commentStart + 2);
      if (commentEnd === -1) {
        return;
      }

      pending += body.slice(index, commentStart);
      onComment(body.slice(commentStart + 2, commentEnd));
      index = commentEnd + 2;
    } else if (semicolon === -1) {
      return;
    } else {
      onDeclaration(pending + body.slice(index, semicolon));
      pending = '';
      index = semicolon + 1;
    }
  }
}

function addToken(
  map: TokenMap,
  key: string,
  value: string,
  deprecated: string | undefined,
) {
  const existing = map.tokens[key];

  if (!existing) {
    map.order.push(key);
  }

  const token: TokenDefinition = { key, value };
  // A redefinition without a comment keeps the earlier deprecation
  const message = deprecated || existing?.deprecated;
  if (message) {
    token.deprecated = message;
  }

  map.tokens[key] = token;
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
  // No prototype, so a token name can never reach Object.prototype
  const map: TokenMap = { tokens: Object.create(null), order: [] };

  let block;
  ROOT_BLOCK_REGEX.lastIndex = 0;

  while ((block = ROOT_BLOCK_REGEX.exec(rawCss)) !== null) {
    let deprecated: string | undefined;

    scanBlock(
      block[1],
      (comment) => {
        deprecated = getDeprecationMessage(comment, pattern) || deprecated;
      },
      (declaration) => {
        const token = parseDeclaration(declaration);
        if (token) {
          addToken(map, token.key, token.value, deprecated);
        }
        // A deprecation comment applies to the next declaration only
        deprecated = undefined;
      },
    );
  }

  return map;
}
