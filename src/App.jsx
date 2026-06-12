import { useMemo, useState } from "react";
import { workbookData } from "./venueData.js";

const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

function estimateVenue(venue, assumptions) {
  const guests = assumptions.guestCount;
  if (venue.category === "Inclusive") {
    if (venue.costBasis === "Quote Needed" || venue.baseCost == null && venue.perPerson == null) return null;
    const subtotal = (venue.baseCost || 0) + (venue.perPerson || 0) * Math.max(guests, venue.minimumGuests || 0) + (venue.extraFees || 0);
    return Math.round(venue.feesApply ? subtotal * (1 + assumptions.adminFee + assumptions.tax) : subtotal);
  }
  const rental = venue.lowRental;
  if (rental == null) return null;
  return Math.round((rental + (venue.extraFees || 0) + guests * (assumptions.diyCatering + assumptions.diyBar) + assumptions.diyRentals + assumptions.diyCoordination) * (1 + assumptions.diyContingency));
}

function fitFor(total, budget) {
  if (total == null) return "Quote needed";
  if (total <= budget) return "Strong fit";
  if (total <= budget * 1.15) return "Close fit";
  return "Over budget";
}

function loadSaved() {
  try {
    return JSON.parse(localStorage.getItem("venue-planner-saved") || "{}");
  } catch {
    return {};
  }
}

function AppMark() {
  return <div className="mark"><span>MV</span><small>MIDDLEBOROUGH<br />VENUE PLANNER</small></div>;
}

function AssumptionsModal({ assumptions, setAssumptions, onClose }) {
  const [draft, setDraft] = useState(assumptions);
  const field = (key, label, prefix = "") => (
    <label>{label}<span className="input-wrap">{prefix}<input type="number" value={draft[key]} onChange={e => setDraft({ ...draft, [key]: Number(e.target.value) })} /></span></label>
  );
  return <div className="modal-backdrop" onMouseDown={onClose}>
    <section className="modal" onMouseDown={e => e.stopPropagation()}>
      <div className="modal-title"><div><p className="eyebrow">Planning inputs</p><h2>Edit assumptions</h2></div><button className="text-button" onClick={onClose}>Close</button></div>
      <div className="form-grid">
        {field("guestCount", "Guest count")}
        {field("budget", "Target budget", "$")}
        {field("diyCatering", "DIY catering / guest", "$")}
        {field("diyBar", "DIY bar / guest", "$")}
        {field("diyRentals", "DIY rentals & decor", "$")}
        {field("diyCoordination", "Coordination & insurance", "$")}
      </div>
      <p className="muted">Estimates update throughout the app. Original spreadsheet assumptions remain available when you reload.</p>
      <div className="modal-actions"><button className="secondary" onClick={() => setDraft(workbookData.assumptions)}>Reset</button><button className="primary" onClick={() => { setAssumptions(draft); onClose(); }}>Apply changes</button></div>
    </section>
  </div>;
}

function VenueDetail({ venue, assumptions, saved, updateVenue, onClose }) {
  const total = estimateVenue(venue, assumptions);
  const fit = fitFor(total, assumptions.budget);
  const local = saved[venue.id] || {};
  const links = venue.outreach?.links || [];
  return <div className="drawer-backdrop" onMouseDown={onClose}>
    <aside className="drawer" onMouseDown={e => e.stopPropagation()}>
      <div className="drawer-head">
        <div><p className="eyebrow">{venue.category}</p><h2>{venue.name}</h2><p>{venue.location} · {venue.drive}</p></div>
        <button className="close" onClick={onClose}>Close</button>
      </div>
      <div className="detail-stats">
        <div><small>Estimated total</small><strong>{total == null ? "Quote needed" : money.format(total)}</strong></div>
        <div><small>Budget fit</small><span className={`pill ${fitClass(fit)}`}>{fit}</span></div>
        <div><small>Capacity</small><strong>{venue.capacity || "Ask"}</strong></div>
      </div>
      <section className="detail-section"><h3>Research notes</h3><p>{venue.pricingNotes || "No pricing notes yet."}</p>{venue.pdfFit && <p><strong>PDF assessment:</strong> {venue.pdfFit}</p>}{venue.watchouts && <p><strong>Follow-up:</strong> {venue.watchouts}</p>}</section>
      <section className="detail-columns">
        <div><h3>Venue details</h3><dl><dt>Style</dt><dd>{venue.style}</dd><dt>Model</dt><dd>{venue.model}</dd><dt>Getting ready</dt><dd>{venue.suite || "Ask"}</dd><dt>Catering</dt><dd>{venue.catering || "See pricing notes"}</dd><dt>Bar / BYOB</dt><dd>{venue.bar || "See pricing notes"}</dd></dl></div>
        <div><h3>Source links</h3>{links.length ? links.map((link, i) => <a className="source-link" key={link} href={link} target="_blank" rel="noreferrer">Open source {i + 1}</a>) : <p className="muted">No web link recorded. {venue.pdfSources && `PDFs: ${venue.pdfSources}`}</p>}</div>
      </section>
      <section className="detail-section"><h3>Your planning notes</h3><textarea value={local.notes || ""} placeholder="What stood out? What needs confirming?" onChange={e => updateVenue(venue.id, { notes: e.target.value })} /></section>
      <section className="detail-columns outreach-edit">
        <label>Status<select value={local.status || venue.outreach?.status || "Researching"} onChange={e => updateVenue(venue.id, { status: e.target.value })}>{workbookData.statuses.map(x => <option key={x}>{x}</option>)}</select></label>
        <label>Rating<select value={local.rating || ""} onChange={e => updateVenue(venue.id, { rating: e.target.value })}><option value="">Not rated</option>{[1,2,3,4,5].map(x => <option key={x} value={x}>{x} / 5</option>)}</select></label>
      </section>
    </aside>
  </div>;
}

