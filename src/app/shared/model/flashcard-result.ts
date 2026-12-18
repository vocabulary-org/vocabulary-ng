export type ResultTierKey = 'perfect' | 'great' | 'good' | 'fair' | 'poor';

/** A score tier; its title and message are translated as flashcardResult.<key>.title / .message. */
export interface ResultTier {
  key: ResultTierKey;
  /** Minimum share of RIGHT answers (0..1) to reach this tier. */
  min: number;
  emoji: string;
}

/** Ordered from best to worst; the first tier whose `min` is reached wins. */
export const RESULT_TIERS: ResultTier[] = [
  { key: 'perfect', min: 1, emoji: '🏆' },
  { key: 'great', min: 0.8, emoji: '🌟' },
  { key: 'good', min: 0.6, emoji: '👍' },
  { key: 'fair', min: 0.4, emoji: '💪' },
  { key: 'poor', min: 0, emoji: '📚' },
];

export function resultTierFor(right: number, total: number): ResultTier {
  const ratio = total > 0 ? right / total : 0;
  return RESULT_TIERS.find(t => ratio >= t.min) ?? RESULT_TIERS[RESULT_TIERS.length - 1];
}
