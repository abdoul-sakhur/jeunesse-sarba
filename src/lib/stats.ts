import { BUREAU_ROLES } from './constants';
import type { BureauRole, LocalMember } from './types';

export interface Stats {
  total: number;
  thisMonth: number;
  lastMonth: number;
  byQuartier: { label: string; value: number }[];
  quartiersCount: number;
  holders: Record<BureauRole, LocalMember | undefined>;
  postsFilled: number;
  vacantPosts: BureauRole[];
  bureauCount: number;
  membresCount: number;
  sourceBureau: number;
  sourceQr: number;
  withPhoto: number;
  withConsent: number;
  complete: number;
  recent: LocalMember[];
}

const ym = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

export function computeStats(members: LocalMember[], now = new Date()): Stats {
  const cur = ym(now);
  const prev = ym(new Date(now.getFullYear(), now.getMonth() - 1, 1));

  const quartierMap = new Map<string, number>();
  const holders = {} as Record<BureauRole, LocalMember | undefined>;
  let thisMonth = 0, lastMonth = 0, bureauCount = 0, sourceBureau = 0, withPhoto = 0, withConsent = 0, complete = 0;

  for (const m of members) {
    const month = (m.date_adhesion ?? m.created_at).slice(0, 7);
    if (month === cur) thisMonth++;
    else if (month === prev) lastMonth++;
    quartierMap.set(m.quartier, (quartierMap.get(m.quartier) ?? 0) + 1);
    if (m.role_association !== 'Membre') {
      bureauCount++;
      holders[m.role_association] = m;
    }
    if (m.enrollment_source === 'bureau') sourceBureau++;
    const hasPhoto = Boolean(m.photo_url || m.photo_data || m.has_photo);
    if (hasPhoto) withPhoto++;
    if (m.artci_consent) withConsent++;
    if (hasPhoto && m.artci_consent) complete++;
  }

  const byQuartier = Array.from(quartierMap, ([label, value]) => ({ label, value })).sort(
    (a, b) => b.value - a.value || a.label.localeCompare(b.label, 'fr'),
  );
  const vacantPosts = BUREAU_ROLES.filter((r) => !holders[r]);

  return {
    total: members.length,
    thisMonth,
    lastMonth,
    byQuartier,
    quartiersCount: byQuartier.length,
    holders,
    postsFilled: BUREAU_ROLES.length - vacantPosts.length,
    vacantPosts,
    bureauCount,
    membresCount: members.length - bureauCount,
    sourceBureau,
    sourceQr: members.length - sourceBureau,
    withPhoto,
    withConsent,
    complete,
    recent: [...members].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 5),
  };
}
