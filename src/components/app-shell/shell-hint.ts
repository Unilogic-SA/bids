export const SHELL_HINT_KEY = "openbids:shell"

// Runs before first paint so a returning signed-in person sees the sidebar's
// space reserved instead of the public header jumping into the app shell.
// It only shapes layout; the account itself is always confirmed by the server.
export const SHELL_HINT_SCRIPT = `try{var d=document.documentElement;if(localStorage.getItem(${JSON.stringify(SHELL_HINT_KEY)})==="app"){d.dataset.shell="app";if(/(?:^|;\\s*)sidebar_state=false/.test(document.cookie))d.dataset.sidebar="collapsed"}}catch(e){}`
