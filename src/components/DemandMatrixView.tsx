import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Check,
  CheckCircle2,
  ClipboardList,
  Copy,
  Download,
  FileSpreadsheet,
  GitFork,
  List,
  MessageSquareText,
  Pencil,
  Plus,
  Printer,
  Save,
  Scale,
  Trash2,
  Truck,
  Undo2,
  X,
} from 'lucide-react';
import {
  ArchiveRecord,
  CleanedOrderRow,
  DemandLogisticsMeta,
  DemandMatrixData,
  OverQtyInfo,
} from '../types/demand';
import { copyTextToClipboard, uniqueNonEmpty } from '../utils/clipboard';
import { getDemandColorTheme } from '../utils/colorEngine';
import {
  buildLoadingSlipText,
  buildOrderPlanKey,
  buildPlannedQtyMap,
  computeMatrixWeightSummary,
  computeOverOpenQtyMap,
  extractAgency,
  formatDispatchChannelLabel,
  formatDisplayDate,
} from '../utils/demandEngine';
import { CopyableValue, QuickCopyButton } from './CopyableValue';

const TRUCK_CAPACITY_PRESETS = [0, 9, 12, 16, 20, 25, 30];

interface DemandMatrixTableProps {
  matrix: DemandMatrixData;
  cleanedData: CleanedOrderRow[];
  archive?: ArchiveRecord[];
  logisticsMeta?: DemandLogisticsMeta;
  defaultBagWeightKg?: number;
  editable?: boolean;
  onQuantityChange?: (rowIndex: number, prodKey: string, newQty: number) => void;
  onMoveRow?: (rowIndex: number, direction: -1 | 1) => void;
  onDeleteRow?: (rowIndex: number) => void;
  onDeleteColumn?: (prodKey: string) => void;
  selectedRows?: Set<number>;
  onToggleRowSelect?: (rowIndex: number) => void;
  compact?: boolean;
}

