import { Component, input, output, signal } from '@angular/core';
import { TutorSummary } from '../tutor.service';
import { DecimalPipe } from '@angular/common';

@Component({
  imports: [DecimalPipe],
  selector: 'app-tutor-card',
  styleUrl: './tutor-card.css',
  templateUrl: './tutor-card.html',
})
export class TutorCardComponent {
  // Angular provides input() as a way to receive data from a parent component using its signal-based inputs API
  tutor = input.required<TutorSummary>();
  viewDetails = output<string>(); // child → parent
  photoError = signal(false);

}
