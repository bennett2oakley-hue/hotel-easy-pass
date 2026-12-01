"use strict";
(function () {
  const KEYS = [
    "hep_hotel","hep_traveler","hep_rewards","hep_notes","hep_checklist","hep_packing",
    "hep_room_check-in_note","hep_room_check-out_note","hep_owner_profile","hep_owner_offer",
    "hep_owner_inspection","hep_owner_requests","hep_staff_shifts","hep_owner_identity",
    "hep_owner_identity_skipped","hep_pms_connection","hep_pms_calendar_events"
  ];
  const APP = "hotel-easy-pass";
  let client = null, currentUser = null, syncBusy = false;
  const originalSet = localStorage.setItem.bind(localStorage);
  const originalRemove = localStorage.removeItem.bind(localStorage);
  function badge(message) {
    const el = document.getElementById("hepCloudStatus");
    if (el) el.textContent = message;
    window.dispatchEvent(new CustomEvent("hep-cloud-status", { detail: message }));
  }
  function meta() { try { return JSON.parse(localStorage.getItem("hep_cloud_meta") || "{}"); } catch (_) { return {}; } }
  function saveMeta(value) { originalSet("hep_cloud_meta", JSON.stringify(value)); }
  function userData() {
    const result = {};
    for (const key of KEYS) {
      const raw = localStorage.getItem(key);
      if (raw !== null) { try { result[key] = JSON.parse(raw); } catch (_) { result[key] = raw; } }
    }
    return result;
  }
  async function pushKey(userId, key, data, updatedAt) {
    const { error } = await client.from("app_user_data").upsert({
      user_id: userId, app_slug: APP, data_key: key, data, updated_at: new Date(updatedAt || Date.now()).toISOString()
    }, { onConflict: "user_id,app_slug,data_key" });
    if (error) throw error;
  }
  async function syncPhotos(userId) {
    if (!("indexedDB" in window)) return;
    const open = () => new Promise((resolve, reject) => {
      const req = indexedDB.open("hotel-easy-pass-photos", 1);
      req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains("room_photos")) req.result.createObjectStore("room_photos", { keyPath: "id" }); };
      req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error);
    });
    const db = await open();
    const readAll = () => new Promise((resolve, reject) => {
      const req = db.transaction("room_photos","readonly").objectStore("room_photos").getAll();
      req.onsuccess = () => resolve(req.result || []); req.onerror = () => reject(req.error);
    });
    const local = await readAll();
    const { data: remoteRow, error } = await client.from("app_user_data").select("data,updated_at")
      .eq("app_slug",APP).eq("data_key","hep_room_photos_index").maybeSingle();
    if (error) throw error;
    const remote = Array.isArray(remoteRow?.data) ? remoteRow.data : [];
    const localIds = new Set(local.map(x=>x.id));
    for (const photo of local) {
      if (!photo.data || !photo.id) continue;
      const path = userId + "/room_photos/" + photo.id + ".jpg";
      const comma = photo.data.indexOf(",");
      const binary = atob(comma >= 0 ? photo.data.slice(comma+1) : photo.data);
      const bytes = new Uint8Array(binary.length);
      for (let i=0;i<binary.length;i++) bytes[i]=binary.charCodeAt(i);
      const { error: uploadError } = await client.storage.from("hep-private").upload(path, new Blob([bytes],{type:"image/jpeg"}), { upsert:true, contentType:"image/jpeg" });
      if (uploadError) throw uploadError;
      const item = {id:photo.id,type:photo.type,name:photo.name,created:photo.created,hotel:photo.hotel,path};
      const index = remote.findIndex(x=>x.id===photo.id);
      if(index>=0) remote[index]=item; else remote.push(item);
    }
    for (const item of remote) {
      if (localIds.has(item.id) || !item.path) continue;
      const { data: signed, error: signError } = await client.storage.from("hep-private").createSignedUrl(item.path, 300);
      if (signError) throw signError;
      const response = await fetch(signed.signedUrl);
      if (!response.ok) throw new Error("Could not download a synced room photo.");
      const blob = await response.blob();
      const data = await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(blob);});
      await new Promise((resolve,reject)=>{
        const tx=db.transaction("room_photos","readwrite");
        tx.objectStore("room_photos").put({...item,data});
        tx.oncomplete=resolve; tx.onerror=()=>reject(tx.error);
      });
    }
    if (local.length || remote.length) await pushKey(userId,"hep_room_photos_index",remote,Date.now());
    db.close();
  }
  async function syncNow() {
    if (!client || !currentUser || syncBusy) return;
    syncBusy = true; badge("Syncing your account data…");
    try {
      const { data: rows, error } = await client.from("app_user_data").select("data_key,data,updated_at")
        .eq("app_slug",APP);
      if (error) throw error;
      const remote = new Map((rows || []).map(row=>[row.data_key,row]));
      const timestamps = meta();
      for (const key of KEYS) {
        const localRaw = localStorage.getItem(key);
        const row = remote.get(key);
        const localTime = Number(timestamps[key] || 0);
        const remoteTime = row ? Date.parse(row.updated_at || 0) : 0;
        if (row && remoteTime > localTime) {
          originalSet(key, JSON.stringify(row.data));
          timestamps[key] = remoteTime;
        } else if (localRaw !== null && (!row || localTime >= remoteTime)) {
          let value; try { value = JSON.parse(localRaw); } catch (_) { value = localRaw; }
          const stamp = Math.max(Date.now(), localTime + 1);
          await pushKey(currentUser.id,key,value,stamp);
          timestamps[key]=stamp;
        }
      }
      saveMeta(timestamps);
      await syncPhotos(currentUser.id);
      badge("✓ Cloud sync complete · " + (currentUser.email || "signed-in account"));
      window.dispatchEvent(new CustomEvent("hep-cloud-restored"));
    } catch (error) {
      console.error("Hotel Easy Pass cloud sync:", error);
      badge("Cloud sync paused: " + (error.message || "connection error"));
    } finally { syncBusy = false; }
  }
  localStorage.setItem = function(key,value) {
    originalSet(key,value);
    if (KEYS.includes(key) && currentUser && client) {
      const timestamps = meta(); timestamps[key]=Date.now(); saveMeta(timestamps);
      let data; try { data=JSON.parse(value); } catch (_) { data=value; }
      pushKey(currentUser.id,key,data,timestamps[key]).catch(error=>badge("Cloud save failed: "+error.message));
    }
  };
  localStorage.removeItem = function(key) {
    originalRemove(key);
    if (KEYS.includes(key) && currentUser && client) {
      client.from("app_user_data").delete().eq("app_slug",APP).eq("data_key",key)
        .then(({error})=>{if(error)badge("Cloud delete failed: "+error.message);});
    }
  };
  async function init() {
    try {
      const response=await fetch("/api/config",{cache:"no-store"});
      const config=await response.json();
      if(!config.supabaseUrl || !config.supabaseAnonKey || !window.supabase?.createClient) {
        badge("Sign in to enable cross-device cloud sync."); return;
      }
      client=window.supabase.createClient(config.supabaseUrl,config.supabaseAnonKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
      const {data}=await client.auth.getSession(); currentUser=data.session?.user||null;
      if(currentUser) await syncNow(); else badge("Sign in to enable cross-device cloud sync.");
      client.auth.onAuthStateChange((_event,session)=>{currentUser=session?.user||null;if(currentUser) setTimeout(syncNow,0);else badge("Signed out · cloud sync paused.");});
      window.hepCloud={sync:syncNow,getUser:()=>currentUser};
    } catch(error) { badge("Cloud sync unavailable: "+error.message); }
  }
  if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",init,{once:true}); else init();
})();