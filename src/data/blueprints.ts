export const POSTGRES_SCHEMA_SQL = `-- =====================================================================
-- Mikhmon v4 Cloud — Schéma PostgreSQL 16 (RouterOS v7 / hAP ax3)
-- =====================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE users (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email           VARCHAR(160) UNIQUE NOT NULL,
    password_hash   TEXT NOT NULL,                     -- Argon2id
    full_name       VARCHAR(120) NOT NULL,
    role            VARCHAR(20) NOT NULL DEFAULT 'owner'
                    CHECK (role IN ('superadmin', 'owner', 'operator', 'viewer')),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Routeurs hAP ax3 (RouterOS v7 REST HTTPS natif uniquement)
CREATE TABLE routers (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id           UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    session_name      VARCHAR(48) UNIQUE NOT NULL,     -- ex: AX3-PLATEAU
    name              VARCHAR(100) NOT NULL,
    model             VARCHAR(64) NOT NULL DEFAULT 'hAP ax3 (C53UiG+5HPaxD2HPaxD)',
    serial_number     VARCHAR(64) UNIQUE,
    ros_version       VARCHAR(32) NOT NULL,            -- ex: 7.16.2
    api_base_url      TEXT NOT NULL,                   -- https://10.8.0.11/rest
    api_username      VARCHAR(64) NOT NULL,
    api_secret_enc    TEXT NOT NULL,                   -- AES-256-GCM
    hotspot_server    VARCHAR(64) NOT NULL DEFAULT 'hotspot-ax3',
    status            VARCHAR(16) NOT NULL DEFAULT 'offline',
    last_seen_at      TIMESTAMPTZ,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE vpn_tunnels (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    router_id       UUID UNIQUE NOT NULL REFERENCES routers(id) ON DELETE CASCADE,
    protocol        VARCHAR(16) NOT NULL DEFAULT 'wireguard',
    vpn_ip          INET UNIQUE NOT NULL,              -- 10.8.0.x
    wg_public_key   VARCHAR(64) UNIQUE NOT NULL,
    winbox_pub_port INT UNIQUE NOT NULL CHECK (winbox_pub_port BETWEEN 18000 AND 28000),
    webfig_sub      VARCHAR(63) UNIQUE NOT NULL,
    handshake_at    TIMESTAMPTZ
);

CREATE TABLE hotspot_profiles (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    router_id       UUID NOT NULL REFERENCES routers(id) ON DELETE CASCADE,
    name            VARCHAR(64) NOT NULL,
    rate_limit      VARCHAR(32) NOT NULL,              -- 15M/6M
    validity        VARCHAR(16) NOT NULL,              -- 1d, 7d, 30d
    price           NUMERIC(12,2) NOT NULL DEFAULT 0,
    selling_price   NUMERIC(12,2) NOT NULL DEFAULT 0,
    shared_users    SMALLINT NOT NULL DEFAULT 1,
    expire_mode     VARCHAR(8) NOT NULL DEFAULT 'remc',
    lock_user       BOOLEAN NOT NULL DEFAULT TRUE,
    UNIQUE (router_id, name)
);

CREATE TABLE vouchers (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    router_id       UUID NOT NULL REFERENCES routers(id) ON DELETE CASCADE,
    profile_id      UUID NOT NULL REFERENCES hotspot_profiles(id),
    code            VARCHAR(32) NOT NULL,
    password        VARCHAR(32) NOT NULL,
    comment         VARCHAR(64),                       -- ex: vc-301-12.30.26
    status          VARCHAR(16) NOT NULL DEFAULT 'available',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    sold_at         TIMESTAMPTZ,
    UNIQUE (router_id, code)
);

CREATE TABLE sales_logs (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    router_id       UUID NOT NULL REFERENCES routers(id),
    profile_id      UUID REFERENCES hotspot_profiles(id),
    voucher_code    VARCHAR(32) NOT NULL,
    comment         VARCHAR(64),
    amount          NUMERIC(12,2) NOT NULL,
    channel         VARCHAR(20) NOT NULL DEFAULT 'voucher',
    sold_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_sales_router_date ON sales_logs(router_id, sold_at DESC);`;

