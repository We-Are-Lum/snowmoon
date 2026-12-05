import NotFound from 'next/dist/client/components/builtin/not-found';
import { GroupsApp } from '~/components/groups/groups-app';

/** /groups/…: the site's usual "not found" for everyone; a signed-in member's browser draws the group in its place. */
export default function GroupsNotFound() {
  return <GroupsApp fallback={<NotFound />} />;
}
