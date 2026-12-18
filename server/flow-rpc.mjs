// Google Flow client over Flow's own in-page batchexecute RPCs.
//
// WHY: labs.google/fx/api/auth/session now answers HTTP 410, so the old
// cookie -> access token -> aisandbox REST path in ./flow-client.mjs cannot
// start any more. flow.google.com's own UI talks to
// /_/AiSandboxAngularFrontend/data/batchexecute with the page's WIZ tokens, so
// every call here is handed to the extension (ACTION.FLOW_RPC), which runs it
// inside the signed-in Flow tab and returns the parsed `wrb.fr` payload.
//
// This module keeps the payload builders and response parsers in Node, so they
// can be unit tested without Chrome. It exposes the same function names the
// queue runner already used on flow-client.mjs; accessToken/cookieHeader
// arguments are accepted and ignored.
//
// Every RPC shape below was read from HAR captures of Flow's own UI:
//   jHPbke  create project            (สร้างห้องflow.har, 2026-09-05)
//   maseQ   upload image (UPLOAD_IMAGE captcha)  (Flow new priority.har, 2026-09-17)
//   ogiZ0b  generate image            (Flow 131169.har, 2026-11-13; refs from New.har)
//   MZZa6b  reference-to-video        (Flow 131169.har)
//   jwpduf  poll video status         (Flow 131169.har + Floe/extended2 for status codes)
//   as29s   media detail + signed URL (Flow new priority.har)
//   rqZuUc  create scene for Extended (function extact video .har)
//   GjQLTd  concatenate scene clips   (function extact video .har)
//   IxdSwd  concat job status         (same HAR — the FINAL response was not captured)

import { randomUUID } from "node:crypto";

const RECAPTCHA_ACTION_IMAGE = "IMAGE_GENERATION";
const RECAPTCHA_ACTION_VIDEO = "VIDEO_GENERATION";
const RECAPTCHA_ACTION_UPLOAD = "UPLOAD_IMAGE";
const IMAGE_POLL_INTERVAL_MS = Number(process.env.FLOW_SUITE_IMAGE_POLL_MS || 2000);
const IMAGE_POLL_TIMEOUT_MS = Number(process.env.FLOW_SUITE_IMAGE_TIMEOUT_MS || 300000);
const CONCAT_POLL_INTERVAL_MS = 3_000;
const CONCAT_POLL_TIMEOUT_MS = 600_000;

// Tool context sent with every generation: [null, 22, ..., projectId, ..., [captcha, 1]].
const TOOL_CODE = 22;
// ogiZ0b aspect code. 2 = portrait (768x1376, confirmed). Others not confirmed.
const IMAGE_ASPECT = { portrait: 2, landscape: 1, square: 3 };
// Video status codes seen in jwpduf: 6 / 2 while running, 3 when done, and a
// transient 4 "Media not found." on the very first poll right after submit.
const VIDEO_STATUS_DONE = 3;
const VIDEO_STATUS_NOT_FOUND = 4;

// ------------------------------------------------------------------ deps
// rpc(rpcId, payload, { projectId, sourcePath, signal, timeoutMs }) -> payload
// mintCaptcha(action, projectId, signal) -> token
// fetchImpl(url, opts) -> Response   (reference image download)
let deps = { rpc: null, mintCaptcha: null, fetchImpl: (...args) => fetch(...args) };

function configure(next = {}) {
  deps = { ...deps, ...next };
}

function rpc(rpcId, payload, opts = {}) {
  if (typeof deps.rpc !== "function") throw new Error("flow-rpc: rpc transport is not configured");
  const startedAt = Date.now();
  return Promise.resolve(deps.rpc(rpcId, payload, opts)).then(
    (result) => { trace.push({ ts: Date.now(), label: rpcId, url: `rpc ${rpcId}`, ok: true, ms: Date.now() - startedAt }); return result; },
    (error) => { trace.push({ ts: Date.now(), label: rpcId, url: `rpc ${rpcId}`, ok: false, ms: Date.now() - startedAt, error: error.message }); throw error; },
  );
}

// ------------------------------------------------------------------ tracing
let trace = [];
function resetTrace() { trace = []; return trace; }
function currentTrace() { return trace; }

// ------------------------------------------------------------------ helpers
function required(value, label) {
  if (typeof value === "string" ? !value.trim() : !value) throw new Error(`${label} is required before submit`);
}

function uuid() {
  return randomUUID().toUpperCase();
}

function randomSeed() {
  return Math.floor(Math.random() * 2_147_483_647);
}

