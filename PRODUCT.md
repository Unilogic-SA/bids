# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Supplier bid teams finding public tenders and preparing their organisation’s
responses (confirmed by the owner during Workspace refinement, 15 October 2026).

## Product Purpose

OpenBids helps users discover South African public tenders, save opportunities,
prepare responses and track bids through their lifecycle. Workspace success means
finding the relevant bid, seeing its deadline and preparation state, and safely
updating the next step.

## Operating Context

Tender titles, buyer names, references, official deadlines and compulsory briefings
are procurement context. Dates are presented in South African Standard Time.
Workspace has one list view on every screen, with stage chips that filter it,
stage changes, to-dos that each team writes itself, submission records, outcomes
and archived records. Active, Done and Archived switch which bids the list shows,
so done and archived bids are reachable again. Submission happens outside
OpenBids; recording submission must not imply that OpenBids delivered a bid.

## Capabilities and Constraints

Preserve search, stage/week filters, bulk selection/editing, to-do saving and
error recovery. There is no board view and no drag-and-drop. The old
record-status selector stays removed; the Active, Done and Archived control
replaces it. Each to-do is its own record and saves on its own as it changes,
so teammates editing different to-dos never overwrite each other. Wait for
to-do saves before closing or navigating; a failed save puts that to-do back
and says so inline, without a discard-confirmation dialog. A bid holds at most
50 to-dos. A to-do is a name, at most one assignee from the workspace and an
optional due date, nothing more. The assignee control is hidden in a one-person
workspace. Due dates are SAST calendar days; quick picks are Today, Tomorrow and
Day before closing, a date after closing is allowed with a warning, and overdue
open to-dos show in the destructive colour. The bid list shows open to-dos, the
next due date and up to three assignees; phones show only the next due date.
A second tab on Bids, "My to-dos" (just "To-dos" in a one-person workspace,
where unassigned to-dos count as yours), lists every open to-do assigned to you
on active bids, grouped Overdue, Today, This week (to Sunday), Later and No date
in SAST, at most 200. Ticking one fades it out with an Undo toast, and the bid
title opens the same bid modal. The tab lives in the URL as `?tab=todos`.
The Calendar tab answers one question: which of my tenders have something on this
day? It shows the closing and briefing dates of the active bids in the workspace,
and public holidays, all in SAST. It is one month and, beside or under it, the
chosen day and no other; there are no other views and no filters. Phones show dots
in the days, wider screens the names. An empty day says so, links to Bids and
points to the next date still to come. To-dos live in Bids, not here. The calendar
keeps no dates of its own, and tender dates are the buyer's, so nothing on it is
dragged.
Bids does not repeat the week ahead.
The bell tells you when someone else assigns you a to-do (with their name),
and from the day one of your to-dos is due until you tick it off. Tapping a due
to-do opens My to-dos; an assignment opens the bid. Settings > Notifications
has one switch for both, on by default.
On phones the Bids header is two rows at most: search with one Filters button
(a Drawer holding Active/Done/Archived and Closing this week, with the active
count on the button), then the stage chips. A bid whose deadline passed without
a recorded submission offers Record submission and Archive on its row and in
its modal. Phone tap targets are at least 44px. Desktop preparation
uses shadcn Dialog; mobile uses Drawer, whose fixed header keeps the title and
stage menu in view. No note-taking functionality. Every bid
starts with an empty to-do list: OpenBids adds no default or suggested to-dos,
because each company works its own way. A compulsory briefing is marked attended
on the bid itself, not as a to-do.

The existing Next.js/React/TypeScript application uses shadcn/ui and Supabase.
UI refinement must not change schemas, RLS or authentication or add product
features. No pricing, adoption or performance claims are established here.

## Brand Commitments

Preserve OpenBids’ name and shadcn conventions. The visual system (colour, type,
radius, density) comes from the owner's shadcn preset `b1Zzra9z6`, applied on
29 November 2026: Mira style, blue, Inter; see DESIGN.md.
The owner requests restraint and precision inspired by Linear, Vercel and Notion,
without copying their branding. Voice is concise, practical and professional.

## Evidence on Hand

Repository evidence: README.md, AGENTS.md, docs/ai/frontend.md,
src/app/globals.css, src/app/layout.tsx and src/components/workspace/.
Product capabilities above are grounded in the existing implementation and the
owner’s task. QA captures use explicitly synthetic procurement data.

## Product Principles

- Make deadlines and preparation state easy to scan.
- Preserve user work and explain recovery when an update fails.
- Reduce presentation complexity without removing capabilities.
- Distinguish official tender information from user-recorded preparation.

## Accessibility & Inclusion

Preserve keyboard operation, labelled controls, visible focus, responsive layouts
and explicit state/error feedback. Mobile web remains the web platform.
