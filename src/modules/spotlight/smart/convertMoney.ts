import { Coins } from 'lucide-react';
import { formatNumber } from './calculate';
import { exchange, readMoney, roundMoney } from './money';
import { getRates } from './rates';
import type { Suggestion } from './suggest';

const note = (title: string, detail: string): Suggestion => ({
  id: 'money',
  icon: Coins,
  title,
  detail,
  action: { type: 'none' },
});

export interface Pending {
  /** Shown until the answer is there. */
  waiting: Suggestion;
  answer: Promise<Suggestion>;
}

/** `null` if the text is not about money. */
export function convertMoney(text: string): Pending | null {
  const question = readMoney(text);
  if (!question) return null;
  const answer = getRates().then(
    (rates): Suggestion => {
      const result = exchange(question, rates);
      if (!result) return note('No exchange rate', `${question.from} to ${question.to}`);
      const value = roundMoney(result.value);
      const day = new Date(rates.updated).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
      });
      return {
        ...note(
          `= ${formatNumber(value)} ${result.to}`,
          `${formatNumber(result.amount)} ${result.from} · Rate of ${day} · Enter copies`,
        ),
        action: { type: 'copy', text: String(value) },
      };
    },
    () => note('No exchange rates', 'Check the internet connection'),
  );
  return { waiting: note('Looking up the rate…', `${question.from} to ${question.to}`), answer };
}
