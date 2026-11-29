import { Component, effect, inject, OnInit, output } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { TutorFilters, TutorService } from '../tutor.service';
import { TutorListComponent } from '../tutor-list/tutor-list';
import { OfflineStatusService } from '../../shared/offline-status.service';
import { DatePipe } from '@angular/common';

// Filter key to access to built-in localStorage to store last filter for offline persistence
const FILTERS_KEY = 'studybridge_last_tutor_filters';

@Component({
  imports: [ReactiveFormsModule, TutorListComponent, DatePipe],
  selector: 'app-tutor-search',
  styleUrl: './tutor-search.css',
  templateUrl: './tutor-search.html',
})
export class TutorSearchComponent implements OnInit{
  private formBuilder = inject(FormBuilder);
  private tutorService = inject(TutorService);

  private offlineStatus = inject(OfflineStatusService);
  // Remember the filters used for the most recent search.
  private currentFilters: TutorFilters = {};
  // Track whether the browser was previously offline.
  private wasOffline = false;

  filtersChanged = output<TutorFilters>();

  searchForm = this.formBuilder.group({
    subject: [''],
    minPrice: [null as number | null],
    maxPrice: [null as number | null],
    minRating: [null as number | null],
    availableThisWeek: [false],
  });

  // Run once the component is initialised
  ngOnInit(): void {
    this.tutorService.loadSubjects();

    // Restore the most recent search filters after a reload.
    const savedFilters = this.readSavedFilters();
    this.currentFilters = savedFilters;

    this.searchForm.patchValue({
      subject: savedFilters.subject ?? '',
      minPrice: savedFilters.minPrice ?? null,
      maxPrice: savedFilters.maxPrice ?? null,
      minRating: savedFilters.minRating ?? null,
      availableThisWeek: savedFilters.availableThisWeek ?? false,
    });

    // Load tutors using the saved filters, not the unfiltered list.
    this.tutorService.loadTutors(this.currentFilters);
  }

  // Retrieves the previously saved last tutor filter from the local storage
  private readSavedFilters(): TutorFilters {
    try {
      const saved = localStorage.getItem(FILTERS_KEY);
      return saved ? JSON.parse(saved) as TutorFilters : {};
    } catch {
      return {};
    }
  }

  constructor() {
    effect(() => {
      // always check if the status is online or offline
      const online = this.offlineStatus.isOnline();

      if (online && this.wasOffline) {
        // Refresh using the same filters after reconnecting.
        this.tutorService.loadTutors(this.currentFilters);
      }
      this.wasOffline = !online;
    });
  } 

  // When Filter button is clicked
  onSubmit(): void {
    const formValues = this.searchForm.getRawValue();
    
    const filters: TutorFilters = {
      subject: formValues.subject || undefined,
      minPrice: formValues.minPrice ?? undefined,
      maxPrice: formValues.maxPrice ?? undefined,
      minRating: formValues.minRating ?? undefined,
      availableThisWeek: formValues.availableThisWeek ?? false
    }
    this.currentFilters = filters;

    // Persist filters across page reloads.
    localStorage.setItem(FILTERS_KEY, JSON.stringify(filters));
    this.filtersChanged.emit(filters);
    this.tutorService.loadTutors(filters)
  }

}
