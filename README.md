# Storybook Design Token Tables

A Storybook addon that provides a custom doc block for displaying design tokens in formatted tables within Storybook MDX files.

## Installation

```bash
npm install --save-dev @etchteam/storybook-addon-design-token-tables
# or
yarn add -D @etchteam/storybook-addon-design-token-tables
```

## Usage

This addon provides a `<Tokens>` component that you can use in your Storybook MDX files to display design tokens from your CSS variables in well-formatted tables with previews.

### Step 1: Configure the addon in your Storybook preview file

In your `.storybook/preview.js` (or `.storybook/preview.ts`), configure the addon by providing:

1. Your design tokens CSS (imported as raw text)
2. A mapping of token collection prefixes to display types

```js
// .storybook/preview.js
import rawTokens from '../src/tokens.css?raw';

import '../src/tokens.css'; // Also import your tokens for styling

const preview = {
  parameters: {
    designTokenTables: {
      // Map CSS variable prefixes to display types
      collections: {
        palette: 'color',
        'font-family': 'font-family',
        'font-size': 'font-size',
        'font-weight': 'font-weight',
        'line-height': 'line-height',
        radius: 'radius',
        shadow: 'shadow',
        spacing: 'spacing',
        opacity: 'opacity',
      },
      // Array of CSS with token definitions (as raw strings)
      tokens: [
        rawTokens,
      ],
    }
  },
};

export default preview;
```

### Step 2: Create MDX files for your design tokens

Create MDX files that use the `<Tokens>` component to display your design tokens:

```mdx
// Colors.mdx
import { Meta } from '@storybook/addon-docs/blocks';
import { Tokens } from '@etchteam/storybook-addon-design-token-tables';

<Meta title="Design Tokens/Colors" />

# Colors

<Tokens collection="palette" />
```

The `collection` prop should match one of the token prefixes you configured in your preview file.

## Supported Token Types

The addon supports displaying and previewing various types of design tokens:

- **Colors** - Shows color swatches
- **Font Families** - Shows text previews with the font applied
- **Font Sizes** - Shows text at the specified size
- **Font Weights** - Shows text with the specified weight
- **Line Heights** - Shows text with applied line height
- **Border Radii** - Shows visual preview of border radius
- **Spacing** - Shows visual representation of spacing values
- **Shadows** - Shows preview of shadow effects
- **Opacity** - Shows preview with the specified opacity level

## Token Format

The addon expects tokens to be defined as CSS custom properties in a `:root` selector:

```css
:root {
  --palette-red: #ff0000;
  --spacing-sm: 0.5rem;
  --radius-md: 0.5rem;
  /* etc. */
}
```

The naming pattern should follow: `--collection-name: value;`

## Deprecated tokens

A token is marked as deprecated when a `/* Deprecated: … */` comment comes before it. The table shows a "Deprecated" badge and the rest of the comment as the message:

```css
:root {
  /* Deprecated: Use `--color-accent` instead. Remove by 01/06/2027. */
  --color-primary: var(--palette-blue);
  /* Deprecated: Use `--color-link-hover` instead. */
  /* The hover colour for primary actions */
  --color-primary-hover: var(--color-link-hover);
  --color-accent: var(--palette-blue);
}
```

- A comment applies to the next token only, so `--color-accent` above isn't deprecated. Put a comment before every deprecated token.
- Other comments, such as a description, can sit between the deprecation comment and the token.
- Text in backticks is shown as code. A token name in backticks, like `` `--color-accent` ``, becomes a link to that token.
- If a token is defined again later without a comment, it stays deprecated.

A [Style Dictionary](https://styledictionary.com/) build can write these comments from a DTCG `$deprecated` property. To match a different comment, pass a regular expression for the start of the comment:

```js
designTokenTables: {
  deprecationPattern: /^\s*@deprecated\s*/,
  // ...
}
```

## Tracing aliases

When a token's value uses `var()`, the table shows the value it resolves to underneath. Click it to see every token in the chain, down to the base value:

```text
--color-link
  ↓ --color-accent
  ↓ --palette-blue
  ■ #00f
```

Click a token name in the chain to scroll to its row. If the token isn't on the page, its name is copied instead.

Tracing reads the CSS you pass in `tokens`, so it has limits:

- Only tokens in `:root` and `:scope` blocks are followed. Tokens redefined under other selectors, such as a theme class, a dark mode or a media query, are ignored.
- When a token is defined more than once, the last definition wins, as it would in the cascade. Order the `tokens` array so that overrides, such as a brand file, come last.
- A value that combines several values, such as `color-mix(…)`, `clamp(…)` or `0 0 0 1px var(--border) inset`, ends the chain. The popover lists each token it references, with that token's resolved value.
- A `var(--missing, fallback)` reference to an undefined token shows the fallback.

Colour swatches use the live CSS variable, so they show what the browser computes.

## Example

See the `/demo` folder in this repository for a complete working example.

## License

MIT
