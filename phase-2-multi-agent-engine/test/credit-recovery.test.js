import test from "node:test";
import assert from "node:assert/strict";
import { WORKFLOW_TASKS, validateCaseTitle, validateDocumentPayload } from "../server/credit-recovery.js";

test("workflow contains guided recovery checkpoints", () => {
  assert.equal(WORKFLOW_TASKS.length, 8);
  assert.ok(WORKFLOW_TASKS.some(task => task.key === "FTC_REPORT"));
  assert.ok(WORKFLOW_TASKS.some(task => task.key === "MANUAL_SUBMISSION" && task.approval));
});
test("case titles are bounded and non-empty", () => {
  assert.equal(validateCaseTitle("Personal recovery"), true);
  assert.equal(validateCaseTitle("x"), false);
  assert.equal(validateCaseTitle("x".repeat(81)), false);
});
test("document validation accepts a small PDF and rejects unsupported types", () => {
  const good = validateDocumentPayload({filename:"report.pdf",mimeType:"application/pdf",base64:Buffer.from("%PDF-test").toString("base64")});
  assert.equal(good.ok,true);
  const bad = validateDocumentPayload({filename:"bad.exe",mimeType:"application/x-msdownload",base64:Buffer.from("bad").toString("base64")});
  assert.equal(bad.ok,false);
});
