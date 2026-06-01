import { Component, Input, Output, EventEmitter, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';

export const PAGE_SIZE = 100;

@Component({
  selector: 'app-paginator',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './paginator.html',
  styleUrl: './paginator.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Paginator {
  @Input() total    = 0;
  @Input() page     = 0;           // 0-indexed
  @Input() pageSize = PAGE_SIZE;
  @Output() pageChange = new EventEmitter<number>();

  get totalPages(): number { return Math.max(1, Math.ceil(this.total / this.pageSize)); }
  get start(): number      { return this.total === 0 ? 0 : this.page * this.pageSize + 1; }
  get end(): number        { return Math.min((this.page + 1) * this.pageSize, this.total); }

  get visiblePages(): (number | null)[] {
    const t = this.totalPages;
    if (t <= 7) return Array.from({ length: t }, (_, i) => i);

    const cur   = this.page;
    const pages: (number | null)[] = [0];

    if (cur > 2)       pages.push(null);
    for (let i = Math.max(1, cur - 1); i <= Math.min(t - 2, cur + 1); i++) pages.push(i);
    if (cur < t - 3)   pages.push(null);
    pages.push(t - 1);

    return pages;
  }

  go(p: number) {
    if (p >= 0 && p < this.totalPages) this.pageChange.emit(p);
  }
}
