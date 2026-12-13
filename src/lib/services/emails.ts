import { emailParagraph, escapeHtml, transactionalEmail } from "@/lib/email/transactional-layout"
import { inSentence } from "./catalogue"

const EMAIL = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/

/** SERVICES_INBOX: one or more addresses, separated by commas, semicolons or spaces. */
export function servicesInbox(value = process.env.SERVICES_INBOX) {
  return [...new Set((value ?? "").split(/[\s,;]+/).map((item) => item.trim()).filter((item) => EMAIL.test(item)))]
}

/** The sender for service emails: SERVICES_FROM, else the existing transactional sender. */
export function servicesFrom() {
  return process.env.SERVICES_FROM || process.env.WORKSPACE_INVITE_FROM || ""
}

/** The conversation lives in the app, so every email points there and none asks for a reply. */
const IN_APP = "Please answer in OpenBids, so everything about this request stays in one place. Replies to this email aren't read."

type About = { serviceName: string; contactName: string; url: string }

export type ServiceRequestEmailInput = {
  serviceName: string
  contactName: string
  companyName: string
  customerEmail: string
  /** What they asked for, as label and value. */
  answers: [string, string][]
  note: string
  createdAt: Date
  adminUrl: string
  spaceUrl: string
}

const time = (date: Date) =>
  new Intl.DateTimeFormat("en-ZA", {
    timeZone: "Africa/Johannesburg",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date)

function detailRows(rows: [string, string][]) {
  return rows
    .map(
      ([label, value]) =>
        `<tr><td style="padding:6px 16px 6px 0;color:#666666;font-size:14px;line-height:20px;vertical-align:top;white-space:nowrap;">${escapeHtml(label)}</td><td style="padding:6px 0;color:#171717;font-size:14px;line-height:20px;overflow-wrap:anywhere;word-break:break-word;">${escapeHtml(value).replace(/\n/g, "<br>")}</td></tr>`
    )
    .join("")
}

export function teamRequestEmail(input: ServiceRequestEmailInput) {
  const rows: [string, string][] = [
    ["Service", input.serviceName],
    ["Name", input.contactName],
    ["Business", input.companyName || "Not given"],
    ["Email", input.customerEmail],
    ...input.answers,
    ["Note", input.note || "None"],
    ["Received", time(input.createdAt)],
  ]
  return {
    subject: `New request: ${input.serviceName}`,
    text: `New request: ${input.serviceName}\n\n${rows.map(([label, value]) => `${label}: ${value}`).join("\n")}\n\nOpen and reply: ${input.adminUrl}`,
    html: transactionalEmail({
      title: `New request: ${escapeHtml(input.serviceName)}`,
      body: `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px;border-collapse:collapse;">${detailRows(rows)}</table>`,
      action: "Open and reply",
      href: escapeHtml(input.adminUrl),
      reassurance: "We promised a reply within one working day. Reply from the request in admin; replies to this email don't reach the customer.",
    }),
  }
}

export function customerRequestEmail(input: Pick<ServiceRequestEmailInput, "serviceName" | "contactName" | "spaceUrl">) {
  const steps = [
    "We read your request and reply in OpenBids within one working day.",
    "If we need documents or more detail, we ask you there.",
    "You get a quote before any work starts.",
  ]
  const name = inSentence(input.serviceName)
  return {
    subject: `We've got your ${name} request`,
    text: `Hi ${input.contactName},\n\nThanks for your ${name} request.\n\n${steps.map((step, index) => `${index + 1}. ${step}`).join("\n")}\n\nNo payment has been taken.\n\nOpen your request: ${input.spaceUrl}\n\n${IN_APP}`,
    html: transactionalEmail({
      title: `We've got your ${escapeHtml(name)} request`,
      body:
        emailParagraph(`Hi ${escapeHtml(input.contactName)}, thanks for your request. Here's what happens next:`) +
        `<ol style="margin:0 0 20px;padding-left:22px;color:#404040;font-size:16px;line-height:1.6;">${steps.map((step) => `<li style="margin:0 0 8px;">${escapeHtml(step)}</li>`).join("")}</ol>`,
      action: "Open your request",
      href: escapeHtml(input.spaceUrl),
      reassurance: `No payment has been taken. ${IN_APP}`,
    }),
  }
}

const strong = (value: string) => `<strong style="font-weight:600;color:#171717;">${escapeHtml(value)}</strong>`

/** The shape every short "something new" email shares. */
function nudge(input: About, words: { subject: string; title: string; line: (service: string) => string; action: string }) {
  return {
    subject: words.subject,
    text: `Hi ${input.contactName},\n\n${words.line(inSentence(input.serviceName))}\n\n${words.action}: ${input.url}\n\n${IN_APP}`,
    html: transactionalEmail({
      title: escapeHtml(words.title),
      body: emailParagraph(`Hi ${escapeHtml(input.contactName)}, ${words.line(strong(inSentence(input.serviceName))).replace(/^./, (first) => first.toLowerCase())}`),
      action: words.action,
      href: escapeHtml(input.url),
      reassurance: IN_APP,
    }),
  }
}

export const customerMessageEmail = (input: About) =>
  nudge(input, {
    subject: `New message about your ${inSentence(input.serviceName)} request`,
    title: "You have a new message",
    line: (service) => `There's a new message about your ${service} request.`,
    action: "Read and reply",
  })

export const customerQuoteEmail = (input: About) =>
  nudge(input, {
    subject: `Your ${inSentence(input.serviceName)} quote is ready`,
    title: "Your quote is ready",
    line: (service) => `Your quote for ${service} is ready. Work starts as soon as you accept it.`,
    action: "See the quote",
  })

export const requestCompleteEmail = (input: About) =>
  nudge(input, {
    subject: `Your ${inSentence(input.serviceName)} request is done`,
    title: "Your request is done",
    line: (service) => `Your ${service} request is done. Everything we worked on is still in OpenBids.`,
    action: "Open your request",
  })

export function teamMessageEmail(input: About & { companyName: string }) {
  const who = input.companyName ? `${input.contactName} (${input.companyName})` : input.contactName
  return {
    subject: `New message from ${input.contactName}`,
    text: `${who} wrote about their ${inSentence(input.serviceName)} request.\n\nOpen and reply: ${input.url}`,
    html: transactionalEmail({
      title: "New message",
      body: emailParagraph(`${strong(who)} wrote about their ${strong(inSentence(input.serviceName))} request.`),
      action: "Open and reply",
      href: escapeHtml(input.url),
      reassurance: "You get one email until you've read the conversation.",
    }),
  }
}
