import { PulseLoader } from '../PulseLoader';

// Suspense fallback for lazily loaded dialogs: the first open of a dialog
// used to render nothing while its chunk downloaded, so the tap looked
// ignored. data-no-ghost keeps ghostExit from fading this placeholder out
// over the real dialog when it arrives.
export function SheetSkeleton() {
  return (
    <div className="modal-overlay" data-no-ghost="" role="status" aria-label="Loading">
      <div className="modal-card sheet-skeleton-card">
        <PulseLoader compact label="Loading…" />
      </div>
    </div>
  );
}
