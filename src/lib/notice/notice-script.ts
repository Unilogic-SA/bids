export const HEIGHT_KEY = "openbids:notice-height"

// Runs before first paint, beside the shell hint, to keep the space of the
// notice this browser last showed, so the page doesn't jump when it arrives.
export const NOTICE_SCRIPT = `try{var h=+localStorage.getItem(${JSON.stringify(HEIGHT_KEY)});if(h>0)document.documentElement.style.setProperty("--notice-height",h+"px")}catch(e){}`
