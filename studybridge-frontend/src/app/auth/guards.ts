import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';
import { filter, take, map } from 'rxjs';
import { toObservable } from '@angular/core/rxjs-interop';

/**
 * Reference: ChatGPT: Used ChatGPT as reference to handle session persistence after reload
 * 
 * Initially when the page refreshes, it will cause this.current_user to be null, resulting in
 * abnormal navigation to dashboard page every time the app reloads. The issue is solved using 
 * This may be caused by /auth/me hasn't finish loading the user information.
 * Using Observables allow the code to wait for the data or a change that happens asynchronously
 * and only continue when data is loaded. 
 */

// Logged in? If not, go to /login and remember where the user was heading.
// CanActivateFn: Angular's type for a function that decides whether a route can be activated.
// Only needs the token, which is available immediately on reload.
export const authGuard: CanActivateFn = (route, state) => {
  const auth = inject(AuthService);
  if (auth.isAuthenticated()) return true;
  return inject(Router).createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
};

// Waits for /auth/me to finish, then checks the role is 'learner'.
export const learnerGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  return toObservable(auth.sessionRestored).pipe(
    filter((done) => done),
    take(1),
    map(() =>
      auth.currentUser()?.role === 'learner' ? true : router.createUrlTree(['/dashboard'])
    )
  );
};

// Waits for /auth/me to finish, then checks the role is 'tutor'.
export const tutorGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  return toObservable(auth.sessionRestored).pipe(
    filter((done) => done),
    take(1),
    map(() =>
      auth.currentUser()?.role === 'tutor' ? true : router.createUrlTree(['/dashboard'])
    )
  );
};