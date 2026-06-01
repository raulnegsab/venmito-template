import { Component, ChangeDetectionStrategy, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth';

@Component({
  selector: 'app-login',
  imports: [FormsModule],
  templateUrl: './login.html',
  styleUrl: './login.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Login {
  readonly loading = signal(false);
  readonly error   = signal('');

  form = { email: '', password: '' };

  constructor(private auth: AuthService, private router: Router) {}

  login() {
    this.error.set('');
    if (!this.form.email.trim() || !this.form.password.trim()) {
      this.error.set('Email and password are required.');
      return;
    }
    this.loading.set(true);
    this.auth.login(this.form.email, this.form.password).subscribe({
      next: () => this.router.navigate(['/dashboard']),
      error: (err) => {
        this.error.set(err.error?.error || 'Invalid email or password.');
        this.loading.set(false);
      },
    });
  }
}