function normalizedSeed(value) {
  const numeric = Number(value);
  return Number.isInteger(numeric) && numeric >= 0 ? numeric : randomSeed();
}

function projectPath(projectId) {
  return projectId ? `/project/${projectId}` : "/";
}

function toolContext(projectId, captcha) {
  return [null, TOOL_CODE, null, null, null, projectId, null, null, null, null, [captcha, 1]];
}

/** First string anywhere in a nested array that passes `test`. */
function findString(value, test) {
  if (typeof value === "string") return test(value) ? value : "";
  if (Array.isArray(value)) {
    for (const child of value) {
      const hit = findString(child, test);
      if (hit) return hit;
    }
  }
  return "";
}

function sleep(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new Error("ยกเลิกโดยผู้ใช้"));
    const t = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => { clearTimeout(t); reject(new Error("ยกเลิกโดยผู้ใช้")); }, { once: true });
  });
}

const isImageUrl = (s) => s.startsWith("https://flow-content.google/image/");
const isVideoUrl = (s) => s.startsWith("https://flow-content.google/video/");

// ------------------------------------------------------------------ session
/** No access token exists on this path. Kept so the runner's session plumbing
 *  stays unchanged; the extension proves the Flow tab is signed in per call. */
async function getAccessToken() {
  return "in-page";
}

// ------------------------------------------------------------------ project (jHPbke)
function buildCreateProject(title) {
  return ["projects/*", [null, [String(title || "BlueSPite")]], [null, TOOL_CODE]];
}

function parseCreateProject(result) {
  const projectId = Array.isArray(result) && typeof result[0] === "string" ? result[0] : "";
  if (!projectId) throw new Error(`Flow ไม่คืน projectId — ${JSON.stringify(result).slice(0, 300)}`);
  return projectId;
}

async function createProject(_cookieHeader, title, signal) {
  const result = await rpc("jHPbke", buildCreateProject(title), { sourcePath: "/", signal });
  return parseCreateProject(result);
}

// ------------------------------------------------------------------ upload (maseQ)
function buildUpload({ projectId, captcha, base64, mimeType, fileName }) {
  return [
    toolContext(projectId, captcha), base64, mimeType, 1,
    null, null, null, null, fileName, null, uuid(), uuid(),
  ];
}

function parseUpload(result) {
  const mediaId = Array.isArray(result?.[0]) && typeof result[0][0] === "string" ? result[0][0] : "";
  if (!mediaId) throw new Error(`Flow ไม่คืน mediaId ของรูปที่อัปโหลด — ${JSON.stringify(result).slice(0, 300)}`);
  return mediaId;
}

function mimeFromResponse(res, url) {
  const header = String(res.headers?.get?.("content-type") || "").split(";")[0].trim().toLowerCase();
  if (/^image\/(png|jpe?g|webp)$/.test(header)) return header === "image/jpg" ? "image/jpeg" : header;
  if (/\.png(\?|$)/i.test(url)) return "image/png";
  if (/\.webp(\?|$)/i.test(url)) return "image/webp";
  return "image/jpeg";
}

async function uploadReferenceImage(_accessToken, projectId, imageUrl, signal) {
  required(projectId, "projectId");
  required(imageUrl, "imageUrl");
  if (typeof deps.mintCaptcha !== "function") throw new Error("flow-rpc: mintCaptcha is not configured");
  const res = await deps.fetchImpl(imageUrl, { signal });
  if (!res.ok) throw new Error(`โหลดรูปอ้างอิงไม่ได้ (HTTP ${res.status}): ${imageUrl}`);
  const base64 = Buffer.from(await res.arrayBuffer()).toString("base64");
  const mimeType = mimeFromResponse(res, imageUrl);
  const fileName = `reference.${mimeType.split("/")[1].replace("jpeg", "jpg")}`;
  const captcha = await deps.mintCaptcha(RECAPTCHA_ACTION_UPLOAD, projectId, signal);
  const result = await rpc("maseQ", buildUpload({ projectId, captcha, base64, mimeType, fileName }), {
    projectId, sourcePath: projectPath(projectId), signal, timeoutMs: 180_000,
  });
  return parseUpload(result);
}

// ------------------------------------------------------------------ image (ogiZ0b)
function buildGenerateImage({ projectId, captcha, prompt, aspect, model, referenceMediaIds = [], seed }) {
  const ctx = toolContext(projectId, captcha);
  const refs = referenceMediaIds.filter(Boolean).map((id) => [id, null, null, null, 1]);
  return [
    null,
    [[null, null, refs.length ? refs : null, seed, IMAGE_ASPECT[aspect] ?? IMAGE_ASPECT.portrait, model,
      null, ctx, [[[prompt]]], null, null, null, uuid(), uuid(), 4]],
    1,
    ctx,
    [uuid()],
  ];
}

