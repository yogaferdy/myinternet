export type NodeType = 'OLT' | 'ODC' | 'ODP' | 'CUSTOMER';

export interface BaseNode {
  id: string;
  type: NodeType;
  lat: number;
  lng: number;
  label: string;
  lineColor?: string; // Warna garis koneksi ke parent
  lineDashArray?: string; // Pola garis (e.g., "0" untuk solid, "5,5" untuk dashed)
  bendPoints?: [number, number][]; // Titik tikungan tambahan
}

export interface OLT extends BaseNode {
  type: 'OLT';
  qtySlot: number;
  slots: boolean[]; // true = occupied
}

export interface ODC extends BaseNode {
  type: 'ODC';
  parentId: string; // OLT ID
  parentSlotIndex?: number;
  qtySlot: number;
  slots: boolean[];
}

export interface ODP extends BaseNode {
  type: 'ODP';
  parentId: string; // ODC ID
  parentSlotIndex?: number;
  qtySlot: number;
  slots: boolean[];
}

export interface Customer extends BaseNode {
  type: 'CUSTOMER';
  parentId: string; // ODP ID
  parentSlotIndex?: number;
  customerName: string;
  phoneNumber: string;
  speed: string;
  pppoeId: string;
  pppoePass: string;
}

export interface TopologyColors {
  olt_odc: string;
  odc_odp: string;
  odp_cust: string;
}

export interface AppState {
  olts: OLT[];
  odcs: ODC[];
  odps: ODP[];
  customers: Customer[];
  topologyColors: TopologyColors;
}