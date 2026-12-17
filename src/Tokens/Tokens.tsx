import { DocsContext } from '@storybook/addon-docs/blocks';
import cx from 'classnames';
import React from 'react';

import TokenLink from './TokenLink';
import styles from './Tokens.module.css';
import TracePopover from './TracePopover';
import { getTokensFromMap } from './getTokens';
import parseTokens from './parseTokens';

function getPreviewType(
  token: { key: string; value: string },
  collection: string,
  collections: Record<string, string>,
): string {
  // First try to get the collection by value
  for (const collectionKey in collections) {
    if (token.value.includes(collectionKey)) {
      return collections[collectionKey];
    }
  }
  // If not found, try to get the collection by key
  for (const collectionKey in collections) {
    if (token.key.includes(collectionKey)) {
      return collections[collectionKey];
    }
  }

  if (
    token.value.includes('#') ||
    token.value.includes('rgb') ||
    token.value.includes('transparent')
  ) {
    return 'color';
  }

  if (token.value.includes('px')) {
    return 'spacing';
  }

  return collections[collection] || '';
}

function getContent(previewType: string, hasText: boolean): string {
  if (!previewType) {
    return 'N/A';
  }

  return hasText ? 'Lorem ipsum' : '';
}

const TOKEN_NAME_REGEX = /^--[\w-]+$/;

function DeprecationMessage({ message }: { readonly message: string }) {
  // Text in backticks is code: a token name becomes a link
  const parts = message.split('`');

  return (
    <div className={styles['tokens__deprecation']}>
      {parts.map((part, index) => {
        if (index % 2 === 0 || index === parts.length - 1) {
          return part;
        }

        return TOKEN_NAME_REGEX.test(part) ? (
          <TokenLink key={index} tokenKey={part} />
        ) : (
          <code key={index}>{part}</code>
        );
      })}
    </div>
  );
}

export default function Tokens({
  collection,
}: {
  readonly collection: string;
}) {
  const docsContext = React.useContext(DocsContext);
  const addonParameters = docsContext.projectAnnotations.parameters
    ?.designTokenTables || {
    tokens: [],
    collections: {},
  };
  const collections = addonParameters.collections || {};
  const { deprecationPattern } = addonParameters;
  const rawTokens = addonParameters.tokens.join('\n');
  const tokenMap = React.useMemo(
    () => parseTokens(rawTokens, { deprecationPattern }),
    [rawTokens, deprecationPattern],
  );
  const tokens = getTokensFromMap(tokenMap, collection);

  return (
    <table className={styles.tokens}>
      <thead>
        <tr>
          <th>Name</th>
          <th>Value</th>
          <th>Preview</th>
        </tr>
      </thead>
      <tbody>
        {tokens?.map((token) => {
          const previewType = getPreviewType(token, collection, collections);

          const hasText = [
            'font-family',
            'font-size',
            'line-height',
            'font-weight',
          ].includes(previewType);

          return (
            <tr key={token.key} data-token={token.key}>
              <td>
                <div className={styles['tokens__name']}>
                  {token.key}
                  {token.deprecated && (
                    <span
                      className={cx(
                        'sb-unstyled',
                        styles['tokens__deprecated-badge'],
                      )}
                    >
                      Deprecated
                    </span>
                  )}
                </div>
                {token.deprecated && (
                  <DeprecationMessage message={token.deprecated} />
                )}
              </td>
              <td>
                {token.value}
                {token.value.indexOf('var(') !== -1 && (
                  <div>
                    <TracePopover
                      tokenKey={token.key}
                      tokenMap={tokenMap}
                      showSwatch={previewType === 'color'}
                    />
                  </div>
                )}
              </td>
              <td
                className={cx([
                  styles['tokens__preview-cell'],
                  styles[`tokens__preview-cell--${previewType}`],
                ])}
                style={
                  { '--token-preview': token.value } as React.CSSProperties
                }
              >
                <div
                  className={cx([
                    styles['tokens__preview'],
                    styles[`tokens__preview--${previewType}`],
                  ])}
                >
                  {getContent(previewType, hasText)}
                </div>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
