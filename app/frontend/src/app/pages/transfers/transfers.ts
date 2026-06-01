import { Component, OnInit, ChangeDetectionStrategy, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TransfersService, Transfer, CreateTransferDto } from '../../services/transfers';
import { Paginator, PAGE_SIZE } from '../../shared/paginator';

interface TransferForm { sender_id: string; recipient_id: string; amount: string; date: string; }

@Component({
  selector: 'app-transfers',
  imports: [CommonModule, FormsModule, Paginator],
  templateUrl: './transfers.html',
  styleUrl: './transfers.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Transfers implements OnInit {
  private readonly all = signal<Transfer[]>([]);
  readonly filterText = signal('');
  readonly page       = signal(0);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly showModal = signal(false);
  readonly isEditing = signal(false);

  editingId: string | null = null;
  form: TransferForm = this.blankForm();

  readonly filteredTransfers = computed(() => {
    const q = this.filterText().toLowerCase().trim();
    if (!q) return this.all();
    return this.all().filter(t =>
      [t.sender_id, t.recipient_id, t.sender_email, t.recipient_email, t.date, String(t.amount)]
        .some(v => v?.toLowerCase().includes(q))
    );
  });

  readonly paginatedTransfers = computed(() =>
    this.filteredTransfers().slice(this.page() * PAGE_SIZE, (this.page() + 1) * PAGE_SIZE)
  );

  onFilter(val: string) { this.filterText.set(val); this.page.set(0); }

  constructor(private transfersService: TransfersService) {}

  ngOnInit() {
    this.loading.set(true);
    this.transfersService.getAll().subscribe({
      next: (data) => { this.all.set(data); this.loading.set(false); },
      error: () => { this.error.set('Failed to connect to API.'); this.loading.set(false); },
    });
  }

  blankForm(): TransferForm { return { sender_id: '', recipient_id: '', amount: '', date: '' }; }

  openNew() {
    this.form = this.blankForm();
    this.isEditing.set(false);
    this.editingId = null;
    this.error.set('');
    this.showModal.set(true);
  }

  openEdit(t: Transfer) {
    this.form = { sender_id: t.sender_id, recipient_id: t.recipient_id, amount: String(t.amount), date: t.date || '' };
    this.isEditing.set(true);
    this.editingId = t.id;
    this.error.set('');
    this.showModal.set(true);
  }

  closeModal() { this.showModal.set(false); this.error.set(''); }

  save() {
    if (!this.form.sender_id || !this.form.recipient_id) return;
    const dto: CreateTransferDto = {
      sender_id: this.form.sender_id, recipient_id: this.form.recipient_id,
      amount: parseFloat(this.form.amount) || 0, date: this.form.date,
    };

    if (this.isEditing() && this.editingId) {
      this.transfersService.update(this.editingId, dto).subscribe({
        next: (updated) => { this.all.update(list => list.map(t => t.id === this.editingId ? updated : t)); this.closeModal(); },
        error: (err) => { this.error.set(err.error?.error || 'Failed to update.'); },
      });
    } else {
      this.transfersService.create(dto).subscribe({
        next: (transfer) => { this.all.update(list => [...list, transfer].sort((a, b) => a.id.localeCompare(b.id))); this.closeModal(); },
        error: (err) => { this.error.set(err.error?.error || 'Failed to create.'); },
      });
    }
  }

  deleteTransfer(id: string) {
    this.transfersService.delete(id).subscribe({
      next: () => { this.all.update(list => list.filter(t => t.id !== id)); },
      error: () => { this.error.set('Failed to delete.'); },
    });
  }

  formatDate(raw: string): string {
    if (!raw) return '';
    const s = raw.trim();
    let ms: number | null = null;

    if (/^\d+(\.\d+)?$/.test(s)) {
      // Excel serial
      ms = (parseFloat(s) - 25569) * 86400000;
    } else {
      // DD/MM/YYYY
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
