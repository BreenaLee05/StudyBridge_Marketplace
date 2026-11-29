import { Component, inject, signal } from '@angular/core';
import { TutorService } from '../../tutor.service';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';

@Component({
  imports: [ReactiveFormsModule],
  selector: 'app-create-slot',
  styleUrl: './create-slot.css',
  templateUrl: './create-slot.html',
})
export class CreateSlotComponent {
  protected tutorService = inject(TutorService);
  private formBuilder = inject(FormBuilder);

  message = signal('');
  errorMessage = signal('');

  slotForm = this.formBuilder.nonNullable.group({
    date: ['', Validators.required],
    startTime: ['', Validators.required],
    durationMinutes: [30, [Validators.required, Validators.min(30), Validators.max(180)]]
  });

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

  // When Publish a SLot button is clicked
  createSlot(): void {
    this.message.set('');
    this.errorMessage.set('')

    if (this.slotForm.invalid) {
      this.slotForm.markAllAsTouched();
      return;
    }

    const { date, startTime, durationMinutes } = 
      this.slotForm.getRawValue();

    this.tutorService.createSlot({ date, startTime,  durationMinutes })
      .subscribe({
        next: () => {
          this.message.set('Slot created successfully.');
          this.slotForm.reset({
            date: '',
            startTime: '',
            durationMinutes: 30
          });
          this.loadSlots();
        },
        error: (err: HttpErrorResponse) => {
          const serverMessage = err.error?.message ?? err.error?.error;

          if (err.status === 409) {
            this.errorMessage.set(
              serverMessage ?? 'Unable to create this slot because of a conflict.'
            );
          } else {
            this.errorMessage.set(
              serverMessage ?? 'Failed to create slot. Please try again.'
            );
          }
        }
      })
  }

}
