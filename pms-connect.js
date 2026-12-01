"use strict";
(function(){
  const $=id=>document.getElementById(id);
  const safeUrl=value=>{try{const u=new URL(value);return u.protocol==="https:"?u.href:"";}catch(_){return "";}};
  const events=()=>{try{return JSON.parse(localStorage.getItem("hep_pms_calendar_events")||"[]");}catch(_){return [];}};
  function unfold(text){return text.replace(/\r?\n[ \t]/g,"");}
  function parseDate(value){
    const v=value.split(":").slice(1).join(":").trim();
    if(!v)return "";
    const match=v.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?Z?)?$/);
    if(!match)return v;
    return match[1]+"-"+match[2]+"-"+match[3]+(match[4]?"T"+match[4]+":"+match[5]+":"+(match[6]||"00")+"Z":"");
  }
  function parseICS(text){
    const lines=unfold(text).split(/\r?\n/),out=[];let current=null;
    for(const line of lines){
      if(line==="BEGIN:VEVENT"){current={};continue;}
      if(line==="END:VEVENT"&&current){if(current.uid||current.start||current.summary)out.push(current);current=null;continue;}
      if(!current)continue;
      const i=line.indexOf(":");if(i<0)continue;
      const left=line.slice(0,i),value=line.slice(i+1),key=left.split(";")[0].toUpperCase();
      if(key==="UID")current.uid=value;
      if(key==="SUMMARY")current.summary=value.replace(/\\,/g,",").replace(/\\n/gi," ");
      if(key==="DESCRIPTION")current.description=value.replace(/\\n/gi," ");
      if(key==="DTSTART")current.start=parseDate(line);
      if(key==="DTEND")current.end=parseDate(line);
      if(key==="STATUS")current.status=value;
    }
    return out;
  }
  function toICS(list){
    const esc=v=>String(v||"").replace(/\\/g,"\\\\").replace(/\n/g,"\\n").replace(/,/g,"\\,").replace(/;/g,"\\;");
    const dt=v=>{const d=new Date(v);return isNaN(d)? "":d.toISOString().replace(/[-:]/g,"").replace(/\.\d{3}Z$/,"Z");};
    const lines=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Hotel Easy Pass//PMS Calendar//EN","CALSCALE:GREGORIAN"];
    for(const e of list){if(!e.start)continue;lines.push("BEGIN:VEVENT","UID:"+esc(e.uid||crypto.randomUUID()),"DTSTAMP:"+dt(new Date()),"DTSTART:"+dt(e.start));if(e.end)lines.push("DTEND:"+dt(e.end));lines.push("SUMMARY:"+esc(e.summary||"Reservation"));if(e.description)lines.push("DESCRIPTION:"+esc(e.description));lines.push("END:VEVENT");}
    lines.push("END:VCALENDAR");return lines.join("\r\n");
  }
  function render(){
    const count=events().length;
    const node=$("pmsCalendarStatus");if(node)node.textContent=count+" calendar event(s) currently imported.";
    const input=$("pmsBookingUrl");const saved=(()=>{try{return JSON.parse(localStorage.getItem("hep_pms_connection")||"{}");}catch(_){return {};}})();
    if(input&&saved.bookingUrl&&!input.value)input.value=saved.bookingUrl;
  }
  window.savePmsConnection=function(){
    const bookingUrl=safeUrl($("pmsBookingUrl").value.trim());
    if($("pmsBookingUrl").value.trim()&&!bookingUrl){$("pmsCalendarStatus").textContent="Enter a valid HTTPS booking URL.";return;}
    localStorage.setItem("hep_pms_connection",JSON.stringify({bookingUrl,updatedAt:new Date().toISOString()}));
    $("pmsCalendarStatus").textContent="✓ Booking link saved. It can be used across devices when cloud sync is enabled.";
    if(window.hepCloud?.sync)window.hepCloud.sync();
  };
  window.importPmsCalendar=async function(){
    const file=$("pmsCalendarFile").files?.[0];if(!file){$("pmsCalendarStatus").textContent="Choose an .ics calendar export first.";return;}
    try{const imported=parseICS(await file.text());const old=events(),map=new Map(old.map(x=>[x.uid,x]));for(const e of imported)map.set(e.uid||crypto.randomUUID(),e);localStorage.setItem("hep_pms_calendar_events",JSON.stringify(Array.from(map.values())));$("pmsCalendarStatus").textContent="✓ Imported "+imported.length+" event(s) from "+file.name+".";render();if(window.hepCloud?.sync)window.hepCloud.sync();}
    catch(error){$("pmsCalendarStatus").textContent="Calendar import failed: "+error.message;}
  };
  window.exportPmsCalendar=function(){
    const blob=new Blob([toICS(events())],{type:"text/calendar;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");
    a.href=url;a.download="hotel-easy-pass-calendar.ics";a.click();URL.revokeObjectURL(url);
    $("pmsCalendarStatus").textContent="Calendar export created. Import the .ics file into a compatible PMS or calendar.";
  };
  window.addEventListener("hep-cloud-restored",render);
  render();
})();