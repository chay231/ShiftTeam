/**
 * Structured vehicle catalog and quick symptom presets.
 */

export type VehicleBodyType = 'Седан' | 'Хэтчбек' | 'Внедорожник';

export interface VehicleModel {
  id: string;
  brand: string;
  name: string;
  years: string;
  body: VehicleBodyType;
  instructionId?: number;
  instructionsCount: number;
  status: 'ready' | 'soon';
}

export interface SymptomPreset {
  id: string;
  label: string;
  query: string;
}

export const VEHICLE_MODELS: VehicleModel[] = [
  {
    id: 'vaz-2107',
    brand: 'ВАЗ (Lada)',
    name: 'ВАЗ-2107',
    years: '1982–2012',
    body: 'Седан',
    instructionId: 1,
    instructionsCount: 1,
    status: 'ready',
  },
  {
    id: 'vaz-2106',
    brand: 'ВАЗ (Lada)',
    name: 'ВАЗ-2106',
    years: '1976–2006',
    body: 'Седан',
    instructionsCount: 0,
    status: 'soon',
  },
  {
    id: 'vaz-2109',
    brand: 'ВАЗ (Lada)',
    name: 'ВАЗ-2109',
    years: '1987–2004',
    body: 'Хэтчбек',
    instructionsCount: 0,
    status: 'soon',
  },
  {
    id: 'lada-niva',
    brand: 'ВАЗ (Lada)',
    name: 'Lada Niva',
    years: 'с 1977',
    body: 'Внедорожник',
    instructionsCount: 0,
    status: 'soon',
  },
  {
    id: 'lada-priora',
    brand: 'ВАЗ (Lada)',
    name: 'Lada Priora',
    years: '2007–2018',
    body: 'Седан',
    instructionsCount: 0,
    status: 'soon',
  },
  {
    id: 'lada-granta',
    brand: 'ВАЗ (Lada)',
    name: 'Lada Granta',
    years: 'с 2011',
    body: 'Седан',
    instructionsCount: 0,
    status: 'soon',
  },
  {
    id: 'lada-vesta',
    brand: 'ВАЗ (Lada)',
    name: 'Lada Vesta',
    years: 'с 2015',
    body: 'Седан',
    instructionsCount: 0,
    status: 'soon',
  },
  {
    id: 'gaz-31105',
    brand: 'ГАЗ',
    name: 'ГАЗ-31105 Волга',
    years: '2004–2009',
    body: 'Седан',
    instructionsCount: 0,
    status: 'soon',
  },
];

export const QUICK_SYMPTOMS: SymptomPreset[] = [
  {id: 'no-start', label: 'Не заводится', query: 'свечи'},
  {id: 'misfire', label: 'Троит двигатель', query: 'свечи'},
  {id: 'ignition', label: 'Пропуски зажигания', query: 'ВАЗ-2107'},
  {id: 'service', label: 'Плановое ТО', query: 'ВАЗ-2107'},
];
