self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
const receipt=(data,kind)=>fetch('/api/extensions/web-notifications/receipt',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:data.id,receipt:data.receipt,kind})}).catch(()=>{});
self.addEventListener('push',event=>event.waitUntil((async()=>{
 let data;try{data=event.data.json();}catch{return;}
 const url=new URL(data.url,self.location.origin);if(url.origin!==self.location.origin)return;
 await self.registration.showNotification(String(data.title||'chill-agent').slice(0,120),{body:String(data.body||'').slice(0,400),icon:'/extensions/web-notifications/icon-192.png',badge:'/extensions/web-notifications/icon-192.png',tag:data.id,data:{...data,url:url.href}});
 await receipt(data,'received');
})()));
// A tab's address, as the worker sees it, is the one its page was loaded at;
// moving inside the Web does not change it. So ask each tab which Goal it
// shows now. A tab that does not answer in time, such as one still on a page
// from before an update, is judged by that address.
const goalOf=hash=>/^#\/goal\/([1-9][0-9]*)/.exec(hash||'')?.[1];
const ask=client=>new Promise(resolve=>{
 const channel=new MessageChannel(),timer=setTimeout(()=>resolve(null),300);
 channel.port1.onmessage=event=>{clearTimeout(timer);resolve(event.data);};
 try{client.postMessage({type:'chill-where'},[channel.port2]);}catch{clearTimeout(timer);resolve(null);}
});
// Open the Goal in a tab of the same Root: one already showing that Goal, else
// the one used last; else a tab showing no Goal, such as the Goal list. With
// none, open a new tab rather than replace another Root's page.
async function openGoal(data){
 const url=new URL(data.url,self.location.origin);if(url.origin!==self.location.origin)return false;
 const tree=new Set((Array.isArray(data.goalIds)?data.goalIds:[]).map(String)),goalId=goalOf(url.hash);
 const tabs=(await self.clients.matchAll({type:'window',includeUncontrolled:true})).filter(c=>new URL(c.url).origin===url.origin);
 const answers=await Promise.all(tabs.map(ask)),shown=tabs.map((c,i)=>goalOf(typeof answers[i]?.hash==='string'?answers[i].hash:new URL(c.url).hash));
 const pick=test=>tabs[shown.findIndex(test)];
 const tab=pick(g=>g===goalId)||pick(g=>tree.has(g))||pick(g=>!g);
 if(tab){tab.postMessage({type:'chill-open',url:url.href});await tab.focus();}else await self.clients.openWindow(url.href);
 return true;
}
self.addEventListener('notificationclick',event=>{
 event.notification.close();const data=event.notification.data;
 event.waitUntil(openGoal(data).then(opened=>opened&&receipt(data,'clicked')));
});
