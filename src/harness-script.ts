// TEMPORARY: made-up account and counts for looking at the bell on the Preview. Removed before merge.
export const HARNESS_SCRIPT = `(function(){
var q=new URLSearchParams(location.search);if(!q.has("bell"))return;
var n=Number(q.get("bell")),look=q.get("look")||"new",dark=q.get("dark")==="1";
var ws={id:"00000000-0000-4000-8000-000000000001",name:"Example Workspace",role:"owner",quotesEnabled:true};
var session={status:"signed-in",user:{id:"00000000-0000-4000-8000-0000000000aa",email:"sam@example.com"},profile:{displayName:"Sam Example",avatarUrl:null},workspace:ws,workspaces:[ws],invitationsEnabled:false};
var json=function(b){return Promise.resolve(new Response(JSON.stringify(b),{status:200,headers:{"Content-Type":"application/json"}}))};
var real=window.fetch.bind(window);
window.fetch=function(input,init){var u=new URL(typeof input==="string"?input:input.url||String(input),location.href);
if(u.origin!==location.origin)return real(input,init);
if(u.pathname==="/api/account/session")return json(session);
if(u.pathname==="/api/activity"){if(init&&init.method==="POST"){n=0;return json({})}
if(u.searchParams.get("view")==="count")return json({unread:n,services:0});
return json({items:[],total:0,unread:n,page:1,asOf:new Date().toISOString(),preferences:{changes:true,cancellations:true,reminders:true,briefings:true,todos:true,leadHours:24}})}
if(u.pathname==="/api/workspace")return json({items:[],total:0,page:1});
return real(input,init)};
if(dark)new MutationObserver(function(){if(!document.documentElement.classList.contains("dark"))document.documentElement.classList.add("dark")}).observe(document.documentElement,{attributes:true}),document.documentElement.classList.add("dark");
var b="header button[aria-label^=Notifications]>span[aria-hidden]";
var css={old:b+"{left:auto!important;right:-4px!important;height:16px!important;min-width:16px!important;padding:0 4px!important;font-size:10px!important;box-shadow:0 0 0 2px var(--sidebar)!important}",
mid:b+"{height:16px!important;min-width:16px!important;font-size:10px!important}"}[look];
if(look.slice(0,2)==="v_"){var v=look.slice(2).split("_").map(Number);css=b+"{top:"+v[0]+"px!important;left:"+v[1]+"px!important;right:auto!important;box-shadow:0 0 0 "+v[2]+"px var(--card)!important;height:"+v[3]+"px!important;min-width:"+v[3]+"px!important;font-size:"+v[4]+"px!important;padding:0 "+v[5]+"px!important}"+(v[6]?"header button[aria-label^=Notifications]>svg{width:"+v[6]+"px!important;height:"+v[6]+"px!important}":"")}
css=(css||"")+"html{scrollbar-width:none;scrollbar-gutter:auto!important}[aria-label='Optional Google analytics']{display:none!important}";
if(css){var s=document.createElement("style");s.textContent=css;document.head.appendChild(s)}
})();`
