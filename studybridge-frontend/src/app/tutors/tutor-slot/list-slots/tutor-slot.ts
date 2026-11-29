import { Component, inject, OnInit, signal } from '@angular/core';
import { TutorService } from '../../tutor.service';
import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { DeleteSlotComponent } from '../delete-slot/delete-slot';

@Component({
  imports: [DatePipe, DeleteSlotComponent, RouterLink],
  selector: 'app-tutor-slot',
  styleUrl: './tutor-slot.css',
  templateUrl: './tutor-slot.html',
})
export class TutorSlotComponent implements OnInit {
  private tutorService = inject(TutorService);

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

  // When Delete button is clicked
  deleteSlot(slotId: string): void {
    this.message.set('');
    this.errorMessage.set('');

    this.tutorService.deleteSlot(slotId).subscribe({
      next: () => {
        this.message.set('Slot deleted successfully.');
        this.loadSlots();
      },
      error: (err: HttpErrorResponse) => {
        this.errorMessage.set(
          err.error?.message ?? 'Failed to delete slot.'
        );
      }
    });
  }
  
}
