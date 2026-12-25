/**
 * Starting points for messages the team sends often. Picking one fills the
 * message box, so it can be changed before it is sent.
 */
export type QuickReply = { label: string; text: string }

const EVERY: QuickReply[] = [
  { label: "We're looking at it", text: "Thanks for your request. We're going through it now and will come back to you here with next steps." },
  { label: "Ask for a missing document", text: "Please upload this document here so we can carry on:\n\n- " },
  { label: "Work is finished", text: "Everything is finished and attached here. Please look through it and tell us if anything needs changing." },
]

const BY_SERVICE: Record<string, QuickReply[]> = {
  "tender-drafting": [
    {
      label: "Ask for the tender documents",
      text: "To draft your response, please send us:\n\n- The full tender document and any addenda\n- Your company profile\n- Your CSD report\n- Examples of similar work, with a contact for each\n- Your prices or supplier quotes, if you have them",
    },
    { label: "Draft ready to check", text: "Your draft is attached. Please check the prices, names and dates, then tell us what to change." },
  ],
  // No longer offered, but requests already made for it still get answered.
  "compliance-house": [
    {
      label: "Ask for compliance documents",
      text: "To check your compliance, please send us what you have:\n\n- CIPC registration documents\n- CSD report\n- SARS tax compliance PIN\n- B-BBEE certificate or sworn affidavit\n- COID letter of good standing\n- CIDB registration, if you do construction work\n\nIf you don't have one of these, just say so and we'll include it.",
    },
    { label: "Share what we found", text: "We've checked your documents.\n\nIn order:\n- \n\nNeeds attention:\n- \n\nWe'll send a quote for the parts you'd like us to sort out." },
  ],
}

export const quickReplies = (slug: string): QuickReply[] => [...(BY_SERVICE[slug] ?? []), ...EVERY]
