import { NextRequest, NextResponse } from "next/server";
import { getCurrentAppUserFromRequest, isManager } from "@/lib/auth";
import { getActiveOrganizationId } from "@/lib/config";
import { createCampaign } from "@/lib/data/manager";

export async function POST(request: NextRequest) {
  const appUser = await getCurrentAppUserFromRequest(request);
  if (!appUser) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  const organizationId = getActiveOrganizationId();
  if (!(await isManager(appUser.id, organizationId))) {
    return NextResponse.json({ error: "Managers only." }, { status: 403 });
  }

  const { name, slug, description, goalAmountCents, sportTheme } = await request.json();
  if (!name || !slug) {
    return NextResponse.json({ error: "Name and slug are required." }, { status: 400 });
  }

  try {
    const campaign = await createCampaign({
      organizationId,
      name,
      slug,
      description,
      goalAmountCents,
      sportTheme
    });
    return NextResponse.json({ campaign });
  } catch (err: any) {
    return NextResponse.json({ error: err.message ?? "Failed to create campaign." }, { status: 500 });
  }
}
