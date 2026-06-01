import { Component, OnInit, ChangeDetectionStrategy, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PeopleService, Person, CreatePersonDto } from '../../services/people';
import { Paginator, PAGE_SIZE } from '../../shared/paginator';

interface PersonForm {
  first_name: string; last_name: string; telephone: string;
  email: string; devicesInput: string; city: string; country: string; dob: string;
}

@Component({
  selector: 'app-people',
  imports: [CommonModule, FormsModule, Paginator],
  templateUrl: './people.html',
  styleUrl: './people.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class People implements OnInit {
  private readonly all = signal<Person[]>([]);
  readonly filterText = signal('');
  readonly page       = signal(0);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly showModal = signal(false);
  readonly isEditing = signal(false);

  editingId: string | null = null;
  form: PersonForm = this.blankForm();

  readonly filteredPeople = computed(() => {
    const q = this.filterText().toLowerCase().trim();
    if (!q) return this.all();
    return this.all().filter(p =>
      [p.first_name, p.last_name, p.email, p.telephone, p.dob, p.location?.City, p.location?.Country]
        .some(v => v?.toLowerCase().includes(q))
    );
  });

  readonly paginatedPeople = computed(() =>
    this.filteredPeople().slice(this.page() * PAGE_SIZE, (this.page() + 1) * PAGE_SIZE)
  );

  onFilter(val: string) { this.filterText.set(val); this.page.set(0); }

  constructor(private peopleService: PeopleService) {}

  ngOnInit() {
    this.loading.set(true);
    this.peopleService.getAll().subscribe({
      next: (data) => { this.all.set(data); this.loading.set(false); },
      error: () => { this.error.set('Failed to connect to API.'); this.loading.set(false); },
    });
  }

  blankForm(): PersonForm {
    return { first_name: '', last_name: '', telephone: '', email: '', devicesInput: '', city: '', country: '', dob: '' };
  }

  openNew() {
    this.form = this.blankForm();
    this.isEditing.set(false);
    this.editingId = null;
    this.error.set('');
    this.showModal.set(true);
  }

  openEdit(p: Person) {
    this.form = {
      first_name: p.first_name, last_name: p.last_name,
      telephone: p.telephone || '', email: p.email,
      devicesInput: (p.devices || []).join(', '),
      city: p.location?.City || '', country: p.location?.Country || '', dob: p.dob || '',
    };
    this.isEditing.set(true);
    this.editingId = p.id;
    this.error.set('');
    this.showModal.set(true);
  }

  closeModal() { this.showModal.set(false); this.error.set(''); }

  save() {
    if (!this.form.first_name || !this.form.last_name || !this.form.email) return;
    const dto: CreatePersonDto = {
      first_name: this.form.first_name, last_name: this.form.last_name,
      telephone: this.form.telephone, email: this.form.email,
      devices: this.form.devicesInput ? this.form.devicesInput.split(',').map(d => d.trim()).filter(Boolean) : [],
      location: { City: this.form.city, Country: this.form.country },
      dob: this.form.dob,
    };

    if (this.isEditing() && this.editingId) {
      this.peopleService.update(this.editingId, dto).subscribe({
        next: (updated) => { this.all.update(list => list.map(p => p.id === this.editingId ? updated : p)); this.closeModal(); },
        error: (err) => { this.error.set(err.error?.error || 'Failed to update.'); },
      });
    } else {
      this.peopleService.create(dto).subscribe({
        next: (person) => { this.all.update(list => [...list, person].sort((a, b) => a.id.localeCompare(b.id))); this.closeModal(); },
        error: (err) => { this.error.set(err.error?.error || 'Failed to create.'); },
      });
    }
  }

  deletePerson(id: string) {
    this.peopleService.delete(id).subscribe({
      next: () => { this.all.update(list => list.filter(p => p.id !== id)); },
      error: () => { this.error.set('Failed to delete.'); },
    });
  }
}
