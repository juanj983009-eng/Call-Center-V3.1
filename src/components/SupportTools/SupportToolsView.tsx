import React, { useState, useMemo, useRef } from 'react';
import supportCatalog from '../../data/supportCatalog.json';
import { CopyButton } from '../common/CopyButton';
import { useConsole } from '../../context/ConsoleContext';
import {
  Calculator,
  Globe,
  Search,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  PhoneCall,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  ShieldCheck,
  Minus,
  Plus,
  ArrowRight
} from 'lucide-react';

const normalizeText = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

const COUNTRY_ALIASES: Record<string, string> = {
  // USA / Estados Unidos
  usa: 'Estados Unidos',
  eeuu: 'Estados Unidos',
  'ee.uu': 'Estados Unidos',
  'ee.uu.': 'Estados Unidos',
  'ee uu': 'Estados Unidos',
  'united states': 'Estados Unidos',
  miami: 'Estados Unidos',
  orlando: 'Estados Unidos',
  'new york': 'Estados Unidos',
  'nueva york': 'Estados Unidos',
  'los angeles': 'Estados Unidos',
  'las vegas': 'Estados Unidos',
  // Reino Unido
  uk: 'Reino Unido',
  inglaterra: 'Reino Unido',
  'gran bretana': 'Reino Unido',
  'united kingdom': 'Reino Unido',
  londres: 'Reino Unido',
  // Argentina
  buenosaires: 'Argentina',
  'buenos aires': 'Argentina',
  bariloche: 'Argentina',
  mendoza: 'Argentina',
  cordoba: 'Argentina',
  // Brasil
  brazil: 'Brasil',
  rio: 'Brasil',
  'rio de janeiro': 'Brasil',
  florianopolis: 'Brasil',
  'sao paulo': 'Brasil',
  buzios: 'Brasil',
  // México
  cancun: 'México',
  cdmx: 'México',
  'ciudad de mexico': 'México',
  'playa del carmen': 'México',
  // República Dominicana
  'punta cana': 'República Dominicana',
  'santo domingo': 'República Dominicana',
  'rep dominicana': 'República Dominicana',
  'rep. dominicana': 'República Dominicana',
  // España
  madrid: 'España',
  barcelona: 'España',
  // Perú
  lima: 'Perú',
  cusco: 'Perú',
  // Otros europeos / alias
  holanda: 'Países Bajos',
  amsterdam: 'Países Bajos',
  chequia: 'República Checa',
  praga: 'República Checa',
  'rep checa': 'República Checa',
  'rep. checa': 'República Checa',
  paris: 'Francia',
  roma: 'Italia',
  milan: 'Italia',
  berlin: 'Alemania',
  // Prefijos telefónicos internacionales
  '+54': 'Argentina',
  '54': 'Argentina',
  '+55': 'Brasil',
  '55': 'Brasil',
  '+1': 'Estados Unidos',
  '+34': 'España',
  '34': 'España',
  '+51': 'Perú',
  '51': 'Perú',
  '+57': 'Colombia',
  '57': 'Colombia',
  '+52': 'México',
  '52': 'México',
  '+591': 'Bolivia',
  '591': 'Bolivia',
  '+58': 'Venezuela',
  '58': 'Venezuela'
};

interface IndexedCountry {
  name: string;
  normalized: string;
  continent: string;
  isLocalRate: boolean;
  isLdiIncluded: boolean;
}

const ALL_ROAMING_COUNTRIES: IndexedCountry[] = Object.entries(
  supportCatalog.roaming.continents
).flatMap(([continent, countries]) =>
  countries.map(name => ({
    name,
    normalized: normalizeText(name),
    continent,
    isLocalRate: supportCatalog.roaming.localRateCountries.includes(name),
    isLdiIncluded: supportCatalog.ldi.countries.includes(name)
  }))
);

const LDI_NORMALIZED_SET = new Set(
  supportCatalog.ldi.countries.map(c => normalizeText(c))
);

const COVERED_QUICK_CHIPS = [
  'Argentina',
  'Brasil',
  'Estados Unidos',
  'España',
  'Perú',
  'República Dominicana'
];

type RoamingPlanTierId = '250-500' | '800' | '1000-libre';

interface RoamingPlanTier {
  id: RoamingPlanTierId;
  label: string;
  quota: string;
}

const ROAMING_PLAN_TIERS: RoamingPlanTier[] = [
  { id: '250-500', label: '250 / 500 GB', quota: '2 GB + 40 min' },
  { id: '800', label: '800 GB', quota: '3 GB + 60 min' },
  { id: '1000-libre', label: '1.000 GB / Libre', quota: '5 GB + 100 min' }
];

type CountryGridFilter = 'all' | 'ldi' | 'local';
type CreditCalcMode = 'discount' | 'full_plan' | 'direct_diff';

const DIRECTORY_CONTINENTS = ['América', 'Europa', 'Asia', 'Oceanía', 'África'] as const;
const QUICK_DISCOUNT_PRESETS = [15, 20, 30, 50] as const;
const MONTH_BASE_OPTIONS = [30, 31, 28, 29] as const;
const CREDIT_NOTE_LIMIT = 7000;

