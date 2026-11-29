import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { AuthService } from './auth.service';

// Runs on every HttpClient request. If we have a token, attach it.
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const token = inject(AuthService).getToken();
  if (!token) return next(req);

  // Requests are immutable: clone with the header added, and send the clone.
  return next(req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }));
};
