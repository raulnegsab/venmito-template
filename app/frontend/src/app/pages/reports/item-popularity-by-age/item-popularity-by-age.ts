import { Component, OnInit, ChangeDetectionStrategy, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ReportsService, ItemPopularityByAgeReport, AgeYearData, AgeGroupData, AgeGroupItem } from '../../../services/reports';
import { ExportService } from '../../../services/export';

@Component({
  selector: 'app-item-popularity-by-age',
  imports: [CommonModule, RouterLink],
  templateUrl: './item-popularity-by-age.html',
  styleUrl: './item-popularity-by-age.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ItemPopularityByAge implements OnInit {
  readonly report        = signal<ItemPopularityByAgeReport | null>(null);
  readonly loading       = signal(true);
  readonly error         = signal('');
  readonly yearIndex     = signal(0);
  readonly groupIndex    = signal(0);

  readonly selectedYear = computed<AgeYearData | null>(() => {
    const r = this.report();
    return r?.years[this.yearIndex()] ?? null;
  });

  readonly selectedGroup = computed<AgeGroupData | null>(() => {
    const y = this.selectedYear();
    return y?.ageGroups[this.groupIndex()] ?? null;
  });

  readonly summary = computed(() => {
    const r = this.report();
    if (!r) return null;
    const y = this.selectedYear();
    return {
      years:         r.years.length,
      total_linked:  r.total_linked,
      year_revenue:  y ? +y.ageGroups.reduce((s, g) => s + g.total_revenue, 0).toFixed(2) : 0,
    };
  });

  constructor(private reportsService: ReportsService, private exportService: ExportService) {}

  ngOnInit() {
    this.reportsService.getItemPopularityByAge().subscribe({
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
    this.groupIndex.set(0);
  }

  selectGroup(i: number) { this.groupIndex.set(i); }

  maxRevenue(items: AgeGroupItem[]): number {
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
    const y = this.selectedYear();
    const g = this.selectedGroup();
    if (!y || !g) return;
    const slug = g.group.replace(/[^a-z0-9]+/gi, '-').toLowerCase();
    this.exportService.toCsv(
      `item-popularity-${y.year}-${slug}.csv`,
      ['Rank', 'Item', 'Orders', 'Qty Sold', 'Revenue'],
      g.items.map(i => [i.rank, i.item, i.orders, i.quantity, i.revenue])
    );
  }

  exportPdf() { this.exportService.print(); }
}