function parseGenerateImage(result) {
  const record = result?.[0]?.[0];
  const mediaId = Array.isArray(record) && typeof record[0] === "string" ? record[0] : "";
  const workflowId = Array.isArray(record) && typeof record[2] === "string" ? record[2] : "";
  const url = findString(result, isImageUrl);
  if (!mediaId) throw new Error(`Flow ไม่คืน checkpoint ของภาพ — ${JSON.stringify(result).slice(0, 300)}`);
  return { mediaId, workflowId, url };
}

// The image model key Flow's own UI sent on 2026-11-13. On that date ogiZ0b
// answered the older NARWHAL key with gRPC status 5 (NOT_FOUND), with and
// without reference images, so an unknown model falls back to this one.
const CURRENT_IMAGE_MODEL = "BELUGA";

function isNotFoundRejection(error, rpcId) {
  return new RegExp(`${rpcId} rejected[\\s\\S]*\\[5\\]`).test(String(error?.message || ""));
}

async function generateImage({ projectId, recaptchaToken, prompt, aspect, model, referenceMediaIds = [], seed: requestedSeed, signal }) {
  required(projectId, "projectId");
  required(recaptchaToken, "recaptchaToken");
  required(prompt, "prompt");
  required(model, "image model");
  const seed = normalizedSeed(requestedSeed);
  const submit = (modelKey, captcha) => rpc("ogiZ0b", buildGenerateImage({
    projectId, captcha, prompt, aspect, model: modelKey, referenceMediaIds, seed,
  }), { projectId, sourcePath: projectPath(projectId), signal, timeoutMs: 180_000 });
  let usedModel = model;
  let result;
  try {
    result = await submit(model, recaptchaToken);
  } catch (error) {
    if (model === CURRENT_IMAGE_MODEL || !isNotFoundRejection(error, "ogiZ0b") || typeof deps.mintCaptcha !== "function") throw error;
    deps.warn?.(`Flow ไม่รู้จักโมเดลภาพ ${model} (NOT_FOUND) — ลองใหม่ด้วย ${CURRENT_IMAGE_MODEL}`);
    usedModel = CURRENT_IMAGE_MODEL;
    // A reCAPTCHA token is single-use, so the retry gets its own.
    result = await submit(usedModel, await deps.mintCaptcha(RECAPTCHA_ACTION_IMAGE, projectId, signal));
  }
  const { mediaId, workflowId, url } = parseGenerateImage(result);
  return { accepted: true, mediaId, pendingMediaName: mediaId, workflowId, seed, url, model: usedModel };
}

// ------------------------------------------------------------------ media detail (as29s)
async function mediaDetail(mediaName, projectId, signal) {
  return rpc("as29s", [mediaName], { projectId, sourcePath: projectPath(projectId), signal });
}

async function pollImageResult({ checkpoint, signal, intervalMs = IMAGE_POLL_INTERVAL_MS, timeoutMs = IMAGE_POLL_TIMEOUT_MS }) {
  const mediaName = String(checkpoint?.pendingMediaName || checkpoint?.mediaId || "").trim();
  required(mediaName, "image checkpoint mediaName");
  const deadline = Date.now() + Math.max(1000, Number(timeoutMs) || IMAGE_POLL_TIMEOUT_MS);
  for (;;) {
    let url = "";
    try {
      url = findString(await mediaDetail(mediaName, checkpoint?.projectId, signal), isImageUrl);
    } catch (error) {
      if (signal?.aborted) throw error;
    }
    if (url) return { ...checkpoint, accepted: true, mediaId: checkpoint?.mediaId || mediaName, pendingMediaName: mediaName, url };
    if (Date.now() >= deadline) {
      const error = new Error("รอผลภาพจาก Flow นานเกินกำหนด แต่ระบบรับงานแล้ว — จะไม่ส่งงานซ้ำ");
      error.code = "FLOW_ACCEPTED_UNRESOLVED";
      error.acceptedCheckpoint = true;
      throw error;
    }
    await sleep(Math.max(250, Number(intervalMs) || IMAGE_POLL_INTERVAL_MS), signal);
  }
}

