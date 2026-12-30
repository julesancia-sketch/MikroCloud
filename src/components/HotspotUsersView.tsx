import { useMemo, useState } from 'react';
import { Plus, Printer, Search, Trash2 } from 'lucide-react';
import { formatMoney } from '../data/seedData';
import type {
  CurrencyCode,
  HotspotProfile,
  MikroTikRouter,
  VoucherItem,
} from '../types/mikrotik';

interface HotspotUsersViewProps {
  mode: 'users' | 'generate';
  router: MikroTikRouter;
  profiles: HotspotProfile[];
  vouchers: VoucherItem[];
  currency: CurrencyCode;
  onGenerateBatch: (params: {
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
  }) => void;
  onDeleteVoucher: (id: string) => void;
  onOpenPrint: () => void;
}

export function HotspotUsersView({
  mode,
  router,
  profiles,
  vouchers,
  currency,
  onGenerateBatch,
  onDeleteVoucher,
  onOpenPrint,
}: HotspotUsersViewProps) {
  const [search, setSearch] = useState('');
  const [profileFilter, setProfileFilter] = useState('all');
  const [commentFilter, setCommentFilter] = useState('all');

  // Mikhmon v4 Generate Form state
  const [quantity, setQuantity] = useState(10);
  const [userMode, setUserMode] = useState<'same' | 'separate'>('same');
  const [nameLength, setNameLength] = useState(6);
  const [prefix, setPrefix] = useState('AX-');
  const [charset, setCharset] = useState<'numeric' | 'alnum'>('alnum');
  const [profileId, setProfileId] = useState(profiles[1]?.id ?? profiles[0]?.id ?? '');
  const [limitUptime, setLimitUptime] = useState('1d');
  const [limitBytesTotal, setLimitBytesTotal] = useState('');
  const [comment, setComment] = useState(
    `vc-${Math.floor(100 + Math.random() * 899)}-${new Date().toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: '2-digit' }).replace(/\//g, '.')}`
  );

  // Quick Add single user toggle in users mode
  const [showAddSingle, setShowAddSingle] = useState(false);
  const [singleUser, setSingleUser] = useState('');
  const [singlePass, setSinglePass] = useState('');

  const routerVouchers = useMemo(
    () => vouchers.filter((v) => v.routerId === router.id),
    [vouchers, router.id]
  );

  const uniqueComments = useMemo(
    () => Array.from(new Set(routerVouchers.map((v) => v.comment).filter(Boolean))),
    [routerVouchers]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return routerVouchers.filter((v) => {
      const matchP = profileFilter === 'all' || v.profileId === profileFilter;
      const matchC = commentFilter === 'all' || v.comment === commentFilter;
      const matchQ =
        !q ||
        v.code.toLowerCase().includes(q) ||
        v.comment.toLowerCase().includes(q);
      return matchP && matchC && matchQ;
    });
  }, [routerVouchers, profileFilter, commentFilter, search]);

  const handleGenerateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!profileId) return;
    onGenerateBatch({
      routerId: router.id,
      profileId,
      quantity: Math.min(200, Math.max(1, quantity)),
      prefix: prefix.trim().toUpperCase(),
      length: Math.min(10, Math.max(4, nameLength)),
      mode: userMode,
      charset,
      limitUptime: limitUptime.trim(),
      limitBytesTotal: limitBytesTotal.trim(),
      comment: comment.trim() || `vc-${Date.now().toString().slice(-4)}`,
    });
  };

  const handleSingleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!singleUser.trim()) return;
    onGenerateBatch({
      routerId: router.id,
      profileId,
      quantity: 1,
      prefix: singleUser.trim().toUpperCase(),
      length: 0,
      mode: singlePass.trim() ? 'separate' : 'same',
      charset: 'alnum',
      limitUptime: limitUptime.trim(),
      limitBytesTotal: limitBytesTotal.trim(),
      comment: `up-${singleUser.trim().toLowerCase()}`,
    });
    setSingleUser('');
    setSinglePass('');
    setShowAddSingle(false);
  };

  if (mode === 'generate') {
    const selectedProfile = profiles.find((p) => p.id === profileId);
    return (
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleGenerateSubmit}
          className="rounded-2xl border border-slate-200/80 bg-white p-6 lg:col-span-8 dark:border-slate-800 dark:bg-[#111720]"
        >
          <div className="border-b border-slate-100 pb-4 dark:border-slate-800">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              Générer des tickets Wi-Fi — {router.sessionName}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Création en lot sur le serveur <span className="font-mono">{router.hotspotServerName}</span> ({router.vpnIp})
            </p>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Quantité (Qty)
              </label>
              <input
                type="number"
                min={1}
                max={200}
                value={quantity}
                onChange={(e) => setQuantity(Number(e.target.value))}
                className="mt-1.5 w-full rounded-md border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Serveur Hotspot
              </label>
              <input
                type="text"
                readOnly
                value={router.hotspotServerName}
                className="mt-1.5 w-full rounded-md border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm text-slate-700 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Mode utilisateur (User Mode)
              </label>
              <select
                value={userMode}
                onChange={(e) => setUserMode(e.target.value as 'same' | 'separate')}
                className="mt-1.5 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <option value="same">Username = Password (Voucher 1 code)</option>
                <option value="separate">Username &amp; Password séparés</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Longueur
                </label>
                <input
                  type="number"
                  min={4}
                  max={10}
                  value={nameLength}
                  onChange={(e) => setNameLength(Number(e.target.value))}
                  className="mt-1.5 w-full rounded-md border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Préfixe
                </label>
                <input
                  type="text"
                  maxLength={6}
                  value={prefix}
                  onChange={(e) => setPrefix(e.target.value)}
                  className="mt-1.5 w-full rounded-md border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Caractères
              </label>
              <select
                value={charset}
                onChange={(e) => setCharset(e.target.value as 'numeric' | 'alnum')}
                className="mt-1.5 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <option value="alnum">Alphanumérique (Maj + Chiffres)</option>
                <option value="numeric">Chiffres uniquement (0-9)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Profil Hotspot
              </label>
              <select
                value={profileId}
                onChange={(e) => {
                  setProfileId(e.target.value);
                  const found = profiles.find((p) => p.id === e.target.value);
                  if (found) setLimitUptime(found.validity);
                }}
                className="mt-1.5 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                {profiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — {formatMoney(p.sellingPrice, currency)} ({p.rateLimit})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Time Limit (limit-uptime)
              </label>
              <input
                type="text"
                value={limitUptime}
                onChange={(e) => setLimitUptime(e.target.value)}
                placeholder="ex: 1h, 1d, 7d"
                className="mt-1.5 w-full rounded-md border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Data Limit (optionnel)
              </label>
              <input
                type="text"
                value={limitBytesTotal}
                onChange={(e) => setLimitBytesTotal(e.target.value)}
                placeholder="ex: 2G, 500M"
                className="mt-1.5 w-full rounded-md border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Commentaire de lot (Mikhmon batch tag)
              </label>
              <input
                type="text"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                className="mt-1.5 w-full rounded-md border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              onClick={onOpenPrint}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Printer className="h-3.5 w-3.5" />
              Aller à l’impression
            </button>
            <button
              type="submit"
              disabled={!profileId}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F766E] px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0D625C] disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              Générer {quantity} tickets
            </button>
          </div>
          {!profileId && (
            <p className="mt-3 text-right text-xs text-amber-700 dark:text-amber-400">
              Créez d’abord au moins un forfait dans « Forfaits &amp; débits ».
            </p>
          )}
        </form>

        <aside className="rounded-2xl border border-slate-200/80 bg-white p-6 lg:col-span-4 dark:border-slate-800 dark:bg-[#111720]">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Récapitulatif du lot
          </h3>
          <dl className="mt-4 space-y-3 text-xs">
            <div className="flex justify-between">
              <dt className="text-slate-500">Routeur cible</dt>
              <dd className="font-mono font-medium text-slate-900 dark:text-slate-100">
                {router.sessionName}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Profil</dt>
              <dd className="font-medium text-slate-900 dark:text-slate-100">
                {selectedProfile?.name ?? '—'}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Débit max</dt>
              <dd className="font-mono text-slate-900 dark:text-slate-100">
                {selectedProfile?.rateLimit ?? '—'}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Prix unitaire</dt>
              <dd className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {formatMoney(selectedProfile?.sellingPrice ?? 0, currency)}
              </dd>
            </div>
            <div className="flex justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
              <dt className="font-semibold text-slate-700 dark:text-slate-200">
                Valeur totale du lot
              </dt>
              <dd className="font-mono text-sm font-bold tabular-nums text-[#0F766E] dark:text-teal-400">
                {formatMoney((selectedProfile?.sellingPrice ?? 0) * quantity, currency)}
              </dd>
            </div>
          </dl>

          <div className="mt-5 rounded-xl bg-[#0E141B] p-4 font-mono text-[11px] leading-relaxed text-slate-200">
            <p className="text-slate-400"># Requête REST RouterOS v7</p>
            <p>PUT /rest/ip/hotspot/user</p>
            <p>&#123; "server": "{router.hotspotServerName}",</p>
            <p className="pl-2">"profile": "{selectedProfile?.name}",</p>
            <p className="pl-2">"limit-uptime": "{limitUptime || '0s'}",</p>
            <p className="pl-2">"comment": "{comment}" &#125;</p>
          </div>
        </aside>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher utilisateur, lot…"
              className="rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>

          <select
            value={profileFilter}
            onChange={(e) => setProfileFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            <option value="all">Tous profils</option>
            {profiles.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <select
            value={commentFilter}
            onChange={(e) => setCommentFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-mono text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            <option value="all">Tous commentaires</option>
            {uniqueComments.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={() => setShowAddSingle((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0D625C] whitespace-nowrap"
        >
          <Plus className="h-3.5 w-3.5" />
          Ajouter 1 ticket
        </button>
      </div>

      {showAddSingle && (
        <form
          onSubmit={handleSingleSubmit}
          className="flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-[#111720]"
        >
          <div>
            <label className="block text-[11px] font-semibold text-slate-500">Username</label>
            <input
              required
              value={singleUser}
              onChange={(e) => setSingleUser(e.target.value)}
              placeholder="CLIENT-01"
              className="mt-1 rounded border border-slate-200 px-3 py-1.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-500">
              Password (vide = même)
            </label>
            <input
              value={singlePass}
              onChange={(e) => setSinglePass(e.target.value)}
              placeholder="Optionnel"
              className="mt-1 rounded border border-slate-200 px-3 py-1.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-500">Profil</label>
            <select
              value={profileId}
              onChange={(e) => setProfileId(e.target.value)}
              className="mt-1 rounded border border-slate-200 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
            >
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            className="rounded-md bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-sky-600"
          >
            Créer
          </button>
        </form>
      )}

      <section className="rounded-2xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-[#111720]">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-5 py-3">Username</th>
                <th className="px-4 py-3">Password</th>
                <th className="px-4 py-3">Profil / Débit</th>
                <th className="px-4 py-3">Limite</th>
                <th className="px-4 py-3">Commentaire</th>
                <th className="px-4 py-3">Statut</th>
                <th className="px-4 py-3 text-right">Prix</th>
                <th className="px-5 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-10 text-center text-sm text-slate-500">
                    Aucun utilisateur trouvé pour {router.sessionName}.
                  </td>
                </tr>
              ) : (
                filtered.map((v) => {
                  const prof = profiles.find((p) => p.id === v.profileId);
                  return (
                    <tr
                      key={v.id}
                      className="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-5 py-3 font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {v.code}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-400">
                        {v.password}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700 dark:text-slate-300">
                        {prof?.name ?? '—'} <span className="text-slate-400">· {v.rateLimit}</span>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-400">
                        {v.limitUptime || v.validity}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-500 dark:text-slate-400">
                        {v.comment}
                      </td>
                      <td
                        className={`px-4 py-3 text-xs font-semibold ${
                          v.status === 'active'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : v.status === 'expired'
                              ? 'text-red-700 dark:text-red-400'
                              : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {v.status === 'active'
                          ? 'Actif'
                          : v.status === 'expired'
                            ? 'Expiré'
                            : 'Disponible'}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-900 dark:text-slate-100">
                        {formatMoney(v.price, currency)}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => onDeleteVoucher(v.id)}
                          className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                          title="Supprimer utilisateur"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
