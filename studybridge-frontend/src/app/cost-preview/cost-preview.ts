
import { Component, input, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { inject } from '@angular/core';
import { environment } from '../../environments/environment';

interface CostBreakdown {
  subtotal: number;
  platformFee: number;
  total: number;
}

@Component({
  imports: [],
  selector: 'app-cost-preview',
  styleUrl: './cost-preview.css',
  templateUrl: './cost-preview.html',
})
export class CostPreviewComponent {
  private http = inject(HttpClient);

  agreedRate = input.required<number>();
  durationMinutes = input.required<number>();

  cost = signal<CostBreakdown | null>(null);
  errorMessage = signal('');
  loading = signal(false);

  calculateCost(): void {
    this.cost.set(null);
    this.errorMessage.set('');
    this.loading.set(true);

    this.http.post<CostBreakdown>(
      environment.costServiceUrl,
      {
        agreedRate: this.agreedRate(),
        durationMinutes: this.durationMinutes(),
      }
    ).subscribe({
      next: (result) => {
        this.cost.set(result);
        this.loading.set(false);
      },
      error: (error) => {
        this.errorMessage.set(
          error.error?.message ?? 'Unable to calculate session cost.'
        );
        this.loading.set(false);
      },
    });
  }
}
