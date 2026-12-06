'use client';
import { useEffect, useState } from 'react';
import { webSessionToken, type AuthState } from '../client-auth';
import { groupsAskable } from './menu-rule';

/**
 * The menu's "Working groups" item (Nate, 2026-12-06): shown only to a person signed in on the website who is a member
 * of a group. Membership is the server's answer (GET /api/groups, which answers 401 signed out and an empty list to
 * anyone in no group), so the list of members never ships to anyone's browser. Asking never signs anyone out. Never asked inside the Farcaster mini
 * app, where /groups can't open; never asked signed out. The server keeps refusing everyone who isn't a member.
 */

export function useGroupsItem(auth: AuthState): boolean {
  const [show, setShow] = useState(false);
  const fid = groupsAskable(auth);
  useEffect(() => {
    if (fid === null) { setShow(false); return; }
    let alive = true;
    // A plain fetch with the website session's token, not authFetch: asking whether to show a menu item must never sign
    // anyone out. A 401 (an ended or made-up session) just means no item.
    const token = webSessionToken();
    if (!token) { setShow(false); return; }
    fetch('/api/groups', { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => (r.ok ? (r.json() as Promise<{ groups?: unknown[] }>) : { groups: [] }))
      .then((b) => { if (alive) setShow(Array.isArray(b.groups) && b.groups.length > 0); })
      .catch(() => { if (alive) setShow(false); });
    return () => { alive = false; };
  }, [fid]);
  return show;
}
