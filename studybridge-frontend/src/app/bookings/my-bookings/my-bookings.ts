import { Component, effect, inject, signal } from '@angular/core';
import { BookingService } from '../booking.service';
import { DashboardService } from '../../dashboard/dashboard.service';
import { DatePipe, TitleCasePipe } from '@angular/common';
import { OfflineStatusService } from '../../shared/offline-status.service';

@Component({
  imports: [TitleCasePipe, DatePipe],
  selector: 'app-my-bookings',
  styleUrl: './my-bookings.css',
  templateUrl: './my-bookings.html',
})
export class MyBookingsComponent {
  private bookingService = inject(BookingService);
  private dashboardService = inject(DashboardService);
  private offlineStatus = inject(OfflineStatusService);
  private wasOffline = false;

  constructor() {
    // Load bookings when the page first opens.
    this.dashboardService.loadMyBookings();

    // Reload only when the connection changes from offline to online.
    effect(() => {
      const online = this.offlineStatus.isOnline();
      if (online && this.wasOffline) {
        this.dashboardService.loadMyBookings();
      }
      this.wasOffline = !online;
    });
  }

  // Store the rating selected for each booking
  ratings = signal<Record<string, number>>({});
  // Store the optional comment for each booking
  comments = signal<Record<string, string>>({});
  // Store successfully submitted reviews by booking ID
  submittedReviews = signal<Record<string, {
    rating: number;
    comment?: string;
  }>>({});

  // Store error messages by booking ID
  reviewErrors = signal<Record<string, string>>({});

  /**---------- REVIEW SESSION ---------- */
  setRating(bookingId: string, rating: number): void {
    this.ratings.update(current => ({
      ...current,
      [bookingId]: rating
    }));
  }

  setComment(bookingId: string, comment: string): void {
    this.comments.update(current => ({
      ...current,
      [bookingId]: comment
    }));
  }

  // When Submit Review button is clicked
  submitReview(bookingId: string): void {
    const rating = this.ratings()[bookingId];
    const comment = this.comments()[bookingId] ?? '';

    if (!rating) {
      this.reviewErrors.update(current => ({
        ...current,
        [bookingId]: 'Please select a rating from 1 to 5.'
      }));
      return;
    }

    this.reviewErrors.update(current => ({
      ...current,
      [bookingId]: ''
    }));

    this.bookingService.submitReview(
      bookingId,
      rating,
      comment
    ).subscribe({
      next: response => {
        this.submittedReviews.update(current => ({
          ...current,
          [bookingId]: response.review
        }));
      },
      error: error => {
        const message =
          error.error?.error ?? 'Failed to submit review. Please try again.';

        this.reviewErrors.update(current => ({
          ...current,
          [bookingId]: message
        }));
      }
    });
  }

}
