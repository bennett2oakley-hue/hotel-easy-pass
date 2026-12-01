"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { Readable } = require("node:stream");
const { webhook } = require("../stripe-billing");

test("a paid authenticated checkout webhook activates the matching lifetime entitlement", async (t) => {
  const keys = ["STRIPE_WEBHOOK_SECRET","SUPABASE_SERVICE_ROLE_KEY","SUPABASE_URL"];
  const previous = Object.fromEntries(keys.map(key=>[key,process.env[key]]));
  const originalFetch = global.fetch;
  t.after(()=>{ for(const key of keys){if(previous[key]===undefined)delete process.env[key];else process.env[key]=previous[key];} global.fetch=originalFetch; });
  Object.assign(process.env,{
    STRIPE_WEBHOOK_SECRET:"whsec_test_fulfillment_fixture",
    SUPABASE_SERVICE_ROLE_KEY:"service_test_fixture",
    SUPABASE_URL:"https://example.supabase.co"
  });
  const userId="123e4567-e89b-42d3-a456-426614174000";
  const event={
    id:"evt_test_paid_checkout",
    type:"checkout.session.completed",
    data:{object:{
      id:"cs_test_paid",
      mode:"payment",
      payment_status:"paid",
      customer:"cus_test_123",
      payment_intent:"pi_test_123",
      metadata:{app_slug:"hotel-easy-pass",user_id:userId,plan:"lifetime"}
    }}
  };
  const raw=Buffer.from(JSON.stringify(event));
  const timestamp=Math.floor(Date.now()/1000);
  const signature=crypto.createHmac("sha256",process.env.STRIPE_WEBHOOK_SECRET).update(String(timestamp)+".").update(raw).digest("hex");
  const writes=[];
  global.fetch=async(url,options={})=>{
    const target=String(url);
    if(target.includes("/stripe_webhook_events?event_id=eq.")) return new Response("[]",{status:200,headers:{"Content-Type":"application/json"}});
    if(target.includes("/app_entitlements?on_conflict=")){writes.push({kind:"entitlement",body:JSON.parse(options.body)});return new Response(null,{status:204});}
    if(target.includes("/stripe_webhook_events?on_conflict=")){writes.push({kind:"event",body:JSON.parse(options.body)});return new Response(null,{status:204});}
    throw new Error("Unexpected request: "+target);
  };
  const req=Readable.from([raw]);
  req.headers={"stripe-signature":"t="+timestamp+",v1="+signature};
  const result=await webhook(req);
  assert.equal(result.status,200);
  assert.deepEqual(JSON.parse(result.body),{received:true});
  const entitlement=writes.find(x=>x.kind==="entitlement")?.body?.[0];
  assert.equal(entitlement.user_id,userId);
  assert.equal(entitlement.app_slug,"hotel-easy-pass");
  assert.equal(entitlement.plan,"lifetime");
  assert.equal(entitlement.status,"active");
  assert.equal(entitlement.stripe_customer_id,"cus_test_123");
  assert.equal(entitlement.stripe_payment_intent_id,"pi_test_123");
  assert.equal(writes.find(x=>x.kind==="event")?.body?.[0]?.event_id,"evt_test_paid_checkout");
});
