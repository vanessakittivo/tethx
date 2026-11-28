import { explorer, PROGRAM_ID } from "../../../lib/protocol";
import { json, LIMITATION, rateLimited } from "../../../lib/server/api";
export const dynamic = "force-dynamic";
export function GET(request: Request) {
  if (rateLimited(request)) return json({ error: "rate_limited" }, 429);
  return json({ name: "Tethx", network: "devnet", programId: PROGRAM_ID, explorerUrl: explorer("address", PROGRAM_ID), stateModel: ["Available", "Pledged", "Redeemed"], authority: "Solana account data", index: "Supabase metadata and history are supplementary", limitation: LIMITATION, verifiedAt: new Date().toISOString() });
}
