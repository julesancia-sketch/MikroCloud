import { useState } from 'react';
import { ShieldCheck, Trash2 } from 'lucide-react';
import type { HotspotCookie, HotspotHost, MikroTikRouter } from '../types/mikrotik';

interface HostsCookiesViewProps {
  router: MikroTikRouter;
  hosts: HotspotHost[];
  cookies: HotspotCookie[];
  onToggleBypass: (host: HotspotHost) => void;
  onRemoveHost: (host: HotspotHost) => void;
  onRemoveCookie: (cookie: HotspotCookie) => void;
}

export function HostsCookiesView({
  router,
  hosts,
  cookies,
  onToggleBypass,
  onRemoveHost,
  onRemoveCookie,
}: HostsCookiesViewProps) {
  const [tab, setTab] = useState<'hosts' | 'cookies'>('hosts');

  const routerHosts = hosts.filter((h) => h.routerId === router.id);
  const routerCookies = cookies.filter((c) => c.routerId === router.id);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setTab('hosts')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium whitespace-nowrap ${
              tab === 'hosts'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Hôtes Hotspot ({routerHosts.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('cookies')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium whitespace-nowrap ${
              tab === 'cookies'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Cookies MAC ({routerCookies.length})
          </button>
        </div>

        <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
          {tab === 'hosts' ? 'GET /rest/ip/hotspot/host' : 'GET /rest/ip/hotspot/cookie'}
        </p>
      </div>

      {tab === 'hosts' ? (
        <section className="rounded-2xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-[#111720]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="px-5 py-3">MAC Address</th>
                  <th className="px-4 py-3">IP / To-Address</th>
                  <th className="px-4 py-3">Uptime / Idle</th>
                  <th className="px-4 py-3">État</th>
                  <th className="px-4 py-3">Commentaire</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {routerHosts.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-8 text-center text-sm text-slate-500">
                      Aucun hôte détecté sur {router.sessionName}.
                    </td>
                  </tr>
                ) : (
                  routerHosts.map((host) => (
                    <tr
                      key={host.id}
                      className="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-5 py-3 font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {host.macAddress}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">
                        {host.address}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                        {host.uptime} · idle {host.idleTime}
                      </td>
                      <td
                        className={`px-4 py-3 text-xs font-semibold ${
                          host.bypassed
                            ? 'text-amber-700 dark:text-amber-400'
                            : host.authorized
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {host.bypassed
                          ? 'Bypassed'
                          : host.authorized
                            ? 'Autorisé'
                            : 'Non auth.'}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                        {host.comment}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onToggleBypass(host)}
                            className="inline-flex items-center gap-1 rounded border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                          >
                            <ShieldCheck className="h-3.5 w-3.5" />
                            {host.bypassed ? 'Retirer Bypass' : 'Bypass'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemoveHost(host)}
                            className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                            title="Supprimer hôte"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <section className="rounded-2xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-[#111720]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[540px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="px-5 py-3">Utilisateur</th>
                  <th className="px-4 py-3">MAC Address</th>
                  <th className="px-4 py-3">Expiration</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {routerCookies.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-5 py-8 text-center text-sm text-slate-500">
                      Aucun cookie MAC actif sur {router.sessionName}.
                    </td>
                  </tr>
                ) : (
                  routerCookies.map((ck) => (
                    <tr
                      key={ck.id}
                      className="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-5 py-3 font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {ck.user}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-700 dark:text-slate-300">
                        {ck.macAddress}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                        {ck.expiresIn}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => onRemoveCookie(ck)}
                          className="inline-flex items-center gap-1 rounded border border-red-200 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50 dark:border-red-900/60 dark:text-red-400 dark:hover:bg-red-950/40"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Supprimer
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
