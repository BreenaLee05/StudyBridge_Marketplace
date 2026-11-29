import { Component, DestroyRef, effect, inject } from '@angular/core';
import { DashboardService } from './dashboard.service';
import { AuthService } from '../auth/auth.service';
import { DecimalPipe } from '@angular/common';
import { timer } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

@Component({
  imports: [DecimalPipe],
  selector: 'app-dashboard',
  styleUrl: './dashboard.css',
  templateUrl: './dashboard.html',
})
export class DashboardComponent {
  protected dashboardService = inject(DashboardService);
  protected auth = inject(AuthService);
  private destroyRef = inject(DestroyRef);

  constructor() {

    // Effect is used here so that whenever the user data changes, Angular automatically
    // reloads the dashboard data
    effect(() => {
      const user = this.auth.currentUser();
      if (user) {
        this.loadDashboardData();
      }
    })

    // Reference: Used ChatGPT to understand the comcept of setting timer and the implementation
    // Automatically refreshes the browser every 30 seconds
    timer(30000, 30000)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        if (this.auth.currentUser()) {
          this.loadDashboardData();
        }
      });
  }

  private loadDashboardData(): void {
      if (this.auth.isLearner() || this.auth.isTutor()) {
        this.dashboardService.loadMyBookings();
      }

      if (this.auth.isTutor()) {
        this.dashboardService.loadMySlots();
      }

      if (this.auth.isAdmin()) {
        this.dashboardService.loadMySubjects();
        this.dashboardService.loadAdminAnalytics();
      }
  }
}