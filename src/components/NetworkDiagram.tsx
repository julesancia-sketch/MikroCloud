import { useState } from 'react';

interface ArchNode {
  id: string;
  title: string;
  subtitle: string;
  role: string;
  ports: string;
  security: string;
  traffic: string;
}

const ARCH_NODES: ArchNode[] = [
  {
    id: 'clients',
    title: 'Clients Hotspot',
    subtitle: 'Smartphones, PC',
    role: 'Se connectent au portail captif MikroTik (HTTP-CHAP / PAP / MAC-Cookie) via leurs vouchers générés depuis le SaaS.',
    ports: 'TCP 80 / 443 · UDP 53 / 67',
    security: 'Isolation client (bridge horizon), walled-garden strict, rate-limit par profil.',
    traffic: '10.5.50.0/24 -> passerelle locale du routeur',
  },
  {
    id: 'mikrotik',
    title: 'Routeur MikroTik',
    subtitle: 'RouterOS v6 / v7',
    role: 'Établit un tunnel VPN sortant vers le VPS même derrière CGNAT ou IP dynamique. Expose l’API, Winbox et WebFig uniquement sur l’interface VPN.',
    ports: 'API 8728/8729 · REST 443 · Winbox 8291 · WebFig 80',
    security: 'Telnet/FTP désactivés, /ip service restreint à 10.8.0.0/24, compte service moindre privilège.',
    traffic: '10.8.0.11/24 (IP statique attribuée par le SaaS)',
  },
  {
    id: 'vpn',
    title: 'Hub VPN Linux',
    subtitle: 'WireGuard / OpenVPN',
    role: 'Termine les tunnels chiffrés des routeurs sur l’interface virtuelle wg0 / tun0. Attribution d’IP statiques sans redémarrage (wg set / CCD).',
    ports: 'UDP 51820 (WireGuard) · TCP 1194 (OpenVPN) · UDP 500/4500 (L2TP)',
    security: 'Clés asymétriques Curve25519 (WG) ou TLS 1.2 + AES-256 (OpenVPN), keepalive 25s.',
    traffic: 'Sous-réseau privé dédié : 10.8.0.0/24',
  },
  {
    id: 'vps',
    title: 'VPS NAT & Reverse Proxy',
    subtitle: 'iptables · Caddy / Nginx',
    role: 'Redirige dynamiquement un port public unique vers le port 8291 (Winbox) et termine le TLS wildcard HTTPS *.vpn.mikrocloud.io vers WebFig :80.',
    ports: 'Winbox 18000–28000/tcp · HTTPS 443/tcp (Wildcard)',
    security: 'Certificats Let’s Encrypt DNS-01, rate-limiting connexions, headers HSTS / X-Frame-Options.',
    traffic: 'DNAT :18291 -> 10.8.0.11:8291 | HTTPS -> http://10.8.0.11:80',
  },
  {
    id: 'backend',
    title: 'Backend SaaS & BDD',
    subtitle: 'Node.js · PostgreSQL',
    role: 'Détecte automatiquement RouterOS v7 (REST) ou v6 (Socket binaire), orchestre les scripts Linux via sudoers restreint et journalise les ventes.',
    ports: 'Interne 3000/tcp · PostgreSQL 5432/tcp (local uniquement)',
    security: 'Secrets API chiffrés AES-256-GCM, mots de passe Argon2id, isolation multi-tenant.',
    traffic: 'Pool HTTPS/API interne via 10.8.0.1 -> 10.8.0.x',
  },
];

