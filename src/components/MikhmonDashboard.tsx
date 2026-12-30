import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Cpu,
  ExternalLink,
  HardDrive,
  Layers,
  Pause,
  Play,
  Plus,
  Printer,
  Router,
  Thermometer,
  Ticket,
  Users,
  Wifi,
} from 'lucide-react';
import { formatMoney } from '../data/seedData';
import type {
  ActiveNavSection,
  ActiveSession,
  CurrencyCode,
  HotspotLogEntry,
  HotspotProfile,
  MikroTikRouter,
  SaleRecord,
  VoucherItem,
} from '../types/mikrotik';
import {
  buildLast7DaysRevenue,
  computeStockBreakdown,
  computeTrafficSummary,
  getRecentRouterLogs,
  safePercent,
  type TrafficPoint,
} from '../utils/dashboardMetrics';

interface MikhmonDashboardProps {
  router: MikroTikRouter;
  profiles?: HotspotProfile[];
  sessions: ActiveSession[];
  vouchers: VoucherItem[];
  sales: SaleRecord[];
  logs: HotspotLogEntry[];
  currency: CurrencyCode;
  onNavigate: (sec: ActiveNavSection) => void;
  onOpenWebfig: (router: MikroTikRouter) => void;
}

const CHART_W = 620;
const CHART_H = 196;
const PAD_LEFT = 42;
const PAD_RIGHT = 12;
const PAD_TOP = 14;
const PAD_BOTTOM = 24;

function buildSmoothPath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M${points[0].x.toFixed(1)},${points[0].y.toFixed(1)}`;

  let d = `M${points[0].x.toFixed(1)},${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;

    d += ` C${cp1x.toFixed(1)},${cp1y.toFixed(1)} ${cp2x.toFixed(1)},${cp2y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`;
  }
  return d;
}

function buildInitialSamples(router: MikroTikRouter): TrafficPoint[] {
  const baseTx = router.txMbps > 0 ? router.txMbps : 3.2;
  const baseRx = router.rxMbps > 0 ? router.rxMbps : 1.4;
  return Array.from({ length: 20 }, (_, i) => ({
    t: i,
    tx: Math.max(0.8, baseTx + Math.sin(i * 0.62) * (baseTx * 0.34) + ((i * 7) % 5) * 0.18 - 0.3),
    rx: Math.max(0.4, baseRx + Math.cos(i * 0.54) * (baseRx * 0.28) + ((i * 3) % 3) * 0.12 - 0.1),
  }));
}

