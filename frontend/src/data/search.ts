/**
 * Client-side search normalization and light Russian stemming so queries like
 * "свечи", "ваз 2107", or "заменить свечу" match inflected Russian titles and
 * hyphenated car model names.
 */

import type {VehicleModel} from './catalog';
import type {InstructionSummary} from './types';

const CYRILLIC_ENDINGS = [
  'ами',
  'ями',
  'ого',
  'ему',
  'ыми',
  'ими',
  'ать',
  'ять',
  'еть',
  'ить',
  'оть',
  'уть',
  'ия',
  'ие',
  'ий',
  'ый',
  'ой',
  'ая',
  'яя',
  'ое',
  'ее',
  'ые',
  'ие',
  'ей',
  'ов',
  'ев',
  'ам',
  'ям',
  'ом',
  'ем',
  'ах',
  'ях',
  'у',
  'ю',
  'а',
  'я',
  'ы',
  'и',
  'е',
  'о',
  'ь',
];

export function normalizeSearchText(text: string): string {
  return text
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

export function stemSearchToken(token: string): string {
  const clean = normalizeSearchText(token);
  if (clean.length < 5 || !/[а-я]/.test(clean)) {
    return clean;
  }
  for (const suffix of CYRILLIC_ENDINGS) {
    if (clean.endsWith(suffix) && clean.length - suffix.length >= 4) {
      return clean.slice(0, clean.length - suffix.length);
    }
  }
  return clean;
}

export function tokenizeSearchQuery(query: string): string[] {
  const normalized = normalizeSearchText(query);
  return normalized ? normalized.split(/\s+/) : [];
}

export function matchesSearchWord(word: string, queryToken: string): boolean {
  const normWord = normalizeSearchText(word);
  if (!normWord || !queryToken) {
    return false;
  }
  if (normWord.includes(queryToken)) {
    return true;
  }
  const stem = stemSearchToken(queryToken);
  if (stem.length >= 4 && (normWord.startsWith(stem) || stemSearchToken(normWord) === stem)) {
    return true;
  }
  return false;
}

export function matchesSearchQuery(haystack: string, query: string): boolean {
  const queryTokens = tokenizeSearchQuery(query);
  if (queryTokens.length === 0) {
    return true;
  }
  const normalizedHaystack = normalizeSearchText(haystack);
  const words = normalizedHaystack ? normalizedHaystack.split(/\s+/) : [];

  return queryTokens.every(
    (token) =>
      normalizedHaystack.includes(token) || words.some((word) => matchesSearchWord(word, token)),
  );
}

export function vehicleSearchText(model: VehicleModel): string {
  return [
    model.name,
    model.brand,
    model.body,
    model.years,
    ...(model.aliases ?? []),
  ].join(' ');
}

export function instructionSearchText(
  item: InstructionSummary,
  matchedModel?: VehicleModel,
): string {
  const parts = [item.title, item.carModel];
  if (matchedModel) {
    parts.push(
      matchedModel.name,
      matchedModel.brand,
      matchedModel.body,
      ...(matchedModel.aliases ?? []),
    );
  }
  return parts.join(' ');
}
