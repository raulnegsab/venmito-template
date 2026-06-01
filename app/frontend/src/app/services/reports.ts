import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface PromotionTrendsSummary {
  total: number;
  responded: number;
  converted: number;
  linked: number;
  revenue: number;
}

export interface CampaignRow {
  promotion: string;
  sent: number;
  responded: number;
  converted: number;
  revenue: number;
}

export interface TopItem {
  item: string;
  quantity: number;
  revenue: number;
  orders: number;
}

export interface PromotionTrendsReport {
  summary: PromotionTrendsSummary;
  byPromotion: CampaignRow[];
  topItems: TopItem[];
}

export interface QuarterlyItem {
  rank: number;
  item: string;
  quantity: number;
  orders: number;
  revenue: number;
}

export interface QuarterData {
  quarter: string;
  year: number;
  q: number;
  total_revenue: number;
  total_transactions: number;
  items: QuarterlyItem[];
}

export interface QuarterlyItemsReport {
  quarters: QuarterData[];
}

export interface AgeGroupItem {
  rank: number;
  item: string;
  quantity: number;
  orders: number;
  revenue: number;
}

export interface AgeGroupData {
  group: string;
  total_revenue: number;
  total_orders: number;
  items: AgeGroupItem[];
}

export interface AgeYearData {
  year: number;
  ageGroups: AgeGroupData[];
}

export interface StoreMonthCell {
  best_item: string;
  revenue: number;
  quantity: number;
  orders: number;
}

export interface MonthStoreData {
  month: number;
  month_name: string;
  by_store: Record<string, StoreMonthCell>;
}

export interface BestSellerYear {
  year: number;
  stores: string[];
  months: MonthStoreData[];
}

export interface BestSellerByStoreReport {
  years: BestSellerYear[];
}

export interface BilateralPerson {
  person_id: string;
  name: string;
  email: string;
  known: boolean;
  sent_count: number;
  sent_total: number;
  received_count: number;
  received_total: number;
  total_count: number;
  total_volume: number;
  net_flow: number;
}

export interface BilateralSummary {
  bilateral_count: number;
  total_participants: number;
  total_transfers: number;
  total_volume: number;
}

export interface TransferActivityReport {
  people: BilateralPerson[];
  summary: BilateralSummary;
}

export interface ItemPopularityByAgeReport {
  years: AgeYearData[];
  total_linked: number;
}

@Injectable({ providedIn: 'root' })
export class ReportsService {
  private readonly base = `${environment.apiUrl}/api/reports`;
  constructor(private http: HttpClient) {}

  getPromotionTrends(): Observable<PromotionTrendsReport> {
    return this.http.get<PromotionTrendsReport>(`${this.base}/promotion-trends`);
  }

  getQuarterlyItems(): Observable<QuarterlyItemsReport> {
    return this.http.get<QuarterlyItemsReport>(`${this.base}/quarterly-items`);
  }

  getItemPopularityByAge(): Observable<ItemPopularityByAgeReport> {
    return this.http.get<ItemPopularityByAgeReport>(`${this.base}/item-popularity-by-age`);
  }

  getBestSellerByStore(): Observable<BestSellerByStoreReport> {
    return this.http.get<BestSellerByStoreReport>(`${this.base}/best-seller-by-store`);
  }

  getTransferActivity(from?: string, to?: string): Observable<TransferActivityReport> {
    const params: Record<string, string> = {};
    if (from) params['from'] = from;
    if (to)   params['to']   = to;
    return this.http.get<TransferActivityReport>(`${this.base}/transfer-activity`, { params });
  }
}
