import { useMemo, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Download,
  Eye,
  Palette,
  Plus,
  Printer,
  RotateCcw,
  Trash2,
  Type,
} from 'lucide-react';
import {
  DEFAULT_VOUCHER_HTML,
  DEFAULT_VOUCHER_PRICE_COLORS,
  DEFAULT_VOUCHER_TEMPLATE,
  formatMoney,
} from '../data/seedData';
import type {
  CurrencyCode,
  HotspotProfile,
  MikroTikRouter,
  PrintFormat,
  VoucherBatch,
  VoucherItem,
  VoucherPriceColor,
  VoucherTemplateConfig,
} from '../types/mikrotik';
import { QrCodeSvg } from './QrCodeSvg';
import {
  computeCodeStyle,
  getBadgeStyle,
  getVoucherBodyLayout,
  hexToRgba,
  resolveVoucherColors,
} from '../utils/voucherLayout';

interface VouchersViewProps {
  router: MikroTikRouter | null;
  profiles: HotspotProfile[];
  batches: VoucherBatch[];
  vouchers: VoucherItem[];
  template: VoucherTemplateConfig;
  currency: CurrencyCode;
  onUpdateTemplate: (next: VoucherTemplateConfig) => void;
  onNotify: (msg: string) => void;
}

const PRESETS: Array<{
  id: VoucherTemplateConfig['preset'];
  label: string;
  accentColor: string;
  headerBgColor: string;
  headerTextColor: string;
  borderStyle: VoucherTemplateConfig['borderStyle'];
}> = [
  {
    id: 'classic',
    label: 'Classique Mikhmon',
    accentColor: '#0B5CAD',
    headerBgColor: '#0F172A',
    headerTextColor: '#FFFFFF',
    borderStyle: 'dashed',
  },
  {
    id: 'wifi6',
    label: 'Wi-Fi 6 Bleu',
    accentColor: '#0369A1',
    headerBgColor: '#0369A1',
    headerTextColor: '#FFFFFF',
    borderStyle: 'solid',
  },
  {
    id: 'compact',
    label: 'Thermique Éco',
    accentColor: '#111827',
    headerBgColor: '#F1F5F9',
    headerTextColor: '#0F172A',
    borderStyle: 'dashed',
  },
  {
    id: 'minimal',
    label: 'Émeraude Mada',
    accentColor: '#047857',
    headerBgColor: '#065F46',
    headerTextColor: '#FFFFFF',
    borderStyle: 'double',
  },
];