// ------------------------------------------------------------------ R2V (MZZa6b)
function buildSubmitR2V({ projectId, captcha, prompt, videoModel, referenceMediaIds, batchId }) {
  return [
    [[[null, null, [[[prompt]]]], referenceMediaIds.map((id) => [null, id]), videoModel, 1, null,
      [null, null, null, null, uuid(), uuid()]]],
    toolContext(projectId, captcha),
    [batchId, 2],
  ];
}

function parseSubmitR2V(result) {
  const mediaName = typeof result?.[3]?.[0]?.[0] === "string" ? result[3][0][0] : "";
  const workflowId = typeof result?.[2]?.[0]?.[0] === "string"
    ? result[2][0][0]
    : (typeof result?.[3]?.[0]?.[2] === "string" ? result[3][0][2] : "");
  if (!mediaName) throw new Error(`Flow ไม่คืนชื่อ media ของงานที่ส่ง — ${JSON.stringify(result).slice(0, 300)}`);
  return { mediaName, workflowId };
}

async function submitR2V({ projectId, recaptchaToken, prompt, videoModel, referenceMediaIds, seed: requestedSeed, signal }) {
  required(projectId, "projectId");
  required(recaptchaToken, "recaptchaToken");
  required(prompt, "prompt");
  required(videoModel, "video model");
  const refs = (referenceMediaIds || []).filter(Boolean);
  if (!refs.length) throw new Error("reference image is required before video submit");
  // MZZa6b carries no seed field; the value is kept only for the checkpoint record.
  const seed = normalizedSeed(requestedSeed);
  const batchId = uuid();
  const result = await rpc("MZZa6b", buildSubmitR2V({
    projectId, captcha: recaptchaToken, prompt, videoModel, referenceMediaIds: refs, batchId,
  }), { projectId, sourcePath: projectPath(projectId), signal, timeoutMs: 180_000 });
  const { mediaName, workflowId } = parseSubmitR2V(result);
  return { accepted: true, pendingMediaName: mediaName, mediaName, workflowId, batchId, seed };
}

// ------------------------------------------------------------------ poll (iFxMud / jwpduf)
function parsePollStatus(result, mediaName) {
  const rows = Array.isArray(result?.[0]) && Array.isArray(result[0][0])
    ? result[0]
    : (Array.isArray(result?.[2]) ? result[2] : []);
  const row = rows.find((item) => Array.isArray(item) && item[0] === mediaName) || rows[0];
  const statusField = row?.[5]?.[8];
  const code = Array.isArray(statusField) ? Number(statusField[0]) : NaN;
  const message = Array.isArray(statusField)
    ? findString(statusField.slice(1), (s) => s.trim().length > 0)
    : "";
  if (code === VIDEO_STATUS_DONE) return { done: true, status: code };
  if (code === VIDEO_STATUS_NOT_FOUND && /media not found/i.test(message)) return { done: false, status: code };
  if (message) {
    throw new Error(`Flow แจ้งว่างานล้มเหลว: MEDIA_GENERATION_STATUS_FAILED (code ${code}) — ${message}`);
  }
  return { done: false, status: Number.isFinite(code) ? code : null };
}

async function pollStatus(_accessToken, projectId, mediaName, signal) {
  try {
    const result = await rpc("iFxMud", [[mediaName], null, null, [1]], {
      projectId, sourcePath: projectPath(projectId), signal,
    });
    return parsePollStatus(result, mediaName);
  } catch {
    const result = await rpc("jwpduf", [null, null, [[mediaName]]], {
      projectId, sourcePath: projectPath(projectId), signal,
    });
    return parsePollStatus(result, mediaName);
  }
}

/** Signed flow-content.google video URL from as29s. */
async function resolveVideoUrl(_cookieHeader, mediaName, signal, projectId = "") {
  const url = findString(await mediaDetail(mediaName, projectId, signal), isVideoUrl);
  if (!url) throw new Error("วิดีโอสำเร็จแล้วแต่ URL ยังไม่พร้อม");
  return url;
}

// ------------------------------------------------------------------ scene (rqZuUc)
function parseCreateScene(result, { projectId, workflowId }) {
  const sceneId = typeof result?.[0]?.[0] === "string" ? result[0][0] : "";
  const primaryMediaId = typeof result?.[1]?.[0]?.[0]?.[3]?.[4] === "string" ? result[1][0][0][3][4] : "";
  if (!sceneId) throw new Error(`Flow ไม่คืน sceneId สำหรับ Extended — ${JSON.stringify(result).slice(0, 300)}`);
  return { sceneId, primaryMediaId, projectId, workflowId };
}

