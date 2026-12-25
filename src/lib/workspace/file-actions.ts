import { addFile, removeFile, requestFile } from "@/harness"
import type { BidFile } from "./files"
type Failure = { ok: false; message: string }
export type BidFileResult = { ok: true; file: BidFile } | Failure
export type BidFileTicket = { ok: true; url: string; type: string } | Failure
export const requestBidFileUpload = async (_c: string, bidId: string, file: { id: string; name: string; size: number }): Promise<BidFileTicket> => requestFile(bidId, file)
export const addBidFile = async (_c: string, bidId: string, id: string, name: string): Promise<BidFileResult> => addFile(bidId, id, name)
export const renameBidFile = async (_c: string, _i: string, _n: string): Promise<BidFileResult> => ({ ok: false, message: "harness" })
export const removeBidFile = async (_c: string, id: string): Promise<{ ok: true } | Failure> => removeFile(id)
