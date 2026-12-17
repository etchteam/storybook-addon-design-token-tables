import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import parseTokens from './parseTokens.ts';

function deprecations(css: string, pattern?: RegExp) {
  const map = parseTokens(css, { deprecationPattern: pattern });
  return map.order.map((key) => [key, map.tokens[key].deprecated]);
}

describe('parseTokens', () => {
  it('keeps tokens in declaration order', () => {
    const map = parseTokens(`:scope {
  --b: 1px;
  --a: 2px;
}`);

    assert.deepEqual(map.order, ['--b', '--a']);
    assert.deepEqual(map.tokens['--a'], { key: '--a', value: '2px' });
  });

  it('ignores tokens outside :root and :scope', () => {
    const map = parseTokens(`:root {
  --a: 1px;
}

.dark-mode {
  --a: 2px;
  --b: 3px;
}`);

    assert.deepEqual(map.order, ['--a']);
    assert.equal(map.tokens['--a'].value, '1px');
  });

  it('lets later definitions win', () => {
    const map = parseTokens(`:root {
  --brand: red;
}
:scope {
  --brand: blue;
}`);

    assert.equal(map.tokens['--brand'].value, 'blue');
    assert.deepEqual(map.order, ['--brand']);
  });

  it('flags the token after a deprecation comment', () => {
    assert.deepEqual(
      deprecations(`:root {
  --a: 1px;
  /* Deprecated: Use \`--c\` instead. */
  --b: 2px;
}`),
      [
        ['--a', undefined],
        ['--b', 'Use `--c` instead.'],
      ],
    );
  });

  it('applies a comment to the next token only', () => {
    assert.deepEqual(
      deprecations(`:root {
  /* Deprecated: No replacement. */
  --input-background: #fff;
  --input-border: #000;

  /* Deprecated: Old. */

  --input-height: 2rem;
}`),
      [
        ['--input-background', 'No replacement.'],
        ['--input-border', undefined],
        ['--input-height', 'Old.'],
      ],
    );
  });

  it('does not carry a deprecation into the next block', () => {
    assert.deepEqual(
      deprecations(`:root {
  --a: 1px;
  /* Deprecated: Old. */
}
:root {
  --b: 2px;
}`),
      [
        ['--a', undefined],
        ['--b', undefined],
      ],
    );
  });

  it('allows a description comment between the deprecation and the token', () => {
    assert.deepEqual(
      deprecations(`:root {
  /* Deprecated: Inputs thicken their border instead. */
  /* Increases the border thickness on focus */
  --input-box-shadow-focus: 0 0 0 1px var(--input-border-hover) inset;
}`),
      [['--input-box-shadow-focus', 'Inputs thicken their border instead.']],
    );
  });

  it('replaces the message when a new deprecation comment starts', () => {
    assert.deepEqual(
      deprecations(`:root {
  /* Deprecated: First. */
  --a: 1px;
  /* Deprecated: Second. */
  --b: 2px;
}`),
      [
        ['--a', 'First.'],
        ['--b', 'Second.'],
      ],
    );
  });

  it('keeps a deprecation when a later definition has none', () => {
    const map = parseTokens(`:scope {
  /* Deprecated: Old. */
  --brand: red;
}
:scope {
  --brand: blue;
}`);

    assert.deepEqual(map.tokens['--brand'], {
      key: '--brand',
      value: 'blue',
      deprecated: 'Old.',
    });
  });

  it('accepts a custom deprecation pattern', () => {
    assert.deepEqual(
      deprecations(
        `:root {
  /* Deprecated: Not this one. */
  --a: 1px;
  /* @deprecated Use --c */
  --b: 2px;
}`,
        /^\s*@deprecated\s*/,
      ),
      [
        ['--a', undefined],
        ['--b', 'Use --c'],
      ],
    );
  });

  it('ignores declarations that are not custom properties', () => {
    const map = parseTokens(`:root {
  /* Deprecated: Old. */
  color-scheme: light;
  --a: 1px;
}`);

    assert.deepEqual(map.order, ['--a']);
    assert.equal(map.tokens['--a'].deprecated, undefined);
  });

  it('reads a declaration that a comment interrupts', () => {
    const map = parseTokens(`:root {
  --a: /* the base unit */ 1px;
}`);

    assert.equal(map.tokens['--a'].value, '1px');
  });

  it('stops at an unterminated comment', () => {
    const map = parseTokens(`:root {
  --a: 1px;
  /* Deprecated: never closed
  --b: 2px;
}`);

    assert.deepEqual(map.order, ['--a']);
  });

  it('parses input that makes backtracking regexes slow in linear time', () => {
    const start = Date.now();
    parseTokens(`:root { /*${'/*a'.repeat(50000)} }`);
    parseTokens(`:root { ${'--'.repeat(50000)} }`);
    parseTokens(`:root { ---:${' '.repeat(50000)} }`);

    assert.ok(Date.now() - start < 1000);
  });
});
