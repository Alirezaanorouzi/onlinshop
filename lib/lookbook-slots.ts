/** Client-safe lookbook slot count (matches `LOOKBOOK_SLOT_COUNT` in catalog-db). */
export const LOOKBOOK_SLOT_COUNT = 7;

export const LOOKBOOK_SLOT_LABELS = [
  "دورتر چپ",
  "عقب چپ",
  "جلو چپ",
  "وسط",
  "جلو راست",
  "عقب راست",
  "دورتر راست",
] as const;

export function lookbookSlotNumbers(): number[] {
  return Array.from({ length: LOOKBOOK_SLOT_COUNT }, (_, index) => index + 1);
}