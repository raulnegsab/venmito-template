import { Component, ChangeDetectionStrategy, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-settings',
  imports: [CommonModule],
  templateUrl: './settings.html',
  styleUrl: './settings.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Settings {
  readonly confirming  = signal(false);
  readonly clearing    = signal(false);
  readonly clearResult = signal<Record<string, number> | null>(null);

  constructor(private http: HttpClient) {}

  armClear()    { this.confirming.set(true);  this.clearResult.set(null); }
  cancelClear() { this.confirming.set(false); }

  confirmClear() {
    this.clearing.set(true);
    this.confirming.set(false);
    this.http.delete<{ cleared: Record<string, number> }>(`${environment.apiUrl}/api/dev/clear-all`).subscribe({
      next:  (res) => { this.clearResult.set(res.cleared); this.clearing.set(false); },
      error: ()    => { this.clearing.set(false); },
    });
  }
}
