import * as XLSXModule from "../vendor/xlsx.mjs";
const XLSX = XLSXModule;

const source = window.workbookData;
const defaults = window.planningDefaults;
const root = document.querySelector("#root");
root.dataset.xlsxVersion = XLSX.version || "loaded";
const money = new Intl.NumberFormat("en-US", { style:"currency", currency:"USD", maximumFractionDigits:0 });
const uid = prefix => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2,7)}`;
const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;" })[c]);
const clone = value => JSON.parse(JSON.stringify(value));
let stored = {}; try { stored = JSON.parse(localStorage.getItem("wedding-planner-v2") || "{}"); } catch {}
const planParam = new URLSearchParams(location.search).get("plan");
const planId = /^[a-f0-9-]{32,64}$/i.test(planParam||"") ? planParam : localStorage.getItem("wedding-planner-plan-id") || crypto.randomUUID();
localStorage.setItem("wedding-planner-plan-id", planId);
if(planParam!==planId){const url=new URL(location.href);url.searchParams.set("plan",planId);history.replaceState(null,"",url);}
let state = {
  active:"Dashboard", modal:null, venueDetail:null, venueQuery:"", venueFit:"All", venueModel:"All",
  assumptions:{ ...source.assumptions, ...(stored.assumptions || {}) },
  venueEdits:stored.venueEdits || {}, manualVenues:stored.manualVenues || [],
  planning:{ ...clone(defaults), ...(stored.planning || {}) },
  syncStatus:"Connecting to cloud", lastCloudSave:null
};
const persistedState = () => ({ assumptions:state.assumptions, venueEdits:state.venueEdits, manualVenues:state.manualVenues, planning:state.planning });
let cloudReady=false, cloudTimer=null;
const save = () => {
  localStorage.setItem("wedding-planner-v2", JSON.stringify(persistedState()));
  if(cloudReady){state.syncStatus="Saving to cloud";clearTimeout(cloudTimer);cloudTimer=setTimeout(saveCloud,450);}
};
async function saveCloud(){
  try{
    const response=await fetch(`/api/planner-state/${planId}`,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({state:persistedState()})});
    if(!response.ok)throw new Error("Cloud save failed");
    const result=await response.json();state.syncStatus="Saved to cloud";state.lastCloudSave=result.updated_at;
  }catch{state.syncStatus="Saved locally; cloud unavailable";}
  if(state.active==="Settings")render();
}
async function initializeCloud(){
  try{
    const response=await fetch(`/api/planner-state/${planId}`);
    if(response.ok){
      const remote=await response.json(), data=remote.state||{};
      state.assumptions={...source.assumptions,...(data.assumptions||{})};state.venueEdits=data.venueEdits||{};state.manualVenues=data.manualVenues||[];state.planning={...clone(defaults),...(data.planning||{})};
      localStorage.setItem("wedding-planner-v2",JSON.stringify(persistedState()));state.lastCloudSave=remote.updated_at;
    } else if(response.status===404) await saveCloud();
    else throw new Error("Cloud load failed");
    state.syncStatus="Saved to cloud";cloudReady=true;render();
  }catch{state.syncStatus="Using local storage; cloud unavailable";cloudReady=true;render();}
}
const nav = ["Dashboard","Budget","Tasks","Venues","Vendors","Guests","Seating","Schedule","Notes","Imports","Settings"];
const icons = {Dashboard:"D",Budget:"B",Tasks:"T",Venues:"V",Vendors:"P",Guests:"G",Seating:"S",Schedule:"L",Notes:"N",Settings:"C"};
const fields = {
  venue:[["name","Venue name","text"],["location","Location","text"],["drive","Drive time","text"],["style","Style","text"],["model","Venue model","text"],["capacity","Max seated","number"],["baseCost","Venue / rental cost","number"],["perPerson","Food per person","number"],["barPerPerson","Bar per person","number"],["ceremonyCost","Ceremony cost","number"],["floralCost","Florals","number"],["decorCost","Decor","number"],["rentalCost","Additional rentals","number"],["serviceFees","Service / admin fees","number"],["taxRate","Tax rate (%)","number"],["extraFees","Other costs","number"],["suite","Getting-ready space","text"],["pricingNotes","Pricing and research notes","textarea"],["sourceLink","Source link","url"]],
  budget:[["category","Category","text"],["vendor","Vendor","text"],["estimated","Estimated","number"],["actual","Actual / contracted","number"],["paid","Paid","number"],["due","Next payment due","date"],["notes","Notes","textarea"]],
  task:[["title","Task","text"],["category","Category","text"],["due","Due date","date"],["status","Status","select:Not started|In progress|Waiting|Done"],["owner","Owner","text"],["priority","Priority","select:High|Medium|Low"]],
  vendor:[["category","Vendor type","text"],["name","Name","text"],["contact","Contact details","text"],["status","Status","select:Researching|Contacted|Quote received|Booked|Passed"],["estimate","Estimate","number"],["paid","Paid","number"],["notes","Notes","textarea"]],
  guest:[["name","Guest name","text"],["household","Household","text"],["side","Side / group","text"],["email","Email","email"],["rsvp","RSVP","select:Not sent|Invited|Attending|Declined"],["meal","Meal choice","text"],["table","Table","text"],["notes","Notes","textarea"]],
  table:[["name","Table name","text"],["seats","Seats","number"]],
  schedule:[["time","Time","time"],["title","Event","text"],["owner","Owner","text"],["location","Location","text"]],
  note:[["title","Title","text"],["category","Category","text"],["body","Note","textarea"]]
};
const titles = {Dashboard:["Wedding dashboard","Everything, gently in one place."],Budget:["Wedding budget","Plan the whole celebration with clear estimates, contracts, and payments."],Tasks:["Planning checklist","Keep the next decision visible without losing the big picture."],Venues:["Venue workspace","Research, compare, import, and add spaces as you find them."],Vendors:["Vendor team","Research and manage every person helping bring the day together."],Guests:["Guest list & RSVPs","Track households, replies, meals, and invitations."],Seating:["Seating plan","Shape tables and keep every guest accounted for."],Schedule:["Wedding-day timeline","A shared run of show for the people making the day happen."],Notes:["Planning notebook","Decisions, ideas, and details worth keeping."],Imports:["Spreadsheet imports","Keep venue and guest information current with reusable templates."],Settings:["Wedding settings","Keep the planning foundation current."]};
const offeringGroups = {
  "Bar service":["Open bar","Limited open bar","Closed bar","Cash bar","Hosted bar","BYOB allowed","Bartenders included"],
  "Spaces & access":["Bridal suite","Groom suite","Second getting-ready suite","Indoor ceremony","Outdoor ceremony","Cocktail space","On-site lodging"],
  "Included essentials":["Tables included","Chairs included","Linens included","Tableware included","Decor included","Setup included","Cleanup included"],
  "Planning & accessibility":["Coordinator included","Exclusive use","Parking on site","Wheelchair accessible","Rain plan"]
};
const offeringKeys = Object.values(offeringGroups).flat();

function venueCosts(v){
  const a=state.assumptions, local=state.venueEdits[v.id]?.costs||{}, explicit=Object.keys(local).length>0;
  let base={venueRental:0,foodPerPerson:0,barPerPerson:0,ceremony:0,florals:0,decor:0,rentals:0,serviceFees:0,taxRate:0,other:0};
  if(v.manual) base={...base,venueRental:Number(v.baseCost||0),foodPerPerson:Number(v.perPerson||0),barPerPerson:Number(v.barPerPerson||0),ceremony:Number(v.ceremonyCost||0),florals:Number(v.floralCost||0),decor:Number(v.decorCost||0),rentals:Number(v.rentalCost||0),serviceFees:Number(v.serviceFees||0),taxRate:Number(v.taxRate||0),other:Number(v.extraFees||0)};
  else if(v.category==="Inclusive") base={...base,venueRental:Number(v.baseCost||0),foodPerPerson:Number(v.perPerson||0),ceremony:Number(v.extraFees||0),taxRate:v.feesApply?(a.adminFee+a.tax)*100:0};
  else base={...base,venueRental:Number(v.lowRental||0),foodPerPerson:a.diyCatering,barPerPerson:a.diyBar,rentals:a.diyRentals,serviceFees:a.diyCoordination,other:Number(v.extraFees||0),taxRate:a.diyContingency*100};
  const costs={...base,...local}, people=Math.max(a.guestCount,Number(v.minimumGuests||0)), beforeTax=Number(costs.venueRental||0)+people*(Number(costs.foodPerPerson||0)+Number(costs.barPerPerson||0))+Number(costs.ceremony||0)+Number(costs.florals||0)+Number(costs.decor||0)+Number(costs.rentals||0)+Number(costs.serviceFees||0)+Number(costs.other||0);
  return {...costs,people,beforeTax,total:beforeTax?Math.round(beforeTax*(1+Number(costs.taxRate||0)/100)):null,explicit};
}
function estimateVenue(v) { return venueCosts(v).total; }
const fitFor = total => total==null?"Quote needed":total<=state.assumptions.budget?"Strong fit":total<=state.assumptions.budget*1.15?"Close fit":"Over budget";
const fitClass = x => x==="Strong fit"?"strong":x==="Close fit"?"close":x==="Over budget"?"over":"quote";
const allVenues = () => [...source.venues,...state.manualVenues].map(v=>{const local=state.venueEdits[v.id]||{};const merged=local.importedData?{...v,...local.importedData,id:v.id,category:v.category,manual:v.manual}:v;return{...merged,total:estimateVenue(merged),fit:fitFor(estimateVenue(merged)),local};}).filter(v=>!v.local.deleted);
const budgetStats = () => {
  const rows=state.planning.budget, estimated=rows.reduce((s,x)=>s+Number(x.estimated||0),0), actual=rows.reduce((s,x)=>s+Number(x.actual||0),0), paid=rows.reduce((s,x)=>s+Number(x.paid||0),0);
  return {estimated,actual,paid,remaining:Math.max((actual||estimated)-paid,0),target:Number(state.planning.wedding.overallBudget||0)};
};
const pct = (a,b) => b?Math.min(Math.round(a/b*100),100):0;
const pill = text => `<span class="pill ${fitClass(text)}">${esc(text)}</span>`;
const empty = text => `<div class="empty"><h3>Nothing here yet</h3><p>${esc(text)}</p></div>`;

function shell(content) {
  const [title,sub]=titles[state.active];
  root.innerHTML=`<div class="app-shell"><nav class="sidebar"><div class="mark"><span>MW</span><small>MIDDLEBOROUGH<br>WEDDING PLANNER</small></div><div class="nav-list">${nav.map(x=>`<button data-nav="${x}" class="${state.active===x?"active":""}">${x}${x==="Tasks"?`<b>${state.planning.tasks.filter(t=>t.status!=="Done").length}</b>`:""}</button>`).join("")}</div><div class="sidebar-foot"><p>${esc(state.planning.wedding.couple)}</p><strong>${dateText(state.planning.wedding.date)}</strong><small>${daysUntil()} days to go</small></div></nav><main><header class="page-head"><div><p class="eyebrow">${esc(state.planning.wedding.location)}</p><h1>${title}</h1><p>${sub}</p></div>${headerAction()}</header>${content}</main></div>${state.modal?modalMarkup():""}${state.venueDetail?venueDetailMarkup():""}`;
  bind();
}
function headerAction() {
  if(state.active==="Venues") return `<div class="header-actions"><button class="secondary" data-nav="Imports">Import venue data</button><button class="primary" data-add="venue">Add venue</button></div>`;
  if(state.active==="Guests") return `<div class="header-actions"><button class="secondary" data-nav="Imports">Import guests</button><button class="primary" data-add="guest">Add guest</button></div>`;
  if(state.active==="Imports") return "";
  const types={Budget:"budget",Tasks:"task",Vendors:"vendor",Guests:"guest",Seating:"table",Schedule:"schedule",Notes:"note"};
  return types[state.active]?`<button class="primary" data-add="${types[state.active]}">Add ${types[state.active]}</button>`:`<button class="secondary" data-edit-settings>Edit wedding</button>`;
}
function dateText(value){ if(!value)return"Date not set"; return new Date(`${value}T12:00:00`).toLocaleDateString("en-US",{month:"long",day:"numeric",year:"numeric"}); }
function daysUntil(){ const d=new Date(state.planning.wedding.date); return Number.isNaN(d)?0:Math.max(Math.ceil((d-new Date())/86400000),0); }
function progress(label,value,total){return `<div class="progress-row"><div><strong>${esc(label)}</strong><span>${money.format(value)} of ${money.format(total)}</span></div><div class="progress"><i style="width:${pct(value,total)}%"></i></div></div>`;}
function kpis(items){return `<section class="kpis">${items.map(x=>`<div><small>${x[0]}</small><strong>${x[1]}</strong><span>${x[2]||""}</span></div>`).join("")}</section>`;}

function dashboard() {
  const b=budgetStats(), tasks=state.planning.tasks, guests=state.planning.guests, attending=guests.filter(g=>g.rsvp==="Attending").length;
  const upcoming=tasks.filter(t=>t.status!=="Done").sort((a,b)=>String(a.due).localeCompare(String(b.due))).slice(0,5);
  return `${kpis([["Days to go",daysUntil(),"until "+dateText(state.planning.wedding.date)],["Budget planned",money.format(b.estimated),`${money.format(b.target)} target`],["Paid so far",money.format(b.paid),`${money.format(b.remaining)} remaining`],["Guest count",attending||state.planning.wedding.guestGoal,guests.length?`${guests.length} people tracked`:"goal"]])}
  <div class="dashboard-grid"><section class="panel span-2"><div class="section-head"><div><p class="eyebrow">Budget health</p><h2>${money.format(b.target-b.estimated)} ${b.target>=b.estimated?"unallocated":"over target"}</h2></div><button data-nav="Budget" class="text-button">Open budget</button></div>${progress("Planned",b.estimated,b.target)}${progress("Contracted",b.actual,b.target)}${progress("Paid",b.paid,b.target)}</section>
  <section class="panel"><div class="section-head"><div><p class="eyebrow">Planning progress</p><h2>${pct(tasks.filter(t=>t.status==="Done").length,tasks.length)}% complete</h2></div></div><div class="big-progress"><i style="width:${pct(tasks.filter(t=>t.status==="Done").length,tasks.length)}%"></i></div><p class="muted">${tasks.filter(t=>t.status!=="Done").length} open tasks · ${tasks.filter(t=>t.priority==="High"&&t.status!=="Done").length} high priority</p></section>
  <section class="panel span-2"><div class="section-head"><div><p class="eyebrow">Coming up</p><h2>Next planning moves</h2></div><button data-nav="Tasks" class="text-button">All tasks</button></div><div class="clean-list">${upcoming.map(t=>`<button data-task-toggle="${t.id}"><span class="check"></span><strong>${esc(t.title)}</strong><small>${dateText(t.due)} · ${esc(t.owner)}</small></button>`).join("")}</div></section>
  <section class="panel"><p class="eyebrow">At a glance</p><div class="mini-stats"><div><strong>${allVenues().filter(v=>v.local.favorite).length}</strong><span>saved venues</span></div><div><strong>${state.planning.vendors.filter(v=>v.status==="Booked").length}</strong><span>booked vendors</span></div><div><strong>${attending}</strong><span>confirmed guests</span></div><div><strong>${state.planning.notes.length}</strong><span>planning notes</span></div></div></section></div>`;
}
function budgetView() {
  const b=budgetStats();
  return `${kpis([["Overall target",money.format(b.target),"editable in settings"],["Planned",money.format(b.estimated),`${money.format(b.target-b.estimated)} unallocated`],["Contracted",money.format(b.actual),"actual vendor commitments"],["Paid",money.format(b.paid),`${money.format(b.remaining)} remaining`]])}<section class="panel"><div class="section-head"><div><p class="eyebrow">Category budget</p><h2>Every dollar has a place</h2></div></div><div class="data-table budget-table"><div class="table-head"><span>Category / vendor</span><span>Estimated</span><span>Actual</span><span>Paid</span><span>Remaining</span><span></span></div>${state.planning.budget.map(x=>`<button class="table-row" data-edit="budget:${x.id}"><span><strong>${esc(x.category)}</strong><small>${esc(x.vendor||"No vendor selected")}</small></span><span>${money.format(x.estimated||0)}</span><span>${money.format(x.actual||0)}</span><span>${money.format(x.paid||0)}</span><span>${money.format(Math.max(Number(x.actual||x.estimated||0)-Number(x.paid||0),0))}</span><span class="row-action">Edit</span></button>`).join("")}</div></section>`;
}
function tasksView() {
  const grouped=["Not started","In progress","Waiting","Done"];
  return `${kpis([["Open tasks",state.planning.tasks.filter(x=>x.status!=="Done").length,"across the whole plan"],["High priority",state.planning.tasks.filter(x=>x.priority==="High"&&x.status!=="Done").length,"need attention"],["Completed",state.planning.tasks.filter(x=>x.status==="Done").length,"nice work"],["Progress",`${pct(state.planning.tasks.filter(x=>x.status==="Done").length,state.planning.tasks.length)}%`,"of checklist"]])}<div class="board">${grouped.map(status=>`<section class="board-column"><div class="group-label ${status==="Done"?"strong":""}">${status}<span>${state.planning.tasks.filter(x=>x.status===status).length}</span></div>${state.planning.tasks.filter(x=>x.status===status).map(x=>`<button class="task-card" data-edit="task:${x.id}"><span class="priority ${x.priority.toLowerCase()}">${x.priority}</span><strong>${esc(x.title)}</strong><small>${esc(x.category)} · ${dateText(x.due)}</small><em>${esc(x.owner)}</em></button>`).join("")}</section>`).join("")}</div>`;
}
function venuesView() {
  const all=allVenues(), q=state.venueQuery.toLowerCase(), shown=all.filter(v=>(!q||`${v.name} ${v.location} ${v.style}`.toLowerCase().includes(q))&&(state.venueFit==="All"||state.venueFit==="Favorites"&&v.local.favorite||v.fit===state.venueFit)&&(state.venueModel==="All"||v.category===state.venueModel)).sort((a,b)=>(a.total??999999)-(b.total??999999));
  return `${kpis([["All venues",all.length,`${state.manualVenues.length} added manually/imported`],["Strong fit",all.filter(v=>v.fit==="Strong fit").length,"at current assumptions"],["Favorites",all.filter(v=>v.local.favorite).length,"starred venues"],["Need quotes",all.filter(v=>v.fit==="Quote needed").length,"pricing to chase"]])}<section class="controls"><input data-venue-filter="query" placeholder="Search venue, town, or style" value="${esc(state.venueQuery)}"><select data-venue-filter="fit">${["All","Favorites","Strong fit","Close fit","Quote needed","Over budget"].map(x=>opt(x,state.venueFit)).join("")}</select><select data-venue-filter="model">${["All","Inclusive","DIY / BYOB","PDF Research","Manual / Imported"].map(x=>opt(x,state.venueModel)).join("")}</select></section><section class="venue-list">${shown.map(v=>{const c=venueCosts(v);return`<article class="venue-row" data-venue="${v.id}"><button class="heart ${v.local.favorite?"selected":""}" data-favorite="${v.id}" title="${v.local.favorite?"Remove from favorites":"Add to favorites"}">${v.local.favorite?"★ Favorite":"☆ Favorite"}</button><div class="venue-name"><strong>${esc(v.name)}</strong><span>${esc(v.location)} · ${esc(v.drive||"Drive time needed")}</span></div><div class="tags">${String(v.style||"Style needed").split(",").slice(0,2).map(x=>`<span>${esc(x.trim())}</span>`).join("")}</div><div class="venue-cost"><strong>${v.total==null?"Quote needed":money.format(v.total)}</strong><span>${money.format(Number(c.foodPerPerson||0)+Number(c.barPerPerson||0))} / person</span></div>${pill(v.fit)}<span class="row-action">Open</span></article>`}).join("")||empty("No venues match these filters.")}</section>`;
}
function genericTable(type, rows, columns) {
  return `<section class="panel"><div class="data-table generic-table cols-${columns.length}"><div class="table-head">${columns.map(x=>`<span>${x[1]}</span>`).join("")}<span></span></div>${rows.map(row=>`<button class="table-row" data-edit="${type}:${row.id}">${columns.map(([key])=>`<span>${key==="estimate"||key==="paid"?money.format(row[key]||0):esc(row[key]||"—")}</span>`).join("")}<span class="row-action">Edit</span></button>`).join("")}</div>${rows.length?"":empty(`Add your first ${type}.`)}</section>`;
}
function vendorsView(){const r=state.planning.vendors;return `${kpis([["Vendor leads",r.length,"across every category"],["Booked",r.filter(x=>x.status==="Booked").length,"confirmed team"],["Estimated",money.format(r.reduce((s,x)=>s+Number(x.estimate||0),0)),"vendor total"],["Paid",money.format(r.reduce((s,x)=>s+Number(x.paid||0),0)),"vendor payments"]])}${genericTable("vendor",r,[["category","Type"],["name","Vendor"],["status","Status"],["estimate","Estimate"],["paid","Paid"]])}`;}
function guestsView(){const r=state.planning.guests;return `${kpis([["People tracked",r.length,"guest records"],["Attending",r.filter(x=>x.rsvp==="Attending").length,"confirmed yes"],["Awaiting reply",r.filter(x=>x.rsvp==="Invited"||x.rsvp==="Not sent").length,"follow up"],["Declined",r.filter(x=>x.rsvp==="Declined").length,"responses"]])}${genericTable("guest",r,[["name","Guest"],["household","Household"],["rsvp","RSVP"],["meal","Meal"],["table","Table"]])}`;}
function importsView(){
  return `<section class="import-intro"><p class="eyebrow">Reusable spreadsheet workflows</p><h2>Bring research and guest lists into one plan</h2><p>Download a structured template, fill it in, then upload it here. Venue imports update matching venue names and add new ones. Guest imports update by email, or by guest name and household.</p></section><div class="import-cards">
  <section class="import-card"><p class="eyebrow">Venue data</p><h2>Venue research & offerings</h2><p>Import pricing, capacity, notes, source links, and structured offerings such as open bar, cash bar, bridal suite, tables, and rain plans.</p><div><button class="secondary" data-template="venue">Download venue template</button><button class="primary" data-import-start="venue">Upload venue spreadsheet</button></div></section>
  <section class="import-card"><p class="eyebrow">Guest list</p><h2>Guests, RSVPs & meals</h2><p>Import guest names, households, contact details, RSVP status, meal selections, table assignments, and notes.</p><div><button class="secondary" data-template="guest">Download guest template</button><button class="primary" data-import-start="guest">Upload guest spreadsheet</button></div></section></div>
  <section class="panel"><p class="eyebrow">Import rules</p><div class="import-rules"><div><strong>Venue matching</strong><span>Matches venue names without regard to capitalization. Existing research is updated; unmatched names are added.</span></div><div><strong>Guest matching</strong><span>Email is used first. When email is blank, guest name plus household is used.</span></div><div><strong>Boolean fields</strong><span>Use Yes / No, True / False, or 1 / 0 for venue offering columns.</span></div></div></section><input type="file" data-file accept=".xlsx,.xls,.csv,.tsv" hidden>`;
}
function seatingView(){const guests=state.planning.guests;return `${kpis([["Tables",state.planning.tables.length,"in the current plan"],["Total seats",state.planning.tables.reduce((s,x)=>s+Number(x.seats||0),0),"available"],["Guests seated",guests.filter(x=>x.table).length,"assigned"],["Unassigned",guests.filter(x=>x.rsvp==="Attending"&&!x.table).length,"attending guests"]])}<div class="table-grid">${state.planning.tables.map(t=>`<section class="seating-table"><div class="section-head"><div><p class="eyebrow">${t.seats} seats</p><h2>${esc(t.name)}</h2></div><button class="text-button" data-edit="table:${t.id}">Edit</button></div><div class="seat-list">${guests.filter(g=>g.table===t.name).map(g=>`<span>${esc(g.name)}</span>`).join("")||`<p class="muted">Assign guests to this table from the guest list.</p>`}</div></section>`).join("")}</div>`;}
function scheduleView(){return `<section class="timeline">${state.planning.schedule.sort((a,b)=>a.time.localeCompare(b.time)).map(x=>`<button data-edit="schedule:${x.id}"><time>${esc(x.time)}</time><div><strong>${esc(x.title)}</strong><span>${esc(x.owner)} · ${esc(x.location)}</span></div></button>`).join("")}</section>`;}
function notesView(){return `<div class="notes-grid">${state.planning.notes.map(x=>`<button class="note-card" data-edit="note:${x.id}"><p class="eyebrow">${esc(x.category)}</p><h2>${esc(x.title)}</h2><p>${esc(x.body)}</p><small>Updated ${esc(x.updated||"recently")}</small></button>`).join("")}</div>`;}
function settingsView(){const w=state.planning.wedding,syncLink=`${location.origin}${location.pathname}?plan=${planId}`;return `<section class="panel settings-panel"><div class="section-head"><div><p class="eyebrow">Wedding foundation</p><h2>${esc(w.couple)}</h2></div><button class="secondary" data-edit-settings>Edit wedding</button></div><dl><dt>Wedding date</dt><dd>${dateText(w.date)}</dd><dt>Overall budget</dt><dd>${money.format(w.overallBudget)}</dd><dt>Guest goal</dt><dd>${w.guestGoal}</dd><dt>Planning location</dt><dd>${esc(w.location)}</dd></dl></section><section class="panel settings-panel sync-panel"><div class="section-head"><div><p class="eyebrow">Netlify Database</p><h2>Cloud synchronization</h2></div><span class="sync-status">${esc(state.syncStatus)}</span></div><p class="muted">Open this private link in another browser to use the same wedding plan. Anyone with the link can view and edit the plan.</p><div class="sync-link"><input readonly value="${esc(syncLink)}"><button class="secondary" data-copy-sync>Copy sync link</button></div>${state.lastCloudSave?`<p class="muted">Last cloud save: ${new Date(state.lastCloudSave).toLocaleString()}</p>`:""}</section><section class="panel danger-panel"><p class="eyebrow">Cloud and local data</p><h2>Reset the planning workspace</h2><p class="muted">This clears manually entered planning data and restores the starter plan across synced browsers. Original spreadsheet venue research remains available.</p><button class="secondary" data-reset-all>Reset workspace</button></section>`;}
function opt(x,selected){return `<option ${x===selected?"selected":""}>${esc(x)}</option>`;}

function formMarkup(type,item={}) {
  return fields[type].map(([key,label,kind])=>{const val=item[key]??""; if(kind==="textarea")return `<label class="wide">${label}<textarea name="${key}">${esc(val)}</textarea></label>`; if(kind.startsWith("select:"))return `<label>${label}<select name="${key}">${kind.slice(7).split("|").map(x=>opt(x,val)).join("")}</select></label>`; return `<label>${label}<input name="${key}" type="${kind}" value="${esc(val)}"></label>`;}).join("");
}
function modalMarkup(){
  const m=state.modal;
  if(m.type==="import") return importModal(m);
  if(m.type==="settings"){const w=state.planning.wedding;return `<div class="modal-backdrop" data-close-modal><section class="modal"><div class="modal-title"><div><p class="eyebrow">Wedding settings</p><h2>Edit the plan</h2></div><button class="text-button" data-close-modal>Close</button></div><form data-form="settings" class="form-grid"><label>Couple / wedding name<input name="couple" value="${esc(w.couple)}"></label><label>Wedding date<input type="date" name="date" value="${esc(w.date)}"></label><label>Overall budget<input type="number" name="overallBudget" value="${w.overallBudget}"></label><label>Guest goal<input type="number" name="guestGoal" value="${w.guestGoal}"></label><label class="wide">Planning location<input name="location" value="${esc(w.location)}"></label><div class="modal-actions wide"><button type="button" class="secondary" data-close-modal>Cancel</button><button type="button" class="primary" data-submit-form>Save changes</button></div></form></section></div>`;}
  const item=m.item||{}, noun=m.type;
  return `<div class="modal-backdrop" data-close-modal><section class="modal"><div class="modal-title"><div><p class="eyebrow">${item.id?"Edit":"Add"} ${noun}</p><h2>${item.id?"Update the details":"Add to the plan"}</h2></div><button class="text-button" data-close-modal>Close</button></div><form data-form="${noun}" data-id="${esc(item.id||"")}" class="form-grid">${formMarkup(noun,item)}<div class="modal-actions wide">${item.id?`<button type="button" class="delete-button" data-delete="${noun}:${item.id}">Delete</button>`:""}<button type="button" class="secondary" data-close-modal>Cancel</button><button type="button" class="primary" data-submit-form>Save ${noun}</button></div></form></section></div>`;
}
function importModal(m){
  const noun=m.importType==="guest"?"guest":"venue";
  return `<div class="modal-backdrop" data-close-modal><section class="modal import-modal"><div class="modal-title"><div><p class="eyebrow">${noun} import preview</p><h2>${m.rows.length} ${noun} rows detected</h2></div><button class="text-button" data-close-modal>Close</button></div><p class="muted">Source sheet(s): ${esc(m.sheet)}. Existing matching ${noun}s will be updated.</p><div class="import-preview">${m.rows.slice(0,8).map(x=>`<div><strong>${esc(x.name||`Unnamed ${noun}`)}</strong><span>${noun==="guest"?`${esc(x.household||"No household")} · ${esc(x.rsvp||"No RSVP")}`:`${esc(x.location||"Location needed")} · ${esc(x.style||"Style needed")}`}</span></div>`).join("")}</div><div class="modal-actions"><button class="secondary" data-close-modal>Cancel</button><button class="primary" data-confirm-import>Import and update ${m.rows.length}</button></div></section></div>`;
}
function venueDetailMarkup(){
  const v=allVenues().find(x=>x.id===state.venueDetail), links=[...(v.outreach?.links||[]),...(v.sourceLink?[v.sourceLink]:[])];
  const offerings={...inferOfferings(v),...(v.offerings||{}),...(v.local.offerings||{})};
  const costs=venueCosts(v), costFields=[["venueRental","Venue / rental"],["foodPerPerson","Food per person"],["barPerPerson","Bar per person"],["ceremony","Ceremony"],["florals","Florals"],["decor","Decor"],["rentals","Additional rentals"],["serviceFees","Service / admin fees"],["other","Other costs"],["taxRate","Tax / contingency %"]];
  return `<div class="drawer-backdrop" data-close-detail><aside class="drawer"><div class="drawer-head"><div><p class="eyebrow">${esc(v.category)}</p><h2>${esc(v.name)}</h2><p>${esc(v.location)} · ${esc(v.drive||"Drive time needed")}</p></div><button class="close" data-close-detail>Close</button></div><div class="detail-stats"><div><small>Estimated total</small><strong>${v.total==null?"Quote needed":money.format(v.total)}</strong></div><div><small>Per-person food + bar</small><strong>${money.format(Number(costs.foodPerPerson||0)+Number(costs.barPerPerson||0))}</strong></div><div><small>Budget fit</small>${pill(v.fit)}</div></div>
  <section class="cost-section"><div class="section-head"><div><p class="eyebrow">All-in venue cost</p><h2>Cost breakdown</h2></div><span class="muted">${costs.people} guests</span></div><div class="cost-grid">${costFields.map(([key,label])=>`<label>${label}<span class="cost-input">${key==="taxRate"?"":"$"}<input type="number" step="0.01" data-venue-cost="${v.id}" data-cost-key="${key}" value="${Number(costs[key]||0)}">${key==="taxRate"?"%":""}</span></label>`).join("")}</div><div class="cost-summary"><div><span>Food + bar for ${costs.people}</span><strong data-cost-output="foodBar">${money.format(costs.people*(Number(costs.foodPerPerson||0)+Number(costs.barPerPerson||0)))}</strong></div><div><span>Subtotal before tax / contingency</span><strong data-cost-output="beforeTax">${money.format(costs.beforeTax||0)}</strong></div><div class="cost-total"><span>Estimated all-in total</span><strong data-cost-output="total">${costs.total==null?"Quote needed":money.format(costs.total)}</strong></div></div></section>
  <section class="detail-section"><h3>Research notes</h3><p>${esc(v.pricingNotes||"Add research notes to keep everything together.")}</p></section><section class="offerings-section"><div class="section-head"><div><p class="eyebrow">What the venue offers</p><h2>Offerings checklist</h2></div><span class="muted">${Object.values(offerings).filter(Boolean).length} confirmed</span></div>${Object.entries(offeringGroups).map(([group,items])=>`<div class="offering-group"><strong>${group}</strong><div class="offering-grid">${items.map(item=>`<label class="${offerings[item]?"confirmed":""}"><input type="checkbox" data-offering="${esc(item)}" data-venue-offering="${v.id}" ${offerings[item]?"checked":""}><span>${esc(item)}</span></label>`).join("")}</div></div>`).join("")}</section><section class="detail-columns"><div><h3>Venue details</h3><dl><dt>Style</dt><dd>${esc(v.style||"Needed")}</dd><dt>Model</dt><dd>${esc(v.model||"Needed")}</dd><dt>Getting ready</dt><dd>${esc(v.suite||"Ask")}</dd></dl></div><div><h3>Sources</h3>${links.map((x,i)=>`<a class="source-link" href="${esc(x)}" target="_blank">Open source ${i+1}</a>`).join("")||`<p class="muted">No link added yet.</p>`}</div></section><section class="detail-section"><h3>Your notes</h3><textarea data-venue-note="${v.id}">${esc(v.local.notes||"")}</textarea></section><div class="drawer-actions"><button class="delete-button" data-delete-venue="${v.id}">Delete venue</button>${v.manual?`<button class="secondary" data-edit="venue:${v.id}">Edit venue</button>`:""}<button class="primary" data-favorite="${v.id}">${v.local.favorite?"★ Favorited":"☆ Add to favorites"}</button></div></aside></div>`;
}
function inferOfferings(v){const text=`${v.suite||""} ${v.bar||""} ${v.catering||""} ${v.pricingNotes||""} ${v.model||""}`.toLowerCase();const has=(...words)=>words.some(w=>text.includes(w));return{"Open bar":has("open bar"),"Cash bar":has("cash bar"),"BYOB allowed":has("byob allowed","byob yes","byob permitted"),"Bridal suite":has("bridal suite","private wedding suite"),"Groom suite":has("groom suite"),"Second getting-ready suite":has("two exclusive wedding suites","two suites"),"Tables included":has("tables included","tables/chairs"),"Chairs included":has("chairs included","tables/chairs"),"Coordinator included":has("coordinator included"),"Exclusive use":has("exclusive use","exclusive-use"),"On-site lodging":has("on-site lodging","room block","weekend camp"),"Rain plan":has("rain plan")};}
function updateVenueCostOutputs(id){
  const costs=venueCosts(allVenues().find(x=>x.id===id));
  const values={total:costs.total==null?"Quote needed":money.format(costs.total),foodBar:money.format(costs.people*(Number(costs.foodPerPerson||0)+Number(costs.barPerPerson||0))),beforeTax:money.format(costs.beforeTax||0)};
  Object.entries(values).forEach(([key,value])=>document.querySelectorAll(`[data-cost-output="${key}"]`).forEach(x=>x.textContent=value));
}
function render(){
  const views={Dashboard:dashboard,Budget:budgetView,Tasks:tasksView,Venues:venuesView,Vendors:vendorsView,Guests:guestsView,Seating:seatingView,Schedule:scheduleView,Notes:notesView,Imports:importsView,Settings:settingsView};
  shell(views[state.active]());
}

function bind(){
  document.querySelectorAll("[data-nav]").forEach(x=>x.onclick=()=>{state.active=x.dataset.nav;state.modal=null;render();});
  document.querySelectorAll("[data-add]").forEach(x=>x.onclick=()=>{state.modal={type:x.dataset.add,item:{}};render();});
  document.querySelectorAll("[data-edit]").forEach(x=>x.onclick=e=>{e.stopPropagation();const [type,id]=x.dataset.edit.split(":");state.modal={type,item:findItem(type,id)};render();});
  document.querySelectorAll("[data-close-modal]").forEach(x=>x.onclick=e=>{if(e.target===x||e.target.matches("button")){state.modal=null;render();}});
  document.querySelectorAll("[data-close-detail]").forEach(x=>x.onclick=e=>{if(e.target===x||e.target.matches("button")){state.venueDetail=null;render();}});
  document.querySelectorAll("[data-venue]").forEach(x=>x.onclick=e=>{if(!e.target.closest("button")){state.venueDetail=x.dataset.venue;render();}});
  document.querySelectorAll("[data-favorite]").forEach(x=>x.onclick=e=>{e.stopPropagation();const id=x.dataset.favorite;state.venueEdits[id]={...(state.venueEdits[id]||{}),favorite:!state.venueEdits[id]?.favorite};save();render();});
  document.querySelectorAll("[data-delete-venue]").forEach(x=>x.onclick=()=>deleteVenue(x.dataset.deleteVenue));
  document.querySelector("[data-venue-note]")?.addEventListener("change",e=>{const id=e.target.dataset.venueNote;state.venueEdits[id]={...(state.venueEdits[id]||{}),notes:e.target.value};save();});
  document.querySelectorAll("[data-venue-offering]").forEach(x=>x.onchange=()=>{const id=x.dataset.venueOffering;const current=state.venueEdits[id]||{};state.venueEdits[id]={...current,offerings:{...(current.offerings||{}),[x.dataset.offering]:x.checked}};save();render();});
  document.querySelectorAll("[data-venue-cost]").forEach(x=>{x.oninput=()=>{const id=x.dataset.venueCost,current=state.venueEdits[id]||{};state.venueEdits[id]={...current,costs:{...(current.costs||{}),[x.dataset.costKey]:Number(x.value||0)}};save();updateVenueCostOutputs(id);};x.onchange=()=>render();});
  document.querySelectorAll("[data-venue-filter]").forEach(x=>x.oninput=()=>{state[`venue${x.dataset.venueFilter[0].toUpperCase()+x.dataset.venueFilter.slice(1)}`]=x.value;render();});
  document.querySelectorAll("form[data-form]").forEach(f=>f.onsubmit=e=>{e.preventDefault();submitForm(f);});
  document.querySelectorAll("[data-submit-form]").forEach(x=>x.onclick=()=>submitForm(x.closest("form")));
  document.querySelectorAll("[data-delete]").forEach(x=>x.onclick=()=>deleteItem(...x.dataset.delete.split(":")));
  document.querySelectorAll("[data-edit-settings]").forEach(x=>x.onclick=()=>{state.modal={type:"settings"};render();});
  document.querySelector("[data-reset-all]")?.addEventListener("click",()=>{state.planning=clone(defaults);state.manualVenues=[];state.venueEdits={};state.assumptions={...source.assumptions};save();render();});
  document.querySelector("[data-copy-sync]")?.addEventListener("click",async e=>{await navigator.clipboard.writeText(document.querySelector(".sync-link input").value);e.target.textContent="Copied";});
  document.querySelectorAll("[data-import-start]").forEach(x=>x.onclick=()=>{const input=document.querySelector("[data-file]");input.dataset.importType=x.dataset.importStart;input.click();});
  document.querySelector("[data-file]")?.addEventListener("change",e=>parseSpreadsheet(e.target.files[0],e.target.dataset.importType||"venue"));
  document.querySelectorAll("[data-template]").forEach(x=>x.onclick=()=>downloadTemplate(x.dataset.template));
  document.querySelector("[data-confirm-import]")?.addEventListener("click",()=>confirmImport());
  document.querySelectorAll("[data-task-toggle]").forEach(x=>x.onclick=()=>{const t=state.planning.tasks.find(y=>y.id===x.dataset.taskToggle);t.status="Done";save();render();});
}
function collectionKey(type){return type==="schedule"?"schedule":type==="budget"?"budget":`${type}s`;}
function findItem(type,id){if(type==="venue")return state.manualVenues.find(x=>x.id===id);return state.planning[collectionKey(type)]?.find(x=>x.id===id);}
function submitForm(form){
  const type=form.dataset.form, obj=Object.fromEntries(new FormData(form).entries());
  form.querySelectorAll('input[type="number"]').forEach(x=>obj[x.name]=Number(x.value||0));
  if(type==="settings"){state.planning.wedding={...state.planning.wedding,...obj};state.assumptions.guestCount=obj.guestGoal;state.modal=null;save();render();return;}
  const id=form.dataset.id||uid(type), item={...obj,id};
  if(type==="venue"){item.manual=true;item.category="Manual / Imported";item.driveMinutes=Number(String(item.drive).match(/\d+/)?.[0]||0)||null;const i=state.manualVenues.findIndex(x=>x.id===id);i>=0?state.manualVenues[i]=item:state.manualVenues.push(item);}
  else {const key=collectionKey(type);const i=state.planning[key].findIndex(x=>x.id===id);item.updated=new Date().toISOString().slice(0,10);i>=0?state.planning[key][i]=item:state.planning[key].push(item);}
  state.modal=null;save();render();
}
function deleteItem(type,id){if(type==="venue")state.manualVenues=state.manualVenues.filter(x=>x.id!==id);else{const key=collectionKey(type);state.planning[key]=state.planning[key].filter(x=>x.id!==id);}state.modal=null;state.venueDetail=null;save();render();}
function deleteVenue(id){
  const venue=allVenues().find(x=>x.id===id);
  if(!venue||!confirm(`Delete ${venue.name}?`))return;
  if(venue.manual){state.manualVenues=state.manualVenues.filter(x=>x.id!==id);delete state.venueEdits[id];}
  else state.venueEdits[id]={...(state.venueEdits[id]||{}),deleted:true};
  state.venueDetail=null;save();render();
}
async function parseSpreadsheet(file,importType="venue"){
  if(!file)return;
  try{
    if(!XLSX?.read)throw new Error("Spreadsheet reader unavailable. Try reloading the app.");
    const wb=XLSX.read(await file.arrayBuffer(),{type:"array"});
    const rowMap=row=>{const map={};Object.entries(row).forEach(([k,v])=>map[k.toLowerCase().replace(/[^a-z0-9]/g,"")]=v);return map;};
    const pick=(map,...keys)=>{for(const k of keys)if(map[k]!==undefined&&map[k]!=="")return map[k];return"";};
    const truth=value=>["yes","true","1","y","included","available"].includes(String(value).trim().toLowerCase());
    const normalizeVenue=row=>{const map=rowMap(row),name=pick(map,"venue","venuename","name");if(!name)return null;const offerings={};offeringKeys.forEach(key=>{const col=key.toLowerCase().replace(/[^a-z0-9]/g,"");if(map[col]!==undefined)offerings[key]=truth(map[col]);});return{id:uid("venue"),manual:true,category:"Manual / Imported",name:String(name),location:String(pick(map,"location","town","city")),drive:String(pick(map,"approxdrive","drivetime","drive")),style:String(pick(map,"style","venuestylemodel","venuestyle")),model:String(pick(map,"venuemodel","model","diymodel")),capacity:Number(pick(map,"maxseated","capacity","maxcapacity"))||"",suite:String(pick(map,"bridalsuitegetready","bridalsuitegettingready","suite")),baseCost:Number(pick(map,"venuecost","venuerental","estbaseminimum","basecost","rentalcost","estimatedcost"))||0,perPerson:Number(pick(map,"foodperperson","estperperson","perperson","perpersoncost"))||0,barPerPerson:Number(pick(map,"barperperson","barcostperperson"))||0,ceremonyCost:Number(pick(map,"ceremonycost","ceremonyfee"))||0,floralCost:Number(pick(map,"florals","floralcost","flowers"))||0,decorCost:Number(pick(map,"decor","decorcost"))||0,rentalCost:Number(pick(map,"additionalrentals","rentalscost","rentalitems"))||0,serviceFees:Number(pick(map,"serviceadminfees","servicefees","adminfees"))||0,taxRate:Number(pick(map,"taxrate","taxcontingencypercent"))||0,extraFees:Number(pick(map,"othercosts","additionalvenueceremonyfees","extrafees","fees"))||0,pricingNotes:String(pick(map,"publishedpricingnotes","pricinghighlights","pricingnotes","notes")),sourceLink:String(pick(map,"sourcelink","website","url")),offerings};};
    const normalizeGuest=row=>{const map=rowMap(row),name=pick(map,"guestname","guest","name","fullname");if(!name)return null;return{id:uid("guest"),name:String(name),household:String(pick(map,"household","family","party")),side:String(pick(map,"sidegroup","side","group")),email:String(pick(map,"email","emailaddress")),rsvp:String(pick(map,"rsvp","rsvpstatus","status")||"Not sent"),meal:String(pick(map,"mealchoice","meal","entree")),table:String(pick(map,"table","tableassignment")),notes:String(pick(map,"notes","guestnotes"))};};
    const normalize=importType==="guest"?normalizeGuest:normalizeVenue;
    const found=[]; const usedSheets=[];
    for(const name of wb.SheetNames){const parsed=XLSX.utils.sheet_to_json(wb.Sheets[name],{defval:""}).map(normalize).filter(Boolean);if(parsed.length){found.push(...parsed);usedSheets.push(name);}}
    const seen=new Set(); const rows=found.filter(x=>{const key=x.name.toLowerCase();if(seen.has(key))return false;seen.add(key);return true;});
    if(!rows.length)throw new Error("No venue-name column was detected in the workbook.");
    state.modal={type:"import",importType,rows,sheet:usedSheets.join(", ")};render();
  }catch(err){state.modal={type:"import"};render();setTimeout(()=>alert(err.message),50);}
}
function confirmImport(){
  const {importType,rows}=state.modal;
  if(importType==="guest"){
    rows.forEach(row=>{const key=(row.email?`email:${row.email}`:`name:${row.name}|${row.household}`).toLowerCase();const i=state.planning.guests.findIndex(g=>(g.email?`email:${g.email}`:`name:${g.name}|${g.household}`).toLowerCase()===key);i>=0?state.planning.guests[i]={...state.planning.guests[i],...row,id:state.planning.guests[i].id}:state.planning.guests.push(row);});
  } else {
    rows.forEach(row=>{const sourceVenue=source.venues.find(v=>v.name.toLowerCase()===row.name.toLowerCase());const i=state.manualVenues.findIndex(v=>v.name.toLowerCase()===row.name.toLowerCase());if(sourceVenue){const current=state.venueEdits[sourceVenue.id]||{};state.venueEdits[sourceVenue.id]={...current,importedData:row,offerings:{...(current.offerings||{}),...(row.offerings||{})}};}else if(i>=0)state.manualVenues[i]={...state.manualVenues[i],...row,id:state.manualVenues[i].id};else state.manualVenues.push(row);});
  }
  state.modal=null;save();render();
}
function downloadTemplate(type){
  const yesNo=offeringKeys.reduce((a,k)=>({...a,[k]:"No"}),{});
  const rows=type==="venue"?[
    {Venue:"Example Venue",Location:"Middleborough, MA","Drive Time":"20 min",Style:"Rustic, garden","Venue Model":"Inclusive","Max Seated":180,"Venue Cost":8000,"Food Per Person":75,"Bar Per Person":20,"Ceremony Cost":1000,Florals:3500,Decor:1000,"Additional Rentals":1500,"Service / Admin Fees":1200,"Tax Rate":6.25,"Other Costs":500,"Pricing Notes":"Replace this example with venue research","Source Link":"https://example.com",...yesNo,"Open Bar":"Yes","Bridal Suite":"Yes","Tables Included":"Yes","Chairs Included":"Yes","Rain Plan":"Yes"},
    {Venue:"",Location:"","Drive Time":"",Style:"","Venue Model":"","Max Seated":"","Venue Cost":"","Food Per Person":"","Bar Per Person":"","Ceremony Cost":"",Florals:"",Decor:"","Additional Rentals":"","Service / Admin Fees":"","Tax Rate":"","Other Costs":"","Pricing Notes":"","Source Link":"",...yesNo}
  ]:[
    {"Guest Name":"Example Guest",Household:"Example Household","Side / Group":"Friends",Email:"guest@example.com",RSVP:"Invited","Meal Choice":"","Table":"","Notes":""},
    {"Guest Name":"",Household:"","Side / Group":"",Email:"",RSVP:"Not sent","Meal Choice":"","Table":"","Notes":""}
  ];
  const wb=XLSX.utils.book_new(), ws=XLSX.utils.json_to_sheet(rows);XLSX.utils.book_append_sheet(wb,ws,type==="venue"?"Venue Import Template":"Guest Import Template");XLSX.writeFile(wb,type==="venue"?"venue_import_template.xlsx":"guest_list_import_template.xlsx");
}
render();
initializeCloud();
