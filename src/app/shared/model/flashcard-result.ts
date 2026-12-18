export type ResultTierKey = 'perfect' | 'great' | 'good' | 'fair' | 'poor';

export interface ResultTier {
  key: ResultTierKey;
  /** Minimum share of RIGHT answers (0..1) to reach this tier. */
  min: number;
  emoji: string;
  title: string;
  message: string;
}

/** Ordered from best to worst; the first tier whose `min` is reached wins. */
export const RESULT_TIERS: ResultTier[] = [
  { key: 'perfect', min: 1, emoji: '🏆', title: 'You rock!', message: 'A perfect round: every single one right.' },
  { key: 'great', min: 0.8, emoji: '🌟', title: 'Excellent!', message: 'Almost perfect. Just a couple to polish.' },
  { key: 'good', min: 0.6, emoji: '👍', title: 'Good job', message: 'Solid progress. Keep the momentum going.' },
  { key: 'fair', min: 0.4, emoji: '💪', title: 'Getting there', message: 'Half way there. Another round will help it stick.' },
  { key: 'poor', min: 0, emoji: '📚', title: 'Keep practicing', message: 'Tough round, but every review counts. Try again!' },
];

export function resultTierFor(right: number, total: number): ResultTier {
  const ratio = total > 0 ? right / total : 0;
  return RESULT_TIERS.find(t => ratio >= t.min) ?? RESULT_TIERS[RESULT_TIERS.length - 1];
}
