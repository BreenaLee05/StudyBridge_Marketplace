import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from './auth/auth.service';
import { Footer } from './shared/footer/footer';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Footer],
  templateUrl: `./app.html`,
})
export class App {
  // use inject when your component/service needs to use another Angular service or dependency.
  auth = inject(AuthService);
  private router = inject(Router);

  constructor() {

    // Restore the user's login when the app starts
    this.auth.restoreSession();
    this.router.events.subscribe(event => {
    console.log('Router event:', event);
  });
  }

  // Log the user out and return to the home page
  logout() {
    this.auth.logout().subscribe({ complete: () => this.router.navigate(['/login']) });
  }
}

/**
 * Run Offline PWA
 * 
 * ng build
 * npx http-server "$(pwd)/dist/studybridge-frontend/browser" -p 4200 -c-1
 * 
 */
