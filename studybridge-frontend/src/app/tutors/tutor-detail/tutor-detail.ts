import { Component, effect, inject, input, signal } from '@angular/core';
import { TutorService } from '../tutor.service';
import { DatePipe, DecimalPipe } from '@angular/common';
import { Router } from '@angular/router';
import { BookingService } from '../../bookings/booking.service';
import { HttpErrorResponse } from '@angular/common/http';
import { SocketService } from '../../socket.service';
import { CostPreviewComponent } from '../../cost-preview/cost-preview';

@Component({
  imports: [DatePipe, DecimalPipe, CostPreviewComponent],
  selector: 'app-tutor-detail',
  styleUrl: './tutor-detail.css',
  templateUrl: './tutor-detail.html',
})
export class TutorDetailComponent {
  private tutorService = inject(TutorService);
  private bookingService = inject(BookingService);
  private socketService = inject(SocketService);
  private router = inject(Router);

  // The router fills this from the :id in 'tutors/:userId'
  userId = input.required<string>();

  // Store what slot and subject the learner selects
  selectedSlotId = signal('');
  selectedSubjectName = signal('');

  // Slot booking statuses
  bookingMessage = signal('');
  bookingError = signal('');
  isBooking = signal(false);

  photoError = signal(false);

  constructor() {
    effect(() => {
      const userId = this.userId();
      this.photoError.set(false);
      this.tutorService.loadTutorDetails(userId);
    })

    // Remember which events existed when the component started listening.
    // This prevents processing an old event when the component opens.
    let lastBookedEvent = this.socketService.slotBooked();
    let lastFreedEvent = this.socketService.slotFreed();

    // React when a slot is booked.
    effect(() => {
      const booked = this.socketService.slotBooked();

      // if (!booked) return;

      if (!booked || booked === lastBookedEvent) return;
      lastBookedEvent = booked;

      // Only update the tutor currently being viewed.
      if (booked.tutorId !== this.userId()) return;

      // Remove the slot locally without making an HTTP request.
      this.tutorService.removeAvailableSlot(booked.slotId);

      // Clear the selected slot if it was just booked.
      if (this.selectedSlotId() === booked.slotId) {
        this.selectedSlotId.set('');
      }
    });

    // React when a slot becomes available again.
    effect(() => {
      const freed = this.socketService.slotFreed();

      // if (!freed) return;
      if (!freed || freed === lastFreedEvent) return;
      lastFreedEvent = freed;

      // Only refresh details for the relevant tutor.
      if (freed.tutorId !== this.userId()) return;

      // Fetch fresh details so the freed slot appears again.
      this.tutorService.loadTutorDetails(this.userId());
    });

  }

  // Dropdown only stores the selected slotId
  // durationMinutes is required to calculate cost
  getSelectedSlotDuration(): number | null {
    const selectedSlot = this.tutorService
      .tutorDetail()
      ?.availableSlots
      .find(slot => slot._id === this.selectedSlotId());

    return selectedSlot?.durationMinutes ?? null;
  }

  // When the Book Lesson button is clicked
  submitBooking(): void {
    const slotId = this.selectedSlotId();
    const subjectName = this.selectedSubjectName();

    if (!slotId || !subjectName) {
      this.bookingError.set(
        'Please select a time slot and subject.'
      );
      return;
    }

    this.bookingMessage.set('');
    this.bookingError.set('');
    this.isBooking.set(true);

    // Load subjects, then find the selected subject's ID.
    this.tutorService.loadSubjects(() => {
      const subject = this.tutorService.subjects()
        .find(item => item.name === subjectName);

      if (!subject) {
        this.bookingError.set(
          'Unable to find the selected subject.'
        );
        this.isBooking.set(false);
        return;
      }

      // Send the slot ID and subject ID to the backend.
      this.bookingService.createBooking({
          slotId: slotId,
          subjectId: subject._id
        }).subscribe({
          next: () => {
            this.bookingMessage.set(
              'Successfully book slot!'
            );
            this.isBooking.set(false);

            // Clear the selected values
            this.selectedSlotId.set('');
            this.selectedSubjectName.set('');

            // Refresh the tutor's available slots
            this.tutorService.loadTutorDetails(this.userId());

            this.router.navigate(['/my-bookings']);
          },

          error: (err: HttpErrorResponse) => {
            this.isBooking.set(false);

            if (err.status === 409) {
              this.bookingError.set(
                err.error?.message ??
                'Someone just booked that slot. Please pick another time.'
              );

              // Refresh the tutor's available slots.
              this.tutorService.loadTutorDetails(this.userId());
            } else {
              this.bookingError.set(
                err.error?.message ??
                'Failed to create booking. Please try again.'
              );
            }
          }
        });
    });
  }
  
}
