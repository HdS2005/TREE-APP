// Plain-language messages for why a post did or did not earn XP.
// The keys match `xpReason` sent by the server.
export const XP_REASON_TEXT: Record<string, string> = {
  earned: "New tree logged!",
  no_location: "No GPS location was captured, so no XP this time.",
  poor_accuracy: "The GPS signal was too imprecise (worse than 100 m) to count as a tree.",
  already_logged_here: "You already logged a tree at this spot in the last 30 days.",
  daily_limit: "You reached today's limit of 5 trees.",
};

export const xpReasonText = (reason?: string) => (reason && XP_REASON_TEXT[reason]) || "";
