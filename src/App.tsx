import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  BarChart3,
  BookOpen,
  Copy,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Plus,
  Printer,
  Router,
  Sun,
  Ticket,
  UserPlus,
  Wifi,
  X,
} from 'lucide-react';
import { ArchitectureView } from './components/ArchitectureView';
import { HostsCookiesView } from './components/HostsCookiesView';
import { HotspotUsersView } from './components/HotspotUsersView';
import { type AccountRecord, LoginPage } from './components/LoginPage';
import { MikhmonDashboard } from './components/MikhmonDashboard';
import { ProfilesView } from './components/ProfilesView';
import { RoutersVpnView } from './components/RoutersVpnView';
import { SessionsSalesView } from './components/SessionsSalesView';
import { VouchersView } from './components/VouchersView';
import {
  DEFAULT_DOMAIN_BASE,
  DEFAULT_VOUCHER_PRICE_COLORS,
  DEFAULT_VOUCHER_TEMPLATE,
} from './data/seedData';
import type {
  ActiveNavSection,
  ActiveSession,
  CurrencyCode,
  HotspotCookie,
  HotspotHost,
  HotspotLogEntry,
  HotspotProfile,
  MikroTikRouter,
  SaleRecord,
  VoucherBatch,
  VoucherItem,
  VoucherTemplateConfig,
  VpnProtocol,
} from './types/mikrotik';

const ACCOUNTS_KEY = 'mikhmon_v4_accounts_v1';
const ACTIVE_SESSION_KEY = 'mikhmon_v4_current_user_v1';

interface WorkspaceState {
  routers: MikroTikRouter[];
  activeRouterId: string | null;
  profiles: HotspotProfile[];
  batches: VoucherBatch[];
  vouchers: VoucherItem[];
  sessions: ActiveSession[];
  hosts: HotspotHost[];
  cookies: HotspotCookie[];
  logs: HotspotLogEntry[];
  sales: SaleRecord[];
  template: VoucherTemplateConfig;
  currency: CurrencyCode;
  darkMode: boolean;
}

function createEmptyWorkspace(): WorkspaceState {
  return {
    routers: [],
    activeRouterId: null,
    profiles: [],
    batches: [],
    vouchers: [],
    sessions: [],
    hosts: [],
    cookies: [],
    logs: [],
    sales: [],
    template: DEFAULT_VOUCHER_TEMPLATE,
    currency: 'MGA',
    darkMode: false,
  };
}

function loadAccounts(): AccountRecord[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    return raw ? (JSON.parse(raw) as AccountRecord[]) : [];
  } catch {
    return [];
  }
}

function saveAccounts(accounts: AccountRecord[]) {
  try {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch {
    // Ignore storage quota issues
  }
}

function workspaceKeyFor(accountId: string) {
  return `mikhmon_v4_ws_${accountId}`;
}

function loadWorkspace(accountId: string): WorkspaceState {
  try {
    const raw = localStorage.getItem(workspaceKeyFor(accountId));
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<WorkspaceState>;
      return {
        ...createEmptyWorkspace(),
        ...parsed,
        template: {
          ...DEFAULT_VOUCHER_TEMPLATE,
          ...(parsed.template ?? {}),
          colorByPrice: parsed.template?.colorByPrice ?? true,
          priceColors:
            parsed.template?.priceColors && parsed.template.priceColors.length > 0
              ? parsed.template.priceColors
              : DEFAULT_VOUCHER_PRICE_COLORS,
          codeFontSize: parsed.template?.codeFontSize ?? 16,
          autoFitCode: parsed.template?.autoFitCode ?? true,
        },
      };
    }
  } catch {
    // Ignore parse error
  }
  return createEmptyWorkspace();
}

async function hashPassword(password: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const buf = await crypto.subtle.digest(
      'SHA-256',
      new TextEncoder().encode(`mikhmon_v4_salt::${password}`)
    );
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Safe fallback for non-HTTPS contexts
  let h = 2166136261;
  for (let i = 0; i < password.length; i++) {
    h ^= password.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `fnv-${(h >>> 0).toString(16)}`;
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 26);
}

