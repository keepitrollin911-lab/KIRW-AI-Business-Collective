import test from "node:test";
import assert from "node:assert/strict";
import {storageMonitor} from "../server/automation-storage-monitor.js";
const now=Date.parse("2027-01-01T10:00:00Z");
const opts={mode:"postgres",now};
test("storage monitor defaults to unverified and distinguishes memory",()=>{
 const s=storageMonitor(opts);assert.equal(s.expirationStatus,"unknown");assert.equal(s.backupStatus,"unverified");assert.equal(s.restoreStatus,"unverified");assert.equal(s.providerVerified,false);
 assert.equal(storageMonitor({...opts,mode:"memory-only",expiration:"2027-01-03"}).expirationStatus,"not_applicable");
});
test("storage monitor warns of expiration and stale backups or restore drills",()=>{
 const s=storageMonitor({...opts,expiration:"2027-01-07",lastBackup:"2026-12-29",lastRestoreDrill:"2026-11-01"});
 assert.equal(s.daysRemaining,6);assert.equal(s.expirationStatus,"expiring_soon");assert.equal(s.backupStatus,"owner_reported_stale");assert.equal(s.restoreStatus,"owner_reported_stale");
 assert.equal(storageMonitor({...opts,expiration:"2027-01-01"}).expirationStatus,"expired");
});
test("invalid and future backup dates cannot claim recovery readiness",()=>{
 const s=storageMonitor({...opts,expiration:"2027-02-30",lastBackup:"2027-01-02",lastRestoreDrill:"invalid"});
 assert.equal(s.expirationStatus,"unknown");assert.equal(s.backupStatus,"unverified");assert.equal(s.restoreStatus,"unverified");
 const recent=storageMonitor({...opts,lastBackup:"2026-12-31",lastRestoreDrill:"2026-12-30"});assert.equal(recent.backupStatus,"owner_reported_recent");assert.equal(recent.backupVerified,false);assert.equal(recent.restoreVerified,false);
});
