import React, { useMemo, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  ClipboardList,
  Code2,
  DatabaseBackup,
  FilePlus2,
  FileSpreadsheet,
  FolderSearch,
  ListPlus,
  MinusCircle,
  Play,
  RefreshCw,
  RotateCcw,
  Route as RouteIcon,
  Save,
  Scale,
  Search,
  Trash2,
  Truck,
  Upload,
} from 'lucide-react';
import {
  ArchiveRecord,
  CleanedOrderRow,
  DemandMatrixData,
  QuickPlanMode,
} from '../types/demand';
import {
  buildOrderPlanKey,
  buildPlannedQtyMap,
  extractAgency,
  routeMatches,
  tokenizeInSequence,
} from '../utils/demandEngine';

interface QuickInputViewProps {
  vehicleNo: string;
  rawParties: string;
  routeFilter: string;
  planMode: QuickPlanMode;
  posCode: string;
  lastUnmatchedTokens: string[];
  onChangeVehicleNo: (val: string) => void;
  onChangeRawParties: (val: string) => void;
  onChangeRouteFilter: (val: string) => void;
  onChangePlanMode: (mode: QuickPlanMode) => void;
  onChangePosCode: (val: string) => void;
  onOpenManualDemand: (prefillDr?: string) => void;
  onOpenManualExcelUpload: () => void;
  cleanedData: CleanedOrderRow[];
  archive: ArchiveRecord[];
  currentMatrix: DemandMatrixData | null;
  hasUnsavedEdits: boolean;
  onGenerateDemand: () => void;
  onSaveEditedDemand: () => void;
  onOpenPreviewModal: () => void;
  onExportSapPunch: () => void;
  onOpenBackupModal: () => void;
  onDeductArchived: () => void;
  onOpenDeleteModal: () => void;
  onOpenDailySummary: () => void;
  onOpenMarkObdModal: () => void;
  onOpenRemainingBalance: () => void;
  onTriggerImportFile: () => void;
  onApplyAllAndSync: () => void;
  onClearQuickInput: () => void;
  onExportWorkbook: () => void;
  onOpenExcelMacroModal: () => void;
  onOpenRoutePlanner?: () => void;
  isDemoData: boolean;
  onRemoveDemoData: () => void;
}

