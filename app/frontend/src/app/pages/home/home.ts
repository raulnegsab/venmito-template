import { Component, OnInit, ChangeDetectionStrategy, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { UsersService, User } from '../../services/users';
import { Paginator, PAGE_SIZE } from '../../shared/paginator';

interface UserForm { name: string; email: string; password: string; role: 'admin' | 'user'; }

@Component({
  selector: 'app-home',
  imports: [CommonModule, FormsModule, Paginator],
  templateUrl: './home.html',
  styleUrl: './home.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Home implements OnInit {
  private readonly all = signal<User[]>([]);
  readonly filterText = signal('');
  readonly page       = signal(0);
  readonly loading    = signal(false);
  readonly error      = signal('');
  readonly showModal  = signal(false);
  readonly isEditing  = signal(false);

  editingId: number | null = null;
  form: UserForm = this.blankForm();

  readonly filteredUsers = computed(() => {
    const q = this.filterText().toLowerCase().trim();
    if (!q) return this.all();
    return this.all().filter(u =>
      [u.name, u.email, u.role].some(v => v?.toLowerCase().includes(q))
    );
  });

  readonly paginatedUsers = computed(() => {
    const p = this.page();
    return this.filteredUsers().slice(p * PAGE_SIZE, (p + 1) * PAGE_SIZE);
  });

  onFilter(val: string) { this.filterText.set(val); this.page.set(0); }

  constructor(private usersService: UsersService) {}

  ngOnInit() {
    this.loading.set(true);
    this.usersService.getAll().subscribe({
      next:  (data) => { this.all.set(data); this.loading.set(false); },
      error: ()     => { this.error.set('Failed to connect to API.'); this.loading.set(false); },
    });
  }

  blankForm(): UserForm { return { name: '', email: '', password: '', role: 'user' }; }

  openNew() {
    this.form = this.blankForm();
    this.isEditing.set(false);
    this.editingId = null;
    this.error.set('');
    this.showModal.set(true);
  }

  openEdit(u: User) {
    this.form = { name: u.name, email: u.email, password: '', role: u.role };
    this.isEditing.set(true);
    this.editingId = u.id;
    this.error.set('');
    this.showModal.set(true);
  }

  closeModal() { this.showModal.set(false); this.error.set(''); }

  save() {
    if (!this.form.name.trim() || !this.form.email.trim()) return;

    if (this.isEditing() && this.editingId !== null) {
      const dto: any = { name: this.form.name, email: this.form.email, role: this.form.role };
      if (this.form.password.trim()) dto.password = this.form.password;
      this.usersService.update(this.editingId, dto).subscribe({
        next: (updated) => {
          this.all.update(list => list.map(u => u.id === this.editingId ? updated : u));
          this.closeModal();
        },
        error: (err) => this.error.set(err.error?.error || 'Failed to update.'),
      });
    } else {
      if (!this.form.password.trim()) { this.error.set('Password is required.'); return; }
      this.usersService.create({ name: this.form.name, email: this.form.email, password: this.form.password, role: this.form.role }).subscribe({
        next: (user) => {
          this.all.update(list => [user, ...list]);
          this.closeModal();
        },
        error: (err) => this.error.set(err.error?.error || 'Failed to create.'),
      });
    }
  }

  deleteUser(id: number) {
    this.usersService.delete(id).subscribe({
      next: () => this.all.update(list => list.filter(u => u.id !== id)),
      error: () => this.error.set('Failed to delete.'),
    });
  }
}
