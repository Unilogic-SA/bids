# OpenBids font assets

Inter (100–900, body and headings) and Geist Mono (100–900). Figtree was removed
on 29 November 2026 when preset `b1Zzra9z6` set headings to Inter. Downloaded on 21 October 2026 from Google Fonts'
official source distribution and compressed to WOFF2, retaining variable weights.
Subsets cover Latin/Latin Extended including African Latin letters, punctuation,
currencies and common mathematical symbols. Other scripts use browser fallback.

Since 13 December 2026 Inter is two files, split by letter: `inter-latin.woff2`
(English, Afrikaans, Sepedi š, common symbols) loads on every page, and
`inter-extended.woff2` (everything else) only where its letters appear. The
`unicode-range` values in `src/app/layout.tsx` match the files. Both keep the
weight and optical size axes, kerning and tabular numbers; the stylistic
alternates (ss01, cv01, zero and so on) were dropped because nothing uses them.

- https://github.com/google/fonts/blob/main/ofl/inter/Inter%5Bopsz%2Cwght%5D.ttf
- https://github.com/google/fonts/blob/main/ofl/geistmono/GeistMono%5Bwght%5D.ttf

The adjacent OFL files preserve the upstream license notices. These are font
assets; no Python or font-conversion dependency is required to build the app.
