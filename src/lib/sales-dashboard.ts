export type SalesData = {
  generated_at: string;
  today: { orders: number; gmv: number; ei_revenue: number };
  pending: { orders: number; value: number };
  to_deliver: number;
  gmv_30d: number;
  ei_revenue_30d: number;
  payouts_open: number;
  by_status: Record<string, number>;
  series_14d: { day: string; gmv: number; orders: number }[];
  top_sellers: { store_name: string; orders: number; gmv: number }[];
};

export type RecentOrder = { number: string; status: string; total_kz: number; created_at: string; paid_at: string | null; stores: string | null };

export const ORDER_STATUSES = ['pending_payment', 'paid', 'delivered', 'cancelled', 'expired', 'refunded'] as const;
