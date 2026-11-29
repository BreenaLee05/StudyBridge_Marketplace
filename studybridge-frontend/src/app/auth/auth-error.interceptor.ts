import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthService } from './auth.service';

// If a request that carried a token comes back 401, the token is stale:
// clear the session and send the user to /login.
export const authErrorInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      // A wrong password on /auth/login is also a 401, but that request had no
      // token. Checking for the header keeps a failed login from redirecting.
      if (error.status === 401 && req.headers.has('Authorization')) {
        auth.clearLocalSession();
        router.navigate(['/login'], { queryParams: { returnUrl: router.url } });
      }
      return throwError(() => error); // react to the error, don't swallow it
    }),
  );
};
