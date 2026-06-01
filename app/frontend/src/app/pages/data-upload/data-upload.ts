import { Component, ChangeDetectionStrategy, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { timeout } from 'rxjs/operators';
import { environment } from '../../../environments/environment';

interface UploadedFile {
  name: string;
  size: number;
  status: 'ready' | 'uploading' | 'done' | 'error';
  file: File;
  result?: UploadResult;
  errorMsg?: string;
}

interface ConsolidationStats {
  entities_total: number;
  people_matched: number;
  promotions_linked: number;
  transactions_linked: number;
  sent_transfers_linked: number;
  received_transfers_linked: number;
  orphaned_promotions: number;
  orphaned_transactions: number;
}

interface UploadResult {
  table: string;
  inserted: number;
  skipped: number;
  errors: string[];
  skipReasons: string[];
  consolidation?: ConsolidationStats;
}

const ACCEPTED_EXT = ['.json', '.xml', '.yml', '.yaml', '.csv', '.xls', '.xlsx'];

@Component({
  selector: 'app-data-upload',
  imports: [CommonModule],
  templateUrl: './data-upload.html',
  styleUrl: './data-upload.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DataUpload {
  readonly files = signal<UploadedFile[]>([]);
  readonly errorMsg = signal('');
  readonly hasReady = computed(() => this.files().some(f => f.status === 'ready'));
  readonly consolidating = signal(false);
  readonly lastConsolidation = signal<ConsolidationStats | null>(null);
  readonly consolidationError = signal('');
  dragOver = false;

  constructor(private http: HttpClient) {}

  consolidateNow() {
    this.consolidating.set(true);
    this.consolidationError.set('');
    this.http.post<ConsolidationStats & { success: boolean }>(`${environment.apiUrl}/api/consolidate`, {})
      .subscribe({
        next: (res) => {
          this.lastConsolidation.set(res);
          this.consolidating.set(false);
        },
        error: (err) => {
          this.consolidationError.set(err.error?.error ?? err.message ?? 'Consolidation failed.');
          this.consolidating.set(false);
        },
      });
  }

  get acceptString() { return ACCEPTED_EXT.join(','); }

  onDragOver(e: DragEvent) { e.preventDefault(); this.dragOver = true; }
  onDragLeave() { this.dragOver = false; }

  onDrop(e: DragEvent) {
    e.preventDefault();
    this.dragOver = false;
    this.addFiles(Array.from(e.dataTransfer?.files ?? []));
  }

  onFileInput(e: Event) {
    const input = e.target as HTMLInputElement;
    this.addFiles(Array.from(input.files ?? []));
    input.value = '';
  }

  private addFiles(incoming: File[]) {
    this.errorMsg.set('');
    const invalid: string[] = [];
    const existing = this.files();
    const toAdd: UploadedFile[] = [];

    for (const file of incoming) {
      const ext = ('.' + file.name.split('.').pop()?.toLowerCase()) as string;
      if (!ACCEPTED_EXT.includes(ext)) { invalid.push(file.name); continue; }
      if (existing.some(f => f.name === file.name)) continue;
      toAdd.push({ name: file.name, size: file.size, status: 'ready', file });
    }

    if (toAdd.length) this.files.update(list => [...list, ...toAdd]);
    if (invalid.length) {
      this.errorMsg.set(`Unsupported: ${invalid.join(', ')}. Accepted: JSON, XML, YML, YAML, CSV, XLS, XLSX.`);
    }
  }

  removeFile(i: number) {
    this.files.update(list => list.filter((_, idx) => idx !== i));
  }

  uploadFile(i: number) {
    const current = this.files()[i];
    if (!current || current.status !== 'ready') return;

    this.setFile(i, { status: 'uploading', result: undefined, errorMsg: undefined });

    const form = new FormData();
    form.append('file', current.file, current.name);

    this.http.post<UploadResult>(`${environment.apiUrl}/api/upload`, form)
      .pipe(timeout(30_000))
      .subscribe({
        next: (res) => this.setFile(i, { status: 'done', result: res }),
        error: (err) => {
          const msg = err.name === 'TimeoutError'
            ? 'Timed out — is the backend running?'
            : (err.error?.error ?? err.message ?? 'Upload failed.');
          this.setFile(i, { status: 'error', errorMsg: msg });
        },
      });
  }

  uploadAll() {
    this.files().forEach((f, i) => { if (f.status === 'ready') this.uploadFile(i); });
  }

  retryFile(i: number) {
    this.setFile(i, { status: 'ready', errorMsg: undefined, result: undefined });
    this.uploadFile(i);
  }

  private setFile(i: number, patch: Partial<UploadedFile>) {
    this.files.update(list =>
      list.map((f, idx) => idx === i ? { ...f, ...patch } : f)
    );
  }

  formatSize(bytes: number): string {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1_048_576) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / 1_048_576).toFixed(1) + ' MB';
  }

  fileIcon(name: string): string {
    const ext = name.split('.').pop()?.toLowerCase() ?? '';
    return ({ json: 'JSON', xml: 'XML', yml: 'YML', yaml: 'YML', csv: 'CSV', xls: 'XLS', xlsx: 'XLSX' })[ext] ?? 'FILE';
  }
}
