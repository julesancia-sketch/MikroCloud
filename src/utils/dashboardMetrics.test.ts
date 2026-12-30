import assert from 'node:assert/strict';
import test from 'node:test';
import type { HotspotLogEntry, SaleRecord, VoucherItem } from '../types/mikrotik';
import {
  buildLast7DaysRevenue,
  computeStockBreakdown,
  computeTrafficSummary,
  getRecentRouterLogs,
  safePercent,
} from './dashboardMetrics';

test('computeTrafficSummary scales low-traffic curves cleanly instead of flattening', () => {
  const summary = computeTrafficSummary([
    { t: 0, tx: 2, rx: 1 },
    { t: 1, tx: 4, rx: 2 },
    { t: 2, tx: 6, rx: 2.5 },
  ]);

  assert.equal(summary.latestTx, 6);
  assert.equal(summary.latestRx, 2.5);
  assert.equal(summary.peakTx, 6);
  assert.equal(summary.avgTx, 4);
  assert.equal(summary.scaleMax, 8);
});

test('computeTrafficSummary rounds high traffic ceilings to multiples of 10', () => {
  const summary = computeTrafficSummary([
    { t: 0, tx: 40, rx: 12 },
    { t: 1, tx: 64, rx: 18 },
  ]);

  assert.equal(summary.scaleMax, 80);
});

test('buildLast7DaysRevenue aggregates matching sales into 7 buckets ending today', () => {
  const now = new Date('2026-12-30T12:00:00Z');
  const sales: SaleRecord[] = [
    {
      id: 's1',
      routerId: 'r1',
      profileId: 'p1',
      profileName: '1h',
      voucherCode: 'ABC',
      comment: 'lot-1',
      amount: 500,
      soldAt: '2026-12-30T08:15:00Z',
      channel: 'cash',
    },
    {
      id: 's2',
      routerId: 'r1',
      profileId: 'p2',
      profileName: '24h',
      voucherCode: 'DEF',
      comment: 'lot-1',
      amount: 2000,
      soldAt: '2026-12-30T10:30:00Z',
      channel: 'mobile-money',
    },
    {
      id: 's3',
      routerId: 'r1',
      profileId: 'p1',
      profileName: '1h',
      voucherCode: 'GHI',
      comment: 'lot-1',
      amount: 1000,
      soldAt: '2026-12-27T14:00:00Z',
      channel: 'voucher',
    },
    {
      id: 's4',
      routerId: 'r1',
      profileId: 'p1',
      profileName: '1h',
      voucherCode: 'OLD',
      comment: 'lot-old',
      amount: 9999,
      soldAt: '2026-12-10T09:00:00Z',
      channel: 'cash',
    },
  ];

  const buckets = buildLast7DaysRevenue(sales, now);
  assert.equal(buckets.length, 7);
  assert.equal(buckets[6].isToday, true);
  assert.equal(buckets[6].label, 'Auj.');
  assert.equal(buckets[6].amount, 2500);
  assert.equal(buckets[6].count, 2);
  assert.equal(buckets[3].isoDate, '2026-12-27');
  assert.equal(buckets[3].amount, 1000);
});

test('computeStockBreakdown counts available, active/used, and expired vouchers', () => {
  const vouchers = [
    { status: 'available' },
    { status: 'available' },
    { status: 'active' },
    { status: 'expired' },
  ] as VoucherItem[];

  const breakdown = computeStockBreakdown(vouchers);
  assert.equal(breakdown.total, 4);
  assert.equal(breakdown.available, 2);
  assert.equal(breakdown.activeOrUsed, 1);
  assert.equal(breakdown.expired, 1);
  assert.equal(breakdown.availablePct, 50);
  assert.equal(breakdown.activeOrUsedPct, 25);
  assert.equal(breakdown.expiredPct, 25);
});

test('getRecentRouterLogs strictly filters by routerId and respects limit', () => {
  const logs = [
    { id: '1', routerId: 'r1', time: '10:00', user: 'u1', ipAddress: '10.0.0.1', event: 'a', level: 'info' },
    { id: '2', routerId: 'r2', time: '10:01', user: 'u2', ipAddress: '10.0.0.2', event: 'b', level: 'info' },
    { id: '3', routerId: 'r1', time: '10:02', user: 'u3', ipAddress: '10.0.0.3', event: 'c', level: 'info' },
  ] as HotspotLogEntry[];

  const filtered = getRecentRouterLogs(logs, 'r1', 1);
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].id, '1');
});

test('safePercent clamps bounds and handles zero denominators', () => {
  assert.equal(safePercent(0, 0), 0);
  assert.equal(safePercent(150, 100), 100);
  assert.equal(safePercent(-10, 100), 0);
  assert.equal(safePercent(64, 128), 50);
});
