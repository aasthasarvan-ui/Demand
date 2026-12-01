export type SheetTabId =
  | 'quick_input'
  | 'route_planner'
  | 'demand_view'
  | 'row_wise'
  | 'all_merged'
  | 'all_individual'
  | 'sap_punch'
  | 'product_tally'
  | 'demand_archive'
  | 'daily_summary'
  | 'remaining_balance'
  | 'cleaned_data';

export type DispatchChannel = 'STANDARD' | 'POS' | 'OPEN_MARKET';
export type QuickPlanMode = 'ALL' | DispatchChannel;

export type FgDeductionMode = 'UNPUNCHED' | 'ALL_ARCHIVE' | 'NONE';

export interface FgStockItem {
  id: string;
  materialCode: string;
  productDescription: string;
  stockQty: number;
  batchOrLocation?: string;
  updatedAt: string;
}

export type RouteStockStatus = 'FULL_STOCK' | 'PARTIAL_STOCK' | 'NO_STOCK' | 'NO_FG_MASTER';

export interface RoutePlanLine {
  sr: number;
  rowId: string;
  route: string;
  prioritySeq: number;
  salesOrder: string;
  drCode: string;
  agNo: string;
  partyName: string;
  materialCode: string;
  productDescription: string;
  sapOpenQty: number;
  alreadyArchivedQty: number;
  netPendingQty: number;
  fgTotalStock: number | null;
  fgAvailableBeforeLine: number | null;
  allocatedQty: number;
  shortageQty: number;
  fgRemainingAfterLine: number | null;
  unitWeightKg: number;
  allocatedMt: number;
  stockStatus: RouteStockStatus;
  included: boolean;
  channel?: DispatchChannel;
  posCode?: string;
}

export interface RouteMaterialSummary {
  materialCode: string;
  productDescription: string;
  unitWeightKg: number;
  routeDemandQty: number;
  fgTotalStock: number | null;
  fgCommittedOther: number;
  fgAvailableStart: number | null;
  allocatedQty: number;
  shortageQty: number;
  fgEndingBalance: number | null;
}

export interface RouteOverviewSummary {
  route: string;
  orderLineCount: number;
  partyCount: number;
  totalPendingQty: number;
  allocatedQty: number;
  shortageQty: number;
  allocatedMt: number;
  coveragePct: number;
}

export interface RouteTruckTrip {
  tripNo: number;
  parties: Array<{
    agNo: string;
    drCode: string;
    partyName: string;
    qty: number;
    mt: number;
    lineIds: string[];
  }>;
  totalQty: number;
  totalMt: number;
  utilizationPct: number;
}

export interface ManualDemandItemInput {
  productCode: string;
  productDescription: string;
  qty: number;
}

export interface ManualDemandEntryPayload {
  vehicleNo: string;
  route: string;
  channel: DispatchChannel;
  posCode: string;
  drCode: string;
  agNo: string;
  salesOrder: string;
  partyName: string;
  items: ManualDemandItemInput[];
}

export interface CleanedOrderRow {
  id: string;
  salesOrder: string;
  drCode: string;
  partyName: string;
  route: string;
  agency: string;
  productCode: string;
  productDescription: string;
  openQuantity: number;
  channel?: DispatchChannel;
  posCode?: string;
  altDrCode?: string;
}

export type DemandStatus = 'Planned' | 'SAP Punch Ready' | 'SAP Punched' | 'DEDUCTED';

export interface ArchiveRecord {
  id: string;
  demandId: string;
  dateTime: string; // ISO string
  vehicleNo: string;
  route: string;
  agNo: string;
  drCode: string;
  salesOrder: string;
  partyName: string;
  materialCode: string;
  productDescription: string;
  qty: number;
  status: DemandStatus | string;
  sapObdNo: string;
  colorCode: string;
  deducted?: boolean;
  channel?: DispatchChannel;
  posCode?: string;
  isManual?: boolean;
}

export interface DemandLogisticsMeta {
  driverName: string;
  driverMobile: string;
  transporterName: string;
  lrChallanNo: string;
  truckCapacityMt: number; // 0 = no limit selected
  remarks?: string;
}

export interface MatrixWeightSummary {
  totalBags: number;
  totalKg: number;
  totalMt: number;
  capacityMt: number;
  isOverloaded: boolean;
  overloadMt: number;
  utilizationPct: number;
  detectedProductCount: number;
  fallbackProductCount: number;
}

export interface ProductTallyVehicleSplit {
  vehicleNo: string;
  qty: number;
}

export interface ProductTallyRow {
  sr: number;
  materialCode: string;
  productDescription: string;
  unitWeightKg: number;
  weightDetected: boolean;
  totalQty: number;
  totalMt: number;
  vehicleCount: number;
  vehicleBreakdown: ProductTallyVehicleSplit[];
}

