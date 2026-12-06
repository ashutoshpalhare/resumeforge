import { randomBytes } from "node:crypto";
import { and, count, eq, gt, lte } from "drizzle-orm";
import { db } from "@/db";
import { resumeTransfers } from "@/db/schema";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const maximumBytes = 512 * 1024;
const lifetime = 24 * 60 * 60 * 1000;
const privateHeaders = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
const failure = (error: string, status: number) => Response.json({ error }, { status, headers: privateHeaders });

export async function POST(request: Request) {
  if (request.headers.get("sec-fetch-site") === "cross-site") return failure("Cross-site requests are not accepted.", 403);
  if (request.headers.get("content-type") !== "application/octet-stream" || !request.body) return failure("Expected encrypted binary data.", 415);
  if (Number(request.headers.get("content-length")) > maximumBytes) return failure("Transfer exceeds the size limit.", 413);
  const chunks: Uint8Array[] = [];
  const reader = request.body.getReader();
  let bytes = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maximumBytes) { await reader.cancel(); return failure("Transfer exceeds the size limit.", 413); }
      chunks.push(value);
    }
    if (bytes < 29) return failure("Invalid encrypted transfer.", 400);
    const now = new Date();
    const id = randomBytes(16).toString("hex");
    const expiresAt = new Date(now.getTime() + lifetime);
    const stored = await db.transaction(async (transaction) => {
      await transaction.delete(resumeTransfers).where(lte(resumeTransfers.expiresAt, now));
      const [{ total }] = await transaction.select({ total: count() }).from(resumeTransfers);
      if (total >= 1000) return false;
      await transaction.insert(resumeTransfers).values({ id, expiresAt, payload: Buffer.concat(chunks).toString("base64") });
      return true;
    });
    if (!stored) return failure("Transfer service is at capacity. Download a JSON backup instead.", 503);
    return Response.json({ id, expiresAt }, { status: 201, headers: privateHeaders });
  } catch { return failure("Transfer unavailable. Use a JSON file to back up your resume.", 503); }
  finally { reader.releaseLock(); }
}

export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get("id");
  if (!id || !/^[a-f0-9]{32}$/.test(id)) return failure("Invalid transfer code.", 400);
  try {
    const now = new Date();
    const [transfer] = await db.select({ payload: resumeTransfers.payload }).from(resumeTransfers).where(and(eq(resumeTransfers.id, id), gt(resumeTransfers.expiresAt, now))).limit(1);
    if (!transfer) return failure("Transfer not found or expired.", 404);
    return new Response(new Uint8Array(Buffer.from(transfer.payload, "base64")), { headers: { ...privateHeaders, "Content-Type": "application/octet-stream" } });
  } catch { return failure("Transfer unavailable.", 503); }
}