export const MYSQL_SCHEMA_SQL = `-- =====================================================================
-- Mikhmon v4 Cloud — Équivalent MySQL 8.0+ (RouterOS v7 / hAP ax3)
-- =====================================================================

CREATE TABLE routers (
    id             CHAR(36) PRIMARY KEY,
    session_name   VARCHAR(48) NOT NULL UNIQUE,
    name           VARCHAR(100) NOT NULL,
    model          VARCHAR(64) NOT NULL DEFAULT 'hAP ax3',
    ros_version    VARCHAR(32) NOT NULL,
    api_base_url   VARCHAR(255) NOT NULL,
    api_username   VARCHAR(64) NOT NULL,
    api_secret_enc TEXT NOT NULL,
    vpn_ip         VARCHAR(45) NOT NULL UNIQUE,
    winbox_port    SMALLINT UNSIGNED NOT NULL UNIQUE,
    webfig_sub     VARCHAR(63) NOT NULL UNIQUE,
    status         ENUM('online','offline','degraded') DEFAULT 'offline',
    created_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE sales_logs (
    id           CHAR(36) PRIMARY KEY,
    router_id    CHAR(36) NOT NULL,
    voucher_code VARCHAR(32) NOT NULL,
    comment      VARCHAR(64),
    amount       DECIMAL(12,2) NOT NULL,
    channel      ENUM('voucher','cash','mobile-money') DEFAULT 'voucher',
    sold_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (router_id) REFERENCES routers(id),
    INDEX idx_sales_date (router_id, sold_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`;

export const CADDYFILE_CONFIG = `# /etc/caddy/Caddyfile — Remote WebFig HTTPS (hAP ax3 RouterOS v7)
{
    admin 127.0.0.1:2019
    email ops@mikrocloud.io
}

*.vpn.mikrocloud.io {
    tls {
        dns cloudflare {env.CF_API_TOKEN}
    }
    header {
        X-Frame-Options "SAMEORIGIN"
        X-Content-Type-Options "nosniff"
        -Server
    }
    import /etc/caddy/routers/*.caddy
}`;

export const NGINX_CONFIG = `# /etc/nginx/sites-available/webfig-ax3.conf
map $host $ax3_webfig_upstream {
    include /etc/nginx/maps/webfig_routes.map;
    default "";
}

server {
    listen 443 ssl http2;
    server_name *.vpn.mikrocloud.io;

    ssl_certificate     /etc/letsencrypt/live/vpn.mikrocloud.io/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/vpn.mikrocloud.io/privkey.pem;

    location / {
        proxy_pass http://$ax3_webfig_upstream;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Proto https;
        proxy_read_timeout 300s;
    }
}`;

export const BASH_VPN_PROVISION = `#!/usr/bin/env bash
# /usr/local/bin/mikhmon-wg-add.sh — Ajout à chaud d'un hAP ax3 WireGuard (0 ms downtime)
set -euo pipefail

VPN_IP="\${1:?IP 10.8.0.x}"
CLIENT_ID="\${2:?Identifiant session}"
WG_PUBKEY="\${3:?Clé publique WireGuard du hAP ax3}"

[[ "$VPN_IP" =~ ^10\\.8\\.0\\.([2-9]|[1-9][0-9]|1[0-9]{2}|2[0-4][0-9]|25[0-4])$ ]] || exit 1
wg set wg0 peer "$WG_PUBKEY" allowed-ips "\${VPN_IP}/32"
wg-quick save wg0
echo "OK: hAP ax3 $CLIENT_ID -> \${VPN_IP}/32 actif"`;

export const BASH_NAT_WINBOX = `#!/usr/bin/env bash
# /usr/local/bin/mikhmon-nat.sh — Redirection Remote Winbox (:1829x -> 10.8.0.x:8291)
set -euo pipefail

ACTION="\${1:?add|del}"
PUB_PORT="\${2:?Port public 18000-28000}"
VPN_IP="\${3:?IP VPN 10.8.0.x}"

if [[ "$ACTION" == "add" ]]; then
    iptables -t nat -A PREROUTING -i eth0 -p tcp --dport "$PUB_PORT" \\
        -j DNAT --to-destination "\${VPN_IP}:8291"
    iptables -A FORWARD -i eth0 -o wg0 -p tcp -d "$VPN_IP" --dport 8291 \\
        -m conntrack --ctstate NEW,ESTABLISHED,RELATED -j ACCEPT
else
    iptables -t nat -D PREROUTING -i eth0 -p tcp --dport "$PUB_PORT" \\
        -j DNAT --to-destination "\${VPN_IP}:8291" || true
fi
netfilter-persistent save > /dev/null`;

export const BASH_PROXY_WEBFIG = `#!/usr/bin/env bash
# /usr/local/bin/mikhmon-webfig.sh — Sous-domaine HTTPS WebFig sans redémarrer Caddy
set -euo pipefail

SUB="\${1:?ex: ax3-plateau}"
VPN_IP="\${2:?ex: 10.8.0.11}"
cat > "/etc/caddy/routers/\${SUB}.caddy" <<EOF
@\${SUB} host \${SUB}.vpn.mikrocloud.io
handle @\${SUB} {
    reverse_proxy \${VPN_IP}:80
}
EOF
caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile`;

