import { useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import {
  BASH_NAT_WINBOX,
  BASH_PROXY_WEBFIG,
  BASH_VPN_PROVISION,
  CADDYFILE_CONFIG,
  MYSQL_SCHEMA_SQL,
  NGINX_CONFIG,
  POSTGRES_SCHEMA_SQL,
  ROUTEROS_BACKEND_TS,
  SUDOERS_CONFIG,
} from '../data/blueprints';
import type { ArchitectureTab } from '../types/mikrotik';
import { NetworkDiagram } from './NetworkDiagram';

interface ArchitectureViewProps {
  onCopy: (text: string, label: string) => void;
}

function CodeBlock({
  title,
  subtitle,
  filename,
  code,
  onCopy,
}: {
  title: string;
  subtitle?: string;
  filename: string;
  code: string;
  onCopy: (text: string, label: string) => void;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    onCopy(code, `${filename} copié`);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const handleDownload = () => {
    const blob = new Blob([code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-[#111720]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
          {subtitle && (
            <p className="text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-600" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            {copied ? 'Copié' : 'Copier'}
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" />
            {filename}
          </button>
        </div>
      </div>
      <div className="bg-[#0F172A] overflow-x-auto">
        <pre className="max-h-[460px] p-5 font-mono text-xs leading-relaxed text-slate-200">
          <code>{code}</code>
        </pre>
      </div>
    </section>
  );
}

export function ArchitectureView({ onCopy }: ArchitectureViewProps) {
  const [tab, setTab] = useState<ArchitectureTab>('network');
  const [sqlDialect, setSqlDialect] = useState<'postgres' | 'mysql'>('postgres');
  const [proxyEngine, setProxyEngine] = useState<'caddy' | 'nginx'>('caddy');

  const tabs: Array<{ id: ArchitectureTab; label: string }> = [
    { id: 'network', label: '01. Réseau & Sécurité' },
    { id: 'database', label: '02. Base de données SQL' },
    { id: 'linux', label: '03. Automatisation Linux' },
    { id: 'backend', label: '04. Backend REST v7' },
  ];

  return (
    <div className="space-y-6">
      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Architecture technique &amp; livrables hAP ax3 (RouterOS v7)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Conception complète : routage WireGuard/NAT, schéma SQL, scripts Bash sans downtime et client REST HTTPS v7.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-200/70 p-1 dark:bg-slate-800">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                tab === t.id
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tab 1: Network & Security */}
      {tab === 'network' && (
        <div className="space-y-6">
          <NetworkDiagram />

          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Configuration Reverse Proxy HTTPS (Remote WebFig)
            </h3>
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setProxyEngine('caddy')}
                className={`rounded-md px-3 py-1 text-xs font-medium ${
                  proxyEngine === 'caddy'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Caddyfile (Auto-TLS)
              </button>
              <button
                type="button"
                onClick={() => setProxyEngine('nginx')}
                className={`rounded-md px-3 py-1 text-xs font-medium ${
                  proxyEngine === 'nginx'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Nginx (Wildcard Map)
              </button>
            </div>
          </div>

          {proxyEngine === 'caddy' ? (
            <CodeBlock
              title="Caddyfile — Reverse Proxy Wildcard HTTPS"
              subtitle="Terminaison TLS DNS-01 Cloudflare et rechargement à chaud via l’API admin localhost:2019"
              filename="Caddyfile"
              code={CADDYFILE_CONFIG}
              onCopy={onCopy}
            />
          ) : (
            <CodeBlock
              title="Nginx — Reverse Proxy WebFig avec Map dynamique"
              subtitle="Compatible WebSockets WebFig, timeouts 300s et mise à jour sans interruption (nginx -s reload)"
              filename="webfig-wildcard.conf"
              code={NGINX_CONFIG}
              onCopy={onCopy}
            />
          )}
        </div>
      )}

      {/* Tab 2: SQL Database */}
      {tab === 'database' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                name: 'users & plans',
                desc: 'Multi-tenant SaaS, quotas routeurs/tunnels, mots de passe Argon2id.',
              },
              {
                name: 'routers & vpn_tunnels',
                desc: 'Version RouterOS détectée, mode API (REST/SSL), IP statique 10.8.0.x.',
              },
              {
                name: 'port_allocations',
                desc: 'Contrainte UNIQUE sur winbox_pub_port (18000–28000) et webfig_subdomain.',
              },
              {
                name: 'vouchers & sales_logs',
                desc: 'Lots, profils tarifaires, vue analytique v_daily_revenue par routeur.',
              },
            ].map((card) => (
              <div
                key={card.name}
                className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
              >
                <p className="font-mono text-xs font-semibold text-[#0B5CAD] dark:text-sky-400">
                  {card.name}
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {card.desc}
                </p>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-end">
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setSqlDialect('postgres')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                  sqlDialect === 'postgres'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                PostgreSQL 16 (Recommandé)
              </button>
              <button
                type="button"
                onClick={() => setSqlDialect('mysql')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                  sqlDialect === 'mysql'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                MySQL 8.0+
              </button>
            </div>
          </div>

          {sqlDialect === 'postgres' ? (
            <CodeBlock
              title="Schéma PostgreSQL 16 complet (DDL)"
              subtitle="Utilise INET pour les IPs VPN, UUID natifs, contraintes CHECK et index composites"
              filename="mikrocloud-postgres.sql"
              code={POSTGRES_SCHEMA_SQL}
              onCopy={onCopy}
            />
          ) : (
            <CodeBlock
              title="Schéma MySQL 8.0+ (InnoDB / utf8mb4)"
              subtitle="Équivalent relationnel complet compatible MySQL / MariaDB"
              filename="mikrocloud-mysql.sql"
              code={MYSQL_SCHEMA_SQL}
              onCopy={onCopy}
            />
          )}
        </div>
      )}

      {/* Tab 3: Linux Automation */}
      {tab === 'linux' && (
        <div className="space-y-6">
          <CodeBlock
            title="1. Provisioning VPN dynamique sans redémarrage"
            subtitle="WireGuard (wg set en mémoire noyau) & OpenVPN (client-config-dir ccd/) avec validation stricte"
            filename="mikrocloud-vpn-add.sh"
            code={BASH_VPN_PROVISION}
            onCopy={onCopy}
          />
          <CodeBlock
            title="2. Redirection NAT Remote Winbox (iptables + nftables)"
            subtitle="Ouverture / suppression atomique d’un port public 18000–28000 vers 10.8.0.x:8291"
            filename="mikrocloud-nat.sh"
            code={BASH_NAT_WINBOX}
            onCopy={onCopy}
          />
          <CodeBlock
            title="3. Enregistrement Remote WebFig HTTPS à chaud"
            subtitle="Mise à jour atomique de la map Nginx ou du vhost Caddy sans couper les sessions en cours"
            filename="mikrocloud-webfig.sh"
            code={BASH_PROXY_WEBFIG}
            onCopy={onCopy}
          />
          <CodeBlock
            title="4. Politique sudoers (Moindre privilège)"
            subtitle="Autorise l’utilisateur système Node.js à exécuter uniquement ces 3 scripts validés"
            filename="mikrocloud.sudoers"
            code={SUDOERS_CONFIG}
            onCopy={onCopy}
          />
        </div>
      )}

      {/* Tab 4: Backend v7 REST API */}
      {tab === 'backend' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                100 % REST HTTPS v7
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Utilise uniquement <span className="font-mono">/rest/*</span> sur le port 443 (<span className="font-mono">www-ssl</span>), sans socket binaire legacy.
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Trafic &amp; Wi-Fi 6 AX3
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Interroge <span className="font-mono">/rest/interface/monitor-traffic</span> pour <span className="font-mono">bridge-hotspot</span>, <span className="font-mono">wifi1</span> et <span className="font-mono">wifi2</span>.
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Opérations Mikhmon v4
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Création de vouchers, kick actif, bypass hôte et suppression de cookies MAC en requêtes JSON simples.
              </p>
            </div>
          </div>

          <CodeBlock
            title="RouterOsV7RestService.ts — Client REST hAP ax3 (RouterOS v7)"
            subtitle="Zéro dépendance externe : fetch HTTPS natif avec Basic Auth"
            filename="RouterOsV7RestService.ts"
            code={ROUTEROS_BACKEND_TS}
            onCopy={onCopy}
          />
        </div>
      )}
    </div>
  );
}
