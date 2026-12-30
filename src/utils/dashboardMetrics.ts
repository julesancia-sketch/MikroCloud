import type { HotspotLogEntry, SaleRecord, VoucherItem } from '../types/mikrotik';

export interface TrafficPoint {
  t: number;
  tx: number;
  rx: number;
}

export interface DailyRevenueBucket {
  isoDate: string;
  label: string;
  amount: number;
  count: number;
  isToday: boolean;
}

export interface StockBreakdown {
  total: number;
  available: number;
  activeOrUsed: number;
  expired: number;
  availablePct: number;
  activeOrUsedPct: number;
  expiredPct: number;
}

export interface TrafficSummary {
  latestTx: number;
  latestRx: number;
  peakTx: number;
  avgTx: number;
  avgRx: number;
  scaleMax: number;
}

const WEEKDAY_SHORT_FR = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];

/**
 * Computes a clean vertical chart ceiling from actual samples so low-traffic
 * traces fill the plot comfortably instead of sitting flattened near zero.
 */
export function computeTrafficSummary(
  samples: TrafficPoint[],
  fallbackTx = 0,
  fallbackRx = 0
): TrafficSummary {
  if (samples.length === 0) {
    const baseMax = Math.max(5, Math.ceil(Math.max(fallbackTx, fallbackRx) * 1.3));
    return {
      latestTx: fallbackTx,
      latestRx: fallbackRx,
      peakTx: fallbackTx,
      avgTx: fallbackTx,
      avgRx: fallbackRx,
      scaleMax: baseMax,
    };
  }

  const last = samples[samples.length - 1];
  const txValues = samples.map((s) => s.tx);
  const rxValues = samples.map((s) => s.rx);
  const peakTx = Math.max(...txValues);
  const peakAny = Math.max(peakTx, ...rxValues);
  const avgTx = txValues.reduce((sum, v) => sum + v, 0) / txValues.length;
  const avgRx = rxValues.reduce((sum, v) => sum + v, 0) / rxValues.length;

  // Choose a neat rounded ceiling just above the highest observed value
  const rawMax = Math.max(4, peakAny * 1.25);
  let scaleMax: number;
  if (rawMax <= 10) {
    scaleMax = Math.ceil(rawMax);
  } else if (rawMax <= 50) {
    scaleMax = Math.ceil(rawMax / 5) * 5;
  } else {
    scaleMax = Math.ceil(rawMax / 10) * 10;
  }

  return {
    latestTx: last.tx,
    latestRx: last.rx,
    peakTx,
    avgTx,
    avgRx,
    scaleMax,
  };
}

/**
 * Aggregates real sales records into a 7-day window ending at `now`.
 */
export function buildLast7DaysRevenue(
  sales: SaleRecord[],
  now: Date = new Date()
): DailyRevenueBucket[] {
  const buckets: DailyRevenueBucket[] = [];
  const todayUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));

  for (let offset = 6; offset >= 0; offset -= 1) {
    const d = new Date(todayUtc);
    d.setUTCDate(todayUtc.getUTCDate() - offset);
    const isoDate = d.toISOString().slice(0, 10);
    const label = offset === 0 ? 'Auj.' : WEEKDAY_SHORT_FR[d.getUTCDay()];
    buckets.push({
      isoDate,
      label,
      amount: 0,
      count: 0,
      isToday: offset === 0,
    });
  }

  const byDate = new Map(buckets.map((b) => [b.isoDate, b]));
  for (const sale of sales) {
    const dayKey = sale.soldAt.slice(0, 10);
    const target = byDate.get(dayKey);
    if (target) {
      target.amount += sale.amount;
      target.count += 1;
    }
  }

  return buckets;
}

/**
 * Computes voucher inventory distribution and percentage widths.
 */
export function computeStockBreakdown(vouchers: VoucherItem[]): StockBreakdown {
  const total = vouchers.length;
  if (total === 0) {
    return {
      total: 0,
      available: 0,
      activeOrUsed: 0,
      expired: 0,
      availablePct: 0,
      activeOrUsedPct: 0,
      expiredPct: 0,
    };
  }

  let available = 0;
  let activeOrUsed = 0;
  let expired = 0;

  for (const v of vouchers) {
    if (v.status === 'available') {
      available += 1;
    } else if (v.status === 'expired') {
      expired += 1;
    } else {
      activeOrUsed += 1;
    }
  }

  return {
    total,
    available,
    activeOrUsed,
    expired,
    availablePct: Math.round((available / total) * 100),
    activeOrUsedPct: Math.round((activeOrUsed / total) * 100),
    expiredPct: Math.round((expired / total) * 100),
  };
}

/**
 * Filters recent activity logs strictly for the active router, falling back to
 * a small empty array so unrelated zones never leak into the view.
 */
export function getRecentRouterLogs(
  logs: HotspotLogEntry[],
  routerId: string,
  limit = 6
): HotspotLogEntry[] {
  return logs.filter((entry) => entry.routerId === routerId).slice(0, limit);
}

/**
 * Clamps a hardware utilization percentage safely between 0 and 100.
 */
export function safePercent(used: number, total: number): number {
  if (!Number.isFinite(used) || !Number.isFinite(total) || total <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((used / total) * 100)));
}
