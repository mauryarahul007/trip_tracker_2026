import { useEffect, useState } from 'react';
import { MaterialIcon } from './FlutterGlyph';
import type { Trip } from '../types';
import { useTripStore } from '../store/tripStore';
import { useEscapeKey } from '../utils/useEscapeKey';
import { useHistoryBack } from '../utils/useHistoryBack';
import { SettingsCell } from './common/SettingsCell';
import { SettingsSection } from './common/SettingsSection';
import { SettingsTabs } from './common/SettingsTabs';
import { SettingsToggleRow } from './common/SettingsSwitch';
import { IconArchive, IconBell, IconChevronLeft, IconMapPin, IconTrash } from './Icons';

/**
 * Per-trip settings, port of Flutter TripSettingsScreen (part of `enableWebTripHome`).
 * Money rules and freeze / close / archive / delete are owner-only; the server enforces the same.
 */
export function TripSettingsScreen({
  trip,
  userId,
  memberCount,
  categoryCount,
  deletedCount,
  foreignCurrencies,
  muted,
  hidden,
  canClose,
  unsettledLabel,
  onBack,
  onToggleFreeze,
  onOpenCategories,
  onOpenRecycleBin,
  onOpenExchangeRates,
  onCloseTrip,
  onArchive,
  onDelete,
}: {
  trip: Trip;
  userId: string | null;
  memberCount: number;
  categoryCount: number;
  deletedCount: number;
  foreignCurrencies: string[];
  muted: boolean;
  /** Kept mounted but not drawn while a Settings sub-screen opened from here is showing. */
  hidden: boolean;
  /** Owner or trip admin. */
  canClose: boolean;
  unsettledLabel?: string;
  onBack: () => void;
  onToggleFreeze: () => void;
  /** Omitted when the matching Settings screen is switched off. */
  onOpenCategories?: () => void;
  onOpenRecycleBin?: () => void;
  onOpenExchangeRates?: () => void;
  onCloseTrip: () => void;
  onArchive: () => void;
  onDelete: () => void;
}) {
  // The trip menu that opened this is still popping its own history entry; pushing
  // ours in the same tick gets it thrown away, and the phone's Back then skips us.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setReady(true), 150);
    return () => window.clearTimeout(t);
  }, []);
  useHistoryBack(ready, onBack);
  // Leave through history so the entry pushed above never lingers.
  const goBack = () => (ready ? window.history.back() : onBack());
  useEscapeKey(!hidden, goBack);

  const isFeatureEnabled = useTripStore((s) => s.isFeatureEnabled);
  const setTripMuted = useTripStore((s) => s.setTripMuted);
  const setTripSimplifyDebts = useTripStore((s) => s.setTripSimplifyDebts);
  const updateApprovalThreshold = useTripStore((s) => s.updateApprovalThreshold);
  const closeTrip = useTripStore((s) => s.closeTrip);
  const geotag = useTripStore((s) => s.enableGeotagging);
  const setGeotag = useTripStore((s) => s.setEnableGeotagging);
  const [tab, setTab] = useState('Money');
  const [threshold, setThreshold] = useState(trip.approvalThreshold != null ? String(trip.approvalThreshold) : '');

  const scope = { tripId: trip.id, userId: userId || undefined };
  const isOwner = !trip.ownerId || trip.ownerId === userId;
  const base = trip.baseCurrency || 'INR';
  const status = trip.archived ? 'Archived' : trip.closed ? 'Closed' : trip.frozen ? 'Frozen' : 'Live';

  const tabbed = isFeatureEnabled('enableTabbedSettings', scope);
  // Flag off: every block shows, in one list.
  const on = (name: string) => !tabbed || tab === name;
  const muteRow = (
    <SettingsToggleRow
      icon={<IconBell size={18} />}
      title="Mute this trip"
      subtitle={muted ? 'Notifications paused for you' : 'Receive trip alerts'}
      checked={muted}
      onChange={(v) => void setTripMuted(trip.id, v)}
      label="Mute this trip"
    />
  );
  const geotagRow = isFeatureEnabled('enableGeotagging') && (
    <SettingsToggleRow
      icon={<IconMapPin size={18} />}
      title="Geotag expenses"
      subtitle="Save a place with each · Device setting"
      checked={geotag}
      onChange={setGeotag}
      label="Geotag expenses"
    />
  );

  const recoverBlock = (onOpenRecycleBin || (!tabbed && onOpenCategories)) && (
          <SettingsSection title={tabbed ? 'Recover' : 'Setup & recovery'}>
            {!tabbed && onOpenCategories && <SettingsCell icon={<MaterialIcon name="tag" />} title="Categories" subtitle="Manage labels and tile tints" chevron={false} badge={String(categoryCount)} onClick={onOpenCategories} />}
            {onOpenRecycleBin && (
              <SettingsCell
                icon={<MaterialIcon name="trash" />}
                chevron={false}
                title="Recycle bin"
                subtitle={deletedCount === 0 ? 'Nothing deleted' : 'Restorable for 24 hours'}
                badge={String(deletedCount)}
                onClick={onOpenRecycleBin}
              />
            )}
          </SettingsSection>
        );

  if (hidden) return null;

  return (
    <div className="trip-settings-screen" role="dialog" aria-modal="true" aria-label="Trip settings" data-testid="trip-settings">
      <header className="trip-settings-bar">
        <button type="button" className="fh-icon-btn" onClick={goBack} aria-label="Back to trip">
          <IconChevronLeft size={24} />
        </button>
        <h2>Trip settings</h2>
      </header>

      <div className="settings-container">
        {tabbed ? (
          <>
            <p className="trip-settings-sub">{trip.name} · {memberCount} {memberCount === 1 ? 'person' : 'people'}</p>
            <SettingsTabs labels={['Money', 'For you', 'Manage']} selected={tab} onSelect={setTab} label="Trip settings section" />
          </>
        ) : (
        <div className="trip-settings-stub" data-testid="trip-settings-hero">
          <div className="trip-settings-pills">
            <span className={`trip-settings-pill is-${status.toLowerCase()}`}>{status}</span>
            {isOwner ? <span className="trip-settings-pill">Owner</span> : null}
            <span className="trip-settings-base">{base}</span>
          </div>
          <strong>{trip.name}</strong>
          <span>
            {[trip.startDate ? `${trip.startDate} → ${trip.endDate || trip.startDate}` : '', `${memberCount} ${memberCount === 1 ? 'member' : 'members'}`]
              .filter(Boolean)
              .join(' · ')}
          </span>
          <span className="trip-settings-stub-foot">
            {foreignCurrencies.length === 0 ? `Single-currency trip (${base})` : `Mixed currencies · ${base}, ${foreignCurrencies.join(', ')}`}
          </span>
        </div>
        )}

        {on('Money') && (
        <SettingsSection title={tabbed ? 'How this trip counts money' : 'Trip rules'}>
          <SettingsCell
            icon={<MaterialIcon name="wallet" />}
            title="Currency"
            subtitle={base}
            badge={base}
            chevron={false}
            onClick={onOpenExchangeRates}
          />
          {isFeatureEnabled('enableSimplifyDebtsToggle', scope) && (
            <SettingsToggleRow
              icon={<MaterialIcon name="scales" />}
              title="Simplify debts"
              subtitle={trip.simplifyDebts !== false ? 'Fewest payments · fewer transfers' : 'Direct member-to-member balances'}
              checked={trip.simplifyDebts !== false}
              onChange={(v) => void setTripSimplifyDebts(trip.id, v)}
              label="Simplify debts"
              disabled={!isOwner}
            />
          )}
          {isFeatureEnabled('enableExpenseApprovalThreshold', scope) && (
            <label className="trip-settings-threshold">
              <span>Approval needed above ({base})</span>
              <input
                className="input-field"
                inputMode="decimal"
                placeholder="Off"
                value={threshold}
                disabled={!isOwner}
                onChange={(e) => {
                  if (/^\d*\.?\d*$/.test(e.target.value)) setThreshold(e.target.value);
                }}
                onBlur={() => {
                  const n = Number(threshold);
                  void updateApprovalThreshold(trip.id, n > 0 ? n : null);
                }}
              />
            </label>
          )}
          {!tabbed && muteRow}
          {tabbed && onOpenCategories && <SettingsCell icon={<MaterialIcon name="tag" />} title="Categories" subtitle="Manage labels and tile tints" chevron={false} badge={String(categoryCount)} onClick={onOpenCategories} />}
        </SettingsSection>
        )}

        {tabbed && tab === 'For you' && (
          <SettingsSection title="Only affects you">
            {muteRow}
            {geotagRow}
          </SettingsSection>
        )}

        {!tabbed && geotagRow && <SettingsSection title="This phone only">{geotagRow}</SettingsSection>}

        {!tabbed && recoverBlock}

        {on('Manage') && (isOwner || canClose) && (
            <SettingsSection title={tabbed ? 'When the trip is over' : isOwner ? 'Owner lifecycle' : 'Trip lifecycle'}>
              {isOwner && <SettingsCell
                icon={<MaterialIcon name="snow" />}
                title={trip.frozen ? 'Unfreeze trip' : 'Freeze trip'}
                subtitle={trip.frozen ? 'Nobody can add or edit expenses' : 'Lock edits after settling'}
                onClick={onToggleFreeze}
              />}
              {isOwner && <SettingsCell
                icon={<IconArchive size={18} />}
                title="Archive"
                subtitle="Hide from the main list"
                onClick={onArchive}
              />}
              {canClose && <SettingsCell
                icon={<MaterialIcon name="check" />}
                title={trip.closed ? 'Reopen trip' : 'Close trip'}
                subtitle={trip.closed ? 'Locked. Reopen to add expenses.' : unsettledLabel || 'Mark settled and finished'}
                onClick={trip.closed ? () => void closeTrip(trip.id, false) : onCloseTrip}
              />}
            </SettingsSection>
        )}

        {tabbed && on('Manage') && recoverBlock}
        {tabbed && on('Manage') && isOwner && <h3 className="settings-group-title">Danger zone</h3>}

        {on('Manage') && isOwner && (
            <div className="settings-group-card trip-settings-delete">
              <SettingsCell
                icon={<IconTrash size={18} />}
                title="Delete trip"
                subtitle={memberCount > 1 ? `Removes it for all ${memberCount} people` : 'Removes the trip and its expenses'}
                destructive
                chevron={false}
                hasDivider={false}
                onClick={onDelete}
              />
            </div>
        )}
      </div>
    </div>
  );
}
