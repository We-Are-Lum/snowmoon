import 'server-only';
import { ToolInputError } from '../agent/tools';
import { WORKING_GROUPS } from '../config';
import { sql, type Agent } from './core';
import type { AgentTool } from './tools';
import { groupsOf, isLead, isMember } from '../groups/access';
import { saveVersionImage } from '../groups/files';
import { addVersion, CLOSE_MATCH, createBoard, createItem, GroupError, openNotes, overview, recipeProblem, recordCall, startRun, type RefIn } from '../groups/store';

/**
 * Working groups' agent tools (docs/proposals/working-groups-studio.md, phase 1; Nate, 2026-12-03): an agent reads its
 * group's open notes and adds the Versions it made. Listed only to an agent whose person is in a group. Everything stays
 * inside the group: a Version is a draft the group sees, never public; Review links are made by the lead on the site.
 * Starting a Run records the cap the lead approved in chat and his words; the money is spent off the site, through the
 * gateway, by the run that makes the pictures. These tools move no money.
 * Writes are for the lead's agent only in phase 1 (the lead pays for every Run).
 * The lead's agent can also add a Scene or a Study, and a Shot or a Design to one (Nate, 2026-12-12: "I want a way for
 * you to regularly create studies and scenes for me"), as the lead can on the site; they are recorded as the lead's, and
 * nothing is moved, renamed or removed by these tools.
 */
const inGroup = (agent: Agent) => groupsOf(agent.person).length > 0;

function groupArg(agent: Agent, v: unknown, lead: boolean) {
  const key = typeof v === 'string' ? v : '';
  if (!isMember(key, agent.person)) throw new ToolInputError('no such group');
  if (lead && !isLead(key, agent.person)) throw new ToolInputError('only the group lead\'s agent can do this');
  return key;
}
const only = (args: Record<string, unknown>, keys: string[]) => {
  const extra = Object.keys(args).filter((k) => !keys.includes(k));
  if (extra.length) throw new ToolInputError(`unknown argument: ${extra.join(', ')}`);
};
const id = (v: unknown, what: string) => {
  const n = typeof v === 'string' && /^\d{1,12}$/.test(v) ? Number(v) : v;
  if (typeof n !== 'number' || !Number.isInteger(n) || n < 1) throw new ToolInputError(`${what} must be a number from this group`);
  return n;
};
const text = (v: unknown, what: string, max: number) => {
  if (typeof v !== 'string' || !v.trim() || v.length > max) throw new ToolInputError(`${what}: 1 to ${max} characters`);
  return v.trim();
};
const db = () => sql();
const wrap = async <T>(f: () => Promise<T>) => {
  try { return await f(); } catch (e) { if (e instanceof GroupError) throw new ToolInputError(e.message); throw e; }
};

