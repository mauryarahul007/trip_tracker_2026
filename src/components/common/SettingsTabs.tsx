/** Segmented tabs at the top of Me and Trip settings (flag enableTabbedSettings). */
export function SettingsTabs({ labels, selected, onSelect, label }: { labels: string[]; selected: string; onSelect: (l: string) => void; label: string }) {
  return (
    <div role="tablist" aria-label={label} style={{ display: 'flex', gap: 4, padding: 4, borderRadius: 14, background: 'var(--bg-surface-hover)', margin: 'var(--space-3) 0' }}>
      {labels.map((l) => (
        <button
          key={l}
          type="button"
          role="tab"
          aria-selected={l === selected}
          onClick={() => onSelect(l)}
          style={{
            flex: 1,
            minHeight: 48,
            border: 0,
            borderRadius: 11,
            cursor: 'pointer',
            font: 'inherit',
            fontWeight: 700,
            background: l === selected ? 'var(--bg-surface)' : 'transparent',
            color: l === selected ? 'var(--primary-accent)' : 'var(--text-secondary)',
          }}
        >
          {l}
        </button>
      ))}
    </div>
  );
}
