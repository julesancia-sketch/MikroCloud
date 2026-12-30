import type { HotspotProfile, MikroTikRouter, RscOptions } from '../types/mikrotik';

/**
 * Générateur de script MikroTik (.rsc) 100% dédié à RouterOS v7 & hAP ax3 (wifi-qcom / arm64).
 */
export function generateRouterOsScript(router: MikroTikRouter, options: RscOptions): string {
  const apiPassword = `MK#${router.serialNumber.slice(-6)}!9a`;
  const commentPrefix = `MikhmonV4-${router.webfigSubdomain}`;
  const vpsServerPubKey = 'kX7p2Qz9WmN4bV8cL1fR6hT3jY0sD5gA9uE2iO7wP4k=';
  const routerWgPrivKey = 'eB3n8Mq5KpW1xR4tZ7vC2fG9hJ6lY0sA3dU5iO8kL2m=';

  const lines: string[] = [
    `# =====================================================================`,
    `# Mikhmon v4 / MikroCloud — Auto-provisioning RouterOS v7 (hAP ax3)`,
    `# Routeur       : ${router.name}`,
    `# Modèle / Arch : ${router.model} (${router.architecture})`,
    `# RouterOS      : ${router.rosVersion} (REST API HTTPS native)`,
    `# Protocole VPN : ${options.protocol.toUpperCase()}`,
    `# IP Tunnel     : ${router.vpnIp}/24`,
    `# Winbox Public : ${options.vpsHost}:${router.winboxPublicPort} -> ${router.vpnIp}:8291`,
    `# WebFig HTTPS  : https://${router.webfigSubdomain}.${router.domainBase} -> http://${router.vpnIp}:${router.webfigTargetPort}`,
    `# =====================================================================`,
    ``,
    `/system identity set name="${router.sessionName}"`,
    `/system ntp client set enabled=yes`,
    `/system ntp client servers add address=pool.ntp.org`,
    `/system ntp client servers add address=time.cloudflare.com`,
    ``,
    `# --- 1. Tunnel VPN (${options.protocol.toUpperCase()} · RouterOS v7) ---`,
  ];

  if (options.protocol === 'wireguard') {
    lines.push(
      `/interface wireguard`,
      `add listen-port=13231 mtu=1420 name=wg-mikhmon private-key="${routerWgPrivKey}" comment="${commentPrefix}"`,
      ``,
      `/ip address`,
      `add address=${router.vpnIp}/24 interface=wg-mikhmon network=10.8.0.0 comment="${commentPrefix}"`,
      ``,
      `/interface wireguard peers`,
      `add allowed-address=10.8.0.0/24 endpoint-address=${options.vpsHost} endpoint-port=51820 interface=wg-mikhmon persistent-keepalive=25s public-key="${vpsServerPubKey}" comment="Hub-Mikhmon"`
    );
  } else if (options.protocol === 'openvpn') {
    lines.push(
      `/ppp profile`,
      `add name="prof-mikhmon-vpn" change-tcp-mss=yes use-encryption=yes comment="${commentPrefix}"`,
      `/interface ovpn-client`,
      `add name=ovpn-mikhmon connect-to=${options.vpsHost} port=1194 mode=ip protocol=tcp \\`,
      `    user="${router.vpnUsername}" password="VP#${router.id.slice(-3)}x9Km" profile="prof-mikhmon-vpn" \\`,
      `    cipher=aes256-cbc auth=sha256 verify-server-certificate=yes tls-version=only-1.2 add-default-route=no comment="${commentPrefix}"`
    );
  } else {
    lines.push(
      `/interface l2tp-client`,
      `add name=l2tp-mikhmon connect-to=${options.vpsHost} user="${router.vpnUsername}" password="VP#${router.id.slice(-3)}x9Km" \\`,
      `    use-ipsec=yes ipsec-secret="IPSEC-${router.serialNumber.slice(-8)}" allow=mschap2 add-default-route=no comment="${commentPrefix}"`
    );
  }

  if (options.includeWifi6Bridge) {
    lines.push(
      ``,
      `# --- 2. Bridge Hotspot & Wi-Fi 6 hAP ax3 (package wifi-qcom) ---`,
      `/interface bridge add name=${router.hotspotInterface} comment="Bridge-Hotspot-AX3"`,
      `/interface bridge port add bridge=${router.hotspotInterface} interface=wifi1 comment="5GHz-802.11ax"`,
      `/interface bridge port add bridge=${router.hotspotInterface} interface=wifi2 comment="2.4GHz-802.11ax"`,
      `/interface wifi set [find default-name=wifi1] disabled=no configuration.mode=ap configuration.ssid="WiFi6-Hotspot-5G"`,
      `/interface wifi set [find default-name=wifi2] disabled=no configuration.mode=ap configuration.ssid="WiFi6-Hotspot-2G"`,
      `/ip address add address=10.5.50.1/24 interface=${router.hotspotInterface} network=10.5.50.0`,
      `/ip pool add name=hs-pool-ax3 ranges=10.5.50.10-10.5.50.250`,
      `/ip hotspot profile add name=hsprof-ax3 hotspot-address=10.5.50.1 dns-name="${router.hotspotDns}" login-by=http-chap,http-pap,mac-cookie`,
      `/ip hotspot add name=${router.hotspotServerName} interface=${router.hotspotInterface} address-pool=hs-pool-ax3 profile=hsprof-ax3 disabled=no`
    );
  }

  lines.push(
    ``,
    `# --- 3. Utilisateur REST API v7 (moindre privilège) ---`,
    `/user group`,
    `add name=grp-mikhmon-v7 policy=read,write,api,rest-api,test,sensitive,!reboot,!policy,!password,!ftp,!telnet,!ssh comment="${commentPrefix}"`,
    `/user`,
    `add name="${router.apiUser}" password="${apiPassword}" group=grp-mikhmon-v7 address=10.8.0.0/24 comment="${commentPrefix}"`
  );

  const restrictedAddr = options.restrictServicesToVpn ? ' address=10.8.0.0/24' : '';
  lines.push(
    ``,
    `# --- 4. Activation API REST HTTPS (443) & durcissement /ip service ---`,
    `/ip service set telnet disabled=yes`,
    `/ip service set ftp disabled=yes`,
    `/ip service set api disabled=yes`,
    `/ip service set www disabled=no port=80${restrictedAddr}`,
    `/ip service set winbox disabled=no port=8291${restrictedAddr}`
  );

  if (options.enableRestHttps) {
    lines.push(
      `/certificate add name=ca-mikhmon common-name="mikhmon-v7-ca" key-size=2048 days-valid=3650 key-usage=key-cert-sign,crl-sign`,
      `/certificate sign ca-mikhmon`,
      `/certificate add name=tls-rest common-name="${router.vpnIp}" key-size=2048 days-valid=1825 key-usage=tls-server`,
      `/certificate sign tls-rest ca=ca-mikhmon`,
      `/ip service set www-ssl disabled=no port=443 certificate=tls-rest tls-version=only-1.2${restrictedAddr}`,
      `# Test API REST v7 : curl -k -u ${router.apiUser}:**** https://${router.vpnIp}/rest/system/resource`
    );
  }

  if (options.hardeningFirewall) {
    const ifaceName =
      options.protocol === 'wireguard'
        ? 'wg-mikhmon'
        : options.protocol === 'openvpn'
          ? 'ovpn-mikhmon'
          : 'l2tp-mikhmon';

    lines.push(
      ``,
      `# --- 5. Pare-feu input (Winbox/WebFig/REST uniquement via VPN) ---`,
      `/ip firewall filter`,
      `add chain=input action=accept connection-state=established,related comment="${commentPrefix}-est"`,
      `add chain=input action=accept in-interface=${ifaceName} src-address=10.8.0.0/24 dst-port=8291,80,443 protocol=tcp comment="${commentPrefix}-allow-mgmt"`,
      `add chain=input action=accept in-interface=${ifaceName} protocol=icmp comment="${commentPrefix}-allow-icmp"`,
      `add chain=input action=drop dst-port=8291,8728,8729 protocol=tcp comment="${commentPrefix}-drop-wan"`
    );
  }

  lines.push(
    ``,
    `/ping ${options.vpnGatewayIp} count=3`,
    `:put "Mikhmon v4 + hAP ax3 RouterOS v7 prêt : ${router.vpnIp}"`
  );

  return lines.join('\n');
}

