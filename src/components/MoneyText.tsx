import { formatAmount } from '../utils/currency';
import { splitMoneyDisplay } from '../utils/moneyText';

type Props = {
  amount: number;
  currencySymbol: string;
  className?: string;
  /** When false, render a plain string (no dimmed fraction). Default true. */
  dimDecimals?: boolean;
};

/**
 * Flutter-matching money display: whole part full weight, decimals muted
 * under visual polish (CSS `.money-text-frac`).
 */
export function MoneyText({ amount, currencySymbol, className, dimDecimals = true }: Props) {
  const formatted = formatAmount(amount, currencySymbol);
  if (!dimDecimals) {
    return <span className={className}>{formatted}</span>;
  }
  const { whole, fraction } = splitMoneyDisplay(formatted);
  return (
    <span className={className ? `money-text ${className}` : 'money-text'}>
      <span className="money-text-whole">{whole}</span>
      {fraction ? <span className="money-text-frac">{fraction}</span> : null}
    </span>
  );
}
