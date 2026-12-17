// Regression test for server/flow-rpc.mjs — the in-page batchexecute RPC client.
// Fixtures are trimmed copies of real Flow responses from the HAR captures named
// in the module header; requests are checked against the captured shapes.

import assert from "node:assert/strict";
import * as flow from "../server/flow-rpc.mjs";

const PROJECT = "dac0ec5e-e05f-42b0-be20-0e42b767b024";
const IMAGE_MEDIA = "dfff3738-758b-4a32-a99d-423604a0ee52";
const VIDEO_MEDIA = "13256dec-d048-4176-b009-a241ed828cb1";
const WORKFLOW = "791b1ec3-0cc7-4e6c-a728-9416310bf8a8";
const IMAGE_URL = `https://flow-content.google/image/${IMAGE_MEDIA}?Expires=1&KeyName=k&Signature=s`;
const VIDEO_URL = `https://flow-content.google/video/${VIDEO_MEDIA}?Expires=1&KeyName=k&Signature=s`;

let failures = 0;
async function check(name, fn) {
  try { await fn(); console.log(`  PASS  ${name}`); }
  catch (error) { failures += 1; console.log(`  FAIL  ${name} — ${error.message}`); }
}

console.log("\nbuilders match the captured request shapes");
await check("jHPbke create project", () => {
  assert.deepEqual(flow.buildCreateProject("KD-0007-482"), ["projects/*", [null, ["KD-0007-482"]], [null, 22]]);
});
await check("ogiZ0b without references keeps slot 2 null", () => {
  const p = flow.buildGenerateImage({ projectId: PROJECT, captcha: "CAP", prompt: "hi", aspect: "portrait", model: "BELUGA", seed: 7 });
  const req = p[1][0];
  assert.equal(req[2], null);
  assert.equal(req[3], 7);
  assert.equal(req[4], 2);
  assert.equal(req[5], "BELUGA");
  assert.deepEqual(req[7], [null, 22, null, null, null, PROJECT, null, null, null, null, ["CAP", 1]]);
  assert.deepEqual(req[8], [[["hi"]]]);
  assert.equal(req[14], 4);
  assert.deepEqual(p[3], req[7]);
});
await check("ogiZ0b with references uses [mediaId,null,null,null,1]", () => {
  const p = flow.buildGenerateImage({ projectId: PROJECT, captcha: "CAP", prompt: "hi", model: "NARWHAL", seed: 1, referenceMediaIds: ["a", "", "b"] });
  assert.deepEqual(p[1][0][2], [["a", null, null, null, 1], ["b", null, null, null, 1]]);
});
await check("MZZa6b R2V", () => {
  const p = flow.buildSubmitR2V({ projectId: PROJECT, captcha: "CAP", prompt: "move", videoModel: "veo_3_1_r2v_lite", referenceMediaIds: [IMAGE_MEDIA], batchId: "B" });
  assert.deepEqual(p[0][0][0], [null, null, [[["move"]]]]);
  assert.deepEqual(p[0][0][1], [[null, IMAGE_MEDIA]]);
  assert.equal(p[0][0][2], "veo_3_1_r2v_lite");
  assert.equal(p[1][5], PROJECT);
  assert.deepEqual(p[2], ["B", 2]);
});
await check("maseQ upload", () => {
  const p = flow.buildUpload({ projectId: PROJECT, captcha: "CAP", base64: "AAAA", mimeType: "image/png", fileName: "image.png" });
  assert.equal(p.length, 12);
  assert.equal(p[0][5], PROJECT);
  assert.deepEqual(p.slice(1, 4), ["AAAA", "image/png", 1]);
  assert.equal(p[8], "image.png");
});

