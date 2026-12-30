import { groups } from "../src/landings/abc-del-ecg/groups.js";

const limit = 500;
const campaign = process.env.VERCEL_ENV === "preview" ? "preview_ecg_20270107" : "ecg_20270107";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).end();
  }

  const previous = req.cookies?.[campaign];
  if (previous === "0" || previous === "1") {
    return res.redirect(303, groups[previous]);
  }

  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  try {
    if (!url || !token) throw new Error("Missing Redis configuration");
    const response = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(["INCR", `whatsapp:${campaign}`]),
      signal: AbortSignal.timeout(2500),
    });
    if (!response.ok) throw new Error("Redis unavailable");
    const { result } = await response.json();
    if (!Number.isSafeInteger(result) || result < 1) throw new Error("Invalid counter");
    const index = Math.min(Math.floor((result - 1) / limit), groups.length - 1);
    res.setHeader("Set-Cookie", `${campaign}=${index}; Path=/landings/api/ecg-whatsapp; Max-Age=2592000; HttpOnly; Secure; SameSite=Lax`);
    return res.redirect(303, groups[index]);
  } catch {
    console.warn("ECG WhatsApp counter unavailable, using first group");
    return res.redirect(303, groups[0]);
  }
}
