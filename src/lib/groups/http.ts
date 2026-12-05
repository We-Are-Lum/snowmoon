import 'server-only';
import { NextResponse } from 'next/server';
import { db } from '../db';
import { GroupError } from './store';

/** Shared answers for the working groups' routes. Each route checks its own sign-in (getPerson, 401) and role. */
export const notFound = () => new NextResponse('Not found', { status: 404, headers: { 'Cache-Control': 'private, no-store' } });
export const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });

/** The database, or null (the route answers 503). */
export const groupDb = () => db();
export const noDb = () => json({ error: 'The site has no database right now.' }, 503);

/** A GroupError's message and status; anything else is thrown on. */
export function failed(e: unknown) {
  if (e instanceof GroupError) return json({ error: e.message }, e.status);
  throw e;
}
export const body = async (request: Request) => (await request.json().catch(() => ({}))) as Record<string, unknown>;
export const idParam = (v: string) => (/^\d{1,12}$/.test(v) ? Number(v) : null);
