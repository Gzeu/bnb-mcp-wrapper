import { Ratelimit } from "@upstash/ratelimit";
import type { Redis } from "@upstash/redis";

export type QuotaResult = { plan: "free" | "paid"; limit: number; used: number; allowed: boolean };

function monthKey() {
  const now = new Date();
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function createLimiter(redis: Redis) {
  const perMinute = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(60, "1 m"),
    prefix: "rl:pm:"
  });

  async function getPlan(apiKey: string): Promise<"free" | "paid"> {
    const p = (await redis.get<string>(`apikey:${apiKey}:plan`)) || "free";
    return p === "paid" ? "paid" : "free";
  }

  async function incMonthlyUsage(apiKey: string) {
    const key = `usage:${apiKey}:${monthKey()}`;
    const used = await redis.incr(key);
    if (used === 1) {
      const now = new Date();
      const next = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
      const ttl = Math.floor((+next - +now) / 1000);
      await redis.expire(key, ttl);
    }
    return used;
  }

  async function checkQuota(apiKey: string): Promise<QuotaResult> {
    const plan = await getPlan(apiKey);
    const limit = plan === "paid" ? 10000000 : 1000;
    const used = await incMonthlyUsage(apiKey);
    return { plan, limit, used, allowed: used <= limit };
  }

  async function enforce(apiKey: string, ip: string) {
    const minute = await perMinute.limit(`${apiKey}:${ip}`);
    const quota = await checkQuota(apiKey);
    return { minute, quota };
  }

  return { enforce };
}