import { test } from "node:test";
import * as assert from "node:assert/strict";
import { scheduledDate, retryBeforePublish, isJpeg, MAX_LATENESS_MS, publicationDisposition } from "../src/services/instagramStudioPolicy.js";
const now=Date.parse("2027-01-01T00:00:00Z");
test("UTC schedule validation rejects invalid, near, past and out-of-bound times",()=>{
  assert.equal(scheduledDate("2027-01-01T00:05:00.000Z",now)?.getTime(),now+300000);
  assert.equal(scheduledDate("2027-01-01T00:05:00",now),null);
  assert.equal(scheduledDate("2026-12-31T23:59:59Z",now),null);
  assert.equal(scheduledDate("2027-01-01T00:00:01Z",now),null);
  assert.equal(scheduledDate("2027-05-01T00:00:00Z",now),null);
  assert.equal(scheduledDate("nonsense",now),null);
});
test("pre-publication retries are bounded",()=>{
  assert.equal(retryBeforePublish(1,true,now,now),true);
  assert.equal(retryBeforePublish(3,true,now,now),false);
  assert.equal(retryBeforePublish(1,false,now,now),false);
  assert.equal(retryBeforePublish(1,true,now,now+MAX_LATENESS_MS),false);
});
test("JPEG structural screening rejects wrong formats and dimensions",()=>{
  const header=(width:number,height:number)=>new Uint8Array([255,216,255,192,0,11,8,height>>8,height&255,width>>8,width&255,1,1,0x11,0,255,217]);
  assert.equal(isJpeg(header(1080,1350)),true);
  assert.equal(isJpeg(header(100,100)),false);
  assert.equal(isJpeg(header(320,1350)),false);
  assert.equal(isJpeg(new Uint8Array([137,80,78,71])),false);
});

test("never retry after the irreversible publishing boundary",()=>{
  assert.equal(publicationDisposition(true,1,true,now,now),"uncertain");
  assert.equal(publicationDisposition(true,1,false,now,now),"uncertain");
  assert.equal(publicationDisposition(false,1,true,now,now),"scheduled");
  assert.equal(publicationDisposition(false,3,true,now,now),"failed");
});
