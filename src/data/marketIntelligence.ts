import { Season } from '../types/marketplace';

export interface ReferenceMandiPrice {
  id: string;
  crop: string;
  variety: string;
  season: Season;
  state: string;
  district: string;
  mandiName: string;
  unit: 'Quintal';
  /** Reference published mandi modal benchmark — explicitly labeled as Reference Snapshot, not live Agmarknet feed */
  referenceModalPrice: number;
  referenceMinPrice: number;
  referenceMaxPrice: number;
  dailyChangePercent: number;
  demandLevel: 'High' | 'Moderate' | 'Steady';
  supplyLevel: 'Abundant' | 'Balanced' | 'Tight';
  sourceLabel: string;
  lastUpdated: string;
  monthlyHistory: { month: string; mandiRef: number; askingAvg: number }[];
}

export const REFERENCE_MANDI_PRICES: ReferenceMandiPrice[] = [
  {
    id: 'ref_wheat_sehore',
    crop: 'Wheat',
    variety: 'Sharbati MP-306',
    season: 'Rabi',
    state: 'Madhya Pradesh',
    district: 'Sehore',
    mandiName: 'Sehore Krishi Upaj Mandi',
    unit: 'Quintal',
    referenceModalPrice: 2840,
    referenceMinPrice: 2680,
    referenceMaxPrice: 3120,
    dailyChangePercent: 1.8,
    demandLevel: 'High',
    supplyLevel: 'Balanced',
    sourceLabel: 'Agmarknet / State APMC Reference Snapshot (Demo Reference)',
    lastUpdated: '10 Dec 2026, 09:30 IST',
    monthlyHistory: [
      { month: 'Jul', mandiRef: 2560, askingAvg: 2650 },
      { month: 'Aug', mandiRef: 2610, askingAvg: 2700 },
      { month: 'Sep', mandiRef: 2690, askingAvg: 2780 },
      { month: 'Oct', mandiRef: 2740, askingAvg: 2830 },
      { month: 'Nov', mandiRef: 2790, askingAvg: 2890 },
      { month: 'Dec', mandiRef: 2840, askingAvg: 2940 },
    ],
  },
  {
    id: 'ref_paddy_karnal',
    crop: 'Paddy / Basmati Rice',
    variety: 'Pusa 1121',
    season: 'Kharif',
    state: 'Haryana',
    district: 'Karnal',
    mandiName: 'Karnal New Grain Market',
    unit: 'Quintal',
    referenceModalPrice: 3960,
    referenceMinPrice: 3720,
    referenceMaxPrice: 4280,
    dailyChangePercent: 2.4,
    demandLevel: 'High',
    supplyLevel: 'Balanced',
    sourceLabel: 'Agmarknet / State APMC Reference Snapshot (Demo Reference)',
    lastUpdated: '10 Dec 2026, 09:30 IST',
    monthlyHistory: [
      { month: 'Jul', mandiRef: 3650, askingAvg: 3780 },
      { month: 'Aug', mandiRef: 3710, askingAvg: 3820 },
      { month: 'Sep', mandiRef: 3790, askingAvg: 3910 },
      { month: 'Oct', mandiRef: 3840, askingAvg: 3980 },
      { month: 'Nov', mandiRef: 3890, askingAvg: 4040 },
      { month: 'Dec', mandiRef: 3960, askingAvg: 4120 },
    ],
  },
  {
    id: 'ref_mustard_alwar',
    crop: 'Mustard',
    variety: 'RH-749 High Oil',
    season: 'Rabi',
    state: 'Rajasthan',
    district: 'Alwar',
    mandiName: 'Alwar Mustard Yard',
    unit: 'Quintal',
    referenceModalPrice: 5890,
    referenceMinPrice: 5620,
    referenceMaxPrice: 6150,
    dailyChangePercent: 0.9,
    demandLevel: 'Moderate',
    supplyLevel: 'Tight',
    sourceLabel: 'Agmarknet / State APMC Reference Snapshot (Demo Reference)',
    lastUpdated: '10 Dec 2026, 09:30 IST',
    monthlyHistory: [
      { month: 'Jul', mandiRef: 5420, askingAvg: 5560 },
      { month: 'Aug', mandiRef: 5510, askingAvg: 5640 },
      { month: 'Sep', mandiRef: 5600, askingAvg: 5720 },
      { month: 'Oct', mandiRef: 5710, askingAvg: 5830 },
      { month: 'Nov', mandiRef: 5830, askingAvg: 5950 },
      { month: 'Dec', mandiRef: 5890, askingAvg: 6020 },
    ],
  },
  {
    id: 'ref_soybean_latur',
    crop: 'Soybean',
    variety: 'JS-9560 Yellow',
    season: 'Kharif',
    state: 'Maharashtra',
    district: 'Latur',
    mandiName: 'Latur APMC Yard',
    unit: 'Quintal',
    referenceModalPrice: 4680,
    referenceMinPrice: 4450,
    referenceMaxPrice: 4920,
    dailyChangePercent: -0.6,
    demandLevel: 'Steady',
    supplyLevel: 'Abundant',
    sourceLabel: 'Agmarknet / State APMC Reference Snapshot (Demo Reference)',
    lastUpdated: '10 Dec 2026, 09:30 IST',
    monthlyHistory: [
      { month: 'Jul', mandiRef: 4820, askingAvg: 4910 },
      { month: 'Aug', mandiRef: 4780, askingAvg: 4880 },
      { month: 'Sep', mandiRef: 4750, askingAvg: 4840 },
      { month: 'Oct', mandiRef: 4720, askingAvg: 4800 },
      { month: 'Nov', mandiRef: 4710, askingAvg: 4790 },
      { month: 'Dec', mandiRef: 4680, askingAvg: 4760 },
    ],
  },
  {
    id: 'ref_cotton_rajkot',
    crop: 'Cotton (Kapas)',
    variety: 'Shankar-6',
    season: 'Kharif',
    state: 'Gujarat',
    district: 'Rajkot',
    mandiName: 'Rajkot Bedi Marketing Yard',
    unit: 'Quintal',
    referenceModalPrice: 7350,
    referenceMinPrice: 7050,
    referenceMaxPrice: 7680,
    dailyChangePercent: 1.4,
    demandLevel: 'High',
    supplyLevel: 'Balanced',
    sourceLabel: 'Agmarknet / State APMC Reference Snapshot (Demo Reference)',
    lastUpdated: '10 Dec 2026, 09:30 IST',
    monthlyHistory: [
      { month: 'Jul', mandiRef: 7020, askingAvg: 7180 },
      { month: 'Aug', mandiRef: 7080, askingAvg: 7220 },
      { month: 'Sep', mandiRef: 7160, askingAvg: 7300 },
      { month: 'Oct', mandiRef: 7210, askingAvg: 7360 },
      { month: 'Nov', mandiRef: 7250, askingAvg: 7410 },
      { month: 'Dec', mandiRef: 7350, askingAvg: 7500 },
    ],
  },
  {
    id: 'ref_moong_kota',
    crop: 'Summer Moong',
    variety: 'Virat IPM-205-7',
    season: 'Zaid',
    state: 'Rajasthan',
    district: 'Kota',
    mandiName: 'Kota Bhamashah Mandi',
    unit: 'Quintal',
    referenceModalPrice: 8240,
    referenceMinPrice: 7900,
    referenceMaxPrice: 8650,
    dailyChangePercent: 1.1,
    demandLevel: 'High',
    supplyLevel: 'Tight',
    sourceLabel: 'Agmarknet / State APMC Reference Snapshot (Demo Reference)',
    lastUpdated: '10 Dec 2026, 09:30 IST',
    monthlyHistory: [
      { month: 'Jul', mandiRef: 7820, askingAvg: 7950 },
      { month: 'Aug', mandiRef: 7900, askingAvg: 8040 },
      { month: 'Sep', mandiRef: 7980, askingAvg: 8120 },
      { month: 'Oct', mandiRef: 8090, askingAvg: 8220 },
      { month: 'Nov', mandiRef: 8150, askingAvg: 8310 },
      { month: 'Dec', mandiRef: 8240, askingAvg: 8400 },
    ],
  },
];

