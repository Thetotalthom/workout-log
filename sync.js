/* Google Sheets sync.
 * Each person signs in with Google once. The app creates a private "Workout Log" Sheet in their own Drive
 * (scope drive.file: the app can only see files it created) and adds a row for every finished set.
 * Rows wait in an outbox on the phone until they are sent, so a gym with no signal loses nothing.
 */
(function(){
"use strict";
var CFG = window.WORKOUT_CONFIG || {};
var CLIENT_ID = CFG.googleClientId || "";
var SCOPE = "https://www.googleapis.com/auth/drive.file";
var SHEET_NAME = "Workout Log", TAB = "Log";
var HEADER = ["Date","Workout","Exercise","Set","Weight","Reps","Bodyweight","Notes","Set ID"];
var K = { outbox:"workoutlog-outbox", ranges:"workoutlog-sent", sheet:"workoutlog-sheet", token:"workoutlog-token", on:"workoutlog-sync-on" };

function get(k, d){ try{ var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; }catch(e){ return d; } }
function put(k, v){ try{ if(v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); }catch(e){} }

var listeners = [], busy = false, lastError = "";
function emit(){ var s = status(); listeners.forEach(function(f){ try{ f(s); }catch(e){} }); }

function token(){ var t = get(K.token, null); return t && t.exp > Date.now() + 60000 ? t.value : null; }
function status(){
  return {
    available: !!CLIENT_ID,
    connected: !!get(K.on, false),
    signedIn: !!token(),
    sheet: get(K.sheet, null),
    waiting: get(K.outbox, []).length,
    busy: busy,
    error: lastError
  };
}

/* ---------- auth (Google Identity Services token client) ---------- */
var gisLoading = null, tokenClient = null, pending = null;
function loadGis(){
  if(window.google && google.accounts && google.accounts.oauth2) return Promise.resolve();
  if(gisLoading) return gisLoading;
  gisLoading = new Promise(function(res, rej){
    var s = document.createElement("script"); s.src = "https://accounts.google.com/gsi/client"; s.async = true;
    s.onload = function(){ res(); }; s.onerror = function(){ gisLoading = null; rej(new Error("Couldn't reach Google. Check your connection.")); };
    document.head.appendChild(s);
  });
  return gisLoading;
}
function ensureClient(){
  if(tokenClient) return;
  tokenClient = google.accounts.oauth2.initTokenClient({
    client_id: CLIENT_ID, scope: SCOPE,
    callback: function(r){
      var p = pending; pending = null; if(!p) return;
      if(r && r.access_token){ put(K.token, {value:r.access_token, exp: Date.now() + (r.expires_in||3600)*1000}); p.res(r.access_token); }
      else p.rej(new Error("Google sign-in was cancelled."));
    },
    error_callback: function(e){ var p = pending; pending = null; if(p) p.rej(new Error(e && e.type === "popup_closed" ? "Google sign-in was cancelled." : "Google sign-in didn't finish.")); }
  });
}
// Must be called from a tap: Google opens a small sign-in window.
function signIn(){
  return loadGis().then(function(){
    ensureClient();
    return new Promise(function(res, rej){
      pending = {res:res, rej:rej};
      tokenClient.requestAccessToken({prompt: get(K.on, false) ? "" : "consent"});
    });
  });
}

/* ---------- Google APIs ---------- */
function api(method, url, body){
  var t = token(); if(!t) return Promise.reject(Object.assign(new Error("signin"), {signin:true}));
  return fetch(url, { method: method, headers: Object.assign({Authorization:"Bearer "+t}, body ? {"Content-Type":"application/json"} : {}), body: body ? JSON.stringify(body) : undefined })
    .then(function(r){
      if(r.status === 401){ put(K.token, null); throw Object.assign(new Error("signin"), {signin:true}); }
      if(r.status === 404) throw Object.assign(new Error("Sheet not found"), {missing:true});
      if(!r.ok) return r.text().then(function(t){ throw new Error("Google said: "+r.status+" "+t.slice(0,120)); });
      return r.json();
    });
}
function findOrCreateSheet(){
  var have = get(K.sheet, null); if(have) return Promise.resolve(have);
  var q = encodeURIComponent("name='"+SHEET_NAME+"' and mimeType='application/vnd.google-apps.spreadsheet' and trashed=false");
  return api("GET", "https://www.googleapis.com/drive/v3/files?q="+q+"&fields=files(id,name)&orderBy=createdTime")
    .catch(function(e){ if(e.signin) throw e; return {files:[]}; })
    .then(function(r){
      if(r.files && r.files.length){ var s = {id:r.files[0].id}; put(K.sheet, s); return s; }
      return api("POST", "https://sheets.googleapis.com/v4/spreadsheets", {
        properties: {title: SHEET_NAME},
        sheets: [{ properties: {title: TAB, gridProperties: {frozenRowCount: 1}},
          data: [{ startRow: 0, startColumn: 0, rowData: [{ values: HEADER.map(function(h){ return {userEnteredValue:{stringValue:h}, userEnteredFormat:{textFormat:{bold:true}}}; }) }] }] }]
      }).then(function(sp){ var s = {id: sp.spreadsheetId}; put(K.sheet, s); return s; });
    });
}
function sheetUrl(){ var s = get(K.sheet, null); return s ? "https://docs.google.com/spreadsheets/d/"+s.id+"/edit" : null; }

/* ---------- outbox ---------- */
// item: {key, row:[...]} . Same key replaces the waiting copy; a key already sent updates its row in place.
function queue(item){
  var box = get(K.outbox, []).filter(function(x){ return x.key !== item.key; });
  box.push(item); put(K.outbox, box); emit();
  if(get(K.on, false) && token()) flush();
}
function flush(){
  if(busy) return Promise.resolve(status());
  var box = get(K.outbox, []);
  if(!box.length || !get(K.on, false)) return Promise.resolve(status());
  if(!token()){ emit(); return Promise.resolve(status()); }
  busy = true; lastError = ""; emit();
  return findOrCreateSheet().then(function(s){
    var store = get(K.ranges, {}); if(store.id !== s.id) store = {id: s.id, map: {}};
    var ranges = store.map;
    function next(){
      var box = get(K.outbox, []); if(!box.length) return;
      var it = box[0], base = "https://sheets.googleapis.com/v4/spreadsheets/"+s.id+"/values/";
      var p = ranges[it.key]
        ? api("PUT", base+encodeURIComponent(ranges[it.key])+"?valueInputOption=USER_ENTERED", {values:[it.row]})
        : api("POST", base+encodeURIComponent(TAB+"!A:I")+":append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS", {values:[it.row]})
            .then(function(r){ if(r.updates && r.updates.updatedRange){ ranges[it.key] = r.updates.updatedRange; put(K.ranges, store); } });
      return p.then(function(){
        var b = get(K.outbox, []);
        // drop only the copy we sent; a newer edit for the same key stays queued
        if(b.length && b[0].key === it.key && JSON.stringify(b[0].row) === JSON.stringify(it.row)) b.shift();
        put(K.outbox, b); emit(); return next();
      });
    }
    return next();
  }).catch(function(e){
    if(e.missing){ put(K.sheet, null); put(K.ranges, null); lastError = "Your Workout Log Sheet was deleted. Tap Sync to make a new one."; }
    else if(e.signin){ lastError = ""; }
    else if(e instanceof TypeError || navigator.onLine === false) lastError = ""; // no signal: sets just wait
    else lastError = e.message || "Sync failed";
  }).then(function(){ busy = false; emit(); return status(); });
}

/* ---------- public ---------- */
window.Sync = {
  status: status,
  onChange: function(f){ listeners.push(f); f(status()); },
  queue: queue,
  sheetUrl: sheetUrl,
  // From a tap. Signs in if needed, then sends everything waiting.
  syncNow: function(){
    if(!CLIENT_ID) return Promise.reject(new Error("Sheets sync isn't set up yet."));
    var p = token() ? Promise.resolve() : signIn();
    return p.then(function(){ put(K.on, true); return findOrCreateSheet(); }).then(flush, function(e){ lastError = e.message; emit(); throw e; });
  },
  disconnect: function(){
    var t = token();
    if(t && window.google && google.accounts && google.accounts.oauth2) try{ google.accounts.oauth2.revoke(t, function(){}); }catch(e){}
    put(K.token, null); put(K.on, null); put(K.sheet, null); emit();
  }
};
window.addEventListener("online", function(){ flush(); });
setInterval(function(){ if(get(K.outbox, []).length && token()) flush(); }, 60000);
document.addEventListener("visibilitychange", function(){ if(!document.hidden) flush(); });
if(CLIENT_ID && get(K.on, false)) loadGis().catch(function(){});
})();
