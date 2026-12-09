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
  aliases?: string[];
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
    aliases: ['vaz 2107', 'лада 2107', 'lada 2107', 'семерка', 'жигули', 'классика', '1.5'],
  },
  {
    id: 'vaz-2106',
    brand: 'ВАЗ (Lada)',
    name: 'ВАЗ-2106',
    years: '1976–2006',
    body: 'Седан',
    instructionsCount: 0,
    status: 'soon',
    aliases: ['vaz 2106', 'лада 2106', 'шестерка', 'жигули', 'классика'],
  },
  {
    id: 'vaz-2109',
    brand: 'ВАЗ (Lada)',
    name: 'ВАЗ-2109',
    years: '1987–2004',
    body: 'Хэтчбек',
    instructionsCount: 0,
    status: 'soon',
    aliases: ['vaz 2109', 'лада 2109', 'девятка', 'самара', 'samara'],
  },
  {
    id: 'lada-niva',
    brand: 'ВАЗ (Lada)',
    name: 'Lada Niva',
    years: 'с 1977',
    body: 'Внедорожник',
    instructionsCount: 0,
    status: 'soon',
    aliases: ['нива', 'ваз 2121', '2121', '4x4', 'лада нива', 'niva'],
  },
  {
    id: 'lada-priora',
    brand: 'ВАЗ (Lada)',
    name: 'Lada Priora',
    years: '2007–2018',
    body: 'Седан',
    instructionsCount: 0,
    status: 'soon',
    aliases: ['приора', 'лада приора', 'ваз 2170', '2170', 'priora'],
  },
  {
    id: 'lada-granta',
    brand: 'ВАЗ (Lada)',
    name: 'Lada Granta',
    years: 'с 2011',
    body: 'Седан',
    instructionsCount: 0,
    status: 'soon',
    aliases: ['гранта', 'лада гранта', 'ваз 2190', '2190', 'granta'],
  },
  {
    id: 'lada-vesta',
    brand: 'ВАЗ (Lada)',
    name: 'Lada Vesta',
    years: 'с 2015',
    body: 'Седан',
    instructionsCount: 0,
    status: 'soon',
    aliases: ['веста', 'лада веста', 'vesta'],
  },
  {
    id: 'gaz-31105',
    brand: 'ГАЗ',
    name: 'ГАЗ-31105 Волга',
    years: '2004–2009',
    body: 'Седан',
    instructionsCount: 0,
    status: 'soon',
    aliases: ['gaz 31105', 'волга', 'volga', '31105', 'газ'],
  },
];

export const QUICK_SYMPTOMS: SymptomPreset[] = [
  {id: 'no-start', label: 'Не заводится', query: 'свечи'},
  {id: 'misfire', label: 'Троит двигатель', query: 'свечи'},
  {id: 'ignition', label: 'Пропуски зажигания', query: 'ВАЗ-2107'},
  {id: 'service', label: 'Плановое ТО', query: 'ВАЗ-2107'},
];
