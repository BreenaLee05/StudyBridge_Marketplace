import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, finalize, switchMap, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { User } from '../models';

const TOKEN_KEY = 'studybridge_token';

// The single source of truth for "who is logged in". Guards, the nav bar and
// components all read these signals instead of keeping their own copy.
@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);

  // Start from localStorage so a page reload doesn't log the user out.
  private token = signal<string | null>(localStorage.getItem(TOKEN_KEY));

  currentUser = signal<User | null>(null);
  isAuthenticated = computed(() => this.token() !== null);
  isAdmin = computed(() => this.currentUser()?.role === 'admin');
  isLearner = computed(() => this.currentUser()?.role === 'learner');
  isTutor = computed(() => this.currentUser()?.role === 'tutor');

  sessionRestored = signal(false);

  // After a reload we still have a token but don't know who it belongs to yet.
  // Called from App, not from this constructor: an HTTP call made here would run
  // authInterceptor, which injects AuthService before it has finished being
  // created (Angular error NG0200, circular dependency).
  restoreSession() {
    if (!this.token()) {
      this.sessionRestored.set(true);
      return;
    }

    this.loadMe().pipe(
      finalize(() => this.sessionRestored.set(true))
    ).subscribe({
      error: () => {
        this.clearLocalSession();
      }
    });
  }

  getToken() {
    return this.token();
  }

  // Used by the 401 interceptor: the token is already dead, so no server call.
  clearLocalSession() {
    localStorage.removeItem(TOKEN_KEY);
    this.token.set(null);
    this.currentUser.set(null);
  }

  // Observable represents this as a asynchronous process
  // tap() runs a side effect that saves returned user into the current user signal
  private loadMe(): Observable<User> {
    return this.http.get<User>(`${ environment.apiBaseUrl }/auth/me`)
      .pipe(tap((user) => this.currentUser.set(user)));
  }

  // Send the registration data to the backend
  // router.post("/auth/register", async (req, res) receives 
  register(data: {
    fullName: string;
    email: string;
    password: string;
    role: 'learner' | 'tutor';
    }): Observable<unknown> {
        return this.http.post(`${ environment.apiBaseUrl }/auth/register`, data);
  }

  login(email: string, password: string): Observable<User> {
    return this.http.post<{ token: string }>(`${ environment.apiBaseUrl }/auth/login`, { email, password }).pipe(
      tap(({ token }) => {
        localStorage.setItem(TOKEN_KEY, token);
        this.token.set(token);
      }),
      // A token alone doesn't say who the user is, so ask the server.
      switchMap(() => this.loadMe()),
    );
  }

  // Tell the server first (it bumps tokenVersion), then clear local state.
  // finalize() runs whether the request succeeds or fails.
  logout(): Observable<unknown> {
    return this.http.post(`${ environment.apiBaseUrl }/auth/logout`, {}).pipe(finalize(() => this.clearLocalSession()));
  }
  
}