function randomToken(length: number, charset: 'numeric' | 'alnum'): string {
  if (length <= 0) return '';
  const chars =
    charset === 'numeric' ? '0123456789' : 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

export default function App() {
  const [accounts, setAccounts] = useState<AccountRecord[]>(() => loadAccounts());
  const [currentAccountId, setCurrentAccountId] = useState<string | null>(() => {
    try {
      const saved = localStorage.getItem(ACTIVE_SESSION_KEY);
      if (saved && loadAccounts().some((a) => a.id === saved)) return saved;
    } catch {
      // Ignore
    }
    return null;
  });

  const [state, setState] = useState<WorkspaceState>(() =>
    currentAccountId ? loadWorkspace(currentAccountId) : createEmptyWorkspace()
  );

  const [activeNav, setActiveNav] = useState<ActiveNavSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [webfigRouter, setWebfigRouter] = useState<MikroTikRouter | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Add hAP ax3 form state
  const [newName, setNewName] = useState('');
  const [newSite, setNewSite] = useState('');
  const [newSessionCode, setNewSessionCode] = useState('');
  const [newApiUser, setNewApiUser] = useState('mikhmon_rest');
  const [newHotspotDns, setNewHotspotDns] = useState('wifi.local');
  const [newProtocol, setNewProtocol] = useState<VpnProtocol>('wireguard');

  const currentAccount = useMemo(
    () => accounts.find((a) => a.id === currentAccountId) ?? null,
    [accounts, currentAccountId]
  );

  // Persist workspace strictly inside the logged-in account key
  useEffect(() => {
    if (!currentAccountId) return;
    try {
      localStorage.setItem(workspaceKeyFor(currentAccountId), JSON.stringify(state));
    } catch {
      // Ignore
    }
  }, [state, currentAccountId]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', state.darkMode);
  }, [state.darkMode]);

  const activeRouter =
    state.routers.find((r) => r.id === state.activeRouterId) ?? state.routers[0] ?? null;

  const notify = (message: string) => {
    setToast(message);
    window.clearTimeout((window as unknown as { __mcToast?: number }).__mcToast);
    (window as unknown as { __mcToast?: number }).__mcToast = window.setTimeout(() => {
      setToast(null);
    }, 3200);
  };

  const handleCopy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      notify(label);
    } catch {
      notify('Sélectionnez le texte manuellement pour copier.');
    }
  };

  const handleRegister = async (
    fullName: string,
    username: string,
    password: string
  ): Promise<string | null> => {
    if (accounts.some((a) => a.username === username)) {
      return 'Cet identifiant existe déjà. Connectez-vous ou choisissez un autre nom.';
    }
    const passwordHash = await hashPassword(password);
    const newAccount: AccountRecord = {
      id: `usr-${Date.now()}`,
      fullName,
      username,
      passwordHash,
      createdAt: new Date().toISOString(),
    };
    const nextAccounts = [...accounts, newAccount];
    setAccounts(nextAccounts);
    saveAccounts(nextAccounts);

    const emptyWs = createEmptyWorkspace();
    localStorage.setItem(workspaceKeyFor(newAccount.id), JSON.stringify(emptyWs));
    localStorage.setItem(ACTIVE_SESSION_KEY, newAccount.id);

    setCurrentAccountId(newAccount.id);
    setState(emptyWs);
    setActiveNav('dashboard');
    notify(`Bienvenue ${fullName}. Votre espace vierge est prêt.`);
    return null;
  };

  const handleLogin = async (
    username: string,
    password: string
  ): Promise<string | null> => {
    const account = accounts.find((a) => a.username === username);
    if (!account) {
      return 'Compte introuvable. Créez un compte pour commencer.';
    }
    const passwordHash = await hashPassword(password);
    if (account.passwordHash !== passwordHash) {
      return 'Mot de passe incorrect.';
    }
    localStorage.setItem(ACTIVE_SESSION_KEY, account.id);
    setCurrentAccountId(account.id);
    setState(loadWorkspace(account.id));
    setActiveNav('dashboard');
    notify(`Connecté en tant que ${account.fullName}`);
    return null;
  };

  const handleLogout = () => {
    localStorage.removeItem(ACTIVE_SESSION_KEY);
    setCurrentAccountId(null);
    setState(createEmptyWorkspace());
    setAddModalOpen(false);
    setWebfigRouter(null);
  };

  const nextAllocation = useMemo(() => {
    const maxOctet = state.routers.length
      ? Math.max(10, ...state.routers.map((r) => Number(r.vpnIp.split('.')[3]) || 10))
      : 10;
    const nextOctet = Math.min(254, maxOctet + 1);
    const maxPort = state.routers.length
      ? Math.max(18290, ...state.routers.map((r) => r.winboxPublicPort))
      : 18290;
    return {
      vpnIp: `10.8.0.${nextOctet}`,
      winboxPort: maxPort + 1,
      subdomain: slugify(newName || `ax3-${nextOctet}`),
    };
  }, [state.routers, newName]);

  if (!currentAccount) {
    return (
      <LoginPage
        hasExistingAccounts={accounts.length > 0}
        onRegister={handleRegister}
        onLogin={handleLogin}
      />
    );
  }

  const pushLog = (
    routerId: string,
    user: string,
    ipAddress: string,
    event: string,
    level: 'info' | 'warning' | 'error' = 'info'
  ) => {
    const time = new Date().toLocaleTimeString('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    const entry: HotspotLogEntry = {
      id: `lg-${Date.now()}`,
      routerId,
      time,
      user,
      ipAddress,
      event,
      level,
    };
    setState((prev) => ({
      ...prev,
      logs: [entry, ...prev.logs].slice(0, 30),
    }));
  };

  const handleCreateRouter = (e: React.FormEvent) => {
    e.preventDefault();
    const safeName = newName.trim();
    if (!safeName) return;
    const sub = slugify(safeName) || `ax3-${Date.now().toString().slice(-4)}`;
    const session = (newSessionCode.trim() || sub).toUpperCase().slice(0, 14);
    const id = `ax3-${Date.now().toString().slice(-5)}`;

    const router: MikroTikRouter = {
      id,
      name: safeName,
      sessionName: session,
      siteLocation: newSite.trim() || 'Non renseigné',
      model: 'hAP ax3 (C53UiG+5HPaxD2HPaxD)',
      architecture: 'arm64',
      serialNumber: `AX3-${Date.now().toString(36).toUpperCase()}`,
      rosVersion: '7.17',
      rosMajor: 'v7',
      apiMode: 'rest',
      apiPort: 443,
      apiUser: newApiUser.trim() || 'mikhmon_rest',
      vpnProtocol: newProtocol,
      vpnIp: nextAllocation.vpnIp,
      vpnUsername: `wg_${sub.replace(/-/g, '_')}`,
      vpnPublicKey: '',
      winboxPublicPort: nextAllocation.winboxPort,
      webfigSubdomain: sub,
      webfigTargetPort: 80,
      domainBase: DEFAULT_DOMAIN_BASE,
      status: 'offline',
      cpuLoad: 0,
      cpuCount: 4,
      cpuFreqMhz: 1800,
      ramUsedMb: 0,
      ramTotalMb: 1024,
      hddFreeMb: 96,
      hddTotalMb: 128,
      voltage: 0,
      temperatureC: 0,
      uptime: '0j 00h 00m',
      activeUsers: 0,
      lastSeenAt: new Date().toISOString(),
      latencyMs: 0,
      hotspotInterface: 'bridge-hotspot',
      hotspotServerName: 'hotspot-ax3',
      hotspotDns: newHotspotDns.trim() || 'wifi.local',
      wifi5GhzClients: 0,
      wifi2GhzClients: 0,
      txMbps: 0,
      rxMbps: 0,
    };

    setState((prev) => ({
      ...prev,
      routers: [router, ...prev.routers],
      activeRouterId: router.id,
    }));
    setAddModalOpen(false);
    setNewName('');
    setNewSite('');
    setNewSessionCode('');
    setActiveNav('system');
    notify(
      `Routeur ${router.sessionName} ajouté. Collez le script .rsc dans votre hAP ax3 pour le connecter.`
    );
  };

  const handleDeleteRouter = (id: string) => {
    setState((prev) => {
      const remaining = prev.routers.filter((r) => r.id !== id);
      return {
        ...prev,
        routers: remaining,
        activeRouterId:
          prev.activeRouterId === id ? remaining[0]?.id ?? null : prev.activeRouterId,
        sessions: prev.sessions.filter((s) => s.routerId !== id),
        vouchers: prev.vouchers.filter((v) => v.routerId !== id),
        batches: prev.batches.filter((b) => b.routerId !== id),
        hosts: prev.hosts.filter((h) => h.routerId !== id),
        cookies: prev.cookies.filter((c) => c.routerId !== id),
      };
    });
    notify('Routeur supprimé.');
  };

  const handleGenerateBatch = (params: {
    routerId: string;
    profileId: string;
    quantity: number;
    prefix: string;
    length: number;
    mode: 'same' | 'separate';
    charset: 'numeric' | 'alnum';
    limitUptime: string;
    limitBytesTotal: string;
    comment: string;
  }) => {
    const profile = state.profiles.find((p) => p.id === params.profileId);
    const router = state.routers.find((r) => r.id === params.routerId);
    if (!profile || !router) return;

    const batchId = `batch-${Date.now().toString().slice(-5)}`;
    const now = new Date().toISOString();

    const newVouchers: VoucherItem[] = Array.from({ length: params.quantity }, (_, i) => {
      const code = `${params.prefix}${randomToken(params.length, params.charset)}`;
      const password = params.mode === 'same' ? code : randomToken(4, 'numeric');
      return {
        id: `vc-${Date.now()}-${i}`,
        batchId,
        routerId: router.id,
        profileId: profile.id,
        serverName: router.hotspotServerName,
        code,
        password,
        mode: params.mode,
        price: profile.sellingPrice,
        validity: profile.validity,
        rateLimit: profile.rateLimit,
        limitUptime: params.limitUptime || profile.validity,
        limitBytesTotal: params.limitBytesTotal || undefined,
        comment: params.comment,
        status: 'available',
        createdAt: now,
      };
    });

    const newBatch: VoucherBatch = {
      id: batchId,
      routerId: router.id,
      profileId: profile.id,
      comment: params.comment,
      prefix: params.prefix,
      quantity: params.quantity,
      mode: params.mode,
      createdAt: now,
      unitPrice: profile.sellingPrice,
      totalValue: profile.sellingPrice * params.quantity,
    };

    setState((prev) => ({
      ...prev,
      batches: [newBatch, ...prev.batches],
      vouchers: [...newVouchers, ...prev.vouchers],
    }));

    pushLog(
      router.id,
      router.apiUser,
      router.vpnIp,
      `batch created: ${params.quantity} users (${params.comment})`
    );
    notify(`${params.quantity} tickets générés sur ${router.sessionName}`);
  };

  const handleDeleteVoucher = (id: string) => {
    setState((prev) => ({
      ...prev,
      vouchers: prev.vouchers.filter((v) => v.id !== id),
    }));
    notify('Utilisateur supprimé.');
  };

  const handleAddProfile = (data: Omit<HotspotProfile, 'id'>) => {
    const profile: HotspotProfile = { ...data, id: `prof-${Date.now().toString().slice(-5)}` };
    setState((prev) => ({ ...prev, profiles: [...prev.profiles, profile] }));
    notify(`Profil « ${profile.name} » enregistré.`);
  };

  const handleDeleteProfile = (id: string) => {
    setState((prev) => ({ ...prev, profiles: prev.profiles.filter((p) => p.id !== id) }));
    notify('Profil supprimé.');
  };

  const handleDisconnectSession = (session: ActiveSession) => {
    setState((prev) => ({
      ...prev,
      sessions: prev.sessions.filter((s) => s.id !== session.id),
      routers: prev.routers.map((r) =>
        r.id === session.routerId
          ? { ...r, activeUsers: Math.max(0, r.activeUsers - 1) }
          : r
      ),
    }));
    pushLog(session.routerId, session.username, session.ipAddress, 'disconnected', 'warning');
    notify(`${session.username} déconnecté.`);
  };

  const handleToggleBypass = (host: HotspotHost) => {
    setState((prev) => ({
      ...prev,
      hosts: prev.hosts.map((h) =>
        h.id === host.id ? { ...h, bypassed: !h.bypassed } : h
      ),
    }));
    notify(
      host.bypassed
        ? `Bypass retiré pour ${host.macAddress}`
        : `MAC ${host.macAddress} ajoutée en bypass.`
    );
  };

  const handleRemoveHost = (host: HotspotHost) => {
    setState((prev) => ({ ...prev, hosts: prev.hosts.filter((h) => h.id !== host.id) }));
    notify(`Hôte ${host.address} retiré.`);
  };

  const handleRemoveCookie = (ck: HotspotCookie) => {
    setState((prev) => ({ ...prev, cookies: prev.cookies.filter((c) => c.id !== ck.id) }));
    notify(`Cookie MAC de ${ck.user} supprimé.`);
  };

  const activeCounts = {
    users: activeRouter ? state.vouchers.filter((v) => v.routerId === activeRouter.id).length : 0,
    active: activeRouter ? state.sessions.filter((s) => s.routerId === activeRouter.id).length : 0,
    hosts: activeRouter ? state.hosts.filter((h) => h.routerId === activeRouter.id).length : 0,
  };

  const sectionTitle: Record<ActiveNavSection, string> = {
    dashboard: activeRouter ? `Vue d’ensemble — ${activeRouter.sessionName}` : 'Vue d’ensemble',
    users: activeRouter ? `Tickets & accès — ${activeRouter.sessionName}` : 'Tickets & accès',
    generate: activeRouter ? `Générer des tickets — ${activeRouter.sessionName}` : 'Générer des tickets',
    profiles: activeRouter ? `Forfaits & débits — ${activeRouter.sessionName}` : 'Forfaits & débits',
    active: activeRouter ? `Clients connectés — ${activeRouter.sessionName}` : 'Clients connectés',
    hosts: activeRouter ? `Appareils & MAC — ${activeRouter.sessionName}` : 'Appareils & MAC',
    vouchers: activeRouter ? `Modèles de tickets — ${activeRouter.sessionName}` : 'Modèles de tickets',
    reports: activeRouter ? `Recettes & ventes — ${activeRouter.sessionName}` : 'Recettes & ventes',
    system: 'Routeurs & accès VPN',
    architecture: 'Architecture & déploiement',
  };

  const renderEmptyRouterCard = (hint: string) => (
    <div className="space-y-8">
      <section className="grid grid-cols-1 items-stretch overflow-hidden rounded-2xl border border-slate-200/80 bg-white lg:grid-cols-12 dark:border-slate-800 dark:bg-[#111720]">
        <div className="flex flex-col justify-center p-8 sm:p-10 lg:col-span-6">
          <p className="text-xs font-semibold tracking-wide text-[#0F766E] dark:text-teal-400">
            Console Wi-Fi Zone
          </p>
          <h2 className="mt-3 font-display text-2xl font-bold leading-tight text-slate-900 sm:text-3xl dark:text-slate-100">
            Pilotez vos zones <span className="whitespace-nowrap">Wi-Fi</span> en toute simplicité.
          </h2>
          <p className="mt-3 max-w-lg text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            {hint}
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setAddModalOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0F766E] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0D625C] whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              Ajouter une zone Wi-Fi
            </button>
            <button
              type="button"
              onClick={() => setActiveNav('vouchers')}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Modèles de tickets
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="relative min-h-[240px] bg-slate-100 lg:col-span-6 dark:bg-slate-900">
          <img
            src="/src/assets/images/wifizone_hero_spot_1798657635839.jpg"
            alt="Espace Wi-Fi Zone moderne et lumineux"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover object-center lg:absolute lg:inset-0"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-[#0B0F14]/15 via-transparent to-transparent"
          />
        </div>
      </section>

      <section className="grid grid-cols-1 gap-6 border-t border-slate-200/80 pt-7 md:grid-cols-3 dark:border-slate-800">
        <div>
          <p className="font-mono text-xs font-semibold text-[#0F766E] dark:text-teal-400">
            01
          </p>
          <h3 className="mt-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
            Connectez votre routeur
          </h3>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            Déclarez votre point d’accès MikroTik hAP ax3 pour obtenir son IP VPN et son script d’installation prêt à coller.
          </p>
        </div>

        <div className="md:border-l md:border-slate-200/80 md:pl-6 dark:md:border-slate-800">
          <p className="font-mono text-xs font-semibold text-[#0F766E] dark:text-teal-400">
            02
          </p>
          <h3 className="mt-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
            Créez vos forfaits Wi-Fi
          </h3>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            Définissez vos tarifs en Ariary, durées de validité, débits descendant/montant et règles de verrouillage MAC.
          </p>
        </div>

        <div className="md:border-l md:border-slate-200/80 md:pl-6 dark:md:border-slate-800">
          <p className="font-mono text-xs font-semibold text-[#0F766E] dark:text-teal-400">
            03
          </p>
          <h3 className="mt-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
            Générez et imprimez
          </h3>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            Éditez vos lots de tickets personnalisés avec ou sans QR Code, prêts pour imprimante thermique 58/80 mm ou A4.
          </p>
        </div>
      </section>
    </div>
  );

  const navBtn = (
    id: ActiveNavSection,
    label: string,
    Icon: typeof LayoutDashboard,
    badge?: number
  ) => {
    const active = activeNav === id;
    return (
      <button
        key={id}
        type="button"
        onClick={() => {
          setActiveNav(id);
          setMobileMenuOpen(false);
        }}
        className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-[13px] font-medium transition-colors whitespace-nowrap ${
          active
            ? 'bg-[#0F766E]/10 text-[#0F766E] font-semibold dark:bg-teal-500/15 dark:text-teal-300'
            : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100'
        }`}
      >
        <span className="flex items-center gap-2.5">
          <Icon className="h-4 w-4 shrink-0" />
          <span>{label}</span>
        </span>
        {typeof badge === 'number' && (
          <span
            className={`font-mono text-[11px] tabular-nums ${
              active ? 'text-[#0F766E] dark:text-teal-300' : 'text-slate-400 dark:text-slate-500'
            }`}
          >
            {badge}
          </span>
        )}
      </button>
    );
  };

  return (
    <div className="min-h-screen bg-[#F6F8FA] text-[#0F172A] dark:bg-[#0B0F14] dark:text-slate-100">
      {mobileMenuOpen && (
        <div
          className="no-print fixed inset-0 z-40 bg-slate-950/40 backdrop-blur-[2px] lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Modern Architectural Sidebar (Pearl Light / Obsidian Dark) */}
      <aside
        className={`no-print fixed inset-y-0 left-0 z-50 flex w-[256px] flex-col border-r border-slate-200/80 bg-white text-slate-900 transition-transform duration-200 lg:translate-x-0 dark:border-slate-800/80 dark:bg-[#0E141B] dark:text-slate-100 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-100 px-5 dark:border-slate-800/80">
          <button
            type="button"
            onClick={() => setActiveNav('dashboard')}
            className="flex items-center gap-2.5 text-left"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0F766E] text-white shrink-0">
              <Wifi className="h-4 w-4" />
            </div>
            <div>
              <p className="font-display text-sm font-bold leading-none tracking-tight text-slate-900 whitespace-nowrap dark:text-white">
                MikroCloud
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                Gestion Wi-Fi Zone
              </p>
            </div>
          </button>
          <button
            type="button"
            aria-label="Fermer le menu"
            onClick={() => setMobileMenuOpen(false)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 lg:hidden dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Active Wi-Fi Zone Switcher */}
        <div className="border-b border-slate-100 px-4 py-3.5 dark:border-slate-800/80">
          <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Zone Wi-Fi active
          </label>
          {state.routers.length > 0 ? (
            <select
              value={activeRouter?.id ?? ''}
              onChange={(e) =>
                setState((prev) => ({ ...prev, activeRouterId: e.target.value }))
              }
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs font-medium text-slate-900 focus:border-[#0F766E] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              {state.routers.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.sessionName} ({r.vpnIp})
                </option>
              ))}
            </select>
          ) : (
            <button
              type="button"
              onClick={() => setAddModalOpen(true)}
              className="mt-1.5 w-full rounded-xl border border-dashed border-slate-300 px-3 py-2 text-left text-xs font-medium text-slate-600 transition-colors hover:border-[#0F766E] hover:text-[#0F766E] dark:border-slate-700 dark:text-slate-400 dark:hover:border-teal-400 dark:hover:text-teal-300"
            >
              + Ajouter une zone Wi-Fi
            </button>
          )}
        </div>

        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
          <div className="space-y-1">
            {navBtn('dashboard', 'Vue d’ensemble', LayoutDashboard)}
          </div>

          <div className="space-y-1">
            <p className="px-3 pb-1 text-[11px] font-semibold text-slate-400 dark:text-slate-500">
              Zones Wi-Fi
            </p>
            {navBtn('active', 'Clients connectés', Activity, activeCounts.active)}
            {navBtn('users', 'Tickets & accès', Ticket, activeCounts.users)}
            {navBtn('generate', 'Générer des tickets', UserPlus)}
            {navBtn('profiles', 'Forfaits & débits', Layers, state.profiles.length)}
            {navBtn('hosts', 'Appareils & MAC', Wifi, activeCounts.hosts)}
          </div>

          <div className="space-y-1">
            <p className="px-3 pb-1 text-[11px] font-semibold text-slate-400 dark:text-slate-500">
              Facturation
            </p>
            {navBtn('vouchers', 'Modèles de tickets', Printer)}
            {navBtn('reports', 'Recettes & ventes', BarChart3)}
          </div>

          <div className="space-y-1">
            <p className="px-3 pb-1 text-[11px] font-semibold text-slate-400 dark:text-slate-500">
              Infrastructure
            </p>
            {navBtn('system', 'Routeurs & VPN', Router, state.routers.length)}
            {navBtn('architecture', 'Architecture', BookOpen)}
          </div>
        </nav>

        <div className="space-y-2 border-t border-slate-100 p-4 dark:border-slate-800/80">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Devise</span>
            <select
              value={state.currency}
              onChange={(e) =>
                setState((prev) => ({ ...prev, currency: e.target.value as CurrencyCode }))
              }
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-xs text-slate-800 focus:border-[#0F766E] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              <option value="MGA">MGA (Ar)</option>
              <option value="EUR">EUR (€)</option>
              <option value="USD">USD ($)</option>
            </select>
          </div>

          <button
            type="button"
            onClick={() => setState((prev) => ({ ...prev, darkMode: !prev.darkMode }))}
            className="flex w-full items-center justify-between rounded-xl border border-slate-200/80 px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800/70"
          >
            <span>{state.darkMode ? 'Thème clair' : 'Thème sombre'}</span>
            {state.darkMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          </button>

          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-200/80 px-3 py-2 text-xs font-medium text-slate-600 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700 dark:border-slate-800 dark:text-slate-400 dark:hover:border-red-900/50 dark:hover:bg-red-950/30 dark:hover:text-red-300"
          >
            <span className="min-w-0 truncate">Déconnexion ({currentAccount.username})</span>
            <LogOut className="h-3.5 w-3.5 shrink-0" />
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="lg:pl-[256px]">
        <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200/80 bg-[#F6F8FA]/90 px-4 backdrop-blur-md sm:px-8 dark:border-slate-800/80 dark:bg-[#0B0F14]/90">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              aria-label="Ouvrir le menu"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-200/60 lg:hidden dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="truncate font-display text-sm font-semibold text-slate-900 sm:text-base dark:text-slate-100">
              {sectionTitle[activeNav]}
            </h1>
          </div>

          <button
            type="button"
            onClick={() => setAddModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0D625C] whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            Nouvelle zone
          </button>
        </header>

        <main className="mx-auto max-w-[1320px] p-4 sm:p-8">
          {activeNav === 'dashboard' &&
            (activeRouter ? (
              <MikhmonDashboard
                router={activeRouter}
                profiles={state.profiles}
                sessions={state.sessions}
                vouchers={state.vouchers}
                sales={state.sales}
                logs={state.logs}
                currency={state.currency}
                onNavigate={(sec) => setActiveNav(sec)}
                onOpenWebfig={(r) => setWebfigRouter(r)}
              />
            ) : (
              renderEmptyRouterCard(
                `Bonjour ${currentAccount.fullName}. Votre compte est vierge : ajoutez votre premier routeur MikroTik hAP ax3 (RouterOS v7) pour générer son script WireGuard et gérer vos vouchers en Ariary.`
              )
            ))}

          {(activeNav === 'users' || activeNav === 'generate') &&
            (activeRouter ? (
              <HotspotUsersView
                mode={activeNav}
                router={activeRouter}
                profiles={state.profiles}
                vouchers={state.vouchers}
                currency={state.currency}
                onGenerateBatch={handleGenerateBatch}
                onDeleteVoucher={handleDeleteVoucher}
                onOpenPrint={() => setActiveNav('vouchers')}
              />
            ) : (
              renderEmptyRouterCard(
                'Ajoutez d’abord un routeur hAP ax3 et un profil Hotspot avant de créer vos utilisateurs et vouchers.'
              )
            ))}

          {activeNav === 'profiles' &&
            (activeRouter ? (
              <ProfilesView
                profiles={state.profiles}
                router={activeRouter}
                currency={state.currency}
                onAddProfile={handleAddProfile}
                onDeleteProfile={handleDeleteProfile}
                onCopy={handleCopy}
              />
            ) : (
              renderEmptyRouterCard(
                'Ajoutez votre premier routeur hAP ax3 pour définir vos profils de débit et tarifs en Ariary.'
              )
            ))}

          {(activeNav === 'active' || activeNav === 'reports') &&
            (activeRouter ? (
              <SessionsSalesView
                mode={activeNav}
                router={activeRouter}
                sessions={state.sessions}
                sales={state.sales}
                currency={state.currency}
                onDisconnectSession={handleDisconnectSession}
                onNotify={notify}
              />
            ) : (
              renderEmptyRouterCard(
                'Aucune donnée de session ou de vente tant qu’aucun routeur hAP ax3 n’est ajouté.'
              )
            ))}

          {activeNav === 'hosts' &&
            (activeRouter ? (
              <HostsCookiesView
                router={activeRouter}
                hosts={state.hosts}
                cookies={state.cookies}
                onToggleBypass={handleToggleBypass}
                onRemoveHost={handleRemoveHost}
                onRemoveCookie={handleRemoveCookie}
              />
            ) : (
              renderEmptyRouterCard(
                'Les hôtes et cookies MAC apparaîtront ici dès qu’un hAP ax3 sera connecté.'
              )
            ))}

          {activeNav === 'vouchers' && (
            <VouchersView
              router={activeRouter}
              profiles={state.profiles}
              batches={state.batches}
              vouchers={state.vouchers}
              template={state.template}
              currency={state.currency}
              onUpdateTemplate={(next) => setState((prev) => ({ ...prev, template: next }))}
              onNotify={notify}
            />
          )}

          {activeNav === 'system' &&
            (activeRouter ? (
              <RoutersVpnView
                routers={state.routers}
                activeRouter={activeRouter}
                onSelectRouter={(id) =>
                  setState((prev) => ({ ...prev, activeRouterId: id }))
                }
                onOpenAddRouter={() => setAddModalOpen(true)}
                onDeleteRouter={handleDeleteRouter}
                onUpdateProtocol={(id, protocol) => {
                  setState((prev) => ({
                    ...prev,
                    routers: prev.routers.map((r) =>
                      r.id === id ? { ...r, vpnProtocol: protocol } : r
                    ),
                  }));
                  notify(`Protocole mis à jour (${protocol.toUpperCase()}).`);
                }}
                onOpenWebfig={(r) => setWebfigRouter(r)}
                onProbeRouter={(r) =>
                  notify(`Endpoint REST configuré : https://${r.vpnIp}:443/rest/system/resource`)
                }
                onCopy={handleCopy}
              />
            ) : (
              renderEmptyRouterCard(
                'Ajoutez votre hAP ax3 pour obtenir automatiquement son IP VPN (10.8.0.x), port Winbox NAT, sous-domaine WebFig et script .rsc RouterOS v7.'
              )
            ))}

          {activeNav === 'architecture' && <ArchitectureView onCopy={handleCopy} />}
        </main>
      </div>

      {/* Add Wi-Fi Zone / hAP ax3 Modal */}
      {addModalOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[2px]"
          onClick={() => setAddModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-[#111720]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  Ajouter une zone Wi-Fi
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Routeur MikroTik hAP ax3 · RouterOS v7
                </p>
              </div>
              <button
                type="button"
                aria-label="Fermer"
                onClick={() => setAddModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateRouter} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Nom de la zone / site
                </label>
                <input
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Ex : Wi-Fi Zone — Mon Café"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#0F766E] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Code Zone
                  </label>
                  <input
                    value={newSessionCode}
                    onChange={(e) => setNewSessionCode(e.target.value)}
                    placeholder="ZONE-01"
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-[#0F766E] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Ville / Adresse
                  </label>
                  <input
                    value={newSite}
                    onChange={(e) => setNewSite(e.target.value)}
                    placeholder="Antananarivo"
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0F766E] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Utilisateur REST
                  </label>
                  <input
                    value={newApiUser}
                    onChange={(e) => setNewApiUser(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-[#0F766E] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    DNS Hotspot
                  </label>
                  <input
                    value={newHotspotDns}
                    onChange={(e) => setNewHotspotDns(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-[#0F766E] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Tunnel VPN
                </label>
                <select
                  value={newProtocol}
                  onChange={(e) => setNewProtocol(e.target.value as VpnProtocol)}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-[#0F766E] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                >
                  <option value="wireguard">WireGuard (natif RouterOS v7)</option>
                  <option value="openvpn">OpenVPN</option>
                  <option value="l2tp">L2TP/IPsec</option>
                </select>
              </div>
              <div className="rounded-xl bg-slate-50 p-3.5 font-mono text-[11px] leading-relaxed text-slate-600 dark:bg-slate-900/70 dark:text-slate-300">
                <p>Remote IP : {nextAllocation.vpnIp}/24</p>
                <p>Winbox NAT : {DEFAULT_DOMAIN_BASE}:{nextAllocation.winboxPort}</p>
                <p>WebFig HTTPS : https://{nextAllocation.subdomain}.{DEFAULT_DOMAIN_BASE}</p>
              </div>
              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setAddModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#0F766E] px-5 py-2 text-xs font-semibold text-white hover:bg-[#0D625C]"
                >
                  Créer la zone &amp; script .rsc
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Remote WebFig HTTPS Modal */}
      {webfigRouter && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[2px]"
          onClick={() => setWebfigRouter(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-[#111720]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  Accès distant — {webfigRouter.sessionName}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">{webfigRouter.model}</p>
              </div>
              <button
                type="button"
                aria-label="Fermer"
                onClick={() => setWebfigRouter(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-5 space-y-3 text-xs">
              <div className="rounded-xl border border-slate-200/80 p-3.5 dark:border-slate-800">
                <p className="font-semibold text-slate-900 dark:text-slate-100">WebFig HTTPS</p>
                <div className="mt-1.5 flex items-center justify-between gap-2 font-mono text-[#0F766E] dark:text-teal-400">
                  <span className="truncate">
                    https://{webfigRouter.webfigSubdomain}.{webfigRouter.domainBase}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy(
                        `https://${webfigRouter.webfigSubdomain}.${webfigRouter.domainBase}`,
                        'URL WebFig copiée'
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <Copy className="h-3 w-3" /> Copier
                  </button>
                </div>
              </div>
              <div className="rounded-xl border border-slate-200/80 p-3.5 dark:border-slate-800">
                <p className="font-semibold text-slate-900 dark:text-slate-100">Winbox NAT</p>
                <div className="mt-1.5 flex items-center justify-between gap-2 font-mono">
                  <span className="text-slate-700 dark:text-slate-300">
                    {webfigRouter.domainBase}:{webfigRouter.winboxPublicPort}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy(
                        `${webfigRouter.domainBase}:${webfigRouter.winboxPublicPort}`,
                        'Winbox copié'
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <Copy className="h-3 w-3" /> Copier
                  </button>
                </div>
              </div>
              <div className="rounded-xl border border-slate-200/80 p-3.5 dark:border-slate-800">
                <p className="font-semibold text-slate-900 dark:text-slate-100">API REST v7 Endpoint</p>
                <p className="mt-1 font-mono text-slate-600 dark:text-slate-300">
                  https://{webfigRouter.vpnIp}/rest/ip/hotspot/user
                </p>
              </div>
            </div>
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setWebfigRouter(null)}
                className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-[#0F766E] dark:hover:bg-[#0D625C]"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div
          role="status"
          className="no-print fixed bottom-5 right-5 z-50 max-w-md rounded-xl border border-slate-800 bg-[#0E141B] px-4 py-3 text-xs font-medium text-white shadow-xl"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
