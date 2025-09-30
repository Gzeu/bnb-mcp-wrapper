import type { NextApiRequest, NextApiResponse } from "next";
import { createLimiter } from "@/lib/rate-limiter";
import { redis } from "@/lib/redis";
import { getErc20Balance } from "@/lib/bnb-mcp-client";

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });

  const apiKey = (req.headers["x-api-key"] as string) || (req.query.apiKey as string) || process.env.PUBLIC_API_KEY;
  if (!apiKey) return res.status(401).json({ error: "Missing X-API-Key" });

  const ip = (req.headers["x-real-ip"] as string) || ((req.headers["x-forwarded-for"] as string) || "").split(",")[0] || req.socket.remoteAddress || "0.0.0.0";
  
  const limiter = createLimiter(redis);
  const { minute, quota } = await limiter.enforce(apiKey, ip);

  res.setHeader("X-RateLimit-Limit-Minute", "60");
  res.setHeader("X-RateLimit-Remaining-Minute", String(Math.max(0, minute.remaining)));
  res.setHeader("X-Usage-Month-Used", String(quota.used));
  res.setHeader("X-Usage-Month-Limit", String(quota.limit));

  if (!minute.success) return res.status(429).json({ error: "Too Many Requests", retryAfter: minute.reset });
  if (!quota.allowed) return res.status(402).json({ error: "Monthly quota exceeded. Upgrade required." });

  const [contract, address, action] = (req.query.params as string[]) || [];
  if (!contract || !address || (action && action !== "balance")) {
    return res.status(400).json({ error: "Usage: /api/v1/tokens/{contract}/{address}/balance" });
  }

  try {
    const hex = await getErc20Balance(contract, address);
    return res.status(200).json({ contract, address, balance: hex });
  } catch (e: any) {
    return res.status(500).json({ error: e.message || "RPC error" });
  }
}