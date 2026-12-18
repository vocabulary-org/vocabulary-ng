import { Component, inject, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { FlashcardService } from '../shared/service/flashcard/flashcard.service';
import { UserLanguagesService } from '../shared/service/user/user-languages.service';
import { WordService } from '../shared/service/word/word.service';
import { LanguagesStore } from '../shared/store/language.store';
import { WordView, WordReviewResultType } from '../shared/model/flashcard.model';
import { ResultTier, resultTierFor } from '../shared/model/flashcard-result';
import { Language } from '../shared/model/language';
import { LANGUAGE_FLAGS } from '../shared/model/flag';
import { FIRST_SESSION_DONE_KEY } from '../getting-started/getting-started.component';
import { TooltipDirective } from '../shared/directive/tooltip.directive';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';

/** Time the revealed card stays on screen before moving to the next one. */
const AUTO_NEXT_MS = 6000;
const TIMER_STEP_MS = 100;

type SessionState = 'loading' | 'no-languages' | 'no-words' | 'error' | 'sentence' | 'translation' | 'complete';

interface ReviewEntry {
  word: WordView;
  result: WordReviewResultType;
}

@Component({
  selector: 'app-flashcard',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule, TooltipDirective, TranslocoModule],
  templateUrl: './flashcard.component.html',
})
export class FlashcardComponent implements OnInit, OnDestroy {
  private readonly flashcardService = inject(FlashcardService);
  private readonly userLanguagesService = inject(UserLanguagesService);
  private readonly wordService = inject(WordService);
  private readonly transloco = inject(TranslocoService);
  private readonly languagesStore = inject(LanguagesStore);

  readonly flags = LANGUAGE_FLAGS;

  state: SessionState = 'loading';
  words: WordView[] = [];
  currentIndex = 0;
  reviewed: ReviewEntry[] = [];
  error?: string;
  lastResult?: WordReviewResultType;
  isPaused = false;
  showDetails = false;
  remainingMs = AUTO_NEXT_MS;
  private timerInterval: ReturnType<typeof setInterval> | null = null;

  languages: Language[] = [];
  filterMyLanguages = false;
  selectedLanguageUuid = '';
  selectedLanguageToUuid = '';

  private defaultLanguageUuid = '';
  private defaultLanguageToUuid = '';
  private languageUuid?: string;
  private languageToUuid?: string;

  get currentWord(): WordView {
    return this.words[this.currentIndex];
  }

  get fromLanguage(): Language | undefined {
    return this.languages.find(l => l.uuid === this.languageUuid);
  }

  get toLanguage(): Language | undefined {
    return this.languages.find(l => l.uuid === this.languageToUuid);
  }

  get rightCount(): number {
    return this.reviewed.filter(r => r.result === 'RIGHT').length;
  }

  get wrongCount(): number {
    return this.reviewed.filter(r => r.result === 'WRONG').length;
  }

  get resultTier(): ResultTier {
    return resultTierFor(this.rightCount, this.words.length);
  }

  get skipCount(): number {
    return this.reviewed.filter(r => r.result === 'SKIP').length;
  }

  ngOnInit(): void {
    forkJoin({
      langs: this.languagesStore.getAll$(),
      userLang: this.userLanguagesService.get(),
    }).subscribe({
      next: ({ langs, userLang }) => {
        this.languages = langs;
        this.defaultLanguageUuid = userLang.language?.uuid ?? '';
        this.defaultLanguageToUuid = userLang.languageTo?.uuid ?? '';
        this.selectedLanguageUuid = this.defaultLanguageUuid;
        this.selectedLanguageToUuid = this.defaultLanguageToUuid;
        this.filterMyLanguages = !!(this.defaultLanguageUuid && this.defaultLanguageToUuid);

        if (!this.selectedLanguageUuid || !this.selectedLanguageToUuid) {
          this.state = 'no-languages';
          return;
        }
        this.languageUuid = this.selectedLanguageUuid;
        this.languageToUuid = this.selectedLanguageToUuid;
        this.loadWords();
      },
      error: () => {
        this.error = this.transloco.translate('flashcard.loadSettingsError');
        this.state = 'error';
      },
    });
  }