export const QuickInputView: React.FC<QuickInputViewProps> = ({
  vehicleNo,
  rawParties,
  routeFilter,
  planMode,
  posCode,
  lastUnmatchedTokens,
  onChangeVehicleNo,
  onChangeRawParties,
  onChangeRouteFilter,
  onChangePlanMode,
  onChangePosCode,
  onOpenManualDemand,
  onOpenManualExcelUpload,
  cleanedData,
  archive,
  currentMatrix,
  hasUnsavedEdits,
  onGenerateDemand,
  onSaveEditedDemand,
  onOpenPreviewModal,
  onExportSapPunch,
  onOpenBackupModal,
  onDeductArchived,
  onOpenDeleteModal,
  onOpenDailySummary,
  onOpenMarkObdModal,
  onOpenRemainingBalance,
  onTriggerImportFile,
  onApplyAllAndSync,
  onClearQuickInput,
  onExportWorkbook,
  onOpenExcelMacroModal,
  onOpenRoutePlanner,
  isDemoData,
  onRemoveDemoData,
}) => {
  const [partyPickerSearch, setPartyPickerSearch] = useState('');

  const routesAvailable = useMemo(() => {
    const set = new Set<string>();
    cleanedData.forEach((r) => {
      if (r.route.trim()) set.add(r.route.trim());
    });
    return Array.from(set).sort();
  }, [cleanedData]);

  const unplannedAgencies = useMemo(() => {
    const plannedMap = buildPlannedQtyMap(archive);
    const agencySummary = new Map<
      string,
      {
        token: string;
        agNo: string;
        drCode: string;
        posCode: string;
        partyName: string;
        route: string;
        availQty: number;
        soCount: Set<string>;
      }
    >();

    for (const row of cleanedData) {
      if (row.openQuantity <= 0) continue;
      if (!routeMatches(row.route, routeFilter)) continue;

      const dr = row.drCode.trim().toUpperCase();
      const so = row.salesOrder.trim().toUpperCase();
      const mat = row.productCode.trim().toUpperCase();
      const pos = (row.posCode || '').trim().toUpperCase();
      const planKey = buildOrderPlanKey(dr, so, mat, row.agency, pos, row.partyName);
      const already = planKey ? plannedMap.get(planKey) || 0 : 0;
      let avail = 0;
      if (already >= row.openQuantity) {
        if (planKey) plannedMap.set(planKey, already - row.openQuantity);
      } else {
        avail = row.openQuantity - already;
        if (planKey) plannedMap.set(planKey, 0);
      }

      if (avail <= 0) continue;

      const ag = extractAgency(row.agency, row.partyName);
      const token = ag || pos || dr;
      const key = `${token}||${dr}||${pos}`;
      const existing = agencySummary.get(key);
      if (!existing) {
        agencySummary.set(key, {
          token,
          agNo: ag,
          drCode: dr,
          posCode: pos,
          partyName: row.partyName,
          route: row.route,
          availQty: avail,
          soCount: new Set(so ? [so] : []),
        });
      } else {
        existing.availQty += avail;
        if (so) existing.soCount.add(so);
      }
    }

    return Array.from(agencySummary.values());
  }, [cleanedData, archive, routeFilter]);

  const typedTokens = useMemo(() => tokenizeInSequence(rawParties), [rawParties]);
  const typedSet = useMemo(
    () => new Set(typedTokens.map((t) => t.toUpperCase())),
    [typedTokens]
  );

  const metrics = useMemo(() => {
    const totalSapOpen = cleanedData.reduce((s, r) => s + (Number(r.openQuantity) || 0), 0);
    const totalArchivedQty = archive.reduce((s, r) => s + (Number(r.qty) || 0), 0);
    const uniqueDemands = new Set(archive.map((r) => r.demandId)).size;
    const uniqueVehicles = new Set(archive.map((r) => r.vehicleNo)).size;
    const totalUnplannedAvail = unplannedAgencies.reduce((s, a) => s + a.availQty, 0);
    return {
      totalSapOpen,
      totalArchivedQty,
      uniqueDemands,
      uniqueVehicles,
      totalUnplannedAvail,
    };
  }, [cleanedData, archive, unplannedAgencies]);

  const handleAppendToken = (token: string) => {
    const trimmed = rawParties.trim();
    const next = trimmed ? `${trimmed} ${token}` : token;
    onChangeRawParties(next);
  };

  const visibleUnplannedAgencies = useMemo(() => {
    const q = partyPickerSearch.trim().toLowerCase();
    if (!q) return unplannedAgencies;
    return unplannedAgencies.filter(
      (ag) =>
        ag.token.toLowerCase().includes(q) ||
        ag.agNo.toLowerCase().includes(q) ||
        ag.drCode.toLowerCase().includes(q) ||
        ag.posCode.toLowerCase().includes(q) ||
        ag.partyName.toLowerCase().includes(q) ||
        ag.route.toLowerCase().includes(q)
    );
  }, [unplannedAgencies, partyPickerSearch]);

  const remainingToQueue = useMemo(() => {
    const tokens: string[] = [];
    const seen = new Set<string>(typedSet);
    for (const ag of visibleUnplannedAgencies) {
      const upperToken = ag.token.toUpperCase();
      const upperDr = ag.drCode.toUpperCase();
      const upperPos = ag.posCode.toUpperCase();
      if (
        !seen.has(upperToken) &&
        !seen.has(upperDr) &&
        (!upperPos || !seen.has(upperPos))
      ) {
        seen.add(upperToken);
        tokens.push(ag.token);
      }
    }
    return tokens;
  }, [visibleUnplannedAgencies, typedSet]);

  const handleQueueAllUnplanned = () => {
    if (remainingToQueue.length === 0) return;
    const trimmed = rawParties.trim();
    const joined = remainingToQueue.join(' ');
    onChangeRawParties(trimmed ? `${trimmed} ${joined}` : joined);
  };

  const commandActions = [
    {
      num: '2',
      label: 'Save Edited Demand',
      desc: hasUnsavedEdits
        ? 'Unsaved edits ready in Demand View'
        : 'Persist Demand View changes into Archive',
      icon: Save,
      onClick: onSaveEditedDemand,
      highlight: hasUnsavedEdits,
      disabled: !currentMatrix || currentMatrix.isMultiDemand,
    },
    {
      num: '3',
      label: 'Preview Saved Demand',
      desc: 'Search by Colour Code, Gaadi No, ID or ALL',
      icon: FolderSearch,
      onClick: onOpenPreviewModal,
      disabled: archive.length === 0,
    },
    {
      num: '4',
      label: 'SAP Punch List',
      desc: 'Generate row-wise OBD_Punch_Sheet',
      icon: ClipboardList,
      onClick: onExportSapPunch,
      disabled: !currentMatrix,
    },
    {
      num: '5',
      label: 'Backup Archive',
      desc: 'Save snapshot & download .xlsx backup',
      icon: DatabaseBackup,
      onClick: onOpenBackupModal,
    },
    {
      num: '6',
      label: 'Deduct Archived Qty',
      desc: 'Subtract planned qty from Cleaned Data',
      icon: MinusCircle,
      onClick: onDeductArchived,
      disabled: archive.length === 0 || cleanedData.length === 0,
    },
    {
      num: '7',
      label: 'Delete Demand & Sync',
      desc: 'Remove wrong Demand ID & rebuild sheets',
      icon: Trash2,
      onClick: onOpenDeleteModal,
      disabled: archive.length === 0,
    },
    {
      num: '8',
      label: 'Daily Summary & Clear',
      desc: 'Vehicle-wise totals & optional input reset',
      icon: Truck,
      onClick: onOpenDailySummary,
      disabled: archive.length === 0,
    },
    {
      num: '9',
      label: 'Mark SAP OBD / Punched',
      desc: 'Record OBD / Billing No for a Demand ID',
      icon: CheckCircle2,
      onClick: onOpenMarkObdModal,
      disabled: archive.length === 0,
    },
    {
      num: '10',
      label: 'Remaining Balance',
      desc: 'Compare SAP Open Qty vs Planned Qty',
      icon: Scale,
      onClick: onOpenRemainingBalance,
      disabled: cleanedData.length === 0,
    },
    {
      num: '11',
      label: 'Import Pending File',
      desc: 'Load new .xlsx / .xls / .csv order export',
      icon: Upload,
      onClick: onTriggerImportFile,
    },
    {
      num: '12',
      label: 'Apply All & Sync Everything',
      desc: 'Normalize IDs, unique Colour Codes & views',
      icon: RefreshCw,
      onClick: onApplyAllAndSync,
    },
    {
      num: '19',
      label: 'Manual / POS / Open Market Entry',
      desc: 'Add missing agency, POS or open market lines manually',
      icon: FilePlus2,
      onClick: () => onOpenManualDemand(),
    },
    ...(onOpenRoutePlanner
      ? [
          {
            num: '20',
            label: 'Route-Wise Plan & FG Stock',
            desc: 'Separate sheet per route based on Current FG Stock',
            icon: RouteIcon,
            onClick: onOpenRoutePlanner,
          },
        ]
      : []),
    {
      num: '21',
      label: 'Manual Demand Excel (FG500014)',
      desc: 'Upload Route Excel (no DR/Party safe + FG500014 auto-map)',
      icon: FileSpreadsheet,
      onClick: onOpenManualExcelUpload,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Demo Data Notice Banner — lets users remove demo data in 1 click */}
      {isDemoData && (
        <div className="no-print bg-amber-50 border border-amber-200 rounded-lg px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-amber-950">
            <strong>Demo Data Loaded:</strong> Sample SAP pending orders testing ke liye load hain.
            Apni asli file import karein ya demo data hata dein.
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onRemoveDemoData}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-red-800 bg-white border border-red-300 hover:bg-red-50 rounded-md transition-colors whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Remove Demo Data
            </button>
            <button
              type="button"
              onClick={onTriggerImportFile}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              Import Your File
            </button>
          </div>
        </div>
      )}

      {/* Unboxed Quantitative Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 bg-white rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        <div className="p-4">
          <div className="text-xs font-medium text-slate-500">SAP Open Qty (Pending)</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-semibold text-slate-900 font-mono-num">
              {metrics.totalSapOpen.toLocaleString()}
            </span>
            <span className="text-xs text-slate-500 font-mono-num">
              / {cleanedData.length} lines
            </span>
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs font-medium text-slate-500">Unplanned Qty Available</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-semibold text-blue-700 font-mono-num">
              {metrics.totalUnplannedAvail.toLocaleString()}
            </span>
            <span className="text-xs text-slate-500">
              {unplannedAgencies.length} parties ready
            </span>
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs font-medium text-slate-500">Archived Planned Qty</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-semibold text-slate-900 font-mono-num">
              {metrics.totalArchivedQty.toLocaleString()}
            </span>
            <span className="text-xs text-slate-500">
              {metrics.uniqueDemands} demands
            </span>
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs font-medium text-slate-500">Vehicles Dispatched</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-semibold text-slate-900 font-mono-num">
              {metrics.uniqueVehicles}
            </span>
            <span className="text-xs text-slate-500">active gaadis</span>
          </div>
        </div>
      </div>

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Quick Input Sheet Form */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-6 flex flex-col justify-between">
          <div className="space-y-5">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h1 className="text-xl font-semibold text-slate-900 tracking-tight">
                  Quick Input — Typed Sequence Demand
                </h1>
                <p className="text-sm text-slate-500 mt-1">
                  Enter Vehicle No and party sequence (AG No, DR Code, or Sales Order). Already
                  planned orders are automatically excluded to prevent double dispatch.
                </p>
              </div>
              <button
                type="button"
                onClick={onClearQuickInput}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Clear
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label
                  htmlFor="gaadi-number"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  Gaadi Number
                </label>
                <input
                  id="gaadi-number"
                  type="text"
                  value={vehicleNo}
                  onChange={(e) => onChangeVehicleNo(e.target.value.toUpperCase())}
                  placeholder="e.g. HR38X1446 or 1446"
                  className="w-full px-3.5 py-2.5 text-sm font-mono-num uppercase bg-amber-50/40 border border-slate-300 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                />
              </div>

              <div>
                <label
                  htmlFor="route-filter"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  Route (Optional)
                </label>
                <div className="flex gap-2">
                  <input
                    id="route-filter"
                    type="text"
                    value={routeFilter}
                    onChange={(e) => onChangeRouteFilter(e.target.value)}
                    placeholder="All routes (or R-1, 1)"
                    className="w-full px-3.5 py-2.5 text-sm font-mono-num bg-amber-50/40 border border-slate-300 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                  />
                  {routesAvailable.length > 0 && (
                    <select
                      aria-label="Pick route"
                      value={routesAvailable.includes(routeFilter) ? routeFilter : ''}
                      onChange={(e) => onChangeRouteFilter(e.target.value)}
                      className="px-2.5 py-2.5 text-sm border border-slate-300 rounded-md bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600"
                    >
                      <option value="">All</option>
                      {routesAvailable.map((rt) => (
                        <option key={rt} value={rt}>
                          {rt}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>

              <div>
                <label
                  htmlFor="pos-code-input"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  POS Code (POS / Market)
                </label>
                <input
                  id="pos-code-input"
                  type="text"
                  value={posCode}
                  onChange={(e) => onChangePosCode(e.target.value.toUpperCase())}
                  placeholder="Optional e.g. POS-101"
                  className={`w-full px-3.5 py-2.5 text-sm font-mono-num uppercase border rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 ${
                    planMode === 'POS'
                      ? 'bg-sky-50 border-sky-400'
                      : 'bg-amber-50/40 border-slate-300'
                  }`}
                />
              </div>
            </div>

            {/* Demand Plan Channel Mode Selector */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Demand Plan Mode (Standard / POS + DR / Open Market + DR)
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(
                  [
                    { id: 'ALL', label: 'All / Auto', active: 'bg-slate-900 text-white border-slate-900' },
                    { id: 'STANDARD', label: 'Standard', active: 'bg-blue-700 text-white border-blue-700' },
                    { id: 'POS', label: 'POS + DR Code', active: 'bg-sky-700 text-white border-sky-700' },
                    { id: 'OPEN_MARKET', label: 'Open Market + DR', active: 'bg-emerald-700 text-white border-emerald-700' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangePlanMode(opt.id)}
                    className={`px-3 py-2 text-xs font-semibold rounded-md border transition-colors whitespace-nowrap ${
                      planMode === opt.id
                        ? opt.active
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="parties-sequence"
                  className="block text-sm font-medium text-slate-700"
                >
                  Parties (Exact Typed Order)
                </label>
                <span className="text-xs text-slate-500 font-mono-num">
                  {typedTokens.length} {typedTokens.length === 1 ? 'token' : 'tokens'} queued
                </span>
              </div>
              <textarea
                id="parties-sequence"
                rows={3}
                value={rawParties}
                onChange={(e) => onChangeRawParties(e.target.value)}
                placeholder="Type Agency No, DR Code, POS Code, or Sales Order separated by space, comma, or newline (e.g. 81 14 205)"
                className="w-full px-3.5 py-2.5 text-sm font-mono-num bg-amber-50/40 border border-slate-300 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
              />
              <p className="text-xs text-slate-500 mt-1.5">
                Exact matching active: typing <span className="font-mono-num text-slate-700">81</span>{' '}
                matches only Agency 81 (never 815 or 181). Import file ka <strong>Column AA (DR / POS)</strong> bhi auto-match hota hai — <span className="font-mono-num text-slate-700">POS1717</span> yahan ya POS Code box mein daal sakte hain.
              </p>

              {lastUnmatchedTokens.length > 0 && (
                <div className="mt-2.5 p-3 bg-indigo-50 border border-indigo-200 rounded-md flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="text-indigo-950">
                    <strong>Pending Order Not Found:</strong>{' '}
                    <span className="font-mono-num font-semibold">
                      {lastUnmatchedTokens.join(', ')}
                    </span>{' '}
                    — add DR Code, Agency, Order No &amp; Product Code manually.
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {lastUnmatchedTokens.slice(0, 4).map((tok) => (
                      <button
                        key={tok}
                        type="button"
                        onClick={() => onOpenManualDemand(tok)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded"
                      >
                        <FilePlus2 className="w-3 h-3" />
                        Add {tok} Manually
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Interactive Pending Party Picker */}
            <div className="pt-2 border-t border-slate-100">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <span className="text-xs font-medium text-slate-600">
                  Unplanned Pending Parties{routeFilter ? ` (Route ${routeFilter})` : ''} — click to append in loading order
                </span>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {unplannedAgencies.length > 0 && (
                    <div className="relative">
                      <Search className="w-3 h-3 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={partyPickerSearch}
                        onChange={(e) => setPartyPickerSearch(e.target.value)}
                        placeholder="Search AG / DR / POS..."
                        className="pl-6 pr-2 py-1 text-[11px] border border-slate-300 rounded w-36 bg-white focus:outline-none focus:ring-1 focus:ring-blue-600"
                      />
                    </div>
                  )}
                  {remainingToQueue.length > 0 && (
                    <button
                      type="button"
                      onClick={handleQueueAllUnplanned}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded transition-colors whitespace-nowrap"
                    >
                      <ListPlus className="w-3.5 h-3.5" />
                      {partyPickerSearch.trim()
                        ? `Queue Filtered (${remainingToQueue.length})`
                        : `Queue All (${remainingToQueue.length})`}
                    </button>
                  )}
                  <span className="text-xs text-slate-400 font-mono-num">
                    {visibleUnplannedAgencies.length}
                    {partyPickerSearch.trim() ? `/${unplannedAgencies.length}` : ''} available
                  </span>
                </div>
              </div>

              {visibleUnplannedAgencies.length === 0 ? (
                <div className="text-xs text-slate-500 py-3 border border-dashed border-slate-200 rounded-md text-center">
                  {unplannedAgencies.length === 0
                    ? 'No unplanned pending orders left for this route filter. Import a new pending file or clear the route filter.'
                    : `No unplanned party matched "${partyPickerSearch}".`}
                </div>
              ) : (
                <div className="max-h-48 overflow-y-auto border border-slate-200 rounded-md divide-y divide-slate-100">
                  {visibleUnplannedAgencies.map((ag) => {
                    const isQueued =
                      typedSet.has(ag.token.toUpperCase()) ||
                      typedSet.has(ag.drCode.toUpperCase()) ||
                      (ag.posCode ? typedSet.has(ag.posCode.toUpperCase()) : false);
                    return (
                      <button
                        key={`${ag.token}_${ag.drCode}_${ag.posCode}`}
                        type="button"
                        onClick={() => handleAppendToken(ag.token)}
                        className={`w-full px-3 py-2 text-left flex items-center justify-between gap-3 text-xs transition-colors ${
                          isQueued
                            ? 'bg-blue-50/70 text-blue-900'
                            : 'hover:bg-slate-50 text-slate-700'
                        }`}
                      >
                        <div className="min-w-0 flex items-center gap-2.5">
                          <span className="font-mono-num font-semibold text-slate-900 shrink-0 min-w-[3.25rem]">
                            {ag.agNo ? `AG ${ag.agNo}` : ag.posCode || ag.drCode}
                          </span>
                          <span className="text-slate-400 shrink-0">·</span>
                          <span className="font-mono-num text-slate-500 shrink-0">
                            {ag.drCode}
                          </span>
                          {ag.posCode && ag.posCode !== ag.token && ag.posCode !== ag.drCode && (
                            <>
                              <span className="text-slate-400 shrink-0">·</span>
                              <span className="font-mono-num font-semibold text-sky-700 shrink-0">
                                {ag.posCode}
                              </span>
                            </>
                          )}
                          <span className="text-slate-400 shrink-0">·</span>
                          <span className="truncate font-medium text-slate-800">
                            {ag.partyName}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 shrink-0 font-mono-num">
                          <span className="text-slate-500">{ag.route || '—'}</span>
                          {ag.soCount.size >= 2 && (
                            <span className="text-amber-700 font-semibold">
                              {ag.soCount.size} SOs
                            </span>
                          )}
                          <span className="font-semibold text-slate-900 w-14 text-right">
                            Qty {ag.availQty}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Primary Action Footer */}
          <div className="pt-5 mt-5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onGenerateDemand}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-blue-600"
              >
                <Play className="w-4 h-4" />
                1. Generate Demand
              </button>

              <button
                type="button"
                onClick={() => onOpenManualDemand()}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-indigo-800 bg-indigo-50 border border-indigo-300 hover:bg-indigo-100 rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                <FilePlus2 className="w-4 h-4 text-indigo-700" />
                Manual / Missing Order Entry
              </button>

              <button
                type="button"
                onClick={onOpenManualExcelUpload}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-300 hover:bg-teal-100 rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                <FileSpreadsheet className="w-4 h-4 text-teal-700" />
                Upload Manual Excel (FG500014)
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onOpenExcelMacroModal}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-300 hover:bg-teal-100 rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                <Code2 className="w-4 h-4 text-teal-700" />
                Excel + VBA Macro Kit
              </button>
              <button
                type="button"
                onClick={onExportWorkbook}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
                Export .xlsx
              </button>
            </div>
          </div>
        </section>

        {/* Right: 13-Action Command Operations Panel */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-6 flex flex-col">
          <div className="border-b border-slate-100 pb-3 mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Dispatch Operations</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                All dispatch commands synced across every sheet
              </p>
            </div>
            <Archive className="w-4 h-4 text-slate-400" />
          </div>

          <div className="divide-y divide-slate-100 flex-1">
            {commandActions.map((cmd) => {
              const Icon = cmd.icon;
              return (
                <button
                  key={cmd.num}
                  type="button"
                  disabled={cmd.disabled}
                  onClick={cmd.onClick}
                  className={`w-full py-2.5 px-2.5 -mx-2.5 rounded-md flex items-center justify-between gap-3 text-left transition-colors ${
                    cmd.disabled
                      ? 'opacity-45 cursor-not-allowed'
                      : cmd.highlight
                      ? 'bg-blue-50 hover:bg-blue-100/80 text-blue-900'
                      : 'hover:bg-slate-50 text-slate-800'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono-num text-xs font-semibold text-slate-400 w-5 text-right shrink-0">
                      {cmd.num}.
                    </span>
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        cmd.highlight ? 'text-blue-700' : 'text-slate-500'
                      }`}
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-medium leading-tight truncate">
                        {cmd.label}
                      </div>
                      <div className="text-xs text-slate-500 truncate mt-0.5">{cmd.desc}</div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};
