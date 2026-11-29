import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../../environments/environment';
import { DashboardService } from '../dashboard/dashboard.service';

export interface SlotBooking {
    slotId: string;
    subjectId: string;
}

export interface Review {
    _id: string;
    bookingId: string;
    learnerId: string;
    tutorId: string;
    rating: number;
    comment?: string;
}

@Injectable({
  providedIn: 'root'
})
export class BookingService {
    private http = inject(HttpClient);
    private dashboardService = inject(DashboardService);

    /**---------- CREATE, PATCH SESSION BOOKING ----------**/

    createBooking(data: { slotId: string, subjectId: string }) {
        return this.http
            .post<SlotBooking>(`${environment.apiBaseUrl}/bookings`, data); 
    }

    cancelSessionBooking(bookingId: string): void {
        this.http
            // Angular's HttpClient.patch() expects a body argument followed by optional request options.
            .patch(
            `${environment.apiBaseUrl}/bookings/${bookingId}/cancel`,
            {}
            )
            .subscribe({
            next: () => {
                this.dashboardService.updateBookingStatus(bookingId, 'cancelled', 'learner')
            },
            error: (error) => {
                console.error('Failed to cancel booking:', error);
            }
            });
    }

    confirmSessionBooking(bookingId: string): void {
        this.http
            // Angular's HttpClient.patch() expects a body argument followed by optional request options.
            .patch(
            `${environment.apiBaseUrl}/bookings/${bookingId}/confirm`,
            {}
            )
            .subscribe({
            next: () => {
                this.dashboardService.updateBookingStatus(bookingId, 'confirmed', null)
            },
            error: (error) => {
                console.error('Failed to confirm booking:', error);
            }
            });
    }

    completeSessionBooking(bookingId: string): void {
        this.http
            // Angular's HttpClient.patch() expects a body argument followed by optional request options.
            .patch(
            `${environment.apiBaseUrl}/bookings/${bookingId}/complete`,
            {}
            )
            .subscribe({
            next: () => {
                this.dashboardService.updateBookingStatus(bookingId, 'completed', null)
            },
            error: (error) => {
                console.error('Failed to complete booking:', error);
            }
            });
    }


    /**---------- REVIEW SESSION ----------**/
    submitReview(
        bookingId: string,
        rating: number,
        comment: string
    ) {
        return this.http
            .post<{ review: Review }>(`${environment.apiBaseUrl}/bookings/${bookingId}/review`, 
                {rating, comment}
            ); 
    }

}
