export type Guide = {
  slug: string
  title: string
  description: string
  /** ISO date the guide was first published. */
  published: string
  /** ISO date of the last substantive content change. */
  updated: string
  /** A two or three sentence answer shown in place of the description on the page. */
  answer?: string
  sections: { title: string; paragraphs?: string[]; steps?: string[] }[]
  /** Official sources the guide was checked against, listed at the end. */
  sources?: { title: string; url: string }[]
  /** ISO date the guide was last checked against its sources. */
  checked?: string
  /**
   * The matching service in the services catalogue. Recorded for later; the
   * guide page doesn't render it yet.
   */
  serviceSlug?: string
  related: string[]
}
export const GUIDES: Guide[] = [
  {
    slug: "tender-response-checklist",
    title: "A practical tender response checklist",
    description:
      "A working checklist for reading a public tender, preparing your response and checking it before submission.",
    published: "2026-10-21",
    updated: "2026-10-21",
    sections: [
      {
        title: "Start with the official tender pack",
        paragraphs: [
          "Match the reference number, buyer and procurement subject. Read the notice, every attachment and any amendment together. A listing summary helps you find an opportunity; it does not replace the buyer’s instructions.",
        ],
        steps: [
          "Record the closing date, time and submission method.",
          "Check whether a briefing is compulsory and whether you can still attend.",
          "Identify the scope, delivery locations and contract period.",
          "Find the evaluation criteria and all mandatory response requirements.",
        ],
      },
      {
        title: "Build the response around this tender",
        paragraphs: [
          "Use a separate checklist for each opportunity. Only include requirements that apply to the notice you are answering; a generic checklist cannot establish eligibility.",
        ],
        steps: [
          "List each required form and supporting document.",
          "Check signature, date, certification and validity instructions where specified.",
          "Prepare the technical response against the stated scope.",
          "Complete the pricing schedule in the required format and check totals.",
          "Assign time for a final check before the submission deadline.",
        ],
      },
      {
        title: "Check and submit through the specified channel",
        steps: [
          "Confirm that all files or physical documents are included and readable.",
          "Check the reference number, file names and any packaging instructions.",
          "Recheck amendments and the final closing time.",
          "Submit through the buyer’s designated channel and keep proof where available.",
        ],
        paragraphs: [
          "Saving a tender or recording a Submitted stage in OpenBids does not send a bid to the buyer. Actual submission happens outside OpenBids.",
        ],
      },
      {
        title: "Keep preparation in one place",
        paragraphs: [
          "Save the notice to Workspace, add to-dos from the tender pack, and track your stage as work progresses. If you use a shared workspace, check the preparation state together before recording submission.",
        ],
      },
    ],
    related: ["reading-a-tender-notice", "closing-dates-and-briefings"],
  },
  {
    slug: "reading-a-tender-notice",
    title: "How to read a South African tender notice",
    description:
      "Understand a tender’s reference, buyer, scope, documents and submission instructions before deciding whether to respond.",
    published: "2026-10-21",
    updated: "2026-10-21",
    sections: [
      {
        title: "Identify the opportunity",
        paragraphs: [
          "Start with the tender reference and the issuing buyer. Similar titles can refer to different notices, and a re-advertisement may have a different deadline or pack. Use the reference when comparing the listing with the official source.",
        ],
      },
      {
        title: "Separate the summary from the requirements",
        paragraphs: [
          "Read the procurement subject to decide whether the work fits your business. Then open the documents: they may describe quantities, deliverables, specifications, evaluation criteria and response forms that are not visible in the short notice.",
        ],
      },
      {
        title: "Check practical constraints early",
        steps: [
          "Confirm the closing time and the buyer’s submission channel.",
          "Check briefing attendance and whether it is compulsory.",
          "Read delivery locations, service periods and response validity requirements.",
          "Check for amendments before you finalize pricing or submit.",
        ],
        paragraphs: [
          "If information is missing or contradictory, use the contact details in the official pack to ask the buyer. Do not fill gaps with assumptions from another tender.",
        ],
      },
      {
        title: "Decide whether to prepare a response",
        paragraphs: [
          "Assess your ability to meet the scope and stated requirements, the time left to prepare, and the cost of delivery. Save suitable opportunities to Workspace and build a notice-specific checklist.",
        ],
      },
    ],
    related: ["tender-response-checklist", "rfq-vs-rfp"],
  },
  {
    slug: "rfq-vs-rfp",
    title: "RFQ vs RFP: what to check before responding",
    description:
      "A practical explanation of requests for quotation and requests for proposal, and how to use the actual tender pack to prepare a response.",
    published: "2026-10-21",
    updated: "2026-10-21",
    sections: [
      {
        title: "RFQ: request for quotation",
        paragraphs: [
          "An RFQ generally asks suppliers to quote against a described need. Look for the specification, quantities, delivery schedule and pricing format. The label alone does not mean a response needs only a price: the pack may require supporting forms and other evidence.",
        ],
      },
      {
        title: "RFP: request for proposal",
        paragraphs: [
          "An RFP generally asks suppliers to explain an approach or solution as well as commercial terms. Read the scope and evaluation criteria carefully so that the proposed method, experience and pricing answer the buyer’s actual request.",
        ],
      },
      {
        title: "The notice controls the response",
        paragraphs: [
          "Procurement labels and publication formats vary. Do not infer a monetary threshold, evaluation method or eligibility rule from the abbreviation alone. Use the official pack, amendments and buyer’s clarification process for the opportunity in front of you.",
        ],
      },
      {
        title: "Compare the work required",
        steps: [
          "What exactly is being purchased?",
          "Which technical and commercial documents are required?",
          "How will the response be evaluated?",
          "When, where and how must it be submitted?",
        ],
        paragraphs: [
          "Discover includes a procurement-type filter for RFQs, RFPs and other source classifications. Use it to narrow your search, then read each notice in full.",
        ],
      },
    ],
    related: ["reading-a-tender-notice", "tender-response-checklist"],
  },
  {
    slug: "closing-dates-and-briefings",
    title: "Track tender closing dates and briefings",
    description:
      "Plan around public tender deadlines and compulsory briefings, check amendments and use calendar reminders alongside your bid checklist.",
    published: "2026-10-21",
    updated: "2026-10-21",
    sections: [
      {
        title: "Record the exact date and time",
        paragraphs: [
          "OpenBids presents tender times in South African Standard Time (SAST). Record the absolute date and time from the official notice rather than relying only on a relative label such as ‘tomorrow’. Leave time for the buyer’s submission process.",
        ],
      },
      {
        title: "Check briefings before committing time",
        paragraphs: [
          "A briefing can have a different venue and an earlier deadline than the bid itself. Check whether attendance is compulsory, how to register if required, and whether an online link or physical address has been supplied. Missing information is not proof that no briefing applies.",
        ],
      },
      {
        title: "Use calendar reminders as a backup",
        paragraphs: [
          "Use the tender’s calendar action to add a closing date to Google Calendar. A briefing option is available when the notice includes a briefing date. Check the created event, its time zone and your reminder settings. A calendar event is not confirmation that the buyer has not changed the deadline.",
        ],
      },
      {
        title: "Recheck before submission",
        steps: [
          "Reopen the official pack and check for amendments.",
          "Confirm the final closing time, destination and submission method.",
          "Leave a margin for uploads, travel or delivery.",
          "Keep proof of actual submission where the process provides it.",
        ],
        paragraphs: [
          "A saved notice, reminder or preparation stage does not submit a bid. Closed notices remain useful for reference, but should not be treated as open opportunities.",
        ],
      },
    ],
    related: ["tender-response-checklist", "reading-a-tender-notice"],
  },  {
    slug: "csd-registration",
    title: "How to register on the Central Supplier Database (CSD)",
    description:
      "Register your business on National Treasury’s Central Supplier Database for free, get your MAAA supplier number and keep your details current.",
    answer:
      "The Central Supplier Database (CSD) is National Treasury’s list of suppliers that government buyers use to check who they are dealing with. You register yourself online at secure.csd.gov.za, and registration is free. When you submit, you get a supplier number that starts with MAAA, which bid forms such as SBD 1 ask for.",
    published: "2026-12-11",
    updated: "2026-12-11",
    checked: "2026-12-11",
    serviceSlug: "csd-registration",
    sections: [
      {
        title: "What you need",
        steps: [
          "A working email address and a cellphone number.",
          "The ID number of the person registering.",
          "Your business details, including the CIPC registration number for a company or close corporation.",
          "Your income tax number, and your VAT number if you are registered for VAT.",
          "The business bank account details, with the account holder name exactly as it appears on your bank confirmation letter.",
          "Ownership details for directors, members or partners.",
          "The goods and services (commodities) you want to supply, and your B-BBEE information.",
        ],
      },
      {
        title: "How to register",
        steps: [
          "Register as a user on secure.csd.gov.za and log in.",
          "Add your business as a supplier and choose the right supplier type, such as a private company or a sole proprietor.",
          "Fill in the identification, contact, address, bank, tax, ownership and commodity sections.",
          "Check the bank details before you save them. The system sends a one-time PIN to confirm this step.",
          "Submit the registration to get your MAAA supplier number.",
        ],
        paragraphs: [
          "After you submit, the CSD checks your details with SARS, CIPC, Home Affairs and National Treasury’s list of restricted suppliers. One registration covers all government buyers, so you don’t register separately with each department or municipality.",
        ],
      },
      {
        title: "What it costs",
        paragraphs: [
          "Registration on the CSD is free. You can do it yourself, and provincial treasuries and government departments also help suppliers register.",
        ],
      },
      {
        title: "How long it takes",
        paragraphs: [
          "With your documents ready, you can finish the registration in one sitting and get your MAAA number when you submit. Your details are then assessed, which includes the checks with SARS, CIPC and Home Affairs.",
        ],
      },
      {
        title: "Common mistakes",
        steps: [
          "Typing the account holder name differently from the bank confirmation letter. The CSD then can’t verify the account against your business.",
          "Registering with an email address or cellphone number that someone else controls. You need both to log in and update your details later.",
          "Letting the profile go out of date. Buyers read your CSD report when they evaluate a bid, so update your address, directors, bank and tax details when they change.",
        ],
        paragraphs: [
          "If you get stuck, National Treasury’s CSD help desk is at Csd@treasury.gov.za or 012 406 9222.",
        ],
      },
    ],
    sources: [
      {
        title: "How do I register on the Central Supplier Database for government? (gov.za)",
        url: "https://www.gov.za/faq/finance-business/how-do-i-register-central-supplier-database-government",
      },
      {
        title: "National Treasury on the Central Supplier Database (gov.za, 28 June 2016)",
        url: "https://www.gov.za/speeches/central-supplier-database-surpasses-milestone-150-000-registered-suppliers-28-jun-2016-0000",
      },
      {
        title: "Central Supplier Database registration guide (City of Cape Town)",
        url: "https://www.capetown.gov.za/_documents/resource.capetown.gov.za/documentcentre/Documents/Procedures,%20guidelines%20and%20regulations/Central-Supplier-Database-Registration-Guide.pdf",
      },
      { title: "Central Supplier Database (National Treasury)", url: "https://secure.csd.gov.za/" },
    ],
    related: ["tax-compliance-status-pin", "sbd-forms"],
  },
  {
    slug: "tax-compliance-status-pin",
    title: "How to get a SARS tax compliance status (TCS) PIN",
    description:
      "Request a tax compliance status PIN on SARS eFiling so government buyers can check that your tax affairs are in order.",
    answer:
      "A tax compliance status (TCS) PIN lets a government buyer check your tax status with SARS without seeing anything else about your tax affairs. You request it yourself on eFiling or the SARS Online Query Service by asking for a “Good standing” status. SARS issues the PIN once it approves the request, and the buyer sees your status as it is on the day they check.",
    published: "2026-12-11",
    updated: "2026-12-11",
    checked: "2026-12-11",
    serviceSlug: "tax-compliance-pin",
    sections: [
      {
        title: "What you need",
        steps: [
          "An eFiling profile for the business, or access to the SARS Online Query Service.",
          "All tax returns submitted.",
          "No outstanding tax debt, or an approved payment arrangement with SARS.",
          "Your registration details at SARS up to date.",
        ],
      },
      {
        title: "How to request the PIN",
        steps: [
          "Log in to eFiling and open My Compliance Profile.",
          "Check the status for registration, submission of returns and debt. Green means compliant and red means not compliant.",
          "Fix anything shown in red first (see below).",
          "Choose Tax Compliance Status Request and select Good standing.",
          "Choose how many months the PIN should stay valid, then submit the request.",
          "Once SARS approves it, get the PIN by SMS, on your TCS request dashboard or on the TCS result letter.",
          "Give the PIN to the buyer, usually on SBD 1 next to your CSD supplier number.",
        ],
        paragraphs: [
          "Each request gets its own PIN. You can cancel a PIN while it is approved, and a buyer can’t check your status with a cancelled PIN.",
        ],
      },
      {
        title: "If your status is not compliant",
        paragraphs: [
          "Submit any outstanding returns, pay what you owe or ask for a payment arrangement on eFiling. SARS won’t agree a payment arrangement while returns are outstanding. Fix my Account is available for VAT and PAYE. Registration details can’t be updated on eFiling, so you visit a SARS branch for those.",
          "If you think a red status is wrong and you can’t fix it yourself, use Challenge Status on your compliance profile.",
        ],
      },
      {
        title: "What it costs",
        paragraphs: [
          "SARS doesn’t list a fee for requesting your tax compliance status, and you can do it yourself on eFiling.",
        ],
      },
      {
        title: "How long it takes",
        paragraphs: [
          "SARS issues the PIN when it approves the request. Its guidance gives no fixed time for approval, so request the PIN well before a tender closes, especially if your profile shows anything in red.",
        ],
      },
      {
        title: "Common mistakes",
        steps: [
          "Requesting the PIN at the last minute and finding a missing return on the compliance profile.",
          "Treating the PIN as a once-off check. The buyer sees your status on the day they look, so a return that falls overdue later can make you non-compliant during the evaluation.",
          "Choosing a short validity period for a tender with a long evaluation.",
          "Forgetting that each joint venture partner and subcontractor needs its own proof of tax compliance.",
        ],
      },
    ],
    sources: [
      {
        title: "How to request your Tax Compliance Status (SARS)",
        url: "https://www.sars.gov.za/individuals/manage-your-tax-compliance-status/how-to-request-your-tax-compliance-status/",
      },
      {
        title: "Guide to the Tax Compliance Status functionality on eFiling (SARS)",
        url: "https://www.sars.gov.za/guide-to-the-tax-compliance-status-functionality-on-efiling/",
      },
    ],
    related: ["csd-registration", "sbd-forms"],
  },
  {
    slug: "cidb-registration",
    title: "CIDB registration and grading for contractors",
    description:
      "How CIDB contractor registration works, what grades 1 to 9 mean, what you need to apply and what it costs.",
    answer:
      "Public sector clients may only award construction contracts to contractors registered with the Construction Industry Development Board (CIDB). Your grade, from 1 to 9, sets the largest contract you can be awarded in a class of works, such as general building (GB) or civil engineering (CE). Grade 1 has no qualifying criteria and you apply for it online.",
    published: "2026-12-11",
    updated: "2026-12-11",
    checked: "2026-12-11",
    serviceSlug: "cidb-grade-1",
    sections: [
      {
        title: "Who needs to register",
        paragraphs: [
          "Any contractor can register on the CIDB Register of Contractors. Subcontractors don’t yet need to register. A joint venture doesn’t register, but each partner must be registered in its own right. Home builders, who are regulated by the NHBRC, and labour-only contractors are exempt.",
        ],
      },
      {
        title: "How grading works",
        paragraphs: [
          "A grade is written as a number and two letters for the class of works, such as 4GB. The CIDB grades you on your track record, which is the largest contract you completed in that class in the last five years, and on your capital, based on the best annual turnover in your last two years of financial statements.",
          "The largest contract value for each grade is: grade 1, R500 000; grade 2, R1 million; grade 3, R3 million; grade 4, R6 million; grade 5, R10 million; grade 6, R20 million; grade 7, R60 million; grade 8, R200 million; grade 9, no limit.",
        ],
      },
      {
        title: "What you need",
        steps: [
          "For grade 1: your business details. There is no track record or turnover requirement.",
          "For grades 2 to 9, for each project you use as track record: the award letter from the client, a completion certificate, a payment certificate and bank statements.",
          "For grades 3 to 9: financial statements for the last two years to show turnover and available capital. A financial sponsorship from a third party can count towards capital.",
        ],
        paragraphs: [
          "Projects awarded from 1 April 2021 must be on the CIDB Register of Projects before you can use them as track record.",
        ],
      },
      {
        title: "How to apply",
        steps: [
          "Check which class and grade the tenders you want ask for.",
          "Use the CIDB grading calculator to see what your turnover and track record support.",
          "For grade 1, apply online through the CIDB website and pay the admin fee into the CIDB’s bank account.",
          "For grades 2 to 9, apply through your nearest CIDB provincial office with the supporting documents.",
          "Once you are registered, check your listing on the CIDB Register of Contractors. The CIDB doesn’t issue certificates, and clients verify your grade online.",
        ],
      },
      {
        title: "What it costs",
        paragraphs: [
          "Grade 1 has an admin fee of R450 and no annual fee. Higher grades pay an admin fee of R450 or R750 and an annual fee that rises with the grade. The CIDB may change its fees, so check its fee table before you pay. Help from the CIDB’s nine provincial offices is free.",
        ],
      },
      {
        title: "How long it takes",
        paragraphs: [
          "The CIDB says a grade 1 application takes 48 working hours to process. Grades 2 to 9 take up to 21 working days.",
          "A grade is valid for three years. After that you apply for renewal, and after six years you must show again that you meet the criteria for your grade.",
        ],
      },
      {
        title: "Common mistakes",
        steps: [
          "Paying a so-called CIDB agent. The CIDB doesn’t employ or endorse agents, and you remain accountable for everything submitted in your company’s name.",
          "Registering in a class of works that doesn’t match the tenders you want.",
          "Using a project awarded after 1 April 2021 that isn’t on the Register of Projects.",
          "Letting the grade lapse. A contractor that isn’t visible on the register is treated as suspended, lapsed or not registered.",
          "Overstating track record or turnover. The CIDB removes contractors from the register for misrepresentation.",
        ],
      },
    ],
    sources: [
      {
        title: "Overview of the Register of Contractors (CIDB)",
        url: "https://www.cidb.org.za/contractors/register-of-contractors/overview/",
      },
      {
        title: "Requirements for grading (CIDB)",
        url: "https://www.cidb.org.za/contractors/register-of-contractors/requirements-for-grading/",
      },
      { title: "Contractors (CIDB)", url: "https://www.cidb.org.za/contractors/" },
    ],
    related: ["csd-registration", "tender-response-checklist"],
  },
  {
    slug: "sbd-forms",
    title: "SBD 1, SBD 4 and SBD 6.1: the standard bidding forms explained",
    description:
      "What the standard bidding documents SBD 1, SBD 4 and SBD 6.1 ask for, and how to fill them in so your bid isn’t disqualified.",
    answer:
      "Most government tenders include standard bidding documents (SBD forms) that you fill in, sign and return with your bid. SBD 1 is the invitation to bid with your business and tax details, SBD 4 is your disclosure of conflicts of interest, and SBD 6.1 is where you claim preference points. Municipal tenders use matching forms numbered MBD.",
    published: "2026-12-11",
    updated: "2026-12-11",
    checked: "2026-12-11",
    sections: [
      {
        title: "SBD 1: invitation to bid",
        steps: [
          "Your business name, postal and street address, phone, cellphone and email.",
          "Your VAT registration number, if you have one.",
          "Your tax compliance status PIN or CSD supplier number.",
          "Whether you are the accredited South African representative for the goods or services, with proof if you are.",
          "Whether you are a foreign-based supplier. Foreign suppliers answer extra questions about tax residence in South Africa.",
          "Your total bid price, and your signature, the date and the capacity in which you sign, with proof that you may sign for the business.",
        ],
        paragraphs: [
          "Part B sets the terms for bidding. You must be registered on the CSD, late bids aren’t accepted, and each joint venture partner, consortium member and subcontractor must give its own proof of tax compliance. The form warns that leaving out any of the details may make the bid invalid.",
        ],
      },
      {
        title: "SBD 4: bidder’s disclosure",
        paragraphs: [
          "SBD 4 asks three questions. Is anyone in the business, such as a director, member, partner, trustee, shareholder or anyone with a controlling interest, employed by the state? Does the business, or anyone connected to it, have a relationship with someone employed by the buyer? Does anyone in the business have an interest in a related enterprise, whether or not it is bidding? If you answer yes, you give the details.",
          "By signing, you also declare that you prepared the bid on your own, without collusion with competitors, and had no improper contact with the buyer’s officials. A bid is disqualified if the disclosure isn’t true and complete. Suppliers on National Treasury’s Register for Tender Defaulters or List of Restricted Suppliers are disqualified automatically.",
        ],
      },
      {
        title: "SBD 6.1: preference points",
        paragraphs: [
          "Bids are scored on price and on specific goals. Up to R50 million, including all taxes, price counts for 80 points and specific goals for 20. Above R50 million it is 90 and 10. The buyer sets out the specific goals and the points for each in the tender.",
          "Write the number of points you claim next to each goal, rather than ticking it, and attach the proof the tender asks for, such as a B-BBEE certificate or sworn affidavit. Claiming points you aren’t entitled to can lead to disqualification, the buyer recovering its costs, cancellation of the contract, a ban from doing business with government for up to 10 years and criminal prosecution.",
        ],
      },
      {
        title: "What it costs",
        paragraphs: ["The forms are free. They come with the tender pack."],
      },
      {
        title: "How long it takes",
        paragraphs: [
          "SBD 1 and SBD 4 take a few minutes once your CSD and tax details are in order. Leave more time for SBD 6.1, because the proof for specific goals, such as a sworn affidavit, may need to be signed in front of a commissioner of oaths.",
        ],
      },
      {
        title: "Common mistakes",
        steps: [
          "Using a copy from another tender. Buyers adapt the forms, so fill in the ones in this tender pack.",
          "Answering no on SBD 4 when a director or shareholder works for government.",
          "Ticking goals on SBD 6.1 instead of writing the points, or claiming points without the proof.",
          "Leaving a form unsigned, or signing without proof of authority to sign for the business.",
        ],
      },
    ],
    sources: [
      {
        title: "SBD 1, SBD 4 and SBD 6.1 forms (NHBRC tender pack)",
        url: "https://nhbrc.org.za/wp-content/uploads/2026/03/SBD-FORMS_-1-4-and-6.1.pdf",
      },
      {
        title: "Preference points claim form, Preferential Procurement Regulations 2022 (Limpopo Provincial Government)",
        url: "https://www.limpopo.gov.za/wp-content/uploads/2024/04/Preference-points-claim-form-in-terms-of-the-Preferential-Procurement-Regulations-2022-.pdf",
      },
    ],
    related: ["bbbee-sworn-affidavit", "csd-registration"],
  },
  {
    slug: "bbbee-sworn-affidavit",
    title: "B-BBEE sworn affidavit for small businesses (EME and QSE)",
    description:
      "When a small business can use a B-BBEE sworn affidavit instead of a verification certificate, which level it gives you and how to sign it properly.",
    answer:
      "Under the generic B-BBEE codes, if your business had total revenue of R10 million or less in its last financial year, it is an exempted micro enterprise (EME) and can show its B-BBEE level with a sworn affidavit instead of a verification certificate. A qualifying small enterprise (QSE), with revenue between R10 million and R50 million, can use an affidavit if it is at least 51% black owned. The templates are free, and you sign the affidavit in front of a commissioner of oaths.",
    published: "2026-12-11",
    updated: "2026-12-11",
    checked: "2026-12-11",
    serviceSlug: "bbbee-affidavit",
    sections: [
      {
        title: "If your sector has its own code",
        paragraphs: [
          "Some sectors have their own B-BBEE code with different revenue limits. Under the tourism sector code, for example, a business is an EME below R5 million a year and a QSE between R5 million and R45 million. Check whether a sector code covers your business, and if it does, use its limits and its affidavit template.",
        ],
      },
      {
        title: "Which level you get",
        paragraphs: [
          "For an EME, black ownership sets the level: 100% black owned is Level 1 (135% procurement recognition), at least 51% is Level 2 (125%) and less than 51% is Level 4 (100%). A QSE that is 100% black owned is Level 1, and one that is at least 51% black owned is Level 2.",
        ],
      },
      {
        title: "What you need",
        steps: [
          "The right template for your size and, where it applies, your sector code. Construction, for example, has its own templates.",
          "Your total revenue for the latest financial year.",
          "Your ownership breakdown, including black, black female and black designated group ownership.",
          "Your CIPC registration details.",
          "A director, member or owner who is authorised to sign for the business.",
          "A commissioner of oaths who doesn’t work for, or have an interest in, your business.",
        ],
      },
      {
        title: "How to complete it",
        steps: [
          "Fill in the business name, registration number, financial year-end, total revenue and ownership percentages.",
          "Tick the one B-BBEE level that matches your ownership.",
          "Sign in front of the commissioner of oaths, who signs and dates it on the same day you do.",
          "Attach a copy to your bid where the tender asks for proof of B-BBEE status, usually with SBD 6.1.",
          "Note the expiry date. The affidavit is valid for 12 months from the date the commissioner signs it.",
        ],
      },
      {
        title: "Other ways to show your level",
        paragraphs: [
          "An EME can get a B-BBEE certificate from the CIPC instead. A business above R50 million, or a QSE that is less than 51% black owned, needs a verification certificate from a SANAS-accredited verification agency.",
        ],
      },
      {
        title: "What it costs",
        paragraphs: [
          "The templates are free to download. If you qualify for an affidavit, you don’t need to pay a verification agency.",
        ],
      },
      {
        title: "How long it takes",
        paragraphs: [
          "You can fill it in and have it commissioned on the same day. Plan to replace it every 12 months.",
        ],
      },
      {
        title: "Common mistakes",
        paragraphs: [
          "A buyer treats an affidavit that isn’t completed correctly as invalid, and you lose the preference points it supports.",
        ],
        steps: [
          "Different dates for your signature and the commissioner’s.",
          "Using a commissioner of oaths who works for, or has an interest in, your business.",
          "Submitting an affidavit that is more than 12 months old.",
          "Ticking a level that doesn’t match the ownership percentages you filled in.",
          "Paying for a B-BBEE certificate when you qualify for an affidavit. Outside the transport sector, the B-BBEE Commission has said that certificates issued to EMEs and to QSEs that are at least 51% black owned are not valid.",
          "Overstating black ownership. Misrepresenting B-BBEE status and fronting are criminal offences.",
        ],
      },
    ],
    sources: [
      {
        title: "Amended B-BBEE tourism sector code (gov.za, 26 November 2015)",
        url: "https://www.gov.za/news/media-statements/minister-rob-davies-gazettes-amended-b-bbee-tourism-sector-code-26-nov-2015",
      },
      {
        title: "BEE Commission sets the record straight (SAnews, 6 July 2018)",
        url: "https://www.sanews.gov.za/node/40005",
      },
      {
        title: "B-BBEE Exempted Micro Enterprise general affidavit (Western Cape Provincial Treasury)",
        url: "https://www.westerncape.gov.za/provincial-treasury/files/atoms/files/BBBEE%20Exempted%20Micro%20Enterprise%20General%20Affidavit.pdf",
      },
      {
        title: "B-BBEE Qualifying Small Enterprise general affidavit (Western Cape Provincial Treasury)",
        url: "https://www.westerncape.gov.za/provincial-treasury/files/atoms/files/BBBEE%20Qualifying%20Small%20Enterprise%20General%20Affidavit.pdf",
      },
      {
        title: "Guidance on completing QSE and EME affidavits (National Department of Health)",
        url: "https://www.health.gov.za/wp-content/uploads/2026/07/5.-HP01-2027TBI-Annexure_C_Guidance_QSE_EME_31-July-2026-1.pdf",
      },
      {
        title: "the dtic on invalid B-BBEE claims (gov.za, 14 October 2021)",
        url: "https://www.gov.za/news/media-statements/dtic-invalid-b-bbee-claims-14-oct-2021",
      },
    ],
    related: ["sbd-forms", "csd-registration"],
  },
]
/** Short labels for the footer; the guide pages carry the full titles. */
export const FOOTER_GUIDES = [
  ["csd-registration", "CSD registration"],
  ["tax-compliance-status-pin", "Tax compliance PIN"],
  ["cidb-registration", "CIDB registration"],
  ["sbd-forms", "SBD forms"],
  ["bbbee-sworn-affidavit", "B-BBEE sworn affidavit"],
  ["tender-response-checklist", "Tender response checklist"],
] as const

export function guidePath(slug: string) {
  return `/guides/${slug}`
}
export function findGuide(slug: string) {
  return GUIDES.find((guide) => guide.slug === slug)
}

// About 200 words a minute, rounded up, never below one minute.
export function guideReadingMinutes(guide: Guide) {
  const text = [
    guide.title,
    guide.answer ?? guide.description,
    ...guide.sections.flatMap((section) => [
      section.title,
      ...(section.paragraphs ?? []),
      ...(section.steps ?? []),
    ]),
  ].join(" ")
  return Math.max(1, Math.ceil(text.split(/\s+/).filter(Boolean).length / 200))
}

const guideDateFormat = new Intl.DateTimeFormat("en-ZA", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Africa/Johannesburg",
})

export function formatGuideDate(isoDate: string) {
  return guideDateFormat.format(new Date(`${isoDate}T12:00:00+02:00`))
}
