import cx from 'classnames';
import React from 'react';

import TokenLink from './TokenLink';
import styles from './Tokens.module.css';
import type { TokenMap } from './parseTokens';
import traceToken, { TokenTrace, TraceStep } from './traceToken';

const SUPPORTS_ANCHOR_POSITIONING =
  typeof CSS !== 'undefined' &&
  typeof CSS.supports === 'function' &&
  CSS.supports('position-area: block-end');

function Swatch({ tokenKey }: { readonly tokenKey: string }) {
  return (
    <span
      aria-hidden="true"
      className={styles['tokens__swatch']}
      style={{ background: `var(${tokenKey})` }}
    />
  );
}

function Step({
  step,
  isLast,
  showSwatch,
}: {
  readonly step: TraceStep;
  readonly isLast: boolean;
  readonly showSwatch: boolean;
}) {
  return (
    <li className={styles['tokens__trace-step']}>
      <span className={styles['tokens__trace-name']}>
        <TokenLink tokenKey={step.key} />
        {step.deprecated && (
          <span
            className={cx('sb-unstyled', styles['tokens__deprecated-badge'])}
            title={step.deprecated}
          >
            Deprecated
          </span>
        )}
      </span>
      {step.missing && (
        <span className={styles['tokens__trace-note']}>
          Not defined in :root or :scope
        </span>
      )}
      {step.cycle && (
        <span className={styles['tokens__trace-note']}>Circular reference</span>
      )}
      {isLast && step.value !== undefined && (
        <span className={styles['tokens__trace-value']}>
          {showSwatch && <Swatch tokenKey={step.key} />}
          <code>{step.value}</code>
        </span>
      )}
    </li>
  );
}

function References({
  trace,
  tokenMap,
  showSwatch,
}: {
  readonly trace: TokenTrace;
  readonly tokenMap: TokenMap;
  readonly showSwatch: boolean;
}) {
  if (!trace.references.length) {
    return null;
  }

  return (
    <div className={styles['tokens__trace-references']}>
      <div className={styles['tokens__trace-heading']}>References</div>
      <ul>
        {trace.references.map((reference) => {
          const referenceTrace = traceToken(reference, tokenMap);
          const missing = !tokenMap.tokens[reference];

          return (
            <li key={reference} className={styles['tokens__trace-step']}>
              <TokenLink tokenKey={reference} />
              <span className={styles['tokens__trace-value']}>
                {missing ? (
                  'Not defined in :root or :scope'
                ) : (
                  <>
                    {showSwatch && <Swatch tokenKey={reference} />}
                    <code>{referenceTrace.resolved}</code>
                    {referenceTrace.steps.length > 1 &&
                      ` · ${referenceTrace.steps.length - 1} hops`}
                  </>
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/**
 * Shows the resolved value of a token that uses `var()`, with a popover
 * listing every alias between the token and its base value.
 */
export default function TracePopover({
  tokenKey,
  tokenMap,
  showSwatch,
}: {
  readonly tokenKey: string;
  readonly tokenMap: TokenMap;
  readonly showSwatch: boolean;
}) {
  const popoverId = `dtt-trace${React.useId().replace(/[^\w-]/g, '-')}`;
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const popoverRef = React.useRef<HTMLDivElement>(null);
  const trace = React.useMemo(
    () => traceToken(tokenKey, tokenMap),
    [tokenKey, tokenMap],
  );

  // React 18 doesn't know the popoverTarget prop, so set the attribute
  // directly to support React 18 and 19
  React.useEffect(() => {
    triggerRef.current?.setAttribute('popovertarget', popoverId);
  }, [popoverId]);

  React.useEffect(() => {
    const popover = popoverRef.current;

    if (!popover || SUPPORTS_ANCHOR_POSITIONING) {
      return undefined;
    }

    // Without anchor positioning, place the popover under its trigger
    const handleToggle = (event: Event) => {
      const trigger = triggerRef.current;
      if (!trigger || (event as ToggleEvent).newState !== 'open') {
        return;
      }

      const rect = trigger.getBoundingClientRect();
      const popoverRect = popover.getBoundingClientRect();
      const top =
        rect.bottom + popoverRect.height + 4 > window.innerHeight
          ? Math.max(4, rect.top - popoverRect.height - 4)
          : rect.bottom + 4;
      const left = Math.max(
        4,
        Math.min(rect.left, window.innerWidth - popoverRect.width - 4),
      );

      popover.style.inset = 'auto';
      popover.style.margin = '0';
      popover.style.top = `${top}px`;
      popover.style.left = `${left}px`;
    };

    popover.addEventListener('toggle', handleToggle);
    return () => popover.removeEventListener('toggle', handleToggle);
  }, []);

  const hops = trace.steps.length - 1;
  const isComposite = trace.references.length > 0;
  const lastStep = trace.steps[trace.steps.length - 1];
  const unresolved = lastStep.missing || lastStep.cycle;

  let summary = trace.resolved;
  if (isComposite) {
    summary = hops > 0 ? trace.resolved : 'Combines';
  } else if (unresolved && !trace.resolved) {
    summary = lastStep.cycle ? 'Circular reference' : 'Unresolved';
  }

  const hopLabel = hops === 1 ? 'hop' : 'hops';
  const count =
    isComposite && !hops
      ? ` ${trace.references.length} tokens`
      : ` · ${hops} ${hopLabel}`;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={cx('sb-unstyled', styles['tokens__trace-trigger'])}
        title="Trace this token to its base value"
      >
        <span aria-hidden="true">↳ </span>
        {showSwatch && !unresolved && <Swatch tokenKey={tokenKey} />}
        <span className={styles['tokens__trace-summary']}>{summary}</span>
        {count}
      </button>
      <div
        ref={popoverRef}
        id={popoverId}
        popover="auto"
        className={cx('sb-unstyled', styles['tokens__trace-popover'])}
      >
        <ol className={styles['tokens__trace-steps']}>
          {trace.steps.map((step, index) => (
            <Step
              // A cycle repeats a key, so the index keeps keys unique
              key={`${step.key}-${index}`}
              step={step}
              isLast={index === trace.steps.length - 1}
              showSwatch={showSwatch && !isComposite}
            />
          ))}
          {unresolved && trace.resolved && (
            <li className={styles['tokens__trace-step']}>
              <span className={styles['tokens__trace-note']}>
                Falls back to
              </span>
              <span className={styles['tokens__trace-value']}>
                {showSwatch && <Swatch tokenKey={tokenKey} />}
                <code>{trace.resolved}</code>
              </span>
            </li>
          )}
        </ol>
        <References trace={trace} tokenMap={tokenMap} showSwatch={showSwatch} />
      </div>
    </>
  );
}
