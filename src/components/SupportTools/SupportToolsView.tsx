import React, { useState, useMemo, useRef } from 'react';
import supportCatalog from '../../data/supportCatalog.json';
import { CopyButton } from '../common/CopyButton';
import {
  Globe,
  Search,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  PhoneCall,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Wrench,
  MapPin,
  ShieldCheck,
  Building2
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

const DIRECTORY_CONTINENTS = ['América', 'Europa', 'Asia', 'Oceanía', 'África'] as const;

export const SupportToolsView: React.FC = () => {
  // --- Bloque 1: Buscador Roaming & LDI ---
  const [countryQuery, setCountryQuery] = useState('');
  const [selectedOverrideCountry, setSelectedOverrideCountry] = useState<string | null>(null);
  const [selectedPlanTierId, setSelectedPlanTierId] = useState<RoamingPlanTierId>('800');
  const [countryGridFilter, setCountryGridFilter] = useState<CountryGridFilter>('all');
  const [showAllCountries, setShowAllCountries] = useState(true);
  const resultCardRef = useRef<HTMLDivElement | null>(null);

  // --- Bloque 2: Asistente SDESK & Georeferenciador ---
  const [requestType, setRequestType] = useState<string>(supportCatalog.sdesk.requestTypes[0]);
  const [rut, setRut] = useState('');
  const [pcs, setPcs] = useState('');
  const [imei, setImei] = useState('');
  const [simcard, setSimcard] = useState('');
  const [ordenAmdocs, setOrdenAmdocs] = useState('');
  const [producto, setProducto] = useState<'Postpago' | 'Cuenta Exacta' | 'Prepago'>('Postpago');
  const [qdnDiagnosis, setQdnDiagnosis] = useState('');

  const [checkQdn, setCheckQdn] = useState(false);
  const [checkAirplane, setCheckAirplane] = useState(false);
  const [checkCrossTest, setCheckCrossTest] = useState(false);
  const [checkLowSpeed, setCheckLowSpeed] = useState(false);
  const [checkSimChange, setCheckSimChange] = useState(false);

  const activePlanTier = useMemo(
    () => ROAMING_PLAN_TIERS.find(t => t.id === selectedPlanTierId) || ROAMING_PLAN_TIERS[1],
    [selectedPlanTierId]
  );

  // Lookup logic for Roaming & LDI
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

      // Non-covered aliased countries like Bolivia (+591) or Venezuela (+58)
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

    // Not found in Roaming 51; verify if somehow in LDI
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

  // CRM One Consultation Note for Roaming/LDI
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

  // Build structured SDESK output
  const sdeskOutput = useMemo(() => {
    const cleanRut = rut.replace(/[.\-\s]/g, '').trim() || '[RUT SIN PUNTOS NI GUION]';
    const cleanPcs = pcs.trim() || '[569XXXXXXXX]';
    const cleanImei = imei.trim() || '[IMEI 15 DÍGITOS]';
    const cleanSim = simcard.trim() || '[SIMCARD / 1111]';
    const cleanOrden = ordenAmdocs.trim() || '[ORDEN AMDOCS / A1111111]';
    const cleanQdn = qdnDiagnosis.trim() || 'Sin detalle adicional';

    const validations = [
      `[${checkQdn ? 'X' : ' '}] Estado VLR/SGSN/Hotline validado en QDN`,
      `[${checkAirplane ? 'X' : ' '}] Descarte con Modo Avión realizado`,
      `[${checkCrossTest ? 'X' : ' '}] Prueba cruzada en otro equipo realizada`,
      `[${checkLowSpeed ? 'X' : ' '}] Speedtest < 4 Mbps (Claro) o < 3 Mbps (WOM)`,
      `[${checkSimChange ? 'X' : ' '}] Falla persiste tras cambio de SIM (< 30 días)`
    ];

    return [
      `TIPO DE REGISTRO: ${supportCatalog.sdesk.recordType}`,
      `CATEGORÍA: ${supportCatalog.sdesk.category}`,
      `TIPO DE SOLICITUD: ${requestType}`,
      `RUT (SIN PUNTOS NI GUION): ${cleanRut}`,
      `PCS AFECTADO: ${cleanPcs}`,
      `PRODUCTO: ${producto}`,
      `IMEI: ${cleanImei}`,
      `SIMCARD: ${cleanSim}`,
      `N° ORDEN AMDOCS: ${cleanOrden}`,
      `DIAGNÓSTICO QDN: ${cleanQdn}`,
      `VALIDACIONES N0/QDN:`,
      ...validations.map(v => `  ${v}`),
      `ADJUNTO REQUERIDO: Captura QDN / Prueba cruzada (Máx. ${supportCatalog.sdesk.maxAttachmentSize})`
    ].join('\n');
  }, [
    requestType,
    rut,
    pcs,
    producto,
    imei,
    simcard,
    ordenAmdocs,
    qdnDiagnosis,
    checkQdn,
    checkAirplane,
    checkCrossTest,
    checkLowSpeed,
    checkSimChange
  ]);

  const showGeoreferenciadorAlert = checkLowSpeed || checkSimChange;

  const handleResetAll = () => {
    setCountryQuery('');
    setSelectedOverrideCountry(null);
    setCountryGridFilter('all');
    setRequestType(supportCatalog.sdesk.requestTypes[0]);
    setRut('');
    setPcs('');
    setImei('');
    setSimcard('');
    setOrdenAmdocs('');
    setProducto('Postpago');
    setQdnDiagnosis('');
    setCheckQdn(false);
    setCheckAirplane(false);
    setCheckCrossTest(false);
    setCheckLowSpeed(false);
    setCheckSimChange(false);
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
        {/* Columna izquierda: Nombre del continente + contador minimalista */}
        <div className="w-36 shrink-0 flex items-center justify-between sm:justify-start gap-2 pt-1">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {continentName}
          </span>
          <span className="text-[11px] font-mono text-slate-400 font-semibold">
            {countries.length}
          </span>
        </div>

        {/* Columna derecha: Lista fluida de países */}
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
      {/* Top Bar [Alt+6] — Acento Rojo Corporativo #DA291C */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200/90 border-t-[3px] border-t-[#DA291C] px-3.5 py-2.5 rounded-xl shadow-sm">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-red-50 border border-red-200 flex items-center justify-center text-[#DA291C]">
            <Globe className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                Soporte Técnico, Viajes y Seguros
              </span>
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 font-bold">
                Alt+6
              </span>
            </div>
            <span className="text-[11px] text-slate-500 font-medium">
              Roaming 51 Países • LDI Carrier 171 • Escalamiento SDESK / Georeferenciador • Protege tu Equipo
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={handleResetAll}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 hover:text-slate-900 bg-white hover:bg-slate-50 border border-slate-300 shadow-2xs transition cursor-pointer active:scale-[0.98]"
          title="Limpiar búsqueda y formulario técnico"
        >
          <RotateCcw className="w-3.5 h-3.5 text-slate-400" />
          <span>Limpiar</span>
        </button>
      </div>

      {/* ===================================================================== */}
      {/* BLOQUE 1: BUSCADOR DE COBERTURA ROAMING (51) Y LDI CARRIER 171 (17)   */}
      {/* ===================================================================== */}
      <section className="bg-white border border-slate-200/90 rounded-xl shadow-sm overflow-hidden">
        <div className="bg-slate-50/80 border-b border-slate-200/80 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-[#DA291C]" />
            <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              BUSCADOR DE COBERTURA ROAMING ({supportCatalog.roaming.totalCountries} PAÍSES) Y LDI CARRIER {supportCatalog.ldi.carrier} ({supportCatalog.ldi.totalCountries} PAÍSES)
            </h2>
          </div>
        </div>

        <div className="p-4 space-y-4">
          {/* Input de búsqueda + Barra de Accesos Rápidos Refinada */}
          <div className="space-y-2.5">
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
                className="w-full bg-white border border-slate-300 rounded-lg pl-9 pr-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 focus:outline-none transition-all"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
              {/* Izquierda: Destinos frecuentes cubiertos */}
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
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer active:scale-[0.98] ${
                        isActive
                          ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                          : 'bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-800 border-slate-200'
                      }`}
                    >
                      {country}
                    </button>
                  );
                })}
              </div>

              {/* Derecha: Botón de prueba No Cubierto */}
              <button
                type="button"
                onClick={() => {
                  setCountryQuery('Bolivia');
                  setSelectedOverrideCountry(null);
                }}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border border-dashed transition cursor-pointer active:scale-[0.98] ${
                  activeNormalizedQuery === 'bolivia' || activeNormalizedQuery === '+591'
                    ? 'bg-[#DA291C] text-white border-[#DA291C] shadow-xs'
                    : 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-400'
                }`}
              >
                Probar No Cubierto (Bolivia)
              </button>
            </div>
          </div>

          {/* Sugerencias múltiples si la búsqueda parcial arroja más de 1 país */}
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
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {item.name}
                </button>
              ))}
            </div>
          )}

          {/* Tarjeta de Resultado Inmediato (cuando hay búsqueda activa) */}
          {searchResult && (
            <div
              ref={resultCardRef}
              className={`border-2 rounded-xl p-4 space-y-3 ${
                searchResult.isRoaming
                  ? 'bg-slate-50 border-slate-300'
                  : 'bg-red-50/50 border-red-300'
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
                  variant="primary"
                  size="sm"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {searchResult.isRoaming ? (
                  <div className="bg-emerald-50 border border-emerald-300 rounded-lg px-3.5 py-2.5 flex items-center gap-2 text-xs font-bold text-emerald-900">
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700" />
                    <span>
                      INCLUIDO EN ROAMING — Plan {activePlanTier.label}:{' '}
                      <span className="font-mono">{activePlanTier.quota}</span>
                    </span>
                  </div>
                ) : (
                  <div className="bg-amber-50 border border-amber-300 rounded-lg px-3.5 py-2.5 flex items-start gap-2 text-xs font-bold text-amber-950">
                    <AlertTriangle className="w-4 h-4 shrink-0 text-[#DA291C] mt-0.5" />
                    <span>NO INCLUIDO EN PLAN — Requiere compra de Bolsa Roaming (evitar tráfico a granel por MB)</span>
                  </div>
                )}

                {searchResult.isLdi ? (
                  <div className="bg-blue-50 border border-blue-300 rounded-lg px-3.5 py-2.5 flex items-center gap-2 text-xs font-bold text-blue-900">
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

              {/* Banner destacado si es Argentina o Brasil */}
              {searchResult.isLocalRate && (
                <div className="bg-slate-900 text-white px-4 py-3 rounded-lg border border-slate-800 flex items-start gap-2.5 shadow-xs">
                  <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                  <div className="text-xs leading-relaxed">
                    <strong className="font-bold uppercase tracking-wide text-amber-300">
                      ACUERDO TARIFA LOCAL:
                    </strong>{' '}
                    No descuenta bolsa Roaming; usa datos, minutos y SMS del plan nacional.
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 3 Tarjetas de Reglas (Escaneables e Interactivas, misma altura) */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 items-stretch text-xs">
            {/* Tarjeta 1: Cuotas Roaming por Plan (Interactiva) */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 flex flex-col justify-between gap-2.5">
              <div className="space-y-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-900 block">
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
                          ? 'bg-slate-900 text-white border-slate-900 font-bold shadow-2xs'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-blue-300 hover:bg-blue-50/40 font-medium'
                      }`}
                    >
                      <span>{tier.label}</span>
                      <span
                        className={`font-mono text-[11px] ${
                          isActiveTier ? 'text-emerald-300 font-bold' : 'text-blue-700 font-semibold'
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
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 flex flex-col justify-between gap-2.5">
              <div className="space-y-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-900 block">
                  Acuerdo Tarifa Local (ARG / BRA)
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {supportCatalog.roaming.localRateCountries.map(country => (
                    <button
                      key={country}
                      type="button"
                      onClick={() => handleSelectCountryFromList(country, true)}
                      className="px-2.5 py-1 rounded-md text-[11px] font-bold bg-emerald-100 hover:bg-emerald-200 text-emerald-900 border border-emerald-300 transition cursor-pointer"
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

            {/* Tarjeta 3: Marcación LDI Carrier 171 (17 Países) */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 flex flex-col justify-between gap-2.5">
              <div className="space-y-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-900 block">
                  Marcación LDI Carrier 171 (17 Países)
                </span>
                <div className="bg-slate-900 text-white rounded-lg p-2.5 flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-semibold text-blue-200 truncate">
                    171 + 0 + País + Ciudad + Teléfono
                  </span>
                  <CopyButton
                    textToCopy="171 + 0 + País + Ciudad + Teléfono"
                    label="Copiar"
                    variant="secondary"
                    size="sm"
                    className="shrink-0"
                  />
                </div>
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed border-t border-slate-200 pt-2">
                Minutos LDI incluidos se renuevan mensualmente (no acumulables).
              </p>
            </div>
          </div>

          {/* Directorio Horizontal Compacto de los 51 Países (Sin cajas anidadas) */}
          <div className="border-t border-slate-200 pt-4 space-y-2.5">
            {/* Cabecera limpia con leyenda integrada, filtros segmentados y botón colapsar */}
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
                    onClick={() => setCountryGridFilter('all')}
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
                    onClick={() => setCountryGridFilter('ldi')}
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
                    onClick={() => setCountryGridFilter('local')}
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
                  onClick={() => setShowAllCountries(prev => !prev)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition cursor-pointer"
                >
                  <span>{showAllCountries ? 'Ocultar' : 'Ver países'}</span>
                  {showAllCountries ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            {showAllCountries && (
              <div className="divide-y divide-slate-100">
                {DIRECTORY_CONTINENTS.map(renderContinentRow)}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* BLOQUE 2: ASISTENTE ESCALAMIENTO SDESK (HLR/ONE) Y GEOREFERENCIADOR   */}
      {/* ===================================================================== */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Panel Izquierdo: Checklist de Validación Técnica */}
        <div className="lg:col-span-6 bg-white border border-slate-200/90 rounded-xl shadow-sm overflow-hidden flex flex-col">
          <div className="bg-slate-50/80 border-b border-slate-200/80 px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Wrench className="w-4 h-4 text-[#DA291C]" />
              <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                Asistente Escalamiento SDESK (HLR / ONE)
              </h2>
            </div>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-200 text-slate-800 font-bold">
              Tipo: {supportCatalog.sdesk.recordType}
            </span>
          </div>

          <div className="p-4 space-y-3.5 text-xs flex-1">
            {/* Tipo de Solicitud & Producto */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2 space-y-1">
                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-600 block">
                  Tipo de Solicitud SDESK
                </label>
                <select
                  value={requestType}
                  onChange={e => setRequestType(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 font-semibold focus:border-blue-600 focus:outline-none cursor-pointer"
                >
                  {supportCatalog.sdesk.requestTypes.map(type => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-600 block">
                  Producto
                </label>
                <select
                  value={producto}
                  onChange={e => setProducto(e.target.value as 'Postpago' | 'Cuenta Exacta' | 'Prepago')}
                  className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 font-semibold focus:border-blue-600 focus:outline-none cursor-pointer"
                >
                  <option value="Postpago">Postpago</option>
                  <option value="Cuenta Exacta">Cuenta Exacta</option>
                  <option value="Prepago">Prepago</option>
                </select>
              </div>
            </div>

            {/* Inputs rápidos: RUT, PCS, IMEI */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-600 block">
                  RUT (sin puntos ni guion)
                </label>
                <input
                  type="text"
                  value={rut}
                  onChange={e => setRut(e.target.value)}
                  placeholder="123456789"
                  className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs font-mono text-slate-900 placeholder-slate-400 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-600 block">
                  PCS (11 dígitos)
                </label>
                <input
                  type="text"
                  value={pcs}
                  onChange={e => setPcs(e.target.value)}
                  placeholder="569XXXXXXXX"
                  className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs font-mono text-slate-900 placeholder-slate-400 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-600 block">
                  IMEI (15 dígitos)
                </label>
                <input
                  type="text"
                  value={imei}
                  onChange={e => setImei(e.target.value)}
                  placeholder="35XXXXXXXXXXXXX"
                  className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs font-mono text-slate-900 placeholder-slate-400 focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>

            {/* Inputs con botones de comodín: SIMCard (1111) & Orden Amdocs (A1111111) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-600">
                    SIMCard
                  </label>
                  <button
                    type="button"
                    onClick={() => setSimcard('1111')}
                    className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 cursor-pointer"
                    title={supportCatalog.sdesk.wildcards.simcard}
                  >
                    Comodín: 1111
                  </button>
                </div>
                <input
                  type="text"
                  value={simcard}
                  onChange={e => setSimcard(e.target.value)}
                  placeholder="N° SIMCard o 1111"
                  className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs font-mono text-slate-900 placeholder-slate-400 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-600">
                    Orden Amdocs
                  </label>
                  <button
                    type="button"
                    onClick={() => setOrdenAmdocs('A1111111')}
                    className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 cursor-pointer"
                    title={supportCatalog.sdesk.wildcards.ordenAmdocs}
                  >
                    Comodín: A1111111
                  </button>
                </div>
                <input
                  type="text"
                  value={ordenAmdocs}
                  onChange={e => setOrdenAmdocs(e.target.value)}
                  placeholder="N° Orden o A1111111"
                  className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs font-mono text-slate-900 placeholder-slate-400 focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>

            {/* Diagnóstico QDN */}
            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-600 block">
                Diagnóstico en QDN
              </label>
              <input
                type="text"
                value={qdnDiagnosis}
                onChange={e => setQdnDiagnosis(e.target.value)}
                placeholder="Ej. VLR/SGSN en UNKNOWN / No figura en HLR / Hotline activo"
                className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs font-mono text-slate-900 placeholder-slate-400 focus:border-blue-600 focus:outline-none"
              />
            </div>

            {/* Checkboxes de Descarte QDN/N0 */}
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600 block">
                Checklist de Descarte QDN / N0
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <label className="flex items-center gap-2 cursor-pointer text-slate-700 hover:text-slate-900">
                  <input
                    type="checkbox"
                    checked={checkQdn}
                    onChange={e => setCheckQdn(e.target.checked)}
                    className="accent-[#DA291C] w-3.5 h-3.5 cursor-pointer"
                  />
                  <span>Validado estado VLR/SGSN/Hotline en QDN</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer text-slate-700 hover:text-slate-900">
                  <input
                    type="checkbox"
                    checked={checkAirplane}
                    onChange={e => setCheckAirplane(e.target.checked)}
                    className="accent-[#DA291C] w-3.5 h-3.5 cursor-pointer"
                  />
                  <span>Descarte con Modo Avión realizado</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer text-slate-700 hover:text-slate-900">
                  <input
                    type="checkbox"
                    checked={checkCrossTest}
                    onChange={e => setCheckCrossTest(e.target.checked)}
                    className="accent-[#DA291C] w-3.5 h-3.5 cursor-pointer"
                  />
                  <span>Prueba cruzada en otro equipo realizada</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer text-slate-700 hover:text-slate-900">
                  <input
                    type="checkbox"
                    checked={checkLowSpeed}
                    onChange={e => setCheckLowSpeed(e.target.checked)}
                    className="accent-[#DA291C] w-3.5 h-3.5 cursor-pointer"
                  />
                  <span>Speedtest &lt; 4 Mbps (Claro) o &lt; 3 Mbps (WOM)</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer text-slate-700 hover:text-slate-900 sm:col-span-2">
                  <input
                    type="checkbox"
                    checked={checkSimChange}
                    onChange={e => setCheckSimChange(e.target.checked)}
                    className="accent-[#DA291C] w-3.5 h-3.5 cursor-pointer"
                  />
                  <span>Persistencia de falla tras cambio de SIM en los últimos 30 días</span>
                </label>
              </div>
            </div>
          </div>
        </div>

        {/* Panel Derecho: Salida Lista para Copiar + Alerta Georeferenciador */}
        <div className="lg:col-span-6 space-y-4 flex flex-col">
          <div className="bg-white border border-slate-200/90 rounded-xl shadow-sm p-4 space-y-3 flex-1 flex flex-col">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                  Salida Lista para Escalar
                </span>
                <span className="text-xs font-bold text-slate-900">
                  Ficha SDESK ({supportCatalog.sdesk.category})
                </span>
              </div>

              <CopyButton
                textToCopy={sdeskOutput}
                label="Copiar Ficha SDESK"
                variant="primary"
                size="sm"
              />
            </div>

            <pre className="w-full flex-1 bg-slate-900 border border-slate-800 rounded-xl p-4 text-xs text-slate-100 font-mono whitespace-pre-wrap leading-relaxed overflow-y-auto shadow-inner selection:bg-red-600 selection:text-white min-h-[240px]">
              {sdeskOutput}
            </pre>
          </div>

          {/* Alerta Georeferenciador FPV cuando hay baja velocidad o cambio de SIM reciente */}
          {showGeoreferenciadorAlert && (
            <div className="bg-amber-50 border-2 border-amber-300 rounded-xl p-4 space-y-2.5 shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 text-amber-950 font-bold text-xs uppercase tracking-wider">
                  <MapPin className="w-4 h-4 text-[#DA291C] shrink-0" />
                  <span>Derivar a Georeferenciador FPV (Fallas de Red)</span>
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-200/80 text-amber-950 font-bold">
                  FPV -&gt; QDN
                </span>
              </div>

              <div className="text-xs text-amber-950 font-mono bg-white/80 border border-amber-200 rounded-lg px-3 py-1.5 font-semibold">
                Ruta: {supportCatalog.georeferenciador.route}
              </div>

              <p className="text-[11px] text-amber-900 leading-relaxed">
                <strong>Criterio activado:</strong> {supportCatalog.georeferenciador.activationCriteria}
              </p>

              <ul className="space-y-1 pl-4 list-disc text-[11px] text-amber-900">
                {supportCatalog.georeferenciador.requiredFields.map((req, idx) => (
                  <li key={idx}>{req}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>

      {/* ===================================================================== */}
      {/* BLOQUE 3: GUÍA OPERATIVA: PROTEGE TU EQUIPO (ASURION)                 */}
      {/* ===================================================================== */}
      <section className="bg-white border border-slate-200/90 rounded-xl shadow-sm overflow-hidden">
        <div className="bg-slate-50/80 border-b border-slate-200/80 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#DA291C]" />
            <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              GUÍA OPERATIVA: PROTEGE TU EQUIPO (ASURION)
            </h2>
          </div>
          <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
            Cobertura activa desde firma de contrato
          </span>
        </div>

        <div className="p-4 grid grid-cols-1 lg:grid-cols-3 gap-3.5 items-stretch text-xs">
          {/* Tarjeta 1 — Baja de Seguro Protege tu Equipo (Gestionable en Línea) */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-3.5 shadow-2xs">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-slate-900 font-bold text-xs">
                  <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span>Baja de Seguro Protege tu Equipo (En Línea)</span>
                </div>
              </div>
              <span className="inline-block text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-300">
                GESTIONABLE EN CALL CENTER
              </span>
              <div className="space-y-1.5 text-slate-700 leading-relaxed">
                <p>
                  1. Validar componente activo del seguro en CRM One (<strong className="text-slate-900">Productos Instalados</strong>).
                </p>
                <p>
                  2. Cursar descontratación en CRM One (<span className="font-mono text-[11px] font-semibold text-blue-800">Solicitudes Comerciales -&gt; Servicios Adicionales</span>) / FPV e informar cobro proporcional hasta la fecha de baja.
                </p>
              </div>
            </div>

            <div className="pt-2.5 border-t border-slate-100">
              <CopyButton
                textToCopy={`#BAJASEGURO #PROTEGETUEQUIPO\n- Solicitud: Titular solicita dar de baja el seguro opcional Protege tu Equipo (Asurion).\n- Gestión: Se valida titularidad y componente activo en CRM One. Se cursa descontratación del seguro adicional e informa al cliente pérdida de cobertura y cobro proporcional por los días activos hasta la fecha de baja. Titular conforme.`}
                label="Copiar Nota Baja Seguro"
                copiedLabel="Nota Copiada"
                variant="primary"
                size="sm"
                className="w-full"
              />
            </div>
          </div>

          {/* Tarjeta 2 — Siniestro / Reposición de Equipo (Asurion) */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-3.5 shadow-2xs">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-slate-900 font-bold text-xs">
                  <ShieldCheck className="w-4 h-4 text-blue-700 shrink-0" />
                  <span>Siniestro / Reposición de Equipo (Asurion)</span>
                </div>
              </div>
              <span className="inline-block text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-200">
                VALIDACIÓN EN CRM ONE
              </span>
              <div className="space-y-1.5 text-slate-700 leading-relaxed">
                <p>
                  1. Validar cambio de IMEI por siniestro en CRM One -&gt; <strong className="text-slate-900">&quot;Reporte Cambios IMEI por Siniestro&quot;</strong>.
                </p>
                <p>
                  2. Gestión de siniestro y deducible administrados directamente por Asurion (remitir a su póliza o a <span className="font-mono text-[11px] text-blue-800 font-semibold">clarochile.cl/personas/protege-tu-equipo</span>).
                </p>
              </div>
            </div>

            <div className="pt-2.5 border-t border-slate-100">
              <CopyButton
                textToCopy={`#CONSULTASEGURO #ASURION #IMEI\n- Solicitud: Cliente consulta por cobertura / reposición de equipo Protege tu Equipo (Asurion).\n- Gestión: Se revisa historial en CRM One (Reporte Cambios IMEI por Siniestro) y se orienta al titular sobre tramitación de póliza y deducible directamente con Asurion. Titular conforme.`}
                label="Copiar Nota Consulta Siniestro"
                copiedLabel="Nota Copiada"
                variant="secondary"
                size="sm"
                className="w-full"
              />
            </div>
          </div>

          {/* Tarjeta 3 — Exclusiones y Diferencia con Claro Up */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-3.5 shadow-2xs">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-slate-900 font-bold text-xs">
                  <Building2 className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>Exclusiones y Diferencia con Claro Up</span>
                </div>
              </div>
              <span className="inline-block text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-amber-50 text-amber-900 border border-amber-300">
                RESTRICCIONES Y SUCURSAL
              </span>
              <ul className="space-y-1.5 pl-4 list-disc text-slate-700 leading-relaxed">
                <li>
                  <strong className="text-slate-900">Garantía / DOA:</strong> El seguro no cubre fallas de fábrica ni cambios por servicio técnico de garantía o DOA.
                </li>
                <li>
                  <strong className="text-slate-900">Contrato Claro Up (Sucursal):</strong> La entrega física o renovación anticipada de equipo en arriendo Claro Up (12 cuotas pagadas, equipo 100% funcional y original) sí se deriva a Sucursal Presencial.
                </li>
              </ul>
            </div>

            <div className="pt-2.5 border-t border-slate-100">
              <CopyButton
                textToCopy={`#DERIVACIONSUCURSAL #CLAROUP\n- Solicitud: Cliente solicita entrega física / término anticipado o renovación de equipo en arriendo Claro Up.\n- Gestión: Se informa que la recepción física y renovación del terminal Claro Up (12 cuotas pagadas, equipo 100% funcional, piezas originales y sin intervenciones de software/personalización) se realiza exclusivamente de forma presencial en Sucursal Claro. Titular informado.`}
                label="Copiar Nota Derivación Claro Up"
                copiedLabel="Nota Copiada"
                variant="secondary"
                size="sm"
                className="w-full"
              />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
