import { Component, OnInit, ChangeDetectionStrategy, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { FraudService, FraudRule, FraudResult, FraudHistory, FraudCondition, AnalyzeResponse, FlagPersonResponse } from '../../services/fraud';
import { Paginator, PAGE_SIZE } from '../../shared/paginator';

const TX_FIELDS = [
  { value: 'total_amount',   label: 'Total Amount ($)' },
  { value: 'item_count',     label: 'Item Count' },
  { value: 'total_quantity', label: 'Total Quantity' },
  { value: 'store',          label: 'Store Name' },
  { value: 'phone',          label: 'Phone Number' },
  { value: 'item_names',     label: 'Item Names' },
];

const TF_FIELDS = [
  { value: 'amount',       label: 'Amount ($)' },
  { value: 'sender_id',    label: 'Sender ID' },
  { value: 'recipient_id', label: 'Recipient ID' },
];

const OPERATORS = [
  { value: 'gt',          label: '> greater than' },
  { value: 'lt',          label: '< less than' },
  { value: 'gte',         label: '≥ at least' },
  { value: 'lte',         label: '≤ at most' },
  { value: 'eq',          label: '= equals' },
  { value: 'neq',         label: '≠ not equals' },
  { value: 'contains',    label: 'contains' },
  { value: 'not_contains', label: 'does not contain' },
];

interface RuleForm {
  name: string; description: string;
  target: 'transaction' | 'transfer';
  logic: 'AND' | 'OR';
  action: 'flag' | 'block' | 'risk';
  risk_level: string; reason: string; enabled: boolean;
}

@Component({
  selector: 'app-fraud',
  imports: [CommonModule, FormsModule, Paginator],
  templateUrl: './fraud.html',
  styleUrl: './fraud.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Fraud implements OnInit {
  readonly rules        = signal<FraudRule[]>([]);
  readonly results      = signal<FraudResult[]>([]);
  readonly history      = signal<FraudHistory[]>([]);
  readonly loading      = signal(true);
  readonly analyzing    = signal(false);
  readonly error        = signal('');
  readonly formError    = signal('');
  readonly showModal    = signal(false);
  readonly isEditing    = signal(false);
  readonly activeTab     = signal<'rules' | 'results' | 'history'>('rules');
  readonly lastAnalysis  = signal<Omit<AnalyzeResponse, 'results'> | null>(null);
  readonly historyFilter = signal<'all' | 'allowed' | 'rejected'>('all');

  setHistoryFilter(f: 'all' | 'allowed' | 'rejected') { this.historyFilter.set(f); this.historyPage.set(0); }
  readonly resultsPage   = signal(0);
  readonly historyPage   = signal(0);

  readonly filteredHistory = computed(() => {
    const f = this.historyFilter();
    return f === 'all' ? this.history() : this.history().filter(h => h.decision === f);
  });

  readonly paginatedResults = computed(() =>
    this.results().slice(this.resultsPage() * PAGE_SIZE, (this.resultsPage() + 1) * PAGE_SIZE)
  );

  readonly paginatedHistory = computed(() =>
    this.filteredHistory().slice(this.historyPage() * PAGE_SIZE, (this.historyPage() + 1) * PAGE_SIZE)
  );

  readonly showFlagPersonModal = signal(false);
  readonly flagPersonLoading   = signal(false);
  readonly flagPersonError     = signal('');
  readonly flagPersonResult    = signal<FlagPersonResponse | null>(null);

  flagPersonForm: { email: string; action: 'flag' | 'block' | 'risk'; risk_level: string; reason: string } = {
    email: '', action: 'flag', risk_level: 'High', reason: '',
  };

  openFlagPerson() {
    this.flagPersonForm = { email: '', action: 'flag', risk_level: 'High', reason: '' };
    this.flagPersonResult.set(null);
    this.flagPersonError.set('');
    this.showFlagPersonModal.set(true);
  }

  closeFlagPersonModal() { this.showFlagPersonModal.set(false); }

  submitFlagPerson() {
    if (!this.flagPersonForm.email.trim()) { this.flagPersonError.set('Email is required.'); return; }
    this.flagPersonLoading.set(true);
    this.flagPersonError.set('');
    this.fraudService.flagPerson(this.flagPersonForm).subscribe({
      next: (result) => {
        this.flagPersonResult.set(result);
        this.results.set(result.results);
        this.flagPersonLoading.set(false);
      },
      error: (err) => {
        this.flagPersonError.set(err.error?.error || 'Failed to flag person.');
        this.flagPersonLoading.set(false);
      },
    });
  }

  editingId: number | null = null;
  form: RuleForm = this.blankForm();
  formConditions: FraudCondition[] = [];

  readonly txFields  = TX_FIELDS;
  readonly tfFields  = TF_FIELDS;
  readonly operators = OPERATORS;

  constructor(private fraudService: FraudService) {}

  ngOnInit() {
    this.fraudService.getRules().subscribe({
      next:  (rules) => { this.rules.set(rules); this.loading.set(false); },
      error: ()      => { this.error.set('Failed to connect to API.'); this.loading.set(false); },
    });
    this.fraudService.getResults().subscribe({ next: (r) => this.results.set(r) });
    this.fraudService.getHistory().subscribe({ next: (h) => this.history.set(h) });
  }

  get fields() { return this.form.target === 'transaction' ? TX_FIELDS : TF_FIELDS; }

  blankForm(): RuleForm {
    return { name: '', description: '', target: 'transaction', logic: 'AND',
             action: 'flag', risk_level: 'High', reason: '', enabled: true };
  }
  blankCondition(): FraudCondition { return { field: 'total_amount', operator: 'gt', value: '' }; }

  openNew() {
    this.form = this.blankForm();
    this.formConditions = [this.blankCondition()];
    this.isEditing.set(false); this.editingId = null;
    this.formError.set(''); this.showModal.set(true);
  }

  openEdit(rule: FraudRule) {
    this.form = { name: rule.name, description: rule.description, target: rule.target,
                  logic: rule.logic, action: rule.action,
                  risk_level: rule.risk_level || 'High', reason: rule.reason, enabled: rule.enabled };
    this.formConditions = rule.conditions.length ? rule.conditions.map(c => ({ ...c })) : [this.blankCondition()];
    this.isEditing.set(true); this.editingId = rule.id;
    this.formError.set(''); this.showModal.set(true);
  }

  closeModal() { this.showModal.set(false); this.formError.set(''); }

  addCondition()             { this.formConditions = [...this.formConditions, this.blankCondition()]; }
  removeCondition(i: number) { this.formConditions = this.formConditions.filter((_, idx) => idx !== i); }

  onTargetChange() {
    const first = this.form.target === 'transaction' ? 'total_amount' : 'amount';
    this.formConditions = this.formConditions.map(c => ({ ...c, field: first }));
  }

  save() {
    if (!this.form.name.trim())         { this.formError.set('Name is required.'); return; }
    if (!this.formConditions.length)    { this.formError.set('At least one condition is required.'); return; }
    if (this.formConditions.some(c => !c.value.trim())) { this.formError.set('All condition values must be filled in.'); return; }

    const dto = { ...this.form, conditions: this.formConditions,
                  risk_level: this.form.action !== 'block' ? this.form.risk_level : null };

    if (this.isEditing() && this.editingId !== null) {
      this.fraudService.updateRule(this.editingId, dto).subscribe({
        next:  (u)   => { this.rules.update(l => l.map(r => r.id === this.editingId ? u : r)); this.closeModal(); },
        error: (err) => this.formError.set(err.error?.error || 'Failed to update.'),
      });
    } else {
      this.fraudService.createRule(dto).subscribe({
        next:  (rule) => { this.rules.update(l => [rule, ...l]); this.closeModal(); },
        error: (err)  => this.formError.set(err.error?.error || 'Failed to create.'),
      });
    }
  }

  toggle(rule: FraudRule) {
    this.fraudService.toggleRule(rule.id).subscribe({
      next: (u) => this.rules.update(l => l.map(r => r.id === rule.id ? u : r)),
    });
  }

  deleteRule(id: number) {
    this.fraudService.deleteRule(id).subscribe({
      next: () => this.rules.update(l => l.filter(r => r.id !== id)),
    });
  }

  runAnalysis() {
    this.analyzing.set(true);
    this.fraudService.analyze().subscribe({
      next: ({ results, ...summary }) => {
        this.results.set(results);
        this.lastAnalysis.set(summary);
        this.analyzing.set(false);
        this.activeTab.set('results');
      },
      error: () => { this.error.set('Analysis failed.'); this.analyzing.set(false); },
    });
  }

  allow(result: FraudResult) {
    this.fraudService.allowResult(result.id).subscribe({
      next: (entry) => {
        this.results.update(l => l.filter(r => r.id !== result.id));
        this.history.update(l => [entry, ...l]);
      },
    });
  }

  reject(result: FraudResult) {
    this.fraudService.rejectResult(result.id).subscribe({
      next: (entry) => {
        this.results.update(l => l.filter(r => r.id !== result.id));
        this.history.update(l => [entry, ...l]);
      },
    });
  }

  reopen(entry: FraudHistory) {
    this.fraudService.reopenHistory(entry.id).subscribe({
      next: (result) => {
        this.history.update(l => l.filter(h => h.id !== entry.id));
        this.results.update(l => [result, ...l]);
        this.activeTab.set('results');
      },
    });
  }

  clearResults() {
    this.fraudService.clearResults().subscribe({
      next: () => { this.results.set([]); this.lastAnalysis.set(null); },
    });
  }

  actionLabel(a: string)          { return ({ flag: 'Flagged', block: 'Blocked', risk: 'Risk Assigned' })[a] ?? a; }
  actionClass(a: string)          { return ({ flag: 'action-flag', block: 'action-block', risk: 'action-risk' })[a] ?? ''; }
  riskClass(l: string | null)     { return ({ Low: 'risk-low', Medium: 'risk-med', High: 'risk-high' })[l ?? ''] ?? ''; }
  conditionCount(r: FraudRule)    { return r.conditions.length; }
}
