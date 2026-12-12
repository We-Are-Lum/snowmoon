import NotFound from 'next/dist/client/components/builtin/not-found';
import { PartBBoard } from '~/components/part-b-board';

/** The site's usual "not found"; Part B in its place for whom the voice pages are open. */
export default function PartBNotFound() {
  return <PartBBoard fallback={<NotFound />} />;
}
