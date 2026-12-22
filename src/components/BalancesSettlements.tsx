import type { ReactNode } from 'react';
import { netAmount } from '../utils/refunds';
import { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import type { Expense, Group, Member, Trip } from '../types';
import type { MemberBalance, Transfer } from '../utils/settlement';
import { isSettlementExpense, settlementPartiesForRecorder } from '../utils/settlement';
import { IconEdit, IconShare, IconClose, IconSparkles, IconMembers, IconCheck, IconBell, IconZap } from './Icons';
import { formatAmount, getCurrencySymbol, formatMoneyNumber } from '../utils/currency';
import { sendPushNotification } from '../services/pushApi';
import { useTripStore } from '../store/tripStore';
import { avatarColorForName } from '../utils/avatarColor';
import { initial } from '../utils/initials';
import { triggerHaptic } from '../utils/haptics';
import { QuietStatus } from './QuietStatus';
import { UpiPaymentModal } from './UpiPaymentModal';
import {
  canvasToPngFile,
  drawSettlementShareCard,
  getSettlementShareCardLayout,
} from '../utils/settlementShareCard';
import { BoardingPassHeroCard } from './BoardingPassHeroCard';
import { HorizonPositionHero } from './HorizonPositionHero';
import { HorizonBudgetPace } from './HorizonBudgetPace';
import { HorizonHomeHero } from './HorizonHomeHero';
import { HorizonSettlePlan, type HorizonPlanRowModel } from './HorizonSettlePlan';
import { memberCashAndShare } from '../utils/passBackStub';
import { horizonSettleOrder } from '../utils/rowImpact';
import { StickyBalanceBar } from './StickyBalanceBar';
import { ConfettiBurst } from './ConfettiBurst';
import { playTicketTear, playStampThud } from '../utils/soundEffects';
import { useDataSaverEnabled } from '../hooks/useDataSaverEnabled';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { getReduceMotionPref } from '../utils/reduceMotionPref';
import { useHistoryBack } from '../utils/useHistoryBack';
import { shareTextOrWhatsApp } from '../utils/shareText';

function personFirst(label: string): string {
  const trimmed = label.trim();
  return trimmed.split(/\s+/)[0] || trimmed;
}

/** Up to three counterparties with amounts. Bare names never appear. */
function calmHeroWhoItems(
  transfers: Transfer[],
  myMemberId: string,
  balance: number,
  currencySymbol: string,
): Array<{ name: string; amount: string }> {
  const byName = new Map<string, number>();
  for (const t of transfers) {
    if (balance > 0 && t.toMemberId === myMemberId && !t.from.startsWith('group:')) {
      const name = personFirst(t.fromLabel);
      byName.set(name, (byName.get(name) || 0) + t.amount);
    } else if (balance < 0 && t.fromMemberId === myMemberId && !t.to.startsWith('group:')) {
      const name = personFirst(t.toLabel);
      byName.set(name, (byName.get(name) || 0) + t.amount);
    }
  }
  const entries = [...byName.entries()];
  if (entries.length === 0 || entries.length > 3) return [];
  return entries.map(([name, amount]) => ({ name, amount: formatAmount(amount, currencySymbol) }));
}

function relativeUpdatedLabel(ts: number, now = Date.now()): string {
  if (!Number.isFinite(ts) || ts <= 0) return '';
  const diff = Math.max(0, now - ts);
  if (diff < 60_000) return 'Updated just now';
  if (diff < 3_600_000) return `Updated ${Math.floor(diff / 60_000)}m ago`;
  if (diff < 86_400_000) return `Updated ${Math.floor(diff / 3_600_000)}h ago`;
  return `Updated ${Math.floor(diff / 86_400_000)}d ago`;
}

type Props = {
  trip: Trip;
  balances: MemberBalance[];
  groups: Group[];
  transfers: Transfer[];
  activeTripExpenses: Expense[];
  onSettle: (fromMemberId: string, toMemberId: string, amount: number, fromLabel: string, toLabel: string, totalDebt?: number) => void;
  isAdmin: boolean;
  myMemberId: string | null;
  members: Record<string, Member>;
  onOpenSquadBadges?: () => void;
  // Cross-linking: tapping a person's balance routes to the ledger,
  // pre-filtered to transactions involving them.
  onMemberClick?: (memberId: string) => void;
  /** When true, open the settle sheet once (chat money chip). */
  /** Trip Home only: cards placed between the hero and the settle plan. */
  homeSlot?: ReactNode;
  openSettleRequest?: boolean;
  onOpenSettleRequestConsumed?: () => void;
};



type TransferRowProps = {
  /** Horizon settle list layout (Remind + Mark paid / Pay). */
  horizonUi?: boolean;
  transfer: Transfer;
  rowKey: string;
  tripId: string;
  tripName?: string;
  note?: string;
  currencySymbol: string;
  myMemberId: string | null;
  isSettled: boolean;
  canSettle: boolean;
  customValue: string;
  customOpen: boolean;
  onToggleCustom: () => void;
  onCustomChange: (v: string) => void;
  onSettle: (fromMemberId: string, toMemberId: string, amount: number, fromLabel: string, toLabel: string, totalDebt?: number) => void;
  onOpenUpi?: (transfer: Transfer) => void;
  isUpiEnabled?: boolean;
  isGlobalRailsEnabled?: boolean;
  baseCurrency?: string;
  balances: MemberBalance[];
  groups: Group[];
  activeTripExpenses: Expense[];
  members: Record<string, Member>;
  onMemberClick?: (memberId: string) => void;
  isShareCardEnabled?: boolean;
  /** Flutter settle button labels / Remind tint when enableWebVisualPolish */
  visualPolish?: boolean;
  /** Calm desk step sheet: partial amount open, UPI only when you pay, Remind when owed. */
  stepMode?: boolean;
};

interface MemberAuditDetails {
  memberId: string;
  name: string;
  netBalance: number;
  totalPaid: number;
  totalOwed: number;
  contributions: {
    expenseId: string;
    title: string;
    date: string;
    paid: number;
    owed: number;
    net: number;
  }[];
}

interface NodeAuditDetails {
  nodeName: string;
  isGroup: boolean;
  combinedBalance: number;
  members: MemberAuditDetails[];
}

function getAuditDetailsForNode(
  nodeId: string,
  nodeName: string,
  balances: MemberBalance[],
  groups: Group[],
  activeTripExpenses: Expense[]
): NodeAuditDetails {
  const isGroup = nodeId.startsWith('group:');
  let memberIds: string[] = [];

  if (isGroup) {
    const groupId = nodeId.slice('group:'.length);
    const group = groups.find((g) => g.id === groupId);
    memberIds = group ? group.memberIds : [];
  } else {
    memberIds = [nodeId.slice('member:'.length)];
  }

  const memberAudits: MemberAuditDetails[] = memberIds.map((mid) => {
    const name = balances.find((b) => b.memberId === mid)?.name || 'Deleted Member';
    const netBalance = balances.find((b) => b.memberId === mid)?.balance || 0;

    const contributions = activeTripExpenses
      .filter((exp) => !isSettlementExpense(exp) && !exp.deletedAt)
      .map((exp) => {
        const paid = exp.paidBy === mid ? exp.amount : 0;
        const owed = exp.resolvedShares[mid] || 0;
        return {
          expenseId: exp.id,
          title: exp.title,
          date: exp.date,
          paid,
          owed,
          net: paid - owed
        };
      })
      .filter((c) => Math.abs(c.paid) > 0.01 || Math.abs(c.owed) > 0.01);

    const totalPaid = contributions.reduce((sum, c) => sum + c.paid, 0);
    const totalOwed = contributions.reduce((sum, c) => sum + c.owed, 0);

    return {
      memberId: mid,
      name,
      netBalance,
      totalPaid,
      totalOwed,
      contributions
    };
  });

  const combinedBalance = memberAudits.reduce((sum, m) => sum + m.netBalance, 0);

  return {
    nodeName,
    isGroup,
    combinedBalance,
    members: memberAudits
  };
}

function TransferRow({
  transfer: t,
  tripId,
  tripName,
  note,
  currencySymbol,
  myMemberId,
  canSettle,
  customValue,
  customOpen,
  onToggleCustom,
  onCustomChange,
  onSettle,
  onOpenUpi,
  isUpiEnabled,
  isGlobalRailsEnabled,
  baseCurrency,
  balances,
  groups,
  activeTripExpenses,
  members,
  onMemberClick,
  isShareCardEnabled,
  horizonUi = false,
  visualPolish = false,
  stepMode = false,
}: Omit<TransferRowProps, 'isSettled'> & { isSettled?: boolean; visualPolish?: boolean; stepMode?: boolean }) {
  const settleAmount = parseFloat(customValue) || t.amount;
  const [showAudit, setShowAudit] = useState(false);
  const showExplainNumber = useTripStore((s) => s.isFeatureEnabled('enableExplainThisNumber', { tripId }));
  const compactSummaryOn = useTripStore((s) => s.isFeatureEnabled('enableCompactSummary', { tripId }));
  const isDataSaverFlagEnabled = useTripStore((s) => s.isFeatureEnabled('enableDataSaverMode', { tripId }));
  const dataSaverPref = useDataSaverEnabled();
  const dataSaverActive = isDataSaverFlagEnabled && dataSaverPref;
  const [reminderStatus, setReminderStatus] = useState<'idle' | 'sending' | 'sent' | 'rateLimited'>('idle');
  const [moreOpen, setMoreOpen] = useState(false);
  const [celebrate, setCelebrate] = useState(false);
  const [isTorn, setIsTorn] = useState(false);
  const fireCelebration = () => {
    setCelebrate(true);
    setIsTorn(true);
    playTicketTear();
    setTimeout(() => {
      playStampThud();
    }, 280);
    setTimeout(() => {
      setCelebrate(false);
      setIsTorn(false);
    }, 900);
  };

  const fromAudit = getAuditDetailsForNode(t.from, t.fromLabel, balances, groups, activeTripExpenses);
  const toAudit = getAuditDetailsForNode(t.to, t.toLabel, balances, groups, activeTripExpenses);

  const isYouPayer = !t.from.startsWith('group:') && t.fromMemberId === myMemberId;
  const isYouReceiver = !t.to.startsWith('group:') && t.toMemberId === myMemberId;
  const mine = isYouPayer || isYouReceiver;
  const otherMemberId = isYouPayer ? t.toMemberId : t.fromMemberId;
  const debtorMember = members[t.fromMemberId];
  const creditorMember = members[t.toMemberId];
  const upiId = creditorMember?.upiId || '';
  const horizonTitle = isYouReceiver
    ? `${t.fromLabel} pays you`
    : isYouPayer
      ? `You pay ${t.toLabel}`
      : `${t.fromLabel} pays ${t.toLabel}`;
  const horizonAmountColor = isYouReceiver
    ? 'var(--horizon-success, var(--color-success))'
    : isYouPayer
      ? 'var(--horizon-danger, var(--color-danger))'
      : 'var(--text-secondary)';

  const displayAvatarUrl = isYouPayer
    ? creditorMember?.avatarUrl
    : isYouReceiver
    ? debtorMember?.avatarUrl
    : debtorMember?.avatarUrl;

  const displayName = isYouPayer
    ? t.toLabel
    : isYouReceiver
    ? t.fromLabel
    : t.fromLabel;

  const doMarkPaid = () => {
    triggerHaptic('success');
    fireCelebration();
    const parties = settlementPartiesForRecorder(t, myMemberId, groups);
    const amount = stepMode ? settleAmount : t.amount;
    onSettle(parties.fromMemberId, parties.toMemberId, amount, t.fromLabel, t.toLabel, t.amount);
  };

  const handleRemind = async () => {
    const fromLinkedUserId = members[t.fromMemberId]?.linkedUserId;
    if (!fromLinkedUserId) return;
    setReminderStatus('sending');
    const result = await sendPushNotification(
      [fromLinkedUserId],
      tripName || 'Trip Tracker',
      'settlement_reminder',
      { toLabel: t.toLabel, amount: formatMoneyNumber(t.amount, currencySymbol), currency: currencySymbol, fromMemberId: t.fromMemberId, toMemberId: t.toMemberId },
      tripId
    );
    setReminderStatus(result.ok ? 'sent' : result.rateLimited ? 'rateLimited' : 'idle');
  };

  const remindLabel =
    reminderStatus === 'sending' ? 'Sending…' :
    reminderStatus === 'sent' ? <><IconCheck size={14} className="text-icon" />Reminded</> :
    reminderStatus === 'rateLimited' ? 'Already reminded' :
    <><IconBell size={14} className="text-icon" />Remind</>;

  // Kept as the last-resort fallback inside handleShareCard's catch block
  // below (e.g. canvas/share-sheet failure) -- no longer wired to its own
  // button now that "Share Card" covers the same reminder-sharing need.
  const handleShareReminder = async () => {
    triggerHaptic('light');
    const shareText = `Hey ${t.fromLabel}, just a reminder to settle ${formatAmount(settleAmount, currencySymbol)} to ${t.toLabel} for our trip "${tripName || 'Trip'}".`;

    await shareTextOrWhatsApp('Trip Settlement Reminder', shareText);
  };

  const handleShareCard = async () => {
    triggerHaptic('light');
    const input = {
      tripName: tripName || 'Trip',
      fromLabel: t.fromLabel,
      toLabel: t.toLabel,
      amount: settleAmount,
      currencySymbol,
      upiId: members[t.toMemberId]?.upiId || null,
    };
    const layout = getSettlementShareCardLayout(input);
    const shareText = layout.caption;
    const downloadPng = (file: File) => {
      const url = URL.createObjectURL(file);
      const link = document.createElement('a');
      link.href = url;
      link.download = file.name;
      link.click();
      URL.revokeObjectURL(url);
    };
    const openWhatsApp = () => {
      window.open(`https://wa.me/?text=${encodeURIComponent(shareText)}`, '_blank');
    };

    try {
      const canvas = document.createElement('canvas');
      canvas.width = layout.width;
      canvas.height = layout.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('no canvas');
      drawSettlementShareCard(ctx, input);
      const file = await canvasToPngFile(canvas, layout.fileName);
      const nav = navigator as Navigator & { canShare?: (data: ShareData) => boolean };
      if (typeof navigator.share === 'function') {
        const payload: ShareData = { title: 'Trip settlement', text: shareText, files: [file] };
        if (!nav.canShare || nav.canShare(payload)) {
          try {
            await navigator.share(payload);
            return;
          } catch (err) {
            if ((err as Error).name === 'AbortError') return;
          }
        }
        try {
          await navigator.share({ title: 'Trip settlement', text: shareText });
        } catch {
          openWhatsApp();
        }
        downloadPng(file);
        return;
      }
      downloadPng(file);
      openWhatsApp();
    } catch {
      void handleShareReminder();
    }
  };

  if (horizonUi) {
    const avatar = (member: Member | undefined, label: string) =>
      member?.avatarUrl ? (
        <img src={member.avatarUrl} alt="" className="horizon-settle-avatar" loading="lazy" decoding="async" />
      ) : (
        <span className="horizon-settle-avatar horizon-settle-avatar-fallback" style={{ background: avatarColorForName(label) }}>
          {initial(label)}
        </span>
      );

    const remindName = personFirst(isYouReceiver ? t.fromLabel : t.toLabel);
    const horizonRemindLabel =
      reminderStatus === 'sending' ? 'Sending…' :
      reminderStatus === 'sent' ? 'Reminded' :
      reminderStatus === 'rateLimited' ? 'Already reminded' :
      stepMode ? `Remind ${remindName}` : 'Remind';
    const canRemind =
      isYouReceiver && !!members[t.fromMemberId]?.linkedUserId;
    const showUpi =
      stepMode &&
      isYouPayer &&
      canSettle &&
      (isUpiEnabled || isGlobalRailsEnabled);

    return (
      <div
        className={`traveler-settlement-card horizon-settle-card${mine ? '' : ' horizon-settle-card-dim'}${isTorn ? ' perforated-tear-active' : ''}${stepMode ? ' horizon-settle-card--step' : ''}`}
        style={{ opacity: mine || stepMode ? 1 : 0.75 }}
        role={!mine && canSettle && !stepMode ? 'button' : undefined}
        tabIndex={!mine && canSettle && !stepMode ? 0 : undefined}
        onClick={!mine && canSettle && !stepMode ? doMarkPaid : undefined}
        onKeyDown={!mine && canSettle && !stepMode ? (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            doMarkPaid();
          }
        } : undefined}
        aria-label={!mine && canSettle && !stepMode ? `Record ${horizonTitle}` : undefined}
      >
        <ConfettiBurst active={celebrate && !dataSaverActive} />
        <div className="horizon-settle-card-top">
          <div className="horizon-settle-avatars" aria-hidden="true">
            {avatar(debtorMember, t.fromLabel)}
            <span className="horizon-settle-arrow">→</span>
            {avatar(creditorMember, t.toLabel)}
          </div>
          <div className="horizon-settle-card-copy">
            <p className="horizon-settle-card-title">{horizonTitle}</p>
            {mine && upiId && isYouPayer ? <p className="horizon-settle-upi">{upiId}</p> : null}
            {note ? <p className="horizon-settle-note">{note}</p> : null}
          </div>
          <span className="horizon-settle-amount amount-mono" style={{ color: horizonAmountColor }}>
            {visualPolish ? (
              <span className="money-text">
                {(() => {
                  const formatted = formatAmount(t.amount, currencySymbol);
                  const dot = formatted.lastIndexOf('.');
                  if (dot < 0 || formatted.length - dot > 3) return formatted;
                  return (
                    <>
                      <span className="money-text-whole">{formatted.slice(0, dot)}</span>
                      <span className="money-text-frac">{formatted.slice(dot)}</span>
                    </>
                  );
                })()}
              </span>
            ) : (
              formatAmount(t.amount, currencySymbol)
            )}
          </span>
        </div>
        {stepMode && canSettle ? (
          <div className="horizon-settle-step-partial" onClick={(e) => e.stopPropagation()}>
            <label className="horizon-settle-step-partial-label" htmlFor={`settle-step-amt-${t.from}-${t.to}`}>
              Amount
            </label>
            <input
              id={`settle-step-amt-${t.from}-${t.to}`}
              type="text"
              inputMode="decimal"
              className="input-field horizon-settle-step-partial-input"
              placeholder={t.amount.toFixed(2)}
              value={customValue}
              onChange={(e) => {
                const v = e.target.value;
                if (/^\d*\.?\d*$/.test(v)) onCustomChange(v);
              }}
            />
            <div className="horizon-settle-step-quick">
              <button type="button" className="filter-chip" data-testid="settle-full" onClick={() => onCustomChange('')}>
                Full
              </button>
              <button type="button" className="filter-chip" data-testid="settle-half" onClick={() => onCustomChange((t.amount / 2).toFixed(2))}>
                Half
              </button>
            </div>
            <p className="horizon-settle-step-partial-hint">Rest stays open.</p>
          </div>
        ) : null}
        {stepMode && !canSettle ? (
          <p className="horizon-settle-step-partial-hint">Only the trip admin or the people in this payment can record it.</p>
        ) : null}
        {(mine || stepMode) && canSettle ? (
          <div className="horizon-settle-actions" onClick={(e) => e.stopPropagation()}>
            {canRemind ? (
              <button
                type="button"
                className={`horizon-settle-btn secondary${visualPolish ? ' horizon-settle-btn--remind' : ''}`}
                disabled={reminderStatus === 'sending' || reminderStatus === 'sent' || reminderStatus === 'rateLimited'}
                onClick={() => { void handleRemind(); }}
              >
                {horizonRemindLabel}
              </button>
            ) : null}
            {showUpi ? (
              <button
                type="button"
                className="horizon-settle-btn secondary"
                onClick={() => onOpenUpi?.(t)}
              >
                {isGlobalRailsEnabled && baseCurrency?.toUpperCase() !== 'INR' ? 'Pay rails' : 'UPI'}
              </button>
            ) : null}
            <button
              type="button"
              className="horizon-settle-btn primary horizon-settle-btn--cta"
              onClick={doMarkPaid}
            >
              {visualPolish
                ? (isYouPayer ? 'Pay' : 'Mark paid')
                : (isYouPayer ? 'Pay now' : 'Record payment')}
            </button>
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div
      className={`traveler-settlement-card${isTorn ? ' perforated-tear-active' : ''}`}
      style={{
        position: 'relative',
        background: 'var(--bg-surface)',
        border: '1px solid var(--border-color)',
        borderRadius: 'var(--border-radius-lg)',
        padding: '18px 20px',
        marginBottom: 'var(--space-3)',
        boxShadow: 'var(--shadow-sm)',
        display: 'flex',
        flexDirection: 'column',
        gap: '14px',
        transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
      }}
    >
      <ConfettiBurst active={celebrate && !dataSaverActive} />
      <div
        className="traveler-settlement-main-row"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '14px',
          width: '100%',
        }}
      >
        {/* Large 56px Avatar */}
        <div
          onClick={onMemberClick ? () => onMemberClick(otherMemberId) : undefined}
          style={{ cursor: onMemberClick ? 'pointer' : undefined, flexShrink: 0 }}
        >
          {displayAvatarUrl ? (
            <img
              src={displayAvatarUrl}
              alt={displayName}
              loading="lazy"
              decoding="async"
              className="traveler-settlement-avatar"
              style={{
                width: '56px',
                height: '56px',
                minWidth: '56px',
                minHeight: '56px',
                borderRadius: '50%',
                objectFit: 'cover',
                border: '2px solid var(--bg-surface)',
                boxShadow: '0 2px 10px rgba(0, 0, 0, 0.14)',
                display: 'block',
              }}
            />
          ) : (
            <div
              className="traveler-settlement-avatar"
              style={{
                width: '56px',
                height: '56px',
                minWidth: '56px',
                minHeight: '56px',
                borderRadius: '50%',
                background: avatarColorForName(displayName),
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#ffffff',
                fontWeight: 700,
                fontSize: '20px',
                border: '2px solid var(--bg-surface)',
                boxShadow: '0 2px 10px rgba(0, 0, 0, 0.14)',
              }}
            >
              {initial(displayName)}
            </div>
          )}
        </div>

        {/* Member Name & Debt Info */}
        <div
          className="traveler-settlement-info"
          style={{
            flex: 1,
            minWidth: 0,
            display: 'flex',
            flexDirection: 'column',
            gap: '3px',
          }}
        >
          <h3
            className="traveler-settlement-name"
            onClick={onMemberClick ? () => onMemberClick(otherMemberId) : undefined}
            style={{
              fontSize: 'var(--text-lg)',
              fontWeight: 600,
              color: 'var(--text-primary)',
              margin: 0,
              cursor: onMemberClick ? 'pointer' : undefined,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {isYouPayer ? t.toLabel : isYouReceiver ? t.fromLabel : t.fromLabel}
          </h3>
          <p
            className="traveler-settlement-desc"
            style={{
              fontSize: 'var(--text-sm)',
              color: 'var(--text-secondary)',
              margin: 0,
              lineHeight: 1.4,
            }}
          >
            {isYouPayer ? (
              <>
                You owe{' '}
                <strong
                  className="traveler-settlement-amount owe"
                  style={{
                    color: 'var(--color-danger)',
                    fontFamily: 'var(--font-family-mono)',
                    fontWeight: 700,
                    fontSize: 'var(--text-md)',
                  }}
                >
                  {currencySymbol}
                  {formatMoneyNumber(t.amount, currencySymbol)}
                </strong>
              </>
            ) : isYouReceiver ? (
              <>
                Owes you{' '}
                <strong
                  className="traveler-settlement-amount owed"
                  style={{
                    color: 'var(--primary-accent, #0F6F63)',
                    fontFamily: 'var(--font-family-mono)',
                    fontWeight: 700,
                    fontSize: 'var(--text-md)',
                  }}
                >
                  {currencySymbol}
                  {formatMoneyNumber(t.amount, currencySymbol)}
                </strong>
              </>
            ) : (
              <>
                Owes {t.toLabel}{' '}
                <strong
                  className="traveler-settlement-amount owed"
                  style={{
                    color: 'var(--primary-accent, #0F6F63)',
                    fontFamily: 'var(--font-family-mono)',
                    fontWeight: 700,
                    fontSize: 'var(--text-md)',
                  }}
                >
                  {currencySymbol}
                  {formatMoneyNumber(t.amount, currencySymbol)}
                </strong>
              </>
            )}
          </p>
          {note && (
            <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', margin: '2px 0 0' }}>
              {note}
            </p>
          )}
        </div>

        {/* Audit breakdown button */}
        {showExplainNumber && (
        <button
          type="button"
          onClick={() => setShowAudit(!showAudit)}
          aria-expanded={showAudit}
          aria-label={showAudit ? 'Hide settlement breakdown' : 'Why this amount?'}
          title={showAudit ? 'Hide settlement breakdown' : 'Why this amount?'}
          className="traveler-settlement-audit-btn"
        >
          ⓘ Why?
        </button>
        )}
      </div>

      {/* Main Settle Up Action Button */}
      {canSettle ? (
        !customOpen ? (
          <button
            type="button"
            onClick={() => {
              triggerHaptic('success');
              fireCelebration();
              const parties = settlementPartiesForRecorder(t, myMemberId, groups);
              onSettle(parties.fromMemberId, parties.toMemberId, t.amount, t.fromLabel, t.toLabel, t.amount);
            }}
            className="traveler-settlement-btn-settle"
            style={{
              width: '100%',
              padding: '13px 20px',
              background: 'var(--settle-cta-bg, linear-gradient(135deg, #FF7A00 0%, #EA580C 100%))',
              color: 'var(--settle-cta-fg, #ffffff)',
              border: 'none',
              borderRadius: 'var(--border-radius-pill)',
              fontSize: 'var(--text-md)',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 'var(--space-2)',
              boxShadow: '0 4px 14px rgba(255, 122, 0, 0.28)',
              cursor: 'pointer',
              transition: 'transform 0.15s ease, filter 0.15s ease',
            }}
          >
            <span>Settle Up</span>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <line x1="5" y1="12" x2="19" y2="12"></line>
              <polyline points="12 5 19 12 12 19"></polyline>
            </svg>
          </button>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', width: '100%', paddingTop: 'var(--space-1)' }}>
            <div className="u-row-8">
              <input
                type="text"
                inputMode="decimal"
                className="input-field"
                placeholder={t.amount.toFixed(2)}
                title="Custom settlement amount"
                autoFocus
                value={customValue}
                onChange={(e) => {
                  const v = e.target.value;
                  if (/^\d*\.?\d*$/.test(v)) onCustomChange(v);
                }}
                style={{ flex: 1, padding: 'var(--space-2) var(--space-3)', fontSize: 'var(--text-md)', height: '38px', margin: 0 }}
              />
              <button
                type="button"
                className="gradient-btn"
                style={{ padding: '0 var(--space-4)', height: '38px', borderRadius: 'var(--border-radius-pill)', fontSize: 'var(--text-sm)', fontWeight: 700 }}
                onClick={() => {
                  triggerHaptic('success');
                  fireCelebration();
                  const parties = settlementPartiesForRecorder(t, myMemberId, groups);
                  onSettle(parties.fromMemberId, parties.toMemberId, settleAmount, t.fromLabel, t.toLabel, t.amount);
                  onToggleCustom();
                  onCustomChange('');
                }}
              >
                Settle {formatAmount(settleAmount, currencySymbol)}
              </button>
              <button
                type="button"
                className="secondary-btn"
                style={{ padding: '0 var(--space-3)', height: '38px', borderRadius: 'var(--border-radius-pill)', fontSize: 'var(--text-sm)' }}
                onClick={onToggleCustom}
                aria-label="Cancel custom amount"
              >
                Cancel
              </button>
            </div>

            {/* Quick Percentage Split Chips */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', justifyContent: 'flex-end', flexWrap: 'wrap', paddingTop: 'var(--space-1)' }}>
              <span className="u-hint">Quick Split:</span>
              {[25, 50, 75, 100].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  className="split-preset-chip"
                  style={{ fontSize: 'var(--text-xs)', padding: '2px var(--space-2)', borderRadius: 'var(--border-radius-pill)' }}
                  onClick={() => {
                    triggerHaptic('light');
                    const amt = Math.round((t.amount * (pct / 100)) * 100) / 100;
                    onCustomChange(String(amt));
                  }}
                >
                  {pct}% ({currencySymbol} {Math.round(t.amount * (pct / 100))})
                </button>
              ))}
            </div>
          </div>
        )
      ) : (
        <div style={{ textAlign: 'center', padding: 'var(--space-2) 0', fontSize: 'var(--text-sm)', color: 'var(--text-muted)', fontStyle: 'italic' }}>
          Settlement recorded by {t.fromLabel} or admins
        </div>
      )}

      {/* Auxiliary Action Pill Bar — compact summary folds UPI / Card / Remind under More */}
      <div
        className="traveler-settlement-actions-bar"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingTop: '10px',
          borderTop: '1px solid var(--border-color)',
          gap: 'var(--space-2)',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
          {!compactSummaryOn && (isUpiEnabled || isGlobalRailsEnabled) && canSettle && isYouPayer && (
            <button
              type="button"
              className="traveler-settlement-action-chip upi"
              style={{
                padding: '5px 10px',
                borderRadius: 'var(--border-radius-pill)',
                fontSize: 'var(--text-xs)',
                fontWeight: 700,
                background: 'rgba(63, 203, 189, 0.1)',
                color: 'var(--primary-accent)',
                border: '1px solid rgba(63, 203, 189, 0.3)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 'var(--space-1)',
                cursor: 'pointer',
              }}
              onClick={() => onOpenUpi?.(t)}
              title={isGlobalRailsEnabled ? "1-Tap Settlement Rails (Revolut, Venmo, Cash App, PayPal, UPI, IBAN)" : "1-Tap UPI Settlement (GPay, PhonePe, Paytm, or Dynamic QR)"}
            >
              <IconZap size={14} className="text-icon" />
              {isGlobalRailsEnabled && baseCurrency?.toUpperCase() !== 'INR' ? 'Pay Rails' : 'UPI Pay'}
            </button>
          )}

          {canSettle && !customOpen && (
            <button
              type="button"
              className="traveler-settlement-action-chip"
              style={{
                padding: '5px 10px',
                borderRadius: 'var(--border-radius-pill)',
                fontSize: 'var(--text-xs)',
                fontWeight: 600,
                background: 'transparent',
                border: '1px solid var(--border-color)',
                color: 'var(--text-secondary)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 'var(--space-1)',
                cursor: 'pointer',
              }}
              onClick={onToggleCustom}
            >
              <IconEdit size={12} />
              <span>Custom Amt</span>
            </button>
          )}

          {compactSummaryOn && (
            <button
              type="button"
              className="traveler-settlement-action-chip"
              aria-expanded={moreOpen}
              style={{
                padding: '5px 10px',
                borderRadius: 'var(--border-radius-pill)',
                fontSize: 'var(--text-xs)',
                fontWeight: 600,
                background: moreOpen ? 'color-mix(in srgb, var(--primary-accent) 12%, transparent)' : 'transparent',
                border: '1px solid var(--border-color)',
                color: 'var(--text-secondary)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 'var(--space-1)',
                cursor: 'pointer',
              }}
              onClick={() => setMoreOpen((v) => !v)}
            >
              More
            </button>
          )}
        </div>

        <div className="u-row-6">
          {(!compactSummaryOn || moreOpen) && members[t.fromMemberId]?.linkedUserId && (
            <button
              type="button"
              className="traveler-settlement-action-chip"
              style={{
                padding: '5px 10px',
                borderRadius: 'var(--border-radius-pill)',
                fontSize: 'var(--text-xs)',
                fontWeight: 600,
                background: 'transparent',
                border: '1px solid var(--border-color)',
                color: 'var(--text-secondary)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 'var(--space-1)',
                cursor: 'pointer',
                opacity: reminderStatus === 'sending' || reminderStatus === 'sent' || reminderStatus === 'rateLimited' ? 0.5 : 1,
              }}
              onClick={handleRemind}
              disabled={reminderStatus === 'sending' || reminderStatus === 'sent' || reminderStatus === 'rateLimited'}
            >
              {remindLabel}
            </button>
          )}

          {(!compactSummaryOn || moreOpen) && isShareCardEnabled && (
            <button
              type="button"
              className="traveler-settlement-action-chip"
              style={{
                padding: '5px 10px',
                borderRadius: 'var(--border-radius-pill)',
                fontSize: 'var(--text-xs)',
                fontWeight: 600,
                background: 'transparent',
                border: '1px solid var(--border-color)',
                color: 'var(--text-secondary)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 'var(--space-1)',
                cursor: 'pointer',
              }}
              onClick={() => { void handleShareCard(); }}
              title="Share a settlement card image via WhatsApp"
            >
              <IconShare size={12} />
              <span>Card</span>
            </button>
          )}

          {compactSummaryOn && moreOpen && (isUpiEnabled || isGlobalRailsEnabled) && canSettle && (
            <button
              type="button"
              className="traveler-settlement-action-chip upi"
              style={{
                padding: '5px 10px',
                borderRadius: 'var(--border-radius-pill)',
                fontSize: 'var(--text-xs)',
                fontWeight: 700,
                background: 'rgba(63, 203, 189, 0.1)',
                color: 'var(--primary-accent)',
                border: '1px solid rgba(63, 203, 189, 0.3)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 'var(--space-1)',
                cursor: 'pointer',
              }}
              onClick={() => onOpenUpi?.(t)}
              title={isGlobalRailsEnabled ? "1-Tap Settlement Rails (Revolut, Venmo, Cash App, PayPal, UPI, IBAN)" : "1-Tap UPI Settlement (GPay, PhonePe, Paytm, or Dynamic QR)"}
            >
              <IconZap size={14} className="text-icon" />
              {isGlobalRailsEnabled && baseCurrency?.toUpperCase() !== 'INR' ? 'Pay Rails' : 'UPI Pay'}
            </button>
          )}
        </div>
      </div>

      {/* Audit Breakdown dropdown */}
      {showExplainNumber && showAudit && (
        <div
          className="traveler-settlement-audit-panel"
          style={{
            marginTop: 'var(--space-2)',
            padding: 'var(--space-3) 14px',
            background: 'rgba(15, 23, 42, 0.03)',
            borderRadius: 'var(--border-radius-md)',
            border: '1px solid var(--border-color)',
            fontSize: 'var(--text-sm)',
            display: 'flex',
            flexDirection: 'column',
            gap: 'var(--space-2)',
          }}
        >
          <h5 style={{ fontWeight: 600, color: 'var(--text-primary)', borderBottom: '1px solid var(--border-color)', paddingBottom: 'var(--space-1)', margin: 0 }}>
            Settlement Calculation Details
          </h5>

          <div>
            <strong style={{ color: 'var(--color-danger, #F87171)' }}>{fromAudit.nodeName} debt source:</strong>
            <div style={{ paddingLeft: 'var(--space-2)', marginTop: 'var(--space-1)', display: 'flex', flexDirection: 'column', gap: '3px' }}>
              {fromAudit.members.map((m) => (
                <div key={m.memberId} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 'var(--text-xs)' }}>
                  <span>
                    <span style={{ fontWeight: 500, color: 'var(--text-primary)' }}>{m.name}</span>
                    <span style={{ color: 'var(--text-muted)', marginLeft: 'var(--space-1)' }}>
                      (Paid: {formatAmount(m.totalPaid, currencySymbol)}, Share: {formatAmount(m.totalOwed, currencySymbol)})
                    </span>
                  </span>
                  <span
                    style={{
                      fontWeight: 700,
                      fontFamily: 'var(--font-family-mono)',
                      color: m.netBalance < 0 ? 'var(--color-danger, #F87171)' : 'var(--color-success, #34D399)',
                    }}
                  >
                    {m.netBalance >= 0 ? '+' : ''}{formatAmount(m.netBalance, currencySymbol)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div>
            <strong style={{ color: 'var(--color-success, #34D399)' }}>{toAudit.nodeName} credit source:</strong>
            <div style={{ paddingLeft: 'var(--space-2)', marginTop: 'var(--space-1)', display: 'flex', flexDirection: 'column', gap: '3px' }}>
              {toAudit.members.map((m) => (
                <div key={m.memberId} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 'var(--text-xs)' }}>
                  <span>
                    <span style={{ fontWeight: 500, color: 'var(--text-primary)' }}>{m.name}</span>
                    <span style={{ color: 'var(--text-muted)', marginLeft: 'var(--space-1)' }}>
                      (Paid: {formatAmount(m.totalPaid, currencySymbol)}, Share: {formatAmount(m.totalOwed, currencySymbol)})
                    </span>
                  </span>
                  <span
                    style={{
                      fontWeight: 700,
                      fontFamily: 'var(--font-family-mono)',
                      color: m.netBalance < 0 ? 'var(--color-danger, #F87171)' : 'var(--color-success, #34D399)',
                    }}
                  >
                    {m.netBalance >= 0 ? '+' : ''}{formatAmount(m.netBalance, currencySymbol)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {(() => {
            const seen = new Set<string>();
            const bills = [...fromAudit.members, ...toAudit.members].flatMap((m) =>
              m.contributions.map((c) => ({ ...c, memberName: m.name }))
            ).filter((c) => {
              if (seen.has(c.expenseId)) return false;
              seen.add(c.expenseId);
              return true;
            }).slice(0, 12);
            if (bills.length === 0) return null;
            return (
              <div>
                <strong style={{ color: 'var(--text-primary)' }}>Bills in this balance</strong>
                <ul style={{ margin: '6px 0 0', paddingLeft: '18px', display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
                  {bills.map((c) => (
                    <li key={c.expenseId} style={{ color: 'var(--text-secondary)', fontSize: 'var(--text-xs)' }}>
                      {c.title} · {c.date} · {c.net >= 0 ? '+' : '−'}{formatAmount(Math.abs(c.net), currencySymbol)}
                    </li>
                  ))}
                </ul>
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
}

export function BalancesSettlements({
  trip,
  balances,
  groups,
  transfers,
  activeTripExpenses,
  onSettle,
  isAdmin,
  myMemberId,
  members,
  onOpenSquadBadges,
  onMemberClick,
  openSettleRequest = false,
  homeSlot,
  onOpenSettleRequestConsumed,
}: Props) {
  const canSettleTransfer = (t: Transfer) => {
    if (isAdmin) return true;
    if (!myMemberId) return false;

    // Check direct involvement
    if (t.fromMemberId === myMemberId || t.toMemberId === myMemberId) return true;

    // If the debtor node is a group, any participant of that group can settle
    if (t.from.startsWith('group:')) {
      const fromGroupId = t.from.slice('group:'.length);
      const fromGroup = groups.find((g) => g.id === fromGroupId);
      if (fromGroup && fromGroup.memberIds.includes(myMemberId)) {
        return true;
      }
    }

    // If the creditor node is a group, any participant of that group can settle
    if (t.to.startsWith('group:')) {
      const toGroupId = t.to.slice('group:'.length);
      const toGroup = groups.find((g) => g.id === toGroupId);
      if (toGroup && toGroup.memberIds.includes(myMemberId)) {
        return true;
      }
    }

    return false;
  };
  const currencySymbol = getCurrencySymbol(trip.baseCurrency);
  const [customAmounts, setCustomAmounts] = useState<Record<string, string>>({});
  const [customOpenKeys, setCustomOpenKeys] = useState<Record<string, boolean>>({});
  const [upiTargetTransfer, setUpiTargetTransfer] = useState<Transfer | null>(null);

  // UpiPaymentModal owns its own Back/Escape stack — do not double-register here

  const isUpiEnabled = useTripStore((s) => s.isFeatureEnabled('enableUpiPayments', { tripId: trip.id }));
  const isHorizonUi = useTripStore((s) => s.isFeatureEnabled('enableHorizonUi', { tripId: trip.id }));
  const isMotionPolishOn = useTripStore((s) => s.isFeatureEnabled('enableMotionPolish', { tripId: trip.id }));
  const heroCountUp = isMotionPolishOn && !getReduceMotionPref();
  const isWebVisualPolish = useTripStore((s) => s.isFeatureEnabled('enableWebVisualPolish', { tripId: trip.id }));
  const calmDesk = useTripStore((s) => s.isFeatureEnabled('enableWebCalmDesk', { tripId: trip.id }));
  const isTripBudgetEnabled = useTripStore((s) => s.isFeatureEnabled('enableTripBudget', { tripId: trip.id }));
  const isGlobalRailsEnabled = useTripStore((s) => s.isFeatureEnabled('enableGlobalPaymentRails', { tripId: trip.id }));
  const isShareCardEnabled = useTripStore((s) => s.isFeatureEnabled('enableWhatsAppSettlementShare', { tripId: trip.id }));
  // With the new pass back on, it owns the settled-travelers bar (so this section drops its copy) and the labels that separate your balance from the group total.
  const passBackOn = true;
  const isSimplifyToggleActive = useTripStore((s) => s.isFeatureEnabled('enableSimplifyDebtsToggle', { tripId: trip.id }));
  const setTripSimplifyDebts = useTripStore((s) => s.setTripSimplifyDebts);
  const [showSimplifyInfo, setShowSimplifyInfo] = useState(false);
  const simplifyInfoRef = useRef<HTMLDivElement>(null);
  const closeSimplifyInfo = useCallback(() => setShowSimplifyInfo(false), []);
  useHistoryBack(showSimplifyInfo, closeSimplifyInfo);
  useFocusTrap(simplifyInfoRef, showSimplifyInfo, false, closeSimplifyInfo);
  const isSimplified = trip.simplifyDebts !== false;
  const isApprovalThresholdEnabled = useTripStore((s) => s.isFeatureEnabled('enableExpenseApprovalThreshold', { tripId: trip.id }));
  const updateApprovalThreshold = useTripStore((s) => s.updateApprovalThreshold);
  const [thresholdInput, setThresholdInput] = useState(trip.approvalThreshold != null ? String(trip.approvalThreshold) : '');

  const setCustom = (rowKey: string, v: string) => setCustomAmounts({ ...customAmounts, [rowKey]: v });
  const toggleCustomOpen = (rowKey: string) => setCustomOpenKeys({ ...customOpenKeys, [rowKey]: !customOpenKeys[rowKey] });

  const [remindAllStatus, setRemindAllStatus] = useState<'idle' | 'sending' | 'done'>('idle');
  /** Flutter: Settle up opens the detailed settle sheet (portaled under polish). */
  const [settleDetailOpen, setSettleDetailOpen] = useState(false);
  const [settleStepIndex, setSettleStepIndex] = useState(0);
  const openSettleSheet = useCallback(() => {
    setSettleStepIndex(0);
    setSettleDetailOpen(true);
  }, []);
  useEffect(() => {
    if (!openSettleRequest || transfers.length === 0) return;
    openSettleSheet();
    onOpenSettleRequestConsumed?.();
  }, [openSettleRequest, transfers.length, openSettleSheet, onOpenSettleRequestConsumed]);
  useHistoryBack(settleDetailOpen, () => setSettleDetailOpen(false));
  const [whyOpen, setWhyOpen] = useState(false);
  useHistoryBack(whyOpen, () => setWhyOpen(false));
  const [settleReceipt, setSettleReceipt] = useState<string | null>(null);
  const remindableTransfers = transfers.filter((t) => members[t.fromMemberId]?.linkedUserId);
  const remindableCount = remindableTransfers.length;
  const handleRemindAll = async () => {
    triggerHaptic('light');
    setRemindAllStatus('sending');
    // Each send is independently best-effort (sendPushNotification never
    // throws) and the server's 24h-per-pair cooldown still applies per
    // transfer -- so this just fans out the same single reminder every
    // row's own button already sends, batched into one tap.
    await Promise.all(
      remindableTransfers.map((t) =>
        sendPushNotification(
          [members[t.fromMemberId]!.linkedUserId as string],
          trip.name || 'Trip Tracker',
          'settlement_reminder',
          { toLabel: t.toLabel, amount: formatMoneyNumber(t.amount, currencySymbol), currency: currencySymbol, fromMemberId: t.fromMemberId, toMemberId: t.toMemberId },
          trip.id
        )
      )
    );
    setRemindAllStatus('done');
    setTimeout(() => setRemindAllStatus('idle'), 3000);
  };

  const heroRef = useRef<HTMLDivElement>(null);
  const [isStickyBarVisible, setIsStickyBarVisible] = useState(false);

  useEffect(() => {
    const el = heroRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        const isPast = !entry.isIntersecting && entry.boundingClientRect.top < 80;
        setIsStickyBarVisible(isPast);
      },
      { threshold: 0 }
    );
    observer.observe(el);

    const pane = document.querySelector('.tab-pane');
    const handlePaneScroll = () => {
      if (heroRef.current) {
        const rect = heroRef.current.getBoundingClientRect();
        setIsStickyBarVisible(rect.bottom <= 60);
      }
    };
    pane?.addEventListener('scroll', handlePaneScroll, { passive: true });

    return () => {
      observer.disconnect();
      pane?.removeEventListener('scroll', handlePaneScroll);
    };
  }, []);


  const totalOutstanding = transfers.reduce((sum, t) => sum + t.amount, 0);
  const isFullySettled = transfers.length === 0;

  const myBalanceObj = myMemberId ? balances.find((b) => b.memberId === myMemberId) : null;
  const myNetBalance = myBalanceObj ? myBalanceObj.balance : 0;

  const myGroupObj = myMemberId ? groups.find((g) => g.memberIds.includes(myMemberId)) : undefined;
  const myGroup = myGroupObj ? {
    id: myGroupObj.id,
    name: myGroupObj.name,
    balance: Number(myGroupObj.memberIds.reduce((sum, mid) => {
      const b = balances.find((bal) => bal.memberId === mid);
      return sum + (b ? b.balance : 0);
    }, 0).toFixed(2)),
    otherMemberNames: myGroupObj.memberIds
      .filter((id) => id !== myMemberId)
      .map((id) => members[id]?.name || 'Traveler'),
  } : undefined;
  const myWallet = myMemberId
    ? memberCashAndShare(activeTripExpenses, myMemberId)
    : { paid: 0, share: 0 };

  const totalSpent = activeTripExpenses
    .filter((e) => !isSettlementExpense(e) && e.approvalStatus !== 'pending_approval')
    .reduce((sum, e) => sum + netAmount(e), 0);
  const settledSoFar = activeTripExpenses.filter((e) => isSettlementExpense(e)).reduce((sum, e) => sum + e.amount, 0);

  // Horizon position hero — same numbers as boarding pass; layout matches Flutter HorizonPositionHero.
  const iAmIn = Boolean(myMemberId);
  const heroBalance = iAmIn
    ? (myGroup ? myGroup.balance : myNetBalance)
    : totalOutstanding;
  const iAmSquare = iAmIn && Math.abs(heroBalance) < 0.01;
  const heroName = myGroup?.name ?? 'You';
  const heroLabel = !iAmIn
    ? (isFullySettled ? 'All square' : 'Still to settle')
    : iAmSquare
      ? (isFullySettled ? 'All square' : "You're square · others still owe")
      : myGroup
        ? (heroBalance > 0 ? `${heroName} is owed` : `${heroName} owes`)
        : (heroBalance > 0 ? 'You are owed' : 'You owe');
  const horizonEyebrow = calmDesk
    ? (!iAmIn
        ? (isFullySettled ? 'All square' : 'Still to settle')
        : iAmSquare
          ? (isFullySettled ? "You're settled" : "You're square")
          : myGroup
            ? (heroBalance > 0 ? `${heroName} is owed` : `${heroName} owes`)
            : (heroBalance > 0 ? 'Owed to you' : 'You owe'))
    : (iAmIn && !iAmSquare && !myGroup ? 'Your position' : heroLabel);
  const horizonTone = !iAmIn || iAmSquare ? 0 : (heroBalance > 0 ? 1 : -1);
  const horizonSign = calmDesk || !iAmIn || iAmSquare ? '' : (heroBalance > 0 ? '+' : '−');
  const formatHeroAmount = (value: number) => {
    const abs = Math.abs(value);
    // Calm desk keeps a small space after ₹ (formatAmount); flag OFF keeps the signed figure.
    return `${horizonSign}${formatAmount(abs, currencySymbol)}`;
  };
  const horizonAmount = formatHeroAmount(heroBalance);
  const horizonStats: Array<{ label: string; value: string }> = [
    ...(iAmIn
      ? [
          { label: 'Your share', value: formatAmount(myWallet.share, currencySymbol) },
          { label: 'You paid', value: formatAmount(myWallet.paid, currencySymbol) },
        ]
      : []),
    { label: 'Total spent', value: formatAmount(totalSpent, currencySymbol) },
  ];
  const orderedTransfers = isHorizonUi ? horizonSettleOrder(transfers, myMemberId) : transfers;
  const horizonCaption = calmDesk || !iAmIn || iAmSquare
    ? ''
    : heroBalance > 0
      ? 'owed to you'
      : 'you owe';
  const hasWalletStory =
    Math.abs(myWallet.paid) >= 0.01 || Math.abs(myWallet.share) >= 0.01;
  const calmDetailItems =
    calmDesk && iAmIn && hasWalletStory
      ? [
          { label: 'You paid', value: formatAmount(myWallet.paid, currencySymbol) },
          { label: 'Your share', value: formatAmount(myWallet.share, currencySymbol) },
        ]
      : [];
  const calmDetail =
    calmDesk && !iAmIn && Math.abs(totalSpent) >= 0.01
      ? `Spent on this trip ${formatAmount(totalSpent, currencySymbol)}.`
      : '';
  const showFlutterSettlePlan = isHorizonUi && isWebVisualPolish;
  const calmWhoItems =
    calmDesk && iAmIn && !iAmSquare && myMemberId
      ? calmHeroWhoItems(orderedTransfers, myMemberId, heroBalance, currencySymbol)
      : [];
  const mySettleTransfers = myMemberId
    ? orderedTransfers.filter(
        (t) =>
          (!t.from.startsWith('group:') && t.fromMemberId === myMemberId) ||
          (!t.to.startsWith('group:') && t.toMemberId === myMemberId),
      )
    : [];
  const homeMode = Boolean(homeSlot) && showFlutterSettlePlan && calmDesk;
  const showHeroSettle = calmDesk && iAmIn && !iAmSquare && mySettleTransfers.length > 0;
  const calmSettledChrome = calmDesk && (isFullySettled || (iAmSquare && orderedTransfers.length === 0));

  useEffect(() => {
    if (!settleDetailOpen || !calmDesk) return;
    const steps =
      mySettleTransfers.length > 0 ? mySettleTransfers : orderedTransfers;
    if (steps.length === 0) {
      setSettleDetailOpen(false);
      return;
    }
    if (settleStepIndex >= steps.length) {
      setSettleStepIndex(steps.length - 1);
    }
  }, [
    settleDetailOpen,
    calmDesk,
    mySettleTransfers,
    orderedTransfers,
    settleStepIndex,
  ]);

  const settlePlanRows: HorizonPlanRowModel[] = showFlutterSettlePlan
    ? orderedTransfers.map((t) => {
        const isYouPayer = !t.from.startsWith('group:') && t.fromMemberId === myMemberId;
        const isYouReceiver = !t.to.startsWith('group:') && t.toMemberId === myMemberId;
        const sign: -1 | 0 | 1 = isYouReceiver ? 1 : isYouPayer ? -1 : 0;
        const youLabel = 'You';
        const title = isYouReceiver
          ? `${t.fromLabel} → ${youLabel}`
          : isYouPayer
            ? `${youLabel} → ${t.toLabel}`
            : `${t.fromLabel} → ${t.toLabel}`;
        const subtitle = isYouReceiver ? 'Owes you' : isYouPayer ? 'You pay' : 'Not you';
        const fromMember = members[t.fromMemberId];
        return {
          key: `${t.from}|${t.to}`,
          fromName: t.fromLabel,
          fromAvatarUrl: fromMember?.avatarUrl,
          title,
          subtitle,
          amount: formatAmount(t.amount, currencySymbol),
          sign,
          onTap: () => openSettleSheet(),
        };
      })
    : [];

  const settledMemberCount = balances.filter((b) => Math.abs(b.balance) < 0.01).length;
  const settledPct = balances.length > 0 ? Math.round((settledMemberCount / balances.length) * 100) : 100;

  const travelerNames = balances
    .filter((b) => b.memberId !== myMemberId)
    .map((b) => members[b.memberId]?.name)
    .filter((name): name is string => Boolean(name));
  const lastUpdatedAt = Math.max(trip.updatedAt, ...activeTripExpenses.map((e) => e.updatedAt));
  const whyContributions =
    calmDesk && myMemberId
      ? getAuditDetailsForNode(`member:${myMemberId}`, 'You', balances, groups, activeTripExpenses)
          .members[0]?.contributions
          .slice()
          .sort((a, b) => b.date.localeCompare(a.date) || b.expenseId.localeCompare(a.expenseId))
          .slice(0, 10) ?? []
      : [];
  const updatedLabel = calmDesk ? relativeUpdatedLabel(lastUpdatedAt) : '';

  const recordSettle: typeof onSettle = (fromMemberId, toMemberId, amount, fromLabel, toLabel, totalDebt) => {
    onSettle(fromMemberId, toMemberId, amount, fromLabel, toLabel, totalDebt);
    if (!calmDesk) return;
    const other =
      fromMemberId === myMemberId ? personFirst(toLabel) : toMemberId === myMemberId ? personFirst(fromLabel) : personFirst(toLabel);
    const next = Math.abs(heroBalance - (fromMemberId === myMemberId ? -amount : toMemberId === myMemberId ? amount : 0));
    const nextPhrase =
      next < 0.01
        ? "you're settled"
        : fromMemberId === myMemberId
          ? `you still owe ${formatAmount(next, currencySymbol)}`
          : `you're still owed ${formatAmount(next, currencySymbol)}`;
    setSettleReceipt(`Settled ${formatAmount(amount, currencySymbol)} with ${other} · ${nextPhrase}`);
    window.setTimeout(() => setSettleReceipt(null), 3000);
  };

  const handleScrollToTop = () => {
    const pane = document.querySelector('.tab-pane');
    if (pane) {
      pane.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <div id="balances-section">
      <StickyBalanceBar
        trip={trip}
        currencySymbol={currencySymbol}
        totalOutstanding={totalOutstanding}
        myNetBalance={myNetBalance}
        isFullySettled={isFullySettled}
        isVisible={isStickyBarVisible}
        onScrollToTop={handleScrollToTop}
      />

      {/* Horizon position hero, or Calm boarding-pass flip card */}
      <div ref={heroRef} style={{ marginTop: homeMode ? 0 : 'var(--space-4)' }}>
        {homeMode ? (
          <HorizonHomeHero
            eyebrow={horizonEyebrow}
            amount={formatAmount(Math.abs(heroBalance), currencySymbol)}
            tone={horizonTone}
            settled={isFullySettled || iAmSquare}
            progress={isFullySettled ? 1 : settledSoFar / (settledSoFar + totalOutstanding)}
            stats={calmDetailItems}
            crew={(trip.memberIds || []).map((id) => members[id]?.name).filter((n): n is string => Boolean(n))}
            who={calmWhoItems}
            onSettle={showHeroSettle ? openSettleSheet : undefined}
          />
        ) : isHorizonUi ? (
          <HorizonPositionHero
            eyebrow={horizonEyebrow}
            amount={horizonAmount}
            countUp={heroCountUp ? { value: Math.abs(heroBalance), format: formatHeroAmount } : undefined}
            caption={horizonCaption}
            tone={horizonTone}
            stats={calmDesk ? [] : horizonStats}
            detail={calmDetail}
            detailItems={calmDetailItems}
            whoItems={calmWhoItems}
            settleLabel={showHeroSettle ? 'Settle up' : ''}
            onSettle={showHeroSettle ? openSettleSheet : undefined}
            onWhy={calmDesk && (calmDetailItems.length > 0 || Boolean(calmDetail)) && iAmIn ? () => setWhyOpen(true) : undefined}
            updatedLabel={updatedLabel}
            receipt={settleReceipt || ''}
            calm={calmDesk}
          />
        ) : (
          <BoardingPassHeroCard
            trip={trip}
            currencySymbol={currencySymbol}
            totalOutstanding={totalOutstanding}
            isFullySettled={isFullySettled}
            transfers={transfers}
            balancesCount={balances.length}
            currentMember={myMemberId ? members[myMemberId] : undefined}
            onOpenSquadBadges={onOpenSquadBadges}
            myNetBalance={myNetBalance}
            myWallet={myWallet}
            myGroup={myGroup}
            settledMemberCount={settledMemberCount}
            travelerNames={travelerNames}
            lastUpdatedAt={lastUpdatedAt}
            totalSpent={totalSpent}
            settledSoFar={settledSoFar}
          />
        )}
        {!homeMode && isHorizonUi && isWebVisualPolish && isTripBudgetEnabled ? (
          <HorizonBudgetPace trip={trip} expenses={activeTripExpenses} quiet={calmSettledChrome} />
        ) : null}
        {homeSlot}
      </div>

      {/* 1. Suggested Settlements — Horizon "Settle up" or Calm "Who owes who" */}
      {/* Home mode hides this list; it stays mounted because the Settle up sheet is portalled from it. */}
      <section className="settlements-section" style={{ marginTop: '20px', display: homeMode ? 'none' : undefined }} aria-label={isHorizonUi ? 'Settle up' : 'Who owes who settlements'}>
        {!showFlutterSettlePlan ? (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 'var(--space-3)',
            padding: '0 var(--space-1)',
          }}
        >
          <div className="u-row-8" style={{ flexDirection: isHorizonUi ? 'column' : 'row', alignItems: isHorizonUi ? 'flex-start' : 'center', gap: isHorizonUi ? 4 : 8 }}>
            <h2 style={{ fontSize: 'var(--text-lg)', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
              {isHorizonUi ? 'Settle up' : 'Who owes who'}
            </h2>
            {isHorizonUi ? (
              !isFullySettled ? (
                <p style={{ margin: 0, fontSize: 'var(--text-md)', color: 'var(--text-secondary)' }}>
                  {transfers.length === 1
                    ? '1 payment clears the whole trip.'
                    : `${transfers.length} payments clear the whole trip.`}
                </p>
              ) : null
            ) : (
            <span
              style={{
                fontSize: 'var(--text-xs)',
                fontWeight: 600,
                padding: '3px 9px',
                borderRadius: 'var(--border-radius-pill)',
                background: isFullySettled ? 'rgba(16, 185, 129, 0.12)' : 'rgba(63, 203, 189, 0.12)',
                color: isFullySettled ? 'var(--color-success)' : 'var(--primary-accent)',
              }}
            >
              {isFullySettled ? 'All Settled' : `${transfers.length} Action${transfers.length === 1 ? '' : 's'}`}
            </span>
            )}
          </div>

          <div className="u-row-8">
            {isAdmin && remindableCount >= 2 && (
              <button
                type="button"
                className="secondary-btn"
                style={{ padding: 'var(--space-1) 10px', fontSize: 'var(--text-xs)', borderRadius: 'var(--border-radius-pill)' }}
                disabled={remindAllStatus === 'sending'}
                onClick={handleRemindAll}
              >
                {remindAllStatus === 'sending' ? 'Sending…' : remindAllStatus === 'done' ? <><IconCheck size={14} className="text-icon" />Reminded</> : <><IconBell size={14} className="text-icon" />Remind all ({remindableCount})</>}
              </button>
            )}
            <span style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'flex-end', lineHeight: 1.15 }}>
              <span
                style={{
                  fontSize: 'var(--text-sm)',
                  fontWeight: 700,
                  fontFamily: 'var(--font-family-mono)',
                  color: isFullySettled ? 'var(--color-success-text)' : 'var(--text-primary)',
                }}
              >
                {isFullySettled ? formatAmount(0, currencySymbol) : formatAmount(totalOutstanding, currencySymbol)}
              </span>
              {passBackOn && !isFullySettled ? (
                <span style={{ fontSize: 'var(--text-xs)', fontFamily: 'var(--font-family-mono)', color: 'var(--text-muted)' }}>group to settle</span>
              ) : null}
            </span>
          </div>
        </div>
        ) : null}

        {isApprovalThresholdEnabled && isAdmin && (
          <div style={{ padding: '10px var(--space-1)', marginBottom: '14px', display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
            <label htmlFor="approval-threshold-input" style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', flexShrink: 0 }}>
              Require 2nd approval above
            </label>
            <input
              id="approval-threshold-input"
              type="number"
              min="0"
              inputMode="decimal"
              placeholder="Off"
              className="input-field"
              style={{ width: '90px', fontSize: 'var(--text-sm)', padding: '5px var(--space-2)' }}
              value={thresholdInput}
              onChange={(e) => setThresholdInput(e.target.value)}
              onBlur={() => {
                const parsed = thresholdInput.trim() === '' ? null : Number(thresholdInput);
                void updateApprovalThreshold(trip.id, Number.isFinite(parsed) && (parsed as number) > 0 ? parsed : null);
              }}
            />
            <span className="u-hint">{currencySymbol}</span>
          </div>
        )}

        {isSimplifyToggleActive && !calmDesk && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '0 var(--space-1)',
              marginBottom: '14px',
            }}
          >
            <div
              style={{
                display: 'inline-flex',
                background: 'var(--bg-page)',
                borderRadius: 'var(--border-radius-pill)',
                padding: '2px',
                gap: '2px',
              }}
            >
              <button
                type="button"
                style={{
                  border: 'none',
                  padding: 'var(--space-1) 11px',
                  borderRadius: 'var(--border-radius-pill)',
                  background: isSimplified ? 'var(--bg-surface)' : 'transparent',
                  color: isSimplified ? 'var(--primary-accent)' : 'var(--text-muted)',
                  fontWeight: isSimplified ? 700 : 500,
                  fontSize: 'var(--text-xs)',
                  boxShadow: isSimplified ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                }}
                onClick={() => {
                  triggerHaptic('light');
                  setTripSimplifyDebts(trip.id, true);
                }}
              >
                <IconZap size={14} className="text-icon" />Simplified
              </button>
              <button
                type="button"
                style={{
                  border: 'none',
                  padding: 'var(--space-1) 11px',
                  borderRadius: 'var(--border-radius-pill)',
                  background: !isSimplified ? 'var(--bg-surface)' : 'transparent',
                  color: !isSimplified ? 'var(--primary-accent)' : 'var(--text-muted)',
                  fontWeight: !isSimplified ? 700 : 500,
                  fontSize: 'var(--text-xs)',
                  boxShadow: !isSimplified ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                }}
                onClick={() => {
                  triggerHaptic('light');
                  setTripSimplifyDebts(trip.id, false);
                }}
              >
                <IconMembers size={14} className="text-icon" />Direct Debts
              </button>
            </div>
          </div>
        )}

        {showSimplifyInfo && createPortal(
          <div
            ref={simplifyInfoRef}
            tabIndex={-1}
            className="modal-overlay"
            role="dialog"
            aria-modal="true"
            aria-labelledby="settlement-algorithm-title"
            onClick={closeSimplifyInfo}
          >
            <div
              className="modal-card"
              style={{
                maxWidth: '420px',
                width: '100%',
                padding: '20px',
                borderRadius: 'var(--border-radius-lg)',
                background: 'var(--bg-surface, #ffffff)',
                border: '1px solid var(--border-color)',
                boxShadow: 'var(--shadow-lg)',
                color: 'var(--text-primary)',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                <h3 id="settlement-algorithm-title" style={{ margin: 0, fontSize: 'var(--text-lg)', fontWeight: 700, color: 'var(--text-primary)' }}>
                  Settlement Algorithm
                </h3>
                <button
                  type="button"
                  onClick={() => setShowSimplifyInfo(false)}
                  aria-label="Close"
                  style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: 'var(--text-muted)' }}
                >
                  <IconClose size={18} />
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)', fontSize: 'var(--text-sm)', lineHeight: 1.5, color: 'var(--text-secondary)' }}>
                <div style={{ padding: '10px var(--space-3)', borderRadius: 'var(--border-radius-sm)', background: isSimplified ? 'rgba(15, 111, 99, 0.08)' : 'var(--bg-page)', border: isSimplified ? '1px solid rgba(15, 111, 99, 0.28)' : '1px solid var(--border-color)' }}>
                  <div style={{ fontWeight: 700, color: 'var(--text-primary)', marginBottom: 'var(--space-1)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <IconSparkles size={14} /><span>Simplified Debts</span>
                    {isSimplified && <span style={{ fontSize: 'var(--text-xs)', padding: '1px 6px', borderRadius: '4px', background: 'var(--primary-accent)', color: '#fff' }}>Active</span>}
                  </div>
                  <div>
                    Uses a greedy flow algorithm to minimize the total number of payments across the trip. A member might pay someone they didn't directly split with, but the net group money balances out with fewer total bank transfers.
                  </div>
                </div>

                <div style={{ padding: '10px var(--space-3)', borderRadius: 'var(--border-radius-sm)', background: !isSimplified ? 'rgba(15, 111, 99, 0.08)' : 'var(--bg-page)', border: !isSimplified ? '1px solid rgba(15, 111, 99, 0.28)' : '1px solid var(--border-color)' }}>
                  <div style={{ fontWeight: 700, color: 'var(--text-primary)', marginBottom: 'var(--space-1)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <IconMembers size={14} /><span>Direct Bilateral Debts</span>
                    {!isSimplified && <span style={{ fontSize: 'var(--text-xs)', padding: '1px 6px', borderRadius: '4px', background: 'var(--primary-accent)', color: '#fff' }}>Active</span>}
                  </div>
                  <div>
                    You only reimburse the exact person who fronted the money for your share. No debt routing through third parties. Great if you prefer direct 1-on-1 settlements with the payer.
                  </div>
                </div>
              </div>

              <div style={{ marginTop: 'var(--space-4)', display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="primary-btn"
                  style={{ padding: 'var(--space-2) 18px', fontSize: 'var(--text-sm)', borderRadius: 'var(--border-radius-sm)' }}
                  onClick={() => setShowSimplifyInfo(false)}
                >
                  Got it
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}

        {!isFullySettled && balances.length > 0 && !passBackOn && (
          <div style={{ padding: '0 var(--space-1)', marginBottom: 'var(--space-4)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 'var(--text-xs)', color: 'var(--text-muted)', marginBottom: 'var(--space-1)' }}>
              <span>{settledMemberCount} of {balances.length} settled up</span>
              <span>{settledPct}%</span>
            </div>
            <div style={{ height: '6px', borderRadius: 'var(--border-radius-pill)', background: 'var(--bg-page)', overflow: 'hidden' }}>
              <div
                style={{
                  height: '100%',
                  width: '100%',
                  borderRadius: 'var(--border-radius-pill)',
                  background: 'linear-gradient(90deg, var(--primary-accent), var(--color-success))',
                  transformOrigin: 'left',
                  transform: `scaleX(${settledPct / 100})`,
                  transition: 'transform 0.4s cubic-bezier(0.16, 1, 0.3, 1)',
                }}
              />
            </div>
          </div>
        )}

        {/* Debt Simplification & Transparency Info (loud box; calm desk moves this into Settle plan) */}
        {!calmDesk && !isFullySettled && transfers.length > 0 && (
          <div
            style={{
              padding: '10px 14px',
              borderRadius: 'var(--border-radius-sm)',
              background: 'var(--bg-glass-card, rgba(255, 255, 255, 0.04))',
              border: '1px solid var(--border-color, rgba(255, 255, 255, 0.08))',
              marginBottom: 'var(--space-4)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 'var(--space-3)',
            }}
          >
            <div className="u-row-8">
              <span style={{ display: 'inline-flex', color: 'var(--primary-accent)' }}><IconSparkles size={16} /></span>
              <div>
                <div style={{ fontSize: 'var(--text-sm)', fontWeight: 600, color: 'var(--text-primary)' }}>
                  {isSimplified ? 'Simplified Settlements' : 'Direct Settlements'}
                </div>
                <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>
                  {isSimplified
                    ? `Minimizes group debt to just ${transfers.length} direct ${transfers.length === 1 ? 'payment' : 'payments'}`
                    : 'Each person settles directly with who paid'}
                </div>
              </div>
            </div>
            <button
              type="button"
              className="secondary-btn"
              style={{ fontSize: 'var(--text-xs)', padding: 'var(--space-1) 10px', borderRadius: 'var(--border-radius-sm)', whiteSpace: 'nowrap' }}
              onClick={() => setShowSimplifyInfo(true)}
            >
              How it works
            </button>
          </div>
        )}

        {/* Transfer Cards List — Flutter settle plan when polish ON; else Horizon cards / Calm groups */}
        {showFlutterSettlePlan ? (
          <>
            <HorizonSettlePlan
              rows={settlePlanRows}
              settleSecondary={showHeroSettle}
              simplify={
                calmDesk && isSimplifyToggleActive && !calmSettledChrome
                  ? {
                      isSimplified,
                      onSimplified: () => {
                        triggerHaptic('light');
                        setTripSimplifyDebts(trip.id, true);
                      },
                      onDirect: () => {
                        triggerHaptic('light');
                        setTripSimplifyDebts(trip.id, false);
                      },
                      onHowItWorks: () => setShowSimplifyInfo(true),
                    }
                  : undefined
              }
              onSettleUp={
                transfers.length > 0
                  ? openSettleSheet
                  : undefined
              }
            />
            {settleDetailOpen && transfers.length > 0
              ? createPortal(
                  (() => {
                    const stepTransfers =
                      calmDesk && mySettleTransfers.length > 0
                        ? mySettleTransfers
                        : orderedTransfers;
                    const useStepFlow = calmDesk && stepTransfers.length > 0;
                    const safeStepIndex = Math.min(
                      Math.max(0, settleStepIndex),
                      Math.max(0, stepTransfers.length - 1),
                    );
                    const stepTransfer = useStepFlow ? stepTransfers[safeStepIndex] : null;
                    // After Pay, the paid row drops out; keep the same index so the next unpaid fills it.
                    const settleFromStep: typeof recordSettle = (...args) => {
                      recordSettle(...args);
                    };
                    return (
                  <div
                    className="horizon-settle-sheet-backdrop"
                    role="dialog"
                    aria-modal="true"
                    aria-label="Settle up"
                    data-testid="horizon-settle-sheet"
                    onClick={() => setSettleDetailOpen(false)}
                  >
                    <div
                      className="horizon-settle-sheet polish-app-sheet"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="polish-app-sheet-handle" aria-hidden="true">
                        <span className="polish-app-sheet-handle-bar" />
                      </div>
                      <div className="polish-app-sheet-header">
                        <h3 className="polish-app-sheet-title">Settle up</h3>
                        <button
                          type="button"
                          className="horizon-budget-pace-icon-btn"
                          aria-label="Close"
                          onClick={() => setSettleDetailOpen(false)}
                        >
                          <IconClose size={18} />
                        </button>
                      </div>
                      <div className="horizon-settle-list horizon-settle-sheet-body">
                        {useStepFlow && stepTransfer ? (
                          <>
                            <p className="horizon-settle-list-intro horizon-settle-step-count">
                              {safeStepIndex + 1} of {stepTransfers.length}
                            </p>
                            {(() => {
                              const t = stepTransfer;
                              const rowKey = `${t.from}|${t.to}`;
                              const isGroupInvolved = t.from.startsWith('group:') || t.to.startsWith('group:');
                              return (
                                <TransferRow
                                  key={rowKey}
                                  transfer={t}
                                  rowKey={rowKey}
                                  tripId={trip.id}
                                  tripName={trip.name}
                                  note={isGroupInvolved ? 'group settlement — combined balance' : undefined}
                                  currencySymbol={currencySymbol}
                                  myMemberId={myMemberId}
                                  canSettle={canSettleTransfer(t)}
                                  customValue={customAmounts[rowKey] || ''}
                                  customOpen
                                  onToggleCustom={() => toggleCustomOpen(rowKey)}
                                  onCustomChange={(v) => setCustom(rowKey, v)}
                                  onSettle={settleFromStep}
                                  onOpenUpi={(tr) => setUpiTargetTransfer(tr)}
                                  isUpiEnabled={isUpiEnabled}
                                  isGlobalRailsEnabled={isGlobalRailsEnabled}
                                  baseCurrency={trip.baseCurrency}
                                  balances={balances}
                                  groups={groups}
                                  activeTripExpenses={activeTripExpenses}
                                  members={members}
                                  onMemberClick={onMemberClick}
                                  isShareCardEnabled={isShareCardEnabled}
                                  horizonUi
                                  visualPolish
                                  stepMode
                                />
                              );
                            })()}
                            <div className="horizon-settle-step-nav">
                              <button
                                type="button"
                                className="horizon-settle-btn secondary"
                                onClick={() => {
                                  if (safeStepIndex >= stepTransfers.length - 1) {
                                    setSettleDetailOpen(false);
                                    return;
                                  }
                                  setSettleStepIndex(safeStepIndex + 1);
                                }}
                              >
                                {safeStepIndex >= stepTransfers.length - 1 ? 'Done' : 'Skip'}
                              </button>
                              {safeStepIndex < stepTransfers.length - 1 ? (
                                <button
                                  type="button"
                                  className="horizon-settle-btn secondary"
                                  onClick={() => setSettleStepIndex(safeStepIndex + 1)}
                                >
                                  Next
                                </button>
                              ) : null}
                            </div>
                          </>
                        ) : (
                          <>
                            <p className="horizon-settle-list-intro">
                              {transfers.length === 1
                                ? '1 payment clears the whole trip.'
                                : `${transfers.length} payments clear the whole trip.`}
                            </p>
                            {orderedTransfers.map((t) => {
                              const rowKey = `${t.from}|${t.to}`;
                              const isGroupInvolved = t.from.startsWith('group:') || t.to.startsWith('group:');
                              return (
                                <TransferRow
                                  key={rowKey}
                                  transfer={t}
                                  rowKey={rowKey}
                                  tripId={trip.id}
                                  tripName={trip.name}
                                  note={isGroupInvolved ? 'group settlement — combined balance' : undefined}
                                  currencySymbol={currencySymbol}
                                  myMemberId={myMemberId}
                                  canSettle={canSettleTransfer(t)}
                                  customValue={customAmounts[rowKey] || ''}
                                  customOpen={!!customOpenKeys[rowKey]}
                                  onToggleCustom={() => toggleCustomOpen(rowKey)}
                                  onCustomChange={(v) => setCustom(rowKey, v)}
                                  onSettle={recordSettle}
                                  onOpenUpi={(tr) => setUpiTargetTransfer(tr)}
                                  isUpiEnabled={isUpiEnabled}
                                  isGlobalRailsEnabled={isGlobalRailsEnabled}
                                  baseCurrency={trip.baseCurrency}
                                  balances={balances}
                                  groups={groups}
                                  activeTripExpenses={activeTripExpenses}
                                  members={members}
                                  onMemberClick={onMemberClick}
                                  isShareCardEnabled={isShareCardEnabled}
                                  horizonUi
                                  visualPolish
                                />
                              );
                            })}
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                    );
                  })(),
                  document.body,
                )
              : null}
          </>
        ) : transfers.length === 0 ? (
          <QuietStatus sentence="Everyone is settled. Nothing left to pay." />
        ) : isHorizonUi ? (
          <div className="horizon-settle-list" data-testid="horizon-settle-list" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {orderedTransfers.map((t) => {
              const rowKey = `${t.from}|${t.to}`;
              const isGroupInvolved = t.from.startsWith('group:') || t.to.startsWith('group:');
              return (
                <TransferRow
                  key={rowKey}
                  transfer={t}
                  rowKey={rowKey}
                  tripId={trip.id}
                  tripName={trip.name}
                  note={isGroupInvolved ? 'group settlement — combined balance' : undefined}
                  currencySymbol={currencySymbol}
                  myMemberId={myMemberId}
                  canSettle={canSettleTransfer(t)}
                  customValue={customAmounts[rowKey] || ''}
                  customOpen={!!customOpenKeys[rowKey]}
                  onToggleCustom={() => toggleCustomOpen(rowKey)}
                  onCustomChange={(v) => setCustom(rowKey, v)}
                  onSettle={recordSettle}
                  onOpenUpi={(tr) => setUpiTargetTransfer(tr)}
                  isUpiEnabled={isUpiEnabled}
                  isGlobalRailsEnabled={isGlobalRailsEnabled}
                  baseCurrency={trip.baseCurrency}
                  balances={balances}
                  groups={groups}
                  activeTripExpenses={activeTripExpenses}
                  members={members}
                  onMemberClick={onMemberClick}
                  isShareCardEnabled={isShareCardEnabled}
                  horizonUi
                />
              );
            })}
          </div>
        ) : (
          (() => {
            const myTransfers = transfers.filter(
              (t) => (!t.from.startsWith('group:') && t.fromMemberId === myMemberId) || (!t.to.startsWith('group:') && t.toMemberId === myMemberId)
            );
            const otherTransfers = transfers.filter(
              (t) => !myTransfers.includes(t)
            );

            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
                {myTransfers.length > 0 && (
                  <>
                    {otherTransfers.length > 0 && (
                      <div style={{ fontSize: 'var(--text-sm)', fontWeight: 600, color: 'var(--text-secondary)', padding: '0 var(--space-1)', marginBottom: 'var(--space-1)' }}>
                        Your Settlements
                      </div>
                    )}
                    {myTransfers.map((t) => {
                      const rowKey = `${t.from}|${t.to}`;
                      const isGroupInvolved = t.from.startsWith('group:') || t.to.startsWith('group:');
                      return (
                        <TransferRow
                          key={rowKey}
                          transfer={t}
                          rowKey={rowKey}
                          tripId={trip.id}
                          tripName={trip.name}
                          note={isGroupInvolved ? 'group settlement — combined balance' : undefined}
                          currencySymbol={currencySymbol}
                          myMemberId={myMemberId}
                          canSettle={canSettleTransfer(t)}
                          customValue={customAmounts[rowKey] || ''}
                          customOpen={!!customOpenKeys[rowKey]}
                          onToggleCustom={() => toggleCustomOpen(rowKey)}
                          onCustomChange={(v) => setCustom(rowKey, v)}
                          onSettle={recordSettle}
                          onOpenUpi={(t) => setUpiTargetTransfer(t)}
                          isUpiEnabled={isUpiEnabled}
                          isGlobalRailsEnabled={isGlobalRailsEnabled}
                          baseCurrency={trip.baseCurrency}
                          balances={balances}
                          groups={groups}
                          activeTripExpenses={activeTripExpenses}
                          members={members}
                          onMemberClick={onMemberClick}
                          isShareCardEnabled={isShareCardEnabled}
                        />
                      );
                    })}
                  </>
                )}

                {otherTransfers.length > 0 && (
                  <>
                    {myTransfers.length > 0 && (
                      <div style={{ fontSize: 'var(--text-sm)', fontWeight: 600, color: 'var(--text-secondary)', padding: '0 var(--space-1)', marginTop: 'var(--space-3)', marginBottom: 'var(--space-1)' }}>
                        Other Group Settlements
                      </div>
                    )}
                    {otherTransfers.map((t) => {
                      const rowKey = `${t.from}|${t.to}`;
                      const isGroupInvolved = t.from.startsWith('group:') || t.to.startsWith('group:');
                      return (
                        <TransferRow
                          key={rowKey}
                          transfer={t}
                          rowKey={rowKey}
                          tripId={trip.id}
                          tripName={trip.name}
                          note={isGroupInvolved ? 'group settlement — combined balance' : undefined}
                          currencySymbol={currencySymbol}
                          myMemberId={myMemberId}
                          canSettle={canSettleTransfer(t)}
                          customValue={customAmounts[rowKey] || ''}
                          customOpen={!!customOpenKeys[rowKey]}
                          onToggleCustom={() => toggleCustomOpen(rowKey)}
                          onCustomChange={(v) => setCustom(rowKey, v)}
                          onSettle={recordSettle}
                          onOpenUpi={(t) => setUpiTargetTransfer(t)}
                          isUpiEnabled={isUpiEnabled}
                          isGlobalRailsEnabled={isGlobalRailsEnabled}
                          baseCurrency={trip.baseCurrency}
                          balances={balances}
                          groups={groups}
                          activeTripExpenses={activeTripExpenses}
                          members={members}
                          onMemberClick={onMemberClick}
                          isShareCardEnabled={isShareCardEnabled}
                        />
                      );
                    })}
                  </>
                )}
              </div>
            );
          })()
        )}
      </section>

      {/* 1-Tap UPI Payment Deep Link & QR Code Modal */}
      {upiTargetTransfer && (
        <UpiPaymentModal
          fromMember={members[upiTargetTransfer.fromMemberId]}
          toMember={members[upiTargetTransfer.toMemberId]}
          amount={parseFloat(customAmounts[`${upiTargetTransfer.from}|${upiTargetTransfer.to}`]) || upiTargetTransfer.amount}
          currency={trip.baseCurrency}
          tripName={trip.name}
          onClose={() => setUpiTargetTransfer(null)}
          onConfirmSettled={() => {
            const amt = parseFloat(customAmounts[`${upiTargetTransfer.from}|${upiTargetTransfer.to}`]) || upiTargetTransfer.amount;
            const parties = settlementPartiesForRecorder(upiTargetTransfer, myMemberId, groups);
            recordSettle(
              parties.fromMemberId,
              parties.toMemberId,
              amt,
              upiTargetTransfer.fromLabel,
              upiTargetTransfer.toLabel,
              upiTargetTransfer.amount
            );
            setUpiTargetTransfer(null);
          }}
        />
      )}

      {whyOpen
        ? createPortal(
            <div
              className="horizon-settle-sheet-backdrop"
              role="dialog"
              aria-modal="true"
              aria-label="Why this number"
              data-testid="horizon-why-sheet"
              onClick={() => setWhyOpen(false)}
            >
              <div className="horizon-settle-sheet polish-app-sheet" onClick={(e) => e.stopPropagation()}>
                <div className="polish-app-sheet-handle" aria-hidden="true">
                  <span className="polish-app-sheet-handle-bar" />
                </div>
                <div className="polish-app-sheet-header">
                  <h3 className="polish-app-sheet-title">Why this number</h3>
                  <button
                    type="button"
                    className="horizon-budget-pace-icon-btn"
                    aria-label="Close"
                    onClick={() => setWhyOpen(false)}
                  >
                    <IconClose size={18} />
                  </button>
                </div>
                <div className="horizon-settle-sheet-body calm-why-list">
                  {whyContributions.length === 0 ? (
                    <p className="calm-why-empty">No expenses in your balance yet.</p>
                  ) : (
                    whyContributions.map((c) => (
                      <div key={c.expenseId} className="calm-why-row">
                        <div className="calm-why-copy">
                          <span className="calm-why-title">{c.title}</span>
                          <span className="calm-why-date">{c.date}</span>
                        </div>
                        <span className="calm-why-amt amount-mono">
                          {c.net >= 0 ? '+' : '−'}
                          {formatAmount(Math.abs(c.net), currencySymbol)}
                        </span>
                      </div>
                    ))
                  )}
                  <p className="calm-why-more">See Spend for more.</p>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
