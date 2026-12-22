export type Feature =
  | 'sprout' | 'freckles' | 'ears' | 'blush' | 'brows' | 'bow' | 'antenna' | 'glasses' | 'moustache';

export interface Look {
  name: string;
  body: string;
  ink: string;
  feature: Feature;
}

/** Index 0 is weight 1, index 8 is weight 9. */
export const LOOKS: Look[] = [
  { name: 'Pip', body: '#9CC9A2', ink: '#1F3A26', feature: 'sprout' },
  { name: 'Dot', body: '#F4B6A6', ink: '#4A2A22', feature: 'freckles' },
  { name: 'Bo', body: '#E07A5F', ink: '#3A1A10', feature: 'ears' },
  { name: 'Rosy', body: '#F2CC8F', ink: '#4A3410', feature: 'blush' },
  { name: 'Mo', body: '#8EB8E5', ink: '#1B2F4A', feature: 'brows' },
  { name: 'Bibi', body: '#C7A6E0', ink: '#34204A', feature: 'bow' },
  { name: 'Zip', body: '#7FC8C0', ink: '#123B37', feature: 'antenna' },
  { name: 'Oz', body: '#D9A066', ink: '#3A240E', feature: 'glasses' },
  { name: 'Grand', body: '#A3A8C9', ink: '#22253A', feature: 'moustache' },
];

export const BALLOON = { body: '#CFE8F7', ink: '#1B2F4A' };
export const PARCEL = { body: '#EFE6D2', ink: '#3A240E', ribbon: '#D9A066', edge: '#B8A888' };

export function lookOf(weight: number): Look {
  return LOOKS[Math.min(9, Math.max(1, Math.round(weight))) - 1];
}
