import { Component, OnInit, ChangeDetectionStrategy, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PromotionsService, Promotion, CreatePromotionDto } from '../../services/promotions';
import { Paginator, PAGE_SIZE } from '../../shared/paginator';

interface PromotionForm {
  client_email: string; telephone: string; promotion: string; responded: string; promotion_date: string;
}

@Component({
  selector: 'app-promotions',
  imports: [CommonModule, FormsModule, Paginator],
  templateUrl: './promotions.html',
  styleUrl: './promotions.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Promotions implements OnInit {
  private readonly all = signal<Promotion[]>([]);
  readonly filterText = signal('');
  readonly page       = signal(0);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly showModal = signal(false);
  readonly isEditing = signal(false);

  editingId: string | null = null;
  form: PromotionForm = this.blankForm();

  readonly filteredPromotions = computed(() => {
    const q = this.filterText().toLowerCase().trim();
    if (!q) return this.all();
    return this.all().filter(p =>
      [p.client_email, p.telephone, p.promotion, p.responded, p.promotion_date]
        .some(v => v?.toLowerCase().includes(q))
    );
  });

  readonly paginatedPromotions = computed(() =>
    this.filteredPromotions().slice(this.page() * PAGE_SIZE, (this.page() + 1) * PAGE_SIZE)
  );

  onFilter(val: string) { this.filterText.set(val); this.page.set(0); }

  constructor(private promotionsService: PromotionsService) {}

  ngOnInit() {
    this.loading.set(true);
    this.promotionsService.getAll().subscribe({
      next: (data) => { this.all.set(data); this.loading.set(false); },
      error: () => { this.error.set('Failed to connect to API.'); this.loading.set(false); },
    });
  }

  blankForm(): PromotionForm {
    return { client_email: '', telephone: '', promotion: '', responded: 'Pending', promotion_date: '' };
  }

  openNew() {
    this.form = this.blankForm();
    this.isEditing.set(false);
    this.editingId = null;
    this.error.set('');
    this.showModal.set(true);
  }

  openEdit(p: Promotion) {
    this.form = {
      client_email: p.client_email, telephone: p.telephone || '',
      promotion: p.promotion || '', responded: p.responded || 'Pending',
      promotion_date: p.promotion_date || '',
    };
    this.isEditing.set(true);
    this.editingId = p.id;
    this.error.set('');
    this.showModal.set(true);
  }

  closeModal() { this.showModal.set(false); this.error.set(''); }

  save() {
    if (!this.form.client_email) return;
    const dto: CreatePromotionDto = { ...this.form };

    if (this.isEditing() && this.editingId) {
      this.promotionsService.update(this.editingId, dto).subscribe({
        next: (updated) => { this.all.update(list => list.map(p => p.id === this.editingId ? updated : p)); this.closeModal(); },
        error: (err) => { this.error.set(err.error?.error || 'Failed to update.'); },
      });
    } else {
      this.promotionsService.create(dto).subscribe({
        next: (promo) => { this.all.update(list => [...list, promo].sort((a, b) => a.id.localeCompare(b.id))); this.closeModal(); },
        error: (err) => { this.error.set(err.error?.error || 'Failed to create.'); },
      });
    }
  }

  deletePromotion(id: string) {
    this.promotionsService.delete(id).subscribe({
      next: () => { this.all.update(list => list.filter(p => p.id !== id)); },
      error: () => { this.error.set('Failed to delete.'); },
    });
  }

  respondedClass(val: string): string {
    if (val === 'Yes') return 'badge-yes';
    if (val === 'No') return 'badge-no';
    return 'badge-pending';
  }

  formatDate(raw: string): string {
    if (!raw) return '';
    const s = raw.trim();
    let ms: number | null = null;

    if (/^\d+(\.\d+)?$/.test(s)) {
      ms = (parseFloat(s) - 25569) * 86400000;
    } else {
      const dmy = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
      if (dmy) {
        ms = new Date(`${dmy[3]}-${dmy[2].padStart(2,'0')}-${dmy[1].padStart(2,'0')}`).getTime();
      } else {
        ms = new Date(s).getTime();
      }
    }

    if (ms === null || isNaN(ms)) return s;
    return new Date(ms).toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: 'numeric' });
  }
}
