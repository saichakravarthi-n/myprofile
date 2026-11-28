import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { connection } from "next/server";

function spokenName(raw: string) {
  const cleaned = raw
    .replace(/^(my name is|i am|i'm|it's|this is|call me)\s+/i, "")
    .replace(/[^a-zA-Z\s'-]/g, "")
    .trim()
    .split(/\s+/)
    .slice(0, 3)
    .join(" ");
  if (!cleaned || cleaned.length > 40) return null;
  return cleaned;
}

function run(command: string, args: string[]) {
  return new Promise<void>((resolve, reject) => {
    const child = spawn(command, args, { stdio: "ignore" });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${command} exited ${code}`));
    });
  });
}

export async function GET(request: Request) {
  await connection();
  const name = spokenName(new URL(request.url).searchParams.get("name") ?? "");
  if (!name) return new Response("Missing name", { status: 400 });

  const dir = await mkdtemp(path.join(tmpdir(), "voice-"));
  const caf = path.join(dir, `${randomUUID()}.caf`);
  const m4a = path.join(dir, `${randomUUID()}.m4a`);
  const line = `Hello, ${name}. I'll introduce Sai, then walk through his work.`;
  const script = path.join(process.cwd(), "scripts", "siri-say.swift");

  try {
    await run("/usr/bin/swift", [script, caf, line]);
    await run("afconvert", ["-f", "m4af", "-d", "aac", "-b", "96000", caf, m4a]);
    const audio = await readFile(m4a);
    return new Response(audio, {
      headers: {
        "Content-Type": "audio/mp4",
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return new Response("Soft voice unavailable", { status: 501 });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
