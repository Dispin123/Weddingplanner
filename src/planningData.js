window.planningDefaults = {
  wedding: {
    couple: "Our Wedding",
    date: "2028-06-10",
    overallBudget: 45000,
    guestGoal: 120,
    location: "Middleborough, MA"
  },
  budget: [
    { id:"budget-venue", category:"Venue, food & bar", vendor:"", estimated:20000, actual:0, paid:0, due:"", notes:"Target from venue research" },
    { id:"budget-photo", category:"Photography", vendor:"", estimated:5000, actual:0, paid:0, due:"", notes:"" },
    { id:"budget-video", category:"Videography", vendor:"", estimated:2500, actual:0, paid:0, due:"", notes:"" },
    { id:"budget-music", category:"Music & entertainment", vendor:"", estimated:2500, actual:0, paid:0, due:"", notes:"" },
    { id:"budget-floral", category:"Florals & decor", vendor:"", estimated:4500, actual:0, paid:0, due:"", notes:"" },
    { id:"budget-attire", category:"Attire & beauty", vendor:"", estimated:4000, actual:0, paid:0, due:"", notes:"" },
    { id:"budget-stationery", category:"Stationery & postage", vendor:"", estimated:1200, actual:0, paid:0, due:"", notes:"" },
    { id:"budget-other", category:"Transportation, gifts & other", vendor:"", estimated:5300, actual:0, paid:0, due:"", notes:"" }
  ],
  tasks: [
    { id:"task-1", title:"Build venue shortlist", category:"Venue", due:"2026-07-15", status:"In progress", owner:"Both", priority:"High" },
    { id:"task-2", title:"Request venue quotes", category:"Venue", due:"2026-08-01", status:"Not started", owner:"Both", priority:"High" },
    { id:"task-3", title:"Draft guest list", category:"Guests", due:"2026-08-15", status:"Not started", owner:"Both", priority:"Medium" },
    { id:"task-4", title:"Research photographers", category:"Vendors", due:"2026-09-01", status:"Not started", owner:"Partner 1", priority:"Medium" },
    { id:"task-5", title:"Set total wedding budget", category:"Budget", due:"2026-07-01", status:"In progress", owner:"Both", priority:"High" }
  ],
  vendors: [
    { id:"vendor-1", category:"Photographer", name:"", contact:"", status:"Researching", estimate:5000, paid:0, notes:"" },
    { id:"vendor-2", category:"DJ / Band", name:"", contact:"", status:"Researching", estimate:2500, paid:0, notes:"" },
    { id:"vendor-3", category:"Florist", name:"", contact:"", status:"Researching", estimate:4500, paid:0, notes:"" }
  ],
  guests: [],
  tables: [
    { id:"table-1", name:"Table 1", seats:10 },
    { id:"table-2", name:"Table 2", seats:10 },
    { id:"table-3", name:"Table 3", seats:10 }
  ],
  schedule: [
    { id:"schedule-1", time:"09:00", title:"Hair & makeup begins", owner:"Wedding party", location:"Getting-ready suite" },
    { id:"schedule-2", time:"14:30", title:"First look and portraits", owner:"Photographer", location:"Venue grounds" },
    { id:"schedule-3", time:"16:00", title:"Ceremony", owner:"Coordinator", location:"Ceremony space" },
    { id:"schedule-4", time:"17:00", title:"Cocktail hour", owner:"Venue", location:"Cocktail space" },
    { id:"schedule-5", time:"18:00", title:"Reception begins", owner:"DJ / venue", location:"Reception space" }
  ],
  notes: [
    { id:"note-1", title:"Wedding vision", category:"Vision", body:"Coastal, country rustic, or chic. Relaxed guest experience with thoughtful food and music.", updated:"2026-06-12" }
  ]
};
