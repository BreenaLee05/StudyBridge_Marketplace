import { Component, inject, input, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { AuthService } from '../auth/auth.service';

@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule],
  styleUrl: './register.css',
  templateUrl: './register.html'
})
export class RegisterComponent {
  private auth = inject(AuthService);
  private router = inject(Router);

  // Filled from ?returnUrl=... by withComponentInputBinding()
  returnUrl = input<string>();
  errorMessage = signal<string | null>(null);

  form = inject(FormBuilder).nonNullable.group({
    fullName: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
    role: ['learner' as 'learner' | 'tutor', Validators.required]
  });

  // When Register button is clicked
  onSubmit() {
    this.errorMessage.set(null);
    // Get values currently in the form
    const { fullName, email, password, role } = this.form.getRawValue();

    // Validation from A2
    // Password Complexity Validation
    const isPasswordComplex = 
      password.length >= 8 &&
      /[A-Z]/.test(password) &&
      /[a-z]/.test(password) &&
      /[0-9]/.test(password) &&
      /[^A-Za-z0-9]/.test(password);

    // Check password Complexity
    if (!isPasswordComplex) {
        this.errorMessage.set(
          "Password must be at least 8 characters and include an uppercase letter, a lowercase letter, a number, and a special character"
        );
        return;
    }

    this.auth.register({ fullName, email, password, role }).subscribe({
      // Registration succeeded, navigate to login page
      next: () => this.router.navigateByUrl('/login', {
        state: {
          message: "Registration successful!"
        }
      }),
      // Show the server's own message, not a generic "login failed".
      error: (err: HttpErrorResponse) => {        
        this.errorMessage.set(err.error?.error ?? 'Registration failed')
      }
    });
  }
}
