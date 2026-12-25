/** When Old Moss offers the Balance guide to a player who seems stuck. Tune these from tester data. */
export const OFFER_FROM_LEVEL = 3;
export const OFFER_SECONDS = 40;
export const MAX_DECLINES = 3;

/** What happened to the offer on one level ('' = it never came). */
export type OfferResult = '' | 'shown' | 'accepted' | 'declined';

/** Moves before the offer: two per Bobble, plus four. */
export function offerMoves(bobbles: number): number {
  return 2 * bobbles + 4;
}

export interface OfferCheck {
  level: number;
  bobbles: number;
  moves: number;
  guideOn: boolean;
  declines: number;
  solved: boolean;
}

/** True when the player seems stuck and Old Moss may offer Guide (the 40-second wait is checked separately). */
export function mayOffer(c: OfferCheck): boolean {
  return !c.guideOn && !c.solved && c.declines < MAX_DECLINES && c.level >= OFFER_FROM_LEVEL && c.moves >= offerMoves(c.bobbles);
}

/** Milliseconds still to wait, so the offer never comes in the first 40 seconds of a level. */
export function offerWait(sinceStart: number): number {
  return Math.max(0, OFFER_SECONDS * 1000 - sinceStart);
}
