import React, { useState, useMemo } from 'react';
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
  Building2,
  FileWarning
} from 'lucide-react';

const normalizeText = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

const COUNTRY_ALIASES: Record<string, string> = {
  usa: 'Estados Unidos',
  eeuu: 'Estados Unidos',
  'ee.uu': 'Estados Unidos',
  'ee.uu.': 'Estados Unidos',
  'ee uu': 'Estados Unidos',
  'united states': 'Estados Unidos',
  uk: 'Reino Unido',
  inglaterra: 'Reino Unido',
  'gran bretana': 'Reino Unido',
  'united kingdom': 'Reino Unido',
  brazil: 'Brasil',
  holanda: 'Países Bajos',
  chequia: 'República Checa',
  'rep dominicana': 'República Dominicana',
  'rep. dominicana': 'República Dominicana',
  'rep checa': 'República Checa',
  'rep. checa': 'República Checa'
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

export const SupportToolsView: React.FC = () => {
  // --- Bloque 1: Buscador Roaming & LDI ---
  const [countryQuery, setCountryQuery] = useState('');
  const [selectedOverrideCountry, setSelectedOverrideCountry] = useState<string | null>(null);
  const [showAllCountries, setShowAllCountries] = useState(false);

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
        return {
          searchedLabel: exactAlias.name,
          matchedCountry: exactAlias,
          suggestions: [] as IndexedCountry[],
          isRoaming: true,
          isLocalRate: exactAlias.isLocalRate,
          isLdi: exactAlias.isLdiIncluded
        };
      }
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

  return (
    <div className="space-y-4 w-full">
      {/* Top Bar [Alt+6] */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200/90 border-t-[3px] border-t-blue-700 px-3.5 py-2.5 rounded-xl shadow-sm">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-700">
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
      {/* BLOQUE 1: BUSCADOR INSTANTÁNEO ROAMING (51) Y LDI CARRIER 171 (17)    */}
      {/* ===================================================================== */}
      <section className="bg-white border border-slate-200/90 rounded-xl shadow-sm overflow-hidden">
        <div className="bg-slate-50/80 border-b border-slate-200/80 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-blue-700" />
            <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              1. Buscador Instantáneo de Cobertura Roaming ({supportCatalog.roaming.totalCountries} países) y LDI Carrier {supportCatalog.ldi.carrier} ({supportCatalog.ldi.totalCountries} países)
            </h2>
          </div>

          <button
            type="button"
            onClick={() => setShowAllCountries(prev => !prev)}
            className="flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 transition cursor-pointer"
          >
            <span>{showAllCountries ? 'Ocultar listado completo' : 'Ver 51 países por continente'}</span>
            {showAllCountries ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>

        <div className="p-4 space-y-3.5">
          {/* Input de búsqueda */}
          <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
              <input
                type="text"
                value={countryQuery}
                onChange={e => {
                  setCountryQuery(e.target.value);
                  setSelectedOverrideCountry(null);
                }}
                placeholder="Buscar país destino (ej. Argentina, USA, EEUU, UK, Inglaterra, España, Japón...)"
                className="w-full bg-white border border-slate-300 rounded-lg pl-9 pr-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 focus:outline-none transition-all"
              />
            </div>

            {/* Accesos rápidos frecuentes */}
            <div className="flex flex-wrap items-center gap-1.5">
              {['Argentina', 'Brasil', 'Estados Unidos', 'España', 'Perú'].map(quick => (
                <button
                  key={quick}
                  type="button"
                  onClick={() => {
                    setCountryQuery(quick);
                    setSelectedOverrideCountry(quick);
                  }}
                  className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-800 border border-slate-200 transition cursor-pointer"
                >
                  {quick}
                </button>
              ))}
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

          {/* Tarjeta de Resultado Inmediato */}
          {searchResult ? (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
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

                {/* Badges principales */}
                <div className="flex flex-wrap items-center gap-2">
                  {searchResult.isRoaming ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      INCLUIDO EN ROAMING (2/3/5 GB según plan)
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-900 border border-amber-300">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      NO INCLUIDO - Requiere compra de bolsa Roaming
                    </span>
                  )}

                  {searchResult.isLdi ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-blue-100 text-blue-800 border border-blue-300">
                      <PhoneCall className="w-3.5 h-3.5" />
                      INCLUIDO EN MINUTOS LDI 171
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-slate-200 text-slate-700 border border-slate-300">
                      <XCircle className="w-3.5 h-3.5" />
                      NO INCLUIDO EN LDI 171
                    </span>
                  )}
                </div>
              </div>

              {/* Banner destacado si es Argentina o Brasil */}
              {searchResult.isLocalRate && (
                <div className="bg-blue-900 text-white px-4 py-3 rounded-lg border border-blue-700 flex items-start gap-2.5 shadow-xs">
                  <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                  <div className="text-xs leading-relaxed">
                    <strong className="font-bold uppercase tracking-wide text-amber-300">
                      ACUERDO TARIFA LOCAL:
                    </strong>{' '}
                    No descuenta bolsa Roaming; usa datos, minutos y SMS del plan nacional.
                  </div>
                </div>
              )}

              {/* Regla de marcación LDI Carrier 171 */}
              <div className="bg-white border border-slate-200 rounded-lg px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="text-slate-700">
                  <span className="font-bold text-slate-900">Marcación LDI Carrier 171: </span>
                  <span className="font-mono text-blue-800 font-semibold">
                    171 + 0 + Código País + Código Ciudad + Teléfono
                  </span>
                </div>
                <span className="text-[11px] text-slate-500">
                  Minutos renovables mensualmente, no acumulables.
                </span>
              </div>
            </div>
          ) : (
            <div className="bg-slate-50/70 border border-dashed border-slate-300 rounded-lg px-4 py-3 text-xs text-slate-500 flex flex-wrap items-center justify-between gap-2">
              <span>
                Escribe un país en el buscador para validar cobertura Roaming (51 países), Tarifa Local (ARG/BRA) y LDI Carrier 171 (17 países).
              </span>
              <span className="font-mono text-[11px] text-slate-600 font-semibold">
                Marcación: 171 + 0 + País + Ciudad + Teléfono
              </span>
            </div>
          )}

          {/* Acordeón Desplegable: Listado Completo por Continente */}
          {showAllCountries && (
            <div className="border border-slate-200 rounded-xl bg-slate-50/70 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
                  Listado Oficial Roaming ({supportCatalog.roaming.totalCountries} países)
                </span>
                <div className="flex items-center gap-3 text-[11px]">
                  <span className="inline-flex items-center gap-1 text-blue-800 font-semibold">
                    <span className="w-2 h-2 rounded-full bg-blue-600" />
                    LDI 171 ({supportCatalog.ldi.totalCountries} países)
                  </span>
                  <span className="inline-flex items-center gap-1 text-emerald-800 font-semibold">
                    <span className="w-2 h-2 rounded-full bg-emerald-600" />
                    Tarifa Local (ARG/BRA)
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {Object.entries(supportCatalog.roaming.continents).map(([continent, countries]) => (
                  <div key={continent} className="bg-white border border-slate-200 rounded-lg p-3 space-y-2">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                      <span className="text-xs font-bold text-slate-900">{continent}</span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-bold">
                        {countries.length}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {countries.map(c => {
                        const isLocal = supportCatalog.roaming.localRateCountries.includes(c);
                        const isLdi = supportCatalog.ldi.countries.includes(c);
                        return (
                          <button
                            key={c}
                            type="button"
                            onClick={() => {
                              setCountryQuery(c);
                              setSelectedOverrideCountry(c);
                            }}
                            className={`px-2 py-0.5 rounded text-[11px] font-medium border transition cursor-pointer ${
                              isLocal
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-300 font-bold'
                                : isLdi
                                ? 'bg-blue-50 text-blue-800 border-blue-200'
                                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                            }`}
                            title={
                              isLocal
                                ? 'Roaming Tarifa Local + LDI 171'
                                : isLdi
                                ? 'Roaming + LDI 171'
                                : 'Solo Roaming'
                            }
                          >
                            {c}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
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
                2. Asistente Escalamiento SDESK (HLR / ONE)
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
      {/* BLOQUE 3: TARJETA OPERATIVA: PROTEGE TU EQUIPO (ASURION)              */}
      {/* ===================================================================== */}
      <section className="bg-white border border-slate-200/90 rounded-xl shadow-sm overflow-hidden">
        <div className="bg-slate-900 text-white px-4 py-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <h2 className="text-xs font-bold uppercase tracking-wider">
              3. Guía Operativa: Protege tu Equipo ({supportCatalog.protegeTuEquipo.administrator})
            </h2>
          </div>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-white/10 text-slate-200 border border-white/15">
            {supportCatalog.protegeTuEquipo.coverageStart}
          </span>
        </div>

        <div className="p-4 grid grid-cols-1 md:grid-cols-3 gap-3.5 text-xs">
          {/* Canal de Baja */}
          <div className="bg-red-50/70 border border-red-200 rounded-xl p-3.5 space-y-1.5">
            <div className="flex items-center gap-1.5 text-[#DA291C] font-bold uppercase text-[11px] tracking-wider">
              <Building2 className="w-4 h-4 shrink-0" />
              <span>Canal de Baja Obligatorio</span>
            </div>
            <p className="text-slate-800 leading-relaxed font-medium">
              {supportCatalog.protegeTuEquipo.cancellationChannel}
            </p>
          </div>

          {/* Validación Siniestro */}
          <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-3.5 space-y-1.5">
            <div className="flex items-center gap-1.5 text-blue-800 font-bold uppercase text-[11px] tracking-wider">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>Validación de Siniestro (IMEI)</span>
            </div>
            <p className="text-slate-800 leading-relaxed">
              {supportCatalog.protegeTuEquipo.imeiValidation}
            </p>
            <p className="text-[11px] text-slate-600 pt-1 border-t border-blue-200/70">
              {supportCatalog.protegeTuEquipo.deductibleNote}
            </p>
          </div>

          {/* Exclusiones */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-1.5">
            <div className="flex items-center gap-1.5 text-slate-800 font-bold uppercase text-[11px] tracking-wider">
              <FileWarning className="w-4 h-4 text-amber-600 shrink-0" />
              <span>Exclusiones y Claro Up</span>
            </div>
            <ul className="space-y-1.5 pl-4 list-disc text-slate-700 leading-relaxed">
              {supportCatalog.protegeTuEquipo.exclusions.map((excl, idx) => (
                <li key={idx}>{excl}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
};
