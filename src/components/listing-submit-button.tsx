"use client"
import { useFormStatus } from "react-dom"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
export function ListingSubmitButton({ size }: { size?: "sm" }) {
  const { pending } = useFormStatus()
  return <Button size={size} type="submit" disabled={pending}>
    {pending ? <Spinner aria-label="Searching tenders" /> : null}
    {pending ? "Searching…" : "Apply"}
  </Button>
}
