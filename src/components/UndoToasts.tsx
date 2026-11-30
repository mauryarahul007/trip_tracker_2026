import type { ReactNode, ComponentType } from 'react';
import type { Expense, Group, Trip } from '../types';
import { IconTrash, IconEdit, IconArchive } from './Icons';
import { useTripStore } from '../store/tripStore';

type Props = {
  pendingDeleteExpense: Expense | null;
  onUndoDeleteExpense: () => void;
  pendingAddedExpense?: Expense | null;
  onUndoAddedExpense?: () => void;
  pendingDeleteTrip: Trip | null;
  onUndoDeleteTrip: () => void;
  pendingArchiveTrip?: Trip | null;
  onUndoArchiveTrip?: () => void;
  pendingDeleteGroup: Group | null;
  onUndoDeleteGroup: () => void;
  pendingEditExpense?: Expense | null;
  onUndoEditExpense?: () => void;
  // enableExtendedUndo: member delete/archive and recorded settlements.
  pendingExtended?: { key: string; message: string; undoLabel: string } | null;
  onUndoExtended?: () => void;
  durationMs: number;
};

const TOAST_TITLE_MAX = 40;

function truncateForToast(text: string): string {
  return text.length > TOAST_TITLE_MAX ? `${text.slice(0, TOAST_TITLE_MAX - 1).trimEnd()}…` : text;
}

function PostmarkToast({
  message,
  onUndo,
  durationMs,
  icon: Icon = IconTrash,
  undoLabel = 'Undo deletion',
  horizon,
}: {
  message: ReactNode;
  onUndo: () => void;
  durationMs: number;
  icon?: ComponentType<{ size?: number; className?: string }>;
  undoLabel?: string;
  horizon?: boolean;
}) {
  return (
    <div
      className={horizon ? 'horizon-undo-toast' : 'postmark-toast'}
      role="status"
      aria-live="polite"
    >
      {!horizon ? (
        <span className="pm-stamp" aria-hidden="true">
          <Icon size={14} className="icon-sm" />
        </span>
      ) : (
        <span className="horizon-undo-icon" aria-hidden="true">
          <Icon size={14} className="icon-sm" />
        </span>
      )}
      <span className={horizon ? 'horizon-undo-text' : 'pm-text'}>{message}</span>
      <button onClick={onUndo} className={horizon ? 'horizon-undo-btn' : 'undo-toast-btn'} aria-label={undoLabel}>
        Undo
      </button>
      <span
        className={horizon ? 'horizon-undo-progress' : 'undo-toast-progress'}
        style={{ animationDuration: `${durationMs}ms` }}
        aria-hidden="true"
      />
    </div>
  );
}

export function UndoToasts({
  pendingDeleteExpense,
  onUndoDeleteExpense,
  pendingAddedExpense,
  onUndoAddedExpense,
  pendingDeleteTrip,
  onUndoDeleteTrip,
  pendingArchiveTrip,
  onUndoArchiveTrip,
  pendingDeleteGroup,
  onUndoDeleteGroup,
  pendingEditExpense,
  onUndoEditExpense,
  pendingExtended,
  onUndoExtended,
  durationMs,
}: Props) {
  const isFeatureEnabled = useTripStore((s) => s.isFeatureEnabled);
  const activeTripId = useTripStore((s) => s.activeTripId);
  const horizon =
    isFeatureEnabled('enableHorizonUi', { tripId: activeTripId || undefined }) &&
    isFeatureEnabled('enableWebVisualPolish', { tripId: activeTripId || undefined });

  if (!pendingDeleteExpense && !pendingAddedExpense && !pendingDeleteTrip && !pendingArchiveTrip && !pendingDeleteGroup && !pendingEditExpense && !pendingExtended) return null;

  return (
    <div
      role="region"
      aria-label="Pending deletion notifications"
      className={horizon ? 'horizon-undo-stack' : undefined}
      style={{
        position: 'fixed',
        bottom: 'calc(72px + var(--safe-bottom, 0px))',
        left: '50%',
        transform: 'translateX(-50%)',
        display: 'flex',
        flexDirection: 'column-reverse',
        gap: '10px',
        alignItems: 'center',
        zIndex: 9999,
        maxWidth: 'calc(100vw - 32px)',
        width: 'max-content',
      }}
    >

      {pendingDeleteExpense && (
        <PostmarkToast
          key={pendingDeleteExpense.id}
          message={<><strong>'{truncateForToast(pendingDeleteExpense.title)}'</strong> deleted</>}
          onUndo={onUndoDeleteExpense}
          durationMs={durationMs}
          horizon={horizon}
        />
      )}
      {pendingAddedExpense && onUndoAddedExpense && (
        <PostmarkToast
          key={`added-${pendingAddedExpense.id}`}
          message={<>Added <strong>'{truncateForToast(pendingAddedExpense.title)}'</strong></>}
          onUndo={onUndoAddedExpense}
          durationMs={durationMs}
          icon={IconEdit}
          undoLabel="Undo add"
          horizon={horizon}
        />
      )}
      {pendingDeleteTrip && (
        <PostmarkToast
          key={pendingDeleteTrip.id}
          message={<>Trip <strong>'{truncateForToast(pendingDeleteTrip.name)}'</strong> deleted</>}
          onUndo={onUndoDeleteTrip}
          durationMs={durationMs}
          horizon={horizon}
        />
      )}
      {pendingArchiveTrip && onUndoArchiveTrip && (
        <PostmarkToast
          key={`archive-${pendingArchiveTrip.id}`}
          message={<>Trip <strong>'{truncateForToast(pendingArchiveTrip.name)}'</strong> archived</>}
          onUndo={onUndoArchiveTrip}
          durationMs={durationMs}
          icon={IconArchive}
          undoLabel="Undo archive"
          horizon={horizon}
        />
      )}
      {pendingDeleteGroup && (
        <PostmarkToast
          key={pendingDeleteGroup.id}
          message={<>Group <strong>'{truncateForToast(pendingDeleteGroup.name)}'</strong> deleted</>}
          onUndo={onUndoDeleteGroup}
          durationMs={durationMs}
          horizon={horizon}
        />
      )}
      {pendingExtended && onUndoExtended && (
        <PostmarkToast
          key={pendingExtended.key}
          message={pendingExtended.message}
          onUndo={onUndoExtended}
          durationMs={durationMs}
          icon={IconEdit}
          undoLabel={pendingExtended.undoLabel}
          horizon={horizon}
        />
      )}
      {pendingEditExpense && onUndoEditExpense && (
        <PostmarkToast
          key={`edit-${pendingEditExpense.id}`}
          message={<><strong>'{truncateForToast(pendingEditExpense.title)}'</strong> updated</>}
          onUndo={onUndoEditExpense}
          durationMs={durationMs}
          icon={IconEdit}
          undoLabel="Undo edit"
          horizon={horizon}
        />
      )}
    </div>
  );
}
