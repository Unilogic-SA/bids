import { emailParagraph, escapeHtml, transactionalEmail } from "@/lib/email/transactional-layout"
import { formatSaPhone } from "./request"

const EMAIL = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/

/** SERVICES_INBOX: one or more addresses, separated by commas, semicolons or spaces. */
export function servicesInbox(value = process.env.SERVICES_INBOX) {
  return [...new Set((value ?? "").split(/[\s,;]+/).map((item) => item.trim()).filter((item) => EMAIL.test(item)))]
}

/** The sender for service emails: SERVICES_FROM, else the existing transactional sender. */
export function servicesFrom() {
  return process.env.SERVICES_FROM || process.env.WORKSPACE_INVITE_FROM || ""
}

export type ServiceRequestEmailInput = {
  id: string
  serviceName: string
  priceLabel: string
  contactName: string
  phone: string
  companyName: string
  note: string
  customerEmail: string
  createdAt: Date
  adminUrl: string
  serviceUrl: string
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
    ["Service", `${input.serviceName} (${input.priceLabel})`],
    ["Name", input.contactName],
    ["Phone", formatSaPhone(input.phone)],
    ["Company", input.companyName || "Not given"],
    ["Email", input.customerEmail],
    ["Note", input.note || "None"],
    ["Received", time(input.createdAt)],
  ]
  return {
    subject: `New request: ${input.serviceName}`,
    text: `New request: ${input.serviceName}\n\n${rows.map(([label, value]) => `${label}: ${value}`).join("\n")}\n\nOpen in admin: ${input.adminUrl}`,
    html: transactionalEmail({
      title: `New request: ${escapeHtml(input.serviceName)}`,
      body: `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px;border-collapse:collapse;">${detailRows(rows)}</table>`,
      action: "Open in admin",
      href: escapeHtml(input.adminUrl),
      reassurance: "Reply to this email to write to the customer. We promised a reply within one working day.",
    }),
  }
}

export function customerRequestEmail(input: ServiceRequestEmailInput) {
  const steps = [
    "We'll contact you within one working day to check what you need.",
    "We'll tell you which documents to send and anything you need first.",
    "We submit the application and email you the result.",
  ]
  return {
    subject: `We've got your ${input.serviceName} request`,
    text: `Hi ${input.contactName},\n\nThanks for your ${input.serviceName} request.\n\n${steps.map((step, index) => `${index + 1}. ${step}`).join("\n")}\n\nNo payment has been taken.\n\n${input.serviceUrl}`,
    html: transactionalEmail({
      title: `We've got your ${escapeHtml(input.serviceName)} request`,
      body:
        emailParagraph(`Hi ${escapeHtml(input.contactName)}, thanks for your request. Here's what happens next:`) +
        `<ol style="margin:0 0 20px;padding-left:22px;color:#404040;font-size:16px;line-height:1.6;">${steps.map((step) => `<li style="margin:0 0 8px;">${escapeHtml(step)}</li>`).join("")}</ol>`,
      action: "View the service",
      href: escapeHtml(input.serviceUrl),
      reassurance: "No payment has been taken. We confirm what you need before anything is charged.",
    }),
  }
}

export function requestCompleteEmail(input: Pick<ServiceRequestEmailInput, "serviceName" | "contactName" | "serviceUrl">) {
  return {
    subject: `Your ${input.serviceName} request is complete`,
    text: `Hi ${input.contactName},\n\nYour ${input.serviceName} request is complete. Thanks for using OpenBids.\n\n${input.serviceUrl}`,
    html: transactionalEmail({
      title: "Your request is complete",
      body: emailParagraph(
        `Hi ${escapeHtml(input.contactName)}, your <strong style="font-weight:600;color:#171717;">${escapeHtml(input.serviceName)}</strong> request is complete.`
      ),
      action: "View services",
      href: escapeHtml(input.serviceUrl),
      reassurance: "Thanks for using OpenBids. If anything looks wrong, reply to this email and we'll sort it out.",
    }),
  }
}
