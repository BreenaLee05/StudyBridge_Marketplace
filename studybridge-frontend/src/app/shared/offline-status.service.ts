import { isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, inject, signal } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class OfflineStatusService {
  private platformId = inject(PLATFORM_ID);

  isOnline = signal(
    isPlatformBrowser(this.platformId) ? navigator.onLine : true
  );

  lastBookingsFetch = signal<string | null>(
    this.readTime('studybridge_bookings_fetched')
  );

  lastTutorsFetch = signal<string | null>(
    this.readTime('studybridge_tutors_fetched')
  );

  constructor() {
    if (!isPlatformBrowser(this.platformId)) return;

    window.addEventListener('online', () => {
      this.isOnline.set(true);
    });

    window.addEventListener('offline', () => {
      this.isOnline.set(false);
    });
  }

  markBookingsFetched(): void {
    this.saveTime(
      'studybridge_bookings_fetched',
      this.lastBookingsFetch
    );
  }

  markTutorsFetched(): void {
    this.saveTime(
      'studybridge_tutors_fetched',
      this.lastTutorsFetch
    );
  }

  private readTime(key: string): string | null {
    if (!isPlatformBrowser(this.platformId)) return null;

    return localStorage.getItem(key);
  }

  private saveTime(
    key: string,
    target: ReturnType<typeof signal<string | null>>
  ): void {
    if (!isPlatformBrowser(this.platformId) || !navigator.onLine) {
      return;
    }

    const time = new Date().toISOString();

    localStorage.setItem(key, time);
    target.set(time);
  }
}
