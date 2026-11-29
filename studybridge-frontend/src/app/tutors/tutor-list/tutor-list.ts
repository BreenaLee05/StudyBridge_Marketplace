import { Component, inject, input } from '@angular/core';
import { TutorSummary } from '../tutor.service';
import { TutorCardComponent } from '../tutor-card/tutor-card';
import { Router } from '@angular/router';

@Component({
  imports: [TutorCardComponent],
  selector: 'app-tutor-list',
  styleUrl: './tutor-list.css',
  templateUrl: './tutor-list.html',
})
export class TutorListComponent {
  private router = inject(Router);

  // Receive tutor data
  tutors = input.required<TutorSummary[]>();

  loadTutorDetails(userId: string): void {
    // Resulting URL: /tutors/:userId
    this.router.navigate(['/tutors', userId]);
  }

}
