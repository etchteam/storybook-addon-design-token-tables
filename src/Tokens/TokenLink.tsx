import cx from 'classnames';
import React from 'react';

import styles from './Tokens.module.css';

const FLASH_DURATION = 1500;

function findRow(tokenKey: string): HTMLElement | null {
  return document.querySelector<HTMLElement>(`tr[data-token="${tokenKey}"]`);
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
      navigator.clipboard?.writeText(tokenKey).then(() => setCopied(true));
      return;
    }

    const popover = event.currentTarget.closest<HTMLElement>('[popover]');
    popover?.hidePopover?.();

    row.scrollIntoView({ behavior: 'smooth', block: 'center' });

    const flashClass = styles['tokens__row--flash'];
    row.classList.remove(flashClass);
    // Restart the animation if the row is already flashing
    void row.offsetWidth;
    row.classList.add(flashClass);
    window.setTimeout(() => row.classList.remove(flashClass), FLASH_DURATION);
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
