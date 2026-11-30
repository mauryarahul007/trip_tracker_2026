import React, { useState } from 'react';
import type { Expense, Trip } from '../types';
import { calculateBudgetPacing } from '../utils/budgetPacing';
import { getCurrencySymbol } from '../utils/currency';
import { triggerHaptic } from '../utils/haptics';
import { IconWallet, IconEdit, IconPlus, IconAlertCircle } from './Icons';
import { TripBudgetModal } from './TripBudgetModal';

interface BudgetPacingCardProps {
  trip: Trip;
  expenses: Expense[];
  className?: string;
  compact?: boolean;
}

export const BudgetPacingCard: React.FC<BudgetPacingCardProps> = ({
  trip,
  expenses,
  className = '',
  compact = false,
}) => {
  const currencySymbol = getCurrencySymbol(trip.baseCurrency || 'INR');
  const money = (n: number) => `${currencySymbol} ${Math.round(n).toLocaleString()}`;

  const pacing = calculateBudgetPacing(trip, expenses, { currencySymbol });

  const [isEditing, setIsEditing] = useState(false);

  const handleOpenEdit = () => {
    triggerHaptic('light');
    setIsEditing(true);
  };

  const statusColor =
    pacing.status === 'over_budget'
      ? 'var(--calm-danger, #B23A24)'
      : pacing.status === 'warning'
      ? 'var(--calm-budget-warn, #E8890C)'
      : 'var(--calm-success, #11733F)';

  const statusBg =
    pacing.status === 'over_budget'
      ? 'rgba(178, 58, 36, 0.12)'
      : pacing.status === 'warning'
      ? 'rgba(232, 137, 12, 0.14)'
      : 'rgba(17, 115, 63, 0.12)';

  const statusLabel =
    pacing.status === 'over_budget'
      ? 'Over Budget'
      : pacing.status === 'warning'
      ? 'Pacing Alert'
      : pacing.status === 'on_track'
      ? 'On Track'
      : 'No Budget';

  return (
    <div
      className={`budget-pacing-card ${className}`}
      style={{
        background: 'var(--bg-secondary, #FFFFFF)',
        border: '1px solid var(--border-color, #E3E3DA)',
        borderRadius: 'var(--border-radius-lg, 18px)',
        padding: compact ? '14px 16px' : '18px 20px',
        boxShadow: 'var(--shadow-sm, 0 1px 3px rgba(0,0,0,0.05))',
        position: 'relative',
        overflow: 'hidden',
        margin: '10px 0 16px',
      }}
    >
      {/* Top Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: pacing.hasBudget ? '12px' : '6px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div
            style={{
              width: 32,
              height: 32,
              borderRadius: '50%',
              background: 'var(--bg-primary, #F4F3EE)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--primary-accent, #0E6B5E)',
            }}
          >
            <IconWallet size={17} />
          </div>
          <div>
            <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-primary)' }}>
              Daily Budget Pacing
            </div>
            {pacing.hasBudget && (
              <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '1px' }}>
                Day {pacing.elapsedDays} of {pacing.totalTripDays} • {pacing.remainingDays} days left
              </div>
            )}
          </div>
        </div>

        {pacing.hasBudget ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span
              style={{
                fontSize: '11px',
                fontWeight: 600,
                color: statusColor,
                background: statusBg,
                padding: '3px 8px',
                borderRadius: 'var(--border-radius-pill, 9999px)',
                letterSpacing: '0.02em',
              }}
            >
              {statusLabel}
            </span>
            <button
              type="button"
              onClick={handleOpenEdit}
              aria-label="Edit trip budget"
              style={{
                background: 'transparent',
                border: 'none',
                color: 'var(--text-secondary)',
                cursor: 'pointer',
                padding: '4px',
                display: 'flex',
                alignItems: 'center',
                borderRadius: '6px',
              }}
            >
              <IconEdit size={16} />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleOpenEdit}
            style={{
              fontSize: '12px',
              fontWeight: 600,
              color: 'var(--primary-accent, #0E6B5E)',
              background: 'rgba(14, 107, 94, 0.08)',
              border: 'none',
              borderRadius: 'var(--border-radius-pill, 9999px)',
              padding: '5px 12px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
            }}
          >
            <IconPlus size={14} />
            Set Budget
          </button>
        )}
      </div>

      {/* Main Body */}
      {pacing.hasBudget ? (
        <>
          {/* Progress Bar & Today Burn Dial */}
          <div style={{ margin: '10px 0 12px' }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'baseline',
                marginBottom: '6px',
              }}
            >
              <div>
                <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Today's spend: </span>
                <strong style={{ fontSize: '15px', color: 'var(--text-primary)', fontWeight: 700 }}>
                  {money(pacing.todaySpent)}
                </strong>
              </div>
              <div>
                <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Daily target: </span>
                <strong style={{ fontSize: '13px', color: 'var(--primary-accent)', fontWeight: 600 }}>
                  {money(pacing.adjustedDailyAllowance)}
                </strong>
              </div>
            </div>

            {/* Linear pacing track */}
            <div
              style={{
                height: 8,
                background: 'var(--border-color, #E3E3DA)',
                borderRadius: 4,
                overflow: 'hidden',
                position: 'relative',
              }}
            >
              <div
                style={{
                  height: '100%',
                  width: `${Math.min(100, Math.max(0, pacing.budgetUsedPercent))}%`,
                  background: statusColor,
                  borderRadius: 4,
                  transition: 'width 0.4s var(--ease-spring)',
                }}
              />
            </div>
          </div>

          {/* Metrics Grid */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
              gap: '8px',
              padding: '10px 12px',
              background: 'var(--bg-primary, #F4F3EE)',
              borderRadius: 'var(--border-radius-md, 12px)',
              marginTop: '8px',
              textAlign: 'center',
            }}
          >
            <div>
              <div style={{ fontSize: '10px', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                Total Spent
              </div>
              <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)', marginTop: '2px' }}>
                {money(pacing.totalSpent)}
              </div>
              <div style={{ fontSize: '10px', color: 'var(--text-secondary)' }}>
                {pacing.budgetUsedPercent}% used
              </div>
            </div>

            <div>
              <div style={{ fontSize: '10px', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                Remaining
              </div>
              <div style={{ fontSize: '13px', fontWeight: 700, color: statusColor, marginTop: '2px' }}>
                {money(pacing.remainingBudget)}
              </div>
              <div style={{ fontSize: '10px', color: 'var(--text-secondary)' }}>
                of {money(pacing.totalBudget)}
              </div>
            </div>

            <div>
              <div style={{ fontSize: '10px', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                Burn Rate
              </div>
              <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)', marginTop: '2px' }}>
                {pacing.isOngoing && pacing.todayBurnRatio > 0 ? `${pacing.todayBurnRatio.toFixed(1)}x` : `${money(pacing.plannedDailyBudget)}/d`}
              </div>
              <div style={{ fontSize: '10px', color: 'var(--text-secondary)' }}>
                {pacing.isOngoing ? 'today pace' : 'planned'}
              </div>
            </div>
          </div>

          {/* Advice / Status Banner */}
          <div
            style={{
              marginTop: '10px',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '11px',
              color: pacing.status === 'on_track' ? 'var(--text-secondary)' : statusColor,
              fontWeight: 500,
            }}
          >
            {pacing.status !== 'on_track' && <IconAlertCircle size={14} />}
            <span>{pacing.statusMessage}</span>
          </div>
        </>
      ) : (
        <div style={{ padding: '6px 0 2px' }}>
          <p style={{ margin: 0, fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
            Set a planned spending budget for this trip to calculate your daily allowance and burn rate forecasts.
          </p>
        </div>
      )}

      <TripBudgetModal trip={trip} open={isEditing} onClose={() => setIsEditing(false)} />
    </div>
  );
};
