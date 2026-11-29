
import { Component, inject, input, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { environment } from '../../../environments/environment';


/**
 * Reference: Week 11 Lecture: GenAI Integration for Angular Apps
 */
@Component({
  imports: [FormsModule],
  selector: 'app-session-recap',
  styleUrl: './session-recap.css',
  templateUrl: './session-recap.html',
})
export class SessionRecapComponent {
  private http = inject(HttpClient);

  // The booking ID is supplied by the parent component.
  bookingId = input.required<string>();

  notes = signal('');
  recap = signal<string | null>(null);
  loading = signal(false);
  error = signal<string | null>(null);

  generateRecap() {
    const notes = this.notes().trim();

    if (!notes) {
      this.error.set('Please enter your session notes first.');
      return;
    }

    this.loading.set(true);
    this.error.set(null);
    this.recap.set(null);

    this.http
      .post<{ recap: string }>(
        `${environment.apiBaseUrl}/bookings/${this.bookingId()}/recap`,
        { notes }
      )
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (response) => {
          this.recap.set(response.recap);
        },
        error: (err) => {
          this.error.set(
            err.error?.error ?? 'Could not generate the recap. Please try again.'
          );
        },
      });
  }
}
