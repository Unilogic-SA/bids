"use client"

import { useFormStatus } from "react-dom"
import { Spinner } from "@/components/ui/spinner"
import type { Ref } from "react"
import { IconSearch } from "@tabler/icons-react"
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group"

export function TenderSearchInput({ id, defaultValue, label, inputRef }: {
  id: string
  defaultValue?: string
  label?: string
  inputRef?: Ref<HTMLInputElement>
}) {
  const { pending } = useFormStatus()
  return <InputGroup>
    <InputGroupInput
      ref={inputRef}
      id={id}
      name="q"
      type="search"
      aria-label={label}
      defaultValue={defaultValue || ""}
      placeholder="Search tenders"
      maxLength={100}
      autoComplete="off"
      enterKeyHint="search"
    />
    <InputGroupAddon className="has-[>button]:-ml-1">
      <InputGroupButton
        aria-label="Search tenders"
        size="icon-xs"
        type="submit"
        disabled={pending}
      >
        {pending ? <Spinner aria-label="Searching tenders" /> : <IconSearch />}
      </InputGroupButton>
    </InputGroupAddon>
  </InputGroup>
}