console.log("\nparsers read the captured responses");
await check("create project", () => {
  assert.equal(flow.parseCreateProject(["f1844f5e-023d-43fd-b903-094a97558cfd", ["ก.ย. 06 - 04:11"]]), "f1844f5e-023d-43fd-b903-094a97558cfd");
});
await check("upload", () => {
  assert.equal(flow.parseUpload([["e2e41994-5c49-4772-b0be-39f60c7f53d9", PROJECT, "wf", "CAE"], ["wf"]]), "e2e41994-5c49-4772-b0be-39f60c7f53d9");
});
await check("generate image", () => {
  const out = flow.parseGenerateImage([[[IMAGE_MEDIA, null, "6299786b-66ea-45ab-8668-51c7c361d431", null, null, null, [[null, 1, null, null, null, null, 1, "p", 36, null, null, "x", null, IMAGE_URL, 2]]]]]);
  assert.deepEqual(out, { mediaId: IMAGE_MEDIA, workflowId: "6299786b-66ea-45ab-8668-51c7c361d431", url: IMAGE_URL });
});
await check("submit R2V", () => {
  const resp = [null, 122, [[WORKFLOW, null, null, ["p", [1, 2], null, null, VIDEO_MEDIA, "B"], PROJECT]], [[VIDEO_MEDIA, PROJECT, WORKFLOW, null, null, []]]];
  assert.deepEqual(flow.parseSubmitR2V(resp), { mediaName: VIDEO_MEDIA, workflowId: WORKFLOW });
});
const pollRow = (status) => [null, 122, [[VIDEO_MEDIA, PROJECT, WORKFLOW, null, null, [[1, 2], "p", null, null, null, null, [], null, status, 1]]]];
await check("poll: 6 and 2 are pending", () => {
  assert.equal(flow.parsePollStatus(pollRow([6]), VIDEO_MEDIA).done, false);
  assert.equal(flow.parsePollStatus(pollRow([2]), VIDEO_MEDIA).done, false);
});
await check("poll: 3 is done", () => {
  assert.equal(flow.parsePollStatus(pollRow([3]), VIDEO_MEDIA).done, true);
});
await check("poll: first-poll 'Media not found.' is NOT a failure", () => {
  const resp = [null, null, [[VIDEO_MEDIA, null, null, null, null, [null, null, null, null, null, null, null, null, [4, [null, "Media not found."], ["Media not found."]]]]]];
  assert.equal(flow.parsePollStatus(resp, VIDEO_MEDIA).done, false);
});
await check("poll: other status with a message fails definitively", () => {
  assert.throws(() => flow.parsePollStatus(pollRow([5, [null, "RAI filtered"]]), VIDEO_MEDIA), /MEDIA_GENERATION_STATUS_FAILED.*RAI filtered/);
});
await check("create scene", () => {
  const resp = [["cc1ba5c3-f98a-4b05-b49b-1dc9c50516c9", "Untitled Scene"], [[["cbd8f438", null, null, ["t", [1, 2], null, null, "6a29bf72-7afb-415f-86e1-e032b3185f26", "b"], "proj"], "cc1ba5c3", []]]];
  const out = flow.parseCreateScene(resp, { projectId: "proj", workflowId: "wf" });
  assert.equal(out.sceneId, "cc1ba5c3-f98a-4b05-b49b-1dc9c50516c9");
  assert.equal(out.primaryMediaId, "6a29bf72-7afb-415f-86e1-e032b3185f26");
});
await check("concat: GjQLTd carries each clip's real length (8s Veo, 10s Omni Flash)", () => {
  assert.deepEqual(flow.buildConcat(["a", "b"], 10), [[["a", null, [], [10]], ["b", null, [], [10]]]]);
  assert.deepEqual(flow.buildConcat(["a", "b"], [8, 10]), [[["a", null, [], [8]], ["b", null, [], [10]]]]);
  assert.deepEqual(flow.buildConcat(["a", "", "b"]), [[["a", null, [], [8]], ["b", null, [], [8]]]]);
});
await check("concat: finished status from the Full Step HAR becomes a data URL", () => {
  const out = flow.parseConcatStatus([3, "", "", 3, "AAAAIGZ0eXBpc29t".repeat(100)]);
  assert.ok(out.url.startsWith("data:video/mp4;base64,AAAAIGZ0eXBpc29t"));
});
await check("concat: captured running status is pending", () => {
  assert.equal(flow.parseConcatStatus([2, "", "", 0]).done, false);
});
await check("concat: inline base64 clip becomes a data URL", () => {
  const out = flow.parseConcatStatus([3, "A".repeat(4000), "", 0]);
  assert.ok(out.url.startsWith("data:video/mp4;base64,AAAA"));
});

