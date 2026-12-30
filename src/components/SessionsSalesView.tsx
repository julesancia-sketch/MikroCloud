import { useMemo, useState } from 'react';
import { Download, Search, UserX } from 'lucide-react';
import { formatMoney } from '../data/seedData';
import type {
  ActiveSession,
  CurrencyCode,
  MikroTikRouter,
  SaleRecord,
} from '../types/mikrotik';

interface SessionsSalesViewProps {
  mode: 'active' | 'reports';
  router: MikroTikRouter;
  sessions: ActiveSession[];
  sales: SaleRecord[];
  currency: CurrencyCode;
  onDisconnectSession: (session: ActiveSession) => void;
  onNotify: (msg: string) => void;
}

export function SessionsSalesView({
  mode,
  router,
  sessions,
  sales,
  currency,
  onDisconnectSession,
  onNotify,
}: SessionsSalesViewProps) {
  const [search, setSearch] = useState('');

  const filteredSessions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sessions
      .filter((s) => s.routerId === router.id)
      .filter(
        (s) =>
          !q ||
          s.username.toLowerCase().includes(q) ||
          s.ipAddress.includes(q) ||
          s.macAddress.toLowerCase().includes(q) ||
          s.profileName.toLowerCase().includes(q)
      );
  }, [sessions, router.id, search]);

  const filteredSales = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sales
      .filter((s) => s.routerId === router.id)
      .filter(
        (s) =>
          !q ||
          s.voucherCode.toLowerCase().includes(q) ||
          s.profileName.toLowerCase().includes(q) ||
          s.comment.toLowerCase().includes(q)
      );
  }, [sales, router.id, search]);

  const totalSales = filteredSales.reduce((acc, s) => acc + s.amount, 0);

  const revenueByProfile = useMemo(() => {
    const map = new Map<string, { name: string; count: number; total: number }>();
    for (const s of filteredSales) {
      const cur = map.get(s.profileName) ?? { name: s.profileName, count: 0, total: 0 };
      cur.count += 1;
      cur.total += s.amount;
      map.set(s.profileName, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [filteredSales]);

  const exportCsv = () => {
    const header = 'Date,Voucher,Profil,Commentaire,Canal,Montant Ar\n';
    const body = filteredSales
      .map(
        (s) =>
          `${s.soldAt},${s.voucherCode},${s.profileName},${s.comment},${s.channel},${s.amount}`
      )
      .join('\n');
    const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ventes-${router.sessionName.toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify(`${filteredSales.length} ventes exportées`);
  };

  if (mode === 'active') {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher code, IP, MAC…"
              className="rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs dark:border-slate-700 dark:bg-slate-900"
            />
          </div>
          <span className="font-mono text-xs text-slate-500">
            GET /rest/ip/hotspot/active ({filteredSessions.length})
          </span>
        </div>

        <section className="rounded-2xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-[#111720]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="px-5 py-3">Utilisateur</th>
                  <th className="px-4 py-3">IP / MAC</th>
                  <th className="px-4 py-3">Profil</th>
                  <th className="px-4 py-3">Uptime / Restant</th>
                  <th className="px-4 py-3 text-right">Conso (Rx/Tx)</th>
                  <th className="px-4 py-3 text-right">Débit</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredSessions.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-5 py-10 text-center text-sm text-slate-500">
                      Aucune session active sur {router.sessionName}.
                    </td>
                  </tr>
                ) : (
                  filteredSessions.map((s) => (
                    <tr
                      key={s.id}
                      className="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-5 py-3">
                        <p className="font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {s.username}
                        </p>
                        <p className="text-[11px] text-slate-400">{s.loginMethod}</p>
                      </td>
                      <td className="px-4 py-3 font-mono text-[11.5px] tabular-nums text-slate-700 dark:text-slate-300">
                        <p>{s.ipAddress}</p>
                        <p className="text-slate-400">{s.macAddress}</p>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700 dark:text-slate-300">
                        {s.profileName}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        <p>{s.uptime}</p>
                        <p className="text-[11px] text-slate-400">reste {s.timeLeft}</p>
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {s.rxBytesMb.toFixed(0)} / {s.txBytesMb.toFixed(0)} Mo
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {(s.currentRateKbps / 1000).toFixed(1)} Mbps
                      </td>
                      <td className="px-5 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => onDisconnectSession(s)}
                          className="inline-flex items-center gap-1 rounded-md border border-red-200 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50 dark:border-red-900/60 dark:text-red-400"
                        >
                          <UserX className="h-3.5 w-3.5" />
                          Kick
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filtrer code, profil, commentaire…"
            className="rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs dark:border-slate-700 dark:bg-slate-900"
          />
        </div>
        <button
          type="button"
          onClick={exportCsv}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
        >
          <Download className="h-3.5 w-3.5" />
          Exporter CSV
        </button>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 dark:border-slate-800 dark:bg-[#111720]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total recettes ({router.sessionName})
          </p>
          <p className="mt-2.5 font-mono text-3xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {formatMoney(totalSales, currency)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            {filteredSales.length} tickets vendus
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 lg:col-span-2 dark:border-slate-800 dark:bg-[#111720]">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Recettes par forfait
          </h3>
          {revenueByProfile.length === 0 ? (
            <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
              Les statistiques par forfait apparaîtront dès la première vente enregistrée.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {revenueByProfile.map((item) => {
                const pct = totalSales ? Math.round((item.total / totalSales) * 100) : 0;
                return (
                  <div key={item.name} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        {item.name} · {item.count} ventes
                      </span>
                      <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                        {formatMoney(item.total, currency)} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full bg-[#0F766E] dark:bg-teal-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <section className="rounded-2xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-[#111720]">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-5 py-3">Date</th>
                <th className="px-4 py-3">Voucher</th>
                <th className="px-4 py-3">Profil</th>
                <th className="px-4 py-3">Commentaire</th>
                <th className="px-4 py-3">Canal</th>
                <th className="px-5 py-3 text-right">Montant</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredSales.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                    Aucune vente enregistrée pour {router.sessionName}.
                  </td>
                </tr>
              ) : (
                filteredSales.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3 font-mono text-xs tabular-nums text-slate-500">
                    {new Date(s.soldAt).toLocaleString('fr-FR', {
                      day: '2-digit',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {s.voucherCode}
                  </td>
                  <td className="px-4 py-3 text-xs">{s.profileName}</td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-500">{s.comment}</td>
                  <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                    {s.channel === 'mobile-money'
                      ? 'Mobile Money'
                      : s.channel === 'cash'
                        ? 'Espèces'
                        : 'Voucher'}
                  </td>
                  <td className="px-5 py-3 text-right font-mono text-xs font-semibold tabular-nums">
                    {formatMoney(s.amount, currency)}
                  </td>
                </tr>
              ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
