import { Component, OnInit, ChangeDetectionStrategy, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ReportsService, PromotionTrendsReport, CampaignRow, TopItem } from '../../../services/reports';
import { ExportService } from '../../../services/export';

@Component({
  selector: 'app-promotion-trends',
  imports: [CommonModule, RouterLink],
  templateUrl: './promotion-trends.html',
  styleUrl: './promotion-trends.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PromotionTrends implements OnInit {
  readonly report  = signal<PromotionTrendsReport | null>(null);
  readonly loading = signal(true);
  readonly error   = signal('');

  constructor(private reportsService: ReportsService, private exportService: ExportService) {}

  ngOnInit() {
    this.reportsService.getPromotionTrends().subscribe({
      next:  (data) => { this.report.set(data);  this.loading.set(false); },
      error: ()     => { this.error.set('Failed to load report. Is the backend running?'); this.loading.set(false); },
    });
  }

  pct(numerator: number, denominator: number): number {
    return denominator ? Math.round((numerator / denominator) * 100) : 0;
  }

  convRate(row: CampaignRow): number {
    return this.pct(row.converted, row.sent);
  }

  respRate(row: CampaignRow): number {
    return this.pct(row.responded, row.sent);
  }

  maxRevenue(rows: CampaignRow[] | TopItem[]): number {
    return Math.max(...(rows as any[]).map((r: any) => r.revenue), 1);
  }

  barWidth(value: number, max: number): number {
    return max ? Math.round((value / max) * 100) : 0;
  }

  exportCampaigns() {
    const r = this.report();
    if (!r) return;
    this.exportService.toCsv('promotion-campaigns.csv',
      ['Campaign', 'Sent', 'Responded', 'Response Rate %', 'Converted', 'Conversion Rate %', 'Revenue'],
      r.byPromotion.map(row => [
        row.promotion, row.sent, row.responded, this.respRate(row),
        row.converted, this.convRate(row), row.revenue,
      ])
    );
  }

  exportItems() {
    const r = this.report();
    if (!r) return;
    this.exportService.toCsv('promotion-top-items.csv',
      ['Item', 'Orders', 'Qty Sold', 'Revenue'],
      r.topItems.map(i => [i.item, i.orders, i.quantity, i.revenue])
    );
  }

  exportPdf() { this.exportService.print(); }
}
