"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const read = file => fs.readFileSync(path.join(__dirname,"..",file),"utf8");

test("traveler and owner pages load authenticated cloud sync",()=>{
  assert.match(read("traveler.html"),/cloud-sync\.js/);
  assert.match(read("owner.html"),/cloud-sync\.js/);
  assert.match(read("owner.html"),/hepSignIn\(\)/);
  assert.match(read("owner.html"),/hepSignUp\(\)/);
});
test("cloud sync is scoped to the Hotel Easy Pass user and storage namespace",()=>{
  const source=read("cloud-sync.js");
  assert.match(source,/"app_user_data"/);
  assert.match(source,/user_id: userId/);
  assert.match(source,/"hep-private"/);
  assert.match(source,/hep_owner_profile/);
  assert.match(source,/hep_traveler/);
  assert.match(source,/hep_staff_shifts/);
});
test("owner camera permission flow requests and releases the camera",()=>{
  const source=read("owner.html");
  assert.match(source,/getUserMedia/);
  assert.match(source,/track\.stop\(\)/);
  assert.match(source,/capture="environment"/);
});
test("PMS integration exposes direct booking and iCalendar exchange without claiming vendor API access",()=>{
  const source=read("pms-connect.js");
  assert.match(source,/importPmsCalendar/);
  assert.match(source,/exportPmsCalendar/);
  assert.match(source,/text\/calendar/);
  assert.match(read("docs/PMS-INTEGRATIONS.md"),/no single universal hotel PMS API/i);
});
test("keyless entry is clearly reserved for a future purchaser",()=>{
  assert.match(read("docs/PMS-INTEGRATIONS.md"),/Phone-based room unlocking/);
  assert.match(read("owner.html"),/future purchaser feature/);
});

test("native app declares camera/photo permissions for its embedded WebView",()=>{
  const config=JSON.parse(read("mobile/app.json"));
  assert.ok(config.expo.android.permissions.includes("android.permission.CAMERA"));
  assert.ok(config.expo.ios.infoPlist.NSCameraUsageDescription);
  assert.ok(config.expo.ios.infoPlist.NSPhotoLibraryUsageDescription);
  assert.match(read("mobile/App.tsx"),/mediaCapturePermissionGrantType/);
});
