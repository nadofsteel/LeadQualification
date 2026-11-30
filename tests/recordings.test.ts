import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "leadq-"));
process.env.DATA_DIR = dir;

const r = await import("@/lib/recordings");

describe("recordings store", () => {
  beforeAll(() => {
    r.upsertUser("rep@formsteel.co.nz", "Rep One");
    r.createRecording({
      id: "00000000-0000-0000-0000-000000000001",
      ownerEmail: "Rep@formsteel.co.nz",
      leadName: "",
      company: "Given Co",
      originalFilename: "call.m4a",
      storedFilename: "00000000-0000-0000-0000-000000000001.m4a",
      mimeType: "audio/mp4",
      sizeBytes: 1234,
    });
  });

  it("stores owner emails in lower case and joins the rep's name", () => {
    const rec = r.getRecording("00000000-0000-0000-0000-000000000001")!;
    expect(rec.owner_email).toBe("rep@formsteel.co.nz");
    expect(rec.owner_name).toBe("Rep One");
    expect(rec.status).toBe("queued");
    expect(rec.qualification).toBe("pending");
  });

  it("fills only blank lead fields from the summary", () => {
    r.saveSummary("00000000-0000-0000-0000-000000000001", {
      summary: "s",
      customer_name: "Alex",
      company: "From Call Ltd",
      contact_details: null,
      key_points: [],
      customer_needs: [],
      objections_or_concerns: [],
      budget: null,
      timeline: null,
      decision_maker: null,
      action_items: [],
      suggested_qualification: "qualified",
      suggested_qualification_rationale: "r",
    });
    const rec = r.getRecording("00000000-0000-0000-0000-000000000001")!;
    expect(rec.lead_name).toBe("Alex");
    expect(rec.company).toBe("Given Co");
    expect(rec.status).toBe("ready");
  });

  it("records who qualified a lead and clears the reason when reset", () => {
    const id = "00000000-0000-0000-0000-000000000001";
    r.updateQualification(id, { qualification: "disqualified", reason: "No budget", notes: "n", by: "Ronald@formsteel.co.nz" });
    let rec = r.getRecording(id)!;
    expect(rec.qualification).toBe("disqualified");
    expect(rec.qualified_by).toBe("ronald@formsteel.co.nz");
    expect(rec.qualified_at).not.toBeNull();

    r.updateQualification(id, { qualification: "pending", reason: "No budget", notes: "", by: "x@y.z" });
    rec = r.getRecording(id)!;
    expect(rec.qualification_reason).toBe("");
    expect(rec.qualified_by).toBeNull();
  });

  it("filters by owner, status and search text", () => {
    expect(r.listRecordings({ ownerEmail: "REP@formsteel.co.nz" })).toHaveLength(1);
    expect(r.listRecordings({ ownerEmail: "other@formsteel.co.nz" })).toHaveLength(0);
    expect(r.listRecordings({ qualification: "qualified" })).toHaveLength(0);
    expect(r.listRecordings({ search: "Given" })).toHaveLength(1);
  });

  it("treats long-running processing as stale", () => {
    const old = new Date(Date.now() - r.STALE_PROCESSING_MS - 1000).toISOString();
    expect(r.isStale({ status: "transcribing", updated_at: old })).toBe(true);
    expect(r.isStale({ status: "ready", updated_at: old })).toBe(false);
    expect(r.isStale({ status: "queued", updated_at: new Date().toISOString() })).toBe(false);
  });
});
