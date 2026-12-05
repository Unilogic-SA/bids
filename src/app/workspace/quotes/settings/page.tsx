import { redirect } from "next/navigation"

/** Quote settings live in the settings dialog; old links open it over the quotes list. */
export default function QuoteSettingsRoute() {
  redirect("/workspace/quotes?settings=quotes")
}
