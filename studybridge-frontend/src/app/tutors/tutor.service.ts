import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { environment } from '../../environments/environment';
import { Subject, Slot } from '../dashboard/dashboard.service';
import { tap } from 'rxjs';
import { OfflineStatusService } from '../shared/offline-status.service';

// A key to save and retrive cached tutor search result from local storage
const TUTOR_SEARCH_CACHE_KEY = 'studybridge_tutor_search_cache';

export interface TutorFilters {
  subject?: string;
  minPrice?: number;
  maxPrice?: number;
  minRating?: number;
  availableThisWeek?: boolean;
}

export interface TutorSummary {
  userId: string;
  fullName: string;
  bio: string;
  hourlyRate: number;
  subjects: string[];
  averageRating: number | null;
  reviewCount: number;
  photoUrl?: string;
}

export interface TutorReview {
  rating: number;
  comment: string;
  createdDate: string;
}

export interface TutorAvailabilitySlot {
  _id: string;
  date: string;
  startTime: string;
  durationMinutes: number;
  isBooked: boolean;
  createdDate: string;
}

export interface TutorDetail {
  profile: {
    fullName: string;
    bio: string;
    hourlyRate: number;
    subjects: string[];
    photoUrl?: string;
  };
  averageRating: number | null;
  reviewCount: number;
  availableSlots: Slot[];
  reviews: TutorReview[];
}

export interface TutorProfile {
  bio?: string;
  hourlyRate: number;
  subjects: string[];
  photoUrl?: string;
}

export interface SlotRequest {
  date: string;
  startTime: string;
  durationMinutes: number;
}


@Injectable({ providedIn: 'root' })
export class TutorService {
  private http = inject(HttpClient);
  private offlineStatus = inject(OfflineStatusService);


  /** ---------- LOAD SUBJECTS ---------- **/
  private subjectsSignal = signal<Subject[]>([]);
  readonly subjects = this.subjectsSignal.asReadonly();

  /**
   * Reference: Used ChatGPT to handle cases for loaded and not loaded subjects
   * onLoaded is a callback function. 
   * It lets you tell your loadSubjects() method what to do after the subjects have finished loading
   * Handle cases for subjects are already loaded or haven't been loaded
   * Let the booking form to know when the subjects have finished loading
   * 
   * Fetch subjects from backend
   */
  loadSubjects(onLoaded?: () => void): void {
    // If subjects are already available
    if (this.subjectsSignal().length > 0) {
      onLoaded?.();
      return;
    }

    this.http
      .get<{'subjects': Subject[] }>(`${ environment.apiBaseUrl }/subjects`)
      .subscribe({
        next: subjects => { 
          this.subjectsSignal.set(subjects['subjects']);
          onLoaded?.(); 
        },
        error: err => {
        console.error('Failed to load subjects:', err);
      }
    });
  }


  /**---------- LOAD TUTORS ---------- **/

  private tutorsSignal = signal<TutorSummary[]>([]);
  readonly tutors = this.tutorsSignal.asReadonly();

  // Fetch tutors from backend
  loadTutors(filters: TutorFilters = {}): void {
    let params = new HttpParams();

    // Filters Selction
    if (filters.subject?.trim()) {
      params = params.set('subject', filters.subject.trim());
    }
    if (filters.minPrice !== undefined) {
      params = params.set('minPrice', filters.minPrice);
    }
    if (filters.maxPrice !== undefined) {
      params = params.set('maxPrice', filters.maxPrice);
    }
    if (filters.minRating !== undefined) {
      params = params.set('minRating', filters.minRating);
    }
    if (filters.availableThisWeek === true) {
      params = params.set('availableThisWeek', 'true');
    }

    const query = params.toString();

    // If offline, restore the last matching search results.
    if (!this.offlineStatus.isOnline()) {
      this.restoreCachedTutors(query);
      return;
    }

    this.http
      .get<{ tutors: TutorSummary[] }>(
        `${environment.apiBaseUrl}/tutors/search`,
        { params }
      )
      .subscribe({
        next: result => {
          this.tutorsSignal.set(result.tutors);
          this.offlineStatus.markTutorsFetched();

          // Save the results and the exact search query together.
          try {
            localStorage.setItem(
              TUTOR_SEARCH_CACHE_KEY,
              JSON.stringify({
                query,
                tutors: result.tutors,
                fetchedAt: new Date().toISOString()
              })
            );
          } catch (error) {
            console.error('Failed to cache tutor results:', error);
          }
        },
        error: error => {
          console.error('Failed to load tutors:', error);

          // If the request fails, try restoring matching cached results.
          this.restoreCachedTutors(query);
        }
      });
  }

