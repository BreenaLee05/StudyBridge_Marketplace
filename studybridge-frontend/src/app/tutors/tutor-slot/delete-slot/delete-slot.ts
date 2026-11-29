import { Component, inject, input, output, signal } from '@angular/core';
import { ConfirmDialogComponent } from '../../../shared/confirm-dialog/confirm-dialog';
import { TutorService } from '../../tutor.service';
import { DatePipe } from '@angular/common';

@Component({
  imports: [ConfirmDialogComponent, DatePipe],
  selector: 'app-delete-slot',
  styleUrl: './delete-slot.css',
  templateUrl: './delete-slot.html',
})
export class DeleteSlotComponent {
  private tutorService = inject(TutorService);

  slotId = input.required<string>();
  date = input.required<string>();
  startTime = input.required<string>();
  isBooked = input.required<boolean>();

  deleted = output<string>();
  showConfirm = signal(false);

  message = signal('');
  errorMessage = signal('');

  ngOnInit(): void {
    this.loadSlots();
  }

  loadSlots(): void {
    this.tutorService.loadMySlots().subscribe({
      error: (error) => {
        console.error('Failed to load slots:', error);
        this.message.set('Failed to load your slots. Please try again.');
      }
    });
  }

  // Show confirm dialog before permanently deleting a slot
  requestDelete(): void {
    if (this.isBooked()) return;
    this.showConfirm.set(true);
  }

  // Delete the slot after confirmed
  onConfirmed(): void {
    this.deleted.emit(this.slotId());
  }

}
