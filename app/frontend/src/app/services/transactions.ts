import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface TransactionItem {
  item: string;
  price: number;
  price_per_item: number;
  quantity: number;
}

export interface Transaction {
  id: string;
  items: TransactionItem[];
  phone: string;
  store: string;
  date: string;
}

export interface CreateTransactionDto {
  items: TransactionItem[];
  phone: string;
  store: string;
  date: string;
}

@Injectable({ providedIn: 'root' })
export class TransactionsService {
  private readonly apiUrl = `${environment.apiUrl}/api/transactions`;

  constructor(private http: HttpClient) {}

  getAll(): Observable<Transaction[]> {
    return this.http.get<Transaction[]>(this.apiUrl);
  }

  create(dto: CreateTransactionDto): Observable<Transaction> {
    return this.http.post<Transaction>(this.apiUrl, dto);
  }

  update(id: string, dto: CreateTransactionDto): Observable<Transaction> {
    return this.http.put<Transaction>(`${this.apiUrl}/${id}`, dto);
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }
}