export const DemandMatrixTable: React.FC<DemandMatrixTableProps> = ({
  matrix,
  cleanedData,
  archive = [],
  logisticsMeta,
  defaultBagWeightKg = 50,
  editable = false,
  onQuantityChange,
  onMoveRow,
  onDeleteRow,
  onDeleteColumn,
  selectedRows,
  onToggleRowSelect,
  compact = false,
}) => {
  const theme = useMemo(() => getDemandColorTheme(matrix.colorCode), [matrix.colorCode]);

  const overQtyMap: Map<string, OverQtyInfo> = useMemo(
    () => computeOverOpenQtyMap(matrix, cleanedData, archive),
    [matrix, cleanedData, archive]
  );

  const weightSummary = useMemo(
    () =>
      computeMatrixWeightSummary(
        matrix,
        defaultBagWeightKg,
        logisticsMeta?.truckCapacityMt || 0
      ),
    [matrix, defaultBagWeightKg, logisticsMeta?.truckCapacityMt]
  );

  const hasGatePassInfo = Boolean(
    logisticsMeta &&
      (logisticsMeta.driverName.trim() ||
        logisticsMeta.driverMobile.trim() ||
        logisticsMeta.transporterName.trim() ||
        logisticsMeta.lrChallanNo.trim())
  );

  const { rowTotals, colTotals, grandTotal, multiSoCount } = useMemo(() => {
    const rTotals: number[] = [];
    const cTotals: number[] = matrix.products.map(() => 0);
    let gTotal = 0;
    let mSo = 0;

    matrix.rows.forEach((row) => {
      if (row.multiSoCount >= 2) mSo += 1;
      let rSum = 0;
      matrix.products.forEach((prod, pIdx) => {
        const val = Number(row.quantities[prod.key]) || 0;
        rSum += val;
        cTotals[pIdx] += val;
      });
      rTotals.push(rSum);
      gTotal += rSum;
    });

    return { rowTotals: rTotals, colTotals: cTotals, grandTotal: gTotal, multiSoCount: mSo };
  }, [matrix]);

  const uniqueMatrixSalesOrders = useMemo(
    () => uniqueNonEmpty(matrix.rows.map((r) => r.salesOrder)),
    [matrix.rows]
  );

  return (
    <div className="print-bw bg-white border border-slate-200 rounded-lg overflow-hidden">
      {/* Matrix Header Metadata Band (Exact VBA Rows 1-2) */}
      <div
        className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-xs"
        style={{ backgroundColor: theme.rowFill, color: theme.rowFont }}
      >
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-medium">
          <span className="inline-flex items-center gap-1">
            Vehicle No:{' '}
            <CopyableValue
              value={matrix.vehicleNo}
              label="Vehicle No"
              className="font-mono-num font-bold"
            />
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Route: <strong className="font-mono-num font-bold">{matrix.route || 'ALL'}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Date:{' '}
            <strong className="font-mono-num font-bold">
              {formatDisplayDate(matrix.dateTime)}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Est. Weight:{' '}
            <strong
              className={`font-mono-num font-bold ${
                weightSummary.isOverloaded ? 'text-red-700 underline' : ''
              }`}
            >
              {weightSummary.totalMt.toFixed(2)} MT
              {weightSummary.capacityMt > 0 ? ` / ${weightSummary.capacityMt} MT` : ''}
            </strong>
          </span>
          {(matrix.planChannel || matrix.posCode) && (
            <>
              <span aria-hidden="true">·</span>
              <span>
                Plan:{' '}
                <strong className="font-mono-num font-bold">
                  {formatDispatchChannelLabel(matrix.planChannel, matrix.posCode)}
                </strong>
              </span>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-medium">
          <span className="inline-flex items-center gap-1.5">
            <span
              className="inline-block w-3 h-3 rounded-xs border border-black/25 shrink-0 no-print"
              style={{ backgroundColor: theme.headerFill }}
            />
            Colour Code: <strong className="font-mono-num font-bold">{matrix.colorCode}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1">
            Demand ID:{' '}
            <CopyableValue
              value={matrix.demandId}
              label="Demand ID"
              nowrap
              className="font-mono-num font-bold"
            />
          </span>
        </div>
      </div>

      {/* Printable Driver / Transporter / Gate Pass Strip */}
      {hasGatePassInfo && logisticsMeta && (
        <div className="px-4 py-2 bg-slate-50/90 border-b border-slate-200 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-slate-800">
          {logisticsMeta.driverName.trim() && (
            <span>
              Driver: <strong className="font-semibold">{logisticsMeta.driverName.trim()}</strong>
            </span>
          )}
          {logisticsMeta.driverMobile.trim() && (
            <span className="inline-flex items-center gap-1">
              Mobile:{' '}
              <CopyableValue
                value={logisticsMeta.driverMobile.trim()}
                label="Driver Mobile"
                className="font-mono-num font-semibold"
              />
            </span>
          )}
          {logisticsMeta.transporterName.trim() && (
            <span>
              Transporter:{' '}
              <strong className="font-semibold">{logisticsMeta.transporterName.trim()}</strong>
            </span>
          )}
          {logisticsMeta.lrChallanNo.trim() && (
            <span className="inline-flex items-center gap-1">
              LR / Gate Pass:{' '}
              <CopyableValue
                value={logisticsMeta.lrChallanNo.trim()}
                label="LR / Gate Pass"
                className="font-mono-num font-semibold"
              />
            </span>
          )}
        </div>
      )}

      {/* Alert Summary Line (only shown when alerts exist) */}
      {(multiSoCount > 0 || overQtyMap.size > 0 || weightSummary.isOverloaded) && (
        <div className="px-4 py-2 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center gap-4 text-xs">
          {weightSummary.isOverloaded && (
            <span className="inline-flex items-center gap-1.5 text-red-800 font-semibold">
              <AlertTriangle className="w-3.5 h-3.5 text-red-600 shrink-0" />
              TRUCK OVERLOAD: {weightSummary.totalMt.toFixed(2)} MT exceeds {weightSummary.capacityMt}{' '}
              MT limit by +{weightSummary.overloadMt.toFixed(2)} MT ({weightSummary.utilizationPct}%)
            </span>
          )}
          {multiSoCount > 0 && (
            <span className="inline-flex items-center gap-1.5 text-amber-800 font-medium">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              {multiSoCount} row(s) with 2+ Sales Orders — verify SO before SAP punch
            </span>
          )}
          {overQtyMap.size > 0 && (
            <span className="inline-flex items-center gap-1.5 text-red-800 font-medium">
              <AlertTriangle className="w-3.5 h-3.5 text-red-600 shrink-0" />
              {overQtyMap.size} cell(s) exceed Cleaned Data Open Quantity
            </span>
          )}
        </div>
      )}

      {/* High-Density Pivot Table */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-xs">
          <thead>
            {/* Row 3: Material Codes */}
            <tr style={{ backgroundColor: theme.rowFill, color: theme.rowFont }}>
              <th
                colSpan={7}
                className="px-2.5 py-1.5 text-right font-semibold border-b border-r border-slate-300/80 whitespace-nowrap"
              >
                Material Code →
              </th>
              {matrix.products.map((prod) => (
                <th
                  key={`mc_${prod.key}`}
                  className="px-2 py-1.5 text-center font-mono-num font-semibold border-b border-r border-slate-300/80 whitespace-nowrap"
                >
                  <div className="inline-flex items-center justify-center gap-1">
                    <CopyableValue
                      value={prod.materialCode}
                      label="Material Code"
                      className="font-mono-num font-semibold"
                    />
                    {editable && onDeleteColumn && (
                      <button
                        type="button"
                        onClick={() => onDeleteColumn(prod.key)}
                        title={`Delete column ${prod.materialCode} (${prod.productDescription})`}
                        aria-label={`Delete column ${prod.materialCode}`}
                        className="no-print p-0.5 rounded hover:bg-red-200/90 text-red-800 transition-colors"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </th>
              ))}
              <th className="px-2.5 py-1.5 border-b border-r border-slate-300/80" />
              <th className="px-2.5 py-1.5 border-b border-slate-300/80" />
            </tr>

            {/* Row 4: Column Titles & Product Descriptions */}
            <tr style={{ backgroundColor: theme.headerFill, color: '#ffffff' }}>
              <th className="px-2 py-2.5 text-center font-semibold border-b border-r border-white/20 min-w-[54px]">
                SR
              </th>
              <th className="px-2.5 py-2.5 text-left font-semibold border-b border-r border-white/20 min-w-[118px] whitespace-nowrap">
                Vehicle No
              </th>
              <th className="px-2 py-2.5 text-center font-semibold border-b border-r border-white/20 min-w-[68px] whitespace-nowrap">
                Route
              </th>
              <th className="px-2 py-2.5 text-center font-semibold border-b border-r border-white/20 min-w-[72px] whitespace-nowrap">
                AG No
              </th>
              <th className="px-2.5 py-2.5 text-left font-semibold border-b border-r border-white/20 min-w-[110px] whitespace-nowrap">
                DR Code
              </th>
              <th className="px-2.5 py-2.5 text-left font-semibold border-b border-r border-white/20 min-w-[132px] whitespace-nowrap">
                <div className="inline-flex items-center gap-1.5">
                  <span>Sales Order</span>
                  {uniqueMatrixSalesOrders.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        void copyTextToClipboard(
                          uniqueMatrixSalesOrders.join('\n'),
                          `All Sales Orders (${uniqueMatrixSalesOrders.length})`
                        )
                      }
                      title={`Copy all ${uniqueMatrixSalesOrders.length} Sales Orders in this table (1 per line for SAP)`}
                      className="no-print p-0.5 rounded bg-white/15 hover:bg-white/30 text-white transition-colors"
                    >
                      <Copy className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </th>
              <th className="px-2.5 py-2.5 text-left font-semibold border-b border-r border-white/20 min-w-[225px]">
                Farmer / Party Name
              </th>
              {matrix.products.map((prod) => (
                <th
                  key={`pd_${prod.key}`}
                  className="px-2.5 py-2 text-center font-semibold border-b border-r border-white/20 min-w-[112px] leading-snug whitespace-normal"
                >
                  {prod.productDescription}
                </th>
              ))}
              <th className="px-2.5 py-2.5 text-right font-semibold border-b border-r border-white/20 min-w-[76px] whitespace-nowrap">
                TOTAL
              </th>
              <th className="px-2.5 py-2.5 text-left font-semibold border-b border-white/20 min-w-[195px] whitespace-nowrap">
                SO Alert / Remark
              </th>
            </tr>
          </thead>

          <tbody>
            {matrix.rows.map((row, rIdx) => {
              const isMultiSo = row.multiSoCount >= 2;
              const rowTheme =
                matrix.isMultiDemand && row.colorCode
                  ? getDemandColorTheme(row.colorCode)
                  : theme;
              const rowBg = isMultiSo ? 'rgb(255, 242, 204)' : rowTheme.rowFill;
              const rowColor = isMultiSo ? 'rgb(120, 53, 15)' : rowTheme.rowFont;

              return (
                <tr
                  key={`${row.orderKey}_${rIdx}`}
                  style={{ backgroundColor: rowBg, color: rowColor }}
                  className="border-b border-slate-300/70"
                >
                  <td
                    className={`px-2 ${
                      compact ? 'py-1.5' : 'py-2'
                    } text-center font-mono-num border-r border-slate-300/70 whitespace-nowrap`}
                  >
                    <div className="inline-flex items-center gap-1">
                      {editable && onToggleRowSelect && matrix.rows.length > 1 && (
                        <input
                          type="checkbox"
                          checked={selectedRows?.has(rIdx) ?? false}
                          onChange={() => onToggleRowSelect(rIdx)}
                          aria-label={`Select row ${rIdx + 1} (${row.partyName}) for truck split`}
                          title="Select row to split onto a new truck"
                          className="no-print w-3.5 h-3.5 rounded border-slate-400 text-blue-700 focus:ring-blue-600 cursor-pointer"
                        />
                      )}
                      <span>{rIdx + 1}</span>
                      {editable && onMoveRow && (
                        <span className="no-print inline-flex items-center gap-0.5 ml-0.5">
                          <button
                            type="button"
                            disabled={rIdx === 0}
                            onClick={() => onMoveRow(rIdx, -1)}
                            title="Move row up in loading sequence"
                            className="p-0.5 rounded hover:bg-black/10 disabled:opacity-25"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            disabled={rIdx === matrix.rows.length - 1}
                            onClick={() => onMoveRow(rIdx, 1)}
                            title="Move row down in loading sequence"
                            className="p-0.5 rounded hover:bg-black/10 disabled:opacity-25"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                          {onDeleteRow && (
                            <button
                              type="button"
                              onClick={() => onDeleteRow(rIdx)}
                              title={`Delete row (${row.partyName})`}
                              aria-label={`Delete row ${rIdx + 1}`}
                              className="p-0.5 rounded hover:bg-red-200/80 text-red-800"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-2.5 py-1.5 font-mono-num font-medium border-r border-slate-300/70 whitespace-nowrap">
                    <CopyableValue value={row.vehicleNo} label="Vehicle No" />
                  </td>
                  <td className="px-2 py-1.5 text-center font-mono-num border-r border-slate-300/70 whitespace-nowrap">
                    {row.route || '—'}
                  </td>
                  <td className="px-2 py-1.5 text-center font-mono-num font-semibold border-r border-slate-300/70 whitespace-nowrap">
                    <CopyableValue value={row.agNo} label="AG No" />
                  </td>
                  <td className="px-2.5 py-1.5 font-mono-num border-r border-slate-300/70 whitespace-nowrap">
                    <CopyableValue value={row.drCode} label="DR Code" />
                  </td>
                  <td className="px-2.5 py-1.5 font-mono-num border-r border-slate-300/70 whitespace-nowrap">
                    <CopyableValue
                      value={row.salesOrder}
                      label="Sales Order"
                      iconAlwaysVisible
                      className="font-mono-num font-semibold"
                      title={
                        isMultiSo
                          ? `Click to copy SO ${row.salesOrder} (Party has ${row.multiSoCount} SOs: ${row.multiSoList.join(', ')})`
                          : `Click to copy Sales Order: ${row.salesOrder}`
                      }
                    />
                  </td>
                  <td className="px-2.5 py-1.5 font-medium border-r border-slate-300/70">
                    <CopyableValue value={row.partyName} label="Party Name" />
                  </td>

                  {matrix.products.map((prod) => {
                    const qty = Number(row.quantities[prod.key]) || 0;
                    const overInfo = overQtyMap.get(`${rIdx}::${prod.key}`);

                    return (
                      <td
                        key={`${rIdx}_${prod.key}`}
                        className="p-0 border-r border-slate-300/70 text-right align-middle"
                        style={
                          overInfo
                            ? {
                                backgroundColor: 'rgb(255, 199, 206)',
                                color: 'rgb(156, 0, 6)',
                              }
                            : undefined
                        }
                        title={
                          overInfo
                            ? `OVER OPEN QTY! Demand: ${overInfo.demandQty} | Cleaned Data Open Qty: ${overInfo.openAvail}`
                            : undefined
                        }
                      >
                        {editable && onQuantityChange ? (
                          <input
                            type="number"
                            min={0}
                            step={1}
                            aria-label={`Qty for ${row.partyName} ${prod.productDescription}`}
                            value={qty === 0 ? '' : qty}
                            placeholder="0"
                            onChange={(e) => {
                              const parsed = e.target.value === '' ? 0 : Math.max(0, Number(e.target.value));
                              onQuantityChange(rIdx, prod.key, Number.isNaN(parsed) ? 0 : parsed);
                            }}
                            className={`w-full h-full px-2 py-1.5 text-right font-mono-num bg-transparent focus:bg-white focus:text-slate-900 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-blue-600 ${
                              overInfo ? 'font-bold text-red-900' : ''
                            }`}
                          />
                        ) : (
                          <div
                            className={`px-2 py-1.5 font-mono-num ${
                              overInfo ? 'font-bold' : ''
                            }`}
                          >
                            {qty > 0 ? qty : ''}
                          </div>
                        )}
                      </td>
                    );
                  })}

                  <td className="px-2.5 py-1.5 text-right font-mono-num font-bold border-r border-slate-300/70">
                    {rowTotals[rIdx]}
                  </td>
                  <td className="px-2.5 py-1.5 font-semibold whitespace-normal leading-snug">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {row.isManual && (
                        <span className="inline-flex items-center px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide rounded bg-indigo-100 text-indigo-800 border border-indigo-200">
                          Manual
                        </span>
                      )}
                      {(row.channel && row.channel !== 'STANDARD') || row.posCode ? (
                        <span
                          className={`inline-flex items-center px-1.5 py-0.5 text-[10px] font-bold rounded border ${
                            row.channel === 'OPEN_MARKET'
                              ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                              : row.channel === 'POS'
                              ? 'bg-sky-100 text-sky-900 border-sky-300'
                              : 'bg-slate-100 text-slate-800 border-slate-300'
                          }`}
                        >
                          {formatDispatchChannelLabel(row.channel, row.posCode)}
                        </span>
                      ) : null}
                      {isMultiSo && (
                        <span
                          title={`Sales Orders: ${row.multiSoList.join(', ')}`}
                          className="text-amber-900"
                        >
                          {row.multiSoCount} SALES ORDERS (Check SO!)
                        </span>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}

            {/* Bottom TOTAL Row */}
            <tr
              style={{ backgroundColor: theme.rowFill, color: theme.rowFont }}
              className="font-bold border-t-2 border-slate-400"
            >
              <td
                colSpan={7}
                className="px-3 py-2 text-right uppercase tracking-wide border-r border-slate-300/80"
              >
                TOTAL
              </td>
              {matrix.products.map((prod, pIdx) => (
                <td
                  key={`tot_${prod.key}`}
                  className="px-2 py-2 text-right font-mono-num border-r border-slate-300/80"
                >
                  {colTotals[pIdx]}
                </td>
              ))}
              <td className="px-2.5 py-2 text-right font-mono-num border-r border-slate-300/80">
                {grandTotal}
              </td>
              <td className="px-2.5 py-2" />
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
};

interface DemandViewPageProps {
  matrix: DemandMatrixData | null;
  cleanedData: CleanedOrderRow[];
  archive: ArchiveRecord[];
  logisticsMeta?: DemandLogisticsMeta;
  defaultBagWeightKg: number;
  onUpdateLogisticsMeta: (demandId: string, patch: Partial<DemandLogisticsMeta>) => void;
  onChangeDefaultBagWeightKg: (kg: number) => void;
  hasUnsavedEdits: boolean;
  autoSaveEnabled: boolean;
  canUndo: boolean;
  onToggleAutoSave: () => void;
  onUndo: () => void;
  onQuantityChange: (rowIndex: number, prodKey: string, newQty: number) => void;
  onMoveRow: (rowIndex: number, direction: -1 | 1) => void;
  onDeleteRow: (rowIndex: number) => void;
  onDeleteColumn: (prodKey: string) => void;
  onRenameVehicleNo: (newVehicleNo: string) => void;
  onAppendParties: (rawParties: string) => boolean;
  onOpenManualModal: () => void;
  onOpenManualExcelModal?: () => void;
  onSplitRowsToTruck: (rowIndices: number[], newVehicleNo: string) => boolean;
  onSaveEditedDemand: () => void;
  onExportSapPunch: () => void;
  onOpenRowWise: () => void;
  onOpenMarkObdModal: () => void;
  onGoToQuickInput: () => void;
  onExportCurrentSheet: () => void;
  onExportWorkbook: () => void;
}

export const DemandViewPage: React.FC<DemandViewPageProps> = ({
  matrix,
  cleanedData,
  archive,
  logisticsMeta,
  defaultBagWeightKg,
  onUpdateLogisticsMeta,
  onChangeDefaultBagWeightKg,
  hasUnsavedEdits,
  autoSaveEnabled,
  canUndo,
  onToggleAutoSave,
  onUndo,
  onQuantityChange,
  onMoveRow,
  onDeleteRow,
  onDeleteColumn,
  onRenameVehicleNo,
  onAppendParties,
  onOpenManualModal,
  onOpenManualExcelModal,
  onSplitRowsToTruck,
  onSaveEditedDemand,
  onExportSapPunch,
  onOpenRowWise,
  onOpenMarkObdModal,
  onGoToQuickInput,
  onExportCurrentSheet,
  onExportWorkbook,
}) => {
  const [showAddPartyBar, setShowAddPartyBar] = useState(false);
  const [showGatePassBar, setShowGatePassBar] = useState(false);
  const [addPartyInput, setAddPartyInput] = useState('');
  const [editingVehicle, setEditingVehicle] = useState(false);
  const [vehicleDraft, setVehicleDraft] = useState('');
  const [copiedSlip, setCopiedSlip] = useState(false);
  const [selectedRows, setSelectedRows] = useState<Set<number>>(new Set());
  const [splitVehicleDraft, setSplitVehicleDraft] = useState('');
  const printAreaRef = useRef<HTMLDivElement | null>(null);

  const weightSummary = useMemo(
    () =>
      computeMatrixWeightSummary(
        matrix,
        defaultBagWeightKg,
        logisticsMeta?.truckCapacityMt || 0
      ),
    [matrix, defaultBagWeightKg, logisticsMeta?.truckCapacityMt]
  );

  const computeAndApplyA4PrintScale = () => {
    const wrapper = printAreaRef.current;
    if (!wrapper) return;
    const table = wrapper.querySelector('table');
    const contentWidth = Math.max(
      wrapper.scrollWidth,
      table ? table.scrollWidth : 0
    );
    const contentHeight = wrapper.scrollHeight;
    // A4 Landscape (297x210mm) minus 6mm margins = 285x198mm (~1077x748 CSS px at 96dpi)
    const targetW = 1045;
    const targetH = 710;
    const scaleX = targetW / Math.max(contentWidth, 1);
    const scaleY = targetH / Math.max(contentHeight, 1);
    const fitScale = Math.max(0.32, Math.min(1, scaleX, scaleY));
    wrapper.style.setProperty('--print-fit-scale', fitScale.toFixed(3));
  };

  const resetA4PrintScale = () => {
    const wrapper = printAreaRef.current;
    if (wrapper) {
      wrapper.style.removeProperty('--print-fit-scale');
    }
  };

  useEffect(() => {
    const onBeforePrint = () => computeAndApplyA4PrintScale();
    const onAfterPrint = () => resetA4PrintScale();
    window.addEventListener('beforeprint', onBeforePrint);
    window.addEventListener('afterprint', onAfterPrint);
    return () => {
      window.removeEventListener('beforeprint', onBeforePrint);
      window.removeEventListener('afterprint', onAfterPrint);
    };
  }, []);

  const handlePrintA4SinglePage = () => {
    computeAndApplyA4PrintScale();
    window.print();
    setTimeout(resetA4PrintScale, 600);
  };

  useEffect(() => {
    setSelectedRows(new Set());
    setSplitVehicleDraft('');
  }, [matrix?.demandId, matrix?.rows.length]);

  const handleToggleRowSelect = (rowIndex: number) => {
    setSelectedRows((prev) => {
      const next = new Set(prev);
      if (next.has(rowIndex)) next.delete(rowIndex);
      else next.add(rowIndex);
      return next;
    });
  };

  const quickUnplannedParties = useMemo(() => {
    if (!showAddPartyBar) return [];
    const plannedMap = buildPlannedQtyMap(archive);
    const map = new Map<
      string,
      { token: string; agNo: string; drCode: string; partyName: string; availQty: number }
    >();
    for (const row of cleanedData) {
      if (row.openQuantity <= 0) continue;
      const dr = row.drCode.trim().toUpperCase();
      const so = row.salesOrder.trim().toUpperCase();
      const mat = row.productCode.trim().toUpperCase();
      const planKey = buildOrderPlanKey(dr, so, mat, row.agency, row.posCode || '', row.partyName);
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
      const token = ag || dr;
      const key = `${token}||${dr}`;
      const prev = map.get(key);
      if (prev) prev.availQty += avail;
      else map.set(key, { token, agNo: ag, drCode: dr, partyName: row.partyName, availQty: avail });
    }
    return Array.from(map.values());
  }, [showAddPartyBar, cleanedData, archive]);

  const uniqueSalesOrders = useMemo(
    () => (matrix ? uniqueNonEmpty(matrix.rows.map((r) => r.salesOrder)) : []),
    [matrix]
  );

  const buildMatrixTsv = () => {
    if (!matrix) return '';
    const matCodeRow = ['', '', '', '', '', '', 'Material Code', ...matrix.products.map((p) => p.materialCode), '', ''].join('\t');
    const headerRow = [
      'SR',
      'Vehicle No',
      'Route',
      'AG No',
      'DR Code',
      'Sales Order',
      'Farmer / Party Name',
      ...matrix.products.map((p) => p.productDescription),
      'TOTAL',
      'SO Alert / Remark',
    ].join('\t');
    const bodyRows = matrix.rows.map((row, rIdx) => {
      const vals = matrix.products.map((p) => Number(row.quantities[p.key]) || 0);
      const total = vals.reduce((s, n) => s + n, 0);
      const remarks: string[] = [];
      if (row.multiSoCount >= 2) remarks.push(`${row.multiSoCount} SALES ORDERS`);
      if (row.isManual) remarks.push('MANUAL');
      if ((row.channel && row.channel !== 'STANDARD') || row.posCode) {
        remarks.push(formatDispatchChannelLabel(row.channel, row.posCode));
      }
      return [
        rIdx + 1,
        row.vehicleNo,
        row.route,
        row.agNo,
        row.drCode,
        row.salesOrder,
        row.partyName,
        ...vals.map((v) => (v > 0 ? v : '')),
        total,
        remarks.join(' | '),
      ].join('\t');
    });
    return [matCodeRow, headerRow, ...bodyRows].join('\n');
  };

  const handleCopySlip = async () => {
    if (!matrix) return;
    const ok = await copyTextToClipboard(
      buildLoadingSlipText(matrix, logisticsMeta, defaultBagWeightKg),
      'WhatsApp Loading Slip'
    );
    if (ok) {
      setCopiedSlip(true);
      setTimeout(() => setCopiedSlip(false), 1800);
    }
  };

  if (!matrix) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-12 text-center">
        <h2 className="text-lg font-semibold text-slate-900">No Active Demand Loaded</h2>
        <p className="text-sm text-slate-500 mt-1.5 max-w-md mx-auto">
          Generate a new vehicle demand in Quick Input or load a previously saved demand from the
          Archive to edit quantities and create an SAP punch list.
        </p>
        <button
          type="button"
          onClick={onGoToQuickInput}
          className="mt-5 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors whitespace-nowrap"
        >
          Go to Quick Input
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="no-print bg-white border border-slate-200 rounded-lg px-4 py-3 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-base font-semibold text-slate-900">
              Demand View{matrix.isMultiDemand ? ' (Multi-Demand Preview)' : ' (Editable Matrix)'}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              {matrix.isMultiDemand
                ? 'Read-only multi-demand preview. Load a single demand from Preview Saved Demand to edit.'
                : hasUnsavedEdits
                ? autoSaveEnabled
                  ? 'Syncing changes… (if total qty is 0, enter qty or use 7. Delete Demand & Sync).'
                  : 'Unsaved changes — click 2. Save Edited Demand to update Archive and sync all sheets.'
                : autoSaveEnabled
                ? 'Auto-Save & Sync ON — qty edits, row moves, and row/column deletes automatically update Archive & all sheets.'
                : 'Manual Save mode — edit quantities, reorder/delete rows or columns, then click 2. Save Edited Demand.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {!matrix.isMultiDemand && (
              <>
                <button
                  type="button"
                  onClick={onToggleAutoSave}
                  title="Automatically save Demand View edits into Archive and sync all sheets"
                  className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                    autoSaveEnabled
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                      : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Auto-Save: {autoSaveEnabled ? 'ON' : 'OFF'}
                </button>
                {canUndo && (
                  <button
                    type="button"
                    onClick={onUndo}
                    title="Undo last edit, row delete, or column delete"
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0"
                  >
                    <Undo2 className="w-3.5 h-3.5" />
                    Undo
                  </button>
                )}
                <button
                  type="button"
                  onClick={onSaveEditedDemand}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    hasUnsavedEdits
                      ? 'bg-blue-700 text-white hover:bg-blue-800'
                      : 'bg-slate-900 text-white hover:bg-slate-800'
                  }`}
                >
                  <Save className="w-3.5 h-3.5" />
                  2. Save Edited Demand
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onOpenRowWise}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-teal-800 bg-teal-50 border border-teal-300 hover:bg-teal-100 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <List className="w-3.5 h-3.5" />
              Row-Wise
            </button>
            <button
              type="button"
              onClick={onExportSapPunch}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <ClipboardList className="w-3.5 h-3.5" />
              4. SAP Punch List
            </button>
            {!matrix.isMultiDemand && (
              <button
                type="button"
                onClick={onOpenMarkObdModal}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                9. Mark OBD
              </button>
            )}
            <QuickCopyButton
              getText={() => uniqueSalesOrders.join('\n')}
              label={`Copy SOs (${uniqueSalesOrders.length})`}
              copiedLabel={`Copied ${uniqueSalesOrders.length} SOs`}
              toastLabel={`Sales Orders (${uniqueSalesOrders.length})`}
              title="Copy all unique Sales Orders in this demand (1 per line — ready to paste into SAP VL10B)"
              disabled={uniqueSalesOrders.length === 0}
              tone="amber"
            />
            <QuickCopyButton
              getText={buildMatrixTsv}
              label="Copy Matrix"
              copiedLabel="Matrix Copied"
              toastLabel="Demand Matrix (Excel TSV)"
              title="Copy full demand matrix table as tab-separated text for Excel paste"
            />
            <button
              type="button"
              onClick={handleCopySlip}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              {copiedSlip ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <MessageSquareText className="w-3.5 h-3.5 text-emerald-700" />
              )}
              {copiedSlip ? 'Slip Copied' : 'WhatsApp Slip'}
            </button>
            <button
              type="button"
              onClick={handlePrintA4SinglePage}
              title="Auto-fit this single demand onto 1 A4 Landscape B&W page"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <Printer className="w-3.5 h-3.5" />
              Print A4 (1 Page)
            </button>
            <button
              type="button"
              onClick={onExportCurrentSheet}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5 text-blue-700" />
              Sheet .xlsx
            </button>
            <button
              type="button"
              onClick={onExportWorkbook}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
              Full Workbook .xlsx
            </button>
          </div>
        </div>

        {/* Truck Weight (MT) & Capacity Monitor Strip */}
        <div
          className={`pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs ${
            weightSummary.isOverloaded ? 'bg-red-50/70 -mx-4 px-4 py-2.5 border-y border-red-200' : ''
          }`}
        >
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900">
              <Scale
                className={`w-3.5 h-3.5 ${
                  weightSummary.isOverloaded ? 'text-red-600' : 'text-blue-700'
                }`}
              />
              Load Weight:
              <span
                className={`font-mono-num ${
                  weightSummary.isOverloaded ? 'text-red-700 font-bold' : 'text-slate-900'
                }`}
              >
                {weightSummary.totalBags.toLocaleString()} units · {weightSummary.totalMt.toFixed(2)} MT
              </span>
            </span>
            {weightSummary.capacityMt > 0 && (
              <span
                className={`font-mono-num font-medium ${
                  weightSummary.isOverloaded
                    ? 'text-red-700 font-bold'
                    : weightSummary.utilizationPct >= 90
                    ? 'text-amber-700'
                    : 'text-emerald-700'
                }`}
              >
                {weightSummary.isOverloaded
                  ? `OVERLOAD +${weightSummary.overloadMt.toFixed(2)} MT (${weightSummary.utilizationPct}%)`
                  : `${weightSummary.utilizationPct}% of ${weightSummary.capacityMt} MT capacity`}
              </span>
            )}
            {weightSummary.fallbackProductCount > 0 && (
              <span className="text-[11px] text-slate-500">
                (Default {defaultBagWeightKg} kg/unit for items without pack size in name)
              </span>
            )}
          </div>

          {!matrix.isMultiDemand && (
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-1.5 text-slate-600">
                <span>Truck Cap:</span>
                <select
                  aria-label="Truck capacity in Metric Tons"
                  value={logisticsMeta?.truckCapacityMt || 0}
                  onChange={(e) =>
                    onUpdateLogisticsMeta(matrix.demandId, {
                      truckCapacityMt: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                  className="px-2 py-1 text-xs font-mono-num bg-white border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  {TRUCK_CAPACITY_PRESETS.map((mt) => (
                    <option key={mt} value={mt}>
                      {mt === 0 ? 'No Limit' : `${mt} MT`}
                    </option>
                  ))}
                </select>
              </label>

              <label className="inline-flex items-center gap-1.5 text-slate-600">
                <span>Default Pack:</span>
                <select
                  aria-label="Default unit weight in kg"
                  value={defaultBagWeightKg}
                  onChange={(e) => onChangeDefaultBagWeightKg(Number(e.target.value) || 50)}
                  className="px-2 py-1 text-xs font-mono-num bg-white border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  {[10, 20, 25, 40, 45, 50, 100].map((kg) => (
                    <option key={kg} value={kg}>
                      {kg} kg
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}
        </div>

        {/* Secondary Dispatch Tools: + Add Party, Driver/Gate Pass Details & Change Gaadi No */}
        {!matrix.isMultiDemand && (
          <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowAddPartyBar((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                  showAddPartyBar
                    ? 'bg-blue-50 text-blue-800 border-blue-300'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                <Plus className="w-3.5 h-3.5" />
                Add Party / Agency to Truck
              </button>

              <button
                type="button"
                onClick={onOpenManualModal}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-indigo-800 bg-indigo-50 border border-indigo-300 hover:bg-indigo-100 rounded-md transition-colors whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Manual / POS / Open Market
              </button>

              {onOpenManualExcelModal && (
                <button
                  type="button"
                  onClick={onOpenManualExcelModal}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-300 hover:bg-teal-100 rounded-md transition-colors whitespace-nowrap"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  + Manual Excel
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowGatePassBar((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                  showGatePassBar ||
                  Boolean(
                    logisticsMeta?.driverName ||
                      logisticsMeta?.transporterName ||
                      logisticsMeta?.lrChallanNo
                  )
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                <Truck className="w-3.5 h-3.5" />
                Driver / Gate Pass Details
              </button>

              {!editingVehicle ? (
                <button
                  type="button"
                  onClick={() => {
                    setVehicleDraft(matrix.vehicleNo);
                    setEditingVehicle(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap"
                >
                  <Pencil className="w-3.5 h-3.5 text-slate-500" />
                  Change Gaadi No ({matrix.vehicleNo})
                </button>
              ) : (
                <form
                  className="inline-flex items-center gap-1.5"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const trimmed = vehicleDraft.trim().toUpperCase();
                    if (trimmed && trimmed !== matrix.vehicleNo) {
                      onRenameVehicleNo(trimmed);
                    }
                    setEditingVehicle(false);
                  }}
                >
                  <input
                    type="text"
                    autoFocus
                    value={vehicleDraft}
                    onChange={(e) => setVehicleDraft(e.target.value.toUpperCase())}
                    placeholder="New Gaadi No"
                    className="px-2.5 py-1 text-xs font-mono-num uppercase border border-blue-400 rounded-md w-36 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                  <button
                    type="submit"
                    className="px-2.5 py-1 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md"
                  >
                    Update
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingVehicle(false)}
                    className="px-2 py-1 text-xs text-slate-600 hover:text-slate-900"
                  >
                    Cancel
                  </button>
                </form>
              )}
            </div>

            <div className="text-xs text-slate-500 font-mono-num">
              {matrix.rows.length} rows · {matrix.products.length} materials
              {matrix.rows.length > 1 && selectedRows.size === 0
                ? ' · tick checkboxes to split rows onto another truck'
                : ''}
            </div>
          </div>
        )}

        {/* Expandable Driver / Transporter / Gate Pass Details Bar */}
        {!matrix.isMultiDemand && showGatePassBar && (
          <div className="pt-2.5 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Driver Name
              </label>
              <input
                type="text"
                maxLength={80}
                value={logisticsMeta?.driverName || ''}
                onChange={(e) =>
                  onUpdateLogisticsMeta(matrix.demandId, { driverName: e.target.value })
                }
                placeholder="e.g. Rajesh Kumar"
                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Driver Mobile
              </label>
              <input
                type="tel"
                maxLength={20}
                value={logisticsMeta?.driverMobile || ''}
                onChange={(e) =>
                  onUpdateLogisticsMeta(matrix.demandId, { driverMobile: e.target.value })
                }
                placeholder="e.g. 98120-XXXXX"
                className="w-full px-2.5 py-1.5 text-xs font-mono-num border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Transporter Name
              </label>
              <input
                type="text"
                maxLength={80}
                value={logisticsMeta?.transporterName || ''}
                onChange={(e) =>
                  onUpdateLogisticsMeta(matrix.demandId, { transporterName: e.target.value })
                }
                placeholder="e.g. Haryana Freight Lines"
                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                LR / Challan / Gate Pass No
              </label>
              <input
                type="text"
                maxLength={50}
                value={logisticsMeta?.lrChallanNo || ''}
                onChange={(e) =>
                  onUpdateLogisticsMeta(matrix.demandId, { lrChallanNo: e.target.value })
                }
                placeholder="e.g. GP-2026-0412"
                className="w-full px-2.5 py-1.5 text-xs font-mono-num border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>
        )}

        {/* Inline Split Selected Rows to New Truck Bar */}
        {!matrix.isMultiDemand && selectedRows.size > 0 && (
          <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-indigo-50/60 -mx-4 px-4 py-2.5">
            <div className="flex items-center gap-2 text-xs font-medium text-indigo-950">
              <GitFork className="w-4 h-4 text-indigo-700 shrink-0" />
              <span>
                <strong className="font-mono-num">{selectedRows.size}</strong> row
                {selectedRows.size === 1 ? '' : 's'} selected to move from{' '}
                <strong className="font-mono-num">{matrix.vehicleNo}</strong> onto a new truck:
              </span>
            </div>
            <form
              className="flex flex-wrap items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                const cleanVeh = splitVehicleDraft.trim().toUpperCase();
                if (!cleanVeh) return;
                const indices = Array.from(selectedRows).sort((a, b) => a - b);
                const ok = onSplitRowsToTruck(indices, cleanVeh);
                if (ok) {
                  setSelectedRows(new Set());
                  setSplitVehicleDraft('');
                }
              }}
            >
              <input
                type="text"
                value={splitVehicleDraft}
                onChange={(e) => setSplitVehicleDraft(e.target.value.toUpperCase())}
                placeholder="New Gaadi No (e.g. HR38X2211)"
                className="px-2.5 py-1.5 text-xs font-mono-num uppercase bg-white border border-indigo-300 rounded-md w-52 focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
              <button
                type="submit"
                disabled={!splitVehicleDraft.trim()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-md disabled:opacity-45 whitespace-nowrap"
              >
                <GitFork className="w-3.5 h-3.5" />
                Split to New Truck
              </button>
              <button
                type="button"
                onClick={() => setSelectedRows(new Set())}
                className="px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
              >
                Clear
              </button>
            </form>
          </div>
        )}

        {/* Expandable + Add Party Bar */}
        {!matrix.isMultiDemand && showAddPartyBar && (
          <div className="pt-2.5 border-t border-slate-100 space-y-2.5">
            <form
              className="flex flex-wrap items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (!addPartyInput.trim()) return;
                const ok = onAppendParties(addPartyInput);
                if (ok) {
                  setAddPartyInput('');
                }
              }}
            >
              <input
                type="text"
                value={addPartyInput}
                onChange={(e) => setAddPartyInput(e.target.value)}
                placeholder="Type AG No, DR Code, or Sales Order to append (e.g. 815 205)"
                className="flex-1 min-w-[240px] px-3 py-1.5 text-xs font-mono-num border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Append to Demand
              </button>
            </form>

            {quickUnplannedParties.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className="text-slate-500 font-medium mr-1">Quick Add Unplanned:</span>
                {quickUnplannedParties.slice(0, 12).map((p) => (
                  <button
                    key={`${p.token}_${p.drCode}`}
                    type="button"
                    onClick={() => onAppendParties(p.token)}
                    className="px-2 py-1 font-mono-num text-[11px] bg-slate-50 hover:bg-blue-50 text-slate-700 hover:text-blue-800 border border-slate-200 rounded transition-colors"
                    title={`Append ${p.partyName} (Remaining Qty: ${p.availQty})`}
                  >
                    + {p.agNo ? `AG ${p.agNo}` : p.drCode} ({p.availQty})
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <div ref={printAreaRef} className="print-a4-single-page">
        <DemandMatrixTable
          matrix={matrix}
          cleanedData={cleanedData}
          archive={archive}
          logisticsMeta={logisticsMeta}
          defaultBagWeightKg={defaultBagWeightKg}
          editable={!matrix.isMultiDemand}
          onQuantityChange={onQuantityChange}
          onMoveRow={onMoveRow}
          onDeleteRow={onDeleteRow}
          onDeleteColumn={onDeleteColumn}
          selectedRows={selectedRows}
          onToggleRowSelect={handleToggleRowSelect}
        />
      </div>
    </div>
  );
};