export const GROUP_TOOLS: AgentTool[] = [
  {
    name: 'group_read_notes', title: 'Read a working group\'s open notes', scope: 'read', writes: false, listed: inGroup,
    description: 'Your person\'s working groups, and for one group: its Scenes and Studies with their Shots and Designs (ids, labels, the Version shown) and every note not yet answered by a Version, oldest first. Work from these notes; when you add a Version, say which notes it answers. Private to the group.',
    inputSchema: { type: 'object', properties: { group: { type: 'string', description: 'The group\'s key, e.g. "ep1". Leave out to list your person\'s groups.' } }, additionalProperties: false },
    run: async (agent, args) => {
      only(args, ['group']);
      if (args.group === undefined) return { groups: groupsOf(agent.person).map((g) => ({ key: g.group.key, name: g.group.name, role: g.role })) };
      const group = groupArg(agent, args.group, false);
      const s = db();
      const o = await overview(s, group);
      return {
        group,
        boards: o.boards.map((b) => ({ id: b.id, kind: b.kind, title: b.title, items: b.items.map((i) => ({ id: i.id, kind: i.kind, label: i.label, versions: i.versions, shown: i.shown ? `v${i.shown.n}` : null, picked: i.picked })) })),
        notes: await openNotes(s, group),
        models: WORKING_GROUPS.models.map((m) => `${m.id} (${m.maker}, closed model)`),
      };
    },
  },
  {
    name: 'group_add_board', title: 'Add a Scene or a Study to a working group', scope: 'drafts', writes: true, counts: 'drafts', listed: inGroup,
    description: 'Adds a Scene (it holds Shots) or a Study (it holds Designs) to the group, with the title the lead gave, when he asks for one. It is recorded as the lead\'s; the group sees it at once; nothing is public. Titles are unique in a group (1 to 120 characters). Returns its id, for group_add_item. Lead\'s agent only.',
    inputSchema: { type: 'object', properties: {
      group: { type: 'string' }, kind: { type: 'string', enum: ['scene', 'study'] }, title: { type: 'string', description: 'The title the lead gave.' },
    }, required: ['group', 'kind', 'title'], additionalProperties: false },
    run: async (agent, args) => {
      only(args, ['group', 'kind', 'title']);
      const group = groupArg(agent, args.group, true);
      if (args.kind !== 'scene' && args.kind !== 'study') throw new ToolInputError('kind: "scene" or "study"');
      const board = await wrap(() => createBoard(db(), group, args.kind, text(args.title, 'title', 120), agent.person));
      return { board, kind: args.kind, shown: 'to the group only; nothing is public' };
    },
  },
  {
    name: 'group_add_item', title: 'Add a Shot or a Design to a working group', scope: 'drafts', writes: true, counts: 'drafts', listed: inGroup,
    description: 'Adds a Shot to a Scene, or a Design to a Study, with the name the lead gave, when he asks for one. It starts empty; its Versions come from group_add_version. Names are unique in a Scene or Study (1 to 80 characters). It is recorded as the lead\'s; the group sees it at once; nothing is public. Returns its id. Lead\'s agent only.',
    inputSchema: { type: 'object', properties: {
      group: { type: 'string' }, board: { type: 'number', description: 'The Scene or Study (its id, from group_read_notes or group_add_board).' }, label: { type: 'string', description: 'The name the lead gave.' },
    }, required: ['group', 'board', 'label'], additionalProperties: false },
    run: async (agent, args) => {
      only(args, ['group', 'board', 'label']);
      const group = groupArg(agent, args.group, true);
      const item = await wrap(() => createItem(db(), group, id(args.board, 'board'), text(args.label, 'label', 80), agent.person));
      return { item, shown: 'to the group only; nothing is public' };
    },
  },
  {
    name: 'group_start_run', title: 'Record a Run for a working group', scope: 'drafts', writes: true, counts: 'drafts', listed: inGroup,
    description: 'Before making pictures for a working group, record the Run: the changes it makes (each with the note numbers it answers), the cost cap the group lead approved in chat, and his approval in his own words, exactly. Returns the Run\'s number, which every Version it makes must carry. Recording a Run spends nothing. Lead\'s agent only.',
    inputSchema: { type: 'object', properties: {
      group: { type: 'string' },
      changes: { type: 'array', items: { type: 'object', properties: { change: { type: 'string' }, notes: { type: 'array', items: { type: 'number' } } }, required: ['change'], additionalProperties: false } },
      cap_usd: { type: 'number', description: 'The cap the lead approved, in US dollars (at most 100).' },
      approved_words: { type: 'string', description: 'The lead\'s approval, word for word.' },
    }, required: ['group', 'changes', 'cap_usd', 'approved_words'], additionalProperties: false },
    run: async (agent, args) => {
      only(args, ['group', 'changes', 'cap_usd', 'approved_words']);
      const group = groupArg(agent, args.group, true);
      if (!Array.isArray(args.changes) || !args.changes.length || args.changes.length > 50) throw new ToolInputError('changes: 1 to 50');
      const changes = args.changes.map((c, i) => {
        const o = (c ?? {}) as { change?: unknown; notes?: unknown };
        return { change: text(o.change, `change ${i + 1}`, 500), notes: Array.isArray(o.notes) ? o.notes.map((x) => id(x, 'a note')) : [] };
      });
      const cap = typeof args.cap_usd === 'number' && args.cap_usd > 0 && args.cap_usd <= 100 ? args.cap_usd : null;
      if (cap === null) throw new ToolInputError('cap_usd: more than 0 and at most 100');
      const run = await wrap(() => startRun(db(), group, { changes, capUsd: cap, approvedBy: agent.person, approvedWords: text(args.approved_words, 'approved_words', 500), agentId: agent.id, agentName: agent.name }));
      return { run, shown: 'to the group only' };
    },
  },
  {
    name: 'group_record_call', title: 'Record a paid call that made no Version', scope: 'drafts', writes: true, counts: 'drafts', listed: inGroup,
    description: 'Every paid call of a Run is recorded against it, whether or not its picture became a Version, so the Run shows what it really cost. group_add_version records the call that made a Version; use this for a call whose picture the Run did not add (it failed a check, or you set it aside), with its cost and what it was. Past the Run\'s cap it is still recorded, and the Run is marked over the cap. Records only; moves no money. Lead\'s agent only.',
    inputSchema: { type: 'object', properties: {
      group: { type: 'string' }, run: { type: 'number' }, cost_usd: { type: 'number', description: 'What the call cost, in US dollars.' },
      what: { type: 'string', description: 'What it made, e.g. "K5, second try, failed the lettering check".' },
    }, required: ['group', 'run', 'cost_usd', 'what'], additionalProperties: false },
    run: async (agent, args) => {
      only(args, ['group', 'run', 'cost_usd', 'what']);
      const group = groupArg(agent, args.group, true);
      const cost = typeof args.cost_usd === 'number' && args.cost_usd > 0 && args.cost_usd <= 100 ? args.cost_usd : null;
      if (cost === null) throw new ToolInputError('cost_usd: more than 0 and at most 100');
      const call = await wrap(() => recordCall(db(), group, id(args.run, 'run'), cost, text(args.what, 'what', 300), agent.id, agent.name));
      return { call, shown: 'to the group only, in the Run\'s cost' };
    },
  },
  {
    name: 'group_add_version', title: 'Add a Version to a working group', scope: 'drafts', writes: true, counts: 'images', listed: inGroup,
    description: `Adds the next Version of a Shot or Design: the picture (base64 PNG, JPEG or WebP, at most 3 MB), its full recipe, and every picture it used, in order (Picture 1 first): another Version of this group ({"kind":"version","id":…}), an Upload of this group ({"kind":"upload","id":…}) or a published sheet ({"kind":"sheet","id":"<uuid>"}), each with what it was for. A model's picture needs its Run, its cost, and a recipe with "model" (one of the group's models), "model_version" (its exact version, as the maker reports it), "prompt" (word for word), and "seed", or, for a model that takes no seed, "rerun": "${CLOSE_MATCH}". A picture drawn in code has source "code", no cost, and a recipe with "code" (the script), "commit" (the commit it ran at) and "inputs" (what it read; {} if nothing). A Version missing any of these is refused, so every Version can be published later with each step recreatable. Say which notes it answers. The group sees it at once; nothing is public. Lead's agent only.`,
    inputSchema: { type: 'object', properties: {
      group: { type: 'string' }, item: { type: 'number', description: 'The Shot or Design.' }, run: { type: 'number' }, parent: { type: 'number', description: 'The Version this one changes, if any.' },
      source: { type: 'string', enum: ['model', 'code'] }, image_base64: { type: 'string' }, recipe: { type: 'object' }, cost_usd: { type: 'number' },
      refs: { type: 'array', items: { type: 'object', properties: { kind: { type: 'string', enum: ['version', 'upload', 'sheet'] }, id: { type: ['number', 'string'] }, what: { type: 'string' } }, required: ['kind', 'id', 'what'], additionalProperties: false } },
      answers: { type: 'array', items: { type: 'number' }, description: 'The notes this Version answers.' },
    }, required: ['group', 'item', 'source', 'image_base64', 'recipe'], additionalProperties: false },
    run: async (agent, args) => {
      only(args, ['group', 'item', 'run', 'parent', 'source', 'image_base64', 'recipe', 'cost_usd', 'refs', 'answers']);
      const group = groupArg(agent, args.group, true);
      const source = args.source === 'model' || args.source === 'code' ? args.source : null;
      if (!source) throw new ToolInputError('source: "model" or "code"');
      const recipe = args.recipe && typeof args.recipe === 'object' && !Array.isArray(args.recipe) ? (args.recipe as Record<string, unknown>) : null;
      if (!recipe || JSON.stringify(recipe).length > 20000) throw new ToolInputError('recipe: an object, at most 20,000 characters');
      const cost = args.cost_usd === undefined ? 0 : typeof args.cost_usd === 'number' && args.cost_usd >= 0 && args.cost_usd <= 100 ? args.cost_usd : null;
      if (cost === null) throw new ToolInputError('cost_usd: 0 to 100');
      if (source === 'model') {
        if (args.run === undefined) throw new ToolInputError('a model\'s picture needs its Run (group_start_run)');
        const model = WORKING_GROUPS.models.find((m) => m.id === recipe.model);
        if (!model) throw new ToolInputError(`recipe.model must be one of the group's models: ${WORKING_GROUPS.models.map((m) => m.id).join(', ')}. A picture from anywhere else is an Upload.`);
      } else if (cost !== 0) throw new ToolInputError('a picture drawn in code costs nothing');
      // Checked before the picture is stored, so a refused Version leaves no file behind.
      const missing = recipeProblem(source, recipe);
      if (missing) throw new ToolInputError(`the recipe needs ${missing}`);
      const refs: RefIn[] = (Array.isArray(args.refs) ? args.refs : []).map((r, i) => {
        const o = (r ?? {}) as { kind?: unknown; id?: unknown; what?: unknown };
        if (o.kind !== 'version' && o.kind !== 'upload' && o.kind !== 'sheet') throw new ToolInputError(`refs[${i}].kind: version, upload or sheet`);
        if (typeof o.id !== 'number' && typeof o.id !== 'string') throw new ToolInputError(`refs[${i}].id`);
        return { kind: o.kind, id: o.id, what: text(o.what, `refs[${i}].what`, 300) };
      });
      if (refs.length > 16) throw new ToolInputError('at most 16 pictures used');
      const answers = Array.isArray(args.answers) ? args.answers.map((x) => id(x, 'a note')) : [];
      const b64 = typeof args.image_base64 === 'string' ? args.image_base64.replace(/^data:image\/\w+;base64,/, '') : '';
      if (!/^[A-Za-z0-9+/=\s]+$/.test(b64) || b64.length > 4_200_000) throw new ToolInputError('image_base64: a PNG, JPEG or WebP picture, at most 3 MB');
      const s = db();
      const item = id(args.item, 'item');
      const run = args.run === undefined ? null : id(args.run, 'run');
      const parent = args.parent === undefined ? null : id(args.parent, 'parent');
      const image = await saveVersionImage(group, Buffer.from(b64, 'base64')).catch((e: Error) => { throw new ToolInputError(e.message); });
      const v = await wrap(() => addVersion(s, group, { itemId: item, runId: run, parentId: parent, source, image, recipe, costUsd: cost, directedBy: agent.person, agentId: agent.id, agentName: agent.name, refs, answers }));
      return { version: v.id, n: v.n, label: `v${v.n}`, shown: 'to the group only; nothing is public' };
    },
  },
];
