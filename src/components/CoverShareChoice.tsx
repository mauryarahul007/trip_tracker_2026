import { useState } from 'react';
import type { Member } from '../types';
import type { CoverChoice } from '../utils/coverShare';

/** "Who covers their share?" inside the confirm dialog. */
export function CoverShareChoice({
  takers,
  onChange,
  keepLabel = 'Leave it with them to settle later',
}: {
  takers: Member[];
  onChange: (choice: CoverChoice) => void;
  keepLabel?: string;
}) {
  const [choice, setChoice] = useState<CoverChoice>('keep');
  const options: Array<[CoverChoice, string]> = [
    ['keep', keepLabel],
    ...(takers.length > 1 ? [['split', 'Everyone else, split equally'] as [CoverChoice, string]] : []),
    ...takers.map((m) => [m.id, m.name] as [CoverChoice, string]),
  ];
  return (
    <div role="radiogroup" aria-label="Who covers it" style={{ display: 'flex', flexDirection: 'column', maxHeight: '40vh', overflowY: 'auto', textAlign: 'left' }}>
      {options.map(([value, label]) => (
        <label key={value} style={{ display: 'flex', alignItems: 'center', gap: '10px', minHeight: '44px', cursor: 'pointer', fontSize: '14px' }}>
          <input
            type="radio"
            name="cover-share"
            checked={choice === value}
            onChange={() => {
              setChoice(value);
              onChange(value);
            }}
          />
          {label}
        </label>
      ))}
    </div>
  );
}