export function VouchersView({
  router,
  profiles,
  batches,
  vouchers,
  template,
  currency,
  onUpdateTemplate,
  onNotify,
}: VouchersViewProps) {
  const routerBatches = router ? batches.filter((b) => b.routerId === router.id) : [];
  const routerVouchers = router ? vouchers.filter((v) => v.routerId === router.id) : [];
  const [selectedBatchId, setSelectedBatchId] = useState<string>('all');
  const [editorTab, setEditorTab] = useState<'visual' | 'html'>('visual');
  const [copiedHtml, setCopiedHtml] = useState(false);
  const [newRulePrice, setNewRulePrice] = useState('');
  const [newRuleLabel, setNewRuleLabel] = useState('');
  const [newRuleColor, setNewRuleColor] = useState('#0D9488');

  const priceColors = useMemo(
    () =>
      [...(template.priceColors ?? DEFAULT_VOUCHER_PRICE_COLORS)].sort(
        (a, b) => a.price - b.price
      ),
    [template.priceColors]
  );

  const missingProfilePrices = useMemo(() => {
    const existing = new Set(priceColors.map((r) => r.price));
    const unique = new Set<number>();
    for (const p of profiles) {
      if (p.sellingPrice > 0 && !existing.has(Math.round(p.sellingPrice))) {
        unique.add(Math.round(p.sellingPrice));
      }
    }
    return Array.from(unique).sort((a, b) => a - b);
  }, [profiles, priceColors]);

  const previewVouchers = useMemo(() => {
    if (selectedBatchId === 'all') return routerVouchers.slice(0, 12);
    return routerVouchers.filter((v) => v.batchId === selectedBatchId);
  }, [routerVouchers, selectedBatchId]);

  const applyPreset = (preset: (typeof PRESETS)[number]) => {
    onUpdateTemplate({
      ...template,
      preset: preset.id,
      accentColor: preset.accentColor,
      headerBgColor: preset.headerBgColor,
      headerTextColor: preset.headerTextColor,
      borderStyle: preset.borderStyle,
    });
    onNotify(`Modèle « ${preset.label} » appliqué`);
  };

  const handleResetTemplate = () => {
    onUpdateTemplate({ ...DEFAULT_VOUCHER_TEMPLATE, format: template.format });
    onNotify('Template voucher réinitialisé par défaut');
  };

  const handleUpdatePriceRule = (
    targetPrice: number,
    patch: Partial<VoucherPriceColor>
  ) => {
    const next = (template.priceColors ?? DEFAULT_VOUCHER_PRICE_COLORS).map((rule) =>
      rule.price === targetPrice ? { ...rule, ...patch } : rule
    );
    onUpdateTemplate({ ...template, priceColors: next });
  };

  const handleRemovePriceRule = (targetPrice: number) => {
    const next = (template.priceColors ?? DEFAULT_VOUCHER_PRICE_COLORS).filter(
      (rule) => rule.price !== targetPrice
    );
    onUpdateTemplate({ ...template, priceColors: next });
    onNotify(`Tarif ${targetPrice.toLocaleString('fr-FR')} Ar retiré`);
  };

  const handleAddPriceRule = (priceValue?: number) => {
    const parsed = Math.round(priceValue ?? Number(newRulePrice));
    if (!Number.isFinite(parsed) || parsed <= 0) {
      onNotify('Entrez un tarif valide en Ariary (ex : 1500).');
      return;
    }
    const current = template.priceColors ?? DEFAULT_VOUCHER_PRICE_COLORS;
    const exists = current.some((r) => r.price === parsed);
    const color = newRuleColor || '#0D9488';
    const next: VoucherPriceColor[] = exists
      ? current.map((r) =>
          r.price === parsed
            ? {
                ...r,
                label: newRuleLabel.trim() || r.label,
                accentColor: color,
                headerBgColor: color,
              }
            : r
        )
      : [
          ...current,
          {
            price: parsed,
            label: newRuleLabel.trim() || `${parsed} Ar`,
            accentColor: color,
            headerBgColor: color,
            headerTextColor: '#FFFFFF',
          },
        ];
    onUpdateTemplate({ ...template, colorByPrice: true, priceColors: next });
    setNewRulePrice('');
    setNewRuleLabel('');
    onNotify(`Couleur enregistrée pour ${parsed.toLocaleString('fr-FR')} Ar`);
  };

  const handleResetPriceColors = () => {
    onUpdateTemplate({
      ...template,
      colorByPrice: true,
      priceColors: DEFAULT_VOUCHER_PRICE_COLORS,
    });
    onNotify('Couleurs par tarif réinitialisées');
  };

  const handleExportCsv = () => {
    const header = 'Code,Password,Prix Ar,Validite,Debit,Commentaire,Statut\n';
    const rows = previewVouchers
      .map(
        (v) =>
          `${v.code},${v.password},${v.price},${v.validity},${v.rateLimit},${v.comment},${v.status}`
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vouchers-${(router?.sessionName ?? 'template').toLowerCase()}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify(`${previewVouchers.length} vouchers exportés en CSV`);
  };

  const handleDownloadHtmlTemplate = () => {
    const blob = new Blob([template.customHtml || DEFAULT_VOUCHER_HTML], {
      type: 'text/html;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `template-voucher-${template.preset}.html`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('Template HTML téléchargé');
  };

  const containerWidthClass =
    template.format === '58mm'
      ? 'max-w-[248px] mx-auto grid grid-cols-1 gap-2'
      : template.format === '80mm'
        ? 'max-w-[330px] mx-auto grid grid-cols-1 gap-2.5'
        : template.a4Columns === 4
          ? 'grid grid-cols-2 sm:grid-cols-4 gap-3'
          : 'grid grid-cols-1 sm:grid-cols-3 gap-3';

  return (
    <div className="space-y-6">
      {/* Template Editor Card */}
      <section className="no-print rounded-2xl border border-slate-200/80 bg-white p-6 dark:border-slate-800 dark:bg-[#111720]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Éditeur de Template Voucher{router ? ` — ${router.sessionName}` : ''}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Modifiez le design visuel, la couleur par tarif (Ar), la taille adaptative du code voucher ou le modèle HTML.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setEditorTab('visual')}
                className={`inline-flex items-center gap-1 rounded-md px-3 py-1 text-xs font-medium whitespace-nowrap ${
                  editorTab === 'visual'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <Eye className="h-3.5 w-3.5" />
                Visuel
              </button>
              <button
                type="button"
                onClick={() => setEditorTab('html')}
                className={`inline-flex items-center gap-1 rounded-md px-3 py-1 text-xs font-medium whitespace-nowrap ${
                  editorTab === 'html'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <Code2 className="h-3.5 w-3.5" />
                Template HTML
              </button>
            </div>

            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
              {(['58mm', '80mm', 'a4'] as PrintFormat[]).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => onUpdateTemplate({ ...template, format: fmt })}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold uppercase whitespace-nowrap ${
                    template.format === fmt
                      ? 'bg-white text-[#0F766E] shadow-xs dark:bg-slate-900 dark:text-teal-400'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {fmt}
                </button>
              ))}
            </div>
          </div>
        </div>

        {editorTab === 'visual' ? (
          <div className="mt-4 space-y-4">
            {/* Presets row */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-slate-500">Modèles rapides :</span>
                {PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => applyPreset(p)}
                    className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                      template.preset === p.id
                        ? 'border-[#0F766E] bg-[#0F766E]/10 text-[#0F766E] dark:border-teal-400 dark:text-teal-400'
                        : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: p.accentColor }}
                    />
                    {p.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={handleResetTemplate}
                className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Réinitialiser
              </button>
            </div>

            {/* Text fields */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Nom du Hotspot
                </label>
                <input
                  type="text"
                  value={template.hotspotName}
                  onChange={(e) =>
                    onUpdateTemplate({ ...template, hotspotName: e.target.value })
                  }
                  className="mt-1 w-full rounded-md border border-slate-200 px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  URL du portail
                </label>
                <input
                  type="text"
                  value={template.loginUrl}
                  onChange={(e) =>
                    onUpdateTemplate({ ...template, loginUrl: e.target.value })
                  }
                  className="mt-1 w-full rounded-md border border-slate-200 px-3 py-1.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Message pied de ticket
                </label>
                <input
                  type="text"
                  value={template.tagline}
                  onChange={(e) =>
                    onUpdateTemplate({ ...template, tagline: e.target.value })
                  }
                  className="mt-1 w-full rounded-md border border-slate-200 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Téléphone support
                </label>
                <input
                  type="text"
                  value={template.supportPhone}
                  onChange={(e) =>
                    onUpdateTemplate({ ...template, supportPhone: e.target.value })
                  }
                  className="mt-1 w-full rounded-md border border-slate-200 px-3 py-1.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>

            {/* Color & Border controls */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  {template.colorByPrice ? 'Accent (tarif non listé)' : 'Couleur d’accent / code'}
                </label>
                <div className="mt-1 flex items-center gap-2">
                  <input
                    type="color"
                    value={template.accentColor}
                    onChange={(e) =>
                      onUpdateTemplate({ ...template, accentColor: e.target.value })
                    }
                    className="h-8 w-10 cursor-pointer rounded border border-slate-200"
                  />
                  <span className="font-mono text-xs text-slate-600 dark:text-slate-300">
                    {template.accentColor}
                  </span>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  {template.colorByPrice ? 'Entête (tarif non listé)' : 'Fond entête'}
                </label>
                <div className="mt-1 flex items-center gap-2">
                  <input
                    type="color"
                    value={template.headerBgColor}
                    onChange={(e) =>
                      onUpdateTemplate({ ...template, headerBgColor: e.target.value })
                    }
                    className="h-8 w-10 cursor-pointer rounded border border-slate-200"
                  />
                  <span className="font-mono text-xs text-slate-600 dark:text-slate-300">
                    {template.headerBgColor}
                  </span>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Texte entête
                </label>
                <div className="mt-1 flex items-center gap-2">
                  <input
                    type="color"
                    value={template.headerTextColor}
                    onChange={(e) =>
                      onUpdateTemplate({ ...template, headerTextColor: e.target.value })
                    }
                    className="h-8 w-10 cursor-pointer rounded border border-slate-200"
                  />
                  <span className="font-mono text-xs text-slate-600 dark:text-slate-300">
                    {template.headerTextColor}
                  </span>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Bordure / Sigle
                </label>
                <div className="mt-1 flex items-center gap-2">
                  <select
                    value={template.borderStyle}
                    onChange={(e) =>
                      onUpdateTemplate({
                        ...template,
                        borderStyle: e.target.value as VoucherTemplateConfig['borderStyle'],
                      })
                    }
                    className="w-full rounded-md border border-slate-200 px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                  >
                    <option value="dashed">Pointillés</option>
                    <option value="solid">Pleine</option>
                    <option value="double">Double</option>
                  </select>
                  <input
                    type="text"
                    maxLength={4}
                    value={template.showLogoText}
                    onChange={(e) =>
                      onUpdateTemplate({ ...template, showLogoText: e.target.value })
                    }
                    placeholder="AX3"
                    className="w-16 rounded-md border border-slate-200 px-2 py-1.5 text-center font-mono text-xs dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
              </div>
            </div>

            {/* Adaptive voucher code size control */}
            <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3 sm:grid-cols-2 dark:border-slate-700 dark:bg-slate-800/40">
              <div className="flex items-center justify-between gap-3">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-100">
                  <input
                    type="checkbox"
                    checked={template.autoFitCode}
                    onChange={(e) =>
                      onUpdateTemplate({ ...template, autoFitCode: e.target.checked })
                    }
                    className="accent-[#0F766E]"
                  />
                  <Type className="h-3.5 w-3.5 text-[#0F766E] dark:text-teal-400" />
                  Adapter automatiquement la taille du code
                </label>
                <span className="font-mono text-[11px] font-semibold tabular-nums text-slate-500">
                  {template.codeFontSize || 16}px
                </span>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-[11px] text-slate-500 whitespace-nowrap">
                  Taille de base
                </span>
                <input
                  type="range"
                  min={11}
                  max={24}
                  step={1}
                  value={template.codeFontSize || 16}
                  onChange={(e) =>
                    onUpdateTemplate({
                      ...template,
                      codeFontSize: Number(e.target.value),
                    })
                  }
                  className="w-full accent-[#0F766E]"
                />
              </div>
            </div>

            {/* Per-tariff dynamic color rules */}
            <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-700 dark:bg-slate-800/40">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-100">
                  <input
                    type="checkbox"
                    checked={template.colorByPrice}
                    onChange={(e) =>
                      onUpdateTemplate({ ...template, colorByPrice: e.target.checked })
                    }
                    className="accent-[#0F766E]"
                  />
                  <Palette className="h-3.5 w-3.5 text-[#0F766E] dark:text-teal-400" />
                  Couleur automatique par tarif de connexion (Ar)
                </label>
                <button
                  type="button"
                  onClick={handleResetPriceColors}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                >
                  <RotateCcw className="h-3 w-3" />
                  Couleurs par défaut
                </button>
              </div>

              {template.colorByPrice && (
                <>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                    {priceColors.map((rule) => (
                      <div
                        key={rule.price}
                        className="flex items-center gap-2 rounded-md border border-slate-200 bg-white px-2.5 py-2 dark:border-slate-700 dark:bg-slate-900"
                      >
                        <input
                          type="color"
                          title={`Couleur pour ${rule.price} Ar`}
                          value={rule.headerBgColor}
                          onChange={(e) =>
                            handleUpdatePriceRule(rule.price, {
                              headerBgColor: e.target.value,
                              accentColor: e.target.value,
                            })
                          }
                          className="h-7 w-8 shrink-0 cursor-pointer rounded border border-slate-200"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-xs font-bold tabular-nums text-slate-900 dark:text-slate-100 whitespace-nowrap">
                              {formatMoney(rule.price, currency)}
                            </span>
                            <input
                              type="text"
                              value={rule.label}
                              onChange={(e) =>
                                handleUpdatePriceRule(rule.price, { label: e.target.value })
                              }
                              placeholder="Nom"
                              className="w-12 min-w-0 flex-1 rounded border border-transparent bg-transparent px-1 py-0.5 text-[11px] text-slate-600 focus:border-slate-300 focus:bg-slate-50 focus:outline-none dark:text-slate-300 dark:focus:bg-slate-800"
                            />
                          </div>
                        </div>
                        <button
                          type="button"
                          title="Alterner texte entête blanc / noir"
                          onClick={() =>
                            handleUpdatePriceRule(rule.price, {
                              headerTextColor:
                                rule.headerTextColor.toLowerCase() === '#0f172a'
                                  ? '#FFFFFF'
                                  : '#0F172A',
                            })
                          }
                          className="rounded border border-slate-200 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                        >
                          {rule.headerTextColor.toLowerCase() === '#0f172a' ? 'N' : 'B'}
                        </button>
                        <button
                          type="button"
                          title="Supprimer ce tarif"
                          onClick={() => handleRemovePriceRule(rule.price)}
                          className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>

                  {missingProfilePrices.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                      <span>Tarifs de vos profils sans couleur :</span>
                      {missingProfilePrices.map((p) => (
                        <button
                          key={p}
                          type="button"
                          onClick={() => handleAddPriceRule(p)}
                          className="inline-flex items-center gap-1 rounded border border-dashed border-slate-300 bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700 hover:border-[#0F766E] hover:text-[#0F766E] dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200"
                        >
                          <Plus className="h-3 w-3" />
                          {p.toLocaleString('fr-FR')} Ar
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2 border-t border-slate-200/80 pt-2.5 dark:border-slate-700">
                    <input
                      type="number"
                      min={1}
                      step={100}
                      value={newRulePrice}
                      onChange={(e) => setNewRulePrice(e.target.value)}
                      placeholder="Prix (ex: 1500)"
                      className="w-32 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-900"
                    />
                    <input
                      type="text"
                      value={newRuleLabel}
                      onChange={(e) => setNewRuleLabel(e.target.value)}
                      placeholder="Nom (ex: Turquoise)"
                      className="w-36 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                    />
                    <input
                      type="color"
                      value={newRuleColor}
                      onChange={(e) => setNewRuleColor(e.target.value)}
                      className="h-8 w-10 cursor-pointer rounded border border-slate-200"
                    />
                    <button
                      type="button"
                      onClick={() => handleAddPriceRule()}
                      className="inline-flex items-center gap-1 rounded-md bg-[#0F766E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0D625C]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Ajouter tarif
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
              <p>
                Variables disponibles :{' '}
                <span className="font-mono text-slate-800 dark:text-slate-200">
                  {'{{hotspot_name}} {{code}} {{password}} {{price}} {{validity}} {{rate_limit}} {{login_url}} {{phone}} {{accent}} {{header_bg}} {{header_text}}'}
                </span>
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard.writeText(template.customHtml);
                    setCopiedHtml(true);
                    onNotify('Code HTML du template copié');
                    setTimeout(() => setCopiedHtml(false), 1600);
                  }}
                  className="inline-flex items-center gap-1 rounded border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                >
                  {copiedHtml ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                  Copier
                </button>
                <button
                  type="button"
                  onClick={handleDownloadHtmlTemplate}
                  className="inline-flex items-center gap-1 rounded bg-[#0F766E] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#0D625C]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Exporter .html
                </button>
              </div>
            </div>

            <textarea
              value={template.customHtml}
              onChange={(e) =>
                onUpdateTemplate({ ...template, customHtml: e.target.value })
              }
              rows={10}
              spellCheck={false}
              className="w-full rounded-lg border border-slate-300 bg-[#0F172A] p-4 font-mono text-xs leading-relaxed text-slate-100 focus:border-sky-500 focus:outline-none dark:border-slate-700"
            />
          </div>
        )}

        {/* Visibility toggles + Print Actions */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 text-xs text-slate-700 dark:border-slate-800 dark:text-slate-300">
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={template.showQr}
                onChange={(e) => onUpdateTemplate({ ...template, showQr: e.target.checked })}
                className="accent-[#0F766E]"
              />
              QR Code
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={template.showPrice}
                onChange={(e) =>
                  onUpdateTemplate({ ...template, showPrice: e.target.checked })
                }
                className="accent-[#0F766E]"
              />
              Prix
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={template.showRateLimit}
                onChange={(e) =>
                  onUpdateTemplate({ ...template, showRateLimit: e.target.checked })
                }
                className="accent-[#0F766E]"
              />
              Débit
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={template.showValidity}
                onChange={(e) =>
                  onUpdateTemplate({ ...template, showValidity: e.target.checked })
                }
                className="accent-[#0F766E]"
              />
              Validité
            </label>
            {template.format === 'a4' && (
              <select
                value={template.a4Columns}
                onChange={(e) =>
                  onUpdateTemplate({
                    ...template,
                    a4Columns: Number(e.target.value) as 3 | 4,
                  })
                }
                className="rounded border border-slate-200 px-2 py-0.5 text-xs dark:border-slate-700 dark:bg-slate-800"
              >
                <option value={3}>3 colonnes</option>
                <option value={4}>4 colonnes</option>
              </select>
            )}
          </div>

          <div className="flex items-center gap-2">
            <select
              value={selectedBatchId}
              onChange={(e) => setSelectedBatchId(e.target.value)}
              className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="all">Tous ({routerVouchers.length})</option>
              {routerBatches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.comment} ({b.quantity})
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <Download className="h-3.5 w-3.5" />
              CSV
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-sky-600"
            >
              <Printer className="h-3.5 w-3.5" />
              Imprimer ({template.format.toUpperCase()})
            </button>
          </div>
        </div>
      </section>

      {/* Printable Preview Canvas */}
      <section className="print-area rounded-2xl border border-slate-200/80 bg-[#EFF3F6] p-6 dark:border-slate-800 dark:bg-[#0E141B]/70">
        {previewVouchers.length === 0 ? (
          <div className="space-y-4">
            <div
              className={
                template.colorByPrice && priceColors.length > 0
                  ? template.format === '58mm'
                    ? 'mx-auto grid max-w-[248px] grid-cols-1 gap-2.5'
                    : template.format === 'a4' && template.a4Columns === 4
                      ? 'grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4'
                      : 'grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3'
                  : 'mx-auto max-w-[330px]'
              }
            >
              {(template.colorByPrice && priceColors.length > 0
                ? priceColors.map((rule) => ({
                    key: `preview-${rule.price}`,
                    price: rule.price,
                    code: `WIFI-${rule.price}`,
                    subtitle: rule.label,
                    colors: {
                      accentColor: rule.accentColor,
                      headerBgColor: rule.headerBgColor,
                      headerTextColor: rule.headerTextColor,
                    },
                  }))
                : [
                    {
                      key: 'preview-default',
                      price: 0,
                      code: 'CODE-EXEMPLE',
                      subtitle: 'Aperçu du modèle',
                      colors: {
                        accentColor: template.accentColor,
                        headerBgColor: template.headerBgColor,
                        headerTextColor: template.headerTextColor,
                      },
                    },
                  ]
              ).map((item) => {
                const badgeStyle = getBadgeStyle(
                  item.colors.accentColor,
                  item.colors.headerBgColor,
                  item.colors.headerTextColor
                );
                const codeStyle = computeCodeStyle(
                  item.code,
                  template.format,
                  template.a4Columns,
                  template.codeFontSize,
                  template.autoFitCode,
                  template.showQr
                );
                const bodyLayout = getVoucherBodyLayout(template.showQr, 'same');
                return (
                  <article
                    key={item.key}
                    data-layout={bodyLayout}
                    className="voucher-card flex flex-col justify-between overflow-hidden rounded-md bg-white text-left text-slate-900"
                    style={{
                      borderWidth: template.borderStyle === 'double' ? '3px' : '1.5px',
                      borderStyle: template.borderStyle,
                      borderColor: item.colors.accentColor,
                    }}
                  >
                    <div
                      className="flex items-center justify-between gap-2 px-3 py-2"
                      style={{
                        backgroundColor: item.colors.headerBgColor,
                        color: item.colors.headerTextColor,
                      }}
                    >
                      <div className="flex min-w-0 items-center gap-1.5">
                        {template.showLogoText && (
                          <span
                            className="rounded px-1.5 py-0.5 font-mono text-[9px] font-bold"
                            style={badgeStyle}
                          >
                            {template.showLogoText}
                          </span>
                        )}
                        <p className="truncate font-display text-xs font-bold">
                          {template.hotspotName}
                        </p>
                      </div>
                      {template.showPrice && (
                        <span className="font-mono text-xs font-bold tabular-nums whitespace-nowrap">
                          {formatMoney(item.price, currency)}
                        </span>
                      )}
                    </div>
                    {bodyLayout === 'qr-split' ? (
                      <div className="flex items-center justify-between gap-2 px-3 py-2.5">
                        <div className="min-w-0 flex-1 space-y-1">
                          <p className="text-[9.5px] font-medium text-slate-500">
                            Aperçu · {item.subtitle}
                          </p>
                          <p
                            className="overflow-hidden text-ellipsis whitespace-nowrap font-mono font-bold leading-tight"
                            style={{
                              color: item.colors.accentColor,
                              fontSize: codeStyle.fontSize,
                              letterSpacing: codeStyle.letterSpacing,
                            }}
                          >
                            {item.code}
                          </p>
                          {(template.showValidity || template.showRateLimit) && (
                            <p className="font-mono text-[10px] text-slate-600">
                              {template.showValidity ? 'validité' : ''}
                              {template.showValidity && template.showRateLimit ? ' · ' : ''}
                              {template.showRateLimit ? 'débit' : ''}
                            </p>
                          )}
                        </div>
                        <div className="shrink-0 rounded border border-slate-200 p-1">
                          <QrCodeSvg
                            value={template.loginUrl}
                            size={template.format === '58mm' ? 44 : 52}
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center gap-1.5 px-3 py-3 text-center">
                        <p className="text-[9.5px] font-semibold uppercase tracking-wider text-slate-500">
                          Aperçu · {item.subtitle}
                        </p>
                        <div
                          className="w-full rounded border border-dashed px-3 py-1.5"
                          style={{
                            borderColor: hexToRgba(item.colors.accentColor, 0.45),
                            backgroundColor: hexToRgba(item.colors.accentColor, 0.06),
                          }}
                        >
                          <p
                            className="overflow-hidden text-ellipsis whitespace-nowrap font-mono font-bold leading-tight"
                            style={{
                              color: item.colors.accentColor,
                              fontSize: codeStyle.fontSize,
                              letterSpacing: codeStyle.letterSpacing,
                            }}
                          >
                            {item.code}
                          </p>
                        </div>
                        {(template.showValidity || template.showRateLimit) && (
                          <p className="font-mono text-[10px] font-medium text-slate-600">
                            {template.showValidity ? 'validité' : ''}
                            {template.showValidity && template.showRateLimit ? ' · ' : ''}
                            {template.showRateLimit ? 'débit' : ''}
                          </p>
                        )}
                      </div>
                    )}
                    <div className="border-t border-slate-200 bg-slate-50 px-3 py-1.5 text-[9px] leading-tight text-slate-600">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-mono">{template.loginUrl}</span>
                        {template.supportPhone && (
                          <span className="font-mono shrink-0">{template.supportPhone}</span>
                        )}
                      </div>
                      {template.tagline && (
                        <p className="mt-0.5 truncate text-slate-500">{template.tagline}</p>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
            <p className="text-center text-xs text-slate-500">
              Modifiez les couleurs et la taille du code ci-dessus. Ajoutez un hAP ax3 puis générez des vouchers pour imprimer vos tickets réels.
            </p>
          </div>
        ) : (
          <div className={containerWidthClass}>
            {previewVouchers.map((voucher) => {
              const colors = resolveVoucherColors(template, voucher.price);
              const badgeStyle = getBadgeStyle(
                colors.accentColor,
                colors.headerBgColor,
                colors.headerTextColor
              );
              const codeStyle = computeCodeStyle(
                voucher.code,
                template.format,
                template.a4Columns,
                template.codeFontSize,
                template.autoFitCode,
                template.showQr
              );
              const bodyLayout = getVoucherBodyLayout(template.showQr, voucher.mode);
              const sepFontSize = `${Math.max(10, parseFloat(codeStyle.fontSize) - 2.5)}px`;

              return (
                <article
                  key={voucher.id}
                  data-layout={bodyLayout}
                  className="voucher-card flex flex-col justify-between overflow-hidden rounded-md bg-white text-slate-900"
                  style={{
                    borderWidth: template.borderStyle === 'double' ? '3px' : '1.5px',
                    borderStyle: template.borderStyle,
                    borderColor: colors.accentColor,
                  }}
                >
                  <div
                    className="flex items-center justify-between gap-2 px-3 py-2"
                    style={{
                      backgroundColor: colors.headerBgColor,
                      color: colors.headerTextColor,
                    }}
                  >
                    <div className="flex min-w-0 items-center gap-1.5">
                      {template.showLogoText && (
                        <span
                          className="rounded px-1.5 py-0.5 font-mono text-[9px] font-bold"
                          style={badgeStyle}
                        >
                          {template.showLogoText}
                        </span>
                      )}
                      <p className="truncate font-display text-xs font-bold">
                        {template.hotspotName}
                      </p>
                    </div>
                    {template.showPrice && (
                      <span className="font-mono text-xs font-bold tabular-nums whitespace-nowrap">
                        {formatMoney(voucher.price, currency)}
                      </span>
                    )}
                  </div>

                  {bodyLayout === 'qr-split' ? (
                    <div className="flex items-center justify-between gap-2 px-3 py-2.5">
                      <div className="min-w-0 flex-1 space-y-1">
                        {voucher.mode === 'same' ? (
                          <>
                            <p className="text-[9.5px] font-medium text-slate-500">
                              Code d’accès Wi-Fi 6
                            </p>
                            <p
                              className="overflow-hidden text-ellipsis whitespace-nowrap font-mono font-bold leading-tight"
                              style={{
                                color: colors.accentColor,
                                fontSize: codeStyle.fontSize,
                                letterSpacing: codeStyle.letterSpacing,
                              }}
                            >
                              {voucher.code}
                            </p>
                          </>
                        ) : (
                          <div className="space-y-0.5">
                            <p className="truncate text-[10px] text-slate-500">
                              Login :{' '}
                              <span
                                className="font-mono font-bold"
                                style={{
                                  color: colors.accentColor,
                                  fontSize: sepFontSize,
                                }}
                              >
                                {voucher.code}
                              </span>
                            </p>
                            <p className="truncate text-[10px] text-slate-500">
                              Pass :{' '}
                              <span
                                className="font-mono font-bold text-slate-900"
                                style={{ fontSize: sepFontSize }}
                              >
                                {voucher.password}
                              </span>
                            </p>
                          </div>
                        )}
                        {(template.showValidity || template.showRateLimit) && (
                          <p className="font-mono text-[10px] text-slate-600">
                            {template.showValidity ? voucher.validity : ''}
                            {template.showValidity && template.showRateLimit ? ' · ' : ''}
                            {template.showRateLimit ? voucher.rateLimit : ''}
                          </p>
                        )}
                      </div>
                      <div className="shrink-0 rounded border border-slate-200 p-1">
                        <QrCodeSvg
                          value={`${template.loginUrl}/login?username=${voucher.code}&password=${voucher.password}`}
                          size={template.format === '58mm' ? 44 : 52}
                        />
                      </div>
                    </div>
                  ) : bodyLayout === 'centered-single' ? (
                    <div className="flex flex-col items-center gap-1.5 px-3 py-3 text-center">
                      <p className="text-[9.5px] font-semibold uppercase tracking-wider text-slate-500">
                        Code d’accès Wi-Fi 6
                      </p>
                      <div
                        className="w-full rounded border border-dashed px-3 py-1.5"
                        style={{
                          borderColor: hexToRgba(colors.accentColor, 0.45),
                          backgroundColor: hexToRgba(colors.accentColor, 0.06),
                        }}
                      >
                        <p
                          className="overflow-hidden text-ellipsis whitespace-nowrap font-mono font-bold leading-tight"
                          style={{
                            color: colors.accentColor,
                            fontSize: codeStyle.fontSize,
                            letterSpacing: codeStyle.letterSpacing,
                          }}
                        >
                          {voucher.code}
                        </p>
                      </div>
                      {(template.showValidity || template.showRateLimit) && (
                        <p className="font-mono text-[10px] font-medium text-slate-600">
                          {template.showValidity ? voucher.validity : ''}
                          {template.showValidity && template.showRateLimit ? ' · ' : ''}
                          {template.showRateLimit ? voucher.rateLimit : ''}
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-1.5 px-3 py-2.5 text-center">
                      <div
                        className={`grid w-full gap-1.5 ${
                          template.format === '58mm' ? 'grid-cols-1' : 'grid-cols-2'
                        }`}
                      >
                        <div
                          className="rounded border border-dashed px-2 py-1"
                          style={{
                            borderColor: hexToRgba(colors.accentColor, 0.45),
                            backgroundColor: hexToRgba(colors.accentColor, 0.06),
                          }}
                        >
                          <p className="text-[8.5px] font-semibold uppercase tracking-wider text-slate-500">
                            Login
                          </p>
                          <p
                            className="overflow-hidden text-ellipsis whitespace-nowrap font-mono font-bold leading-tight"
                            style={{
                              color: colors.accentColor,
                              fontSize: sepFontSize,
                            }}
                          >
                            {voucher.code}
                          </p>
                        </div>
                        <div className="rounded border border-dashed border-slate-300 bg-slate-50 px-2 py-1">
                          <p className="text-[8.5px] font-semibold uppercase tracking-wider text-slate-500">
                            Mot de passe
                          </p>
                          <p
                            className="overflow-hidden text-ellipsis whitespace-nowrap font-mono font-bold leading-tight text-slate-900"
                            style={{ fontSize: sepFontSize }}
                          >
                            {voucher.password}
                          </p>
                        </div>
                      </div>
                      {(template.showValidity || template.showRateLimit) && (
                        <p className="font-mono text-[10px] font-medium text-slate-600">
                          {template.showValidity ? voucher.validity : ''}
                          {template.showValidity && template.showRateLimit ? ' · ' : ''}
                          {template.showRateLimit ? voucher.rateLimit : ''}
                        </p>
                      )}
                    </div>
                  )}

                  <div className="border-t border-slate-200 bg-slate-50 px-3 py-1.5 text-[9px] leading-tight text-slate-600">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-mono">{template.loginUrl}</span>
                      {template.supportPhone && (
                        <span className="font-mono shrink-0">{template.supportPhone}</span>
                      )}
                    </div>
                    {template.tagline && (
                      <p className="mt-0.5 truncate text-slate-500">{template.tagline}</p>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