  onLanguageFilterChange(): void {
    if (!this.filterMyLanguages) return;
    if (!this.defaultLanguageUuid || !this.defaultLanguageToUuid) {
      this.filterMyLanguages = false;
      return;
    }
    this.selectedLanguageUuid = this.defaultLanguageUuid;
    this.selectedLanguageToUuid = this.defaultLanguageToUuid;
    this.languageUuid = this.defaultLanguageUuid;
    this.languageToUuid = this.defaultLanguageToUuid;
    this.loadWords();
  }

  onLanguageChange(): void {
    if (!this.selectedLanguageUuid || !this.selectedLanguageToUuid) return;
    if (this.selectedLanguageUuid === this.selectedLanguageToUuid) return;
    this.filterMyLanguages = false;
    this.languageUuid = this.selectedLanguageUuid;
    this.languageToUuid = this.selectedLanguageToUuid;
    this.loadWords();
  }

  private loadWords(): void {
    this.state = 'loading';
    this.lastResult = undefined;
    this.resetTimer();
    this.showDetails = false;
    this.flashcardService.getWordsForReview(this.languageUuid!, this.languageToUuid!, 10).subscribe({
      next: (words) => {
        if (words.length === 0) {
          this.state = 'no-words';
          return;
        }
        this.words = words;
        this.currentIndex = 0;
        this.reviewed = [];
        this.state = 'sentence';
        this.loadDetails(words);
      },
      error: () => {
        this.error = this.transloco.translate('flashcard.loadWordsError');
        this.state = 'no-words';
      },
    });
  }

  /**
   * The review endpoint doesn't return description or tags, so fetch each word's details in the
   * background and fill them in; a failed request just leaves that card without them.
   */
  private loadDetails(words: WordView[]): void {
    for (const word of words) {
      this.wordService.getById(word.uuid).subscribe({
        next: (full) => {
          word.description = full.description;
          word.tags = full.tags;
        },
        error: () => {},
      });
    }
  }

  get hasDetails(): boolean {
    return !!this.currentWord?.description?.trim() || !!this.currentWord?.tags?.length;
  }

  toggleDetails(): void {
    this.showDetails = !this.showDetails;
    if (this.showDetails) this.pause();
  }

  answer(result: WordReviewResultType): void {
    if (this.state !== 'sentence') return;
    const word = this.currentWord;
    this.error = undefined;
    this.lastResult = result;
    this.state = 'translation';
    this.resetTimer();
    this.startTimer();

    this.flashcardService.review(word.uuid, result).subscribe({
      next: () => this.reviewed.push({ word, result }),
      error: () => {
        this.error = this.transloco.translate('flashcard.saveReviewError');
      },
    });
  }

  next(): void {
    if (this.state !== 'translation') return;
    this.resetTimer();
    this.showDetails = false;
    this.error = undefined;
    this.lastResult = undefined;

    if (this.currentIndex + 1 >= this.words.length) {
      this.state = 'complete';
      localStorage.setItem(FIRST_SESSION_DONE_KEY, '1');
    } else {
      this.currentIndex++;
      this.state = 'sentence';
    }
  }

  restart(): void {
    this.loadWords();
  }

  retry(): void {
    this.error = undefined;
    this.ngOnInit();
  }

  ngOnDestroy(): void {
    this.stopTimer();
  }

  togglePause(): void {
    if (this.isPaused) {
      this.isPaused = false;
      this.startTimer();
    } else {
      this.pause();
    }
  }

  pause(): void {
    this.stopTimer();
    this.isPaused = true;
  }

  get secondsLeft(): number {
    return Math.ceil(this.remainingMs / 1000);
  }

  private startTimer(): void {
    this.stopTimer();
    this.timerInterval = setInterval(() => {
      this.remainingMs = Math.max(0, this.remainingMs - TIMER_STEP_MS);
      if (this.remainingMs === 0) {
        this.next();
      }
    }, TIMER_STEP_MS);
  }

  private stopTimer(): void {
    if (this.timerInterval !== null) {
      clearInterval(this.timerInterval);
      this.timerInterval = null;
    }
  }

  private resetTimer(): void {
    this.stopTimer();
    this.isPaused = false;
    this.remainingMs = AUTO_NEXT_MS;
  }
}
