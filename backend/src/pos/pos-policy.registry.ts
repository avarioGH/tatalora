export type PolicyScope = 'ORGANIZATION' | 'OUTLET' | 'TERMINAL';
export type PolicyDataType = 'boolean' | 'number' | 'enum';
export type PolicyPresetName = 'SIMPLE' | 'STANDARD' | 'ENTERPRISE';

export interface PosPolicyDefinition {
  key: string;
  label: string;
  description: string;
  category: 'SESSION' | 'WORKFORCE' | 'HANDOVER' | 'CHECKOUT';
  dataType: PolicyDataType;
  defaultValue: boolean | number | string;
  allowedScopes: PolicyScope[];
  min?: number;
  max?: number;
  enumValues?: string[];
  locked?: boolean;
}

export const POS_POLICY_REGISTRY: Record<string, PosPolicyDefinition> = {
  allow_negative_stock: {
    key: 'allow_negative_stock',
    label: 'Allow Negative Stock',
    description: 'Permit POS checkout when warehouse stock is below requested quantity.',
    category: 'CHECKOUT',
    dataType: 'boolean',
    defaultValue: false,
    allowedScopes: ['ORGANIZATION', 'OUTLET'],
  },
  require_open_shift: {
    key: 'require_open_shift',
    label: 'Require Open Shift',
    description: 'Require an active OPEN PosShift before processing POS checkout.',
    category: 'SESSION',
    dataType: 'boolean',
    defaultValue: true,
    allowedScopes: ['ORGANIZATION', 'OUTLET'],
  },
  require_active_attendance: {
    key: 'require_active_attendance',
    label: 'Require Active Attendance',
    description: 'Require cashier to be clocked in before opening a POS session.',
    category: 'WORKFORCE',
    dataType: 'boolean',
    defaultValue: false,
    allowedScopes: ['ORGANIZATION', 'OUTLET', 'TERMINAL'],
  },
  require_active_pic: {
    key: 'require_active_pic',
    label: 'Require Active PIC',
    description: 'Require an active PIC assignment on the outlet before opening a session.',
    category: 'WORKFORCE',
    dataType: 'boolean',
    defaultValue: false,
    allowedScopes: ['ORGANIZATION', 'OUTLET'],
  },
  allow_zero_opening_cash: {
    key: 'allow_zero_opening_cash',
    label: 'Allow Zero Opening Cash',
    description: 'Permit opening a POS session with Rp 0 starting cash.',
    category: 'SESSION',
    dataType: 'boolean',
    defaultValue: true,
    allowedScopes: ['ORGANIZATION', 'OUTLET', 'TERMINAL'],
  },
  reservation_expiry_minutes: {
    key: 'reservation_expiry_minutes',
    label: 'Handover Reservation Expiry (Minutes)',
    description: 'Duration before an approved cashier handover terminal reservation expires.',
    category: 'HANDOVER',
    dataType: 'number',
    defaultValue: 30,
    min: 5,
    max: 480,
    allowedScopes: ['ORGANIZATION', 'OUTLET'],
  },
  receipt_paper_size: {
    key: 'receipt_paper_size',
    label: 'Receipt Paper Size',
    description: 'Thermal printer paper width.',
    category: 'CHECKOUT',
    dataType: 'enum',
    defaultValue: '80mm',
    enumValues: ['58mm', '80mm'],
    allowedScopes: ['ORGANIZATION', 'OUTLET', 'TERMINAL'],
  },
  business_profile: {
    key: 'business_profile',
    label: 'Business Profile',
    description: 'RETAIL (PPN) or FNB (PBJT 10%).',
    category: 'CHECKOUT',
    dataType: 'enum',
    defaultValue: 'RETAIL',
    enumValues: ['RETAIL', 'FNB'],
    allowedScopes: ['ORGANIZATION', 'OUTLET'],
  },
  tax_enabled: {
    key: 'tax_enabled',
    label: 'Enable Tax (PPN / PBJT)',
    description: 'Show and calculate tax on POS cashier & checkout.',
    category: 'CHECKOUT',
    dataType: 'boolean',
    defaultValue: false,
    allowedScopes: ['ORGANIZATION', 'OUTLET'],
  },
  tax_rate_percent: {
    key: 'tax_rate_percent',
    label: 'Tax Rate (%)',
    description: '10% PBJT for F&B or 11% PPN for Retail.',
    category: 'CHECKOUT',
    dataType: 'number',
    defaultValue: 11,
    min: 0,
    max: 100,
    allowedScopes: ['ORGANIZATION', 'OUTLET'],
  },
  service_fee_enabled: {
    key: 'service_fee_enabled',
    label: 'Enable Service Fee',
    description: 'Optional service charge percentage on total order.',
    category: 'CHECKOUT',
    dataType: 'boolean',
    defaultValue: false,
    allowedScopes: ['ORGANIZATION', 'OUTLET'],
  },
  service_fee_percent: {
    key: 'service_fee_percent',
    label: 'Service Fee (%)',
    description: 'Percentage of order subtotal charged as service fee.',
    category: 'CHECKOUT',
    dataType: 'number',
    defaultValue: 0,
    min: 0,
    max: 100,
    allowedScopes: ['ORGANIZATION', 'OUTLET'],
  },
};

export const POS_POLICY_PRESETS: Record<
  PolicyPresetName,
  Record<string, boolean | number | string>
> = {
  SIMPLE: {
    require_open_shift: true,
    require_active_attendance: false,
    require_active_pic: false,
    allow_zero_opening_cash: true,
    reservation_expiry_minutes: 30,
  },
  STANDARD: {
    require_open_shift: true,
    require_active_attendance: true,
    require_active_pic: false,
    allow_zero_opening_cash: true,
    reservation_expiry_minutes: 30,
  },
  ENTERPRISE: {
    require_open_shift: true,
    require_active_attendance: true,
    require_active_pic: true,
    allow_zero_opening_cash: false,
    reservation_expiry_minutes: 15,
  },
};