export interface ProductColumn {
  key: string; // UPPER(matCode)||UPPER(matDesc)
  materialCode: string;
  productDescription: string;
}

export interface DemandMatrixRow {
  orderKey: string;
  seqIdx: number;
  demandId?: string;
  vehicleNo: string;
  route: string;
  agNo: string;
  drCode: string;
  salesOrder: string;
  partyName: string;
  colorCode?: string;
  quantities: Record<string, number>; // prodKey -> qty
  multiSoCount: number;
  multiSoList: string[];
  channel?: DispatchChannel;
  posCode?: string;
  isManual?: boolean;
}

export interface DemandMatrixData {
  demandId: string;
  colorCode: string;
  vehicleNo: string;
  route: string;
  dateTime: string;
  isMultiDemand: boolean;
  planChannel?: DispatchChannel;
  posCode?: string;
  products: ProductColumn[];
  rows: DemandMatrixRow[];
}

export interface OverQtyInfo {
  demandQty: number;
  openAvail: number;
}

export interface SapPunchLine {
  sr: number;
  vehicleNo: string;
  route: string;
  agNo: string;
  drCode: string;
  salesOrder: string;
  materialCode: string;
  productDescription: string;
  dispatchQty: number;
  channel?: DispatchChannel;
  posCode?: string;
}

export interface RowWiseDemandLine {
  sr: number;
  demandId: string;
  colorCode: string;
  dateTime: string;
  vehicleNo: string;
  route: string;
  agNo: string;
  drCode: string;
  salesOrder: string;
  partyName: string;
  materialCode: string;
  productDescription: string;
  qty: number;
  status: string;
  sapObdNo: string;
  channel?: DispatchChannel;
  posCode?: string;
  isManual?: boolean;
}

export interface VehicleSummaryRow {
  sr: number;
  vehicleNo: string;
  colorCodes: string[];
  demandsCount: number;
  routes: string[];
  totalQty: number;
  totalMt: number;
  status: string;
  sapObdNo: string;
}

export interface RemainingBalanceRow {
  sr: number;
  route: string;
  drCode: string;
  salesOrder: string;
  partyName: string;
  materialCode: string;
  productDescription: string;
  sapOpenQty: number;
  archivedPlannedQty: number;
  remainingBalance: number;
  alert: 'OVER PLANNED!' | 'FULLY PLANNED' | 'BALANCE AVAILABLE';
}

export interface DemandSummaryItem {
  demandId: string;
  vehicleNo: string;
  route: string;
  dateTime: string;
  colorCode: string;
  totalQty: number;
  rowCount: number;
  status: string;
  sapObdNo: string;
  planChannel?: DispatchChannel;
  posCode?: string;
}

export interface ArchiveBackupSnapshot {
  id: string;
  name: string;
  createdAt: string;
  recordCount: number;
  demandCount: number;
  records: ArchiveRecord[];
}

export interface CloudWorkspaceInfo {
  workspaceId: string;
  name: string;
  joinCode: string;
  ownerId: string;
  memberCount: number;
  lastSyncedBy: string;
  updatedAtIso: string;
}

export interface ToastNotice {
  id: string;
  type: 'success' | 'info' | 'warning' | 'error';
  title: string;
  message: string;
}

export interface ManualExcelProductCol {
  colIndex: number;
  colLetter: string;
  materialCode: string;
  productDescription: string;
  rawHeader: string;
  mappedToCustomFeedFg500014: boolean;
  totalQty: number;
}

export interface ManualExcelParsedRow {
  id: string;
  rowNumber: number;
  sr: string;
  vehicleNo: string;
  route: string;
  agNo: string;
  drCode: string;
  salesOrder: string;
  partyName: string;
  posCode: string;
  remark: string;
  /** Keyed by canonical ProductColumn key `${materialCode.toUpperCase()}||${productDescription.toUpperCase()}` */
  quantities: Record<string, number>;
  rowTotal: number;
  fileTotalColVal: number | null;
  included: boolean;
  autoMatchedFromPending?: boolean;
}

export interface ManualExcelSheetParseResult {
  sheetName: string;
  format: 'matrix' | 'row_wise';
  detectedVehicleNo: string;
  detectedRoute: string;
  hasDrCodeCol: boolean;
  hasPartyNameCol: boolean;
  hasTotalCol: boolean;
  totalColLetter: string;
  customFeedColLetters: string[];
  productColumns: ManualExcelProductCol[];
  rows: ManualExcelParsedRow[];
  warnings: string[];
}

export interface ManualExcelWorkbookParseResult {
  fileName: string;
  sheetNames: string[];
  sheets: Record<string, ManualExcelSheetParseResult>;
  defaultSheetName: string;
}

