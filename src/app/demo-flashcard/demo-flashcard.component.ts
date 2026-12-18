import { Component, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { WordView, WordReviewResultType } from '../shared/model/flashcard.model';
import { ResultTier, resultTierFor } from '../shared/model/flashcard-result';
import { DEMO_LANGUAGES, DemoLangCode, DemoLanguage, getDemoWords } from '../shared/data/demo-words';
import { TranslocoModule } from '@jsverse/transloco';

/** Time the revealed card stays on screen before moving to the next one. */
const AUTO_NEXT_MS = 6000;
const TIMER_STEP_MS = 100;

type SessionState = 'pick-language' | 'sentence' | 'translation' | 'complete';

interface ReviewEntry {
  word: WordView;
  result: WordReviewResultType;
}

@Component({
  selector: 'app-demo-flashcard',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule, TranslocoModule],
  templateUrl: './demo-flashcard.component.html',
})
export class DemoFlashcardComponent implements OnDestroy {
  readonly languages: DemoLanguage[] = DEMO_LANGUAGES;

  state: SessionState = 'pick-language';
  fromLang: DemoLangCode = 'en';
  toLang: DemoLangCode = 'es';

  words: WordView[] = [];
  currentIndex = 0;
  reviewed: ReviewEntry[] = [];
  lastResult?: WordReviewResultType;
  isPaused = false;
  remainingMs = AUTO_NEXT_MS;
  private timerInterval: ReturnType<typeof setInterval> | null = null;

  get currentWord(): WordView {
    return this.words[this.currentIndex];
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

  get fromLanguage(): DemoLanguage {
    return this.languages.find(l => l.code === this.fromLang)!;
  }

  get toLanguage(): DemoLanguage {
    return this.languages.find(l => l.code === this.toLang)!;
  }

  get canStart(): boolean {
    return this.fromLang !== this.toLang;
  }

  onFromChange(): void {
    if (this.fromLang === this.toLang) {
      const other = this.languages.find(l => l.code !== this.fromLang);
      if (other) this.toLang = other.code;
    }
  }

  onToChange(): void {
    if (this.fromLang === this.toLang) {
      const other = this.languages.find(l => l.code !== this.toLang);
      if (other) this.fromLang = other.code;
    }
  }

  start(): void {
    this.words = getDemoWords(this.fromLang, this.toLang);
    this.currentIndex = 0;
    this.reviewed = [];
    this.lastResult = undefined;
    this.resetTimer();
    this.state = 'sentence';
  }

  answer(result: WordReviewResultType): void {
    if (this.state !== 'sentence') return;
    this.reviewed.push({ word: this.currentWord, result });
    this.lastResult = result;
    this.state = 'translation';
    this.resetTimer();
    this.startTimer();
  }

  next(): void {
    if (this.state !== 'translation') return;
    this.resetTimer();
    this.lastResult = undefined;

    if (this.currentIndex + 1 >= this.words.length) {
      this.state = 'complete';
    } else {
      this.currentIndex++;
      this.state = 'sentence';
    }
  }

  restart(): void {
    this.start();
  }

  changeLang(): void {
    this.resetTimer();
    this.state = 'pick-language';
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
