/**
 * The server writes an article for each birthday and wedding anniversary on the day itself
 * (server/src/content/celebrations.ts); these tell those articles apart by their id.
 */
export const isCelebration = (articleId: string) => /^(birthday|wedding)-/.test(articleId);
export const isCelebrationOf = (articleId: string, familyId: string) =>
  articleId.startsWith(`birthday-${familyId}-`) || articleId.startsWith(`wedding-${familyId}-`);
