const APP_NAME = "Hotel Easy Pass";
let deferredInstallPrompt = null;

function readStoredJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : (JSON.parse(raw) ?? fallback);
  } catch (error) {
    console.warn("Hotel Easy Pass recovered invalid local data for " + key, error);
    return fallback;
  }
}

function readStoredArray(key) {
  const value = readStoredJSON(key, []);
  return Array.isArray(value) ? value : [];
}

const state = {
  hotel: readStoredJSON("hep_hotel", null) || { name: "", address: "", checkIn: "", checkOut: "", room: "" },
  traveler: readStoredJSON("hep_traveler", null) || { name: "", destination: "", tripType: "", travelers: 1, days: 1, hotel: "need", rental: "undecided", flight: "undecided", needs: [] },
  rewards: readStoredArray("hep_rewards"),
  notes: readStoredArray("hep_notes"),
  checklist: readStoredArray("hep_checklist"),
  packing: readStoredArray("hep_packing")
};
const PHOTO_DB = "hotel-easy-pass-photos";
const PHOTO_STORE = "room_photos";
function openPhotoDB(){return new Promise((resolve,reject)=>{const r=indexedDB.open(PHOTO_DB,1);r.onupgradeneeded=()=>r.result.createObjectStore(PHOTO_STORE,{keyPath:"id"});r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
function compressRoomPhoto(file){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>{const img=new Image();img.onload=()=>{const max=1280,scale=Math.min(1,max/Math.max(img.width,img.height));const canvas=document.createElement("canvas");canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale);canvas.getContext("2d").drawImage(img,0,0,canvas.width,canvas.height);resolve(canvas.toDataURL("image/jpeg",.78));};img.onerror=reject;img.src=reader.result;};reader.onerror=reject;reader.readAsDataURL(file);});}
async function saveRoomPhotos(type,files){const prepared=[];for(const file of files){prepared.push({id:crypto.randomUUID(),type,data:await compressRoomPhoto(file),name:file.name||"room-photo.jpg",created:new Date().toISOString(),hotel:state.hotel.name||"Hotel stay"});}const db=await openPhotoDB();return new Promise((resolve,reject)=>{const tx=db.transaction(PHOTO_STORE,"readwrite"),store=tx.objectStore(PHOTO_STORE);prepared.forEach(item=>store.put(item));tx.oncomplete=()=>resolve(prepared.length);tx.onerror=()=>reject(tx.error);});}
async function getRoomPhotos(){const db=await openPhotoDB();return new Promise((resolve,reject)=>{const r=db.transaction(PHOTO_STORE,"readonly").objectStore(PHOTO_STORE).getAll();r.onsuccess=()=>resolve((r.result||[]).sort((a,b)=>b.created.localeCompare(a.created)));r.onerror=()=>reject(r.error);});}
async function renderRoomPhotoLog(){const box=document.getElementById("roomPhotoLog");if(!box)return;try{const photos=await getRoomPhotos();if(!photos.length){box.innerHTML="<p class=\"empty\">No room photos saved yet. Your photos stay on this device.</p>";return;}box.innerHTML=photos.slice(0,12).map(p=>"<div class=\"room-photo\"><img src=\""+p.data+"\" alt=\""+esc(p.type==="check-in"?"Room check-in photo":"Room check-out photo")+"\"/><div><strong>"+(p.type==="check-in"?"Check-in":"Check-out")+"</strong><small>"+new Date(p.created).toLocaleString()+"</small></div></div>").join("");}catch(_){box.innerHTML="<p class=\"empty\">Photo storage is unavailable in this browser.</p>";}}
async function saveRoomPhotoSet(type){const input=document.getElementById(type==="check-in"?"checkInPhotos":"checkOutPhotos");const note=document.getElementById(type==="check-in"?"checkInPhotoNote":"checkOutPhotoNote");if(!input?.files?.length)return alert("Choose at least one room photo first.");try{const count=await saveRoomPhotos(type,Array.from(input.files));localStorage.setItem("hep_room_"+type+"_note",note?.value.trim()||"");input.value="";if(note)note.value="";trackEvent("room_photo_saved",{type,count});alert(count+" "+type+" photo"+(count===1?"":"s")+" saved on this device.");renderRoomPhotoLog();if(window.hepCloud?.sync)window.hepCloud.sync();}catch(_){alert("The photos could not be saved. Please try again.");}}

const defaultChecklist = [
  "Confirm reservation",
  "Check check-in time",
  "Save hotel address",
  "Check room before unpacking",
  "Locate exits",
  "Save checkout time",
  "Check room before leaving"
];

const defaultPacking = ["ID / wallet", "Phone + charger", "Medications", "Toiletries", "Clothes", "Travel documents"];

function persist() {
  localStorage.setItem("hep_hotel", JSON.stringify(state.hotel));
  localStorage.setItem("hep_traveler", JSON.stringify(state.traveler));
  localStorage.setItem("hep_rewards", JSON.stringify(state.rewards));
  localStorage.setItem("hep_notes", JSON.stringify(state.notes));
  localStorage.setItem("hep_checklist", JSON.stringify(state.checklist));
  localStorage.setItem("hep_packing", JSON.stringify(state.packing));
}

