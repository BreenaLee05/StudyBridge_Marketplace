import { Routes } from '@angular/router';
import { LoginComponent } from './login/login';
import { RegisterComponent } from './register/register';
import { PageNotFound } from './page-not-found/page-not-found';
import { DashboardComponent } from './dashboard/dashboard';
import { authGuard, learnerGuard, tutorGuard } from './auth/guards';
import { TutorSearchComponent } from './tutors/tutor-search/tutor-search';
import { TutorDetailComponent } from './tutors/tutor-detail/tutor-detail';
import { TutorProfileComponent } from './tutors/tutor-profile/tutor-profile';
import { TutorSlotComponent } from './tutors/tutor-slot/list-slots/tutor-slot';
import { CreateSlotComponent } from './tutors/tutor-slot/create-slot/create-slot';
import { MyBookingsComponent } from './bookings/my-bookings/my-bookings';
import { MySessionsComponent } from './bookings/my-sessions/my-sessions';

export const routes: Routes = [
    { path: 'login', component: LoginComponent },
    { path: 'register', component: RegisterComponent },
    { path: 'dashboard', component: DashboardComponent, canActivate: [authGuard] },
    { path: 'tutors', component: TutorSearchComponent, canActivate: [authGuard] },
    { path: 'my-profile', component: TutorProfileComponent, canActivate: [authGuard, tutorGuard] },
    { path: 'tutors/:userId', component: TutorDetailComponent, canActivate: [authGuard] },
    { path: 'tutors/slots/create-slot', component: CreateSlotComponent, canActivate: [authGuard, tutorGuard] },
    { path: 'my-slots', component: TutorSlotComponent, canActivate: [authGuard, tutorGuard] },
    { path: 'my-sessions', component: MySessionsComponent, canActivate: [authGuard, tutorGuard] },
    { path: 'my-bookings', component: MyBookingsComponent, canActivate: [authGuard, learnerGuard] },
    { path: '', redirectTo: 'dashboard', pathMatch: 'full'},
    { path: '**', component: PageNotFound }
];