/**
 * Script on-login style Mikhmon v4 adapté à RouterOS v7 (date ISO YYYY-MM-DD native !).
 */
export function generateProfileOnLoginScript(profile: HotspotProfile): string {
  const modeLabel =
    profile.expireMode === 'remc'
      ? 'Remove & Record (Mikhmon)'
      : profile.expireMode === 'rem'
        ? 'Remove Only'
        : 'Notice Only';

  return [
    `:put (",${profile.expireMode},${profile.price},${profile.validity},${profile.sellingPrice},,${profile.lockUser ? 'Enable' : 'Disable'},");`,
    `# Compatible RouterOS v7 (format de date ISO YYYY-MM-DD)`,
    `# Mode d'expiration : ${modeLabel}`,
    `:local u $user; :local mac $"mac-address";`,
    profile.lockUser
      ? `/ip hotspot user set [find name=$u] mac-address=$mac;`
      : `# Lock MAC désactivé pour ce profil`,
    `:local comment [/ip hotspot user get [find name=$u] comment];`,
    `:local today [/system clock get date]; :local now [/system clock get time];`,
    `:if ([:find $comment "exp:"] = nil) do={`,
    `  /ip hotspot user set [find name=$u] comment=($comment . " | exp:" . $today . " " . $now);`,
    `  /system scheduler add name=("exp-" . $u) interval=${profile.validity} on-event="/ip hotspot user ${profile.expireMode === 'ntf' ? 'set [find name=$u] limit-uptime=1s' : 'remove [find name=$u]'}; /ip hotspot active remove [find user=$u]; /system scheduler remove [find name=(\"exp-\" . $u)]" comment="Mikhmon-v4-${profile.name}";`,
    `  /log info "Mikhmon v4: activation $u ($mac) - ${profile.name} (${profile.sellingPrice} Ar)";`,
    `}`
  ].join('\n');
}
