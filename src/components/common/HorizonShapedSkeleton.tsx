type Shape = 'people' | 'balances' | 'spend';

type Props = {
  shape?: Shape;
  count?: number;
};

/** Flutter-shaped loading placeholders for Horizon People / Balances / Spend. */
export function HorizonShapedSkeleton({ shape = 'people', count = 4 }: Props) {
  if (shape === 'balances') {
    return (
      <div className="horizon-shaped-skeleton" data-testid="horizon-skeleton-balances" aria-hidden="true">
        <div className="horizon-shaped-hero shimmer-block" />
        <div className="horizon-shaped-row">
          <div className="horizon-shaped-avatar shimmer-block" />
          <div className="horizon-shaped-lines">
            <div className="shimmer-block horizon-shaped-line wide" />
            <div className="shimmer-block horizon-shaped-line narrow" />
          </div>
        </div>
        <div className="horizon-shaped-row">
          <div className="horizon-shaped-avatar shimmer-block" />
          <div className="horizon-shaped-lines">
            <div className="shimmer-block horizon-shaped-line wide" />
            <div className="shimmer-block horizon-shaped-line narrow" />
          </div>
        </div>
      </div>
    );
  }

  if (shape === 'spend') {
    return (
      <div className="horizon-shaped-skeleton" data-testid="horizon-skeleton-spend" aria-hidden="true">
        <div className="horizon-shaped-chips">
          <div className="shimmer-block horizon-shaped-chip" />
          <div className="shimmer-block horizon-shaped-chip" />
          <div className="shimmer-block horizon-shaped-chip" />
        </div>
        {Array.from({ length: count }).map((_, i) => (
          <div key={i} className="horizon-shaped-row">
            <div className="horizon-shaped-avatar shimmer-block" />
            <div className="horizon-shaped-lines">
              <div className="shimmer-block horizon-shaped-line wide" />
              <div className="shimmer-block horizon-shaped-line narrow" />
            </div>
            <div className="shimmer-block horizon-shaped-amount" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="horizon-shaped-skeleton" data-testid="horizon-skeleton-people" aria-hidden="true">
      <div className="horizon-shaped-segment shimmer-block" />
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="horizon-shaped-row">
          <div className="horizon-shaped-avatar shimmer-block" />
          <div className="horizon-shaped-lines">
            <div className="shimmer-block horizon-shaped-line wide" />
            <div className="shimmer-block horizon-shaped-line narrow" />
          </div>
          <div className="shimmer-block horizon-shaped-amount" />
        </div>
      ))}
    </div>
  );
}
