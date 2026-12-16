import NotFound from 'next/dist/client/components/builtin/not-found';
import { AdminVideos } from '~/components/admin-videos';
import '~/styles/part-b.css';

/** /admin/videos: the site's usual "not found" for everyone; a signed-in admin's browser draws the list in its place. */
export default function AdminVideosNotFound() {
  return <AdminVideos fallback={<NotFound />} />;
}
