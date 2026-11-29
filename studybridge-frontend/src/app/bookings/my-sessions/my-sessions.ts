import { Component, effect, inject } from '@angular/core';
import { DashboardService } from '../../dashboard/dashboard.service';
import { BookingService } from '../booking.service';
import { TitleCasePipe } from '@angular/common';
import { SessionRecapComponent } from '../session-recap/session-recap';

@Component({
  imports: [TitleCasePipe, SessionRecapComponent],
  selector: 'app-my-sessions',
  styleUrl: './my-sessions.css',
  templateUrl: './my-sessions.html',
})
export class MySessionsComponent {
  protected bookingService = inject(BookingService);
  private dashboardService = inject(DashboardService);

  constructor() {
    effect(() => {
      this.dashboardService.loadMyBookings();
    })
  }
}
