import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, Service, signal } from '@angular/core';
import { environment } from '../../environments/environment';
import { OfflineStatusService } from '../shared/offline-status.service';

export interface Booking {
  _id: string;
  learnerId: string;
  tutorId: string;
  subjectId: string;
  slotId: string;
  agreedRate: number;
  status: "requested" | "confirmed" | "completed" | "cancelled";
  cancelledBy: "learner" | "tutor" | null;
  createdDate: string;
}

export interface Slot {
    _id: string;
    tutorId: string;
    date: string;
    startTime: string;
    durationMinutes: number;
    isBooked: boolean;
    createdDate: string;
}

export interface Subject {
    _id: string;
    name: string;
    category: "Mathematics" | "Computer Science" | "Science" | "Languages" | "Business" | "Other";
    description: string;
    createdDate: string;
}

export interface AdminAnalytics {
  topSubjects: {
    _id: string;
    bookingCount: number;
  }[];

  topTutors: {
    _id: string;
    completedBookingCount: number;
  }[];

  completionRate: number;
  cancellationRate: number;
  estimatedRevenue: number;
}


// The single source of truth for "who is logged in". Guards, the nav bar and
// components all read these signals instead of keeping their own copy.
@Injectable({ providedIn: 'root' })
export class DashboardService {
    private http = inject(HttpClient);
    private offlineStatus = inject(OfflineStatusService);

    /**---------- LOAD BOOKINGS (LEARNER) ---------- **/

    // Store the bookings
    private bookingsSignal = signal<Booking[]>([]);
    readonly bookings = this.bookingsSignal.asReadonly();

    // Summarize bookings by status
    readonly bookingSummary = computed(() => {
        const bookings = this.bookingsSignal();

        return {
        requested: bookings.filter(b => b.status === 'requested').length,
        confirmed: bookings.filter(b => b.status === 'confirmed').length,
        completed: bookings.filter(b => b.status === 'completed').length,
        cancelled: bookings.filter(b => b.status === 'cancelled').length
        };
    });
    
    // Fetch bookings from backend
    loadMyBookings(): void {
        this.http
            .get<Booking[]>(`${ environment.apiBaseUrl }/bookings/mine`)
            .subscribe({
                next: bookings => {
                    this.bookingsSignal.set(bookings);

                    // Record the fetch time when online.
                    this.offlineStatus.markBookingsFetched();
                },
                error: error => {
                    console.error('Failed to load bookings:', error);
                }
            });
    }
    
    // PATCH -- complete, confirm, cancel
    updateBookingStatus(
        bookingId: string,
        status: Booking['status'],
        cancelledBy: Booking['cancelledBy']
    ): void {
        // Update the booking's status in the signal
        this.bookingsSignal.update(bookings =>
            bookings.map(booking =>
                booking._id === bookingId
                ? { ...booking, status, cancelledBy }
                : booking
            )
        );
    }


    /**---------- LOAD SLOTS (TUTOR) ---------- **/

    private slotsSignal = signal<Slot[]>([]);
    readonly slots = this.slotsSignal.asReadonly();

    // Count open slots
    readonly openSlotsCount= computed(() =>
        this.slotsSignal().filter(s => !s.isBooked).length
    );
    
    // Fetch slots from backend
    loadMySlots(): void {
        this.http
            .get<{'available slots: ': Slot[] }>(`${ environment.apiBaseUrl }/slots/mine`)
            // .subscribe(slots => this.slotsSignal.set(slots['available slots: ']));
            .subscribe({
                next: slots => {
                    this.slotsSignal.set(slots['available slots: ']);
                },
                error: error => console.error('Failed to load slots:', error)
            });
    }


    /**---------- LOAD SUBJECTS (ADMIN) ---------- **/

    private subjectsSignal = signal<Subject[]>([]);
    readonly subjects = this.subjectsSignal.asReadonly();
    
    // Fetch subjects from backend
    loadMySubjects(): void {
        this.http
            .get<{'subjects': Subject[] }>(`${ environment.apiBaseUrl }/subjects`)
            .subscribe(subjects => this.subjectsSignal.set(subjects['subjects']));

    }
    

    /**---------- LOAD ADMIN ANALYTICS (ADMIN) ---------- **/

    private adminAnalyticsSignal = signal<AdminAnalytics | null>(null);
    readonly adminAnalytics = this.adminAnalyticsSignal.asReadonly();

    // Fetch admin analytics from backend
    loadAdminAnalytics(): void {
        this.http
            .get<AdminAnalytics>(`${ environment.apiBaseUrl }/admin/analytics`)
            .subscribe(analytics => this.adminAnalyticsSignal.set(analytics));

    }

}
