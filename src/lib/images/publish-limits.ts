import { ADMINS, IMAGES } from '../config';

/**
 * How many images, and how many styles and sheets, a person may publish per UTC day (owner, 2026-11-29: 10 for
 * everyone, 30 for admins and invited makers). Kept in its own file, which orders nothing, so the admin list it reads
 * stays apart from the limits' queries (check:principles P5b).
 */
const raised = (fid: number) => ADMINS.includes(fid) || IMAGES.invited.includes(fid);

/** Images this person may publish per UTC day: IMAGES.publishesPerDayInvited for admins and invited makers. */
export function publishesPerDayFor(fid: number): number {
  return raised(fid) ? IMAGES.publishesPerDayInvited : IMAGES.publishesPerDay;
}

/** Styles and sheets this person may publish per UTC day, the same way. */
export function designPublishesPerDayFor(fid: number): number {
  return raised(fid) ? IMAGES.designs.publishesPerDayInvited : IMAGES.designs.publishesPerDay;
}
