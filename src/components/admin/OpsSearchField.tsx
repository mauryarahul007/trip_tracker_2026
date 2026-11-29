import type { CSSProperties } from 'react';
import { IconSearch, IconX } from '../Icons';

type Props = {
  value: string;
  onChange: (next: string) => void;
  placeholder: string;
  'aria-label'?: string;
  className?: string;
  style?: CSSProperties;
  inputStyle?: CSSProperties;
};

/** Shared Ops Deck search: input + in-field clear + visible Clear button when non-empty. */
export function OpsSearchField({
  value,
  onChange,
  placeholder,
  'aria-label': ariaLabel,
  className = '',
  style,
  inputStyle,
}: Props) {
  const hasQuery = value.trim().length > 0;
  const clear = () => onChange('');

  return (
    <div className={`ops-search-field ${className}`.trim()} style={style}>
      <div className={`ops-search-wrap${hasQuery ? ' has-value' : ''}`}>
        <IconSearch size={16} aria-hidden="true" />
        <input
          type="search"
          className="ops-input"
          style={inputStyle}
          placeholder={placeholder}
          aria-label={ariaLabel || placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
        {hasQuery && (
          <button
            type="button"
            className="ops-search-clear-icon"
            onClick={clear}
            aria-label="Clear search"
            title="Clear search"
          >
            <IconX size={14} />
          </button>
        )}
      </div>
      {hasQuery && (
        <button type="button" className="ops-btn ops-search-clear-btn" onClick={clear}>
          Clear
        </button>
      )}
    </div>
  );
}