export function NetworkDiagram() {
  const [selectedId, setSelectedId] = useState<string>('vps');
  const active = ARCH_NODES.find((n) => n.id === selectedId) ?? ARCH_NODES[3];

  const boxClass = (id: string) =>
    `cursor-pointer transition-all duration-150 ${
      selectedId === id ? 'opacity-100' : 'opacity-90 hover:opacity-100'
    }`;

  return (
    <div className="space-y-5">
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-[#FAFBFD] p-4 dark:border-slate-800 dark:bg-slate-900/60">
        <svg
          viewBox="0 0 980 280"
          className="w-full min-w-[780px] h-auto select-none"
          role="img"
          aria-label="Schéma logique réseau MikroCloud : Clients, MikroTik, VPN, VPS NAT/Proxy, Backend SaaS"
        >
          <defs>
            <marker
              id="arrowBlue"
              markerWidth="8"
              markerHeight="8"
              refX="6"
              refY="3"
              orient="auto"
            >
              <path d="M0,0 L6,3 L0,6 Z" fill="#0B5CAD" />
            </marker>
            <marker
              id="arrowSlate"
              markerWidth="8"
              markerHeight="8"
              refX="6"
              refY="3"
              orient="auto"
            >
              <path d="M0,0 L6,3 L0,6 Z" fill="#64748B" />
            </marker>
          </defs>

          {/* Subtle tunnel zone backdrop */}
          <rect
            x="355"
            y="26"
            width="235"
            height="196"
            rx="10"
            fill="#0B5CAD"
            fillOpacity="0.045"
            stroke="#0B5CAD"
            strokeOpacity="0.32"
            strokeDasharray="5 4"
          />
          <text
            x="472"
            y="46"
            textAnchor="middle"
            fontSize="10"
            fontFamily="JetBrains Mono, monospace"
            fill="#0B5CAD"
            fontWeight="600"
          >
            Tunnel chiffré 10.8.0.0/24
          </text>

          {/* Connections */}
          <line x1="158" y1="126" x2="196" y2="126" stroke="#64748B" strokeWidth="1.75" markerEnd="url(#arrowSlate)" />
          <line x1="348" y1="126" x2="394" y2="126" stroke="#0B5CAD" strokeWidth="2" markerEnd="url(#arrowBlue)" />
          <line x1="552" y1="126" x2="594" y2="126" stroke="#0B5CAD" strokeWidth="2" markerEnd="url(#arrowBlue)" />
          <line x1="762" y1="126" x2="804" y2="126" stroke="#64748B" strokeWidth="1.75" markerEnd="url(#arrowSlate)" />

          {/* External Admin entry arcs at bottom */}
          <path
            d="M 678 242 L 678 184"
            stroke="#0F766E"
            strokeWidth="1.75"
            strokeDasharray="4 3"
            markerEnd="url(#arrowBlue)"
          />
          <text
            x="678"
            y="258"
            textAnchor="middle"
            fontSize="10.5"
            fontFamily="JetBrains Mono, monospace"
            fill="#0F766E"
          >
            Winbox :18291 · WebFig HTTPS :443
          </text>

          {/* Link labels */}
          <text x="177" y="114" textAnchor="middle" fontSize="9.5" fontFamily="JetBrains Mono, monospace" fill="#64748B">
            Wi-Fi
          </text>
          <text x="371" y="114" textAnchor="middle" fontSize="9.5" fontFamily="JetBrains Mono, monospace" fill="#0B5CAD">
            WG/OVPN
          </text>
          <text x="573" y="114" textAnchor="middle" fontSize="9.5" fontFamily="JetBrains Mono, monospace" fill="#0B5CAD">
            wg0
          </text>
          <text x="783" y="114" textAnchor="middle" fontSize="9.5" fontFamily="JetBrains Mono, monospace" fill="#64748B">
            API
          </text>

          {/* Node 1: Clients */}
          <g onClick={() => setSelectedId('clients')} className={boxClass('clients')}>
            <rect
              x="18"
              y="74"
              width="140"
              height="104"
              rx="8"
              fill={selectedId === 'clients' ? '#EFF6FF' : '#FFFFFF'}
              stroke={selectedId === 'clients' ? '#0B5CAD' : '#CBD5E1'}
              strokeWidth={selectedId === 'clients' ? '2' : '1.2'}
            />
            <text x="88" y="106" textAnchor="middle" fontSize="13" fontWeight="700" fill="#0F172A">
              Clients Hotspot
            </text>
            <text x="88" y="126" textAnchor="middle" fontSize="11" fill="#526072">
              Portail captif
            </text>
            <text x="88" y="150" textAnchor="middle" fontSize="10" fontFamily="JetBrains Mono, monospace" fill="#64748B">
              10.5.50.0/24
            </text>
          </g>

          {/* Node 2: MikroTik */}
          <g onClick={() => setSelectedId('mikrotik')} className={boxClass('mikrotik')}>
            <rect
              x="200"
              y="68"
              width="148"
              height="116"
              rx="8"
              fill={selectedId === 'mikrotik' ? '#EFF6FF' : '#FFFFFF'}
              stroke={selectedId === 'mikrotik' ? '#0B5CAD' : '#CBD5E1'}
              strokeWidth={selectedId === 'mikrotik' ? '2' : '1.2'}
            />
            <text x="274" y="99" textAnchor="middle" fontSize="13" fontWeight="700" fill="#0F172A">
              MikroTik
            </text>
            <text x="274" y="118" textAnchor="middle" fontSize="11" fill="#526072">
              RouterOS v6 / v7
            </text>
            <text x="274" y="142" textAnchor="middle" fontSize="10" fontFamily="JetBrains Mono, monospace" fill="#0B5CAD">
              10.8.0.11
            </text>
            <text x="274" y="160" textAnchor="middle" fontSize="9.5" fontFamily="JetBrains Mono, monospace" fill="#64748B">
              :8291 · :80 · :8729
            </text>
          </g>

          {/* Node 3: VPN Hub */}
          <g onClick={() => setSelectedId('vpn')} className={boxClass('vpn')}>
            <rect
              x="398"
              y="74"
              width="154"
              height="104"
              rx="8"
              fill={selectedId === 'vpn' ? '#EFF6FF' : '#FFFFFF'}
              stroke={selectedId === 'vpn' ? '#0B5CAD' : '#CBD5E1'}
              strokeWidth={selectedId === 'vpn' ? '2' : '1.2'}
            />
            <text x="475" y="106" textAnchor="middle" fontSize="13" fontWeight="700" fill="#0F172A">
              Hub VPN Linux
            </text>
            <text x="475" y="126" textAnchor="middle" fontSize="11" fill="#526072">
              WireGuard / OpenVPN
            </text>
            <text x="475" y="150" textAnchor="middle" fontSize="10" fontFamily="JetBrains Mono, monospace" fill="#0B5CAD">
              10.8.0.1 (gw)
            </text>
          </g>

          {/* Node 4: VPS NAT & Proxy */}
          <g onClick={() => setSelectedId('vps')} className={boxClass('vps')}>
            <rect
              x="598"
              y="68"
              width="164"
              height="116"
              rx="8"
              fill={selectedId === 'vps' ? '#EFF6FF' : '#FFFFFF'}
              stroke={selectedId === 'vps' ? '#0B5CAD' : '#CBD5E1'}
              strokeWidth={selectedId === 'vps' ? '2' : '1.2'}
            />
            <text x="680" y="99" textAnchor="middle" fontSize="13" fontWeight="700" fill="#0F172A">
              NAT &amp; Proxy
            </text>
            <text x="680" y="118" textAnchor="middle" fontSize="11" fill="#526072">
              iptables · Caddy / Nginx
            </text>
            <text x="680" y="142" textAnchor="middle" fontSize="10" fontFamily="JetBrains Mono, monospace" fill="#0B5CAD">
              *.vpn.mikrocloud.io
            </text>
            <text x="680" y="160" textAnchor="middle" fontSize="9.5" fontFamily="JetBrains Mono, monospace" fill="#64748B">
              DNAT :18291 → :8291
            </text>
          </g>

          {/* Node 5: SaaS Backend */}
          <g onClick={() => setSelectedId('backend')} className={boxClass('backend')}>
            <rect
              x="808"
              y="74"
              width="154"
              height="104"
              rx="8"
              fill={selectedId === 'backend' ? '#EFF6FF' : '#FFFFFF'}
              stroke={selectedId === 'backend' ? '#0B5CAD' : '#CBD5E1'}
              strokeWidth={selectedId === 'backend' ? '2' : '1.2'}
            />
            <text x="885" y="106" textAnchor="middle" fontSize="13" fontWeight="700" fill="#0F172A">
              Backend &amp; BDD
            </text>
            <text x="885" y="126" textAnchor="middle" fontSize="11" fill="#526072">
              Node.js · PostgreSQL
            </text>
            <text x="885" y="150" textAnchor="middle" fontSize="10" fontFamily="JetBrains Mono, monospace" fill="#64748B">
              REST v7 / Binary v6
            </text>
          </g>
        </svg>
      </div>

      {/* Interactive inspector panel for the clicked node */}
      <div className="rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
          <div>
            <h4 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {active.title}
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400">{active.subtitle}</p>
          </div>
          <span className="font-mono text-xs text-[#0B5CAD] dark:text-sky-400">
            {active.ports}
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-5 md:grid-cols-3 text-sm">
          <div>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Rôle logique</p>
            <p className="mt-1 leading-relaxed text-slate-700 dark:text-slate-300">{active.role}</p>
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Sécurité</p>
            <p className="mt-1 leading-relaxed text-slate-700 dark:text-slate-300">
              {active.security}
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Flux &amp; adressage</p>
            <p className="mt-1 font-mono text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              {active.traffic}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