async function createScene({ projectId, workflowId, signal }) {
  required(projectId, "projectId");
  required(workflowId, "workflowId");
  const result = await rpc("rqZuUc", [`projects/${projectId}`, [workflowId], null, null, 1], {
    projectId, sourcePath: `/project/${projectId}/edit/${workflowId}`, signal,
  });
  return parseCreateScene(result, { projectId, workflowId });
}

// ------------------------------------------------------------------ concat (GjQLTd / IxdSwd)
// The concat job response IS confirmed ([null, [[jobName]]]) and so are its
// running polls ([2, "", "", 0]). The finished poll was not captured, so the
// parser accepts the shapes it can recognise — an inline base64 clip (what the
// old REST runVideoFxCheckConcatenationStatus returned as encodedVideo), a
// signed video URL, or a media id — and fails loudly on anything else.
function parseConcatStatus(result) {
  if (!Array.isArray(result)) return { done: false };
  const code = Number(result[0]);
  const inline = findString(result, (s) => s.length > 1000 && /^[A-Za-z0-9+/=\s]+$/.test(s.slice(0, 200)));
  if (inline) return { done: true, url: `data:video/mp4;base64,${inline.replace(/\s+/g, "")}` };
  const url = findString(result, isVideoUrl) || findString(result, (s) => /^https:\/\//.test(s));
  if (url) return { done: true, url };
  const mediaId = findString(result, (s) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s));
  if (mediaId) return { done: true, mediaId };
  if (code === 2 || code === 1 || code === 0 || !Number.isFinite(code)) return { done: false, code };
  throw new Error(`Flow ต่อวิดีโอไม่สำเร็จ (code ${code}) — ${JSON.stringify(result).slice(0, 300)}`);
}

/** GjQLTd input: one `[mediaId, null, [], [seconds]]` per clip. The last field
 *  is the clip's length in whole seconds — Flow's own UI sent [8] for 8s Veo
 *  clips and [10] for 10s Omni Flash clips (Flow 131169 Full Step.har). */
function buildConcat(mediaIds, clipSeconds = 8) {
  const ids = (mediaIds || []).filter(Boolean);
  const secondsFor = (index) => {
    const raw = Array.isArray(clipSeconds) ? clipSeconds[index] : clipSeconds;
    const seconds = Math.round(Number(raw));
    return Number.isFinite(seconds) && seconds > 0 ? seconds : 8;
  };
  return [ids.map((id, index) => [id, null, [], [secondsFor(index)]])];
}

async function concatenateVideos({ projectId = "", mediaIds, clipSeconds = 8, signal }) {
  const ids = (mediaIds || []).filter(Boolean);
  if (!ids.length) throw new Error("ไม่มีคลิปฉากให้ต่อ");
  const opts = { projectId, sourcePath: projectPath(projectId), signal };
  const start = await rpc("GjQLTd", buildConcat(ids, clipSeconds), opts);
  const jobName = typeof start?.[1]?.[0]?.[0] === "string" ? start[1][0][0] : "";
  if (!jobName) throw new Error(`Flow ไม่คืนชื่องานต่อวิดีโอ — ${JSON.stringify(start).slice(0, 300)}`);
  const deadline = Date.now() + CONCAT_POLL_TIMEOUT_MS;
  for (;;) {
    await sleep(CONCAT_POLL_INTERVAL_MS, signal);
    const status = parseConcatStatus(await rpc("IxdSwd", [[[jobName]]], { ...opts, timeoutMs: 300_000 }));
    if (status.url) return { mediaId: jobName, url: status.url };
    if (status.mediaId) {
      return { mediaId: status.mediaId, url: await resolveVideoUrl("", status.mediaId, signal, projectId) };
    }
    if (Date.now() >= deadline) throw new Error("รอผลการต่อวิดีโอนานเกินกำหนด");
  }
}

export {
  RECAPTCHA_ACTION_IMAGE,
  RECAPTCHA_ACTION_VIDEO,
  RECAPTCHA_ACTION_UPLOAD,
  configure,
  resetTrace,
  currentTrace,
  getAccessToken,
  createProject,
  createScene,
  uploadReferenceImage,
  generateImage,
  pollImageResult,
  submitR2V,
  pollStatus,
  resolveVideoUrl,
  concatenateVideos,
  // pure builders/parsers, exported for tests
  buildCreateProject,
  parseCreateProject,
  buildUpload,
  parseUpload,
  buildGenerateImage,
  parseGenerateImage,
  buildSubmitR2V,
  parseSubmitR2V,
  parsePollStatus,
  parseCreateScene,
  buildConcat,
  parseConcatStatus,
};
