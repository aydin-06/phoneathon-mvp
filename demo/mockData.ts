/**
 * Canned data for the local MOCK demo (MOCK_MODE=1). Mirrors the shapes
 * that src/lib/data/campaigns.ts returns from Supabase. Not part of the
 * real app path — every consumer checks `isMockMode()` first.
 *
 * Each demo slug belongs to its own campaign with its own sport_theme, so
 * /donate/<slug> exercises a different theme on the public page.
 */

export const isMockMode = () => process.env.MOCK_MODE === "1";

const ORG_ID = "00000000-0000-0000-0000-000000000001";
const STUDENT_ID = "00000000-0000-0000-0000-000000000003";

type Demo = {
  slug: string;
  aliases: string[];
  participantName: string;
  campaignId: string;
  campaignName: string;
  goalCents: number;
  sportTheme: string;
  raisedCents: number;
  donationCount: number;
  teammates: { name: string; raisedCents: number; donationCount: number }[];
  messages: { donor_name: string | null; amount_cents: number; message: string; hoursAgo: number }[];
};

const DEMOS: Demo[] = [
  {
    slug: "jordan-lee",
    aliases: ["tennis"],
    participantName: "Jordan Lee",
    campaignId: "00000000-0000-0000-0000-000000000004",
    campaignName: "2026 Fall Phoneathon",
    goalCents: 500000,
    sportTheme: "tennis",
    raisedCents: 32500,
    donationCount: 9,
    teammates: [
      { name: "Maya Chen", raisedCents: 41000, donationCount: 12 },
      { name: "Diego Alvarez", raisedCents: 18000, donationCount: 5 },
      { name: "Priya Nair", raisedCents: 7500, donationCount: 3 }
    ],
    messages: [
      { donor_name: "Aunt Carol", amount_cents: 5000, message: "So proud of you Jordan! Go get 'em.", hoursAgo: 1 },
      { donor_name: "The Nguyens", amount_cents: 2500, message: "Happy to support the team!", hoursAgo: 8 },
      { donor_name: null, amount_cents: 10000, message: "Good luck at state.", hoursAgo: 26 },
      { donor_name: "Coach Dave", amount_cents: 5000, message: "From your old club — knock it out of the park.", hoursAgo: 50 }
    ]
  },
  {
    slug: "marcus-reed",
    aliases: ["football"],
    participantName: "Marcus Reed",
    campaignId: "00000000-0000-0000-0000-000000000014",
    campaignName: "2026 Friday Night Lights Drive",
    goalCents: 800000,
    sportTheme: "football",
    raisedCents: 92500,
    donationCount: 18,
    teammates: [
      { name: "Tyrell Woods", raisedCents: 72500, donationCount: 19 },
      { name: "Sam Ortiz", raisedCents: 44000, donationCount: 11 },
      { name: "DeShawn Blake", raisedCents: 29000, donationCount: 8 }
    ],
    messages: [
      { donor_name: "Grandpa Reed", amount_cents: 15000, message: "Bring home a win this year. So proud of you.", hoursAgo: 2 },
      { donor_name: "The Ortiz Family", amount_cents: 5000, message: "Go Bulldogs!", hoursAgo: 12 },
      { donor_name: null, amount_cents: 2500, message: "For new pads and a great season.", hoursAgo: 30 }
    ]
  },
  {
    slug: "ava-sinclair",
    aliases: ["theatre", "theater"],
    participantName: "Ava Sinclair",
    campaignId: "00000000-0000-0000-0000-000000000024",
    campaignName: "Spring Musical Fund Drive",
    goalCents: 300000,
    sportTheme: "theatre",
    raisedCents: 34100,
    donationCount: 11,
    teammates: [
      { name: "Nora Kim", raisedCents: 31000, donationCount: 9 },
      { name: "Eli Rosenthal", raisedCents: 16500, donationCount: 6 },
      { name: "Camila Duarte", raisedCents: 9000, donationCount: 4 }
    ],
    messages: [
      { donor_name: "Ms. Hartley", amount_cents: 7500, message: "Break a leg, Ava! Can't wait for opening night.", hoursAgo: 3 },
      { donor_name: "The Kim Family", amount_cents: 5000, message: "For sets, lights, and costumes!", hoursAgo: 18 },
      { donor_name: null, amount_cents: 10000, message: "Supporting the arts. Sell out every show.", hoursAgo: 40 }
    ]
  }
];

function findDemo(slug: string): Demo {
  const s = slug.toLowerCase();
  return (
    DEMOS.find((d) => d.slug === s || d.aliases.includes(s)) ?? DEMOS[0]
  );
}

const participantId = (slug: string) => `p-${slug}`;

export function mockParticipantBySlug(slug: string) {
  const d = findDemo(slug);
  return {
    id: participantId(d.slug),
    slug: d.slug,
    user_id: STUDENT_ID,
    individual_goal_cents: Math.round(d.goalCents / 10),
    users: { full_name: d.participantName },
    campaigns: {
      id: d.campaignId,
      name: d.campaignName,
      slug: d.campaignId,
      organization_id: ORG_ID,
      goal_amount_cents: d.goalCents,
      status: "active",
      sport_theme: d.sportTheme
    }
  };
}

export function mockLeaderboard(campaignId: string) {
  const d = DEMOS.find((x) => x.campaignId === campaignId) ?? DEMOS[0];
  const rows = [
    {
      campaign_participant_id: participantId(d.slug),
      participant_name: d.participantName,
      participant_slug: d.slug,
      total_raised_cents: d.raisedCents,
      donation_count: d.donationCount
    },
    ...d.teammates.map((t, i) => ({
      campaign_participant_id: `p-${d.slug}-mate-${i}`,
      participant_name: t.name,
      participant_slug: `${d.slug}-mate-${i}`,
      total_raised_cents: t.raisedCents,
      donation_count: t.donationCount
    }))
  ];
  return rows
    .map((r) => ({ campaign_id: d.campaignId, ...r }))
    .sort((a, b) => b.total_raised_cents - a.total_raised_cents);
}

export function mockPublicMessages(campaignId: string) {
  const d = DEMOS.find((x) => x.campaignId === campaignId) ?? DEMOS[0];
  const now = Date.now();
  return d.messages.map((m) => ({
    donor_name: m.donor_name,
    amount_cents: m.amount_cents,
    message: m.message,
    created_at: new Date(now - m.hoursAgo * 3600e3).toISOString()
  }));
}
