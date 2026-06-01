import { Component, OnInit, ChangeDetectionStrategy, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ReportsService, TransferActivityReport, BilateralPerson } from '../../../services/reports';
import { ExportService } from '../../../services/export';

@Component({
  selector: 'app-transfer-activity',
  imports: [CommonModule, RouterLink],
  templateUrl: './transfer-activity.html',
  styleUrl: './transfer-activity.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TransferActivity implements OnInit {
  readonly report      = signal<TransferActivityReport | null>(null);
  readonly loading     = signal(true);
  readonly error       = signal('');
  readonly emailFilter = signal('');
  readonly fromDate    = signal('');
  readonly toDate      = signal('');

  readonly filteredPeople = computed<BilateralPerson[]>(() => {
    const r = this.report();
    if (!r) return [];
    const q = this.emailFilter().toLowerCase().trim();
    if (!q) return r.people;
    return r.people.filter(p =>
      p.email.toLowerCase().includes(q) || p.name.toLowerCase().includes(q)
    );
  });

  constructor(private reportsService: ReportsService, private exportService: ExportService) {}

  ngOnInit() { this.load(); }

  load() {
    this.loading.set(true);
    this.reportsService.getTransferActivity(this.fromDate(), this.toDate()).subscribe({
      next:  (data) => { this.report.set(data);  this.loading.set(false); },
      error: ()     => { this.error.set('Failed to load report. Is the backend running?'); this.loading.set(false); },
    });
  }

  onFromDate(e: Event)  { this.fromDate.set((e.target as HTMLInputElement).value);  this.load(); }
  onToDate(e: Event)    { this.toDate.set((e.target as HTMLInputElement).value);    this.load(); }
  onEmail(e: Event)     { this.emailFilter.set((e.target as HTMLInputElement).value); }

  clearFilters() {
    this.emailFilter.set('');
    this.fromDate.set('');
    this.toDate.set('');
    this.load();
  }

  get hasFilters(): boolean {
    return !!(this.emailFilter() || this.fromDate() || this.toDate());
  }

  sentBarPct(p: BilateralPerson): number {
    return p.total_volume ? Math.round((p.sent_total / p.total_volume) * 100) : 50;
  }

  exportExcel() {
    const people = this.filteredPeople();
    if (!people.length) return;
    this.exportService.toCsv('bilateral-transfer-activity.csv',
      ['Name', 'Email', 'Sent (count)', 'Sent ($)', 'Received (count)', 'Received ($)', 'Net Flow ($)', 'Total Transfers', 'Total Volume ($)'],
      people.map(p => [
        p.name, p.email,
        p.sent_count, p.sent_total,
        p.received_count, p.received_total,
        p.net_flow, p.total_count, p.total_volume,
      ])
    );
  }

  exportPdf() { this.exportService.print(); }
}
