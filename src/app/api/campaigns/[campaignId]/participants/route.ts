import { NextRequest, NextResponse } from "next/server";
import { getCurrentAppUserFromRequest, isManager } from "@/lib/auth";
import { getActiveOrganizationId } from "@/lib/config";
import { addParticipantToCampaign } from "@/lib/data/manager";

export async function POST(
  request: NextRequest,
  { params }: { params: { campaignId: string } }
) {
  const appUser = await getCurrentAppUserFromRequest(request);
  if (!appUser) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  const organizationId = getActiveOrganizationId();
  if (!(await isManager(appUser.id, organizationId))) {
    return NextResponse.json({ error: "Managers only." }, { status: 403 });
  }

  const { studentEmail, studentName, slug, individualGoalCents } = await request.json();
  if (!studentEmail || !studentName || !slug) {
    return NextResponse.json(
      { error: "studentEmail, studentName, and slug are required." },
      { status: 400 }
    );
  }

  try {
    const participant = await addParticipantToCampaign({
      campaignId: params.campaignId,
      organizationId,
      studentEmail,
      studentName,
      slug,
      individualGoalCents
    });
    return NextResponse.json({ participant });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message ?? "Failed to add participant." },
      { status: 500 }
    );
  }
}
