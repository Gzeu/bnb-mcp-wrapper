const RPC_URL = process.env.BNB_CHAIN_RPC_URL || "https://bsc-dataseed.binance.org/";

async function rpc<T = unknown>(method: string, params: any[]): Promise<T> {
  const res = await fetch(RPC_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params })
  });
  if (!res.ok) throw new Error(`RPC ${method} failed: ${res.status}`);
  const data = await res.json();
  if (data.error) throw new Error(data.error.message || "RPC error");
  return data.result as T;
}

function toHex(value: string | number) {
  if (typeof value === "number") return "0x" + value.toString(16);
  if (value.startsWith("0x")) return value;
  const n = BigInt(value);
  return "0x" + n.toString(16);
}

export async function getBlockByNumber(numberOrTag: string) {
  const tag = numberOrTag === "latest" ? "latest" : toHex(numberOrTag);
  return rpc("eth_getBlockByNumber", [tag, true]);
}

export async function getTransactionByHash(hash: string) {
  return rpc("eth_getTransactionByHash", [hash]);
}

export async function ethCall(to: string, data: string, blockTag: string = "latest") {
  return rpc("eth_call", [{ to, data }, blockTag === "latest" ? "latest" : toHex(blockTag)]);
}

function strip0x(s: string) { return s.startsWith("0x") ? s.slice(2) : s; }
function pad32(hex: string) { return hex.padStart(64, "0"); }

export async function getErc20Balance(contract: string, address: string, blockTag = "latest") {
  const selector = "70a08231"; // balanceOf(address)
  const addr = pad32(strip0x(address).toLowerCase());
  const data = "0x" + selector + addr;
  const res = await ethCall(contract, data, blockTag);
  return res; // hex string
}