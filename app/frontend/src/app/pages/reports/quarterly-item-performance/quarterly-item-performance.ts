import { Component, OnInit, ChangeDetectionStrategy, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ReportsService, QuarterlyItemsReport, QuarterData, QuarterlyItem } from '../../../services/reports';
import { ExportService } from '../../../services/export';

@Component({
  selector: 'app-quarterly-item-performance',
  imports: [CommonModule, RouterLink],
  templateUrl: './quarterly-item-performance.html',
  styleUrl: './quarterly-item-performance.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QuarterlyItemPerformance implements OnInit {
  readonly report         = signal<QuarterlyItemsReport | null>(null);
  readonly loading        = signal(true);
  readonly error          = signal('');
  readonly selectedIndex  = signal(0);

  readonly selectedQuarter = computed<QuarterData | null>(() => {
    const r = this.report();
    if (!r || !r.quarters.length) return null;
    return r.quarters[this.selectedIndex()] ?? null;
  });

  readonly summary = computed(() => {
    const r = this.report();
    if (!r) return null;
    const allItems = new Set<string>();
    let totalRevenue = 0;
    for (const q of r.quarters) {
      for (const i of q.items) allItems.add(i.item);
      totalRevenue += q.total_revenue;
    }
    return {
      quarters:      r.quarters.length,
      unique_items:  allItems.size,
      total_revenue: +totalRevenue.toFixed(2),
    };
  });

  constructor(private reportsService: ReportsService, private exportService: ExportService) {}

  ngOnInit() {
    this.reportsService.getQuarterlyItems().subscribe({
      next: (data) => {
        this.report.set(data);
        // Default to the most recent quarter
        if (data.quarters.length) this.selectedIndex.set(data.quarters.length - 1);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Failed to load report. Is the backend running?');
        this.loading.set(false);
      },
    });
  }

  selectQuarter(i: number) { this.selectedIndex.set(i); }

  maxRevenue(items: QuarterlyItem[]): number {
    return Math.max(...items.map(i => i.revenue), 1);
  }

  barWidth(value: number, max: number): number {
    return max ? Math.round((value / max) * 100) : 0;
  }

  rankClass(rank: number): string {
    if (rank === 1) return 'gold';
    if (rank === 2) return 'silver';
    if (rank === 3) return 'bronze';
    return '';
  }

  exportExcel() {
    const q = this.selectedQuarter();
    if (!q) return;
    const filename = `quarterly-items-${q.quarter.replace(' ', '-')}.csv`;
    this.exportService.toCsv(filename,
      ['Rank', 'Item', 'Orders', 'Qty Sold', 'Revenue'],
      q.items.map(i => [i.rank, i.item, i.orders, i.quantity, i.revenue])
    );
  }

  exportPdf() { this.exportService.print(); }
}
