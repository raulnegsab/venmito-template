import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface Transfer {
  id: string;
  sender_id: string;
  recipient_id: string;
  amount: number;
  date: string;
  sender_email: string | null;
  recipient_email: string | null;
}

export interface CreateTransferDto {
  sender_id: string;
  recipient_id: string;
  amount: number;
  date: string;
}

@Injectable({ providedIn: 'root' })
export class TransfersService {
  private readonly apiUrl = `${environment.apiUrl}/api/transfers`;

  constructor(private http: HttpClient) {}

  getAll(): Observable<Transfer[]> {
    return this.http.get<Transfer[]>(this.apiUrl);
  }

  create(dto: CreateTransferDto): Observable<Transfer> {
    return this.http.post<Transfer>(this.apiUrl, dto);
  }

  update(id: string, dto: CreateTransferDto): Observable<Transfer> {
    return this.http.put<Transfer>(`${this.apiUrl}/${id}`, dto);
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }
}
