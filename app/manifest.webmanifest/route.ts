import { appManifest } from "../pwa/config";

export const dynamic = "force-static";

export function GET() {
  return Response.json(appManifest, { headers: { "Content-Type": "application/manifest+json; charset=utf-8" } });
}
