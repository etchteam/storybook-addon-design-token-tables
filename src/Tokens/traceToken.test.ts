import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import parseTokens from './parseTokens.ts';
import traceToken from './traceToken.ts';

describe('traceToken', () => {
  it('follows a chain of aliases to the base value', () => {
    const map = parseTokens(`:scope {
  --palette-white: #fff;
  --theme-light-background: var(--palette-white);
  --theme-light-input-background: var(--theme-light-background);
  /* Deprecated: Use \`--theme-input-background\` instead. */
  --input-background: var(--theme-light-input-background);
}`);

    assert.deepEqual(traceToken('--input-background', map), {
      steps: [
        {
          key: '--input-background',
          value: 'var(--theme-light-input-background)',
          deprecated: 'Use `--theme-input-background` instead.',
        },
        {
          key: '--theme-light-input-background',
          value: 'var(--theme-light-background)',
        },
        {
          key: '--theme-light-background',
          value: 'var(--palette-white)',
        },
        { key: '--palette-white', value: '#fff' },
      ],
      resolved: '#fff',
      references: [],
    });
  });

  it('uses the overriding definition', () => {
    const map = parseTokens(`:scope {
  --brand-color-primary: var(--palette-grey-60);
  --palette-grey-60: #666;
  --accent: var(--brand-color-primary);
}
:scope {
  --brand-color-primary: #0045a0;
}`);

    assert.equal(traceToken('--accent', map).resolved, '#0045a0');
  });

  it('uses the fallback when the referenced token is missing', () => {
    const map = parseTokens(`:root {
  --a: var(--missing, #ccc);
}`);

    assert.deepEqual(traceToken('--a', map), {
      steps: [
        { key: '--a', value: 'var(--missing, #ccc)' },
        { key: '--missing', missing: true },
      ],
      resolved: '#ccc',
      references: [],
    });
  });

  it('marks a missing token without a fallback', () => {
    const map = parseTokens(`:root {
  --a: var(--missing);
}`);

    const trace = traceToken('--a', map);
    assert.equal(trace.resolved, '');
    assert.deepEqual(trace.steps[1], { key: '--missing', missing: true });
  });

  it('stops at a cycle', () => {
    const map = parseTokens(`:root {
  --a: var(--b);
  --b: var(--a);
}`);

    const trace = traceToken('--a', map);
    assert.deepEqual(
      trace.steps.map((step) => [step.key, step.cycle]),
      [
        ['--a', undefined],
        ['--b', undefined],
        ['--a', true],
      ],
    );
    assert.equal(trace.resolved, '');
  });

  it('stops at a composite value and lists its references', () => {
    const map = parseTokens(`:scope {
  --grey: #000;
  --opacity-darken: 0.1;
  --bg-darken:
    color-mix(in srgb, var(--grey) calc(var(--opacity-darken) * 100%), transparent);
  --surface: var(--bg-darken);
}`);

    const trace = traceToken('--surface', map);
    assert.equal(trace.steps.length, 2);
    assert.equal(
      trace.resolved,
      'color-mix(in srgb, var(--grey) calc(var(--opacity-darken) * 100%), transparent)',
    );
    assert.deepEqual(trace.references, ['--grey', '--opacity-darken']);
  });

  it('treats a fallback containing var() as a composite', () => {
    const map = parseTokens(`:root {
  --a: var(--b, var(--c));
  --b: 1px;
  --c: 2px;
}`);

    const trace = traceToken('--a', map);
    assert.equal(trace.steps.length, 1);
    assert.deepEqual(trace.references, ['--b', '--c']);
  });

  it('returns a single step for a token with a plain value', () => {
    const map = parseTokens(`:root {
  --a: 1px;
}`);

    assert.deepEqual(traceToken('--a', map), {
      steps: [{ key: '--a', value: '1px' }],
      resolved: '1px',
      references: [],
    });
  });
});
