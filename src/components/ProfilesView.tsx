import { useState } from 'react';
import { Copy, Plus, Trash2 } from 'lucide-react';
import { formatMoney } from '../data/seedData';
import type { CurrencyCode, HotspotProfile, MikroTikRouter } from '../types/mikrotik';
import { generateProfileOnLoginScript } from '../utils/rscGenerator';

interface ProfilesViewProps {
  profiles: HotspotProfile[];
  router: MikroTikRouter;
  currency: CurrencyCode;
  onAddProfile: (profile: Omit<HotspotProfile, 'id'>) => void;
  onDeleteProfile: (id: string) => void;
  onCopy: (text: string, label: string) => void;
}

export function ProfilesView({
  profiles,
  router,
  currency,
  onAddProfile,
  onDeleteProfile,
  onCopy,
}: ProfilesViewProps) {
  const [selectedProfileId, setSelectedProfileId] = useState<string>(profiles[0]?.id ?? '');
  const [showForm, setShowForm] = useState(false);

  const [name, setName] = useState('12H-AX6');
  const [rateLimit, setRateLimit] = useState('15M/6M');
  const [validity, setValidity] = useState('12h');
  const [price, setPrice] = useState('350');
  const [sharedUsers, setSharedUsers] = useState('1');
  const [expireMode, setExpireMode] = useState<'remc' | 'rem' | 'ntf'>('remc');
  const [lockUser, setLockUser] = useState(true);
  const [description, setDescription] = useState('Forfait demi-journée Wi-Fi 6.');

  const activeProfile =
    profiles.find((p) => p.id === selectedProfileId) ?? profiles[0] ?? null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const numericPrice = Math.max(0, Number(price) || 0);
    onAddProfile({
      routerId: router.id,
      name: name.trim().replace(/\s+/g, '-'),
      rateLimit: rateLimit.trim() || '10M/5M',
      validity: validity.trim() || '1d',
      sessionTimeout: validity.trim() || '1d',
      price: numericPrice,
      sellingPrice: numericPrice,
      sharedUsers: Math.max(1, Number(sharedUsers) || 1),
      addressPool: 'hs-pool-ax3',
      parentQueue: 'none',
      expireMode,
      lockUser,
      description: description.trim() || 'Profil Hotspot hAP ax3 RouterOS v7.',
    });
    setShowForm(false);
    setName('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
            Forfaits &amp; débits — {router.sessionName}
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Débit RX/TX, expiration automatique RouterOS v7 et verrouillage MAC par ticket.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-2 rounded-xl bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0D625C] whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          {showForm ? 'Fermer' : 'Ajouter un forfait'}
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200/80 bg-white p-6 sm:grid-cols-2 lg:grid-cols-4 dark:border-slate-800 dark:bg-[#111720]"
        >
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Nom du profil
            </label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1.5 w-full rounded-md border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Rate Limit (Down/Up)
            </label>
            <input
              required
              value={rateLimit}
              onChange={(e) => setRateLimit(e.target.value)}
              className="mt-1.5 w-full rounded-md border border-slate-200 px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Validité
            </label>
            <input
              required
              value={validity}
              onChange={(e) => setValidity(e.target.value)}
              placeholder="1h, 1d, 7d, 30d"
              className="mt-1.5 w-full rounded-md border border-slate-200 px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Prix de vente (Ariary / Ar)
            </label>
            <input
              type="number"
              min={0}
              required
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="mt-1.5 w-full rounded-md border border-slate-200 px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Shared Users
            </label>
            <input
              type="number"
              min={1}
              value={sharedUsers}
              onChange={(e) => setSharedUsers(e.target.value)}
              className="mt-1.5 w-full rounded-md border border-slate-200 px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Expired Mode
            </label>
            <select
              value={expireMode}
              onChange={(e) => setExpireMode(e.target.value as 'remc' | 'rem' | 'ntf')}
              className="mt-1.5 w-full rounded-md border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="remc">Remove &amp; Record (remc)</option>
              <option value="rem">Remove (rem)</option>
              <option value="ntf">Notice (ntf)</option>
            </select>
          </div>
          <div className="flex items-end pb-2">
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={lockUser}
                onChange={(e) => setLockUser(e.target.checked)}
                className="h-4 w-4 accent-[#0F766E]"
              />
              Lock User (Bind MAC au 1er login)
            </label>
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              className="w-full rounded-xl bg-[#0F766E] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#0D625C]"
            >
              Enregistrer
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-slate-200/80 bg-white lg:col-span-7 dark:border-slate-800 dark:bg-[#111720]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="px-5 py-3">Profil</th>
                  <th className="px-4 py-3">Débit</th>
                  <th className="px-4 py-3">Validité</th>
                  <th className="px-4 py-3">Expire</th>
                  <th className="px-4 py-3 text-right">Prix</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {profiles.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                      Aucun forfait créé. Cliquez sur « Ajouter un forfait » pour définir vos tarifs Wi-Fi.
                    </td>
                  </tr>
                ) : (
                  profiles.map((profile) => {
                  const isActive = activeProfile?.id === profile.id;
                  return (
                    <tr
                      key={profile.id}
                      onClick={() => setSelectedProfileId(profile.id)}
                      className={`cursor-pointer transition-colors ${
                        isActive
                          ? 'bg-[#0F766E]/[0.06] dark:bg-teal-500/[0.1]'
                          : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-slate-900 dark:text-slate-100">
                          {profile.name}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {profile.sharedUsers} app. · {profile.lockUser ? 'Lock MAC' : 'Libre'}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">
                        {profile.rateLimit}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">
                        {profile.validity}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-slate-600 dark:text-slate-400">
                        {profile.expireMode}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                        {formatMoney(profile.sellingPrice, currency)}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteProfile(profile.id);
                          }}
                          className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-950/50"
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

        {activeProfile && (
          <section className="flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white lg:col-span-5 dark:border-slate-800 dark:bg-[#111720]">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Script on-login v7 — {activeProfile.name}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Format date ISO natif RouterOS v7
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  onCopy(
                    generateProfileOnLoginScript(activeProfile),
                    `Script on-login v7 (${activeProfile.name}) copié`
                  )
                }
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
              >
                <Copy className="h-3.5 w-3.5" />
                Copier
              </button>
            </div>
            <div className="flex-1 overflow-x-auto bg-[#0F172A] p-4">
              <pre className="font-mono text-[11.5px] leading-relaxed text-slate-200">
                <code>{generateProfileOnLoginScript(activeProfile)}</code>
              </pre>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
