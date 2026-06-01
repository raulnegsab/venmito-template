import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface Promotion {
  id: string;
  client_email: string;
  telephone: string;
  promotion: string;
  responded: 'Pending' | 'Yes' | 'No';
  promotion_date: string;
}

export interface CreatePromotionDto {
  client_email: string;
  telephone: string;
  promotion: string;
  responded: string;
  promotion_date: string;
}

@Injectable({ providedIn: 'root' })
export class PromotionsService {
  private readonly apiUrl = `${environment.apiUrl}/api/promotions`;

  constructor(private http: HttpClient) {}

  getAll(): Observable<Promotion[]> {
    return this.http.get<Promotion[]>(this.apiUrl);
  }

  create(dto: CreatePromotionDto): Observable<Promotion> {
    return this.http.post<Promotion>(this.apiUrl, dto);
  }

  update(id: string, dto: CreatePromotionDto): Observable<Promotion> {
    return this.http.put<Promotion>(`${this.apiUrl}/${id}`, dto);
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }
}
