import { TagSuggestion } from './word.model';

export interface WordView {
  uuid: string;
  sentence: string;
  translation: string;
  /** Not sent by the review endpoint; filled in from the word details. */
  description?: string | null;
  tags?: TagSuggestion[];
}

export interface WordLearning {
  uuid: string;
  wordView: WordView;
  rightCount: number;
  wrongCount: number;
  skipCount: number;
  reviewResult: WordReviewResultType | null;
}

export type WordReviewResultType = 'RIGHT' | 'WRONG' | 'SKIP';

export interface WordReviewResult {
  wordUuid: string;
  wordReviewResultType: WordReviewResultType;
}
