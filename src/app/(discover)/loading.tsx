import { DiscoverSkeleton } from "@/components/discover-skeleton"
// Discover sits in its own route group so this covers only "/". At the top of
// src/app it wrapped every route, and each page opened with a list of tenders.
export default function Loading() { return <DiscoverSkeleton /> }
