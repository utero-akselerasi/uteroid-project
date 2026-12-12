import test from "node:test";
import assert from "node:assert/strict";
import { normalizeListResponse } from "./admin-data.ts";

test("accepts direct list responses", () => {
  const projects = [{ id: 1 }, { id: 2 }];
  assert.deepEqual(normalizeListResponse(projects, "projects"), projects);
});

test("accepts wrapped list responses", () => {
  const projects = [{ id: 1 }];
  assert.deepEqual(normalizeListResponse({ projects }, "projects"), projects);
});

test("accepts direct media list responses", () => {
  const media = [{ id: 1, mediaType: "cover" }];
  assert.deepEqual(normalizeListResponse(media, "media"), media);
});

test("accepts wrapped media list responses", () => {
  const media = [{ id: 1, mediaType: "cover" }];
  assert.deepEqual(normalizeListResponse({ media }, "media"), media);
});

test("rejects invalid list payloads instead of reporting an empty list", () => {
  assert.throws(() => normalizeListResponse({ projects: null }, "projects"), /Format respons projects tidak valid/);
});