  // Retrieve tutor results back from local storage for offline persistence
  private restoreCachedTutors(query: string): void {
    try {
      const saved = localStorage.getItem(TUTOR_SEARCH_CACHE_KEY);
      if (!saved) {
        console.warn('No cached tutor search results found.');
        return;
      }

      const cache = JSON.parse(saved) as {
        query: string;
        tutors: TutorSummary[];
        fetchedAt: string;
      };

      // Do not show results from a different search.
      if (cache.query !== query) {
        console.warn('No cached results match the current filters.');
        return;
      }

      this.tutorsSignal.set(cache.tutors);
      this.offlineStatus.markTutorsFetched();
    } catch (error) {
        console.error('Failed to restore cached tutor results:', error);
    }
  }


  /**---------- LOAD TUTOR DETAILS ---------- **/

  private tutorDetailSignal = signal<TutorDetail | null>(null);
  readonly tutorDetail = this.tutorDetailSignal.asReadonly();

  private errorSignal = signal<string | null>(null);
  readonly errorMessage = this.errorSignal.asReadonly();

  loadTutorDetails(userId: string): void {
    this.tutorDetailSignal.set(null);
    this.errorSignal.set(null);

    this.http
        .get<TutorDetail>(`${ environment.apiBaseUrl }/tutors/${userId}`)
        .subscribe(detail => this.tutorDetailSignal.set(detail));
  }


  /**---------- LOAD, CREATE, EDIT TUTOR PROFILE ---------- **/

  private tutorProfileSignal = signal<TutorProfile | null>(null);
  readonly tutorProfile = this.tutorProfileSignal.asReadonly();

  loadTutorProfile(userId: string) {
    return this.http.get<TutorDetail>(`${ environment.apiBaseUrl }/tutors/${userId}`);
  }

  // Not using subscribe because we can control what we can do next using pipe and tap
  createTutorProfile(data: TutorProfile) {
    return this.http
      .post<{ profile: TutorProfile }>(`${ environment.apiBaseUrl }/tutors/profile`, data)
      // pipe() lets us to attach RxJs operators to the Observable
      // tap() performs side effect: it saves the returned profile to tutorProfileSignal
      .pipe(tap(response => this.tutorProfileSignal.set(response.profile)))
  }
  
  editTutorProfile(data: TutorProfile) {
    return this.http
      .put<{ profile: TutorProfile }>(`${ environment.apiBaseUrl }/tutors/profile`, data)
      // pipe() lets us to attach RxJs operators to the Observable
      // tap() performs side effect: it saves the returned profile to tutorProfileSignal
      .pipe(tap(response => this.tutorProfileSignal.set(response.profile)))
  }

  uploadTutorPhoto(file: File) {
    const formData = new FormData();
    formData.append('photo', file);

    return this.http.post<{ url: string }>(
      environment.photoUploadUrl,
      formData
    );
  }


  /**---------- LOAD, CREATE, DELETE TUTOR SLOT ---------- **/

  private mySlotsSignal = signal<Slot[]>([]);
  readonly mySlots = this.mySlotsSignal.asReadonly();

  // Fetch the logged-in tutor's slots from the backend.
  loadMySlots() {
    return this.http
      .get<{ 'available slots: ': Slot[] }>(`${environment.apiBaseUrl}/slots/mine`)
      .pipe(
        tap(response => {
          this.mySlotsSignal.set(response['available slots: ']);
        })
    );
  }

  createSlot(data: {
    date: string,
    startTime: string,
    durationMinutes: number
  }) {
    return this.http
      .post<SlotRequest>(`${environment.apiBaseUrl}/slots`, data);    
  }

  deleteSlot(slotId: string) {
    return this.http
      .delete<Slot>(`${environment.apiBaseUrl}/slots/${slotId}`);    
  }

  // makes a local update to the signal. It does not send an HTTP request
  // This creates a new tutor-detail object with the booked slot filtered out, 
  // while keeping the other tutor details unchanged
  removeAvailableSlot(slotId: string): void {
    const currentDetail = this.tutorDetailSignal();
    if (!currentDetail) {
      return;
    }

    this.tutorDetailSignal.set({
      ...currentDetail,
      availableSlots: currentDetail.availableSlots.filter(
        slot => String(slot._id) !== slotId
      )
    });
  }

}