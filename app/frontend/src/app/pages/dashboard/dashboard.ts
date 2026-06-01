import { Component, OnInit, ChangeDetectionStrategy, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';

interface DashboardData {
  counts: {
    people: number; transactions: number; transfers: number;
    promotions: number; users: number; total_revenue: number;
  };
  chart: { label: string; year: number; month_num: number; revenue: number; promotions: number }[];
}

interface ChartGeom {
  revLine: string;   revArea: string;
  promoLine: string; promoArea: string;
  labels: { text: string; x: number }[];
  gridLines: { y: number; label: string }[];
  rightLabels: { y: number; label: string }[];
  dots: { cx: number; cy: number; rev: number; promo: number; label: string }[];
  chartBottom: number; chartLeft: number;
}

const W = 760, H = 200, PL = 56, PR = 56, PT = 16, PB = 36;
const INNER_W = W - PL - PR;
const INNER_H = H;

@Component({
  selector: 'app-dashboard',
  imports: [CommonModule, RouterLink],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Dashboard implements OnInit {
  readonly stats   = signal<DashboardData | null>(null);
  readonly loading = signal(true);
  readonly hoveredDot = signal<number | null>(null);

  constructor(private http: HttpClient) {}

  ngOnInit() {
    this.http.get<DashboardData>(`${environment.apiUrl}/api/dashboard`).subscribe({
      next:  (d) => { this.stats.set(d); this.loading.set(false); },
      error: ()  => { this.loading.set(false); },
    });
  }

  readonly chart = computed<ChartGeom | null>(() => {
    const d = this.stats();
    if (!d || !d.chart.length) return null;
    const pts = d.chart;
    const n   = pts.length;

    const maxRev   = Math.max(...pts.map(p => p.revenue),    1);
    const maxPromo = Math.max(...pts.map(p => p.promotions), 1);

    const xOf = (i: number) => PL + (n === 1 ? INNER_W / 2 : (i / (n - 1)) * INNER_W);
    const yRev   = (v: number) => PT + (1 - v / maxRev)   * INNER_H;
    const yPromo = (v: number) => PT + (1 - v / maxPromo) * INNER_H;

    const revPts   = pts.map((p, i) => ({ x: xOf(i), y: yRev(p.revenue) }));
    const promoPts = pts.map((p, i) => ({ x: xOf(i), y: yPromo(p.promotions) }));

    const bottom = PT + INNER_H;

    return {
      revLine:   this.path(revPts),
      revArea:   this.area(revPts, bottom),
      promoLine: this.path(promoPts),
      promoArea: this.area(promoPts, bottom),
      chartBottom: bottom,
      chartLeft:   PL,
      labels: pts
        .filter((_, i) => n <= 12 || i % Math.ceil(n / 12) === 0 || i === n - 1)
        .map((p, _, arr) => ({ text: p.label, x: xOf(pts.indexOf(p)) })),
      gridLines: [0, 0.25, 0.5, 0.75, 1].map(t => ({
        y:     PT + (1 - t) * INNER_H,
        label: '$' + this.fmtK(t * maxRev),
      })),
      rightLabels: [0, 0.5, 1].map(t => ({
        y:     PT + (1 - t) * INNER_H,
        label: Math.round(t * maxPromo).toString(),
      })),
      dots: pts.map((p, i) => ({
        cx: xOf(i), cy: yRev(p.revenue),
        rev: p.revenue, promo: p.promotions, label: p.label,
      })),
    };
  });

  private path(pts: {x:number;y:number}[]): string {
    return pts.map((p, i) => {
      if (i === 0) return `M ${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
      const prev = pts[i - 1];
      const cx = ((prev.x + p.x) / 2).toFixed(1);
      return `C ${cx} ${prev.y.toFixed(1)} ${cx} ${p.y.toFixed(1)} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
    }).join(' ');
  }

  private area(pts: {x:number;y:number}[], bottom: number): string {
    if (!pts.length) return '';
    return `${this.path(pts)} L ${pts[pts.length-1].x.toFixed(1)} ${bottom} L ${pts[0].x.toFixed(1)} ${bottom} Z`;
  }

  private fmtK(n: number): string {
    if (n >= 1000) return (n / 1000).toFixed(1).replace(/\.0$/, '') + 'k';
    return n.toFixed(0);
  }

  fmtRevenue(n: number): string {
    if (n >= 1_000_000) return '$' + (n / 1_000_000).toFixed(1) + 'M';
    if (n >= 1_000)     return '$' + (n / 1_000).toFixed(1) + 'k';
    return '$' + n.toFixed(2);
  }

  readonly hoveredDotData = computed<{
    cx: number; cy: number; rev: number; promo: number; label: string; tooltipY: number;
  } | null>(() => {
    const i = this.hoveredDot();
    if (i === null) return null;
    const dot = this.chart()?.dots[i];
    if (!dot) return null;
    const tooltipY = dot.cy - 48 >= 8 ? dot.cy - 48 : dot.cy + 10;
    return { ...dot, tooltipY };
  });

  readonly svgW = W + PL;
  readonly svgH = H + PT + PB;
}
