/**
 * Light is the default for everyone. Dark is an opt-in kept on this device;
 * it does not follow the system preference. The `.dark` class on <html> is
 * what the theme tokens in globals.css key off.
 */
export type Theme = "light" | "dark"

export const THEME_KEY = "openbids:theme"
export const THEME_EVENT = "openbids:theme-change"

// Runs before first paint, beside the shell hint, so a saved dark choice never
// flashes light on load.
export const THEME_SCRIPT = `try{if(localStorage.getItem(${JSON.stringify(THEME_KEY)})==="dark"){var d=document.documentElement;d.classList.add("dark");d.style.colorScheme="dark"}}catch(e){}`
