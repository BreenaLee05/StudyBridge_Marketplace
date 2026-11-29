import { Component, inject, input, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { AuthService } from '../auth/auth.service';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule],
  styleUrl: './login.css',
  templateUrl: './login.html'
})
export class LoginComponent {
  private auth = inject(AuthService);
  private router = inject(Router);

  // Filled from ?returnUrl=... by withComponentInputBinding()
  returnUrl = input<string>();

  // Message received when navigating to login (e.g. Registration Successful)
  message = signal<string | null>(null);
  errorMessage = signal<string | null>(null);

  form = inject(FormBuilder).nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });

  constructor() {
    // gets the current navigation information 
    const navigation = this.router.currentNavigation();
    
    // Look inside the navigation state and get the message
    this.message.set(
      navigation?.extras.state?.['message'] ?? null
    )
  }

  // When Login button is clicked
  onSubmit() {
    this.errorMessage.set(null);
    const { email, password } = this.form.getRawValue();

    this.auth.login(email, password).subscribe({
      // Login succeeded
      next: () => this.router.navigateByUrl(this.returnUrl() ?? '/dashboard'),
      // Show the server's own message, not a generic "login failed".
      error: (err: HttpErrorResponse) => this.errorMessage.set(err.error?.error ?? 'Login Unsuccessful'),
    });
  }
}
