"use client"

import { Field, FieldContent, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Switch } from "@/components/ui/switch"
import { setTheme, useTheme } from "@/hooks/use-theme"
import { SettingsPanel, SettingsSection } from "./settings-layout"

/** How OpenBids looks on this device. Changes apply at once; there is nothing to save. */
export function AppearanceSettings() {
  const theme = useTheme()

  return (
    <SettingsPanel title="Appearance" description="How OpenBids looks on this device.">
      <div className="max-w-xl space-y-8">
        <SettingsSection title="Theme" labelledBy="settings-appearance-theme">
          <FieldGroup className="gap-5">
            <Field orientation="horizontal" className="gap-6">
              <FieldContent>
                <FieldLabel htmlFor="appearance-dark" className="text-sm font-medium">
                  Dark mode
                </FieldLabel>
                <FieldDescription>Use a dark theme, easier on the eyes at night. OpenBids is light unless you turn this on.</FieldDescription>
              </FieldContent>
              <Switch id="appearance-dark" checked={theme === "dark"} onCheckedChange={(on) => setTheme(on ? "dark" : "light")} />
            </Field>
          </FieldGroup>
        </SettingsSection>
      </div>
    </SettingsPanel>
  )
}
