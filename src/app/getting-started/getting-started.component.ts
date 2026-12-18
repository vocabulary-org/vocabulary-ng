import { Component, inject, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { TranslocoModule } from '@jsverse/transloco';
import { UserLanguagesService } from '../shared/service/user/user-languages.service';
import { WordService } from '../shared/service/word/word.service';

/** Set by the flashcard page when a session is completed (the API doesn't expose this). */
export const FIRST_SESSION_DONE_KEY = 'vocab.firstSessionDone';
const DISMISSED_KEY = 'vocab.gettingStartedDismissed';

interface Step {
  key: 'languages' | 'firstWord' | 'firstSession';
  done: boolean;
  link: string;
}

/** First-run checklist for new users: languages → first sentence → first flashcards. */
@Component({
  selector: 'app-getting-started',
  standalone: true,
  imports: [RouterLink, TranslocoModule],
  templateUrl: './getting-started.component.html',
})
export class GettingStartedComponent implements OnInit {
  private readonly userLanguagesService = inject(UserLanguagesService);
  private readonly wordService = inject(WordService);

  steps: Step[] = [];
  visible = false;

  get doneCount(): number {
    return this.steps.filter(s => s.done).length;
  }

  /** The first step not done yet: the one we highlight. */
  get nextStep(): Step | undefined {
    return this.steps.find(s => !s.done);
  }

  ngOnInit(): void {
    if (localStorage.getItem(DISMISSED_KEY) === '1') return;

    forkJoin({
      hasLanguages: this.userLanguagesService.get().pipe(
        map(u => !!u.language?.uuid && !!u.languageTo?.uuid),
        catchError(() => of(false)),
      ),
      hasWords: this.wordService.listWords(0, 1).pipe(
        map(p => p.page.totalElements > 0),
        catchError(() => of(false)),
      ),
    }).subscribe(({ hasLanguages, hasWords }) => {
      this.steps = [
        { key: 'languages', done: hasLanguages, link: '/settings/languages' },
        { key: 'firstWord', done: hasWords, link: '/word/new-word' },
        { key: 'firstSession', done: localStorage.getItem(FIRST_SESSION_DONE_KEY) === '1', link: '/flashcard' },
      ];
      this.visible = this.doneCount < this.steps.length;
    });
  }

  dismiss(): void {
    localStorage.setItem(DISMISSED_KEY, '1');
    this.visible = false;
  }
}