function maps(search) { trackEvent("maps_search", { query: search });
  window.open("https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(search), "_blank");
}

function esc(text) {
  return String(text ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#039;");
}

function money(value) {
  return Number(value || 0).toLocaleString(undefined, { style: "currency", currency: "USD" });
}

function render(){
  if(window.hepBilling?.configured && window.hepBilling.ready && !window.hepBilling.hasAccess){document.getElementById('app').innerHTML='<section class="journey-card"><h1>Unlock Traveler Pass</h1><p class="journey-lead">Sign in or create an account above, then complete the one-time unlock to access the full Hotel Easy Pass traveler experience.</p><p class="journey-note">Your local trip information remains on this device. Payment unlocks this account on supported devices.</p></section>';return;}
  const t=state.traveler;
  if(!t.name){
    renderNameStep();
    return;
  }
  if(!t.inputMode){ renderJourneyStep("mode"); return; }
  if(!t.onboardingComplete){ renderJourneyStep(t.onboardingStep||"trip"); return; }
  renderDashboard();
}

function renderNameStep(){
  document.getElementById("app").innerHTML=`
    <section class="journey-card">
      <div class="journey-logo">🏨</div>
      <span class="badge">HOTEL EASY PASS</span>
      <h1>Welcome! 👋</h1>
      <p class="journey-lead">Let's make your trip easier, one simple step at a time.</p>
      <label class="journey-label" for="travelerName">What should we call you?</label>
      <input id="travelerName" class="journey-input" autocomplete="given-name" placeholder="First name or nickname">
      <p class="journey-note">Don't worry. This isn't the name that will be used for your hotel, flight, or other reservations. We'll ask for that information when it's needed.</p>
      <button class="primary journey-button" onclick="beginJourney()">Let's Get Started →</button>
    </section>`;
  document.getElementById("travelerName")?.focus();
}

function beginJourney(){
  const input=document.getElementById("travelerName");
  const name=(input?.value||"").trim();
  if(!name){input?.focus();return;}
  state.traveler.name=name;
  state.traveler.inputMode="";
  state.traveler.onboardingStep="mode";
  state.traveler.onboardingComplete=false;
  persist();
  renderJourneyStep("mode");
}

function renderJourneyStep(step){
  const t=state.traveler;
  t.onboardingStep=step;
  persist();

  const tripChoices={
    Business:[
      ["🏢","Meeting / conference","Work travel, meetings or events"],
      ["💻","Working remotely","A productive place to work"],
      ["🚗","Traveling between locations","Convenience and transportation"],
      ["✈️","Flying in for business","Airport and work logistics"]
    ],
    Family:[
      ["🏖️","Vacation","A comfortable family getaway"],
      ["🎢","Attractions","Fun things for everyone"],
      ["👨‍👩‍👧","Visiting family","Easy family logistics"],
      ["🚗","Road trip","Stops, parking and convenience"]
    ],
    Leisure:[
      ["🌴","Vacation","Relax and enjoy the destination"],
      ["🎟️","Explore","Attractions, events and experiences"],
      ["🍽️","Food & fun","Restaurants, entertainment and local finds"],
      ["🚗","Road trip","Stops, sights and easy travel"]
    ],
    Emergency:[
      ["🚨","Urgent situation","Help me solve what matters right now"],
      ["🏨","Need somewhere to stay","Find a safe, practical place"],
      ["🚗","Need transportation","Help me get where I need to go"],
      ["❓","I'm not sure","Help me figure out the next step"]
    ]
  };

  const needChoices={
    Business:["🏨 A hotel that fits my work trip","📍 Something close to my meeting","🚗 Transportation","🅿️ Parking","🍽️ Business dining","🤫 Somewhere quiet to work"],
    Family:["👨‍👩‍👧 Family-friendly hotel","🏊 Pool or kid-friendly amenities","🍳 Breakfast","🎢 Things to do with kids","🛒 Groceries","🚗 Transportation"],
    Leisure:["🏨 A hotel","🍽️ Restaurants","🎟️ Attractions & events","🛍️ Shopping","🔥 Adventures & activities","🚗 Transportation"],
    Emergency:["🏨 A place to stay","🚗 Transportation","📍 Directions","🆘 Emergency help","💊 Nearby essential services","❓ Help me decide"]
  };

  const experienceChoices={
    Business:["🤫 Quiet & focused","📍 Close to where I need to be","🚗 Easy transportation","🍽️ Good business dining","🛏️ Comfortable & convenient"],
    Family:["👨‍👩‍👧 Family-friendly","🕊️ Quiet & comfortable","🏊 Fun for the kids","🎢 Close to attractions","🍳 Easy meals & amenities"],
    Leisure:["🌴 Relaxed","🎟️ Lots to do","🍽️ Food & nightlife","🔥 Daring & adventurous","✨ A little luxury"],
    Emergency:["🛟 Practical & immediate","📍 Closest useful option","💰 Keep it affordable","❓ You choose for me"]
  };

  const card=(kicker,title,body,html)=>`
    <section class="journey-card">
      <div class="journey-logo">🏨</div>
      <span class="badge">${kicker}</span>
      <h1>${title}</h1>
      <p class="journey-lead">${body}</p>
      ${html}
      <p class="journey-ai">Hotel Easy Pass uses your answers to decide what matters next. Your dashboard is built around the tools that fit your trip, not the whole catalogue.</p>
    </section>`;

  let html="";
  if(step==="mode"){
    html=card("START HERE","How would you like to tell us about your trip?","Choose whichever feels easiest. You can change the way you answer later.",`
      <div class="choice-grid">
        <button onclick="setInputMode('voice')">🎙️ <strong>Talk Out Loud</strong><small>Tell us naturally and we'll listen.</small></button>
        <button onclick="setInputMode('text')">⌨️ <strong>Type & Click</strong><small>Type your answers and choose what fits.</small></button>
      </div>`);
  } else if(step==="trip"){
    html=card("NICE TO MEET YOU, "+esc(t.name.toUpperCase()),"Where are you traveling?","Tell us where you're headed. Then we'll ask only what helps.",`
      <input id="destination" class="journey-input" placeholder="City, state or destination" value="${esc(t.destination)}">
      <div class="voice-row"><button class="secondary" onclick="speakDestination(this)">🎙️ Speak destination</button></div>
      <div class="choice-grid">
        <button onclick="chooseTrip('Business')">💼 <strong>Business</strong><small>Work, meetings or events</small></button>
        <button onclick="chooseTrip('Emergency')">🚨 <strong>Emergency</strong><small>I need help right now</small></button>
        <button onclick="chooseTrip('Leisure')">🌴 <strong>Leisure</strong><small>Vacation, fun or exploring</small></button>
        <button onclick="chooseTrip('Family')">👨‍👩‍👧 <strong>Family</strong><small>Traveling with family</small></button>
      </div>`);
  } else if(step==="travelers"){
    html=card(t.tripType.toUpperCase()+" TRIP","Who's traveling?","We'll use this only to keep recommendations relevant.",`
      <div class="number-row"><button onclick="adjustTravelers(-1)">−</button><strong id="travelerCount">${t.travelers}</strong><button onclick="adjustTravelers(1)">+</button></div>
      <button class="primary journey-button" onclick="nextJourney('days')">Continue →</button>`);
  } else if(step==="days"){
    html=card("TRIP LENGTH","How many days will you be staying?","A rough number is fine. You can change it later.",`
      <div class="number-row"><button onclick="adjustDays(-1)">−</button><strong id="dayCount">${t.days}</strong><button onclick="adjustDays(1)">+</button></div>
      <button class="primary journey-button" onclick="nextJourney('hotel')">Continue →</button>`);
  } else if(step==="hotel"){
    html=card("STAY","Do you already have a hotel?","We'll only help with a hotel if you need one.",`
      <div class="choice-grid"><button onclick="setJourneyChoice('hotel','have')">🏨 <strong>I have one</strong></button><button onclick="setJourneyChoice('hotel','need')">🔎 <strong>I need one</strong></button></div>`);
  } else if(step==="rental"){
    html=card("TRANSPORTATION","Do you need a rental car?","We'll keep transportation recommendations relevant to your trip.",`
      <div class="choice-grid"><button onclick="setJourneyChoice('rental','have')">🚗 <strong>I have one</strong></button><button onclick="setJourneyChoice('rental','need')">🔎 <strong>I need one</strong></button><button onclick="setJourneyChoice('rental','no')">🚶 <strong>No rental needed</strong></button><button onclick="setJourneyChoice('rental','undecided')">❓ <strong>Not sure yet</strong></button></div>`);
  } else if(step==="flight"){
    html=card("FLIGHT","What about your flight?","We'll keep flight planning separate from your reservation details.",`
      <div class="choice-grid"><button onclick="setJourneyChoice('flight','have')">✈️ <strong>I have one</strong></button><button onclick="setJourneyChoice('flight','need')">🔎 <strong>I need one</strong></button><button onclick="setJourneyChoice('flight','no')">🚗 <strong>No flight needed</strong></button><button onclick="setJourneyChoice('flight','undecided')">❓ <strong>Not sure yet</strong></button></div>`);
  } else if(step==="needs"){
    html=card("ONE MORE THING","Any certain needs or wants during your trip?","We'll use your answer to decide what to ask next.",`
      <div class="choice-grid">
        <button onclick="setNeedsMode('yes')">✅ <strong>Yes, I need...</strong><small>Tell us what would make this trip easier.</small></button>
        <button onclick="setNeedsMode('no')">👍 <strong>No, I got this...</strong><small>I'll handle the details myself.</small></button>
        <button onclick="setNeedsMode('help')" class="wide-choice">❓ <strong>I have no clue, help me choose</strong><small>We'll figure out what fits your trip.</small></button>
      </div>`);
  } else if(step==="needChoice"){
    const choices=needChoices[t.tripType]||needChoices.Leisure;
    html=card("TELL US WHAT YOU NEED","What do you need?","These choices are based on your trip, not a generic travel menu.",`
      <div class="choice-grid">${choices.map((x,i)=>`<button onclick="chooseNeed(${i})">${x}</button>`).join("")}<button onclick="chooseNeed(-1)">➕ <strong>Something else</strong></button></div>`);
  } else if(step==="experience"){
    const choices=experienceChoices[t.tripType]||experienceChoices.Leisure;
    html=card("YOUR EXPERIENCE","What would make this trip feel right?","Pick what matters most. You can choose more than one later if it makes sense.",`
      <div class="choice-grid">${choices.map((x,i)=>`<button onclick="chooseExperience(${i})">${x}</button>`).join("")}<button onclick="chooseExperience(-1)">❓ <strong>Help me choose</strong></button></div>`);
  } else if(step==="help"){
    const choices=experienceChoices[t.tripType]||experienceChoices.Leisure;
    html=card("LET US HELP","A couple of quick choices will help us figure it out.","You don't need to know the travel answer. Just tell us what sounds better.",`
      <p class="journey-question">Would you rather have...</p>
      <div class="choice-grid">${choices.slice(0,4).map((x,i)=>`<button onclick="chooseExperience(${i})">${x}</button>`).join("")}</div>
      <button class="secondary journey-button" onclick="chooseExperience(-1)">❓ You choose for me</button>`);
  } else if(step==="done"){
    html=card("YOUR TRIP PROFILE","We've got the basics.","Hotel Easy Pass will keep your trip focused on the things you actually told us you want.",`
      <div class="profile-summary">${tripProfileHtml()}</div>
      <button class="primary journey-button" onclick="finishOnboarding()">Build My Trip →</button>
      <button class="secondary journey-button" onclick="renderJourneyStep('needs')">Change an answer</button>`);
  }
  document.getElementById("app").innerHTML=html;
  if(step==="trip") document.getElementById("destination")?.focus();
  if(step==="mode" && t.inputMode==="voice") startVoiceCapture();
}

function setInputMode(mode){
  state.traveler.inputMode=mode;
  state.traveler.onboardingStep="trip";
  persist();
  renderJourneyStep("trip");
}

function chooseTrip(type){
  const d=document.getElementById("destination")?.value.trim();
  if(!d){document.getElementById("destination")?.focus();return;}
  state.traveler.destination=d;
  state.traveler.tripType=type;
  state.traveler.onboardingStep="travelers";
  persist();
  renderJourneyStep("travelers");
}

function adjustTravelers(delta){state.traveler.travelers=Math.max(1,Math.min(20,state.traveler.travelers+delta));const el=document.getElementById("travelerCount");if(el)el.textContent=state.traveler.travelers;persist();}
function adjustDays(delta){state.traveler.days=Math.max(1,Math.min(90,state.traveler.days+delta));const el=document.getElementById("dayCount");if(el)el.textContent=state.traveler.days;persist();}
function nextJourney(step){state.traveler.onboardingStep=step;persist();renderJourneyStep(step);}

function setJourneyChoice(key,value){
  state.traveler[key]=value;
  persist();
  const order={hotel:"rental",rental:"flight",flight:"needs"};
  const next=order[key];
  if(next==="needs") renderJourneyStep("needs"); else renderJourneyStep(next);
}

function setNeedsMode(mode){
  state.traveler.needsMode=mode;
  if(mode==="yes"){state.traveler.onboardingStep="needChoice";renderJourneyStep("needChoice");return;}
  if(mode==="help"){state.traveler.onboardingStep="help";renderJourneyStep("help");return;}
  state.traveler.needs=[];
  state.traveler.experience="I got this";
  state.traveler.onboardingStep="done";
  renderJourneyStep("done");
}

function chooseNeed(index){
  const labels={
    Business:["work-friendly hotel","hotel near the meeting","transportation","parking","business dining","quiet place to work"],
    Family:["family-friendly hotel","kid-friendly amenities","breakfast","kid activities","groceries","transportation"],
    Leisure:["hotel","restaurants","attractions and events","shopping","adventures and activities","transportation"],
    Emergency:["place to stay","transportation","directions","emergency help","nearby essential services","help deciding"]
  };
  const list=labels[state.traveler.tripType]||labels.Leisure;
  if(index>=0) state.traveler.needs=[list[index]];
  else state.traveler.needs=["something else"];
  state.traveler.onboardingStep="experience";
  persist();
  renderJourneyStep("experience");
}

function chooseExperience(index){
  const labels={
    Business:["quiet and focused","close to where I need to be","easy transportation","good business dining","comfortable and convenient"],
    Family:["family-friendly","quiet and comfortable","fun for the kids","close to attractions","easy meals and amenities"],
    Leisure:["relaxed","lots to do","food and nightlife","daring and adventurous","a little luxury"],
    Emergency:["practical and immediate","closest useful option","affordable","you choose for me"]
  };
  const list=labels[state.traveler.tripType]||labels.Leisure;
  state.traveler.experience=index>=0?list[index]:"help me choose";
  state.traveler.onboardingStep="done";
  persist();
  renderJourneyStep("done");
}

function tripProfileHtml(){
  const t=state.traveler;
  return `
    <div class="profile-chip-row">
      <span>📍 ${esc(t.destination)}</span><span>${esc(t.tripType)}</span><span>👥 ${t.travelers}</span><span>📅 ${t.days} day${t.days===1?"":"s"}</span>
    </div>
    <p><strong>Hotel:</strong> ${esc(t.hotel==="need"?"Need help finding one":"Already have one")}</p>
    <p><strong>Rental:</strong> ${esc(t.rental==="need"?"Need one":t.rental==="have"?"Already have one":t.rental==="no"?"No rental needed":"Not sure yet")}</p>
    <p><strong>Flight:</strong> ${esc(t.flight==="need"?"Need help finding one":t.flight==="have"?"Already have one":t.flight==="no"?"No flight needed":"Not sure yet")}</p>
    <p><strong>Needs:</strong> ${esc((t.needs&&t.needs.length)?t.needs.join(", "):"None specified")}</p>
    <p><strong>Experience:</strong> ${esc(t.experience||"We'll help choose")}</p>`;
}

function finishOnboarding(){
  state.traveler.onboardingComplete=true;
  state.traveler.onboardingStep="done";
  persist();
  renderDashboard();
}

function resetTravelerJourney(){
  state.traveler={
    name:state.traveler.name||"",
    destination:"",
    tripType:"",
    travelers:1,
    days:1,
    hotel:"need",
    rental:"undecided",
    flight:"undecided",
    needs:[],
    needsMode:"",
    experience:"",
    inputMode:"",
    onboardingStep:"mode",
    onboardingComplete:false
  };
  persist();
  render();
}

let voiceRecognition=null;
function getSpeechRecognition(){
  return window.SpeechRecognition||window.webkitSpeechRecognition||null;
}
function speakAnswer(fieldId, buttonEl){
  const C=getSpeechRecognition();
  if(!C){alert("Voice input isn't available in this browser. Please use Type & Click.");return;}
  if(voiceRecognition){try{voiceRecognition.abort();}catch(_){}}
  voiceRecognition=new C();
  voiceRecognition.lang="en-US";
  voiceRecognition.continuous=false;
  voiceRecognition.interimResults=false;
  voiceRecognition.maxAlternatives=1;
  const field=document.getElementById(fieldId);
  const button=buttonEl||null;
  if(button){button.textContent="🎙️ Listening...";button.disabled=true;}
  voiceRecognition.onresult=e=>{
    const text=e.results?.[0]?.[0]?.transcript?.trim()||"";
    if(field) field.value=text;
    if(field) field.dispatchEvent(new Event("input",{bubbles:true}));
  };
  voiceRecognition.onerror=()=>{
    if(button){button.textContent="🎙️ Speak";button.disabled=false;}
  };
  voiceRecognition.onend=()=>{
    if(button){button.textContent="🎙️ Speak";button.disabled=false;}
  };
  try{voiceRecognition.start();}catch(_){
    if(button){button.textContent="🎙️ Speak";button.disabled=false;}
  }
}
function speakDestination(buttonEl){speakAnswer("destination",buttonEl);}


function renderTripIntro(){
  const t=state.traveler;
  if(!t?.onboardingComplete) return "";
  const needs=(t.needs&&t.needs.length)?t.needs.join(", "):"No specific needs";
  return `
    <section class="trip-intro">
      <div class="eyebrow">YOUR TRIP, YOUR WAY</div>
      <h2>Hi ${esc(t.name)} 👋</h2>
      <p><strong>${esc(t.destination)}</strong> · ${esc(t.tripType)} · ${t.travelers} traveler${t.travelers===1?"":"s"} · ${t.days} day${t.days===1?"":"s"}</p>
      <p>Needs: ${esc(needs)} · Experience: ${esc(t.experience||"We'll help choose")}</p>
      <div class="trip-intro-actions">
        <button onclick="renderJourneyStep('needs')">✏️ Change trip answers</button>
        <button onclick="resetTravelerJourney()">🔄 Start a different trip</button>
      </div>
    </section>`;
}

/* ---------- Intent-aware traveller tools ----------
   The questionnaire already records a trip intent (Business / Emergency / Leisure /
   Family) and the needs the traveller picked. Each intent maps to the tools that
   actually apply to it, so a Leisure trip never opens on an emergency panel and an
   emergency trip never opens on a rewards wallet. */

const TRIP_TOOL_SETS = {
  Business: ["workSpace", "quietSpace", "budget", "tip"],
  Emergency: ["emergency", "directions", "essentials", "hotelContact", "tip"],
  Family: ["familyNeeds", "activities", "checklists"],
  Leisure: ["nearby", "budget", "marketplace", "checklists", "rewards"]
};

// Fallback when a stored profile predates trip types: show every tool rather than
// hiding something the traveller may still need.
const ALL_TOOL_KEYS = [
  "nearby", "budget", "marketplace", "checklists", "rewards",
  "workSpace", "quietSpace", "emergency", "directions", "essentials",
  "hotelContact", "familyNeeds", "activities", "tip"
];

// A stated need pulls its tool to the front and adds a search that matches the need.
const NEED_HINTS = {
  Business: [
    { match: "parking", tool: "workSpace", search: ["🅿", "Parking", "parking"] },
    { match: "dining", tool: "workSpace", search: ["🍽", "Business dining", "business dining"] },
    { match: "meeting", tool: "workSpace", search: ["📍", "Near my meeting", "conference venue"] },
    { match: "quiet", tool: "quietSpace" }
  ],
  Family: [
    { match: "breakfast", tool: "familyNeeds", search: ["🍳", "Breakfast", "breakfast"] },
    { match: "groceries", tool: "familyNeeds", search: ["🛒", "Groceries", "grocery store"] },
    { match: "kid", tool: "activities" },
    { match: "transportation", tool: "familyNeeds", search: ["🚗", "Transportation", "car rental"] }
  ],
  Leisure: [
    { match: "shopping", tool: "nearby", search: ["🛍", "Shopping", "shopping"] },
    { match: "attractions", tool: "nearby", search: ["🎟", "Attractions", "attractions"] },
    { match: "restaurants", tool: "nearby", search: ["🍽", "Restaurants", "restaurants"] },
    { match: "adventures", tool: "nearby", search: ["🔥", "Adventures", "adventure activities"] },
    { match: "transportation", tool: "nearby", search: ["🚗", "Transportation", "car rental"] }
  ],
  Emergency: [
    { match: "transportation", tool: "directions", search: ["🚗", "Transportation", "car rental"] },
    { match: "directions", tool: "directions" },
    { match: "emergency help", tool: "emergency" },
    { match: "essential services", tool: "essentials" }
  ]
};

// The steps on the trip command card follow the intent too.
const COMMAND_STEPS = {
  Business: ["Save your hotel", "Find printing & Wi-Fi", "Track your budget", "Share the plan"],
  Emergency: ["Save where you're staying", "Get directions", "Find nearby help", "Share your trip info"],
  Family: ["Save your hotel", "Find family-friendly food", "Set your checklists", "Share the plan"],
  Leisure: ["Save your hotel", "Find food & attractions", "Track your budget", "Share the plan"]
};

// The command card's primary button jumps to the tool that matters most for the intent.
const COMMAND_CTAS = {
  Business: { label: "🖨 Work essentials", tool: "workSpace" },
  Emergency: { label: "📍 Get directions", tool: "directions" },
  Family: { label: "👨‍👩‍👧 Family essentials", tool: "familyNeeds" },
  Leisure: { label: "📍 Explore near me", tool: "explore" }
};

const INTENT_HEADLINES = {
  Business: "Everything a work trip needs, without the noise.",
  Emergency: "The help you need, while you need it.",
  Family: "Everything a family trip needs, on one screen.",
  Leisure: "Everything you need for a smoother hotel stay."
};

function renderSearchChips(searches) {
  if (!searches || !searches.length) return "";
  return `<div class="chips">${searches.map(s => `<button onclick="quickSearch('${esc(s[2])}')">${s[0]} ${esc(s[1])}</button>`).join("")}</div>`;
}

const TOOL_SECTIONS = {
  nearby: {
    id: "explore",
    nav: { icon: "📍", label: "Explore" },
    html: (extra) => `
      <section class="quick-grid" id="explore">
        <button onclick="maps('restaurants near me')">🍔<span>Food</span></button>
        <button onclick="maps('attractions near me')">🎟️<span>Attractions</span></button>
        <button onclick="maps('grocery stores near me')">🛒<span>Groceries</span></button>
        <button onclick="maps('gas stations near me')">⛽<span>Gas</span></button>
        <button onclick="maps('pharmacy near me')">💊<span>Pharmacy</span></button>
        <button onclick="maps('coffee near me')">☕<span>Coffee</span></button>
        <button onclick="maps('laundromat near me')">🧺<span>Laundry</span></button>
        <button onclick="maps('bank ATM near me')">🏧<span>ATM</span></button>
        <button onclick="maps('urgent care near me')">🩺<span>Urgent Care</span></button>
      </section>

      <section class="card" id="nearbyFinder">
        <div class="section-head"><div><span class="kicker">DISCOVER</span><h2>🔎 Nearby Finder</h2></div></div>
        <p>Search for a place, service, restaurant, attraction or deal and open the results in Maps.</p><div class="popular-searches"><strong>Popular right now</strong><div class="chips"><button onclick="quickSearch('best cheap restaurants')">🍔 Cheap restaurants</button><button onclick="quickSearch('free things to do')">🎟️ Free things to do</button><button onclick="quickSearch('grocery store')">🛒 Groceries</button><button onclick="quickSearch('gas station')">⛽ Gas</button></div></div>
        <div class="search-row">
          <input id="dealSearch" placeholder="Try: pizza, museum, discounts, grocery...">
          <button class="primary" onclick="searchDeals()">Search</button>
        </div>
        <div class="chips">
          <button onclick="quickSearch('cheap eats')">Cheap eats</button>
          <button onclick="quickSearch('family activities')">Family fun</button>
          <button onclick="quickSearch('free attractions')">Free attractions</button>
          <button onclick="quickSearch('hotel discounts')">Hotel deals</button>
        </div>
        ${renderSearchChips(extra)}
      </section>`
  },
  budget: {
    id: "money",
    nav: { icon: "💰", label: "Budget" },
    html: () => `
      <section class="card" id="money">
        <div class="section-head"><div><span class="kicker">SAVE & TRACK</span><h2>💰 Trip Budget</h2></div></div>
        <div class="budget-grid">
          <input id="hotelCost" type="number" min="0" step="0.01" placeholder="Hotel">
          <input id="foodCost" type="number" min="0" step="0.01" placeholder="Food">
          <input id="gasCost" type="number" min="0" step="0.01" placeholder="Gas">
          <input id="funCost" type="number" min="0" step="0.01" placeholder="Activities">
          <input id="otherCost" type="number" min="0" step="0.01" placeholder="Other">
          <input id="budgetLimit" type="number" min="0" step="0.01" placeholder="Trip budget limit">
        </div>
        <button class="wide primary" onclick="calculateBudget()">Calculate trip cost</button>
        <div id="budgetResult" class="result"></div>
      </section>`
  },
  marketplace: {
    id: "marketplace",
    nav: { icon: "✈️", label: "Marketplace" },
    html: () => `
      <section class="card revenue-card" id="marketplace">
        <div class="section-head"><div><span class="kicker">BOOK & SAVE</span><h2>✈️ Travel Marketplace</h2></div><span class="partner-badge">PARTNER READY</span></div>
        <p>Compare hotels, activities and travel services. Partner links can be connected here so Hotel Easy Pass can earn when users book.</p>
        <div class="market-grid">
          <a class="market-item" data-partner="booking" href="https://www.booking.com/" target="_blank" rel="noopener noreferrer"><strong>🏨 Hotels</strong><small>Find a stay</small></a>
          <a class="market-item" data-partner="viator" href="https://www.viator.com/" target="_blank" rel="noopener noreferrer"><strong>🎟️ Experiences</strong><small>Things to do</small></a>
          <a class="market-item" data-partner="skyscanner" href="https://www.skyscanner.com/" target="_blank" rel="noopener noreferrer"><strong>✈️ Flights</strong><small>Compare flights</small></a>
          <a class="market-item" data-partner="resortpass" href="https://www.resortpass.com/" target="_blank" rel="noopener noreferrer"><strong>🏖️ Day Passes</strong><small>Hotels & pools</small></a>
        </div>
        <button class="wide primary" onclick="scrollToId('stay');trackEvent('marketplace_cta')">🏨 Have a hotel? Build your stay dashboard</button>
        <div class="affiliate-note"><strong>Affiliate disclosure:</strong> These are ordinary outbound links until approved partner tracking is connected. If an affiliate relationship is activated later, Hotel Easy Pass may earn a commission on qualifying bookings at no extra cost to you. Prices are set by the partner.</div>
      </section>`
  },
  checklists: {
    id: "tools",
    nav: { icon: "🧳", label: "Checklists" },
    html: () => `
      <section class="card" id="tools">
        <div class="section-head"><div><span class="kicker">READY, SET, GO</span><h2>🧳 Travel Checklists</h2></div></div>

        <div class="tool-block">
          <h3>✅ Hotel Stay Checklist</h3>
          <div id="checklist"></div>
          <button class="secondary wide" onclick="resetChecklist()">Reset checklist</button>
        </div>

        <div class="tool-block">
          <h3>🎒 Packing Checklist</h3>
          <div id="packing"></div>
          <div class="search-row">
            <input id="packingItem" placeholder="Add packing item">
            <button class="primary" onclick="addPacking()">Add</button>
          </div>
        </div>
      </section>`
  },
  rewards: {
    id: "rewardsWallet",
    nav: { icon: "🎯", label: "Rewards" },
    html: () => `
      <section class="card" id="rewardsWallet">
        <div class="section-head"><div><span class="kicker">REWARDS</span><h2>🎯 Rewards Wallet</h2></div></div>
        <p>Keep reward balances handy without storing passwords or payment information.</p>
        <div class="form two">
          <input id="rewardName" placeholder="Hotel or rewards program">
          <input id="rewardPoints" type="number" min="0" placeholder="Points">
        </div>
        <button class="wide primary" onclick="addReward()">Add Rewards</button>
        <div id="rewards"></div>
      </section>`
  },
  workSpace: {
    id: "workSpace",
    nav: { icon: "🖨", label: "Work" },
    html: (extra) => `
      <section class="card" id="workSpace">
        <div class="section-head"><div><span class="kicker">GET THE JOB DONE</span><h2>🖨 Wi-Fi &amp; Printing</h2></div><span class="partner-badge">BUSINESS</span></div>
        <p>Printing, a business centre and somewhere with reliable Wi-Fi — all close to your hotel.</p>
        <div class="chips">
          <button onclick="quickSearch('printing')">🖨 Printing</button>
          <button onclick="quickSearch('business center')">🏢 Business centre</button>
          <button onclick="quickSearch('wifi cafe')">📶 Wi-Fi café</button>
          <button onclick="quickSearch('coworking space')">💻 Coworking space</button>
        </div>
        ${renderSearchChips(extra)}
        <button class="wide secondary" onclick="scrollToId('stay')">🏨 My hotel details</button>
      </section>`
  },
  quietSpace: {
    id: "quietSpace",
    nav: { icon: "🤫", label: "Quiet" },
    html: (extra) => `
      <section class="card" id="quietSpace">
        <div class="section-head"><div><span class="kicker">HEADSPACE</span><h2>🤫 Somewhere Quiet to Work</h2></div><span class="partner-badge">BUSINESS</span></div>
        <p>Need a call, a deadline or a clear head? These are the places travellers usually try first.</p>
        <div class="chips">
          <button onclick="quickSearch('quiet cafe to work in')">☕ Quiet café</button>
          <button onclick="quickSearch('library')">📚 Library</button>
          <button onclick="quickSearch('hotel lobby')">🏨 Hotel lobby</button>
          <button onclick="quickSearch('park')">🌳 Park</button>
        </div>
        ${renderSearchChips(extra)}
      </section>`
  },
  emergency: {
    id: "emergency",
    nav: { icon: "🆘", label: "Emergency" },
    html: () => `
      <section class="card emergency-card" id="emergency">
        <div class="section-head"><div><span class="kicker">WHEN PLANS GO SIDEWAYS</span><h2>🆘 Emergency Travel</h2></div><span class="partner-badge">HELP FAST</span></div>
        <p>Life happens. Hotel Easy Pass keeps the important information close so you can focus on getting help instead of figuring out what to do next.</p>
        <div class="emergency-grid">
          <a class="emergency-action" href="tel:911" onclick="trackEvent('emergency_911')"><strong>📞 Call 911</strong><span>Emergency services</span></a>
          <button class="emergency-action" onclick="openEmergencyDirections()"><strong>🏥 Find medical help</strong><span>Search nearby urgent care and hospitals</span></button>
          <button class="emergency-action" onclick="shareEmergencyInfo()"><strong>📤 Share my trip info</strong><span>Share saved hotel details with someone you trust</span></button>
          <button class="emergency-action" onclick="scrollToId('stay');trackEvent('emergency_hotel_info')"><strong>🏨 Show my hotel</strong><span>Quick access to your saved stay</span></button>
        </div>
        <div class="emergency-note"><strong>Important:</strong> For an immediate emergency, call 911. Hotel Easy Pass is a travel organization tool, not a substitute for emergency services or professional medical care.</div>
      </section>`
  },
  directions: {
    id: "directions",
    nav: { icon: "🧭", label: "Directions" },
    html: (extra) => `
      <section class="card" id="directions">
        <div class="section-head"><div><span class="kicker">GET THERE</span><h2>🧭 Directions</h2></div><span class="partner-badge">HELP FAST</span></div>
        <p>Get from where you are to where you need to be — your hotel, medical care or the nearest pharmacy.</p>
        <div class="button-row">
          <button class="primary" onclick="openHotelMap()">🏨 Directions to my hotel</button>
          <button class="secondary" onclick="maps('hospital near me')">🏥 Nearest hospital</button>
        </div>
        <div class="chips">
          <button onclick="quickSearch('24 hour pharmacy')">💊 24h pharmacy</button>
          <button onclick="quickSearch('police station')">🚓 Police station</button>
          <button onclick="quickSearch('car rental')">🚗 Car rental</button>
          <button onclick="quickSearch('taxi stand')">🚕 Taxi</button>
        </div>
        ${renderSearchChips(extra)}
      </section>`
  },
  essentials: {
    id: "essentials",
    nav: { icon: "🚨", label: "Essentials" },
    html: () => `
      <section class="card emergency" id="essentials">
        <span class="kicker">QUICK HELP</span>
        <h2>🚨 Nearby Essentials</h2>
        <p>Open local results for important services.</p>
        <div class="essential-grid">
          <button onclick="maps('hospital near me')">🏥 Hospital</button>
          <button onclick="maps('urgent care near me')">🩺 Urgent Care</button>
          <button onclick="maps('police station near me')">🚓 Police</button>
          <button onclick="maps('24 hour pharmacy near me')">💊 Pharmacy</button>
        </div>
        <a class="call911" href="tel:911">Emergency: 911</a>
      </section>`
  },
  hotelContact: {
    id: "hotelContact",
    nav: { icon: "🏨", label: "My Hotel" },
    html: () => {
      const h = state.hotel || {};
      const saved = Boolean(h.name || h.address || h.room);
      const checkIn = h.checkIn && !Number.isNaN(new Date(h.checkIn).getTime())
        ? `<small>🕐 Check-in ${esc(new Date(h.checkIn).toLocaleString())}</small>` : "";
      return `
      <section class="card" id="hotelContact">
        <div class="section-head"><div><span class="kicker">YOUR HOST</span><h2>🏨 Hotel Contact</h2></div><span class="partner-badge">${saved ? "SAVED" : "NOT SAVED"}</span></div>
        ${saved ? `
        <div class="stay-summary" id="hotelContactSummary">
          <div><strong>${esc(h.name || "Hotel stay")}</strong>${h.room ? ` <span class="room">Room ${esc(h.room)}</span>` : ""}</div>
          ${h.address ? `<small>📍 ${esc(h.address)}</small>` : `<small class="muted">No address saved yet.</small>`}
          ${checkIn}
        </div>` : `<p class="muted">Save your hotel details and they will be here when you need to tell someone where you are staying.</p>`}
        <div class="button-row">
          <button class="primary" onclick="scrollToId('stay')">🏨 ${saved ? "Edit stay details" : "Save my hotel"}</button>
          <button class="secondary" onclick="openHotelMap()">📍 Directions</button>
          <button class="secondary" onclick="shareEmergencyInfo()">📤 Share my trip info</button>
        </div>
      </section>`;
    }
  },
  familyNeeds: {
    id: "familyNeeds",
    nav: { icon: "👨‍👩‍👧", label: "Family" },
    html: (extra) => `
      <section class="card" id="familyNeeds">
        <div class="section-head"><div><span class="kicker">EVERYBODY LOOKS AFTER</span><h2>👨‍👩‍👧 Kids &amp; Family Needs</h2></div><span class="partner-badge">FAMILY</span></div>
        <p>Food the kids will eat, supplies for the room, and somewhere to burn energy before dinner.</p>
        <div class="essential-grid">
          <button onclick="quickSearch('kid friendly restaurant')">🍽 Kid-friendly food</button>
          <button onclick="quickSearch('grocery store')">🛒 Groceries</button>
          <button onclick="quickSearch('pharmacy')">💊 Pharmacy</button>
          <button onclick="quickSearch('playground')">🛝 Playground</button>
        </div>
        ${renderSearchChips(extra)}
      </section>`
  },
  activities: {
    id: "activities",
    nav: { icon: "🎢", label: "Activities" },
    html: (extra) => `
      <section class="card" id="activities">
        <div class="section-head"><div><span class="kicker">MAKE A DAY OF IT</span><h2>🎢 Family Activities</h2></div><span class="partner-badge">FAMILY</span></div>
        <p>Things to do together, from a quick stop on the way to somewhere that fills the whole day.</p>
        <div class="essential-grid">
          <button onclick="quickSearch('family activities')">🎪 Family activities</button>
          <button onclick="quickSearch('zoo')">🦁 Zoo</button>
          <button onclick="quickSearch('aquarium')">🐠 Aquarium</button>
          <button onclick="quickSearch('movie theater')">🎬 Movie theater</button>
        </div>
        ${renderSearchChips(extra)}
      </section>`
  },
  tip: {
    id: "tip",
    nav: { icon: "💵", label: "Tip" },
    html: () => `
      <section class="card" id="tip">
        <div class="section-head"><div><span class="kicker">READY, SET, GO</span><h2>💵 Tip Calculator</h2></div></div>
        <div class="tool-block">
          <div class="budget-grid">
            <input id="tipBill" type="number" min="0" step="0.01" placeholder="Bill amount">
            <input id="tipPercent" type="number" min="0" step="1" value="20" placeholder="Tip %">
            <input id="tipPeople" type="number" min="1" step="1" value="1" placeholder="People">
          </div>
          <button class="wide primary" onclick="calculateTip()">Calculate tip</button>
          <div id="tipResult" class="result"></div>
        </div>
      </section>`
  }
};

// Resolve the stored trip profile into the ordered list of tools to render.
function resolveTripTools() {
  const t = state.traveler || {};
  const type = t.tripType || "";
  const keys = (TRIP_TOOL_SETS[type] || ALL_TOOL_KEYS).slice();
  const hints = NEED_HINTS[type] || [];
  const needs = (Array.isArray(t.needs) ? t.needs : []).map(n => String(n || "").toLowerCase());
  const searches = {};
  const matched = [];
  for (const hint of hints) {
    if (!needs.some(need => need.includes(hint.match))) continue;
    if (!keys.includes(hint.tool)) keys.push(hint.tool);
    if (!matched.includes(hint.tool)) matched.push(hint.tool);
    if (hint.search) {
      if (!searches[hint.tool]) searches[hint.tool] = [];
      if (!searches[hint.tool].some(s => s[2] === hint.search[2])) searches[hint.tool].push(hint.search);
    }
  }
  // Tools that answer a stated need come first; the rest keep their configured order.
  const ordered = matched.concat(keys.filter(key => !matched.includes(key)));
  return { type, keys: ordered.filter(key => TOOL_SECTIONS[key]), searches };
}

function renderDashboard() {
  trackEvent("app_open");
  const checklist = state.checklist.length ? state.checklist : defaultChecklist.map(text => ({ text, done: false }));
  const packing = state.packing.length ? state.packing : defaultPacking.map(text => ({ text, done: false }));
  if (!state.checklist.length) state.checklist = checklist;
  if (!state.packing.length) state.packing = packing;
  persist();

  const tripIntro=renderTripIntro();
  const plan=resolveTripTools();
  const tools=plan.keys.map(key=>({ key, def:TOOL_SECTIONS[key] })).filter(item=>item.def);
  const toolSections=tools.map(item=>item.def.html(plan.searches[item.key])).join("");
  const tripType=plan.type;
  const toolLabels=tools.map(item=>item.def.nav.label.toLowerCase());
  const navItems=[
    { id:"stay", icon:"🏨", label:"Stay" },
    { id:"myTrip", icon:"🧭", label:"My Trip" },
    ...tools.map(item=>({ id:item.def.id, icon:item.def.nav.icon, label:item.def.nav.label })),
    { id:"owners", icon:"🏨", label:"Owners" }
  ];
  const toolkitBadge=tripType?`${esc(tripType.toUpperCase())} TRIP TOOLKIT`:"ALL-IN-ONE TRAVEL TOOLKIT";
  const toolkitHeadline=INTENT_HEADLINES[tripType]||INTENT_HEADLINES.Leisure;
  const toolkitSummary=tripType
    ? `Your ${esc(tripType.toLowerCase())} trip shows: ${toolLabels.join(", ")}. Your stay details, trip notes and summary stay on this page too.`
    : "Keep your stay details, nearby essentials, rewards, notes, budget and travel checklists together on your phone.";
  const commandSteps=COMMAND_STEPS[tripType]||COMMAND_STEPS.Leisure;
  const commandCta=COMMAND_CTAS[tripType]||COMMAND_CTAS.Leisure;
  document.getElementById("app").innerHTML = `
    <div class="hep">
      ${tripIntro}
      <header class="hero">
        <div class="logo" aria-hidden="true">🏨</div>
        <div>
          <div class="eyebrow">TRAVEL SMARTER</div>
          <h1>Hotel Easy Pass</h1>
          <p>Your pocket travel command center.</p><div class="hero-pills"><span>✓ Free core tools</span><span>✓ No account required</span></div>
        </div>
      </header>

      <nav class="nav" aria-label="Main navigation">
        ${navItems.map(item=>`<button onclick="scrollToId('${item.id}')">${item.icon} ${item.label}</button>`).join("")}
      </nav>

      <section class="welcome">
        <div>
          <span class="badge">${toolkitBadge}</span>
          <h2>${toolkitHeadline}</h2>
          <p>${toolkitSummary}</p>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="primary" onclick="scrollToId('stay')">🏨 Start My Stay</button><button class="secondary" onclick="shareApp()">↗ Share</button><button id="installAppBtn" class="secondary" style="display:none" onclick="installApp()">📲 Install App</button></div>
      </section>

      <section class="onboarding" id="welcomePanel">
        <div>
          <span class="badge">FREE TRAVEL TOOLKIT</span>
          <h2>Plan it. Save it. Find it. Share it.</h2>
          <p>Hotel Easy Pass puts the useful stuff travelers need most in one fast, phone-friendly place.</p>
        </div>
        <button class="primary" onclick="dismissWelcome()">Get Started</button>
      </section>

      <section class="card stay-card" id="stay">
        <div class="section-head">
          <div><span class="kicker">YOUR STAY</span><h2>🏨 Hotel Dashboard</h2></div>
          <button class="ghost" onclick="clearHotel()">Clear</button>
        </div>
        <div class="form two">
          <input id="hotelName" value="${esc(state.hotel.name)}" placeholder="Hotel name">
          <input id="room" value="${esc(state.hotel.room)}" placeholder="Room #">
          <input id="checkIn" type="datetime-local" value="${esc(state.hotel.checkIn)}">
          <input id="checkOut" type="datetime-local" value="${esc(state.hotel.checkOut)}">
        </div>
        <input id="hotelAddress" value="${esc(state.hotel.address)}" placeholder="Hotel address">
        <div class="button-row">
          <button class="primary" onclick="saveHotel()">Save Stay</button>
          <button class="secondary" onclick="openHotelMap()">📍 Directions</button><button class="secondary" onclick="shareTrip()">↗ Share Trip</button>
        </div>
        <div id="staySummary" class="stay-summary"></div>
        <div class="room-documentation"><div class="section-head"><div><span class="kicker">ROOM DOCUMENTATION</span><h3>📸 Check-In & Check-Out Photos</h3></div><span class="partner-badge">PRIVATE ON DEVICE</span></div><p>Take photos when you arrive and again before you leave. Document existing damage, cleanliness or anything you want to remember.</p><div class="room-photo-box"><strong>📥 Check-in</strong><input id="checkInPhotos" type="file" accept="image/*" capture="environment" multiple><input id="checkInPhotoNote" placeholder="Optional note: scratch on desk, stained towel, etc."><button class="secondary wide" onclick="saveRoomPhotoSet('check-in')">Save Check-In Photos</button></div><div class="room-photo-box"><strong>📤 Check-out</strong><input id="checkOutPhotos" type="file" accept="image/*" capture="environment" multiple><input id="checkOutPhotoNote" placeholder="Optional note about room condition at checkout"><button class="secondary wide" onclick="saveRoomPhotoSet('check-out')">Save Check-Out Photos</button></div><div id="roomPhotoLog" class="room-photo-log"></div><small class="muted">Photos stay in this browser and are not uploaded by Hotel Easy Pass. Follow the hotel's normal process for reporting damage or disputes.</small></div>
      </section>


      ${toolSections}

      <section class="card trip-command" id="command">
        <div class="section-head"><div><span class="kicker">YOUR TRIP, AT A GLANCE</span><h2>🧭 Trip Command Center</h2></div></div>
        <div class="command-grid">
          ${commandSteps.map((step,index)=>`<div><strong>${index+1}</strong><span>${esc(step)}</span></div>`).join("")}
        </div>
        <button class="wide primary" onclick="scrollToId('${commandCta.tool}');trackEvent('command_cta')">${commandCta.label}</button>
        <button class="wide secondary" onclick="scrollToId('specials');trackEvent('specials_cta')">🔥 See hotel specials</button>
        <button class="wide ghost" onclick="scrollToId('owners');trackEvent('owner_hub_cta')">🏨 I'm a hotel owner</button>
      </section>

      <section class="card my-trip" id="myTrip">
        <div class="section-head"><div><span class="kicker">YOUR LIVE TRIP</span><h2>🧭 My Trip</h2></div><span id="tripStatusBadge" class="partner-badge">READY</span></div>
        <div id="myTripSummary" class="my-trip-summary"></div>
        <div class="trip-actions">
          <button class="primary" onclick="openHotelMap()">📍 Open Hotel</button>
          <button class="secondary" onclick="shareTrip()">↗ Share Trip</button>
        </div>
        <div class="trip-stats">
          <div><strong id="tripBudgetStat">$0</strong><span>trip spend</span></div>
          <div><strong id="tripPackingStat">0%</strong><span>packed</span></div>
          <div><strong id="tripNotesStat">0</strong><span>notes</span></div>
        </div>
        <button class="ghost wide" onclick="startAnotherTrip()">＋ Start another trip</button>
      </section>

      <section class="card">
        <div class="section-head"><div><span class="kicker">MEMORY BANK</span><h2>📝 Trip Notes</h2></div></div>
        <textarea id="noteText" placeholder="Save directions, plans, reminders, check-in details or anything you don't want to forget..."></textarea>
        <button class="wide primary" onclick="addNote()">Save Note</button>
        <div id="notes"></div>
      </section>

      <section class="card owner-card" id="owners">
        <div class="section-head"><div><span class="kicker">FOR HOTEL OWNERS</span><h2>🏨 Owner Hub</h2></div><span class="partner-badge">OWNER READY</span></div>
        <p>Give properties a simple way to prepare promotions, guest perks and booking links for future publication.</p>
        <div class="owner-grid">
          <input id="ownerHotel" placeholder="Hotel / property name">
          <input id="ownerContact" placeholder="Manager or contact name">
          <input id="ownerOffer" placeholder="Special offer, e.g. 20% off">
          <input id="ownerDates" placeholder="Offer dates">
        </div>
        <textarea id="ownerDetails" placeholder="Describe the promotion, restrictions, room types, perks or booking instructions..."></textarea>
        <input id="ownerBooking" placeholder="Booking or reservation URL">
        <div class="button-row">
          <button class="primary" onclick="saveOwnerDraft()">💾 Save Offer Draft</button>
          <button class="secondary" onclick="clearOwnerDraft()">Clear</button>
        </div>
        <div id="ownerDraftStatus" class="owner-status"></div>
        <div class="owner-benefits">
          <strong>Designed for owners</strong>
          <span>✓ Simple promotion setup</span><span>✓ Reusable offer drafts</span><span>✓ Direct booking link support</span><span>✓ Ready for future featured placement</span>
        </div>
        <div class="specials-note"><strong>Future partner model:</strong> Hotel Easy Pass can offer free basic listings and optional paid featured placement or qualified booking referrals once live partner onboarding is connected.</div>
      </section>

      <section class="card specials-card" id="specials">
        <div class="section-head"><div><span class="kicker">HOTEL SPECIALS</span><h2>🔥 Special for Specials</h2></div><span class="partner-badge">PROMO READY</span></div>
        <p>Hotels can showcase limited-time discounts, free upgrades, packages and other guest promotions right where travelers are planning their stay.</p>
        <div id="specialsList" class="specials-list"></div>
        <div class="specials-note"><strong>For hotel owners & operators:</strong> Want your promotion featured? Add your offer details through the partner program when this marketplace is connected to live hotel partners.</div>
      </section>

      <section class="card brand-ready-card" id="hotel-branding">
        <div class="section-head"><div><span class="kicker">COMING LATER</span><h2>🎨 Hotel Branding Studio</h2></div><span class="partner-badge">BRAND READY</span></div>
        <p>We are leaving room for each participating hotel to build a branded guest experience inside Hotel Easy Pass.</p>
        <div class="brand-roadmap">
          <div><strong>🏨 Property identity</strong><span>Hotel logo, name, colors and imagery</span></div>
          <div><strong>✨ Branded specials</strong><span>Promotions styled for each property</span></div>
          <div><strong>🗺️ Guest experience</strong><span>Property-specific directions, amenities and local recommendations</span></div>
          <div><strong>🔗 Direct booking</strong><span>Future booking and campaign links</span></div>
        </div>
        <div class="specials-note"><strong>Built with room to grow:</strong> the current app keeps the traveler experience separate from future hotel branding, so individual properties can be added without redesigning the whole platform.</div>
      </section>

      <footer>
        <strong>Hotel Easy Pass</strong>
        <p>Travel easier. Save smarter. Keep the trip together.</p>
        <small>Information stays on this device unless you choose to open or share something.</small><div style="margin-top:12px"><a href="./privacy.html">Privacy</a> · <a href="./terms.html">Terms</a> · <a href="./MONETIZATION.md">Partner & revenue notes</a></div>
      </footer>
    </div>
  `;

  renderStaySummary();
  renderCountdown();
  renderMyTrip();
  renderSpecials();
  loadOwnerDraft();
  updateWelcome();
  renderRewards();
  renderNotes();
  renderChecklist();
  renderPacking();
}

function scrollToId(id) { document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" }); }

function dismissWelcome() {
  localStorage.setItem("hep_welcomed", "1");
  updateWelcome();
}

function updateWelcome() {
  const panel = document.getElementById("welcomePanel");
  if (panel) panel.style.display = localStorage.getItem("hep_welcomed") === "1" ? "none" : "flex";
}

function saveOwnerDraft() {
  const draft = {
    hotel: document.getElementById("ownerHotel").value.trim(),
    contact: document.getElementById("ownerContact").value.trim(),
    offer: document.getElementById("ownerOffer").value.trim(),
    dates: document.getElementById("ownerDates").value.trim(),
    details: document.getElementById("ownerDetails").value.trim(),
    booking: document.getElementById("ownerBooking").value.trim()
  };
  if (!draft.hotel || !draft.offer) return alert("Add the hotel name and special offer first.");
  localStorage.setItem("hep_owner_draft", JSON.stringify(draft));
  document.getElementById("ownerDraftStatus").textContent = "✓ Offer draft saved on this device. It is not published yet.";
  trackEvent("owner_offer_draft_saved");
}

function clearOwnerDraft() {
  if (!confirm("Clear this owner offer draft?")) return;
  localStorage.removeItem("hep_owner_draft");
  ["ownerHotel","ownerContact","ownerOffer","ownerDates","ownerDetails","ownerBooking"].forEach(id => { const el=document.getElementById(id); if(el) el.value=""; });
  document.getElementById("ownerDraftStatus").textContent = "";
}

function loadOwnerDraft() {
  const draft = JSON.parse(localStorage.getItem("hep_owner_draft") || "null");
  if (!draft) return;
  ["hotel","contact","offer","dates","details","booking"].forEach(key => {
    const id = "owner" + key.charAt(0).toUpperCase() + key.slice(1);
    const el = document.getElementById(id);
    if (el) el.value = draft[key] || "";
  });
  const status = document.getElementById("ownerDraftStatus");
  if (status) status.textContent = "✓ Saved owner draft loaded.";
}


function openEmergencyDirections() {
  const q = encodeURIComponent("urgent care hospital emergency room");
  window.open("https://www.google.com/maps/search/?api=1&query=" + q, "_blank", "noopener");
  trackEvent("emergency_medical_search");
}

async function shareEmergencyInfo() {
  const stay = state.hotel || {};
  const text = [
    "Hotel Easy Pass emergency travel info",
    stay.name ? "Hotel: " + stay.name : "",
    stay.room ? "Room: " + stay.room : "",
    stay.address ? "Address: " + stay.address : "",
    stay.checkIn ? "Check-in: " + stay.checkIn : "",
    "I may need help. Please contact me directly if you can."
  ].filter(Boolean).join("\n");
  try {
    if (navigator.share) await navigator.share({title:"Emergency Travel Info", text});
    else { await navigator.clipboard.writeText(text); alert("Emergency travel information copied. You can paste it into a text message."); }
    trackEvent("emergency_share_info");
  } catch (e) {}
}


function renderSpecials() {
  const box = document.getElementById("specialsList");
  if (!box) return;
  const specials = [
    { title: "Last-Minute Stay", text: "Fill open rooms with a limited-time guest offer.", icon: "🏨", tag: "LIMITED TIME" },
    { title: "Free Upgrade", text: "Promote room upgrades, late checkout or other perks.", icon: "✨", tag: "GUEST PERK" },
    { title: "Stay + Experience", text: "Bundle a room with an attraction, meal or local experience.", icon: "🎟️", tag: "PACKAGE" }
  ];
  box.innerHTML = specials.map(item => `
    <div class="special-item">
      <div class="special-icon">${item.icon}</div>
      <div><span class="special-tag">${item.tag}</span><strong>${item.title}</strong><p>${item.text}</p></div>
    </div>
  `).join("");
}

function getTripStatus() {
  const now = Date.now();
  const start = state.hotel.checkIn ? new Date(state.hotel.checkIn).getTime() : 0;
  const end = state.hotel.checkOut ? new Date(state.hotel.checkOut).getTime() : 0;
  if (!start && !end) return { key: "ready", label: "READY", text: "Add your hotel dates to activate your trip dashboard." };
  if (start && now < start) return { key: "upcoming", label: "UPCOMING", text: "Your trip is coming up. Get your essentials ready." };
  if (end && now < end) return { key: "active", label: "CHECKED IN", text: "You're in the middle of your saved stay." };
  return { key: "complete", label: "COMPLETE", text: "This stay has passed. Start another trip whenever you're ready." };
}

function renderMyTrip() {
  const summary = document.getElementById("myTripSummary");
  const badge = document.getElementById("tripStatusBadge");
  if (!summary || !badge) return;
  const status = getTripStatus();
  badge.textContent = status.label;
  const h = state.hotel;
  const completedPacking = state.packing.filter(item => item.done).length;
  const packingPct = state.packing.length ? Math.round(completedPacking / state.packing.length * 100) : 0;
  const fields = ["hotelCost","foodCost","gasCost","funCost","otherCost"];
  const savedBudget = JSON.parse(localStorage.getItem("hep_budget") || "null");
  const total = savedBudget?.total ?? 0;
  document.getElementById("tripBudgetStat").textContent = money(total);
  document.getElementById("tripPackingStat").textContent = packingPct + "%";
  document.getElementById("tripNotesStat").textContent = String(state.notes.length);
  summary.innerHTML = `
    <div class="trip-status">${status.text}</div>
    <div class="trip-main"><strong>${esc(h.name || "No hotel saved yet")}</strong>${h.room ? `<span>Room ${esc(h.room)}</span>` : ""}</div>
    ${h.address ? `<div class="trip-line">📍 ${esc(h.address)}</div>` : "<div class=\"trip-line muted\">Save your hotel address for one-tap directions.</div>"}
    ${h.checkIn ? `<div class="trip-line">🕐 ${esc(new Date(h.checkIn).toLocaleString([], {dateStyle:"medium",timeStyle:"short"}))}${h.checkOut ? ` → ${esc(new Date(h.checkOut).toLocaleString([], {dateStyle:"medium",timeStyle:"short"}))}` : ""}</div>` : ""}
  `;
}

function startAnotherTrip() {
  if (!confirm("Start a new trip? Your saved rewards, notes and packing list will stay on this device.")) return;
  state.hotel = { name: "", address: "", checkIn: "", checkOut: "", room: "" };
  localStorage.removeItem("hep_budget");
  persist();
  trackEvent("start_another_trip");
  render();
  scrollToId("stay");
}

function renderCountdown() {
  const box = document.getElementById("staySummary");
  if (!box) return;
  const h = state.hotel;
  if (!h.checkIn) return;
  const diff = new Date(h.checkIn).getTime() - Date.now();
  let text = "";
  if (diff > 0) {
    const days = Math.floor(diff / 86400000);
    const hours = Math.floor((diff % 86400000) / 3600000);
    text = `<div class="countdown">⏱️ Check-in in <strong>${days ? days + "d " : ""}${hours}h</strong></div>`;
  } else if (h.checkOut && new Date(h.checkOut).getTime() > Date.now()) {
    text = '<div class="countdown">🏨 You are currently in your saved stay.</div>';
  }
  const existing = box.querySelector(".countdown");
  if (!existing && text) box.insertAdjacentHTML("beforeend", text);
}

async function trackEvent(name, details = {}) {
  const events = JSON.parse(localStorage.getItem("hep_events") || "[]");
  events.push({ name, details, at: new Date().toISOString() });
  localStorage.setItem("hep_events", JSON.stringify(events.slice(-100)));
}

function showInstallButton() {
  const existing = document.getElementById("installAppBtn");
  if (existing) existing.style.display = "block";
}

async function installApp() {
  if (!deferredInstallPrompt) {
    alert("If Install App is not offered, open your browser menu and choose Add to Home screen.");
    return;
  }
  deferredInstallPrompt.prompt();
  try { await deferredInstallPrompt.userChoice; } catch (_) {}
  deferredInstallPrompt = null;
  const btn = document.getElementById("installAppBtn");
  if (btn) btn.style.display = "none";
  trackEvent("install_prompt");
}

async function shareTrip() {
  const h = state.hotel;
  const text = [h.name && `Hotel: ${h.name}`, h.room && `Room: ${h.room}`, h.address && `Address: ${h.address}`, h.checkIn && `Check-in: ${new Date(h.checkIn).toLocaleString()}`, h.checkOut && `Check-out: ${new Date(h.checkOut).toLocaleString()}`].filter(Boolean).join("\n");
  if (!text) return alert("Save your hotel stay first.");
  if (navigator.share) { try { await navigator.share({title: APP_NAME + " Trip", text}); } catch (_) {} }
  else if (navigator.clipboard) { await navigator.clipboard.writeText(text); alert("Trip details copied. Paste them into Messenger or text."); }
}

function saveHotel() {
  state.hotel = {
    name: document.getElementById("hotelName").value.trim(),
    room: document.getElementById("room").value.trim(),
    checkIn: document.getElementById("checkIn").value,
    checkOut: document.getElementById("checkOut").value,
    address: document.getElementById("hotelAddress").value.trim()
  };
  persist();
  renderStaySummary();
  renderCountdown();
  trackEvent("save_stay");
}

function clearHotel() {
  if (!confirm("Clear the saved hotel stay details?")) return;
  state.hotel = { name: "", address: "", checkIn: "", checkOut: "", room: "" };
  persist();
  render();
}

function openHotelMap() {
  if (!state.hotel.address) return maps("hotels near me");
  maps(state.hotel.address);
}

function renderStaySummary() {
  const box = document.getElementById("staySummary");
  if (!box) return;
  const h = state.hotel;
  if (!h.name && !h.address && !h.checkIn && !h.checkOut) {
    box.innerHTML = '<span class="muted">Add your hotel details above to create your stay dashboard.</span>';
    return;
  }
  const formatDate = value => value ? new Date(value).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }) : "Not set";
  box.innerHTML = `
    <div><strong>${esc(h.name || "Hotel stay")}</strong>${h.room ? ` <span class="room">Room ${esc(h.room)}</span>` : ""}</div>
    <small>Check-in: ${esc(formatDate(h.checkIn))} · Check-out: ${esc(formatDate(h.checkOut))}</small>
    ${h.address ? `<small>📍 ${esc(h.address)}</small>` : ""}
  `;
}

function quickSearch(term) { trackEvent("nearby_search", { term }); maps(term + " near me"); }

function searchDeals() {
  trackEvent("deal_search");
  const input = document.getElementById("dealSearch");
  if (!input) return;
  const value = input.value.trim();
  maps(value ? value + " near me" : "deals near me");
}

function addReward() { trackEvent("reward_added");
  if (!document.getElementById("rewardName")) return;
  const name = document.getElementById("rewardName").value.trim();
  if (!name) return;
  state.rewards.push({ name, points: document.getElementById("rewardPoints").value || "0" });
  persist();
  document.getElementById("rewardName").value = "";
  document.getElementById("rewardPoints").value = "";
  renderRewards();
}

function deleteReward(index) { state.rewards.splice(index, 1); persist(); renderRewards(); }

function renderRewards() {
  const box = document.getElementById("rewards");
  if (!box) return;
  if (!state.rewards.length) { box.innerHTML = '<p class="empty">No rewards added yet.</p>'; return; }
  box.innerHTML = state.rewards.map((item, index) => `
    <div class="saved-item"><div><strong>${esc(item.name)}</strong><small>${esc(item.points)} points</small></div>
    <button class="delete" onclick="deleteReward(${index})">Delete</button></div>`).join("");
}

function addNote() { trackEvent("note_added");
  const text = document.getElementById("noteText").value.trim();
  if (!text) return;
  state.notes.unshift({ text, date: new Date().toLocaleDateString() });
  persist();
  document.getElementById("noteText").value = "";
  renderNotes();
}

function deleteNote(index) { state.notes.splice(index, 1); persist(); renderNotes(); }

function renderNotes() {
  const box = document.getElementById("notes");
  if (!box) return;
  if (!state.notes.length) { box.innerHTML = '<p class="empty">No trip notes saved yet.</p>'; return; }
  box.innerHTML = state.notes.map((item, index) => `
    <div class="saved-item note"><div><small>${esc(item.date)}</small><p>${esc(item.text)}</p></div>
    <button class="delete" onclick="deleteNote(${index})">Delete</button></div>`).join("");
}

function calculateBudget() { trackEvent("budget_calculated");
  if (!document.getElementById("budgetResult")) return;
  const fields = ["hotelCost","foodCost","gasCost","funCost","otherCost"];
  const total = fields.reduce((sum, id) => sum + (Number(document.getElementById(id).value) || 0), 0);
  const limit = Number(document.getElementById("budgetLimit").value) || 0;
  const difference = limit - total;
  localStorage.setItem("hep_budget", JSON.stringify({ total, limit, difference }));
  renderMyTrip();
  document.getElementById("budgetResult").innerHTML = limit
    ? `<strong>Total: ${money(total)}</strong><br><small>${difference >= 0 ? "You are " + money(difference) + " under budget." : "You are " + money(Math.abs(difference)) + " over budget."}</small>`
    : `<strong>Estimated trip total: ${money(total)}</strong>`;
}

function calculateTip() { trackEvent("tip_calculated");
  if (!document.getElementById("tipResult")) return;
  const bill = Number(document.getElementById("tipBill").value) || 0;
  const percent = Number(document.getElementById("tipPercent").value) || 0;
  const people = Math.max(1, Number(document.getElementById("tipPeople").value) || 1);
  const tip = bill * percent / 100;
  const total = bill + tip;
  document.getElementById("tipResult").innerHTML = `Tip: <strong>${money(tip)}</strong><br>Total: <strong>${money(total)}</strong><br>Each: <strong>${money(total / people)}</strong>`;
}

function toggleCheck(index) { state.checklist[index].done = !state.checklist[index].done; persist(); renderChecklist(); }

function renderChecklist() {
  const box = document.getElementById("checklist");
  if (!box) return;
  box.innerHTML = state.checklist.map((item, index) => `
    <label class="check ${item.done ? "done" : ""}"><input type="checkbox" ${item.done ? "checked" : ""} onchange="toggleCheck(${index})"> ${esc(item.text)}</label>
  `).join("");
}

function resetChecklist() { state.checklist = defaultChecklist.map(text => ({ text, done: false })); persist(); renderChecklist(); }

function addPacking() { trackEvent("packing_item_added");
  const input = document.getElementById("packingItem");
  if (!input) return;
  const text = input.value.trim();
  if (!text) return;
  state.packing.push({ text, done: false });
  input.value = "";
  persist();
  renderPacking();
}

function togglePacking(index) { state.packing[index].done = !state.packing[index].done; persist(); renderPacking(); }

function deletePacking(index) { state.packing.splice(index, 1); persist(); renderPacking(); }

function renderPacking() {
  const box = document.getElementById("packing");
  if (!box) return;
  box.innerHTML = state.packing.map((item, index) => `
    <div class="packing-row"><label class="check ${item.done ? "done" : ""}"><input type="checkbox" ${item.done ? "checked" : ""} onchange="togglePacking(${index})"> ${esc(item.text)}</label>
    <button class="delete" onclick="deletePacking(${index})">×</button></div>`).join("");
}

async function shareApp() {
  trackEvent("share_app");
  const shareData = { title: APP_NAME, text: "Try Hotel Easy Pass, a pocket travel command center.", url: location.href };
  if (navigator.share) { try { await navigator.share(shareData); } catch (_) {} }
  else if (navigator.clipboard) { await navigator.clipboard.writeText(location.href); alert("App link copied. You can paste it into a text or Messenger."); }
  else alert("Copy the page address to share Hotel Easy Pass.");
}

if (window.matchMedia?.("(display-mode: standalone)").matches) trackEvent("pwa_open");

const style = document.createElement("style");
style.textContent = `
*{box-sizing:border-box}
html{scroll-behavior:smooth}
body{margin:0;font-family:system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;background:#eef8f7;color:#173b3b}
button,input,textarea{font:inherit}button{cursor:pointer}
.hep{max-width:820px;margin:auto;padding-bottom:35px}
.hero{background:linear-gradient(135deg,#087f78,#12a89d);color:white;padding:28px 20px;display:flex;align-items:center;gap:15px;box-shadow:0 5px 20px rgba(0,0,0,.12)}
.logo{font-size:48px}.eyebrow,.kicker{font-size:11px;letter-spacing:2px;font-weight:800}.eyebrow{opacity:.85}
h1{margin:3px 0;font-size:30px}.hero p{margin:0;opacity:.92}.hero-pills{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}.hero-pills span{font-size:11px;font-weight:700;background:rgba(255,255,255,.16);padding:5px 8px;border-radius:99px}
.nav{position:sticky;top:0;z-index:5;display:grid;grid-template-columns:repeat(8,1fr);gap:5px;padding:7px;background:rgba(255,255,255,.96);box-shadow:0 2px 12px rgba(0,0,0,.08)}
.nav button{border:0;background:transparent;padding:9px 3px;color:#245b5a;font-weight:700}
.welcome{padding:25px 20px 12px;display:flex;gap:15px;justify-content:space-between;align-items:center}
.welcome h2{margin:8px 0}.welcome p{line-height:1.55;margin:0}.welcome .primary{box-shadow:0 6px 16px rgba(8,127,120,.18)}.badge{display:inline-block;background:#d8f1ed;color:#087f78;padding:6px 9px;border-radius:99px;font-size:10px;font-weight:800}
.quick-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;padding:10px 15px}
.quick-grid button,.essential-grid button{border:0;transition:transform .15s ease,box-shadow .15s ease;border-radius:15px;background:white;padding:14px 8px;color:#173b3b;box-shadow:0 3px 12px rgba(0,0,0,.08)}
.quick-grid button{font-size:25px}.quick-grid button:active,.market-item:active,.chips button:active{transform:scale(.98)}.quick-grid span{display:block;font-size:12px;margin-top:5px}
.card{background:white;margin:15px;padding:20px;border-radius:20px;box-shadow:0 4px 18px rgba(0,0,0,.08);scroll-margin-top:58px}
.card h2{margin:4px 0 8px}.card p{line-height:1.5}.section-head{display:flex;justify-content:space-between;align-items:start;gap:10px}.kicker{color:#087f78}
.form{display:grid;gap:9px}.form.two{grid-template-columns:1fr 1fr}
input,textarea{width:100%;border:1px solid #c8dddd;border-radius:12px;padding:13px;background:#fbffff;color:#173b3b}
textarea{min-height:120px;resize:vertical}.card>input{margin-top:9px}
.primary,.secondary,.ghost{border-radius:12px;padding:12px 16px;font-weight:800;border:0;transition:transform .15s ease,opacity .15s ease}.primary:hover,.secondary:hover,.ghost:hover{opacity:.9}.primary{background:#087f78;color:white}.secondary{background:#e4f5f1;color:#087f78}.ghost{background:#f0f6f5;color:#376160}
.wide{width:100%;margin-top:10px}.button-row{display:flex;gap:9px;margin-top:9px}.button-row button{flex:1}
.search-row{display:flex;gap:8px}.search-row button{white-space:nowrap}
.chips{display:flex;flex-wrap:wrap;gap:7px;margin-top:10px}.chips button{border:1px solid #c8dddd;background:#f8fcfb;border-radius:99px;padding:7px 10px;color:#245b5a}
.onboarding{margin:15px;scroll-margin-top:58px;padding:20px;border-radius:20px;background:linear-gradient(135deg,#ffffff,#e8f7f4);box-shadow:0 4px 18px rgba(0,0,0,.08);display:flex;align-items:center;justify-content:space-between;gap:15px}.onboarding h2{margin:8px 0}.onboarding p{margin:0;line-height:1.5}.countdown{margin-top:9px;padding:10px 12px;border-radius:10px;background:#dff3ee;color:#087f78;font-size:14px}.revenue-card{border:1px solid #cfe8e3}.partner-badge{font-size:10px;font-weight:900;background:#d8f1ed;color:#087f78;padding:6px 8px;border-radius:99px}.market-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}.market-item{display:block;text-decoration:none;color:#173b3b;background:#f4faf9;border:1px solid #dceceb;border-radius:14px;padding:14px}.market-item strong{display:block}.market-item small{display:block;color:#557070;margin-top:4px}.affiliate-note{font-size:11px;color:#6a7c7c;margin-top:12px}.command-grid{display:grid;grid-template-columns:1fr 1fr;gap:9px}.command-grid div{background:#f4faf9;border:1px solid #dceceb;border-radius:14px;padding:13px}.command-grid strong{display:block;font-size:22px;color:#087f78}.command-grid span{display:block;margin-top:3px;font-size:13px}.trip-command{border:1px solid #cfe8e3}.emergency-card{border:1px solid #f0d8d8;background:linear-gradient(180deg,#fff,#fff8f8)}.emergency-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:14px 0}.emergency-action{display:flex;flex-direction:column;gap:4px;padding:15px;border:1px solid #eadede;border-radius:14px;background:#fff;text-align:left;text-decoration:none;cursor:pointer;font:inherit}.emergency-action strong{font-size:14px}.emergency-action span{font-size:11px;color:#667}.emergency-note{padding:12px;border-radius:12px;background:#fff0f0;font-size:11px;color:#654}.emergency-note strong{font-weight:800}.brand-ready-card{border:1px solid #cfe8e3;background:linear-gradient(180deg,#fff,#f7fbff)}.brand-roadmap{display:grid;grid-template-columns:1fr 1fr;gap:9px;margin:14px 0}.brand-roadmap div{padding:12px;border:1px solid #dcebea;border-radius:12px;background:#fff}.brand-roadmap strong,.brand-roadmap span{display:block}.brand-roadmap strong{font-size:13px}.brand-roadmap span{font-size:11px;color:#60706f;margin-top:4px}.owner-card{border:1px solid #cfe8e3;background:linear-gradient(180deg,#fff,#f4fbfa)}.owner-grid{display:grid;grid-template-columns:1fr 1fr;gap:9px;margin-bottom:9px}.owner-card textarea{margin-top:0}.owner-status{margin-top:10px;color:#087f78;font-size:13px;font-weight:700}.owner-benefits{display:grid;grid-template-columns:1fr 1fr;gap:7px;margin-top:12px}.owner-benefits span,.owner-benefits strong{padding:9px;border-radius:10px;background:#edf8f6;font-size:11px}.owner-benefits strong{grid-column:1/-1;color:#087f78}.specials-card{border:1px solid #f0dfbf;background:linear-gradient(180deg,#fff,#fffaf1)}.specials-list{display:grid;gap:9px;margin-top:12px}.special-item{display:flex;gap:12px;align-items:flex-start;padding:13px;border:1px solid #eadfca;border-radius:14px;background:#fff}.special-icon{font-size:25px}.special-item strong{display:block;margin-top:3px}.special-item p{margin:4px 0 0;font-size:13px;color:#557070}.special-tag{font-size:9px;font-weight:900;letter-spacing:1px;color:#8a5a12;background:#fff0cf;padding:4px 6px;border-radius:7px}.specials-note{margin-top:12px;padding:11px;border-radius:11px;background:#fff4dc;font-size:11px;color:#6f5a37}.my-trip{border:1px solid #cfe8e3;background:linear-gradient(180deg,#ffffff,#f1faf8)}.my-trip-summary{padding:13px;border-radius:14px;background:#edf8f6}.trip-status{font-size:13px;color:#087f78;margin-bottom:8px}.trip-main{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.trip-main span{font-size:11px;background:#d7eee9;padding:4px 7px;border-radius:8px}.trip-line{margin-top:7px;font-size:13px;color:#557070}.trip-actions{display:flex;gap:9px;margin-top:10px}.trip-actions>*{flex:1}.trip-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:10px}.trip-stats div{background:white;border:1px solid #dceceb;border-radius:12px;padding:10px;text-align:center}.trip-stats strong{display:block;color:#087f78;font-size:18px}.trip-stats span{font-size:10px;color:#557070}.budget-grid{display:grid;grid-template-columns:1fr 1fr;gap:9px}.result{margin-top:12px;padding:15px;border-radius:12px;background:#e4f5ee;font-size:17px}
.saved-item{margin-top:10px;padding:13px;border-radius:13px;background:#edf8f7;display:flex;justify-content:space-between;gap:10px;align-items:center}
.saved-item small{display:block;opacity:.7;margin-top:3px}.saved-item p{margin-bottom:0}.delete{border:0;background:#f1dddd;color:#8b2d2d;padding:8px 10px;border-radius:9px}.empty,.muted{opacity:.6}
.stay-summary{margin-top:12px;padding:13px;border-radius:13px;background:#f0faf8}.room-documentation{margin-top:14px;padding:15px;border:1px solid #dceceb;border-radius:15px;background:#fbfefe}.room-documentation h3{margin:4px 0 7px;font-size:17px}.room-documentation p{font-size:13px}.room-photo-box{margin-top:10px;padding:12px;border-radius:12px;background:#f2f9f8;border:1px solid #dceceb}.room-photo-box strong{display:block;margin-bottom:8px}.room-photo-box input[type=file]{background:white;padding:9px}.room-photo-box input:not([type=file]){margin-top:7px}.room-photo-log{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px}.room-photo{border:1px solid #dceceb;border-radius:12px;overflow:hidden;background:white}.room-photo img{width:100%;height:130px;object-fit:cover;display:block}.room-photo div{padding:8px}.room-photo small{display:block;color:#667;font-size:10px;margin-top:3px}.stay-summary small{display:block;margin-top:5px;color:#557070}.room{display:inline-block;margin-left:6px;padding:3px 7px;border-radius:7px;background:#d7eee9;font-size:12px}
.tool-block{padding:15px 0;border-top:1px solid #e7eeee}.tool-block:first-of-type{border-top:0}.tool-block h3{margin-top:0}
.check{display:block;padding:10px 0;border-bottom:1px solid #edf0f0}.check input{width:auto;margin-right:8px}.check.done{text-decoration:line-through;opacity:.55}
.packing-row{display:flex;gap:8px;align-items:center}.packing-row .check{flex:1}.packing-row .delete{margin-bottom:1px}
.essential-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}.emergency{border:1px solid #f0d7d7}.call911{display:block;text-align:center;margin-top:14px;padding:12px;border-radius:12px;background:#f7e2e2;color:#8b2d2d;font-weight:900;text-decoration:none}
.popular-searches{margin-top:14px;padding-top:12px;border-top:1px solid #e7eeee}.popular-searches strong{font-size:13px}footer a{color:#087f78;font-weight:700;text-decoration:none}footer{text-align:center;padding:30px 20px;color:#557070;font-size:14px}footer p{margin:5px 0}footer small{opacity:.75}
.voice-row{display:flex;gap:8px;margin-top:9px}.voice-row button{flex:1}
.choice-grid button{min-height:72px;text-align:left}.choice-grid button strong{display:block;font-size:15px}.choice-grid button small{display:block;margin-top:4px;color:#60706f;font-weight:500;line-height:1.35}.wide-choice{grid-column:1/-1}
.journey-question{font-weight:850;color:#245b5a;margin-top:18px}.profile-summary{padding:15px;border-radius:16px;background:#f0faf8;border:1px solid #d8ece9}.profile-summary p{margin:8px 0;color:#47605f}.profile-chip-row{display:flex;flex-wrap:wrap;gap:7px;margin-bottom:10px}.profile-chip-row span{background:#d9efeb;color:#17615d;padding:6px 9px;border-radius:99px;font-size:11px;font-weight:800}
.trip-intro{margin:15px;padding:20px;border-radius:20px;background:linear-gradient(135deg,#ffffff,#e8f7f4);border:1px solid #cfe8e3;box-shadow:0 5px 18px rgba(0,0,0,.07)}.trip-intro .eyebrow{color:#087f78}.trip-intro h2{margin:5px 0 8px}.trip-intro p{margin:0;color:#526565;line-height:1.5}.trip-intro-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}.trip-intro-actions button{border:0;border-radius:11px;padding:10px 12px;font-weight:800;cursor:pointer;background:#e4f5f1;color:#087f78}
@media(max-width:520px){.room-photo-log{grid-template-columns:1fr 1fr}.welcome{align-items:flex-start;flex-direction:column}.welcome .primary{width:100%}.form.two{grid-template-columns:1fr}.quick-grid{grid-template-columns:repeat(3,1fr)}.search-row{flex-direction:column}.button-row{flex-direction:column}}
@media(max-width:380px){.quick-grid{grid-template-columns:repeat(2,1fr)}}
`;
document.head.appendChild(style);

if ("serviceWorker" in navigator) window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
window.addEventListener('hep-billing-ready',render);
render();


window.addEventListener("hep-cloud-restored", () => { try { state.hotel=readStoredJSON("hep_hotel",state.hotel); state.traveler=readStoredJSON("hep_traveler",state.traveler); state.rewards=readStoredArray("hep_rewards"); state.notes=readStoredArray("hep_notes"); state.checklist=readStoredArray("hep_checklist"); state.packing=readStoredArray("hep_packing"); render(); renderRoomPhotoLog(); } catch(error) { console.warn("Could not restore cloud data into Traveler Pass",error); } });
window.addEventListener("beforeinstallprompt", event => {
  event.preventDefault();
  deferredInstallPrompt = event;
  showInstallButton();
});
window.addEventListener("appinstalled", () => {
  deferredInstallPrompt = null;
  const btn = document.getElementById("installAppBtn");
  if (btn) btn.style.display = "none";
  trackEvent("app_installed");
});
document.addEventListener("click", event => {
  const link = event.target.closest?.("[data-partner]");
  if (link) trackEvent("marketplace_click", { partner: link.dataset.partner });
});
