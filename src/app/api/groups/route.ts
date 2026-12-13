import { getPerson } from '~/lib/auth';
import { WORKING_GROUPS } from '~/lib/config';
import { groupsOf, uploadsOpen } from '~/lib/groups/access';
import { json } from '~/lib/groups/http';

/** The signed-in person's working groups (none for most people). */
export async function GET(request: Request) {
  const person = await getPerson(request);
  if (person === null) return json({ error: 'Sign in first' }, 401);
  const groups = groupsOf(person).map(({ group, role }) => ({ key: group.key, name: group.name, role, uploads: uploadsOpen(group.key) }));
  // While working groups in Discord are on: each member's "Connect Discord", and the owner's "Register the Discord commands".
  const on = WORKING_GROUPS.discord && groups.length > 0;
  return json({ groups, ...(on ? { discord: true } : {}), ...(on && WORKING_GROUPS.discordRegisterBy.includes(person) ? { discordRegister: true } : {}) });
}