console.log("\nend-to-end through an injected transport");
await check("upload mints UPLOAD_IMAGE captcha and sends base64", async () => {
  const calls = [];
  flow.configure({
    fetchImpl: async () => new Response(Buffer.from("PNGDATA"), { headers: { "content-type": "image/png" } }),
    mintCaptcha: async (action) => { calls.push(["captcha", action]); return "CAP"; },
    rpc: async (rpcId, payload, opts) => { calls.push([rpcId, payload, opts]); return [["new-media-id"]]; },
  });
  const id = await flow.uploadReferenceImage("", PROJECT, "https://cf.shopee.co.th/file/x", null);
  assert.equal(id, "new-media-id");
  assert.deepEqual(calls[0], ["captcha", "UPLOAD_IMAGE"]);
  assert.equal(calls[1][0], "maseQ");
  assert.equal(calls[1][1][1], Buffer.from("PNGDATA").toString("base64"));
  assert.equal(calls[1][1][2], "image/png");
  assert.equal(calls[1][2].sourcePath, `/project/${PROJECT}`);
});
await check("resolveVideoUrl reads the signed URL from as29s", async () => {
  flow.configure({ rpc: async (rpcId) => { assert.equal(rpcId, "as29s"); return [VIDEO_MEDIA, PROJECT, [null, VIDEO_URL]]; } });
  assert.equal(await flow.resolveVideoUrl("", VIDEO_MEDIA, null, PROJECT), VIDEO_URL);
});
await check("ogiZ0b NOT_FOUND on an old model retries once with BELUGA and a fresh captcha", async () => {
  const sent = [];
  const warnings = [];
  flow.configure({
    mintCaptcha: async () => "CAP2",
    warn: (msg) => warnings.push(msg),
    rpc: async (rpcId, payload) => {
      sent.push({ model: payload[1][0][5], captcha: payload[3][10][0] });
      if (payload[1][0][5] === "NARWHAL") throw new Error('ogiZ0b rejected — ["wrb.fr","ogiZ0b",null,null,null,[5],"generic"]');
      return [[[IMAGE_MEDIA, null, "wf"]], IMAGE_URL];
    },
  });
  const out = await flow.generateImage({ projectId: PROJECT, recaptchaToken: "CAP1", prompt: "p", model: "NARWHAL", seed: 1 });
  assert.deepEqual(sent, [{ model: "NARWHAL", captcha: "CAP1" }, { model: "BELUGA", captcha: "CAP2" }]);
  assert.equal(out.model, "BELUGA");
  assert.equal(out.mediaId, IMAGE_MEDIA);
  assert.equal(warnings.length, 1);
});
await check("ogiZ0b NOT_FOUND on BELUGA itself is not retried", async () => {
  let calls = 0;
  flow.configure({ rpc: async () => { calls += 1; throw new Error('ogiZ0b rejected — ["wrb.fr","ogiZ0b",null,null,null,[5],"generic"]'); } });
  await assert.rejects(flow.generateImage({ projectId: PROJECT, recaptchaToken: "C", prompt: "p", model: "BELUGA" }), /\[5\]/);
  assert.equal(calls, 1);
});
await check("trace records each RPC for the Log dock", async () => {
  flow.resetTrace();
  flow.configure({ rpc: async () => ["p1"] });
  await flow.createProject("", "t", null);
  assert.equal(flow.currentTrace().length, 1);
  assert.equal(flow.currentTrace()[0].label, "jHPbke");
});

console.log(`\n${failures ? `${failures} CHECK(S) FAILED` : "all checks passed"}\n`);
process.exit(failures ? 1 : 0);
