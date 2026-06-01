import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface FraudCondition {
  field: string;
  operator: string;
  value: string;
}

export interface FraudRule {
  id: number;
  name: string;
  description: string;
  enabled: boolean;
  target: 'transaction' | 'transfer';
  conditions: FraudCondition[];
  logic: 'AND' | 'OR';
  action: 'flag' | 'block' | 'risk';
  risk_level: string | null;
  reason: string;
  created_at: string;
}

export interface FraudResult {
  id: number;
  rule_id: number;
  rule_name: string;
  target: string;
  record_id: string;
  action: string;
  risk_level: string | null;
  reason: string;
  detected_at: string;
}

export interface FraudHistory {
  id: number;
  original_result_id: number;
  rule_id: number;
  rule_name: string;
  target: string;
  record_id: string;
  action: string;
  risk_level: string | null;
  reason: string;
  decision: 'allowed' | 'rejected';
  decided_at: string;
  detected_at: string;
}

export interface AnalyzeResponse {
  analyzed: number;
  flagged: number;
  blocked: number;
  risked: number;
  total: number;
  results: FraudResult[];
}

export type CreateFraudRuleDto = Omit<FraudRule, 'id' | 'created_at'>;

export interface FlagPersonDto {
  email: string;
  action: 'flag' | 'block' | 'risk';
  risk_level: string;
  reason: string;
}

export interface FlagPersonResponse {
  person_name: string;
  email: string;
  transactions_flagged: number;
  transfers_flagged: number;
  already_pending: number;
  total: number;
  results: FraudResult[];
}

@Injectable({ providedIn: 'root' })
export class FraudService {
  private readonly base = `${environment.apiUrl}/api/fraud`;
  constructor(private http: HttpClient) {}

  getRules(): Observable<FraudRule[]> {
    return this.http.get<FraudRule[]>(`${this.base}/rules`);
  }

  createRule(dto: CreateFraudRuleDto): Observable<FraudRule> {
    return this.http.post<FraudRule>(`${this.base}/rules`, dto);
  }

  updateRule(id: number, dto: CreateFraudRuleDto): Observable<FraudRule> {
    return this.http.put<FraudRule>(`${this.base}/rules/${id}`, dto);
  }

  toggleRule(id: number): Observable<FraudRule> {
    return this.http.patch<FraudRule>(`${this.base}/rules/${id}/toggle`, {});
  }

  deleteRule(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/rules/${id}`);
  }

  analyze(): Observable<AnalyzeResponse> {
    return this.http.post<AnalyzeResponse>(`${this.base}/analyze`, {});
  }

  getResults(): Observable<FraudResult[]> {
    return this.http.get<FraudResult[]>(`${this.base}/results`);
  }

  allowResult(id: number): Observable<FraudHistory> {
    return this.http.post<FraudHistory>(`${this.base}/results/${id}/allow`, {});
  }

  rejectResult(id: number): Observable<FraudHistory> {
    return this.http.post<FraudHistory>(`${this.base}/results/${id}/reject`, {});
  }

  getHistory(): Observable<FraudHistory[]> {
    return this.http.get<FraudHistory[]>(`${this.base}/history`);
  }

  reopenHistory(id: number): Observable<FraudResult> {
    return this.http.post<FraudResult>(`${this.base}/history/${id}/reopen`, {});
  }

  clearResults(): Observable<void> {
    return this.http.delete<void>(`${this.base}/results`);
  }

  flagPerson(dto: FlagPersonDto): Observable<FlagPersonResponse> {
    return this.http.post<FlagPersonResponse>(`${this.base}/flag-person`, dto);
  }
}
