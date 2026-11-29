export interface User {
  userId: string;
  fullName: string;
  role: 'learner' | 'tutor' | 'admin';
  greeting: string;
}