export function MikhmonDashboard({
  router,
  profiles = [],
  sessions,
  vouchers,
  sales,
  logs,
  currency,
  onNavigate,
  onOpenWebfig,
}: MikhmonDashboardProps) {
  const [samples, setSamples] = useState<TrafficPoint[]>(() => buildInitialSamples(router));
  const [isPaused, setIsPaused] = useState(false);

  // Reset traffic trace cleanly when switching active Wi-Fi zone
  useEffect(() => {
    setSamples(buildInitialSamples(router));
  }, [router.id, router.txMbps, router.rxMbps]);

  useEffect(() => {
    if (isPaused) return;
    const id = window.setInterval(() => {
      setSamples((prev) => {
        const last = prev[prev.length - 1];
        const baseTx = router.txMbps > 0 ? router.txMbps : 3.2;
        const baseRx = router.rxMbps > 0 ? router.rxMbps : 1.4;
        const jitterTx = (Math.random() - 0.48) * Math.max(1.2, baseTx * 0.45);
        const jitterRx = (Math.random() - 0.48) * Math.max(0.6, baseRx * 0.38);
        const nextTx = Math.max(0.6, Math.min(180, baseTx + jitterTx));
        const nextRx = Math.max(0.3, Math.min(80, baseRx + jitterRx));
        return [...prev.slice(1), { t: (last?.t ?? 0) + 1, tx: nextTx, rx: nextRx }];
      });
    }, 2400);
    return () => window.clearInterval(id);
  }, [isPaused, router.txMbps, router.rxMbps]);

  const routerSessions = useMemo(
    () => sessions.filter((s) => s.routerId === router.id),
    [sessions, router.id]
  );
  const routerVouchers = useMemo(
    () => vouchers.filter((v) => v.routerId === router.id),
    [vouchers, router.id]
  );
  const routerSales = useMemo(
    () => sales.filter((s) => s.routerId === router.id),
    [sales, router.id]
  );
  const routerProfiles = useMemo(
    () => profiles.filter((p) => p.routerId === 'all' || p.routerId === router.id),
    [profiles, router.id]
  );
  const recentLogs = useMemo(
    () => getRecentRouterLogs(logs, router.id, 6),
    [logs, router.id]
  );

  const stock = useMemo(() => computeStockBreakdown(routerVouchers), [routerVouchers]);
  const weeklyRevenue = useMemo(() => buildLast7DaysRevenue(routerSales), [routerSales]);
  const weeklyTotal = useMemo(
    () => weeklyRevenue.reduce((sum, b) => sum + b.amount, 0),
    [weeklyRevenue]
  );
  const weeklyMax = Math.max(1, ...weeklyRevenue.map((b) => b.amount));
  const todayBucket = weeklyRevenue[weeklyRevenue.length - 1];
  const todayTotal = todayBucket?.amount ?? 0;
  const totalRevenue = useMemo(
    () => routerSales.reduce((sum, s) => sum + s.amount, 0),
    [routerSales]
  );

  const traffic = useMemo(
    () => computeTrafficSummary(samples, router.txMbps, router.rxMbps),
    [samples, router.txMbps, router.rxMbps]
  );

  const plotW = CHART_W - PAD_LEFT - PAD_RIGHT;
  const plotH = CHART_H - PAD_TOP - PAD_BOTTOM;

  const toCoords = (key: 'tx' | 'rx') =>
    samples.map((s, idx) => {
      const ratioX = samples.length > 1 ? idx / (samples.length - 1) : 1;
      const ratioY = Math.min(1, Math.max(0, s[key] / traffic.scaleMax));
      return {
        x: PAD_LEFT + ratioX * plotW,
        y: PAD_TOP + plotH - ratioY * plotH,
      };
    });

  const txPoints = toCoords('tx');
  const rxPoints = toCoords('rx');
  const txLine = buildSmoothPath(txPoints);
  const rxLine = buildSmoothPath(rxPoints);
  const baselineY = PAD_TOP + plotH;
  const txArea = txPoints.length
    ? `${txLine} L${txPoints[txPoints.length - 1].x.toFixed(1)},${baselineY} L${txPoints[0].x.toFixed(1)},${baselineY} Z`
    : '';
  const rxArea = rxPoints.length
    ? `${rxLine} L${rxPoints[rxPoints.length - 1].x.toFixed(1)},${baselineY} L${rxPoints[0].x.toFixed(1)},${baselineY} Z`
    : '';

  const lastTxPt = txPoints[txPoints.length - 1];
  const lastRxPt = rxPoints[rxPoints.length - 1];

  const yTicks = [1, 0.66, 0.33, 0].map((ratio) => ({
    ratio,
    value: traffic.scaleMax * ratio,
    y: PAD_TOP + plotH * (1 - ratio),
  }));

  const freeRamMb = Math.max(0, router.ramTotalMb - router.ramUsedMb);
  const ramPct = safePercent(router.ramUsedMb, router.ramTotalMb);
  const hddUsedMb = Math.max(0, router.hddTotalMb - router.hddFreeMb);
  const hddPct = safePercent(hddUsedMb, router.hddTotalMb);
  const cpuPct = safePercent(router.cpuLoad, 100);
  const wifiTotal = router.wifi5GhzClients + router.wifi2GhzClients;
  const wifi5Pct = wifiTotal > 0 ? Math.round((router.wifi5GhzClients / wifiTotal) * 100) : 0;

  const vpnLabel =
    router.vpnProtocol === 'wireguard'
      ? 'WireGuard'
      : router.vpnProtocol === 'openvpn'
        ? 'OpenVPN'
        : 'L2TP/IPsec';

  return (
    <div className="space-y-6">
      {/* Zone Overview Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Zone Wi-Fi active <span aria-hidden="true">·</span> {router.siteLocation}{' '}
            <span aria-hidden="true">·</span>{' '}
            <span className="font-mono text-slate-700 dark:text-slate-300">{router.vpnIp}</span>
          </p>
          <h2 className="mt-1 font-display text-2xl font-bold text-slate-900 sm:text-[26px] dark:text-slate-100">
            {router.name}
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-mono">{router.hotspotDns}</span>{' '}
            <span aria-hidden="true">·</span> RouterOS v{router.rosVersion}{' '}
            <span aria-hidden="true">·</span> {vpnLabel}{' '}
            <span aria-hidden="true">·</span> Uptime{' '}
            <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
              {router.uptime}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onOpenWebfig(router)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Accès distant
          </button>
          <button
            type="button"
            onClick={() => onNavigate('generate')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0D625C] whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            Générer des tickets
          </button>
        </div>
      </div>

      {/* Primary KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => onNavigate('active')}
          className="group flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 text-left transition-colors hover:border-[#0F766E]/50 dark:border-slate-800 dark:bg-[#111720] dark:hover:border-teal-500/50"
        >
          <div className="flex w-full items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Clients connectés
            </span>
            <Wifi className="h-4 w-4 text-[#0F766E] dark:text-teal-400" />
          </div>
          <p className="mt-3 font-mono text-2xl font-bold tabular-nums text-slate-900 sm:text-[28px] dark:text-slate-100">
            {router.activeUsers}
          </p>
          <div className="mt-2.5 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>
              {router.wifi5GhzClients} en 5 GHz · {router.wifi2GhzClients} en 2.4 GHz
            </span>
            {wifiTotal > 0 && (
              <span className="font-mono text-[11px] font-medium text-[#0F766E] dark:text-teal-400">
                {wifi5Pct}%
              </span>
            )}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('users')}
          className="group flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 text-left transition-colors hover:border-[#0F766E]/50 dark:border-slate-800 dark:bg-[#111720] dark:hover:border-teal-500/50"
        >
          <div className="flex w-full items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Tickets disponibles
            </span>
            <Ticket className="h-4 w-4 text-slate-500 dark:text-slate-400" />
          </div>
          <p className="mt-3 font-mono text-2xl font-bold tabular-nums text-slate-900 sm:text-[28px] dark:text-slate-100">
            {stock.available}
          </p>
          <div className="mt-2.5 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>
              {stock.total} au total · {routerSessions.length} actives
            </span>
            {stock.total > 0 && (
              <span className="font-mono text-[11px] font-medium text-slate-700 dark:text-slate-300">
                {stock.availablePct}%
              </span>
            )}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('reports')}
          className="group flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 text-left transition-colors hover:border-[#0F766E]/50 dark:border-slate-800 dark:bg-[#111720] dark:hover:border-teal-500/50"
        >
          <div className="flex w-full items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Recettes du jour
            </span>
            <ArrowUpRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#0F766E]" />
          </div>
          <p className="mt-3 font-mono text-2xl font-bold tabular-nums text-slate-900 sm:text-[28px] dark:text-slate-100">
            {formatMoney(todayTotal, currency)}
          </p>
          <p className="mt-2.5 text-xs text-slate-500 dark:text-slate-400">
            Cumul total :{' '}
            <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
              {formatMoney(totalRevenue, currency)}
            </span>
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('vouchers')}
          className="group flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 text-left transition-colors hover:border-[#0F766E]/50 dark:border-slate-800 dark:bg-[#111720] dark:hover:border-teal-500/50"
        >
          <div className="flex w-full items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Débit instantané
            </span>
            <Activity className="h-4 w-4 text-[#0F766E] dark:text-teal-400" />
          </div>
          <p className="mt-3 font-mono text-2xl font-bold tabular-nums text-slate-900 sm:text-[28px] dark:text-slate-100">
            {traffic.latestTx.toFixed(1)}{' '}
            <span className="text-sm font-medium text-slate-400">Mbps</span>
          </p>
          <p className="mt-2.5 text-xs text-slate-500 dark:text-slate-400">
            Rx {traffic.latestRx.toFixed(1)} Mbps <span aria-hidden="true">·</span> Pic{' '}
            <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
              {traffic.peakTx.toFixed(1)}
            </span>
          </p>
        </button>
      </div>

      {/* Primary Visual Split: Live Traffic Chart + 7-day Revenue */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <section className="flex flex-col rounded-2xl border border-slate-200/80 bg-white p-6 lg:col-span-7 dark:border-slate-800 dark:bg-[#111720]">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Trafic de la zone
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Interface <span className="font-mono">{router.hotspotInterface}</span>{' '}
                <span aria-hidden="true">·</span> Moy. Tx{' '}
                <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                  {traffic.avgTx.toFixed(1)} Mbps
                </span>
              </p>
            </div>

            <div className="flex items-center gap-4">
              <div className="flex items-center gap-3.5 font-mono text-xs font-medium tabular-nums">
                <span className="inline-flex items-center gap-1.5 text-[#0F766E] dark:text-teal-400">
                  <span className="h-2 w-2 rounded-full bg-[#0F766E] dark:bg-teal-400" />
                  Tx {traffic.latestTx.toFixed(1)}
                </span>
                <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                  <span className="h-2 w-2 rounded-full bg-slate-400 dark:bg-slate-500" />
                  Rx {traffic.latestRx.toFixed(1)}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setIsPaused((p) => !p)}
                aria-label={isPaused ? 'Reprendre le suivi du trafic' : 'Mettre en pause le trafic'}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-600 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                {isPaused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
                <span>{isPaused ? 'Reprendre' : 'Direct'}</span>
              </button>
            </div>
          </div>

          <div className="mt-4 flex-1 overflow-hidden">
            <svg
              viewBox={`0 0 ${CHART_W} ${CHART_H}`}
              className="h-52 w-full"
              role="img"
              aria-label="Graphique de trafic descendant et montant de la zone Wi-Fi"
            >
              <defs>
                <linearGradient id="wzTxGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0F766E" stopOpacity="0.22" />
                  <stop offset="100%" stopColor="#0F766E" stopOpacity="0.01" />
                </linearGradient>
                <linearGradient id="wzRxGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#64748B" stopOpacity="0.16" />
                  <stop offset="100%" stopColor="#64748B" stopOpacity="0.01" />
                </linearGradient>
              </defs>

              {yTicks.map((tick) => (
                <g key={tick.ratio}>
                  <line
                    x1={PAD_LEFT}
                    y1={tick.y}
                    x2={CHART_W - PAD_RIGHT}
                    y2={tick.y}
                    stroke="currentColor"
                    className={
                      tick.ratio === 0
                        ? 'text-slate-200 dark:text-slate-700'
                        : 'text-slate-100 dark:text-slate-800/90'
                    }
                    strokeWidth="1"
                    strokeDasharray={tick.ratio === 0 ? undefined : '4 4'}
                  />
                  <text
                    x={PAD_LEFT - 8}
                    y={tick.y + 3.5}
                    textAnchor="end"
                    className="fill-slate-400 font-mono text-[10px] tabular-nums dark:fill-slate-500"
                  >
                    {tick.value >= 10 ? Math.round(tick.value) : tick.value.toFixed(1)}
                  </text>
                </g>
              ))}

              <text
                x={PAD_LEFT}
                y={CHART_H - 6}
                className="fill-slate-400 font-mono text-[10px] dark:fill-slate-500"
              >
                -45s
              </text>
              <text
                x={PAD_LEFT + plotW / 2}
                y={CHART_H - 6}
                textAnchor="middle"
                className="fill-slate-400 font-mono text-[10px] dark:fill-slate-500"
              >
                -22s
              </text>
              <text
                x={CHART_W - PAD_RIGHT}
                y={CHART_H - 6}
                textAnchor="end"
                className="fill-slate-400 font-mono text-[10px] dark:fill-slate-500"
              >
                Maintenant
              </text>

              <path d={txArea} fill="url(#wzTxGrad)" />
              <path d={rxArea} fill="url(#wzRxGrad)" />
              <path
                d={txLine}
                fill="none"
                stroke="#0F766E"
                strokeWidth="2.2"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              <path
                d={rxLine}
                fill="none"
                stroke="#64748B"
                strokeWidth="1.7"
                strokeLinejoin="round"
                strokeLinecap="round"
              />

              {lastTxPt && (
                <circle
                  cx={lastTxPt.x}
                  cy={lastTxPt.y}
                  r="4"
                  fill="#0F766E"
                  className="stroke-white dark:stroke-[#111720]"
                  strokeWidth="1.8"
                />
              )}
              {lastRxPt && (
                <circle
                  cx={lastRxPt.x}
                  cy={lastRxPt.y}
                  r="3.2"
                  fill="#64748B"
                  className="stroke-white dark:stroke-[#111720]"
                  strokeWidth="1.8"
                />
              )}
            </svg>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3.5 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
            <span>
              Winbox :{' '}
              <span className="font-mono text-slate-800 dark:text-slate-200">
                {router.domainBase}:{router.winboxPublicPort}
              </span>
            </span>
            <button
              type="button"
              onClick={() => onNavigate('system')}
              className="font-semibold text-[#0F766E] hover:underline dark:text-teal-400"
            >
              Gérer le routeur &amp; VPN →
            </button>
          </div>
        </section>

        <section className="flex flex-col rounded-2xl border border-slate-200/80 bg-white p-6 lg:col-span-5 dark:border-slate-800 dark:bg-[#111720]">
          <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Recettes sur 7 jours
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Ventes enregistrées sur cette zone
              </p>
            </div>
            <span className="font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {formatMoney(weeklyTotal, currency)}
            </span>
          </div>

          <div className="mt-5 flex flex-1 flex-col justify-end">
            <div className="grid h-40 grid-cols-7 items-end gap-2.5">
              {weeklyRevenue.map((day) => {
                const heightPct =
                  day.amount > 0 ? Math.max(12, Math.round((day.amount / weeklyMax) * 100)) : 4;
                return (
                  <div
                    key={day.isoDate}
                    className="flex h-full flex-col items-center justify-end gap-2"
                    title={`${day.isoDate} : ${formatMoney(day.amount, currency)} (${day.count} vente${day.count > 1 ? 's' : ''})`}
                  >
                    <div className="flex w-full flex-1 items-end justify-center">
                      <div
                        style={{ height: `${heightPct}%` }}
                        className={`w-full max-w-[30px] rounded-t-lg transition-all ${
                          day.amount === 0
                            ? 'bg-slate-100 dark:bg-slate-800'
                            : day.isToday
                              ? 'bg-[#0F766E] dark:bg-teal-500'
                              : 'bg-teal-700/35 dark:bg-teal-500/40'
                        }`}
                      />
                    </div>
                    <span
                      className={`font-mono text-[11px] tabular-nums ${
                        day.isToday
                          ? 'font-semibold text-[#0F766E] dark:text-teal-400'
                          : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {day.label}
                    </span>
                  </div>
                );
              })}
            </div>

            {weeklyTotal === 0 && (
              <p className="mt-4 text-center text-xs text-slate-500 dark:text-slate-400">
                Aucune vente cette semaine pour l’instant.
              </p>
            )}
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3.5 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
            <span>
              {todayBucket?.count ?? 0} vente{(todayBucket?.count ?? 0) > 1 ? 's' : ''} aujourd’hui
            </span>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="font-semibold text-[#0F766E] hover:underline dark:text-teal-400"
            >
              Détail des ventes →
            </button>
          </div>
        </section>
      </div>

      {/* Secondary Operational Row: Ticket Stock & Quick Actions + Recent Activity */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <section className="flex flex-col rounded-2xl border border-slate-200/80 bg-white p-6 lg:col-span-6 dark:border-slate-800 dark:bg-[#111720]">
          <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Stock de tickets &amp; raccourcis
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {routerProfiles.length} forfait{routerProfiles.length > 1 ? 's' : ''} configuré
                {routerProfiles.length > 1 ? 's' : ''} sur cette zone
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('users')}
              className="text-xs font-semibold text-[#0F766E] hover:underline dark:text-teal-400"
            >
              Voir le stock
            </button>
          </div>

          <div className="mt-4">
            <div className="flex h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              {stock.total > 0 && (
                <>
                  <div
                    style={{ width: `${stock.availablePct}%` }}
                    className="h-full bg-[#0F766E] dark:bg-teal-500"
                  />
                  <div
                    style={{ width: `${stock.activeOrUsedPct}%` }}
                    className="h-full bg-sky-500/80"
                  />
                  <div
                    style={{ width: `${stock.expiredPct}%` }}
                    className="h-full bg-slate-400 dark:bg-slate-600"
                  />
                </>
              )}
            </div>

            <div className="mt-3 grid grid-cols-3 gap-3 text-xs">
              <div>
                <p className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                  <span className="h-2 w-2 rounded-full bg-[#0F766E] dark:bg-teal-500" />
                  Disponibles
                </p>
                <p className="mt-1 font-mono text-base font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                  {stock.available}
                </p>
              </div>
              <div>
                <p className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                  <span className="h-2 w-2 rounded-full bg-sky-500/80" />
                  Actifs
                </p>
                <p className="mt-1 font-mono text-base font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                  {stock.activeOrUsed}
                </p>
              </div>
              <div>
                <p className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                  <span className="h-2 w-2 rounded-full bg-slate-400 dark:bg-slate-600" />
                  Expirés
                </p>
                <p className="mt-1 font-mono text-base font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                  {stock.expired}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => onNavigate('profiles')}
              className="group flex items-center justify-between rounded-xl border border-slate-200/80 px-3.5 py-3 text-left transition-colors hover:border-[#0F766E]/50 hover:bg-slate-50 dark:border-slate-800 dark:hover:border-teal-500/40 dark:hover:bg-slate-800/50"
            >
              <span className="flex items-center gap-2.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
                <Layers className="h-4 w-4 text-[#0F766E] dark:text-teal-400" />
                Forfaits &amp; débits
              </span>
              <ArrowRight className="h-3.5 w-3.5 text-slate-400 transition-transform group-hover:translate-x-0.5" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('generate')}
              className="group flex items-center justify-between rounded-xl border border-slate-200/80 px-3.5 py-3 text-left transition-colors hover:border-[#0F766E]/50 hover:bg-slate-50 dark:border-slate-800 dark:hover:border-teal-500/40 dark:hover:bg-slate-800/50"
            >
              <span className="flex items-center gap-2.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
                <Ticket className="h-4 w-4 text-[#0F766E] dark:text-teal-400" />
                Créer un lot
              </span>
              <ArrowRight className="h-3.5 w-3.5 text-slate-400 transition-transform group-hover:translate-x-0.5" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('vouchers')}
              className="group flex items-center justify-between rounded-xl border border-slate-200/80 px-3.5 py-3 text-left transition-colors hover:border-[#0F766E]/50 hover:bg-slate-50 dark:border-slate-800 dark:hover:border-teal-500/40 dark:hover:bg-slate-800/50"
            >
              <span className="flex items-center gap-2.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
                <Printer className="h-4 w-4 text-[#0F766E] dark:text-teal-400" />
                Modèles de tickets
              </span>
              <ArrowRight className="h-3.5 w-3.5 text-slate-400 transition-transform group-hover:translate-x-0.5" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('system')}
              className="group flex items-center justify-between rounded-xl border border-slate-200/80 px-3.5 py-3 text-left transition-colors hover:border-[#0F766E]/50 hover:bg-slate-50 dark:border-slate-800 dark:hover:border-teal-500/40 dark:hover:bg-slate-800/50"
            >
              <span className="flex items-center gap-2.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
                <Router className="h-4 w-4 text-[#0F766E] dark:text-teal-400" />
                Script .rsc &amp; VPN
              </span>
              <ArrowRight className="h-3.5 w-3.5 text-slate-400 transition-transform group-hover:translate-x-0.5" />
            </button>
          </div>
        </section>

        <section className="flex flex-col rounded-2xl border border-slate-200/80 bg-white lg:col-span-6 dark:border-slate-800 dark:bg-[#111720]">
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 dark:border-slate-800">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Activité récente
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Connexions, ventes et lots générés
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('active')}
              className="text-xs font-semibold text-[#0F766E] hover:underline dark:text-teal-400"
            >
              Voir tout
            </button>
          </div>

          {recentLogs.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 text-center">
              <Users className="h-6 w-6 text-slate-300 dark:text-slate-600" />
              <p className="mt-3 text-sm font-medium text-slate-700 dark:text-slate-300">
                Aucune activité pour l’instant
              </p>
              <p className="mt-1 max-w-[270px] text-xs text-slate-500 dark:text-slate-400">
                Créez un forfait puis générez votre premier lot de tickets pour démarrer le suivi.
              </p>
              <button
                type="button"
                onClick={() => onNavigate(routerProfiles.length === 0 ? 'profiles' : 'generate')}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-[#0F766E]/50 hover:text-[#0F766E] dark:border-slate-700 dark:text-slate-200 dark:hover:border-teal-500/50 dark:hover:text-teal-400"
              >
                <Plus className="h-3.5 w-3.5" />
                {routerProfiles.length === 0 ? 'Créer un forfait' : 'Générer des tickets'}
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 text-xs dark:divide-slate-800">
              {recentLogs.map((entry) => (
                <div key={entry.id} className="flex items-start gap-3 px-6 py-3.5">
                  <span
                    className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                      entry.level === 'warning'
                        ? 'bg-amber-500'
                        : entry.level === 'error'
                          ? 'bg-red-500'
                          : 'bg-[#0F766E] dark:bg-teal-400'
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
                      <span className="truncate font-medium text-slate-700 dark:text-slate-200">
                        {entry.user} · {entry.ipAddress}
                      </span>
                      <span className="shrink-0 tabular-nums text-slate-400">{entry.time}</span>
                    </div>
                    <p className="mt-0.5 text-slate-600 dark:text-slate-400">{entry.event}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Hardware Health Strip with slim utilization bars */}
      <section className="rounded-2xl border border-slate-200/80 bg-white px-6 py-5 dark:border-slate-800 dark:bg-[#111720]">
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4 lg:divide-x lg:divide-slate-100 dark:lg:divide-slate-800">
          <div className="lg:pr-5">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span className="flex items-center gap-1.5">
                <Cpu className="h-3.5 w-3.5" />
                Processeur ({router.cpuCount}×1.8 GHz)
              </span>
              <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                {cpuPct}%
              </span>
            </div>
            <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                style={{ width: `${cpuPct}%` }}
                className="h-full rounded-full bg-[#0F766E] dark:bg-teal-500"
              />
            </div>
          </div>

          <div className="lg:px-5">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>Mémoire vive libre</span>
              <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                {freeRamMb} Mo
              </span>
            </div>
            <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                style={{ width: `${ramPct}%` }}
                className="h-full rounded-full bg-slate-500 dark:bg-slate-400"
              />
            </div>
          </div>

          <div className="lg:px-5">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span className="flex items-center gap-1.5">
                <HardDrive className="h-3.5 w-3.5" />
                Stockage flash libre
              </span>
              <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                {router.hddFreeMb} / {router.hddTotalMb} Mo
              </span>
            </div>
            <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                style={{ width: `${hddPct}%` }}
                className="h-full rounded-full bg-slate-500 dark:bg-slate-400"
              />
            </div>
          </div>

          <div className="lg:pl-5">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span className="flex items-center gap-1.5">
                <Thermometer className="h-3.5 w-3.5" />
                Température · Tension
              </span>
              <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                {router.temperatureC}°C · {router.voltage} V
              </span>
            </div>
            <p className="mt-2 text-[11px] text-slate-400 dark:text-slate-500">
              hAP ax3 ({router.architecture}) · VPN {vpnLabel}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
