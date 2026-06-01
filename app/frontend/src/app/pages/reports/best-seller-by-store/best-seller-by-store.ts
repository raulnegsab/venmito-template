import { Component, OnInit, ChangeDetectionStrategy, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ReportsService, BestSellerByStoreReport, BestSellerYear, StoreMonthCell } from '../../../services/reports';
import { ExportService } from '../../../services/export';

@Component({
  selector: 'app-best-seller-by-store',
  imports: [CommonModule, RouterLink],
  templateUrl: './best-seller-by-store.html',
  styleUrl: './best-seller-by-store.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BestSellerByStore implements OnInit {
  readonly report    = signal<BestSellerByStoreReport | null>(null);
  readonly loading   = signal(true);
  readonly error     = signal('');
  readonly yearIndex = signal(0);
  readonly pageIndex = signal(0);

  private readonly PAGE_SIZE = 5;

  readonly selectedYear = computed<BestSellerYear | null>(() =>
    this.report()?.years[this.yearIndex()] ?? null
  );

  readonly pagedStores = computed<string[]>(() => {
    const stores = this.selectedYear()?.stores ?? [];
    const start = this.pageIndex() * this.PAGE_SIZE;
    return stores.slice(start, start + this.PAGE_SIZE);
  });

  readonly totalPages = computed(() =>
    Math.ceil((this.selectedYear()?.stores.length ?? 0) / this.PAGE_SIZE)
  );

  readonly storeRange = computed(() => {
    const total = this.selectedYear()?.stores.length ?? 0;
    const start = this.pageIndex() * this.PAGE_SIZE + 1;
    const end = Math.min((this.pageIndex() + 1) * this.PAGE_SIZE, total);
    return { start, end, total };
  });

  constructor(private reportsService: ReportsService, private exportService: ExportService) {}

  ngOnInit() {
    this.reportsService.getBestSellerByStore().subscribe({
      next: (data) => {
        this.report.set(data);
        if (data.years.length) this.yearIndex.set(data.years.length - 1);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Failed to load report. Is the backend running?');
        this.loading.set(false);
      },
    });
  }

  selectYear(i: number) {
    this.yearIndex.set(i);
    this.pageIndex.set(0);
  }

  prevPage() { if (this.pageIndex() > 0) this.pageIndex.update(p => p - 1); }
  nextPage() { if (this.pageIndex() < this.totalPages() - 1) this.pageIndex.update(p => p + 1); }

  cell(store: string, byStore: Record<string, StoreMonthCell>): StoreMonthCell | null {
    return byStore[store] ?? null;
  }

  private readonly ACCENT = [
    'accent-indigo', 'accent-emerald', 'accent-amber',
    'accent-sky',    'accent-rose',    'accent-violet',
  ];

  storeAccent(store: string): string {
    const y = this.selectedYear();
    if (!y) return this.ACCENT[0];
    const i = y.stores.indexOf(store);
    return this.ACCENT[i % this.ACCENT.length];
  }

  exportExcel() {
    const y = this.selectedYear();
    if (!y) return;
    const headers = ['Month', ...y.stores];
    const rows = y.months.map(m => [
      m.month_name,
      ...y.stores.map(s => m.by_store[s]?.best_item ?? ''),
    ]);
    this.exportService.toCsv(`best-seller-by-store-${y.year}.csv`, headers, rows);
  }

  exportPdf() { this.exportService.print(); }
}
