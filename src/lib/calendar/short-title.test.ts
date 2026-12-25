import assert from "node:assert/strict"
import test from "node:test"
import { shortTitle } from "./short-title"

test("a tender's name on the month says what it is for, not how it is bought", () => {
  for (const [title, short] of [
    ["Appointment of a service provider for the provision of cloud hosting services for sixty (60) months", "Cloud hosting services for sixty (60) months"],
    ["The appointment of a service provider for information security specialist", "Information security specialist"],
    ["Appointment of a service provider for the supply, installation and maintenance of an enterprise ip-pbx platform", "Enterprise ip-pbx platform"],
    ["Appointment of a Panel of Five (5) Service Providers for Supply and Delivery of Laptops", "Laptops"],
    ["Panel of three (03) service providers for supply and delivery of computer equipment", "Computer equipment"],
    ["Re-advertisement: Appointment of a service provider to supply and deliver laptops", "Laptops"],
    ["Request for quotation: Procurement of a CRM platform", "CRM platform"],
    ["REQUEST FOR PROPOSAL (RFP) - PROVISION OF REGISTRY SERVICES", "REGISTRY SERVICES"],
    ["Invitation to bid for the procurement of fifty (50) desktops", "Fifty (50) desktops"],
    ["Invitation for open tender for the supply and delivery of laptops", "Laptops"],
    ["Tenders are hereby invited for the appointment of a suitably experienced service provider to redesign the website", "Redesign the website"],
    ["Request for potential service providers to submit a quotation to abcd for a phone system", "Phone system"],
    ["Appointment of a panel of ICT service providers for a period of three years", "Panel of ICT service providers for a period of three years"],
    ["Appointment of a service provider for the period of 36 months: cleaning", "Service provider for the period of 36 months: cleaning"],
    ["Appointment of a service provider for three (3) years for cleaning", "Service provider for three (3) years for cleaning"],
    ["Appointment of contractors for road repairs", "Contractors for road repairs"],
    ["Supply, deliver, install, and support a cybersecurity solution", "Cybersecurity solution"]
  ])
    assert.equal(shortTitle(title), short)
})

test("a name that says what it is for stays as it is", () => {
  for (const title of ["Supply chain management system", "Support services for libraries", "Computer lifecycle management", "RFQ 12/2026", "Delivery vehicles", "Provision of a", "Service desk update"]) assert.equal(shortTitle(title), title)
})
