/* From Uiverse.io by Nawsome - https://uiverse.io/Nawsome/young-goat-78
   MIT License, Copyright (c) Nawsome */

import './PulseLoader.css';

type Props = {
  /** Optional brand/title above the rings (stays with the loader in the center). */
  title?: string;
  /** Visible status line under the rings. */
  label?: string;
  /** Optional compact wrapper for tight slots (sheets / in-tab). */
  compact?: boolean;
  /** Full-viewport scrim (login / logout / route busy). */
  overlay?: boolean;
};

/** Decorative pulse-ring loader — always centered in its available area. */
export function PulseLoader({ title, label = 'Loading…', compact = false, overlay = false }: Props) {
  const body = (
    <div
      className={`tt-pl-wrap${compact ? ' tt-pl-wrap--compact' : ''}`}
      role="status"
      aria-live="polite"
      data-testid="pulse-loader"
    >
      {title ? <p className="tt-pl-title">{title}</p> : null}
      <svg className="tt-pl" width="240" height="240" viewBox="0 0 240 240" aria-hidden="true">
        <circle
          className="tt-pl__ring tt-pl__ring--a"
          cx="120"
          cy="120"
          r="105"
          fill="none"
          stroke="#000"
          strokeWidth="20"
          strokeDasharray="0 660"
          strokeDashoffset="-330"
          strokeLinecap="round"
        />
        <circle
          className="tt-pl__ring tt-pl__ring--b"
          cx="120"
          cy="120"
          r="35"
          fill="none"
          stroke="#000"
          strokeWidth="20"
          strokeDasharray="0 220"
          strokeDashoffset="-110"
          strokeLinecap="round"
        />
        <circle
          className="tt-pl__ring tt-pl__ring--c"
          cx="85"
          cy="120"
          r="70"
          fill="none"
          stroke="#000"
          strokeWidth="20"
          strokeDasharray="0 440"
          strokeLinecap="round"
        />
        <circle
          className="tt-pl__ring tt-pl__ring--d"
          cx="155"
          cy="120"
          r="70"
          fill="none"
          stroke="#000"
          strokeWidth="20"
          strokeDasharray="0 440"
          strokeLinecap="round"
        />
      </svg>
      {label ? <p className="tt-pl-label">{label}</p> : null}
    </div>
  );

  if (overlay) {
    return (
      <div className="tt-pl-overlay" data-testid="pulse-loader-overlay" aria-busy="true">
        {body}
      </div>
    );
  }

  return (
    <div
      className={`tt-pl-host${compact ? ' tt-pl-host--compact' : ' tt-pl-host--page'}`}
      data-testid="pulse-loader-host"
    >
      {body}
    </div>
  );
}
