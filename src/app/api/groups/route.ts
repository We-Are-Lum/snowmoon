import { getPerson } from '~/lib/auth';
import { groupsOf, uploadsOpen } from '~/lib/groups/access';
import { json } from '~/lib/groups/http';

/** The signed-in person's working groups (none for most people). */
export async function GET(request: Request) {
  const person = await getPerson(request);
  if (person === null) return json({ error: 'Sign in first' }, 401);
  return json({ groups: groupsOf(person).map(({ group, role }) => ({ key: group.key, name: group.name, role, uploads: uploadsOpen(group.key) })) });
}
