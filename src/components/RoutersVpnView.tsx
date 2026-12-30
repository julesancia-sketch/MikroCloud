import { useMemo, useState } from 'react';
import { Check, Copy, Download, ExternalLink, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { DEFAULT_VPS_PUBLIC_IP } from '../data/seedData';
import type { MikroTikRouter, RscOptions, VpnProtocol } from '../types/mikrotik';
import { generateRouterOsScript } from '../utils/rscGenerator';

interface RoutersVpnViewProps {
  routers: MikroTikRouter[];
  activeRouter: MikroTikRouter;
  onSelectRouter: (id: string) => void;
  onOpenAddRouter: () => void;
  onDeleteRouter: (id: string) => void;
  onUpdateProtocol: (id: string, protocol: VpnProtocol) => void;
  onOpenWebfig: (router: MikroTikRouter) => void;
  onProbeRouter: (router: MikroTikRouter) => void;
  onCopy: (text: string, label: string) => void;
}

export function RoutersVpnView({
  routers,
  activeRouter,
  onSelectRouter,
  onOpenAddRouter,
  onDeleteRouter,
  onUpdateProtocol,
  onOpenWebfig,
  onProbeRouter,
  onCopy,
}: RoutersVpnViewProps) {
  const [copiedRsc, setCopiedRsc] = useState(false);

  const [rscOptions, setRscOptions] = useState<RscOptions>({
    protocol: activeRouter.vpnProtocol,
    enableRestHttps: true,
    restrictServicesToVpn: true,
    hardeningFirewall: true,
    includeWifi6Bridge: true,
    vpsHost: DEFAULT_VPS_PUBLIC_IP,
    vpnGatewayIp: '10.8.0.1',
    dnsServer: '1.1.1.1',
  });

  const generatedScript = useMemo(
    () => generateRouterOsScript(activeRouter, rscOptions),
    [activeRouter, rscOptions]
  );

  const handleDownloadRsc = () => {
    const blob = new Blob([generatedScript], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `mikhmon-v4-${activeRouter.webfigSubdomain}-ros7.rsc`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
            Zones Wi-Fi, routeurs &amp; tunnels VPN
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Accès distant Remote IP, Winbox NAT et WebFig HTTPS pour vos routeurs MikroTik hAP ax3.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenAddRouter}
          className="inline-flex items-center gap-2 rounded-xl bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0D625C] whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          Ajouter une zone
        </button>
      </div>

      <section className="rounded-2xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-[#111720]">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-5 py-3">Session / Routeur</th>
                <th className="px-4 py-3">RouterOS v7 / VPN</th>
                <th className="px-4 py-3">Remote IP</th>
                <th className="px-4 py-3">Remote Winbox</th>
                <th className="px-4 py-3">Remote WebFig HTTPS</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {routers.map((router) => {
                const winbox = `${router.domainBase}:${router.winboxPublicPort}`;
                const isSelected = router.id === activeRouter.id;
                return (
                  <tr
                    key={router.id}
                    className={`transition-colors ${
                      isSelected
                        ? 'bg-[#0F766E]/[0.05] dark:bg-teal-500/[0.08]'
                        : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <td className="px-5 py-3.5">
                      <button
                        type="button"
                        onClick={() => onSelectRouter(router.id)}
                        className="text-left"
                      >
                        <p className="font-semibold text-slate-900 dark:text-slate-100">
                          {router.sessionName}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {router.name} · {router.siteLocation}
                        </p>
                      </button>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-mono text-xs text-slate-800 dark:text-slate-200">
                        v{router.rosVersion}
                      </p>
                      <select
                        value={router.vpnProtocol}
                        onChange={(e) =>
                          onUpdateProtocol(router.id, e.target.value as VpnProtocol)
                        }
                        className="mt-1 rounded border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium dark:border-slate-700 dark:bg-slate-800"
                      >
                        <option value="wireguard">WireGuard (recommandé)</option>
                        <option value="openvpn">OpenVPN</option>
                        <option value="l2tp">L2TP/IPsec</option>
                      </select>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs tabular-nums text-slate-800 dark:text-slate-200">
                      {router.vpnIp}
                    </td>
                    <td className="px-4 py-3.5">
                      <button
                        type="button"
                        onClick={() => onCopy(winbox, `Winbox ${winbox} copié`)}
                        className="inline-flex items-center gap-1 font-mono text-xs tabular-nums text-slate-800 hover:text-[#0F766E] dark:text-slate-200"
                      >
                        {winbox}
                        <Copy className="h-3 w-3 text-slate-400" />
                      </button>
                    </td>
                    <td className="px-4 py-3.5">
                      <button
                        type="button"
                        onClick={() => onOpenWebfig(router)}
                        className="inline-flex items-center gap-1 font-mono text-xs text-[#0F766E] hover:underline dark:text-teal-400"
                      >
                        {router.webfigSubdomain}.{router.domainBase}
                        <ExternalLink className="h-3 w-3" />
                      </button>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onProbeRouter(router)}
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-emerald-700 dark:hover:bg-slate-800"
                          title="Tester REST HTTPS v7"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                        </button>
                        {routers.length > 1 && (
                          <button
                            type="button"
                            onClick={() => onDeleteRouter(router.id)}
                            className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-950/50"
                            title="Supprimer session"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* hAP ax3 RouterOS v7 Script Generator */}
      <section className="rounded-2xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-[#111720]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 px-6 py-4 dark:border-slate-800">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Script d’installation hAP ax3 RouterOS v7 (.rsc) — {activeRouter.sessionName}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Configure WireGuard, bridge Wi-Fi 6 (wifi1/wifi2), serveur Hotspot, REST API HTTPS et pare-feu.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onCopy(generatedScript, 'Script .rsc hAP ax3 copié');
                setCopiedRsc(true);
                setTimeout(() => setCopiedRsc(false), 1600);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
            >
              {copiedRsc ? (
                <Check className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copiedRsc ? 'Copié' : 'Copier'}
            </button>
            <button
              type="button"
              onClick={handleDownloadRsc}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F766E] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#0D625C]"
            >
              <Download className="h-3.5 w-3.5" />
              Télécharger .rsc
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12">
          <div className="space-y-4 border-b border-slate-200 p-5 lg:col-span-4 lg:border-r lg:border-b-0 dark:border-slate-800">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Protocole VPN (RouterOS v7)
              </label>
              <select
                value={rscOptions.protocol}
                onChange={(e) =>
                  setRscOptions((prev) => ({
                    ...prev,
                    protocol: e.target.value as VpnProtocol,
                  }))
                }
                className="mt-1.5 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="wireguard">WireGuard (natif v7 · recommandé)</option>
                <option value="openvpn">OpenVPN (AES-256 / TLS 1.2)</option>
                <option value="l2tp">L2TP / IPsec</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                IP publique / Domaine VPS
              </label>
              <input
                type="text"
                value={rscOptions.vpsHost}
                onChange={(e) =>
                  setRscOptions((prev) => ({ ...prev, vpsHost: e.target.value }))
                }
                className="mt-1.5 w-full rounded-md border border-slate-200 px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div className="space-y-2.5 text-xs text-slate-700 dark:text-slate-300">
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={rscOptions.includeWifi6Bridge}
                  onChange={(e) =>
                    setRscOptions((prev) => ({
                      ...prev,
                      includeWifi6Bridge: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 accent-[#0F766E]"
                />
                Inclure config Wi-Fi 6 (wifi1 + wifi2) &amp; Hotspot
              </label>
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={rscOptions.enableRestHttps}
                  onChange={(e) =>
                    setRscOptions((prev) => ({
                      ...prev,
                      enableRestHttps: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 accent-[#0F766E]"
                />
                Activer API REST HTTPS native (www-ssl 443)
              </label>
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={rscOptions.restrictServicesToVpn}
                  onChange={(e) =>
                    setRscOptions((prev) => ({
                      ...prev,
                      restrictServicesToVpn: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 accent-[#0F766E]"
                />
                Restreindre /ip service à 10.8.0.0/24
              </label>
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={rscOptions.hardeningFirewall}
                  onChange={(e) =>
                    setRscOptions((prev) => ({
                      ...prev,
                      hardeningFirewall: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 accent-[#0F766E]"
                />
                Ajouter pare-feu input (bloquer WAN)
              </label>
            </div>
          </div>

          <div className="bg-[#0F172A] lg:col-span-8">
            <pre className="max-h-[440px] overflow-auto p-5 font-mono text-xs leading-relaxed text-slate-200">
              <code>{generatedScript}</code>
            </pre>
          </div>
        </div>
      </section>
    </div>
  );
}
