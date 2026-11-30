// Entries are ordinary poetry drafts carrying this tag, so the
// competition needs no schema of its own.
export const COMPETITION = {
  slug: "change-within",
  tag: "Change Within",
  title: "Change Within",
  prompt: "Write a poem about change: in yourself, your community, or the world.",
  path: "/week-for-change",
  deadlineLabel: "12 November",
  // End of 12 November in Ireland (GMT in November). Must match the
  // cutoff in supabase/migrations/0013_competition_deadline.sql.
  closesAt: new Date("2026-11-13T00:00:00Z"),
  // Id of the winning draft (as in /journal/<id>), shown on the unlisted
  // /week-for-change/winner page printed as a QR code on the dinner
  // thank-you cards. Leave null until the winner is chosen.
  winnerId: "93" as string | null,
  // Shown on the winner page only, with the writer's permission. The poem
  // itself stays published anonymously on the journal.
  winnerName: "Zahrah Rahman" as string | null,
  // From this moment the competition page shows a "The winner" tab and a
  // banner linking to winnerPath. The Grand Dinner is on 29 November; this
  // is the start of that day in Ireland (GMT in November). The page is
  // regenerated every few minutes, so it appears shortly after this time.
  winnerRevealsAt: new Date("2026-11-29T00:00:00Z"),
  winnerPath: "/week-for-change/winner",
  // The homepage pop-up about the winner is shown until this moment
  // (two weeks from 30 November). The winner tab and banner stay.
  winnerPopupUntil: new Date("2026-12-14T00:00:00Z"),
};

export function isWinnerRevealed(now = new Date()) {
  return !!COMPETITION.winnerId && now >= COMPETITION.winnerRevealsAt;
}

export function isWinnerPopupActive(now = new Date()) {
  return isWinnerRevealed(now) && now < COMPETITION.winnerPopupUntil;
}

export const COMPETITION_EDITOR_URL = `/editor?type=poetry&competition=${COMPETITION.slug}`;

export function isCompetitionClosed(now = new Date()) {
  return now >= COMPETITION.closesAt;
}

export function hasCompetitionTag(tags: string[] | null | undefined) {
  return (tags ?? []).some(
    (tag) => tag.trim().toLowerCase() === COMPETITION.tag.toLowerCase()
  );
}

export function isCompetitionEntry(tags: string) {
  return hasCompetitionTag(tags.split(","));
}
