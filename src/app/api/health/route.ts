import { NextResponse } from "next/server";
import { buildHealthPayload } from "@/server/health";

export function GET() {
  return NextResponse.json(buildHealthPayload());
}
