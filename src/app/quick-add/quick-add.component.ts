import { Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TranslocoModule } from '@jsverse/transloco';

/** Floating "+ Add word" shortcut to the add-word page, available from every page. */
@Component({
  selector: 'app-quick-add',
  standalone: true,
  imports: [RouterLink, TranslocoModule],
  templateUrl: './quick-add.component.html',
})
export class QuickAddComponent {
  private readonly router = inject(Router);

  /** Not needed while adding or editing, and would cover the buttons during flashcard practice. */
  get hidden(): boolean {
    const url = this.router.url;
    return url.startsWith('/word/new-word') || url.startsWith('/word/edit') || url.startsWith('/flashcard');
  }
}
