const fs = require("node:fs");
const path = process.env.VOLUNTEER_QA_MAIL;
if (!process.env.TURSO_DATABASE_URL?.startsWith("file:/tmp/volunteer-qa-") || !path?.startsWith("/tmp/volunteer-qa-")) throw Error("Disposable QA only");
const real = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const url = new URL(typeof input==="string" ? input : input.url || input.href);
  if (url.hostname !== "api.resend.com") return real(input, init);
  const payload = JSON.parse(init.body);
  if (!(String(payload.to).endsWith("@example.test"))) throw Error("Synthetic email only");
  const firstFailure=String(payload.to).startsWith("failure@") && (!fs.existsSync(path) || !fs.readFileSync(path,"utf8").includes("failure@example.test"));
  fs.appendFileSync(path,JSON.stringify(payload)+"\n");
  if (firstFailure) return new Response(JSON.stringify({name:"validation_error",message:"QA mocked failure",statusCode:422}),{status:422});
  return new Response(JSON.stringify({id:"qa-"+Date.now()}),{status:200,headers:{"Content-Type":"application/json"}});
};
