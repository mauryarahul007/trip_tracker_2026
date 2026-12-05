import { cleanJoinCode, JOIN_CODE_LENGTH } from '../utils/joinCode';

export { JOIN_CODE_LENGTH };

/** Six character boxes drawn behind one real input, so typing, paste and screen readers behave normally. */
export function JoinCodeBoxes({ value, onChange }: { value: string; onChange: (code: string) => void }) {
  const caretToEnd = (el: HTMLInputElement) => el.setSelectionRange(el.value.length, el.value.length);
  const activeIndex = Math.min(value.length, JOIN_CODE_LENGTH - 1);

  return (
    <div className="join-code">
      <input
        type="text"
        className="join-code-input"
        value={value}
        onChange={(e) => onChange(cleanJoinCode(e.target.value))}
        onSelect={(e) => {
          const el = e.currentTarget;
          if (el.selectionStart === el.selectionEnd && el.selectionStart !== el.value.length) caretToEnd(el);
        }}
        aria-label="Enter 6-digit trip code"
        data-testid="join-code-input"
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
      />
      <div className="join-code-boxes" aria-hidden="true">
        {Array.from({ length: JOIN_CODE_LENGTH }, (_, i) => (
          <span key={i} className={`join-code-box${value[i] ? ' is-filled' : ''}${i === activeIndex ? ' is-active' : ''}`}>
            {value[i] ?? ''}
          </span>
        ))}
      </div>
    </div>
  );
}
