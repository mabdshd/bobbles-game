export type Feature =
  | 'sprout' | 'freckles' | 'ears' | 'blush' | 'brows' | 'bow' | 'antenna' | 'glasses' | 'moustache';

export interface Look {
  name: string;
  trait: string;
  body: string;
  ink: string;
  feature: Feature;
}

/** The Bobbles. Index 0 is weight 1, index 8 is weight 9. Names sound heavier as they get heavier. */
export const LOOKS: Look[] = [
  { name: 'Pip', trait: 'tiny and brave', body: '#9CC9A2', ink: '#1F3A26', feature: 'sprout' },
  { name: 'Tik', trait: 'curious', body: '#F4B6A6', ink: '#4A2A22', feature: 'antenna' },
  { name: 'Wren', trait: 'always singing', body: '#C7A6E0', ink: '#34204A', feature: 'bow' },
  { name: 'Fennel', trait: 'the gardener', body: '#7FC8C0', ink: '#123B37', feature: 'freckles' },
  { name: 'Maple', trait: 'kind', body: '#F2A65A', ink: '#4A2A10', feature: 'blush' },
  { name: 'Bramble', trait: 'grumpy but soft', body: '#8EB8E5', ink: '#1B2F4A', feature: 'brows' },
  { name: 'Olo', trait: 'the thinker', body: '#C9B79C', ink: '#3A2E1E', feature: 'glasses' },
  { name: 'Bumble', trait: 'sleepy', body: '#F2CC8F', ink: '#4A3410', feature: 'ears' },
  { name: 'Old Moss', trait: 'the wise elder', body: '#A8B89A', ink: '#263224', feature: 'moustache' },
];

export const BALLOON = { body: '#CFE8F7', ink: '#1B2F4A' };
export const PARCEL = { body: '#EFE6D2', ink: '#3A240E', ribbon: '#D9A066', edge: '#B8A888' };

export function lookOf(weight: number): Look {
  return LOOKS[Math.min(9, Math.max(1, Math.round(weight))) - 1];
}
