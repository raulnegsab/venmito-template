import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';

interface ReportCard {
  id: string;
  title: string;
  description: string;
  route: string;
  tag: string;
}

@Component({
  selector: 'app-reports',
  imports: [CommonModule, RouterLink],
  templateUrl: './reports.html',
  styleUrl: './reports.scss',
})
export class Reports {
  readonly cards: ReportCard[] = [
    {
      id: 'promotion-trends',
      title: 'Promotion Sales Trends',
      description: 'See which campaigns drove transactions, response and conversion rates, and the top items sold after each promotion.',
      route: '/reports/promotion-trends',
      tag: 'Promotions · Transactions',
    },
    {
      id: 'quarterly-item-performance',
      title: 'Quarterly Item Performance',
      description: 'Rank best-selling items by revenue for each quarter — spot seasonal trends and top performers over time.',
      route: '/reports/quarterly-item-performance',
      tag: 'Transactions · Quarters',
    },
    {
      id: 'item-popularity-by-age',
      title: 'Item Popularity by Age Group',
      description: 'See which items each age group buys most, broken down by year. Links transactions to people via phone number and date of birth.',
      route: '/reports/item-popularity-by-age',
      tag: 'Transactions · People · Age',
    },
    {
      id: 'best-seller-by-store',
      title: 'Best Seller by Store',
      description: 'Monthly matrix showing the top-revenue item at each store, for every month across each year.',
      route: '/reports/best-seller-by-store',
      tag: 'Transactions · Stores · Monthly',
    },
    {
      id: 'transfer-activity',
      title: 'Bilateral Transfer Activity',
      description: 'People who both send and receive transfers, ranked by total activity with a visual breakdown of their send/receive balance and net flow.',
      route: '/reports/transfer-activity',
      tag: 'Transfers · People',
    },
  ];
}
