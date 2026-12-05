/**
 * Who may do what in a working group (docs/proposals/working-groups-studio.md, phase 1). Membership is config
 * (WORKING_GROUPS in src/lib/config.ts); nothing here reads a secret or the database. Every group page, route and agent
 * tool asks these, and a group's drafts are never reachable through any "only you" path of the rest of the site (they
 * live in their own tables).
 */
import { WORKING_GROUPS } from '~/lib/config';

export type Group = (typeof WORKING_GROUPS.groups)[number];
export type Role = 'lead' | 'member';

export const groupByKey = (key: string): Group | null => WORKING_GROUPS.groups.find((g) => g.key === key) ?? null;

/** The groups a person belongs to, with their role in each. */
export function groupsOf(person: number | null | undefined): { group: Group; role: Role }[] {
  if (!person) return [];
  return WORKING_GROUPS.groups.filter((g) => g.members.includes(person) || g.lead === person).map((g) => ({ group: g, role: g.lead === person ? 'lead' : 'member' }));
}

export function roleIn(key: string, person: number | null | undefined): Role | null {
  const g = groupByKey(key);
  if (!g || !person) return null;
  if (g.lead === person) return 'lead';
  return g.members.includes(person) ? 'member' : null;
}

export const isMember = (key: string, person: number | null | undefined) => roleIn(key, person) !== null;
export const isLead = (key: string, person: number | null | undefined) => roleIn(key, person) === 'lead';

/**
 * Uploads are taken only when the switch is on AND the group is approved (Nate approves every group by hand while
 * Cloudflare's tool is the only scanner). The reason is returned so a page can say why.
 */
export function uploadsOpen(key: string): { open: true } | { open: false; why: string } {
  const g = groupByKey(key);
  if (!g) return { open: false, why: 'No such group.' };
  if (!g.approved) return { open: false, why: 'This group is not approved for uploads.' };
  if (!WORKING_GROUPS.uploads) return { open: false, why: 'Uploads are off for now.' };
  return { open: true };
}

/** The exact words an uploader agrees to (the Terms draft; kept with each Upload). */
export const UPLOAD_AGREEMENT =
  'If a work that uses this picture is published, the picture is published with it, with my credit and the work\'s full recipe. I have the right to publish it this way.';