export interface StateComplianceItem {
  state: string;
  apmcUnifiedLicense: 'Pending Review' | 'Checklist Ready' | 'Requires State Filing';
  enamApiReadiness: 'Not Yet Integrated' | 'Sandbox Pending';
  fertilizerControlOrder: 'Mandatory License Gate Active';
  seedsAndInsecticidesAct: 'Batch & Expiry Gate Active';
  dpdpAndGstInvoicing: 'Consent & GSTIN Fields Ready';
}

export const STATE_COMPLIANCE_CHECKLIST: StateComplianceItem[] = [
  { state: 'Madhya Pradesh', apmcUnifiedLicense: 'Checklist Ready', enamApiReadiness: 'Sandbox Pending', fertilizerControlOrder: 'Mandatory License Gate Active', seedsAndInsecticidesAct: 'Batch & Expiry Gate Active', dpdpAndGstInvoicing: 'Consent & GSTIN Fields Ready' },
  { state: 'Punjab', apmcUnifiedLicense: 'Requires State Filing', enamApiReadiness: 'Not Yet Integrated', fertilizerControlOrder: 'Mandatory License Gate Active', seedsAndInsecticidesAct: 'Batch & Expiry Gate Active', dpdpAndGstInvoicing: 'Consent & GSTIN Fields Ready' },
  { state: 'Haryana', apmcUnifiedLicense: 'Checklist Ready', enamApiReadiness: 'Sandbox Pending', fertilizerControlOrder: 'Mandatory License Gate Active', seedsAndInsecticidesAct: 'Batch & Expiry Gate Active', dpdpAndGstInvoicing: 'Consent & GSTIN Fields Ready' },
  { state: 'Maharashtra', apmcUnifiedLicense: 'Checklist Ready', enamApiReadiness: 'Sandbox Pending', fertilizerControlOrder: 'Mandatory License Gate Active', seedsAndInsecticidesAct: 'Batch & Expiry Gate Active', dpdpAndGstInvoicing: 'Consent & GSTIN Fields Ready' },
  { state: 'Uttar Pradesh', apmcUnifiedLicense: 'Pending Review', enamApiReadiness: 'Not Yet Integrated', fertilizerControlOrder: 'Mandatory License Gate Active', seedsAndInsecticidesAct: 'Batch & Expiry Gate Active', dpdpAndGstInvoicing: 'Consent & GSTIN Fields Ready' },
  { state: 'Gujarat', apmcUnifiedLicense: 'Checklist Ready', enamApiReadiness: 'Sandbox Pending', fertilizerControlOrder: 'Mandatory License Gate Active', seedsAndInsecticidesAct: 'Batch & Expiry Gate Active', dpdpAndGstInvoicing: 'Consent & GSTIN Fields Ready' },
  { state: 'Rajasthan', apmcUnifiedLicense: 'Checklist Ready', enamApiReadiness: 'Sandbox Pending', fertilizerControlOrder: 'Mandatory License Gate Active', seedsAndInsecticidesAct: 'Batch & Expiry Gate Active', dpdpAndGstInvoicing: 'Consent & GSTIN Fields Ready' },
  { state: 'Telangana', apmcUnifiedLicense: 'Pending Review', enamApiReadiness: 'Not Yet Integrated', fertilizerControlOrder: 'Mandatory License Gate Active', seedsAndInsecticidesAct: 'Batch & Expiry Gate Active', dpdpAndGstInvoicing: 'Consent & GSTIN Fields Ready' },
];
