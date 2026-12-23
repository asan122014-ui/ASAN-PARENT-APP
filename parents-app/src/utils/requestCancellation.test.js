import test from "node:test";
import assert from "node:assert/strict";
import {cancelSchoolBooking} from "./requestCancellation.js";
test("cancel confirms exactly the requested booking", async () => {
  const id = "a".repeat(24);
  const row = {_id:id,status:"cancelled"};
  assert.deepEqual(await cancelSchoolBooking({put:async url=>{
    assert.equal(url,"/bookings/mine/"+id+"/cancel");
    return {data:{success:true,data:row}};
  }},id),row);
});
test("unconfirmed or mismatched cancellation never displays success", async () => {
  const id = "a".repeat(24);
  for (const data of [{success:false},{success:true,data:{_id:id,status:"awaiting_driver"}},{success:true,data:{_id:"other",status:"cancelled"}}]) {
    await assert.rejects(cancelSchoolBooking({put:async()=>({data})},id),/not confirmed/);
  }
});
