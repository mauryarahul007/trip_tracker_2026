const WEEKDAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'] as const;
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'] as const;

function toLocalYmd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Flutter `_horizonDayLabel`: "TODAY · THU 21 NOV" or "WED 20 NOV".
 */
export function horizonSpendDayLabel(dateYmd: string, now = new Date()): string {
  const d = new Date(`${dateYmd}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateYmd;
  // JS: Sun=0 … Sat=6 → Flutter Mon-first index
  const weekday = WEEKDAYS[d.getDay() === 0 ? 6 : d.getDay() - 1];
  const base = `${weekday} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
  return dateYmd === toLocalYmd(now) ? `TODAY · ${base}` : base;
}