export const SUDOERS_CONFIG = `# /etc/sudoers.d/mikhmon (chmod 440)
mikhmon ALL=(root) NOPASSWD: /usr/local/bin/mikhmon-wg-add.sh
mikhmon ALL=(root) NOPASSWD: /usr/local/bin/mikhmon-nat.sh
mikhmon ALL=(root) NOPASSWD: /usr/local/bin/mikhmon-webfig.sh`;

export const ROUTEROS_BACKEND_TS = `/**
 * Client REST natif MikroTik RouterOS v7 (dédié hAP ax3 · arm64)
 * Aucun socket binaire legacy : 100% HTTPS /rest/* (JSON).
 */
export interface Ax3Target {
  vpnIp: string;        // ex: "10.8.0.11"
  username: string;     // ex: "mikhmon_rest"
  password: string;
  port?: number;        // 443 (www-ssl)
}

export interface HotspotUserInput {
  server?: string;      // ex: "hotspot-ax3"
  name: string;
  password: string;
  profile: string;      // ex: "24H-STD"
  limitUptime?: string; // ex: "1d"
  limitBytesTotal?: string;
  comment?: string;     // ex: "vc-301-12.30.26"
}

export class RouterOsV7RestService {
  private async request<T>(
    target: Ax3Target,
    method: 'GET' | 'PUT' | 'PATCH' | 'POST' | 'DELETE',
    path: string,
    body?: Record<string, unknown>
  ): Promise<T> {
    const auth = Buffer.from(\`\${target.username}:\${target.password}\`).toString('base64');
    const url = \`https://\${target.vpnIp}:\${target.port ?? 443}\${path}\`;

    const res = await fetch(url, {
      method,
      headers: {
        Authorization: \`Basic \${auth}\`,
        'Content-Type': 'application/json',
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(5000),
    });

    if (!res.ok) {
      throw new Error(\`RouterOS v7 REST \${res.status}: \${await res.text()}\`);
    }
    return (res.status === 204 ? { ok: true } : res.json()) as Promise<T>;
  }

  // Ressources système hAP ax3 (CPU, RAM, HDD, tension, température, version)
  getSystemResource(target: Ax3Target) {
    return this.request<Record<string, string>>(target, 'GET', '/rest/system/resource');
  }

  // Trafic temps réel bridge-hotspot / wifi1 (5GHz AX) / wifi2 (2.4GHz AX)
  monitorTraffic(target: Ax3Target, iface = 'bridge-hotspot') {
    return this.request<Array<{ 'rx-bits-per-second': string; 'tx-bits-per-second': string }>>(
      target,
      'POST',
      '/rest/interface/monitor-traffic',
      { interface: iface, once: '' }
    );
  }

  // Créer un utilisateur / voucher Hotspot (RouterOS v7 REST PUT)
  createHotspotUser(target: Ax3Target, user: HotspotUserInput) {
    return this.request(target, 'PUT', '/rest/ip/hotspot/user', {
      server: user.server ?? 'all',
      name: user.name,
      password: user.password,
      profile: user.profile,
      ...(user.limitUptime ? { 'limit-uptime': user.limitUptime } : {}),
      ...(user.limitBytesTotal ? { 'limit-bytes-total': user.limitBytesTotal } : {}),
      comment: user.comment ?? 'mikhmon-v4',
    });
  }

  // Lister sessions actives
  listActiveSessions(target: Ax3Target) {
    return this.request<Array<Record<string, string>>>(target, 'GET', '/rest/ip/hotspot/active');
  }

  // Déconnecter un utilisateur actif en un clic
  disconnectActive(target: Ax3Target, activeId: string) {
    return this.request(
      target,
      'DELETE',
      \`/rest/ip/hotspot/active/\${encodeURIComponent(activeId)}\`
    );
  }

  // Bypass / supprimer un hôte Hotspot
  bypassHost(target: Ax3Target, macAddress: string, comment = 'bypass-mikhmon') {
    return this.request(target, 'PUT', '/rest/ip/hotspot/ip-binding', {
      'mac-address': macAddress,
      type: 'bypassed',
      comment,
    });
  }

  // Supprimer un cookie MAC
  removeCookie(target: Ax3Target, cookieId: string) {
    return this.request(
      target,
      'DELETE',
      \`/rest/ip/hotspot/cookie/\${encodeURIComponent(cookieId)}\`
    );
  }
}`;
