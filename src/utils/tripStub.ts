import type { Trip } from '../types';

/**
 * Footer line under a trip card (port of the Flutter passport stub): packing
 * progress before a trip, a Settled stamp once a past trip has nothing open.
 */
export function tripStub(
  trip: Pick<Trip, 'checklist' | 'memberIds'>,
  status: string,
  personalNet: number | undefined,
): { label: string; stamp: string | null } | null {
  const items = trip.checklist ?? [];
  if (status === 'Upcoming' && items.length > 0) {
    const packed = items.filter((i) => i.completed).length;
    return { label: `${packed}/${items.length} packed`, stamp: packed === items.length ? 'Ready' : null };
  }
  if (status === 'Past' && typeof personalNet === 'number' && Math.abs(personalNet) < 0.01) {
    const people = trip.memberIds.length;
    return {
      label: people > 0 ? `${people} ${people === 1 ? 'traveler' : 'travelers'} · All closed` : 'Trip closed',
      stamp: 'Settled',
    };
  }
  return null;
}
