import { Component, effect, inject, signal, untracked } from '@angular/core';
import { AuthService } from '../../auth/auth.service';
import { TutorDetail, TutorService } from '../tutor.service';
import { AbstractControl, FormBuilder, FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { finalize } from 'rxjs';


@Component({
  imports: [ReactiveFormsModule],
  selector: 'app-tutor-profile',
  styleUrl: './tutor-profile.css',
  templateUrl: './tutor-profile.html',
})
export class TutorProfileComponent {
  protected tutorService = inject(TutorService);
  protected auth = inject(AuthService);
  private formBuilder = inject(FormBuilder);

  
  hasProfile = false;
  showMessage = true;
  message = signal('');

  selectedPhoto: File | null = null;
  uploadedUrl = signal<string | null>(null);
  uploading = signal(false);

  // Holds the profile fetched from the backend.
  loadedProfile = signal<TutorDetail | null>(null)

  profileForm = this.formBuilder.nonNullable.group({
    bio: ['', [Validators.maxLength(500)]],
    hourlyRate: [5, {
      // Angular's FormBuilder normally allows a control's value to become null, (e.g. when you reset the form)
      // But interface expects number and not null
      nonNullable: true,
      validators: [Validators.required, 
        Validators.min(5), 
        Validators.max(200)]
    }],
    subjects: this.formBuilder.array([], this.atLeastOneSubjectValidator)
  });

  get subjectControls() {
    return this.profileForm.controls.subjects
  }


  // tutorService.subjects() is a signal. 
  // The effect automatically runs when that signal changes.
  // Reference: ChatGPT & Claude Code, to fix the issue of subjects checkboxes cannot persists
  // across navigations
  constructor() {
    // Rebuild the subject checkboxes when subjects load.
    // If an existing profile is loaded, preselect its saved subjects.

      // 1) Build checkbox controls ONLY when the list of subjects changes
    effect(() => {
      const subjects = this.tutorService.subjects();

      untracked(() => {
        const controls = this.subjectControls;
        controls.clear({ emitEvent: false });

        for (let i = 0; i < subjects.length; i++) {
          controls.push(new FormControl(false, { nonNullable: true }), { emitEvent: false });
        }

        this.applySelectedSubjects();
        controls.updateValueAndValidity();
      });
    });

    // 2) When the loaded profile changes, just tick/untick the EXISTING controls
    effect(() => {
      this.loadedProfile();
      untracked(() => this.applySelectedSubjects());
    });
  }


  ngOnInit(): void {
    this.tutorService.loadSubjects();

    const userId = this.auth.currentUser()?.userId;


    if (!userId) {
      this.message.set('Unable to identify logged-in user.');
      return;
    }

    this.tutorService.loadTutorProfile(userId).subscribe({
      next: (detail) => {
        this.hasProfile = true;
        this.loadedProfile.set(detail);

        this.profileForm.patchValue({
          bio: detail.profile.bio ?? '',
          hourlyRate: detail.profile.hourlyRate
        });
      },
      error: (error) => {
        if (error.status === 404) {
          // No existing profile, so the user can create one.
          this.hasProfile = false;
        } else {
          this.message.set('Failed to load tutor profile. Please try again.');
        }
      }
    });
  }

  // Custom validator for profile form to have at least one subject being selected
  atLeastOneSubjectValidator(control: AbstractControl) {
    const values = control.value as boolean[]
    const selected = Array.isArray(values) && values.some(value => value);
    
    return selected ? null : { required: true };
  }

  // Tick the checkboxes whose subject names appear in the loaded profile.
  private applySelectedSubjects() {
    const names = this.loadedProfile()?.profile.subjects ?? [];
    const subjects = this.tutorService.subjects();

    this.subjectControls.controls.forEach((control, i) => {
      control.setValue(names.includes(subjects[i]?.name), { emitEvent: false });
    });

    this.subjectControls.updateValueAndValidity();
  }


  private patchBasicFields(detail: TutorDetail) {
    this.profileForm.patchValue({
      bio: detail.profile.bio ?? '',
      hourlyRate: detail.profile.hourlyRate,
    });
  }
 

  // Fetch the latest saved profile and refresh the form from it.
  private reloadProfile(userId: string, successMsg: string) {
    this.tutorService.loadTutorProfile(userId).subscribe({
      next: (detail) => {
        this.loadedProfile.set(detail);
        this.patchBasicFields(detail);
        this.message.set(successMsg);
      },
      error: () => {
        this.message.set(`${successMsg.replace('!', '')}, but failed to reload it.`);
      },
    });
  }

  saveProfile() {
    this.showMessage = true;

    if (this.profileForm.invalid) {
      this.profileForm.markAllAsTouched();
      return;
    }

    // Build the request using the currently selected checkbox values.
    const subjects = this.tutorService.subjects();

    const selectedSubjectIds = subjects
      .filter((_, index) =>
        this.subjectControls.at(index)?.value === true)
      .map(subject => subject._id);

    const data = {
      bio: this.profileForm.controls.bio.value?.trim() ?? '',
      hourlyRate: this.profileForm.controls.hourlyRate.value,
      subjects: selectedSubjectIds,
      // Include the URL if a photo has been uploaded.
      ...(this.uploadedUrl()
        ? { photoUrl: this.uploadedUrl()! }
        : {})
    }

    console.log('Selected subject IDs:', data.subjects);
    console.log('Number selected:', data.subjects.length);


    const userId = this.auth.currentUser()?.userId;
    if (this.hasProfile) {

      // Update the existing profile
      // PUT is a full replacement, so all three fields are always sent.
      this.tutorService.editTutorProfile(data).subscribe({
        next: () => {
        
          if (!userId) {
            this.message.set('Profile updated, but could not reload it.');
            return;
          }
          this.reloadProfile(userId, 'Profile updated successfully!');

        },
        error: () => {
          this.message.set('Failed to update profile. Please try again.');
        }
      });

    } else {
      // Create a new profile
      this.tutorService.createTutorProfile(data).subscribe({
        next: () => {
          this.hasProfile = true;

          if (!userId) {
            this.message.set('Profile created, but could not reload it.');
            return;
          }
          this.reloadProfile(userId, 'Profile created successfully!');
        },
        error: () => {
          this.message.set('Failed to create profile. Please try again.');
        }
      });

    }
  }

  /** ---------- TUTOR PROFILE PHOTO ---------- */

  private savePhotoUrl(photoUrl: string) {
    const subjects = this.tutorService.subjects();

    const selectedSubjectIds = subjects
      .filter((_, index) => this.subjectControls.at(index)?.value === true)
      .map(subject => subject._id);

    const data = {
      bio: this.profileForm.controls.bio.value.trim(),
      hourlyRate: this.profileForm.controls.hourlyRate.value,
      subjects: selectedSubjectIds,
      photoUrl
    };

    this.tutorService.editTutorProfile(data).subscribe({
      next: () => {
        const userId = this.auth.currentUser()?.userId;

        this.selectedPhoto = null;

        if (userId) {
          this.reloadProfile(userId, 'Photo saved successfully!');
        } else {
          this.message.set('Photo saved successfully!');
        }
      },
      error: (error) => {
        console.error('Failed to save photo URL:', error);
        this.message.set(
          'Photo uploaded, but failed to save its URL to your profile.'
        );
      }
    });
  }

  uploadPhoto() {
    if (!this.selectedPhoto) return;

    this.uploading.set(true);
    this.message.set('');

    this.tutorService
      .uploadTutorPhoto(this.selectedPhoto)
      // finalize() runs on success and on failure, so "Uploading…" always clears.
      .pipe(finalize(() => this.uploading.set(false)))
      .subscribe({
        next: (res) => {
          this.uploadedUrl.set(res.url);
          this.selectedPhoto = null;

          if (this.hasProfile) {
            // An existing profile can save the URL immediately.
            this.savePhotoUrl(res.url);
          } else {
            // Keep the URL until the tutor creates their profile.
            this.message.set(
              'Photo uploaded successfully!'
            );
          }

        },
        error: (error) => {
          console.error('Photo upload failed:', error);
          this.message.set('Failed to upload photo. Please try again.');
        }
      });
  }

  onFileSelected(event: Event) {
    const file = (event.target as HTMLInputElement).files?.[0];

    if (!file) return;

    if (!file.type.startsWith('image/')) {
      this.message.set('Please select an image file.');
      return;
    }

    this.selectedPhoto = file;
    this.uploadedUrl.set(null);
    this.message.set('');
  }

}
