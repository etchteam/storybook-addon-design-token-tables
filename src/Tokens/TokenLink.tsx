import cx from 'classnames';
import React from 'react';

import styles from './Tokens.module.css';

const FLASH_DURATION = 1500;

function findRow(tokenKey: string): HTMLTableRowElement | null {
  return document.querySelector<HTMLTableRowElement>(
    `tr[data-token="${tokenKey}"]`,
  );
}

/**
 * A token name that scrolls to the token's row when it's on the page,
 * or copies the name when it isn't.
 */
export default function TokenLink({ tokenKey }: { readonly tokenKey: string }) {
  const [copied, setCopied] = React.useState(false);

  React.useEffect(() => {
    if (!copied) {
      return undefined;
    }

    const timeout = window.setTimeout(() => setCopied(false), FLASH_DURATION);
    return () => window.clearTimeout(timeout);
  }, [copied]);

  const handleClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    const row = findRow(tokenKey);

    if (!row) {
      navigator.clipboard
        ?.writeText(tokenKey)
        .then(() => setCopied(true))
        .catch(() => setCopied(false));
      return;
    }

    const popover = event.currentTarget.closest<HTMLElement>('[popover]');
    popover?.hidePopover?.();

    row.scrollIntoView({ behavior: 'smooth', block: 'center' });

    // Flash the row so it's easy to spot after scrolling
    Array.prototype.forEach.call(row.cells, (cell: HTMLTableCellElement) => {
      cell.animate?.(
        [
          { backgroundColor: 'rgb(2 156 253 / 25%)' },
          { backgroundColor: 'transparent' },
        ],
        { duration: FLASH_DURATION, easing: 'ease-out' },
      );
    });
  };

  return (
    <button
      type="button"
      className={cx('sb-unstyled', styles['tokens__link'])}
      onClick={handleClick}
      title={`Go to ${tokenKey}, or copy its name if it isn't on this page`}
    >
      {tokenKey}
      {copied && <span className={styles['tokens__copied']}> Copied</span>}
    </button>
  );
}
