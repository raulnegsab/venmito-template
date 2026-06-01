import { Component, OnInit, ChangeDetectionStrategy, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TransactionsService, Transaction, TransactionItem, CreateTransactionDto } from '../../services/transactions';
import { Paginator, PAGE_SIZE } from '../../shared/paginator';

interface ItemForm { item: string; price_per_item: string; quantity: string; price: string; }
interface TxForm { store: string; phone: string; date: string; }

@Component({
  selector: 'app-transactions',
  imports: [CommonModule, FormsModule, Paginator],
  templateUrl: './transactions.html',
  styleUrl: './transactions.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Transactions implements OnInit {
  private readonly all = signal<Transaction[]>([]);
  readonly filterText = signal('');
  readonly page       = signal(0);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly showModal = signal(false);
  readonly isEditing = signal(false);

  editingId: string | null = null;
  form: TxForm = this.blankForm();
  formItems: ItemForm[] = [];

  readonly filteredTransactions = computed(() => {
    const q = this.filterText().toLowerCase().trim();
    if (!q) return this.all();
    return this.all().filter(t =>
      [t.store, t.phone, t.date, ...t.items.map(i => i.item)]
        .some(v => v?.toLowerCase().includes(q))
    );
  });

  readonly paginatedTransactions = computed(() =>
    this.filteredTransactions().slice(this.page() * PAGE_SIZE, (this.page() + 1) * PAGE_SIZE)
  );

  onFilter(val: string) { this.filterText.set(val); this.page.set(0); }

  constructor(private txService: TransactionsService) {}

  ngOnInit() {
    this.loading.set(true);
    this.txService.getAll().subscribe({
      next: (data) => { this.all.set(data); this.loading.set(false); },
      error: () => { this.error.set('Failed to connect to API.'); this.loading.set(false); },
    });
  }

  blankForm(): TxForm { return { store: '', phone: '', date: '' }; }
  blankItem(): ItemForm { return { item: '', price_per_item: '', quantity: '1', price: '' }; }

  openNew() {
    this.form = this.blankForm();
    this.formItems = [this.blankItem()];
    this.isEditing.set(false);
    this.editingId = null;
    this.error.set('');
    this.showModal.set(true);
  }

  openEdit(t: Transaction) {
    this.form = { store: t.store || '', phone: t.phone || '', date: t.date || '' };
    this.formItems = t.items.length
      ? t.items.map(i => ({ item: i.item, price_per_item: String(i.price_per_item), quantity: String(i.quantity), price: String(i.price) }))
      : [this.blankItem()];
    this.isEditing.set(true);
    this.editingId = t.id;
    this.error.set('');
    this.showModal.set(true);
  }

  closeModal() { this.showModal.set(false); this.error.set(''); }

  addItem() { this.formItems = [...this.formItems, this.blankItem()]; }
  removeItem(i: number) { this.formItems = this.formItems.filter((_, idx) => idx !== i); }

  recalcPrice(i: number) {
    const row = this.formItems[i];
    const ppi = parseFloat(row.price_per_item) || 0;
    const qty = parseInt(row.quantity) || 0;
    if (ppi && qty) row.price = String(+(ppi * qty).toFixed(2));
  }

  getTotal(items: TransactionItem[]): number {
    return +items.reduce((s, i) => s + (i.price || 0), 0).toFixed(2);
  }

  save() {
    if (!this.form.store) return;
    const dto: CreateTransactionDto = {
      store: this.form.store, phone: this.form.phone, date: this.form.date,
      items: this.formItems.filter(i => i.item.trim()).map(i => ({
        item: i.item.trim(),
        price_per_item: parseFloat(i.price_per_item) || 0,
        quantity: parseInt(i.quantity) || 1,
        price: parseFloat(i.price) || 0,
      })),
    };

    if (this.isEditing() && this.editingId) {
      this.txService.update(this.editingId, dto).subscribe({
        next: (updated) => { this.all.update(list => list.map(t => t.id === this.editingId ? updated : t)); this.closeModal(); },
        error: (err) => { this.error.set(err.error?.error || 'Failed to update.'); },
      });
    } else {
      this.txService.create(dto).subscribe({
        next: (tx) => { this.all.update(list => [...list, tx].sort((a, b) => a.id.localeCompare(b.id))); this.closeModal(); },
        error: (err) => { this.error.set(err.error?.error || 'Failed to create.'); },
      });
    }
  }

  deleteTransaction(id: string) {
    this.txService.delete(id).subscribe({
      next: () => { this.all.update(list => list.filter(t => t.id !== id)); },
      error: () => { this.error.set('Failed to delete.'); },
    });
  }
}
