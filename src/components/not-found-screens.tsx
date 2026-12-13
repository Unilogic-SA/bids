"use client"

import dynamic from "next/dynamic"

// Next.js sends every page's "not found" screens along with the page. As server
// components that put two more copies of the footer in each page's data, for
// screens almost nobody sees. From here, only a reference travels, and the
// screens load when one is shown. The server still renders a real 404 in full.
export const NotFoundScreen = dynamic(() => import("./not-found-panel").then((module) => module.NotFoundPanel))
export const TenderNotFoundScreen = dynamic(() => import("./tender-not-found").then((module) => module.TenderNotFound))
