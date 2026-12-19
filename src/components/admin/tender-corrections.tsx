"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  correctTender,
  hideTender,
  unhideTender,
} from "@/lib/admin/tender-actions";
import { PROVINCES } from "@/lib/admin/tenders-rules";

// Radix Select keeps "" for "nothing picked", so "use the source" needs its own value.
const FROM_SOURCE = "__source__";

type Props = {
  ocid: string;
  hidden: boolean;
  province: string | null;
  industry: string | null;
  sourceProvince: string | null;
  sourceIndustry: string | null;
  industries: string[];
};

export function TenderCorrections({
  ocid,
  hidden,
  province,
  industry,
  sourceProvince,
  sourceIndustry,
  industries,
}: Props) {
  const router = useRouter();
  const [provinceFix, setProvinceFix] = useState(province ?? "");
  const [industryFix, setIndustryFix] = useState(industry ?? "");
  const [reason, setReason] = useState("");
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const run = (
    work: () => Promise<{ ok: boolean; message?: string }>,
    done: string,
  ) =>
    startTransition(async () => {
      const result = await work();
      setMessage(
        result.ok
          ? done
          : (result.message ?? "The change wasn't saved. Try again."),
      );
      if (result.ok) {
        setOpen(false);
        setReason("");
        router.refresh();
      }
    });

  const unchanged =
    provinceFix === (province ?? "") && industryFix === (industry ?? "");

  return (
    <section
      className="flex flex-col gap-4"
      aria-labelledby="corrections-heading"
    >
      <h3 id="corrections-heading" className="text-lg font-semibold">
        Corrections
      </h3>

      <div className="flex flex-col gap-2">
        {hidden ? (
          <div>
            <Button
              type="button"
              disabled={pending}
              onClick={() =>
                run(
                  () => unhideTender({ ocid }),
                  "The notice is back on public pages. Cached pages catch up within 15 minutes.",
                )
              }
            >
              Show on public pages
            </Button>
          </div>
        ) : (
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button
                type="button"
                variant="destructive"
                className="self-start"
              >
                Hide this notice
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Hide this notice?</DialogTitle>
                <DialogDescription>
                  It leaves search, collection and buyer pages and the sitemap,
                  and its page shows as not found. Workspaces that saved it keep
                  it. The next sync keeps it hidden.
                </DialogDescription>
              </DialogHeader>
              <div className="flex flex-col gap-2">
                <Label htmlFor="hide-reason">Reason, for the log</Label>
                <Textarea
                  id="hide-reason"
                  value={reason}
                  maxLength={500}
                  onChange={(event) => setReason(event.target.value)}
                  placeholder="For example, a duplicate of another notice"
                />
              </div>
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setOpen(false)}
                >
                  Keep it
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  disabled={pending}
                  onClick={() =>
                    run(
                      () => hideTender({ ocid, reason }),
                      "Hidden. Cached pages catch up within 15 minutes.",
                    )
                  }
                >
                  Hide notice
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}
      </div>

      <form
        className="flex max-w-xl flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          run(
            () =>
              correctTender({
                ocid,
                province: provinceFix as (typeof PROVINCES)[number] | "",
                industry: industryFix,
                reason,
              }),
            "Saved. The next sync keeps it.",
          );
        }}
      >
        <div className="flex flex-col gap-2">
          <Label htmlFor="fix-province">Province</Label>
          <Select
            value={provinceFix || FROM_SOURCE}
            onValueChange={(value) =>
              setProvinceFix(value === FROM_SOURCE ? "" : value)
            }
          >
            <SelectTrigger id="fix-province" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={FROM_SOURCE}>
                Use the source&apos;s value
                {sourceProvince ? ` (${sourceProvince})` : ""}
              </SelectItem>
              {PROVINCES.map((value) => (
                <SelectItem key={value} value={value}>
                  {value}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="fix-industry">Industry</Label>
          <Select
            value={industryFix || FROM_SOURCE}
            onValueChange={(value) =>
              setIndustryFix(value === FROM_SOURCE ? "" : value)
            }
          >
            <SelectTrigger id="fix-industry" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={FROM_SOURCE}>
                Use the source&apos;s value
                {sourceIndustry ? ` (${sourceIndustry})` : ""}
              </SelectItem>
              {industries.map((value) => (
                <SelectItem key={value} value={value}>
                  {value}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Button type="submit" disabled={pending || unchanged}>
            Save correction
          </Button>
        </div>
      </form>

      {message ? (
        <p role="status" className="text-sm text-muted-foreground">
          {message}
        </p>
      ) : null}
    </section>
  );
}