function fitClass(fit) {
  return fit === "Strong fit" ? "strong" : fit === "Close fit" ? "close" : fit === "Over budget" ? "over" : "quote";
}

export function App() {
  const initialSaved = loadSaved();
  const [assumptions, setAssumptionsState] = useState(initialSaved.assumptions || workbookData.assumptions);
  const [saved, setSaved] = useState(initialSaved.venues || {});
  const [active, setActive] = useState("Overview");
  const [query, setQuery] = useState("");
  const [fitFilter, setFitFilter] = useState("All");
  const [modelFilter, setModelFilter] = useState("All");
  const [sort, setSort] = useState("Budget fit");
  const [detail, setDetail] = useState(null);
  const [editingAssumptions, setEditingAssumptions] = useState(false);

  const persist = (nextAssumptions, nextSaved) => localStorage.setItem("venue-planner-saved", JSON.stringify({ assumptions: nextAssumptions, venues: nextSaved }));
  const setAssumptions = next => { setAssumptionsState(next); persist(next, saved); };
  const updateVenue = (id, patch) => { const next = { ...saved, [id]: { ...(saved[id] || {}), ...patch } }; setSaved(next); persist(assumptions, next); };

  const venues = useMemo(() => workbookData.venues.map(v => {
    const total = estimateVenue(v, assumptions);
    return { ...v, total, fit: fitFor(total, assumptions.budget), local: saved[v.id] || {} };
  }), [assumptions, saved]);
  const visible = useMemo(() => {
    const q = query.toLowerCase();
    let list = venues.filter(v => (!q || `${v.name} ${v.location} ${v.style}`.toLowerCase().includes(q)) && (fitFilter === "All" || v.fit === fitFilter) && (modelFilter === "All" || v.category === modelFilter));
    if (active === "Favorites") list = list.filter(v => v.local.favorite);
    if (active === "Outreach") list = list.filter(v => (v.local.status || v.outreach?.status || "Not Contacted") !== "Not Contacted");
    if (active === "Compare") list = list.filter(v => v.local.compare);
    return [...list].sort((a, b) => sort === "Drive time" ? (a.driveMinutes ?? 999) - (b.driveMinutes ?? 999) : sort === "Name" ? a.name.localeCompare(b.name) : (a.total ?? 999999) - (b.total ?? 999999));
  }, [venues, query, fitFilter, modelFilter, sort, active]);
  const groups = ["Strong fit", "Close fit", "Quote needed", "Over budget"];
  const counts = Object.fromEntries(groups.map(g => [g, venues.filter(v => v.fit === g).length]));
  const compareCount = venues.filter(v => v.local.compare).length;
  const avg = Math.round(venues.filter(v => v.total != null).reduce((sum, v) => sum + v.total, 0) / venues.filter(v => v.total != null).length);

  return <div className="app-shell">
    <nav className="sidebar">
      <AppMark />
      <div className="nav-list">{["Overview", "Venues", "Compare", "Outreach", "Favorites"].map(item => <button key={item} className={active === item ? "active" : ""} onClick={() => setActive(item)}><span>{item.slice(0, 1)}</span>{item}{item === "Compare" && compareCount > 0 && <b>{compareCount}</b>}</button>)}</div>
      <div className="sidebar-foot"><p>Research imported from</p><strong>35 venues</strong><small>Last checked {assumptions.lastChecked || "June 2026"}</small></div>
    </nav>
    <main>
      <header className="page-head"><div><p className="eyebrow">{active === "Overview" ? "Venue research workspace" : active}</p><h1>{active === "Overview" ? "Find the right place" : active === "Favorites" ? "Venues you love" : active === "Compare" ? "Side-by-side shortlist" : active === "Outreach" ? "Outreach in motion" : "Explore every venue"}</h1><p>A curated shortlist around Middleborough, shaped by your budget and priorities.</p></div><button className="secondary" onClick={() => setEditingAssumptions(true)}>Edit assumptions</button></header>
      <section className="assumptions">
        <div><small>Guest count</small><strong>{assumptions.guestCount}</strong><span>guests</span></div>
        <div><small>Target budget</small><strong>{money.format(assumptions.budget)}</strong><span>venue + food + bar</span></div>
        <div><small>Planning year</small><strong>{assumptions.planningYear}</strong><span>pricing to confirm</span></div>
        <div><small>Preferred area</small><strong>Middleborough, MA</strong><span>roughly within 60 min</span></div>
      </section>
      <div className="content-grid">
        <div className="main-column">
          <section className="summary">
            <div className="summary-intro"><p className="eyebrow">Budget fit summary</p><strong>{counts["Strong fit"] + counts["Close fit"]} of {venues.length}</strong><span>venues look worth pursuing</span></div>
            <div className="summary-stat strong-text"><strong>{counts["Strong fit"]}</strong><span>Strong fit</span></div>
            <div className="summary-stat close-text"><strong>{counts["Close fit"]}</strong><span>Close fit</span></div>
            <div className="summary-stat"><strong>{counts["Quote needed"]}</strong><span>Need quote</span></div>
            <div className="summary-stat over-text"><strong>{counts["Over budget"]}</strong><span>Over budget</span></div>
            <div className="summary-stat"><strong>{money.format(avg)}</strong><span>Avg. estimate</span></div>
          </section>
          <section className="controls">
            <input aria-label="Search venues" placeholder="Search venue, town, or style" value={query} onChange={e => setQuery(e.target.value)} />
            <select value={fitFilter} onChange={e => setFitFilter(e.target.value)}><option>All</option>{groups.map(x => <option key={x}>{x}</option>)}</select>
            <select value={modelFilter} onChange={e => setModelFilter(e.target.value)}><option>All</option><option>Inclusive</option><option>DIY / BYOB</option><option>PDF Research</option></select>
            <select value={sort} onChange={e => setSort(e.target.value)}><option>Budget fit</option><option>Drive time</option><option>Name</option></select>
          </section>
          <div className="shortlist-title"><h2>{active === "Overview" ? "Your venue shortlist" : `${active} venues`}</h2><span>{visible.length} showing</span></div>
          <section className="venue-list">
            {groups.map(group => {
              const items = visible.filter(v => v.fit === group);
              if (!items.length) return null;
              return <div className="venue-group" key={group}><div className={`group-label ${fitClass(group)}`}>{group} <span>{items.length}</span></div>{items.map(v => <article className="venue-row" key={v.id} onClick={() => setDetail(v)}>
                <button aria-label="Toggle favorite" className={`heart ${v.local.favorite ? "selected" : ""}`} onClick={e => { e.stopPropagation(); updateVenue(v.id, { favorite: !v.local.favorite }); }}>{v.local.favorite ? "Saved" : "Save"}</button>
                <div className="venue-name"><strong>{v.name}</strong><span>{v.location} · {v.drive}</span></div>
                <div className="tags">{v.style.split(",").slice(0, 2).map(x => <span key={x}>{x.trim()}</span>)}</div>
                <div className="venue-cost"><strong>{v.total == null ? "Quote needed" : money.format(v.total)}</strong><span>estimated total</span></div>
                <span className={`pill ${fitClass(v.fit)}`}>{v.fit}</span>
                <label className="compare" onClick={e => e.stopPropagation()}><input type="checkbox" checked={!!v.local.compare} onChange={e => updateVenue(v.id, { compare: e.target.checked })} />Compare</label>
              </article>)}</div>;
            })}
            {!visible.length && <div className="empty"><h3>No venues match this view</h3><p>Try clearing a filter or saving a few favorites first.</p></div>}
          </section>
        </div>
        <aside className="actions-panel">
          <p className="eyebrow">Next actions</p>
          <button onClick={() => setEditingAssumptions(true)}><strong>Refine the numbers</strong><span>Adjust guest count and DIY assumptions.</span></button>
          <button onClick={() => setActive("Compare")}><strong>Compare venues</strong><span>{compareCount ? `${compareCount} selected and ready` : "Select up to four strong options."}</span></button>
          <button onClick={() => setActive("Outreach")}><strong>Start outreach</strong><span>Track contact, quotes, tours, and replies.</span></button>
          <button onClick={() => setFitFilter("Quote needed")}><strong>Chase missing quotes</strong><span>{counts["Quote needed"]} venues still need pricing.</span></button>
          <div className="tip"><strong>Research note</strong><p>PDF details are included as dedicated venue records, with their original source names and follow-up questions.</p></div>
        </aside>
      </div>
    </main>
    {editingAssumptions && <AssumptionsModal assumptions={assumptions} setAssumptions={setAssumptions} onClose={() => setEditingAssumptions(false)} />}
    {detail && <VenueDetail venue={detail} assumptions={assumptions} saved={saved} updateVenue={updateVenue} onClose={() => setDetail(null)} />}
  </div>;
}