export const SupportToolsView: React.FC = () => {
  const { setActiveTab } = useConsole();

  // --- Bloque 1: Calculadora de Crédito e Impugnación por Días ---
  const [calcMode, setCalcMode] = useState<CreditCalcMode>('discount');
  const [cargoFijoInput, setCargoFijoInput] = useState<string>('12990');
  const [discountPctInput, setDiscountPctInput] = useState<string>('30');
  const [directDiffInput, setDirectDiffInput] = useState<string>('3000');
  const [daysInMonth, setDaysInMonth] = useState<number>(30);
  const [affectedDaysInput, setAffectedDaysInput] = useState<string>('8');

  // --- Bloque 2: Buscador Roaming & LDI ---
  const [countryQuery, setCountryQuery] = useState('');
  const [selectedOverrideCountry, setSelectedOverrideCountry] = useState<string | null>(null);
  const [selectedPlanTierId, setSelectedPlanTierId] = useState<RoamingPlanTierId>('800');
  const [countryGridFilter, setCountryGridFilter] = useState<CountryGridFilter>('all');
  const [isDirectoryOpen, setIsDirectoryOpen] = useState(false);
  const resultCardRef = useRef<HTMLDivElement | null>(null);

  // --- Bloque 3: Seguro Protege tu Equipo ---
  const [selectedInsurancePlan, setSelectedInsurancePlan] = useState<'estandar' | 'max'>('max');

  const insuranceInfoNote = useMemo(() => {
    if (selectedInsurancePlan === 'estandar') {
      return [
        '#PROTEGETUEQUIPO #ASURION #PLANESTANDAR',
        '- Plan consultado: Plan Estándar ($2.500 – $12.000 / mes).',
        '- Cobertura: Daño físico (rotura de pantalla, caídas) y falla eléctrica y/o mecánica (post-garantía fabricante).',
        '- Exclusiones: No cubre robo, hurto, pérdida, extravío, desaparición misteriosa, daño cosmético ni uso abusivo.',
        '- Referencia: https://www.protegetuequipo.cl/protegetuequipo-cl/estandar/ | Prima sobre precio prepago del equipo. Titular informado.'
      ].join('\n');
    }
    return [
      '#PROTEGETUEQUIPO #ASURION #PLANMAX',
      '- Plan consultado: Plan Max ($4.000 – $15.500 / mes).',
      '- Cobertura: Daño físico (rotura de pantalla, caídas), falla eléctrica y/o mecánica (post-garantía fabricante) + Robo y Hurto.',
      '- Exclusiones: No cubre pérdida, extravío, desaparición misteriosa, daño cosmético ni uso abusivo.',
      '- Referencia: https://www.protegetuequipo.cl/protegetuequipo-cl/max/ | Prima sobre precio prepago del equipo. Titular informado.'
    ].join('\n');
  }, [selectedInsurancePlan]);

  const insuranceCancelNote =
    '#BAJASEGURO #PROTEGETUEQUIPO #CRMONE\n- Solicitud: Titular solicita baja del seguro Protege tu Equipo (Asurion).\n- Gestión: Validada titularidad, se cursa descontratación del servicio adicional en CRM One. Se informa al cliente pérdida inmediata de cobertura y cobro proporcional por días activos hasta la fecha de baja. Titular conforme.';

  const handleDumpInsuranceToNotes = () => {
    try {
      window.localStorage.setItem('claroconsult_draft_note', insuranceInfoNote);
    } catch {
      // Ignora errores de almacenamiento en modo privado
    }
    setActiveTab('notas');
  };

  // Cálculo matemático Bloque 1 (Umbral $7.000 CLP)
  const creditCalc = useMemo(() => {
    const cargoFijo = Math.max(0, Number(cargoFijoInput) || 0);
    const discountPct = Math.min(100, Math.max(0, Number(discountPctInput) || 0));
    const directDiff = Math.max(0, Number(directDiffInput) || 0);
    const affectedDays = Math.max(0, Number(affectedDaysInput) || 0);

    let baseMensual = cargoFijo;
    if (calcMode === 'discount') {
      baseMensual = cargoFijo * (discountPct / 100);
    } else if (calcMode === 'direct_diff') {
      baseMensual = directDiff;
    }

    const valorDiario = daysInMonth > 0 ? baseMensual / daysInMonth : 0;
    const montoAjuste = Math.round(valorDiario * affectedDays);
    const isDirectCreditNote = montoAjuste <= CREDIT_NOTE_LIMIT;
    const thresholdPercent = Math.min(100, Math.round((montoAjuste / CREDIT_NOTE_LIMIT) * 100));

    const cargoFijoFormatted = cargoFijo.toLocaleString('es-CL');
    const baseMensualFormatted = Math.round(baseMensual).toLocaleString('es-CL');
    const valorDiarioFormatted = valorDiario.toLocaleString('es-CL', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
    const montoAjusteFormatted = montoAjuste.toLocaleString('es-CL');

    const resolutionText = isDirectCreditNote
      ? `Se cursa Nota de Crédito en línea por $${montoAjusteFormatted} CLP (<= $7.000)`
      : `Se ingresa Caso de Impugnación BackOffice por $${montoAjusteFormatted} CLP (> $7.000, SLA 5 días hábiles)`;

    const planReference =
      calcMode === 'direct_diff'
        ? `Diferencia mensual $${baseMensualFormatted}`
        : `Plan $${cargoFijoFormatted} | Base mensual $${baseMensualFormatted}`;

    const crmNote = [
      '#AJUSTE #DESCUENTOSPYD #IMPUGNACION',
      `- Cálculo: ${planReference} / ${daysInMonth} días = $${valorDiarioFormatted}/día x ${affectedDays} días = $${montoAjusteFormatted} CLP.`,
      `- Resolución: ${resolutionText}. Titular informado y conforme.`
    ].join('\n');

    return {
      cargoFijo,
      discountPct,
      affectedDays,
      baseMensual,
      valorDiario,
      montoAjuste,
      isDirectCreditNote,
      thresholdPercent,
      baseMensualFormatted,
      valorDiarioFormatted,
      montoAjusteFormatted,
      crmNote
    };
  }, [calcMode, cargoFijoInput, discountPctInput, directDiffInput, daysInMonth, affectedDaysInput]);

  const handleStepAffectedDays = (delta: number) => {
    const current = Math.max(0, Number(affectedDaysInput) || 0);
    const next = Math.max(0, Math.min(31, current + delta));
    setAffectedDaysInput(String(next));
  };

  const handleDumpToNotes = () => {
    try {
      window.localStorage.setItem('claroconsult_draft_note', creditCalc.crmNote);
    } catch {
      // Ignora errores de almacenamiento en modo privado
    }
    setActiveTab('notas');
  };

  // --- Bloque 2: Lógica Roaming & LDI ---
  const activePlanTier = useMemo(
    () => ROAMING_PLAN_TIERS.find(t => t.id === selectedPlanTierId) || ROAMING_PLAN_TIERS[1],
    [selectedPlanTierId]
  );

  const searchResult = useMemo(() => {
    const raw = countryQuery.trim();
    if (!raw) return null;

    const norm = normalizeText(raw);
    const aliasTarget = COUNTRY_ALIASES[norm];

    if (selectedOverrideCountry) {
      const overridden = ALL_ROAMING_COUNTRIES.find(c => c.name === selectedOverrideCountry);
      if (overridden) {
        return {
          searchedLabel: overridden.name,
          matchedCountry: overridden,
          suggestions: [] as IndexedCountry[],
          isRoaming: true,
          isLocalRate: overridden.isLocalRate,
          isLdi: overridden.isLdiIncluded
        };
      }
    }

    if (aliasTarget) {
      const exactAlias = ALL_ROAMING_COUNTRIES.find(c => c.name === aliasTarget);
      if (exactAlias) {
        const suggestions =
          norm === '+1'
            ? ALL_ROAMING_COUNTRIES.filter(
                c => c.name === 'Estados Unidos' || c.name === 'Canadá'
              )
            : [];
        return {
          searchedLabel: exactAlias.name,
          matchedCountry: exactAlias,
          suggestions,
          isRoaming: true,
          isLocalRate: exactAlias.isLocalRate,
          isLdi: exactAlias.isLdiIncluded
        };
      }

      return {
        searchedLabel: aliasTarget,
        matchedCountry: null,
        suggestions: [] as IndexedCountry[],
        isRoaming: false,
        isLocalRate: false,
        isLdi: false
      };
    }

    const exactMatch = ALL_ROAMING_COUNTRIES.find(c => c.normalized === norm);
    if (exactMatch) {
      return {
        searchedLabel: exactMatch.name,
        matchedCountry: exactMatch,
        suggestions: [] as IndexedCountry[],
        isRoaming: true,
        isLocalRate: exactMatch.isLocalRate,
        isLdi: exactMatch.isLdiIncluded
      };
    }

    const partialMatches = ALL_ROAMING_COUNTRIES.filter(c => c.normalized.includes(norm));
    if (partialMatches.length > 0) {
      const primary = partialMatches[0];
      return {
        searchedLabel: primary.name,
        matchedCountry: primary,
        suggestions: partialMatches.slice(0, 6),
        isRoaming: true,
        isLocalRate: primary.isLocalRate,
        isLdi: primary.isLdiIncluded
      };
    }

    const isLdiOnly = LDI_NORMALIZED_SET.has(norm);
    return {
      searchedLabel: raw,
      matchedCountry: null,
      suggestions: [] as IndexedCountry[],
      isRoaming: false,
      isLocalRate: false,
      isLdi: isLdiOnly
    };
  }, [countryQuery, selectedOverrideCountry]);

  const roamingCrmNote = useMemo(() => {
    if (!searchResult) return '';

    const roamingCoverageText = searchResult.isLocalRate
      ? 'Acuerdo Tarifa Local ARG-BRA (descuenta directo del plan nacional)'
      : searchResult.isRoaming
      ? `Incluido en 51 países (Plan ${activePlanTier.label}: ${activePlanTier.quota})`
      : 'No incluido - requiere bolsa Roaming';

    const ldiCoverageText = searchResult.isLdi
      ? 'Incluido en 17 países'
      : 'No incluido';

    return [
      '#CONSULTAROAMING #LDI171',
      `- Destino consultado: ${searchResult.searchedLabel}`,
      `- Cobertura Roaming: ${roamingCoverageText}`,
      `- Cobertura LDI Carrier 171: ${ldiCoverageText}`,
      '- Gestión: Se informa al titular condiciones de uso en el extranjero, activación de itinerancia de datos y reglas de tarificación vigentes. Titular conforme.'
    ].join('\n');
  }, [searchResult, activePlanTier]);

  const handleSelectCountryFromList = (countryName: string, scrollToResult = false) => {
    setCountryQuery(countryName);
    setSelectedOverrideCountry(countryName);
    if (scrollToResult) {
      requestAnimationFrame(() => {
        resultCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
    }
  };

  const handleResetAll = () => {
    setCalcMode('discount');
    setCargoFijoInput('12990');
    setDiscountPctInput('30');
    setDirectDiffInput('3000');
    setDaysInMonth(30);
    setAffectedDaysInput('8');
    setCountryQuery('');
    setSelectedOverrideCountry(null);
    setCountryGridFilter('all');
  };

  const renderContinentRow = (continentName: string) => {
    const countries =
      supportCatalog.roaming.continents[
        continentName as keyof typeof supportCatalog.roaming.continents
      ] || [];

    return (
      <div
        key={continentName}
        className="py-2.5 first:pt-1 last:pb-0 flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-4"
      >
        <div className="w-36 shrink-0 flex items-center justify-between sm:justify-start gap-2 pt-1">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {continentName}
          </span>
          <span className="text-[11px] font-mono text-slate-400 font-semibold">
            {countries.length}
          </span>
        </div>

        <div className="flex-1 flex flex-wrap gap-1.5">
          {countries.map(c => {
            const isLocal = supportCatalog.roaming.localRateCountries.includes(c);
            const isLdi = supportCatalog.ldi.countries.includes(c);
            const isSelected = searchResult?.matchedCountry?.name === c;

            const matchesFilter =
              countryGridFilter === 'all' ||
              (countryGridFilter === 'ldi' && isLdi) ||
              (countryGridFilter === 'local' && isLocal);

            let pillClasses = 'bg-slate-100/80 text-slate-700 hover:bg-slate-200/70';
            if (isLocal) {
              pillClasses = 'bg-emerald-50/80 text-emerald-800 hover:bg-emerald-100';
            } else if (isLdi) {
              pillClasses = 'bg-blue-50/70 text-blue-800 hover:bg-blue-100';
            }

            return (
              <button
                key={c}
                type="button"
                onClick={() => handleSelectCountryFromList(c, true)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                  isSelected
                    ? 'ring-2 ring-[#DA291C] bg-white text-slate-900 font-semibold'
                    : pillClasses
                } ${!matchesFilter ? 'opacity-35' : 'opacity-100'}`}
                title={
                  isLocal
                    ? 'Roaming Tarifa Local + LDI 171'
                    : isLdi
                    ? 'Roaming + LDI 171'
                    : 'Solo Roaming'
                }
              >
                {isLocal && <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />}
                {!isLocal && isLdi && <span className="w-1.5 h-1.5 rounded-full bg-blue-600 shrink-0" />}
                <span>{c}</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  const activeNormalizedQuery = normalizeText(countryQuery);

  return (
    <div className="space-y-4 w-full">
      {/* Banner superior del módulo (igual a Gigas) */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 border-t-[3px] border-t-blue-600 px-3.5 py-2.5 rounded-xl shadow-sm">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-700">
            <Calculator className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                Ajustes, Viajes y Seguros
              </span>
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 font-bold">
                Alt+6
              </span>
            </div>
            <span className="text-[11px] text-slate-500 font-medium">
              Calculadora NC / Impugnación ($7.000) • Directorio Roaming 51 / LDI 171 • Protege tu Equipo (Estándar / Max)
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={handleResetAll}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 hover:text-slate-900 bg-white hover:bg-slate-50 border border-slate-200 shadow-2xs transition cursor-pointer active:scale-[0.98]"
          title="Restablecer calculadora y buscador"
        >
          <RotateCcw className="w-3.5 h-3.5 text-slate-400" />
          <span>Limpiar</span>
        </button>
      </div>

      {/* ===================================================================== */}
      {/* BLOQUE 1: CALCULADORA DE CRÉDITO E IMPUGNACIÓN POR DÍAS (REGLA DE 3)  */}
      {/* ===================================================================== */}
      <section className="rounded-xl shadow-sm overflow-hidden">
        <div className="bg-[#0F172A] text-white px-5 py-3.5 rounded-t-xl flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Calculator className="w-4 h-4 text-blue-400" />
            <h2 className="text-xs font-bold uppercase tracking-wider">
              1. CALCULADORA DE CRÉDITO E IMPUGNACIÓN POR DÍAS (REGLA DE 3)
            </h2>
          </div>
          <span className="bg-slate-800/90 text-slate-200 border border-slate-700 text-xs font-mono px-2.5 py-1 rounded-md">
            Tope NC en Línea: $7.000
          </span>
        </div>

        <div className="bg-white rounded-b-xl border-x border-b border-slate-200 p-5 grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {/* Columna Izquierda: Inputs de Cálculo (lg:col-span-6) */}
          <div className="lg:col-span-6 space-y-3.5 text-xs">
            {/* Tipo de Cálculo: Control Segmentado Claro */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                TIPO DE CÁLCULO
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-1 bg-slate-100 p-1 rounded-lg">
                {(
                  [
                    { id: 'discount', label: 'Descuento No Aplicado (%)' },
                    { id: 'full_plan', label: 'Días Sin Servicio' },
                    { id: 'direct_diff', label: 'Diferencia Directa ($)' }
                  ] as const
                ).map(tab => {
                  const isActive = calcMode === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setCalcMode(tab.id)}
                      className={`px-2.5 py-1.5 rounded-md text-xs transition cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                        isActive
                          ? 'bg-white text-slate-900 shadow-sm border border-slate-200/60 font-semibold'
                          : 'text-slate-600 hover:text-slate-900 font-medium'
                      }`}
                    >
                      {isActive && <span className="w-1.5 h-1.5 rounded-full bg-[#DA291C] shrink-0" />}
                      <span className="truncate">{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Cargo Fijo / Diferencia + Porcentaje de Descuento */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {calcMode === 'direct_diff' ? (
                <div className="sm:col-span-2 space-y-1.5">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                    Diferencia Mensual a Ajustar ($ CLP)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={directDiffInput}
                    onChange={e => setDirectDiffInput(e.target.value)}
                    placeholder="3000"
                    className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono font-bold text-slate-800 focus:border-[#DA291C] focus:outline-none tabular-nums"
                  />
                </div>
              ) : (
                <div className={`space-y-1.5 ${calcMode === 'full_plan' ? 'sm:col-span-2' : ''}`}>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                    Cargo Fijo Mensual Plan ($ CLP)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={cargoFijoInput}
                    onChange={e => setCargoFijoInput(e.target.value)}
                    placeholder="12990"
                    className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono font-bold text-slate-800 focus:border-[#DA291C] focus:outline-none tabular-nums"
                  />
                </div>
              )}

              {calcMode === 'discount' && (
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                    Porcentaje de Descuento (%)
                  </label>
                  <div className="flex items-center gap-1.5">
                    {QUICK_DISCOUNT_PRESETS.map(pct => {
                      const isActive = Number(discountPctInput) === pct;
                      return (
                        <button
                          key={pct}
                          type="button"
                          onClick={() => setDiscountPctInput(String(pct))}
                          className={`px-2 py-2 rounded-lg text-[11px] font-mono border transition cursor-pointer ${
                            isActive
                              ? 'bg-red-50 text-[#DA291C] border-red-200 font-semibold'
                              : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50 font-medium'
                          }`}
                        >
                          {pct}%
                        </button>
                      );
                    })}
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={discountPctInput}
                      onChange={e => setDiscountPctInput(e.target.value)}
                      className="w-16 bg-white border border-slate-200 rounded-lg px-2 py-2 text-xs font-mono font-bold text-slate-800 text-center focus:border-[#DA291C] focus:outline-none tabular-nums"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Días del Mes Base + Días Afectados */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                  Días del Mes Base
                </label>
                <div className="grid grid-cols-4 gap-1.5">
                  {MONTH_BASE_OPTIONS.map(days => {
                    const isActive = daysInMonth === days;
                    return (
                      <button
                        key={days}
                        type="button"
                        onClick={() => setDaysInMonth(days)}
                        className={`py-2 rounded-lg text-[11px] font-mono border transition cursor-pointer ${
                          isActive
                            ? 'bg-red-50 text-[#DA291C] border-red-200 font-semibold'
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50 font-medium'
                        }`}
                      >
                        {days}d
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                  Días Afectados / Sin Descuento
                </label>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleStepAffectedDays(-1)}
                    className="w-9 h-9 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center text-slate-700 cursor-pointer active:scale-95"
                    title="Restar 1 día"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <input
                    type="number"
                    min={0}
                    max={31}
                    value={affectedDaysInput}
                    onChange={e => setAffectedDaysInput(e.target.value)}
                    className="flex-1 bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono font-bold text-slate-800 text-center focus:border-[#DA291C] focus:outline-none tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={() => handleStepAffectedDays(1)}
                    className="w-9 h-9 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center text-slate-700 cursor-pointer active:scale-95"
                    title="Sumar 1 día"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Columna Derecha: Panel de Resultado Claro y Escaneable (lg:col-span-6) */}
          <div className="lg:col-span-6 bg-white border border-slate-200/80 rounded-xl p-4 flex flex-col justify-between gap-3.5">
            <div className="space-y-3">
              {/* Veredicto Visual Inmediato */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                {creditCalc.isDirectCreditNote ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    APLICA NOTA DE CRÉDITO EN LÍNEA (CRM ONE)
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-red-50 text-[#DA291C] border border-red-200">
                    <AlertTriangle className="w-3.5 h-3.5 text-[#DA291C]" />
                    SUPERA TOPE $7.000 — CASO IMPUGNACIÓN (BACKOFFICE)
                  </span>
                )}

                <span className="font-mono text-xl font-black text-slate-900 tabular-nums">
                  ${creditCalc.montoAjusteFormatted} CLP
                </span>
              </div>

              {/* 3 Micro-tarjetas de Desglose */}
              <div className="grid grid-cols-3 gap-2">
                <div className="bg-slate-50 border border-slate-200/80 rounded-lg p-2.5">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 block">
                    Base Mensual
                  </span>
                  <span className="font-mono text-sm font-bold text-slate-800 tabular-nums">
                    ${creditCalc.baseMensualFormatted}
                  </span>
                </div>

                <div className="bg-slate-50 border border-slate-200/80 rounded-lg p-2.5">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 block">
                    Valor Diario (÷ {daysInMonth}d)
                  </span>
                  <span className="font-mono text-sm font-bold text-slate-800 tabular-nums">
                    ${creditCalc.valorDiarioFormatted} / día
                  </span>
                </div>

                <div className="bg-slate-50 border border-slate-200/80 rounded-lg p-2.5">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 block">
                    Días Calculados
                  </span>
                  <span className="font-mono text-sm font-bold text-slate-800 tabular-nums">
                    {creditCalc.affectedDays} días
                  </span>
                </div>
              </div>

              {/* Barra de Umbral Visual ($7.000 CLP) */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-600 font-medium">
                    {creditCalc.isDirectCreditNote
                      ? 'Dentro del tope NC en Línea CRM One'
                      : 'Excede tope $7.000 — Derivar a BackOffice'}
                  </span>
                  <span className="font-mono font-semibold text-slate-700 tabular-nums">
                    ${creditCalc.montoAjusteFormatted} / $7.000
                  </span>
                </div>
                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden border border-slate-200/80">
                  <div
                    className={`h-full transition-all duration-200 ${
                      creditCalc.isDirectCreditNote ? 'bg-emerald-500' : 'bg-[#DA291C]'
                    }`}
                    style={{ width: `${creditCalc.thresholdPercent}%` }}
                  />
                </div>
              </div>

              {/* Ruta de Sistema Limpia */}
              <div className="bg-slate-50 border border-slate-200 text-slate-700 font-mono text-xs px-3 py-2 rounded-lg">
                <strong className="text-slate-900">Ruta: </strong>
                {creditCalc.isDirectCreditNote
                  ? 'CRM One -> Cargo de Crédito -> Motivo: Corrige monto facturado'
                  : 'CRM One -> Caso Disputa AMDOCS (SLA: 5 días hábiles)'}
              </div>
            </div>

            <div className="pt-2 border-t border-slate-200/80 flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={handleDumpToNotes}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 transition cursor-pointer active:scale-[0.98]"
              >
                <span>Volcar a Notas</span>
                <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
              </button>

              <CopyButton
                textToCopy={creditCalc.crmNote}
                label="Copiar Nota CRM One"
                copiedLabel="Nota Copiada"
                variant="primary"
                size="sm"
              />
            </div>
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* BLOQUE 2: DIRECTORIO DE PAÍSES ROAMING (51) Y LDI CARRIER 171 (17)    */}
      {/* ===================================================================== */}
      <section className="rounded-xl shadow-sm overflow-hidden">
        <div className="bg-[#0F172A] text-white px-5 py-3.5 rounded-t-xl flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-blue-400" />
            <h2 className="text-xs font-bold uppercase tracking-wider">
              2. BUSCADOR DE COBERTURA ROAMING (51 PAÍSES) Y LDI CARRIER 171
            </h2>
          </div>
          <span className="bg-blue-950 text-blue-200 border border-blue-800/60 text-xs font-mono px-2.5 py-1 rounded-md">
            Tarifa Local ARG / BRA
          </span>
        </div>

        <div className="bg-white rounded-b-xl border-x border-b border-slate-200 p-5 space-y-4">
          {/* Input de búsqueda + Barra de Accesos Rápidos */}
          <div className="space-y-1.5">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
              <input
                type="text"
                value={countryQuery}
                onChange={e => {
                  setCountryQuery(e.target.value);
                  setSelectedOverrideCountry(null);
                }}
                placeholder="Buscar país, ciudad o prefijo (ej. Argentina, Miami, +54, +34, Cancún, Bolivia, Japón...)"
                className="w-full bg-white border border-slate-200 rounded-lg pl-9 pr-3 py-2 text-xs text-slate-800 placeholder-slate-400 focus:border-[#DA291C] focus:ring-2 focus:ring-[#DA291C]/10 focus:outline-none transition-all"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-semibold text-slate-500 mr-1">
                  Destinos frecuentes:
                </span>
                {COVERED_QUICK_CHIPS.map(country => {
                  const isActive =
                    searchResult?.matchedCountry?.name === country ||
                    activeNormalizedQuery === normalizeText(country);

                  return (
                    <button
                      key={country}
                      type="button"
                      onClick={() => handleSelectCountryFromList(country, false)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] border transition cursor-pointer active:scale-[0.98] ${
                        isActive
                          ? 'bg-red-50 text-[#DA291C] border-red-200 font-semibold'
                          : 'bg-white hover:bg-slate-50 text-slate-600 hover:text-slate-900 border-slate-200 font-medium'
                      }`}
                    >
                      {country}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => {
                  setCountryQuery('Bolivia');
                  setSelectedOverrideCountry(null);
                }}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border border-dashed transition cursor-pointer active:scale-[0.98] ${
                  activeNormalizedQuery === 'bolivia' || activeNormalizedQuery === '+591'
                    ? 'bg-red-50 text-[#DA291C] border-red-300'
                    : 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-300'
                }`}
              >
                Probar No Cubierto (Bolivia)
              </button>
            </div>
          </div>

          {searchResult && searchResult.suggestions.length > 1 && (
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-[11px] font-semibold text-slate-500">Coincidencias:</span>
              {searchResult.suggestions.map(item => (
                <button
                  key={item.name}
                  type="button"
                  onClick={() => setSelectedOverrideCountry(item.name)}
                  className={`px-2 py-0.5 rounded-md text-[11px] font-medium border transition cursor-pointer ${
                    searchResult.matchedCountry?.name === item.name
                      ? 'bg-red-50 text-[#DA291C] border-red-200 font-semibold'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {item.name}
                </button>
              ))}
            </div>
          )}

          {/* Tarjeta de Resultado Inmediato */}
          {searchResult && (
            <div
              ref={resultCardRef}
              className={`border rounded-xl p-4 space-y-3 ${
                searchResult.isRoaming
                  ? 'bg-slate-50 border-slate-200'
                  : 'bg-red-50/40 border-red-200'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                    Resultado de Cobertura
                  </span>
                  <h3 className="text-base font-extrabold text-slate-900">
                    {searchResult.searchedLabel}
                    {searchResult.matchedCountry && (
                      <span className="ml-2 text-xs font-mono font-medium text-slate-500">
                        ({searchResult.matchedCountry.continent})
                      </span>
                    )}
                  </h3>
                </div>

                <CopyButton
                  textToCopy={roamingCrmNote}
                  label="Copiar Nota Consulta Roaming/LDI"
                  copiedLabel="Nota Copiada"
                  variant="primary"
                  size="sm"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {searchResult.isRoaming ? (
                  <div className="bg-emerald-50 border border-emerald-200 rounded-lg px-3.5 py-2.5 flex items-center gap-2 text-xs font-bold text-emerald-900">
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700" />
                    <span>
                      INCLUIDO EN ROAMING — Plan {activePlanTier.label}:{' '}
                      <span className="font-mono">{activePlanTier.quota}</span>
                    </span>
                  </div>
                ) : (
                  <div className="bg-amber-50 border border-amber-200 rounded-lg px-3.5 py-2.5 flex items-start gap-2 text-xs font-bold text-amber-950">
                    <AlertTriangle className="w-4 h-4 shrink-0 text-[#DA291C] mt-0.5" />
                    <span>NO INCLUIDO EN PLAN — Requiere compra de Bolsa Roaming (evitar tráfico a granel por MB)</span>
                  </div>
                )}

                {searchResult.isLdi ? (
                  <div className="bg-blue-50 border border-blue-200 rounded-lg px-3.5 py-2.5 flex items-center gap-2 text-xs font-bold text-blue-900">
                    <PhoneCall className="w-4 h-4 shrink-0 text-blue-700" />
                    <span>INCLUIDO EN MINUTOS LDI 171</span>
                  </div>
                ) : (
                  <div className="bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5 flex items-start gap-2 text-xs font-bold text-[#DA291C]">
                    <XCircle className="w-4 h-4 shrink-0 text-[#DA291C] mt-0.5" />
                    <span>NO INCLUIDO EN MINUTOS LDI — Aplica tarifa adicional según destino</span>
                  </div>
                )}
              </div>

              {searchResult.isLocalRate && (
                <div className="bg-emerald-50 border border-emerald-200 text-emerald-950 px-4 py-3 rounded-lg flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                  <div className="text-xs leading-relaxed">
                    <strong className="font-bold uppercase tracking-wide text-emerald-900">
                      ACUERDO TARIFA LOCAL:
                    </strong>{' '}
                    No descuenta bolsa Roaming; usa datos, minutos y SMS del plan nacional.
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 3 Tarjetas de Reglas */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 items-stretch text-xs">
            {/* Tarjeta 1: Cuotas Roaming por Plan */}
            <div className="bg-slate-50/60 border border-slate-200/80 rounded-xl p-3.5 flex flex-col justify-between gap-2.5">
              <div className="space-y-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-800 block">
                  Cuotas Roaming por Plan (Clic para aplicar)
                </span>
                <p className="text-[11px] text-slate-500">
                  Selecciona el plan del cliente para reflejar su cuota exacta en la consulta y nota CRM One.
                </p>
              </div>

              <div className="space-y-1.5">
                {ROAMING_PLAN_TIERS.map(tier => {
                  const isActiveTier = selectedPlanTierId === tier.id;
                  return (
                    <button
                      key={tier.id}
                      type="button"
                      onClick={() => setSelectedPlanTierId(tier.id)}
                      className={`w-full flex items-center justify-between px-3 py-1.5 rounded-lg border text-xs transition cursor-pointer ${
                        isActiveTier
                          ? 'bg-red-50/80 border-[#DA291C] text-slate-900 ring-1 ring-[#DA291C]/20 font-semibold'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 font-medium'
                      }`}
                    >
                      <span>{tier.label}</span>
                      <span
                        className={`font-mono text-[11px] ${
                          isActiveTier ? 'text-[#DA291C] font-semibold' : 'text-blue-700 font-semibold'
                        }`}
                      >
                        {tier.quota}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Tarjeta 2: Acuerdo Tarifa Local (ARG / BRA) */}
            <div className="bg-slate-50/60 border border-slate-200/80 rounded-xl p-3.5 flex flex-col justify-between gap-2.5">
              <div className="space-y-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-800 block">
                  Acuerdo Tarifa Local (ARG / BRA)
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {supportCatalog.roaming.localRateCountries.map(country => (
                    <button
                      key={country}
                      type="button"
                      onClick={() => handleSelectCountryFromList(country, true)}
                      className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 transition cursor-pointer"
                    >
                      {country}
                    </button>
                  ))}
                </div>
                <p className="text-slate-700 leading-relaxed">
                  No descuenta bolsa Roaming. Trafica directo desde datos, minutos y SMS del plan nacional.
                </p>
              </div>
              <span className="text-[10px] font-mono text-slate-500 border-t border-slate-200 pt-2">
                Aplica automáticamente al viajar a estos 2 destinos.
              </span>
            </div>

            {/* Tarjeta 3: Marcación LDI Carrier 171 */}
            <div className="bg-slate-50/60 border border-slate-200/80 rounded-xl p-3.5 flex flex-col justify-between gap-2.5">
              <div className="space-y-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-800 block">
                  Marcación LDI Carrier 171 (17 Países)
                </span>
                <div className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2.5 flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-slate-800 truncate">
                    171 + 0 + País + Ciudad + Teléfono
                  </span>
                  <CopyButton
                    textToCopy="171 + 0 + País + Ciudad + Teléfono"
                    label="Copiar"
                    variant="secondary"
                    size="sm"
                    className="shrink-0 bg-white border border-slate-200 text-slate-700 hover:border-slate-300"
                  />
                </div>
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed border-t border-slate-200 pt-2">
                Minutos LDI incluidos se renuevan mensualmente (no acumulables).
              </p>
            </div>
          </div>

          {/* Directorio Horizontal Compacto de los 51 Países */}
          <div className="border-t border-slate-200 pt-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-800">
                  DIRECTORIO DE COBERTURA ({supportCatalog.roaming.totalCountries} PAÍSES)
                </span>

                <div className="flex items-center gap-3 text-[11px] text-slate-500 font-medium">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    Tarifa Local ARG/BRA
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-600" />
                    Incluye LDI 171
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center bg-slate-100 p-0.5 rounded-lg">
                  <button
                    type="button"
                    onClick={() => {
                      setCountryGridFilter('all');
                      setIsDirectoryOpen(true);
                    }}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition cursor-pointer ${
                      countryGridFilter === 'all'
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Todos (51)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCountryGridFilter('ldi');
                      setIsDirectoryOpen(true);
                    }}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition cursor-pointer ${
                      countryGridFilter === 'ldi'
                        ? 'bg-white text-blue-800 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    LDI 171 (17)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCountryGridFilter('local');
                      setIsDirectoryOpen(true);
                    }}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition cursor-pointer ${
                      countryGridFilter === 'local'
                        ? 'bg-white text-emerald-800 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Tarifa Local (2)
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setIsDirectoryOpen(prev => !prev)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 transition cursor-pointer"
                >
                  <span>{isDirectoryOpen ? 'Ocultar' : 'Ver 51 países'}</span>
                  {isDirectoryOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            {isDirectoryOpen && (
              <div className="divide-y divide-slate-100">
                {DIRECTORY_CONTINENTS.map(renderContinentRow)}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* BLOQUE 3: COMPARATIVA OFICIAL PROTEGE TU EQUIPO (ESTÁNDAR VS. MAX)    */}
      {/* ===================================================================== */}
      <section className="rounded-xl shadow-sm overflow-hidden">
        <div className="bg-[#0F172A] text-white px-5 py-3.5 rounded-t-xl flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-blue-400" />
            <h2 className="text-xs font-bold uppercase tracking-wider">
              3. COMPARATIVA OFICIAL PROTEGE TU EQUIPO (ESTÁNDAR VS. MAX)
            </h2>
          </div>
          <span className="bg-slate-800/90 text-slate-200 border border-slate-700 text-xs font-mono px-2.5 py-1 rounded-md">
            Actualizado {supportCatalog.protegeTuEquipo.updatedAt} • {supportCatalog.protegeTuEquipo.administrator}
          </span>
        </div>

        <div className="bg-white rounded-b-xl border-x border-b border-slate-200 p-5 space-y-4 text-xs">
          {/* Comparativa Escaneable por Checklist (2 Tarjetas Clicables) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
            {/* Tarjeta 1 — Plan Estándar */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => setSelectedInsurancePlan('estandar')}
              onKeyDown={e => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setSelectedInsurancePlan('estandar');
                }
              }}
              className={`rounded-xl p-4 flex flex-col justify-between gap-3.5 border transition cursor-pointer ${
                selectedInsurancePlan === 'estandar'
                  ? 'bg-white ring-1 ring-[#DA291C] border-[#DA291C] shadow-xs'
                  : 'bg-white border-slate-200/80 hover:border-slate-300'
              }`}
            >
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        selectedInsurancePlan === 'estandar' ? 'bg-[#DA291C]' : 'bg-slate-300'
                      }`}
                    />
                    <h3 className="text-sm font-bold text-slate-800">Plan Estándar</h3>
                    <span className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-800">
                      $2.500 – $12.000 / mes
                    </span>
                  </div>

                  <CopyButton
                    textToCopy="https://www.protegetuequipo.cl/protegetuequipo-cl/estandar/"
                    label="Copiar URL"
                    variant="ghost"
                    size="sm"
                    className="border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700"
                  />
                </div>

                <ul className="space-y-2 text-xs text-slate-700">
                  <li className="flex items-start gap-2">
                    <span className="font-mono font-bold text-emerald-700 shrink-0">[✓]</span>
                    <span>Daño físico (rotura de pantalla, caídas)</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="font-mono font-bold text-emerald-700 shrink-0">[✓]</span>
                    <span>Falla eléctrica y/o mecánica (post-garantía fabricante)</span>
                  </li>
                  <li className="flex items-start gap-2 text-slate-500">
                    <span className="font-mono font-bold text-[#DA291C] shrink-0">[✕]</span>
                    <span>Robo y hurto</span>
                  </li>
                  <li className="flex items-start gap-2 text-slate-500">
                    <span className="font-mono font-bold text-[#DA291C] shrink-0">[✕]</span>
                    <span>Pérdida, extravío, desaparición misteriosa o daño cosmético</span>
                  </li>
                </ul>
              </div>
            </div>

            {/* Tarjeta 2 — Plan Max */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => setSelectedInsurancePlan('max')}
              onKeyDown={e => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setSelectedInsurancePlan('max');
                }
              }}
              className={`rounded-xl p-4 flex flex-col justify-between gap-3.5 border transition cursor-pointer ${
                selectedInsurancePlan === 'max'
                  ? 'bg-white ring-1 ring-[#DA291C] border-[#DA291C] shadow-xs'
                  : 'bg-white border-slate-200/80 hover:border-slate-300'
              }`}
            >
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        selectedInsurancePlan === 'max' ? 'bg-[#DA291C]' : 'bg-slate-300'
                      }`}
                    />
                    <h3 className="text-sm font-bold text-slate-800">Plan Max</h3>
                    <span className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded bg-red-50 text-[#DA291C] border border-red-200">
                      $4.000 – $15.500 / mes
                    </span>
                  </div>

                  <CopyButton
                    textToCopy="https://www.protegetuequipo.cl/protegetuequipo-cl/max/"
                    label="Copiar URL"
                    variant="ghost"
                    size="sm"
                    className="border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700"
                  />
                </div>

                <ul className="space-y-2 text-xs text-slate-700">
                  <li className="flex items-start gap-2">
                    <span className="font-mono font-bold text-emerald-700 shrink-0">[✓]</span>
                    <span>Daño físico (rotura de pantalla, caídas)</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="font-mono font-bold text-emerald-700 shrink-0">[✓]</span>
                    <span>Falla eléctrica y/o mecánica (post-garantía fabricante)</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="font-mono font-bold text-emerald-700 shrink-0">[✓]</span>
                    <span className="inline-flex items-center gap-1.5">
                      <strong className="text-slate-900">Robo y hurto</strong>
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                        Cobertura exclusiva Max
                      </span>
                    </span>
                  </li>
                  <li className="flex items-start gap-2 text-slate-500">
                    <span className="font-mono font-bold text-[#DA291C] shrink-0">[✕]</span>
                    <span>Pérdida, extravío, desaparición misteriosa o daño cosmético</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>

          {/* 4 Reglas Operativas en Grilla Directa de 4 Columnas (Sin Doble Borde) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-[11px]">
            <div className="bg-slate-50 border border-slate-200/80 rounded-lg p-3 space-y-1">
              <span className="font-bold uppercase tracking-wider text-slate-800 text-[10px] block">
                PRIMA
              </span>
              <p className="text-slate-700 leading-snug">
                Calculada sobre precio prepago del equipo (sin subsidios ni descuentos).
              </p>
            </div>

            <div className="bg-slate-50 border border-slate-200/80 rounded-lg p-3 space-y-1">
              <span className="font-bold uppercase tracking-wider text-slate-800 text-[10px] block">
                REQUISITOS
              </span>
              <p className="text-slate-700 leading-snug">
                Solo Titular, Segmento Personas, Plan Postpago, sin deuda (no aplica Prepago).
              </p>
            </div>

            <div className="bg-slate-50 border border-slate-200/80 rounded-lg p-3 space-y-1">
              <span className="font-bold uppercase tracking-wider text-slate-800 text-[10px] block">
                ACTIVACIÓN
              </span>
              <p className="text-slate-700 leading-snug">
                En recambio vía FPV (CAC/DAC) o hasta 30 días post-compra en CRM One CAC (priorizar huella).
              </p>
            </div>

            <div className="bg-slate-50 border border-slate-200/80 rounded-lg p-3 space-y-1">
              <span className="font-bold uppercase tracking-wider text-[#DA291C] text-[10px] block">
                BAJA
              </span>
              <p className="text-slate-700 leading-snug">
                Solo Titular vía <strong className="text-slate-900">CRM One</strong> (CAC / Call Center) o Canales Digitales.
              </p>
            </div>
          </div>

          {/* Barra Inferior Conectada a CRM One y Pestaña Notas */}
          <div className="pt-3 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-3">
            <div className="text-[11px] font-mono text-slate-700 bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-lg">
              <strong className="text-slate-900">Siniestros / IMEI:</strong> CRM One -&gt; Reporte Cambios IMEI por Siniestro
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <CopyButton
                textToCopy={insuranceInfoNote}
                label={selectedInsurancePlan === 'estandar' ? 'Copiar Info Plan Estándar' : 'Copiar Info Plan Max'}
                copiedLabel="Nota Copiada"
                variant="secondary"
                size="sm"
              />

              <CopyButton
                textToCopy={insuranceCancelNote}
                label="Copiar Nota Baja CRM One"
                copiedLabel="Nota Copiada"
                variant="primary"
                size="sm"
              />

              <button
                type="button"
                onClick={handleDumpInsuranceToNotes}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 transition cursor-pointer active:scale-[0.98]"
              >
                <span>Volcar a Notas</span>
                <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
